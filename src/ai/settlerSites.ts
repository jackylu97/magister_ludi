/**
 * **Which site each settler of a seat is for, and which sites are still free**
 * (bot batch BP10, `docs/flags.md` (ooooooo), the bullet "BP10").
 *
 * The user, 2026-11-15: *"aren't we having the bot look at it's available settle
 * locations to determine whether to make a settler? How is it not sending those
 * to settle if it already chose a spot"*. BP10's trace (the plan file's section
 * "BP10") found that the bot read the sites in two places that did not know
 * about each other:
 *
 *   - the build arm priced a settler by one site for the whole empire, read once
 *     a turn, so every town that chose a build in that turn saw the same open
 *     site, and several towns started a settler for it;
 *   - the settler, once built, chose the best hex within its own search radius
 *     with no notion of where the seat's other settlers were going. Several
 *     marched to one site, the first founded, and the rest lost it. A settler
 *     that was asked again on the way chose again from where it then stood, so
 *     its target moved from turn to turn.
 *
 * This leaf is the one reading both arms now share. A **claim** is a site a
 * settler of the seat is for:
 *
 *   1. a settler marching to a legal site claims the end of its march. When two
 *      marches end within the spacing rule of each other, the settler first in
 *      unit order keeps its claim and the other has none;
 *   2. an awake settler with no claim (just raised, or its site was lost)
 *      claims the free site nearest to it within the search radius, else the
 *      free site nearest to it among the seat's sites. A sleeping settler out
 *      in the field claims nothing: it sleeps because its own arm found no site
 *      for it. A settler asleep in one of the seat's own towns claims like an
 *      awake one, because since bot batch BP11 a settler also sleeps in a town
 *      while it waits for a soldier to walk with it (`settlerCommand`, `bot.ts`);
 *      a settler with no site at all finds no free site here and claims nothing;
 *   3. a settler in a town's queue claims the free site nearest to that town
 *      within the search radius, or the one the caller's pricing picks.
 *
 * A site is **free** when it is legal now (`foundingErrorAt`) and at least
 * `minCitySpacing` hexes from every claim, because a town founded on a claim
 * would make any nearer site illegal. The seat's sites are the legal hexes
 * within the search radius of its towns, read once a sitting
 * (`ValueContext.sites`) and asked again for their legality where used, so a
 * town founded during the turn is seen.
 *
 * Nothing here is stored. Every claim is derived from the board: the units'
 * marches and the towns' queues.
 */

import {
  assignCitizens, assignableTiles, bestExpansionTile, borderGrowth, citizenWeightsFor, claimTile, foundingErrorAt,
  channelSurplus, growthThreshold, openedResource, previewTownLand, yieldScore,
} from '../sim/cities';
import { type SiteReading, chartedSites } from '../sim/sites';
import { bumpEconomy, slateMemo } from '../sim/slate';
import { isExploredBy } from '../sim/visibility';
import { foldCity } from '../sim/yields/town';
import type { ValueContext } from './value';
import { type Tile, getTileAt, mapRange, tileHex, tileIndex, wrappedDistance } from '../sim/map';
import { RULES } from '../sim/rulesData';
import type { City, GameState, Unit } from '../sim/state';
import { unitDef } from '../sim/unitData';

/** A legal site near the seat's towns, as the sitting read it. */
export interface FoundingSite {
  tile: Tile;
  /** Hexes to the nearest town of the seat. */
  distance: number;
}

/** A site a settler of the seat is for. */
export interface SiteClaim {
  col: number;
  row: number;
  /** Who it is for: a settler marching there, a settler standing, or a town's queue. */
  by: 'march' | 'standing' | 'queued';
  /** The settler, for a march or a standing settler. */
  unitId: number | null;
  /** The town, for a queued settler. */
  cityId: number | null;
}

const SPACING = RULES.cities.minCitySpacing;

/**
 * The legal sites within `radius` of any town of the seat, nearest to a town
 * first, then in map order. The first is the expansion chain's site
 * (`nextTownChain`, `bot.ts`).
 */
export function foundingSites(state: GameState, playerId: number, radius: number): FoundingSite[] {
  // `null` marks a hex already found illegal, so a hex in reach of two towns is
  // asked once.
  const seen = new Map<number, FoundingSite | null>();
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    const centre = getTileAt(state.map, city.col, city.row);
    if (centre === undefined) continue;
    const from = tileHex(centre);
    for (const tile of mapRange(state.map, from, radius)) {
      const index = tileIndex(state.map, tile.col, tile.row);
      const known = seen.get(index);
      if (known === null) continue;
      const distance = wrappedDistance(state.map, from, tileHex(tile));
      if (known !== undefined) {
        if (distance < known.distance) known.distance = distance;
        continue;
      }
      const legal = isExploredBy(state, playerId, tile.col, tile.row) && foundingErrorAt(state, playerId, tile) === null;
      seen.set(index, legal ? { tile, distance } : null);
    }
  }
  const sites: FoundingSite[] = [];
  for (const site of seen.values()) if (site !== null) sites.push(site);
  return sites.sort(
    (a, b) =>
      a.distance - b.distance ||
      tileIndex(state.map, a.tile.col, a.tile.row) - tileIndex(state.map, b.tile.col, b.tile.row),
  );
}

/** Where a march ends, or `null` for a piece carrying none. */
function marchEndOf(unit: Unit): { col: number; row: number } | null {
  const path = unit.path;
  if (path === undefined || path.length === 0) return null;
  return path[path.length - 1] ?? null;
}

/** True when the piece stands in a town of its own seat. */
function inOwnTown(state: GameState, unit: Unit): boolean {
  return state.cities.some((city) => city.ownerId === unit.ownerId && city.col === unit.col && city.row === unit.row);
}

/** True when a town founded on a claim would leave this hex legal. */
function clearOf(state: GameState, tile: Tile, claims: readonly SiteClaim[]): boolean {
  const here = tileHex(tile);
  for (const claim of claims) {
    const there = getTileAt(state.map, claim.col, claim.row);
    if (there === undefined) continue;
    if (wrappedDistance(state.map, here, tileHex(there)) < SPACING) return false;
  }
  return true;
}

/**
 * The free site nearest to `from`: within `radius` of it, or, with `radius`
 * `null`, anywhere in `sites`. Ties go to map order. `null` when none is free.
 */
export function nearestFreeSite(
  state: GameState,
  playerId: number,
  sites: readonly FoundingSite[],
  claims: readonly SiteClaim[],
  from: Tile,
  radius: number | null,
): Tile | null {
  const here = tileHex(from);
  let best: { tile: Tile; distance: number; index: number } | null = null;
  for (const site of sites) {
    const distance = wrappedDistance(state.map, here, tileHex(site.tile));
    if (radius !== null && distance > radius) continue;
    const index = tileIndex(state.map, site.tile.col, site.tile.row);
    if (best !== null && (distance > best.distance || (distance === best.distance && index > best.index))) continue;
    if (!clearOf(state, site.tile, claims)) continue;
    // Asked again of the live board: a town founded since the sitting read the
    // sites makes the ground near it illegal.
    if (foundingErrorAt(state, playerId, site.tile) !== null) continue;
    best = { tile: site.tile, distance, index };
  }
  return best?.tile ?? null;
}

/**
 * **Every site a settler of this seat is for**, in the order the module
 * docblock gives: marches, then awake settlers with no march, then queued
 * settlers, each in the board's own order (units, then towns and their queues).
 *
 * `queued` false leaves the queues' claims out (bot batch BP13). They come
 * last and change no settler's claim, so a reader that looks only at the
 * settlers' own claims (the escort plan) gets the same rows for them.
 */
export function siteClaims(
  state: GameState,
  playerId: number,
  sites: readonly FoundingSite[],
  radius: number,
  queued = true,
  /**
   * The site a town's queued settler is for, when the caller prices the ground
   * (`rankedSites`, `bot.ts`). Without it, the nearest free site. A town that
   * raises a settler for rich ground must claim that ground, or the next town
   * would raise one for it too.
   */
  choose?: (from: Tile, claims: readonly SiteClaim[]) => Tile | null,
): SiteClaim[] {
  const claims: SiteClaim[] = [];
  const standing: Unit[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId || unitDef(unit.type).foundsCity !== true) continue;
    const end = marchEndOf(unit);
    const tile = end === null ? undefined : getTileAt(state.map, end.col, end.row);
    if (tile !== undefined && foundingErrorAt(state, playerId, tile) === null && clearOf(state, tile, claims)) {
      claims.push({ col: tile.col, row: tile.row, by: 'march', unitId: unit.id, cityId: null });
      continue;
    }
    // Asleep in one of the seat's own towns: waiting for an escort (bot batch
    // BP11), so it still claims. Asleep in the field: no site, no claim.
    if (unit.sleeping !== true || inOwnTown(state, unit)) standing.push(unit);
  }
  for (const unit of standing) {
    const here = getTileAt(state.map, unit.col, unit.row);
    if (here === undefined) continue;
    const site =
      nearestFreeSite(state, playerId, sites, claims, here, radius) ??
      nearestFreeSite(state, playerId, sites, claims, here, null);
    if (site !== null) claims.push({ col: site.col, row: site.row, by: 'standing', unitId: unit.id, cityId: null });
  }
  if (!queued) return claims;
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    const centre = getTileAt(state.map, city.col, city.row);
    if (centre === undefined) continue;
    for (const item of city.queue) {
      if (item.kind !== 'unit' || unitDef(item.id).foundsCity !== true) continue;
      const site =
        choose === undefined
          ? nearestFreeSite(state, playerId, sites, claims, centre, radius)
          : choose(centre, claims);
      if (site !== null) claims.push({ col: site.col, row: site.row, by: 'queued', unitId: null, cityId: city.id });
    }
  }
  return claims;
}

/**
 * **The site a new settler raised in this town would be for**: the free site
 * nearest to the town within `radius`, after every claim of the seat. `null`
 * when every legal site in reach of the town already has a settler for it.
 */
export function freeSiteForTown(
  state: GameState,
  city: City,
  sites: readonly FoundingSite[],
  radius: number,
): Tile | null {
  const centre = getTileAt(state.map, city.col, city.row);
  if (centre === undefined) return null;
  const claims = siteClaims(state, city.ownerId, sites, radius);
  return nearestFreeSite(state, city.ownerId, sites, claims, centre, radius);
}

/** The claims of every settler of the seat but this one, for its own arm. */
export function claimsOfOthers(claims: readonly SiteClaim[], unitId: number): SiteClaim[] {
  return claims.filter((claim) => claim.unitId !== unitId);
}

/** This settler's own march claim, or `null` when it holds none. */
export function marchClaimOf(claims: readonly SiteClaim[], unitId: number): SiteClaim | null {
  return claims.find((claim) => claim.by === 'march' && claim.unitId === unitId) ?? null;
}

/** True when a town on this hex would leave every claim in `claims` legal. */
export function siteIsFree(state: GameState, tile: Tile, claims: readonly SiteClaim[]): boolean {
  return clearOf(state, tile, claims);
}


interface Survey {
  revision: number;
  read: (tile: Tile) => SiteReading;
  sites: Map<number, SiteReading>;
}
const SURVEYS = new WeakMap<ValueContext, Survey>();

/** The cheap ranking and the detailed forecast see the same explored tiles. */
export function surveyedSite(ctx: ValueContext, tile: Tile): SiteReading {
  const { state, playerId } = ctx;
  let survey = SURVEYS.get(ctx);
  if (!survey || survey.revision !== state.revision) {
    survey = { revision: state.revision, read: chartedSites(state, playerId), sites: new Map() };
    SURVEYS.set(ctx, survey);
  }
  const at = tileIndex(state.map, tile.col, tile.row);
  let site = survey.sites.get(at);
  if (!site) {
    site = survey.read(tile);
    survey.sites.set(at, site);
  }
  return site;
}

interface Job {
  tile: Tile;
  from: number;
  until: number;
}

/**
 * Only forecast shortlisted sites. Jump to the next birth or border change,
 * then fill the available jobs again. A better claim can replace
 * a job even if the town does not grow. Never collect both jobs together.
 */
export function townJobs(state: GameState, playerId: number, centre: Tile, site: SiteReading, horizon: number) {
  const key = `${playerId}/${tileIndex(state.map, centre.col, centre.row)}/${horizon}`;
  return slateMemo(state, 'revision', 'botTownJobs', key, () => projectJobs(state, playerId, centre, site, horizon));
}

function projectJobs(state: GameState, playerId: number, centre: Tile, site: SiteReading, horizon: number) {
  const known = (tile: Tile) => isExploredBy(state, playerId, tile.col, tile.row);
  const { world, city } = previewTownLand(state, playerId, centre, known);
  const claims = new Map<Tile, number>();
  const future = new Set<Tile>();
  for (const hex of site.ring) {
    const tile = world.map.tiles[hex.at]!;
    // Outpost transfers and founding bonuses take precedence over the
    // estimate that an older town may get here first.
    if (world.tileOwner[hex.at] === city.id) claims.set(tile, 0);
    else if (!hex.held && world.tileOwner[hex.at] === null) future.add(tile);
  }
  // Ask the engine for the first assignment and current rates once. Future
  // assignments use its citizen weights and only adjust food and culture
  // for the tiles that change. Future buildings and Orders are unknown.
  assignCitizens(world, city);
  const base = foldCity(world, city);
  const initialJobs = city.workedTiles.map(cell => world.map.tiles[tileIndex(world.map, cell.col, cell.row)]!);
  const extra = Math.max(0, initialJobs.length - city.population);
  const weights = citizenWeightsFor(world, playerId);
  const ranked = site.ring.map(hex => ({ hex, score: yieldScore(hex.yields, weights) }))
    .sort((a, b) => b.score - a.score || a.hex.at - b.hex.at);
  const available = new Set(assignableTiles(world, city));
  const foodAndCulture = new Map(ranked.map(({ hex }) => [world.map.tiles[hex.at]!, hex.yields]));
  const fixed = { ...base };
  for (const tile of initialJobs) {
    const worked = foodAndCulture.get(tile);
    fixed.food -= worked?.food ?? 0;
    fixed.culture -= worked?.culture ?? 0;
  }
  const jobs: Job[] = [];
  const latest = new Map<Tile, Job>();
  let turn = 0;
  let mouths = 0;
  while (turn < horizon) {
    const working = turn === 0 ? initialJobs : ranked
      .map(row => world.map.tiles[row.hex.at]!).filter(tile => available.has(tile)).slice(0, city.population + extra);
    const yields = { ...fixed };
    for (const tile of working) {
      const worked = foodAndCulture.get(tile);
      yields.food += worked?.food ?? 0;
      yields.culture += worked?.culture ?? 0;
    }
    // A newly founded town has no routes carrying food or projects using it.
    const food = channelSurplus(world, city, yields);
    const need = growthThreshold(city.population);
    const growth = food > 0 ? Math.max(1, Math.ceil((need - city.foodBasket) / food)) : Infinity;
    const border = future.size ? borderGrowth(world, city, yields) : null;
    const claim = border && border.perTurn > 0 ? Math.max(1, Math.ceil((border.cost - city.culture) / border.perTurn)) : Infinity;
    const duration = Math.min(growth, claim, horizon - turn);
    const until = turn + duration;
    mouths += city.population * duration;
    for (const tile of working) {
      const previous = latest.get(tile);
      if (previous?.until === turn) previous.until = until;
      else {
        const job = { tile, from: turn, until };
        jobs.push(job);
        latest.set(tile, job);
      }
    }
    if (until >= horizon) break;
    turn = until;
    city.foodBasket = Math.max(0, city.foodBasket + food * duration);
    city.culture += (border?.perTurn ?? 0) * duration;
    if (growth === duration) {
      city.foodBasket -= need;
      city.population++;
      city.largestSize = city.population;
      bumpEconomy(world);
    }
    if (border && claim === duration) {
      const next = bestExpansionTile(world, city, tile => future.has(tile));
      if (next && claimTile(world, city, next)) {
        if (assignableTiles(world, city).includes(next)) available.add(next);
        claims.set(next, turn);
        future.delete(next);
        city.culture -= border.cost;
        city.tilesClaimed++;
      } else {
        future.clear();
      }
    }
  }
  const start = world.map.tiles[tileIndex(world.map, centre.col, centre.row)]!;
  const centreOpen = openedResource(world, start, playerId) !== null;
  return { jobs, claims, centreOpen, population: mouths / horizon };
}

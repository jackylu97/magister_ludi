/**
 * **The improvement plan: what this empire's ground is actually worth.**
 *
 * Before this module a worker was answered by two fixed lists. *What to lay* was
 * the first row of `ai.workers.improvements` the rules would accept, so a hex
 * that wanted a mine got a farm whenever a farm was legal on it; *where to walk*
 * was `nearestWorkableTile`, so a worker crossed an empire to reach the nearest
 * hex that would take anything at all. And *how much a town wanted a worker* was
 * the flat `weights.worker` — the same eighty points for a capital ringed by
 * unploughed wheat and for a hamlet whose every hex was already improved.
 *
 * All three are the same missing thing: **nobody ever asked what the ground
 * would pay.** This module asks, once per seat per turn, and answers with a
 * scored table that the three decisions then read.
 *
 * How an entry is priced, and every step of it is somebody else's arithmetic
 * ------------------------------------------------------------------------
 * For each workable hex this empire owns or stands beside, and each improvement
 * on the seat's roster the *ground* will take (`improvementErrorAt` — the same
 * gate a worker's spade is held to), the yield delta is
 * `improvementYieldDelta(tile, id, ctx)`: the simulation's own evaluator asked
 * twice, once as the hex stands and once with the candidate on it. The context
 * is `tileContextAt`, which is the **owning town's** — so a lighthouse's food, a
 * rite's gold on a worked seam and a reveal-gated resource are all priced
 * exactly as the citizen will actually be paid, rather than through the
 * empire-wide reading that made the Lighthouse invisible to the bot (the
 * 2026-09-03 blind spot). The delta is then weighted by `explainYields`, which
 * is the same currency every other decision is priced in.
 *
 * **One entry per hex**, carrying the best improvement for it. That is not a
 * presentation choice: a worker spends its turn on *a hex*, so a table with
 * three rows for one hex would let a town's craving for workers count the same
 * ground three times.
 *
 * The second reading of the same ground (2026-09-04, re-ruled 2026-09-09)
 * -----------------------------------------------------------------------
 * A **renewal** is priced exactly as a building is: the town's own fold with the
 * technology held, against its standing fold (`renewalFoldFor`). The seat's
 * technologies plus the candidate are a `TileYieldContext`, and the simulation's
 * own evaluator is asked twice over the hexes a citizen is actually standing on
 * — so Irrigation is worth what the ploughed river banks this town *works* would
 * collect, and nothing at all to a town with none. It prices the seam a node
 * **reveals** on those same hexes by the same arithmetic and without a second
 * clause, because the reveal gate is a clause of the same context.
 *
 * That replaces a count of every farm standing or buildable in reach
 * (`surveyUpgradeSites`, which counted ground nobody works — the user's ruling of
 * 2026-09-09), and it is the same fold `plannedRiderTerms` takes per hex: a hex
 * is priced at what it pays today **plus what a technology this seat could be
 * holding inside the horizon would add to it once the spade's own improvement is
 * standing there, discounted at the turn that node would land**, so the spade
 * goes to the river bank while the beeline is still walking towards Irrigation
 * rather than after it lands. The bound was the *declared plan* until batch X1e
 * and is the *horizon* now (`reachableTechs`, the user's ruling of 2026-09-09):
 * a node one re-aim away is a node a person prices ground for.
 *
 * Why it is its own module: `value.ts` is the appraisal, `bot.ts` is the policy,
 * and this is a *reading of the board* that both the policy and the great-person
 * arm consult. It ends in a table, not in a number and not in a command, which
 * is the seam.
 */

import type { AiConfig } from './aiConfig';
import { type Appraisal, type ValueTerm, appraise, foldTerms, nest } from './decision';
import { type TileContextField, tileContextField } from './ground';
import {
  type ValueContext,
  explainActFor,
  explainEffects,
  explainPersonSpendGrant,
  researchPathForecast,
  claimedHexWorth,
  workPlacementTerms,
} from './value';
import { explainLump } from './gifts';
import {
  type YieldBag,
  delayTerm,
  explainYields,
  hammerTerm,
  newResourceTerms,
  planTurns,
  incomeTurns,
  onContext,
} from './prices';

import {
  assignableTiles,
  growthSurplus,
  growthThreshold,
  citizenWeightsFor,
  cityFocus,
  hasResource,
  improvementWouldOpenResource,
  ownedTiles,
  spawnTileFor,
  tileCopies,
  tileOwnerCityId,
  tileOwnerPlayerId,
  turnsToBuild,
  yieldScore,
} from '../sim/cities';
// `improvementCountsAs`, `improvementForResource`, `isGreatPersonWork` and
// `cityAt` came in here for `improvementOpensSeam`, the copy of `openedResource`
// batch R6 deleted. Nothing in this file assembles the improvement mapping any
// more, so they went with it.
import {
  type ImprovementId,
  chopDef,
  improvementDef,
  isCardOpenedWork,
  isImprovementId,
} from '../sim/improvementData';
import {
  chargesLeft,
  chopBaseFor,
  chopErrorAt,
  hexStanding,
  improvementCardError,
  improvementErrorAt,
  improvementLeaderError,
  repairGroundError,
  improvementGroundError,
  improvementOpenTo,
  improvementYieldDelta,
} from '../sim/improvements';
import { type Tile, getTileAt, mapRange, tileHex, tileIndex, wrappedDistance } from '../sim/map';
import { findPathToFirst } from '../sim/pathfind';
import { isExploredBy } from '../sim/visibility';
import { readCity } from '../sim/readings';
import { foldCity } from '../sim/yields/town';
import { type ResourceId, resourceDef, resourceIsVisibleTo, resourceYield } from '../sim/resourceData';
import { type CitizenFocus, type CitizenWeights, RULES } from '../sim/rulesData';
import { economyStamp, slateShadow } from '../sim/slate';
import { cardActionRule, windfallPayout } from '../sim/statecraft/evaluator';
import {
  type City,
  type GameState,
  type Player,
  type Unit,
  capitalCityOf,
  cityById,
  createCity,
  playerById,
} from '../sim/state';
import { isUnlocked, researchExpansion, researchPlan, techsShutByCharter } from '../sim/tech';
import { ALL_TECH_IDS, type TechId, techDef } from '../sim/techData';
import { TILE_YIELD_KEYS, type TileYield, emptyTileYield, featureDef } from '../sim/terrainData';
import { type UnitDef, type UnitTypeId, UNIT_TYPE_IDS, unitDef } from '../sim/unitData';
import { type TileYieldContext, cityContext, foldTile, yieldContextFor } from '../sim/yields/hex';
import { round } from './decision';
import { expectedBest, weightedHand } from './handOdds';
import { familyWork, greatPersonBag } from '../sim/greatPeople';
import { type Family, type GreatPersonId, greatPersonDef } from '../sim/greatPeopleData';

/** One thing a spade could do, and what it would be worth per turn. */
export interface PlanEntry {
  col: number;
  row: number;
  /** The improvement to lay. */
  improvement: ImprovementId;
  /** A worker can restore the original work without a charge. */
  repair?: true;
  /** What a candidate row calls it. */
  label: string;
  /** Weighted value per turn, in the one currency. Folds from `terms`. */
  value: number;
  terms: ValueTerm[];
  /**
   * The part of `value` that needs no citizen on the hex (bot batch BP13b), and the
   * terms it folds from: what the spade opens under the hex (`seamOpeningTerms`).
   * A seam the empire can draw on pays whether or not anybody works the hex; a
   * farm's food does not.
   */
  seatless: number;
  seatlessTerms: ValueTerm[];
  /**
   * The hex's yield with the improvement on it, through the owning town's own
   * context, and that town's id (bot batch BP13b). `rankPlanFor` asks that town's
   * citizen scorer about this yield. The town is `null` on ground no town owns.
   */
  improved: TileYield | null;
  town: number | null;
  /** True while no spade of this empire stands on the hex or marches to it. */
  unclaimed: boolean;
}

/** The whole table, best first, with a by-hex index for the two lookups. */
export interface ImprovementPlan {
  entries: PlanEntry[];
  /** By `tileIndex`. The entry standing on a hex, when there is one. */
  byTile: Map<number, PlanEntry>;
  /**
   * By `tileIndex`, the spades of this empire that claim the hex: the ones standing
   * on it and the ones whose march ends on it (bot batch BP13b). Written again on
   * every ask, like `unclaimed`.
   */
  claims: Map<number, number[]>;
}

/**
 * The plan for one seat, this turn.
 *
 * **Hoisted once per decision**, `valueContext`'s bargain exactly: it walks
 * every owned hex against every improvement on the roster, which is a few
 * hundred `improvementErrorAt` calls — nothing beside one end of turn, and far
 * too much to pay per candidate of a build list.
 *
 * **Remembered on this context while the economy clock stands still** (batch P2).
 * Every worker and every town choosing a build asks for the plan, and in a late game
 * more than a third of the asks find the clock where the last ask left it.
 *
 * Lifetime and reads. An entry is a function of the context's prices and memos, which
 * do not change for the life of the context, and of these, each of which moves the
 * clock when it is written:
 *
 *   - the ground: a tile's terrain and its `improvement`, `feature`, `marks` and
 *     `resource`, who owns each hex, and which hexes hold towns;
 *   - the law and the technologies that open a row, and the farm water the law gives;
 *   - each town's tile context (`cityContext`), whose reads of a piece are the list in
 *     `stepIsSeen`'s docblock;
 *   - the seams this empire holds (`hasResource`).
 *
 * The reads of a piece's position are the claims, through `spadeClaims`: the hex a
 * spade stands on and the hex its march ends on (bot batch BP13b). A plain order
 * leaves the clock still while it moves a worker, so `unclaimed` and the plan's
 * `claims` are written again on every ask, and they are the only things that are. A
 * reader must not hold a plan across a command, because the next ask writes them
 * on the same plan. No reader writes anything else on a plan, and none keeps one
 * past its own call.
 *
 * What would make this wrong is a new read of a piece's position under an entry, or
 * a write to one of the fields above that does not move the clock. The shadow check
 * (`setSlateShadow`) rebuilds the plan on every hit and throws if the two differ.
 */
export function buildImprovementPlan(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): ImprovementPlan {
  const memo = memoOf(ctx);
  const economy = economyStamp(state);
  const claims = spadeClaims(state, player.id);
  const held = memo.plan;
  if (held !== null && held.state === state && held.playerId === player.id && held.economy === economy) {
    for (const entry of held.plan.entries) {
      entry.unclaimed = !claims.has(tileIndex(state.map, entry.col, entry.row));
    }
    held.plan.claims = claims;
    if (slateShadow()) shadowCheckPlan(state, player, ctx, claims, held.plan);
    return held.plan;
  }
  const plan = walkImprovementPlan(state, player, ctx, claims);
  memo.plan = { state, playerId: player.id, economy, plan };
  return plan;
}

/** The selected worker needs only known sites within a short walk. Use the same entries as the full plan. */
export function nearbyImprovementPlan(
  state: GameState, player: Player, unit: Unit, ctx: ValueContext, radius: number,
): ImprovementPlan {
  const from = getTileAt(state.map, unit.col, unit.row)!;
  const tiles = mapRange(state.map, tileHex(from), radius)
    .filter(tile => isExploredBy(state, player.id, tile.col, tile.row));
  return walkImprovementPlan(state, player, ctx, spadeClaims(state, player.id), tiles);
}

/** The remembered plan, disbelieved. See `setSlateShadow`. */
function shadowCheckPlan(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  claims: Map<number, number[]>,
  held: ImprovementPlan,
): void {
  const remembered = JSON.stringify(held.entries);
  const fresh = JSON.stringify(walkImprovementPlan(state, player, ctx, claims).entries);
  if (remembered === fresh) return;
  throw new Error(
    `plan shadow: seat ${player.id}'s improvement plan is stale at turn ${state.turn}` +
      `\n  remembered: ${remembered.slice(0, 400)}` +
      `\n  fresh:      ${fresh.slice(0, 400)}`,
  );
}

/** The walk itself: every hex in reach against every row of the roster. */
function walkImprovementPlan(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  claims: Map<number, number[]>,
  nearby?: readonly Tile[],
): ImprovementPlan {
  // A row the leader, the cards or the tree refuse is refused on every hex, so it is
  // asked once here, and each hex asks only about its ground. Nothing writes during
  // this walk, so the answer holds for all of it.
  const roster = workRoster(ctx.ai).filter((row) => improvementOpenTo(state, player.id, row));
  const byTile = new Map<number, PlanEntry>();
  // **The ground's context, hoisted for the whole walk** (batch 9). Every hex of
  // one town prices through that town's own reading, and this walk asks a few
  // hundred hexes against every row of the roster; `tileContextField` is the
  // same answer `tileContextAt` gives, computed once per town. Its lifetime is
  // this call, which is a sweep, which is the rule.
  const ground = tileContextField(state, player.id);

  for (const tile of nearby ?? groundInReach(state, player, roster)) {
    const at = tileIndex(state.map, tile.col, tile.row);
    if (byTile.has(at) || !isExploredBy(state, player.id, tile.col, tile.row)) continue;
    const best = bestEntryOn(state, player, ctx, tile, roster, ground);
    if (best === null) continue;
    best.unclaimed = !claims.has(at);
    byTile.set(at, best);
  }
  // Best first, then by tile index — both facts about the board rather than
  // about the order a loop happened to visit hexes in, which is what keeps two
  // identical boards producing identical worker orders.
  const entries = [...byTile.entries()]
    .sort((a, b) => b[1].value - a[1].value || a[0] - b[0])
    .map(([, entry]) => entry);
  return { entries, byTile, claims };
}

/**
 * The seat's roster of improvements, read off its own configuration.
 *
 * A persona may name a different list; the list's *order* now decides nothing
 * but a tie, because the plan scores every row on every hex.
 */
function workRoster(ai: AiConfig): ImprovementId[] {
  return ai.workers.improvements.filter((id): id is ImprovementId =>
    isImprovementId(id) && improvementDef(id).greatPerson === undefined
  );
}

/**
 * Every hex this empire owns, plus the ring beside it — "owned or adjacent",
 * which is the ground a town's borders will reach next and the ground a worker
 * may legally stand on.
 *
 * Walked off the *towns* rather than over the whole map: a map sweep would be
 * the whole board per seat per turn to find the two dozen hexes that matter.
 */
function groundInReach(state: GameState, player: Player, roster: readonly ImprovementId[]): Tile[] {
  const seen = new Set<number>();
  const found: Tile[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    const centre = getTileAt(state.map, city.col, city.row);
    if (!centre) continue;
    for (const tile of mapRange(state.map, tileHex(centre), REACH)) {
      const at = tileIndex(state.map, tile.col, tile.row);
      if (seen.has(at)) continue;
      seen.add(at);
      found.push(tile);
    }
  }
  // A border work can stand further than the city can work. Explore only known tiles around its border.
  const borderReach = Math.max(0, ...roster.map(id => improvementDef(id).beyondBorders ?? 0));
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    for (const owned of ownedTiles(state, city)) {
      const ownedAt = tileIndex(state.map, owned.col, owned.row);
      if (!seen.has(ownedAt)) {
        seen.add(ownedAt);
        found.push(owned);
      }
      if (borderReach === 0) continue;
      for (const near of mapRange(state.map, tileHex(owned), borderReach)) {
        const at = tileIndex(state.map, near.col, near.row);
        if (seen.has(at) || !isExploredBy(state, player.id, near.col, near.row)) continue;
        seen.add(at);
        found.push(near);
      }
    }
  }
  return found;
}

/**
 * How far from a town centre the plan looks.
 *
 * Not a tuning knob: it is "the hexes a town could ever work, plus the ring its
 * borders might take next", which is a fact about the city radius rather than an
 * opinion about how ambitious a worker should be. The opinions are
 * `workers.planRadius` (how near a town an entry has to be to raise its craving)
 * and `workers.walkDiscount` (how far a worker will walk for one).
 */
const REACH = 3;

/**
 * **Which hexes this empire's spades have claimed, and which spades** (bot batch
 * BP13b; the user, 2026-11-16: *"a march should count as a claim"*).
 *
 * A hex is claimed by every piece with charges that stands on it, as before, and by
 * every spade whose march ends on it. Before BP13b only the first counted, so the
 * plan offered the same best hex to every worker of the seat: two or three walked
 * to it, the first laid it, and the others were re-aimed when they saw it laid,
 * often after several turns of walking.
 *
 * A march claims only for a piece that lays ground (`laysGround`): a prophet's or a
 * great person's walk is not a claim on a farm. The ids are kept so that a spade can
 * tell its own claim from another's (`rankPlanFor`), and in the units' order, which
 * is the order of the state's array.
 */
function spadeClaims(state: GameState, playerId: number): Map<number, number[]> {
  const claims = new Map<number, number[]>();
  const claim = (at: number, unitId: number): void => {
    const held = claims.get(at);
    if (held === undefined) claims.set(at, [unitId]);
    else if (!held.includes(unitId)) held.push(unitId);
  };
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    if (unit.chargesLeft === undefined) continue;
    claim(tileIndex(state.map, unit.col, unit.row), unit.id);
    const end = marchEndOf(unit);
    if (end !== null && laysGround(unitDef(unit.type))) claim(tileIndex(state.map, end.col, end.row), unit.id);
  }
  return claims;
}

/** Where a piece's standing march ends, or `null` when it carries none. */
function marchEndOf(unit: Unit): { col: number; row: number } | null {
  const path = unit.path;
  if (path === undefined || path.length === 0) return null;
  return path[path.length - 1] ?? null;
}

/** The best thing a spade could do on one hex, or `null` for nothing at all. */
function bestEntryOn(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  tile: Tile,
  roster: readonly ImprovementId[],
  ground: TileContextField,
): PlanEntry | null {
  let best: PlanEntry | null = null;
  const standing = hexStanding(state, tile);
  // The hex as it stands, read once: each entry's yield with its improvement on is
  // this plus the entry's own delta (bot batch BP13b, `PlanEntry.improved`).
  let bare: TileYield | undefined;
  const damaged = tile.damagedImprovement;
  if (damaged && standing.owner === player.id && repairGroundError(state, tile) === null) {
    bare = foldTile(tile, ground(tile));
    best = pricedEntry(state, player, ctx, tile, damaged.id, ground, bare);
    best.repair = true;
    best.label = `Repair ${best.label}`;
  }
  for (const improvement of roster) {
    if (improvement === damaged?.id && standing.owner === player.id) continue;
    if (improvementGroundError(state, player.id, tile, improvement, standing) !== null) continue;
    bare ??= foldTile(tile, ground(tile));
    const entry = pricedEntry(state, player, ctx, tile, improvement, ground, bare);
    if (best === null || entry.value > best.value) best = entry;
  }
  // A hex whose best idea is worth nothing is not an idea. Zero-value entries
  // are dropped rather than kept at zero, so a town ringed by finished ground
  // stops craving workers instead of craving them for free.
  return best !== null && best.value > 0 ? best : null;
}

/** One improvement on one hex, if the gate takes it. See `pricedEntry`. */
function improvementEntry(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  tile: Tile,
  improvement: ImprovementId,
  ground: TileContextField,
): PlanEntry | null {
  if (improvementErrorAt(state, player.id, tile, improvement) !== null) return null;
  return pricedEntry(state, player, ctx, tile, improvement, ground);
}

/**
 * One improvement the gate has taken on one hex, priced through the owning town's own context.
 *
 * `bare` is the hex's own fold as it stands, through the same context. When it is
 * given, the entry carries the hex's yield with the improvement on it and the
 * owning town (`PlanEntry.improved`, `PlanEntry.town`), which is what the worker's
 * citizen test reads. The great person's ring (`rankWorkSites`) passes none: a work
 * is not asked that question.
 */
function pricedEntry(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  tile: Tile,
  improvement: ImprovementId,
  ground: TileContextField,
  bare?: TileYield,
  /**
   * Seams to read as already held, besides the ones the empire draws on today.
   * `readOpenedGround` passes the seams an earlier hex of the same sum opens, so
   * the first copy of a luxury is paid once and not once for each hex.
   */
  alsoHeld?: ReadonlySet<ResourceId>,
): PlanEntry {
  const delta = improvementYieldDelta(tile, improvement, ground(tile));
  const yields = explainYields(bagOfTileYield(delta), ctx);
  const name = improvementDef(improvement).name;
  const terms: ValueTerm[] = [nest(`${name} on (${tile.col},${tile.row})`, yields)];
  // **The hammer premium** (batch 6): a mine's hammers shorten every engine this
  // empire is still raising. The empire reading rather than a town's — a hex in
  // the ring between two towns belongs to whichever one works it, and the plan
  // does not know which — which is the fallback `hammerPrice` states.
  const hammers = hammerTerm(delta.production ?? 0, ctx);
  if (hammers !== null) terms.push(hammers);
  // What the spade opens under the hex is the part of the entry that needs no
  // citizen (bot batch BP13b), so it is kept apart as well as folded in.
  const seatlessTerms = seamOpeningTerms(state, player, ctx, tile, improvement, alsoHeld);
  if (improvementDef(improvement).greatPerson === undefined) {
    seatlessTerms.push(...workPlacementTerms(ctx, tile, improvement, ground));
  }
  for (const term of seatlessTerms) {
    terms.push(term);
  }
  for (const term of plannedRiderTerms(ctx, tile, improvement, ground(tile))) {
    terms.push(term);
  }
  let improved: TileYield | null = null;
  if (bare !== undefined) {
    improved = emptyTileYield();
    for (const key of TILE_YIELD_KEYS) improved[key] = bare[key] + delta[key];
  }
  return {
    col: tile.col,
    row: tile.row,
    improvement,
    label: `${name} at (${tile.col},${tile.row})`,
    value: foldTerms(terms),
    terms,
    seatless: foldTerms(seatlessTerms),
    seatlessTerms,
    improved,
    town: improved === null ? null : tileOwnerCityId(state, tile.col, tile.row),
    unclaimed: true,
  };
}

/**
 * **What the spade opens under the hex**, over and above the yields it adds —
 * batch R5, and the third of the three doors a strategic resource reaches this
 * bot through.
 *
 * The other two are about ground this empire does not have yet: a site a settler
 * would walk to, and a hex a town would buy. This one is about ground it already
 * owns and has not dug. Under the copies model that is the step that actually
 * produces copies — an iron hill inside the borders arms nobody until there is a
 * mine on it — and until this term existed the bot had no reason to mine the one
 * iron hill before the eight plain ones beside it. The yield delta above does
 * count the seam's own row once the improvement opens it, which is a real pull
 * and a small one: a copy of iron is worth far more than the point of production
 * the mine prints.
 *
 * **Access, not ground** — the `held` set handed to `newResourceTerms` is what
 * this empire can already *draw on* (`hasResource`), where the settler's arm
 * passes what stands on its land (`ValueContext.realm`). Both readings are
 * argued at `newResourceTerms`, and this is the caller the distinction was
 * written for: the whole point of the spade is that the empire owns the hex and
 * cannot use what is under it.
 *
 * Three gates, and each of them is the simulation's own reading rather than a
 * guess of ours:
 *
 *   · **the improvement has to be the one that opens it**, and the seam has to
 *     be shut today. Both are `openedResource`'s own answer, asked of the hex as
 *     it stands and again of a copy with the spade's work on it
 *     (`improvementWouldOpenResource` in `cities.ts`, batch R6) — so a farm on
 *     an iron hill is told from a mine on it without this file holding a second
 *     copy of the improvement mapping, and a seam a town on the seam already
 *     opened is not paid for twice;
 *   · **the empire has to be able to name the seam** (`resourceIsVisibleTo`),
 *     the same reveal gate rule 5's context keeps. An empire that has not
 *     researched the node sees a bare hill. `openedResource` asks this too, so
 *     the line below is an early out rather than the rule — it reads the row's
 *     own public gate and states nothing of its own;
 *   · **strategic and luxury kinds.** A luxury joined in bot batch BP13b. Before
 *     it, this file left a luxury out on the grounds that the site and hex arms
 *     already pay its signature. Those arms price *owning* the ground, and their
 *     decisions are made; the spade's decision is whether to open it. With the
 *     worker's citizen test (`rankPlanFor`), an unworked plantation would
 *     otherwise count for nothing and fall below any worked farm. So the first
 *     copy of a luxury this empire cannot draw on today is priced here, through
 *     the same door and at the same `site.newLuxuryBonus` the other two arms use.
 *     Access needs no citizen, so this is part of the entry's `seatless` value.
 *     A second copy of a luxury the empire already draws on pays nothing new here,
 *     as `newResourceTerms` says; what it could fetch in a deal is not priced.
 */
function seamOpeningTerms(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  tile: Tile,
  improvement: ImprovementId,
  alsoHeld?: ReadonlySet<ResourceId>,
): ValueTerm[] {
  const seam = tile.resource;
  if (seam === undefined) return [];
  const kind = resourceDef(seam).kind;
  if (kind !== 'strategic' && kind !== 'luxury') return [];
  if (!resourceIsVisibleTo(seam, player.techsResearched)) return [];
  // Would this spade actually open it? The simulation answers, by asking
  // `openedResource` of the hex as it stands and again of a copy with the
  // improvement on it (`improvementWouldOpenResource`, batch R6). This file used
  // to restate those clauses; it no longer holds any part of the rule.
  if (!improvementWouldOpenResource(state, tile, player.id, improvement)) return [];
  const held =
    alsoHeld?.has(seam) === true || hasResource(state, player.id, seam)
      ? new Set<ResourceId>([seam])
      : new Set<ResourceId>();
  return newResourceTerms(
    ctx,
    held,
    seam,
    `the ${improvementDef(improvement).name} would open on (${tile.col},${tile.row})`,
    tileCopies(tile),
  );
}

// `improvementOpensSeam` was here and was deleted in batch R6 (`docs/flags.md`
// (oooooo)). It restated `openedResource`'s clauses because R5 could not edit
// the simulation, and its own docblock warned that a fourth clause would leave
// it stale without anyone noticing. It had in fact already disagreed with the
// simulation in two places:
//
//   · it treated any town on the seam as already opening it, where
//     `openedResource` also asks whether that town's owner holds the technology
//     the opening improvement needs;
//   · it answered "no" for a great person's work standing on a seam no
//     improvement names, which the simulation treats as opened.
//
// **Neither could fire through this file's one caller**, and that is worth
// writing down rather than glossing. `improvementEntry` returns early on
// `improvementErrorAt`, which refuses every improvement on a hex a town stands
// on, so the first case was unreachable; and every resource in the table has an
// opener today, so the second was too. Nothing was mispriced. What the two
// disagreements show is that the copy had drifted while still looking right —
// exactly the failure its own docblock predicted — which is the argument for
// composing `improvementWouldOpenResource` out of the real reading instead.

/**
 * **What this hex would collect once the plan the seat has already declared
 * comes in** — the anticipation term (ruled 2026-09-04).
 *
 * A farm on a river bank is worth two food today and three the turn Irrigation
 * lands, and a seat that is *already researching Irrigation* knows that. Pricing
 * the hex at today's yield alone sent the spade to the dry ground and left the
 * bank unploughed the whole time the beeline was walking towards the node that
 * would have paid for it.
 *
 * Three bounds, and each is the difference between an anticipation and a
 * fantasy:
 *
 *   · **a node this seat could actually reach inside the horizon** — batch X1e,
 *     and the user's ruling of 2026-09-09 (*"a human will take a suboptimal
 *     coastal spot over a slightly better inland spot if they suspect fishing
 *     boats later"*). Until that batch this was the seat's **declared plan** and
 *     nothing further, on the grounds that a bot pricing ground by what the whole
 *     tree might one day grant would price every hex the same. The bound that
 *     actually says that is the *horizon* rather than the plan:
 *     `reachableTechs` walks the tree once per sitting and keeps only the nodes
 *     whose own road lands inside `planTurns`, so a node the seat
 *     has declared for is priced at when the plan will pay for it, a node one
 *     re-aim away is priced at what its own road costs, and a node six rungs out
 *     is not priced at all;
 *   · **this improvement, on this hex, asked of the evaluator** — the rider is
 *     the hex's own fold with the node held less its fold without it, taken with
 *     the candidate improvement already standing on it (2026-09-09's ruling:
 *     *"why isn't that using the already existing logic for pricing bonuses?"*).
 *     Nothing here restates a renewal's conditions: `explainTileYield` refuses a
 *     dry hex its irrigation and a nameless seam its yield, and a condition the
 *     rules grow tomorrow is answered by the same call. The register that used to
 *     have to be kept in two places is one evaluator now;
 *   · **the delay** — the node has not landed, and how far off it is is a thing
 *     this seat can actually read: the beakers still owed for it (its own cost
 *     plus everything ahead of it on the plan, less what the pool already holds)
 *     over `ValueContext.scienceRate`. That was a flat λ until batch 2 of
 *     `docs/bot-priorities.md`; now a node two turns out barely discounts the
 *     rider and one a whole horizon away prices it at nothing, which is what the
 *     flat weight could not say. The term prints the multiplication and the
 *     turns, so a reader of the feed sees a discounted promise rather than a
 *     yield the hex does not pay.
 */
function plannedRiderTerms(
  ctx: ValueContext,
  tile: Tile,
  improvement: ImprovementId,
  ground: TileYieldContext | undefined,
): ValueTerm[] {
  const upgrades = improvementDef(improvement).upgrades ?? [];
  if (upgrades.length === 0) return [];
  const reachable = reachableTechs(ctx);
  const terms: ValueTerm[] = [];
  for (const upgrade of upgrades) {
    const landing = reachable.get(upgrade.tech);
    if (landing === undefined) continue;
    const each = explainYields(bagOfTileYield(techYieldDelta(tile, improvement, ground, upgrade.tech)), ctx);
    if (each.total === 0) continue;
    const discount = delayTerm(landing, ctx, 'the node has still to land');
    terms.push({
      label: `${techDef(upgrade.tech).name} is inside the horizon — what it would add here, discounted`,
      value: each.total * discount.value,
      parts: [...each.terms, discount],
    });
  }
  return terms;
}

/**
 * **What one technology would add to one hex** — the same two-askings-of-one-
 * evaluator `improvementYieldDelta` is, with the *context* as the what-if rather
 * than the tile.
 *
 * `TileYieldContext.techs` is the whole of what a renewal and a reveal are gated
 * on (`explainTileYield`), so the seat's list plus the candidate is the honest
 * hypothetical: ask the hex once as this empire reads it and once as it would
 * read it holding the node, and the difference is what the node pays here. A
 * renewal whose condition the hex fails, a seam this empire could not name and a
 * node that renews nothing all come back as nought without a clause of their own.
 *
 * `improvement` is what the spade would leave standing when the reading is a
 * plan entry's — a renewal pays a farm, so a bare bank has to be asked *with the
 * farm on it* or the promise reads zero — and `null` where the ground is being
 * read as it stands (the town's own worked hexes).
 */
function techYieldDelta(
  tile: Tile,
  improvement: ImprovementId | null,
  ground: TileYieldContext | undefined,
  tech: TechId,
): TileYield {
  // No context at all is the omniscient reading (mapgen and tests), which gates
  // nothing on technology and so cannot be asked this question honestly.
  if (ground === undefined) return emptyTileYield();
  const held = ground.techs;
  if (held.includes(tech)) return emptyTileYield();
  const after: TileYieldContext = { ...ground, techs: [...held, tech] };
  const subject = improvement === null ? tile : { ...tile, improvement };
  const now = foldTile(subject, ground);
  const then = foldTile(subject, after);
  const delta = emptyTileYield();
  for (const key of TILE_YIELD_KEYS) delta[key] = then[key] - now[key];
  return delta;
}


/**
 * **Every technology this seat could be holding before the horizon runs out, and
 * the turn each of them would land** — batch X1e's one new reading, and the
 * "register of intent" the ruling of 2026-09-09 asks for.
 *
 * The user's sentence is *"a human will take a suboptimal coastal spot over a
 * slightly better inland spot if they suspect fishing boats later"*, and what a
 * person suspects there is not a plan — nobody has queued Sailing — but a *road
 * short enough to be worth suspecting*. So the walk is the tree and the bound is
 * the clock:
 *
 *   · a node the seat **holds** lands at turn nought, so an arm asking this can
 *     ask one question about a farm it could lay today and a fishing boat it
 *     could lay in nine turns, and get one answer with the delay in it;
 *   · a node **on the declared plan** lands when the plan will have paid for it
 *     (everything ahead of it is paid first), because that
 *     is when this empire will actually hold it;
 *   · every **other** node lands at what its own road costs: the beakers of
 *     `researchExpansion` less progress saved on those nodes, over the science rate.
 *     That is the earliest it could arrive, which is the honest reading of a
 *     suspicion — the seat would have to re-aim, and re-aiming is free;
 *   · a node landing past `planTurns` is **absent**, not zero. The
 *     horizon is the whole bound: `delayTerm` already prices a node at the edge
 *     of it at nothing, and dropping it here keeps the walks that read this map
 *     from asking about ground no arm will ever pay for.
 *
 * Nothing is searched and no decision is looked ahead through: this is what the
 * board can already name about its own tree, which is the ruling's *"still
 * greedy"* clause. Memoised for the sitting (`PlanMemo`), because a settler
 * prices two hundred candidate sites in one decision and the tree does not move
 * between two of them.
 */
export function reachableTechs(ctx: ValueContext): ReadonlyMap<TechId, number> {
  const memo = memoOf(ctx);
  if (memo.reachable !== null) return memo.reachable;
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return new Map<TechId, number>();
  const horizon = planTurns(ctx);
  const planned = researchPathForecast(ctx, researchPlan(player)).landings;
  const landings = new Map<TechId, number>();
  // A charter technology this seat has not drafted never lands: the reducer
  // refuses it (Scientific batch S0), so it is absent, as a node past the
  // horizon is.
  const shut = techsShutByCharter(player);
  for (const tech of ALL_TECH_IDS) {
    if (player.techsResearched.includes(tech)) {
      landings.set(tech, 0);
      continue;
    }
    if (shut.includes(tech)) continue;
    let landing: number;
    if (planned.has(tech)) {
      landing = planned.get(tech)!;
    } else {
      landing = researchPathForecast(ctx, researchExpansion(ctx.state, player.id, tech)).delay;
    }
    if (landing > horizon) continue;
    landings.set(tech, landing);
  }
  memo.reachable = landings;
  return landings;
}

/**
 * **The board as it would read if every reachable node were held and the wild
 * were this seat's** — the one hypothetical the site's ground reading is asked
 * against, built once per tick of the real board's economy clock.
 *
 * Two patches, and each answers a clause of the simulation's own gate rather
 * than working around it:
 *
 *   · **the technologies.** `improvementErrorAt` refuses a fishing boat to a
 *     seat without Sailing (`improvementTechError`), so a gate asked of the real
 *     seat would answer "nothing" about exactly the ground this batch is for.
 *     The seat holds its own list plus every node inside the horizon, which is
 *     what the delays priced beside it are the delays *of*. It patches the
 *     **gate** and never the yield — see `ground` below;
 *   · **the ground.** `improvementGroundError`'s first clause is *"(c, r) is not
 *     in your territory"*, and a settle site's ring is wild by definition. A
 *     town founded there would claim it, so the hypothetical hands every
 *     unclaimed hex to a phantom town of this seat — minted by the simulation's
 *     own `createCity` on a **copy** of the state, standing off the map at
 *     (−1, −1) so no real hex ever reads as built on. Since Expansionist batch
 *     E3 it stands on the seat's capital instead, where it has one: a hex a
 *     town already stands on, and a hex the law's authority reading can find.
 *     Ground another empire holds keeps its owner, because founding here would
 *     not take it.
 *
 * The state is a shallow copy with three arrays replaced, so nothing here can
 * reach the board the decision is being made against; the slate memo hangs off
 * the state object's identity (`slate.ts`), so the hypothetical remembers its
 * own readings and poisons none of the real ones.
 */
interface SiteGround {
  state: GameState;
  playerId: number;
  ground: TileYieldContext | undefined;
  /**
   * The rows the leader, the cards and the tree open on this copy. A fact about the
   * empire rather than a hex, so `reachableGroundOn` does not ask it hex by hex. It
   * lives as long as this copy does, and the copy is rebuilt when the clock moves.
   */
  roster: readonly ImprovementId[];
}

function siteGround(ctx: ValueContext): SiteGround | null {
  const memo = memoOf(ctx);
  // The copy shares its pieces and its seats' objects with the real board, but a
  // slate hangs off the copy, and the copy's own clocks never move. So the copy is
  // only good while the real economy clock stands still. Built again when it has
  // moved, a government adopted in this sitting reaches the hypothetical too.
  const economy = economyStamp(ctx.state);
  if (memo.siteGround !== null && memo.siteGroundEconomy === economy) return memo.siteGround;
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return null;
  const reachable = reachableTechs(ctx);
  const techs = [...player.techsResearched];
  for (const tech of ALL_TECH_IDS) {
    if (reachable.has(tech) && !techs.includes(tech)) techs.push(tech);
  }
  const state: GameState = {
    ...ctx.state,
    players: ctx.state.players.map((seat) =>
      seat.id === player.id ? { ...seat, techsResearched: techs } : seat,
    ),
    cities: [...ctx.state.cities],
    tileOwner: [...ctx.state.tileOwner],
  };
  // **Standing on the seat's own capital**, where it has one (Expansionist
  // batch E3). The ground gate may read the law now (a farm's water,
  // `improvementGroundError`), the law's conditions read the authority meter,
  // and that meter reads every town's hex: a town off the map has none. The
  // capital's hex is a town's already, so the gate refuses it whether or not
  // the phantom stands there too. A seat with no town yet keeps (−1, −1).
  const seat = capitalCityOf(ctx.state, player.id);
  const phantom = createCity(
    state,
    player.id,
    'the town that would stand here',
    seat?.col ?? -1,
    seat?.row ?? -1,
  );
  for (let index = 0; index < state.tileOwner.length; index++) {
    if (state.tileOwner[index] === null) state.tileOwner[index] = phantom.id;
  }
  const held: SiteGround = {
    state,
    playerId: player.id,
    // **The gate holds the reachable nodes; the yield does not.** The delta a
    // promise is worth is read through the seat's *own* eyes (`ctx.state`, the
    // real tech list), because a seam this empire cannot name pays it nothing —
    // rule 5's ctx clause, and the very claim the settle table was corrected for
    // in X1d-ground. So a reachable node buys a hex the *right to be improved*
    // and never the sight of what is buried under it: fishing boats on fish
    // anybody can see, and no mine on iron nobody has a word for yet.
    //
    // One seam crosses that line, and it is the hypothesis being honest rather
    // than a leak (batch R6): the mine waives `requiresHills` on a hex carrying
    // a seam it alone opens, and that waiver asks whether the seat can name the
    // seam. Flat niter is the only such ground today, so a seat with Physics
    // reachable is promised a mine there. That is what "if every reachable node
    // were held" means — with Physics held the mine really is legal — and the
    // promise is the mine's own hammer alone, because the niter's yield is read
    // through the real seat's eyes below and cancels out of the delta.
    ground: yieldContextFor(ctx.state, player.id),
    roster: workRoster(ctx.ai).filter((row) => improvementOpenTo(state, player.id, row)),
  };
  memo.siteGround = held;
  memo.siteGroundEconomy = economy;
  return held;
}

/**
 * **What a hex could come to pay once the spade and the tree catch up** — one
 * promise per improvement a reachable technology would let a town lay on it.
 *
 * The ruling's second clause, said for one hex: *"a coast with four fish reads
 * four fishing boats before Sailing is chosen"*. Every figure is somebody else's
 * — `improvementErrorAt` says whether the ground would take the row (asked of
 * `siteGround`'s hypothetical, so the tech gate and the seam's reveal are the
 * simulation's own and not a second copy of them), `improvementYieldDelta` says
 * what it would pay, and `reachableTechs` says when.
 *
 * The **delta and not the total**: the hex's own yield is priced where it always
 * was, through the seat's real eyes, and this is the improvement laid on top of
 * it. A seam a reachable node would *reveal* therefore pays nothing here — it is
 * in both halves of the difference and cancels — which is deliberate: what a
 * reveal is worth is a question about the empire's whole ground, and the site
 * reading would be double-counting a thing the renewal fold already prices.
 *
 * Memoised **by hex** for the sitting rather than by site, because a settler
 * prices two hundred candidates whose rings overlap almost completely: the walk
 * is the map's workable hexes once, not once per site.
 */
interface HexPromise {
  improvement: ImprovementId;
  delta: TileYield;
  /** The turn the technology that opens it would land. Nought when held. */
  landing: number;
}

export function reachableGroundOn(ctx: ValueContext, tile: Tile): readonly HexPromise[] {
  const memo = memoOf(ctx);
  const at = tileIndex(ctx.state.map, tile.col, tile.row);
  const held = memo.ground.get(at);
  if (held !== undefined) return held;
  const hypothetical = siteGround(ctx);
  if (hypothetical === null) return [];
  const reachable = reachableTechs(ctx);
  const promises: HexPromise[] = [];
  const standing = hexStanding(hypothetical.state, tile);
  for (const improvement of hypothetical.roster) {
    const gate = improvementDef(improvement).requiresTech;
    const landing = gate === undefined ? 0 : reachable.get(gate);
    if (landing === undefined) continue;
    if (improvementGroundError(hypothetical.state, hypothetical.playerId, tile, improvement, standing) !== null) {
      continue;
    }
    promises.push({
      improvement,
      delta: improvementYieldDelta(tile, improvement, hypothetical.ground),
      landing,
    });
  }
  memo.ground.set(at, promises);
  return promises;
}


// --- what a renewal would pay -----------------------------------------------

/**
 * **What one town's ground would collect the day a node lands** — the town's own
 * fold with the technology held, against its standing fold.
 *
 * The ruling of 2026-09-09: *"why isn't that using the already existing logic for
 * pricing bonuses? All the other bonuses are priced as if they took effect
 * immediately"*. A building is priced by a hypothetical fold of the town that
 * would raise it; a renewal is priced by a hypothetical fold of the town that
 * would collect it, and the hypothetical is a **context** rather than a shelf —
 * `TileYieldContext.techs` is the seat's list plus the candidate, which is the
 * whole of what a renewal and a reveal are gated on.
 *
 * **Over the hexes a citizen is standing on**, which is the reading's entire
 * point. What it replaces (`surveyUpgradeSites`) counted every farm standing or
 * buildable within reach of a town centre, so Irrigation was worth every hex a
 * size-3 town could one day farm; this is worth what its three citizens would
 * actually collect. The centre is deliberately outside it: nothing lays an
 * improvement on a town hex, and the centre's inheritance rule would have to be
 * re-derived here to ask it — which is the one thing this module does not do.
 *
 * Ground **nobody works yet** is not silent, it is simply somebody else's
 * question: a bare river bank is the *worker plan's* entry, priced with the farm
 * on it by `plannedRiderTerms`, and counting it here as well would pay for the
 * same bank twice.
 */
interface RenewalTownFold {
  cityId: number;
  name: string;
  /** Weighted worth per turn, in the one currency. Folds from `terms`. */
  value: number;
  terms: ValueTerm[];
}

interface RenewalFold {
  /** One entry per town of this empire whose fold the node moves. */
  towns: RenewalTownFold[];
  /** The empire's total. The fold of `terms`. */
  total: number;
  terms: ValueTerm[];
}

export function renewalFoldFor(ctx: ValueContext, tech: TechId): RenewalFold {
  const memo = memoOf(ctx).renewals;
  const held = memo.get(tech);
  if (held !== undefined) return held;
  const fold = readRenewalFold(ctx, tech);
  memo.set(tech, fold);
  return fold;
}

function readRenewalFold(ctx: ValueContext, tech: TechId): RenewalFold {
  const { state } = ctx;
  const player = playerById(state, ctx.playerId);
  const towns: RenewalTownFold[] = [];
  const terms: ValueTerm[] = [];
  if (player && !player.techsResearched.includes(tech)) {
    for (const city of state.cities) {
      if (city.ownerId !== ctx.playerId) continue;
      const ground = cityContext(state, city);
      const bag = emptyTileYield();
      for (const cell of city.workedTiles) {
        const tile = getTileAt(state.map, cell.col, cell.row);
        if (!tile) continue;
        const delta = techYieldDelta(tile, null, ground, tech);
        for (const key of TILE_YIELD_KEYS) bag[key] += delta[key];
      }
      const worth = explainYields(bagOfTileYield(bag), ctx);
      if (worth.total === 0) continue;
      const term = nest(`${city.name}'s worked hexes, with the node held`, worth);
      towns.push({ cityId: city.id, name: city.name, value: worth.total, terms: worth.terms });
      terms.push(term);
    }
  }
  return { towns, total: foldTerms(terms), terms };
}

// --- what a technology lets a Worker build ----------------------------------

/**
 * One hex of this empire's land that a technology would let a Worker improve,
 * and what the work would add there each turn.
 *
 * The user's ruling of 2026-11-26 (`docs/flags.md`, "The bots' technology
 * valuation"): the beeline gave Calendar and Husbandry nothing for the
 * Plantations and Camps a Worker could build once they were learnt. The
 * renewal fold above prices only the hexes a citizen already works, with no
 * new improvement on them, so a node that opens a new improvement was worth
 * nothing for it.
 */
export interface OpenedHex {
  cityId: number;
  town: string;
  col: number;
  row: number;
  improvement: ImprovementId;
  /** What the hex would add each turn, over its best work today. The fold of `terms`. */
  gain: number;
  /** Turns a Worker takes to walk out from the town and build it, after the node lands. */
  walk: number;
  label: string;
  terms: ValueTerm[];
}

export interface OpenedGround {
  hexes: OpenedHex[];
}

/**
 * **What one technology would let a Worker build on this empire's land**, hex
 * by hex, priced by the improvement plan's own reading and memoised for the
 * sitting.
 *
 * Every figure is the plan's:
 *
 *   - the ground gate is `improvementGroundError`, as for every plan entry. So
 *     only hexes inside the borders count: the plan has no reading of ground
 *     the empire does not own yet, and this follows it;
 *   - a hex's worth is `pricedEntry`: the yield the work adds through the
 *     owning town's own context, the hammer premium, the seam it opens
 *     (`seamOpeningTerms`, which pays a luxury or a strategic resource through
 *     `newResourceTerms`), and the later technologies that would improve it;
 *   - the gain is that entry less the hex's best entry today (`bestEntryOn`
 *     with the rows the empire may build now);
 *   - a hex counts in full only where a citizen would work it with the
 *     improvement on it (`citizenWouldWork`, the worker's own rule in
 *     `rankPlanFor`), and in each town only on as many hexes as the town has
 *     citizens plus the next few (`AHEAD`, the craving's own bound in
 *     `citizenSeats`). Elsewhere only the part that needs no citizen counts:
 *     the seam it opens.
 *
 * The first copy of a luxury or a strategic resource is paid once, on the first
 * hex of the walk that opens it (`alsoHeld`); a second hex of the same kind is
 * read as a second copy, which is what `newResourceTerms` says it is.
 *
 * `walk` is the craving's own walk for a new Worker: from the owning town's
 * centre at the Worker's pace, and one turn to build. The chain adds the turn
 * the node lands.
 */
export function openedGroundFor(ctx: ValueContext, tech: TechId): OpenedGround {
  const memo = memoOf(ctx).opened;
  const held = memo.get(tech);
  if (held !== undefined) return held;
  const fresh = readOpenedGround(ctx, tech);
  memo.set(tech, fresh);
  return fresh;
}

/** One hex before the town bounds are applied. */
interface OpenedCandidate {
  tile: Tile;
  town: City;
  entry: PlanEntry;
  current: PlanEntry | null;
  /** A citizen would work the hex with the improvement on it. */
  works: boolean;
  /** The citizen's label for the line that says which reading counted the hex. */
  seat: string;
}

function readOpenedGround(ctx: ValueContext, tech: TechId): OpenedGround {
  const { state } = ctx;
  const none: OpenedGround = { hexes: [] };
  const player = playerById(state, ctx.playerId);
  if (player === undefined || player.techsResearched.includes(tech)) return none;
  // The rows this node opens, and that the leader and the cards allow this seat.
  const rows = workRoster(ctx.ai).filter(
    (row) =>
      improvementDef(row).requiresTech === tech &&
      improvementLeaderError(state, player.id, row) === null &&
      improvementCardError(state, player.id, row) === null,
  );
  if (rows.length === 0) return none;
  // The rows the seat may build today, for each hex's best entry as it stands.
  const today = workRoster(ctx.ai).filter((row) => improvementOpenTo(state, player.id, row));
  const ground = tileContextField(state, player.id);
  const stride = spadeStride(state, player.id);
  const opened = new Set<ResourceId>();
  const found: OpenedCandidate[] = [];
  for (const tile of groundInReach(state, player, rows)) {
    if (!isExploredBy(state, player.id, tile.col, tile.row)) continue;
    const standing = hexStanding(state, tile);
    let best: PlanEntry | null = null;
    let bare: TileYield | undefined;
    for (const row of rows) {
      if (improvementGroundError(state, player.id, tile, row, standing) !== null) continue;
      bare ??= foldTile(tile, ground(tile));
      const entry = pricedEntry(state, player, ctx, tile, row, ground, bare, opened);
      if (best === null || entry.value > best.value) best = entry;
    }
    if (best === null || best.town === null) continue;
    const town = cityById(state, best.town);
    if (town === undefined || town.ownerId !== player.id) continue;
    // The seam it opens is now in hand for the rest of the walk.
    const seam = tile.resource;
    if (seam !== undefined && improvementWouldOpenResource(state, tile, player.id, best.improvement)) opened.add(seam);
    const seat = citizenWouldWork(state, ctx, best);
    found.push({
      tile,
      town,
      entry: best,
      current: bestEntryOn(state, player, ctx, tile, today, ground),
      works: seat.works,
      seat: seat.label,
    });
  }
  // A town's citizens stand on so many hexes. The hexes a citizen would work
  // are ranked by what the work adds there, and only the first
  // `population + AHEAD` of each town count in full.
  const fullGain = (candidate: OpenedCandidate): number =>
    candidate.entry.value - countedToday(state, ctx, candidate.current);
  const seated = new Set<OpenedCandidate>();
  for (const town of state.cities) {
    if (town.ownerId !== player.id) continue;
    const mine = found
      .filter((candidate) => candidate.town.id === town.id && candidate.works)
      .sort(
        (a, b) =>
          fullGain(b) - fullGain(a) ||
          tileIndex(state.map, a.tile.col, a.tile.row) - tileIndex(state.map, b.tile.col, b.tile.row),
      );
    for (const candidate of mine.slice(0, Math.max(1, town.population + AHEAD))) seated.add(candidate);
  }
  const hexes: OpenedHex[] = [];
  for (const candidate of found) {
    const { tile, town, entry, current } = candidate;
    const name = improvementDef(entry.improvement!).name;
    const where = `(${tile.col},${tile.row})`;
    const full = seated.has(candidate);
    const head: ValueTerm = full
      ? { label: candidate.seat, value: 0 }
      : {
          label: candidate.works
            ? `${town.name} has more hexes like this than citizens to work them, so only the part that needs no citizen counts`
            : `${candidate.seat}, so only the part that needs no citizen counts`,
          value: 0,
        };
    const body = appraise(full ? entry.terms : entry.seatlessTerms);
    const before = full ? countedToday(state, ctx, current) : (current?.seatless ?? 0);
    const terms: ValueTerm[] = [
      head,
      nest(`the ${name} at ${where}`, body),
      {
        label: current === null ? 'less nothing: no work pays there today' : `less the best work there today: ${current.label}`,
        value: before,
        op: 'sub',
      },
    ];
    const gain = foldTerms(terms);
    if (gain <= 0) continue;
    const centre = getTileAt(state.map, town.col, town.row);
    const distance = centre === undefined ? 0 : wrappedDistance(state.map, tileHex(centre), tileHex(tile));
    hexes.push({
      cityId: town.id,
      town: town.name,
      col: tile.col,
      row: tile.row,
      improvement: entry.improvement!,
      gain,
      walk: Math.ceil(distance / stride) + 1,
      label: `a ${name} at ${where}, ${round(gain)} a turn more than the hex pays today`,
      terms,
    });
  }
  return { hexes };
}

/**
 * What a hex's best entry today counts for, by the worker's own rule
 * (`rankPlanFor`): the whole entry where a citizen would work it, and the part
 * that needs no citizen elsewhere.
 */
function countedToday(state: GameState, ctx: ValueContext, entry: PlanEntry | null): number {
  if (entry === null) return 0;
  return citizenWouldWork(state, ctx, entry).works ? entry.value : entry.seatless;
}

/**
 * The pace of the Worker a town would raise: the first row in the roster that
 * lays ground and that this seat may raise, or one hex a turn when it may raise
 * none.
 */
function spadeStride(state: GameState, playerId: number): number {
  for (const id of UNIT_TYPE_IDS) {
    const def = unitDef(id);
    if (!laysGround(def)) continue;
    if (!isUnlocked(state, playerId, 'unit', id)) continue;
    return Math.max(1, def.movement);
  }
  return 1;
}

/**
 * **The memo the sitting hangs off**, keyed by the appraisal context itself.
 *
 * Its lifetime is exactly the context's, which is one decision — `zocField`'s
 * and `tileContextField`'s rule said with a weak key rather than with a
 * parameter. The context is a photograph of the empire at an instant, so a
 * reading taken against it cannot outlive it and cannot be handed to a board that
 * has moved: when the context is dropped the memo goes with it.
 *
 * Nothing iterates either table — both are read by lookup — so no outcome can
 * depend on the order the questions were asked in (CLAUDE.md's rule 2).
 */
interface PlanMemo {
  /** Per town, the hexes a citizen works or the next few it would. */
  seats: Map<number, Set<number>>;
  /** Per node, what its renewals and reveals would pay this empire's towns. */
  renewals: Map<TechId, RenewalFold>;
  /** Per node, the hexes it would let a Worker improve (`openedGroundFor`). */
  opened: Map<TechId, OpenedGround>;
  /**
   * The seated hexes the spades on the board will lay inside the look-ahead, and the
   * plan they were walked over (bot batch BP13b, `spokenFor`).
   */
  spoken: { plan: ImprovementPlan; taken: ReadonlySet<number> } | null;
  /** Per town, its worked hexes scored on the sheet it carries (bot batch BP13b, `townSheetOf`). */
  sheets: Map<number, TownSheet>;
  /**
   * Batch X1e's three: the tree walked once (`reachableTechs`), the board it
   * would be read against (`siteGround`), and per hex the improvements a
   * reachable node would open on it (`reachableGroundOn`).
   *
   * All three are bounded by construction — the tech table once, the map's
   * arrays once, and one hex's roster once however many candidate sites ask
   * about it — which is what lets a settler price two hundred sites without
   * walking the tree two hundred times.
   */
  reachable: ReadonlyMap<TechId, number> | null;
  siteGround: SiteGround | null;
  /** The real board's economy clock when `siteGround` was built. */
  siteGroundEconomy: number;
  ground: Map<number, readonly HexPromise[]>;
  /** Every hex a citizen of this seat works or will work next (`empireSeats`). */
  empireSeats: Set<number> | null;
  /** The last plan built on this context, and what it was built on. */
  plan: { state: GameState; playerId: number; economy: number; plan: ImprovementPlan } | null;
}

const MEMOS = new WeakMap<ValueContext, PlanMemo>();

function memoOf(ctx: ValueContext): PlanMemo {
  const held = MEMOS.get(ctx);
  if (held !== undefined) return held;
  const fresh: PlanMemo = {
    seats: new Map(),
    renewals: new Map(),
    opened: new Map(),
    spoken: null,
    sheets: new Map(),
    reachable: null,
    siteGround: null,
    siteGroundEconomy: -1,
    ground: new Map(),
    empireSeats: null,
    plan: null,
  };
  MEMOS.set(ctx, fresh);
  return fresh;
}

// --- what a renewal would land on -------------------------------------------

/** A tile yield delta as a bag the appraisal weights. The keys are the voices. */
function bagOfTileYield(delta: TileYield): YieldBag {
  const bag: YieldBag = {};
  for (const key of TILE_YIELD_KEYS) bag[key] = delta[key];
  return bag;
}

// --- what the three decisions ask of it -------------------------------------

/**
 * **What one more spade would actually lay, raised in this town** — and
 * therefore how badly the town wants one.
 *
 * The ruling of 2026-09-09, in the user's own words: *"the value of a worker
 * should be the yields of the top improvable tiles based on the number of workers
 * it has"*, and *"workers early is fine, as long as those tiles will be worked"*.
 * Bot pass 3 (batch BP8; `docs/flags.md` (ooooooo) P6: *"a worker priced by the
 * improvements waiting"*, the page's *"the yield of the hexes it would improve in
 * the next 20 turns"*) made the ground the empire's and bounded the walk:
 *
 *   · **the entries it would lay, not a ranked window.** A worker is `charges`
 *     spades in a box (`UnitDef.charges`, three for a Worker) and each row costs
 *     `ImprovementDef.chargeCost`, so what one more of them is worth is the best
 *     entries its charges actually buy;
 *   · **on ground somebody will stand on.** An entry counts only on a hex a
 *     citizen of one of this seat's towns works, or one of the next few that town
 *     would work (`citizenSeats`, `population + 2` deep). Before batch BP8 only
 *     this town's own hexes counted, so a new town that could not raise a worker
 *     soon had its bare hexes priced by nobody;
 *   · **less what the spades already out, and the ones queued, will lay** (bot
 *     batch BP13b; the user, 2026-11-16: *"a worker's payoff should count the
 *     charges that will actually land"*). Each spade of this seat on the board,
 *     and each spade queued in another of its towns, walks the same list by its
 *     own landing clock, with its own remaining charges, inside the same
 *     look-ahead, and takes the entries it would lay (`spokenFor`). What it
 *     cannot reach in time stays open for the new one. From batch BP8 to BP13b
 *     the charges came off the front of the list all at once, as if each landed
 *     at once on the best hex, so a spade two continents away covered a town's
 *     ground;
 *   · **inside the next `workers.waitingTurns` turns, at the turn it lands.** The
 *     spade walks out of this town and digs one hex at a time; a hex it would
 *     reach past the bound is not one it lays. Each entry is discounted by
 *     `delayTerm` at its own landing turn.
 *
 * The whole point is still that it moves: an empire whose worked hexes wait for
 * a spade craves one in the town nearest them, and an empire whose spades
 * already have the ground covered does not.
 */
export function explainWorkerCraving(
  plan: ImprovementPlan,
  state: GameState,
  city: City,
  ctx: ValueContext,
  spade: UnitTypeId,
): Appraisal {
  const centre = getTileAt(state.map, city.col, city.row);
  if (!centre) return appraise([]);
  const def = unitDef(spade);
  const seats = empireSeats(state, ctx);
  const bound = Math.max(1, ctx.ai.workers.waitingTurns);
  const terms: ValueTerm[] = [];
  // What the spades already on the board, and the ones queued in other towns,
  // will have laid inside the look-ahead, each by its own clock.
  const taken = spokenFor(plan, state, city, ctx, seats);
  const walk: SpadeWalk = {
    from: tileHex(centre),
    clock: 0,
    charges: Math.max(1, def.charges ?? 1),
    stride: Math.max(1, def.movement),
  };
  walkTheList(plan, state, seats, taken, walk, bound, (entry, landing) => {
    const discount = delayTerm(landing, ctx, 'the spade has to walk out and dig');
    if (discount.value <= 0) return false;
    terms.push({
      label: `${entry.label} — ${round(entry.value)} a turn, ${round(landing)} turns out`,
      value: entry.value * discount.value,
      parts: [{ label: entry.label, value: entry.value }, discount],
    });
    return true;
  });
  return appraise(terms);
}

/** One spade on the craving's walk: where it is, the turn it is free, what it holds. */
interface SpadeWalk {
  from: ReturnType<typeof tileHex>;
  clock: number;
  charges: number;
  stride: number;
}

/**
 * **One spade's walk down the list** (bot batch BP13b): best first, the seated
 * entries nobody has taken, each one it can pay for and land inside `bound`.
 *
 * The rule the new spade's walk always had, now shared by every spade the craving
 * counts. The spade walks from where it is to the entry, then spends a turn digging
 * (a build takes the whole of a worker's movement, `buildImprovementAt`), so the
 * landing turn is the clock plus the walk at its stride plus one. A hex it would
 * reach past the bound is not one it lays; a nearer entry further down the list may
 * still be. `accept` may refuse an entry the walk would take (the new spade refuses
 * one its delay prices at nothing). A taken entry joins `taken`, so a later walk
 * skips it.
 */
function walkTheList(
  plan: ImprovementPlan,
  state: GameState,
  seats: ReadonlySet<number>,
  taken: Set<number>,
  walk: SpadeWalk,
  bound: number,
  accept?: (entry: PlanEntry, landing: number) => boolean,
): void {
  for (const entry of plan.entries) {
    if (walk.charges <= 0) break;
    const at = tileIndex(state.map, entry.col, entry.row);
    if (!seats.has(at) || taken.has(at)) continue;
    const tile = getTileAt(state.map, entry.col, entry.row);
    if (!tile) continue;
    // A repair spends no charge, which is why the cost is read off the entry
    // rather than assumed.
    const cost = entryChargeCost(entry);
    if (cost > walk.charges) continue;
    const hex = tileHex(tile);
    const landing = walk.clock + Math.ceil(wrappedDistance(state.map, walk.from, hex) / walk.stride) + 1;
    if (landing > bound) continue;
    if (accept !== undefined && !accept(entry, landing)) continue;
    taken.add(at);
    walk.clock = landing;
    walk.charges -= cost;
    walk.from = hex;
  }
}

/** The charges one entry costs: its row's `chargeCost`, nothing for a repair. */
function entryChargeCost(entry: PlanEntry): number {
  return entry.repair ? 0 : improvementDef(entry.improvement).chargeCost;
}

/** Every hex a citizen of this seat works or will work next, over all its towns. */
function empireSeats(state: GameState, ctx: ValueContext): Set<number> {
  const memo = memoOf(ctx);
  if (memo.empireSeats !== null) return memo.empireSeats;
  const seats = new Set<number>();
  for (const town of state.cities) {
    if (town.ownerId !== ctx.playerId) continue;
    for (const at of citizenSeats(state, town, ctx)) seats.add(at);
  }
  memo.empireSeats = seats;
  return seats;
}

/**
 * **The hexes this town's people are standing on, plus the next few they would**
 * — the bound the ruling of 2026-09-09 put on the craving.
 *
 * The ranking is the town's own and never a second opinion: `assignableTiles`
 * for what may be worked at all, `yieldScore` of the simulation's own `foldTile`
 * through the town's context for the order, ties by tile index — which is
 * `chooseCitizens`' greedy, read rather than re-implemented. Its worked list goes
 * in whole beside it, because a pinned hex is worked whatever the ranking says.
 *
 * `AHEAD` is the ruling's own "the next few": two citizens past the town's
 * present size. It is a constant rather than a knob because it is the ruling's
 * sentence, not an opinion about it — and because the *real* bound on how far a
 * craving reaches is the horizon, which the delay already applies.
 */
const AHEAD = 2;

function citizenSeats(state: GameState, city: City, ctx: ValueContext): Set<number> {
  const memo = memoOf(ctx).seats;
  const held = memo.get(city.id);
  if (held !== undefined) return held;
  const seats = new Set<number>();
  for (const cell of city.workedTiles) seats.add(tileIndex(state.map, cell.col, cell.row));
  const ground = cityContext(state, city);
  const sheet = citizenWeightsFor(state, city.ownerId);
  const ranked = assignableTiles(state, city)
    .map((tile) => ({ at: tileIndex(state.map, tile.col, tile.row), score: yieldScore(foldTile(tile, ground), sheet) }))
    .sort((a, b) => b.score - a.score || a.at - b.at);
  for (const row of ranked.slice(0, Math.max(1, city.population + AHEAD))) seats.add(row.at);
  memo.set(city.id, seats);
  return seats;
}

/**
 * **Which of the empire's seated entries the spades already out, and the ones
 * queued, will lay inside the look-ahead** (bot batch BP8; by each spade's own
 * clock since bot batch BP13b), as a set of tile indices.
 *
 * Every spade of this seat on the board walks with its **remaining** charges
 * (`Unit.chargesLeft`), at its own stride, in two steps:
 *
 *   1. **its march first.** A spade on a march (`spadeClaims`) is going to the
 *      hex its march ends on to lay it. It reaches that hex at its stride, lays
 *      the entry there if the plan holds one, and spends that entry's charges on
 *      it, seated or not, however late it lands: no other spade of the seat goes
 *      for a claimed hex. A spade with no march stands on its claim and is not
 *      bound to lay it, so its hex counts here only when the hex is seated,
 *      where the spade would lay it the next turn. Every spade takes its claim
 *      before any spade walks on, so one spade's walk never takes another's
 *      claim. So a charge is counted once: the claim's entry and the rest of the
 *      spade's charges are never both taken off the list;
 *   2. **then the list**, from its claim at the turn it is free there, by the walk
 *      the new spade takes (`walkTheList`): best first, each entry it can land
 *      inside `workers.waitingTurns`.
 *
 * A spade queued in another of the seat's towns walks from that town with its
 * row's charges, from the turn the town would finish it: the turns of each row
 * ahead of it in the queue and its own (`turnsToBuild`, the town's own reading).
 * The asking town's own queue is the question being asked, so it does not count.
 *
 * What each spade takes is what the craving's walk would lay with it, which is
 * the stated crude half: a real worker ranks by worth over the walk
 * (`rankPlanFor`) and may lay unseated ground too, and the distance is the map's,
 * not the route's.
 *
 * **When it is read, and how it can be stale.** The board's spades are walked once
 * a plan: again whenever the economy clock moves and the plan is rebuilt, and not
 * between two asks on the same plan. A spade ordered to march in this sitting
 * keeps its old claim in this reading until the next rebuild or the next sitting,
 * which is the bargain the count of charges had before (once a sitting). The
 * queues are read on every ask, because a town choosing a spade in this sitting
 * changes them.
 */
function spokenFor(
  plan: ImprovementPlan,
  state: GameState,
  city: City,
  ctx: ValueContext,
  seats: ReadonlySet<number>,
): Set<number> {
  const memo = memoOf(ctx);
  const bound = Math.max(1, ctx.ai.workers.waitingTurns);
  if (memo.spoken === null || memo.spoken.plan !== plan) {
    const taken = new Set<number>();
    const walks: SpadeWalk[] = [];
    for (const unit of state.units) {
      if (unit.ownerId !== ctx.playerId) continue;
      const def = unitDef(unit.type);
      if (!laysGround(def)) continue;
      const tile = getTileAt(state.map, unit.col, unit.row);
      if (!tile) continue;
      const stride = Math.max(1, def.movement);
      const end = marchEndOf(unit);
      const claimTile = end === null ? tile : getTileAt(state.map, end.col, end.row) ?? tile;
      const claimHex = tileHex(claimTile);
      const walk: SpadeWalk = {
        from: claimHex,
        clock: Math.ceil(wrappedDistance(state.map, tileHex(tile), claimHex) / stride),
        charges: chargesLeft(unit),
        stride,
      };
      const at = tileIndex(state.map, claimTile.col, claimTile.row);
      const entry = plan.byTile.get(at);
      const committed = end !== null || seats.has(at);
      if (committed && entry !== undefined && !taken.has(at) && entryChargeCost(entry) <= walk.charges) {
        taken.add(at);
        walk.charges -= entryChargeCost(entry);
        walk.clock += 1;
      }
      walks.push(walk);
    }
    for (const walk of walks) walkTheList(plan, state, seats, taken, walk, bound);
    memo.spoken = { plan, taken };
  }
  const taken = new Set(memo.spoken.taken);
  for (const town of state.cities) {
    if (town.ownerId !== ctx.playerId || town.id === city.id) continue;
    const centre = getTileAt(state.map, town.col, town.row);
    if (!centre) continue;
    // Most queues hold no spade, and timing a queue costs a fold of the town
    // for each row, so a queue is timed only when a spade is in it.
    if (!town.queue.some((item) => item.kind === 'unit' && laysGround(unitDef(item.id)))) continue;
    const quote = readCity(state, town);
    let ready = 0;
    for (let index = 0; index < town.queue.length; index++) {
      const item = town.queue[index]!;
      const turns = turnsToBuild(state, town, item, index, quote);
      // A row the town cannot finish holds up everything behind it.
      if (turns === null) break;
      ready += turns;
      if (ready > bound) break;
      if (item.kind !== 'unit') continue;
      const row = unitDef(item.id);
      if (!laysGround(row)) continue;
      walkTheList(plan, state, seats, taken, {
        from: tileHex(centre),
        clock: ready,
        charges: Math.max(1, row.charges ?? 1),
        stride: Math.max(1, row.movement),
      }, bound);
    }
  }
  return taken;
}

/**
 * Is this row the piece that lays farms and mines — as opposed to the other
 * things in the roster that also carry charges?
 *
 * `isPlainBuilder`'s sentence (`bot.ts`), read off the row's own markers and
 * never off a type name. Written here rather than imported because that one is
 * private to the policy and this is a reading of the board — the same split
 * `src/arenaPage/run.ts` makes for the same reason.
 */
function laysGround(def: UnitDef): boolean {
  if (def.charges === undefined) return false;
  if (def.foundsCity === true) return false;
  if (def.greatWork === true) return false;
  if (def.prophesies === true) return false;
  if (def.proclaims === true) return false;
  return true;
}

/**
 * The entry a worker standing here should walk to (or act on where it stands),
 * **distance-discounted**, or `null` when the plan has nothing for it.
 *
 * `value / (1 + hexes × workers.walkDiscount)`: a hex under the piece's feet is
 * worth its whole value, and one six hexes away is worth what is left of it
 * after the walk. That is what replaces `nearestWorkableTile`, which sorted by
 * distance alone and so sent a worker past a wheat field to reach a tundra hex
 * that happened to be nearer.
 *
 * **Only hexes no other spade has claimed** (`PlanEntry.unclaimed`, the plan's
 * `claims`), so two workers do not both walk to the same wheat. A claim is a spade
 * standing on the hex or a spade's march ending on it (bot batch BP13b). The piece's
 * own hex and its own march end are its own claim, so a worker asked again keeps
 * its target in view.
 *
 * **Counted in full only where a citizen will work it** (bot batch BP13b; the user,
 * 2026-11-16: *"the most valuable unimproved hex should be worked over a less
 * valuable unimproved hex"*, ruled as "the choice shares the city's rule"). Each
 * entry asks the owning town's own citizen scorer whether a citizen would work the
 * hex with the improvement on it (`citizenWouldWork`). If yes, the entry counts in
 * full, whether or not a citizen stands on the hex today. If no, only the part that
 * needs no citizen counts (`PlanEntry.seatless`: the seam it opens), and an entry
 * with no such part is not on the list. The first line of each row says which.
 * A hex that the town's next citizen would work counts from the turn that citizen
 * is born (`nextCitizenTurns`).
 */
export function rankPlanFor(
  plan: ImprovementPlan,
  state: GameState,
  unit: Unit,
  ctx: ValueContext,
): PlanRow[] {
  const from = getTileAt(state.map, unit.col, unit.row);
  if (!from) return [];
  const here = tileHex(from);
  const at = tileIndex(state.map, unit.col, unit.row);
  const end = marchEndOf(unit);
  const ownEnd = end === null ? -1 : tileIndex(state.map, end.col, end.row);
  const ranked: PlanRow[] = [];
  for (const entry of plan.entries) {
    const tile = getTileAt(state.map, entry.col, entry.row);
    if (!tile) continue;
    const on = tileIndex(state.map, entry.col, entry.row);
    // The hex the piece is standing on, and the hex its own march ends on, are
    // never "claimed by somebody else": they are claimed by *this* piece, which is
    // the one worker allowed to want them.
    if (on !== at && on !== ownEnd && claimedByAnother(plan, on, unit.id)) continue;
    let counted = entry.value;
    let body: readonly ValueTerm[] = entry.terms;
    const head: ValueTerm[] = [];
    const seat = citizenWouldWork(state, ctx, entry);
    // A line that scores nothing, at the head of the fold: it says which reading
    // the row was counted by and changes no figure.
    head.push({ label: seat.label, value: 0 });
    const born = seat.works ? null : nextCitizenTurns(state, ctx, entry);
    if (born !== null) {
      // No citizen works it today, and the next one to be born would.
      const share = delayTerm(born, ctx, 'the next citizen works it, and has to be born');
      const waits = entry.value - entry.seatless;
      counted = entry.seatless + waits * share.value;
      body = [
        ...entry.seatlessTerms,
        { label: 'what it pays a citizen', value: waits * share.value, parts: [{ label: 'a turn', value: waits }, share] },
      ];
    } else if (!seat.works) {
      counted = entry.seatless;
      body = entry.seatlessTerms;
      if (entry.value !== entry.seatless) {
        head.push({
          label: `the ${round(entry.value - entry.seatless)} a turn it would pay a citizen counts for nothing`,
          value: 0,
        });
      }
    }
    if (counted <= 0) continue;
    const distance = wrappedDistance(state.map, here, tileHex(tile));
    const discount = 1 + distance * ctx.ai.workers.walkDiscount;
    const walk: ValueTerm = {
      label:
        distance === 0
          ? 'under its feet — no walk to discount'
          : `÷ ${round(discount)} — ${distance} hexes of walking at ${round(ctx.ai.workers.walkDiscount)} a hex`,
      value: discount,
      op: 'div',
    };
    ranked.push({ entry, score: counted / discount, distance, terms: [...head, ...body, walk], walk });
  }
  ranked.sort(
    (a, b) =>
      b.score - a.score ||
      a.distance - b.distance ||
      tileIndex(state.map, a.entry.col, a.entry.row) - tileIndex(state.map, b.entry.col, b.entry.row),
  );
  return ranked;
}

/** One row of `rankPlanFor`: an entry, and its score after the straight-line walk. */
export interface PlanRow {
  entry: PlanEntry;
  score: number;
  distance: number;
  terms: ValueTerm[];
  /** The line of `terms` that charges the walk, so `timedWalk` can replace it. */
  walk: ValueTerm;
}

/** What a row would score with no walk at all, which no route can beat. */
export function walklessScore(row: { terms: readonly ValueTerm[]; walk: ValueTerm }): number {
  return foldTerms(row.terms.filter((term) => term !== row.walk));
}

/**
 * **A row with its real walk in place of the straight-line one** (step 5 of
 * `docs/plans/bot-decision-forecasts.md`). `wait` is the turns until this worker can
 * do the work: nought when it can this turn. Two things are charged:
 *
 *   - the worker's own time, at the rate the straight-line estimate uses, with a turn
 *     counted as the hexes it could have walked;
 *   - the turns the hex does not pay (`delayTerm`).
 */
export function timedWalk(
  row: { terms: readonly ValueTerm[]; walk: ValueTerm },
  unit: Unit,
  wait: number,
  ctx: ValueContext,
): { terms: ValueTerm[]; score: number } {
  const spent = 1 + wait * Math.max(1, unitDef(unit.type).movement) * ctx.ai.workers.walkDiscount;
  const terms = row.terms.flatMap((term): ValueTerm[] =>
    term !== row.walk
      ? [term]
      : wait <= 0
        ? [{ label: 'it can do the work this turn', value: 1, op: 'div' }]
        : [
            { label: `÷ ${round(spent)}: ${wait} turns of the worker's time`, value: spent, op: 'div' },
            delayTerm(wait, ctx, 'the worker has to get there'),
          ],
  );
  return { terms, score: foldTerms(terms) };
}

/** One hex a worker could clear of its forest or jungle, and what that is worth to it. */
export interface ChopRow {
  col: number;
  row: number;
  label: string;
  score: number;
  distance: number;
  terms: ValueTerm[];
  /** The line of `terms` that charges the walk, as in `PlanRow`. */
  walk: ValueTerm;
}

/**
 * **The hexes this worker could clear**, best first, in the improvement plan's
 * own currency: points a turn for each charge, after the walk (2026-12-28). The
 * bot had no reading of a chop before.
 *
 * There are two reasons to clear a hex, and the better one is the row:
 *   - **the timber alone**: the hammers it banks now, with every card on the
 *     occasion (`windfallPayout`), read as a gift paid once, and less the lumber
 *     camp the hex could have had;
 *   - **the better work the cleared ground takes** (the user, 2026-12-28:
 *     *"clearing a forest should also be used to place an improvement that would
 *     be better than a lumber camp"*). The row counts the timber, the change in
 *     the hex itself and that work. It costs a second charge, so it pays what the
 *     best other job (`elsewhere`) would have earned with it. The lumber camp is
 *     a row of the improvement plan, so the caller's bar compares the two.
 *
 * Kept apart from the plan's entries, which the build list and the chains read as
 * ground that waits for an improvement. Hexes with work on them are left alone.
 */
export function rankChops(
  plan: ImprovementPlan,
  state: GameState,
  player: Player,
  unit: Unit,
  ctx: ValueContext,
  /** The best row of the plan on any hex but this one: what a second charge would earn. */
  elsewhere: (col: number, row: number) => number,
): ChopRow[] {
  const from = getTileAt(state.map, unit.col, unit.row);
  if (!from) return [];
  const here = tileHex(from);
  const at = tileIndex(state.map, unit.col, unit.row);
  const end = marchEndOf(unit);
  const ownEnd = end === null ? -1 : tileIndex(state.map, end.col, end.row);
  const free = cardActionRule(state, player.id, 'freeChop');
  const roster = workRoster(ctx.ai).filter((row) => improvementOpenTo(state, player.id, row));
  // The works that stand only among trees, for `camp` below. A work that a card
  // opens is left out, because the seat may never hold the card.
  const needTrees = workRoster(ctx.ai).filter((id) => {
    const on = improvementDef(id).validFeatures;
    return on !== undefined && !on.includes('none') && !isCardOpenedWork(id);
  });
  const ground = tileContextField(state, player.id);
  const rows: ChopRow[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    for (const tile of ownedTiles(state, city)) {
      const cost = chopDef(tile.feature)?.chargeCost;
      if (cost === undefined || tile.improvement !== undefined) continue;
      if (!free && chargesLeft(unit) < cost) continue;
      const on = tileIndex(state.map, tile.col, tile.row);
      if (on !== at && on !== ownEnd && claimedByAnother(plan, on, unit.id)) continue;
      if (chopErrorAt(state, player.id, tile) !== null) continue;
      const base = chopBaseFor(state, player.id, tile.feature).production;
      const paid = windfallPayout(state, player.id, 'chop', base, 0, {}, 'fixedGrantsOnly').amount;
      const terms: ValueTerm[] = [nest(`${paid} hammers for ${city.name}, once`, explainLump({ production: paid }, ctx))];
      // The same premium a mine's hammers carry: they shorten what the town is raising.
      const premium = hammerTerm(paid / incomeTurns(ctx), ctx, city);
      if (premium !== null) terms.push(premium);
      const bare: Tile = { ...tile, feature: 'none' };
      const was = foldTile(tile, ground(tile));
      const now = foldTile(bare, ground(tile));
      const change = emptyTileYield();
      for (const key of TILE_YIELD_KEYS) change[key] = now[key] - was[key];
      const lost = nest('what the hex pays without the trees', explainYields(bagOfTileYield(change), ctx));
      const worked = city.workedTiles.some((cell) => cell.col === tile.col && cell.row === tile.row);
      // Each work counts in full only where a citizen would work the hex with it,
      // which is the improvement plan's own rule (`rankPlanFor`).
      const counted = (entry: PlanEntry | null | undefined): number =>
        !entry ? 0 : citizenWouldWork(state, ctx, entry).works ? entry.value : entry.seatless;
      // Trees do not grow back, so the lumber camp counts even before the seat knows
      // how to build it. If no citizen would work it today, it counts at the share
      // the sheet gives a hex the town has not grown into.
      let camp = 0;
      for (const id of needTrees) {
        if (improvementGroundError(state, player.id, tile, id) !== null) continue;
        const entry = pricedEntry(state, player, ctx, tile, id, ground, was);
        const share = citizenWouldWork(state, ctx, entry).works ? 1 : ctx.ai.score.hexAheadShare;
        camp = Math.max(camp, entry.value * share);
      }
      const next = bestEntryOn(state, player, ctx, bare, roster, ground);
      const better = counted(next);
      const seated = worked || (next !== null && citizenWouldWork(state, ctx, next).works);
      const distance = wrappedDistance(state.map, here, tileHex(tile));
      const discount = 1 + distance * ctx.ai.workers.walkDiscount;
      const walk: ValueTerm = { label: `÷ ${round(discount)}: ${distance} hexes of walking`, value: discount, op: 'div' };

      const alone = [...terms];
      if (worked) alone.push(lost);
      const forgone = camp - Math.max(0, better + (better > 0 ? lost.value : 0));
      const without: ValueTerm = { label: 'the work that needs the trees, over the best work without them', value: -forgone };
      if (forgone > 0) alone.push(without);
      alone.push(walk);

      let chosen = alone;
      if (next !== null && better > 0) {
        const cleared = [...terms];
        if (seated) cleared.push(lost);
        cleared.push({ label: `${next.label}, on the cleared ground`, value: better });
        if (forgone > 0) cleared.push(without);
        cleared.push(walk);
        cleared.push({ label: 'the second charge, at what the best other job would pay', value: -elsewhere(tile.col, tile.row) });
        if (foldTerms(cleared) > foldTerms(alone)) chosen = cleared;
      }
      const score = foldTerms(chosen);
      if (score <= 0) continue;
      const name = featureDef(tile.feature).name.toLowerCase();
      rows.push({ col: tile.col, row: tile.row, label: `Clear the ${name} at (${tile.col},${tile.row})`, score, distance, terms: chosen, walk });
    }
  }
  return rows.sort(
    (a, b) =>
      b.score - a.score ||
      a.distance - b.distance ||
      tileIndex(state.map, a.col, a.row) - tileIndex(state.map, b.col, b.row),
  );
}

/** True when a spade other than `unitId` stands on this hex or marches to it. */
function claimedByAnother(plan: ImprovementPlan, at: number, unitId: number): boolean {
  const claimants = plan.claims.get(at);
  if (claimants === undefined) return false;
  return claimants.some((id) => id !== unitId);
}

/** A hex and its score on one sheet, as the citizen scorer orders them. */
interface ScoredHex {
  at: number;
  score: number;
}

/**
 * Does `a` take a seat before `b`? The simulation's own order (`chooseCitizens`):
 * the higher score first, and on a tie the lower tile index.
 */
function outranks(a: ScoredHex, b: ScoredHex): boolean {
  return a.score > b.score || (a.score === b.score && a.at < b.at);
}

/**
 * **One town's worked hexes, scored on the sheet the town carries** (bot batch
 * BP13b), remembered on the context while the economy clock and the town's focus
 * stand still.
 *
 * The sheet is the default sheet at the owner's age (`citizenWeightsFor`) for a
 * town on the balanced ordering and the town's focus sheet otherwise
 * (`citizenFocusWeights`), read off `City.focus`. The memo also checks the
 * sheet itself, because a technology can move the owner's age without moving
 * a citizen. The scorer is the simulation's own (`yieldScore` over `foldTile` in
 * the town's context), so the reading is the one `assignCitizens` makes. The town's
 * own hex is not a seat.
 */
interface TownSheet {
  economy: number;
  focus: CitizenFocus;
  weights: CitizenWeights;
  /** Worked hex index to its score on the sheet. */
  worked: Map<number, number>;
  /** The worked hex every other worked hex outranks, or `null` when the town works none. */
  weakest: ScoredHex | null;
  /** The hexes the town may work at all (`assignableTiles`). */
  assignable: Set<number>;
  /** The best hex the town may work and does not; read only when a question needs it. */
  idle: ScoredHex | null | undefined;
  /** Turns to the next citizen, or `null` when the town is not growing. Read like `idle`. */
  born?: number | null;
}

function townSheetOf(state: GameState, ctx: ValueContext, town: City): TownSheet {
  const memo = memoOf(ctx).sheets;
  const economy = economyStamp(state);
  const focus = cityFocus(town);
  const weights =
    focus === 'default' ? citizenWeightsFor(state, town.ownerId) : RULES.cities.citizenFocusWeights[focus];
  const held = memo.get(town.id);
  if (
    held !== undefined &&
    held.economy === economy &&
    held.focus === focus &&
    TILE_YIELD_KEYS.every((key) => held.weights[key] === weights[key])
  ) {
    return held;
  }
  const ground = cityContext(state, town);
  const worked = new Map<number, number>();
  let weakest: ScoredHex | null = null;
  for (const cell of town.workedTiles) {
    if (cell.col === town.col && cell.row === town.row) continue;
    const tile = getTileAt(state.map, cell.col, cell.row);
    if (!tile) continue;
    const hex: ScoredHex = {
      at: tileIndex(state.map, tile.col, tile.row),
      score: yieldScore(foldTile(tile, ground), weights),
    };
    worked.set(hex.at, hex.score);
    if (weakest === null || outranks(weakest, hex)) weakest = hex;
  }
  const assignable = new Set<number>();
  for (const tile of assignableTiles(state, town)) assignable.add(tileIndex(state.map, tile.col, tile.row));
  const sheet: TownSheet = { economy, focus, weights, worked, weakest, assignable, idle: undefined };
  memo.set(town.id, sheet);
  return sheet;
}

/** The best hex this town may work and does not, on its sheet, or `null`. */
function idleHexOf(state: GameState, town: City, sheet: TownSheet): ScoredHex | null {
  if (sheet.idle !== undefined) return sheet.idle;
  const ground = cityContext(state, town);
  let best: ScoredHex | null = null;
  for (const tile of assignableTiles(state, town)) {
    const at = tileIndex(state.map, tile.col, tile.row);
    if (sheet.worked.has(at)) continue;
    const hex: ScoredHex = { at, score: yieldScore(foldTile(tile, ground), sheet.weights) };
    if (best === null || outranks(hex, best)) best = hex;
  }
  sheet.idle = best;
  return best;
}

/**
 * **The turns until the town's next citizen is born and works this hex**, or `null`
 * when it would not: the town is not growing, or it has a better hex free. Asked only
 * of a hex that no citizen would work today (`citizenWouldWork`).
 */
function nextCitizenTurns(state: GameState, ctx: ValueContext, entry: PlanEntry): number | null {
  const town = entry.town === null ? undefined : cityById(state, entry.town);
  if (town === undefined || town.ownerId !== ctx.playerId || entry.improved === null) return null;
  if (town.avoidGrowth === true) return null;
  const sheet = townSheetOf(state, ctx, town);
  const at = tileIndex(state.map, entry.col, entry.row);
  if (!sheet.assignable.has(at) || sheet.worked.has(at)) return null;
  const idle = idleHexOf(state, town, sheet);
  if (idle !== null && idle.at !== at && !outranks({ at, score: yieldScore(entry.improved, sheet.weights) }, idle)) return null;
  if (sheet.born === undefined) {
    const surplus = growthSurplus(state, town, foldCity(state, town, [], null, readCity(state, town)));
    sheet.born = surplus <= 0 ? null : Math.ceil(Math.max(0, growthThreshold(town.population) - town.foodBasket) / surplus);
  }
  return sheet.born;
}

/** The sheet's name, as a sentence says it. */
function sheetWords(focus: CitizenFocus): string {
  return focus === 'default' ? 'balanced' : focus;
}

/** A tile index as the feed prints a hex. */
function hexWords(state: GameState, at: number): string {
  const tile = state.map.tiles[at];
  return tile === undefined ? `#${at}` : `(${tile.col},${tile.row})`;
}

/**
 * **Would a citizen work this hex with the improvement on it?** (bot batch BP13b,
 * the ruling "the choice shares the city's rule".) The worker's question, put to the
 * owning town's own citizen scorer, and the sentence that says the answer.
 *
 *   - **A hex the town does not work today**: yes when the hex, improved, outranks
 *     the weakest hex the town works, on the town's sheet. A citizen would then move
 *     onto it.
 *   - **A hex the town works today**: yes when the improvement keeps its score or
 *     raises it, or when the improved hex still outranks the best hex the town could
 *     work instead. A row that takes away what the sheet weighs (a lumbermill that
 *     costs a forest its food) can send the citizen off.
 *   - **No** on ground no town of this seat owns, on a hex outside the ones the town
 *     may work (`assignableTiles`), and in a town that works no hex but its own.
 *
 * **What it reads, and when it can be stale.** The hex's improved yield and its
 * town come with the plan entry, which is remembered on the economy clock. The
 * town's worked hexes, scored on its sheet, are remembered on the context while
 * the clock and the town's focus stand still (`townSheetOf`). A citizen moved by
 * `assignCitizens` moves the clock, and the focus is in the key, so the reading is
 * the town as it stands at every ask. Two things it does not read:
 *
 *   - a town that has grown since it was last assigned has an empty seat until the
 *     turn's sweep fills it (`focusTable`'s seat count explains why), and this
 *     reading compares against the hexes worked, so a hex that would fill that
 *     seat is seen one turn late;
 *   - the production lean a town takes while growth is halted (a settler at the
 *     head of its queue, `citizenLean` in `cities.ts`) is not the town's sheet
 *     here, because the build is short and the improvement outlives it.
 */
export function citizenWouldWork(
  state: GameState,
  ctx: ValueContext,
  entry: PlanEntry,
): { works: boolean; label: string } {
  const where = `(${entry.col},${entry.row})`;
  const name = improvementDef(entry.improvement).name;
  const town = entry.town === null ? undefined : cityById(state, entry.town);
  if (town === undefined || town.ownerId !== ctx.playerId || entry.improved === null) {
    return { works: false, label: `no town of ours can put a citizen on ${where}` };
  }
  const sheet = townSheetOf(state, ctx, town);
  const at = tileIndex(state.map, entry.col, entry.row);
  if (!sheet.assignable.has(at)) {
    return { works: false, label: `${where} is not a hex ${town.name} may work` };
  }
  const mine: ScoredHex = { at, score: yieldScore(entry.improved, sheet.weights) };
  const on = `on ${town.name}'s ${sheetWords(sheet.focus)} sheet`;
  const now = sheet.worked.get(at);
  if (now !== undefined) {
    if (mine.score >= now) {
      return {
        works: true,
        label: `a citizen of ${town.name} works ${where}, and with the ${name} it scores ${round(mine.score)} ${on}, up from ${round(now)}`,
      };
    }
    const idle = idleHexOf(state, town, sheet);
    if (idle === null || outranks(mine, idle)) {
      return {
        works: true,
        label: `a citizen of ${town.name} works ${where}, and with the ${name} it still beats every hex the town leaves idle ${on}`,
      };
    }
    return {
      works: false,
      label:
        `with the ${name} on it, ${where} scores ${round(mine.score)} ${on}, under ${hexWords(state, idle.at)} ` +
        `at ${round(idle.score)}: its citizen would move off`,
    };
  }
  const weakest = sheet.weakest;
  if (weakest === null) {
    return { works: false, label: `${town.name} works no hex but its own, so no citizen would move to ${where}` };
  }
  if (outranks(mine, weakest)) {
    return {
      works: true,
      label:
        `with the ${name} on it, a citizen of ${town.name} would work ${where}: it scores ${round(mine.score)} ${on}, ` +
        `over the weakest hex the town works, ${hexWords(state, weakest.at)} at ${round(weakest.score)}`,
    };
  }
  return {
    works: false,
    label:
      `with the ${name} on it, ${where} scores ${round(mine.score)} ${on}, not over the weakest hex the town works, ` +
      `${hexWords(state, weakest.at)} at ${round(weakest.score)}: no citizen would move to it`,
  };
}

/**
 * The hexes one **named** improvement would be worth most on, best first — the
 * great person's half of the plan.
 *
 * A work is not on the worker's roster (an academy is not something a spade
 * lays), so it cannot come out of the shared table; but it is priced by exactly
 * the same arithmetic, which is what lets "plant the work here" be compared
 * against "spend the person now" in one currency. The search is a ring around
 * the piece, because a great person walks like anything else and a work twenty
 * hexes away is a work in somebody else's empire.
 *
 * **Plus the two gifts a work makes that a spade does not** (`workGifts`), which
 * the great person's arm used to price at nothing at all.
 */
export function rankWorkSites(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  improvement: ImprovementId,
  unit: Pick<Unit, 'col' | 'row'>,
  radius: number,
): { entry: PlanEntry; score: number; distance: number; terms: ValueTerm[] }[] {
  const from = getTileAt(state.map, unit.col, unit.row);
  if (!from) return [];
  const here = tileHex(from);
  // One reading of "is this seam already in our hands" per *kind*, not per hex:
  // `hasResource` sweeps the whole map, and the answer is a fact about the
  // empire that cannot change while this ring is being walked. A cache, never an
  // iteration — nothing downstream reads its order.
  const held = new Map<ResourceId, boolean>();
  // The ring's contexts, hoisted for this walk exactly as the plan hoists them
  // for its own (batch 9) — one reading per town rather than one per hex.
  const ground = tileContextField(state, player.id);
  const ranked: { entry: PlanEntry; score: number; distance: number; terms: ValueTerm[] }[] = [];
  for (const tile of mapRange(state.map, here, radius)) {
    const entry = improvementEntry(state, player, ctx, tile, improvement, ground);
    if (entry === null) continue;
    const distance = wrappedDistance(state.map, here, tileHex(tile));
    const discount = 1 + distance * ctx.ai.workers.walkDiscount;
    const terms: ValueTerm[] = [
      ...entry.terms,
      ...workGifts(state, player, ctx, tile, improvement, held),
      {
        label:
          distance === 0
            ? 'under its feet — no walk to discount'
            : `÷ ${round(discount)} — ${distance} hexes of walking`,
        value: discount,
        op: 'div',
      },
    ];
    // The fold **is** the score (`decision.ts`' first rule): the gifts are adds
    // ahead of the walk's divide, so the discount reaches them exactly as it
    // reaches the ground's own value.
    ranked.push({ entry, score: foldTerms(terms), distance, terms });
  }
  ranked.sort(
    (a, b) =>
      b.score - a.score ||
      a.distance - b.distance ||
      tileIndex(state.map, a.entry.col, a.entry.row) - tileIndex(state.map, b.entry.col, b.entry.row),
  );
  return ranked;
}

// The offer, a reroll, a purchase and the research gate all value the same
// choice. Each family starts on the same tile for this decision.
const PERSON_CHOICES = new WeakMap<ValueContext, Map<Family, Appraisal>>();
const NEXT_PERSON_MEMO = new WeakMap<ValueContext, Appraisal>();
const NEXT_SCHOLAR_MEMO = new WeakMap<ValueContext, Appraisal>();

// Check routes only for works that could beat the act. As in the unit's
// turn, the current tile needs no route and uses none of the search budget.
function reachableWork(ctx: ValueContext, player: Player, work: ImprovementId, start: Tile, act: Appraisal | null) {
  const { state, ai } = ctx;
  const sites = rankWorkSites(state, player, ctx, work, start, ai.workers.searchRadius);
  const goals: Tile[] = [];
  let standing: (typeof sites)[number] | undefined;
  for (const site of sites) {
    if (act && site.score <= act.total) break;
    if (site.distance === 0) {
      standing = site;
      break;
    }
    if (goals.length < ai.search.pathProbes) goals.push(getTileAt(state.map, site.entry.col, site.entry.row)!);
  }
  if (!goals.length) return standing;
  const def = unitDef('greatPerson');
  const mover: Unit = {
    id: state.nextEntityId, ownerId: player.id, type: 'greatPerson', col: start.col, row: start.row,
    hp: def.maxHp, movesLeft: def.movement, hasAttacked: false,
  };
  const path = findPathToFirst(state, mover, goals);
  const goal = path && path[path.length - 1];
  return goal ? sites.find(({ entry }) => entry.col === goal.col && entry.row === goal.row) : standing;
}

function familyChoice(ctx: ValueContext, player: Player, family: Family): Appraisal {
  const choices = onContext(PERSON_CHOICES, ctx, () => new Map<Family, Appraisal>());
  const known = choices.get(family);
  if (known) return known;
  const state = ctx.state;
  const capital = capitalCityOf(state, player.id);
  const start = capital && spawnTileFor(state, capital, 'greatPerson');
  const act = start ? explainActFor(state, player, ctx, family, start) : null;
  const work = familyWork(state, player.id, family);
  const site = work && start ? reachableWork(ctx, player, work, start, act) : undefined;
  const terms: ValueTerm[] = [];
  if (act && !site) {
    terms.push(nest('the boon it would spend itself on', act));
  } else if (site) {
    terms.push(nest(`the best ground for its work, ${site.entry.label}`, { total: site.score, terms: site.terms }));
    if (act) terms.push({ label: `acting now would pay ${round(act.total)}`, value: 0 });
  } else {
    terms.push({ label: 'no useful action or improvement site', value: 0 });
  }
  const best = appraise(terms);
  choices.set(family, best);
  return best;
}

/** Only the spending reward and legacy depend on the individual name. */
export function explainGreatPerson(ctx: ValueContext, player: Player, id: GreatPersonId): Appraisal {
  const def = greatPersonDef(id);
  const terms = [...familyChoice(ctx, player, def.family).terms];
  if (def.onSpend) terms.push(nest('when spent', explainPersonSpendGrant(def.onSpend, ctx)));
  if (def.legacy.length) terms.push(nest('the legacy it leaves either way', explainEffects(def.legacy, ctx)));
  return appraise(terms);
}

/** Apply the actual draw odds to the same choices the bot sees after buying. */
export function expectedGreatPersonWorth(ctx: ValueContext, family?: 'scholar'): Appraisal {
  return onContext(family === undefined ? NEXT_PERSON_MEMO : NEXT_SCHOLAR_MEMO, ctx, () => {
    const player = playerById(ctx.state, ctx.playerId);
    if (!player) return appraise([]);
    const bag = greatPersonBag(ctx.state, player, family);
    if (bag.wanted === 0) return appraise([{ label: 'no Great People remain', value: 0 }]);
    const hand = weightedHand(bag.candidates, bag.weights, bag.wanted);
    return appraise([{
      label: `the best of ${bag.wanted} Great People on average, including the better of an act or improvement`,
      value: expectedBest(hand, (id) => explainGreatPerson(ctx, player, id).total),
    }]);
  });
}

/**
 * **What a work is worth over and above the ground it improves** — the two
 * second-order gifts the great-person arm used to write down as zero.
 *
 * Both are read off *markers* rather than off a name, so a sixth work inherits
 * whichever of them its row carries and nothing here has to learn about it:
 *
 *   · **the seam it opens.** A work opens whatever it stands on, whether or not
 *     any improvement in the table would have (`openedResource`'s work clause in
 *     `cities.ts` — the compendium's "Iron · academy"), so a citadel on an iron
 *     hill hands its empire the iron. It is priced only where the empire would
 *     actually gain something: past the reveal gate (`resourceIsVisibleTo` — an
 *     empire with no word for the seam is handed nothing), for a kind
 *     `hasResource` says is in nobody's hands today (a second copy of held silk
 *     is a second copy of a signature that is already paying), and never for a
 *     **bonus** seam at all — wheat's whole worth is the yield on its own hex,
 *     which the delta above has already counted and which is paid to whoever
 *     works the tile whether or not anybody "holds" it.
 *
 *     What it is priced *at* is the seam's own yield row, weighted like any
 *     other bag — and that is **crude and written down as crude**: the tile's
 *     own reading of the resource already stands in `improvementYieldDelta` on
 *     both sides of the diff and cancels out of it, so this is not that number
 *     twice; it is a stand-in for holding a copy at all. A luxury's *signature*
 *     — its contentment, its per-city coin, its Æra III rider — is a list read
 *     by one evaluator that cannot be asked hypothetically, and nothing here
 *     switches on it (`CLAUDE.md`). It is therefore still unpriced, and a
 *     luxury is worth strictly more to this bot than it says.
 *   · **the defender line it plants** (`ImprovementDef.defense`, the citadel's
 *     eight), at `workers.workDefenseValue` a point — a number in the data file
 *     rather than an opinion in the code;
 *   · **the ring it claims** (`ImprovementDef.claimsNeighbours`, batch DT19b): each
 *     hex within `greatPeople.citadelClaimRadius` that this seat does not own, at
 *     `claimedHexWorth`, the reading a card's claimed hex takes. Taking a rival's
 *     hex costs a relation nothing here, because the rules charge nothing for it.
 *
 * Leonardo's amplifier stays out of scope, as it is for the act
 * (`explainAct` in `bot.ts`): it is a card evaluated hypothetically and
 * `statecraft.ts` does not answer that.
 */
function workGifts(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  tile: Tile,
  improvement: ImprovementId,
  held: Map<ResourceId, boolean>,
): ValueTerm[] {
  const def = improvementDef(improvement);
  const terms: ValueTerm[] = [];

  const seam = tile.resource;
  if (
    seam !== undefined &&
    def.greatPerson !== undefined &&
    resourceDef(seam).kind !== 'bonus' &&
    resourceIsVisibleTo(seam, player.techsResearched)
  ) {
    let mine = held.get(seam);
    if (mine === undefined) {
      mine = hasResource(state, player.id, seam);
      held.set(seam, mine);
    }
    if (!mine) {
      terms.push(
        nest(
          `it opens the ${resourceDef(seam).name} under it — a seam this empire holds nowhere else`,
          explainYields(bagOfTileYield(resourceYield(seam)), ctx),
        ),
      );
    }
  }

  const defense = def.defense ?? 0;
  if (defense !== 0) {
    terms.push({
      label: `${defense} strength for whoever holds the hex × ${round(ctx.ai.workers.workDefenseValue)}`,
      value: defense * ctx.ai.workers.workDefenseValue,
    });
  }

  if (def.claimsNeighbours === true) {
    const radius = Math.max(0, Math.floor(RULES.greatPeople.citadelClaimRadius));
    let hexes = 0;
    let worth = 0;
    for (const other of mapRange(state.map, tileHex(tile), radius)) {
      if (tileOwnerPlayerId(state, other.col, other.row) === player.id) continue;
      hexes += 1;
      worth += claimedHexWorth(ctx, other);
    }
    if (hexes > 0) terms.push({ label: `the ${hexes} hexes it would claim`, value: worth });
  }
  return terms;
}


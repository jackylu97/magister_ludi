import { improvementDef, type ImprovementId } from '../sim/improvementData';
import { aRow, improvementGroundError, improvementOpenTo } from '../sim/improvements';
import { getTileAt, offsetToAxial, tileIndex, tileNeighbors, wrappedDistance } from '../sim/map';
import { type GameState, citiesOf, tileOwnerField } from '../sim/state';
import { uniqueWorkLimit } from '../sim/cities';
import { groundFactsFor, tileConditionHolds } from '../sim/statecraft/evaluator';
import type { ActionPreviewCell } from './actionPreview';

/** A site, and the town whose land it is in (`null` beyond the borders). */
interface Site extends ActionPreviewCell {
  townId: number | null;
}

/**
 * The towns of this seat that already hold as many of this work as they may
 * (`uniqueWorkLimit`: one, or two under The Master Builders), by town id.
 */
function townsHolding(state: GameState, ownerId: number, id: ImprovementId): Set<number> {
  const counts = new Map<number, number>();
  for (const [index, tile] of state.map.tiles.entries()) {
    const townId = state.tileOwner[index];
    if (tile.improvement === id && townId != null) counts.set(townId, (counts.get(townId) ?? 0) + 1);
  }
  const limit = uniqueWorkLimit(state, ownerId);
  const towns = new Set<number>();
  for (const [townId, held] of counts) {
    if (held >= limit) towns.add(townId);
  }
  return towns;
}

function sitesWithTowns(state: GameState, ownerId: number, id: ImprovementId): Site[] {
  const def = improvementDef(id);
  if (!def.showBuildSites || !def.perNeighbour || !improvementOpenTo(state, ownerId, id)) return [];
  const ground = groundFactsFor(state, ownerId);
  const sites: Site[] = [];
  const owners = tileOwnerField(state);
  const towns = new Map(state.cities.map(city => [tileIndex(state.map, city.col, city.row), city]));
  const townsWithWork = townsHolding(state, ownerId, id);
  for (const [index, tile] of state.map.tiles.entries()) {
    const owner = owners.at(index);
    if (owner !== ownerId && !def.tended && def.beyondBorders === undefined) continue;
    const standing = { owner, town: towns.get(index), townsWithWork };
    if (improvementGroundError(state, ownerId, tile, id, standing) !== null) continue;
    const counts = new Map<string, number>();
    for (const near of tileNeighbors(state.map, tile)) {
      if (!tileConditionHolds(near, def.perNeighbour.on, undefined, undefined, state.turn, ground)) continue;
      const feature = def.perNeighbour.on.test === 'anyImprovement' && near.improvement
        ? improvementDef(near.improvement).name : near.terrain;
      counts.set(feature, (counts.get(feature) ?? 0) + 1);
    }
    const detail = [...counts].map(([name, count]) => `${count} × ${name}`).join(', ');
    const count = [...counts.values()].reduce((sum, n) => sum + n, 0);
    sites.push({
      col: tile.col, row: tile.row, count, detail: detail || 'No neighbouring bonus',
      townId: state.tileOwner[index] ?? null,
    });
  }
  return sites;
}

/** The build gate and the neighbouring-yield rule also price the completed work. */
export function improvementSites(state: GameState, ownerId: number, id: ImprovementId): ActionPreviewCell[] {
  return sitesWithTowns(state, ownerId, id).map(({ col, row, count, detail }) => ({ col, row, count, detail }));
}

/** "a Stone Circle": `aRow`'s article, with the name as the table spells it. */
function namedRow(name: string): string {
  const phrase = aRow({ name });
  return phrase.slice(0, phrase.length - name.length) + name;
}

/**
 * Why no hex can take the work now. The sentence a "Find … sites" row shows
 * when its list is empty.
 *
 * It names a reason only when one reason covers every hex: the seat has no
 * town, or the work is one to a town and each town already has one. Any other
 * mix of reasons (wrong ground here, a feature there) gets the first sentence
 * alone. The row's card says what each town lacks (`FindSitesRow.towns`).
 */
export function noSitesReason(state: GameState, ownerId: number, id: ImprovementId): string {
  const def = improvementDef(id);
  const lead = `No hex in your land can take ${namedRow(def.name)} now.`;
  const towns = citiesOf(state, ownerId);
  if (towns.length === 0) return `${lead} You have no town yet.`;
  if (def.onePerTown) {
    const holding = townsHolding(state, ownerId, id);
    if (towns.every(town => holding.has(town.id))) return `${lead} Each of your towns already has one.`;
  }
  return lead;
}

/** One town's line on the row's card: "Sinope: 2 sites", "Amasya: already has one". */
export interface TownSites {
  name: string;
  sites: number;
  words: string;
}

/** The unit sheet's "Find … sites" row, without the DOM. */
export interface FindSitesRow {
  /**
   * "Find Stone Circle sites · 4, 1 near Sinope". The total says how many
   * sites there are even when they are all off screen, and the second part
   * says how many are in the land of the town nearest the worker. The camera
   * does not move to them.
   */
  label: string;
  /** `noSitesReason` when the list is empty, which greys the row; `null` otherwise. */
  blocked: string | null;
  /**
   * Why the hex the worker stands on refuses the work: the rules' own
   * sentence (`improvementGroundError`), or `null` when it takes it.
   */
  here: string | null;
  /** Every town of the seat, the nearest to the worker first. */
  towns: TownSites[];
  /** How to use the row. */
  hint: string;
  sites: ActionPreviewCell[];
}

function siteWords(count: number): string {
  return count === 1 ? '1 site' : `${count} sites`;
}

/**
 * What the row says for one work and one worker. A worker stands where the
 * work is refused whenever this row is shown (a hex that takes it gets the
 * build row instead), so `here` is how the player learns why.
 */
export function findSitesRow(
  state: GameState,
  ownerId: number,
  id: ImprovementId,
  at: { col: number; row: number },
): FindSitesRow {
  const def = improvementDef(id);
  const found = sitesWithTowns(state, ownerId, id);
  const tile = getTileAt(state.map, at.col, at.row);
  const here = tile === undefined ? null : improvementGroundError(state, ownerId, tile, id);
  const eye = offsetToAxial(at.col, at.row);
  const holding = townsHolding(state, ownerId, id);
  const towns = citiesOf(state, ownerId)
    .map(city => ({ city, away: wrappedDistance(state.map, eye, offsetToAxial(city.col, city.row)) }))
    .sort((a, b) => a.away - b.away || a.city.id - b.city.id)
    .map(({ city }): TownSites => {
      const sites = found.filter(site => site.townId === city.id).length;
      const words = sites > 0
        ? siteWords(sites)
        : def.onePerTown && holding.has(city.id) ? 'already has one' : 'no hex fits';
      return { name: city.name, sites, words };
    });
  const nearest = towns[0];
  let label = `Find ${def.name} sites · ${found.length}`;
  if (nearest !== undefined && nearest.sites > 0) {
    label += nearest.sites === found.length
      ? ` near ${nearest.name}`
      : `, ${nearest.sites} near ${nearest.name}`;
  }
  return {
    label,
    blocked: found.length === 0 ? noSitesReason(state, ownerId, id) : null,
    here,
    towns,
    hint: 'Click to keep the rings on the map. Click again or press Escape to clear them.',
    sites: found.map(({ col, row, count, detail }) => ({ col, row, count, detail })),
  };
}

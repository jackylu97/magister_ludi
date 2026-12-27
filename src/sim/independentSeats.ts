/**
 * **Placing the independent towns** when a map is made
 * (`docs/plans/independent-towns-2026-12-23.md`, section 2).
 *
 * `newGame` calls this once, after the players' opening units and the
 * barbarian seat, in a game whose config asks for independent towns. Each town
 * gets a seat of its own, so "at war with this town alone" is an ordinary row
 * of `GameState.wars` and needs no second register.
 *
 * It imports only the map, the tables and `state.ts`, because `state.ts`
 * imports it back. Nothing here runs at module load, so that cycle is safe.
 */

import { bumpEconomy } from './slate';
import { foldTile } from './yields/hex';
import { type Tile, getTileAt, mapRange, tileHex, tileIndex, wrappedDistance } from './map';
import { INDEPENDENT_IDS, INDEPENDENT_RULES, type IndependentId, independentAge, independentDef } from './independentData';
import { isPassable } from './pathfind';
import { type Rng, nextInt } from './rng';
import {
  type City,
  type GameState,
  type IndependentTown,
  addBuilding,
  createCity,
  createUnit,
  seatOutsider,
} from './state';

/** Can a town stand on this hex? Dry, passable ground with nothing on it that the town would cover. */
function townGround(tile: Tile): boolean {
  return isPassable(tile) && tile.resource === undefined && tile.discovery === undefined;
}

/**
 * How good a site is: what the hex and its ring yield, less a point for each
 * hex away from the distance the rules prefer. `null` when it is too near a
 * start or another town, or when most of the ring is ground nobody can walk on.
 */
function siteScore(state: GameState, tile: Tile, start: Tile, taken: readonly Tile[]): number | null {
  const { map } = state;
  const hex = tileHex(tile);
  for (const other of taken) {
    if (wrappedDistance(map, hex, tileHex(other)) < INDEPENDENT_RULES.minDistance) return null;
  }
  let score = 0;
  let open = 0;
  for (const near of mapRange(map, hex, 1)) {
    if (state.tileOwner[tileIndex(map, near.col, near.row)] !== null) return null;
    if (isPassable(near)) open += 1;
    const pays = foldTile(near);
    score += pays.food + pays.production + pays.gold;
  }
  if (open < 4) return null;
  const away = wrappedDistance(map, hex, tileHex(start));
  return score - 2 * Math.abs(away - INDEPENDENT_RULES.preferredDistance);
}

/**
 * Puts the town's two units in place, at full health, and clears what was left
 * of the last pair. The outer one takes the first open hex of the ring.
 */
export function placeGarrison(state: GameState, seat: number, city: City, age: number): void {
  const row = independentAge(age);
  const here = getTileAt(state.map, city.col, city.row);
  if (!here) return;
  state.units = state.units.filter((unit) => unit.ownerId !== seat);
  bumpEconomy(state);
  const free = (tile: Tile): boolean =>
    !state.units.some((unit) => unit.col === tile.col && unit.row === tile.row) &&
    !state.cities.some((other) => other.id !== city.id && other.col === tile.col && other.row === tile.row);
  const raise = (type: typeof row.centre, tile: Tile): void => {
    const unit = createUnit(state, seat, type, tile.col, tile.row);
    unit.fortified = true;
  };
  if (free(here)) raise(row.centre, here);
  for (const near of mapRange(state.map, tileHex(here), 1)) {
    if (near === here || !isPassable(near)) continue;
    if (!free(near)) continue;
    raise(row.outer, near);
    return;
  }
}

/** How many towns a game with this many empires asks for. */
export function independentTownCount(empires: number): number {
  return Math.min(INDEPENDENT_IDS.length, Math.round(empires * INDEPENDENT_RULES.townsPerEmpire));
}

/**
 * Each start gets one town, on the best site near it. Then the starts take
 * turns in the same order until the game has the number the rules ask for
 * (`independentTownCount`). A start with no legal site is passed over, and a
 * round that places nothing ends the work. The rows are dealt from the sheet
 * with the game's own generator, so games differ, and no row is dealt twice.
 */
export function seatIndependents(state: GameState, starts: readonly Tile[], rng: Rng): void {
  const rows: IndependentId[] = [...INDEPENDENT_IDS];
  const taken: Tile[] = [...starts];
  const towns: IndependentTown[] = [];
  const wanted = independentTownCount(starts.length);
  let placed = 0;
  // One entry for each turn a start takes. The order is the seats' own.
  for (let at = 0; towns.length < wanted; at++) {
    if (at > 0 && at % starts.length === 0) {
      if (towns.length === placed) break;
      placed = towns.length;
    }
    const start = starts[at % starts.length]!;
    let best: Tile | null = null;
    let bestScore = -Infinity;
    for (const tile of state.map.tiles) {
      if (!townGround(tile)) continue;
      const score = siteScore(state, tile, start, taken);
      if (score === null || score <= bestScore) continue;
      best = tile;
      bestScore = score;
    }
    if (best === null) continue;
    const row = rows.splice(nextInt(rng, 0, rows.length), 1)[0]!;
    towns.push(seatTown(state, row, best));
    taken.push(best);
  }
  state.independents = towns;
}

function seatTown(state: GameState, row: IndependentId, tile: Tile): IndependentTown {
  const def = independentDef(row);
  const seat = seatOutsider(state, def.name, INDEPENDENT_RULES.color);
  seat.independent = row;
  const city = createCity(state, seat.id, def.name, tile.col, tile.row);
  // A captured town is no empire's first town, so it never counts as an original capital.
  delete city.originalCapital;
  delete city.originalCapitalOf;
  for (const near of mapRange(state.map, tileHex(tile), 1)) {
    const index = tileIndex(state.map, near.col, near.row);
    if (state.tileOwner[index] === null) state.tileOwner[index] = city.id;
  }
  city.population = independentAge(1).population;
  city.largestSize = city.population;
  addBuilding(state, city, INDEPENDENT_RULES.walls);
  placeGarrison(state, seat.id, city, 1);
  return { seat: seat.id, cityId: city.id, row, age: 1, courts: [] };
}

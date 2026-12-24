/**
 * **Opening a mission** (`docs/plans/missions-2026-12-23.md`): the acts.
 *
 * The player picks a preacher and a town. The preacher walks there by itself,
 * and the mission is placed when it stands beside the town. The mission opens
 * some turns later. `missions.ts` holds the readers.
 *
 * The errand is `Unit.missionTo`. The walk is the ordinary march
 * (`Unit.path`, `advanceAlongPath`), so this file only plans the route, plans it
 * again when the march has lost it, and places the mission at the end.
 */

import { payOccasionRiders } from './cities';
import { type Tile, getTileAt, neighborTiles, tileHex, wrappedDistance } from './map';
import { missionOf, missionOpenTurns } from './missions';
import { canStopOn, findPath, moveProfile } from './pathfind';
import { missionaryProblem, spendCharge } from './religion';
import { bumpEconomy } from './slate';
import {
  type City,
  type GameState,
  type Unit,
  cityById,
  foundedReligion,
  playerById,
  unitById,
} from './state';
import { isExploredBy } from './visibility';
import { atWar } from './wars';

type Cell = { col: number; row: number };

/**
 * How many hexes beside a town are asked for a route before the town counts as
 * out of reach. If the nearest open hex cannot be reached, its neighbours
 * usually cannot either, and each failed search walks the whole landmass.
 */
const APPROACHES_ASKED = 2;

/** Does this preacher stand in the town or beside it, where it opens the mission? */
function standsAt(state: GameState, unit: Unit, city: City): boolean {
  const here = getTileAt(state.map, unit.col, unit.row);
  const there = getTileAt(state.map, city.col, city.row);
  return here !== undefined && there !== undefined && wrappedDistance(state.map, tileHex(here), tileHex(there)) <= 1;
}

/**
 * The preacher's way to the town: an empty list when it is there already, and
 * `null` when there is no way. It goes to the town itself when the town is its
 * empire's own, and otherwise to the nearest hex beside it where it may stop.
 */
export function missionRoute(state: GameState, unit: Unit, city: City): Cell[] | null {
  if (standsAt(state, unit, city)) return [];
  const here = getTileAt(state.map, unit.col, unit.row);
  const there = getTileAt(state.map, city.col, city.row);
  if (!here || !there) return null;
  const mover = moveProfile(state, unit);
  const eye = tileHex(here);
  const goals: Tile[] = (city.ownerId === unit.ownerId ? [there] : [])
    .concat(neighborTiles(state.map, tileHex(there)))
    .filter((tile) => canStopOn(state, unit, tile, mover))
    .sort((a, b) => wrappedDistance(state.map, eye, tileHex(a)) - wrappedDistance(state.map, eye, tileHex(b)));
  for (const goal of goals.slice(0, APPROACHES_ASKED)) {
    const path = findPath(state, unit, goal, mover);
    if (path !== null) return path;
  }
  return null;
}

/**
 * Why this empire may not have a mission in this town, or `null` when it may.
 * It asks nothing about the preacher, so the list of towns can grey a row.
 */
export function missionTownError(state: GameState, playerId: number, city: City, unitId?: number): string | null {
  const religion = foundedReligion(state, playerId);
  if (religion === undefined) return 'You have founded no religion for a mission to press';
  if (!isExploredBy(state, playerId, city.col, city.row)) return 'You have not found that town';
  if (city.ownerId !== playerId && atWar(state, playerId, city.ownerId)) {
    return `You are at war with the empire that holds ${city.name}`;
  }
  if (missionOf(city, religion.id) !== undefined) return `${city.name} already has a mission of your religion`;
  const other = state.units.some(
    (unit) => unit.id !== unitId && unit.ownerId === playerId && unit.missionTo === city.id,
  );
  return other ? `Another of your preachers is on its way to ${city.name}` : null;
}

/** Why this preacher cannot be sent to open a mission in this town, or `null` when it can. */
export function openMissionError(state: GameState, playerId: number, unitId: number, cityId: number): string | null {
  const problem = missionaryProblem(state, playerId, unitId);
  if (problem !== null) return problem;
  const city = cityById(state, cityId);
  if (!city) return `No city with id ${String(cityId)}`;
  const town = missionTownError(state, playerId, city, unitId);
  if (town !== null) return town;
  const unit = unitById(state, unitId)!;
  return missionRoute(state, unit, city) === null ? `There is no way from here to ${city.name}` : null;
}

/**
 * Puts the mission in the town and takes the price from the preacher. The one
 * writer of `City.missions`. The opening turn is written as an absolute turn,
 * so nothing counts down.
 */
function placeMission(state: GameState, unit: Unit, city: City): void {
  const religion = foundedReligion(state, unit.ownerId)!;
  city.missions = [
    ...(city.missions ?? []),
    { by: unit.ownerId, religion: religion.id, opensTurn: state.turn + missionOpenTurns(state, unit.ownerId) },
  ];
  delete unit.missionTo;
  delete unit.path;
  bumpEconomy(state);
  spendCharge(state, unit, 'openMission');
}

/**
 * Sends the preacher on its errand and returns the route it must walk. The
 * reducer walks it (`applyOpenMission`), as it walks any march. Validates
 * nothing: `openMissionError` is the rule.
 */
export function beginMission(state: GameState, unit: Unit, city: City): Cell[] {
  const route = missionRoute(state, unit, city) ?? [];
  unit.missionTo = city.id;
  return route;
}

/**
 * Places the mission if the preacher has arrived. If the town can no longer
 * take one (it is gone, a war began, or a mission stands there already), the
 * errand ends and the preacher waits for orders.
 */
export function settleMissionArrival(state: GameState, unit: Unit): void {
  if (unit.missionTo === undefined) return;
  const city = cityById(state, unit.missionTo);
  if (!city || missionTownError(state, unit.ownerId, city, unit.id) !== null) {
    delete unit.missionTo;
    delete unit.path;
    return;
  }
  if (standsAt(state, unit, city)) placeMission(state, unit, city);
}

/**
 * Before the standing orders march: plans a new route for each preacher that
 * has an errand and no route left, for example after another unit took the hex
 * it was walking to. A preacher with no way through keeps its errand and tries
 * again next turn.
 */
export function aimPreachers(state: GameState): void {
  for (const unit of state.units) {
    if (unit.missionTo === undefined || (unit.path !== undefined && unit.path.length > 0)) continue;
    const city = cityById(state, unit.missionTo);
    if (!city) continue;
    const route = missionRoute(state, unit, city);
    if (route !== null && route.length > 0) unit.path = route.map(({ col, row }) => ({ col, row }));
  }
}

/** After the standing orders have marched: every preacher that has arrived places its mission. */
export function settleMissionArrivals(state: GameState): void {
  // A copy, because placing a mission may spend the preacher.
  for (const unit of [...state.units]) settleMissionArrival(state, unit);
}

/**
 * Pays the moment a mission opens (The Pulse of Bells). `runPostEstablishments`'
 * twin: it compares every record's opening turn with the turn that is
 * resolving, so each mission pays once and nothing is stored.
 */
export function runMissionOpenings(state: GameState): void {
  for (const city of [...state.cities]) {
    for (const mission of [...(city.missions ?? [])]) {
      if (mission.opensTurn !== state.turn) continue;
      const player = playerById(state, mission.by);
      if (player === undefined || player.eliminated === true) continue;
      payOccasionRiders(
        state,
        player,
        'missionOpened',
        { col: city.col, row: city.row },
        { townId: city.id, population: city.population },
      );
    }
  }
}

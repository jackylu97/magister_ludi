/**
 * **A caravan's leg surveys, kept while the ground they read stays the same**
 * (the Caravans screen's open time, 2026-11-26).
 *
 * The route gate (`gateRoute`, `trade.ts`) runs a path search for each mode of
 * each pair of towns, and then counts the turns of the march along the path it
 * found. On a late board of fifty-eight towns that is about 1,700 searches, and
 * the searches were nine tenths of the time it took to open the Caravans screen.
 * `readRoutes` kept its answer for one revision only, so every accepted command
 * paid for all of them again, a caravan sent from the screen included.
 *
 * This file keeps each survey (the path, and the turns along it) and gives it back
 * while nothing the search reads has changed. It is a memo keyed on the facts the
 * search reads, and not a list of events that might change a path. A list of
 * events can miss a cause: a road laid by a caravan, a tree cut down, a war, a
 * town founded or taken, a technology that lets a caravan embark.
 *
 * **What a survey reads, and how each part is checked**:
 *
 *   1. **The board.** `freeStackerGround` (`pathfind.ts`) prints each hex as the
 *      search reads it: the ground, the paving, a foreign town, a piece of a seat
 *      at war with this one, and the zone of control. The print is taken again the
 *      first time a scope asks about a board and a seat. If it differs from the
 *      kept print in any hex, every survey kept for that seat is dropped.
 *   2. **The caravan.** Its type, its town of origin and that town's hex, and the
 *      profile `moveProfile` builds for it: embarkation, the deep ocean, its full
 *      allowance, the price of a road step, a free landing, the zone of control
 *      waived, the woods. These are part of each survey's key, so a technology or
 *      a card that changes one of them asks again.
 *   3. **The partner.** Its id, its hex, and whether it is the caravan's own town
 *      (a leg abroad ends on a doorstep, `routeGoals`). These are in the key too.
 *
 * A caravan stacks freely, so who else stands on a hex (a piece of a seat at
 * peace, or one of its own) is not in the print: the search asks about such
 * pieces only for the stacking cap, and a caravan always fits. A caravan that
 * did not stack freely, a ship, or a mover held back by closed borders would
 * read more than the print, so its surveys are never kept.
 *
 * **When it is asked.** Only inside `withFieldsHeld` (`pathfind.ts`), the scope a
 * reader opens when it writes no board: the route reading, and each bot decision.
 * Outside a scope every survey is measured, so the reducer and the turn's phases
 * never read what is kept here, and a replay cannot depend on it. Inside a scope
 * the board is not written, so the print is taken once for each board and seat.
 * The scope also checks the board's revision and the identity of its arrays
 * (`fieldsHeldFor`'s checks), and takes the print again when one has moved.
 *
 * **What it does not keep across turns, and why.** On a late board the print
 * changes nearly every turn: barbarians and the pieces of a seat at war move, and
 * caravans lay new road. Measured on the late save over four turns, the searches
 * whose hexes stayed the same were two to four per cent of the search work. So
 * this saves the work between commands of one turn, and a quiet board keeps its
 * surveys for longer. What a route pays is read fresh each time and is not here.
 *
 * Within one scope a caravan's **land** surveys from one town also share a
 * proof (`SearchProof`, `pathfind.ts`): after one land search from that town
 * fails, a partner outside the ground it covered has no road either, and is not
 * searched. A land route may not embark, which is what the proof needs.
 *
 * The kept surveys live in a `WeakMap` on the state and never in it, so a save
 * and a snapshot are the same with or without them. The `Map`s here answer
 * lookups and are never walked. With the slate's shadow check on
 * (`setSlateShadow`), every kept survey is measured again and compared.
 */

import {
  type Cell,
  type FreeStackerGround,
  type MoveProfile,
  type SearchProof,
  fieldsHeldScope,
  freeStackerGround,
  moveProfile,
  sameFreeStackerGround,
} from './pathfind';
import type { RouteMode } from './routes';
import { slateShadow } from './slate';
import type { City, GameState, Unit } from './state';
import { unitDef } from './unitData';
import { stacksFreely } from './units';

/** One leg's survey: the path a caravan would walk, and the turns its march takes. */
export interface LegSurvey {
  /** The hexes walked, in order, the origin's own hex left out. `null` when no path exists. */
  path: readonly Cell[] | null;
  /** Turns of the march along `path` on a full purse (`pathTurns`). `null` when there is no path. */
  turns: number | null;
}

/** What a scope can hand the measure: the caravan's profile, built once for its town, and the land proof. */
export interface LegHoist {
  /** `moveProfile` of the caravan standing in its town, on this board. */
  base: MoveProfile;
  /** The shared proof, for a land leg only. */
  proof?: SearchProof;
}

/** Measures one leg. `hoist` is absent outside a scope. */
export type LegMeasure = (hoist: LegHoist | undefined) => LegSurvey;

/** The surveys kept for one seat, and the print they were measured on. */
interface SeatStore {
  ground: FreeStackerGround | null;
  legs: Map<string, LegSurvey>;
}

/** By seat id. Lives as long as the state object does. */
const stores = new WeakMap<GameState, (SeatStore | undefined)[]>();

/** One caravan's town within one scope: its profile, its part of each key, and the land proof. */
interface OriginScope {
  base: MoveProfile;
  /** The caravan's and the town's part of a key, or `null` when this caravan's surveys are not kept. */
  print: string | null;
  proof: SearchProof;
}

/** One seat within one scope. */
interface SeatScope {
  store: SeatStore;
  origins: Map<string, OriginScope>;
}

/** One board within one scope, with what was checked when the print was taken. */
interface BoardScope {
  revision: number;
  units: GameState['units'];
  unitCount: number;
  cities: GameState['cities'];
  cityCount: number;
  wars: GameState['wars'];
  players: GameState['players'];
  tileOwner: GameState['tileOwner'];
  map: GameState['map'];
  seats: (SeatScope | undefined)[];
}

/** By the scope's own object (`fieldsHeldScope`), so it is dropped with the scope. */
const scopes = new WeakMap<object, WeakMap<GameState, BoardScope>>();

let kept = true;

/** Turns the kept surveys on or off. Off, every survey is measured. For the tests that compare the two. */
export function setRouteSurveysKept(on: boolean): void {
  kept = on;
}

/** Are surveys being kept? So a test can put back what it found. */
export function routeSurveysKept(): boolean {
  return kept;
}

/** Surveys asked inside a scope, and how many were answered from what was kept. For measurement and tests. */
export const routeSurveyTally = { asked: 0, kept: 0 };

/**
 * One leg's survey: kept when this file may keep it, measured otherwise. `measure`
 * must be the plain survey of exactly this leg (`measureLeg`, `trade.ts`).
 */
export function keptLegSurvey(
  state: GameState,
  probe: Unit,
  from: City,
  to: City,
  mode: RouteMode,
  measure: LegMeasure,
): LegSurvey {
  if (!kept) return measure(undefined);
  const scope = fieldsHeldScope();
  if (scope === null) return measure(undefined);
  const seat = seatScope(state, probe.ownerId, scope);
  const origin = originScope(seat, state, probe, from);
  if (origin.print === null) return measure(undefined);
  const hoist: LegHoist = mode === 'land' ? { base: origin.base, proof: origin.proof } : { base: origin.base };
  const home = to.ownerId === probe.ownerId ? 'home' : 'abroad';
  const key = `${mode}|${to.id}@${to.col},${to.row}|${home}|${origin.print}`;
  routeSurveyTally.asked += 1;
  const held = seat.store.legs.get(key);
  if (held !== undefined) {
    routeSurveyTally.kept += 1;
    if (slateShadow()) shadowSurvey(key, held, measure(undefined));
    return held;
  }
  const fresh = measure(hoist);
  // Shared by every later asker, so nobody may write to it.
  if (fresh.path !== null) Object.freeze(fresh.path);
  seat.store.legs.set(key, fresh);
  return fresh;
}

/** This seat's part of the scope, with the print checked once for the board. */
function seatScope(state: GameState, seatId: number, scope: object): SeatScope {
  let boards = scopes.get(scope);
  if (boards === undefined) {
    boards = new WeakMap();
    scopes.set(scope, boards);
  }
  let board = boards.get(state);
  if (board === undefined || !boardUnchanged(board, state)) {
    board = {
      revision: state.revision,
      units: state.units,
      unitCount: state.units.length,
      cities: state.cities,
      cityCount: state.cities.length,
      wars: state.wars,
      players: state.players,
      tileOwner: state.tileOwner,
      map: state.map,
      seats: [],
    };
    boards.set(state, board);
  }
  const known = board.seats[seatId];
  if (known !== undefined) return known;
  const store = storeFor(state, seatId);
  const ground = freeStackerGround(state, seatId);
  if (store.ground === null || !sameFreeStackerGround(store.ground, ground)) {
    store.legs.clear();
    store.ground = ground;
  }
  const seat: SeatScope = { store, origins: new Map() };
  board.seats[seatId] = seat;
  return seat;
}

/** The checks `fieldsHeldFor` makes: a board written in place within a scope is printed again. */
function boardUnchanged(board: BoardScope, state: GameState): boolean {
  return (
    board.revision === state.revision &&
    board.units === state.units &&
    board.unitCount === state.units.length &&
    board.cities === state.cities &&
    board.cityCount === state.cities.length &&
    board.wars === state.wars &&
    board.players === state.players &&
    board.tileOwner === state.tileOwner &&
    board.map === state.map
  );
}

function storeFor(state: GameState, seatId: number): SeatStore {
  let seats = stores.get(state);
  if (seats === undefined) {
    seats = [];
    stores.set(state, seats);
  }
  let store = seats[seatId];
  if (store === undefined) {
    store = { ground: null, legs: new Map() };
    seats[seatId] = store;
  }
  return store;
}

/** The caravan's town within the scope: its profile, built once, and its part of each key. */
function originScope(seat: SeatScope, state: GameState, probe: Unit, from: City): OriginScope {
  const where = `${from.id}@${from.col},${from.row}|${probe.type}`;
  const known = seat.origins.get(where);
  if (known !== undefined) return known;
  const base = moveProfile(state, probe);
  const keepable = stacksFreely(unitDef(probe.type).category) && !base.naval && base.closed === undefined && base.slowGround === undefined &&
    // The Grenzers: the ground's print does not hold who owns a hex.
    base.ownGround === undefined;
  const print = keepable
    ? `${where}|${base.embarks ? 1 : 0}${base.ocean ? 1 : 0}|${base.full}|${base.roadStep ?? ''}|` +
      `${base.freeLanding === true ? 1 : 0}${base.ignoresZoc === true ? 1 : 0}${base.ignoresWoods === true ? 1 : 0}`
    : null;
  const origin: OriginScope = { base, print, proof: { exhausted: null } };
  seat.origins.set(where, origin);
  return origin;
}

/** The shadow check of a kept survey: throws when a fresh survey differs. */
function shadowSurvey(key: string, held: LegSurvey, fresh: LegSurvey): void {
  if (JSON.stringify(held) === JSON.stringify(fresh)) return;
  throw new Error(`route survey shadow: the kept survey ${key} is stale`);
}

/**
 * **The kept leg surveys give the plain answer** (`src/sim/routeSurveys.ts`, the
 * Caravans screen's open time, 2026-11-26).
 *
 * `readRoutes` keeps each leg's path and turns while nothing a caravan's search
 * reads has changed. Pinned here:
 *
 *   - on recorded boards, the reading with the surveys kept equals the reading
 *     with every survey measured, for every seat, and each row equals the gate
 *     asked outside any scope (the plain computation the reducer makes);
 *   - after each change a survey can read (a road, a tree, a hostile piece, a town
 *     founded, a town handed over, a war, embarkation learned or lost, a hex
 *     explored), the kept reading still equals the plain one, with the slate's
 *     shadow check measuring every kept survey again;
 *   - a command that moves only the seat's own pieces, or sends a caravan, keeps
 *     every survey;
 *   - outside a scope nothing is kept;
 *   - the bots send the same commands, and reach the same board, with the surveys
 *     kept and with every survey measured.
 */

import { describe, expect, it } from 'vitest';

import { driveBots } from '../../src/ai/driver';
import { BUILDING_IDS, buildingDef } from '../../src/sim/buildingData';
import { foundCityAt } from '../../src/sim/cities';
import { handOverCity } from '../../src/sim/combat';
import { applyCommand } from '../../src/sim/commands';
import { declareWarAt } from '../../src/sim/diplomacy';
import { snapshotState } from '../../src/sim/game';
import { getTileAt, tileIndex } from '../../src/sim/map';
import { reachableTiles } from '../../src/sim/pathfind';
import { type RoutesReading, readRoutes } from '../../src/sim/readings';
import { routeSurveyTally, routeSurveysKept, setRouteSurveysKept } from '../../src/sim/routeSurveys';
import { setSlateShadow, slateShadow } from '../../src/sim/slate';
import {
  type City,
  type GameState,
  barbarianPlayer,
  bumpRevision,
  createUnit,
  playerById,
  realPlayers,
} from '../../src/sim/state';
import { caravanProbeFor, explainRouteGates, routeLegSurvey } from '../../src/sim/trade';
import { EXPLORED, HIDDEN, isExploredBy } from '../../src/sim/visibility';
import { recordedGame } from './recordedGameHelpers';
import { LATE_BOT_TURN } from './recordedGameSpecs';

// --- the boards ----------------------------------------------------------------

/** The first building row that opens a route slot, as the bots' spare-slot board finds it. */
const SLOT_ROW = BUILDING_IDS.find((id) => (buildingDef(id).routeSlots ?? 0) > 0)!;

/**
 * A recorded late board, with two more route slots for every seat, so the gate
 * reaches the survey for every pair rather than refusing on the slot clause.
 */
function board(id: 'six-duel' | 'six-standard' = 'six-duel', turn = 81): GameState {
  const { state } = recordedGame(id, turn);
  for (const player of realPlayers(state)) {
    const town = state.cities.find((city) => city.ownerId === player.id);
    if (town !== undefined) town.buildings.push(SLOT_ROW, SLOT_ROW);
  }
  bumpRevision(state);
  return state;
}

let busiest: number | null = null;

/**
 * The seat of `board()` with the most legs on offer, the one whose surveys
 * matter most. Found once: the recorded board is the same in every test.
 */
function busiestSeat(state: GameState): number {
  if (busiest !== null) return busiest;
  let best = { seat: -1, legs: -1 };
  for (const player of realPlayers(state)) {
    const legs = readRoutes(state, player.id).rows.reduce((sum, row) => sum + row.legs.length, 0);
    if (legs > best.legs) best = { seat: player.id, legs };
  }
  busiest = best.seat;
  return best.seat;
}

// --- the comparison ------------------------------------------------------------

/** A reading as plain data, the towns named by id. */
function print(reading: RoutesReading): string {
  return JSON.stringify({
    ...reading,
    rows: reading.rows.map((row) => ({ ...row, from: row.from.id, to: row.to.id })),
  });
}

/** Runs `body` with the surveys kept or not, and puts back what it found. */
function keeping<T>(on: boolean, body: () => T): T {
  const was = routeSurveysKept();
  setRouteSurveysKept(on);
  try {
    return body();
  } finally {
    setRouteSurveysKept(was);
  }
}

/** Runs `body` with the slate's shadow check on, and puts back what it found. */
function underShadow<T>(body: () => T): T {
  const was = slateShadow();
  setSlateShadow(true);
  try {
    return body();
  } finally {
    setSlateShadow(was);
  }
}

/** The reading at a new revision with the surveys kept. */
function keptReading(state: GameState, seat: number): RoutesReading {
  bumpRevision(state);
  return keeping(true, () => readRoutes(state, seat));
}

/** The reading at a new revision with every survey measured. */
function plainReading(state: GameState, seat: number): RoutesReading {
  bumpRevision(state);
  return keeping(false, () => readRoutes(state, seat));
}

/**
 * The kept reading equals the plain one, and every row equals the gate asked
 * outside any scope, where nothing is kept. Returns the kept reading.
 */
function expectPlain(state: GameState, seat: number): RoutesReading {
  const kept = keptReading(state, seat);
  const plain = plainReading(state, seat);
  expect(print(kept)).toBe(print(plain));
  for (const row of kept.rows) {
    const gates = explainRouteGates(state, seat, row.from.id, row.to.id);
    const label = `${row.from.name} → ${row.to.name}`;
    expect(row.modes, label).toEqual(gates.filter((line) => line.refusal === null).map((line) => line.mode));
    if (row.modes.length === 0) expect(row.refusal, label).toBe(gates.find((line) => line.mode === 'land')!.refusal);
    const offered = gates.filter((line) => line.refusal === null && line.path !== null);
    expect(row.legs, label).toEqual(offered.map((line) => ({ mode: line.mode, path: line.path, turns: line.turns })));
  }
  return kept;
}

// --- the tests -----------------------------------------------------------------

describe('kept leg surveys give the plain answer', () => {
  it('on recorded boards, for every seat', () => {
    // The late duel board is the recorded late turn (`LATE_BOT_TURN`), so a
    // re-recording that ends the game earlier moves it with the recording.
    for (const [id, turn] of [['six-duel', 81], ['six-duel', LATE_BOT_TURN['six-duel']], ['six-standard', 81]] as const) {
      const state = board(id, turn);
      for (const player of realPlayers(state)) {
        // Twice: the first reading measures, the second is answered from what was kept.
        expectPlain(state, player.id);
        const asked = routeSurveyTally.asked;
        const keptBefore = routeSurveyTally.kept;
        expectPlain(state, player.id);
        expect(routeSurveyTally.kept - keptBefore, `${id} ${turn} seat ${player.id}`).toBe(routeSurveyTally.asked - asked);
      }
    }
  });

  /**
   * Each change on a fresh board, after a reading has kept its surveys. `change`
   * returns true when the plain reading must differ from the one before it, so
   * the test also shows that a survey kept past the change would have been wrong.
   */
  const changes: [string, (state: GameState, seat: number, before: RoutesReading) => boolean][] = [
    ['a road laid along a land leg', (state, seat, before) => {
      const row = before.rows.find((r) => r.roadHexes !== null && r.roadHexes > 0)!;
      for (const step of row.legs.find((leg) => leg.mode === 'land')!.path) {
        const tile = getTileAt(state.map, step.col, step.row)!;
        if (tile.road === undefined) tile.road = seat;
      }
      return true;
    }],
    ['a forest grown across a land leg', (state, _seat, before) => {
      const leg = before.rows.flatMap((r) => r.legs).find((l) => l.mode === 'land' && l.path.length >= 4)!;
      for (const step of leg.path.slice(1, -1)) {
        const tile = getTileAt(state.map, step.col, step.row)!;
        if (tile.road === undefined) tile.feature = 'forest';
      }
      return false;
    }],
    ['a hostile soldier standing on a land leg', (state, _seat, before) => {
      const wild = barbarianPlayer(state)!;
      const leg = before.rows.flatMap((r) => r.legs).find((l) => l.mode === 'land' && l.path.length >= 3)!;
      const step = leg.path[Math.floor(leg.path.length / 2)]!;
      createUnit(state, wild.id, 'warrior', step.col, step.row);
      return true;
    }],
    ['a town founded on a land leg', (state, seat, before) => {
      const leg = before.rows.flatMap((r) => r.legs).find((l) => l.mode === 'land' && l.path.length >= 5)!;
      const step = leg.path[2]!;
      foundCityAt(state, seat, getTileAt(state.map, step.col, step.row)!);
      return true;
    }],
    ['a partner town handed over to the seat', (state, seat, before) => {
      const row = before.rows.find((r) => r.available && r.to.ownerId !== seat)!;
      handOverCity(state, row.to, seat);
      return true;
    }],
    ['a war declared on a partner', (state, seat, before) => {
      const row = before.rows.find((r) => r.available && r.to.ownerId !== seat)!;
      declareWarAt(state, seat, row.to.ownerId);
      return true;
    }],
    ['embarkation learned or forgotten', (state, seat) => {
      const player = playerById(state, seat)!;
      const held = player.techsResearched.includes('sailing');
      player.techsResearched = held
        ? player.techsResearched.filter((id) => id !== 'sailing')
        : [...player.techsResearched, 'sailing'];
      return false;
    }],
    ['a partner hex explored or forgotten', (state, seat) => {
      const grid = state.visibility[seat]!;
      const unknown = state.cities.find((city) => !isExploredBy(state, seat, city.col, city.row));
      const town: City = unknown ?? state.cities.find((city) => city.ownerId !== seat)!;
      grid[tileIndex(state.map, town.col, town.row)] = unknown === undefined ? HIDDEN : EXPLORED;
      return true;
    }],
  ];

  for (const [name, change] of changes) {
    it(`after ${name}`, () => {
      underShadow(() => {
        const state = board();
        const seat = busiestSeat(state);
        const before = expectPlain(state, seat);
        const differs = change(state, seat, before);
        const after = expectPlain(state, seat);
        if (differs) expect(print(after)).not.toBe(print(before));
      });
    });
  }

  it('keeps every survey across a move of the seat\'s own piece and a caravan sent', () => {
    underShadow(() => {
      const state = board();
      const seat = busiestSeat(state);
      playerById(state, seat)!.gold = 10_000;
      const before = expectPlain(state, seat);

      const piece = state.units.find(
        (unit) => unit.ownerId === seat && unit.trade === undefined && unit.movesLeft > 0 && reachableTiles(state, unit).length > 0,
      )!;
      const to = reachableTiles(state, piece)[0]!.tile;
      expect(applyCommand(state, { type: 'moveUnit', playerId: seat, unitId: piece.id, target: { col: to.col, row: to.row } }).ok).toBe(true);
      let asked = routeSurveyTally.asked;
      let kept = routeSurveyTally.kept;
      expectPlain(state, seat);
      expect(routeSurveyTally.asked - asked).toBeGreaterThan(0);
      expect(routeSurveyTally.kept - kept).toBe(routeSurveyTally.asked - asked);

      const row = before.rows.find((r) => r.available)!;
      expect(applyCommand(state, { type: 'buyRoute', playerId: seat, fromCityId: row.from.id, toCityId: row.to.id, mode: row.modes[0]! }).ok).toBe(true);
      asked = routeSurveyTally.asked;
      kept = routeSurveyTally.kept;
      expectPlain(state, seat);
      expect(routeSurveyTally.asked - asked).toBeGreaterThan(0);
      expect(routeSurveyTally.kept - kept).toBe(routeSurveyTally.asked - asked);
    });
  });

  it('keeps nothing outside a scope', () => {
    const state = board();
    const seat = busiestSeat(state);
    const from = state.cities.find((city) => city.ownerId === seat)!;
    const to = state.cities.find((city) => city.ownerId === seat && city.id !== from.id)!;
    const probe = caravanProbeFor(state, seat, from)!;
    const asked = routeSurveyTally.asked;
    const first = routeLegSurvey(state, probe, from, to, 'land');
    const second = routeLegSurvey(state, probe, from, to, 'land');
    expect(routeSurveyTally.asked).toBe(asked);
    expect(second).not.toBe(first);
    expect(second).toEqual(first);
  });
});

describe('the bots choose the same commands with the surveys kept', () => {
  // Two seeds, one turn each: every seat's sitting and the turn's phases.
  // Each start is a recorded position whose next turn holds a route command.
  // The duel game moved from turn 81 to 121 when its recording was rebuilt
  // under the census kinds (2026-11-27). The census changed the game's course,
  // and of its recorded positions only turn 121 sends a route the next turn.
  // It moved back to turn 81 when the recording was rebuilt after trading
  // posts began to pay gold (2026-12-14): turns 61 and 81 send a route now.
  // The standard game moved from turn 81 to 109 when its recording was rebuilt
  // on 2026-12-15: of its recorded positions only turn 109 sends a route now.
  // Both moved on 2026-12-16, when the recordings were rebuilt after the Shrine
  // gained science and the Commerce notes changed the small set: the duel game
  // sends a route after turn 61, and the standard game after turn 81.
  // The duel game moved to turn 81 on 2026-12-18, when the recordings were
  // rebuilt after the Expansionist build: turn 61 sends no route now.
  // The standard game moved to turn 61 on 2026-12-20, when the recordings were
  // rebuilt after the city projects: turn 81 sends no route now, and turns 61,
  // 101 and 105 do.
  // The duel game moved to turn 97 on 2026-12-23, when the recordings were
  // rebuilt after the Reform: turn 81 sends no route now.
  // The standard game moved to turn 81 later the same day, after missions,
  // the one-pool draft and friendships: turn 61 sends no route now.
  for (const [id, turn, turns] of [['six-duel', 97, 1], ['six-standard', 81, 1]] as const) {
    it(`${id} from turn ${turn}, ${turns} turn(s)`, () => {
      const play = (on: boolean) =>
        keeping(on, () => {
          const game = recordedGame(id, turn);
          const from = game.log.length;
          const asked = routeSurveyTally.asked;
          for (let step = 0; step < turns; step++) {
            driveBots(game, { warn: (message) => { throw new Error(message); } });
          }
          return {
            turn: game.state.turn,
            log: JSON.stringify(game.log.slice(from)),
            state: snapshotState(game.state),
            asked: routeSurveyTally.asked - asked,
          };
        });
      const measured = play(false);
      const kept = play(true);
      expect(kept.turn).toBe(turn + turns);
      expect(kept.asked).toBeGreaterThan(0);
      // The commands include routes, so the test is about the route decisions.
      expect(kept.log).toMatch(/"type":"(startRoute|buyRoute)"/);
      expect(kept.log).toBe(measured.log);
      expect(kept.state).toBe(measured.state);
    });
  }
});

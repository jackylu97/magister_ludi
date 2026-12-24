/**
 * Missions (`docs/plans/missions-2026-12-23.md`), and the two rulings of
 * 2026-11-27 about the tide that share this bench:
 *
 *   - an apostle or a prophet opens a **mission** in a town. It walks there by
 *     itself, the mission opens some turns later, and it then presses that town
 *     only. In another empire's town it pays its sender while the town follows;
 *   - a **capital** that follows a religion presses it at twice a town's
 *     strength, as the "Capital" line;
 *   - pressure travels **along roads**.
 *
 * Every board here is a blank grassland, so each town stands where it is put
 * and each distance is the column difference along one row.
 */

import { describe, expect, it } from 'vitest';

import { nextBotCommand } from '../../src/ai/bot';
import { foundCityAt } from '../../src/sim/cities';
import { type Command, applyCommand } from '../../src/sim/commands';
import { snapshotState } from '../../src/sim/game';
import { createMap, getTileAt, tileIndex } from '../../src/sim/map';
import { openMissionError } from '../../src/sim/missionErrands';
import { explainMissionPay, missionOf, missionPay, missionWage } from '../../src/sim/missions';
import {
  CAPITAL_LINE,
  MISSION_LINE,
  ROAD_LINE,
  chargeCostOf,
  explainPressure,
  explainPressureBySource,
  foldPressureBySource,
  foundReligion,
  holySites,
  pressureTotals,
  roadJoinedCities,
  spreadReligion,
} from '../../src/sim/religion';
import type { BeliefId } from '../../src/sim/religionData';
import { RULES } from '../../src/sim/rulesData';
import { type City, type GameState, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { EXPLORED, HIDDEN, resetVisibility } from '../../src/sim/visibility';
import { explainEmpireLines } from '../../src/sim/yields/empire';
import { newGame } from './newGameHelpers';

const R = RULES.religion;
const ROW = 6;

/** A blank grassland board, forty hexes wide, with two seats and nothing on it. */
function bench(): GameState {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width: 40, height: 14, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(40 * 14).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  return state;
}

function town(state: GameState, playerId: number, col: number, population = 4): City {
  const city = foundCityAt(state, playerId, getTileAt(state.map, col, ROW)!);
  city.population = population;
  bumpRevision(state);
  return city;
}

/** A founded religion for a seat, with one god behind it. */
function faith(state: GameState, playerId: number, god = 'keeperOfTheHearth') {
  playerById(state, playerId)!.pantheon.beliefs.push(god as BeliefId);
  return foundReligion(state, playerById(state, playerId)!);
}

/** Every citizen of the town follows the religion. */
function follows(city: City, religion: { id: number }): void {
  city.followers = { [religion.id]: city.population };
}

function at(state: GameState, col: number, row = ROW) {
  return getTileAt(state.map, col, row)!;
}

/** The lines of one kind, for one religion. */
function linesOf(state: GameState, city: City, source: string, religion = 0) {
  return explainPressure(state, city).filter((line) => line.source === source && line.religion === religion);
}

/** Every hex seat 0 has seen, because a preacher is sent only to a town its empire has found. */
function exploreAll(state: GameState, seat = 0): void {
  const grid = state.visibility[seat]!;
  for (let index = 0; index < grid.length; index++) if (grid[index] === HIDDEN) grid[index] = EXPLORED;
  bumpRevision(state);
}

/** A home town, a religion, a rival's town at column 20, and an apostle at `col`. */
function errand(col = 19, population = 6) {
  const state = bench();
  const home = town(state, 0, 3);
  const religion = faith(state, 0);
  const target = town(state, 1, 20, population);
  const apostle = createUnit(state, 0, 'apostle', col, ROW);
  exploreAll(state);
  return { state, home, religion, target, apostle };
}

function open(state: GameState, unitId: number, cityId: number) {
  return applyCommand(state, { type: 'openMission', playerId: 0, unitId, cityId });
}

/** Writes an open mission straight into the town, for the tests about what one does. */
function placed(state: GameState, city: City, religion: { id: number }, by = 0): void {
  city.missions = [...(city.missions ?? []), { by, religion: religion.id, opensTurn: state.turn }];
  bumpRevision(state);
}

describe('opening a mission', () => {
  it('places it at once from beside the town, for one charge, and opens it later', () => {
    const { state, religion, target, apostle } = errand();
    expect(chargeCostOf(state, 0, 'openMission')).toBe(R.missionCharges);
    const charges = apostle.chargesLeft!;
    expect(open(state, apostle.id, target.id).ok).toBe(true);
    expect(target.missions).toEqual([
      { by: 0, religion: religion.id, opensTurn: state.turn + R.missionOpenTurns },
    ]);
    expect(apostle.chargesLeft).toBe(charges - R.missionCharges);
    expect(apostle.missionTo).toBeUndefined();
    expect(linesOf(state, target, MISSION_LINE)).toEqual([]);
    state.turn += R.missionOpenTurns;
    bumpRevision(state);
    expect(linesOf(state, target, MISSION_LINE)).toEqual([
      { religion: religion.id, source: MISSION_LINE, amount: R.missionStrength },
    ]);
  });

  it('walks a far preacher there by itself, over the turns it needs', () => {
    const { state, target, apostle } = errand(10);
    expect(open(state, apostle.id, target.id).ok).toBe(true);
    expect(apostle.missionTo).toBe(target.id);
    expect(target.missions ?? []).toEqual([]);
    for (let turn = 0; turn < 12 && !target.missions; turn++) {
      for (const playerId of [0, 1]) applyCommand(state, { type: 'endTurn', playerId });
    }
    expect(target.missions).toHaveLength(1);
  });

  it('refuses a town at war, a second mission of the religion, and an empire with no religion', () => {
    const { state, religion, target, apostle } = errand();
    const before = snapshotState(state);
    state.wars.push({ a: 0, b: 1, declaredTurn: state.turn });
    expect(openMissionError(state, 0, apostle.id, target.id)).toContain('at war');
    expect(open(state, apostle.id, target.id).ok).toBe(false);
    state.wars.pop();
    expect(snapshotState(state)).toBe(before);
    placed(state, target, religion);
    expect(openMissionError(state, 0, apostle.id, target.id)).toContain('already has a mission');
    const stranger = createUnit(state, 1, 'apostle', 21, ROW);
    exploreAll(state, 1);
    expect(openMissionError(state, 1, stranger.id, target.id)).toBe(
      'You have founded no religion for a mission to press',
    );
  });
});

describe('what a mission does', () => {
  it('presses its own town only', () => {
    const { state, home, religion, target } = errand();
    const beside = town(state, 1, 24);
    placed(state, target, religion);
    expect(linesOf(state, target, MISSION_LINE)[0]!.amount).toBe(R.missionStrength);
    expect(linesOf(state, beside, MISSION_LINE)).toEqual([]);
    expect(linesOf(state, home, MISSION_LINE)).toEqual([]);
    const before = target.pressureBank?.[religion.id] ?? 0;
    const turned = target.followers?.[religion.id] ?? 0;
    const total = pressureTotals(state, target)[religion.id]!;
    spreadReligion(state);
    const gained = ((target.followers?.[religion.id] ?? 0) - turned) * R.pressurePerConvert;
    expect(gained + (target.pressureBank?.[religion.id] ?? 0) - before).toBe(total);
  });

  it('pays its sender while a rival\u2019s town follows, and more from a larger town', () => {
    const { state, home, religion, target } = errand(19, 10);
    placed(state, target, religion);
    const mission = missionOf(target, religion.id)!;
    expect(missionPay(state, target, mission)).toEqual({ faith: 0, culture: 0 });
    follows(target, religion);
    bumpRevision(state);
    const wage = { faith: R.missionFaith + Math.floor(10 / R.missionCitizensPerFaith), culture: R.missionCulture };
    expect(missionPay(state, target, mission)).toEqual(wage);
    expect(explainMissionPay(state, 0)).toEqual({ ...wage, towns: 1 });
    const line = explainEmpireLines(state, 0).find((one) => one.origin === 'mission')!;
    expect([line.faith, line.culture]).toEqual([wage.faith, wage.culture]);
    // A mission at home pays nothing.
    expect(missionWage(state, 0, home)).toEqual({ faith: 0, culture: 0 });
    // War stops the pay and leaves the mission.
    state.wars.push({ a: 0, b: 1, declaredTurn: state.turn });
    bumpRevision(state);
    expect(missionPay(state, target, mission)).toEqual({ faith: 0, culture: 0 });
    expect(target.missions).toHaveLength(1);
  });
});

describe('a capital presses twice', () => {
  it('prints its own line at twice a town’s strength, in place of a nearby city’s', () => {
    const state = bench();
    const capital = town(state, 0, 3);
    const religion = faith(state, 0);
    follows(capital, religion);
    const other = town(state, 0, 15);
    follows(other, religion);
    // One town six hexes from each: the capital and an ordinary town.
    const target = town(state, 1, 9);
    expect(R.capitalStrengthPercent).toBe(200);
    expect(linesOf(state, target, CAPITAL_LINE)).toEqual([
      { religion: religion.id, source: CAPITAL_LINE, amount: 2 * R.cityStrength },
    ]);
    expect(linesOf(state, target, 'Nearby city')).toEqual([
      { religion: religion.id, source: 'Nearby city', amount: R.cityStrength },
    ]);
  });

  it('counts a rival’s capital that follows, and reaches no further than a town', () => {
    const state = bench();
    town(state, 0, 3);
    const religion = faith(state, 0);
    const rivalSeat = town(state, 1, 20);
    follows(rivalSeat, religion);
    const near = town(state, 0, 20 + R.cityRange);
    const far = town(state, 0, 20 - R.cityRange - 1);
    expect(linesOf(state, near, CAPITAL_LINE)[0]?.amount).toBe(2 * R.cityStrength);
    expect(linesOf(state, far, CAPITAL_LINE)).toEqual([]);
  });
});

describe('pressure along roads, restored', () => {
  /** A following capital at column 3 and a rival town beyond a town's reach of it. */
  function roadWorld() {
    const state = bench();
    const source = town(state, 0, 3);
    const religion = faith(state, 0);
    follows(source, religion);
    const target = town(state, 1, 3 + R.cityRange + 6);
    return { state, source, religion, target };
  }

  function pave(state: GameState, from: number, to: number): void {
    for (let col = from; col <= to; col++) at(state, col).road = 0;
    bumpRevision(state);
  }

  it('presses nothing without a road, and a quarter of a town’s strength at any distance with one', () => {
    const { state, religion, target, source } = roadWorld();
    expect(linesOf(state, target, ROAD_LINE)).toEqual([]);
    pave(state, source.col + 1, target.col - 1);
    expect(R.roadStrengthPercent).toBe(25);
    expect(linesOf(state, target, ROAD_LINE)).toEqual([
      { religion: religion.id, source: ROAD_LINE, amount: (R.cityStrength * R.roadStrengthPercent) / 100 },
    ]);
    const parts = explainPressureBySource(state, target).filter((part) => part.source === ROAD_LINE);
    expect(parts.map((part) => part.fromCityId)).toEqual([source.id]);
  });

  it('is cut by a gap in the road', () => {
    const { state, target, source } = roadWorld();
    pave(state, source.col + 1, target.col - 1);
    delete at(state, source.col + 4).road;
    bumpRevision(state);
    expect(linesOf(state, target, ROAD_LINE)).toEqual([]);
  });

  it('stops at a town whose own hex is unpaved, and goes on through a paved one', () => {
    const { state, target, source } = roadWorld();
    pave(state, source.col + 1, target.col - 1);
    const between = town(state, 1, source.col + 6, 2);
    delete at(state, between.col).road;
    bumpRevision(state);
    expect(roadJoinedCities(state, [target]).map((city) => city.id)).toEqual([between.id]);
    expect(linesOf(state, target, ROAD_LINE)).toEqual([]);
    at(state, between.col).road = 1;
    bumpRevision(state);
    expect(roadJoinedCities(state, [target]).map((city) => city.id)).toEqual([source.id, between.id]);
    expect(linesOf(state, target, ROAD_LINE).length).toBe(1);
  });

  it('lets a reader narrow the fill to the hexes it knows', () => {
    const { state, target, source } = roadWorld();
    pave(state, source.col + 1, target.col - 1);
    const unseen = (tile: { col: number }) => tile.col !== source.col + 3;
    expect(roadJoinedCities(state, [target], unseen)).toEqual([]);
    expect(roadJoinedCities(state, [target]).map((city) => city.id)).toEqual([source.id]);
  });
});

describe('the breakdown with every source at once', () => {
  it('folds, part by part, to what the tide banks', () => {
    // The capital five hexes west of the target, with a temple and a holy site
    // beside it; a following town five hexes east; a far following town joined
    // to both by a road and sending a caravan; and a mission in the target.
    const state = bench();
    const capital = town(state, 0, 7);
    const religion = faith(state, 0);
    follows(capital, religion);
    capital.buildings.push('altar');
    at(state, 8).improvement = 'holySite';
    state.tileOwner[tileIndex(state.map, 8, ROW)] = capital.id;
    const target = town(state, 1, 12, 6);
    const near = town(state, 0, 17, 3);
    follows(near, religion);
    const far = town(state, 0, 30, 2);
    follows(far, religion);
    for (let col = 13; col < 30; col++) at(state, col).road = 0;
    const trader = createUnit(state, 0, 'trader', far.col, ROW);
    trader.trade = { from: far.id, to: target.id, outbound: true };
    placed(state, target, religion);

    const sites = holySites(state);
    for (const city of state.cities) {
      const parts = explainPressureBySource(state, city, sites);
      const totals = pressureTotals(state, city, sites);
      for (const faithOf of state.religions) {
        expect(foldPressureBySource(parts, faithOf.id), city.name).toBe(totals[faithOf.id]);
      }
    }
    const kinds = new Set(explainPressure(state, target).map((line) => line.source));
    for (const kind of ['Holy site', 'Nearby city', CAPITAL_LINE, ROAD_LINE, 'Trade route', MISSION_LINE]) {
      expect(kinds, kind).toContain(kind);
    }
    // And the bank moves by exactly the fold.
    const perConvert = Math.max(1, Math.floor(R.pressurePerConvert));
    const banked = target.pressureBank?.[religion.id] ?? 0;
    const turned = target.followers?.[religion.id] ?? 0;
    const total = pressureTotals(state, target)[religion.id]!;
    spreadReligion(state);
    const nowTurned = (target.followers?.[religion.id] ?? 0) - turned;
    const nowBanked = (target.pressureBank?.[religion.id] ?? 0) - banked;
    expect(nowTurned * perConvert + nowBanked).toBe(total);
  });
});

describe('the bots', () => {
  it('send an apostle with nothing nearer to do to open a mission in a town that does not follow', () => {
    const { state, apostle } = errand(16);
    let sent: Command | null = null;
    for (let step = 0; step < 120 && sent === null; step++) {
      const command = nextBotCommand(state, 0);
      if (command === null || command.type === 'endTurn') break;
      if ('unitId' in command && command.unitId === apostle.id) sent = command;
      else if (!applyCommand(state, command).ok) break;
    }
    expect(sent?.type).toBe('openMission');
  });
});

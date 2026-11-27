/**
 * Pressure along roads at a quarter of a town's strength, and The Long Road's
 * town's full strength (the user's ruling of 2026-11-27, `docs/flags.md`:
 * "For roads: let's say roads press at 1/4th the strength of cities, and long
 * road makes it 1:1").
 *
 * A road's figure is a fraction of a point, so these tests also pin that the
 * tide keeps it exactly: the lines, the bank, the convert and a save.
 *
 * Every board is a blank grassland, so each distance is the column difference
 * along one row. The figures are read from `RULES.religion`.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { createMap, getTileAt } from '../../src/sim/map';
import { ROAD_LINE, explainPressure, foundReligion, pressureTotals, roadStrength, spreadReligion } from '../../src/sim/religion';
import type { BeliefId } from '../../src/sim/religionData';
import { RULES } from '../../src/sim/rulesData';
import { type City, type GameState, bumpRevision, playerById } from '../../src/sim/state';
import { cardPressureRule } from '../../src/sim/statecraft';
import { resetVisibility } from '../../src/sim/visibility';
import { newGame } from './newGameHelpers';

const R = RULES.religion;
const ROW = 6;
/** The target town's column: far past a following town's reach of every source. */
const TARGET = 36;

function bench(): GameState {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width: 44, height: 14, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(44 * 14).fill(null);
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

/**
 * Seat 0's religion, followed in `count` towns of seat 0 at columns 3, 5, 7,
 * …, each on one paved road that runs to seat 1's town at `TARGET`.
 */
function roadWorld(count: number) {
  const state = bench();
  const sources: City[] = [];
  for (let i = 0; i < count; i++) sources.push(town(state, 0, 3 + i * 2));
  playerById(state, 0)!.pantheon.beliefs.push('keeperOfTheHearth' as BeliefId);
  const religion = foundReligion(state, playerById(state, 0)!);
  for (const city of sources) city.followers = { [religion.id]: city.population };
  const target = town(state, 1, TARGET, 6);
  for (let col = 3; col < TARGET; col++) getTileAt(state.map, col, ROW)!.road = 0;
  bumpRevision(state);
  // Only roads reach the target: every source is past a town's reach of it.
  expect(TARGET - (3 + (count - 1) * 2)).toBeGreaterThan(R.cityRange);
  return { state, religion, sources, target };
}

/** A road's figure from the rules: a town's strength at `roadStrengthPercent`. */
const QUARTER = (R.cityStrength * R.roadStrengthPercent) / 100;

describe('a road presses a quarter of a town’s strength', () => {
  it('reads the rule as a percentage of a town’s strength, a quarter today', () => {
    expect(R.roadStrengthPercent).toBe(25);
    expect(QUARTER).toBe(R.cityStrength / 4);
    const { state } = roadWorld(1);
    expect(roadStrength(state, 0)).toBe(QUARTER);
  });

  it('presses that figure exactly from one town, with no whole-point floor', () => {
    const { state, religion, target } = roadWorld(1);
    expect(QUARTER % 1).not.toBe(0);
    expect(explainPressure(state, target)).toEqual([{ religion: religion.id, source: ROAD_LINE, amount: QUARTER }]);
    expect(pressureTotals(state, target)[religion.id]).toBe(QUARTER);
  });

  it('adds one quarter for each following town joined by road', () => {
    const { state, religion, target } = roadWorld(3);
    expect(explainPressure(state, target)).toEqual([
      { religion: religion.id, source: ROAD_LINE, amount: 3 * QUARTER },
    ]);
  });

  it('banks the fractions exactly, converts at the whole price, and a save keeps them', () => {
    const { state, religion, target } = roadWorld(1);
    const perConvert = Math.max(1, Math.floor(R.pressurePerConvert));
    const turnsToConvert = perConvert / QUARTER;
    expect(Number.isInteger(turnsToConvert)).toBe(true);
    for (let turn = 1; turn < turnsToConvert; turn++) {
      spreadReligion(state);
      expect(target.pressureBank?.[religion.id], `turn ${turn}`).toBe(turn * QUARTER);
    }
    // A bank with a fraction in it comes back from a save exactly.
    const saved = JSON.parse(JSON.stringify(target.pressureBank)) as Record<string, number>;
    expect(saved[religion.id]).toBe((turnsToConvert - 1) * QUARTER);
    // The last quarter makes the whole price: one citizen turns, and nothing is left.
    spreadReligion(state);
    expect(target.followers?.[religion.id]).toBe(1);
    expect(target.pressureBank?.[religion.id]).toBeUndefined();
  });
});

describe('The Long Road', () => {
  it('makes a road press at a town’s full strength, through the rule its row prints', () => {
    const { state, religion, target } = roadWorld(2);
    religion.enhancer = ['theLongRoad'];
    bumpRevision(state);
    expect(R.roadStrengthPercent + cardPressureRule(state, 0, 'roadStrengthPercent')).toBe(100);
    expect(roadStrength(state, 0)).toBe(R.cityStrength);
    expect(explainPressure(state, target)).toEqual([
      { religion: religion.id, source: ROAD_LINE, amount: 2 * R.cityStrength },
    ]);
  });

  it('keeps what it does for trade routes', () => {
    const { state, religion } = roadWorld(1);
    religion.enhancer = ['theLongRoad'];
    bumpRevision(state);
    expect(cardPressureRule(state, 0, 'routeStrength')).toBe(2);
    expect(cardPressureRule(state, 0, 'routeBothWays')).toBeGreaterThan(0);
  });
});

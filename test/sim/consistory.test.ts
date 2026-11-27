/**
 * The Consistory: an age IV empire building opened by The Holy Office. Rival
 * religions press the owner's towns 50% less along roads, along trade routes
 * and from missions (`docs/plans/age-four-and-tiers-build-2026-11-27.md`,
 * section 4 a; ruled in `docs/flags.md`, 2026-11-27).
 *
 * The cut is one `pressureRule` row with a new field, `sources`, that names
 * the kinds of line it reaches. It stacks with the belief Inquisition (−30 on
 * every line) and the Order The Holy Inquisition (−80 on every line) the way
 * those two stack with each other: the percentages add, each line's figure is
 * floored at nothing, and the "Resisted" line is floored to a whole point once.
 *
 * The board: seat 0's religion presses seat 1's town (the target) by every
 * kind of line at once, and only by these. The figures are read from
 * `RULES.religion`.
 */

import { describe, expect, it } from 'vitest';

import { explainBuildingRow } from '../../src/ai/value';
import { valueContext } from '../../src/ai/bot';
import { BUILDING_IDS, buildingDef } from '../../src/sim/buildingData';
import { foundCityAt } from '../../src/sim/cities';
import { type Command, applyCommand } from '../../src/sim/commands';
import { createMap, getTileAt } from '../../src/sim/map';
import {
  MISSION_LINE,
  RESISTED_LINE,
  ROAD_LINE,
  explainPressure,
  foundReligion,
  pressureTotals,
  templeShare,
} from '../../src/sim/religion';
import { ALL_BELIEF_IDS, type BeliefId, beliefDef } from '../../src/sim/religionData';
import { RULES } from '../../src/sim/rulesData';
import { type City, type GameState, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { cardRivalPressureBySource, cardRivalPressurePercent, describeCard, stripRefs } from '../../src/sim/statecraft';
import { type CardEffect, ORDER_IDS, type OrderId, PRESSURE_SOURCE_KINDS, orderDef } from '../../src/sim/statecraftData';
import { BUILDING_UNLOCK_TECH } from '../../src/sim/techData';
import { resetVisibility } from '../../src/sim/visibility';
import { newGame } from './newGameHelpers';

const R = RULES.religion;
const ROW = 6;
const CONSISTORY = 'theConsistory' as const;
/** The row's own figure. */
const CUT = -50;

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

/**
 * Seat 0's capital at column 3, and four following towns within a town's
 * reach of seat 1's town (the target, column 30): one west of it at column 26
 * and three east of it. Between the capital and the target: two caravans from
 * the capital, two missions, and a road from the capital through the west
 * town to the target. So the target hears four nearby towns, two routes, two
 * missions and two roads, and nothing else.
 */
function world() {
  const state = bench();
  const capital = town(state, 0, 3);
  const target = town(state, 1, 30, 8);
  const near = town(state, 0, 30 - 4);
  const east = [33, 34, 35].map((col) => town(state, 0, col, 2));
  for (const one of [near, ...east]) expect(Math.abs(one.col - target.col)).toBeLessThanOrEqual(R.cityRange);
  playerById(state, 0)!.pantheon.beliefs.push('keeperOfTheHearth' as BeliefId);
  const religion = foundReligion(state, playerById(state, 0)!);
  for (const city of [capital, near, ...east]) city.followers = { [religion.id]: city.population };
  for (let i = 0; i < 2; i++) {
    const trader = createUnit(state, 0, 'trader', capital.col, ROW);
    trader.trade = { from: capital.id, to: target.id, outbound: true };
  }
  for (const col of [18, 19]) {
    const apostle = createUnit(state, 0, 'apostle', col, ROW);
    expect(applyCommand(state, { type: 'buildMission', playerId: 0, unitId: apostle.id } as Command).ok).toBe(true);
  }
  for (let col = capital.col + 1; col < target.col; col++) getTileAt(state.map, col, ROW)!.road = 0;
  bumpRevision(state);
  return { state, capital, near, target, religion };
}

/** What each kind of line presses on the target, read off its lines. */
function heard(state: GameState, target: City, religion: number) {
  const lines = explainPressure(state, target).filter((line) => line.religion === religion);
  const of = (source: string) => lines.find((line) => line.source === source)?.amount ?? 0;
  return {
    lines,
    near: of('Nearby city'),
    far: of(ROAD_LINE) + of('Trade route') + of(MISSION_LINE),
    resisted: of(RESISTED_LINE),
  };
}

/** The let-through `rivalShare` should print: each part at its own percentage, floored once. */
function expected(near: number, far: number, all: number, narrow: number): number {
  return Math.floor((near * Math.max(0, 100 + all) + far * Math.max(0, 100 + all + narrow)) / 100);
}

/** Gives seat 1 its own religion with the belief Inquisition. */
function inquisition(state: GameState): void {
  const bors = playerById(state, 1)!;
  bors.pantheon.beliefs.push('herdGods' as BeliefId);
  const own = foundReligion(state, bors);
  own.enhancer = ['inquisition'];
  bumpRevision(state);
}

/** Seats The Holy Inquisition in seat 1's council. */
function holyInquisition(state: GameState): void {
  const bors = playerById(state, 1)!;
  const id = 'theHolyInquisition' as OrderId;
  bors.statecraft.orders = [...bors.statecraft.orders, id];
  bors.statecraft.slots = [...bors.statecraft.slots, { card: id, sealedUntil: 0 }];
  bumpRevision(state);
}

describe('the row', () => {
  it('is a large empire building opened by The Holy Office, sized by the standard, with no figure of its own', () => {
    const def = buildingDef(CONSISTORY);
    expect(BUILDING_IDS).toContain(CONSISTORY);
    expect(def.size).toBe('large');
    expect((def as { cost?: number }).cost).toBeUndefined();
    expect(def.oncePerEmpire).toBe(true);
    expect(def.empireBuilding).toBe(true);
    expect(BUILDING_UNLOCK_TECH.get(CONSISTORY)).toBe('theHolyOffice');
    expect(def.effects).toEqual([
      { kind: 'pressureRule', rule: 'rivalPressurePercent', delta: CUT, sources: ['road', 'route', 'mission'] },
    ]);
  });

  it('says what it does in plain words, and its note has no figure', () => {
    expect(describeCard(CONSISTORY).map((clause) => stripRefs(clause.text))).toEqual([
      'rival religions press your cities 50% less along roads, along trade routes and from missions',
    ]);
    expect(buildingDef(CONSISTORY).note).not.toMatch(/\d/);
  });

  it('is priced by the bots through the building appraisal, with its written effect', () => {
    const { state } = world();
    const ctx = valueContext(state, playerById(state, 1)!);
    const row = explainBuildingRow(CONSISTORY, ctx);
    expect(row.terms.some((term) => term.label === 'its written effects')).toBe(true);
  });
});

describe('the cut, line by line', () => {
  it('halves rival pressure along roads, trade routes and missions, and leaves a nearby town alone', () => {
    const { state, target, religion } = world();
    const before = heard(state, target, religion.id);
    // Every kind is on the board, and nothing resists yet.
    expect(before.near).toBe(4 * R.cityStrength);
    expect(before.lines.map((line) => line.source)).toEqual(['Nearby city', ROAD_LINE, 'Trade route', MISSION_LINE]);
    expect(before.far).toBe(
      2 * ((R.cityStrength * R.roadStrengthPercent) / 100) +
        2 * R.routeStrength +
        2 * ((R.cityStrength * R.missionStrengthPercent) / 100),
    );
    expect(before.resisted).toBe(0);

    target.buildings.push(CONSISTORY);
    bumpRevision(state);
    expect(cardRivalPressurePercent(state, target)).toBe(0);
    expect(cardRivalPressureBySource(state, target)).toEqual({ road: CUT, route: CUT, mission: CUT });
    const after = heard(state, target, religion.id);
    const total = expected(before.near, before.far, 0, CUT);
    expect(after.resisted).toBe(total - (before.near + before.far));
    expect(pressureTotals(state, target)[religion.id]).toBe(total);
  });

  it('cuts each kind alone, and only that kind', () => {
    for (const kind of [ROAD_LINE, 'Trade route', MISSION_LINE]) {
      const { state, target, religion } = world();
      // Take away the other far kinds, so this kind is the only one cut.
      if (kind !== ROAD_LINE) for (const tile of state.map.tiles) delete tile.road;
      if (kind !== 'Trade route') state.units = state.units.filter((unit) => unit.trade === undefined);
      if (kind !== MISSION_LINE) for (const tile of state.map.tiles) if (tile.improvement === 'mission') delete tile.improvement;
      bumpRevision(state);
      const before = heard(state, target, religion.id);
      expect(before.lines.map((line) => line.source), kind).toEqual(['Nearby city', kind]);
      target.buildings.push(CONSISTORY);
      bumpRevision(state);
      expect(pressureTotals(state, target)[religion.id], kind).toBe(expected(before.near, before.far, 0, CUT));
    }
  });

  it('does not touch a lump: a proclamation comes by none of these lines', () => {
    const { state, target, religion } = world();
    target.buildings.push(CONSISTORY);
    bumpRevision(state);
    expect(templeShare(state, target, religion, 60)).toBe(60);
  });

  it('does not cut the owner’s own religion', () => {
    const { state, capital, near, religion } = world();
    capital.buildings.push(CONSISTORY);
    bumpRevision(state);
    // The near town is seat 0's, joined by road to the capital, and the faith is seat 0's.
    const lines = explainPressure(state, near).filter((line) => line.religion === religion.id);
    expect(lines.some((line) => line.source === ROAD_LINE)).toBe(true);
    expect(lines.some((line) => line.source === RESISTED_LINE)).toBe(false);
  });
});

describe('how it stacks with Inquisition and The Holy Inquisition', () => {
  it('adds to Inquisition’s −30 on the far lines only', () => {
    const { state, target, religion } = world();
    inquisition(state);
    const plain = heard(state, target, religion.id);
    const all = cardRivalPressurePercent(state, target);
    expect(all).toBe(-30);
    // Inquisition alone: every line at 70%.
    expect(pressureTotals(state, target)[religion.id]).toBe(expected(plain.near, plain.far, all, 0));
    target.buildings.push(CONSISTORY);
    bumpRevision(state);
    // With The Consistory: the far lines at 20%, the nearby town still at 70%.
    expect(pressureTotals(state, target)[religion.id]).toBe(expected(plain.near, plain.far, all, CUT));
    expect(heard(state, target, religion.id).lines.filter((line) => line.source === RESISTED_LINE)).toHaveLength(1);
  });

  it('adds to The Holy Inquisition’s −80, and the far lines stop at nothing rather than push', () => {
    const { state, target, religion } = world();
    holyInquisition(state);
    const plain = heard(state, target, religion.id);
    const all = cardRivalPressurePercent(state, target);
    expect(all).toBe(-80);
    target.buildings.push(CONSISTORY);
    bumpRevision(state);
    // −130 on the far lines is floored at nothing; the nearby towns keep 20%,
    // and the far lines do not take that 20% back.
    expect(expected(plain.near, plain.far, all, 0)).toBeGreaterThan(expected(plain.near, 0, all, 0));
    const total = pressureTotals(state, target)[religion.id]!;
    expect(total).toBe(expected(plain.near, 0, all, 0));
    expect(total).toBeGreaterThan(0);
  });

  it('with all three, every line stops at nothing and the total is never below zero', () => {
    const { state, target, religion } = world();
    inquisition(state);
    holyInquisition(state);
    target.buildings.push(CONSISTORY);
    bumpRevision(state);
    expect(cardRivalPressurePercent(state, target)).toBe(-110);
    expect(pressureTotals(state, target)[religion.id]).toBe(0);
    const lines = explainPressure(state, target).filter((line) => line.religion === religion.id);
    expect(lines.reduce((sum, line) => sum + line.amount, 0)).toBe(0);
  });
});

describe('the register: the new field is named by a live row and read', () => {
  it('names every kind of line it declares on some live row', () => {
    const named = new Set<string>();
    const walk = (effects: readonly CardEffect[] | undefined): void => {
      for (const effect of effects ?? []) {
        if (effect.kind === 'pressureRule' && effect.sources !== undefined) for (const kind of effect.sources) named.add(kind);
      }
    };
    for (const id of BUILDING_IDS) if (buildingDef(id).retired !== true) walk(buildingDef(id).effects);
    for (const id of ALL_BELIEF_IDS) walk(beliefDef(id).effects);
    for (const id of ORDER_IDS) walk(orderDef(id).effects);
    for (const kind of PRESSURE_SOURCE_KINDS) expect(named.has(kind), kind).toBe(true);
  });

  it('is read for the rival percentage only, and the all-line reader leaves such a row out', () => {
    const { state, target } = world();
    target.buildings.push(CONSISTORY);
    bumpRevision(state);
    expect(cardRivalPressurePercent(state, target)).toBe(0);
    expect(Object.keys(cardRivalPressureBySource(state, target)).sort()).toEqual([...PRESSURE_SOURCE_KINDS].sort());
  });
});

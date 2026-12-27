/**
 * **The Tier IV build, group 5** (`docs/plans/tier-four-build-2026-12-27.md`):
 * four cards about war and movement. A heal that needs no rest, borders that
 * wound, borders that are roads, and a penalty on a rival's faithful towns.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { moverOf, routeMemo } from '../../src/ai/routeMemo';
import { scoreEffects } from '../../src/ai/value';
import { claimTile, foundCityAt, refreshCityDerived } from '../../src/sim/cities';
import { type WallShotReport, runBorderWounds } from '../../src/sim/combat';
import { applyCommand } from '../../src/sim/commands';
import { explainUnitHeal, foldUnitHeal, unitHealRefusal } from '../../src/sim/healing';
import { raiseImprovement } from '../../src/sim/map';
import { advanceAlongPath } from '../../src/sim/movement';
import { findPath, moveProfile, pathTurns, reachableTiles } from '../../src/sim/pathfind';
import { readCity } from '../../src/sim/readings';
import {
  type City, type GameState, type Player, type Unit,
  bumpRevision, createUnit, playerById,
} from '../../src/sim/state';
import { describeCard, stripRefs } from '../../src/sim/statecraft';
import { anyCardDef, cardExcommunicationOn } from '../../src/sim/statecraft/evaluator';
import type { OrderId } from '../../src/sim/statecraftData';
import { closeWar, openWar } from '../../src/sim/wars';
import { cityYieldPercents, foldCity } from '../../src/sim/yields/town';
import { at, bareState } from './improvementHelpers';

const seat = (state: GameState, id = 0): Player => playerById(state, id)!;

function slot(state: GameState, id: string, owner = 0): void {
  const sc = seat(state, owner).statecraft;
  sc.orders.push(id as OrderId);
  sc.slots.push({ card: id as OrderId, sealedUntil: state.turn });
  bumpRevision(state);
}

function town(state: GameState, col: number, row: number, population = 4, owner = 0): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  city.population = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

function quiet(width = 30, wild = false): GameState {
  const state = bareState(width, 12, wild);
  state.wars = [];
  return state;
}

describe('The Commissariat', () => {
  function wounded(card = true) {
    const state = quiet();
    town(state, 5, 5);
    if (card) slot(state, 'theCommissariat');
    const unit = createUnit(state, 0, 'warrior', 15, 5);
    unit.hp = 40;
    bumpRevision(state);
    return { state, unit };
  }
  const heal = (state: GameState, unit: Unit): number => foldUnitHeal(explainUnitHeal(state, unit));

  it('heals 5 to a unit that moved or attacked', () => {
    const { state, unit } = wounded();
    unit.movesLeft = 0;
    unit.hasAttacked = true;
    bumpRevision(state);
    expect(unitHealRefusal(state, unit)).not.toBeNull();
    expect(explainUnitHeal(state, unit)).toEqual([{ label: expect.stringContaining('The Commissariat'), amount: 5 }]);
  });

  it('adds 5 once to a unit that rested', () => {
    const [plain, held] = [wounded(false), wounded()];
    expect(heal(held.state, held.unit)).toBe(heal(plain.state, plain.unit) + 5);
  });

  it('stops at full health', () => {
    const { state, unit } = wounded();
    unit.movesLeft = 0;
    unit.hp = 98;
    expect(heal(state, unit)).toBe(2);
    unit.hp = 100;
    expect(heal(state, unit)).toBe(0);
  });
});

describe('The Pré Carré', () => {
  function field(card = true) {
    const state = quiet(30, true);
    const city = town(state, 5, 5);
    town(state, 20, 5, 4, 1);
    openWar(state, 1, 0);
    if (card) slot(state, 'thePreCarre');
    const report = { wallShots: [] as WallShotReport[] };
    return { state, city, report };
  }

  it('wounds enemies and barbarians on your hexes, civilians too, and nobody else', () => {
    const { state, city, report } = field();
    const wild = state.players.find((player) => player.barbarian)!.id;
    const inside = createUnit(state, 1, 'warrior', 6, 5);
    const raider = createUnit(state, wild, 'warrior', 4, 5);
    const settler = createUnit(state, 1, 'settler', 5, 4);
    const outside = createUnit(state, 1, 'warrior', 12, 5);
    const own = createUnit(state, 0, 'warrior', 5, 6);
    bumpRevision(state);
    const before = [inside, raider, settler, outside, own].map((unit) => unit.hp);
    const rolls = JSON.stringify(state.rng);
    runBorderWounds(state, report);
    expect([inside, raider, settler, outside, own].map((unit, i) => before[i]! - unit.hp)).toEqual([5, 5, 5, 0, 0]);
    expect(JSON.stringify(state.rng)).toBe(rolls);
    expect(report.wallShots).toHaveLength(3);
    expect(report.wallShots.every((shot) => shot.border === true && shot.damage === 5 && shot.cityId === city.id)).toBe(true);
  });

  it('does nothing at peace, or without the card', () => {
    const peace = field();
    closeWar(peace.state, 0, 1);
    const none = field(false);
    for (const { state, report } of [peace, none]) {
      const unit = createUnit(state, 1, 'warrior', 6, 5);
      const hp = unit.hp;
      bumpRevision(state);
      runBorderWounds(state, report);
      expect(unit.hp).toBe(hp);
      expect(report.wallShots).toEqual([]);
    }
  });

  it('removes a unit it kills, counts the kill and pays the cards', () => {
    const { state, report } = field();
    const doomed = createUnit(state, 1, 'warrior', 6, 5);
    const second = createUnit(state, 1, 'warrior', 4, 5);
    doomed.hp = 5;
    second.hp = 3;
    slot(state, 'songsOfTheFallen');
    const [kills, culture] = [seat(state).unitsKilled, seat(state).culturePool];
    runBorderWounds(state, report);
    expect(state.units.some((unit) => unit.id === doomed.id || unit.id === second.id)).toBe(false);
    expect(seat(state).unitsKilled).toBe((kills ?? 0) + 2);
    expect(seat(state).culturePool).toBeGreaterThan(culture);
    expect(report.wallShots.map((shot) => [shot.killed, shot.damage])).toEqual([[true, 5], [true, 3]]);
  });

  it('runs at the end of the turn, before units heal, and reports the damage', () => {
    const { state } = field();
    const unit = createUnit(state, 1, 'warrior', 6, 5);
    unit.hp = 60;
    unit.movesLeft = 0;
    bumpRevision(state);
    let result = applyCommand(state, { type: 'endTurn', playerId: 0 });
    result = applyCommand(state, { type: 'endTurn', playerId: 1 });
    if (!result.ok) throw new Error(result.error);
    expect(result.wallShots?.some((shot) => shot.border === true && shot.unitId === unit.id)).toBe(true);
    expect(unit.hp).toBe(55);
  });
});

describe('The Grenzers', () => {
  /** Seat 0 owns a strip of hills from column 3 to 9 on row 5. */
  function strip(card = true) {
    const state = quiet();
    const city = town(state, 3, 5);
    for (let col = 4; col <= 9; col++) claimTile(state, city, at(state, col, 5));
    for (const tile of state.map.tiles) tile.hills = true;
    if (card) slot(state, 'theGrenzers');
    bumpRevision(state);
    return { state, city };
  }

  it('makes the path, the highlight, the estimate and the walk agree', () => {
    const { state } = strip();
    const unit = createUnit(state, 0, 'warrior', 4, 5);
    bumpRevision(state);
    const goal = at(state, 9, 5);
    // Five steps on road, at a third each, with two points of movement.
    const path = findPath(state, unit, goal)!;
    expect(path).toHaveLength(5);
    expect(path.every((cell) => cell.row === 5)).toBe(true);
    expect(pathTurns(state, unit, path)).toBe(1);
    const lit = highlighted(state, unit);
    expect(lit.has('9,5')).toBe(true);
    advanceAlongPath(state, unit, path);
    expect([unit.col, unit.row]).toEqual([9, 5]);
    const plain = strip(false);
    const slow = createUnit(plain.state, 0, 'warrior', 4, 5);
    bumpRevision(plain.state);
    expect(highlighted(plain.state, slow).has('9,5')).toBe(false);
  });

  it('spends the same movement as a real road does', () => {
    const spent = (paved: boolean): number => {
      const { state } = strip(!paved);
      if (paved) for (let col = 3; col <= 9; col++) at(state, col, 5).road = 0;
      const unit = createUnit(state, 0, 'warrior', 4, 5);
      bumpRevision(state);
      const full = unit.movesLeft;
      advanceAlongPath(state, unit, [{ col: 5, row: 5 }, { col: 6, row: 5 }]);
      return full - unit.movesLeft;
    };
    expect(spent(false)).toBe(spent(true));
    expect(spent(false)).toBeLessThan(1);
  });

  it('serves its owner alone, on land alone, and leaves the roads of the map as they are', () => {
    const { state } = strip();
    const mine = createUnit(state, 0, 'warrior', 4, 5);
    const theirs = createUnit(state, 1, 'warrior', 4, 6);
    bumpRevision(state);
    const ground = moveProfile(state, mine).ownGround!;
    expect(ground.has(at(state, 5, 5))).toBe(true);
    expect(ground.has(at(state, 15, 5))).toBe(false);
    at(state, 5, 5).terrain = 'coast';
    expect(ground.has(at(state, 5, 5))).toBe(false);
    expect(moveProfile(state, theirs).ownGround).toBeUndefined();
    expect(state.map.tiles.every((tile) => tile.road === undefined)).toBe(true);
  });

  it('is part of the bots’ kept routes', () => {
    const { state } = strip(false);
    const unit = createUnit(state, 0, 'warrior', 4, 5);
    bumpRevision(state);
    const memo = routeMemo(0);
    expect(moverOf(memo, state, unit).ownGround).toBeUndefined();
    slot(state, 'theGrenzers');
    expect(moverOf(memo, state, unit).ownGround).toBeDefined();
  });
});

/** The hexes the movement highlight shows. */
function highlighted(state: GameState, unit: Unit): Set<string> {
  return new Set(reachableTiles(state, unit).map(({ tile }) => `${tile.col},${tile.row}`));
}

describe('The Excommunications', () => {
  function rivals() {
    const state = quiet();
    const home = town(state, 5, 5);
    const devout = town(state, 14, 5, 8, 1);
    const other = town(state, 22, 5, 8, 1);
    raiseImprovement(at(state, 5, 5), 'holySite' as never, state.turn);
    state.religions.push({
      id: 0, founderId: 0, name: 'The Testament', pantheon: [], follower: [], enhancer: [],
      foundedTurn: state.turn, holySite: { col: 5, row: 5 },
    } as never);
    home.followers = { 0: 4 };
    devout.followers = { 0: 8 };
    slot(state, 'theExcommunications');
    return { state, home, devout, other };
  }
  const line = (state: GameState, city: City) =>
    cityYieldPercents(state, city).filter((row) => row.card === ('theExcommunications'));

  it('halves the production of an enemy town that follows your religion, with a line that says why', () => {
    const { state, home, devout, other } = rivals();
    const full = foldCity(state, devout).production;
    expect(full).toBeGreaterThan(1);
    expect(line(state, devout)).toEqual([]);
    openWar(state, 1, 0);
    bumpRevision(state);
    expect(line(state, devout)).toMatchObject([{ yield: 'production', percent: -50, stage: 'empire' }]);
    expect(line(state, devout)[0]!.source).toContain('The Excommunications');
    expect(foldCity(state, devout).production).toBeCloseTo(full / 2, 0);
    expect(line(state, other)).toEqual([]);
    expect(line(state, home)).toEqual([]);
  });

  it('reaches the kept reading at once when the war starts, ends, or the town turns', () => {
    const { state, devout } = rivals();
    const read = (): boolean => JSON.stringify(readCity(state, devout)).includes('The Excommunications');
    expect(read()).toBe(false);
    expect(applyCommand(state, { type: 'declareWar', playerId: 1, targetId: 0 }).ok).toBe(true);
    expect(read()).toBe(true);
    closeWar(state, 0, 1);
    expect(cardExcommunicationOn(state, devout)).toBeNull();
    openWar(state, 0, 1);
    expect(cardExcommunicationOn(state, devout)).not.toBeNull();
    devout.followers = {};
    bumpRevision(state);
    expect(read()).toBe(false);
  });

  it('stops when you lose the holy city', () => {
    const { state, home, devout } = rivals();
    openWar(state, 1, 0);
    bumpRevision(state);
    expect(cardExcommunicationOn(state, devout)).not.toBeNull();
    home.ownerId = 1;
    for (let index = 0; index < state.tileOwner.length; index++) if (state.tileOwner[index] === 0) state.tileOwner[index] = 1;
    bumpRevision(state);
    expect(cardExcommunicationOn(state, devout)).toBeNull();
  });
});

describe('the words and the bots', () => {
  it('gives each card of the group clean words and a finite price', () => {
    const state = quiet();
    town(state, 5, 5, 6);
    const ctx = valueContext(state, seat(state));
    for (const id of ['theCommissariat', 'thePreCarre', 'theGrenzers', 'theExcommunications'] as OrderId[]) {
      const words = describeCard(id).map((clause) => stripRefs(clause.text)).join(' ');
      expect(words.length, id).toBeGreaterThan(0);
      expect(words, id).not.toMatch(/undefined|NaN|\[\[/);
      expect(Number.isFinite(scoreEffects(anyCardDef(id).effects ?? [], ctx)), id).toBe(true);
    }
  });
});

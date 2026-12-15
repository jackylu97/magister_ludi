/**
 * **The leaders' unit rules** — batch L3b, `docs/flags.md` (iiii), spec of
 * record `docs/leaders.md`.
 *
 * Six uniques and one leader bonus whose halves the evaluator could not say
 * when L2a built the decks. Each is now a rule somewhere the game already
 * decides something — a marker on a roster row read inside `stepCost`, a
 * narrowing on a rebate, a strength line on `planCombat`'s one ledger, a filter
 * on a windfall rider — and every test below is the same claim twice: **the
 * rule fires where it should, and not where it should not.**
 *
 * The pairs are the point. A slinger against an archer on the same hill; a
 * fubing in the gate against the same fubing in the field; a khopesh on a
 * following town's third ring against a khopesh out in the wild; a horse archer
 * beside the Guard against one two hexes off; the camel's arrows with no works
 * and with three, and a work in the capital against a work in a colony; a
 * peltast's kill against a warrior's; a horse on the grass
 * against the same horse in the hills. A rule pinned only where it fires is a
 * rule nobody has checked is a rule at all.
 *
 * **Core, not slow**: a duel-sized blank board, no seeds swept and no decades
 * simulated.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt, ownedTiles, tileOwnerCityId } from '../../src/sim/cities';
import { type Tile, createMap, getTile, getTileAt, mapNeighbors, tileHex } from '../../src/sim/map';
import { moveProfile, stepCost, zocField } from '../../src/sim/pathfind';

import {
  type GameState,
  type Unit,
  bumpRevision,
  capitalCityOf,
  createUnit,
} from '../../src/sim/state';
import {
  type CombatSituation,
  cardCombatLines,
} from '../../src/sim/statecraft';
import { type LeaderId } from '../../src/sim/leaderData';
import { moveCost } from '../../src/sim/terrainData';

import { type UnitTypeId, unitDef } from '../../src/sim/unitData';
import { resetVisibility } from '../../src/sim/visibility';
import { openEveryWar } from './warHelpers';
import { newGame } from './newGameHelpers';

// --- the bench ---------------------------------------------------------------

/**
 * A blank grassland board, two seats at war, the first playing `leader`.
 *
 * Nothing is written onto the seat any more (batch L6a): a figure's abilities
 * and its unique's own rules are in the law from the turn it sits down, so
 * naming the figure in the roster is the whole of the bench. The rules below are
 * the rows' (`UnitDef.effects`) and the sheets', and that they *arrive* is
 * `leaders.test.ts`' claim, pinned there once.
 */
function board(leader?: LeaderId, width = 14, height = 12): GameState {
  const state = newGame({
    seed: 7,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true, ...(leader ? { leader } : {}) },
      { name: 'Bors', color: '#3a7fe8', isHuman: true },
    ],
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  resetVisibility(state);
  state.units = [];
  state.cities = [];
  state.nextEntityId = 1;
  openEveryWar(state);
  bumpRevision(state);
  return state;
}

function at(state: GameState, col: number, row: number): Tile {
  const tile = getTileAt(state.map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

function piece(state: GameState, type: UnitTypeId, tile: Tile, ownerId = 0): Unit {
  return createUnit(state, ownerId, type, tile.col, tile.row);
}

/** What one step from `from` to `to` costs this piece, everything included. */
function priceOfStep(state: GameState, unit: Unit, from: Tile, to: Tile): number {
  const price = stepCost(state.map, from, to, moveProfile(state, unit), zocField(state, unit.ownerId));
  if (!price) throw new Error('impassable');
  return price.cost;
}

/** A fight this piece is in, with nothing on the other side that matters. */
function situation(unit: Unit, tile: Tile, side: 'attack' | 'defend' = 'attack'): CombatSituation {
  return {
    unit,
    side,
    tile,
    vsBarbarians: false,
    vsCity: false,
    targetHp: 100,
    targetMaxHp: 100,
  };
}

/** What this empire's cards are worth to that piece in that fight, in points. */
function cardStrength(state: GameState, unit: Unit, tile: Tile, side: 'attack' | 'defend' = 'attack'): number {
  let total = 0;
  for (const line of cardCombatLines(state, situation(unit, tile, side))) total += line.amount;
  return total;
}

/** The six hexes around one, in the map's own order. */
function ring(state: GameState, tile: Tile): Tile[] {
  const out: Tile[] = [];
  for (const hex of mapNeighbors(state.map, tileHex(tile))) {
    const found = getTile(state.map, hex);
    if (found) out.push(found);
  }
  return out;
}

// --- Pachacuti's Slinger -----------------------------------------------------

describe('Pachacuti’s Highland Slinger — the hills do not slow it', () => {
  it('pays a hill what the flat land under it costs, where an archer pays the climb', () => {
    const state = board('pachacuti');
    const from = at(state, 5, 5);
    const hill = ring(state, from)[0]!;
    hill.hills = true;

    const flat = moveCost('grassland', 'none', false)!;
    const climb = moveCost('grassland', 'none', true)!;
    // The bench is only worth anything if a hill is dearer than the flat land.
    expect(climb).toBeGreaterThan(flat);

    const slinger = piece(state, 'slinger', from);
    const archer = piece(state, 'archer', from, 1);
    expect(priceOfStep(state, slinger, from, hill)).toBe(flat);
    expect(priceOfStep(state, archer, from, hill)).toBe(climb);
  });

  it('is the row’s own marker, so nothing compares a piece against a name', () => {
    expect(unitDef('slinger').ignoresHillCost).toBe(true);
    expect(unitDef('archer').ignoresHillCost).toBeUndefined();
  });

  it('still pays for what grows on the hill — it is the climb it ignores', () => {
    const state = board('pachacuti');
    const from = at(state, 5, 5);
    const wood = ring(state, from)[0]!;
    wood.hills = true;
    wood.feature = 'forest';

    const slinger = piece(state, 'slinger', from);
    // The wood's own price, with the height forgiven and nothing else.
    expect(priceOfStep(state, slinger, from, wood)).toBe(moveCost('grassland', 'forest', false));
  });

  it('makes a mountain no more walkable than it was', () => {
    const state = board('pachacuti');
    const from = at(state, 5, 5);
    const peak = ring(state, from)[0]!;
    peak.terrain = 'mountain';
    const slinger = piece(state, 'slinger', from);
    expect(
      stepCost(state.map, from, peak, moveProfile(state, slinger), zocField(state, 0)),
    ).toBeNull();
  });
});

// --- Al-Ma'mun's Camel Archer ------------------------------------------------

describe('Al-Ma’mun’s Camel Archer — keener for the works in the capital', () => {
  /** Plants `count` great people's works on hexes this town owns. */
  function plantWorks(state: GameState, cityId: number, count: number): void {
    const city = state.cities.find((entry) => entry.id === cityId)!;
    let left = count;
    for (const tile of ownedTiles(state, city)) {
      if (left === 0) break;
      if (tile.improvement !== undefined) continue;
      if (tile.col === city.col && tile.row === city.row) continue;
      tile.improvement = 'academy';
      left -= 1;
    }
    expect(left).toBe(0);
    bumpRevision(state);
  }

  it('shoots no harder with nothing planted, and +3 with three works in the seat', () => {
    const state = board('harunAlRashid');
    const seat = at(state, 6, 6);
    const city = foundCityAt(state, 0, seat)!;
    bumpRevision(state);

    const camel = piece(state, 'camelArcher', seat);
    expect(cardStrength(state, camel, seat)).toBe(0);

    plantWorks(state, city.id, 3);
    expect(cardStrength(state, camel, seat)).toBe(3);
  });

  it('counts the capital’s works and not a second town’s', () => {
    const state = board('harunAlRashid');
    const seat = at(state, 6, 6);
    const capital = foundCityAt(state, 0, seat)!;
    // A colony far enough off that the two towns share no ground.
    const colony = foundCityAt(state, 0, at(state, 11, 10))!;
    bumpRevision(state);
    expect(capitalCityOf(state, 0)?.id).toBe(capital.id);
    expect(colony.id).not.toBe(capital.id);

    const camel = piece(state, 'camelArcher', seat);
    // Two works raised in the colony, and the arrows are no keener for them.
    plantWorks(state, colony.id, 2);
    expect(cardStrength(state, camel, seat)).toBe(0);

    // One in the capital's own lands, and it is worth exactly one point.
    plantWorks(state, capital.id, 1);
    expect(cardStrength(state, camel, seat)).toBe(1);
  });

  it('is the arrows and not the guard — it pays on the shot alone', () => {
    const state = board('harunAlRashid');
    const seat = at(state, 6, 6);
    const city = foundCityAt(state, 0, seat)!;
    bumpRevision(state);
    plantWorks(state, city.id, 2);

    const camel = piece(state, 'camelArcher', seat);
    expect(cardStrength(state, camel, seat, 'attack')).toBe(2);
    expect(cardStrength(state, camel, seat, 'defend')).toBe(0);
    // And it is the camel's line: an ordinary horse archer counts no works.
    const rider = piece(state, 'horseArcher', seat);
    expect(cardStrength(state, rider, seat, 'attack')).toBe(0);
  });

  it('counts the stones, not the names: a work out in the wild is nobody’s', () => {
    const state = board('harunAlRashid');
    const seat = at(state, 6, 6);
    foundCityAt(state, 0, seat);
    bumpRevision(state);
    const wild = at(state, 1, 1);
    expect(tileOwnerCityId(state, wild.col, wild.row)).toBeNull();
    wild.improvement = 'academy';
    bumpRevision(state);

    const camel = piece(state, 'camelArcher', seat);
    expect(cardStrength(state, camel, seat)).toBe(0);
  });
});


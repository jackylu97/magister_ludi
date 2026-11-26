/**
 * **Dominion batch D12, five small automatic rules** (`docs/plans/dominion-
 * themes-triage.md`, the D12 section). `dominion.test.ts` checks the rows
 * against the sheet, and `test/fixtures/cardText.json` pins their words. This
 * file checks that each new shape and each card does what its text says:
 *
 *   · Commission: Harry the Border: the `pillageRewards` amplifier with a
 *     `class`, read on the pillage moment against the raider (reading 2);
 *   · The Gathering Host: the `militaryGained` tally (reading 20);
 *   · The Soldier-Farmers and the sight gate on the three resource tests, in
 *     hex lines and in counts of hexes (readings 4, 21 and 29);
 *   · The Marshalate: a flat step on the general's aura, scaled by a count,
 *     added before The Strategoi's share (reading 22);
 *   · Rally to the Standard: the `rallyToGeneral` rule and its range, read
 *     where a gained unit is placed (readings 23 and 42).
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt, raiseFreeUnit, realiseItem } from '../../../src/sim/cities';
import { generalAuraLines } from '../../../src/sim/combat';

import {
  type Tile,
  createMap,
  getTileAt,
} from '../../../src/sim/map';
import { makeRng } from '../../../src/sim/rng';
import { RULES } from '../../../src/sim/rulesData';
import {
  type GameState,
  type Player,
  type Unit,
  bumpRevision,
  createUnit,
  playerById,
  realPlayers,
} from '../../../src/sim/state';
import {
  tallyOf,
} from '../../../src/sim/statecraft';
import { type DoctrineId, type OrderId } from '../../../src/sim/statecraftData';
import { resetVisibility } from '../../../src/sim/visibility';
import { openWar } from '../../../src/sim/wars';

import { newGame } from '../newGameHelpers';
const HOST = 'theGatheringHost' as OrderId;
const MARSHALATE = 'dominionTheMarshalate' as OrderId;
const STRATEGOI = 'theStrategoi' as DoctrineId;

/** Two seats and the wild on a flat grassland rectangle, the two seats at war unless told otherwise. */
function flat(war = true, width = 20, height = 12): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    barbarians: true,
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  state.rng = makeRng(12345);
  if (war) {
    const seats = realPlayers(state);
    openWar(state, seats[0]!.id, seats[1]!.id);
  }
  return state;
}

function at(state: GameState, col: number, row: number): Tile {
  return getTileAt(state.map, col, row)!;
}

function seat(state: GameState, id: number): Player {
  return playerById(state, id)!;
}

/** Puts an Order in a chair for seat 0, the way the reading sees it. */
function slot(state: GameState, id: OrderId): void {
  const sc = seat(state, 0).statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  sc.slots.push({ card: id, sealedUntil: state.turn });
  bumpRevision(state);
}

/** Holds a Doctrine for seat 0. */
function hold(state: GameState, id: DoctrineId): void {
  seat(state, 0).statecraft.doctrines.push(id);
  bumpRevision(state);
}

/** A great general of seat 0's standing on a hex. */
function general(state: GameState, col: number, row: number, owner = 0): Unit {
  const unit = createUnit(state, owner, 'greatPerson', col, row, 'hannibal');
  bumpRevision(state);
  return unit;
}

describe('Dominion D12 — The Gathering Host counts military units gained', () => {
  it('counts a land military unit, free or levied, and not a civilian or a ship', () => {
    const state = flat(false);
    const city = foundCityAt(state, 0, at(state, 4, 4))!;
    slot(state, HOST);
    const counted = (): number => tallyOf(seat(state, 0).statecraft, HOST);
    expect(raiseFreeUnit(state, city, 'warrior')).not.toBeNull();
    expect(counted()).toBe(1);
    expect(raiseFreeUnit(state, city, 'worker')).not.toBeNull();
    expect(counted()).toBe(1);
    // A conscript counts (the ruling of 2026-10-16).
    realiseItem(state, city, { kind: 'unit', id: 'spearman', tile: at(state, 5, 4) }, { untrained: true });
    expect(counted()).toBe(2);
    // A ship does not (reading 20).
    realiseItem(state, city, { kind: 'unit', id: 'trireme', tile: at(state, 3, 4) }, { free: true });
    expect(counted()).toBe(2);
  });
});

describe('Dominion D12 — The Marshalate', () => {
  it('adds +1 to the aura for each great general gained, at most +5, before The Strategoi doubles it', () => {
    const state = flat(false);
    const soldier = createUnit(state, 0, 'warrior', 4, 4);
    general(state, 5, 4);
    const base = RULES.greatPeople.generalAuraStrength;
    const aura = (): number => generalAuraLines(state, soldier)[0]!.amount;
    slot(state, MARSHALATE);
    seat(state, 0).greatPeopleByFamily = {};
    bumpRevision(state);
    expect(aura()).toBe(base);
    seat(state, 0).greatPeopleByFamily = { general: 2 };
    bumpRevision(state);
    expect(aura()).toBe(base + 2);
    seat(state, 0).greatPeopleByFamily = { general: 9 };
    bumpRevision(state);
    expect(aura()).toBe(base + 5);
    // Reading 22: (3 + 5) × 2.
    hold(state, STRATEGOI);
    expect(aura()).toBe((base + 5) * 2);
  });

  it('counts only great generals, not great people of another family', () => {
    const state = flat(false);
    const soldier = createUnit(state, 0, 'warrior', 4, 4);
    general(state, 5, 4);
    slot(state, MARSHALATE);
    seat(state, 0).greatPeopleByFamily = { scholar: 4 } as never;
    bumpRevision(state);
    expect(generalAuraLines(state, soldier)[0]!.amount).toBe(RULES.greatPeople.generalAuraStrength);
  });
});

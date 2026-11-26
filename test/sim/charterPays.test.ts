/**
 * **What a charter's own thing pays** (`explainCharterPays` and its fold,
 * `src/sim/ledgerFold.ts`). The user, 2026-11-25: "charters should just show
 * the bonus that their technology or buildings produce, no need to show how
 * many cities have built a building". The In play screen prints the fold on
 * the charter's deed, in no sum, and the Statecraft slip prints it in place of
 * the count of towns.
 *
 * The reading counts the lines of the books whose handle names the thing: a
 * building's own lines in each town that has it (and its meter lines), a
 * technology's card lines, and the buildings only that technology opens. It is
 * a reading, so the state is the same after it.
 */

import { describe, expect, it } from 'vitest';

import { buildingDef } from '../../src/sim/buildingData';
import { ownedTiles } from '../../src/sim/cities';
import { CHARTER_REALM, explainCharterPays, foldCharterPays } from '../../src/sim/ledgerFold';
import { type GameState, bumpRevision, citiesOf, playerById } from '../../src/sim/state';
import type { OrderId } from '../../src/sim/statecraftData';
import { createGame } from './newGameHelpers';
import { found } from './statecraftHelpers';

/** The Chantries opens the Chapel; the Senate Charter the Assembly Hall; the Herbalists' Charter the technology Herbals. */
const CHAPEL_CHARTER = 'theChantries' as OrderId;
const HALL_CHARTER = 'theSenateCharter' as OrderId;
const HERBALS_CHARTER = 'theHerbalistsCharter' as OrderId;
const WORK_CHARTER = 'theHillforts' as OrderId;
const UNIT_CHARTER = 'theMusterCharter' as OrderId;

function solo(): GameState {
  return createGame({
    seed: 5,
    sizeName: 'duel',
    players: [{ name: 'Ada', color: '#d4502e', isHuman: true }],
    barbarians: true,
  }).state;
}

function hold(state: GameState, id: OrderId): void {
  const sc = playerById(state, 0)!.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  bumpRevision(state);
}

describe('what a building charter pays', () => {
  it('reads nothing before a town has the building, and the building’s own row once one does', () => {
    const state = solo();
    hold(state, CHAPEL_CHARTER);
    found(state, 0);
    expect(foldCharterPays(explainCharterPays(state, 0, CHAPEL_CHARTER)).culture).toBe(0);
    const town = citiesOf(state, 0)[0]!;
    town.buildings.push('chapel');
    bumpRevision(state);
    const lines = explainCharterPays(state, 0, CHAPEL_CHARTER);
    // One line, for the one town; it pays what the Chapel's row prints.
    expect(lines.map((line) => line.source)).toEqual([town.name]);
    const paid = foldCharterPays(lines);
    expect(paid.culture).toBe(buildingDef('chapel').culture);
    expect(paid.faith).toBe(buildingDef('chapel').faith ?? 0);
    expect(paid.food + paid.production + paid.gold + paid.science).toBe(0);
  });

  it('counts a building’s own happiness, from the meter’s line for it', () => {
    const state = solo();
    hold(state, HALL_CHARTER);
    const town = found(state, 0);
    town.buildings.push('assemblyHall');
    bumpRevision(state);
    const hall = buildingDef('assemblyHall') as { happiness?: number };
    expect(foldCharterPays(explainCharterPays(state, 0, HALL_CHARTER)).happiness).toBe(hall.happiness);
  });
});

describe('what a technology charter pays', () => {
  it('reads the technology’s own lines once it is researched', () => {
    const state = solo();
    hold(state, HERBALS_CHARTER);
    const town = found(state, 0);
    const player = playerById(state, 0)!;
    // A Physic Garden in the borders, before and after Herbals.
    const tile = ownedTiles(state, town).find((one) => one.col !== town.col || one.row !== town.row)!;
    tile.improvement = 'physicGarden';
    bumpRevision(state);
    expect(foldCharterPays(explainCharterPays(state, 0, HERBALS_CHARTER)).happiness).toBe(0);
    player.techsResearched.push('herbals');
    bumpRevision(state);
    const lines = explainCharterPays(state, 0, HERBALS_CHARTER);
    expect(foldCharterPays(lines).happiness).toBeGreaterThan(0);
    // An empire's line has no town: it is filed under the realm, or under the meter's own label.
    expect(lines.every((line) => line.source !== '')).toBe(true);
    expect(typeof CHARTER_REALM).toBe('string');
  });

  it('reads nothing for a charter that opens an improvement or a unit: no line names either', () => {
    const state = solo();
    hold(state, WORK_CHARTER);
    hold(state, UNIT_CHARTER);
    found(state, 0);
    expect(explainCharterPays(state, 0, WORK_CHARTER)).toEqual([]);
    expect(explainCharterPays(state, 0, UNIT_CHARTER)).toEqual([]);
  });
});

describe('a reading', () => {
  it('leaves the state as it found it, so a replay cannot change', () => {
    const state = solo();
    hold(state, CHAPEL_CHARTER);
    const town = found(state, 0);
    town.buildings.push('chapel');
    bumpRevision(state);
    const before = JSON.stringify(state);
    explainCharterPays(state, 0, CHAPEL_CHARTER);
    explainCharterPays(state, 0, HERBALS_CHARTER);
    expect(JSON.stringify(state)).toBe(before);
  });
});

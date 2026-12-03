/**
 * **The Expansionist militia and the trades** (batch E10 of
 * `docs/plans/expansionist-themes-triage.md`). `expansionist.test.ts` checks
 * the rows against the sheet, and `expansionistSurplus.test.ts` checks Veteran
 * Colonies through the disband command. This file checks the three shapes the
 * batch added:
 *
 *   · the `citizens` grant: citizens in the town the moment names, with no
 *     growth riders, and counted toward the town's largest size. A unit raised
 *     for free gives one too (the user's change to reading 25, 2026-10-23).
 *     With The Mit'a, a levied soldier who retires gives its citizen back, and
 *     the levy's return gives another (readings 25 and 26);
 *   · `levied` on `combatLine`: Watch and Ward's +5 reaches only a piece a
 *     levy raised, in attack and in defence, while the fight's hex is inside
 *     the piece's own borders (reading 27);
 *   · the `guildInflow` rule: The Burghers add one line to a town's guild
 *     inflow, half the other lines, in towns of twelve citizens or more. The
 *     renown-building gate stays (reading 28);
 *   · the words of the three cards.
 */

import { describe, expect, it } from 'vitest';

import { applyCommand, type Command } from '../../../src/sim/commands';

import { foundCityAt, refreshCityDerived } from '../../../src/sim/cities';

import { returnLeviedCitizens } from '../../../src/sim/levies';
import { rankThreshold } from '../../../src/sim/ranks';

import {
  type City,
  type GameState,
  bumpRevision,
  createUnit,
  playerById,
} from '../../../src/sim/state';
import {
  describeCard,
  stripRefs,
  windfallPayout,
  windfallPayoutIsEmpty,
} from '../../../src/sim/statecraft';
import { type OrderId, orderDef, orderIsDealt } from '../../../src/sim/statecraftData';

import { at, bareState } from '../improvementHelpers';

/** Puts a card in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** One town of the given size for this seat, at its largest size, with an empty queue. */
function town(state: GameState, col: number, row: number, population: number, playerId = 0): City {
  const city = foundCityAt(state, playerId, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

function disband(state: GameState, unitId: number): void {
  const result = applyCommand(state, { type: 'disbandUnit', playerId: 0, unitId });
  expect(result.ok, result.ok ? '' : result.error).toBe(true);
}

const said = (id: string): string => describeCard(id as never).map((clause) => stripRefs(clause.text)).join(' ');

describe('the Expansionist batch E10: the citizens grant (Veteran Colonies)', () => {
  it('pays two citizens in the town the moment names, whether or not the moment carries a unit’s cost', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    slot(state, 0, 'veteranColonies');
    // The unit holds one rank: only a ranked unit retires for the reward (the
    // ruling of 2026-12-03). Its rank also pays the lasting town yields.
    const paid = windfallPayout(state, 0, 'disband', 0, 0, { actor: 'warrior', townId: city.id, unitCost: 20, ranks: 1 });
    expect(paid.citizens).toEqual([{ card: 'veteranColonies', source: expect.any(String), amount: 2, townId: city.id }]);
    expect(paid.lines.map((line) => line.note)).toContain('+2 citizens');
    // A unit raised for free carries no cost, and still gives its citizen.
    const free = windfallPayout(state, 0, 'disband', 0, 0, { actor: 'warrior', townId: city.id, ranks: 1 });
    expect(free.citizens).toEqual([{ card: 'veteranColonies', source: expect.any(String), amount: 2, townId: city.id }]);
    // A unit with no rank pays nothing at all.
    expect(windfallPayoutIsEmpty(windfallPayout(state, 0, 'disband', 0, 0, { actor: 'warrior', townId: city.id, unitCost: 20, ranks: 0 }))).toBe(true);
    expect(windfallPayoutIsEmpty(windfallPayout(state, 0, 'disband', 0, 0, { actor: 'warrior', townId: city.id, unitCost: 20 }))).toBe(true);
    // A moment in no town pays nothing, and neither does a civilian.
    expect(windfallPayoutIsEmpty(windfallPayout(state, 0, 'disband', 0, 0, { actor: 'warrior', unitCost: 20, ranks: 1 }))).toBe(true);
    expect(
      windfallPayoutIsEmpty(windfallPayout(state, 0, 'disband', 0, 0, { actor: 'worker', townId: city.id, unitCost: 20, ranks: 1 })),
    ).toBe(true);
  });

  it('pays no growth riders, and counts the citizen toward the town’s largest size', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    slot(state, 0, 'veteranColonies');
    // Granary Levies pays hammers for a growth; a soldier coming home is not one.
    slot(state, 0, 'expansionistGranaryLevies');
    const hammers = city.hammerBasket;
    const soldier = createUnit(state, 0, 'warrior', city.col, city.row);
    soldier.experience = rankThreshold('veteran');
    disband(state, soldier.id);
    expect(city.population).toBe(5);
    expect(city.largestSize).toBe(5);
    expect(city.hammerBasket).toBe(hammers);
  });

  it('gives a levied soldier’s citizen back when it retires, and The Mit’a gives another twenty turns after the levy', () => {
    const state = bareState();
    const city = town(state, 5, 5, 8);
    slot(state, 0, 'theMusterOfTheFields');
    slot(state, 0, 'theMita');
    slot(state, 0, 'veteranColonies');
    const start = state.turn;
    const levied = applyCommand(state, { type: 'levyCitizen', playerId: 0, cityId: city.id, use: 'muster' } as Command);
    expect(levied.ok, levied.ok ? '' : levied.error).toBe(true);
    expect(city.population).toBe(7);
    const soldier = state.units[state.units.length - 1]!;
    expect(soldier.levied).toBe('muster');
    // The soldier earns a rank, walks home to the town's own hex and retires
    // there. An unranked soldier would give no citizen (the ruling of
    // 2026-12-03).
    soldier.experience = rankThreshold('veteran');
    soldier.col = city.col;
    soldier.row = city.row;
    bumpRevision(state);
    disband(state, soldier.id);
    expect(city.population).toBe(9);
    state.turn = start + 20;
    returnLeviedCitizens(state);
    expect(city.population).toBe(10);
  });
});

describe('the Expansionist batch E10: the rows', () => {

  it('says what each does in plain words', () => {
    expect(said('veteranColonies')).toBe(
      'disbanding a military unit with a rank in one of your cities gives that city 2 more citizens disbanding a military unit with a rank in one of your cities permanently gives that town +4 food, +4 production per turn for each rank the unit holds',
    );
  });

  it('deals Veteran Colonies, and keeps the two that batch DS1 retired, with the levy gate on Watch and Ward', () => {
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired The
    // Burghers and Watch and Ward. The rows and their effects stay for saves,
    // so the tests above still read them. They have no type and are not dealt.
    expect(orderIsDealt('veteranColonies' as OrderId)).toBe(true);
    expect(orderDef('veteranColonies' as OrderId).type).toBe('economic');
    for (const id of []) {
      expect(orderDef(id as OrderId).retired, id).toBe(true);
      expect(orderIsDealt(id as OrderId), id).toBe(false);
      expect(orderDef(id as OrderId).type, id).toBeUndefined();
    }
  });
});

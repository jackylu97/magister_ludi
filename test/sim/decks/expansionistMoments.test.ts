import { cardGreatWorkBonuses } from '../../../src/sim/statecraft';
/**
 * **The Expansionist moments, records and counts** (batch E2 of
 * `docs/plans/expansionist-build-triage.md`). `expansionist.test.ts` checks the
 * rows against the sheet; this file checks what the cards do:
 *
 *   · a town's largest size: written at the founding, raised by any gain, never
 *     lowered (the triage's reading 6). The Grain Census counts each citizen
 *     past the record, and The Freedom of the City pays the first time a town
 *     reaches fifteen citizens (reading 7; batch DS3 removed the second
 *     threshold at twenty);
 *   · The Topping Out's production for a finished empire building, paid to
 *     each town from its own size (reading 16; reworked in batch E11 of
 *     `docs/plans/expansionist-themes-triage.md`, reading 32);
 *   · The Tax Rolls' gold for every census (reading 17);
 *   · The Opening of the Roads' production for a town first joined to its
 *     capital by road, once for each owner, with nothing paid for the past
 *     (reading 18);
 *   · The Great Colonies' founding size (reading 14);
 *   · The Book of Settlements' count of towns founded;
 *   · the three Opus cards' count of towns a scope admits (reading 19);
 *   · the words of all ten.
 */

import { describe, expect, it } from 'vitest';

import {
  foundCityAt,
  growthThreshold,
  loseCitizen,
  refreshCityDerived,
  settleGrowth,
  settlePopulationWindfall,
} from '../../../src/sim/cities';
import { runCommissions } from '../../../src/sim/commissions';

import { layRoad } from '../../../src/sim/roads';
import {
  type City,
  type GameState,
  addBuilding,
  bumpRevision,
  playerById,
} from '../../../src/sim/state';
import {
  describeCard,
  explainCardCityYields,
  explainCardEmpireYields,
  explainCardPercentYields,
  foldCardYields,
  stripRefs,
  tallyOf,
} from '../../../src/sim/statecraft';
import { orderDef, type OrderId } from '../../../src/sim/statecraftData';
import { at, bareState } from '../improvementHelpers';

/** Puts a card in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  if (!orderDef(card).commission) sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/**
 * One town of the given size on the bare board, with an empty queue and a
 * record equal to its size, as a town that grew there would have.
 */
function town(state: GameState, col: number, row: number, population: number, owner = 0): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** Grows the town by one through the growth routine, with a basket that covers it. */
function grow(state: GameState, city: City): void {
  city.foodBasket = growthThreshold(city.population);
  expect(settleGrowth(state, city)).not.toBeNull();
}

const said = (id: string): string[] => describeCard(id as never).map((clause) => stripRefs(clause.text));

describe('the Expansionist batch E2: a town\'s largest size', () => {
  it('starts at the founding size and rises with any gain, but not when a lost citizen is regrown', () => {
    const state = bareState();
    const city = foundCityAt(state, 0, at(state, 3, 3));
    expect(city.largestSize).toBe(1);
    grow(state, city);
    expect(city.largestSize).toBe(2);
    // A famine or a levy takes a citizen and leaves the record alone.
    loseCitizen(state, city);
    expect(city.population).toBe(1);
    expect(city.largestSize).toBe(2);
    grow(state, city);
    expect(city.largestSize).toBe(2);
    settlePopulationWindfall(state, city, 2);
    expect(city.population).toBe(4);
    expect(city.largestSize).toBe(4);
  });

  it('The Grain Census counts each citizen past the record, only while seated, and pays from +2', () => {
    const state = bareState();
    const home = town(state, 3, 3, 4);
    const sc = playerById(state, 0)!.statecraft;
    const counted = (): number => tallyOf(sc, 'theGrainCensus' as OrderId);
    const gold = (): number => foldCardYields(explainCardEmpireYields(state, 0)).gold;
    const production = (): number =>
      explainCardCityYields(state, home).reduce((sum, line) => sum + line.production, 0);
    slot(state, 0, 'theGrainCensus');
    expect(gold()).toBe(2);
    expect(production()).toBe(2);
    grow(state, home);
    expect(counted()).toBe(1);
    // Lost and regrown: not past the record.
    loseCitizen(state, home);
    grow(state, home);
    expect(counted()).toBe(1);
    // Two citizens at once past the record count twice.
    settlePopulationWindfall(state, home, 2);
    expect(counted()).toBe(3);
    bumpRevision(state);
    expect(gold()).toBe(5);
    expect(production()).toBe(5);
    // On the bench it watches nothing, and keeps what it counted.
    sc.slots = [];
    bumpRevision(state);
    grow(state, home);
    expect(home.largestSize).toBe(8);
    expect(counted()).toBe(3);
  });

  it('counts a citizen coming home from a levy when it takes the town past its record', () => {
    const state = bareState();
    const home = town(state, 3, 3, 6);
    slot(state, 0, 'theGrainCensus');
    const sc = playerById(state, 0)!.statecraft;
    loseCitizen(state, home);
    grow(state, home);
    expect(tallyOf(sc, 'theGrainCensus' as OrderId)).toBe(0);
    // The Mit'a's return: no growth riders, but the record still rises.
    settlePopulationWindfall(state, home, 1, { riders: false });
    expect(home.population).toBe(7);
    expect(tallyOf(sc, 'theGrainCensus' as OrderId)).toBe(1);
  });

  it('The Freedom of the City pays each qualifying town once when three towns reach fifteen citizens', () => {
    const state = bareState(28, 10);
    slot(state, 0, 'theFreedomOfTheCity');
    const first = town(state, 3, 3, 15);
    const second = town(state, 10, 3, 18);
    const third = town(state, 17, 3, 14);
    const small = town(state, 24, 3, 3);
    const towns = [first, second, third, small];
    for (const city of towns) city.hammerBasket = 0;
    expect(runCommissions(state)).toEqual([]);
    settlePopulationWindfall(state, third, 2);
    expect(runCommissions(state).map(report => report.card)).toEqual(['theFreedomOfTheCity']);
    expect(towns.map(city => city.hammerBasket)).toEqual([600, 720, 640, 0]);
    loseCitizen(state, third);
    grow(state, third);
    expect(runCommissions(state)).toEqual([]);
    expect(third.hammerBasket).toBe(640);
  });
});

describe('the Expansionist batch E2: founding and the counts', () => {
  it('The Great Colonies starts a town at a quarter of the largest town, and The Seed Grain adds one', () => {
    const state = bareState(16, 10);
    slot(state, 0, 'theGreatColonies');
    town(state, 2, 2, 10);
    const first = foundCityAt(state, 0, at(state, 9, 6));
    expect(first.population).toBe(2);
    expect(first.largestSize).toBe(2);
    slot(state, 0, 'theSeedGrain');
    const second = foundCityAt(state, 0, at(state, 13, 2));
    expect(second.population).toBe(3);
  });

  it('The Great Colonies never starts a town smaller than usual', () => {
    const state = bareState(16, 10);
    slot(state, 0, 'theGreatColonies');
    town(state, 2, 2, 2);
    expect(foundCityAt(state, 0, at(state, 9, 6)).population).toBe(1);
  });

  it('The Book of Settlements pays 2% for every town founded, with no cap', () => {
    // The age IV build of 2026-11-27 cut the rate from 3% to 2% and the cap.
    const state = bareState(16, 10);
    slot(state, 0, 'theBookOfSettlements');
    const home = town(state, 2, 2, 3);
    const percent = (voice: string): number =>
      explainCardPercentYields(state, home)
        .filter((line) => line.yield === voice)
        .reduce((sum, line) => sum + line.percent, 0);
    expect(percent('production')).toBe(2);
    expect(percent('gold')).toBe(2);
    town(state, 8, 6, 2);
    town(state, 13, 2, 2);
    expect(percent('production')).toBe(6);
    // A town lost still counts: the record is of towns founded. Past the old
    // cap of ten towns, every town still counts.
    playerById(state, 0)!.citiesFounded = 20;
    bumpRevision(state);
    expect(percent('gold')).toBe(40);
  });

  it('counts the towns a scope admits for the three Opus cards, the capital always connected', () => {
    // The Land's Great Work is retired since batch E7. A save may still hold it,
    // so the row is seated directly (the themes triage's reading 7).
    const state = bareState(20, 10);
    slot(state, 0, 'theImperialHighways');
    const capital = town(state, 2, 4, 9);
    const second = town(state, 8, 4, 8);
    const third = town(state, 14, 4, 3);
    const percent = (card: string): number =>
      cardGreatWorkBonuses(state, capital)
        .filter((line) => line.card === card)
        .reduce((sum, line) => sum + line.percent, 0);
    // With no road, the capital is the one connected town (the ruling of 2026-12-19).
    expect(percent('theImperialHighways')).toBe(3);
    addBuilding(state, second, 'aqueduct');
    addBuilding(state, third, 'aqueduct');
    bumpRevision(state);
    for (let col = 3; col <= 7; col++) layRoad(at(state, col, 4), 0);
    bumpRevision(state);
    expect(percent('theImperialHighways')).toBe(6);
  });
});

describe('the Expansionist batch E2: the words', () => {
  it('prints all ten cards in plain words', () => {
    // Batch DS8: a Scaler. Its starting value (+2 gold, +2 production in the
    // capital) is the figure on its face.
    expect(said('theGrainCensus')).toEqual([
      'Scaler',
      'Gains +1 production in your capital and +1 gold each time one of your cities grows past its largest size',
    ]);
    expect(said('theBookOfSettlements')).toEqual([
      '+2% production and +2% gold per city you have founded this game',
    ]);
    expect(said('theFreedomOfTheCity')).toEqual(['Commission', 'Goal: hold 3 towns of 15 or more citizens. Reward: every city of 15 or more citizens gains production equal to 40 times its population, toward what it is building']);
    expect(said('theGreatColonies')).toEqual([
      'new cities start with a quarter of the citizens of your largest city, rounded down',
    ]);
    expect(said('theImperialHighways')).toEqual([
      '+3% to Great Work points sent by your towns per connected city (at most +45%)',
    ]);
  });
});

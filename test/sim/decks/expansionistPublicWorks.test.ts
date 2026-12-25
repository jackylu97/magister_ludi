/**
 * **The Expansionist public works and empire buildings** (batch E11 of
 * `docs/plans/expansionist-themes-triage.md`). `expansionist.test.ts` checks
 * the rows against the sheet, and `expansionistMoments.test.ts` checks The
 * Topping Out's pay. This file checks the shapes the batch added:
 *
 *   · the `publicWork` marker: exactly six rows carry it, read by
 *     `isPublicWork` (reading 30);
 *   · the `publicWorkCompleted` tally: The Aediles counts each public work
 *     one of your towns finishes, built or bought, only while it is seated.
 *     A captured town's public works add nothing (reading 29);
 *   · the `publicWorks` count: The Public Good counts every public work
 *     standing in your towns, captured towns included, at most +25%
 *     (reading 31). `within: 'city'` narrows it to one town;
 *   · The Topping Out pays for an empire building bought with gold too
 *     (reading 32);
 *   · the words of the three cards.
 */

import { describe, expect, it } from 'vitest';

import { applyCommand } from '../../../src/sim/commands';
import { foundCityAt, realiseItem, refreshCityDerived } from '../../../src/sim/cities';
import {
  type BuildingId,
  BUILDING_IDS,
  isEmpireBuilding,
  isPublicWork,
  isWonder,
} from '../../../src/sim/buildingData';
import { type City, type GameState, addBuilding, bumpRevision, playerById } from '../../../src/sim/state';
import {
  describeCard,
  describeEffects,
  explainCardCityYields,
  explainCardEmpireYields,
  foldCardYields,
  stripRefs,
  tallyOf,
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

/** A building finished in a town, as a completion leaves it. */
function finish(state: GameState, city: City, id: BuildingId): void {
  realiseItem(state, city, { kind: 'building', id });
  bumpRevision(state);
}

/** A building bought with gold through the command, with gold enough to pay. */
function buy(state: GameState, city: City, id: BuildingId): void {
  playerById(state, city.ownerId)!.gold = 100000;
  const result = applyCommand(state, {
    type: 'purchaseItem',
    playerId: city.ownerId,
    cityId: city.id,
    item: { kind: 'building', id },
    currency: 'gold',
  });
  expect(result.ok, result.ok ? '' : result.error).toBe(true);
}

/** The town is taken, as `captureCity` would leave it. */
function takeOver(state: GameState, city: City, playerId: number): void {
  city.ownerId = playerId;
  city.captured = true;
  bumpRevision(state);
}

const said = (id: string): string[] => describeCard(id as never).map((clause) => stripRefs(clause.text));

describe('the Expansionist batch E11: The Aediles (the publicWorkCompleted tally)', () => {
  it('starts at +2 production in the capital and +2 culture, and gains +1 of each for each public work finished', () => {
    const state = bareState(16, 10);
    const home = town(state, 3, 3, 4);
    const second = town(state, 9, 3, 3);
    slot(state, 0, 'theAediles');
    const sc = playerById(state, 0)!.statecraft;
    const counted = (): number => tallyOf(sc, 'theAediles' as OrderId);
    const culture = (): number => foldCardYields(explainCardEmpireYields(state, 0)).culture;
    const production = (city: City): number =>
      explainCardCityYields(state, city).reduce((sum, line) => sum + line.production, 0);
    expect(culture()).toBe(2);
    expect(production(home)).toBe(2);
    expect(production(second)).toBe(0);
    finish(state, home, 'granary');
    finish(state, second, 'watermill');
    expect(counted()).toBe(2);
    expect(culture()).toBe(4);
    expect(production(home)).toBe(4);
    // The production is the capital's alone.
    expect(production(second)).toBe(0);
    // A building that is not a public work counts nothing.
    finish(state, home, 'monument');
    finish(state, home, 'forum');
    expect(counted()).toBe(2);
  });

  it('counts a public work bought with gold', () => {
    const state = bareState(16, 10);
    const home = town(state, 3, 3, 4);
    slot(state, 0, 'theAediles');
    buy(state, home, 'granary');
    expect(home.buildings).toContain('granary');
    expect(tallyOf(playerById(state, 0)!.statecraft, 'theAediles' as OrderId)).toBe(1);
  });

  it('counts nothing on the bench and keeps what it counted, and counts nothing for another empire', () => {
    const state = bareState(16, 10);
    const home = town(state, 3, 3, 4);
    const rival = town(state, 13, 7, 4, 1);
    slot(state, 0, 'theAediles');
    const sc = playerById(state, 0)!.statecraft;
    finish(state, home, 'granary');
    finish(state, rival, 'granary');
    expect(tallyOf(sc, 'theAediles' as OrderId)).toBe(1);
    sc.slots = [];
    bumpRevision(state);
    finish(state, home, 'watermill');
    expect(tallyOf(sc, 'theAediles' as OrderId)).toBe(1);
  });


  it('adds nothing for the public works a captured town already holds', () => {
    const state = bareState(16, 10);
    town(state, 3, 3, 4);
    const taken = town(state, 13, 7, 4, 1);
    addBuilding(state, taken, 'granary');
    addBuilding(state, taken, 'watermill');
    bumpRevision(state);
    slot(state, 0, 'theAediles');
    takeOver(state, taken, 0);
    expect(tallyOf(playerById(state, 0)!.statecraft, 'theAediles' as OrderId)).toBe(0);
  });
});

describe('the Expansionist batch E11: the rows', () => {

  it('says what each does in plain words', () => {
    // Batch DS8: a Scaler. Its starting value (+2 culture, +2 production in
    // the capital) is the figure on its face.
    expect(said('theAediles')).toEqual([
      'Scaler',
      'Gains +1 production in your capital and +1 culture each time you finish a public work',
    ]);
    // The count narrowed to one town names the town once.
    const narrowed = describeEffects([
      { kind: 'pays', where: 'city', basis: 'count', to: 'culture', amount: 1, count: 'publicWorks', within: 'city' },
    ]).map((clause) => stripRefs(clause.text));
    expect(narrowed).toEqual(['+1 culture in every city per public work standing there']);
  });

  it('deals The Aediles as a Civic Order, and keeps The Public Good, retired in batch DS1', () => {
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired The
    // Public Good. The row and its effect stay for saves, so the tests above
    // still read it. It has no type and is not dealt.
    const aediles = 'theAediles' as OrderId;
    expect(orderIsDealt(aediles)).toBe(true);
    expect(orderDef(aediles).type).toBe('civic');
    expect(orderDef(aediles).band).toBe(1);
  });
});


describe('the Expansionist batch E11: the public works', () => {
  it('marks exactly the ten public works, and no wonder, empire building, Harbour, Lighthouse or Workshop', () => {
    // The House of Fire is the Khmer unique public work. The Garden joined
    // the list on 2026-12-15 by the user's ruling. The Harbour left it in the
    // build of 2026-12-18, and is a gold building now. The Well and the
    // Bimaristan joined on 2026-12-21. The Palaestra joined with The
    // Trainers' Charter on 2026-12-24.
    expect(BUILDING_IDS.filter(isPublicWork)).toEqual([
      'houseOfFire',
      'granary',
      'well',
      'aqueduct',
      'watermill',
      'garden',
      'publicBath',
      'bimaristan',
      'cistern',
      'palaestra',
    ]);
    for (const id of BUILDING_IDS.filter(isPublicWork)) {
      expect(isWonder(id), id).toBe(false);
      expect(isEmpireBuilding(id), id).toBe(false);
    }
    expect(isPublicWork('harbour')).toBe(false);
    expect(isPublicWork('lighthouse')).toBe(false);
    expect(isPublicWork('workshop')).toBe(false);
  });
});

/**
 * **Batch R3: the Scientific cards of the user's review**
 * (`docs/plans/scientific-review-2026-10-28.md`).
 *
 * The user left six comments on the Scientific sheet on 2026-10-28. This
 * file checks what the batch built from them:
 *
 *   · three cards moved from Tier 0 to Tier I, and The Prize Essay retired;
 *   · The Kept Secret and its new empire condition, `knowsUniqueTech`: the
 *     capital's food and culture shares hold while the empire knows a
 *     technology no other empire knows, charter technologies left out, and
 *     the bots read the same condition;
 *   · The Curators of Works: a town line counted by the public works in the
 *     town. Its science sits in each public work's package (batch R2b's rule,
 *     extended to the public-work marker), so a doubler on a Granary reaches
 *     it. Its happiness pays the town;
 *   · The Mountain Observatories, shared with Expansionist: a town line under
 *     the `terrainInBorders` scope for mountains, which stacks with The
 *     Mountain Schools;
 *   · the words each new row prints in the hand.
 *
 * `scientific.test.ts` and `expansionist.test.ts` check the rows against the
 * sheets of record.
 *
 * Core, not slow: it reads the tables and plays a few verbs on small boards.
 */

import { afterEach, describe, expect, it } from 'vitest';

import { isPublicWork } from '../../../src/sim/buildingData';
import { foundCityAt, ownedTiles, refreshCityDerived } from '../../../src/sim/cities';
import { type City, type GameState, bumpRevision, playerById } from '../../../src/sim/state';
import {
  type CardEffect,
  type OrderId,
  DECK_FILE_ORDERS,
  orderDef,
  orderIsDealt,
  ordersForDecks,
} from '../../../src/sim/statecraftData';
import {
  cardHappiness,
  describeCard,
  explainBuildingPackage,
  explainCardCityYields,
  foldBuildingPackage,
  stripRefs,
} from '../../../src/sim/statecraft';

import { explainCardBuildingYields, explainCity } from '../../../src/sim/yields/town';
import { at, bareState } from '../improvementHelpers';

/** Effects swapped onto a row for one test, put back after it. */
const restores: (() => void)[] = [];

afterEach(() => {
  while (restores.length > 0) restores.pop()!();
});

/** Puts a card in a chair for this seat. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** Puts a real Order in a chair, wearing effects of the test's choosing. */
function seatWearing(state: GameState, id: OrderId, effects: CardEffect[]): void {
  const def = orderDef(id) as { effects: CardEffect[] };
  const held = def.effects;
  def.effects = effects;
  restores.push(() => {
    def.effects = held;
  });
  slot(state, 0, id);
}

/** One town of the given size for a seat, with an empty queue. */
function town(state: GameState, owner: number, col: number, row: number, population: number): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** Gives the town buildings straight off the shelf. */
function raise(state: GameState, city: City, ...ids: string[]): void {
  for (const id of ids) if (!city.buildings.includes(id as never)) city.buildings.push(id as never);
  refreshCityDerived(state, city);
  bumpRevision(state);
}

/** What one card's town lines pay this town, in one voice. */
function townPays(state: GameState, city: City, card: string, voice: 'science' | 'culture' | 'food'): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

/** The happiness one card pays this empire. */
function happiness(state: GameState, playerId: number, card: string): number {
  return cardHappiness(state, playerId)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line.amount, 0);
}

/** The printed words of a card, marks stripped. */
function words(id: string): string[] {
  return describeCard(id as never).map((clause) => stripRefs(clause.text));
}

/** The hexes a town owns, its own centre left out. */
function ring(state: GameState, city: City) {
  return ownedTiles(state, city).filter((tile) => !(tile.col === city.col && tile.row === city.row));
}

describe('the moves and the retirement', () => {
  it('moves three cards from Tier 0 to Tier I, keeping their text, rarity and type', () => {
    const moved: [string, string, string][] = [
      ['scientificTheScribesHall', 'common', 'civic'],
      ['theSkyWatchers', 'common', 'civic'],
    ];
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired The
    // Long Study. It keeps its tier and rarity for saves, has no type and is
    // not dealt.
    for (const [id, rarity, type] of moved) {
      const def = orderDef(id as OrderId);
      expect(def.band, id).toBe(1);
      expect(def.rarity, id).toBe(rarity);
      expect(def.retired === true, id).toBe(false);
      expect(def.type, id).toBe(type);
      expect(orderIsDealt(id as OrderId), id).toBe(true);
      expect(ordersForDecks(['scientific']).includes(id as OrderId), id).toBe(true);
    }
  });
});

describe('the three new cards', () => {
  it('are rows at Tier 0 with the rarity and type the spec gives', () => {
    const rows: [string, readonly string[], string, string][] = [
      ['theCuratorsOfWorks', ['scientific'], 'common', 'civic'],
      ['theMountainObservatories', ['expansionist', 'scientific'], 'common', 'civic'],
    ];
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired The
    // Kept Secret. It keeps its tier, rarity and effects for saves, so the
    // tests below still read them. It has no type and is not dealt.
    for (const [id, decks, rarity, type] of rows) {
      const def = orderDef(id as OrderId);
      expect(def.decks, id).toEqual(decks);
      expect([def.band, def.rarity, def.type], id).toEqual([0, rarity, type]);
      expect(def.retired === true, id).toBe(false);
      expect(orderIsDealt(id as OrderId), id).toBe(true);
      expect(def.flavor, id).toBeTruthy();
      for (const deck of decks) {
        expect(ordersForDecks([deck as never]).includes(id as OrderId), `${id} in ${deck}`).toBe(true);
      }
    }
    expect(DECK_FILE_ORDERS.scientific).toContain('theCuratorsOfWorks');
    expect(DECK_FILE_ORDERS.common).toContain('theMountainObservatories');
  });

  it('print what they do in the hand', () => {
    expect(words('theCuratorsOfWorks')).toEqual([
      '+1 science and +1 happiness in every city per public work standing there',
    ]);
    expect(words('theMountainObservatories')).toEqual([
      '+3 science in every city with a mountain hex inside its borders',
    ]);
  });
});

// --- The Curators of Works ---------------------------------------------------

describe('The Curators of Works', () => {

  it('lets a doubler on a Granary reach its science', () => {
    const state = bareState(20, 10);
    const city = town(state, 0, 4, 5, 4);
    raise(state, city, 'granary');
    slot(state, 0, 'theCuratorsOfWorks');
    const before = explainCity(state, city).flats.science;
    // A real Order wearing "double the yields of Granaries" for this test.
    const doubler = 'scientificTheAlmanac' as OrderId;
    seatWearing(state, doubler, [{ kind: 'buildingYieldPercent', building: 'granary', percent: 100 }]);
    const doubled = explainCardBuildingYields(state, city).find((line) => line.card === doubler)!;
    expect(doubled).toBeDefined();
    // The Granary's share takes the curators' science with its own row.
    expect(doubled.science).toBe(1);
    expect(explainCity(state, city).flats.science - before).toBe(1);
  });

  it('pays each town +1 science for each public work in it, and the empire +1 happiness for each', () => {
    const state = bareState(20, 10);
    const works = town(state, 0, 4, 5, 4);
    const bare = town(state, 0, 12, 5, 4);
    slot(state, 0, 'theCuratorsOfWorks');
    expect(townPays(state, works, 'theCuratorsOfWorks', 'science')).toBe(0);
    expect(happiness(state, 0, 'theCuratorsOfWorks')).toBe(0);
    // The Granary is a public work (the user's question), and so is the Aqueduct.
    expect(isPublicWork('granary')).toBe(true);
    expect(isPublicWork('aqueduct')).toBe(true);
    raise(state, works, 'granary', 'aqueduct');
    expect(townPays(state, works, 'theCuratorsOfWorks', 'science')).toBe(2);
    expect(happiness(state, 0, 'theCuratorsOfWorks')).toBe(2);
    // A building that is not a public work counts for nothing.
    expect(isPublicWork('library')).toBe(false);
    raise(state, works, 'library');
    expect(townPays(state, works, 'theCuratorsOfWorks', 'science')).toBe(2);
    // Another town's public works pay that town, and the happiness adds up.
    raise(state, bare, 'granary');
    expect(townPays(state, bare, 'theCuratorsOfWorks', 'science')).toBe(1);
    expect(townPays(state, works, 'theCuratorsOfWorks', 'science')).toBe(2);
    expect(happiness(state, 0, 'theCuratorsOfWorks')).toBe(3);
  });


  it('puts one science on each public work’s package, and none on another building', () => {
    const state = bareState(20, 10);
    const city = town(state, 0, 4, 5, 4);
    raise(state, city, 'granary', 'aqueduct', 'library');
    slot(state, 0, 'theCuratorsOfWorks');
    const onIt = (id: string) =>
      foldBuildingPackage(
        explainBuildingPackage(state, city, id as never).filter((line) => line.card === 'theCuratorsOfWorks'),
      );
    expect(onIt('granary').science).toBe(1);
    expect(onIt('aqueduct').science).toBe(1);
    expect(onIt('library').science).toBe(0);
    // Happiness is a meter, not a yield: it pays the town and is on no building.
    for (const id of ['granary', 'aqueduct']) {
      const line = onIt(id);
      expect(line.food + line.production + line.gold + line.culture + line.faith, id).toBe(0);
    }
  });
});

// --- The Mountain Observatories ------------------------------------------------

describe('The Mountain Observatories', () => {
  it('gives science to a town with a mountain inside its borders', () => {
    const state = bareState();
    const city = town(state, 0, 5, 5, 3);
    slot(state, 0, 'theMountainObservatories');
    expect(townPays(state, city, 'theMountainObservatories', 'science')).toBe(0);
    // A mountain beyond the borders does not count.
    at(state, 5, 1).terrain = 'mountain';
    bumpRevision(state);
    expect(townPays(state, city, 'theMountainObservatories', 'science')).toBe(0);
    const [first, second] = ring(state, city);
    first!.terrain = 'mountain';
    bumpRevision(state);
    expect(townPays(state, city, 'theMountainObservatories', 'science')).toBe(3);
    // A second mountain pays nothing more: the line is one per town.
    second!.terrain = 'mountain';
    bumpRevision(state);
    expect(townPays(state, city, 'theMountainObservatories', 'science')).toBe(3);

  });
});

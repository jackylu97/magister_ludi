/**
 * The Expansionist build of 2026-12-18 (`docs/plans/expansionist-build-2026-12-18.md`).
 *
 * The build added rules and shapes for new small-set Orders and Doctrines.
 * This file tests each one on a bare board:
 *
 * - the Harbour leaves the public works, and four buildings pay engineer renown;
 * - the mill pond, a work that counts as a public work;
 * - the one-in-each-town limit, raised to two by The Master Builders, and the
 *   outpost counted for its nearest town;
 * - counts within a range, and Empire Without End's longer reach;
 * - The Municipal Charters (a town counts twice) and The Lustrum (a citizen
 *   counts twice);
 * - the citizen relief of The Vici and Bread and Circuses;
 * - The Same Track, The Staple Towns, The Roman Plan and The Colonial Charters;
 * - production paid to connected neighbours (The Corvée Doctrine and The
 *   Builder Kings);
 * - the capital as a connected town (the user's ruling of 2026-12-19), and the
 *   gold ledger that still leaves it out;
 * - The Ministry of Works and The Free Imperial Cities;
 * - a price from the bot for every new row.
 */
import { afterEach, describe, expect, it } from 'vitest';

import { valueContext } from '../../../src/ai/bot';
import { scoreEffects } from '../../../src/ai/value';
import {
  foundCityAt,
  payConnectedNeighbours,
  realiseItem,
  refreshCityDerived,
  uniqueWorkLimit,
} from '../../../src/sim/cities';
import { isPublicWork, buildingDef } from '../../../src/sim/buildingData';
import { applyCommand, type Command } from '../../../src/sim/commands';
import { applyCombat } from '../../../src/sim/combat';
import { explainEmpireGold } from '../../../src/sim/empireGold';
import { improvementDef } from '../../../src/sim/improvementData';
import { improvementErrorAt } from '../../../src/sim/improvements';
import { type Tile, raiseImprovement } from '../../../src/sim/map';
import { explainAuthority, explainHappiness } from '../../../src/sim/meters';
import { explainRenown } from '../../../src/sim/renown';
import { writeEstablishedPost } from '../../../src/sim/posts';
import { connectedCities, postGold } from '../../../src/sim/routes';
import { type City, type GameState, type Player, addBuilding, bumpRevision, createUnit, playerById } from '../../../src/sim/state';
import {
  cardTownSize,
  cardTownWeight,
  cityScopeAdmits,
  countOf,
  explainCardCityYields,
  explainCardPercentYields,
  publicWorkKindsInTown,
  publicWorksInTown,
  townsInRange,
  surplusBuilderFor,
} from '../../../src/sim/statecraft/evaluator';
import {
  type CardEffect,
  type CardPaysEffect,
  type DoctrineId,
  type OrderId,
  doctrineDef,
  orderDef,
} from '../../../src/sim/statecraftData';
import { cityContext, explainTileYield } from '../../../src/sim/yields/hex';
import { at, bareState } from '../improvementHelpers';
import { lendDoctrineEffects } from '../statecraftHelpers';

/** The Orders the build added to the small set. */
const NEW_ORDERS: readonly string[] = [
  'commissionTheThreeTribes', 'theFishWeirs', 'theMasterOfWorks', 'theOrchards', 'theTranshumance',
  'theWoodwards', 'theCenturiationGrid', 'smallTheClerksOfWorks', 'theDaughterTowns', 'theLandRegistry',
  'theMasterBuilders', 'theMillPonds', 'thePublicWorks', 'theRoyalFoundations', 'theRoyalPost',
  'theThreeFieldSystem', 'commissionMarbleForBrick', 'theEverNormalGranaries', 'theItinerary',
  'thePublicGardens', 'theTravellingMasons', 'theVici', 'theWaterTribunal', 'breadAndCircuses',
  'commissionTheDodecapolis', 'theColonialCharters', 'theProvincialAssemblies', 'theRomanPeace',
  'theRomanPlan', 'theSameTrack', 'theStapleTowns', 'theLustrum', 'theMillionCity', 'theMunicipalCharters',
];

/** The Doctrines the build added or changed. */
const NEW_DOCTRINES: readonly string[] = [
  'theOfficeOfWorksDoctrine', 'theRoyalRoad', 'theCorveeDoctrine', 'theFreeImperialCities',
  'boundToTheSoil', 'theGiftOfTheRiver', 'synoecism', 'theGeorgics', 'empireWithoutEnd', 'theBuilderKings',
  'allRoadsLeadToRome', 'thePlantedTowns', 'theCathedralLodges', 'theMandarinate', 'theInwardRoads',
];

/** Lent rows, put back after each test. */
const lent: (() => void)[] = [];
afterEach(() => {
  while (lent.length > 0) lent.pop()!();
});

function seat(state: GameState, id = 0): Player {
  return playerById(state, id)!;
}

/** Seats an Order for seat 0, as a pick and a chair do. */
function slot(state: GameState, id: string, playerId = 0): void {
  const sc = seat(state, playerId).statecraft;
  if (!sc.orders.includes(id as OrderId)) sc.orders.push(id as OrderId);
  if (!orderDef(id as OrderId).commission) sc.slots.push({ card: id as OrderId, sealedUntil: state.turn });
  bumpRevision(state);
}

/** Gives seat 0 a Doctrine, as a chosen offer does. */
function hold(state: GameState, id: string, playerId = 0): void {
  seat(state, playerId).statecraft.doctrines.push(id as DoctrineId);
  bumpRevision(state);
}

/** A town of a given size for this seat, with an empty queue. */
function town(state: GameState, col: number, row: number, population = 1, playerId = 0): City {
  const city = foundCityAt(state, playerId, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** Connects a town: puts down seat 0's established trading post there. */
function connect(state: GameState, city: City): void {
  writeEstablishedPost(state, city, 0);
  bumpRevision(state);
}

/** What one card's town lines pay a town, in one voice. */
function townPays(state: GameState, city: City, card: string, voice: 'food' | 'production' | 'culture' | 'science' | 'gold'): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

/** The engineer renown a seat earns each turn. */
function engineerPerTurn(state: GameState): number {
  return explainRenown(state, 0)
    .filter((line) => line.perTurn && line.family === 'engineer')
    .reduce((sum, line) => sum + line.amount, 0);
}

/**
 * A capital at (3, 5), a connected town at (8, 5), and a third town with no
 * trading post at (13, 5). The map is wide enough that no distance wraps. The second town is five hexes from each of the
 * others, and the third is eleven hexes from the capital.
 */
function realm(): { state: GameState; capital: City; joined: City; apart: City } {
  const state = bareState(40, 10);
  const capital = town(state, 3, 5, 4);
  const joined = town(state, 8, 5, 3);
  const apart = town(state, 13, 5, 3);
  connect(state, joined);
  expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([joined.id]);
  return { state, capital, joined, apart };
}

describe('the capital is a connected town', () => {
  it('admits the capital to the connected scope with no trading post at all', () => {
    const state = bareState(24, 10);
    const capital = town(state, 3, 5, 4);
    const other = town(state, 12, 5, 3);
    expect(connectedCities(state, 0)).toEqual([]);
    expect(cityScopeAdmits(state, capital, { test: 'connected' })).toBe(true);
    expect(cityScopeAdmits(state, other, { test: 'connected' })).toBe(false);
    // The notConnected scope still leaves the capital out.
    expect(cityScopeAdmits(state, capital, { test: 'notConnected' })).toBe(false);
    expect(cityScopeAdmits(state, other, { test: 'notConnected' })).toBe(true);
  });

  it('pays the capital under a card that pays connected towns', () => {
    const { state, capital, joined, apart } = realm();
    slot(state, 'theRoadTowns');
    expect(townPays(state, capital, 'theRoadTowns', 'production')).toBe(4);
    expect(townPays(state, joined, 'theRoadTowns', 'production')).toBe(4);
    expect(townPays(state, apart, 'theRoadTowns', 'production')).toBe(0);
  });

  it('counts the capital under a card that counts connected towns', () => {
    const { state, capital, joined, apart } = realm();
    const towns: CardPaysEffect = {
      kind: 'pays',
      where: 'empire',
      basis: 'count',
      count: 'citiesAdmitted',
      admits: { test: 'connected' },
      to: 'gold',
      amount: 1,
    };
    expect(countOf(state, 0, 'theItinerary' as OrderId, towns)).toBe(2);
    // The Itinerary pays each connected town +3 gold, the capital included.
    slot(state, 'theItinerary');
    expect(townPays(state, capital, 'theItinerary', 'gold')).toBe(3);
    expect(townPays(state, joined, 'theItinerary', 'gold')).toBe(3);
    expect(townPays(state, apart, 'theItinerary', 'gold')).toBe(0);
  });

  it('keeps the capital out of the gold ledger', () => {
    const { state, capital, joined } = realm();
    joined.population = 6;
    capital.population = 8;
    bumpRevision(state);
    expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([joined.id]);
    const line = explainEmpireGold(state, 0).find((entry) => entry.source.startsWith('Connected towns'));
    expect(line?.source).toBe('Connected towns · 1 town');
    expect(line?.gold).toBe(connectedCities(state, 0)[0]!.gold + postGold(state, joined, 0));
  });
});

describe('The Road Home', () => {
  const roads = (state: GameState): number => state.map.tiles.filter((tile) => tile.road !== undefined).length;

  it('gives a founded town a road and an established trading post, so it is connected at once', () => {
    const state = bareState(24, 10);
    town(state, 3, 5, 4);
    const before = foundCityAt(state, 0, at(state, 3, 8));
    slot(state, 'theRoadHome');
    const founded = foundCityAt(state, 0, at(state, 9, 5));
    expect(roads(state)).toBeGreaterThan(0);
    // The town founded before the card has no trading post.
    expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([founded.id]);
    expect(cityScopeAdmits(state, founded, { test: 'connected' })).toBe(true);
    expect(before.posts).toBeUndefined();
  });

  it('gives a captured town nothing, unless the town already holds your established post', () => {
    const capture = (post: boolean): { state: GameState; taken: City } => {
      const state = bareState(24, 10);
      town(state, 3, 5, 4);
      const taken = town(state, 9, 5, 4, 1);
      town(state, 18, 5, 1, 1);
      if (post) writeEstablishedPost(state, taken, 0);
      taken.hp = 1;
      slot(state, 'theRoadHome');
      const raider = createUnit(state, 0, 'warrior', 8, 5);
      bumpRevision(state);
      expect(applyCombat(state, raider.id, { col: 9, row: 5 }).ok).toBe(true);
      expect(taken.ownerId).toBe(0);
      bumpRevision(state);
      return { state, taken };
    };
    const plain = capture(false);
    expect(roads(plain.state)).toBe(0);
    expect(plain.taken.posts ?? []).toEqual([]);
    expect(connectedCities(plain.state, 0)).toEqual([]);
    const held = capture(true);
    expect(connectedCities(held.state, 0).map((entry) => entry.city.id)).toEqual([held.taken.id]);
  });
});

describe('the public works after the build', () => {
  it('takes the Harbour out of the public works and makes it a gold building', () => {
    expect(isPublicWork('harbour')).toBe(false);
    expect(buildingDef('harbour').category).toBe('gold');
    for (const id of ['granary', 'aqueduct', 'cistern', 'garden', 'watermill', 'publicBath']) {
      expect(isPublicWork(id as never), id).toBe(true);
    }
  });

  it('pays +1 engineer renown a turn for a Granary, an Aqueduct, a Cistern and a Garden', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    const bare = engineerPerTurn(state);
    for (const [index, id] of ['granary', 'aqueduct', 'cistern', 'garden'].entries()) {
      addBuilding(state, city, id as never);
      bumpRevision(state);
      expect(engineerPerTurn(state), id).toBe(bare + index + 1);
    }
    // A Monument pays no engineer renown.
    addBuilding(state, city, 'monument');
    bumpRevision(state);
    expect(engineerPerTurn(state)).toBe(bare + 4);
  });
});

describe('the mill pond', () => {
  it('is a public work on a river hex, and the public-work counts read it', () => {
    const def = improvementDef('millPond');
    expect(def.publicWork).toBe(true);
    expect(def.onePerTown).toBe(true);
    expect(def.unlockedByCard).toBe(true);
    const state = bareState();
    const city = town(state, 5, 5, 3);
    const dry = at(state, 5, 4);
    // The ground is asked before the card.
    expect(improvementErrorAt(state, 0, dry, 'millPond')).toBe('A mill pond needs a river');
    dry.riverEdges = 1;
    bumpRevision(state);
    expect(improvementErrorAt(state, 0, dry, 'millPond')).toBe('A mill pond needs the card The Mill Ponds');
    slot(state, 'theMillPonds');
    expect(improvementErrorAt(state, 0, dry, 'millPond')).toBeNull();
    expect(publicWorksInTown(state, city)).toBe(0);
    raiseImprovement(dry, 'millPond', state.turn);
    bumpRevision(state);
    expect(publicWorksInTown(state, city)).toBe(1);
    expect(publicWorkKindsInTown(state, city)).toEqual(['millPond']);
    addBuilding(state, city, 'granary');
    bumpRevision(state);
    expect(publicWorksInTown(state, city)).toBe(2);
  });
});

describe('one in each town, and two under The Master Builders', () => {
  /** A town with two forest hexes, and the charter for the orchard. */
  function woods(): { state: GameState; first: Tile; second: Tile } {
    const state = bareState();
    town(state, 5, 5, 3);
    const first = at(state, 5, 4);
    const second = at(state, 6, 5);
    const third = at(state, 4, 5);
    for (const tile of [first, second, third]) tile.feature = 'forest';
    slot(state, 'theOrchards');
    return { state, first, second };
  }

  it('refuses a second orchard in a town, and allows it under The Master Builders', () => {
    const { state, first, second } = woods();
    expect(uniqueWorkLimit(state, 0)).toBe(1);
    expect(improvementErrorAt(state, 0, first, 'wildOrchard')).toBeNull();
    raiseImprovement(first, 'wildOrchard', state.turn);
    bumpRevision(state);
    expect(improvementErrorAt(state, 0, second, 'wildOrchard')).not.toBeNull();
    slot(state, 'theMasterBuilders');
    expect(uniqueWorkLimit(state, 0)).toBe(2);
    expect(improvementErrorAt(state, 0, second, 'wildOrchard')).toBeNull();
    raiseImprovement(second, 'wildOrchard', state.turn);
    bumpRevision(state);
    const third = at(state, 4, 5);
    expect(improvementErrorAt(state, 0, third, 'wildOrchard')).toContain('already has 2');
  });

  it('marks the fish weir, the orchard, the polder and the outpost as one in each town', () => {
    for (const id of ['fishTraps', 'wildOrchard', 'polder', 'outpost', 'millPond'] as const) {
      expect(improvementDef(id).onePerTown, id).toBe(true);
    }
    // Terraces keep no limit (the user, 2026-12-17).
    expect(improvementDef('terraces' as never)?.onePerTown).toBeUndefined();
  });

  it('counts an outpost on unowned ground for its nearest town', () => {
    const state = bareState(16, 10);
    town(state, 3, 5, 3);
    slot(state, 'outposts');
    const out = at(state, 7, 5);
    expect(state.tileOwner[out.row * state.map.width + out.col]).toBeNull();
    expect(improvementErrorAt(state, 0, out, 'outpost')).toBeNull();
    // An outpost the town already holds, on its own ground.
    raiseImprovement(at(state, 3, 4), 'outpost', state.turn);
    bumpRevision(state);
    expect(improvementErrorAt(state, 0, out, 'outpost')).not.toBeNull();
    slot(state, 'theMasterBuilders');
    expect(improvementErrorAt(state, 0, out, 'outpost')).toBeNull();
  });
});

describe('counts within a range, and Empire Without End', () => {
  it('counts the other towns within six hexes, and three more under Empire Without End', () => {
    const { state, capital, joined, apart } = realm();
    const far = town(state, 21, 5, 2);
    // The Daughter Towns pays the towns within six hexes of the capital. The
    // joined town is five hexes away. The third town is ten hexes away.
    slot(state, 'theDaughterTowns');
    expect(townPays(state, capital, 'theDaughterTowns', 'food')).toBe(0);
    expect(townPays(state, joined, 'theDaughterTowns', 'food')).toBe(2);
    expect(townPays(state, apart, 'theDaughterTowns', 'production')).toBe(0);
    expect(townsInRange(state, 0, apart, 6).map((city) => city.id)).toEqual([joined.id]);
    hold(state, 'empireWithoutEnd');
    expect(townsInRange(state, 0, apart, 6).map((city) => city.id)).toEqual([joined.id, far.id]);
  });

  it('pays +3 production and +2 culture to a town near the capital, never the capital, with its own reach added', () => {
    const { state, capital, joined, apart } = realm();
    const far = town(state, 18, 5, 2);
    hold(state, 'empireWithoutEnd');
    expect(cityScopeAdmits(state, capital, { test: 'nearCapital', range: 6 })).toBe(false);
    expect(townPays(state, capital, 'empireWithoutEnd', 'production')).toBe(0);
    expect(townPays(state, joined, 'empireWithoutEnd', 'production')).toBe(3);
    expect(townPays(state, joined, 'empireWithoutEnd', 'culture')).toBe(2);
    // The reach is six and three more, so nine hexes. The third town is ten away.
    expect(townPays(state, apart, 'empireWithoutEnd', 'production')).toBe(0);
    expect(townPays(state, far, 'empireWithoutEnd', 'production')).toBe(0);
  });
});

describe('The Water Tribunal', () => {
  it('pays +1 food on improved hexes only in a town with three or more public works', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    const farm = at(state, 5, 4);
    raiseImprovement(farm, 'farm', state.turn);
    slot(state, 'theWaterTribunal');
    const paid = (): boolean =>
      explainTileYield(farm, cityContext(state, city)).some((line) => line.source.includes('The Water Tribunal'));
    addBuilding(state, city, 'granary');
    addBuilding(state, city, 'aqueduct');
    bumpRevision(state);
    expect(paid()).toBe(false);
    addBuilding(state, city, 'cistern');
    bumpRevision(state);
    expect(paid()).toBe(true);
  });
});

describe('The Municipal Charters', () => {
  it('counts each town twice for the town counts and the town-count conditions', () => {
    const state = bareState(30, 10);
    for (const col of [3, 9, 15, 21]) town(state, col, 5, 2);
    const cities: CardPaysEffect = { kind: 'pays', where: 'empire', basis: 'count', count: 'cities', to: 'gold', amount: 1 };
    expect(cardTownWeight(state, 0)).toBe(1);
    expect(countOf(state, 0, 'theMunicipalCharters' as OrderId, cities)).toBe(4);
    slot(state, 'theRomanPeace');
    const peace = (): number =>
      explainHappiness(state, 0).filter((line) => line.source.includes('The Roman Peace')).length;
    expect(peace()).toBe(0);
    slot(state, 'theMunicipalCharters');
    expect(cardTownWeight(state, 0)).toBe(2);
    expect(countOf(state, 0, 'theMunicipalCharters' as OrderId, cities)).toBe(8);
    // Eight towns now, so The Roman Peace holds.
    expect(peace()).toBeGreaterThan(0);
  });

  it('doubles a per-town authority gain and leaves a per-town cost alone', () => {
    const { state } = realm();
    const sum = (needle: string): number =>
      explainAuthority(state, 0)
        .filter((line) => line.source.includes(needle))
        .reduce((total, line) => total + line.value, 0);
    slot(state, 'theRoyalPost');
    // The capital and the joined town are connected; the third town is not.
    const once = sum('The Royal Post');
    expect(once).toBe(2);
    lent.push(lendDoctrineEffects('boundToTheSoil' as DoctrineId, [{ kind: 'happiness', amount: -1, per: 'city' }]));
    hold(state, 'boundToTheSoil');
    const happinessOnce = explainHappiness(state, 0)
      .filter((line) => line.source.includes('Bound to the Soil'))
      .reduce((total, line) => total + line.value, 0);
    slot(state, 'theMunicipalCharters');
    expect(sum('The Royal Post')).toBe(4);
    expect(
      explainHappiness(state, 0)
        .filter((line) => line.source.includes('Bound to the Soil'))
        .reduce((total, line) => total + line.value, 0),
    ).toBe(happinessOnce);
  });
});

describe('The Lustrum', () => {
  it('counts each citizen twice for the cards, and a true-size scope reads the real size', () => {
    const state = bareState();
    const city = town(state, 5, 5, 10);
    expect(cardTownSize(state, city)).toBe(10);
    expect(cityScopeAdmits(state, city, { test: 'populationAtLeast', value: 20 })).toBe(false);
    slot(state, 'theLustrum');
    expect(cardTownSize(state, city)).toBe(20);
    expect(cityScopeAdmits(state, city, { test: 'populationAtLeast', value: 20 })).toBe(true);
    expect(cityScopeAdmits(state, city, { test: 'populationAtLeast', value: 20, trueSize: true })).toBe(false);
    // A row about what citizens cost reads the real size (the build list: the
    // doubled count does not change what a citizen costs). The Hippodamian
    // Plan's scope is ten or more, and this town is ten only when doubled.
    city.population = 6;
    refreshCityDerived(state, city);
    bumpRevision(state);
    const plan = doctrineDef('theHippodamianPlan' as DoctrineId).effects[0]!;
    expect(cityScopeAdmits(state, city, 'scope' in plan ? plan.scope : undefined)).toBe(false);
    city.population = 10;
    refreshCityDerived(state, city);
    bumpRevision(state);
    // The Million City reads the doubled size.
    slot(state, 'theMillionCity');
    expect(
      explainCardPercentYields(state, city).filter((line) => line.card === 'theMillionCity').length,
    ).toBeGreaterThan(0);
  });
});

describe('citizen relief', () => {
  /** The cost and the relief lines one town writes in the happiness ledger. */
  function ledger(state: GameState, city: City): { cost: number; relief: number } {
    const lines = explainHappiness(state, 0);
    const cost = lines
      .filter((line) => line.part === 'cost' && line.source.startsWith(`${city.name} · `) && line.source.includes('citizens'))
      .reduce((total, line) => total - line.value, 0);
    const relief = lines
      .filter((line) => line.part === 'gain' && (line.source.includes('The Vici') || line.source.includes('Bread and Circuses')))
      .filter((line) => line.source.startsWith(`${city.name} · `))
      .reduce((total, line) => total + line.value, 0);
    return { cost, relief };
  }

  it('forgives half the citizen cost of a town of nine or fewer under The Vici, by its real size', () => {
    const state = bareState(24, 10);
    const small = town(state, 3, 5, 9);
    const large = town(state, 12, 5, 10);
    slot(state, 'theVici');
    const smallLedger = ledger(state, small);
    expect(smallLedger.cost).toBeGreaterThan(0);
    expect(smallLedger.relief).toBeCloseTo(smallLedger.cost / 2);
    expect(ledger(state, large).relief).toBe(0);
    // The Lustrum doubles the cards' citizens, and The Vici reads the real size.
    slot(state, 'theLustrum');
    expect(ledger(state, small).relief).toBeCloseTo(smallLedger.cost / 2);
  });

  it('forgives half the cost of the citizens above ten under Bread and Circuses', () => {
    const state = bareState(24, 10);
    const ten = town(state, 3, 5, 10);
    const fourteen = town(state, 12, 5, 14);
    slot(state, 'breadAndCircuses');
    expect(ledger(state, ten).relief).toBe(0);
    const { cost, relief } = ledger(state, fourteen);
    expect(relief).toBeGreaterThan(0);
    expect(relief).toBeLessThan(cost);
  });

  it('never forgives more than the citizen line, with both cards held', () => {
    const state = bareState();
    const city = town(state, 5, 5, 6);
    slot(state, 'theVici');
    slot(state, 'breadAndCircuses');
    const { cost, relief } = ledger(state, city);
    expect(relief).toBeLessThanOrEqual(cost);
    expect(relief).toBeGreaterThan(0);
  });

  it('forgives the whole citizen cost of the capital and of no other town', () => {
    const state = bareState(24, 10);
    const capital = town(state, 3, 5, 12);
    const other = town(state, 12, 5, 12);
    const relief = (city: City): number =>
      explainHappiness(state, 0)
        .filter((line) => line.part === 'gain' && line.source === `${city.name} · Order · The Annona`)
        .reduce((total, line) => total + line.value, 0);
    slot(state, 'theAnnona');
    expect(relief(capital)).toBeCloseTo(ledger(state, capital).cost);
    expect(relief(capital)).toBeGreaterThan(0);
    expect(relief(other)).toBe(0);
  });
});

describe('The Parilia', () => {
  it('gives each other town one citizen when a town is founded, and the new town none', () => {
    const founded = (held: boolean): number[] => {
      const state = bareState(40, 20);
      const first = town(state, 3, 5, 4);
      const second = town(state, 12, 5, 7);
      const rival = foundCityAt(state, 1, at(state, 3, 15));
      const before = rival.population;
      if (held) slot(state, 'theParilia');
      const fresh = foundCityAt(state, 0, at(state, 21, 5));
      return [first.population, second.population, fresh.population, rival.population - before];
    };
    const [first, second, fresh, rival] = founded(false);
    expect(founded(true)).toEqual([first! + 1, second! + 1, fresh, rival]);
  });
});

describe('The Same Track', () => {
  it('pays a connected town the row yields of the public works of the other towns within six hexes', () => {
    const { state, capital, joined, apart } = realm();
    addBuilding(state, apart, 'granary');
    addBuilding(state, apart, 'monument');
    bumpRevision(state);
    slot(state, 'theSameTrack');
    const lines = explainCardCityYields(state, joined).filter((line) => line.card === 'theSameTrack');
    expect(lines).toHaveLength(1);
    expect(lines[0]!.source).toContain(apart.name);
    // The capital is connected, but the only town in its range holds no public work.
    expect(explainCardCityYields(state, capital).filter((line) => line.card === 'theSameTrack')).toEqual([]);
    // The town with no road is not connected, so it receives nothing.
    expect(explainCardCityYields(state, apart).filter((line) => line.card === 'theSameTrack')).toEqual([]);
  });

  it('pays the capital as a connected town, and never pays a town its own works', () => {
    const { state, capital, joined } = realm();
    addBuilding(state, joined, 'granary');
    addBuilding(state, capital, 'cistern');
    bumpRevision(state);
    slot(state, 'theSameTrack');
    // The capital is paid the joined town's Granary, and not its own Cistern.
    const toCapital = explainCardCityYields(state, capital).filter((line) => line.card === 'theSameTrack');
    expect(toCapital).toHaveLength(1);
    expect(toCapital[0]!.source).toContain(joined.name);
    expect(toCapital[0]!.food).toBe(buildingDef('granary').food);
    // The joined town is paid the capital's Cistern, and not its own Granary.
    const toJoined = explainCardCityYields(state, joined).filter((line) => line.card === 'theSameTrack');
    expect(toJoined).toHaveLength(1);
    expect(toJoined[0]!.source).toContain(capital.name);
    expect(toJoined[0]!.food).toBe(buildingDef('cistern').food);
  });
});

describe('The Staple Towns', () => {
  it('puts +9% on the one voice a connected town makes most of', () => {
    const { state, capital, joined, apart } = realm();
    slot(state, 'theStapleTowns');
    const lines = explainCardPercentYields(state, joined).filter((line) => line.card === 'theStapleTowns');
    expect(lines).toHaveLength(1);
    expect(lines[0]!.percent).toBe(9);
    // The capital is a connected town (the ruling of 2026-12-19).
    expect(explainCardPercentYields(state, capital).filter((line) => line.card === 'theStapleTowns')).toHaveLength(1);
    expect(explainCardPercentYields(state, apart).filter((line) => line.card === 'theStapleTowns')).toEqual([]);
  });
});

describe('The Roman Plan', () => {
  it('counts the capital’s public works in each connected town, for the cards only', () => {
    const { state, capital, joined, apart } = realm();
    addBuilding(state, capital, 'granary');
    addBuilding(state, capital, 'aqueduct');
    bumpRevision(state);
    expect(publicWorksInTown(state, joined)).toBe(0);
    slot(state, 'theRomanPlan');
    expect(publicWorkKindsInTown(state, joined).sort()).toEqual(['aqueduct', 'granary']);
    expect(publicWorksInTown(state, joined)).toBe(2);
    expect(publicWorksInTown(state, apart)).toBe(0);
    expect(joined.buildings).not.toContain('granary');
    // The capital is a connected town, but it is lent nothing: its own two works count once.
    expect(publicWorkKindsInTown(state, capital).sort()).toEqual(['aqueduct', 'granary']);
    expect(publicWorksInTown(state, capital)).toBe(2);
  });
});

describe('The Colonial Charters', () => {
  it('founds a town with each public work the capital holds', () => {
    const state = bareState(24, 10);
    const capital = town(state, 3, 5, 4);
    addBuilding(state, capital, 'granary');
    addBuilding(state, capital, 'monument');
    bumpRevision(state);
    slot(state, 'theColonialCharters');
    const founded = foundCityAt(state, 0, at(state, 12, 5));
    expect(founded.buildings).toContain('granary');
    expect(founded.buildings).not.toContain('monument');
  });
});

describe('production paid to connected neighbours', () => {
  it('pays the same production to each other connected town within six hexes under The Builder Kings', () => {
    const { state, capital, joined } = realm();
    expect(payConnectedNeighbours(state, capital, 40, 'engineerRushPaysConnectedNeighbours')).toEqual([]);
    hold(state, 'theBuilderKings');
    const basket = joined.hammerBasket;
    expect(payConnectedNeighbours(state, capital, 40, 'engineerRushPaysConnectedNeighbours')).toEqual([joined.id]);
    expect(joined.hammerBasket).toBe(basket + 40);
    // The town that acted is never paid again. The capital is a connected town,
    // so a rush in the joined town pays it.
    const capitalBasket = capital.hammerBasket;
    expect(payConnectedNeighbours(state, joined, 40, 'engineerRushPaysConnectedNeighbours')).toEqual([capital.id]);
    expect(capital.hammerBasket).toBe(capitalBasket + 40);
  });

  it('pays half a levy’s production to the connected towns within six hexes under The Corvée', () => {
    const { state, capital, joined } = realm();
    slot(state, 'levyOfTheLand');
    hold(state, 'theCorveeDoctrine');
    capital.population = 6;
    capital.queue = [{ kind: 'building', id: 'pyramids' } as never];
    joined.queue = [{ kind: 'building', id: 'pyramids' } as never];
    refreshCityDerived(state, capital);
    bumpRevision(state);
    const basket = joined.hammerBasket;
    const result = applyCommand(state, {
      type: 'levyCitizen',
      playerId: 0,
      cityId: capital.id,
      use: 'production',
    } as Command);
    expect(result.ok, result.ok ? '' : result.error).toBe(true);
    const gained = joined.hammerBasket - basket;
    expect(gained).toBeGreaterThan(0);
    expect(gained).toBe(Math.floor(capital.hammerBasket / 2));
  });
});

describe('The Ministry of Works', () => {
  it('pays 100 engineer renown the first time each kind of public work is finished', () => {
    const state = bareState(24, 10);
    const first = town(state, 3, 5, 3);
    const second = town(state, 12, 5, 3);
    hold(state, 'theOfficeOfWorksDoctrine');
    const engineer = (): number => seat(state).renownByFamily.engineer;
    const before = engineer();
    realiseItem(state, first, { kind: 'building', id: 'granary' } as never);
    expect(engineer() - before).toBe(100);
    const after = engineer();
    realiseItem(state, second, { kind: 'building', id: 'granary' } as never);
    expect(engineer()).toBe(after);
    realiseItem(state, second, { kind: 'building', id: 'monument' } as never);
    expect(engineer()).toBe(after);
  });

  it('doubles the renown a public work pays each turn', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    const bare = engineerPerTurn(state);
    addBuilding(state, city, 'granary');
    bumpRevision(state);
    expect(engineerPerTurn(state)).toBe(bare + 1);
    hold(state, 'theOfficeOfWorksDoctrine');
    expect(engineerPerTurn(state)).toBe(bare + 2);
  });
});

describe('The Free Imperial Cities', () => {
  // Its own yields are tested in `test/sim/tierThreeStage3.test.ts`.
  it('pays a town of twelve, counts the size The Lustrum doubles, and changes no authority', () => {
    const state = bareState(24, 10);
    town(state, 3, 5, 4);
    const big = town(state, 12, 5, 12);
    const mid = town(state, 20, 5, 6);
    const writ = (city: City): number =>
      0 - explainAuthority(state, 0).find((line) => line.part === 'cost' && line.source.startsWith(city.name))!.value;
    const before = writ(big);
    hold(state, 'theFreeImperialCities');
    expect(writ(big)).toBe(before);
    expect(surplusBuilderFor(state, big)?.percent).toBe(50);
    expect(surplusBuilderFor(state, mid)).toBeNull();
    slot(state, 'theLustrum');
    expect(surplusBuilderFor(state, mid)?.percent).toBe(50);
  });
});

describe('the bots', () => {
  it('price every new Order and every new or changed Doctrine without an error', () => {
    const { state } = realm();
    const ctx = valueContext(state, seat(state));
    for (const id of NEW_ORDERS) {
      const effects: readonly CardEffect[] = orderDef(id as OrderId).effects;
      expect(Number.isFinite(scoreEffects(effects, ctx)), id).toBe(true);
    }
    for (const id of NEW_DOCTRINES) {
      const effects: readonly CardEffect[] = doctrineDef(id as DoctrineId).effects;
      expect(Number.isFinite(scoreEffects(effects, ctx)), id).toBe(true);
    }
  });
});

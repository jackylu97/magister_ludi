/**
 * **The Commerce Doctrines of the build list of 2026-12-16**
 * (`docs/plans/commerce-doctrines-build-2026-12-16.md`).
 *
 * One block for each Doctrine the list adds or changes. Each checks that the
 * row pays what its text says, in a real fold or through the reducer, and that
 * it stops where its text stops. The rows the list leaves alone (The Sogdian
 * Colonies, The Muda, The Sea Ban) and the old shapes of the rewritten rows are
 * checked in `commerceDoctrines.test.ts`. The rows against the sheet are
 * checked in `commerce.test.ts`.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  countedLuxuryCopies,
  foundCityAt,
  refreshCityDerived,
  settleProduction,
  tileOwnerPlayerId,
} from '../../../src/sim/cities';
import { type Command, applyCommand } from '../../../src/sim/commands';
import { openDeal } from '../../../src/sim/deals';
import { neighborTiles, tileHex, tileIndex } from '../../../src/sim/map';
import { explainHappiness } from '../../../src/sim/meters';
import { explainPurchaseCost, purchaseError } from '../../../src/sim/purchase';
import { explainRouteYield } from '../../../src/sim/routeYields';
import { postSince } from '../../../src/sim/routes';
import { RULES } from '../../../src/sim/rulesData';
import {
  type City,
  type GameState,
  type Player,
  type Unit,
  addBuilding,
  bumpRevision,
  createUnit,
  playerById,
} from '../../../src/sim/state';
import { describeCard, stripRefs } from '../../../src/sim/statecraft';
import {
  cardSpendFloor,
  explainCardCityYields,
  spendableGold,
  townBuildings,
} from '../../../src/sim/statecraft/evaluator';
import { type CardEffect, type DoctrineId, doctrineDef } from '../../../src/sim/statecraftData';
import {
  availableTechs,
  explainResearchPurchase,
  explainTechCost,
  foldTechCost,
  pruneExtraBuildingQueues,
  researchPurchaseError,
} from '../../../src/sim/tech';
import { explainRouteSlots, routeSlots } from '../../../src/sim/trade';
import { explainBuildingUpkeep } from '../../../src/sim/upkeep';
import { openWar } from '../../../src/sim/wars';
import { cityContext, explainTileYield, foldTile, foldTileLines } from '../../../src/sim/yields/hex';
import { explainEmpireCardYields, foldEmpireRates } from '../../../src/sim/yields/empire';
import { explainCity, productionModifiers } from '../../../src/sim/yields/town';
import { at, bareState } from '../improvementHelpers';
import { lendDoctrineEffects } from '../statecraftHelpers';

const TERM = Math.floor(RULES.trade.postEstablishTurns);

/** Lent rows, put back after each test, so a failed test cannot leak one into the next. */
const lent: (() => void)[] = [];
afterEach(() => {
  while (lent.length > 0) lent.pop()!();
});

function seat(state: GameState, id = 0): Player {
  return playerById(state, id)!;
}

/** Gives a seat a Doctrine, as a chosen offer does. */
function hold(state: GameState, id: string, playerId = 0): void {
  seat(state, playerId).statecraft.doctrines.push(id as DoctrineId);
  bumpRevision(state);
}

/** Lends a Doctrine other effects until the test ends, so a test can hold a card of its choosing. */
function lend(id: string, effects: readonly CardEffect[]): void {
  lent.push(lendDoctrineEffects(id as DoctrineId, effects));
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

/** An established post of this seat in this town. */
function post(state: GameState, city: City, playerId = 0): void {
  (city.posts ??= []).push({ by: playerId, since: state.turn - TERM });
  bumpRevision(state);
}

/** A luxury on a hex of this town, worked by a plantation when `improved`. */
function luxuryAt(state: GameState, city: City, col: number, row: number, id = 'silk', improved = true): void {
  const tile = at(state, col, row);
  tile.resource = id as never;
  if (improved) tile.improvement = 'plantation' as never;
  else delete tile.improvement;
  state.tileOwner[tileIndex(state.map, col, row)] = city.id;
  bumpRevision(state);
}

/** What one hex pays the town working it, as a list. */
function hexLines(state: GameState, city: City, col: number, row: number) {
  return explainTileYield(at(state, col, row), cityContext(state, city));
}

/** The sum of every yield in a bag. */
function sumOf(bag: { food: number; production: number; gold: number; science: number; culture: number; faith: number }): number {
  return bag.food + bag.production + bag.gold + bag.science + bag.culture + bag.faith;
}

/** A caravan of seat 0 running from `from` to `to`. */
function running(state: GameState, from: City, to: City): Unit {
  const trader = createUnit(state, 0, 'trader', from.col, from.row);
  const result = applyCommand(state, {
    type: 'startRoute',
    playerId: 0,
    unitId: trader.id,
    fromCityId: from.id,
    toCityId: to.id,
  });
  if (!result.ok) throw new Error(result.error);
  bumpRevision(state);
  return trader;
}

/** The clauses a card prints, with the keyword marks taken out. */
function words(id: string): string[] {
  return describeCard(id as never).map((clause) => stripRefs(clause.text));
}

// --- Tier I -----------------------------------------------------------------

describe('The Karum of Kanesh', () => {
  it('opens one more trade route for every three trading posts that pay', () => {
    const state = bareState(30, 9);
    state.wars = [];
    const towns = [town(state, 2, 4), town(state, 8, 4), town(state, 14, 4), town(state, 20, 4)];
    const before = routeSlots(state, 0);
    hold(state, 'theKarumOfKanesh');
    expect(routeSlots(state, 0)).toBe(before);
    for (const city of towns.slice(0, 2)) post(state, city);
    expect(routeSlots(state, 0)).toBe(before);
    post(state, towns[2]!);
    expect(routeSlots(state, 0)).toBe(before + 1);
    expect(explainRouteSlots(state, 0).some((line) => line.source.includes('The Karum of Kanesh'))).toBe(true);
  });

  it('counts a post abroad, and not one a war pauses', () => {
    const state = bareState(30, 9);
    state.wars = [];
    town(state, 2, 4);
    const abroad = [town(state, 10, 4, 1, 1), town(state, 16, 4, 1, 1), town(state, 22, 4, 1, 1)];
    for (const city of abroad) post(state, city);
    const before = routeSlots(state, 0);
    hold(state, 'theKarumOfKanesh');
    expect(routeSlots(state, 0)).toBe(before + 1);
    openWar(state, 0, 1);
    bumpRevision(state);
    expect(routeSlots(state, 0)).toBe(before);
  });
});

describe('The Apoikia', () => {
  /** A capital with a Market and a second town, both seat 0's. */
  function board(): { state: GameState; capital: City; colony: City } {
    const state = bareState(24, 9);
    const capital = town(state, 3, 4, 3);
    const colony = town(state, 12, 4, 3);
    addBuilding(state, capital, 'market');
    bumpRevision(state);
    return { state, capital, colony };
  }

  const MARKET = { kind: 'building', id: 'market' } as const;
  const BANK = { kind: 'building', id: 'bank' } as const;
  const LIBRARY = { kind: 'building', id: 'library' } as const;
  const share = (state: GameState, city: City, item: { kind: 'building'; id: string }): number =>
    productionModifiers(state, city, item as never)
      .filter((line) => line.card === 'theApoikia')
      .reduce((sum, line) => sum + line.percent, 0);

  it('gives another town +100% production toward a gold building the capital holds', () => {
    const { state, colony } = board();
    hold(state, 'theApoikia');
    expect(share(state, colony, MARKET)).toBe(100);
  });

  it('gives nothing in the capital, for a gold building the capital lacks, or for another kind', () => {
    const { state, capital, colony } = board();
    addBuilding(state, capital, 'library');
    bumpRevision(state);
    hold(state, 'theApoikia');
    expect(share(state, capital, MARKET)).toBe(0);
    expect(share(state, colony, BANK)).toBe(0);
    expect(share(state, colony, LIBRARY)).toBe(0);
  });

  it('says what the card says', () => {
    expect(words('theApoikia')).toEqual([
      'Your other towns gain +100% production toward gold buildings your capital holds',
    ]);
  });
});

describe('The Trapezitai', () => {
  const WARRIOR = { kind: 'unit', id: 'warrior' } as const;

  function board(): { state: GameState; city: City; other: City } {
    const state = bareState(24, 9);
    const city = town(state, 3, 4, 3);
    const other = town(state, 12, 4, 3);
    addBuilding(state, city, 'market');
    seat(state).gold = 0;
    bumpRevision(state);
    return { state, city, other };
  }

  it('lets the treasury go 100 gold below zero for each gold building, and no further', () => {
    const { state, other } = board();
    expect(cardSpendFloor(state, 0)).toBe(0);
    hold(state, 'theTrapezitai');
    expect(cardSpendFloor(state, 0)).toBe(-100);
    expect(spendableGold(state, 0)).toBe(100);
    addBuilding(state, other, 'bank');
    bumpRevision(state);
    expect(cardSpendFloor(state, 0)).toBe(-200);
  });

  it('buys on credit through the reducer, and refuses a price past the floor byte-identical', () => {
    const { state, city } = board();
    hold(state, 'theTrapezitai');
    const price = explainPurchaseCost(state, 0, city.id, WARRIOR, 'gold')!.total;
    expect(price).toBeLessThanOrEqual(100);
    const buy: Command = { type: 'purchaseItem', playerId: 0, cityId: city.id, item: WARRIOR, currency: 'gold' } as Command;
    expect(applyCommand(state, buy).ok).toBe(true);
    expect(seat(state).gold).toBe(-price);
    // A second warrior would take the treasury past the floor.
    seat(state).gold = -100 + price - 1;
    state.turn += 1;
    bumpRevision(state);
    expect(purchaseError(state, 0, city.id, WARRIOR, 'gold')).not.toBeNull();
    const before = JSON.stringify(state);
    expect(applyCommand(state, buy).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('gives nothing to a seat with no gold building', () => {
    const state = bareState(12, 9);
    town(state, 5, 4, 3);
    hold(state, 'theTrapezitai');
    expect(cardSpendFloor(state, 0)).toBe(0);
  });
});

describe('The Laurion Leases', () => {
  function board(): { state: GameState; city: City } {
    const state = bareState(24, 10);
    const city = town(state, 5, 5, 3);
    addBuilding(state, city, 'market');
    luxuryAt(state, city, 6, 5);
    bumpRevision(state);
    return { state, city };
  }

  const laurion = (state: GameState, city: City, col: number, row: number) =>
    hexLines(state, city, col, row).filter((line) => line.source.includes('The Laurion Leases'));

  it('pays +1 gold on an improved luxury hex, and nothing on an unimproved one or a plain one', () => {
    const { state, city } = board();
    luxuryAt(state, city, 4, 5, 'silk', false);
    hold(state, 'theLaurionLeases');
    expect(laurion(state, city, 6, 5).reduce((sum, line) => sum + line.gold, 0)).toBe(1);
    expect(laurion(state, city, 4, 5)).toEqual([]);
    expect(laurion(state, city, 5, 4)).toEqual([]);
  });

  it('copies a bonus a card gives each gold building onto the hex, as a labelled line', () => {
    const { state, city } = board();
    lend('theSeaBan', [
      { kind: 'pays', where: 'city', basis: 'count', count: 'buildingsOfCategory', category: 'gold', within: 'city', to: 'culture', amount: 2 },
    ] as CardEffect[]);
    hold(state, 'theSeaBan');
    const before = foldTileLines(hexLines(state, city, 6, 5));
    hold(state, 'theLaurionLeases');
    const lines = laurion(state, city, 6, 5);
    expect(lines.some((line) => line.source.includes('The Sea Ban') && line.culture === 2)).toBe(true);
    expect(foldTileLines(hexLines(state, city, 6, 5)).culture).toBe(before.culture + 2);
  });

  it('copies a flat bonus a card gives a town with a Market, and not one that gives a percentage', () => {
    const { state, city } = board();
    lend('theSeaBan', [
      { kind: 'pays', where: 'city', scope: { test: 'hasBuilding', building: 'market' }, faith: 1 },
      { kind: 'pays', where: 'city', basis: 'count', count: 'buildingsOfCategory', category: 'gold', within: 'city', to: 'gold', amount: 5, stage: 'city' },
    ] as CardEffect[]);
    hold(state, 'theSeaBan');
    hold(state, 'theLaurionLeases');
    const lines = laurion(state, city, 6, 5);
    expect(lines.reduce((sum, line) => sum + line.faith, 0)).toBe(1);
    // The +1 gold is the Doctrine's own. The percentage row adds nothing.
    expect(lines.reduce((sum, line) => sum + line.gold, 0)).toBe(1);
  });

  it('gives nothing to the hex of a seat without the Doctrine', () => {
    const { state, city } = board();
    hold(state, 'theLaurionLeases', 1);
    expect(laurion(state, city, 6, 5)).toEqual([]);
  });
});

// --- Tier II ----------------------------------------------------------------

describe('The Forbidden Silks', () => {
  /** Seat 0 holds one silk and lends it to seat 1. */
  function board(): GameState {
    const state = bareState(24, 9);
    state.wars = [];
    const mine = town(state, 3, 4);
    town(state, 12, 4, 1, 1);
    luxuryAt(state, mine, 2, 3);
    openDeal(state, 1, 0, 1, { luxuries: ['silk' as never] }, {});
    bumpRevision(state);
    return state;
  }

  const silkHappiness = (state: GameState): number =>
    explainHappiness(state, 0)
      .filter((line) => line.source.includes('Silk'))
      .reduce((sum, line) => sum + line.value, 0);

  it('keeps the copy it lends, for the count and for happiness', () => {
    const state = board();
    expect(countedLuxuryCopies(state, 0, 'silk' as never)).toBe(0);
    const before = silkHappiness(state);
    hold(state, 'theForbiddenSilks');
    expect(countedLuxuryCopies(state, 0, 'silk' as never)).toBe(1);
    expect(silkHappiness(state)).toBeGreaterThan(before);
  });

  it('no longer forbids lending', () => {
    expect(doctrineDef('theForbiddenSilks').effects.some((effect) => effect.kind === 'rule')).toBe(false);
  });
});

describe('The Treasury of Persepolis', () => {
  const persepolis = (state: GameState, city: City): number =>
    explainCardCityYields(state, city)
      .filter((line) => line.card === 'theTreasuryOfPersepolis')
      .reduce((sum, line) => sum + line.production, 0);

  it('gives every town +1 production for every 150 gold in the treasury', () => {
    const state = bareState(24, 9);
    const one = town(state, 3, 4, 3);
    const two = town(state, 12, 4, 3);
    hold(state, 'theTreasuryOfPersepolis');
    seat(state).gold = 449;
    bumpRevision(state);
    expect(persepolis(state, one)).toBe(2);
    expect(persepolis(state, two)).toBe(2);
    seat(state).gold = 450;
    bumpRevision(state);
    expect(persepolis(state, one)).toBe(3);
  });

  it('pays nothing below 150 gold, or on a debt', () => {
    const state = bareState(12, 9);
    const one = town(state, 5, 4, 3);
    hold(state, 'theTreasuryOfPersepolis');
    seat(state).gold = 149;
    bumpRevision(state);
    expect(persepolis(state, one)).toBe(0);
    seat(state).gold = -500;
    bumpRevision(state);
    expect(persepolis(state, one)).toBe(0);
  });
});

// The deck rework of 2026-12-24 gave this row a new rule (`deckReworkStage3.test.ts`).
describe('The Grand Canal, its old row lent', () => {
  beforeEach(() => {
    lent.push(lendDoctrineEffects('theGrandCanal' as DoctrineId, [
      { kind: 'pays', where: 'route', crossing: 'domestic', basis: 'count', count: 'routeLength', per: 2, food: 1 },
    ] as CardEffect[]));
  });

  it('supplies a domestic route +1 food for every 2 hexes between its towns', () => {
    const state = bareState(30, 9);
    state.wars = [];
    const home = town(state, 3, 4, 3);
    const other = town(state, 13, 4, 3);
    addBuilding(state, home, 'market');
    bumpRevision(state);
    const trader = running(state, home, other);
    hold(state, 'theGrandCanal');
    const line = explainRouteYield(state, trader).find((row) => row.source.includes('The Grand Canal'));
    expect(line).toBeDefined();
    expect(line!.food).toBe(5);
  });

  it('supplies nothing on a route to another empire', () => {
    const state = bareState(30, 9);
    state.wars = [];
    const home = town(state, 3, 4, 3);
    const abroad = town(state, 13, 4, 3, 1);
    addBuilding(state, home, 'market');
    addBuilding(state, abroad, 'market');
    seat(state).metSeats.push(1);
    seat(state, 1).metSeats.push(0);
    bumpRevision(state);
    const trader = running(state, home, abroad);
    hold(state, 'theGrandCanal');
    expect(explainRouteYield(state, trader).some((row) => row.source.includes('The Grand Canal'))).toBe(false);
  });
});

// --- Tier III ---------------------------------------------------------------

describe('The Colleganza', () => {
  /** Seat 0's two towns at peace, a caravan running from the first. */
  function board(): { state: GameState; home: City; other: City } {
    const state = bareState(30, 9);
    state.wars = [];
    const home = town(state, 3, 4, 3);
    const other = town(state, 13, 4, 3);
    addBuilding(state, home, 'market');
    bumpRevision(state);
    running(state, home, other);
    return { state, home, other };
  }

  /** A row that pays +1 culture for each gold building in the town, lent to The Sea Ban. */
  function perGoldBuilding(state: GameState): void {
    lend('theSeaBan', [
      { kind: 'pays', where: 'city', basis: 'count', count: 'buildingsOfCategory', category: 'gold', within: 'city', to: 'culture', amount: 1 },
    ] as CardEffect[]);
    hold(state, 'theSeaBan');
  }

  const counted = (state: GameState, city: City): number =>
    explainCardCityYields(state, city)
      .filter((line) => line.card === 'theSeaBan')
      .reduce((sum, line) => sum + line.culture, 0);

  it('counts each route a town sends as one of its gold buildings, for the cards', () => {
    const { state, home, other } = board();
    perGoldBuilding(state);
    expect(counted(state, home)).toBe(1);
    hold(state, 'theColleganza');
    expect(counted(state, home)).toBe(2);
    // The route counts at the town it leaves, not the town it reaches.
    expect(counted(state, other)).toBe(0);
  });

  it('gives no purchase rights: The Flying Money still shuts a town whose only gold building is a route', () => {
    const { state, home, other } = board();
    running(state, other, home);
    hold(state, 'theColleganza');
    hold(state, 'theFlyingMoney');
    const refusal = purchaseError(state, 0, other.id, { kind: 'unit', id: 'warrior' }, 'gold');
    expect(refusal).toContain('The Flying Money');
  });
});

describe('The New Exchange', () => {
  const MARKET = { kind: 'building', id: 'market' } as const;

  function board(): { state: GameState; city: City } {
    const state = bareState(12, 9);
    const city = town(state, 5, 4, 6);
    addBuilding(state, city, 'market');
    addBuilding(state, city, 'library');
    seat(state).gold = 5000;
    bumpRevision(state);
    return { state, city };
  }

  const queue = (city: City, ids: string[]): Command =>
    ({
      type: 'setCityProduction',
      playerId: 0,
      cityId: city.id,
      queue: ids.map((id) => ({ kind: 'building', id })),
    }) as Command;

  it('refuses a second Market without the Doctrine, byte-identical', () => {
    const { state, city } = board();
    const before = JSON.stringify(state);
    expect(applyCommand(state, queue(city, ['market'])).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('queues and builds a second copy of a gold building, which pays, counts and costs as the first', () => {
    const { state, city } = board();
    const goldBefore = explainCity(state, city).flats.gold;
    const upkeepBefore = explainBuildingUpkeep(state, 0).length;
    hold(state, 'theNewExchange');
    const result = applyCommand(state, queue(city, ['market']));
    expect(result.ok, result.ok ? '' : result.error).toBe(true);
    city.hammerBasket = 10_000;
    settleProduction(state, city);
    bumpRevision(state);
    expect(city.buildings.filter((id) => id === 'market')).toHaveLength(1);
    expect(city.buildingCopies).toEqual(['market']);
    expect(townBuildings(state, city).filter((id) => id === 'market')).toHaveLength(2);
    expect(explainCity(state, city).flats.gold).toBeGreaterThan(goldBefore);
    expect(explainBuildingUpkeep(state, 0).length).toBe(upkeepBefore + 1);
  });

  it('allows one second copy, and none of a building of another kind', () => {
    const { state, city } = board();
    hold(state, 'theNewExchange');
    expect(applyCommand(state, queue(city, ['library'])).ok).toBe(false);
    expect(applyCommand(state, { type: 'purchaseItem', playerId: 0, cityId: city.id, item: MARKET, currency: 'gold' } as Command).ok).toBe(true);
    expect(city.buildingCopies).toEqual(['market']);
    expect(purchaseError(state, 0, city.id, MARKET, 'gold')).not.toBeNull();
    expect(applyCommand(state, queue(city, ['market'])).ok).toBe(false);
  });

  it('keeps a finished copy when the Doctrine goes', () => {
    const { state, city } = board();
    hold(state, 'theNewExchange');
    expect(applyCommand(state, { type: 'purchaseItem', playerId: 0, cityId: city.id, item: MARKET, currency: 'gold' } as Command).ok).toBe(true);
    seat(state).statecraft.doctrines = seat(state).statecraft.doctrines.filter((id) => id !== 'theNewExchange');
    bumpRevision(state);
    expect(townBuildings(state, city).filter((id) => id === 'market')).toHaveLength(2);
  });

  it('takes a queued copy out of the queue when the Doctrine goes, so the queue stays editable', () => {
    const { state, city } = board();
    hold(state, 'theNewExchange');
    expect(applyCommand(state, queue(city, ['market', 'granary'])).ok).toBe(true);
    seat(state).statecraft.doctrines = seat(state).statecraft.doctrines.filter((id) => id !== 'theNewExchange');
    bumpRevision(state);
    pruneExtraBuildingQueues(state, 0);
    expect(city.queue).toEqual([{ kind: 'building', id: 'granary' }]);
    expect(applyCommand(state, queue(city, ['granary'])).ok).toBe(true);
  });
});

describe('The Casa de Contratación', () => {
  /** A capital, and a second town working two silk hexes and an unimproved wine hex. */
  function board(): { state: GameState; capital: City; colony: City } {
    const state = bareState(24, 10);
    const capital = town(state, 3, 5, 3);
    const colony = town(state, 14, 5, 3);
    luxuryAt(state, colony, 15, 5);
    luxuryAt(state, colony, 13, 5);
    at(state, 13, 5).feature = 'forest' as never;
    luxuryAt(state, colony, 14, 4, 'wine', false);
    bumpRevision(state);
    return { state, capital, colony };
  }

  const casa = (state: GameState, city: City) =>
    explainCardCityYields(state, city).filter((line) => line.card === 'theCasaDeContratacion');

  it('pays the capital the yields of the best improved hex of each luxury', () => {
    const { state, capital, colony } = board();
    hold(state, 'theCasaDeContratacion');
    const hexes = [at(state, 15, 5), at(state, 13, 5)].map((tile) => foldTile(tile, cityContext(state, colony)));
    const best = hexes.reduce((top, bag) => (sumOf(bag) > sumOf(top) ? bag : top));
    const lines = casa(state, capital);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.source).toContain('Silk');
    expect(sumOf(lines[0]!)).toBe(sumOf(best));
    expect(lines[0]!.gold).toBe(best.gold);
  });

  it('pays no other town, and nothing for an unimproved luxury', () => {
    const { state, capital, colony } = board();
    hold(state, 'theCasaDeContratacion');
    expect(casa(state, colony)).toEqual([]);
    expect(casa(state, capital).some((line) => line.source.includes('Wine'))).toBe(false);
  });

  it('pays nothing to a seat without the Doctrine', () => {
    const { state, capital } = board();
    hold(state, 'theCasaDeContratacion', 1);
    expect(casa(state, capital)).toEqual([]);
  });
});

describe('The Bardi and Peruzzi', () => {
  const bardi = (state: GameState) =>
    explainEmpireCardYields(state, 0).filter((line) => line.card === 'theYearAndADay');

  it('pays science and culture of 15% of the gold income', () => {
    const state = bareState(24, 9);
    const city = town(state, 3, 4, 8);
    addBuilding(state, city, 'market');
    addBuilding(state, city, 'bank');
    bumpRevision(state);
    hold(state, 'theYearAndADay');
    const income = foldEmpireRates(state, 0).goldPerTurn;
    expect(income).toBeGreaterThan(0);
    const lines = bardi(state);
    expect(lines.reduce((sum, line) => sum + line.science, 0)).toBeCloseTo((income * 15) / 100, 10);
    expect(lines.reduce((sum, line) => sum + line.culture, 0)).toBeCloseTo((income * 15) / 100, 10);
  });

  it('is named The Bardi and Peruzzi, and pays nothing on a turn that loses gold', () => {
    expect(doctrineDef('theYearAndADay').name).toBe('The Bardi and Peruzzi');
    const state = bareState(12, 9);
    town(state, 5, 4, 1);
    for (let i = 0; i < 8; i++) createUnit(state, 0, 'swordsman', 1 + (i % 4), 1 + Math.floor(i / 4));
    bumpRevision(state);
    hold(state, 'theYearAndADay');
    expect(foldEmpireRates(state, 0).goldPerTurn).toBeLessThan(0);
    expect(bardi(state)).toEqual([]);
  });
});

// --- Tier IV ----------------------------------------------------------------

describe('The Estado da Índia', () => {
  /** Three of seat 0's towns in a row, at peace. */
  function board(): { state: GameState; west: City; middle: City; east: City } {
    const state = bareState(30, 9);
    state.wars = [];
    const west = town(state, 3, 4, 3);
    const middle = town(state, 9, 4, 3);
    const east = town(state, 15, 4, 3);
    addBuilding(state, west, 'market');
    bumpRevision(state);
    return { state, west, middle, east };
  }

  it('opens a post in each town a route passes, beside the posts at its ends', () => {
    const { state, west, middle, east } = board();
    hold(state, 'theEstadoDaIndia');
    const trader = running(state, west, east);
    const passes = trader.trade!.hexes!.includes(tileIndex(state.map, middle.col, middle.row));
    expect(passes).toBe(true);
    expect(postSince(middle, 0)).toBe(state.turn);
    expect(postSince(west, 0)).toBe(state.turn);
    expect(postSince(east, 0)).toBe(state.turn);
  });

  it('opens no post in a passed town without the Doctrine', () => {
    const { state, west, middle, east } = board();
    running(state, west, east);
    expect(postSince(middle, 0)).toBeUndefined();
  });

  it('takes an unripe post in a passed town away when the route ends', () => {
    const { state, west, middle, east } = board();
    hold(state, 'theEstadoDaIndia');
    const trader = running(state, west, east);
    expect(postSince(middle, 0)).toBe(state.turn);
    // The cart has been to the far town, which is what lets the cancel through.
    trader.trade!.reached = true;
    const cancelled = applyCommand(state, { type: 'cancelRoute', playerId: 0, unitId: trader.id } as Command);
    expect(cancelled.ok, cancelled.ok ? '' : cancelled.error).toBe(true);
    expect(postSince(middle, 0)).toBeUndefined();
    expect(postSince(east, 0)).toBeUndefined();
  });

  it('opens one more trade route for every two trading posts that pay', () => {
    const { state, west, middle } = board();
    const before = routeSlots(state, 0);
    hold(state, 'theEstadoDaIndia');
    post(state, west);
    expect(routeSlots(state, 0)).toBe(before);
    post(state, middle);
    expect(routeSlots(state, 0)).toBe(before + 1);
  });
});

describe('The Longitude Prize', () => {
  /** Seat 0 with a town, rich, aiming at a technology it can research. */
  function board(): { state: GameState; player: Player } {
    const state = bareState(12, 9);
    town(state, 5, 4, 3);
    const player = seat(state);
    const target = availableTechs(state, 0)[0];
    expect(target).toBeDefined();
    expect(applyCommand(state, { type: 'chooseResearch', playerId: 0, techId: target! } as Command).ok).toBe(true);
    player.gold = 100_000;
    player.sciencePool = 3;
    bumpRevision(state);
    return { state, player };
  }

  it('refuses without the Doctrine, byte-identical', () => {
    const { state } = board();
    expect(researchPurchaseError(state, 0)).toContain('no card');
    const before = JSON.stringify(state);
    expect(applyCommand(state, { type: 'buyResearch', playerId: 0 }).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('charges 4 gold for each science still needed, and finishes the technology', () => {
    const { state, player } = board();
    hold(state, 'theLongitudePrize');
    const tech = player.researching!;
    const cost = foldTechCost(explainTechCost(state, player, tech));
    const quote = explainResearchPurchase(state, player)!;
    expect(quote.techId).toBe(tech);
    expect(quote.science).toBe(cost - 3);
    expect(quote.gold).toBe(Math.ceil((cost - 3) * 4));
    const gold = player.gold;
    expect(applyCommand(state, { type: 'buyResearch', playerId: 0 }).ok).toBe(true);
    expect(player.techsResearched).toContain(tech);
    expect(player.gold).toBe(gold - quote.gold);
  });

  it('refuses when the treasury cannot pay, byte-identical', () => {
    const { state, player } = board();
    hold(state, 'theLongitudePrize');
    player.gold = 1;
    bumpRevision(state);
    expect(researchPurchaseError(state, 0)).toContain('costs');
    const before = JSON.stringify(state);
    expect(applyCommand(state, { type: 'buyResearch', playerId: 0 }).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('refuses when nothing is being researched', () => {
    const { state, player } = board();
    hold(state, 'theLongitudePrize');
    player.researching = null;
    player.researchQueue = [];
    bumpRevision(state);
    expect(researchPurchaseError(state, 0)).toContain('not researching');
  });

  it('says its price in its words', () => {
    expect(words('theLongitudePrize')).toEqual([
      'you may pay gold to finish the technology you are researching, at 4 gold per science still needed',
    ]);
  });
});

describe('The Haciendas', () => {
  function board(): { state: GameState; city: City } {
    const state = bareState(24, 10);
    const city = town(state, 5, 5, 3);
    luxuryAt(state, city, 6, 5);
    bumpRevision(state);
    return { state, city };
  }

  /** The hexes the silk may copy: its neighbours in the seat's borders, less the town's centre. */
  function candidates(state: GameState, city: City) {
    return neighborTiles(state.map, tileHex(at(state, 6, 5))).filter(
      (tile) =>
        tileOwnerPlayerId(state, tile.col, tile.row) === 0 && !(tile.col === city.col && tile.row === city.row),
    );
  }

  it('adds the yields of the best hex beside an improved luxury hex, as a labelled line', () => {
    const { state, city } = board();
    const ring = candidates(state, city);
    expect(ring.length).toBeGreaterThan(0);
    // One neighbour is made the best by a wheat farm.
    const rich = ring[0]!;
    rich.resource = 'wheat' as never;
    rich.improvement = 'farm' as never;
    bumpRevision(state);
    const best = Math.max(...ring.map((tile) => sumOf(foldTile(tile, cityContext(state, city)))));
    const before = sumOf(foldTile(at(state, 6, 5), cityContext(state, city)));
    hold(state, 'theHaciendas');
    const line = hexLines(state, city, 6, 5).find((row) => row.source.includes('The Haciendas'));
    expect(line).toBeDefined();
    expect(sumOf(line!)).toBe(best);
    expect(sumOf(foldTile(at(state, 6, 5), cityContext(state, city)))).toBe(before + best);
  });

  it('copies nothing onto an unimproved luxury hex or a plain hex', () => {
    const { state, city } = board();
    luxuryAt(state, city, 4, 5, 'silk', false);
    hold(state, 'theHaciendas');
    expect(hexLines(state, city, 4, 5).some((row) => row.source.includes('The Haciendas'))).toBe(false);
    expect(hexLines(state, city, 5, 4).some((row) => row.source.includes('The Haciendas'))).toBe(false);
  });

  it('never copies a copy: two luxury hexes side by side each copy the other as it stands alone', () => {
    const { state, city } = board();
    const ring = candidates(state, city);
    const other = ring[0]!;
    luxuryAt(state, city, other.col, other.row, 'wine');
    const alone = sumOf(foldTile(other, cityContext(state, city)));
    hold(state, 'theHaciendas');
    const line = hexLines(state, city, 6, 5).find((row) => row.source.includes('The Haciendas'));
    expect(line).toBeDefined();
    expect(sumOf(line!)).toBeGreaterThanOrEqual(alone);
    // The fold ends: both hexes read a finite figure.
    expect(Number.isFinite(sumOf(foldTile(other, cityContext(state, city))))).toBe(true);
  });
});

describe('The Opera del Duomo', () => {
  it('has lost its penalty: one effect, gold buys 100% more Great Work points', () => {
    expect(doctrineDef('theOperaDelDuomo').effects).toEqual([
      { kind: 'greatWorkBonus', currency: 'gold', percent: 100 },
    ]);
  });
});

describe('the rows’ words', () => {
  it('prints each new rule in plain words, with no raw marks', () => {
    for (const id of [
      'theKarumOfKanesh',
      'theTrapezitai',
      'theLaurionLeases',
      'theForbiddenSilks',
      'theTreasuryOfPersepolis',
      'theGrandCanal',
      'theColleganza',
      'theNewExchange',
      'theCasaDeContratacion',
      'theYearAndADay',
      'theEstadoDaIndia',
      'theHaciendas',
    ]) {
      const clauses = words(id);
      expect(clauses.length, id).toBeGreaterThan(0);
      for (const clause of clauses) expect(clause.includes('[['), id).toBe(false);
    }
  });
});

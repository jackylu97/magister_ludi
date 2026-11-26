/**
 * **The Commerce cards changed in place by the themes pass** (batch T1 of
 * `docs/plans/commerce-themes-triage.md`). `commerce.test.ts` checks the rows
 * against the sheet; this file checks what the changed cards now do, and the
 * rows T1 retired, moved and retyped:
 *
 *   · Private Patronage: +40% gold, and it keeps its slower ordinary buildings
 *     (reading 4). Since batch DS4 it is +25% gold and nothing else;
 *   · The Market Writ, The Factors' Houses and Caravanserai Cities: no gold
 *     percentage left (the trims);
 *   · The Carters' Guild: +25% production toward buildings in a town a
 *     domestic trade route of yours reaches (reading 34);
 *   · Corner the Market: an institution, +2 happiness for each luxury held
 *     twice or more, paid once the goal is met (readings 8 and 9);
 *   · The Strongroom: Tier III, uncommon, a goal of 1,500 gold (reading 8);
 *   · Bought and Paid For: +4% production and culture in a town for each
 *     building bought there with gold, at most +24% (reading 32);
 *   · Money at Work: +1 science in every town for every 500 gold, with no cap
 *     (reading 31). Since batch DS4 it reads the gold the empire makes each
 *     turn, +1 science for every 20, and The Nest Egg reads the same figure;
 *   · the six moves of tier, the three deferred rows' new text, tier and
 *     rarity (reading 41), the eleven retirements (reading 39), the four rows
 *     moved to `common.json` (reading 37), and the five shared rows that change
 *     tier.
 *
 * Batch T2 adds the new cards that need no new shape, and the tests for what
 * each one pays:
 *
 *   · Market Day: +1 gold in the capital for every citizen (reading 5);
 *   · The Emporia: +1 food and +1 production on an improved luxury hex
 *     (reading 6);
 *   · The Grain Banks: +3 gold in a town with a Granary (reading 7);
 *   · The Market Halls: +1 food and +1 production for every three citizens
 *     in a town with a Market (reading 35);
 *   · Names in Stone: +1% science and culture for every 200 gold spent, at
 *     most +30% (readings 29 and 30);
 *   · The Hanse: +3% production and culture for each of your towns holding
 *     your trading post, at most +30% (readings 13 and 30);
 *   · Bills of Exchange: +1% production for every 100 gold in the treasury,
 *     at most +30% (reading 30). Since batch DS4 it is +1% for every 10 gold
 *     the empire makes each turn;
 *   · The Grain Barges: a domestic trade route pays its destination +1 food
 *     and +1 production for every three citizens of its origin (reading 40);
 *   · Merchant Scholars, shared with Scientific: Tier III, and a foreign trade
 *     route gains +2 science for each Academy in its origin's borders
 *     (reading 36).
 */

import { purchaseItemAt } from '../../../src/sim/purchase';
import { scalerFace } from '../../../src/ui/scalerValue';
import { describe, expect, it } from 'vitest';

import { foundCityAt, ownedTiles, refreshCityDerived, resourceCopies } from '../../../src/sim/cities';
import { postTermTurns } from '../../../src/sim/routes';
import { explainRouteSenderYieldBetween, explainRouteYieldBetween, foldRouteYield } from '../../../src/sim/routeYields';
import { runCommissions } from '../../../src/sim/commissions';
import { type Tile, raiseImprovement } from '../../../src/sim/map';
import { happinessOf } from '../../../src/sim/meters';
import { improvementForResource } from '../../../src/sim/improvementData';
import { RESOURCE_IDS, resourceDef } from '../../../src/sim/resourceData';
import { type City, type GameState, addBuilding, bumpRevision, createUnit, playerById } from '../../../src/sim/state';
import {
  commissionFulfilledTurn,
  describeCard,
  explainCardCityYields,
  explainCardPercentYields,
  stripRefs,
  windfallPayout,
} from '../../../src/sim/statecraft';
import {
  type CommissionGoal,
  type OrderId,
  DECK_FILE_ORDERS,
  orderDef,
  orderIsDealt,
  ordersForDecks,
} from '../../../src/sim/statecraftData';
import type { UnitTypeId } from '../../../src/sim/unitData';
import { foldEmpireRates } from '../../../src/sim/yields/empire';
import { explainTileYield, yieldContextFor } from '../../../src/sim/yields/hex';
import { productionModifiers } from '../../../src/sim/yields/town';
import { at, bareState } from '../improvementHelpers';
import { evenMeter } from '../meterHelpers';

/** Puts a card in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  if (!orderDef(card).commission) sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** One town of the given size for seat 0, with an empty queue. */
function town(state: GameState, col: number, row: number, population: number): City {
  const city = foundCityAt(state, 0, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** The hexes a town owns, its own centre left out. */
function ring(state: GameState, city: City): Tile[] {
  return ownedTiles(state, city).filter((tile) => !(tile.col === city.col && tile.row === city.row));
}

/** A cart carrying a live route from `from` to `to` for the origin's owner. */
function send(state: GameState, from: City, to: City): void {
  const cart = createUnit(state, from.ownerId, 'trader' as UnitTypeId, from.col, from.row);
  cart.trade = {
    from: from.id,
    to: to.id,
    startedTurn: state.turn,
    outbound: true,
  };
  bumpRevision(state);
}

/** The percentage one card puts on this town, in one voice. */
function townPercent(state: GameState, city: City, card: string, voice: string): number {
  return explainCardPercentYields(state, city)
    .filter((line) => line.card === card && line.yield === voice)
    .reduce((sum, line) => sum + line.percent, 0);
}

/** What one card's town lines pay this town, in one voice. */
function townPays(
  state: GameState,
  city: City,
  card: string,
  voice: 'food' | 'production' | 'gold' | 'science' | 'culture',
): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

/** Runs a commission with other goals, so a small board can meet it. */
function withGoals(id: string, goals: CommissionGoal[], run: () => void): void {
  const spec = orderDef(id as OrderId).commission!;
  const before = spec.goals;
  spec.goals = goals;
  try {
    run();
  } finally {
    spec.goals = before;
  }
}

/**
 * The gold seat 0 makes each turn, as the `empireYield` count reads it: the
 * `goldPerTurn` line of the empire's books, floored, and never below nothing.
 * The Nest Egg, Bills of Exchange and Money at Work read this since batch DS4.
 */
function goldMade(state: GameState): number {
  return Math.max(0, Math.floor(foldEmpireRates(state, 0).goldPerTurn));
}

/**
 * Two towns of seat 0 with a gold income worth counting: Market Day pays the
 * capital (the first town) +1 gold for every citizen, and the capital has
 * forty-five of them.
 */
function earning(card: string): { state: GameState; one: City; two: City } {
  const state = bareState(16, 10);
  const one = town(state, 3, 5, 3);
  const two = town(state, 11, 5, 3);
  slot(state, 0, card);
  slot(state, 0, 'marketDay');
  one.population = 45;
  bumpRevision(state);
  // Isolate the gold conversions from the large town's unhappiness penalty.
  state.players[0]!.timed = [{ card: 'theRoyalHousehold', effect: {
    kind: 'happiness', amount: -happinessOf(state, 0),
  }, expiresTurn: state.turn + 1 }];
  bumpRevision(state);
  return { state, one, two };
}

/** True while the card sits in one of seat 0's chairs. */
function seated(state: GameState, card: string): boolean {
  return playerById(state, 0)!.statecraft.slots.some((held) => held?.card === card);
}

describe('Commerce batch T1: the gold percentages', () => {
  it('Private Patronage pays +25% gold and slows no building (batch DS4)', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    slot(state, 0, 'privatePatronage');
    expect(townPercent(state, city, 'privatePatronage', 'gold')).toBe(25);
    const slower = productionModifiers(state, city, { kind: 'building', id: 'granary' }).filter((line) =>
      line.source.includes('Private Patronage'),
    );
    expect(slower).toEqual([]);
  });

  it('The Market Writ, The Factors’ Houses and Caravanserai Cities keep no gold percentage', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    addBuilding(state, city, 'caravanserai');
    for (const card of ['theMarketWrit', 'theFactorsHouses', 'caravanseraiCities']) slot(state, 0, card);
    for (const card of ['theMarketWrit', 'theFactorsHouses', 'caravanseraiCities']) {
      expect(townPercent(state, city, card, 'gold'), card).toBe(0);
      expect(orderDef(card as OrderId).effects.some((e) => e.kind === 'percentYields'), card).toBe(false);
    }
    // What each keeps: the authority count, the flat pay in post towns, and
    // the rule that lets every town build a Caravanserai.
    expect(orderDef('theMarketWrit' as OrderId).effects).toEqual([
      expect.objectContaining({ kind: 'pays', where: 'empire', to: 'authority', count: 'buildingsOfKind' }),
      expect.objectContaining({ kind: 'pays', where: 'empire', to: 'happiness', count: 'buildingsOfKind' }),
    ]);
    expect(orderDef('theFactorsHouses' as OrderId).effects).toEqual([
      expect.objectContaining({ kind: 'pays', where: 'empire', to: 'gold', amount: 2, count: 'allPostCities' }),
      expect.objectContaining({ kind: 'pays', where: 'empire', to: 'culture', amount: 4, count: 'allPostCities' }),
    ]);
    expect(orderDef('caravanseraiCities' as OrderId).effects).toEqual([
      { kind: 'rule', rule: 'buildsEverywhere', building: 'caravanserai' },
    ]);
  });
});

describe('Commerce batch T1: the cards that pay something new', () => {
  it('The Carters’ Guild speeds buildings in a town a domestic trade route reaches, and nothing else', () => {
    const state = bareState(16, 10);
    const home = town(state, 2, 5, 4);
    const market = town(state, 9, 5, 4);
    const quiet = town(state, 13, 2, 4);
    slot(state, 0, 'theCartersGuild');
    const named = (city: City, item: { kind: 'building' | 'unit'; id: string }) =>
      productionModifiers(state, city, item as never).filter((line) => line.source.includes("The Carters' Guild"));
    expect(named(market, { kind: 'building', id: 'granary' })).toEqual([]);
    send(state, home, market);
    expect(named(market, { kind: 'building', id: 'granary' }).map((line) => line.percent)).toEqual([25]);
    // Buildings only, and only the town the route reaches.
    expect(named(market, { kind: 'unit', id: 'warrior' })).toEqual([]);
    expect(named(home, { kind: 'building', id: 'granary' })).toEqual([]);
    expect(named(quiet, { kind: 'building', id: 'granary' })).toEqual([]);
    // A route from another empire does not count: the route must be your own.
    const foreign = foundCityAt(state, 1, at(state, 13, 8));
    send(state, foreign, quiet);
    expect(named(quiet, { kind: 'building', id: 'granary' })).toEqual([]);
  });

  it('keeps the purchase count when a city changes owners and shows the capped percentage', () => {
    const state = bareState(16, 10);
    const city = town(state, 3, 5, 4);
    const other = town(state, 11, 5, 4);
    const player = playerById(state, 0)!;
    player.gold = 10000;
    const card = 'boughtAndPaidFor' as OrderId;
    purchaseItemAt(state, player, city, { kind: 'building', id: 'granary' }, 'gold');
    player.faithPool = 10000;
    player.legacies.push({ id: 'alKhwarizmi', age: 4 });
    bumpRevision(state);
    purchaseItemAt(state, player, city, { kind: 'building', id: 'library' }, 'faith');
    addBuilding(state, city, 'shrine');
    slot(state, 0, card);
    for (const owned of [city, other]) {
      expect(townPercent(state, owned, card, 'production')).toBe(4);
      expect(townPercent(state, owned, card, 'culture')).toBe(4);
    }
    city.ownerId = 1;
    bumpRevision(state);
    expect(scalerFace(state, 0, card)?.figure).toBe('+4%');
    expect(townPercent(state, other, card, 'production')).toBe(4);
    player.buildingsBoughtWithGold = 18;
    bumpRevision(state);
    expect(scalerFace(state, 0, card)?.figure).toBe('+30%');
    expect(townPercent(state, other, card, 'culture')).toBe(30);
  });

  it('Money at Work pays every town +1 science for every 20 gold you make each turn (batch DS4)', () => {
    const { state, one, two } = earning('moneyAtWork');
    const made = goldMade(state);
    expect(made, 'an income of two helpings or more').toBeGreaterThanOrEqual(40);
    const helpings = Math.floor(made / 20);
    expect(townPays(state, one, 'moneyAtWork', 'science')).toBe(helpings);
    expect(townPays(state, two, 'moneyAtWork', 'science')).toBe(helpings);
    expect(townPays(state, one, 'moneyAtWork', 'production')).toBe(0);
    // **The treasury plays no part now**: a full one and an empty one pay the same.
    const player = playerById(state, 0)!;
    player.gold = 99999;
    bumpRevision(state);
    expect(townPays(state, one, 'moneyAtWork', 'science')).toBe(helpings);
    player.gold = 0;
    bumpRevision(state);
    expect(townPays(state, one, 'moneyAtWork', 'science')).toBe(helpings);
    // **The empire's own card lines do not count** (the row's note): The Art
    // Dealers pays the empire as a whole, and the income the card reads stays.
    slot(state, 0, 'theArtDealers');
    expect(goldMade(state)).toBe(made);
    expect(townPays(state, one, 'moneyAtWork', 'science')).toBe(helpings);
    // A town that makes more gold raises every town's science. Its forty more
    // citizens would stand the empire forty points under zero, where the slope
    // takes three quarters of the gold (the ruling of 2026-11-25), so the
    // happiness is evened again as `earning` evens it.
    one.population = 85;
    bumpRevision(state);
    evenMeter(state, 0, 'happiness');
    expect(goldMade(state)).toBeGreaterThan(made);
    expect(townPays(state, two, 'moneyAtWork', 'science')).toBe(Math.floor(goldMade(state) / 20));
  });

  it('The Nest Egg pays the capital +1 culture for every 4 gold you make each turn, and no other town (batch DS4)', () => {
    const { state, one, two } = earning('theNestEgg');
    const made = goldMade(state);
    expect(made).toBeGreaterThanOrEqual(40);
    expect(townPays(state, one, 'theNestEgg', 'culture')).toBe(Math.floor(made / 4));
    expect(townPays(state, two, 'theNestEgg', 'culture')).toBe(0);
    // No cap, and no treasury in the reading.
    const player = playerById(state, 0)!;
    player.gold = 0;
    bumpRevision(state);
    expect(townPays(state, one, 'theNestEgg', 'culture')).toBe(Math.floor(made / 4));
    expect(orderDef('theNestEgg' as OrderId).effects).toEqual([
      expect.objectContaining({ where: 'capital', basis: 'count', count: 'empireYield', voice: 'gold', per: 4 }),
    ]);
    expect((orderDef('theNestEgg' as OrderId).effects[0] as { max?: number }).max).toBeUndefined();
  });

  it('The Customs Houses pays the two yields on the improvement', () => {
    expect(orderDef('theCustomsHouses' as OrderId).commission?.reward).toEqual([{ lasting: [{
      kind: 'pays', where: 'hex', on: { test: 'improvement', improvement: 'customsHouse' }, science: 6, culture: 6,
    }] }]);
  });
});

describe('Commerce batch T1: the commissions', () => {
  it('Corner the Market leaves +2 happiness for each different luxury, and no gold or merchant', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const player = playerById(state, 0)!;
    const luxuries = RESOURCE_IDS.filter(
      (id) => resourceDef(id).kind === 'luxury' && improvementForResource(id) !== null,
    ).slice(0, 2);
    expect(luxuries).toHaveLength(2);
    const hexes = ring(state, city);
    // Two copies of the first luxury and one of the second.
    const placed: [Tile, string][] = [
      [hexes[0]!, luxuries[0]!],
      [hexes[1]!, luxuries[0]!],
      [hexes[2]!, luxuries[1]!],
    ];
    for (const [tile, luxury] of placed) {
      const reveal = resourceDef(luxury as never).requiresTech;
      if (reveal && !player.techsResearched.includes(reveal)) player.techsResearched.push(reveal);
      tile.resource = luxury as never;
      raiseImprovement(tile, improvementForResource(luxury as never)!, state.turn);
    }
    bumpRevision(state);
    expect(resourceCopies(state, 0, luxuries[0]!)).toBe(2);
    expect(resourceCopies(state, 0, luxuries[1]!)).toBe(1);
    // The goal is unchanged: four copies of one luxury.
    expect(orderDef('cornerTheMarket' as OrderId).commission!.goals).toEqual([
      { kind: 'reached', figure: 'luxuryCopies', count: 3 },
    ]);
    slot(state, 0, 'cornerTheMarket');
    const before = happinessOf(state, 0);
    const gold = player.gold;
    withGoals('cornerTheMarket', [{ kind: 'reached', figure: 'luxuryCopies', count: 2 }], () => {
      expect(runCommissions(state)).toHaveLength(1);
    });
    bumpRevision(state);
    expect(commissionFulfilledTurn(player.statecraft, 'cornerTheMarket' as OrderId)).toBe(state.turn);
    expect(seated(state, 'cornerTheMarket')).toBe(false);
    // One luxury is held twice: +2 happiness, for the rest of the game.
    expect(happinessOf(state, 0)).toBe(before + 4);
    expect(player.gold).toBe(gold);
    expect(player.greatPersonOffer).toBeUndefined();
    const words = describeCard('cornerTheMarket' as OrderId).map((clause) => stripRefs(clause.text));
    expect(words[1]).toBe(
      'Goal: hold 3 copies of one luxury, counting copies you receive in deals. ' +
        'Reward: +2 happiness per unique luxury',
    );
  });

  it('The Strongroom asks for 1,500 gold, at Tier III and uncommon', () => {
    const def = orderDef('theStrongroom' as OrderId);
    expect([def.band, def.rarity]).toEqual([3, 'uncommon']);
    const state = bareState();
    town(state, 5, 5, 3);
    slot(state, 0, 'theStrongroom');
    const player = playerById(state, 0)!;
    player.gold = 1499;
    expect(runCommissions(state)).toEqual([]);
    player.gold = 1500;
    expect(runCommissions(state).map((report) => report.card)).toEqual(['theStrongroom']);
  });
});

describe('Commerce batch T1: tiers, retirements and moves', () => {
  it('moves six Commerce cards to their new tiers, and Established Routes asks for twenty turns', () => {
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) moved
    // Provisioning Contracts on to Tier I, and retired Established Routes. The
    // retired row keeps its tier and its effect for saves.
    expect(orderDef('establishedRoutes' as OrderId).retired).toBe(true);
    const bands: Record<string, number> = {
      provisioningContracts: 1,
      theCartersGuild: 2,
      theFactorsHouses: 2,
      theCommonRoad: 2,
      theSpiceExchange: 2,
      establishedRoutes: 3,
      theScholarsRoads: 3,
      theStrongroom: 3,
    };
    for (const [id, band] of Object.entries(bands)) expect(orderDef(id as OrderId).band, id).toBe(band);
    expect(orderDef('establishedRoutes' as OrderId).effects[0]).toMatchObject({ where: 'route', standingTurns: 20 });
  });

  it('gives the three deferred rows their new text, tier and rarity, and deals them once built', () => {
    // Commerce batch T3 built The Return Leg, and batch T5 built Export
    // Guilds and The Treaty Ports. Each keeps the tier, rarity and text T1
    // gave it, and is dealt.
    expect([orderDef('theReturnLeg' as OrderId).band, orderDef('theReturnLeg' as OrderId).rarity]).toEqual([
      3,
      'rare',
    ]);
    expect(orderIsDealt('theReturnLeg' as OrderId)).toBe(true);
    const rows: Record<string, [number, string]> = {
      exportGuilds: [1, 'uncommon'],
      theTreatyPorts: [2, 'uncommon'],
    };
    for (const [id, [band, rarity]] of Object.entries(rows)) {
      const def = orderDef(id as OrderId);
      expect([def.band, def.rarity], id).toEqual([band, rarity]);
      expect(def.deferred, id).toBeUndefined();
      expect(def.effects.length, id).toBeGreaterThan(0);
      expect(orderIsDealt(id as OrderId), id).toBe(true);
      // Player prose with no figure in it (rule 7).
      expect(def.note ?? '', id).not.toMatch(/[0-9]/);
    }
    expect(orderDef('exportGuilds' as OrderId).text).toContain('lend to another empire in a deal');
    expect(orderDef('theTreatyPorts' as OrderId).text).toContain('each empire you trade with');
    expect(orderDef('theReturnLeg' as OrderId).text).toContain('everything they pay their destination');
  });

  it('retires the eleven rows the themes pass cut, with no type, and deals none of them', () => {
    const cut = [
      'coastalEstates',
      'boughtSwords',
      'frontierInvestment',
      'oreCaravans',
      'ventureRoutes',
      'theCaravanseraiNetwork',
      'patronsAbroad',
      'theMerchantDynasties',
      'theConsulate',
      'thePostRiders',
      'theEmbargo',
    ] as OrderId[];
    const pool = ordersForDecks(['commerce']);
    for (const id of cut) {
      expect(DECK_FILE_ORDERS.commerce, id).toContain(id);
      expect(orderDef(id).retired, id).toBe(true);
      expect(orderDef(id).type, id).toBeUndefined();
      expect(orderIsDealt(id), id).toBe(false);
      expect(pool, id).not.toContain(id);
    }
    // A save that holds one keeps it with its effects (reading 39).
    expect(orderDef('ventureRoutes' as OrderId).effects.length).toBeGreaterThan(0);
  });

  it('moves four rows to the shared file, with their ids, texts and tiers, and deals each to both decks', () => {
    const moved: Record<string, [string, string, number]> = {
      theMerchantShrines: ['devotion', 'civic', 0],
      theWaqf: ['devotion', 'civic', 2],
      theSilkRoadMonks: ['devotion', 'civic', 2],
      theBrokersRedraw: ['magisterial', 'wildcard', 2],
    };
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired The
    // Waqf. Its row stays in the shared file under its id, with no type, and
    // neither deck is dealt it.
    const retired = ['theWaqf', 'theSilkRoadMonks'];
    for (const [id, [partner, type, band]] of Object.entries(moved)) {
      const def = orderDef(id as OrderId);
      const isRetired = retired.includes(id);
      expect(DECK_FILE_ORDERS.common, id).toContain(id);
      expect(DECK_FILE_ORDERS.commerce, id).not.toContain(id);
      expect(def.decks, id).toEqual(['commerce', partner]);
      expect(def.type, id).toBe(isRetired ? undefined : type);
      expect(def.band, id).toBe(band);
      expect(def.retired === true, id).toBe(isRetired);
      expect(orderIsDealt(id as OrderId), id).toBe(!isRetired);
      expect(ordersForDecks(['commerce']).includes(id as OrderId), id).toBe(!isRetired);
      expect(ordersForDecks([partner as never]).includes(id as OrderId), id).toBe(!isRetired);
    }
  });

  it('moves the shared route cards to Tier II and The Exchange of Discoveries to Tier I, and types four shared rows', () => {
    const bands: Record<string, number> = {
      commonTheEscortedRoads: 2,
      pilgrimMarkets: 2,
      theGrainExchange: 2,
      travellingPlayers: 2,
      theExchangeOfDiscoveries: 1,
    };
    for (const [id, band] of Object.entries(bands)) expect(orderDef(id as OrderId).band, id).toBe(band);
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired The
    // Grain Exchange, Travelling Players and The Cosmopolitan Court. They keep
    // their tiers and lose their types, as every retired row does.
    for (const id of ['theGrainExchange', 'travellingPlayers', 'theCosmopolitanCourt']) {
      expect(orderDef(id as OrderId).retired, id).toBe(true);
      expect(orderDef(id as OrderId).type, id).toBeUndefined();
    }
    const types: Record<string, string> = {
      pilgrimMarkets: 'civic',
      commonTheTithe: 'economic',
    };
    for (const [id, type] of Object.entries(types)) expect(orderDef(id as OrderId).type, id).toBe(type);
    // Travelling Players kept its built text until the Magisterial pass
    // (reading 38). Magisterial batch MG4 gave it that pass's text (the
    // Magisterial triage's reading 46).
    expect(orderDef('travellingPlayers' as OrderId).text).toBe(
      'Foreign routes from a town with a Monument gain +2 culture for each different deck among your seated cards.',
    );
  });
});

/** What one card's lines pay on one hex, as seat 0 sees it. */
function hexPays(state: GameState, tile: Tile, card: string): { food: number; production: number } {
  const name = orderDef(card as OrderId).name;
  const total = { food: 0, production: 0 };
  for (const line of explainTileYield(tile, yieldContextFor(state, 0))) {
    if (!line.source.includes(name)) continue;
    total.food += line.food;
    total.production += line.production;
  }
  return total;
}

/** Shows a luxury on a hex to seat 0, and raises the work that opens it. */
function improvedLuxury(state: GameState, tile: Tile, luxury: string): void {
  const player = playerById(state, 0)!;
  const reveal = resourceDef(luxury as never).requiresTech;
  if (reveal && !player.techsResearched.includes(reveal)) player.techsResearched.push(reveal);
  tile.resource = luxury as never;
  raiseImprovement(tile, improvementForResource(luxury as never)!, state.turn);
  bumpRevision(state);
}

describe('Commerce batch T2: the town and capital cards', () => {
  it('Market Day pays the capital +1 gold for every citizen, and no other town', () => {
    const state = bareState(16, 10);
    const capital = town(state, 3, 5, 6);
    const other = town(state, 11, 5, 4);
    slot(state, 0, 'marketDay');
    expect(townPays(state, capital, 'marketDay', 'gold')).toBe(6);
    expect(townPays(state, other, 'marketDay', 'gold')).toBe(0);
    capital.population = 9;
    bumpRevision(state);
    expect(townPays(state, capital, 'marketDay', 'gold')).toBe(9);
  });

  it('The Grain Banks grants 15 gold when a town with a Granary grows', () => {
    const state = bareState(16, 10);
    const granary = town(state, 3, 5, 3);
    const bare = town(state, 11, 5, 3);
    addBuilding(state, granary, 'granary');
    slot(state, 0, 'theGrainBanks');
    const grants = (city: City) => windfallPayout(state, 0, 'growth', 0, 0, { townId: city.id }).grants;
    expect(grants(granary)).toContainEqual(expect.objectContaining({card: 'theGrainBanks', yield: 'gold', amount: 15}));
    expect(grants(bare)).toEqual([]);
  });

  it('The Market Halls pays +1 food and +1 production for every three citizens in a town with a Market', () => {
    const state = bareState(16, 10);
    const market = town(state, 3, 5, 8);
    const bare = town(state, 11, 5, 8);
    addBuilding(state, market, 'market');
    slot(state, 0, 'theMarketHalls');
    // Eight citizens are two helpings: the division floors.
    expect(townPays(state, market, 'theMarketHalls', 'food')).toBe(2);
    expect(townPays(state, market, 'theMarketHalls', 'production')).toBe(2);
    expect(townPays(state, bare, 'theMarketHalls', 'food')).toBe(0);
    expect(townPays(state, bare, 'theMarketHalls', 'production')).toBe(0);
    market.population = 9;
    bumpRevision(state);
    expect(townPays(state, market, 'theMarketHalls', 'food')).toBe(3);
  });

  it('The Emporia pays +1 food and +1 production on an improved luxury hex, and on no other hex', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const luxury = RESOURCE_IDS.find(
      (id) => resourceDef(id).kind === 'luxury' && improvementForResource(id) !== null,
    )!;
    expect(luxury).toBeDefined();
    const hexes = ring(state, city);
    const [improved, wild, farm] = [hexes[0]!, hexes[1]!, hexes[2]!];
    improvedLuxury(state, improved, luxury);
    // The same luxury with nothing built on it.
    wild.resource = luxury as never;
    // A farm with no luxury under it.
    raiseImprovement(farm, 'farm', state.turn);
    bumpRevision(state);
    slot(state, 0, 'theEmporia');
    expect(hexPays(state, improved, 'theEmporia')).toEqual({ food: 1, production: 1 });
    expect(hexPays(state, wild, 'theEmporia')).toEqual({ food: 0, production: 0 });
    expect(hexPays(state, farm, 'theEmporia')).toEqual({ food: 0, production: 0 });
  });
});

describe('Commerce batch T2: the percentages on a count', () => {
  it('Names in Stone pays +1% science and culture for every 200 gold spent, at most +30%', () => {
    const state = bareState(16, 10);
    const one = town(state, 3, 5, 3);
    const two = town(state, 11, 5, 3);
    slot(state, 0, 'namesInStone');
    const player = playerById(state, 0)!;
    player.goldSpent = 199;
    bumpRevision(state);
    expect(townPercent(state, one, 'namesInStone', 'science')).toBe(0);
    player.goldSpent = 1000;
    bumpRevision(state);
    for (const city of [one, two]) {
      expect(townPercent(state, city, 'namesInStone', 'science')).toBe(5);
      expect(townPercent(state, city, 'namesInStone', 'culture')).toBe(5);
      expect(townPercent(state, city, 'namesInStone', 'production')).toBe(0);
    }
    player.goldSpent = 100000;
    bumpRevision(state);
    expect(townPercent(state, one, 'namesInStone', 'science')).toBe(30);
    expect(townPercent(state, one, 'namesInStone', 'culture')).toBe(30);
    // City-stage lines (reading 30).
    for (const line of explainCardPercentYields(state, one).filter((l) => l.card === 'namesInStone')) {
      expect(line.stage).toBe('city');
    }
  });

  it('Bills of Exchange pays +1% production for every 10 gold you make each turn, at most +30% (batch DS4)', () => {
    const { state, one, two } = earning('billsOfExchange');
    const made = goldMade(state);
    expect(made).toBeGreaterThanOrEqual(40);
    const percent = Math.min(30, Math.floor(made / 10));
    expect(townPercent(state, one, 'billsOfExchange', 'production')).toBe(percent);
    expect(townPercent(state, two, 'billsOfExchange', 'production')).toBe(percent);
    expect(townPercent(state, one, 'billsOfExchange', 'gold')).toBe(0);
    // The treasury plays no part now.
    playerById(state, 0)!.gold = 99999;
    bumpRevision(state);
    expect(townPercent(state, one, 'billsOfExchange', 'production')).toBe(percent);
    // An income of three hundred gold and more reaches the cap. The happiness
    // is evened again for the town's new citizens, as above.
    one.population = 400;
    bumpRevision(state);
    evenMeter(state, 0, 'happiness');
    expect(goldMade(state)).toBeGreaterThanOrEqual(300);
    expect(townPercent(state, one, 'billsOfExchange', 'production')).toBe(30);
    for (const line of explainCardPercentYields(state, two).filter((l) => l.card === 'billsOfExchange')) {
      expect(line.stage).toBe('city');
    }
  });

  it('The Hanse counts your towns that hold your established trading post, foreign towns left out', () => {
    const state = bareState(24, 10);
    const capital = town(state, 3, 5, 3);
    const second = town(state, 9, 5, 3);
    const young = town(state, 15, 5, 3);
    const foreign = foundCityAt(state, 1, at(state, 21, 5));
    slot(state, 0, 'theHanse');
    expect(townPercent(state, capital, 'theHanse', 'production')).toBe(0);
    state.turn = 60;
    const ripe = state.turn - postTermTurns();
    capital.posts = [{ by: 0, since: ripe }];
    second.posts = [{ by: 0, since: ripe }];
    // A post opened this turn is not established yet.
    young.posts = [{ by: 0, since: state.turn }];
    // Your post in another empire's town is not one of your towns.
    foreign.posts = [{ by: 0, since: ripe }];
    bumpRevision(state);
    // Two towns: +6% in every town, the young one included.
    for (const city of [capital, second, young]) {
      expect(townPercent(state, city, 'theHanse', 'production')).toBe(6);
      expect(townPercent(state, city, 'theHanse', 'culture')).toBe(6);
    }
    expect(townPercent(state, capital, 'theHanse', 'gold')).toBe(0);
    // "At most +30%" is ten helpings.
    for (const effect of orderDef('theHanse' as OrderId).effects) {
      expect(effect).toMatchObject({ count: 'citiesAdmitted', admits: { test: 'holdsPost' }, percent: 3, max: 10 });
    }
  });
});

describe('Commerce batch T2: the route cards', () => {
  it('The Grain Barges pays the destination of a domestic route +1 food and +1 production for every four citizens of its origin', () => {
    const state = bareState(24, 10);
    const from = town(state, 3, 5, 9);
    const to = town(state, 9, 5, 2);
    const foreign = foundCityAt(state, 1, at(state, 18, 5));
    slot(state, 0, 'theGrainBarges');
    const named = (lines: ReturnType<typeof explainRouteYieldBetween>) =>
      foldRouteYield(lines.filter((line) => line.source.includes('The Grain Barges')));
    // Nine citizens at the origin give three payments.
    const paid = named(explainRouteYieldBetween(state, from, to));
    expect([paid.food, paid.production]).toEqual([3, 3]);
    // The count is the origin's: the small town sends less.
    const back = named(explainRouteYieldBetween(state, to, from));
    expect([back.food, back.production]).toEqual([0, 0]);
    // A foreign route pays nothing from this card.
    const abroad = named(explainRouteSenderYieldBetween(state, from, foreign));
    expect([abroad.food, abroad.production]).toEqual([0, 0]);
  });

  it('Retired Merchant Scholars keeps its effect for existing chairs and pays foreign routes +2 science for each Academy in the origin city', () => {
    const def = orderDef('merchantScholars' as OrderId);
    expect([def.band, def.rarity, def.type]).toEqual([3, 'uncommon', undefined]);
    expect(def.decks).toEqual(['commerce', 'scientific']);
    expect(DECK_FILE_ORDERS.common).toContain('merchantScholars');
    expect(orderIsDealt('merchantScholars' as OrderId)).toBe(false);
    const state = bareState(24, 10);
    const from = town(state, 3, 5, 4);
    const home = town(state, 9, 5, 4);
    const foreign = foundCityAt(state, 1, at(state, 18, 5));
    slot(state, 0, 'merchantScholars');
    const named = (lines: ReturnType<typeof explainRouteSenderYieldBetween>) =>
      foldRouteYield(lines.filter((line) => line.source.includes('Merchant Scholars'))).science;
    // A Library no longer pays anything.
    addBuilding(state, from, 'library');
    bumpRevision(state);
    expect(named(explainRouteSenderYieldBetween(state, from, foreign))).toBe(0);
    for (const tile of ring(state, from).slice(0, 2)) raiseImprovement(tile, 'academy', state.turn);
    bumpRevision(state);
    expect(named(explainRouteSenderYieldBetween(state, from, foreign))).toBe(4);
    // A domestic route pays nothing from this card.
    expect(named(explainRouteYieldBetween(state, from, home))).toBe(0);
    // The count is the origin's: Academies at the far end buy nothing.
    expect(named(explainRouteSenderYieldBetween(state, home, foreign))).toBe(0);
  });
});

/**
 * The cards written for the small playtest set (`data/smallSet.json`).
 * The full game does not deal them, so the deck sheets and their tests do not
 * cover them. This file checks that each row is well formed, that the
 * describers and the evaluator read each one without an error on a played
 * board, and that a few of them pay what their text says.
 */
import { describe, expect, it } from 'vitest';

import { foundCityAt, ownedTiles, refreshCityDerived, tileContextAt } from '../../src/sim/cities';
import { improvementGroundError } from '../../src/sim/improvements';
import { routeWalk } from '../../src/sim/routes';
import { explainRouteOwnerYieldBetween, explainRouteYieldBetween, foldRouteYield } from '../../src/sim/routeYields';
import { commissionFigure, commissionProgress } from '../../src/sim/commissions';
import { explainPurchaseCost, purchaseItemAt } from '../../src/sim/purchase';
import { startRouteAt } from '../../src/sim/trade';
import { caravanTypeId } from '../../src/sim/unitData';
import { applyCommand } from '../../src/sim/commands';
import { claimDiscoveryAt } from '../../src/sim/discoveries';
import { type Tile, getTileAt, raiseImprovement, tileIndex } from '../../src/sim/map';
import { beliefPool, pantheonSlots, poolSlotsFor, religionBeliefPool } from '../../src/sim/religion';
import { BELIEF_IDS, FOLLOWER_BELIEF_IDS, SMALL_SET_BELIEF_IDS, beliefDef } from '../../src/sim/religionData';
import { type City, type GameState, type Religion, addBuilding, bumpRevision, citiesOf, createUnit, playerById } from '../../src/sim/state';
import { cardRouteYieldLines, describeCard, liveEffects, payDuePayments, explainCardCityYields, explainCardPercentYields, stripRefs } from '../../src/sim/statecraft';
import { DECK_IDS, ORDER_IDS, type OrderId, SMALL_SET_ORDER_IDS, isOrderId, orderDef } from '../../src/sim/statecraftData';
import { foldEmpireRates } from '../../src/sim/yields/empire';
import { explainTileYield, foldTile, yieldContextFor } from '../../src/sim/yields/hex';
import { foldCity } from '../../src/sim/yields/town';
import { at, bareState } from './improvementHelpers';
import { game as startedGame } from './statecraftHelpers';
import { recordedGame } from './recordedGameHelpers';

function slot(state: GameState, playerId: number, id: OrderId): void {
  const sc = playerById(state, playerId)!.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  if (!orderDef(id).commission) sc.slots.push({ card: id, sealedUntil: state.turn });
  bumpRevision(state);
}

function town(state: GameState, col: number, row: number, population: number): City {
  const city = foundCityAt(state, 0, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

function ring(state: GameState, city: City): Tile[] {
  return ownedTiles(state, city).filter((tile) => !(tile.col === city.col && tile.row === city.row));
}

function townPays(state: GameState, city: City, card: string, voice: 'food' | 'production' | 'gold' | 'science' | 'culture'): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

function townPercent(state: GameState, city: City, card: string, voice: string): number {
  return explainCardPercentYields(state, city)
    .filter((line) => line.card === card && line.yield === voice)
    .reduce((sum, line) => sum + line.percent, 0);
}

function hexPays(state: GameState, tile: Tile, card: OrderId): { food: number; production: number; gold: number; science: number } {
  const name = orderDef(card).name;
  const total = { food: 0, production: 0, gold: 0, science: 0 };
  for (const line of explainTileYield(tile, yieldContextFor(state, 0))) {
    if (!line.source.includes(name)) continue;
    total.food += line.food;
    total.production += line.production;
    total.gold += line.gold;
    total.science += line.science ?? 0;
  }
  return total;
}

describe('the small set file', () => {
  it('holds well-formed rows, apart from the live table', () => {
    expect(SMALL_SET_ORDER_IDS.length).toBeGreaterThan(40);
    const live = new Set<string>(ORDER_IDS);
    for (const id of SMALL_SET_ORDER_IDS) {
      const def = orderDef(id);
      expect(live.has(id), id).toBe(false);
      expect(isOrderId(id), id).toBe(true);
      expect(def.small, id).toBe(true);
      expect(def.retired, id).not.toBe(true);
      expect(def.name.length, id).toBeGreaterThan(0);
      expect(def.text?.length ?? 0, id).toBeGreaterThan(0);
      expect(def.text, id).not.toContain('—');
      expect([0, 1, 2, 3, 4, 5], id).toContain(def.band);
      expect(['common', 'uncommon', 'rare'], id).toContain(def.rarity);
      for (const deck of def.decks) expect(DECK_IDS, id).toContain(deck);
      if (def.replaces !== undefined) {
        expect(live.has(def.replaces), id).toBe(true);
        expect(orderDef(def.replaces as OrderId).small, `${id} replaces a row still marked small`).not.toBe(true);
      }
      // A commission, a charter or an on-draft card may carry no standing effect.
      const actsOnce = def.commission !== undefined || def.charter !== undefined || def.onDraft !== undefined;
      if (!actsOnce) expect(def.effects.length, id).toBeGreaterThan(0);
    }
  });

  it('gives every card words from the describers', () => {
    for (const id of SMALL_SET_ORDER_IDS) {
      const words = describeCard(id).map((line) => stripRefs(line.text)).join(' ');
      expect(words.length, id).toBeGreaterThan(0);
      expect(words, id).not.toContain('undefined');
      expect(words, id).not.toContain('NaN');
    }
  });

  it('folds a played board with each card seated, without an error', () => {
    for (const id of SMALL_SET_ORDER_IDS) {
      const { state } = recordedGame('cache-duel', 28);
      slot(state, 0, id);
      for (const city of citiesOf(state, 0)) {
        refreshCityDerived(state, city);
        const yields = foldCity(state, city);
        for (const value of Object.values(yields)) expect(Number.isFinite(value), id).toBe(true);
        for (const tile of ownedTiles(state, city)) explainTileYield(tile, yieldContextFor(state, 0));
      }
      foldEmpireRates(state, 0);
    }
  });
});

describe('small set cards pay what they say', () => {
  it('The Census pays a town +1 gold and +1 culture for every four citizens', () => {
    const state = bareState();
    const city = town(state, 5, 5, 9);
    slot(state, 0, 'theCensus');
    expect(townPays(state, city, 'theCensus', 'gold')).toBe(2);
    expect(townPays(state, city, 'theCensus', 'culture')).toBe(2);
  });

  it('The Great Foundry doubles a mine, and leaves a farm alone', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const [mine, farm] = ring(state, city);
    raiseImprovement(mine!, 'mine', state.turn);
    raiseImprovement(farm!, 'farm', state.turn);
    bumpRevision(state);
    const before = explainTileYield(mine!, yieldContextFor(state, 0)).reduce((sum, line) => sum + line.production, 0);
    slot(state, 0, 'theGreatFoundry');
    const after = explainTileYield(mine!, yieldContextFor(state, 0)).reduce((sum, line) => sum + line.production, 0);
    expect(before).toBeGreaterThan(0);
    expect(after).toBe(before * 2);
    expect(hexPays(state, farm!, 'theGreatFoundry')).toEqual({ food: 0, production: 0, gold: 0, science: 0 });
  });

  it('The Guild Halls pays for each category of building a town holds', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    slot(state, 0, 'theGuildHalls');
    const none = townPays(state, city, 'theGuildHalls', 'production');
    addBuilding(state, city, 'market');
    addBuilding(state, city, 'library');
    refreshCityDerived(state, city);
    bumpRevision(state);
    expect(townPays(state, city, 'theGuildHalls', 'production') - none).toBe(4);
    expect(townPays(state, city, 'theGuildHalls', 'culture') - none).toBe(4);
  });

  it('The Rialto pays +25% gold only in a town with three gold buildings', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    slot(state, 0, 'theRialto');
    addBuilding(state, city, 'market');
    refreshCityDerived(state, city);
    bumpRevision(state);
    expect(townPercent(state, city, 'theRialto', 'gold')).toBe(0);
  });

  it('The Harvest Festivals pays nothing on a farm while the town keeps no rite', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const [farm] = ring(state, city);
    raiseImprovement(farm!, 'farm', state.turn);
    bumpRevision(state);
    slot(state, 0, 'theHarvestFestivals');
    expect(hexPays(state, farm!, 'theHarvestFestivals').food).toBe(0);
  });
});

describe('the rule cards of the small set', () => {
  it('The Arte di Calimala counts each gold building twice for a card', () => {
    const state = bareState();
    const city = town(state, 5, 5, 10);
    addBuilding(state, city, 'market');
    refreshCityDerived(state, city);
    slot(state, 0, 'theClothTowns');
    expect(townPays(state, city, 'theClothTowns', 'gold')).toBe(3);
    slot(state, 0, 'theArteDiCalimala');
    expect(townPays(state, city, 'theClothTowns', 'gold')).toBe(6);
  });

  it('The Temple Banks counts a Shrine as a gold building, and doubles with The Arte di Calimala', () => {
    const state = bareState();
    const city = town(state, 5, 5, 10);
    addBuilding(state, city, 'market');
    addBuilding(state, city, 'shrine');
    refreshCityDerived(state, city);
    slot(state, 0, 'theClothTowns');
    slot(state, 0, 'theTempleBanks');
    expect(townPays(state, city, 'theClothTowns', 'gold')).toBe(6);
    slot(state, 0, 'theArteDiCalimala');
    expect(townPays(state, city, 'theClothTowns', 'gold')).toBe(12);
  });

  it('The Military Treatises counts a Barracks as a science building', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    addBuilding(state, city, 'barracks');
    refreshCityDerived(state, city);
    slot(state, 0, 'theGuildHalls');
    const before = townPays(state, city, 'theGuildHalls', 'production');
    slot(state, 0, 'theMilitaryTreatises');
    expect(townPays(state, city, 'theGuildHalls', 'production') - before).toBe(2);
  });

  it('The Gold Florin doubles what a treasury card reads', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    playerById(state, 0)!.gold = 80;
    slot(state, 0, 'smallTheNestEgg');
    expect(townPays(state, city, 'smallTheNestEgg', 'culture')).toBe(2);
    slot(state, 0, 'theGoldFlorin');
    expect(townPays(state, city, 'smallTheNestEgg', 'culture')).toBe(4);
  });

  it('The Twice-Told Charter reads the lasting reward of a fulfilled commission twice', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    addBuilding(state, city, 'market');
    refreshCityDerived(state, city);
    const sc = playerById(state, 0)!.statecraft;
    sc.orders.push('commissionTheHanseTowns');
    sc.commissionsFulfilled = [...(sc.commissionsFulfilled ?? []), { card: 'commissionTheHanseTowns', turn: state.turn }];
    bumpRevision(state);
    expect(townPays(state, city, 'commissionTheHanseTowns', 'culture')).toBe(2);
    slot(state, 0, 'theTwiceToldCharter');
    expect(townPays(state, city, 'commissionTheHanseTowns', 'culture')).toBe(4);
  });
});

describe('the Devotion cards of the small set', () => {
  it('The Roadside Altars pays faith and gold when a discovery is claimed', () => {
    const g = startedGame(37);
    const player = g.state.players[0]!;
    slot(g.state, 0, 'theRoadsideAltars');
    const unit = g.state.units.find((u) => u.ownerId === 0)!;
    const tile = getTileAt(g.state.map, unit.col, unit.row)!;
    tile.discovery = 'ruins';
    const offer = claimDiscoveryAt(g.state, unit, tile)!;
    expect(offer.options.length).toBeGreaterThan(0);
    const before = { faith: player.faithPool, gold: player.gold };
    const result = applyCommand(g.state, { type: 'chooseDiscovery', playerId: 0, optionIndex: 0 });
    expect(result.ok).toBe(true);
    expect(player.faithPool - before.faith).toBeGreaterThanOrEqual(15);
    expect(player.gold - before.gold).toBeGreaterThanOrEqual(15);
  });
});

describe('the beliefs of the small set', () => {
  const religion = (): Religion => ({ id: 'r0' as never, founderId: 0, name: 'Test', pantheon: [], follower: [], enhancer: [], foundedTurn: 1 });

  it('a small-decks game deals each small-set god in place of the live god it replaces', () => {
    const state = bareState();
    const player = playerById(state, 0)!;
    expect(beliefPool(state, player)).toContain('sacredFire');
    expect(beliefPool(state, player).some((id) => SMALL_SET_BELIEF_IDS.includes(id))).toBe(false);

    state.smallDecks = true;
    const dealt = beliefPool(state, player);
    expect(dealt).toContain('smallSacredFire');
    expect(dealt).not.toContain('sacredFire');
    // A god with no small-set row is still dealt. Herd Gods is the one god the
    // small set removes, because Lady of the Hunt pays pastures there.
    expect(dealt).toContain('keeperOfTheHearth');
    expect(dealt).toContain('desertFathers');
    expect(dealt).not.toContain('herdGods');
    expect(dealt).toHaveLength(BELIEF_IDS.filter((id) => beliefDef(id).retired !== true).length - 1);
  });

  it('a small-decks game deals each small-set follower belief in place of the live one', () => {
    expect(religionBeliefPool(religion(), 'follower')).toContain('warriorMonks');
    const dealt = religionBeliefPool(religion(), 'follower', true);
    expect(dealt).toContain('smallWarriorMonks');
    expect(dealt).not.toContain('warriorMonks');
    expect(dealt).toHaveLength(FOLLOWER_BELIEF_IDS.filter((id) => beliefDef(id).retired !== true).length);
  });

  it('no two beliefs dealt in a small-decks game share a name', () => {
    const state = bareState();
    state.smallDecks = true;
    const dealt = [...beliefPool(state, playerById(state, 0)!), ...religionBeliefPool(religion(), 'follower', true)];
    const names = dealt.map((id) => beliefDef(id).name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('The Lectisternium, once met, lets its holder keep one more god', () => {
    const state = bareState();
    const before = pantheonSlots(state, 0);
    const sc = playerById(state, 0)!.statecraft;
    sc.orders.push('commissionTheLectisternium');
    bumpRevision(state);
    expect(pantheonSlots(state, 0)).toBe(before);
    sc.commissionsFulfilled = [...(sc.commissionsFulfilled ?? []), { card: 'commissionTheLectisternium', turn: state.turn }];
    bumpRevision(state);
    expect(pantheonSlots(state, 0)).toBe(before + 1);
  });

  it('The Synod, once met, lets its founder hold one more follower belief', () => {
    const state = bareState();
    const faith = religion();
    const before = poolSlotsFor(state, faith, 'follower');
    const sc = playerById(state, 0)!.statecraft;
    sc.orders.push('commissionTheSynod');
    sc.commissionsFulfilled = [...(sc.commissionsFulfilled ?? []), { card: 'commissionTheSynod', turn: state.turn }];
    bumpRevision(state);
    expect(poolSlotsFor(state, faith, 'follower')).toBe(before + 1);
    expect(poolSlotsFor(state, faith, 'enhancer')).toBe(poolSlotsFor(bareState(), faith, 'enhancer'));
  });
});

describe('the trade route cards and flat cards of 2026-12-14', () => {
  /** What a card adds to the lines of one list of route yields. */
  function routeAdds(lines: readonly { card?: string; food: number; production: number; gold: number; science: number; culture: number }[], card: OrderId) {
    const total = { food: 0, production: 0, gold: 0, science: 0, culture: 0 };
    for (const line of lines) {
      if (line.card !== card) continue;
      total.food += line.food;
      total.production += line.production;
      total.gold += line.gold;
      total.science += line.science;
      total.culture += line.culture;
    }
    return total;
  }

  function routeWorld(): { state: GameState; from: City; to: City } {
    const state = bareState(24, 9);
    const from = town(state, 3, 4, 6);
    const to = town(state, 10, 4, 6);
    return { state, from, to };
  }

  it('The Monsoon Fleets pays a sea route and not a land route', () => {
    const { state, from, to } = routeWorld();
    slot(state, 0, 'theMonsoonFleets');
    expect(routeAdds(cardRouteYieldLines(state, from, to, undefined, 'sea'), 'theMonsoonFleets')).toMatchObject({ gold: 3, science: 3 });
    expect(routeAdds(cardRouteYieldLines(state, from, to, undefined, 'land'), 'theMonsoonFleets')).toMatchObject({ gold: 0, science: 0 });
  });

  it('The Salt Road pays the origin, and only in the origin reading', () => {
    const { state, from, to } = routeWorld();
    slot(state, 0, 'theSaltRoad');
    expect(routeAdds(cardRouteYieldLines(state, from, to, undefined, 'land', 'origin'), 'theSaltRoad')).toMatchObject({ food: 3, production: 2 });
    expect(routeAdds(cardRouteYieldLines(state, from, to, undefined, 'land'), 'theSaltRoad')).toMatchObject({ food: 0, production: 0 });
  });

  it('The Merchants\' Inns pays only a route to a town that holds your trading post', () => {
    const { state, from, to } = routeWorld();
    slot(state, 0, 'theMerchantsInns');
    expect(routeAdds(cardRouteYieldLines(state, from, to, undefined, 'land'), 'theMerchantsInns').gold).toBe(0);
    to.posts = [{ by: 0, since: state.turn - 100 }];
    bumpRevision(state);
    expect(routeAdds(cardRouteYieldLines(state, from, to, undefined, 'land'), 'theMerchantsInns').gold).toBe(3);
    expect(routeAdds(cardRouteYieldLines(state, from, to, undefined, 'land', 'origin'), 'theMerchantsInns').production).toBe(3);
  });

  it('a route records the hexes its caravan walks, both towns included', () => {
    const { state, from, to } = routeWorld();
    const cart = createUnit(state, 0, caravanTypeId()!, from.col, from.row);
    startRouteAt(state, cart, from, to, 'land');
    const hexes = cart.trade!.hexes!;
    expect(hexes[0]).toBe(tileIndex(state.map, from.col, from.row));
    expect(hexes).toContain(tileIndex(state.map, to.col, to.row));
    expect(hexes.length).toBeGreaterThanOrEqual(8);
    expect(routeWalk(state, from, to)).toEqual(hexes);
    // A pair with no caravan is read as its two towns.
    expect(routeWalk(state, to, from)).toEqual([tileIndex(state.map, to.col, to.row), tileIndex(state.map, from.col, from.row)]);
  });

  it('The Caravan Guards pays +3 gold for each garrisoned town the route passes, the ends included', () => {
    const { state, from, to } = routeWorld();
    const middle = town(state, 6, 4, 4);
    const lone = town(state, 18, 4, 4);
    slot(state, 0, 'theCaravanGuards' as OrderId);
    const via = [3, 4, 5, 6, 7, 8, 9, 10].map((col) => tileIndex(state.map, col, 4));
    const gold = (path?: number[]) => routeAdds(cardRouteYieldLines(state, from, to, undefined, 'land', undefined, path), 'theCaravanGuards').gold;
    expect(gold(via)).toBe(0);
    createUnit(state, 0, 'warrior', from.col, from.row);
    createUnit(state, 0, 'warrior', middle.col, middle.row);
    // A garrison in a town off the road pays nothing.
    createUnit(state, 0, 'warrior', lone.col, lone.row);
    bumpRevision(state);
    expect(gold(via)).toBe(6);
    createUnit(state, 0, 'warrior', to.col, to.row);
    bumpRevision(state);
    expect(gold(via)).toBe(9);
    // With no path in hand the two ends still count.
    expect(gold()).toBe(6);
  });

  it('a Waystation needs a road, and a route that passes it gains the yields of its hex', () => {
    const { state, from, to } = routeWorld();
    slot(state, 0, 'theWaystations' as OrderId);
    const tile = at(state, 4, 4);
    expect(improvementGroundError(state, 0, tile, 'waystation')).toMatch(/needs a road/);
    tile.road = 0;
    expect(improvementGroundError(state, 0, tile, 'waystation')).toBeNull();
    raiseImprovement(tile, 'waystation', state.turn);
    refreshCityDerived(state, from);
    bumpRevision(state);
    const hex = foldTile(tile, tileContextAt(state, 0, tile));
    expect(hex).toMatchObject({ gold: 2, science: 1, culture: 1 });
    const via = [3, 4, 5, 6, 7, 8, 9, 10].map((col) => tileIndex(state.map, col, 4));
    const stops = (path?: number[]) => explainRouteYieldBetween(state, from, to, 'land', undefined, path).filter((line) => line.source.endsWith('Waystation'));
    expect(stops(via)).toHaveLength(1);
    expect(stops(via)[0]).toMatchObject({ food: hex.food, production: hex.production, gold: hex.gold, science: hex.science, culture: hex.culture });
    // A route that does not pass the hex gains nothing from it.
    expect(stops([tileIndex(state.map, 3, 4), tileIndex(state.map, 10, 4)])).toHaveLength(0);
  });

  it('the flat town cards pay the towns their texts name', () => {
    const state = bareState(24, 9);
    const city = town(state, 3, 4, 9);
    slot(state, 0, 'theTaxRolls');
    slot(state, 0, 'theCopyists');
    expect(townPays(state, city, 'theTaxRolls', 'gold')).toBe(3);
    expect(townPays(state, city, 'theCopyists', 'culture')).toBe(0);
    addBuilding(state, city, 'library');
    bumpRevision(state);
    expect(townPays(state, city, 'theCopyists', 'culture')).toBe(3);
  });

  it('the percentage cards moved to tier 3, the cut cards left the set, and two took a flat number', () => {
    for (const id of ['smallTheVeteransRoll', 'smallTheSettledFaith', 'smallTheSummerPalace', 'theFairDays', 'smallTheBuildersLodge'] as OrderId[]) {
      expect(orderDef(id).band, id).toBe(3);
      expect(orderDef(id).small, id).toBe(true);
    }
    for (const id of ['spearWonLand', 'theBookOfLife', 'theRollOfScholars', 'theRoyalAnnals', 'theFestivalCalendar', 'theSettledFaith'] as OrderId[]) {
      expect(orderDef(id).small, id).not.toBe(true);
    }
    expect(orderDef('theBloomeryTowns').band).toBe(2);
    expect(JSON.stringify(orderDef('theBloomeryTowns').effects)).not.toContain('percent');
    expect(JSON.stringify(orderDef('smallTheBuildingProgramme' as OrderId).commission)).not.toContain('percent');
    // No card of tiers 0 to 2 in the small set adds a percentage to yields.
    const early = [...ORDER_IDS, ...SMALL_SET_ORDER_IDS].filter((id) => orderDef(id).small === true && orderDef(id).band <= 2);
    const percent = early.filter((id) => JSON.stringify([orderDef(id).effects, orderDef(id).commission ?? null]).includes('"percentYields"'));
    expect(percent).toEqual([]);
  });
});

/**
 * The user's notes on the Commerce cards (the Deck Workbench, 2026-12-15 and
 * 2026-12-16, `docs/flags.md`).
 */
describe('the Commerce notes of 2026-12-16', () => {
  it('the cut cards left the set', () => {
    for (const id of ['landSpeculation', 'marketGardens', 'theEndowment', 'civicReceipts', 'theCountryFair', 'theArtDealers', 'theIncenseRoad', 'theTempleHerds'] as OrderId[]) {
      expect(orderDef(id).small, id).not.toBe(true);
    }
    for (const id of ['smallTheCapitulations', 'smallTheCommonRoad', 'smallTheMerchantShrines', 'theArteDelCambio', 'theBastides', 'theCowrieMoney', 'thePitVillages']) {
      expect(isOrderId(id), id).toBe(false);
    }
  });

  it('The Builders\' Lodge doubles The Cloth Towns', () => {
    const state = bareState();
    const city = town(state, 5, 5, 10);
    addBuilding(state, city, 'market');
    refreshCityDerived(state, city);
    slot(state, 0, 'theClothTowns' as OrderId);
    const alone = foldCity(state, city);
    expect(townPays(state, city, 'theClothTowns', 'gold')).toBe(3);
    expect(townPays(state, city, 'theClothTowns', 'production')).toBe(3);
    slot(state, 0, 'smallTheBuildersLodge' as OrderId);
    refreshCityDerived(state, city);
    const doubled = foldCity(state, city);
    // The Lodge adds the card's +3 again, before the town's own percentages.
    expect(doubled.gold - alone.gold).toBeGreaterThan(2);
    expect(doubled.gold - alone.gold).toBeLessThan(4);
    expect(doubled.production - alone.production).toBeGreaterThan(2);
    expect(doubled.production - alone.production).toBeLessThan(4);
  });

  it('Civic Receipts is a tier 3 card that pays science and culture on a bought building', () => {
    const def = orderDef('smallCivicReceipts' as OrderId);
    expect(def.band).toBe(3);
    expect(def.effects).toHaveLength(4);
    expect(JSON.stringify(def.effects)).toContain('0.15');
  });

  it('The Art Dealers counts Economic cards only', () => {
    const state = bareState();
    town(state, 5, 5, 4);
    slot(state, 0, 'smallTheArtDealers' as OrderId);
    const one = foldEmpireRates(state, 0).goldPerTurn ?? 0;
    const civic = [...ORDER_IDS, ...SMALL_SET_ORDER_IDS].find((id) => orderDef(id).type === 'civic' && orderDef(id).effects.length === 1 && orderDef(id).effects[0]!.kind === 'rule')!;
    slot(state, 0, civic);
    expect(foldEmpireRates(state, 0).goldPerTurn ?? 0).toBe(one);
  });

  it('The Country Fair, The Emporia and The Temple Herds pay the hexes their texts name', () => {
    const fair = orderDef('smallTheCountryFair' as OrderId).effects[0]!;
    expect(fair).toMatchObject({ kind: 'pays', where: 'hex', food: 1, production: 1 });
    const emporia = orderDef('smallTheEmporia' as OrderId).effects[0]!;
    expect(emporia).toMatchObject({ kind: 'pays', where: 'hex', food: 1, gold: 1, on: { test: 'hasResource' } });
    expect(JSON.stringify(orderDef('smallTheTempleHerds' as OrderId).effects)).not.toContain('max');
  });

  it('The Patrons\' Ledger is a commission, and its renown rule is live once it is met', () => {
    const def = orderDef('smallThePatronsLedger' as OrderId);
    expect(def.commission?.goals).toEqual([{ kind: 'counted', occasion: 'goldSpent', count: 1500 }]);
    expect(orderDef('thePatronsLedger' as OrderId).small).not.toBe(true);
    const state = bareState();
    town(state, 5, 5, 4);
    const sc = playerById(state, 0)!.statecraft;
    sc.orders.push('smallThePatronsLedger' as OrderId);
    bumpRevision(state);
    const rider = () => liveEffects(state, 0).filter((row) => row.card === 'smallThePatronsLedger' && row.effect.kind === 'windfallRider');
    expect(rider()).toHaveLength(0);
    sc.commissionsFulfilled = [...(sc.commissionsFulfilled ?? []), { card: 'smallThePatronsLedger' as OrderId, turn: state.turn }];
    bumpRevision(state);
    expect(rider()).toHaveLength(1);
  });

  it('The Ten Thousand stamps bought military units with +2 strength and the Veteran rank', () => {
    const def = orderDef('smallTheTenThousand' as OrderId);
    expect(def.decks).toEqual(['dominion', 'commerce']);
    expect(def.effects).toEqual(['gold', 'faith'].map((bought) => ({ kind: 'unitStamp', rank: 'veteran', strength: 2, bought, class: { category: 'military' } })));
  });

  it('The Champagne Fairs counts every yield the running trade routes pay', () => {
    const state = bareState(24, 9);
    const from = town(state, 3, 4, 6);
    const to = town(state, 10, 4, 6);
    addBuilding(state, from, 'market');
    addBuilding(state, from, 'library');
    expect(commissionFigure(state, 0, 'routeYieldTotal')).toBe(0);
    const cart = createUnit(state, 0, caravanTypeId()!, from.col, from.row);
    startRouteAt(state, cart, from, to, 'land');
    bumpRevision(state);
    const bag = foldRouteYield(explainRouteOwnerYieldBetween(state, from, to, 'land', 0));
    const total = bag.food + bag.production + bag.gold + bag.science + bag.culture + bag.faith;
    expect(total).toBeGreaterThan(0);
    expect(commissionFigure(state, 0, 'routeYieldTotal')).toBe(total);
    const def = orderDef('commissionTheChampagneFairs' as OrderId);
    expect(def.commission?.goals).toEqual([{ kind: 'reached', figure: 'routeYieldTotal', count: 80 }]);
    expect(def.commission?.reward).toEqual([{ lasting: [{ kind: 'routeRider', extra: 3 }] }]);
  });

  it('The Civic Benefactors counts gold spent on buildings, and then pays for each bought building', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const player = playerById(state, 0)!;
    const card = 'commissionTheCivicBenefactors' as OrderId;
    player.statecraft.orders.push(card);
    bumpRevision(state);
    player.gold = 10000;
    const item = { kind: 'building', id: 'granary' } as const;
    const price = explainPurchaseCost(state, 0, city.id, item, 'gold')!.total;
    purchaseItemAt(state, player, city, item, 'gold');
    expect(commissionProgress(state, 0, card)[0]!.have).toBe(price);
    // A building that was built, not bought, does not count.
    addBuilding(state, city, 'monument');
    refreshCityDerived(state, city);
    expect(townPays(state, city, card, 'food')).toBe(0);
    player.statecraft.commissionsFulfilled = [...(player.statecraft.commissionsFulfilled ?? []), { card, turn: state.turn }];
    bumpRevision(state);
    expect(townPays(state, city, card, 'food')).toBe(1);
    expect(townPays(state, city, card, 'production')).toBe(1);
  });

  it('applies the workbench notes of 2026-12-16, late night', () => {
    // Four cards left the small set.
    for (const id of ['theFoundersSchools', 'theFoundingFurrow', 'theHearthFire'] as OrderId[]) {
      expect(orderDef(id).small, id).not.toBe(true);
    }
    expect(isOrderId('theOikists')).toBe(false);
    // The Seed Grain gives hexes, and its old row is replaced.
    const seed = orderDef('smallTheSeedGrain' as OrderId);
    expect(seed.replaces).toBe('theSeedGrain');
    expect(seed.effects).toEqual([{ kind: 'foundingRider', claims: 3 }]);
    // The Republic of Letters is shared with Commerce.
    expect(orderDef('theRepublicOfLetters' as OrderId).decks).toEqual(['scientific', 'commerce']);
  });

  it('The Seed Grain gives a new town three more hexes than it would have', () => {
    const plain = bareState();
    const base = ownedTiles(plain, town(plain, 5, 5, 1)).length;
    const state = bareState();
    slot(state, 0, 'smallTheSeedGrain' as OrderId);
    expect(ownedTiles(state, town(state, 5, 5, 1)).length).toBe(base + 3);
  });

  it('The Livery Halls pays +2 culture for each gold building in a town', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    slot(state, 0, 'theLiveryHalls' as OrderId);
    expect(townPays(state, city, 'theLiveryHalls', 'culture')).toBe(0);
    addBuilding(state, city, 'market');
    refreshCityDerived(state, city);
    expect(townPays(state, city, 'theLiveryHalls', 'culture')).toBe(2);
  });

  it('The Bills of Exchange returns 30% of the gold paid five turns later, and The Double Entry doubles it', () => {
    for (const doubled of [false, true]) {
      const state = bareState();
      const city = town(state, 5, 5, 4);
      const player = playerById(state, 0)!;
      slot(state, 0, 'theBillsOfExchange' as OrderId);
      if (doubled) slot(state, 0, 'theDoubleEntry');
      player.gold = 10000;
      const item = { kind: 'building', id: 'granary' } as const;
      const price = explainPurchaseCost(state, 0, city.id, item, 'gold')!.total;
      purchaseItemAt(state, player, city, item, 'gold');
      expect(player.gold).toBe(10000 - price);
      const due = player.duePayments!;
      expect(due).toHaveLength(1);
      expect(due[0]).toMatchObject({ turn: state.turn + 5, yield: 'gold' });
      expect(due[0]!.amount).toBeCloseTo(price * 0.3 * (doubled ? 2 : 1), 5);
      state.turn += 4;
      payDuePayments(state);
      expect(player.duePayments).toHaveLength(1);
      state.turn += 1;
      const before = player.gold;
      payDuePayments(state);
      expect(player.duePayments).toBeUndefined();
      expect(player.gold - before).toBeCloseTo(due[0]!.amount, 5);
    }
  });
});

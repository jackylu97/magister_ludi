/**
 * **The Tier IV build, group 6** (`docs/plans/tier-four-build-2026-12-27.md`):
 * The Estates General (two cards from one hand), The Commendams (faith pays for
 * what gold pays for) and The House of Salomon (three wonders of its own). The
 * last block checks what the owner is told about the gifts of group 4.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { orderDecision, reformDecision, scoreCard } from '../../src/ai/council';
import { scoreEffects } from '../../src/ai/value';
import {
  buildingProductionCost, foundCityAt, projectCost, purchasableTiles, realiseItem, refreshCityDerived,
} from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import type { Command } from '../../src/sim/commands';
import { declareWarAt } from '../../src/sim/diplomacy';
import { explainGreatWorkContribution, foldGreatWorkContribution } from '../../src/sim/greatWork';
import { greatPersonOfferPrice, greatPersonPurchaseError } from '../../src/sim/greatPeople';
import { raiseImprovement } from '../../src/sim/map';
import { explainPurchaseCost, purchaseError, routePrice } from '../../src/sim/purchase';
import { settleReroll } from '../../src/sim/religion';
import {
  type City, type GameState, type Player, addBuilding, bumpRevision, playerById,
} from '../../src/sim/state';
import { describeCard, reformError, stripRefs } from '../../src/sim/statecraft';
import { drawOrderOffer } from '../../src/sim/statecraft/draft';
import { payWindfallGrants, runPeriodicBoons, windfallPayout } from '../../src/sim/statecraft/evaluator';
import { type DoctrineId, type OrderId, doctrineDef } from '../../src/sim/statecraftData';
import { buildError, explainResearchPurchase, isUnlocked } from '../../src/sim/tech';
import { buildingTechAge, techDef } from '../../src/sim/techData';
import { writeEstablishedPost } from '../../src/sim/trade';
import { explainCity, foldCity } from '../../src/sim/yields/town';
import { at, bareState } from './improvementHelpers';

const seat = (state: GameState, id = 0): Player => playerById(state, id)!;

function hold(state: GameState, id: string, owner = 0): void {
  seat(state, owner).statecraft.doctrines.push(id as DoctrineId);
  bumpRevision(state);
}

/** A flag rule live on this seat, by a timed effect, for a rule no dealt card carries here. */
function rule(state: GameState, id: string, more: object = {}, owner = 0): void {
  (seat(state, owner).timed ??= []).push({
    card: 'theCommendams', effect: { kind: 'rule', rule: id, ...more }, expiresTurn: state.turn + 50,
  } as never);
  bumpRevision(state);
}

function town(state: GameState, col: number, row: number, population = 4, owner = 0): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

function quiet(width = 30): GameState {
  const state = bareState(width, 12);
  state.wars = [];
  return state;
}

/** Sends a command, and checks that a refusal changes nothing. */
function refused(state: GameState, command: Command): string {
  const before = JSON.stringify(state);
  const result = applyCommand(state, command);
  expect(result.ok).toBe(false);
  expect(JSON.stringify(state)).toBe(before);
  return result.ok ? '' : result.error;
}

function accepted(state: GameState, command: Command): void {
  const result = applyCommand(state, command);
  expect(result.ok ? '' : result.error).toBe('');
}

const words = (id: string): string => describeCard(id as never).map((clause) => stripRefs(clause.text)).join(' · ');

describe('The Estates General', () => {
  function hand(options?: string[], price?: number): GameState {
    const state = quiet();
    town(state, 5, 5, 6);
    hold(state, 'theEstatesGeneral');
    const player = seat(state);
    const sc = player.statecraft;
    sc.tier = 1;
    sc.pendingOrder = drawOrderOffer(state, player);
    if (options !== undefined) sc.pendingOrder.options = options as OrderId[];
    if (price !== undefined) sc.pendingOrder.price = price;
    expect(sc.pendingOrder.options.length).toBeGreaterThan(0);
    return state;
  }

  it('keeps the hand open for a second, different card, and then closes it', () => {
    const state = hand(undefined, 40);
    const sc = seat(state).statecraft;
    const [first, second] = sc.pendingOrder!.options;
    const picks = sc.tierPicks;
    const culture = seat(state).culturePool;
    accepted(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 });
    expect(sc.orders).toContain(first);
    expect(sc.pendingOrder?.options).not.toContain(first);
    expect(sc.pendingOrder).toMatchObject({ picksLeft: 1, price: 40 });
    accepted(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 });
    expect(sc.orders).toContain(second);
    expect(sc.pendingOrder).toBeUndefined();
    // One hand is paid for once, and the price of the next one does not move here.
    expect(sc.tierPicks).toBe(picks);
    expect(seat(state).culturePool).toBe(culture);
  });

  it('takes one card without the Doctrine', () => {
    const state = hand();
    seat(state).statecraft.doctrines = [];
    bumpRevision(state);
    accepted(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 });
    expect(seat(state).statecraft.pendingOrder).toBeUndefined();
  });

  it('closes a hand with no card left', () => {
    const state = hand();
    const sc = seat(state).statecraft;
    sc.pendingOrder!.options = sc.pendingOrder!.options.slice(0, 1);
    accepted(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 });
    expect(sc.pendingOrder).toBeUndefined();
  });

  it('lets the player leave after the first card only', () => {
    const state = hand();
    const pass: Command = { type: 'passOrderHand', playerId: 0 };
    expect(refused(state, pass)).toContain('Take a card');
    accepted(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 });
    const held = seat(state).statecraft.orders.length;
    accepted(state, pass);
    expect(seat(state).statecraft.pendingOrder).toBeUndefined();
    expect(seat(state).statecraft.orders).toHaveLength(held);
    expect(refused(state, pass)).toContain('no Order hand');
  });

  it('sells no deck upgrade for a hand that gave a card, and keeps the count through a reroll', () => {
    const state = hand();
    seat(state).techsResearched.push('alchemy' as never);
    bumpRevision(state);
    expect(reformError(state, 0)).toBeNull();
    accepted(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 });
    expect(refused(state, { type: 'reform', playerId: 0 })).toContain('already taken a card');
    const taken = seat(state).statecraft.orders.slice(-1)[0]!;
    seat(state).faithPool = 10_000;
    settleReroll(state, seat(state), 'faith');
    expect(seat(state).statecraft.pendingOrder?.picksLeft).toBe(1);
    expect(seat(state).statecraft.pendingOrder?.options).not.toContain(taken);
  });

  it('pays the grant of both cards', () => {
    // A melee and a ranged unit from the first card, a caravan from the second.
    const state = hand(['smallTheSwordOfState', 'smallTheFirstCaravan']);
    const count = (): number => state.units.filter((unit) => unit.ownerId === 0).length;
    const before = count();
    accepted(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 });
    expect(count()).toBe(before + 2);
    accepted(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 });
    expect(count()).toBe(before + 3);
  });

  it('makes a bot pick twice in one turn, and prices the Doctrine', () => {
    const state = hand();
    const player = seat(state);
    const ctx = () => valueContext(state, player);
    for (let pick = 0; pick < 2; pick++) {
      const decision = orderDecision(state, player, ctx);
      expect(decision.command.type).toBe('chooseOrder');
      accepted(state, decision.command);
      if (pick === 0) expect(reformDecision(state, player)).toBeNull();
    }
    expect(player.statecraft.pendingOrder).toBeUndefined();
    player.statecraft.doctrines = [];
    bumpRevision(state);
    expect(scoreEffects(doctrineDef('theEstatesGeneral' as DoctrineId).effects, ctx())).toBeGreaterThan(0);
  });
});

describe('The Commendams', () => {
  function rich(card = true): { state: GameState; city: City; other: City } {
    const state = quiet();
    const city = town(state, 5, 5, 6);
    const other = town(state, 9, 5, 4);
    const player = seat(state);
    player.gold = 5_000;
    player.faithPool = 5_000;
    if (card) hold(state, 'theCommendams');
    return { state, city, other };
  }
  const spent = (state: GameState): number[] => {
    const player = seat(state);
    return [player.gold, player.faithPool, player.goldSpent, player.faithSpent];
  };

  it('buys a unit and a building for faith at the usual rate', () => {
    const { state, city } = rich();
    const item = { kind: 'building', id: 'granary' } as const;
    const price = explainPurchaseCost(state, 0, city.id, item, 'faith')!.total;
    const before = spent(state);
    accepted(state, { type: 'purchaseItem', playerId: 0, cityId: city.id, item, currency: 'faith' });
    expect(city.buildings).toContain('granary');
    expect(spent(state)).toEqual([before[0], before[1]! - price, before[2], before[3]! + price]);
    expect(seat(state).buildingsBoughtWithFaith).toBe(1);
    expect(seat(state).buildingsBoughtWithGold ?? 0).toBe(0);
    accepted(state, { type: 'purchaseItem', playerId: 0, cityId: city.id, item: { kind: 'unit', id: 'warrior' }, currency: 'faith' });
    const plain = rich(false);
    expect(refused(plain.state, { type: 'purchaseItem', playerId: 0, cityId: plain.city.id, item, currency: 'faith' })).toContain('gold');
  });

  it('buys a hex for faith at the gold price', () => {
    const { state, city } = rich();
    const [offer] = purchasableTiles(state, city, 'faith');
    const { col, row } = offer!;
    const before = spent(state);
    accepted(state, { type: 'purchaseTile', playerId: 0, cityId: city.id, col, row, currency: 'faith' } as never);
    expect(seat(state).gold).toBe(before[0]);
    expect(seat(state).faithPool).toBeLessThan(before[1]!);
  });

  it('hires a trade route with either bank, and an old command still means gold', () => {
    const { state, city, other } = rich();
    const command = { type: 'buyRoute', playerId: 0, fromCityId: city.id, toCityId: other.id } as const;
    addBuilding(state, city, 'market');
    seat(state).techsResearched.push('currency' as never);
    bumpRevision(state);
    const price = routePrice(state, 0, city.id, 'faith');
    expect(price).toBe(routePrice(state, 0, city.id));
    let before = spent(state);
    accepted(state, { ...command, currency: 'faith' });
    expect(spent(state)).toEqual([before[0], before[1]! - price, before[2], before[3]! + price]);
    const twin = rich();
    addBuilding(twin.state, twin.city, 'market');
    bumpRevision(twin.state);
    before = spent(twin.state);
    accepted(twin.state, { ...command, fromCityId: twin.city.id, toCityId: twin.other.id });
    expect(seat(twin.state).gold).toBeLessThan(before[0]!);
    expect(seat(twin.state).faithPool).toBe(before[1]);
    const plain = rich(false);
    addBuilding(plain.state, plain.city, 'market');
    bumpRevision(plain.state);
    expect(refused(plain.state, { ...command, fromCityId: plain.city.id, toCityId: plain.other.id, currency: 'faith' })).toContain('not faith');
    expect(refused(plain.state, { ...command, fromCityId: plain.city.id, toCityId: plain.other.id, currency: 'culture' as never })).toContain('gold');
  });

  it('buys a wonder only while a card sells wonders for gold', () => {
    const { state, city } = rich();
    const item = { kind: 'building', id: 'pyramids' } as const;
    expect(purchaseError(state, 0, city.id, item, 'faith')).toContain('must be built');
    rule(state, 'goldBuysWonders');
    expect(purchaseError(state, 0, city.id, item, 'faith')).toBe(purchaseError(state, 0, city.id, item, 'gold'));
    expect(explainPurchaseCost(state, 0, city.id, item, 'faith')).not.toBeNull();
  });

  it('buys a city project only while a card sells it for gold, at the gold figure', () => {
    const { state, city } = rich();
    const item = { kind: 'project', id: 'festival' } as never;
    expect(purchaseError(state, 0, city.id, item, 'faith')).toContain('for sale');
    rule(state, 'goldBuysProject', { project: 'festival' });
    const gold = explainPurchaseCost(state, 0, city.id, item, 'gold')!.total;
    expect(gold).toBeGreaterThan(projectCost(state, 0, 'festival' as never));
    expect(explainPurchaseCost(state, 0, city.id, item, 'faith')!.total).toBe(gold);
    if (purchaseError(state, 0, city.id, item, 'gold') === null) {
      const before = spent(state);
      accepted(state, { type: 'purchaseItem', playerId: 0, cityId: city.id, item, currency: 'faith' });
      expect(seat(state).faithSpent).toBe(before[3]! + gold);
      expect(seat(state).goldSpent).toBe(before[2]);
    }
  });

  it('buys research only while a card sells it for gold', () => {
    const { state } = rich();
    const player = seat(state);
    player.techsResearched = player.techsResearched.filter((id) => id !== 'alchemy');
    player.researching = 'alchemy' as never;
    const command: Command = { type: 'buyResearch', playerId: 0, currency: 'faith' };
    player.sciencePool = 0;
    player.faithPool = 100_000;
    expect(refused(state, command)).toContain('no card');
    rule(state, 'goldBuysResearch', { value: 1 });
    const price = explainResearchPurchase(state, player)!;
    const gold = player.gold;
    accepted(state, command);
    expect(player.gold).toBe(gold);
    expect(player.faithSpent).toBe(price.gold);
    expect(player.techsResearched).toContain('alchemy');
  });

  it('calls a great person for faith only while a card sells the call for gold', () => {
    const { state } = rich();
    const player = seat(state);
    player.faithPool = 100_000;
    expect(greatPersonPurchaseError(state, 0, 'gold', 'faith')).not.toBeNull();
    rule(state, 'buyGreatPersonWithGold');
    player.techsResearched.push('epicPoetry' as never);
    bumpRevision(state);
    const price = greatPersonOfferPrice(state, 0, 'gold', 'faith');
    expect(price).toBe(greatPersonOfferPrice(state, 0, 'gold'));
    accepted(state, { type: 'purchaseGreatPersonOffer', playerId: 0, buys: 'gold', currency: 'faith' });
    expect(player.greatPersonOffer).toBeDefined();
    expect(player.faithSpent).toBeGreaterThanOrEqual(price);
    expect(player.goldSpent).toBe(0);
  });

  it('puts what faith can now buy in the bot book, and prices the Doctrine', () => {
    const { state } = rich();
    const ctx = valueContext(state, seat(state));
    expect(ctx.wants.faith.some((want) => want.buy?.item.kind === 'building')).toBe(true);
    expect(ctx.wants.faith.some((want) => want.ground !== undefined || want.route !== undefined)).toBe(true);
    const plain = rich(false);
    const poor = valueContext(plain.state, seat(plain.state));
    expect(poor.wants.faith.some((want) => want.buy?.item.kind === 'building')).toBe(false);
    expect(Number.isFinite(scoreCard(seat(plain.state), 'theCommendams' as never, poor))).toBe(true);
    expect(scoreCard(seat(plain.state), 'theCommendams' as never, poor)).toBeGreaterThan(0);
  });
});

describe('The House of Salomon', () => {
  const WONDERS = ['theAthanorOfPrague', 'theGalleryOfInventors', 'theDeepCaves'] as const;

  function house(): { state: GameState; city: City } {
    const state = quiet();
    const city = town(state, 5, 5, 6);
    town(state, 20, 5, 6, 1);
    hold(state, 'theHouseOfSalomon');
    return { state, city };
  }

  it('opens three wonders to a holder that knows Scholarship, and to nobody else', () => {
    const { state, city } = house();
    const rival = state.cities.find((other) => other.ownerId === 1)!;
    for (const id of WONDERS) {
      for (const player of state.players) if (!player.techsResearched.includes('education')) player.techsResearched.push('education');
      bumpRevision(state);
      expect(buildError(state, 0, 'building', id, city), id).toBeNull();
      expect(isUnlocked(state, 1, 'building', id, rival), id).toBe(false);
      expect(buildError(state, 1, 'building', id, rival), id).toContain('The House of Salomon');
      expect(buildingTechAge(id)).toBe(4);
      expect(techDef('education').unlocks.buildings).not.toContain(id);
      expect(buildingProductionCost(id, state, 0)).toBe(buildingProductionCost('houseOfWisdom', state, 0));
    }
    seat(state).techsResearched = seat(state).techsResearched.filter((id) => id !== 'education');
    bumpRevision(state);
    expect(buildError(state, 0, 'building', 'theDeepCaves', city)).toContain('Scholarship');
  });

  it('gives each wonder to the first empire that finishes it', () => {
    const { state, city } = house();
    const rival = state.cities.find((other) => other.ownerId === 1)!;
    hold(state, 'theHouseOfSalomon', 1);
    for (const player of state.players) if (!player.techsResearched.includes('education')) player.techsResearched.push('education');
    bumpRevision(state);
    expect(buildError(state, 1, 'building', 'theDeepCaves', rival)).toBeNull();
    realiseItem(state, city, { kind: 'building', id: 'theDeepCaves' });
    expect(buildError(state, 1, 'building', 'theDeepCaves', rival)).not.toBeNull();
  });

  it('doubles the Great Work points one city makes from science, and gives a bead', () => {
    const { state, city } = house();
    for (const player of state.players) if (!player.techsResearched.includes('alchemy')) player.techsResearched.push('alchemy');
    const yields = { food: 0, production: 40, gold: 0, science: 40, culture: 40, faith: 0 };
    const points = (choice: string): number => foldGreatWorkContribution(explainGreatWorkContribution(
      state, city, yields as never, { kind: 'project', id: 'greatWork', workYield: choice } as never));
    const plain = points('science');
    expect(plain).toBeGreaterThan(0);
    const beads = seat(state).beads.length;
    expect(points('culture')).toBe(plain);
    realiseItem(state, city, { kind: 'building', id: 'theAthanorOfPrague' });
    expect(seat(state).beads.filter((bead) => bead.id === 'beadAthanorOfPrague')).toHaveLength(1);
    expect(seat(state).beads).toHaveLength(beads + 1);
    // A bead may raise the points of every yield, so the Athanor is what is over it.
    expect(points('science') - points('culture')).toBe(40);
  });

  it('pays 300 culture for each great scholar gained, once', () => {
    const { state, city } = house();
    const player = seat(state);
    player.greatPeopleByFamily = { scholar: 3, artist: 2 } as never;
    player.statecraft.upgrading = true;
    player.culturePool = -100_000;
    bumpRevision(state);
    const done = realiseItem(state, city, { kind: 'building', id: 'theGalleryOfInventors' });
    expect(player.culturePool).toBe(-100_000 + 900);
    expect(done.grants).toContainEqual({ grant: 'windfall', name: '900 culture', done: true });
  });

  it('pays gold for the science of the worked Academies of its city', () => {
    const { state, city } = house();
    const cells = city.workedTiles.slice(0, 2);
    for (const cell of cells) {
      raiseImprovement(at(state, cell.col, cell.row), 'academy' as never, state.turn);
    }
    city.lockedTiles = cells.map((cell) => ({ ...cell }));
    bumpRevision(state);
    refreshCityDerived(state, city);
    const worked = city.workedTiles.filter((cell) => at(state, cell.col, cell.row).improvement === 'academy').length;
    expect(worked).toBeGreaterThan(0);
    const before = foldCity(state, city);
    addBuilding(state, city, 'theDeepCaves');
    bumpRevision(state);
    const line = explainCity(state, city).lines.find((entry) => entry.source.includes('The Deep Caves') && entry.gold > 0);
    expect(line, 'one line of the town').toBeDefined();
    expect(line!.gold % worked).toBe(0);
    expect(foldCity(state, city).gold).toBeGreaterThan(before.gold);
    for (const cell of cells) at(state, cell.col, cell.row).improvement = undefined as never;
    bumpRevision(state);
    expect(explainCity(state, city).lines.some((entry) => entry.source.includes('The Deep Caves') && entry.gold > 0)).toBe(false);
  });

  it('makes a bot want each wonder', () => {
    const { state } = house();
    seat(state).greatPeopleByFamily = { scholar: 2 } as never;
    if (!seat(state).techsResearched.includes('education')) seat(state).techsResearched.push('education');
    bumpRevision(state);
    // A town of the fourth age makes about forty hammers a turn, and this one is new.
    const ctx = { ...valueContext(state, seat(state)), bestProduction: 40 };
    for (const effect of doctrineDef('theHouseOfSalomon' as DoctrineId).effects) {
      expect(scoreEffects([effect], ctx), JSON.stringify(effect)).toBeGreaterThan(0);
    }
  });
});

describe('the gifts of group 4 are told to their owner', () => {
  const news = (state: GameState, id = 0) => seat(state, id).statecraft.cardNews ?? [];

  it('one entry for a building raised in many towns', () => {
    const state = quiet();
    const capital = town(state, 5, 5, 12);
    const others = [town(state, 12, 5, 3), town(state, 19, 5, 3)];
    for (const other of others) writeEstablishedPost(state, other, 0);
    hold(state, 'theInwardRoads');
    bumpRevision(state);
    realiseItem(state, capital, { kind: 'building', id: 'library' }, { fromProduction: true });
    expect(news(state)).toHaveLength(1);
    expect(news(state)[0]).toMatchObject({
      card: 'theInwardRoads', gift: { kind: 'building', building: 'library', townIds: others.map((other) => other.id) },
    });
    expect(news(state, 1)).toEqual([]);
  });

  it('one entry for the levy of The Landsturm', () => {
    const state = quiet();
    town(state, 5, 5, 8);
    town(state, 10, 5, 4);
    hold(state, 'theLandsturm');
    state.turn = 16;
    bumpRevision(state);
    runPeriodicBoons(state);
    expect(news(state)).toHaveLength(1);
    const gift = news(state)[0]!.gift;
    expect(gift.kind === 'units' && gift.units.reduce((sum, row) => sum + row.count, 0)).toBe(2);
    expect(gift.kind === 'units' && gift.townIds).toHaveLength(2);
  });

  it('one entry for the units of The Guarantor Powers, and one for a card taken', () => {
    const state = quiet();
    town(state, 5, 5, 8);
    town(state, 20, 5, 8, 1);
    (seat(state).timed ??= []).push({
      card: 'theGuarantorPowers', expiresTurn: 999,
      effect: { kind: 'windfallRider', occasion: 'declareWar', whenDefending: true, grant: { unit: 'bestMelee', unitCount: 2, toCapital: true } },
    } as never);
    bumpRevision(state);
    declareWarAt(state, 1, 0);
    expect(news(state).map((entry) => [entry.card, entry.gift.kind])).toEqual([['theGuarantorPowers', 'units']]);
    expect(news(state, 1)).toEqual([]);

    const payout = windfallPayout(state, 0, 'capture');
    payout.cards = [{ card: 'theDevshirme' as never, source: 'The Devshirme', order: 'smallTheFirstCaravan' as OrderId }];
    payWindfallGrants(state, seat(state), payout);
    expect(news(state).slice(-1)[0]).toMatchObject({ card: 'theDevshirme', gift: { kind: 'card', order: 'smallTheFirstCaravan' } });
  });
});

describe('the words', () => {
  it('say each card plainly', () => {
    expect(words('theEstatesGeneral')).toContain('two cards from each Order hand');
    expect(words('theCommendams')).toContain('you may buy with faith anything that you may buy with gold');
    for (const name of ['The Athanor of Prague', 'The Gallery of Inventors', 'The Deep Caves']) {
      expect(words('theHouseOfSalomon')).toContain(name);
    }
    expect(words('theHouseOfSalomon')).not.toMatch(/undefined|NaN|\[\[/);
  });
});

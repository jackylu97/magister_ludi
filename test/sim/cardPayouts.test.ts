/**
 * The record of one-time card payouts, the lifetime tally of them, and the
 * tally's reading at each age (`src/sim/cardPayouts.ts`).
 */

import { describe, expect, it } from 'vitest';

import {
  cardPaid,
  explainAgePaid,
  explainCardPaid,
  logCardPayout,
  markAgeTally,
  pruneCardPayouts,
  settleCardPayouts,
} from '../../src/sim/cardPayouts';
import { foundCityAt, refreshCityDerived, settleGrowthWindfall, settleProductionWindfall } from '../../src/sim/cities';
import { explainPurchaseCost, purchaseItemAt } from '../../src/sim/purchase';
import { type City, type GameState, bumpRevision, playerById } from '../../src/sim/state';
import { payDuePayments } from '../../src/sim/statecraft';
import { type OrderId, orderDef } from '../../src/sim/statecraftData';
import { at, bareState } from './improvementHelpers';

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

describe('the record of one-time payouts', () => {
  it('records a payout with its place and adds it to the card’s lifetime row', () => {
    const state = bareState();
    const player = playerById(state, 0)!;
    logCardPayout(state, player, { card: 'theRansoms', yield: 'gold', amount: 28, at: { col: 4, row: 6 } });
    logCardPayout(state, player, { card: 'theRansoms', yield: 'gold', amount: 12 });
    // A payout of nothing is not a payout.
    logCardPayout(state, player, { card: 'theRansoms', yield: 'gold', amount: 0 });
    expect(player.statecraft.payouts).toEqual([
      { seq: 1, turn: state.turn, card: 'theRansoms', yield: 'gold', amount: 28, col: 4, row: 6, fresh: true },
      { seq: 2, turn: state.turn, card: 'theRansoms', yield: 'gold', amount: 12, fresh: true },
    ]);
    expect(cardPaid(player, 'theRansoms')?.gold).toBe(40);
    expect(cardPaid(player, 'theHeralds')).toBeNull();
  });

  it('writes what a settlement finished on the last fresh payout into that bucket', () => {
    const state = bareState();
    const player = playerById(state, 0)!;
    logCardPayout(state, player, { card: 'a', yield: 'production', amount: 10, townId: 1 });
    logCardPayout(state, player, { card: 'b', yield: 'production', amount: 10, townId: 2 });
    logCardPayout(state, player, { card: 'c', yield: 'culture', amount: 10 });
    settleCardPayouts(player, 'production', 2, { kind: 'build', name: 'Granary' });
    const [a, b, c] = player.statecraft.payouts!;
    expect(a!.fresh).toBe(true);
    expect(a!.finished).toBeUndefined();
    expect(b!.fresh).toBeUndefined();
    expect(b!.finished).toEqual({ kind: 'build', name: 'Granary' });
    expect(c!.fresh).toBe(true);
    // A settlement that finished nothing still ends the wait.
    settleCardPayouts(player, 'culture', undefined, null);
    expect(c!.fresh).toBeUndefined();
    expect(c!.finished).toBeUndefined();
    // A payout that is no longer fresh takes nothing from a later settlement.
    settleCardPayouts(player, 'production', 2, { kind: 'build', name: 'Walls' });
    expect(b!.finished).toEqual({ kind: 'build', name: 'Granary' });
  });

  it('drops the payouts of earlier turns once a turn, and keeps the tally', () => {
    const state = bareState();
    const player = playerById(state, 0)!;
    logCardPayout(state, player, { card: 'a', yield: 'faith', amount: 5 });
    state.turn += 1;
    logCardPayout(state, player, { card: 'a', yield: 'faith', amount: 7 });
    pruneCardPayouts(state);
    expect(player.statecraft.payouts).toEqual([{ seq: 2, turn: state.turn, card: 'a', yield: 'faith', amount: 7 }]);
    state.turn += 1;
    pruneCardPayouts(state);
    expect(player.statecraft.payouts).toBeUndefined();
    expect(cardPaid(player, 'a')?.faith).toBe(12);
    // The number of the next payout does not start again.
    logCardPayout(state, player, { card: 'a', yield: 'faith', amount: 1 });
    expect(player.statecraft.payouts![0]!.seq).toBe(3);
  });

  it('adds the yields of each turn and the one-time payouts into one reading', () => {
    const state = bareState();
    const player = playerById(state, 0)!;
    player.statecraft.yieldTallies = [{ card: 'a' as OrderId, paid: { food: 0, production: 0, gold: 30, science: 0, culture: 0, faith: 0 } }];
    logCardPayout(state, player, { card: 'a', yield: 'gold', amount: 12 });
    logCardPayout(state, player, { card: 'b', yield: 'science', amount: 9 });
    expect(explainCardPaid(player).map((row) => [row.card, row.paid.gold, row.paid.science])).toEqual([
      ['a', 42, 0],
      ['b', 0, 9],
    ]);
    // The score's list is not written by a one-time payout.
    expect(player.statecraft.yieldTallies[0]!.paid.gold).toBe(30);
  });

  it('reads what each card paid in one age from the tallies written down at each new age', () => {
    const state = bareState();
    const player = playerById(state, 0)!;
    logCardPayout(state, player, { card: 'a', yield: 'gold', amount: 50 });
    markAgeTally(player, 2);
    logCardPayout(state, player, { card: 'a', yield: 'gold', amount: 5 });
    logCardPayout(state, player, { card: 'b', yield: 'culture', amount: 40 });
    logCardPayout(state, player, { card: 'c', yield: 'faith', amount: 20 });
    markAgeTally(player, 3);
    // A second call for the same age changes nothing.
    logCardPayout(state, player, { card: 'c', yield: 'faith', amount: 100 });
    markAgeTally(player, 3);
    expect(explainAgePaid(player, 1).map((row) => row.card)).toEqual(['a']);
    expect(explainAgePaid(player, 2).map((row) => [row.card, row.paid.gold + row.paid.culture + row.paid.faith])).toEqual([
      ['b', 40],
      ['c', 20],
      ['a', 5],
    ]);
    // The age the empire is in reads up to now.
    expect(explainAgePaid(player, 3).map((row) => [row.card, row.paid.faith])).toEqual([['c', 100]]);
  });
});

describe('the rules record their one-time payouts', () => {
  it('records the culture The Public Benefactors pays on a purchase, at the town', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const player = playerById(state, 0)!;
    slot(state, 0, 'thePublicBenefactors' as OrderId);
    player.gold = 10000;
    const item = { kind: 'building', id: 'granary' } as const;
    const price = explainPurchaseCost(state, 0, city.id, item, 'gold')!.total;
    purchaseItemAt(state, player, city, item, 'gold');
    const paid = (player.statecraft.payouts ?? []).filter((record) => record.card === 'thePublicBenefactors');
    expect(paid).toHaveLength(1);
    expect(paid[0]).toMatchObject({ yield: 'culture', col: 5, row: 5, turn: state.turn });
    expect(paid[0]!.amount).toBeCloseTo(price / 10, 5);
    expect(cardPaid(player, 'thePublicBenefactors')!.culture).toBeCloseTo(price / 10, 5);
  });

  it('says which payout finished the front of a town’s queue, and which one grew the town', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const player = playerById(state, 0)!;
    city.queue = [{ kind: 'building', id: 'monument' }];
    city.hammerBasket += 100000;
    logCardPayout(state, player, { card: 'a', yield: 'production', amount: 40, townId: city.id });
    const done = settleProductionWindfall(state, city);
    expect(done.length).toBeGreaterThan(0);
    expect(player.statecraft.payouts![0]!.finished).toEqual({ kind: 'build', name: done[0]!.name });

    city.foodBasket += 100000;
    logCardPayout(state, player, { card: 'b', yield: 'food', amount: 40, townId: city.id });
    expect(settleGrowthWindfall(state, city)).not.toBeNull();
    expect(player.statecraft.payouts![1]!.finished).toEqual({ kind: 'citizen' });
  });

  it('records The Bills of Exchange when the promised gold is paid', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const player = playerById(state, 0)!;
    slot(state, 0, 'theBillsOfExchange' as OrderId);
    player.gold = 10000;
    const item = { kind: 'building', id: 'granary' } as const;
    const price = explainPurchaseCost(state, 0, city.id, item, 'gold')!.total;
    purchaseItemAt(state, player, city, item, 'gold');
    expect((player.statecraft.payouts ?? []).some((record) => record.card === 'theBillsOfExchange')).toBe(false);
    state.turn += 5;
    payDuePayments(state);
    const paid = player.statecraft.payouts!.filter((record) => record.card === 'theBillsOfExchange');
    expect(paid).toHaveLength(1);
    expect(paid[0]!.amount).toBeCloseTo(price * 0.25, 5);
  });
});

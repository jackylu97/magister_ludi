/**
 * **What a one-time gift, or a one-time price, is worth**: what it buys, and how
 * much sooner.
 *
 * The user's ruling of 2026-12-28 (`docs/flags.md`): *"one time gifts feel like
 * they need to be calculated differently - a bonus now is much better than over
 * many turns"*. Before it, 200 gold was read as an income of 10 gold a turn
 * (`score.lumpTurns`), whatever the seat could do with the coins.
 *
 *   · **Gold, faith and culture** walk the seat's own shopping list (`wants.ts`)
 *     twice, once with the gift in the bank and once without, best buy first. The
 *     gift is worth the turns by which each purchase comes sooner. So a gift that
 *     completes a purchase counts it from today, a small gift only brings the
 *     purchase a little closer, and coins past the good purchases are worth what
 *     the later ones are.
 *   · **Science** shortens the seat's roads in research, and is worth the turns by
 *     which each payoff comes sooner.
 *   · **Food and production** still take the exchange rate `incomeTurns`.
 *
 * A price is the same reading with the sign turned round.
 */
import { type Appraisal, type ValueTerm, appraise, round } from './decision';
import {
  type Voice,
  type YieldBag,
  VOICES,
  delayDiscount,
  incomeTurns,
  onContext,
  planTurns,
  ratesOf,
  voiceWeight,
  yieldWeight,
} from './prices';
import type { ValueContext } from './value';
import type { Want } from './wants';
import { playerById } from '../sim/state';
import { type UnitTypeId, isCombatant, unitDef } from '../sim/unitData';

type Bank = 'gold' | 'faith' | 'culture';

interface Purchase {
  label: string;
  price: number;
  worth: number;
}

interface ShoppingList {
  rows: Purchase[];
  /** What a coin buys once the list is bought: the list's own average. */
  after: number;
  bank: number;
  income: number;
}

/**
 * One row for one wish. The book lists a soldier at every town that could buy it,
 * and the seat wants the next soldier and not one at each town.
 */
function wishOf(want: Want): string {
  const item = want.buy?.item;
  if (item?.kind === 'unit') {
    const def = unitDef(item.id as UnitTypeId);
    return isCombatant(def) ? 'soldier' : `unit:${item.id}`;
  }
  if (want.ground !== undefined) return `ground:${want.ground.cityId}`;
  if (want.rite !== undefined) return `rite:${want.rite.cityId}`;
  return want.label;
}

const LISTS: Record<Bank, WeakMap<ValueContext, ShoppingList>> = {
  gold: new WeakMap(),
  faith: new WeakMap(),
  culture: new WeakMap(),
};

function shoppingList(ctx: ValueContext, bank: Bank): ShoppingList {
  return onContext(LISTS[bank], ctx, () => {
    const player = playerById(ctx.state, ctx.playerId);
    const rates = ratesOf(ctx);
    const income = (bank === 'gold' ? rates.goldPerTurn : bank === 'faith' ? rates.faithPerTurn : rates.culturePerTurn) ?? 0;
    const held = player === undefined ? 0 : bank === 'gold' ? player.gold : bank === 'faith' ? player.faithPool : player.culturePool;
    // The band every other price lives in: one very good buy may argue with the
    // table by so much and no further.
    const ceiling = (yieldWeight(ctx.ai, bank, ctx.age) * (bank === 'gold' ? ctx.goldPressure : 1) *
      ctx.ai.priorities.priceBandHigh) / incomeTurns(ctx);
    let reserve = 0;
    const wishes = new Map<string, Purchase>();
    for (const want of ctx.wants[bank]) {
      if (want.holding === 'wages') reserve += want.price;
      if (want.holding !== undefined || want.worth <= 0 || want.price <= 0) continue;
      const row = { label: want.label, price: want.price, worth: Math.min(want.worth, want.price * ceiling) };
      const key = wishOf(want);
      const kept = wishes.get(key);
      if (kept === undefined || row.worth / row.price > kept.worth / kept.price) wishes.set(key, row);
    }
    const rows = [...wishes.values()].sort((a, b) => b.worth / b.price - a.worth / a.price);
    let price = 0;
    let worth = 0;
    for (const row of rows) {
      price += row.price;
      worth += row.worth;
    }
    return { rows, after: price === 0 ? 0 : worth / price, bank: Math.max(0, held - reserve), income: Math.max(0.5, income) };
  });
}

/**
 * What the seat's purchases are worth over the plan from a bank of `bank`: each is
 * worth its share of the turns that are left when it is bought. After the list the
 * income goes on buying things as good as the list's average.
 */
function boughtWith(list: ShoppingList, bank: number, turns: number, each?: number[]): number {
  let cost = 0;
  let worth = 0;
  for (const row of list.rows) {
    cost += row.price;
    const wait = Math.min(turns, Math.max(0, (cost - bank) / list.income));
    const paid = row.worth * (1 - wait / turns);
    each?.push(paid);
    worth += paid;
  }
  const spare = Math.max(0, bank - cost);
  const from = Math.min(turns, Math.max(0, (cost - bank) / list.income));
  return worth + list.after * (spare + (list.income * (turns - from) ** 2) / (2 * turns));
}

/** A gift to one bank, as one term, or the table's reading where the seat has no list. */
function bankGift(bank: Bank, amount: number, ctx: ValueContext): ValueTerm {
  const list = shoppingList(ctx, bank);
  if (list.rows.length === 0) return tableGift(bank, amount, ctx);
  const turns = planTurns(ctx);
  const before: number[] = [];
  const after: number[] = [];
  const gain = boughtWith(list, list.bank + amount, turns, after) - boughtWith(list, list.bank, turns, before);
  let top = 0;
  for (let index = 1; index < list.rows.length; index++) {
    if (Math.abs(after[index]! - before[index]!) > Math.abs(after[top]! - before[top]!)) top = index;
  }
  const verb = amount >= 0 ? 'brings the next purchases sooner' : 'puts the next purchases off';
  return { label: `${round(amount)} ${bank} once ${verb}, ${list.rows[top]!.label} most of all`, value: gain };
}

/** Science once: the turns it takes off the roads the seat is on. */
function scienceGift(amount: number, ctx: ValueContext): ValueTerm {
  const rate = Math.max(1, ctx.scienceRate);
  let sooner = 0;
  for (const chain of ctx.chains) {
    const turns = Math.min(amount, chain.remainingBeakers) / rate;
    if (chain.remainingBeakers <= 0) continue;
    for (const step of chain.steps) {
      if (step.rate <= 0) continue;
      sooner += step.rate * (delayDiscount(Math.max(0, step.delay - turns), ctx) - delayDiscount(step.delay, ctx));
    }
  }
  const table = (yieldWeight(ctx.ai, 'science', ctx.age) * Math.abs(amount)) / incomeTurns(ctx);
  const size = Math.min(
    table * ctx.ai.priorities.priceBandHigh,
    Math.max(table * ctx.ai.priorities.priceBandLow, Math.abs(sooner)),
  );
  return {
    label: `${round(amount)} science once, for the turns it takes off the research ahead`,
    value: amount < 0 ? -size : size,
  };
}

/** A gift read as an income: the voice's price, over the turns an income is counted for. */
function tableGift(voice: Voice, amount: number, ctx: ValueContext): ValueTerm {
  const turns = incomeTurns(ctx);
  return {
    label: `${round(amount)} ${voice} once, at the price of ${round(amount / turns)} a turn`,
    value: (amount * voiceWeight(ctx, voice)) / turns,
  };
}

/** What a one-time gift of a bag of yields is worth, beside things that pay every turn. */
export function explainLump(bag: YieldBag, ctx: ValueContext): Appraisal {
  const terms: ValueTerm[] = [];
  for (const voice of VOICES) {
    const amount = bag[voice] ?? 0;
    if (amount === 0) continue;
    if (voice === 'gold' || voice === 'faith' || voice === 'culture') terms.push(bankGift(voice, amount, ctx));
    else if (voice === 'science' && ctx.chains.some((chain) => chain.remainingBeakers > 0)) terms.push(scienceGift(amount, ctx));
    else terms.push(tableGift(voice, amount, ctx));
  }
  return appraise(terms);
}

/**
 * Spending delays the purchases the current balance can cover. Receiving the
 * same amount can advance a different purchase, so the two prices can differ.
 */
export function paymentCost(bank: Bank, amount: number, ctx: ValueContext): number {
  return amount > 0 ? -bankGift(bank, -amount, ctx).value : 0;
}

/**
 * **The same exchange for a gift that is already points**: a bead, a free
 * technology, the renown a building pays when it is finished.
 */
export function lumpOfPoints(points: number, ctx: ValueContext): Appraisal {
  const turns = incomeTurns(ctx);
  if (points === 0) return appraise([]);
  return appraise([
    { label: `${round(points)} points, once`, value: points },
    { label: `÷ ${round(turns)} — a gift paid once, not every turn`, value: turns, op: 'div' },
  ]);
}

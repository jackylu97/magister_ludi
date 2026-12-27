/**
 * **What a card paid once**: the record of each one-time payout, the lifetime
 * tally of them, and the tally's reading at each new age.
 *
 * The user's ruling of 2026-12-16 (`docs/flags.md`, "One-time payouts must be
 * visible"): a card that pays on an occasion is invisible when it pays, so it
 * does not feel worth a chair. Three things answer that, and all three are
 * written here:
 *
 *   - `PlayerStatecraft.payouts`: each one-time payout of this turn and the
 *     turn before, with a number that only grows (`seq`). The screen plays the
 *     ones it has not shown. Nothing in the rules reads the list.
 *   - `PlayerStatecraft.grantTallies`: what each card has paid on occasions,
 *     for the whole game. `yieldTallies` is its twin for the yields a card pays
 *     each turn. The two are kept apart because the score reads `yieldTallies`
 *     and its weights were set for that figure alone.
 *   - `PlayerStatecraft.ageTallies`: both tallies added up at the moment the
 *     empire entered each age. The best cards of an age are the difference
 *     between two of these.
 *
 * A payout can finish something: the front item of a town's queue, the
 * technology being learnt, a draft, a citizen. The `settle…Windfall` functions
 * are the only places that know, so each of them calls `settleCardPayouts`,
 * which writes what was finished on the payout that paid for it. A payout is
 * `fresh` from the moment it is paid until its bucket is next settled.
 *
 * A leaf: types from the state modules, and `realPlayers` for the sweep.
 */

import type { BuildingId } from './buildingData';
import type { CityYields } from './cities';
import type { CityYieldKey } from './resourceData';
import { CITY_YIELD_KEYS } from './resourceData';
import { type GameState, type Player, realPlayers } from './state';
import type { OrderId } from './statecraftData';
import type { UnitTypeId } from './unitData';

/** What a one-time payout finished. */
export type PayoutFinish =
  | { kind: 'build'; name: string }
  | { kind: 'tech'; name: string }
  | { kind: 'draft' }
  | { kind: 'citizen' };

/** One card paying one yield once. */
export interface CardPayout {
  /** The payout's number on this seat. It only grows, and it is never used twice. */
  seq: number;
  /** The turn it was paid on. */
  turn: number;
  /** The card that paid, by id. A string, because beliefs and wonders pay too. */
  card: string;
  yield: CityYieldKey;
  /** What was banked, after every bonus. */
  amount: number;
  /** The hex of the occasion, when it had one. */
  col?: number;
  row?: number;
  /** The town whose basket took food or production. */
  townId?: number;
  /** Paid, and its bucket not settled since. */
  fresh?: true;
  finished?: PayoutFinish;
}

/**
 * **What a card gave once that is not a yield**: a card (The Devshirme),
 * buildings in other towns (The Inward Roads) or units (The Landsturm,
 * Commission: The Guarantor Powers). One entry for one event, however many towns
 * it touched. The screen says each one to its owner alone. No rule reads it.
 */
export type CardGift =
  | { kind: 'card'; order: OrderId }
  | { kind: 'building'; building: BuildingId; townIds: number[] }
  | { kind: 'units'; units: { type: UnitTypeId; count: number }[]; townIds: number[] };

export interface CardNews {
  /** From the same count as `CardPayout.seq`, so the screen keeps one place in both lists. */
  seq: number;
  turn: number;
  card: string;
  gift: CardGift;
}

/** Records one gift of a card, for the screen. */
export function logCardNews(state: GameState, player: Player, card: string, gift: CardGift): void {
  const sc = player.statecraft;
  const seq = (sc.payoutSeq ?? 0) + 1;
  sc.payoutSeq = seq;
  (sc.cardNews ??= []).push({ seq, turn: state.turn, card, gift });
}

/** A tally row: a card and what it paid, voice by voice. */
export interface PaidRow {
  card: string;
  paid: CityYields;
}

/** Both tallies added up at the moment an age was entered. */
export interface AgeTally {
  age: number;
  rows: PaidRow[];
}

function emptyPaid(): CityYields {
  return { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
}

function rowFor(rows: PaidRow[], card: string): PaidRow {
  let row = rows.find((entry) => entry.card === card);
  if (row === undefined) {
    row = { card, paid: emptyPaid() };
    rows.push(row);
  }
  return row;
}

/**
 * **Records one one-time payout**: a line on the seat's list and the amount on
 * the card's lifetime row. Called where the amount is banked, with the amount
 * that was banked.
 */
export function logCardPayout(
  state: GameState,
  player: Player,
  entry: { card: string; yield: CityYieldKey; amount: number; at?: { col: number; row: number }; townId?: number },
): void {
  if (entry.amount === 0) return;
  const sc = player.statecraft;
  const seq = (sc.payoutSeq ?? 0) + 1;
  sc.payoutSeq = seq;
  (sc.payouts ??= []).push({
    seq,
    turn: state.turn,
    card: entry.card,
    yield: entry.yield,
    amount: entry.amount,
    ...(entry.at === undefined ? {} : { col: entry.at.col, row: entry.at.row }),
    ...(entry.townId === undefined ? {} : { townId: entry.townId }),
    fresh: true,
  });
  rowFor((sc.grantTallies ??= []), entry.card).paid[entry.yield] += entry.amount;
}

/**
 * **A bucket was settled**: the fresh payouts into it are no longer fresh, and
 * the last of them carries what the settlement finished, if it finished
 * anything. `townId` names the town for food and production, and is left out
 * for the empire's banks.
 */
export function settleCardPayouts(player: Player, key: CityYieldKey, townId: number | undefined, finished: PayoutFinish | null): void {
  const list = player.statecraft.payouts;
  if (list === undefined) return;
  let last: CardPayout | null = null;
  for (const record of list) {
    if (record.fresh !== true || record.yield !== key) continue;
    if (townId !== undefined && record.townId !== townId) continue;
    delete record.fresh;
    last = record;
  }
  if (last !== null && finished !== null) last.finished = finished;
}

/**
 * **The broom**: once a turn, the payouts of turns before this one leave the
 * list, and nothing stays fresh. The screen has had a whole turn to show them.
 */
export function pruneCardPayouts(state: GameState): void {
  for (const player of realPlayers(state)) {
    const sc = player.statecraft;
    if (sc.cardNews !== undefined) {
      const news = sc.cardNews.filter((record) => record.turn >= state.turn);
      if (news.length === 0) delete sc.cardNews;
      else sc.cardNews = news;
    }
    if (sc.payouts === undefined) continue;
    const kept = sc.payouts.filter((record) => record.turn >= state.turn);
    for (const record of kept) delete record.fresh;
    if (kept.length === 0) delete sc.payouts;
    else sc.payouts = kept;
  }
}

/**
 * **What each card has paid this empire**, the yields of each turn and the
 * one-time payouts together, in the order each card first paid.
 */
export function explainCardPaid(player: Player): PaidRow[] {
  const rows: PaidRow[] = [];
  for (const source of [player.statecraft.yieldTallies ?? [], player.statecraft.grantTallies ?? []]) {
    for (const entry of source) {
      const row = rowFor(rows, entry.card);
      for (const key of CITY_YIELD_KEYS) row.paid[key] += entry.paid[key];
    }
  }
  return rows;
}

/** What one card has paid this empire, or null for a card that has paid nothing. */
export function cardPaid(player: Player, card: string): CityYields | null {
  return explainCardPaid(player).find((row) => row.card === card)?.paid ?? null;
}

/** The six yields of a row as one figure. The six count as equals (the user's ruling of 2026-12-16). */
export function foldPaid(paid: CityYields): number {
  let sum = 0;
  for (const key of CITY_YIELD_KEYS) sum += paid[key];
  return sum;
}

/**
 * **The empire entered an age**: both tallies, added up, are written down
 * under that age. Once for each age.
 */
export function markAgeTally(player: Player, age: number): void {
  const marks = (player.statecraft.ageTallies ??= []);
  if (marks.some((mark) => mark.age === age)) return;
  marks.push({ age, rows: explainCardPaid(player) });
}

/**
 * **What each card paid during one age**, most first: the tally when the next
 * age was entered (or the tally now, for the age the empire is in), less the
 * tally when this age was entered. A card that paid nothing in the age is left
 * out. Ties keep the order each card first paid.
 */
export function explainAgePaid(player: Player, age: number): PaidRow[] {
  const marks = player.statecraft.ageTallies ?? [];
  const start = marks.find((mark) => mark.age === age)?.rows ?? [];
  const end = marks.find((mark) => mark.age === age + 1)?.rows ?? explainCardPaid(player);
  const rows: PaidRow[] = [];
  for (const entry of end) {
    const before = start.find((row) => row.card === entry.card)?.paid;
    const paid = emptyPaid();
    for (const key of CITY_YIELD_KEYS) paid[key] = entry.paid[key] - (before?.[key] ?? 0);
    if (foldPaid(paid) > 0) rows.push({ card: entry.card, paid });
  }
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => foldPaid(b.row.paid) - foldPaid(a.row.paid) || a.index - b.index)
    .map((entry) => entry.row);
}

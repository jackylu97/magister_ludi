/**
 * **The paper remembers** — what a rival refused, and until when (batch X4).
 *
 * `bot.ts`' creed is that a seat is a pure function of the board, and that creed
 * is what wrote the deal loop: `swapDecision` is a pure reading, a `declineDeal`
 * changes no tile and no purse, so a swap the rival sent back on turn 41 is
 * written again on turn 42, and on turn 43, for the rest of the game. The audit
 * measured **92 proposals, 91 declines, four distinct papers, one sent 37 times,
 * zero deals** — fifteen per cent of a seat's whole command budget spent
 * re-sending a sentence that had already been answered
 * (`docs/audit/bot-pass-2.md`, finding 2).
 *
 * The ruling (`docs/flags.md` (ggg), 2026-09-08) says where the memory goes and
 * what it may key on:
 *
 *   · **the harness's, never the state's.** A refusal is not a fact about the
 *     world — nothing in a save can see it, no rule reads it, and a networked
 *     peer replaying the log must reach the same board without it. So there is
 *     **no schema**: the memory hangs off the live state object in a `WeakMap`,
 *     which is the identity of *a game in play* rather than of a game;
 *   · **keyed on the paper's own JSON and a fingerprint of the rival's
 *     holdings** — what they hold that the paper actually asks after: the copies
 *     of every seam named on either side (net copies, so a lent one counts as
 *     `resourceCopies` counts it), and whether their books could pay the coin
 *     the paper asks *of them*. When that fingerprint moves, the board that
 *     priced the paper has moved and the refusal says nothing about the new one;
 *   · **and forgotten after `ai.war.refusalMemoryTurns`**, an absolute turn
 *     stamp compared against `state.turn` in the reading — nothing ticks, the
 *     same discipline `TimedEffect` keeps one system over.
 *
 * **A second, coarser reading for a human receiver** (the user's ruling of
 * 2026-11-27, `docs/flags.md` part J): a bot does not offer a player a deal
 * of the same goods each way again for `ai.war.refusedDealCooldownTurns`
 * turns, whatever the copies, the coin or the board (`readRefusedDealCooldown`).
 * It reads the same records, so it adds nothing to the save either.
 *
 * **A save loaded mid-game forgets, and that is accepted.** `loadGame` replays
 * the log into a *new* state object, so the `WeakMap` finds nothing and the
 * seat writes its paper once more; the rival sends it back once more, and the
 * memory is closed again from there. One re-send is the price of keeping this
 * out of the save file, and it was the ruling's own trade.
 *
 * **Why a `WeakMap` on the state and not a field on the harness.** The two
 * harnesses that drive seats are `driveSeat` (`driver.ts`) and the stepper's
 * per-game closure (`stepper.ts`), and `test/sim/aiDecision.slow.test.ts` pins
 * that they play the same game byte for byte. A memory held privately by either
 * would be a fifth piece of per-seat state to carry across that seam and a fifth
 * way for the two to drift; a memory that lives on the object *both* of them
 * hold — and that `swapDecision` is already handed — cannot drift, and needs no
 * plumbing through the policy's signatures. The state is never written to.
 */

import { availableCopies, hasResource, lendableCopies, resourceCopies } from '../sim/cities';
import type { Command } from '../sim/commands';
import { resourceIsVisibleTo } from '../sim/resourceData';
import { type DealProposal, type DealTerms, loanedResources, proposalById, proposalsEndingThisTurn } from '../sim/deals';
import type { GameState } from '../sim/state';
import { hasEndedTurn, playerById } from '../sim/state';
import { readEmpireRates } from '../sim/readings';

/** One paper, refused, on a board the fingerprint describes. */
interface RefusalRecord {
  /** Who wrote the paper. */
  by: number;
  /** Who sent it back. */
  to: number;
  /** The paper's own JSON, both sides, normalised (`termsKey`). */
  paper: string;
  /** The same paper with the coin lines taken out — see `sweetened`. */
  substance: string;
  /**
   * The kinds of goods each way, with no copies and no coin (`kindsKey`).
   * Read by the player cooldown, `readRefusedDealCooldown`.
   */
  kinds: string;
  /** True when the writer's side carried coin: this was already a sweetened paper. */
  sweetened: boolean;
  /** What the refuser held that the paper asks after (`holdingsKey`). */
  holdings: string;
  /** `state.turn` when the refusal landed. Absolute; nothing ticks. */
  turn: number;
}

/**
 * Pending refusals, read off the register **before** the command is
 * dispatched: one for a decline, and one for each offer that ends unanswered
 * when an `endTurn` resolves the turn (`rules.war.offerTurns`).
 */
interface PendingRefusal {
  records: RefusalRecord[];
}

/**
 * What the memory says about one paper, from the writer's side.
 *
 * Two readings rather than one because the seat does two different things with
 * them: a refused *straight* paper is answered by sweetening it once, and a
 * refused *sweetened* one closes the pair — the seat has now written both the
 * papers it knows how to write, and the board has to move before a third is
 * worth the ink.
 */
interface RefusalReading {
  /** The turn this exact paper was sent back, or `null`. */
  refusedTurn: number | null;
  /** The turn a paper of the same substance **carrying coin** was sent back, or `null`. */
  sweetenedTurn: number | null;
}

const MEMORIES = new WeakMap<GameState, RefusalRecord[]>();

/**
 * A half of a paper as a key: presence-is-state flattened to a total shape, and
 * the two lists sorted.
 *
 * Sorted because "amber and silk" and "silk and amber" are the same paper, and
 * a memory that told them apart would be a memory the seat could walk around by
 * writing its luxuries in the other order.
 */
function termsKey(terms: DealTerms): string {
  return JSON.stringify({
    gold: terms.gold ?? 0,
    goldPerTurn: terms.goldPerTurn ?? 0,
    luxuries: [...(terms.luxuries ?? [])].sort(),
    // Each strategic row with its copies, so a paper of four iron and a paper
    // of three are two papers (the ruling of 2026-11-23).
    ...(terms.strategics?.length
      ? { strategics: terms.strategics.map((row) => `${row.id}*${row.copies}`).sort() }
      : {}),
    openBorders: terms.openBorders === true,
    cities: [...(terms.cities ?? [])].sort((a, b) => a - b),
  });
}

/** The paper, both sides, in the writer's own orientation: what they give, what they ask. */
function paperKey(give: DealTerms, take: DealTerms): string {
  return `${termsKey(give)}»${termsKey(take)}`;
}

/**
 * The same paper with **both** coin lines struck out.
 *
 * This is what makes "sweetened once" a promise rather than a hope. A counter's
 * coin is `counterTerms`' arithmetic over two empires' books, and those books
 * move every turn — so keyed on its exact JSON, a sweetened paper worth 12 coin
 * this turn and 13 the next would be two different papers and the seat would
 * sweeten for ever, which is the loop again wearing a hat. The *substance* is
 * the swap itself, and the seat writes at most one coined version of it.
 */
function substanceKey(give: DealTerms, take: DealTerms): string {
  const bare = (terms: DealTerms): DealTerms => ({ ...terms, gold: 0, goldPerTurn: 0 });
  return paperKey(bare(give), bare(take));
}

/**
 * **The kinds of goods each way**: the resource ids, the right of way and the
 * towns, with the copies and the coin left out. This is the key of the player
 * cooldown (the user's ruling of 2026-11-27, `docs/flags.md` part J): a deal
 * of the same goods each way is the same deal, whatever the number of copies
 * and whatever gold rides on it. Sorted, as `termsKey` is, so the order the
 * goods are written in does not matter.
 */
function kindsKey(give: DealTerms, take: DealTerms): string {
  const kinds = (terms: DealTerms): string[] => [
    ...loanedResources(terms).map((id) => `res:${id}`),
    ...(terms.openBorders === true ? ['openBorders'] : []),
    ...(terms.cities ?? []).map((city) => `town:${city}`),
  ].sort();
  return `${kinds(give).join(',')}»${kinds(take).join(',')}`;
}

/** Did the writer's side carry coin? Then the paper was already a sweetened one. */
function carriesCoin(give: DealTerms): boolean {
  return (give.gold ?? 0) > 0 || (give.goldPerTurn ?? 0) > 0;
}

/**
 * **What the refuser held that the paper asks after** — the ruling's fingerprint.
 *
 * Only what the paper names, and only from the refuser's side, because that is
 * the whole of what "the board that priced this paper" means. Three readings:
 *
 *   · every seam named on either side, at the refuser's **net** copies
 *     (`resourceCopies` — tiles, less what is promised elsewhere, plus what
 *     somebody lent them) and whether they can name it at all. A rival who
 *     strikes a second vein of the kind we asked for is a rival worth asking
 *     again;
 *   · the coin the paper asks **of them**, as *can they pay it* rather than as
 *     a figure — a treasury that moves by three coin a turn would expire the
 *     memory every turn, and the only thing about their purse that can change
 *     the answer is whether the sum is in it;
 *   · a town the paper asks for, at whoever holds it now.
 *
 * The writer's own holdings are deliberately absent: when *those* move the paper
 * itself changes, and a different paper is a different key.
 */
function holdingsKey(state: GameState, refuserId: number, give: DealTerms, take: DealTerms): string {
  const parts: string[] = [];
  const named = [...new Set([...loanedResources(give), ...loanedResources(take)])].sort();
  const refuser = playerById(state, refuserId);
  for (const id of named) {
    parts.push(`${id}=${resourceCopies(state, refuserId, id)}${hasResource(state, refuserId, id) ? '+' : '-'}`);
    if (give.strategics?.some((row) => row.id === id) || take.strategics?.some((row) => row.id === id)) {
      // A unit or its queue can use the last free copy without changing the total.
      parts.push(`free:${availableCopies(state, refuserId, id)}`);
      parts.push(`revealed:${refuser !== undefined && resourceIsVisibleTo(id, refuser.techsResearched)}`);
      if (take.strategics?.some((row) => row.id === id)) parts.push(`canLend:${lendableCopies(state, refuserId, id)}`);
    }
  }
  const coin = take.gold ?? 0;
  if (coin > 0) {
    parts.push(`coin:${(playerById(state, refuserId)?.gold ?? 0) >= coin ? 'enough' : 'short'}`);
  }
  const tribute = take.goldPerTurn ?? 0;
  if (tribute > 0) {
    const rate = readEmpireRates(state, refuserId).goldPerTurn ?? 0;
    parts.push(`tribute:${rate >= tribute ? 'enough' : 'short'}`);
  }
  for (const cityId of [...(take.cities ?? [])].sort((a, b) => a - b)) {
    const owner = state.cities.find((city) => city.id === cityId)?.ownerId ?? -1;
    parts.push(`town${cityId}@${owner}`);
  }
  return parts.join('·');
}

/**
 * The refusal a `declineDeal` is about to make, read while the paper is still on
 * the table — or `null` when the command is not one. An `endTurn` that will
 * resolve the turn also reads here: every offer that ends unanswered in that
 * resolution counts as a refusal (`pendingLapses`).
 *
 * Read before the dispatch and banked after it, because `acceptDealAt` takes the
 * row off the register: after the command lands there is no paper left to
 * remember. The two halves are two calls at each harness's one dispatch seam
 * rather than a hook inside `dispatch`, which would put a bot's memory in the
 * road of every command a human sends.
 */
export function pendingDealRefusal(state: GameState, command: Command): PendingRefusal | null {
  if (command.type === 'endTurn') return pendingLapses(state, command.playerId);
  if (command.type !== 'declineDeal') return null;
  const row = proposalById(state, command.dealId);
  if (row === undefined) return null;
  if (row.to !== command.playerId) return null;
  return { records: [refusalOf(state, row)] };
}

/** One offer, sent back now by the seat it was put to, as the memory keeps it. */
function refusalOf(state: GameState, row: DealProposal): RefusalRecord {
  return {
    by: row.by,
    to: row.to,
    paper: paperKey(row.give, row.take),
    substance: substanceKey(row.give, row.take),
    kinds: kindsKey(row.give, row.take),
    sweetened: carriesCoin(row.give),
    holdings: holdingsKey(state, row.to, row.give, row.take),
    turn: state.turn,
  };
}

/**
 * **An offer nobody answered counts as a refusal** (`rules.war.offerTurns`,
 * `endLapsedProposals` in `deals.ts`). The offers end inside the resolution
 * that the last `endTurn` of the turn starts, so they are read here, before
 * that command, exactly as a decline is read before the decline. `null` when
 * this `endTurn` does not resolve the turn (another seat has still to end
 * its own) or when no offer ends.
 */
function pendingLapses(state: GameState, playerId: number): PendingRefusal | null {
  if (hasEndedTurn(state, playerId)) return null;
  for (const player of state.players) {
    if (player.id !== playerId && !hasEndedTurn(state, player.id)) return null;
  }
  const ending = proposalsEndingThisTurn(state);
  if (ending.length === 0) return null;
  return { records: ending.map((row) => refusalOf(state, row)) };
}

/**
 * Banks a refusal `pendingDealRefusal` read, once the decline was actually
 * accepted by the reducer.
 *
 * A paper already remembered is **replaced** rather than appended to: the seat
 * only ever wants the freshest turn a given paper was sent back on, and a list
 * that grew a row per re-send would be a list that outlived the game it is a
 * memory of.
 */
export function rememberDealRefusal(state: GameState, pending: PendingRefusal): void {
  const held = MEMORIES.get(state);
  const memory = held ?? [];
  if (held === undefined) MEMORIES.set(state, memory);
  for (const record of pending.records) {
    const at = memory.findIndex(
      (row) => row.by === record.by && row.to === record.to && row.paper === record.paper,
    );
    if (at >= 0) memory[at] = record;
    else memory.push(record);
  }
}

/**
 * What this seat remembers about writing this paper to this rival.
 *
 * A record answers only while all three of its keys still hold: the paper, the
 * fingerprint of what the rival holds, and the turns. `memoryTurns` is the
 * seat's own `ai.war.refusalMemoryTurns` — read from the sheet by the caller, so
 * a persona may remember longer than another and neither has to ask this module
 * about personas.
 */
export function readDealRefusal(
  state: GameState,
  by: number,
  to: number,
  give: DealTerms,
  take: DealTerms,
  memoryTurns: number,
): RefusalReading {
  const reading: RefusalReading = { refusedTurn: null, sweetenedTurn: null };
  const memory = MEMORIES.get(state);
  if (memory === undefined || memory.length === 0) return reading;
  const paper = paperKey(give, take);
  const substance = substanceKey(give, take);
  const holdings = holdingsKey(state, to, give, take);
  const lapse = Math.max(0, memoryTurns);
  for (const record of memory) {
    if (record.by !== by || record.to !== to) continue;
    if (record.holdings !== holdings) continue;
    if (state.turn - record.turn >= lapse) continue;
    if (record.paper === paper && record.turn > (reading.refusedTurn ?? -1)) {
      reading.refusedTurn = record.turn;
    }
    if (record.sweetened && record.substance === substance && record.turn > (reading.sweetenedTurn ?? -1)) {
      reading.sweetenedTurn = record.turn;
    }
  }
  return reading;
}

/**
 * **The player cooldown** (the user's ruling of 2026-11-27, `docs/flags.md`
 * part J): the latest turn on which `to` sent back a deal from `by` with the
 * same kinds of goods each way (`kindsKey`), if that turn is fewer than
 * `cooldownTurns` turns ago, or `null`.
 *
 * Unlike `readDealRefusal`, it ignores the copies, the coin and the holdings
 * of the receiver, so neither a sweetened copy nor a change on the board
 * opens the deal again before the turns have passed. A lapsed offer is a
 * refusal here too, because `pendingLapses` banks it as one. The turn of the
 * refusal is absolute and compared against `state.turn`; nothing counts down.
 * `cooldownTurns` is the seat's own `ai.war.refusedDealCooldownTurns`.
 */
export function readRefusedDealCooldown(
  state: GameState,
  by: number,
  to: number,
  give: DealTerms,
  take: DealTerms,
  cooldownTurns: number,
): number | null {
  const memory = MEMORIES.get(state);
  if (memory === undefined || memory.length === 0) return null;
  const kinds = kindsKey(give, take);
  const span = Math.max(0, cooldownTurns);
  let latest: number | null = null;
  for (const record of memory) {
    if (record.by !== by || record.to !== to || record.kinds !== kinds) continue;
    if (state.turn - record.turn >= span) continue;
    if (latest === null || record.turn > latest) latest = record.turn;
  }
  return latest;
}

/** How many refusals this game is holding. For tests and a future profiler. */
export function dealMemorySize(state: GameState): number {
  return MEMORIES.get(state)?.length ?? 0;
}

/** One remembered refusal, as it is carried to another copy of the same game. */
export type DealRefusalRecord = RefusalRecord;

/**
 * A copy of this game's refusal memory, in the order it was written.
 *
 * The memory lives on the state object, so a second copy of the game (the bot
 * worker's, `src/ui/bot.worker.ts`) starts with none. This and
 * `adoptDealMemory` carry it across, so a seat driven on the copy reads exactly
 * what it would have read here. See `harnessMemory.ts`.
 */
export function copyDealMemory(state: GameState): DealRefusalRecord[] {
  return (MEMORIES.get(state) ?? []).map((record) => ({ ...record }));
}

/** Replaces this state's refusal memory with a copy of `records`. */
export function adoptDealMemory(state: GameState, records: readonly DealRefusalRecord[]): void {
  MEMORIES.set(state, records.map((record) => ({ ...record })));
}

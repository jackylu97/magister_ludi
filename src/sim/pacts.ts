/**
 * **Friendship and alliances** (`docs/plans/alliances-2026-12-23.md`): the
 * register and its readings.
 *
 * A pact is one row for a pair of empires, with the lower id in `a`, as a war
 * is. The row is a friendship, and it may carry one alliance. Turns are
 * absolute. A friendship runs to `untilTurn` and then renews by itself, unless
 * one side has given notice (`settlePacts`).
 *
 * This is a leaf, for the reason `wars.ts` is: the movement rules, the fog, the
 * price of a technology and the missions' pay all ask it. The verbs and their
 * gates are in `pactVerbs.ts`.
 */

import { RULES } from './rulesData';
import { type GameState, playerById } from './state';

/** The five alliances, in the order the interface lists them. */
export const ALLIANCE_TYPES = ['trade', 'learning', 'culture', 'faith', 'defence'] as const;
export type AllianceType = (typeof ALLIANCE_TYPES)[number];

/** What each alliance is called. */
export const ALLIANCE_NAME: Record<AllianceType, string> = {
  trade: 'trade alliance',
  learning: 'learning alliance',
  culture: 'culture alliance',
  faith: 'faith alliance',
  defence: 'defence alliance',
};

/** What a proposal asks for: the friendship itself, or one alliance between friends. */
export type PactAsk = 'friendship' | AllianceType;

export function isPactAsk(value: unknown): value is PactAsk {
  return value === 'friendship' || (ALLIANCE_TYPES as readonly unknown[]).includes(value);
}

export interface Pact {
  a: number;
  b: number;
  /** The turn the two became friends. */
  sinceTurn: number;
  /** The last turn of the present term. */
  untilTurn: number;
  /** The seats that have given notice, lower id first. Absent while neither has. */
  notice?: number[];
  alliance?: AllianceType;
}

/** A pact one empire has asked another for. One for each direction of a pair. */
export interface PactProposal {
  by: number;
  to: number;
  ask: PactAsk;
  /** The last turn the other side may answer. */
  untilTurn: number;
}

/** A pact that ended in the turn's resolution. */
export interface PactEndReport {
  a: number;
  b: number;
  alliance?: AllianceType;
}

// --- readers ----------------------------------------------------------------

export function pactBetween(state: GameState, x: number, y: number): Pact | undefined {
  const a = Math.min(x, y);
  const b = Math.max(x, y);
  return state.pacts.find((pact) => pact.a === a && pact.b === b);
}

export function areFriends(state: GameState, x: number, y: number): boolean {
  return x !== y && pactBetween(state, x, y) !== undefined;
}

/** Do these two empires hold an alliance of any type? A friendship alone is not one. */
export function areAllies(state: GameState, x: number, y: number): boolean {
  return x !== y && pactBetween(state, x, y)?.alliance !== undefined;
}

export function partnerOf(pact: Pact, playerId: number): number {
  return pact.a === playerId ? pact.b : pact.a;
}

/** This empire's friendships, in the order they were agreed. */
export function pactsOf(state: GameState, playerId: number): Pact[] {
  return state.pacts.filter((pact) => pact.a === playerId || pact.b === playerId);
}

/** How many alliances this empire holds (The Heqin). A friendship without one does not count. */
export function alliancesHeld(state: GameState, playerId: number): number {
  return pactsOf(state, playerId).filter((pact) => pact.alliance !== undefined).length;
}

/** The empire this one holds this type of alliance with, or `undefined`. A seat holds one of each type. */
export function allyBy(state: GameState, playerId: number, type: AllianceType): number | undefined {
  const pact = state.pacts.find((one) => one.alliance === type && (one.a === playerId || one.b === playerId));
  return pact && partnerOf(pact, playerId);
}

export function pactProposal(state: GameState, by: number, to: number): PactProposal | undefined {
  return state.pactProposals.find((row) => row.by === by && row.to === to);
}

/** The first turn two friends may agree an alliance on. */
export function allianceTurn(pact: Pact): number {
  return pact.sinceTurn + RULES.pacts.turnsBeforeAlliance;
}

// --- the writers ------------------------------------------------------------

export function dropPactProposals(state: GameState, x: number, y: number): void {
  state.pactProposals = state.pactProposals.filter(
    (row) => !((row.by === x && row.to === y) || (row.by === y && row.to === x)),
  );
}

export function openPact(state: GameState, x: number, y: number): Pact {
  const pact: Pact = {
    a: Math.min(x, y),
    b: Math.max(x, y),
    sinceTurn: state.turn,
    untilTurn: state.turn + RULES.pacts.friendshipTurns,
  };
  state.pacts.push(pact);
  return pact;
}

/**
 * The end of a turn for the pacts: a term that is over renews, or ends if either
 * side gave notice. A pact with a fallen empire ends, and so does a proposal
 * nobody answered in time.
 */
export function settlePacts(state: GameState): PactEndReport[] {
  const gone = (id: number): boolean => playerById(state, id)?.eliminated === true;
  state.pactProposals = state.pactProposals.filter(
    (row) => state.turn < row.untilTurn && !gone(row.by) && !gone(row.to),
  );
  const ended: PactEndReport[] = [];
  const kept: Pact[] = [];
  for (const pact of state.pacts) {
    const over = state.turn >= pact.untilTurn;
    if (gone(pact.a) || gone(pact.b) || (over && pact.notice !== undefined)) {
      ended.push({ a: pact.a, b: pact.b, ...(pact.alliance !== undefined && { alliance: pact.alliance }) });
      continue;
    }
    if (over) pact.untilTurn += RULES.pacts.friendshipTurns;
    kept.push(pact);
  }
  if (ended.length > 0) state.pacts = kept;
  return ended;
}

/** Ends every friendship of one empire at once, and says which. An empire that begins the Projection has no friends. */
export function endPactsOf(state: GameState, playerId: number): PactEndReport[] {
  const mine = pactsOf(state, playerId);
  state.pacts = state.pacts.filter((pact) => !mine.includes(pact));
  state.pactProposals = state.pactProposals.filter((row) => row.by !== playerId && row.to !== playerId);
  return mine.map((pact) => ({ a: pact.a, b: pact.b, ...(pact.alliance !== undefined && { alliance: pact.alliance }) }));
}

import { greatWorkOpen } from './greatWorkGate';
import { GREAT_WORK } from './greatWorkData';
/** Award current bead grants and advance the world-age clock. */

import {
  type BeadCardId,
  type BeadFamily,
  type BeadKind,
  type BeadGrantId,
  anyBeadDef,
} from './beadData';
import { type City, type EarnedBead, type GameState, type Player, playerById } from './state';
import { bumpEconomy } from './slate';
import type { TechAge } from './techData';
import {
  ageCountdownTurns,
  ageClosesThisTurn,
  currentWorldAge,
  lastAgeTurns,
  LAST_CALENDAR_AGE,
  worldAge,
} from './worldClock';

export interface BeadAward {
  playerId: number;
  id: BeadCardId;
  name: string;
  kind: BeadKind;
  family: BeadFamily;
  turn: number;
  /** The age it was claimed in — 0 for a row claimed once per game. */
  age: number;
}

export function beadGrantedTo(state: GameState, id: BeadCardId, playerId: number): boolean {
  return state.beads.claimed.some((claim) => claim.id === id && claim.playerId === playerId);
}

/** Has this seat already been paid this row for this town? See `BeadClaim.cityId`. */
export function beadGrantedForTown(state: GameState, id: BeadCardId, playerId: number, cityId: number): boolean {
  return state.beads.claimed.some(
    (claim) => claim.id === id && claim.playerId === playerId && claim.cityId === cityId,
  );
}

/**
 * Pay one bead, or refuse and return `null`.
 *
 * It refuses a seat at the cap (`GREAT_WORK.maximumBeads`, seven), a row the
 * seat already holds that does not repeat, and, when `cityId` is given, a row
 * this seat was already paid for that town. The town is written on the claim,
 * which is the whole record of "once for each town".
 */
export function awardBead(
  state: GameState,
  playerId: number,
  id: BeadCardId,
  age: number,
  cityId?: number,
): BeadAward | null {
  const player = playerById(state, playerId);
  if (!player || player.barbarian || player.beads.length >= GREAT_WORK.maximumBeads) return null;
  const { kind, def } = anyBeadDef(id);
  const repeats = def.repeatable === true;
  const held = beadGrantedTo(state, id, playerId);
  if (held && !repeats) return null;
  if (cityId !== undefined && beadGrantedForTown(state, id, playerId, cityId)) return null;
  state.beads.claimed.push(
    cityId === undefined
      ? { id, age, playerId: player.id, turn: state.turn }
      : { id, age, playerId: player.id, turn: state.turn, cityId },
  );
  const earned: EarnedBead = { id, kind, family: def.family, turn: state.turn };
  player.beads.push(earned);
  // Bead counts affect the Opus gate and any current card that reads the total.
  bumpEconomy(state);

  return {
    playerId: player.id,
    id,
    name: def.name,
    kind,
    family: def.family,
    turn: state.turn,
    age,
  };
}

export function awardBeadGrant(
  state: GameState,
  playerId: number,
  id: BeadGrantId,
  cityId?: number,
): BeadAward | null {
  return awardBead(state, playerId, id, 0, cityId);
}

interface GreatWorkClose {
  /** The empire that raised the Opus. */
  playerId: number;
  /** The town it stands in. */
  cityId: number;
  /** The age that closes when the work finishes. */
  age: number;
  /** Who won, or `null` when somebody had already won before this. */
  winnerId: number | null;
}

export function closeTheGreatWork(state: GameState, city: City): GreatWorkClose {
  const age = currentWorldAge(state);
  // **The Opus closes the age it was raised in** (`docs/wager.md` §1: the last
  // age "closes only by the Opus … or at `lastAgeTurns` after it opened,
  // whichever is first"). Said as one comparison rather than as two rules: the
  // standing stamp is pulled forward to *this* turn, and the `worldClock` phase
  // at the end of it announces the close exactly as it would have announced the
  // backstop. Absolute, and never pushed *out* — a work raised after the
  // backstop has already fired leaves the stamp where it is.
  if (state.ageClose === undefined || state.turn < state.ageClose.turn) {
    state.ageClose = { age, turn: state.turn };
  }

  let winner: number | null = null;
  if (state.winnerId === null) {
    winner = city.ownerId;
    state.winnerId = winner;
  }

  return { playerId: city.ownerId, cityId: city.id, age, winnerId: winner };
}

interface BeadReport {
  beads: BeadAward[];
  beadAgeOpened?: TechAge;
}

export function runWorldClock(state: GameState, report?: BeadReport): void {
  // The fifth age opens immediately and ends only through Projection.
  if (greatWorkOpen(state)) return;
  // Read **before** anything is written, so every branch below is deciding
  // about the same board. The close is fired first: the age it opens is the age
  // the countdown clause one paragraph down is then measured against.
  if (ageClosesThisTurn(state)) {
    const closing = state.ageClose!.age;
    if (report) {
      const opened = currentWorldAge(state);
      // **The opening is news, not a diff.** An age opens once, on one turn, and
      // by the time the resolution returns the clock simply *is* the new number
      // — nothing on the board says it moved this turn rather than eight turns
      // ago. `TurnReport.beads`' argument for a fact that is not an award.
      //
      // Every age that opens is reported, Æra II included. Until 2026-11-18 the
      // line also asked `isBeadAge`, which is true only for the two ages that
      // held a bead deck (III and IV). The decks are retired, but the guard
      // stayed, so the first turn-over raised no age plate and no wager sheet.
      if (opened > closing) report.beadAgeOpened = opened;
    }
  }

  const now = currentWorldAge(state);
  const standing = state.ageClose;
  if (standing === undefined || standing.age < now) {
    // Nothing is counting down for the age the world is in. Two ways one starts:
    if (now >= LAST_CALENDAR_AGE) {
      // **The last age**, which has no age above it and therefore no crossing to
      // wait for. It is given its length the moment it opens, so the card can
      // print a deadline from the first turn of it — and `state.turn` *is* that
      // moment: the only way into this arm is the resolution that just fired
      // the previous age's close, and once the stamp below is written the arm's
      // own condition is false for the rest of the game.
      state.ageClose = { age: now, turn: state.turn + lastAgeTurns() };
    } else if (worldAge(state) > now) {
      // **The crossing.** Enough of the board has moved past the age the world
      // is in (`worldAge`'s rule), so that age is given its countdown. Only
      // this age: if the board is further ahead, the next age is asked again
      // when this one closes.
      state.ageClose = { age: now, turn: state.turn + ageCountdownTurns() };
    }
  }

}

export function beadsAwarded(player: Player, from: number): BeadAward[] {
  const awards: BeadAward[] = [];
  for (let i = Math.max(0, from); i < player.beads.length; i++) {
    const earned = player.beads[i]!;
    const { def } = anyBeadDef(earned.id);
    awards.push({
      playerId: player.id,
      id: earned.id,
      name: def.name,
      kind: earned.kind,
      family: earned.family,
      turn: earned.turn,
      age: 0,
    });
  }
  return awards;
}

export function beadMarks(state: GameState): number[] {
  return state.players.map((player) => player.beads.length);
}

export function beadsSince(state: GameState, lengths: readonly number[]): BeadAward[] {
  const awards: BeadAward[] = [];
  for (const player of state.players) {
    awards.push(...beadsAwarded(player, lengths[player.id] ?? 0));
  }
  return awards;
}

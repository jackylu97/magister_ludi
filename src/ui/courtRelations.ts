/**
 * **How the other empires stand with each other**, for the Relations panel of
 * Foreign courts (the user, 2026-12-25: "a tab to the diplomacy screen that
 * shows the relationship between other empires").
 *
 * Pure: the model only. `foreignCourts.ts` draws it. It reads the same lists
 * the rules read (`warBetween`, `truceTurnsLeft`, `pactBetween`).
 *
 * An empire this seat has not met is left out, as it is from the list of
 * courts. There is one exception, `joins`: the panel says that an unknown
 * empire would join a war, because a warning that is missing would mislead.
 */

import { declareWarError, diplomaticSeats, hasMetSeat } from '../sim/diplomacy';
import { seatPeople } from '../sim/leaderData';
import { type AllianceType, allyBy, pactBetween } from '../sim/pacts';
import type { GameState } from '../sim/state';
import { atWar, truceTurnsLeft, warBetween } from '../sim/wars';

/** Another empire that a court has a war, a pact or a truce with. */
export interface RelationTie {
  playerId: number;
  /** The short words after the name: "trade", "since turn 41". Empty when there is nothing to add. */
  note: string;
}

export interface CourtRelations {
  playerId: number;
  people: string;
  wars: RelationTie[];
  allies: RelationTie[];
  /** Friends without an alliance. */
  friends: RelationTie[];
  truces: RelationTie[];
  /** What a declaration of war on this court brings with it, or `null`. */
  joins: string | null;
}

/** The word for an alliance beside a name. */
const ALLIANCE_WORD: Record<AllianceType, string> = {
  trade: 'trade',
  learning: 'learning',
  culture: 'culture',
  faith: 'faith',
  defence: 'defence',
};

export function courtRelations(state: GameState, seat: number): CourtRelations[] {
  const met = diplomaticSeats(state, seat).filter((id) => hasMetSeat(state, seat, id));
  return met.map((id) => {
    const row: CourtRelations = {
      playerId: id,
      people: seatPeople(state, id),
      wars: [],
      allies: [],
      friends: [],
      truces: [],
      joins: defenderOf(state, seat, id),
    };
    for (const other of [seat, ...met]) {
      if (other === id) continue;
      const war = warBetween(state, id, other);
      const pact = pactBetween(state, id, other);
      const truce = truceTurnsLeft(state, id, other);
      if (war) row.wars.push({ playerId: other, note: `since turn ${war.declaredTurn}` });
      if (pact) {
        const ends = pact.notice === undefined ? '' : `ends turn ${pact.untilTurn}`;
        if (pact.alliance === undefined) row.friends.push({ playerId: other, note: ends });
        else {
          const word = ALLIANCE_WORD[pact.alliance];
          row.allies.push({ playerId: other, note: ends === '' ? word : `${word}, ${ends}` });
        }
      } else if (truce > 0) {
        row.truces.push({ playerId: other, note: truce === 1 ? '1 turn left' : `${truce} turns left` });
      }
    }
    return row;
  });
}

/**
 * Who comes in if this seat declares war on this court: its defence ally, when
 * that ally could declare the war itself. The same test as `joinDefence` in
 * `diplomacy.ts`.
 */
export function defenderOf(state: GameState, seat: number, id: number): string | null {
  if (atWar(state, seat, id)) return null;
  const ally = allyBy(state, id, 'defence');
  if (ally === undefined || ally === seat || declareWarError(state, ally, seat) !== null) return null;
  const who = hasMetSeat(state, seat, ally) ? `the ${seatPeople(state, ally)}` : 'an empire you have not met';
  return `If you attack them, ${who} will join the war against you.`;
}

/**
 * **A bench's meter put back to zero**, for a test about something else.
 *
 * Since the user's ruling of 2026-11-25 (`docs/flags.md`, "Deficits of
 * happiness and authority: one slope each") every point of a meter below zero
 * takes a share of the empire's yields. A bench that stood a few points under
 * zero used to read whole yields, because the old step began at −10. Now it
 * reads lower ones, so a test that is not about the meters lifts the deficit
 * here and keeps testing what it tested.
 *
 * The lift is a timed card effect on the seat, the way
 * `commerceThemeCards.test.ts` isolates its gold. It is the one way to move a
 * meter without moving a yield, a town or a building. A meter at zero or above
 * is left alone, so no bench is lifted onto a bonus step by accident; `extra`
 * adds points beyond zero for a test that will grow a town afterwards without
 * announcing it.
 */

import { authorityOf, happinessOf } from '../../src/sim/meters';
import { type GameState, bumpRevision, playerById } from '../../src/sim/state';
import type { CardId } from '../../src/sim/statecraftData';

/** The card the lift is filed under. Any card id would do; this one is the existing benches'. */
const LIFT: CardId = 'theRoyalHousehold' as CardId;

export function evenMeter(
  state: GameState,
  playerId: number,
  meter: 'happiness' | 'authority',
  extra = 0,
): void {
  const player = playerById(state, playerId);
  if (!player) throw new Error(`no seat ${playerId}`);
  const kept = (player.timed ?? []).filter((entry) => !(entry.card === LIFT && entry.effect.kind === meter));
  player.timed = kept;
  bumpRevision(state);
  const value = meter === 'happiness' ? happinessOf(state, playerId) : authorityOf(state, playerId);
  const amount = Math.max(0, -value) + extra;
  if (amount <= 0) return;
  player.timed = [...kept, { card: LIFT, effect: { kind: meter, amount }, expiresTurn: state.turn + 1000 }];
  bumpRevision(state);
}

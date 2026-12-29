/** Named inputs make fixture regeneration repeatable and keep tests on the same scenarios. */
import type { GameConfig } from '../../src/sim/state';
import { rosterFor } from '../../src/ui/gameSetup';
import { sixSeatSpec } from './aiDigestHelpers';
import { CONFIG } from './aiBotHelpers';
import { CONFIG as WANT_CONFIG } from './aiWantsHelpers';
import type { RecordedRules } from './recordedRules';

export interface RecordedGameSpec { config: GameConfig; turns: number[]; rules?: RecordedRules }

/**
 * Leave a complete late-game window before the recorded Projection finishes.
 * The standard game moved from 117 back to 113 with the census kinds
 * (2026-11-27), from 113 to 131 with the first balance round, and from 131
 * to 127 with the Orrery's later ruling (both 2026-12-03). Trading posts began
 * to pay gold on 2026-12-14, and seat 0 now wins on turn 119, so the turn moved
 * from 127 to 113. After The Convoy Season was slowed and the Garden became a
 * public work (2026-12-15), seat 0 wins on turn 113, so the turn moved from 113
 * to 105 and the window is turns 105 to 109. After the Shrine gained +2 science
 * and the Commerce notes of 2026-12-16 changed the small set, seat 0 wins on
 * turn 101, so the turn moved from 105 to 93, the window is turns 93 to 97, and
 * the game no longer records turn 101. After The Livery Halls joined the small
 * set and a unique improvement began to improve the resource under it (both
 * 2026-12-16), seat 0 begins its Projection on turn 109 and wins on turn 115,
 * so the turn moved from 93 to 107 and the window is turns 107 to 111.
 * After discovery rewards began to scale with the game (2026-12-20), seat 3
 * wins the duel game on turn 106, so its turn moved from 105 to 97 and the
 * window is turns 97 to 101. In the standard game seat 0 now begins its
 * Projection on turn 115 and wins on turn 122, so its turn moved from 101 to
 * 113 and the window is turns 113 to 117. After the town buildings of
 * 2026-12-21 (a science building in each age, no building needs another),
 * seat 0 begins its Projection on turn 97 and wins on turn 104, so the
 * standard turn moved from 113 to 95 and the window is turns 95 to 99.
 * With a single government hand at each milestone, the first Projection
 * begins on turn 111. Record turns 108 and 112 to cover its start.
 * After missions, the one-pool draft and friendships (2026-12-23), seat 0
 * begins its Projection on turn 113 and wins on turn 120, so the standard turn
 * moved from 108 to 111 and the window is turns 111 to 115.
 * After an empire could answer a friendship from one it had not met (the same
 * day), seat 2 wins on turn 105. A Projection takes seven turns, so it begins on
 * turn 98, the turn moved from 111 to 95 and the window is turns 95 to 99.
 * After the deck rework of Tiers 0 to II (2026-12-24), seat 0 begins its
 * Projection on turn 109 and wins on turn 116, so the turn moved from 95 to 107
 * and the window is turns 107 to 111.
 * After the Devotion, Commerce and Dominion buffs of 2026-12-25, seats 0 and 2
 * begin a Projection on turn 117 and seat 0 wins on turn 124, so the turn moved
 * from 107 to 115 and the window is turns 115 to 119.
 * With the culture price for Tiers III, IV and V (2026-12-26), seat 2 wins on
 * turn 115, so its turn moved from 115 to 107 and the window is turns 107 to 111.
 * With a culture price for Tiers I and II too, and the data-only Tier III cards
 * (2026-12-27), seat 2 begins its Projection on turn 127 and wins on turn 134, so
 * the turn moved from 107 to 125 and the window is turns 125 to 129.
 * With the rest of the Tier III cards (the same day), seat 2 wins on turn 128, so
 * its Projection begins on turn 121, the turn moved from 125 to 119 and the
 * window is turns 119 to 123.
 * With the revised Order types, the first Projections start on turn 116
 * and seat 0 wins on turn 123. Turns 114 to 118 cover the start of Projection
 * and keep all four turns playable.
 */
export const LATE_BOT_TURN = { 'six-duel': 97, 'six-standard': 114 } as const;

function sixSeats(size: string): GameConfig {
  const spec = sixSeatSpec(size);
  return { seed: spec.seed, sizeName: size, players: spec.seats.map(({ name, color, persona }) => ({ name, color, ...(persona === undefined ? {} : { persona }) })), barbarians: true };
}

export const RECORDED_GAMES = {
  'six-duel': { config: sixSeats('duel'), turns: [1, 25, 28, 41, 61, 81, LATE_BOT_TURN['six-duel'], LATE_BOT_TURN['six-duel'] + 4] },
  'six-standard': { config: sixSeats('standard'), turns: [1, 21, 41, 61, 81, LATE_BOT_TURN['six-standard'], LATE_BOT_TURN['six-standard'] + 4] },
  'decision-standard': { config: { ...CONFIG, seed: 1 }, turns: [1, 21, 41, 61, 81, 97, 101] },
  'driver-standard': { config: { seed: 3, sizeName: 'standard', players: rosterFor(6).map((seat) => ({ ...seat, isHuman: false })), barbarians: true }, turns: [1, 51, 61] },
  'worker-standard': { config: { seed: 26, sizeName: 'standard', players: rosterFor(6), barbarians: true }, turns: [1, 41, 57, 61] },
  'cache-duel': { config: { seed: 7, sizeName: 'duel', barbarians: true, players: [
    { name: 'Ada', color: '#a00' }, { name: 'Bors', color: '#00a' },
    { name: 'Cato', color: '#0a0', persona: 'warmonger' }, { name: 'Dido', color: '#aa0', persona: 'tall' },
  ] }, turns: [20, 24, 28, 32, 36] },
  'focus-regression': { config: { ...WANT_CONFIG, seed: 20260905 }, turns: [1, 31, 41, 53], rules: 'stockedDecks' },
  'loader-standard': { config: { seed: 777, sizeName: 'standard', players: rosterFor(4).map((seat) => ({ ...seat, isHuman: false })), barbarians: true }, turns: [1, 7, 9, 31, 41] },
} satisfies Record<string, RecordedGameSpec>;
export type RecordedGameId = keyof typeof RECORDED_GAMES;

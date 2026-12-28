/**
 * **The game the tuner plays**: the one the landing page starts, with a bot in
 * every chair (the user, 2026-12-28: *"let's make it play today's game"*).
 *
 * Built from the landing page's own functions (`rosterFor`, `seatLeaders`) and
 * its own defaults, so the seats, the map size, the leaders, their decks and
 * their personas follow the game when it changes. `currentConfig` in `main.ts` is
 * the original; it reads the page, so it cannot be imported here.
 *
 * Seat 0 is the person's chair in a real game. Here it takes the leader the
 * Random button deals for the seed, and that leader's persona.
 */
import { NEW_WORLD } from '../src/sim/mapgenData';
import type { GameConfig } from '../src/sim/state';
import { defaultWagerSetup } from '../src/sim/wagerMilestoneData';
import { DEFAULT_SEATS, DEFAULT_SIZE, rosterFor } from '../src/ui/gameSetup';
import { dealtLeader, seatLeaders } from '../src/ui/leaderSelect';

export function tunerConfig(seed: number, seats: number = DEFAULT_SEATS): GameConfig {
  const roster = rosterFor(seats).map((spec) => ({ ...spec, isHuman: false }));
  return {
    wagerSetup: defaultWagerSetup(),
    seed,
    sizeName: DEFAULT_SIZE,
    mapgenOverrides: NEW_WORLD,
    players: seatLeaders(roster, dealtLeader(seed), seed, true),
    barbarians: true,
    independents: true,
    smallDecks: true,
  };
}

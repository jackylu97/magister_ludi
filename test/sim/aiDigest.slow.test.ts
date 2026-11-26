/** Pin current decisions at several stages without simulating each opening again. */
import { describe, expect, it } from 'vitest';
import { driveBots } from '../../src/ai/driver';
import { dispatch, snapshotState } from '../../src/sim/game';
import { SCHEMA_VERSION } from '../../src/sim/state';
import { digest, digestOfState } from './aiDigestHelpers';
import { recordedGame } from './recordedGameHelpers';
import baseline from '../fixtures/games/continuation-pins.json';

const pins: Record<string, { state: string; commands: string; count: number }> = baseline.pins;

describe('six-seat policy baselines from saved positions', () => {
  for (const id of ['six-duel', 'six-standard'] as const) {
    for (const turn of [1, 41, 81, 117]) {
      it(`${id} at turn ${turn}: matches the policy baseline and replays its new commands`, () => {
        expect(baseline.schemaVersion).toBe(SCHEMA_VERSION);
        const game = recordedGame(id, turn);
        const rebuilt = recordedGame(id, turn);
        const start = game.log.length;
        const warnings: string[] = [];
        for (let i = 0; i < baseline.turns && game.state.winnerId === null; i++) {
          const before = game.state.turn;
          driveBots(game, { warn: (message) => warnings.push(message) });
          expect(game.state.turn).toBe(before + 1);
        }
        expect(warnings).toEqual([]);
        const commands = game.log.slice(start);
        expect(commands.length).toBeGreaterThan(0);
        expect({ state: digestOfState(game.state), commands: digest(JSON.stringify(commands)), count: commands.length })
          .toEqual(pins[`${id}/${turn}`]);
        for (const command of commands) expect(dispatch(rebuilt, command).ok).toBe(true);
        expect(snapshotState(rebuilt.state)).toBe(snapshotState(game.state));
      }, 180_000);
    }
  }
});

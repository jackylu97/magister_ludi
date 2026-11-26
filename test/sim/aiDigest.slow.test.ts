/** Pin current decisions at several stages without simulating each opening again. */
import { afterAll, describe, expect, it } from 'vitest';
import { createBotContinuations } from '../support/botContinuations';
import { observeEconomy, registerEconomyChecks } from './aiEconomyChecks';
import { dispatch, snapshotState } from '../../src/sim/game';
import { SCHEMA_VERSION } from '../../src/sim/state';
import { digest, digestOfState } from './aiDigestHelpers';
import { recordedGame } from './recordedGameHelpers';
import baseline from '../fixtures/games/continuation-pins.json';

const continuations = createBotContinuations(observeEconomy);
afterAll(() => continuations.clear());

const pins: Record<string, { state: string; commands: string; count: number }> = baseline.pins;

describe('six-seat policy baselines from saved positions', () => {
  for (const id of ['six-duel', 'six-standard'] as const) {
    for (const turn of [1, 41, 81, 117]) {
      it(`${id} at turn ${turn}: matches the policy baseline and replays its new commands`, () => {
        expect(baseline.schemaVersion).toBe(SCHEMA_VERSION);
        const { game, commands, warnings, stalls } = continuations.get(id, turn, baseline.turns);
        const rebuilt = recordedGame(id, turn);
        expect(warnings).toEqual([]);
        expect(stalls).toBe(0);
        expect(commands.length).toBeGreaterThan(0);
        expect({ state: digestOfState(game.state), commands: digest(JSON.stringify(commands)), count: commands.length })
          .toEqual(pins[`${id}/${turn}`]);
        for (const command of commands) expect(dispatch(rebuilt, command).ok).toBe(true);
        expect(snapshotState(rebuilt.state)).toBe(snapshotState(game.state));
      }, 180_000);
    }
  }
});

registerEconomyChecks(continuations);

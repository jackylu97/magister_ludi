/** Pin current decisions at several stages without simulating each opening again. */
import { afterAll, describe, expect, it } from 'vitest';
import { createBotContinuations } from '../support/botContinuations';
import { observeEconomy, registerEconomyChecks } from './aiEconomyChecks';
import { snapshotState } from '../../src/sim/game';
import type { Command } from '../../src/sim/commands';
import { createReplayContinuations } from '../support/commandReplay';
import { LATE_BOT_TURN, type RecordedGameId } from './recordedGameSpecs';
import { SCHEMA_VERSION } from '../../src/sim/state';
import { digest, digestOfState } from './aiDigestHelpers';
import { recordedGame } from './recordedGameHelpers';
import baseline from '../fixtures/games/continuation-pins.json';

const continuations = createBotContinuations(observeEconomy);
const replays = new Map<string, ReturnType<typeof createReplayContinuations>>();
afterAll(() => { continuations.clear(); replays.clear(); });

/** Policy and economy checks can share a replay, but never a planned state. */
function replayPosition(id: RecordedGameId, turn: number, commands: readonly Command[]) {
  const key = `${id}/${turn}`;
  let replay = replays.get(key);
  if (!replay) {
    replay = createReplayContinuations(() => recordedGame(id, turn));
    replays.set(key, replay);
  }
  return replay.get(commands);
}

const pins: Record<string, { state: string; commands: string; count: number }> = baseline.pins;

describe('six-seat policy baselines from saved positions', () => {
  for (const id of ['six-duel', 'six-standard'] as const) {
    for (const turn of [1, 41, 81, LATE_BOT_TURN[id]]) {
      it(`${id} at turn ${turn}: matches the policy baseline and replays its new commands`, () => {
        expect(baseline.schemaVersion).toBe(SCHEMA_VERSION);
        const { game, commands, warnings, stalls } = continuations.get(id, turn, baseline.turns);
        expect(warnings).toEqual([]);
        expect(stalls).toBe(0);
        expect(commands.length).toBeGreaterThan(0);
        expect({ state: digestOfState(game.state), commands: digest(JSON.stringify(commands)), count: commands.length })
          .toEqual(pins[`${id}/${turn}`]);
        const rebuilt = replayPosition(id, turn, commands);
        expect(snapshotState(rebuilt.state)).toBe(snapshotState(game.state));
      }, 180_000);
    }
  }
});

registerEconomyChecks(continuations, replayPosition);

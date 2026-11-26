/** Share recorded-position continuations within a suite whose rules and tuning stay fixed. */
import { driveBots } from '../../src/ai/driver';
import type { GameState } from '../../src/sim/state';
import { recordedGame } from '../sim/recordedGameHelpers';
import type { RecordedGameId } from '../sim/recordedGameSpecs';
import { createGameContinuations, type BotContinuation } from './gameContinuations';
export type { BotContinuation } from './gameContinuations';

/** Keep the pool local to one test entry and clear it after the suite. */
export function createBotContinuations<T>(
  observe: (state: GameState) => T,
  advance: typeof driveBots = driveBots,
): {
  get: (id: RecordedGameId, turn: number, turns: number) => BotContinuation<T>;
  clear: () => void;
} {
  const runs = new Map<string, ReturnType<typeof createGameContinuations<T>>>();
  return {
    get(id, turn, turns) {
      const key = `${id}/${turn}`;
      let run = runs.get(key);
      if (!run) {
        run = createGameContinuations(() => recordedGame(id, turn), observe, advance);
        runs.set(key, run);
      }
      return run.get(turns);
    },
    clear() { runs.clear(); },
  };
}

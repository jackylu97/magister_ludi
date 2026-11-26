/** Share current bot turns within a suite whose rules and tuning stay fixed. */
import { driveBots } from '../../src/ai/driver';
import { adoptHarnessMemory, readHarnessMemory, type HarnessMemory } from '../../src/ai/harnessMemory';
import { restoreState, snapshotState, type Game } from '../../src/sim/game';
import type { GameState } from '../../src/sim/state';
import type { Command } from '../../src/sim/commands';
import { recordedGame } from '../sim/recordedGameHelpers';
import type { RecordedGameId } from '../sim/recordedGameSpecs';

interface Checkpoint<T> {
  snapshot: string;
  logLength: number;
  memory: HarnessMemory;
  observation: T;
  warnings: string[];
  stalls: number;
}
export interface BotContinuation<T> {
  game: Game;
  commands: Command[];
  initial: T;
  observations: T[];
  warnings: string[];
  stalls: number;
}

/**
 * Keep this pool local to one test entry and clear it after the suite. A longer
 * request extends the private game; a shorter request restores its exact prefix.
 * The observer must only read state and return structured-cloneable data.
 * Comparison tests must use separate pools for the two execution paths.
 */
export function createBotContinuations<T>(
  observe: (state: GameState) => T,
  advance: typeof driveBots = driveBots,
): {
  get: (id: RecordedGameId, turn: number, turns: number) => BotContinuation<T>;
  clear: () => void;
} {
  const runs = new Map<string, { game: Game; checkpoints: Checkpoint<T>[] }>();
  function checkpoint(game: Game, warnings: string[], stalls: number): Checkpoint<T> {
    return {
      snapshot: snapshotState(game.state), logLength: game.log.length,
      memory: readHarnessMemory(game.state), observation: structuredClone(observe(game.state)),
      warnings: [...warnings], stalls,
    };
  }
  return {
    get(id, turn, turns) {
      if (!Number.isInteger(turns) || turns < 0) throw new Error('Continuation length must be a non-negative integer');
      const key = `${id}/${turn}`;
      let run = runs.get(key);
      if (!run) {
        const game = recordedGame(id, turn);
        run = { game, checkpoints: [checkpoint(game, [], 0)] };
        runs.set(key, run);
      }
      try {
        while (run.checkpoints.length <= turns && run.game.state.winnerId === null) {
          const before = run.game.state.turn;
          const previous = run.checkpoints[run.checkpoints.length - 1]!;
          const warnings = [...previous.warnings];
          let stalls = previous.stalls;
          for (const report of advance(run.game, { warn: (message) => warnings.push(message) })) {
            if (report.refused) warnings.push(`seat ${report.playerId}: ${report.refused} refusals`);
            if (!report.ended) stalls++;
          }
          if (run.game.state.turn !== before + 1) throw new Error(`${key}: bot turn did not advance from ${before} to ${before + 1}`);
          run.checkpoints.push(checkpoint(run.game, warnings, stalls));
        }
      } catch (error) {
        // An interrupted run may have mutated state before failing. Never reuse it.
        runs.delete(key);
        throw error;
      }
      const end = Math.min(turns, run.checkpoints.length - 1);
      const first = run.checkpoints[0]!;
      const last = run.checkpoints[end]!;
      const state = restoreState(last.snapshot);
      adoptHarnessMemory(state, last.memory);
      return {
        game: { state, config: structuredClone(run.game.config), log: structuredClone(run.game.log.slice(0, last.logLength)) },
        commands: structuredClone(run.game.log.slice(first.logLength, last.logLength)),
        initial: structuredClone(first.observation),
        observations: run.checkpoints.slice(1, end + 1).map((row) => structuredClone(row.observation)),
        warnings: [...last.warnings], stalls: last.stalls,
      };
    },
    clear() { runs.clear(); },
  };
}

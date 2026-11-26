/** Reuse a played prefix while keeping each caller's state and bot memories private. */
import { driveBots } from '../../src/ai/driver';
import { adoptHarnessMemory, readHarnessMemory, type HarnessMemory } from '../../src/ai/harnessMemory';
import type { Game } from '../../src/sim/game';
import type { GameState } from '../../src/sim/state';
import type { Command } from '../../src/sim/commands';

interface Checkpoint<T> {
  state: GameState;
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

/** Weak-map memories do not survive structuredClone without an explicit copy. */
export function copyGameWithMemory(game: Game): Game {
  const copy = structuredClone(game);
  adoptHarnessMemory(copy.state, readHarnessMemory(game.state));
  return copy;
}

/**
 * Build lazily so a suite can install its test rules first. Keep one live log
 * and offsets into it, rather than copying the growing log at every turn.
 * The observer must only read state and return structured-cloneable data.
 * Keep rules and tuning fixed for the lifetime of this continuation.
 */
export function createGameContinuations<T>(
  build: () => Game,
  observe: (state: GameState) => T,
  advance: typeof driveBots = driveBots,
): { get: (turns: number) => BotContinuation<T>; clear: () => void } {
  let run: { game: Game; checkpoints: Checkpoint<T>[] } | undefined;
  function checkpoint(game: Game, warnings: string[], stalls: number): Checkpoint<T> {
    return {
      state: structuredClone(game.state), logLength: game.log.length,
      memory: readHarnessMemory(game.state), observation: structuredClone(observe(game.state)),
      warnings: [...warnings], stalls,
    };
  }
  function clear(): void { run = undefined; }
  return {
    get(turns) {
      if (!Number.isInteger(turns) || turns < 0) throw new Error('Continuation length must be a non-negative integer');
      if (!run) {
        const game = build();
        run = { game, checkpoints: [checkpoint(game, [], 0)] };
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
          if (run.game.state.turn !== before + 1) throw new Error(`Bot turn did not advance from ${before} to ${before + 1}`);
          run.checkpoints.push(checkpoint(run.game, warnings, stalls));
        }
      } catch (error) {
        // A partially failed turn must not become another test's input.
        clear();
        throw error;
      }
      const end = Math.min(turns, run.checkpoints.length - 1);
      const first = run.checkpoints[0]!;
      const last = run.checkpoints[end]!;
      const state = structuredClone(last.state);
      adoptHarnessMemory(state, last.memory);
      return {
        game: { state, config: structuredClone(run.game.config), log: structuredClone(run.game.log.slice(0, last.logLength)) },
        commands: structuredClone(run.game.log.slice(first.logLength, last.logLength)),
        initial: structuredClone(first.observation),
        observations: run.checkpoints.slice(1, end + 1).map((row) => structuredClone(row.observation)),
        warnings: [...last.warnings], stalls: last.stalls,
      };
    },
    clear,
  };
}

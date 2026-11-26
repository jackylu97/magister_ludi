/** Replay already chosen commands without paying for bot planning. */
import { dispatch, type Game } from '../../src/sim/game';
import type { Command } from '../../src/sim/commands';
import { copyGameWithMemory } from './gameCopies';

export interface ReplayHooks {
  before?: (game: Game, command: Command, index: number) => void;
  after?: (game: Game, command: Command, index: number) => void;
}

/** A rejected command stops the check at its source instead of testing a partial game. */
export function replayCommands(game: Game, commands: readonly Command[], hooks: ReplayHooks = {}): void {
  for (const [index, command] of commands.entries()) {
    hooks.before?.(game, command, index);
    const result = dispatch(game, command);
    if (!result.ok) throw new Error(`Replay command ${index} (${command.type}) refused: ${JSON.stringify(result)}`);
    hooks.after?.(game, command, index);
  }
}

/**
 * Share independently replayed prefixes. Checkpoints come only from dispatch,
 * never from the bot run being checked. Keep rules fixed until clear is called.
 */
export function createReplayContinuations(build: () => Game): {
  get(commands: readonly Command[]): Game;
  clear(): void;
} {
  let history: Command[] = [];
  let checkpoints: { count: number; game: Game }[] = [];
  return {
    get(commands) {
      for (let i = 0; i < Math.min(commands.length, history.length); i++) {
        if (JSON.stringify(commands[i]) !== JSON.stringify(history[i])) {
          throw new Error(`Replay prefix changed at command ${i}`);
        }
      }
      if (checkpoints.length === 0) checkpoints.push({ count: 0, game: build() });
      let base = checkpoints[0]!;
      for (const checkpoint of checkpoints) {
        if (checkpoint.count <= commands.length && checkpoint.count > base.count) base = checkpoint;
      }
      const game = copyGameWithMemory(base.game);
      replayCommands(game, commands.slice(base.count));
      // A refused extension must leave all earlier checkpoints intact.
      if (commands.length > history.length) history = structuredClone([...commands]);
      if (commands.length !== base.count) {
        checkpoints.push({ count: commands.length, game: copyGameWithMemory(game) });
      }
      return game;
    },
    clear() { history = []; checkpoints = []; },
  };
}

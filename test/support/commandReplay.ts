/** Replay already chosen commands without paying for bot planning. */
import { dispatch, type Game } from '../../src/sim/game';
import type { Command } from '../../src/sim/commands';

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

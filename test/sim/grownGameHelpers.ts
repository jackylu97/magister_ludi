/** Compatibility entry points for fixtures built from a fresh opening. */
import type { Game } from '../../src/sim/game';
import type { GameConfig } from '../../src/sim/state';
import { copyGameWithMemory, createGameContinuations } from '../support/gameContinuations';
import { createGame } from './newGameHelpers';

/**
 * Install any test data before the first request. Each returned game has its
 * own state, log and bot memories. The shared continuation owns the played prefix.
 */
export function grownGames(config: GameConfig): (turns: number) => Game {
  const continuation = createGameContinuations(() => createGame(config), () => null);
  return (turns) => continuation.get(turns).game;
}

/** Build one prepared fixture lazily and copy its complete decision state. */
export function playedGameFixture(build: () => Game): () => Game {
  let original: Game | undefined;
  return () => {
    original ??= build();
    return copyGameWithMemory(original);
  };
}

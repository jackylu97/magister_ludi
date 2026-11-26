import { adoptHarnessMemory, readHarnessMemory } from '../../src/ai/harnessMemory';
import type { Game } from '../../src/sim/game';

/** Weak-map memories do not survive structuredClone without an explicit copy. */
export function copyGameWithMemory(game: Game): Game {
  const copy = structuredClone(game);
  adoptHarnessMemory(copy.state, readHarnessMemory(game.state));
  return copy;
}

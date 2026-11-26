/** Check cached empire lines after every turn in a played game. */
import { describe, expect, it } from 'vitest';
import { driveBots } from '../../src/ai/driver';
import { readEmpire } from '../../src/sim/readings';
import { setSlateShadow, slateShadow } from '../../src/sim/slate';
import { realPlayers } from '../../src/sim/state';
import { explainEmpireLines } from '../../src/sim/yields/empire';
import { recordedGame } from './recordedGameHelpers';

describe('empire lines during a played game', () => {
  it('matches fresh empire totals after each new turn from a saved position', () => {
    const game = recordedGame('cache-duel', 24);
    const was = slateShadow();
    setSlateShadow(true);
    try {
      let compared = 0;
      while (game.state.turn < 32 && game.state.winnerId === null) {
        driveBots(game, { warn: () => {} });
        for (const player of realPlayers(game.state)) {
          expect(readEmpire(game.state, player.id).lines).toEqual(explainEmpireLines(game.state, player.id));
          compared += 1;
        }
      }
      expect(compared).toBeGreaterThanOrEqual(32);
    } finally {
      setSlateShadow(was);
    }
  }, 120_000);
});

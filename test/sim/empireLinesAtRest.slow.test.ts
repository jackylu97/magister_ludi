/** Check cached empire lines after every turn in a played game. */
import { describe, expect, it } from 'vitest';
import { driveBots } from '../../src/ai/driver';
import { readEmpire } from '../../src/sim/readings';
import { setSlateShadow, slateShadow } from '../../src/sim/slate';
import { realPlayers } from '../../src/sim/state';
import { explainEmpireLines } from '../../src/sim/yields/empire';
import { createGame } from './newGameHelpers';

describe('empire lines during a played game', () => {
  it('agrees with a fresh fold on every seat at every turn of a bot game, under the shadow check', () => {
    const game = createGame({
      seed: 31,
      sizeName: 'duel',
      players: [
        { name: 'A', color: '#a00' },
        { name: 'B', color: '#00a' },
        { name: 'C', color: '#0a0' },
      ],
      barbarians: true,
    });
    const was = slateShadow();
    setSlateShadow(true);
    try {
      let compared = 0;
      while (game.state.turn <= 30 && game.state.winnerId === null) {
        driveBots(game, { warn: () => {} });
        for (const player of realPlayers(game.state)) {
          expect(readEmpire(game.state, player.id).lines).toEqual(explainEmpireLines(game.state, player.id));
          compared += 1;
        }
      }
      expect(compared).toBeGreaterThan(60);
    } finally {
      setSlateShadow(was);
    }
  }, 120_000);
});

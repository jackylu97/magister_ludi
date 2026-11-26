/** Check cached empire lines across recorded mutations without replanning them. */
import { describe, expect, it } from 'vitest';
import { snapshotState } from '../../src/sim/game';
import { readEmpire } from '../../src/sim/readings';
import { setSlateShadow, slateShadow } from '../../src/sim/slate';
import { realPlayers } from '../../src/sim/state';
import { explainEmpireLines } from '../../src/sim/yields/empire';
import { recordedCommandWindow } from './recordedGameHelpers';
import { replayCommands } from '../support/commandReplay';

describe('empire lines during a played game', () => {
  it('matches fresh empire totals after each recorded command from a saved position', () => {
    const { game, commands, expectedSnapshot } = recordedCommandWindow('cache-duel', 24, 32);
    const was = slateShadow();
    setSlateShadow(true);
    try {
      let compared = 0;
      replayCommands(game, commands, {
        before: () => {
          for (const player of realPlayers(game.state)) readEmpire(game.state, player.id);
        },
        after: (_game, command, index) => {
          for (const player of realPlayers(game.state)) {
            expect(readEmpire(game.state, player.id).lines, `command ${index} ${command.type}, seat ${player.id}`)
              .toEqual(explainEmpireLines(game.state, player.id));
            compared += 1;
          }
        },
      });
      expect(compared).toBeGreaterThanOrEqual(32);
      expect(game.state.turn).toBe(32);
      expect(snapshotState(game.state)).toBe(expectedSnapshot);
    } finally {
      setSlateShadow(was);
    }
  }, 120_000);
});

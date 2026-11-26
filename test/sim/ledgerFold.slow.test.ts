/** A recorded command log checks replay without asking bots to plan its opening again. */
import { describe, expect, it } from 'vitest';
import { replay, snapshotState } from '../../src/sim/game';
import { RULES } from '../../src/sim/rulesData';
import { realPlayers } from '../../src/sim/state';
import { recordedGame } from './recordedGameHelpers';

describe('recorded research and lifetime yields', () => {
  it('rebuilds the saved position and its yield tallies from config and commands alone', () => {
    const game = recordedGame('six-standard', 61);
    const players = realPlayers(game.state);
    expect(players.reduce((sum, player) => sum + player.statecraft.yieldTallies.length, 0)).toBeGreaterThan(0);
    expect(players.some((player) => player.techsResearched.length > RULES.research.startingTechs.length)).toBe(true);
    expect(game.log.some((command) => command.type === 'chooseResearch')).toBe(true);
    expect(game.log.some((command) => command.type === 'slotOrder')).toBe(true);
    const rebuilt = replay(game.config, game.log);
    expect(snapshotState(rebuilt)).toBe(snapshotState(game.state));
  }, 60_000);
});

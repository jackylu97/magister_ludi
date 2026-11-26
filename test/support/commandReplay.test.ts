import { describe, expect, it } from 'vitest';
import type { Command } from '../../src/sim/commands';
import { recordedCommandWindow } from '../sim/recordedGameHelpers';
import { replayCommands } from './commandReplay';

describe('recorded command replay', () => {
  it('calls hooks in order and stops at a refused command', () => {
    const { game, commands } = recordedCommandWindow('cache-duel', 24, 28);
    const invalid: Command = { type: 'moveUnit', playerId: 0, unitId: -1, target: { col: 0, row: 0 } };
    const calls: string[] = [];
    const start = game.log.length;
    expect(() => replayCommands(game, [commands[0]!, invalid, commands[1]!], {
      before: (_game, _command, index) => calls.push(`before ${index}`),
      after: (_game, _command, index) => calls.push(`after ${index}`),
    })).toThrow('Replay command 1 (moveUnit) refused');
    expect(calls).toEqual(['before 0', 'after 0', 'before 1']);
    expect(game.log.length).toBe(start + 1);
  });

  it('returns private command windows and refuses missing or reversed endpoints', () => {
    const first = recordedCommandWindow('cache-duel', 24, 28);
    const other = recordedCommandWindow('cache-duel', 24, 28);
    other.commands[0]!.playerId = -1;
    other.game.log.length = 0;
    expect(recordedCommandWindow('cache-duel', 24, 28)).toEqual(first);
    expect(() => recordedCommandWindow('cache-duel', 28, 24)).toThrow('end after');
    expect(() => recordedCommandWindow('cache-duel', 24, 999)).toThrow('no recorded position');
  });
});

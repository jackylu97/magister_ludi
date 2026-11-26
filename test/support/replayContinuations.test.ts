import { describe, expect, it, vi } from 'vitest';
import * as gameApi from '../../src/sim/game';
import type { Command } from '../../src/sim/commands';
import { bumpRevision } from '../../src/sim/state';
import { createGame } from '../sim/newGameHelpers';
import { createReplayContinuations } from './commandReplay';

function fixture() {
  return createGame({ seed: 4242, sizeName: 'duel', barbarians: false,
    mapgenOverrides: { sizes: { duel: { width: 24, height: 16 } } },
    players: [{ name: 'Ada', color: '#d4502e', isHuman: true }] });
}

describe('independent replay continuations', () => {
  it('replays missing commands, supports shorter prefixes and returns private copies', () => {
    const commands: Command[] = Array.from({ length: 3 }, () => ({ type: 'endTurn', playerId: 0 }));
    const pool = createReplayContinuations(fixture);
    const spy = vi.spyOn(gameApi, 'dispatch');
    try {
      const first = pool.get(commands.slice(0, 1));
      const end = pool.get(commands);
      expect(spy).toHaveBeenCalledTimes(3);
      expect(pool.get(commands)).toEqual(end);
      expect(pool.get(commands.slice(0, 1))).toEqual(first);
      expect(spy).toHaveBeenCalledTimes(3);
      const middle = pool.get(commands.slice(0, 2));
      expect(spy).toHaveBeenCalledTimes(4);
      expect(middle.state.turn).toBe(3);
      end.state.players[0]!.gold = -500;
      bumpRevision(end.state);
      end.log[0]!.playerId = 999;
      expect(pool.get(commands).state.players[0]!.gold).not.toBe(-500);
      expect(pool.get(commands).log[0]!.playerId).toBe(0);
      pool.clear();
      expect(pool.get(commands.slice(0, 1))).toEqual(first);
      expect(spy).toHaveBeenCalledTimes(5);
    } finally { spy.mockRestore(); }
  });

  it('rejects changed prefixes and preserves a checkpoint after a refused extension', () => {
    const pool = createReplayContinuations(fixture);
    const first: Command = { type: 'endTurn', playerId: 0 };
    const before = pool.get([first]);
    expect(() => pool.get([{ ...first, playerId: 999 }])).toThrow('Replay prefix changed');
    expect(() => pool.get([first, { type: 'moveUnit', playerId: 0, unitId: 9999,
      target: { col: 0, row: 0 } }])).toThrow('refused');
    expect(pool.get([first])).toEqual(before);
    expect(pool.get([first, first]).state.turn).toBe(3);
  });
});

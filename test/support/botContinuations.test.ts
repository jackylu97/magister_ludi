import { describe, expect, it } from 'vitest';
import type { driveBots } from '../../src/ai/driver';
import { adoptHarnessMemory, readHarnessMemory } from '../../src/ai/harnessMemory';
import { bumpRevision } from '../../src/sim/state';
import { createBotContinuations } from './botContinuations';

describe('shared bot continuations', () => {
  it('extends a run once, preserves earlier results and isolates all returned data', () => {
    let calls = 0;
    const advance: typeof driveBots = (game) => {
      calls++;
      game.state.turn++;
      bumpRevision(game.state);
      game.log.push({ type: 'endTurn', playerId: 0 });
      return [];
    };
    const pool = createBotContinuations((state) => ({ turns: [state.turn] }), advance);
    const first = pool.get('cache-duel', 20, 2);
    const extended = pool.get('cache-duel', 20, 4);
    expect(calls).toBe(4);
    expect(extended.game.state.turn).toBe(24);
    const prefix = pool.get('cache-duel', 20, 2);
    expect(prefix).toEqual(first);
    expect(readHarnessMemory(prefix.game.state)).toEqual(readHarnessMemory(first.game.state));
    prefix.game.state.players[0]!.gold = -12345;
    bumpRevision(prefix.game.state);
    prefix.game.config.players[0]!.name = 'Changed';
    prefix.game.log[0]!.playerId = -1;
    prefix.commands[0]!.playerId = -1;
    prefix.observations[0]!.turns[0] = -1;
    prefix.initial.turns[0] = -1;
    prefix.warnings.push('Changed');
    adoptHarnessMemory(prefix.game.state, { deals: [], muster: [], focus: [] });
    expect(pool.get('cache-duel', 20, 2)).toEqual(first);
    expect(calls).toBe(4);
    pool.clear();
    expect(pool.get('cache-duel', 20, 2)).toEqual(first);
    expect(calls).toBe(6);
  });

  it('rejects invalid lengths and discards a partially failed run', () => {
    let fail = true;
    const pool = createBotContinuations((state) => state.turn, (game) => {
      if (fail) {
        game.state.turn += 2;
        bumpRevision(game.state);
        return [];
      }
      game.state.turn++;
      bumpRevision(game.state);
      return [];
    });
    expect(() => pool.get('cache-duel', 20, -1)).toThrow('non-negative integer');
    expect(() => pool.get('cache-duel', 20, 1.5)).toThrow('non-negative integer');
    expect(() => pool.get('cache-duel', 20, 1)).toThrow('did not advance');
    fail = false;
    expect(pool.get('cache-duel', 20, 1).game.state.turn).toBe(21);
    pool.clear();
  });

  it('stops at a winner and keeps warning and refusal counts with each prefix', () => {
    let calls = 0;
    const pool = createBotContinuations((state) => state.turn, (game, options) => {
      calls++;
      options?.warn?.('warning');
      game.state.turn++;
      if (calls === 2) game.state.winnerId = 0;
      bumpRevision(game.state);
      return [{ playerId: 0, refused: 1, ended: false, accepted: 0, repeated: 0, planned: 0, landed: 0, cut: null }];
    });
    const result = pool.get('cache-duel', 20, 4);
    expect(result.game.state.turn).toBe(22);
    expect(result.warnings).toHaveLength(4);
    expect(result.stalls).toBe(2);
    expect(pool.get('cache-duel', 20, 1).warnings).toHaveLength(2);
    expect(calls).toBe(2);
    pool.clear();
  });
});

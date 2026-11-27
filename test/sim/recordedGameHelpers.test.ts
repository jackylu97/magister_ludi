/** Saved inputs must be isolated because many callers deliberately mutate their position. */
import { describe, expect, it } from 'vitest';
import { readHarnessMemory, adoptHarnessMemory } from '../../src/ai/harnessMemory';
import { SCHEMA_VERSION, bumpRevision } from '../../src/sim/state';
import { recordedGame } from './recordedGameHelpers';
import { LATE_BOT_TURN, RECORDED_GAMES, type RecordedGameId, type RecordedGameSpec } from './recordedGameSpecs';

import { installRecordedRules } from './recordedRules';

describe('recorded test positions', () => {
  it('keeps a playable late-game window that includes Projection', () => {
    const start = recordedGame('six-standard', LATE_BOT_TURN['six-standard']);
    const end = recordedGame('six-standard', LATE_BOT_TURN['six-standard'] + 4);
    expect(start.state.winnerId).toBeNull();
    const projections = end.state.players.flatMap(player => player.work?.projection ? [player.work.projection] : []);
    expect(projections.length).toBeGreaterThan(0);
    expect(projections.every(projection => projection.endsTurn >= end.state.turn)).toBe(true);
  });
  it('loads every declared position at its intended turn and schema', () => {
    for (const id of Object.keys(RECORDED_GAMES) as RecordedGameId[]) {
      const spec: RecordedGameSpec = RECORDED_GAMES[id];
      const restore = installRecordedRules(spec.rules);
      try {
        for (const turn of spec.turns) {
          const game = recordedGame(id, turn);
          expect(game.state.schemaVersion, id).toBe(SCHEMA_VERSION);
          expect(game.state.turn, id).toBe(turn);
          expect(game.config.seed, id).toBe(RECORDED_GAMES[id].config.seed);
          expect(game.config.sizeName, id).toBe(RECORDED_GAMES[id].config.sizeName);
          expect(game.state.players.length, id).toBeGreaterThanOrEqual(game.config.players.length);
          if (turn > 1) {
            expect(game.log.length, id).toBeGreaterThan(0);
            expect(game.state.cities.length, id).toBeGreaterThan(0);
          }
        }
      } finally { restore(); }
    }
  });
  it('keeps state, config, log and bot memories private to each caller', () => {
    const original = recordedGame('cache-duel', 28);
    const copy = recordedGame('cache-duel', 28);
    const memory = readHarnessMemory(original.state);
    copy.state.players[0]!.gold = -123456;
    bumpRevision(copy.state);
    copy.config.players[0]!.name = 'Changed';
    copy.log[0]!.playerId = -1;
    copy.log.length = 0;
    adoptHarnessMemory(copy.state, { deals: [], muster: [], focus: [] });
    expect(original.state.players[0]!.gold).not.toBe(-123456);
    expect(original.config.players[0]!.name).not.toBe('Changed');
    expect(original.log[0]!.playerId).not.toBe(-1);
    expect(readHarnessMemory(original.state)).toEqual(memory);
    expect(recordedGame('cache-duel', 28)).toEqual(original);
    expect(readHarnessMemory(recordedGame('cache-duel', 28).state)).toEqual(memory);
  });
  it('refuses a special-rules position under the normal card table', () => {
    expect(() => recordedGame('focus-regression', 31)).toThrow('recorded card rules do not match');
  });
  it('refuses an unrecorded turn instead of silently simulating it', () => {
    expect(() => recordedGame('cache-duel', 999)).toThrow('no recorded position');
  });
});

import { describe, expect, it } from 'vitest';
import { driveBots } from '../../src/ai/driver';
import { readHarnessMemory } from '../../src/ai/harnessMemory';
import { markMusterTurn } from '../../src/ai/musterRoll';
import { snapshotState } from '../../src/sim/game';
import { createGame } from './newGameHelpers';
import { grownGames } from './grownGameHelpers';

const CONFIG = { seed: 7, sizeName: 'duel', players: [{ name: 'Ada', color: '#a00' }, { name: 'Bors', color: '#00a' }] };

describe('fresh-game continuations', () => {
  it('preserves bot memories and produces the same next turn as uninterrupted play', () => {
    const grow = grownGames(CONFIG);
    const uninterrupted = createGame(CONFIG);
    driveBots(uninterrupted);
    const copy = grow(1);
    const memory = readHarnessMemory(uninterrupted.state);
    expect(memory.muster.length).toBeGreaterThan(0);
    expect(readHarnessMemory(copy.state)).toEqual(memory);
    driveBots(uninterrupted);
    driveBots(copy);
    expect(copy.log).toEqual(uninterrupted.log);
    expect(snapshotState(copy.state)).toBe(snapshotState(uninterrupted.state));
    expect(readHarnessMemory(copy.state)).toEqual(readHarnessMemory(uninterrupted.state));
    expect(grow(2).log).toEqual(uninterrupted.log);
    const prefix = grow(1);
    expect(readHarnessMemory(prefix.state)).toEqual(memory);
    markMusterTurn(prefix.state);
    expect(readHarnessMemory(grow(1).state)).toEqual(memory);
  });
});

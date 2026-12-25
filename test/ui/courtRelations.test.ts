/** The Relations panel of Foreign courts: how the other empires stand with each other. */

import { describe, expect, it } from 'vitest';

import { declareWarAt } from '../../src/sim/diplomacy';
import { openPact } from '../../src/sim/pacts';
import type { GameState } from '../../src/sim/state';
import { atWar, closeWar, openWar } from '../../src/sim/wars';
import { courtRelations } from '../../src/ui/courtRelations';
import { newGame } from '../sim/newGameHelpers';

/** Four empires. Seat 0 has met the seats named. */
function world(met: number[]): GameState {
  const state = newGame({
    seed: 3,
    sizeName: 'duel',
    players: ['Ada', 'Bors', 'Cyra', 'Dag'].map((name, index) => ({
      name,
      color: ['#a00', '#00a', '#0a0', '#aa0'][index]!,
      isHuman: true,
    })),
  });
  state.units = [];
  state.cities = [];
  state.players[0]!.metSeats = met;
  return state;
}

const row = (state: GameState, id: number) => courtRelations(state, 0).find((one) => one.playerId === id)!;

describe('how the other empires stand with each other', () => {
  it('shows a war, an alliance, a friendship and a truce on both sides', () => {
    const state = world([1, 2, 3]);
    state.turn = 20;
    openWar(state, 1, 2);
    openPact(state, 2, 3).alliance = 'trade';
    openPact(state, 0, 1);
    openWar(state, 1, 3);
    closeWar(state, 1, 3);
    expect(row(state, 1).wars).toEqual([{ playerId: 2, note: 'since turn 20' }]);
    expect(row(state, 2).wars.map((tie) => tie.playerId)).toEqual([1]);
    expect(row(state, 3).allies).toEqual([{ playerId: 2, note: 'trade' }]);
    // The seat that looks is in the lists of the others, and has no row of its own.
    expect(row(state, 1).friends).toEqual([{ playerId: 0, note: '' }]);
    expect(row(state, 0)).toBeUndefined();
    expect(row(state, 1).truces.map((tie) => tie.playerId)).toEqual([3]);
  });

  it('says when a pact ends, once a side has given notice', () => {
    const state = world([1, 2, 3]);
    const pact = openPact(state, 1, 2);
    pact.notice = [1];
    expect(row(state, 2).friends[0]!.note).toBe(`ends turn ${pact.untilTurn}`);
  });

  it('leaves out an empire this seat has not met', () => {
    const state = world([1]);
    openWar(state, 1, 2);
    expect(courtRelations(state, 0).map((one) => one.playerId)).toEqual([1]);
    expect(row(state, 1).wars).toEqual([]);
  });

  it('names the ally who would join, exactly when the rules would bring it in', () => {
    const state = world([1, 2, 3]);
    openPact(state, 1, 2).alliance = 'defence';
    expect(row(state, 1).joins).toContain('will join the war against you');
    // A friend of the attacker stays out.
    openPact(state, 0, 2);
    expect(row(state, 1).joins).toBeNull();
    state.pacts = state.pacts.filter((pact) => pact.a !== 0);
    declareWarAt(state, 0, 1);
    expect(atWar(state, 0, 2)).toBe(true);
    expect(row(state, 1).joins).toBeNull();
  });

  it('warns of an unknown ally without naming it', () => {
    const state = world([1]);
    openPact(state, 1, 2).alliance = 'defence';
    expect(row(state, 1).joins).toContain('an empire you have not met');
  });
});

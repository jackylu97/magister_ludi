/**
 * **How a bot fights the war it is in** (2026-12-28, `docs/flags.md`, "Bots fight
 * their wars"). Saved bot games had armies of forty that took no town and never
 * pillaged. Each test holds one of the rules that changed that:
 *
 *   - an empty town takes the nearest free soldier, and the others keep their work;
 *   - an army storms a town only when it can take it soon;
 *   - a soldier on an enemy improvement pillages it;
 *   - a seat that wanted its war does not sign the first cheap peace;
 *   - no seat signs a peace with an enemy whose Projection is about to win the game,
 *     and its army marches on that town at once.
 */

import { describe, expect, it } from 'vitest';

import { aiConfigFor } from '../../src/ai/aiConfig';
import { botSitting, nextBotDecision, valueContext } from '../../src/ai/bot';
import { canStorm } from '../../src/ai/campaign';
import { answerPeaceOffer } from '../../src/ai/diplomacy';
import { foundCityAt } from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import type { GreatWorkProgress } from '../../src/sim/greatWorkData';
import { createMap, getTileAt } from '../../src/sim/map';
import { type City, type GameState, type Unit, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import type { UnitTypeId } from '../../src/sim/unitData';
import { recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { openWar } from '../../src/sim/wars';
import { newGame } from './newGameHelpers';

/** Two seats at war on open grassland, with a town for each entry of `ours` and one enemy town. */
function war(ours: [number, number][], theirs: [number, number], persona?: string): { state: GameState; towns: City[]; enemy: City } {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width: 40, height: 20, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(40 * 20).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  for (const player of state.players) player.gold = 60;
  if (persona !== undefined) playerById(state, 0)!.persona = persona;
  const towns = ours.map(([col, row]) => foundCityAt(state, 0, getTileAt(state.map, col, row)!));
  const enemy = foundCityAt(state, 1, getTileAt(state.map, ...theirs)!);
  openWar(state, 0, 1);
  bumpRevision(state);
  return { state, towns, enemy };
}

const raise = (state: GameState, type: UnitTypeId, cells: [number, number][], seat = 0): Unit[] =>
  cells.map(([col, row]) => createUnit(state, seat, type, col, row));

/** A Great Work with nothing in it yet. */
const newWork = (): GreatWorkProgress => ({ points: 0, boons: [] });

/** Plays seat 0's turn and returns every order a unit was given. */
function orders(state: GameState): { unitId: number; type: string; target?: { col: number; row: number } }[] {
  recomputeAllVisibility(state);
  const sitting = botSitting(0);
  const sent = [];
  for (let step = 0; step < 300; step++) {
    const decision = nextBotDecision(state, 0, sitting);
    if (decision === null || decision.command.type === 'endTurn') break;
    if ('unitId' in decision.command) sent.push(decision.command as { unitId: number; type: string });
    if (!applyCommand(state, decision.command).ok) break;
  }
  return sent;
}

describe('an empty town', () => {
  it('takes one soldier, the nearest, and not the whole army', () => {
    const { state, towns } = war([[5, 5], [5, 12]], [30, 5]);
    raise(state, 'warrior', [[5, 5]]);
    const army = raise(state, 'warrior', [[8, 12], [9, 5], [9, 6], [9, 7], [10, 5], [10, 6]]);
    const home = orders(state).filter(
      (order) => order.type === 'moveUnit' && order.target?.col === towns[1]!.col && order.target.row === towns[1]!.row,
    );
    expect(home.map((order) => order.unitId)).toEqual([army[0]!.id]);
  });
});

describe('storming a town', () => {
  const ai = aiConfigFor('warmonger');

  it('waits while the soldiers near it cannot take it soon', () => {
    const { state, enemy } = war([[5, 5]], [12, 5], 'warmonger');
    raise(state, 'warrior', [[10, 5]]);
    expect(canStorm(state, playerById(state, 0)!, enemy, ai)).toBe(false);
  });

  it('starts when they can, and counts the garrison with the walls', () => {
    const { state, enemy } = war([[5, 5]], [12, 5], 'warmonger');
    raise(state, 'swordsman', [[10, 4], [10, 5], [10, 6], [11, 7]]);
    expect(canStorm(state, playerById(state, 0)!, enemy, ai)).toBe(true);
    const held = war([[5, 5]], [12, 5], 'warmonger');
    raise(held.state, 'swordsman', [[10, 4]]);
    raise(held.state, 'warrior', [[10, 5]]);
    const before = canStorm(held.state, playerById(held.state, 0)!, held.enemy, ai);
    const guarded = war([[5, 5]], [12, 5], 'warmonger');
    raise(guarded.state, 'swordsman', [[10, 4]]);
    raise(guarded.state, 'warrior', [[10, 5]]);
    raise(guarded.state, 'warrior', [[12, 5]], 1);
    expect([before, canStorm(guarded.state, playerById(guarded.state, 0)!, guarded.enemy, ai)]).toEqual([true, false]);
  });
});

describe('pillage', () => {
  it('burns the enemy farm a soldier stands on, and leaves a farm of its own', () => {
    const { state } = war([[5, 5]], [12, 5]);
    raise(state, 'warrior', [[5, 5]]);
    const [raider] = raise(state, 'horseman', [[11, 5]]);
    getTileAt(state.map, 11, 5)!.improvement = 'farm';
    getTileAt(state.map, 6, 5)!.improvement = 'farm';
    raise(state, 'warrior', [[6, 5]]);
    const raids = orders(state).filter((order) => order.type === 'pillage');
    expect(raids.map((order) => order.unitId)).toEqual([raider!.id]);
    expect(getTileAt(state.map, 11, 5)!.improvement).toBeUndefined();
  });
});

describe('a peace offered early in a war', () => {
  /** What seat 0 says to a bare peace offer `turns` turns into the war. */
  function answer(persona: string | undefined, turns: number, projecting = false): string | undefined {
    const { state, enemy } = war([[5, 5]], [16, 5], persona);
    raise(state, 'swordsman', [[5, 5], [6, 5], [7, 5], [7, 6], [8, 5]]);
    raise(state, 'swordsman', [[16, 5], [17, 5], [17, 6]], 1);
    state.turn += turns;
    if (projecting) (playerById(state, 1)!.work ??= newWork()).projection = { cityId: enemy.id, startedTurn: state.turn, endsTurn: state.turn + 7 };
    recomputeAllVisibility(state);
    expect(applyCommand(state, { type: 'proposePeace', playerId: 1, targetId: 0 }).ok).toBe(true);
    const ada = playerById(state, 0)!;
    return answerPeaceOffer(state, ada, playerById(state, 1)!, valueContext(state, ada))?.command.type;
  }

  it('is refused by a seat that likes war while its army is on the march', () => {
    expect(answer('warmonger', 6)).toBe('declinePeace');
  });

  it('does not hold a seat that prefers peace', () => {
    expect(answer(undefined, 6)).toBe('proposePeace');
  });

  it('is refused by everybody while the enemy Projection is running', () => {
    expect(answer(undefined, 6, true)).toBe('declinePeace');
  });
});

describe('an enemy Projection', () => {
  /** Whether the lone soldier ends nearer the enemy town than the muster, three hexes short of it. */
  function marchesOn(projecting: boolean): boolean {
    const { state, enemy } = war([[5, 5]], [16, 5]);
    raise(state, 'warrior', [[5, 5]]);
    const [soldier] = raise(state, 'warrior', [[12, 5]]);
    if (projecting) playerById(state, 1)!.work = { ...newWork(), projection: { cityId: enemy.id, startedTurn: state.turn, endsTurn: state.turn + 7 } };
    const order = orders(state).find((row) => row.unitId === soldier!.id && row.target !== undefined);
    return order?.target !== undefined && Math.abs(order.target.col - enemy.col) <= 1;
  }

  it('brings the army to the town without a wait at the muster', () => {
    expect([marchesOn(false), marchesOn(true)]).toEqual([false, true]);
  });
});

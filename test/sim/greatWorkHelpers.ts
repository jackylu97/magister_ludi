import { expect } from 'vitest';
import { applyCommand, type Command } from '../../src/sim/commands';
import { foundCityAt } from '../../src/sim/cities';
import { awardBeadGrant } from '../../src/sim/beads';
import { createMap, getTileAt } from '../../src/sim/map';
import { bumpRevision, type GameState } from '../../src/sim/state';
import { GREAT_WORK, type WorkElement } from '../../src/sim/greatWorkData';
import { resetVisibility } from '../../src/sim/visibility';
import { newGame } from './newGameHelpers';

export function fixture(open = true) {
  const state = newGame({ seed: 15, sizeName: 'duel', barbarians: false,
    mapgenOverrides: { sizes: { duel: { width: 24, height: 16 } } },
    players: [{ name: 'Ada', color: '#a00', isHuman: true }, { name: 'Bors', color: '#00a', isHuman: true }] });
  state.map = createMap({ width: 24, height: 16, terrain: 'grassland' });
  state.tileOwner = state.map.tiles.map(() => null);
  state.units = [];
  state.cities = [];
  resetVisibility(state);
  const capital = foundCityAt(state, 0, getTileAt(state.map, 4, 4)!);
  const second = foundCityAt(state, 0, getTileAt(state.map, 12, 4)!);
  const rival = foundCityAt(state, 1, getTileAt(state.map, 20, 11)!);
  if (open) state.players[0]!.techsResearched.push('alchemy');
  state.players[0]!.gold = 100000;
  state.players[0]!.faithPool = 100000;
  bumpRevision(state);
  return { state, capital, second, rival, player: state.players[0]! };
}

/** Completes the three stages and their boons. `beads` is how many beads the seat holds at least; Projection needs none. */
export function ready(state: GameState, playerId = 0, beads = 7) {
  const player = state.players[playerId]!;
  player.work = { points: GREAT_WORK.stagePoints * GREAT_WORK.stages.length,
    boons: ['earth', 'air', 'wood'].map(element => ({ element: element as WorkElement, turn: state.turn })) };
  for (let i = player.beads.length; i < beads; i++) awardBeadGrant(state, playerId, 'theWagerOfTheLamp');
  bumpRevision(state);
}

export function accepted(state: GameState, command: Command) {
  const result = applyCommand(state, command);
  expect(result, JSON.stringify(command)).toMatchObject({ ok: true });
  return result;
}

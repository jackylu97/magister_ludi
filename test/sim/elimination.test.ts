/**
 * An empire falls with its last city, and its units join the barbarians (the
 * user, 2026-12-25, `docs/flags.md`, "An empire falls with its last city").
 */
import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../src/sim/cities';
import { applyCombat, updateElimination } from '../../src/sim/combat';
import { applyCommand } from '../../src/sim/commands';
import { openWar } from '../../src/sim/wars';
import { razeCityAt } from '../../src/sim/diplomacy';
import { type City, type GameState, barbarianPlayer, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { newGame } from './newGameHelpers';
import mainSource from '../../src/main.ts?raw';
import openingSource from '../../mockups/court-rooms/opening.js?raw';

const PLAYERS = [
  { name: 'A', color: '#a00' },
  { name: 'B', color: '#00a' },
  { name: 'C', color: '#0a0' },
];

function world(barbarians = true, seats = 3): GameState {
  const state = newGame({ seed: 4, sizeName: 'standard', players: PLAYERS.slice(0, seats), ...(barbarians ? { barbarians: true } : {}) });
  for (const tile of state.map.tiles) {
    tile.terrain = 'grassland';
    tile.feature = 'none';
    delete tile.discovery;
    delete tile.resource;
  }
  state.units = [];
  state.camps = [];
  openWar(state, 0, 1);
  bumpRevision(state);
  return state;
}

function at(state: GameState, col: number, row: number) {
  return state.map.tiles.find((tile) => tile.col === col && tile.row === row)!;
}

function take(state: GameState, town: City): void {
  town.hp = 1;
  const striker = createUnit(state, 0, 'swordsman', town.col - 1, town.row);
  bumpRevision(state);
  expect(applyCombat(state, striker.id, { col: town.col, row: town.row }).ok).toBe(true);
  expect(town.ownerId).toBe(0);
}

describe('an empire that loses its last city', () => {
  it('falls at once, and its units join the barbarians where they stand', () => {
    const state = world();
    foundCityAt(state, 0, at(state, 4, 4));
    foundCityAt(state, 2, at(state, 4, 12));
    const first = foundCityAt(state, 1, at(state, 14, 4))!;
    const last = foundCityAt(state, 1, at(state, 14, 12))!;
    const guard = createUnit(state, 1, 'archer', 20, 12);
    const settler = createUnit(state, 1, 'settler', 21, 12);
    const trader = createUnit(state, 1, 'trader', 22, 12);
    take(state, first);
    expect(playerById(state, 1)!.eliminated).toBe(false);
    expect(guard.ownerId).toBe(1);
    take(state, last);
    expect(playerById(state, 1)!.eliminated).toBe(true);
    expect(state.turnEnded[1]).toBe(true);
    const wild = barbarianPlayer(state)!;
    expect(guard.ownerId).toBe(wild.id);
    expect(settler.ownerId).toBe(wild.id);
    expect([guard.col, guard.row]).toEqual([20, 12]);
    expect(state.units.some((unit) => unit.id === trader.id)).toBe(false);
    expect(state.units.some((unit) => unit.ownerId === 1)).toBe(false);
    // Two empires are left, so nobody has won yet.
    expect(state.winnerId).toBeNull();
  });

  it('lets the barbarians play every kind of unit they take, for ten turns', () => {
    const state = world();
    foundCityAt(state, 0, at(state, 4, 4));
    foundCityAt(state, 2, at(state, 4, 12));
    const last = foundCityAt(state, 1, at(state, 14, 12))!;
    (['warrior', 'scout', 'catapult', 'knight', 'worker', 'settler', 'prophet', 'apostle', 'greatPerson'] as const).forEach((type, step) =>
      createUnit(state, 1, type, 20 + step, 14),
    );
    for (const row of [17, 18]) for (let col = 0; col < state.map.width; col += 1) at(state, col, row).terrain = 'coast';
    createUnit(state, 1, 'trireme', 20, 18);
    take(state, last);
    expect(state.units.filter((unit) => unit.ownerId === barbarianPlayer(state)!.id)).toHaveLength(10);
    for (let turn = 0; turn < 10; turn += 1) {
      for (const id of [0, 2]) {
        const player = playerById(state, id)!;
        if (player.eliminated || state.turnEnded[id]) continue;
        const ended = applyCommand(state, { type: 'endTurn', playerId: id });
        expect(ended.ok, JSON.stringify(ended)).toBe(true);
      }
    }
    expect(state.turn).toBe(11);
  });

  it('falls when it razes its only city, and the last empire left wins', () => {
    const state = world(true, 2);
    foundCityAt(state, 0, at(state, 4, 4));
    const only = foundCityAt(state, 1, at(state, 14, 4))!;
    createUnit(state, 1, 'warrior', 20, 4);
    razeCityAt(state, only);
    expect(playerById(state, 1)!.eliminated).toBe(true);
    expect(state.winnerId).toBe(0);
  });

  it('takes the units off the board in a game without barbarians', () => {
    const state = world(false);
    foundCityAt(state, 0, at(state, 4, 4));
    foundCityAt(state, 2, at(state, 4, 12));
    const last = foundCityAt(state, 1, at(state, 14, 4))!;
    createUnit(state, 1, 'archer', 20, 4);
    take(state, last);
    expect(playerById(state, 1)!.eliminated).toBe(true);
    expect(state.units.some((unit) => unit.ownerId === 1)).toBe(false);
  });
});

describe('an empire that has never held a city', () => {
  it('stays in the game while it has a unit', () => {
    const state = world();
    foundCityAt(state, 0, at(state, 4, 4));
    foundCityAt(state, 2, at(state, 4, 12));
    const settler = createUnit(state, 1, 'settler', 20, 4);
    updateElimination(state);
    expect(playerById(state, 1)!.eliminated).toBe(false);
    expect(settler.ownerId).toBe(1);
  });
});

describe('the two places that start a game', () => {
  it('both ask for barbarians and independent towns', () => {
    for (const text of [mainSource, openingSource]) {
      expect(text).toMatch(/\n\s+barbarians: true,/);
      expect(text).toMatch(/\n\s+independents: true,/);
    }
  });
});

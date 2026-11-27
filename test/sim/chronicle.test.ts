import { describe, expect, it } from 'vitest';

import {
  CHRONICLE_MEASURES,
  chronicleFigure,
  chronicleFigures,
  chronicleRows,
  recordChronicle,
} from '../../src/sim/chronicle';
import { type Command } from '../../src/sim/commands';
import { type Game, dispatch, replay } from '../../src/sim/game';
import { readEmpireRates } from '../../src/sim/readings';
import { explainScore, foldScore } from '../../src/sim/score';
import { type GameConfig, SCHEMA_VERSION, citiesOf, realPlayers } from '../../src/sim/state';
import { END_OF_TURN_PHASES, runEndOfTurn } from '../../src/sim/turn';
import { createGame, newGame } from './newGameHelpers';

/**
 * **The chronicle's rows** (`src/sim/chronicle.ts`, schema 276): one row a
 * turn, eleven whole numbers for each empire still in the game, written by one
 * phase near the end of the turn. No rule reads them, a replay writes the same
 * rows, and a state made before the field starts its list at its next turn.
 */

function config(over: Partial<GameConfig> = {}): GameConfig {
  return {
    seed: 4242,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00', isHuman: true },
      { name: 'Bors', color: '#00a', isHuman: false },
    ],
    ...over,
  };
}

/** Every seat founds its first town where its settler stands. */
function foundTowns(game: Game): void {
  for (const player of game.state.players) {
    const settler = game.state.units.find((unit) => unit.ownerId === player.id && unit.type === 'settler');
    if (settler === undefined) continue;
    const result = dispatch(game, { type: 'foundCity', playerId: player.id, settlerUnitId: settler.id } as Command);
    expect(result.ok, `seat ${player.id} founds a town`).toBe(true);
  }
}

/** Every seat ends its turn, `count` times. */
function endTurns(game: Game, count: number): void {
  for (let turn = 0; turn < count; turn += 1) {
    for (const player of game.state.players) {
      expect(dispatch(game, { type: 'endTurn', playerId: player.id }).ok).toBe(true);
    }
  }
}

describe('the chronicle field', () => {
  it('starts empty, and the save version moved for it', () => {
    expect(newGame(config()).chronicle).toEqual([]);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(276);
  });

  it('is written by one phase, after every phase that moves a figure', () => {
    const names = END_OF_TURN_PHASES.map((phase) => phase.name);
    expect(names.filter((name) => name === 'chronicle')).toHaveLength(1);
    const at = names.indexOf('chronicle');
    for (const before of ['collectYields', 'growCities', 'advanceProduction', 'wagers', 'census', 'expandBorders', 'unrest', 'projections']) {
      expect(names.indexOf(before), before).toBeLessThan(at);
    }
    // Only the wake and the fog come after it, and neither moves a figure.
    expect(names.slice(at + 1)).toEqual(['wakeSleepers', 'refreshVisibility']);
  });
});

describe('a row', () => {
  it('holds eleven whole numbers for each empire, read from the game’s own readings', () => {
    const game = createGame(config());
    foundTowns(game);
    endTurns(game, 3);
    const rows = chronicleRows(game.state);
    const last = rows[rows.length - 1]!;
    expect(last.seats.map((entry) => entry.playerId)).toEqual(realPlayers(game.state).map((player) => player.id));
    for (const entry of last.seats) {
      expect(entry.figures).toHaveLength(CHRONICLE_MEASURES.length);
      expect(entry.figures.every((value) => Number.isInteger(value))).toBe(true);
    }
    // The figures now are the readings now: the score is the Standings' own
    // total and the yields are the top bar's rates.
    const seat = 0;
    const figures = chronicleFigures(game.state, seat);
    const entry = { playerId: seat, figures };
    expect(chronicleFigure(entry, 'score')).toBe(Math.floor(foldScore(explainScore(game.state, seat))));
    expect(chronicleFigure(entry, 'science')).toBe(Math.floor(readEmpireRates(game.state, seat).sciencePerTurn ?? 0));
    expect(chronicleFigure(entry, 'towns')).toBe(citiesOf(game.state, seat).length);
    expect(chronicleFigure(entry, 'towns')).toBe(1);
    expect(chronicleFigure(entry, 'citizens')).toBeGreaterThanOrEqual(1);
  });

  it('is written once a turn, with the turn that ended', () => {
    const game = createGame(config());
    foundTowns(game);
    const start = game.state.turn;
    endTurns(game, 4);
    const turns = chronicleRows(game.state).map((row) => row.turn);
    expect(turns).toEqual([start, start + 1, start + 2, start + 3]);
  });

  it('leaves out an empire that is out of the game', () => {
    const state = newGame(config());
    state.players[1]!.eliminated = true;
    runEndOfTurn(state);
    const rows = chronicleRows(state);
    expect(rows[rows.length - 1]!.seats.map((entry) => entry.playerId)).toEqual([0]);
  });

  it('reads zero for a measure an old row lacks', () => {
    expect(chronicleFigure({ playerId: 0, figures: [5, 1] }, 'wonders')).toBe(0);
    expect(chronicleFigure({ playerId: 0, figures: [5, 1] }, 'food')).toBe(1);
  });
});

describe('determinism', () => {
  it('writes the same rows on a replay of the same log', () => {
    const game = createGame(config());
    foundTowns(game);
    endTurns(game, 5);
    const again = replay(game.config, game.log);
    expect(again.chronicle).toEqual(game.state.chronicle);
    expect(again.chronicle).toHaveLength(5);
  });

  it('touches no rule: the generator and every other field are as they were', () => {
    const state = newGame(config());
    const before = structuredClone(state);
    recordChronicle(state);
    expect(state.chronicle).toHaveLength(1);
    state.chronicle = before.chronicle;
    expect(state).toEqual(before);
  });

  it('starts a list for a state made before the field', () => {
    const state = newGame(config());
    delete state.chronicle;
    expect(chronicleRows(state)).toEqual([]);
    recordChronicle(state);
    expect(chronicleRows(state).map((row) => row.turn)).toEqual([state.turn]);
  });
});

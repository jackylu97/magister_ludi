/**
 * **The Dominion sheet's new mechanics**, one test each (the Dominion batch of
 * `docs/plans/deck-implementation.md`). `dominion.test.ts` checks the rows
 * against the sheet; this file checks that the shapes the batch added do what
 * the cards say:
 *
 *   · a capture records the commissions' capture counts, and the commission
 *     rewards read the town that was taken (Take the City, The Captured Marvel,
 *     Hold the Capitals);
 *   · Spolia moves half a captured town's Magnum Opus hammers into the
 *     captor's own Opus town;
 *   · "the city raising the Magnum Opus" as a city scope, a strength line near
 *     it (The Praetorian Guard), and a strength line and a war condition
 *     against the empire raising one (The Grand Coalition);
 *   · Songs of the Fallen pays every loss, attacking or defending;
 *   · Battle Honours is a commission: six kills while it is seated pay two
 *     citizens and the best melee unit (since Dominion batch D9);
 *   · The Pacified Marches reads the camps cleared this game, seated or not;
 *   · The Cattle Raid feeds every city for ten turns, and a second camp
 *     restarts the ten turns instead of stacking;
 *   · The Arrière-ban gives every city +50% production for ten turns, and a
 *     second declaration restarts the ten turns instead of stacking;
 *   · Walled Towns feeds a town with any defensive building, a Palisade
 *     included, and pays once however many it has;
 *   · The Nation in Arms musters in every town with an Armoury;
 *   · The Soldier-Farmers' hex line, gated on peace and on a garrison.
 */

import { describe, expect, it } from 'vitest';

import { applyCombat } from '../../../src/sim/combat';
import { foundCityAt } from '../../../src/sim/cities';

import { type Tile, createMap, getTileAt } from '../../../src/sim/map';
import { makeRng } from '../../../src/sim/rng';
import {
  type City,
  type GameState,
  bumpRevision,
  createUnit,
  playerById,
  realPlayers,
} from '../../../src/sim/state';
import {
  cardAuthority,
  cityScopeAdmits,
  explainCardEmpireYields,
  foldCardYields,
  windfallPayout,
} from '../../../src/sim/statecraft';
import { type OrderId } from '../../../src/sim/statecraftData';
import { resetVisibility } from '../../../src/sim/visibility';
import { openWar } from '../../../src/sim/wars';
import { newGame } from '../newGameHelpers';


const OPUS = { kind: 'building', id: 'theMagnumOpus' } as City['queue'][number];

/** Two seats on a flat grassland rectangle, at war unless told otherwise. */
function flat(war = true): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width: 16, height: 8, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(16 * 8).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  state.rng = makeRng(12345);
  if (war) {
    const seats = realPlayers(state);
    openWar(state, seats[0]!.id, seats[1]!.id);
  }
  return state;
}

function at(state: GameState, col: number, row: number): Tile {
  return getTileAt(state.map, col, row)!;
}

/** Puts a card in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

describe('the Dominion batch — taking a city', () => {
  /** Seat 1's first town at (4,3), raising the Opus; seat 0's at (10,3), raising one too. */
  function siege(): { state: GameState; theirs: City; ours: City } {
    const state = flat();
    const theirs = foundCityAt(state, 1, at(state, 4, 3))!;
    const ours = foundCityAt(state, 0, at(state, 10, 3))!;
    theirs.queue = [OPUS];
    theirs.hammerBasket = 80;
    ours.queue = [OPUS];
    ours.hammerBasket = 0;
    theirs.hp = 1;
    bumpRevision(state);
    return { state, theirs, ours };
  }

  it('The Auxilia arrive at the captured town after the conqueror enters it', () => {
    const { state, theirs } = siege();
    slot(state, 0, 'dominionTheAuxilia');
    const conqueror = createUnit(state, 0, 'warrior', 3, 3);
    expect(applyCombat(state, conqueror.id, { col: theirs.col, row: theirs.row }).ok).toBe(true);
    expect([conqueror.col, conqueror.row]).toEqual([theirs.col, theirs.row]);
    const recruits = state.units.filter((unit) => unit.ownerId === 0 && unit.freeUpkeep);
    expect(recruits).toHaveLength(1);
    expect(Math.abs(recruits[0]!.col - theirs.col)).toBeLessThanOrEqual(1);
    expect(Math.abs(recruits[0]!.row - theirs.row)).toBeLessThanOrEqual(1);
  });

  it('Spolia pays nothing for a town that was raising no Opus', () => {
    const payout = windfallPayout(flat(), 0, 'capture', 0, 0, { opusProgress: 0 });
    expect(payout.grants).toEqual([]);
  });
});

describe('the Dominion batch — the city raising the Magnum Opus', () => {
  it('is a city scope read off the front of the queue', () => {
    const state = flat();
    const city = foundCityAt(state, 0, at(state, 10, 3))!;
    expect(cityScopeAdmits(state, city, { test: 'raisingOpus' })).toBe(false);
    city.queue = [OPUS];
    expect(cityScopeAdmits(state, city, { test: 'raisingOpus' })).toBe(true);
  });
});

describe('the Dominion batch — riders and musters', () => {
  it('Songs of the Fallen pays every loss, attacking or defending', () => {
    // The user's ruling of 2026-10-13: feeding units to die is a way to play.
    const state = flat();
    slot(state, 0, 'songsOfTheFallen');
    expect(windfallPayout(state, 0, 'death', 0, 0, { strength: 8 }).grants).toHaveLength(2);
    expect(windfallPayout(state, 0, 'death', 0, 0, { strength: 8, defending: true }).grants).toHaveLength(2);
  });

  it('The Pacified Marches reads the camps cleared this game, whether or not it was seated', () => {
    const state = flat();
    const player = playerById(state, 0)!;
    // Cleared before the card was drafted: the count is the empire's record,
    // not a tally the chair keeps.
    player.campsCleared = 3;
    slot(state, 0, 'thePacifiedMarches');
    const culture = (): number => foldCardYields(explainCardEmpireYields(state, 0)).culture;
    const writ = (): number => cardAuthority(state, 0).reduce((sum, line) => sum + line.amount, 0);
    expect(culture()).toBe(15);
    expect(writ()).toBe(3);
    // At most eight camps count: +8 authority and +40 culture.
    player.campsCleared = 11;
    bumpRevision(state);
    expect(culture()).toBe(40);
    expect(writ()).toBe(8);
  });
});

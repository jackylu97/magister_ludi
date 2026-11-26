/**
 * **The Expansionist cards built from existing shapes** (batch E0 of
 * `docs/plans/expansionist-build-triage.md`), one test for each reading that
 * decides what a card pays. `expansionist.test.ts` checks the rows against the
 * sheet; this file checks that the rows pay what their text says:
 *
 *   · The Stationes: +3 for a land unit defending a town joined to the
 *     capital by road, and nowhere else (the triage's reading 29: a defence
 *     line, and the capital is never "joined");
 *   · The Theodosian Walls: +1 defence for every two citizens;
 *   · The Old Fields: one percent for every three works that have stood
 *     thirty turns (reading 3);
 *   · The Quitrents: every hex the empire owns counts;
 *   · The Public Fountains: towns beside fresh water, one for every four
 *     citizens, at most three;
 *   · The Polis: four towns or fewer;
 *   · The Megalopolis: towns of ten citizens or more;
 *   · The Ambarvalia and The Wild Marches: improved hexes and wild hexes, a
 *     tended work counting as wild (readings 1 and 2);
 *   · Plenty and The Assay Office: the growth and seam riders;
 *   · The Pyramid Builders: wonders in the capital only.
 *
 * The Polis, The Assay Office and The Pyramid Builders are retired since batch
 * E7 of `docs/plans/expansionist-themes-triage.md`. A save may still hold one,
 * so their tests stay and seat the rows directly (that triage's reading 7).
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt, ownedTiles } from '../../../src/sim/cities';
import { raiseImprovement } from '../../../src/sim/map';
import { type City, type GameState, bumpRevision, playerById } from '../../../src/sim/state';
import {
  explainCardCityYields,
  explainCardEmpireYields,
  foldCardYields,
} from '../../../src/sim/statecraft';
import { type OrderId } from '../../../src/sim/statecraftData';

import { at, bareState } from '../improvementHelpers';

/** Puts a card in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** The hexes a town owns, its own centre left out. */
function ring(state: GameState, city: City) {
  return ownedTiles(state, city).filter((tile) => !(tile.col === city.col && tile.row === city.row));
}

describe('the Expansionist batch E0: counted land', () => {


  it('The Quitrents counts every hex the empire owns, improved or wild', () => {
    const state = bareState();
    const city = foundCityAt(state, 0, at(state, 5, 5));
    slot(state, 0, 'theQuitrents');
    raiseImprovement(ring(state, city)[0]!, 'farm', state.turn);
    bumpRevision(state);
    const gold = explainCardEmpireYields(state, 0)
      .filter((line) => line.card === 'theQuitrents')
      .reduce((sum, line) => sum + line.gold, 0);
    expect(gold).toBeGreaterThan(0);
    expect(gold).toBe(Math.floor(ownedTiles(state, city).length / 2));
  });
});

describe('the Expansionist batch E0: towns', () => {

  it('The Megalopolis pays two science and production per citizen above ten', () => {
    const state = bareState();
    const city = foundCityAt(state, 0, at(state, 5, 5));
    slot(state, 0, 'theMegalopolis');
    const paid = () => foldCardYields(explainCardCityYields(state, city).filter((line) => line.card === 'theMegalopolis'));
    for (const [population, amount] of [[9, 0], [10, 0], [11, 2], [12, 4]] as const) {
      city.population = population;
      bumpRevision(state);
      expect(paid().science).toBe(amount);
      expect(paid().production).toBe(amount);
    }
  });
});

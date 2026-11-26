/**
 * **The Expansionist levy cards** (batch E1 of
 * `docs/plans/expansionist-build-triage.md`). `expansionist.test.ts` checks the
 * rows against the sheet; this file checks what the cards do:
 *
 *   · "Needs a levy": the gated cards are dealt only to a seat that holds a card
 *     granting a levy, seated or not (the triage's reading 5);
 *   · the new uses: a worker (The Work Gangs), a settler (The Colonists) and
 *     hammers for the nearest other town building a world wonder (The
 *     Builders' Levy, reading 9). The fourth, science (The Terraces of Moray),
 *     went in batch R1, when the card became a rider on a levy's production;
 *   · the record of citizens levied, and The Labour Rolls' count of it;
 *   · what a levy leaves behind: The Labour Feasts' culture and The Gleaners'
 *     food, for ten turns, at most once every ten turns;
 *   · The Mit'a's citizen coming home twenty turns later, with no growth
 *     riders, and not to a town that changed hands (reading 12);
 *   · The Slack Season's turns with no wait (reading 11);
 *   · The Trained Bands' Veteran start for a levied military unit (reading 13),
 *     and The General Levy's conscripts, which pay their own upkeep since
 *     batch DS3 removed the rebate.
 */

import { describe, expect, it } from 'vitest';

import { applyCommand, type Command } from '../../../src/sim/commands';
import { foundCityAt, growthThreshold, refreshCityDerived } from '../../../src/sim/cities';
import { createGame } from '../newGameHelpers';
import { type Game } from '../../../src/sim/game';
import { levyError, levyOptions, returnLeviedCitizens } from '../../../src/sim/levies';

import {
  type City,
  type GameState,
  type Player,
  bumpRevision,
  playerById,
} from '../../../src/sim/state';
import {
  cardUpkeepRebateLines,
  eligibleFor,
  holdsLevyGrant,
} from '../../../src/sim/statecraft';
import {
  type OrderId,
  DECK_FILE_ORDERS,
  TIER_LADDER,
  orderDef,
  orderIsDealt,
} from '../../../src/sim/statecraftData';
import { TECH_IDS, type TechId, techDef } from '../../../src/sim/techData';
import { unitDef } from '../../../src/sim/unitData';
import { at, bareState } from '../improvementHelpers';

/** Puts a card in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

/** One town of the given size for seat 0 on the bare board, with an empty queue. */
function town(state: GameState, col: number, row: number, population: number): City {
  const city = foundCityAt(state, 0, at(state, col, row));
  city.population = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

function levy(state: GameState, city: City, use: string): ReturnType<typeof applyCommand> {
  return applyCommand(state, { type: 'levyCitizen', playerId: 0, cityId: city.id, use } as Command);
}

describe('the Expansionist batch E1: the levy gate', () => {
  /** A duel with decks, for the draft's own reading of the gate. */
  function seated(): Game {
    return createGame({
      seed: 11,
      sizeName: 'duel',
      players: [
        { name: 'Ada', color: '#d4502e', isHuman: true, leader: 'pachacuti' },
        { name: 'Bors', color: '#3a7fe8', leader: 'qinShiHuang' },
      ],
    });
  }

  /** Opens every band for this seat: the ladder's last rung and the last age. */
  function openEveryBand(player: Player): void {
    player.statecraft.drafts = TIER_LADDER[TIER_LADDER.length - 1]!.drafts;
    for (const tech of TECH_IDS) {
      if (techDef(tech).age === 4 && !player.techsResearched.includes(tech)) {
        player.techsResearched.push(tech as TechId);
        break;
      }
    }
  }

  it('deals the cards marked "Needs a levy" only to a seat holding a card that grants one', () => {
    const g = seated();
    const seat = playerById(g.state, 0)!;
    openEveryBand(seat);
    const gated = DECK_FILE_ORDERS.expansionist.filter(
      (id) => orderDef(id).needsLevy === true && orderIsDealt(id),
    );
    // Batch DS1 (`docs/plans/deck-simplification-2026-11-10.md`) retired The
    // Labour Feasts, The Labour Rolls, The Slack Season and The Trained Bands,
    // so three gated cards are left to deal.
    expect(gated).toEqual(expect.arrayContaining(['theTerracesOfMoray', 'seasonalLevies', 'theMita']));
    const everyBand = (): OrderId[] =>
      TIER_LADDER.flatMap((rung) => eligibleFor(g.state, seat, rung.drafts));
    expect(holdsLevyGrant(g.state, 0)).toBe(false);
    const shut = everyBand();
    for (const id of gated) expect(shut, id).not.toContain(id);
    // A card with a levy row that names no use grants no levy (Seasonal Levies
    // reacts to a levy and buys nothing).
    seat.statecraft.orders.push('seasonalLevies' as OrderId);
    expect(holdsLevyGrant(g.state, 0)).toBe(false);
    // A levy card in the collection, not in a chair, opens the gate.
    seat.statecraft.orders.push('levyOfTheLand' as OrderId);
    expect(holdsLevyGrant(g.state, 0)).toBe(true);
    const open = everyBand();
    for (const id of gated) {
      if (seat.statecraft.orders.includes(id)) continue;
      expect(open, id).toContain(id);
    }
  });
});

describe('the Expansionist batch E1: the new levy uses', () => {

  it('The Colonists raises a settler from a town of six', () => {
    const state = bareState();
    const city = town(state, 5, 5, 6);
    slot(state, 0, 'theColonists');
    const before = state.units.length;
    expect(levy(state, city, 'settler').ok).toBe(true);
    const raised = state.units.slice(before);
    expect(raised).toHaveLength(1);
    expect(unitDef(raised[0]!.type).foundsCity).toBe(true);
    expect(raised[0]!.levied).toBe('settler');
    // A town of five may not.
    city.population = 5;
    state.turn += 5;
    bumpRevision(state);
    expect(levyError(state, 0, city, 'settler')).toMatch(/at least 6 citizens/);
  });

  it('The Terraces of Moray pays science equal to half a levy\'s production, and nothing for a levy with none (batch R1)', () => {
    // The user's ruling of 2026-11-11 (`docs/flags.md` item (jjjjjjj)): "a levy
    // also grants science equal to half its production". The card rides the
    // `levy` moment and grants no levy of its own, so it needs a levy card.
    const state = bareState();
    const city = town(state, 5, 5, 6);
    slot(state, 0, 'theTerracesOfMoray');
    expect(orderDef('theTerracesOfMoray' as OrderId).needsLevy).toBe(true);
    expect(levyOptions(state, 0, city)).toEqual([]);
    slot(state, 0, 'levyOfTheLand');
    const [line] = levyOptions(state, 0, city);
    expect(line!.use).toBe('production');
    const hammers = growthThreshold(5);
    expect(line!.hammers).toBe(hammers);
    const player = playerById(state, 0)!;
    player.researching = null;
    player.researchQueue = [];
    const pool = player.sciencePool;
    expect(levy(state, city, 'production').ok).toBe(true);
    expect(player.sciencePool).toBe(pool + hammers / 2);
    // A levy that raises a unit pays no production, so no science.
    const other = town(state, 10, 5, 6);
    slot(state, 0, 'theMusterOfTheFields');
    const before = player.sciencePool;
    const muster = levy(state, other, 'muster');
    expect(muster.ok, muster.ok ? '' : muster.error).toBe(true);
    expect(player.sciencePool).toBe(before);
  });
});

describe('the Expansionist batch E1: the record and what a levy leaves', () => {

  it('The Mit\'a sends the citizen home twenty turns later, with no growth riders', () => {
    const state = bareState();
    const city = town(state, 5, 5, 8);
    slot(state, 0, 'levyOfTheLand');
    slot(state, 0, 'theMita');
    // Granary Levies pays fifteen hammers for a growth; a return is not one.
    slot(state, 0, 'expansionistGranaryLevies');
    const start = state.turn;
    expect(levy(state, city, 'production').ok).toBe(true);
    expect(city.population).toBe(7);
    expect(city.levy?.returns).toEqual([{ turn: start + 20, ownerId: 0 }]);
    const basket = city.hammerBasket;
    state.turn = start + 19;
    returnLeviedCitizens(state);
    expect(city.population).toBe(7);
    state.turn = start + 20;
    returnLeviedCitizens(state);
    expect(city.population).toBe(8);
    expect(city.levy?.returns).toBeUndefined();
    expect(city.hammerBasket).toBe(basket);
  });

  it('The Mit\'a sends nobody home to a town that changed hands', () => {
    const state = bareState();
    const city = town(state, 5, 5, 8);
    slot(state, 0, 'levyOfTheLand');
    slot(state, 0, 'theMita');
    const start = state.turn;
    expect(levy(state, city, 'production').ok).toBe(true);
    city.ownerId = 1;
    state.turn = start + 20;
    returnLeviedCitizens(state);
    expect(city.population).toBe(7);
    expect(city.levy?.returns).toBeUndefined();
  });
});

describe('the Expansionist batch E1: units a levy raises', () => {

  it('The General Levy\'s conscripts pay their own upkeep (batch DS3 removed the rebate)', () => {
    expect(orderDef('theGeneralLevy' as OrderId).effects).toEqual([
      { kind: 'levy', use: 'conscript', everyAtWar: 2 },
    ]);
    const state = bareState();
    const city = town(state, 5, 5, 8);
    slot(state, 0, 'theGeneralLevy');
    const rebate = (): number =>
      cardUpkeepRebateLines(state, 0, () => 1)
        .filter((line) => line.card === 'theGeneralLevy')
        .reduce((sum, line) => sum + line.gold, 0);
    expect(levy(state, city, 'conscript').ok).toBe(true);
    const conscript = state.units[state.units.length - 1]!;
    expect(conscript.levied).toBe('conscript');
    expect(rebate()).toBe(0);
  });
});

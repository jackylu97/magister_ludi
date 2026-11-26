import { useFixtures } from '../dominionRanksFixtures';
useFixtures();
/**
 * **Dominion batch D1, "ranks: earning them"** (`docs/plans/dominion-build-triage.md`).
 * `dominion.test.ts` checks the eleven rows against the sheet; this file checks
 * that the shapes the batch added do what the cards say:
 *
 *   · earning a rank is a moment: `settleRanksEarned` keeps the lifetime record
 *     (`Player.ranksEarned`), counts the tally and pays the riders on the
 *     `rankEarned` occasion, once for each rank, in a fight as well as anywhere
 *     else (Honours of the Legion, Up Through the Ranks, Rule input 1,
 *     The Veterans' Roll);
 *   · the drill phase: units in towns every third turn (Rule input 2),
 *     units beside a great general (The Tactica), added up and written once.
 *     The Regimental Schools drilled garrisoned units every turn until batch
 *     DS2, and The Tactica paid science for a rank; both clauses are cut;
 *   · a unit gained with experience or a rank (The Training Cadre, The Drill
 *     Masters), which counts as earning the rank, and only for units gained;
 *   · a levy row with a town scope and a starting rank (The Devshirme), and the
 *     row that governs a use when two cards grant it;
 *   · a founding beside a military unit (The Armed Colony).
 */

import { describe, expect, it } from 'vitest';

import { applyCombat } from '../../../src/sim/combat';
import { foundCityAt, payOccasionRiders, realiseItem, settleRanksEarned } from '../../../src/sim/cities';
import { type GreatPersonId } from '../../../src/sim/greatPeopleData';

import { type Tile, createMap, getTileAt } from '../../../src/sim/map';
import { grantExperience, rankThreshold } from '../../../src/sim/ranks';
import { makeRng } from '../../../src/sim/rng';
import {
  type GameState,
  type Unit,
  bumpRevision,
  createUnit,
  playerById,
  realPlayers,
} from '../../../src/sim/state';
import {
  cardHappiness,
  describeCard,
  explainCardCityYields,
  explainCardPercentYields,
  foldCardYields,
  stripRefs,
  tallyOf,
} from '../../../src/sim/statecraft';
import { drillUnits } from '../../../src/sim/statecraft/evaluator';
import { type OrderId } from '../../../src/sim/statecraftData';
import { END_OF_TURN_PHASES } from '../../../src/sim/turn';
import { unitDef, unitStampStrength } from '../../../src/sim/unitData';
import { resetVisibility } from '../../../src/sim/visibility';
import { openWar } from '../../../src/sim/wars';
import { newGame } from '../newGameHelpers';

const VETERAN = rankThreshold('veteran');
const ELITE = rankThreshold('elite');
const GENERAL = 'ahmoseSonOfEbana' as GreatPersonId;

/** Two seats on a flat grassland rectangle, at peace unless told otherwise. */
function flat(war = false): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width: 16, height: 10, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(16 * 10).fill(null);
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

/** The strength the `rankEarned` occasion reports for a unit. */
function strengthOf(unit: Unit): number {
  return Math.max(0, unitDef(unit.type).combatStrength + unitStampStrength(unit));
}

/** Raises a unit by a card's grant and settles what it reached, as the drill does. */
function drill(state: GameState, unit: Unit, amount: number): void {
  settleRanksEarned(state, unit, grantExperience(state, unit, amount));
}

it('Huscarls doubles the per-unit bonus of an Elite, while a garrison presence still counts once', () => {
  const state = flat();
  const city = foundCityAt(state, 0, at(state, 4, 4));
  for (const id of ['martialLaw', 'dominionSwordAndPlough', 'theHuscarls']) slot(state, 0, id);
  const guard = createUnit(state, 0, 'warrior', city.col, city.row);
  for (const [rank, count] of [['veteran', 1], ['elite', 2]] as const) {
    guard.experience = rankThreshold(rank);
    bumpRevision(state);
    const lines = explainCardCityYields(state, city);
    expect(foldCardYields(lines.filter(row => row.card === 'martialLaw')).food).toBe(4 * count);
    expect(cardHappiness(state, 0).filter(row => row.card === 'martialLaw').reduce((sum, row) => sum + row.amount, 0)).toBe(2 * count);
    expect(foldCardYields(lines.filter(row => row.card === 'dominionSwordAndPlough')).production).toBe(2);
  }
  at(state, city.col + 1, city.row).terrain = 'coast';
  const ship = createUnit(state, 0, 'trireme', city.col, city.row);
  ship.experience = ELITE;
  bumpRevision(state);
  const lines = explainCardCityYields(state, city);
  expect(foldCardYields(lines.filter(row => row.card === 'martialLaw')).food).toBe(16);
  expect(foldCardYields(lines.filter(row => row.card === 'dominionSwordAndPlough')).production).toBe(2);
});

describe('Dominion D1 — earning a rank is a moment', () => {
  it('keeps the record and the tally, and pays the riders once for each rank', () => {
    const state = flat();
    foundCityAt(state, 0, at(state, 4, 4));
    for (const id of ['theWarHallSchools', 'theTactica', 'upThroughTheRanks', 'commerceOpenMarket']) {
      slot(state, 0, id);
    }
    const player = playerById(state, 0)!;
    // Far up the ladder, so the culture paid stays in the pool rather than
    // buying a draft at once.
    player.statecraft.drafts = 25;
    const warrior = createUnit(state, 0, 'warrior', 6, 4);
    const science = player.sciencePool;
    const culture = player.culturePool;
    const renown = player.renownPool;
    const generals = player.renownByFamily.general ?? 0;

    // Straight from nothing to Elite: two ranks in one step.
    drill(state, warrior, ELITE);
    expect(warrior.experience).toBe(ELITE);
    expect(player.ranksEarned).toBe(2);
    const sc = player.statecraft;
    expect(tallyOf(sc, 'commerceOpenMarket' as OrderId)).toBe(2);
    // Honours of the Legion: science and culture equal to its strength, for
    // each rank. The Tactica paid 15 science for each rank until batch DS2
    // cut that clause, so it is seated here and pays nothing.
    const strength = strengthOf(warrior);
    expect(player.sciencePool - science).toBe(2 * strength);
    expect(player.culturePool - culture).toBe(2 * strength);
    // Up Through the Ranks: 250 renown for the Elite alone, favouring generals.
    expect(player.renownPool - renown).toBe(250);
    expect((player.renownByFamily.general ?? 0) - generals).toBe(250);
  });

  it('pays Up Through the Ranks for an Elite and never for a Veteran', () => {
    const state = flat();
    foundCityAt(state, 0, at(state, 4, 4));
    slot(state, 0, 'upThroughTheRanks');
    const player = playerById(state, 0)!;
    const warrior = createUnit(state, 0, 'warrior', 6, 4);
    const renown = player.renownPool;
    drill(state, warrior, VETERAN);
    expect(player.renownPool).toBe(renown);
    drill(state, warrior, ELITE - VETERAN);
    expect(player.renownPool - renown).toBe(250);
  });

  it('counts a rank earned in a fight, attacking or defending', () => {
    const state = flat(true);
    foundCityAt(state, 0, at(state, 2, 2));
    slot(state, 0, 'theWarHallSchools');
    const player = playerById(state, 0)!;
    const science = player.sciencePool;
    // Attacking: a spearman one point short of Veteran strikes a warrior and
    // lives, which is enough.
    const attacker = createUnit(state, 0, 'spearman', 5, 5);
    attacker.experience = VETERAN - 1;
    createUnit(state, 1, 'warrior', 6, 5);
    expect(applyCombat(state, attacker.id, { col: 6, row: 5 }).ok).toBe(true);
    expect(state.units).toContain(attacker);
    expect(attacker.experience).toBeGreaterThanOrEqual(VETERAN);
    expect(player.ranksEarned).toBe(1);
    // Defending: a spearman one point short of Veteran outlives a warrior's
    // blow, and the rank is its owner's, earned in the other side's command.
    const defender = createUnit(state, 0, 'spearman', 10, 5);
    defender.experience = VETERAN - 1;
    const raider = createUnit(state, 1, 'warrior', 11, 5);
    expect(applyCombat(state, raider.id, { col: 10, row: 5 }).ok).toBe(true);
    expect(state.units).toContain(defender);
    expect(defender.experience).toBeGreaterThanOrEqual(VETERAN);
    expect(player.ranksEarned).toBe(2);
    // Honours of the Legion paid each of them its strength.
    expect(player.sciencePool - science).toBe(strengthOf(attacker) + strengthOf(defender));
  });

  it('reads the record through The Veterans’ Roll, at most +30%', () => {
    const state = flat();
    const city = foundCityAt(state, 0, at(state, 4, 4))!;
    slot(state, 0, 'theVeteransRoll');
    const player = playerById(state, 0)!;
    const percent = (voice: string): number =>
      explainCardPercentYields(state, city)
        .filter((line) => line.yield === voice)
        .reduce((sum, line) => sum + line.percent, 0);
    expect(percent('science')).toBe(0);
    player.ranksEarned = 7;
    bumpRevision(state);
    expect(percent('science')).toBe(7);
    expect(percent('culture')).toBe(7);
    player.ranksEarned = 45;
    bumpRevision(state);
    expect(percent('science')).toBe(30);
  });
});

describe('Dominion D1 — the drill', () => {
  it('runs as a phase of its own, after religion and before the renown sweep', () => {
    const names = END_OF_TURN_PHASES.map((phase) => phase.name);
    expect(names.indexOf('drill')).toBe(names.indexOf('religion') + 1);
    expect(names.indexOf('renown')).toBe(names.indexOf('drill') + 1);
  });

  it('The Regimental Schools pay a town +6 science and +6 production for each garrisoned unit, and drill nobody', () => {
    const state = flat();
    const city = foundCityAt(state, 0, at(state, 4, 4))!;
    slot(state, 0, 'theRegimentalSchools');
    const science = (): number =>
      explainCardCityYields(state, city).reduce((sum, line) => sum + line.science, 0);
    expect(science()).toBe(0);
    const soldier = createUnit(state, 0, 'warrior', city.col, city.row);
    bumpRevision(state);
    expect(science()).toBe(6);
    expect(explainCardCityYields(state, city).reduce((sum, line) => sum + line.production, 0)).toBe(6);
    state.turn = 7;
    drillUnits(state);
    state.turn = 8;
    drillUnits(state);
    expect(soldier.experience).toBeUndefined();
  });

  it('adds two drills on one turn and announces the rank once', () => {
    // Rule input 2 drill the soldier in its town, and The Tactica drill
    // it again because a great general stands on the same hex. (The Regimental
    // Schools were the second drill until batch DS2.)
    const state = flat();
    const city = foundCityAt(state, 0, at(state, 4, 4))!;
    slot(state, 0, 'commerceSaltTithes');
    slot(state, 0, 'theTactica');
    createUnit(state, 0, 'greatPerson', city.col, city.row, GENERAL);
    const soldier = createUnit(state, 0, 'warrior', city.col, city.row);
    soldier.experience = VETERAN - 2;
    state.turn = 9;
    drillUnits(state);
    expect(soldier.experience).toBe(VETERAN);
    expect(playerById(state, 0)!.ranksEarned).toBe(1);
  });

  it('The Tactica drills the units on or beside a great general, and no others', () => {
    const state = flat();
    foundCityAt(state, 0, at(state, 2, 2));
    slot(state, 0, 'theTactica');
    createUnit(state, 0, 'greatPerson', 8, 5, GENERAL);
    const escort = createUnit(state, 0, 'warrior', 8, 5);
    const beside = createUnit(state, 0, 'warrior', 9, 5);
    const far = createUnit(state, 0, 'warrior', 11, 5);
    // A rival's soldier beside the general is not drilled by it.
    const rival = createUnit(state, 1, 'warrior', 7, 5);
    state.turn = 3;
    drillUnits(state);
    expect(escort.experience).toBe(1);
    expect(beside.experience).toBe(1);
    expect(far.experience).toBeUndefined();
    expect(rival.experience).toBeUndefined();
  });
});

describe('Dominion D1 — units gained with experience', () => {
  it('The Training Cadre grants Veteran rank to a unit gained in a town with a Barracks', () => {
    const state = flat();
    const barracks = foundCityAt(state, 0, at(state, 4, 4))!;
    barracks.buildings.push('barracks' as never);
    const plain = foundCityAt(state, 0, at(state, 10, 4))!;
    slot(state, 0, 'drillManuals');
    const a = realiseItem(state, barracks, { kind: 'unit', id: 'warrior', tile: at(state, 4, 4) });
    const b = realiseItem(state, plain, { kind: 'unit', id: 'warrior', tile: at(state, 10, 4) });
    expect(state.units.find((unit) => unit.id === a.unitId)!.experience).toBe(VETERAN);
    expect(state.units.find((unit) => unit.id === b.unitId)!.experience).toBeUndefined();
  });

  it('A Barracks recruit who starts as a Veteran earns rank rewards', () => {
    const state = flat();
    const city = foundCityAt(state, 0, at(state, 4, 4))!;
    city.buildings.push('barracks');
    slot(state, 0, 'drillManuals');
    slot(state, 0, 'theWarHallSchools');
    const player = playerById(state, 0)!;
    const science = player.sciencePool;
    const made = realiseItem(state, city, { kind: 'unit', id: 'warrior', tile: at(state, 4, 4) });
    const warrior = state.units.find((unit) => unit.id === made.unitId)!;
    expect(warrior.experience).toBe(VETERAN);
    expect(player.ranksEarned).toBe(1);
    expect(player.sciencePool - science).toBe(strengthOf(warrior));
    // A settler has no rank to start at.
    const settler = realiseItem(state, city, { kind: 'unit', id: 'settler', tile: at(state, 4, 4) });
    expect(state.units.find((unit) => unit.id === settler.unitId)!.experience).toBeUndefined();
    // A unit that is not gained (a ruin's escort, a scenario's piece) starts with nothing.
    expect(createUnit(state, 0, 'warrior', 7, 7).experience).toBeUndefined();
  });

  it('The Drill Masters train garrisoned units every turn', () => {
    const state = flat();
    const town = foundCityAt(state, 0, at(state, 4, 4))!;
    slot(state, 0, 'theDrillMasters');
    const guard = createUnit(state, 0, 'warrior', town.col, town.row);
    const outside = createUnit(state, 0, 'warrior', 7, 4);
    for (const turn of [3, 4]) {
      state.turn = turn;
      drillUnits(state);
    }
    expect(guard.experience).toBe(2);
    expect(outside.experience).toBeUndefined();
  });

  it('The Field of Mars pays rank rewards only for the drafter’s fighting units', () => {
    const state = flat();
    foundCityAt(state, 0, at(state, 4, 4));
    const player = playerById(state, 0)!;
    slot(state, 0, 'theWarHallSchools');
    const soldier = createUnit(state, 0, 'warrior', 4, 4);
    const worker = createUnit(state, 0, 'worker', 4, 4);
    const rival = createUnit(state, 1, 'warrior', 7, 4);
    soldier.experience = VETERAN - 1;
    const science = player.sciencePool;
    slot(state, 0, 'dominionTheFieldOfMars');
    payOccasionRiders(state, player, 'tech');
    expect(soldier.experience).toBe(VETERAN + 1);
    expect(player.ranksEarned).toBe(1);
    expect(player.sciencePool - science).toBe(strengthOf(soldier));
    expect(worker.experience).toBeUndefined();
    expect(rival.experience).toBeUndefined();
  });
});

describe('Dominion D1 — the words', () => {
  it('describes each card in a first-time player’s words', () => {
    const said = (id: string): string[] => describeCard(id as never).map((c) => stripRefs(c.text));
    expect(said('commerceSaltTithes')).toEqual([
      'your combat units standing in one of your cities gain 1 experience every 3 turns',
    ]);
    expect(said('theDrillMasters')).toEqual(['your combat units standing in one of your cities gain 1 experience at the end of every turn']);
    expect(said('upThroughTheRanks')).toEqual([
      'one of your units becoming an Elite grants +250 renown, favouring a great general',
    ]);
  });
});

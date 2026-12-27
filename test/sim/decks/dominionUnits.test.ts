/**
 * **Dominion batch D5, "units gained and new moments"**
 * (`docs/plans/dominion-build-triage.md`). `dominion.test.ts` checks the rows
 * against the sheet. This file checks that the shapes the batch added do what
 * the cards say:
 *
 *   · a tally of every unit gained, free units included (The Gathering Host);
 *   · unit grants: the best melee unit, and each military unit a technology
 *     unlocks, in the capital or in each town a scope admits (The State Forges,
 *     The Armourers' Secret, The Open Muster, The Landsturm);
 *   · a unit raised when a card is drafted (The Sword of State, The Cleruchy);
 *   · three new moments: a draft passed, a captured town razed and a great
 *     person gained (The Open Muster, The Sack, The Mural Crown). The fourth,
 *     an attack from range, was The Longbowmen's until batch DS2 cut that
 *     clause, and the moment went with it;
 *   · a grant counted by a count (Valhalla, The Mural Crown);
 *   · science toward the technology of a unit killed (Copying the Enemy);
 *   · a free Order draft, at most once every ten turns (The New Code);
 *   · a muster that costs a citizen (Total Mobilisation);
 *   · a strength line beside a great general (The Landsturm).
 *
 * Dominion batch D9 retired The State Forges, The Armourers' Secret, The Open
 * Muster and The Cleruchy. A save may still hold any of them, so their shapes
 * are still checked here by seating them directly.
 */

import { afterEach, describe, expect, it } from 'vitest';

import { valueContext } from '../../../src/ai/bot';
import { scoreCard } from '../../../src/ai/council';
import { foundCityAt, raiseFreeUnit, unitProductionCost } from '../../../src/sim/cities';
import { applyCombat, previewCombat } from '../../../src/sim/combat';
import { applyCommand } from '../../../src/sim/commands';

import { settleGreatPersonChoice } from '../../../src/sim/greatPeople';
import { type Tile, createMap, getTileAt } from '../../../src/sim/map';
import { rankOf, rankThreshold } from '../../../src/sim/ranks';
import { makeRng } from '../../../src/sim/rng';
import { bumpEconomy } from '../../../src/sim/slate';
import {
  type City,
  type GameState,
  type Player,
  type Unit,
  addBuilding,
  bumpRevision,
  createUnit,
  playerById,
  realPlayers,
} from '../../../src/sim/state';
import {
  cardUnitStat,
  describeCard,
  eligibleFor,
  explainCardEmpireYields,
  foldCardYields,
  stripRefs,
  windfallPayout,
} from '../../../src/sim/statecraft';
import { type CardEffect, type DoctrineId, type OrderId } from '../../../src/sim/statecraftData';
import { lendDoctrineEffects } from '../statecraftHelpers';

import { fullMovement } from '../../../src/sim/units';
import { resetVisibility } from '../../../src/sim/visibility';
import { openWar } from '../../../src/sim/wars';
import { newGame } from '../newGameHelpers';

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

function seat(state: GameState, id: number): Player {
  return playerById(state, id)!;
}

/** Puts an Order in a chair for this seat, the way the reading sees it. */
function slot(state: GameState, playerId: number, id: string): void {
  const sc = seat(state, playerId).statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  touch(state);
}

/** Gives this seat a Doctrine, as a chosen offer does. */
function hold(state: GameState, playerId: number, id: string): void {
  seat(state, playerId).statecraft.doctrines.push(id as DoctrineId);
  touch(state);
}

/** Re-reads the board after a write the test made by hand. */
function touch(state: GameState): void {
  bumpRevision(state);
  bumpEconomy(state);
}

/**
 * Holds a draft open, so culture a test pays stays in the pool where the test
 * can read it (a waiting draft stops the next one from spending it).
 */
function holdDraftOpen(state: GameState, playerId: number): void {
  const player = seat(state, playerId);
  player.statecraft.pendingOrder = { options: eligibleFor(state, player).slice(0, 1) };
}

/** Seat 0's units of one type standing on the town's hex or beside it. */
function unitsNear(state: GameState, city: City, type: string): Unit[] {
  return state.units.filter(
    (unit) =>
      unit.ownerId === city.ownerId &&
      unit.type === type &&
      Math.abs(unit.col - city.col) <= 1 &&
      Math.abs(unit.row - city.row) <= 1,
  );
}

/** Seat 1's town at (6, 4), taken by seat 0's warrior. Seat 0's capital is at (1, 1). */
function captured(state: GameState): { city: City; home: City } {
  const home = foundCityAt(state, 0, at(state, 1, 1))!;
  foundCityAt(state, 1, at(state, 13, 7));
  const city = foundCityAt(state, 1, at(state, 6, 4))!;
  city.population = 6;
  city.hp = 1;
  const raider = createUnit(state, 0, 'warrior', 5, 4);
  touch(state);
  expect(applyCombat(state, raider.id, { col: 6, row: 4 }).ok).toBe(true);
  expect(city.ownerId).toBe(0);
  touch(state);
  return { city, home };
}

describe('Dominion D5 — units gained', () => {
  it('The Gathering Host grows by +1 science and +1 culture for each military unit gained, free units included', () => {
    const state = flat();
    const city = foundCityAt(state, 0, at(state, 4, 4))!;
    slot(state, 0, 'theGatheringHost');
    const yields = (): { science: number; culture: number } => {
      const folded = foldCardYields(explainCardEmpireYields(state, 0));
      return { science: folded.science, culture: folded.culture };
    };
    expect(yields()).toEqual({ science: 2, culture: 2 });
    // A free unit counts as gained (the triage's reading 1).
    expect(raiseFreeUnit(state, city, 'warrior')).not.toBeNull();
    touch(state);
    expect(yields()).toEqual({ science: 3, culture: 3 });
    // Since Dominion batch D12 a civilian does not count (reading 20).
    expect(raiseFreeUnit(state, city, 'worker')).not.toBeNull();
    touch(state);
    expect(yields()).toEqual({ science: 3, culture: 3 });
  });

  it('The Amabutho grants each Barracks town a free melee unit', () => {
    const state = flat(false);
    const capital = foundCityAt(state, 0, at(state, 1, 1))!;
    const town = foundCityAt(state, 0, at(state, 9, 6))!;
    town.buildings.push('barracks');
    const player = seat(state, 0);
    player.statecraft.pendingOrder = { options: ['dominionTheAmabutho'] };
    expect(applyCommand(state, { type: 'chooseOrder', playerId: 0, optionIndex: 0 }).ok).toBe(true);
    expect(unitsNear(state, capital, 'warrior')).toHaveLength(0);
    expect(unitsNear(state, town, 'warrior').map((unit) => unit.freeUpkeep)).toEqual([true]);
  });

  it('The Citizen Phalanx lets a town of three spend one citizen for a free melee unit', () => {
    const state = flat(false);
    const town = foundCityAt(state, 0, at(state, 4, 4))!;
    hold(state, 0, 'theCitizenPhalanx');
    const levy = { type: 'levyCitizen', playerId: 0, cityId: town.id, use: 'muster' } as const;
    town.population = 2;
    expect(applyCommand(state, levy).ok).toBe(false);
    town.population = 3;
    expect(applyCommand(state, levy).ok).toBe(true);
    expect(town.population).toBe(2);
    expect(unitsNear(state, town, 'warrior').map((unit) => unit.freeUpkeep)).toEqual([true]);
  });
});

/**
 * The Landsturm's effects before the Tier IV build of 2026-12-27, lent to the two
 * tests of the old text so that the shapes keep their coverage. The new effect is
 * tested in `tierFourStage4.test.ts`.
 */
const OLD_LANDSTURM: readonly CardEffect[] = [
  {
    kind: 'windfallRider', occasion: 'declareWar', eitherSide: true, oncePerTurns: 20,
    grant: { unit: 'bestMelee', toEveryTown: { test: 'populationAtLeast', value: 5 } },
  },
  { kind: 'combatLine', amount: 3, side: 'both', when: { test: 'always' }, class: { modelClass: 'melee' } },
  { kind: 'combatLine', amount: 3, side: 'both', when: { test: 'besideGreatGeneral' }, class: { modelClass: 'melee' } },
];
const lent: (() => void)[] = [];
afterEach(() => {
  while (lent.length > 0) lent.pop()!();
});

describe('Dominion D5 — new moments', () => {

  it('The Landsturm raises a unit in each town of five or more when another empire declares war (the row before 2026-12-27)', () => {
    lent.push(lendDoctrineEffects('theLandsturm', OLD_LANDSTURM));
    const state = flat(false);
    const capital = foundCityAt(state, 0, at(state, 1, 1))!;
    const big = foundCityAt(state, 0, at(state, 6, 4))!;
    const small = foundCityAt(state, 0, at(state, 11, 7))!;
    capital.population = 7;
    big.population = 5;
    small.population = 4;
    hold(state, 0, 'theLandsturm');
    foundCityAt(state, 1, at(state, 14, 2));
    expect(applyCommand(state, { type: 'declareWar', playerId: 1, targetId: 0 }).ok).toBe(true);
    expect(unitsNear(state, capital, 'warrior')).toHaveLength(1);
    expect(unitsNear(state, big, 'warrior')).toHaveLength(1);
    expect(unitsNear(state, small, 'warrior')).toHaveLength(0);
    state.turn += 19;
    expect(windfallPayout(state, 0, 'declareWar').units).toHaveLength(0);
    state.turn += 1;
    expect(windfallPayout(state, 0, 'declareWar').units.length).toBeGreaterThan(0);
  });

  it('The Landsturm gives melee units +3 strength, doubled beside a great general (the row before 2026-12-27)', () => {
    lent.push(lendDoctrineEffects('theLandsturm', OLD_LANDSTURM));
    const state = flat();
    hold(state, 0, 'theLandsturm');
    const line = (unit: Unit, col: number, row: number): number => {
      const view = previewCombat(state, unit.id, { col, row });
      if (!view.ok) throw new Error(view.error);
      return view.attackerLines
        .filter((row) => row.source.includes('Landsturm'))
        .reduce((sum, row) => sum + row.amount, 0);
    };
    const alone = createUnit(state, 0, 'warrior', 4, 2);
    createUnit(state, 1, 'warrior', 5, 2);
    expect(line(alone, 5, 2)).toBe(3);
    const flanked = createUnit(state, 0, 'warrior', 4, 6);
    createUnit(state, 1, 'warrior', 5, 6);
    createUnit(state, 0, 'greatPerson', 3, 6, 'ahmoseSonOfEbana');
    touch(state);
    expect(line(flanked, 5, 6)).toBe(6);
    // A ranged unit is not a melee unit.
    const archer = createUnit(state, 0, 'archer', 9, 2);
    createUnit(state, 1, 'warrior', 10, 2);
    expect(line(archer, 10, 2)).toBe(0);
  });

  it('The Longbowmen add +4 strength to ranged units, and pay no culture for a shot', () => {
    // Batch DS2: +2 strength, not +4, and +1 range in place of the +5 culture
    // for each attack from range.
    const state = flat();
    foundCityAt(state, 0, at(state, 1, 1));
    slot(state, 0, 'theLongbowmen');
    holdDraftOpen(state, 0);
    const archer = createUnit(state, 0, 'archer', 4, 4);
    createUnit(state, 1, 'warrior', 6, 4);
    const view = previewCombat(state, archer.id, { col: 6, row: 4 });
    if (!view.ok) throw new Error(view.error);
    expect(view.kind).toBe('ranged');
    const line = view.attackerLines
      .filter((row) => row.source.includes('Longbowmen'))
      .reduce((sum, row) => sum + row.amount, 0);
    expect(line).toBe(4);
    // The range is read by `cardUnitStat`, the one place combat asks it; a
    // unit that closes gains none.
    expect(cardUnitStat(state, archer, 'range')).toBe(0);
    const warrior = createUnit(state, 0, 'warrior', 9, 7);
    expect(cardUnitStat(state, warrior, 'range')).toBe(0);
    const player = seat(state, 0);
    const before = player.culturePool;
    expect(applyCombat(state, archer.id, { col: 6, row: 4 }).ok).toBe(true);
    expect(player.culturePool).toBe(before);
  });

  it('The Mural Crown pays for each great general gained this game, the new one included', () => {
    const state = flat();
    foundCityAt(state, 0, at(state, 4, 4));
    slot(state, 0, 'theMuralCrown');
    holdDraftOpen(state, 0);
    const player = seat(state, 0);
    player.researching = null;
    delete player.researchQueue;
    const gain = (person: string): { science: number; culture: number } => {
      const science = player.sciencePool;
      const culture = player.culturePool;
      player.greatPersonOffer = { options: [person as never] };
      expect(settleGreatPersonChoice(state, player, 0)).not.toBeNull();
      return { science: player.sciencePool - science, culture: player.culturePool - culture };
    };
    // 200 of each for each general gained since batch DS2 (it was 100), and
    // the renown trickle is cut.
    expect(gain('ahmoseSonOfEbana')).toEqual({ science: 200, culture: 200 });
    expect(gain('piyamaradu')).toEqual({ science: 400, culture: 400 });
    // Any great person pays, counted by the generals.
    expect(gain('imhotep')).toEqual({ science: 400, culture: 400 });
    expect(player.greatPeopleByFamily).toEqual({ general: 2, engineer: 1 });
  });

  it('Valhalla pays 15 culture for each Monument and Shrine when a unit dies', () => {
    const state = flat();
    const a = foundCityAt(state, 0, at(state, 1, 1))!;
    const b = foundCityAt(state, 0, at(state, 6, 4))!;
    foundCityAt(state, 0, at(state, 11, 7));
    slot(state, 0, 'valhalla');
    addBuilding(state, a, 'monument');
    addBuilding(state, b, 'monument');
    addBuilding(state, b, 'shrine');
    touch(state);
    const payout = windfallPayout(state, 0, 'death', 0, 0, {});
    expect(payout.grants.map((grant) => [grant.yield, grant.amount])).toEqual([['culture', 30], ['culture', 15]]);
  });

  it('The Glorious Dead refund half a paid unit’s cost when it falls, and a free unit pays nothing', () => {
    const state = flat();
    const capital = foundCityAt(state, 1, at(state, 12, 6));
    slot(state, 1, 'theGloriousDead');
    slot(state, 0, 'dominionTheCompanionCavalry');
    const cost = unitProductionCost(state, 1, 'warrior');
    for (const [row, free] of [[3, false], [7, true]] as const) {
      const defender = createUnit(state, 1, 'warrior', 6, row);
      defender.hp = 1;
      if (free) defender.freeUpkeep = true;
      const attacker = createUnit(state, 0, 'warrior', 5, row);
      const before = capital.hammerBasket;
      touch(state);
      expect(applyCombat(state, attacker.id, { col: 6, row }).ok).toBe(true);
      expect(state.units.some((unit) => unit.id === defender.id)).toBe(false);
      expect(capital.hammerBasket - before).toBe(free ? 0 : cost / 2);
      expect(attacker.movesLeft).toBe(fullMovement(attacker, state));
      expect(attacker.hasAttacked).toBe(false);
      const second = createUnit(state, 1, 'warrior', 7, row);
      touch(state);
      expect(applyCombat(state, attacker.id, second).ok).toBe(true);
      expect(second.hp).toBeGreaterThan(0);
      expect(attacker.hasAttacked).toBe(true);
    }
  });

  it('The Sacred Band replaces an Elite lost in combat with a free Veteran at the capital', () => {
    for (const rank of ['veteran', 'elite'] as const) {
      const state = flat();
      const capital = foundCityAt(state, 0, at(state, 1, 1));
      slot(state, 0, 'theSacredBand');
      const fallen = createUnit(state, 0, 'warrior', 6, 4);
      fallen.experience = rankThreshold(rank);
      fallen.hp = 1;
      const attacker = createUnit(state, 1, 'warrior', 5, 4);
      touch(state);
      expect(applyCombat(state, attacker.id, fallen).ok).toBe(true);
      const survivors = state.units.filter(unit => unit.ownerId === 0);
      if (rank === 'veteran') expect(survivors).toHaveLength(0);
      else {
        expect(survivors).toHaveLength(1);
        const [replacement] = survivors;
        expect(replacement).toMatchObject({ col: capital.col, row: capital.row, freeUpkeep: true });
        expect(rankOf(replacement!)).toBe('veteran');
      }
    }
  });

  it('The New Code opens a free draft at a capture, and not again for ten turns', () => {
    const state = flat();
    slot(state, 0, 'theNewCode');
    const player = seat(state, 0);
    const drafts = player.statecraft.drafts;
    const culture = player.culturePool;
    captured(state);
    expect(player.statecraft.pendingOrder?.options.length).toBeGreaterThan(0);
    // The draft counter and the culture do not move (the triage's reading 16).
    expect(player.statecraft.drafts).toBe(drafts);
    expect(player.culturePool).toBe(culture);
    // Nine turns on, a capture opens nothing; ten turns on, it opens again.
    delete player.statecraft.pendingOrder;
    const turn = state.turn;
    state.turn = turn + 9;
    expect(windfallPayout(state, 0, 'capture', 0, 0, {}).freeDraft).not.toBe(true);
    state.turn = turn + 10;
    expect(windfallPayout(state, 0, 'capture', 0, 0, {}).freeDraft).toBe(true);
    // A waiting draft blocks it, and the card is not stamped.
    holdDraftOpen(state, 0);
    const payout = windfallPayout(state, 0, 'capture', 0, 0, {});
    expect(payout.freeDraft).not.toBe(true);
    expect(payout.claims).toEqual([]);
  });
});

describe('Dominion D5 — words and the bot', () => {
  const ORDERS = [
    'theGatheringHost',
    'theLongbowmen',
    'theMuralCrown',
    'valhalla',
    'theSwordOfState',
    'theNewCode',
  ] as const;

  it('prints every new card in its own words', () => {
    const words = (id: string): string =>
      describeCard(id as OrderId)
        .map((clause) => stripRefs(clause.text))
        .join(' | ');
    expect(words('theGatheringHost')).toBe(
      'Scaler | Gains +1 science and +1 culture each time you gain a military unit',
    );
    // Every unit with a ranged attack, not the ranged class alone: the words say which since 2026-11-22.
    expect(words('theLongbowmen')).toBe('+4 combat strength for units with a ranged attack');
    expect(words('theMuralCrown')).toContain('for each great general you have gained this game');
    expect(words('valhalla')).toContain('+15 culture for each Monument');
    expect(words('theSwordOfState')).toContain('a melee unit joins you in your capital');
    expect(words('theNewCode')).toContain('at most once every 10 turns');
    expect(words('theLandsturm')).toBe('every 8 turns, gain a melee unit in each of your four largest cities, with no upkeep');
    for (const id of [...ORDERS, 'theLandsturm']) {
      for (const clause of describeCard(id as OrderId)) {
        expect(stripRefs(clause.text), id).not.toContain('[[');
        expect(clause.deferred, id).not.toBe(true);
      }
    }
  });

  it('gives every new Order a worth, and a positive one where it pays in peacetime', () => {
    const state = flat();
    const capital = foundCityAt(state, 0, at(state, 1, 1))!;
    const player = seat(state, 0);
    const worth = (id: string): number => scoreCard(player, id as OrderId, valueContext(state, player));
    for (const id of ORDERS) {
      expect(Number.isFinite(worth(id)), id).toBe(true);
      expect(worth(id), id).toBeGreaterThanOrEqual(0);
    }
    // A capture, a raze and a war kill are read at the threat the seat faces,
    // which is nothing on this empty board, so those cards price at nothing
    // here, as Carried-Off Scholars does.
    for (const id of [
      'theGatheringHost',
      'theLongbowmen',
      'theSwordOfState',
    ]) {
      expect(worth(id), id).toBeGreaterThan(0);
    }
    // The Mural Crown pays for each general gained, and since batch DS2 cut
    // its renown trickle it pays nothing to a seat that has gained none.
    expect(worth('theMuralCrown')).toBe(0);
    player.greatPeopleByFamily = { ...player.greatPeopleByFamily, general: 1 };
    touch(state);
    expect(worth('theMuralCrown')).toBeGreaterThan(0);
    // Valhalla counts Monuments, so it is worth something once there is one.
    expect(worth('valhalla')).toBe(0);
    addBuilding(state, capital, 'monument');
    touch(state);
    expect(worth('valhalla')).toBeGreaterThan(0);
  });
});

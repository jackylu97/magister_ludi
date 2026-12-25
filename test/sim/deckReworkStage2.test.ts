/**
 * **The deck rework, stage 2** (`docs/plans/deck-rework-build-2026-12-24.md`).
 *
 * The cards of tiers 0 to 2 that needed a new shape: city projects held in a
 * town, quests, envoys and patrons, the ranks of a garrison, bought units,
 * barbarians that change sides, and camps shown on the map.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { envoyOutcome } from '../../src/ai/envoys';
import { scoreCard } from '../../src/ai/council';
import {
  foundCityAt,
  holdProject,
  projectBurstHere,
  projectCost,
  refreshCityDerived,
  settleProductionWindfall,
} from '../../src/sim/cities';
import { applyCombat } from '../../src/sim/combat';
import { applyCommand } from '../../src/sim/commands';
import { commissionProgress, runCommissions } from '../../src/sim/commissions';
import { claimDiscoveryAt } from '../../src/sim/discoveries';
import { INDEPENDENT_RULES } from '../../src/sim/independentData';
import { runIndependents } from '../../src/sim/independentTurns';
import { envoysIn, explainEnvoys, openCourt, settlePatron } from '../../src/sim/independents';
import { openPact } from '../../src/sim/pacts';
import type { ProjectId } from '../../src/sim/projectData';
import { explainPurchaseCost, purchaseItemAt } from '../../src/sim/purchase';
import { RANK_IDS, rankThreshold, ranksHeld } from '../../src/sim/ranks';
import { explainPressure, foundReligion } from '../../src/sim/religion';
import {
  type City,
  type GameState,
  type IndependentTown,
  type Unit,
  addBuilding,
  bumpRevision,
  captureUnit,
  cityById,
  createUnit,
  playerById,
} from '../../src/sim/state';
import {
  cardUnitStat,
  cityScopeAdmits,
  describeCard,
  explainCardCityYields,
  stripRefs,
  explainCardEmpireYields,
} from '../../src/sim/statecraft';
import { type OrderId, orderDef, orderIsDealt } from '../../src/sim/statecraftData';
import { TECH_IDS, techColumn, techDef } from '../../src/sim/techData';
import { unitDef } from '../../src/sim/unitData';
import { seatSeesEveryCamp } from '../../src/sim/camps';
import { describeOccupant } from '../../src/ui/tileReadout';
import { cardBarbarianJoinChance } from '../../src/sim/statecraft/evaluator';
import { explainRouteOriginYieldBetween } from '../../src/sim/routeYields';
import { routeSlots } from '../../src/sim/trade';
import { at, bareState } from './improvementHelpers';
import { newGame } from './newGameHelpers';

type Voice = 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';

function slot(state: GameState, id: string, playerId = 0): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  if (!orderDef(card).commission) sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

function town(state: GameState, col: number, row: number, population = 4, owner = 0): City {
  const city = foundCityAt(state, owner, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** Finishes a project in the town at its exact cost, and says what it reported. */
function completeProject(state: GameState, city: City, id: ProjectId) {
  city.queue = [{ kind: 'project', id }];
  city.hammerBasket = projectCost(state, city.ownerId, id);
  bumpRevision(state);
  const report = settleProductionWindfall(state, city)[0]!.project!;
  bumpRevision(state);
  return report;
}

function pays(state: GameState, city: City, card: string, voice: Voice): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

function said(id: string): string[] {
  return describeCard(id as OrderId).map((clause) => stripRefs(clause.text));
}

/** A unit of the given rank standing in the town. */
function garrison(state: GameState, city: City, rank = 0): Unit {
  const unit = createUnit(state, city.ownerId, 'warrior', city.col, city.row);
  if (rank > 0) unit.experience = rankThreshold(RANK_IDS[rank - 1]!);
  expect(ranksHeld(unit)).toBe(rank);
  bumpRevision(state);
  return unit;
}

describe('a city project held in a town', () => {
  it('The Disputations and The Chorus Trainers double the burst of their own project, and leave the ten turns alone', () => {
    for (const [card, id, other] of [
      ['theDisputations', 'symposium', 'festival'],
      ['theChorusTrainers', 'festival', 'symposium'],
    ] as const) {
      const state = bareState(24, 12);
      const city = town(state, 5, 5);
      const cost = projectCost(state, 0, id);
      const plain = projectBurstHere(state, 0, id, cost)!.amount;
      const otherPlain = projectBurstHere(state, 0, other, cost)!.amount;
      slot(state, card);
      expect(projectBurstHere(state, 0, id, cost)!.amount).toBe(plain * 2);
      expect(projectBurstHere(state, 0, other, cost)!.amount).toBe(otherPlain);
      const voice = id === 'symposium' ? 'science' : 'culture';
      expect(pays(state, city, card, voice)).toBe(0);
      const report = completeProject(state, city, id);
      expect(report.burst!.amount).toBe(plain * 2);
      expect(city.timed!.filter((entry) => entry.card === id).length).toBeGreaterThan(0);
    }
    expect(said('theDisputations')).toEqual(['a Symposium pays twice its one-time science']);
    expect(said('theChorusTrainers')).toEqual(['a Festival pays twice its one-time culture']);
  });

  it('The Proceedings counts each town that holds a Symposium, by project or by act, while it is seated', () => {
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    const second = town(state, 14, 5);
    completeProject(state, capital, 'symposium');
    slot(state, 'theProceedings');
    expect(pays(state, capital, 'theProceedings', 'science')).toBe(0);
    completeProject(state, second, 'festival');
    expect(pays(state, capital, 'theProceedings', 'science')).toBe(0);
    completeProject(state, second, 'symposium');
    expect(pays(state, capital, 'theProceedings', 'science')).toBe(3);
    // An act reaches both towns, and each counts once.
    const cost = projectCost(state, 0, 'symposium');
    for (const city of [capital, second]) holdProject(state, city, 'symposium', cost, 0);
    bumpRevision(state);
    expect(pays(state, capital, 'theProceedings', 'science')).toBe(9);
    expect(pays(state, second, 'theProceedings', 'science')).toBe(0);
  });

  it('a great scholar on the board adds one for each town through the command', () => {
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    town(state, 14, 5);
    slot(state, 'theProceedings');
    state.recruited.push('ahmes' as never);
    const player = playerById(state, 0)!;
    player.researching = TECH_IDS.find((id) => !player.techsResearched.includes(id))!;
    const person = createUnit(state, 0, 'greatPerson', capital.col, capital.row, 'ahmes' as never);
    const result = applyCommand(state, { type: 'greatPersonAct', playerId: 0, unitId: person.id });
    expect(result.ok ? null : result.error).toBeNull();
    expect(pays(state, capital, 'theProceedings', 'science')).toBe(6);
  });

  it('The Crowned Poets grants culture and the same scholar renown, a quarter of the cost, for a Symposium alone', () => {
    const run = (card: string | null, id: 'symposium' | 'festival', act = false, age = 3) => {
      const state = bareState(24, 12);
      const held = playerById(state, 0)!;
      held.techsResearched = held.techsResearched.filter((tech) => techDef(tech).age <= age);
      const city = town(state, 5, 5);
      if (card !== null) slot(state, card);
      const player = playerById(state, 0)!;
      const cost = projectCost(state, 0, id);
      // Far below the price of a draft, so no hand is dealt out of the pool.
      // The same for a great person's price.
      player.culturePool = -10_000;
      player.renownPool = -10_000;
      const culture = player.culturePool;
      const renown = player.renownPool;
      const scholar = player.renownByFamily.scholar;
      if (act) holdProject(state, city, id, cost, 0);
      else completeProject(state, city, id);
      return {
        cost,
        culture: player.culturePool - culture,
        renown: player.renownPool - renown,
        scholar: player.renownByFamily.scholar - scholar,
      };
    };
    // Age 2 costs 70, so its quarter is not whole: both figures round down.
    for (const [act, age] of [[false, 2], [true, 2], [false, 3], [true, 3]] as const) {
      const plain = run(null, 'symposium', act, age);
      const held = run('theCrownedPoets', 'symposium', act, age);
      const quarter = Math.floor(plain.cost / 4);
      expect(quarter).toBeGreaterThan(0);
      expect(held.culture - plain.culture).toBe(quarter);
      expect(held.renown - plain.renown).toBe(quarter);
      expect(held.scholar - plain.scholar).toBe(quarter);
    }
    expect(run('theCrownedPoets', 'festival')).toEqual(run(null, 'festival'));
  });

  it('The Painted Porch and The Festival Grounds pay a town for the ten turns after any finished project', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    const other = town(state, 14, 5);
    slot(state, 'thePaintedPorch');
    slot(state, 'theFestivalGrounds');
    expect(pays(state, city, 'thePaintedPorch', 'production')).toBe(0);
    const report = completeProject(state, city, 'fair');
    bumpRevision(state);
    expect(pays(state, city, 'thePaintedPorch', 'production')).toBe(4);
    expect(pays(state, city, 'thePaintedPorch', 'culture')).toBe(2);
    expect(pays(state, city, 'theFestivalGrounds', 'culture')).toBe(4);
    expect(pays(state, city, 'theFestivalGrounds', 'food')).toBe(3);
    expect(pays(state, other, 'theFestivalGrounds', 'food')).toBe(0);
    // A Doctrine may ask for one project by name.
    expect(cityScopeAdmits(state, city, { test: 'celebrating', project: 'fair' }, 0)).toBe(true);
    expect(cityScopeAdmits(state, city, { test: 'celebrating', project: 'festival' }, 0)).toBe(false);
    state.turn = report.expiresTurn!;
    bumpRevision(state);
    expect(pays(state, city, 'thePaintedPorch', 'production')).toBe(0);
  });
});

describe('garrisons', () => {
  it('The Soldier-Scholars pays for each rank of each unit in a town', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    slot(state, 'smallTheSoldierScholars');
    garrison(state, city);
    expect(pays(state, city, 'smallTheSoldierScholars', 'science')).toBe(0);
    garrison(state, city, 1);
    garrison(state, city, 2);
    expect(pays(state, city, 'smallTheSoldierScholars', 'science')).toBe(6);
  });

  it('The Winter Quarters asks for six garrisoned towns, then pays each town for its ranks', () => {
    const state = bareState(40, 14);
    const card = 'commissionTheWinterQuarters' as OrderId;
    playerById(state, 0)!.statecraft.orders.push(card);
    const towns = [3, 9, 15, 21, 27, 33].map((col) => town(state, col, 5));
    for (const city of towns.slice(1)) garrison(state, city);
    expect(commissionProgress(state, 0, card)[0]).toMatchObject({ have: 5, need: 6 });
    expect(runCommissions(state)).toEqual([]);
    garrison(state, towns[0]!, 2);
    expect(runCommissions(state).map((report) => report.card)).toEqual([card]);
    bumpRevision(state);
    expect(pays(state, towns[0]!, card, 'food')).toBe(2);
    expect(pays(state, towns[0]!, card, 'production')).toBe(2);
    expect(pays(state, towns[1]!, card, 'food')).toBe(0);
  });

  it('The Burghal Hidage counts other garrisoned towns within six hexes', () => {
    const state = bareState(30, 14);
    const a = town(state, 5, 5);
    const b = town(state, 10, 5);
    const far = town(state, 20, 5);
    slot(state, 'theBurghalHidage');
    garrison(state, a);
    garrison(state, far);
    expect(pays(state, a, 'theBurghalHidage', 'production')).toBe(0);
    expect(pays(state, b, 'theBurghalHidage', 'production')).toBe(1);
    expect(pays(state, b, 'theBurghalHidage', 'gold')).toBe(2);
    expect(pays(state, far, 'theBurghalHidage', 'gold')).toBe(0);
  });
});

describe('Blood Brothers', () => {
  function fight(state: GameState): boolean {
    const wild = state.players.find((player) => player.id !== 0 && player.barbarian)!;
    const attacker = createUnit(state, 0, 'swordsman', 5, 5);
    const foe = createUnit(state, wild.id, 'warrior', 6, 5);
    foe.hp = 1;
    bumpRevision(state);
    const result = applyCommand(state, { type: 'attack', playerId: 0, unitId: attacker.id, target: { col: 6, row: 5 } });
    if (!result.ok) throw new Error(result.error);
    const joined = state.units.some((unit) => unit.id === foe.id && unit.ownerId === 0);
    expect(joined || !state.units.some((unit) => unit.id === foe.id)).toBe(true);
    return joined;
  }

  function arena(seed: number, seated: boolean): GameState {
    const state = newGame({ seed, sizeName: 'duel', players: [{ name: 'A', color: '#a00' }], barbarians: true });
    for (const tile of state.map.tiles) {
      tile.terrain = 'grassland';
      tile.feature = 'none';
      delete tile.discovery;
    }
    state.units = [];
    state.camps = [];
    if (seated) slot(state, 'smallBloodBrothers');
    bumpRevision(state);
    return state;
  }

  it('turns about half of the barbarians it kills, and the same seed gives the same answer', () => {
    const first = Array.from({ length: 40 }, (_, seed) => fight(arena(seed + 1, true)));
    const again = Array.from({ length: 40 }, (_, seed) => fight(arena(seed + 1, true)));
    expect(again).toEqual(first);
    const joined = first.filter(Boolean).length;
    expect(joined).toBeGreaterThan(8);
    expect(joined).toBeLessThan(32);
  });

  it('counts every beaten barbarian as a kill, joined or not, whoever struck first', () => {
    for (const defending of [false, true]) {
      const joins: boolean[] = [];
      for (let seed = 1; seed <= 16; seed += 1) {
        const state = arena(seed, true);
        foundCityAt(state, 0, state.map.tiles.find((tile) => tile.col === 2 && tile.row === 2)!);
        slot(state, 'smallTheCapturedArms');
        const wild = state.players.find((player) => player.id !== 0 && player.barbarian)!;
        const mine = createUnit(state, 0, 'swordsman', 5, 5);
        const foe = createUnit(state, wild.id, 'warrior', 6, 5);
        foe.hp = 1;
        bumpRevision(state);
        const struck = defending
          ? applyCombat(state, foe.id, { col: 5, row: 5 })
          : applyCombat(state, mine.id, { col: 6, row: 5 });
        expect(struck.ok).toBe(true);
        joins.push(state.units.some((unit) => unit.id === foe.id && unit.ownerId === 0));
        // The kill is on the record, and The Captured Arms pays for it, over its starting 2.
        expect(playerById(state, 0)!.enemiesKilled).toBe(1);
        const paid = explainCardEmpireYields(state, 0).filter((line) => line.card === 'smallTheCapturedArms');
        expect(paid.reduce((sum, line) => sum + line.science, 0)).toBe(4);
        expect(paid.reduce((sum, line) => sum + line.culture, 0)).toBe(4);
      }
      expect(joins).toContain(true);
      expect(joins).toContain(false);
    }
  });

  it('The Captured Arms counts a raider that dies attacking you in the barbarians’ own turn', () => {
    const state = arena(5, false);
    foundCityAt(state, 0, state.map.tiles.find((tile) => tile.col === 2 && tile.row === 2)!);
    slot(state, 'smallTheCapturedArms');
    const wild = state.players.find((player) => player.id !== 0 && player.barbarian)!;
    // It pays before the first kill.
    const before = explainCardEmpireYields(state, 0).filter((line) => line.card === 'smallTheCapturedArms');
    expect(before.reduce((sum, line) => sum + line.science, 0)).toBe(2);
    expect(before.reduce((sum, line) => sum + line.culture, 0)).toBe(2);
    // A strong defender in the way of a line of weak raiders.
    createUnit(state, 0, 'swordsman', 5, 5);
    for (const row of [4, 5, 6]) createUnit(state, wild.id, 'warrior', 6, row).hp = 5;
    bumpRevision(state);
    const result = applyCommand(state, { type: 'endTurn', playerId: 0 });
    expect(result.ok).toBe(true);
    const kills = playerById(state, 0)!.enemiesKilled ?? 0;
    expect(kills).toBeGreaterThan(0);
    const paid = explainCardEmpireYields(state, 0).filter((line) => line.card === 'smallTheCapturedArms');
    expect(paid.reduce((sum, line) => sum + line.science, 0)).toBe(2 + 2 * kills);
  });

  it('draws nothing from the seed when the card is not seated', () => {
    const state = arena(3, false);
    expect(cardBarbarianJoinChance(state, 0)).toBe(0);
    expect(fight(state)).toBe(false);
    const other = arena(3, true);
    expect(cardBarbarianJoinChance(other, 0)).toBe(50);
    fight(other);
    expect(other.rng).not.toEqual(state.rng);
  });
});

describe("The Scouts' Reports", () => {
  it('tells the seat of a camp on an unexplored hex, and changes nothing in the simulation', () => {
    const state = bareState(24, 12);
    town(state, 5, 5);
    state.camps = [{ col: 18, row: 5, foundedTurn: 1 }];
    state.visibility[0]!.fill(0);
    bumpRevision(state);
    const tile = at(state, 18, 5);
    expect(describeOccupant(state, 0, tile)).toBeNull();
    slot(state, 'theScoutsReports');
    const before = JSON.stringify(state);
    expect(seatSeesEveryCamp(state, 0)).toBe(true);
    expect(seatSeesEveryCamp(state, null)).toBe(false);
    expect(describeOccupant(state, 0, tile)).toBe('Barbarian camp');
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('The Army Contractors', () => {
  it('buys 100% more melee units, and gives bought units a movement while it is seated', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    const player = playerById(state, 0)!;
    player.gold = 100_000;
    const total = (id: 'warrior' | 'archer') =>
      explainPurchaseCost(state, 0, city.id, { kind: 'unit', id }, 'gold')!.total;
    const warrior = total('warrior');
    const archer = total('archer');
    slot(state, 'smallTheArmyContractors');
    expect(total('warrior')).toBe(warrior / 2);
    expect(total('archer')).toBe(archer);
    const trained = createUnit(state, 0, 'warrior', 7, 5);
    purchaseItemAt(state, player, city, { kind: 'unit', id: 'warrior' }, 'gold');
    const bought = state.units.find((unit) => unit.bought === true)!;
    expect(bought.type).toBe('warrior');
    bumpRevision(state);
    expect(cardUnitStat(state, bought, 'movement')).toBe(1);
    expect(cardUnitStat(state, trained, 'movement')).toBe(0);
    playerById(state, 0)!.statecraft.slots = [];
    bumpRevision(state);
    expect(cardUnitStat(state, bought, 'movement')).toBe(0);
    expect(bought.bought).toBe(true);
    captureUnit(state, bought, 1);
    expect(bought.bought).toBeUndefined();
  });
});

describe('faith', () => {
  it('The Mission Gardens pays the capital for each open mission abroad', () => {
    const state = bareState(30, 12);
    const capital = town(state, 5, 5);
    const abroad = town(state, 20, 5, 4, 1);
    slot(state, 'theMissionGardens');
    abroad.missions = [{ by: 0, religion: 0, opensTurn: state.turn + 2 }];
    bumpRevision(state);
    expect(pays(state, capital, 'theMissionGardens', 'food')).toBe(0);
    state.turn += 2;
    bumpRevision(state);
    expect(pays(state, capital, 'theMissionGardens', 'food')).toBe(3);
    expect(pays(state, capital, 'theMissionGardens', 'production')).toBe(3);
    expect(pays(state, abroad, 'theMissionGardens', 'food')).toBe(0);
  });

  it('Pentecost pays one faith for each four points of the pressure the town feels', () => {
    const state = bareState(24, 12);
    const holy = town(state, 5, 5);
    const near = town(state, 9, 5);
    slot(state, 'smallPentecost');
    expect(pays(state, near, 'smallPentecost', 'faith')).toBe(0);
    const religion = foundReligionFor(state, holy);
    const felt = explainPressure(state, near)
      .filter((line) => line.religion === religion)
      .reduce((sum, line) => sum + line.amount, 0);
    expect(felt).toBeGreaterThanOrEqual(4);
    expect(pays(state, near, 'smallPentecost', 'faith')).toBe(Math.floor(felt / 4));
  });
});

/** Founds a religion for seat 0 with this town as its holy city. */
function foundReligionFor(state: GameState, city: City): number {
  const player = playerById(state, 0)!;
  player.pantheon.beliefs.push('keeperOfTheHearth' as never);
  const religion = foundReligion(state, player);
  city.followers = { [religion.id]: city.population };
  bumpRevision(state);
  return religion.id;
}

describe('independent towns', () => {
  function world(): { state: GameState; home: City; town: IndependentTown; abroad: City } {
    const state = newGame({
      seed: 42,
      sizeName: 'duel',
      players: [
        { name: 'Ada', color: '#a00' },
        { name: 'Bors', color: '#00a' },
      ],
      barbarians: true,
      independents: true,
    });
    const settler = state.units.find((unit) => unit.ownerId === 0 && unit.type === 'settler')!;
    const home = foundCityAt(state, 0, at(state, settler.col, settler.row));
    home.queue = [];
    const independent = state.independents![0]!;
    const abroad = cityById(state, independent.cityId)!;
    playerById(state, 0)!.metSeats.push(abroad.ownerId);
    bumpRevision(state);
    return { state, home, town: independent, abroad };
  }

  it('The Proxenoi counts the first envoy as two, for the patron and for the cards that count envoys', () => {
    const { state, home, town: independent, abroad } = world();
    slot(state, 'theResidentEnvoys');
    abroad.posts = [{ by: 0 } as never];
    openCourt(independent, 0).quests = INDEPENDENT_RULES.firstPatronEnvoys - 2;
    bumpRevision(state);
    const plain = envoysIn(state, independent, 0);
    expect(pays(state, home, 'theResidentEnvoys', 'culture')).toBe(2 * plain);
    settlePatron(state, independent);
    expect(independent.patron).toBeUndefined();
    slot(state, 'theProxenoi');
    expect(envoysIn(state, independent, 0)).toBe(plain + 1);
    expect(explainEnvoys(state, independent, 0)).toContainEqual({ source: 'first', count: 1 });
    expect(pays(state, home, 'theResidentEnvoys', 'science')).toBe(2 * (plain + 1));
    settlePatron(state, independent);
    expect(independent.patron).toBe(0);
    // With no envoy there is nothing to double, and the first one is worth two.
    expect(envoysIn(state, state.independents![1]!, 0)).toBe(0);
    expect(envoyOutcome(state, 0, cityById(state, state.independents![1]!.cityId)!, 'post')!.gain).toBe(2);
  });

  it('a quest pays The Court Gifts and The Court of Petitions once, and is counted for good', () => {
    const run = (cards: string[]) => {
      const { state, town: independent } = world();
      for (const card of cards) slot(state, card);
      openCourt(independent, 0).quest = { kind: 'project', had: 0 };
      const player = playerById(state, 0)!;
      player.projectsCompleted = 1;
      // Far below the price of a draft, so no hand is dealt out of the pool.
      player.culturePool = -10_000;
      const was = { gold: player.gold, culture: player.culturePool, renown: player.renownPool };
      runIndependents(state);
      expect(player.questsCompleted).toBe(1);
      runIndependents(state);
      expect(player.questsCompleted).toBe(1);
      return [player.gold - was.gold, player.culturePool - was.culture, player.renownPool - was.renown];
    };
    const plain = run([]);
    expect(run(['theCourtGifts'])).toEqual([plain[0]! + 30, plain[1]! + 30, plain[2]!]);
    expect(run(['theCourtOfPetitions'])).toEqual([plain[0]!, plain[1]!, plain[2]! + 60]);
  });

  it('The Client Levies sends the best melee unit to the capital every fifteen turns', () => {
    const { state, home, town: independent } = world();
    const own = () => state.units.filter((unit) => unit.ownerId === 0 && unitDef(unit.type).modelClass === 'melee');
    independent.patron = 0;
    openCourt(independent, 0).quests = INDEPENDENT_RULES.firstPatronEnvoys;
    runIndependents(state);
    expect(independent.nextLevyTurn).toBeUndefined();
    slot(state, 'theClientLevies');
    runIndependents(state);
    const due = state.turn + 15;
    expect(independent.nextLevyTurn).toBe(due);
    const before = own().length;
    state.turn = due - 1;
    runIndependents(state);
    expect(own()).toHaveLength(before);
    state.turn = due;
    runIndependents(state);
    const after = own();
    expect(after).toHaveLength(before + 1);
    const sent = after[after.length - 1]!;
    expect(Math.abs(sent.col - home.col) + Math.abs(sent.row - home.row)).toBeLessThanOrEqual(2);
    expect(sent.freeUpkeep).toBeUndefined();
    expect(independent.nextLevyTurn).toBe(due + 15);
    // The card leaves its chair, and the count of turns goes with it.
    playerById(state, 0)!.statecraft.slots = [];
    bumpRevision(state);
    runIndependents(state);
    expect(independent.nextLevyTurn).toBeUndefined();
  });

  it('The Merchant Adventurers pays the origin of a route to a town the seat is patron of', () => {
    const { state, home, town: independent, abroad } = world();
    slot(state, 'theMerchantAdventurers');
    const paid = () =>
      explainRouteOriginYieldBetween(state, home, abroad)
        .filter((line) => line.source.includes('Merchant Adventurers'))
        .reduce((sum, line) => [sum[0]! + line.food, sum[1]! + line.production], [0, 0]);
    expect(paid()).toEqual([0, 0]);
    expect(cityScopeAdmits(state, abroad, { test: 'patronTown' }, 0)).toBe(false);
    independent.patron = 0;
    bumpRevision(state);
    expect(cityScopeAdmits(state, abroad, { test: 'patronTown' }, 0)).toBe(true);
    expect(cityScopeAdmits(state, abroad, { test: 'patronTown' }, 1)).toBe(false);
    expect(paid()).toEqual([3, 3]);
  });
});

describe('friends, met empires and discoveries', () => {
  it('The Guest-Friends pays the capital for each friend', () => {
    const state = bareState(24, 12);
    const capital = town(state, 5, 5);
    slot(state, 'theGuestFriends');
    expect(pays(state, capital, 'theGuestFriends', 'culture')).toBe(0);
    openPact(state, 0, 1);
    bumpRevision(state);
    expect(pays(state, capital, 'theGuestFriends', 'culture')).toBe(3);
    expect(pays(state, capital, 'theGuestFriends', 'gold')).toBe(3);
  });

  it('The First Embassy pays 150 gold when another empire is met', () => {
    const state = bareState(24, 12);
    const player = playerById(state, 0)!;
    player.metSeats = [];
    player.statecraft.orders.push('commissionTheFirstEmbassy' as OrderId);
    bumpRevision(state);
    expect(runCommissions(state)).toEqual([]);
    player.metSeats.push(1);
    bumpRevision(state);
    const gold = player.gold;
    expect(runCommissions(state)).toHaveLength(1);
    expect(player.gold - gold).toBe(150);
  });

  it('The Road to Punt counts two discoveries claimed, then adds a trade route', () => {
    const state = bareState(24, 12);
    town(state, 5, 5);
    const card = 'commissionTheRoadToPunt' as OrderId;
    playerById(state, 0)!.statecraft.orders.push(card);
    const scout = createUnit(state, 0, 'scout', 8, 8);
    bumpRevision(state);
    const slots = routeSlots(state, 0);
    for (let claimed = 1; claimed <= 2; claimed++) {
      expect(runCommissions(state)).toEqual([]);
      const tile = at(state, 8, 8);
      tile.discovery = 'ruins';
      claimDiscoveryAt(state, scout, tile);
      delete playerById(state, 0)!.pendingDiscovery;
    }
    expect(runCommissions(state)).toHaveLength(1);
    bumpRevision(state);
    expect(routeSlots(state, 0)).toBe(slots + 1);
    expect(said(card)[1]).toBe('Goal: claim 2 discoveries. Reward: +1 trade route');
  });
});

describe("The Measurers' Charter", () => {
  it('opens Weights and Measures, whose House of Measures pays gold and cheaper purchases', () => {
    const tech = techDef('weightsAndMeasures');
    expect(tech.charter).toBe(true);
    expect(techColumn('weightsAndMeasures')).toBe(4);
    expect(tech.unlocks.buildings).toEqual(['houseOfMeasures']);
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    const other = town(state, 14, 5);
    const price = (at: City) =>
      explainPurchaseCost(state, 0, at.id, { kind: 'building', id: 'market' }, 'gold')!.total;
    const before = price(city);
    addBuilding(state, city, 'houseOfMeasures');
    bumpRevision(state);
    expect(Math.abs(price(city) - before / 1.3)).toBeLessThan(1);
    expect(price(other)).toBe(before);
  });
});

describe('every card of the stage', () => {
  it('is dealt, and has a finite price for a bot', () => {
    const state = bareState(24, 12);
    town(state, 5, 5, 6);
    const player = playerById(state, 0)!;
    const ctx = valueContext(state, player);
    for (const id of [
      'theCaravanEscorts', 'commissionTheRoadToPunt', 'theMerchantAdventurers', 'theDisputations', 'theProceedings',
      'theMeasurersCharter', 'theCrownedPoets', 'thePaintedPorch', 'theScoutsReports', 'theBurghalHidage',
      'commissionTheWinterQuarters', 'theMissionGardens', 'theClientLevies', 'theProxenoi', 'commissionTheFirstEmbassy',
      'theCourtGifts', 'theChorusTrainers', 'theGuestFriends', 'theCourtOfPetitions', 'theFestivalGrounds',
      'theResidentEnvoys', 'smallBloodBrothers', 'smallPentecost', 'smallTheWorkingCourt', 'smallTheSoldierScholars',
      'smallTheArmyContractors',
    ] as OrderId[]) {
      expect(orderIsDealt(id), id).toBe(true);
      expect(Number.isFinite(scoreCard(player, id, ctx)), id).toBe(true);
    }
  });

  it('The Working Court turns the culture of a culture building into production', () => {
    const state = bareState(24, 12);
    const city = town(state, 5, 5);
    slot(state, 'smallTheWorkingCourt');
    addBuilding(state, city, 'monument');
    bumpRevision(state);
    expect(pays(state, city, 'smallTheWorkingCourt', 'production')).toBeGreaterThan(0);
  });
});

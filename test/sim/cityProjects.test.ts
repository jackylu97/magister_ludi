/**
 * City projects that complete (the user's rulings of 2026-12-20,
 * `docs/plans/city-projects-2026-12-20.md`).
 *
 * A town builds a project like a building. When the town has paid the cost,
 * the project leaves the queue and pays three things: a burst of its yield,
 * renown, and a ten-turn effect on the town. This file checks each of those,
 * the cost by age, the stacking rule, the great person acts that hold a
 * project (section 6 of the plan), and that the Great Work project has not
 * changed.
 */

import { describe, expect, it } from 'vitest';

import { type Command, applyCommand } from '../../src/sim/commands';
import {
  foundCityAt,
  growthThreshold,
  planProduction,
  projectCost,
  queueItemCost,
  settleProductionWindfall,
  stampProjectEffect,
} from '../../src/sim/cities';
import { getTileAt } from '../../src/sim/map';
import { explainHappiness } from '../../src/sim/meters';
import {
  PROJECT_IDS,
  type ProjectId,
  isGreatWorkProject,
  projectBurstFor,
  projectCostAt,
  projectDef,
  projectRenownFor,
} from '../../src/sim/projectData';
import { explainCity } from '../../src/sim/yields/town';
import { RULES } from '../../src/sim/rulesData';
import { type City, type GameState, createUnit } from '../../src/sim/state';
import { anyCardDef, describeProjectCompletion } from '../../src/sim/statecraft';
import { isBuildingId } from '../../src/sim/buildingData';
import { isBeliefId, isConsecrationId, isRiteId } from '../../src/sim/religionData';
import { GREAT_PERSON_IDS, type GreatPersonId, greatPersonDef, isGreatPersonId } from '../../src/sim/greatPeopleData';
import { actProjectOf, greatPersonActError } from '../../src/sim/greatPeople';
import { isDoctrineId, isGovernmentId, isOrderId } from '../../src/sim/statecraftData';
import { PROJECT_UNLOCK_TECH, TECH_IDS, highestAge, techDef } from '../../src/sim/techData';
import { isUnitTypeId } from '../../src/sim/unitData';
import { resetVisibility } from '../../src/sim/visibility';
import { createMap } from '../../src/sim/map';
import { newGame } from './newGameHelpers';
import { openEveryWar } from './warHelpers';

const PROJECTS = RULES.production.projects;

// --- the bench --------------------------------------------------------------

/** Two seats on a flat grassland board, with no pieces and no towns. */
function flatState(width = 16, height = 12): GameState {
  const state = newGame({
    seed: 1,
    sizeName: 'duel',
    players: [
      { name: 'A', color: '#a00', isHuman: true },
      { name: 'B', color: '#00a', isHuman: true },
    ],
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
  state.units = [];
  state.nextEntityId = 1;
  openEveryWar(state);
  return state;
}

function plant(state: GameState, ownerId: number, col: number, row: number): City {
  const tile = getTileAt(state.map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return foundCityAt(state, ownerId, tile);
}

/** Gives a seat the five technologies that open the five projects. */
function openAllProjects(state: GameState, playerId: number): void {
  const player = state.players[playerId]!;
  for (const id of PROJECT_IDS) {
    const tech = PROJECT_UNLOCK_TECH.get(id);
    if (tech !== undefined && !player.techsResearched.includes(tech)) player.techsResearched.push(tech);
  }
}

/** One technology of each age, the first in the table, for raising a seat's age. */
function techOfAge(age: number) {
  const id = TECH_IDS.find((tech) => techDef(tech).age === age && techDef(tech).charter !== true);
  if (id === undefined) throw new Error(`No technology of age ${age}`);
  return id;
}

/** A town with the project at the front of its queue and exactly its cost banked. */
function readyToComplete(state: GameState, city: City, id: ProjectId, extra = 0): number {
  const cost = projectCost(state, city.ownerId, id);
  city.queue = [{ kind: 'project', id }];
  city.hammerBasket = cost + extra;
  return cost;
}

/** The happiness lines one project's effect adds. */
function happinessFrom(state: GameState, playerId: number, name: string): number[] {
  return explainHappiness(state, playerId)
    .filter((line) => line.source.includes(`Project · ${name}`))
    .map((line) => line.value);
}

/**
 * The town's yield lines one project's effect adds. Asked of `explainCity`
 * and not the remembered reading, because these tests change a town's size
 * by hand.
 */
function yieldLinesFrom(state: GameState, city: City, name: string) {
  return explainCity(state, city).lines.filter((line) => line.source.includes(`Project · ${name}`));
}

// --- the data ---------------------------------------------------------------

describe('the five city projects', () => {
  it('are the five rows of the build list, each opened by its technology', () => {
    expect(PROJECT_IDS.filter((id) => !isGreatWorkProject(id))).toEqual([
      'harvestFeast',
      'fair',
      'symposium',
      'festival',
      'procession',
    ]);
    expect(PROJECT_UNLOCK_TECH.get('harvestFeast')).toBe('earthenware');
    expect(PROJECT_UNLOCK_TECH.get('fair')).toBe('calendar');
    expect(PROJECT_UNLOCK_TECH.get('symposium')).toBe('letters');
    expect(PROJECT_UNLOCK_TECH.get('festival')).toBe('kingship');
    expect(PROJECT_UNLOCK_TECH.get('procession')).toBe('divination');
    expect(projectDef('harvestFeast').burst).toEqual({ yield: 'food', multiple: 1 });
    expect(projectDef('fair').burst).toEqual({ yield: 'gold', multiple: 1 });
    expect(projectDef('symposium').burst).toEqual({ yield: 'science', multiple: 0.5 });
    expect(projectDef('festival').burst).toEqual({ yield: 'culture', multiple: 0.5 });
    expect(projectDef('procession').burst).toEqual({ yield: 'faith', multiple: 1 });
    expect(projectDef('harvestFeast').renownFamily).toBe('engineer');
    expect(projectDef('fair').renownFamily).toBe('merchant');
    expect(projectDef('symposium').renownFamily).toBe('scholar');
    expect(projectDef('festival').renownFamily).toBe('artist');
    expect(projectDef('procession').renownFamily).toBeUndefined();
  });

  it('use ids no other card class uses, so a timed line names the project', () => {
    // `CardId` is one id space and `readCardDef` walks its classes in order. A
    // project id that was also a building's or an Order's would be read as the
    // other row.
    for (const id of PROJECT_IDS) {
      expect(isBuildingId(id), id).toBe(false);
      expect(isUnitTypeId(id), id).toBe(false);
      expect(isOrderId(id), id).toBe(false);
      expect(isDoctrineId(id), id).toBe(false);
      expect(isGovernmentId(id), id).toBe(false);
      expect(isBeliefId(id), id).toBe(false);
      expect(isRiteId(id), id).toBe(false);
      expect(isConsecrationId(id), id).toBe(false);
      expect(isGreatPersonId(id), id).toBe(false);
      expect((TECH_IDS as readonly string[]).includes(id), id).toBe(false);
      expect(anyCardDef(id).name).toBe(projectDef(id).name);
    }
  });
});

// --- the cost ---------------------------------------------------------------

describe('a project costs the age table by its owner’s research age', () => {
  it('reads 40, 70, 120, 200 and 320 for ages one to five', () => {
    expect(PROJECTS.hammersByAge).toEqual([40, 70, 120, 200, 320]);
    const state = flatState();
    const player = state.players[0]!;
    for (let age = 1; age <= 5; age += 1) {
      if (age > 1) player.techsResearched.push(techOfAge(age));
      expect(highestAge(player.techsResearched)).toBe(age);
      for (const id of PROJECT_IDS) {
        if (isGreatWorkProject(id)) continue;
        expect(projectCost(state, 0, id), `${id} at age ${age}`).toBe(PROJECTS.hammersByAge[age - 1]);
        expect(queueItemCost(state, 0, { kind: 'project', id })).toBe(PROJECTS.hammersByAge[age - 1]);
      }
    }
  });

  it('holds the last figure past the end of the table, and the first below it', () => {
    expect(projectCostAt('fair', 9, PROJECTS.hammersByAge)).toBe(320);
    expect(projectCostAt('fair', 0, PROJECTS.hammersByAge)).toBe(40);
  });

  it('is the cost the burst and the renown are multiples of, each floored once', () => {
    expect(projectBurstFor('symposium', 75)).toEqual({ yield: 'science', amount: 37 });
    expect(projectBurstFor('fair', 70)).toEqual({ yield: 'gold', amount: 70 });
    expect(projectRenownFor('fair', 70, PROJECTS.renownShare)).toEqual({ family: 'merchant', amount: 14 });
    expect(projectRenownFor('procession', 70, PROJECTS.renownShare)).toEqual({ family: null, amount: 14 });
  });
});

// --- completion -------------------------------------------------------------

describe('a finished project leaves the queue', () => {
  it('splices out, and the overflow goes to the next row', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    const cost = projectCost(state, 0, 'fair');
    city.queue = [
      { kind: 'project', id: 'fair' },
      { kind: 'building', id: 'granary' },
    ];
    city.hammerBasket = cost + 3;
    const done = settleProductionWindfall(state, city);
    expect(done.map((completed) => completed.name)).toEqual(['The Fair']);
    expect(city.queue).toEqual([{ kind: 'building', id: 'granary' }]);
    expect(city.hammerBasket).toBe(3);
    expect(done[0]!.project?.project).toBe('fair');
    expect(done[0]!.project?.cost).toBe(cost);
  });

  it('holds while the basket is short', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    const cost = readyToComplete(state, city, 'fair', -1);
    expect(planProduction(state, city)).toBeNull();
    expect(settleProductionWindfall(state, city)).toEqual([]);
    expect(city.queue).toEqual([{ kind: 'project', id: 'fair' }]);
    expect(city.hammerBasket).toBe(cost - 1);
  });

  it('may be queued again once it has completed', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    readyToComplete(state, city, 'fair');
    settleProductionWindfall(state, city);
    expect(city.queue).toEqual([]);
    const again = applyCommand(state, {
      type: 'setCityProduction',
      playerId: 0,
      cityId: city.id,
      queue: [{ kind: 'project', id: 'fair' }],
    } as Command);
    expect(again.ok).toBe(true);
    expect(city.queue).toEqual([{ kind: 'project', id: 'fair' }]);
  });

  it('is reported at the end of the turn with what it paid', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    const cost = readyToComplete(state, city, 'fair');
    const ended = applyCommand(state, { type: 'endTurn', playerId: 0 });
    expect(ended.ok).toBe(true);
    const second = applyCommand(state, { type: 'endTurn', playerId: 1 });
    expect(second.ok).toBe(true);
    const report = second.ok ? second.projects ?? [] : [];
    const mine = report.filter((entry) => entry.cityId === city.id);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({
      project: 'fair',
      name: 'The Fair',
      cost,
      burst: { yield: 'gold', amount: cost },
      renown: { family: 'merchant', amount: Math.floor(cost * PROJECTS.renownShare) },
    });
  });
});

// --- the burst --------------------------------------------------------------

describe('each project pays its burst once, into its own bucket', () => {
  it('The Fair pays its cost in gold', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    const player = state.players[0]!;
    const cost = readyToComplete(state, city, 'fair');
    const before = player.gold;
    settleProductionWindfall(state, city);
    expect(player.gold - before).toBe(cost);
  });

  it('The Procession pays its cost in faith', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    const player = state.players[0]!;
    const cost = readyToComplete(state, city, 'procession');
    const before = player.faithPool;
    settleProductionWindfall(state, city);
    expect(player.faithPool - before).toBe(cost);
  });

  it('The Symposium pays half its cost in science', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    const player = state.players[0]!;
    player.researching = null;
    player.researchQueue = [];
    const cost = readyToComplete(state, city, 'symposium');
    const before = player.sciencePool;
    settleProductionWindfall(state, city);
    expect(player.sciencePool - before).toBe(Math.floor(cost / 2));
  });

  it('The Festival pays half its cost in culture, through the draft basket', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    const player = state.players[0]!;
    const cost = readyToComplete(state, city, 'festival');
    const before = player.culturePool;
    const draftsBefore = player.statecraft.drafts;
    settleProductionWindfall(state, city);
    // The culture went through `settleCultureWindfall`, so a full basket opens
    // a draft rather than sitting in the pool.
    if (player.statecraft.drafts === draftsBefore) expect(player.culturePool - before).toBe(Math.floor(cost / 2));
    else expect(player.statecraft.drafts).toBeGreaterThan(draftsBefore);
  });

  it('The Harvest Feast pays its cost in food to this town, which grows', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    const cost = readyToComplete(state, city, 'harvestFeast');
    city.foodBasket = 0;
    const population = city.population;
    const threshold = growthThreshold(city.population);
    expect(cost).toBeGreaterThanOrEqual(threshold);
    settleProductionWindfall(state, city);
    // As many citizens as the food pays for (the user's ruling of 2026-12-25).
    let left = cost;
    let size = population;
    while (left >= growthThreshold(size)) left -= growthThreshold(size++);
    expect(size).toBeGreaterThan(population + 1);
    expect(city.population).toBe(size);
    expect(city.foodBasket).toBe(left);
  });

  it('is not changed by a percentage: it is the cost times the multiple', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    const player = state.players[0]!;
    city.buildings.push('market');
    const cost = readyToComplete(state, city, 'fair');
    const before = player.gold;
    settleProductionWindfall(state, city);
    expect(player.gold - before).toBe(cost);
  });
});

// --- renown -----------------------------------------------------------------

describe('each project pays renown toward its family', () => {
  it('pays a fifth of the cost toward the row’s family', () => {
    const cases: [ProjectId, string][] = [
      ['harvestFeast', 'engineer'],
      ['fair', 'merchant'],
      ['symposium', 'scholar'],
      ['festival', 'artist'],
    ];
    for (const [id, family] of cases) {
      const state = flatState();
      openAllProjects(state, 0);
      const city = plant(state, 0, 5, 5);
      const player = state.players[0]!;
      const cost = readyToComplete(state, city, id);
      const pool = player.renownPool;
      const fed = player.renownByFamily[family as keyof typeof player.renownByFamily] ?? 0;
      settleProductionWindfall(state, city);
      const owed = Math.floor(cost * PROJECTS.renownShare);
      expect(player.renownPool - pool, id).toBe(owed);
      expect((player.renownByFamily[family as keyof typeof player.renownByFamily] ?? 0) - fed, id).toBe(owed);
    }
  });

  it('The Procession pays renown toward no family', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    const player = state.players[0]!;
    const cost = readyToComplete(state, city, 'procession');
    const families = { ...player.renownByFamily };
    const pool = player.renownPool;
    settleProductionWindfall(state, city);
    expect(player.renownPool - pool).toBe(Math.floor(cost * PROJECTS.renownShare));
    expect(player.renownByFamily).toEqual(families);
  });
});

// --- the effect -------------------------------------------------------------

describe('the ten-turn effect', () => {
  it('adds three happiness as a labelled line, for ten turns', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    readyToComplete(state, city, 'fair');
    expect(happinessFrom(state, 0, 'The Fair')).toEqual([]);
    settleProductionWindfall(state, city);
    expect(happinessFrom(state, 0, 'The Fair')).toEqual([3]);
    const entries = (city.timed ?? []).filter((entry) => entry.card === 'fair');
    expect(entries.length).toBe(projectDef('fair').effects!.length);
    for (const entry of entries) expect(entry.expiresTurn).toBe(state.turn + PROJECTS.effectTurns);
    // Live while the turn is before its end, and gone at the end.
    state.turn += PROJECTS.effectTurns - 1;
    expect(happinessFrom(state, 0, 'The Fair')).toEqual([3]);
    state.turn += 1;
    expect(happinessFrom(state, 0, 'The Fair')).toEqual([]);
  });

  it('pays a yield for each citizen, read each turn', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    readyToComplete(state, city, 'fair');
    settleProductionWindfall(state, city);
    // The Fair: one gold for each citizen.
    city.population = 3;
    const fair = yieldLinesFrom(state, city, 'The Fair');
    expect(fair.reduce((sum, line) => sum + line.gold, 0)).toBe(3);
    city.population = 6;
    const grown = yieldLinesFrom(state, city, 'The Fair');
    expect(grown.reduce((sum, line) => sum + line.gold, 0)).toBe(6);
  });

  it('pays one for every two citizens on the other four', () => {
    const cases: [ProjectId, 'food' | 'science' | 'culture' | 'faith'][] = [
      ['harvestFeast', 'food'],
      ['symposium', 'science'],
      ['festival', 'culture'],
      ['procession', 'faith'],
    ];
    for (const [id, voice] of cases) {
      const state = flatState();
      openAllProjects(state, 0);
      const city = plant(state, 0, 5, 5);
      stampProjectEffect(state, city, id);
      city.population = 5;
      const lines = yieldLinesFrom(state, city, projectDef(id).name);
      expect(lines.reduce((sum, line) => sum + line[voice], 0), id).toBe(2);
      expect(happinessFrom(state, 0, projectDef(id).name), id).toEqual([3]);
    }
  });

  it('starts its ten turns again when the same project completes again, and does not stack', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    readyToComplete(state, city, 'fair');
    settleProductionWindfall(state, city);
    state.turn += 4;
    readyToComplete(state, city, 'fair');
    settleProductionWindfall(state, city);
    const entries = (city.timed ?? []).filter((entry) => entry.card === 'fair');
    expect(entries.length).toBe(projectDef('fair').effects!.length);
    for (const entry of entries) expect(entry.expiresTurn).toBe(state.turn + PROJECTS.effectTurns);
    expect(happinessFrom(state, 0, 'The Fair')).toEqual([3]);
    city.population = 4;
    expect(yieldLinesFrom(state, city, 'The Fair').reduce((sum, line) => sum + line.gold, 0)).toBe(4);
  });

  it('adds up across two different projects in one town', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const city = plant(state, 0, 5, 5);
    readyToComplete(state, city, 'fair');
    settleProductionWindfall(state, city);
    readyToComplete(state, city, 'festival');
    settleProductionWindfall(state, city);
    expect(happinessFrom(state, 0, 'The Fair')).toEqual([3]);
    expect(happinessFrom(state, 0, 'The Festival')).toEqual([3]);
    const total = explainHappiness(state, 0)
      .filter((line) => line.source.includes('Project · '))
      .reduce((sum, line) => sum + line.value, 0);
    expect(total).toBe(6);
  });

  it('is described in words from the same figures the settlement pays', () => {
    const clauses = describeProjectCompletion('fair', 70).map((clause) => clause.text);
    expect(clauses[0]).toBe('+70 gold at once');
    expect(clauses[1]).toBe('+14 renown toward great merchants');
    expect(clauses[2]).toBe(`for ${PROJECTS.effectTurns} turns, this city also gets:`);
    expect(clauses.length).toBeGreaterThan(3);
    expect(describeProjectCompletion('procession', 70).map((clause) => clause.text)[1]).toBe('+14 renown');
  });
});

// --- a great person's act -------------------------------------------------

describe('a great person’s act holds its project in every town', () => {
  /** A recruited great person of this roster row, standing in the town. */
  function personIn(state: GameState, city: City, id: GreatPersonId) {
    state.recruited.push(id);
    state.players[city.ownerId]!.greatPeopleRecruited += 1;
    return createUnit(state, city.ownerId, 'greatPerson', city.col, city.row, id);
  }

  /** Spends the person on its act, and fails loudly if the act is refused. */
  function act(state: GameState, unitId: number) {
    const result = applyCommand(state, { type: 'greatPersonAct', playerId: 0, unitId });
    if (!result.ok) throw new Error(result.error);
  }

  /** The timed entries one project hangs on a town. */
  function entriesOf(city: City, id: ProjectId) {
    return (city.timed ?? []).filter((entry) => entry.card === id);
  }

  /** Two towns of seat 0, far enough apart that neither works the other's hexes. */
  function twoTowns(state: GameState): [City, City] {
    return [plant(state, 0, 3, 5), plant(state, 0, 11, 5)];
  }

  /** What one town gets from a held project, at seat 0's cost by age. */
  function burstOf(state: GameState, id: ProjectId): number {
    return projectBurstFor(id, projectCost(state, 0, id))!.amount;
  }

  it('maps each family to its project in the rules', () => {
    expect(actProjectOf('scholar')).toBe('symposium');
    expect(actProjectOf('artist')).toBe('festival');
    expect(actProjectOf('merchant')).toBe('fair');
    expect(actProjectOf('engineer')).toBe('harvestFeast');
    expect(actProjectOf('general')).toBeNull();
  });

  it('a merchant holds The Fair in every town: its gold for each, and its effect on each', () => {
    const state = flatState();
    const [first, second] = twoTowns(state);
    const player = state.players[0]!;
    const unit = personIn(state, first, 'kushim');
    const before = player.gold;
    const pool = player.renownPool;
    const each = burstOf(state, 'fair');
    expect(each).toBe(projectCostAt('fair', 1, PROJECTS.hammersByAge));
    act(state, unit.id);
    expect(player.gold - before).toBe(2 * each);
    for (const city of [first, second]) {
      expect(entriesOf(city, 'fair')).toHaveLength(projectDef('fair').effects!.length);
      for (const entry of entriesOf(city, 'fair')) expect(entry.expiresTurn).toBe(state.turn + PROJECTS.effectTurns);
    }
    // A held project gives no renown (Claude's reading of section 6).
    expect(player.renownPool).toBe(pool);
  });

  it('a scholar holds The Symposium in every town: its science for each, and its effect on each', () => {
    const state = flatState();
    const [first, second] = twoTowns(state);
    const player = state.players[0]!;
    const unit = personIn(state, first, 'ahmes');
    player.researching = 'mining';
    const before = player.sciencePool;
    const pool = player.renownPool;
    const each = burstOf(state, 'symposium');
    expect(each).toBeGreaterThan(0);
    act(state, unit.id);
    const bought = player.techsResearched.includes('mining') ? techDef('mining').cost : 0;
    expect(player.sciencePool + bought).toBe(before + 2 * each);
    for (const city of [first, second]) {
      expect(entriesOf(city, 'symposium')).toHaveLength(projectDef('symposium').effects!.length);
    }
    expect(player.renownPool).toBe(pool);
  });

  it('refuses a merchant’s act with no town to hold The Fair in', () => {
    const state = flatState();
    state.recruited.push('kushim');
    state.players[0]!.greatPeopleRecruited += 1;
    const unit = createUnit(state, 0, 'greatPerson', 5, 5, 'kushim');
    expect(greatPersonActError(state, 0, unit.id)).toContain('to hold The Fair in');
  });

  it('a scholar still needs something under study', () => {
    const state = flatState();
    const [first] = twoTowns(state);
    const unit = personIn(state, first, 'ahmes');
    state.players[0]!.researching = null;
    expect(greatPersonActError(state, 0, unit.id)).toContain('nothing to study');
  });

  it('an artist holds The Festival in every town: its culture for each, and its happiness in each', () => {
    const state = flatState();
    const [first, second] = twoTowns(state);
    const player = state.players[0]!;
    const unit = personIn(state, first, 'ilimilku');
    const before = player.culturePool;
    const pool = player.renownPool;
    const each = burstOf(state, 'festival');
    expect(each).toBeGreaterThan(0);
    act(state, unit.id);
    if (player.statecraft.drafts === 0) expect(player.culturePool).toBe(before + 2 * each);
    for (const city of [first, second]) {
      expect(entriesOf(city, 'festival')).toHaveLength(projectDef('festival').effects!.length);
    }
    // The Festival's happiness is for each town. The empire's list folds one
    // label into one line, so two towns read as one line of twice the figure.
    expect(happinessFrom(state, 0, 'The Festival')).toEqual([6]);
    expect(player.renownPool).toBe(pool);
  });

  it('pays the held burst at the owner’s current cost by age', () => {
    const state = flatState();
    const [first] = twoTowns(state);
    const player = state.players[0]!;
    player.techsResearched.push(techOfAge(2));
    expect(highestAge(player.techsResearched)).toBe(2);
    const unit = personIn(state, first, 'kushim');
    const before = player.gold;
    act(state, unit.id);
    expect(player.gold - before).toBe(2 * projectCostAt('fair', 2, PROJECTS.hammersByAge));
  });

  it('does not stack with a built project: the turns start again', () => {
    const state = flatState();
    openAllProjects(state, 0);
    const [first, second] = twoTowns(state);
    readyToComplete(state, first, 'festival');
    settleProductionWindfall(state, first);
    state.turn += 3;
    const unit = personIn(state, first, 'ilimilku');
    act(state, unit.id);
    for (const city of [first, second]) {
      const entries = entriesOf(city, 'festival');
      expect(entries.length).toBe(projectDef('festival').effects!.length);
      for (const entry of entries) expect(entry.expiresTurn).toBe(state.turn + PROJECTS.effectTurns);
    }
    expect(happinessFrom(state, 0, 'The Festival')).toEqual([6]);
  });

  it('a card that raises what an act pays raises each town’s burst', () => {
    const state = flatState();
    const [first] = twoTowns(state);
    const player = state.players[0]!;
    // Leonardo's legacy: +50% to what an act pays (`effectAmplifier`,
    // `greatPersonAct`), read for every family.
    player.legacies.push({ id: 'leonardo', age: 4 });
    const unit = personIn(state, first, 'kushim');
    const before = player.gold;
    const each = burstOf(state, 'fair');
    act(state, unit.id);
    expect(player.gold - before).toBe(2 * Math.floor((each * 150) / 100));
  });

  it('an engineer keeps its hammers in one town and holds The Harvest Feast only there', () => {
    const state = flatState();
    const [first, second] = twoTowns(state);
    const player = state.players[0]!;
    const unit = personIn(state, first, 'imhotep');
    const pool = player.renownPool;
    const hammersBefore = first.hammerBasket;
    const foodBefore = first.foodBasket;
    const popBefore = first.population;
    const each = burstOf(state, 'harvestFeast');
    act(state, unit.id);
    const era = highestAge(player.techsResearched);
    expect(first.hammerBasket - hammersBefore).toBe(
      Math.floor(RULES.greatPeople.engineerHammers * era * (1 + RULES.greatPeople.actPerTech * player.techsResearched.length)),
    );
    // The food burst went into this town's basket, through the growth path:
    // either it is still there, or the town grew on it.
    expect(first.foodBasket - foodBefore === each || first.population > popBefore).toBe(true);
    expect(entriesOf(first, 'harvestFeast')).toHaveLength(projectDef('harvestFeast').effects!.length);
    expect(entriesOf(second, 'harvestFeast')).toEqual([]);
    expect(player.renownPool).toBe(pool);
  });

  it('a general holds nothing', () => {
    const state = flatState();
    const [first, second] = twoTowns(state);
    const general = GREAT_PERSON_IDS.find((id) => greatPersonDef(id).family === 'general')!;
    const unit = personIn(state, first, general);
    act(state, unit.id);
    expect(first.timed ?? []).toEqual([]);
    expect(second.timed ?? []).toEqual([]);
  });
});

// --- the Great Work ---------------------------------------------------------

describe('the Great Work project is unchanged', () => {
  it('keeps its printed cost and never completes', () => {
    const def = projectDef('greatWork');
    expect(def.greatWork).toBe(true);
    expect(def.cost).toBe(1);
    expect(def.burst).toBeUndefined();
    expect(def.effects).toBeUndefined();
    expect(isGreatWorkProject('greatWork')).toBe(true);
    const state = flatState();
    const city = plant(state, 0, 5, 5);
    expect(queueItemCost(state, 0, { kind: 'project', id: 'greatWork' })).toBe(1);
    city.queue = [{ kind: 'project', id: 'greatWork' }];
    city.hammerBasket = 500;
    expect(planProduction(state, city)).toBeNull();
    expect(settleProductionWindfall(state, city)).toEqual([]);
    expect(city.queue).toEqual([{ kind: 'project', id: 'greatWork' }]);
    expect(describeProjectCompletion('greatWork', 1)).toEqual([]);
    expect(projectRenownFor('greatWork', 1, PROJECTS.renownShare).amount).toBe(0);
    expect(projectBurstFor('greatWork', 1)).toBeNull();
  });
});

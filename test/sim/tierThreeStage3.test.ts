/**
 * **The Tier III build, group 3** (`docs/plans/tier-three-build-2026-12-27.md`).
 *
 * Group 3 adds steps to the yields of a hex, a town or an empire, and to what a
 * player sees. Each test plays one card's own text, with the case that must not
 * pay beside the case that must.
 */
import { describe, expect, it } from 'vitest';

import { productionQueueFor, valueContext } from '../../src/ai/bot';
import { scoreEffects } from '../../src/ai/value';
import { buildingDef, BUILDING_IDS, isBuildingOfCategory, isWonder } from '../../src/sim/buildingData';
import {
  advanceProduction,
  channelSurplus,
  claimTile,
  foundCityAt,
  growthSurplus,
  projectEffectTurns,
  queueItemCost,
  refreshCityDerived,
  secondItemProduction,
  stampProjectEffect,
  turnsToBuild,
} from '../../src/sim/cities';
import { declareWarError } from '../../src/sim/diplomacy';
import { raiseImprovement } from '../../src/sim/map';
import { openPact } from '../../src/sim/pacts';
import { writeEstablishedPost } from '../../src/sim/posts';
import { readCity, readEmpire } from '../../src/sim/readings';
import {
  type City,
  type GameState,
  type QueueItem,
  addBuilding,
  bumpRevision,
  createUnit,
  playerById,
  queueItemKey,
  reaimProduction,
} from '../../src/sim/state';
import { describeCard, explainCardCityYields, stripRefs } from '../../src/sim/statecraft';
import {
  cityScopeAdmits,
  countOf,
  countsAsCategory,
  keepsFestival,
  liveCityEffects,
  townCelebrates,
} from '../../src/sim/statecraft/evaluator';
import { type CardId, type DoctrineId, type OrderId, doctrineDef, orderDef } from '../../src/sim/statecraftData';
import { isVisibleTo, recomputeAllVisibility, recomputeVisibility } from '../../src/sim/visibility';
import { collectYields, explainEmpireLines, foldEmpireOutput } from '../../src/sim/yields/empire';
import { cityContext, explainTileYield, foldTile } from '../../src/sim/yields/hex';
import { explainCity, explainSurplusBuilt, foldCity } from '../../src/sim/yields/town';
import { at, bareState } from './improvementHelpers';

type Voice = 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';

function slot(state: GameState, id: string, playerId = 0): void {
  const sc = playerById(state, playerId)!.statecraft;
  const card = id as OrderId;
  if (!sc.orders.includes(card)) sc.orders.push(card);
  sc.slots.push({ card, sealedUntil: state.turn });
  bumpRevision(state);
}

function hold(state: GameState, id: string, playerId = 0): void {
  playerById(state, playerId)!.statecraft.doctrines.push(id as DoctrineId);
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

/** One citizen on this hex, and no citizen anywhere else. */
function work(state: GameState, city: City, ...cells: [number, number][]): void {
  for (const [col, row] of cells) claimTile(state, city, at(state, col, row));
  city.workedTiles = cells.map(([col, row]) => ({ col, row }));
  bumpRevision(state);
}

/** A religion held by seat 0, with its holy site beside this town. */
function religion(state: GameState, home: City): void {
  const site = at(state, home.col, home.row - 1);
  claimTile(state, home, site);
  raiseImprovement(site, 'holySite', state.turn);
  state.religions.push({
    id: 0,
    founderId: home.ownerId,
    name: 'The Testament',
    pantheon: [],
    follower: [],
    enhancer: [],
    foundedTurn: state.turn,
    holySite: { col: site.col, row: site.row },
  } as never);
  home.followers = { 0: home.population };
  bumpRevision(state);
}

function pays(state: GameState, city: City, card: string, voice: Voice): number {
  return explainCardCityYields(state, city)
    .filter((line) => line.card === card)
    .reduce((sum, line) => sum + line[voice], 0);
}

const words = (id: string): string => describeCard(id as CardId).map((clause) => stripRefs(clause.text)).join('; ');

describe('The Book of Ingenious Devices', () => {
  it('pays half the science of an Academy as production, rounded down, and keeps the science', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    work(state, city, [5, 4], [4, 5]);
    raiseImprovement(at(state, 5, 4), 'academy', state.turn);
    raiseImprovement(at(state, 4, 5), 'farm', state.turn);
    bumpRevision(state);
    const plain = foldTile(at(state, 5, 4), cityContext(state, city));
    const farm = foldTile(at(state, 4, 5), cityContext(state, city));
    slot(state, 'theBookOfIngeniousDevices');
    const list = explainTileYield(at(state, 5, 4), cityContext(state, city));
    const paid = foldTile(at(state, 5, 4), cityContext(state, city));
    expect(plain.science).toBeGreaterThan(1);
    expect(paid.science).toBe(plain.science);
    expect(paid.production - plain.production).toBe(Math.floor(plain.science / 2));
    expect(list[list.length - 1]).toMatchObject({ card: 'theBookOfIngeniousDevices', kind: 'add' });
    expect(foldTile(at(state, 4, 5), cityContext(state, city))).toEqual(farm);
  });

  it('reads the science after every other change to the hex', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    work(state, city, [5, 4]);
    raiseImprovement(at(state, 5, 4), 'academy', state.turn);
    slot(state, 'theBookOfIngeniousDevices');
    const before = foldTile(at(state, 5, 4), cityContext(state, city));
    hold(state, 'thePandidakterion');
    const after = foldTile(at(state, 5, 4), cityContext(state, city));
    expect(after.science).toBeGreaterThan(before.science);
    const list = explainTileYield(at(state, 5, 4), cityContext(state, city));
    const line = list[list.length - 1]!;
    expect(line.production).toBe(Math.floor(after.science / 2));
  });

  it('has a price for a bot that works an Academy, and none for one without', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    work(state, city, [5, 4]);
    const effects = orderDef('theBookOfIngeniousDevices' as OrderId).effects;
    expect(scoreEffects(effects, valueContext(state, playerById(state, 0)!))).toBe(0);
    raiseImprovement(at(state, 5, 4), 'academy', state.turn);
    bumpRevision(state);
    expect(scoreEffects(effects, valueContext(state, playerById(state, 0)!))).toBeGreaterThan(0);
  });
});

describe('The Limitanei', () => {
  it('pays a garrisoned town its best worked hex again, and a town with no unit nothing', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    work(state, city, [5, 4], [4, 5]);
    raiseImprovement(at(state, 5, 4), 'farm', state.turn);
    raiseImprovement(at(state, 4, 5), 'academy', state.turn);
    slot(state, 'smallTheLimitanei');
    expect(pays(state, city, 'smallTheLimitanei', 'science')).toBe(0);
    createUnit(state, 0, 'warrior', city.col, city.row);
    bumpRevision(state);
    const best = foldTile(at(state, 4, 5), cityContext(state, city));
    for (const voice of ['food', 'production', 'science', 'culture'] as const) {
      expect(pays(state, city, 'smallTheLimitanei', voice), voice).toBe(best[voice]);
    }
    expect(best.science).toBeGreaterThan(0);
    // The town gains the line and nothing else moves: it does not read itself.
    expect(explainCardCityYields(state, city).filter((line) => line.card === 'smallTheLimitanei')).toHaveLength(1);
    city.workedTiles = [];
    bumpRevision(state);
    expect(pays(state, city, 'smallTheLimitanei', 'science')).toBe(0);
  });

  it('replaces the older card of the same name', () => {
    expect(orderDef('smallTheLimitanei' as OrderId)).toMatchObject({ replaces: 'theLimitanei', rarity: 'rare' });
    expect(orderDef('theLimitanei' as OrderId).small).toBeUndefined();
  });
});

describe('The Free Imperial Cities', () => {
  it('pays half the spare food of a town of 12 as production, and the town keeps the food', () => {
    const state = bareState();
    const city = town(state, 5, 5, 12);
    // Flat food, so that twelve citizens leave some over.
    city.captureGrants = [{ card: 'theCensors' as CardId, yields: { food: 40 } }] as never;
    bumpRevision(state);
    const before = foldCity(state, city);
    const surplus = channelSurplus(state, city, before);
    expect(surplus).toBeGreaterThan(1);
    const growth = growthSurplus(state, city, before);
    hold(state, 'theFreeImperialCities');
    const after = foldCity(state, city);
    expect(after.production - before.production).toBeCloseTo(Math.floor(surplus / 2), 10);
    expect(after.food).toBe(before.food);
    expect(growthSurplus(state, city, after)).toBeCloseTo(growth, 10);
    city.population = 11;
    bumpRevision(state);
    expect(explainSurplusBuilt(state, city, foldCity(state, city))).toEqual([]);
  });

  it('pays nothing for a town that has too little food, or for one in unrest', () => {
    const state = bareState();
    const city = town(state, 5, 5, 12);
    city.workedTiles = [];
    hold(state, 'theFreeImperialCities');
    expect(channelSurplus(state, city, foldCity(state, city))).toBeLessThan(0);
    expect(explainSurplusBuilt(state, city, foldCity(state, city))).toEqual([]);
    city.captureGrants = [{ card: 'theCensors' as CardId, yields: { food: 90 } }] as never;
    bumpRevision(state);
    expect(explainSurplusBuilt(state, city, foldCity(state, city))).toHaveLength(1);
    city.unrest = { untilTurn: state.turn + 5 } as never;
    bumpRevision(state);
    expect(foldCity(state, city).production).toBe(0);
  });
});

describe('The Canons of the Holy Sepulchre', () => {
  const plain = BUILDING_IDS.find((id) => isBuildingOfCategory(id, 'science') && !isBuildingOfCategory(id, 'faith') &&
    !isWonder(id) && buildingDef(id).oncePerEmpire !== true && (buildingDef(id).effects ?? []).length === 0)!;
  const church = BUILDING_IDS.find((id) => isBuildingOfCategory(id, 'faith') && !isWonder(id))!;
  const wonder = BUILDING_IDS.find((id) => isWonder(id) && !isBuildingOfCategory(id, 'faith'))!;
  const count = (state: GameState, city: City): number =>
    countOf(state, 0, 'test' as never, { kind: 'pays', where: 'city', basis: 'count', count: 'buildingsOfCategory', category: 'faith', within: 'city', to: 'gold', amount: 1 } as never, city);

  it('counts a library bought with faith as a faith building, and not one bought with gold', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    city.buildings = [];
    addBuilding(state, city, plain, 'faith');
    addBuilding(state, city, church, 'faith');
    addBuilding(state, city, wonder, 'faith');
    bumpRevision(state);
    expect(count(state, city)).toBe(1);
    hold(state, 'theCanonsOfTheHolySepulchre');
    // The church still counts once, and the wonder does not count.
    expect(count(state, city)).toBe(2);
    expect(countsAsCategory(state, city, plain, 'faith')).toBe(true);
    expect(countsAsCategory(state, city, plain, 'science')).toBe(true);
    expect(countsAsCategory(state, city, wonder, 'faith')).toBe(false);
    expect(cityScopeAdmits(state, city, { test: 'buildingsOfCategory', category: 'faith', atLeast: 2 })).toBe(true);
    city.buildingBanks = { ...city.buildingBanks, [plain]: 'gold' };
    bumpRevision(state);
    expect(count(state, city)).toBe(1);
  });
});

describe('The Congress of Princes', () => {
  function courts(): { state: GameState; mine: City; theirs: City } {
    const state = bareState(24, 12);
    state.wars = [];
    const mine = town(state, 5, 5, 6);
    town(state, 5, 9, 3);
    const theirs = town(state, 16, 5, 6, 1);
    mine.captureGrants = [{ card: 'theCensors' as CardId, yields: { science: 80 } }] as never;
    theirs.captureGrants = [{ card: 'theCensors' as CardId, yields: { science: 100, culture: 60 } }] as never;
    bumpRevision(state);
    return { state, mine, theirs };
  }
  const lines = (state: GameState, city: City) =>
    explainCity(state, city).lines.filter((line) => line.card === 'theCongressOfPrinces');

  it('pays the capital 4% of what an ally makes, and nothing for a friend', () => {
    const { state, mine } = courts();
    slot(state, 'theCongressOfPrinces');
    expect(lines(state, mine)).toEqual([]);
    const pact = openPact(state, 0, 1);
    bumpRevision(state);
    expect(lines(state, mine)).toEqual([]);
    pact.alliance = 'defence';
    bumpRevision(state);
    const made = foldEmpireOutput(state, 1);
    const paid = lines(state, mine);
    expect(paid.map((line) => line.source)).toEqual(['The Congress of Princes', 'The Congress of Princes'].map(() => expect.stringContaining('B')));
    expect(paid.reduce((sum, line) => sum + line.science, 0)).toBe(Math.floor(made.science * 0.04));
    expect(paid.reduce((sum, line) => sum + line.culture, 0)).toBe(Math.floor(made.culture * 0.04));
    expect(made.science).toBeGreaterThanOrEqual(100);
    // The other town of the empire gains nothing.
    expect(lines(state, state.cities[1]!)).toEqual([]);
  });

  it('does not loop between two allies who both hold it, and each reads the other before its own share', () => {
    const { state, mine, theirs } = courts();
    openPact(state, 0, 1).alliance = 'learning';
    bumpRevision(state);
    const alone = foldEmpireOutput(state, 1).science;
    slot(state, 'theCongressOfPrinces');
    slot(state, 'theCongressOfPrinces', 1);
    const paid = lines(state, mine).reduce((sum, line) => sum + line.science, 0);
    expect(paid).toBe(Math.floor(alone * 0.04));
    expect(lines(state, theirs).length).toBeGreaterThan(0);
    // The remembered reading and the fresh one agree, whichever seat asks first.
    const fresh = foldCity(state, mine, [], mine.queue[0]).science;
    readEmpire(state, 1);
    expect(foldCity(state, mine, [], mine.queue[0], readCity(state, mine)).science).toBeCloseTo(fresh, 10);
  });

  it('banks the same share for both seats, whichever banks first', () => {
    const { state, mine } = courts();
    openPact(state, 0, 1).alliance = 'learning';
    slot(state, 'theCongressOfPrinces');
    const player = playerById(state, 0)!;
    const expected = readEmpire(state, 0).totals.science;
    const before = player.sciencePool;
    collectYields(state);
    expect(mine.ownerId).toBe(0);
    expect(player.sciencePool - before).toBeCloseTo(expected, 8);
  });

  it('has a price for a bot with an ally, and none for one without', () => {
    const { state } = courts();
    const effects = orderDef('theCongressOfPrinces' as OrderId).effects;
    expect(scoreEffects(effects, valueContext(state, playerById(state, 0)!))).toBe(0);
    openPact(state, 0, 1).alliance = 'trade';
    bumpRevision(state);
    expect(scoreEffects(effects, valueContext(state, playerById(state, 0)!))).toBeGreaterThan(0);
  });
});

describe('Canossa', () => {
  function faithful(): { state: GameState; theirs: City } {
    const state = bareState(24, 12);
    state.wars = [];
    const mine = town(state, 5, 5, 6);
    const theirs = town(state, 16, 5, 6, 1);
    theirs.captureGrants = [{ card: 'theCensors' as CardId, yields: { science: 100, culture: 60 } }] as never;
    religion(state, mine);
    hold(state, 'canossa');
    return { state, theirs };
  }

  it('bars an empire whose capital follows from war on you, and leaves you free to declare', () => {
    const { state, theirs } = faithful();
    expect(declareWarError(state, 1, 0)).toBeNull();
    theirs.followers = { 0: theirs.population };
    bumpRevision(state);
    expect(declareWarError(state, 1, 0)).toContain('Canossa');
    expect(declareWarError(state, 0, 1)).toBeNull();
  });

  it('pays the empire 15% of what that empire makes, and nothing while its capital does not follow', () => {
    const { state, theirs } = faithful();
    const paid = () => explainEmpireLines(state, 0).filter((line) => line.card === 'canossa');
    expect(paid()).toEqual([]);
    theirs.followers = { 0: theirs.population };
    bumpRevision(state);
    const made = foldEmpireOutput(state, 1);
    expect(paid().reduce((sum, line) => sum + line.science, 0)).toBe(Math.floor(made.science * 0.15));
    expect(paid().reduce((sum, line) => sum + line.culture, 0)).toBe(Math.floor(made.culture * 0.15));
    // The other empire loses nothing.
    expect(foldEmpireOutput(state, 1).science).toBe(made.science);
  });

  it('is a Tier IV Doctrine', () => {
    expect(doctrineDef('canossa' as DoctrineId).tier).toBe(4);
  });
});

describe('The Feast of the Muses', () => {
  it('doubles the turns of a celebration that starts, and not of one that runs', () => {
    const state = bareState();
    const city = town(state, 5, 5);
    const base = projectEffectTurns(state, 0);
    expect(stampProjectEffect(state, city, 'fair')).toBe(state.turn + base);
    slot(state, 'theFeastOfTheMuses');
    expect(projectEffectTurns(state, 0)).toBe(base * 2);
    expect(stampProjectEffect(state, city, 'festival')).toBe(state.turn + base * 2);
    expect(city.timed!.filter((entry) => entry.card === 'fair').every((entry) => entry.expiresTurn === state.turn + base)).toBe(true);
    // Another empire's towns do not change.
    expect(projectEffectTurns(state, 1)).toBe(base);
  });
});

describe('The Joyous Entries', () => {
  it('gives a town that works a great-person work the Festival, with no timed effect', () => {
    const state = bareState();
    const city = town(state, 5, 5, 6);
    const other = town(state, 9, 5, 6);
    work(state, city, [5, 4]);
    raiseImprovement(at(state, 5, 4), 'landmark', state.turn);
    hold(state, 'theJoyousEntries');
    const player = playerById(state, 0)!;
    const pool = player.culturePool;
    expect(townCelebrates(state, city)).toBe(true);
    expect(townCelebrates(state, city, 'festival')).toBe(true);
    expect(townCelebrates(state, city, 'fair')).toBe(false);
    expect(cityScopeAdmits(state, city, { test: 'celebrating' })).toBe(true);
    expect(pays(state, city, 'festival', 'culture')).toBe(3);
    expect(city.timed ?? []).toEqual([]);
    expect(player.culturePool).toBe(pool);
    expect(townCelebrates(state, other)).toBe(false);
    // No citizen on the hex, no Festival.
    city.workedTiles = [];
    bumpRevision(state);
    expect(keepsFestival(state, city)).toBe(false);
    expect(pays(state, city, 'festival', 'culture')).toBe(0);
  });

  it('does not add a second effect to a town that held a Festival', () => {
    const state = bareState();
    const city = town(state, 5, 5, 6);
    work(state, city, [5, 4]);
    raiseImprovement(at(state, 5, 4), 'landmark', state.turn);
    hold(state, 'theJoyousEntries');
    const happiness = () =>
      liveCityEffects(state, city).filter((entry) => entry.card === 'festival' && entry.effect.kind === 'happiness').length;
    expect(happiness()).toBe(1);
    stampProjectEffect(state, city, 'festival');
    bumpRevision(state);
    expect(happiness()).toBe(1);
    expect(pays(state, city, 'festival', 'culture')).toBe(3);
  });
});

describe('The Bâtiments du Roi', () => {
  const GRANARY: QueueItem = { kind: 'building', id: 'granary' };
  const WARRIOR: QueueItem = { kind: 'unit', id: 'warrior' };
  const FAIR: QueueItem = { kind: 'project', id: 'fair' };

  function court(): { state: GameState; city: City } {
    const state = bareState();
    const city = town(state, 5, 5, 5);
    city.buildings = city.buildings.filter((id) => id !== 'granary');
    raiseImprovement(at(state, 5, 4), 'mine', state.turn);
    work(state, city, [5, 4]);
    return { state, city };
  }

  it('banks half the production toward the second row, and the first loses nothing', () => {
    const { state, city } = court();
    city.queue = [GRANARY, FAIR];
    bumpRevision(state);
    expect(secondItemProduction(state, city)).toBe(0);
    hold(state, 'theBatimentsDuRoi');
    const full = foldCity(state, city, [], GRANARY).production;
    const second = foldCity(state, city, [], FAIR).production / 2;
    expect(second).toBeGreaterThan(0);
    expect(secondItemProduction(state, city)).toBeCloseTo(second, 10);
    collectYields(state);
    expect(city.hammerBasket).toBeCloseTo(full, 10);
    expect(city.itemProgress).toEqual({ [queueItemKey(FAIR)]: second });
    // A town that is not the capital builds one item.
    const other = town(state, 9, 5, 4);
    other.queue = [GRANARY, FAIR];
    bumpRevision(state);
    expect(secondItemProduction(state, other)).toBe(0);
  });

  it('completes the second row first when its bucket pays for it, and keeps the remainder', () => {
    const { state, city } = court();
    hold(state, 'theBatimentsDuRoi');
    city.queue = [GRANARY, WARRIOR, FAIR];
    city.hammerBasket = 1;
    const cost = queueItemCost(state, 0, WARRIOR)!;
    city.itemProgress = { [queueItemKey(WARRIOR)]: cost + 3 };
    bumpRevision(state);
    advanceProduction(state);
    expect(state.units.some((unit) => unit.type === 'warrior')).toBe(true);
    expect(city.queue).toEqual([GRANARY, FAIR]);
    expect(city.hammerBasket).toBe(1);
    expect(city.itemProgress).toEqual({ [queueItemKey(FAIR)]: 3 });
  });

  it('completes a project in the second row', () => {
    const { state, city } = court();
    hold(state, 'theBatimentsDuRoi');
    city.queue = [GRANARY, FAIR];
    city.hammerBasket = 1;
    city.itemProgress = { [queueItemKey(FAIR)]: queueItemCost(state, 0, FAIR)! };
    bumpRevision(state);
    advanceProduction(state);
    expect(townCelebrates(state, city, 'fair')).toBe(true);
    expect(city.queue).toEqual([GRANARY]);
    expect(city.itemProgress).toBeUndefined();
  });

  it('completes nothing in the second row without the Doctrine', () => {
    const { state, city } = court();
    city.queue = [GRANARY, WARRIOR];
    city.itemProgress = { [queueItemKey(WARRIOR)]: 500 };
    bumpRevision(state);
    advanceProduction(state);
    expect(city.queue).toEqual([GRANARY, WARRIOR]);
  });

  it('keeps the hammers of two rows of the same item when the first is finished or put down', () => {
    const { city } = court();
    city.queue = [WARRIOR];
    city.hammerBasket = 2;
    city.itemProgress = { [queueItemKey(WARRIOR)]: 7 };
    reaimProduction(city, queueItemKey(WARRIOR), false);
    expect(city.hammerBasket).toBe(9);
    expect(city.itemProgress).toBeUndefined();
    city.queue = [GRANARY, WARRIOR];
    city.itemProgress = { [queueItemKey(WARRIOR)]: 4 };
    reaimProduction(city, queueItemKey(WARRIOR), true);
    expect(city.hammerBasket).toBe(0);
    expect(city.itemProgress).toEqual({ [queueItemKey(WARRIOR)]: 13 });
  });

  it('puts nothing toward the Great Work project', () => {
    const { state, city } = court();
    hold(state, 'theBatimentsDuRoi');
    city.queue = [GRANARY, { kind: 'project', id: 'greatWork' }];
    bumpRevision(state);
    expect(secondItemProduction(state, city)).toBe(0);
  });

  it('quotes the second row at half speed', () => {
    const { state, city } = court();
    city.queue = [GRANARY, FAIR];
    bumpRevision(state);
    const plain = turnsToBuild(state, city, FAIR, 1)!;
    hold(state, 'theBatimentsDuRoi');
    expect(turnsToBuild(state, city, FAIR, 1)!).toBeGreaterThan(plain);
    expect(turnsToBuild(state, city, GRANARY, 0)).toBeGreaterThan(0);
  });

  it('gives a bot more than one row for its capital, and a price', () => {
    const { state, city } = court();
    const player = playerById(state, 0)!;
    const ranked = [GRANARY, FAIR, WARRIOR].map((item) => ({ item, score: 1 })) as never;
    hold(state, 'theBatimentsDuRoi');
    expect(productionQueueFor(state, player, city, ranked).length).toBeGreaterThan(1);
    expect(scoreEffects(doctrineDef('theBatimentsDuRoi' as DoctrineId).effects, valueContext(state, player))).toBeGreaterThan(0);
  });
});

describe('The Merchant Newsletters', () => {
  it('shows the land within two hexes of a town with your post, behind high ground too', () => {
    const state = bareState(30, 14);
    town(state, 4, 6);
    const abroad = town(state, 20, 6, 4, 1);
    // A mountain beside the town hides the hex behind it from ordinary sight.
    at(state, 21, 6).terrain = 'mountain' as never;
    recomputeAllVisibility(state);
    const seen = (col: number, row: number) => isVisibleTo(state, 0, col, row);
    slot(state, 'theMerchantNewsletters');
    recomputeVisibility(state, 0);
    expect(seen(20, 6)).toBe(false);
    // The post shows the land at once.
    writeEstablishedPost(state, abroad, 0);
    expect(seen(20, 6)).toBe(true);
    expect(seen(22, 6)).toBe(true);
    expect(seen(24, 6)).toBe(false);
    abroad.posts = [];
    bumpRevision(state);
    recomputeVisibility(state, 0);
    expect(seen(20, 6)).toBe(false);
  });
});

describe('The Resident Ambassadors', () => {
  it('shows what the units and towns of a friend see, and nothing without the card or the friendship', () => {
    const state = bareState(30, 14);
    state.wars = [];
    town(state, 4, 6);
    const theirs = town(state, 20, 6, 4, 1);
    createUnit(state, 1, 'warrior', 26, 6);
    const seen = (col: number, row: number) => isVisibleTo(state, 0, col, row);
    slot(state, 'theResidentAmbassadors');
    recomputeVisibility(state, 0);
    expect(seen(theirs.col, theirs.row)).toBe(false);
    openPact(state, 0, 1);
    bumpRevision(state);
    recomputeVisibility(state, 0);
    expect(seen(theirs.col, theirs.row)).toBe(true);
    expect(seen(26, 6)).toBe(true);
    // The friend does not hold the card, so it sees nothing of yours.
    recomputeVisibility(state, 1);
    expect(isVisibleTo(state, 1, 4, 6)).toBe(false);
    playerById(state, 0)!.statecraft.slots = [];
    bumpRevision(state);
    recomputeVisibility(state, 0);
    expect(seen(26, 6)).toBe(false);
  });
});

describe('the words of group 3', () => {
  it('print each rule in full', () => {
    expect(words('theBookOfIngeniousDevices')).toContain('production equal to half its science');
    expect(words('theFreeImperialCities')).toContain('half its spare food');
    expect(words('theCongressOfPrinces')).toContain('4%');
    expect(words('canossa')).toContain('cannot declare war on you');
    expect(words('theFeastOfTheMuses')).toContain('twice as long');
    expect(words('theBatimentsDuRoi')).toContain('at half speed');
    expect(words('theMerchantNewsletters')).toContain('within 2 hexes');
    for (const id of ['smallTheLimitanei', 'theCanonsOfTheHolySepulchre', 'theJoyousEntries', 'theResidentAmbassadors']) {
      expect(words(id).length, id).toBeGreaterThan(10);
    }
  });
});

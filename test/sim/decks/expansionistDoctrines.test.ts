import { cardGreatWorkBonuses } from '../../../src/sim/statecraft/evaluator';
/**
 * **Doctrine batch DT2: Expansionist's Doctrines that need no new shape**
 * (`docs/plans/doctrines-build-triage.md`). `expansionist.test.ts` holds the rows
 * to the sheet. This file checks that each row pays what its text says, in a real
 * fold, and that each drawback bites.
 *
 * Batch DT6 adds The Highland Clans, The Curator of Waters and All Roads Lead to
 * Rome. Batch DT7 adds The Inward Roads. Batch DT12 adds the land: The Georgics, The
 * Wildwood Compact, The Planted Towns and Arcadia. Batch DT13 adds The Hydraulic
 * Empire, The Builder Kings and The Censors. Batch DT19 adds the deck's last,
 * Human Sacrifice.
 *
 * The Expansionist build of 2026-12-18 retired five rows and changed eleven.
 * A test of a row's old text lends the row its old effects (`BEFORE`), so the
 * shapes those effects use keep their coverage. The new rows and the new
 * texts are tested in `expansionistBuild.test.ts`.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { valueContext } from '../../../src/ai/bot';
import { scoreCard } from '../../../src/ai/council';
import { scoreEffects } from '../../../src/ai/value';
import { explainCardImpact, foldCardImpact } from '../../../src/sim/cardImpact';
import {
  assignCitizens,
  assignableTiles,
  borderGrowth,
  explainGrowthPercent,
  foldGrowthPercent,
  foundCityAt,
  isWorkableTile,
  realiseItem,
  refreshCityDerived,
  settleProduction,
  settleProductionWindfall,
} from '../../../src/sim/cities';
import { lastCensus, runCensus } from '../../../src/sim/census';
import { type Command, applyCommand } from '../../../src/sim/commands';

import { dispatch, snapshotState } from '../../../src/sim/game';
import { levyError, levyOptions, levyStandingWait } from '../../../src/sim/levies';
import {
  cityRite,
  greatRiteAt,
  realmRiteError,
  riteCostFor,
} from '../../../src/sim/religion';
import type { RiteId } from '../../../src/sim/religionData';
import { RULES } from '../../../src/sim/rulesData';
import { routeStartable } from '../../../src/sim/trade';

import { tradeLedger } from '../../../src/ui/tradeScreen';
import { raiseImprovement, tileIndex, tileNeighbors } from '../../../src/sim/map';
import { markMountainAdjacency } from '../../../src/sim/mapgen';
import {
  authorityOf,
  explainAuthority,
  explainFoundingCost,
  explainHappiness,
  happinessOf,
} from '../../../src/sim/meters';
import { writeEstablishedPost } from '../../../src/sim/posts';
import { connectedCities } from '../../../src/sim/routes';
import {
  type City,
  type GameState,
  type Player,
  addBuilding,
  bumpRevision,
  createUnit,
  playerById,
} from '../../../src/sim/state';
import { adoptGovernmentAt, describeCard, doctrineBagFor, statecraftBlocker, stripRefs } from '../../../src/sim/statecraft';
import {
  cardCityRuleAt,
  cardWorkAgeFactor,
  cityScopeAdmits,
  countOf,
  explainCardPercentYields,
  groundFactsFor,
  holdsLevyGrant,
  scopedCardTileLines,
  tileConditionHolds,
  windfallPayout,
} from '../../../src/sim/statecraft/evaluator';
import {
  type CardEffect,
  type CityScope,
  type DoctrineId,
  type OrderId,
  DECK_FILE_DOCTRINES,
  doctrineDef,
  governmentsAtTier,
  poolDoctrines,
} from '../../../src/sim/statecraftData';
import {
  collectYields,
  explainEmpireLines,
  foldEmpireIncome,
  foldEmpireLines,
  foldEmpireRates,
} from '../../../src/sim/yields/empire';
import { cityContext, explainTileYield, foldTileLines, yieldContextFor } from '../../../src/sim/yields/hex';
import { explainCentreYield, foldCentre, foldCity, productionModifiers } from '../../../src/sim/yields/town';
import { at, bareState } from '../improvementHelpers';
import { createGame } from '../newGameHelpers';
import { lendDoctrineEffects } from '../statecraftHelpers';
import { evenMeter } from '../meterHelpers';

/**
 * The rows built so far: the eleven of batch DT2, batch DT5's The Garden Peoples, the
 * three of batch DT6, batch DT7's The Inward Roads, the four of batch DT12, the
 * three of batch DT13 and batch DT19's Human Sacrifice, each with the band its sheet
 * table gives it.
 */
const ROWS: readonly (readonly [string, number])[] = [
  ['boundToTheSoil', 1],
  ['theGiftOfTheRiver', 1],
  ['theCommanderies', 1],
  ['theOfficeOfWorksDoctrine', 1],
  ['theGeorgics', 2],
  ['synoecism', 2],
  ['empireWithoutEnd', 2],
  ['theRoyalRoad', 2],
  ['theCorveeDoctrine', 2],
  ['cropRotation', 3],
  ['theBuilderKings', 3],
  ['thePlantedTowns', 3],
  ['theFreeImperialCities', 3],
  ['theHydraulicEmpire', 4],
  ['theCathedralLodges', 4],
  ['theHighTowns', 4],
  ['theMandarinate', 4],
  ['theInwardRoads', 4],
];

/** The rows the builds of 2026-12-18 and 2026-12-27 retired. Each keeps its row, for saves. */
const RETIRED: readonly string[] = ['theHighlandClans', 'theCensors', 'theContentedCity', 'theCuratorOfWaters', 'humanSacrifice', 'allRoadsLeadToRome', 'thePhysiocrats'];

/**
 * The effects of the rows the build of 2026-12-18 changed, as they stood
 * before it. A test of the old text lends a row these, so the shapes keep
 * their coverage.
 */
const BEFORE: Record<string, CardEffect[]> = {
  // The row below changed in the Tier IV build of 2026-12-27.
  theHighTowns: [
    { kind: 'rule', rule: 'workMountains' },
    { kind: 'pays', where: 'hex', production: 4, on: { test: 'terrain', terrain: 'mountain' } },
    { kind: 'pays', where: 'hex', production: 1, perAdjacentMountain: true, on: { test: 'adjacentMountain' } },
  ],
  boundToTheSoil: [
    { kind: 'unitStat', stat: 'charges', amount: 1, class: { type: 'worker' } },
    { kind: 'pays', where: 'hex', on: { test: 'improvement', improvement: 'farm' }, food: 1, production: 1 },
  ],
  theGiftOfTheRiver: [
    { kind: 'pays', where: 'hex', food: 1, production: 1, on: { test: 'river' } },
    { kind: 'happiness', amount: -1, per: 'city', scope: { test: 'notFreshwater' } },
  ],
  synoecism: [
    { kind: 'rulePercent', rule: 'growthSurplus', percent: 30, scope: { test: 'populationAtLeast', value: 6 } },
    { kind: 'meterRule', rule: 'cityCost', delta: 1, scope: { test: 'notCaptured' } },
  ],
  theGeorgics: [
    { kind: 'workAge', factor: 2 },
    { kind: 'pays', where: 'hex', production: 1, on: { test: 'all', of: [{ test: 'improved' }, { test: 'standingSince', turns: 20 }] } },
  ],
  empireWithoutEnd: [{ kind: 'authority', amount: 1, per: 'city' }],
  theBuilderKings: [
    { kind: 'productionBonus', category: 'wonder', percent: 25 },
    { kind: 'pays', where: 'hex', basis: 'count', count: 'wonders', within: 'city', on: { test: 'improvement', improvement: 'manufactory' }, production: 2 },
  ],
  allRoadsLeadToRome: [
    { kind: 'pays', where: 'city', basis: 'count', scope: { test: 'capital' }, count: 'citiesAdmitted', admits: { test: 'connected' }, to: 'production', percent: 3, stage: 'city', max: 15 },
    { kind: 'pays', where: 'city', basis: 'count', scope: { test: 'capital' }, count: 'citiesAdmitted', admits: { test: 'connected' }, to: 'gold', percent: 3, stage: 'city', max: 15 },
    { kind: 'meterRule', rule: 'cityCost', delta: 2, scope: { test: 'notConnected' } },
  ],
  thePlantedTowns: [
    { kind: 'foundingRider', population: 3, building: 'monument' },
    { kind: 'rule', rule: 'trainedSettlerCostsCitizen' },
  ],
  theCathedralLodges: [
    { kind: 'pays', where: 'hex', wholePercent: 100, on: { test: 'improvement', improvement: 'manufactory' } },
    { kind: 'productionBonus', category: 'wonder', percent: 30, scope: { test: 'hasImprovement', improvement: 'manufactory' } },
    { kind: 'greatWorkBonus', percent: 30, scope: { test: 'hasImprovement', improvement: 'manufactory' } },
  ],
  theMandarinate: [
    { kind: 'pays', where: 'empire', basis: 'count', count: 'authoritySurplus', to: 'science', percent: 1, stage: 'empire', max: 30 },
    { kind: 'pays', where: 'empire', basis: 'count', count: 'authoritySurplus', to: 'culture', percent: 1, stage: 'empire', max: 30 },
    { kind: 'meterRule', rule: 'cityCost', delta: 1 },
  ],
  theInwardRoads: [
    { kind: 'percentYields', yield: 'science', percent: 20, scope: { test: 'connected' } },
    { kind: 'percentYields', yield: 'culture', percent: 20, scope: { test: 'connected' } },
    { kind: 'rule', rule: 'noForeignRoutes' },
  ],
};

/** Lends a changed row its effects from before the build of 2026-12-18. */
function asBefore(id: string): void {
  lend(id, BEFORE[id]!);
}

/** Lent rows, put back after each test, so a failed test cannot leak one into the next. */
const lent: (() => void)[] = [];
afterEach(() => {
  while (lent.length > 0) lent.pop()!();
});

/** Lends a Doctrine other effects for this test alone. */
function lend(id: string, effects: readonly CardEffect[]): void {
  lent.push(lendDoctrineEffects(id as DoctrineId, effects));
}

function seat(state: GameState, id = 0): Player {
  return playerById(state, id)!;
}

/** Gives seat 0 a Doctrine, as a chosen offer does. */
function hold(state: GameState, id: string, playerId = 0): void {
  seat(state, playerId).statecraft.doctrines.push(id as DoctrineId);
  bumpRevision(state);
}

/** A town of a given size for this seat, with an empty queue. */
function town(state: GameState, col: number, row: number, population = 1, playerId = 0): City {
  const city = foundCityAt(state, playerId, at(state, col, row));
  city.population = population;
  city.largestSize = population;
  city.queue = [];
  refreshCityDerived(state, city);
  bumpRevision(state);
  return city;
}

/** What one hex pays the town working it. */
function hexPays(state: GameState, city: City, col: number, row: number) {
  return foldTileLines(explainTileYield(at(state, col, row), cityContext(state, city)));
}

/** What one town costs seat 0 in authority, as a positive figure. */
function townWrit(state: GameState, city: City): number {
  const entry = explainAuthority(state, 0).find(
    (one) => one.part === 'cost' && one.source.startsWith(city.name),
  );
  if (!entry) throw new Error(`no authority line for ${city.name}`);
  // `0 - x` rather than `-x`, so a town that costs nothing reads as 0, not -0.
  return 0 - entry.value;
}

/** What seat 0 is quoted, in authority, to found a town on this hex. */
function foundingQuote(state: GameState, col: number, row: number): number {
  const entry = explainFoundingCost(state, 0, at(state, col, row)).find((one) => one.meter === 'authority')!;
  return 0 - entry.value;
}

/** The sum of a meter's lines whose source names this text. */
function linesNaming(lines: readonly { source: string; value: number }[], name: string): number {
  return lines.filter((entry) => entry.source.includes(name)).reduce((sum, entry) => sum + entry.value, 0);
}

describe('batch DT2: the rows', () => {

  it('opens an offer for an Expansionist seat that adopts a tier-4 government, and it blocks End Turn', () => {
    const g = createGame({
      seed: 3,
      sizeName: 'duel',
      players: [
        { name: 'Ada', color: '#a00', isHuman: true, leader: 'pachacuti' },
        { name: 'Bors', color: '#00a', isHuman: true, leader: 'qinShiHuang' },
      ],
    });
    const ada = seat(g.state);
    expect(ada.decks).toContain('expansionist');
    expect(doctrineBagFor(g.state, ada, 1)).toEqual(expect.arrayContaining(['boundToTheSoil', 'theCommanderies']));
    ada.statecraft.pendingGovernment = { tier: 1, options: governmentsAtTier(1) };
    adoptGovernmentAt(g.state, ada, 0);
    const offer = ada.statecraft.pendingDoctrine;
    expect(offer).toBeDefined();
    expect(offer!.options.length).toBeGreaterThan(0);
    expect(statecraftBlocker(ada)).not.toBeNull();
    // Taking one spends the offer and holds the card.
    const taken = offer!.options[0]!;
    const result = applyCommand(g.state, { type: 'chooseDoctrine', playerId: 0, optionIndex: 0 });
    expect(result.ok).toBe(true);
    expect(ada.statecraft.doctrines).toContain(taken);
    expect(ada.statecraft.pendingDoctrine).toBeUndefined();
  });

  it('gives the bots a finite price for every row, and the impact stamp reads each one', () => {
    const state = bareState(24, 14);
    town(state, 5, 5, 8);
    town(state, 15, 5, 6);
    raiseImprovement(at(state, 5, 4), 'farm', 0);
    bumpRevision(state);
    const player = seat(state);
    for (const [id] of ROWS) {
      const score = scoreCard(player, id as never, valueContext(state, player));
      expect(Number.isFinite(score), id).toBe(true);
      expect(() => explainCardImpact(state, 0, { kind: 'doctrine', id: id as DoctrineId }), id).not.toThrow();
    }
  });

  it('deals each row at its tier, from the Expansionist bag and no other', () => {
    for (const [id, band] of ROWS) {
      const def = doctrineDef(id as DoctrineId);
      expect(def.band, id).toBe(band);
      expect(def.decks, id).toEqual(['expansionist']);

        expect(def.retired, id).toBeUndefined();
        expect(poolDoctrines(def.tier), id).toContain(id);
    }
    for (const id of RETIRED) {
      const def = doctrineDef(id as DoctrineId);
      expect(def.retired, id).toBe(true);
      expect(poolDoctrines(def.tier), id).not.toContain(id);
    }
    expect([...DECK_FILE_DOCTRINES.expansionist].sort()).toEqual([...ROWS.map(([id]) => id), ...RETIRED].sort());
  });
});

describe('Bound to the Soil', () => {
  it('gives a worker gained from now on one more charge, and leaves a worker already held alone', () => {
    const state = bareState();
    const plain = createUnit(state, 0, 'worker', 2, 2);
    const before = plain.chargesLeft!;
    hold(state, 'boundToTheSoil');
    expect(plain.chargesLeft).toBe(before);
    const fresh = createUnit(state, 0, 'worker', 3, 2);
    expect(fresh.chargesLeft).toBe(before + 1);
    // Another empire's worker is untouched, and so is another kind of unit.
    expect(createUnit(state, 1, 'worker', 4, 2).chargesLeft).toBe(before);
  });

  it('adds food and production to a farm and leaves forest gardens and bare ground unchanged (the row before 2026-12-18)', () => {
    asBefore('boundToTheSoil');
    const state = bareState();
    const city = town(state, 5, 5, 4);
    raiseImprovement(at(state, 5, 4), 'forestGarden', 0);
    at(state, 5, 4).feature = 'forest';
    raiseImprovement(at(state, 6, 5), 'farm', 0);
    bumpRevision(state);
    const tended = hexPays(state, city, 5, 4);
    const farm = hexPays(state, city, 6, 5);
    const wild = hexPays(state, city, 4, 5);
    hold(state, 'boundToTheSoil');
    expect(hexPays(state, city, 5, 4)).toEqual(tended);
    expect(hexPays(state, city, 6, 5)).toEqual({ ...farm, food: farm.food + 1, production: farm.production + 1 });
    expect(hexPays(state, city, 4, 5)).toEqual(wild);
  });
});

describe('The Gift of the River', () => {
  it('pays +1 food and +1 production beside a river, and nothing on a lake shore', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const river = at(state, 5, 4);
    river.riverEdges = 1;
    const shore = at(state, 6, 5);
    shore.freshwater = true;
    bumpRevision(state);
    const riverBefore = hexPays(state, city, 5, 4);
    const shoreBefore = hexPays(state, city, 6, 5);
    hold(state, 'theGiftOfTheRiver');
    expect(hexPays(state, city, 5, 4)).toEqual({
      ...riverBefore,
      food: riverBefore.food + 1,
      production: riverBefore.production + 1,
    });
    expect(hexPays(state, city, 6, 5)).toEqual(shoreBefore);
  });

  it('costs one happiness for each town away from fresh water, and nothing for a town on it (the row before 2026-12-18)', () => {
    asBefore('theGiftOfTheRiver');
    const state = bareState(24, 10);
    const wet = town(state, 3, 3);
    at(state, wet.col, wet.row).freshwater = true;
    town(state, 12, 3);
    bumpRevision(state);
    hold(state, 'theGiftOfTheRiver');
    expect(linesNaming(explainHappiness(state, 0), 'Gift of the River')).toBe(-1);
    town(state, 20, 3);
    expect(linesNaming(explainHappiness(state, 0), 'Gift of the River')).toBe(-2);
    at(state, wet.col, wet.row).freshwater = false;
    bumpRevision(state);
    expect(linesNaming(explainHappiness(state, 0), 'Gift of the River')).toBe(-3);
  });

  it('asks no authority for a dry town', () => {
    const state = bareState(24, 10);
    town(state, 3, 3);
    const dry = town(state, 12, 3);
    const before = townWrit(state, dry);
    hold(state, 'theGiftOfTheRiver');
    expect(townWrit(state, dry)).toBe(before);
  });
});

describe('The Commanderies', () => {
  it('takes 1 off each town, never below one, and never charges the free capital', () => {
    const state = bareState(24, 10);
    const capital = town(state, 3, 3);
    const founded = town(state, 12, 3);
    const before = townWrit(state, founded);
    expect(before).toBeGreaterThan(1);
    hold(state, 'theCommanderies');
    expect(townWrit(state, capital)).toBe(0);
    expect(townWrit(state, founded)).toBe(before - 1);
    // A generous row shows the floor the card's "minimum one" names.
    lend('theCommanderies', [{ kind: 'meterRule', rule: 'cityCost', delta: -10 }]);
    bumpRevision(state);
    expect(townWrit(state, founded)).toBe(1);
    expect(townWrit(state, capital)).toBe(0);
  });

  it('quotes the cheaper town on the founding preview', () => {
    const state = bareState(24, 10);
    town(state, 3, 3);
    const plain = foundingQuote(state, 12, 3);
    hold(state, 'theCommanderies');
    expect(foundingQuote(state, 12, 3)).toBe(plain - 1);
  });

  it('slows the borders by 30%', () => {
    const state = bareState(24, 10);
    const city = town(state, 5, 5, 4);
    addBuilding(state, city, 'monument');
    refreshCityDerived(state, city);
    bumpRevision(state);
    const before = borderGrowth(state, city);
    expect(before.perTurn).toBeGreaterThan(0);
    hold(state, 'theCommanderies');
    const after = borderGrowth(state, city);
    // Border culture is its own channel, and percentages add inside it, so the
    // 30 comes off the meter's percentage and the sum is applied once.
    expect(after.percent).toBe(before.percent - 30);
    expect(after.perTurn).toBeCloseTo(before.base * (1 + after.percent / 100), 6);
    expect(after.perTurn).toBeLessThan(before.perTurn);
  });
});

// The deck rework of 2026-12-24 gave this row a new rule (`deckReworkStage3.test.ts`).
describe('Synoecism, its old row lent', () => {
  beforeEach(() => {
    lent.push(lendDoctrineEffects('synoecism' as DoctrineId, [
      { kind: 'rulePercent', rule: 'growthSurplus', percent: 30, scope: { test: 'populationAtLeast', value: 6 } },
    ] as CardEffect[]));
  });

  it('grows towns of six or more 30% faster, and no smaller town', () => {
    const state = bareState(24, 10);
    const big = town(state, 3, 3, 6);
    const small = town(state, 12, 3, 5);
    const bigBefore = foldGrowthPercent(explainGrowthPercent(state, big));
    const smallBefore = foldGrowthPercent(explainGrowthPercent(state, small));
    hold(state, 'synoecism');
    expect(foldGrowthPercent(explainGrowthPercent(state, big))).toBe(bigBefore + 30);
    expect(foldGrowthPercent(explainGrowthPercent(state, small))).toBe(smallBefore);
  });

  it('charges 1 more for the capital, a town already founded and one founded later (batch DT19c) (the row before 2026-12-18)', () => {
    asBefore('synoecism');
    const state = bareState(30, 10);
    const capital = town(state, 3, 3);
    const earlier = town(state, 12, 3);
    const plain = townWrit(state, earlier);
    const plainQuote = foundingQuote(state, 20, 3);
    expect(townWrit(state, capital)).toBe(0);
    hold(state, 'synoecism');
    // "Towns you founded": the capital is one, so it costs 1.
    expect(townWrit(state, capital)).toBe(1);
    expect(townWrit(state, earlier)).toBe(plain + 1);
    expect(foundingQuote(state, 20, 3)).toBe(plainQuote + 1);
    const later = town(state, 20, 3);
    expect(townWrit(state, later)).toBe(plainQuote + 1);
  });

  it('quotes the first town of a seat at 1, as the meter charges it (the row before 2026-12-18)', () => {
    asBefore('synoecism');
    const state = bareState();
    hold(state, 'synoecism');
    expect(foundingQuote(state, 5, 5)).toBe(1);
    const first = town(state, 5, 5);
    expect(townWrit(state, first)).toBe(1);
  });

  it('charges nothing more for a captured town', () => {
    const state = bareState(24, 10);
    town(state, 3, 3);
    const seized = town(state, 12, 3, 1, 1);
    seized.ownerId = 0;
    seized.captured = true;
    bumpRevision(state);
    const plain = townWrit(state, seized);
    hold(state, 'synoecism');
    expect(townWrit(state, seized)).toBe(plain);
  });
});

describe('Crop Rotation', () => {
  it('doubles what the improvement itself pays, and not the ground under it', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const tile = at(state, 5, 4);
    const ground = hexPays(state, city, 5, 4);
    raiseImprovement(tile, 'farm', 0);
    bumpRevision(state);
    const farm = hexPays(state, city, 5, 4);
    const work = farm.food - ground.food;
    expect(work).toBeGreaterThan(0);
    hold(state, 'cropRotation');
    expect(hexPays(state, city, 5, 4)).toEqual({ ...farm, food: ground.food + 2 * work });
  });

  it('pays nothing on a wild hex, another card’s line on it included', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const river = at(state, 4, 5);
    river.riverEdges = 1;
    bumpRevision(state);
    hold(state, 'theGiftOfTheRiver');
    expect(hexPays(state, city, 4, 5).production).toBeGreaterThan(0);
    hold(state, 'cropRotation');
    const lines = explainTileYield(river, cityContext(state, city));
    const total = foldTileLines(lines);
    expect(total).toEqual({ food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 });
    // The list still tells the player why: the ground, the river's line and the
    // card that takes them away, and the total is the fold of the list.
    expect(lines.some((line) => line.source.includes('Crop Rotation'))).toBe(true);
    expect(lines.some((line) => line.source.includes('Gift of the River'))).toBe(true);
  });

  it('pays nothing on a tended tile, which counts as wild', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const tended = at(state, 5, 4);
    tended.feature = 'forest';
    raiseImprovement(tended, 'forestGarden', 0);
    bumpRevision(state);
    expect(hexPays(state, city, 5, 4).food + hexPays(state, city, 5, 4).production).toBeGreaterThan(0);
    hold(state, 'boundToTheSoil');
    hold(state, 'cropRotation');
    expect(hexPays(state, city, 5, 4)).toEqual({
      food: 0,
      production: 0,
      gold: 0,
      science: 0,
      culture: 0,
      faith: 0,
    });
  });

  it('leaves the town’s own hex its floor, and takes what the ground added to it', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const floor = foldCentre(state, city);
    // A rich hex lifts the centre above its floor, through the inherited line.
    const centre = at(state, 5, 5);
    centre.riverEdges = 1;
    bumpRevision(state);
    hold(state, 'thePhysiocrats');
    hold(state, 'theGiftOfTheRiver');
    const rich = foldCentre(state, city);
    expect(rich.food + rich.production).toBeGreaterThan(floor.food + floor.production);
    hold(state, 'cropRotation');
    expect(foldCentre(state, city)).toEqual(floor);
    expect(explainCentreYield(state, city).length).toBe(1);
  });

  it('credits inherited production when a later payment removes the extra food', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const line = { on: { test: 'unimproved' } as const, gold: 0, science: 0, culture: 0, faith: 0 };
    const entries = explainCentreYield(state, city, [], { techs: [], lines: [
      { ...line, card: 'thePhysiocrats', source: 'First payment', food: 2, production: 8 },
      { ...line, card: 'theGiftOfTheRiver', source: 'Second payment', food: 0, production: 0, wholePercent: -50 },
    ] });
    const sources = entries.filter((entry) => entry.card !== undefined);
    expect(sources.map(({ card, food, production }) => ({ card, food, production }))).toEqual([
      { card: 'thePhysiocrats', food: 0, production: 6 },
      { card: 'theGiftOfTheRiver', food: 0, production: -4 },
    ]);
  });

  it('moves a town’s citizens off wild ground and onto its works', () => {
    const state = bareState();
    const city = town(state, 5, 5, 1);
    const farm = at(state, 5, 4);
    raiseImprovement(farm, 'farm', 0);
    hold(state, 'cropRotation');
    assignCitizens(state, city);
    expect(city.workedTiles).toEqual([{ col: farm.col, row: farm.row }]);
    // The fold of the town is the floor and the doubled farm, with nothing else.
    const worked = hexPays(state, city, farm.col, farm.row);
    const yields = foldCity(state, city);
    expect(yields.production).toBeGreaterThanOrEqual(foldCentre(state, city).production + worked.production);
  });
});

describe('The Contented City', () => {
  it('asks 25% less happiness of each citizen', () => {
    const state = bareState(24, 10);
    const city = town(state, 5, 5, 10);
    const askedOf = (): number => linesNaming(explainHappiness(state, 0), `${city.name} ·`);
    const before = askedOf();
    expect(before).toBeLessThan(0);
    hold(state, 'theContentedCity');
    expect(askedOf()).toBeCloseTo(before * 0.75, 6);
  });

  it('reduces a town’s gold by 25%, and leaves its other voices alone', () => {
    const state = bareState(24, 10);
    const city = town(state, 5, 5, 4);
    addBuilding(state, city, 'market');
    addBuilding(state, city, 'monument');
    refreshCityDerived(state, city);
    bumpRevision(state);
    const before = foldCity(state, city);
    expect(before.gold).toBeGreaterThan(0);
    hold(state, 'theContentedCity');
    refreshCityDerived(state, city);
    bumpRevision(state);
    const after = foldCity(state, city);
    expect(after.gold).toBeCloseTo(before.gold * 0.75, 6);
    expect(after.culture).toBe(before.culture);
    expect(after.production).toBe(before.production);
    const lines = explainCardPercentYields(state, city).filter((line) => line.card === 'theContentedCity');
    expect(lines).toEqual([expect.objectContaining({ yield: 'gold', percent: -25 })]);
  });

  /**
   * Batch DT19c: the empire's own income. A capital and a connected second town,
   * a caravan to a rival's town, and a soldier and a Monument to pay for.
   */
  function realm(): { state: GameState; capital: City; second: City; abroad: City } {
    const state = bareState(30, 10);
    state.wars = [];
    const capital = town(state, 4, 4, 6);
    const second = town(state, 10, 4, 6);
    writeEstablishedPost(state, second, 0);
    const abroad = town(state, 22, 4, 6, 1);
    addBuilding(state, capital, 'market');
    addBuilding(state, capital, 'monument');
    createUnit(state, 0, 'warrior', 5, 5);
    const trader = createUnit(state, 0, 'trader', capital.col, capital.row);
    const route = applyCommand(state, {
      type: 'startRoute',
      playerId: 0,
      unitId: trader.id,
      fromCityId: capital.id,
      toCityId: abroad.id,
    });
    expect(route.ok, route.ok ? '' : route.error).toBe(true);
    bumpRevision(state);
    // Two towns of six stand six points under the palace's happiness, and each
    // point below zero now takes a share of the empire's gold income (the
    // ruling of 2026-11-25). The halving is the subject, so the meter is even.
    evenMeter(state, 0, 'happiness');
    return { state, capital, second, abroad };
  }

  it('preserves city connections, caravan income and maintenance', () => {
    const { state } = realm();
    const before = explainEmpireLines(state, 0);
    const named = (lines: typeof before, head: string) => lines.find((line) => line.source.startsWith(head));
    const roads = named(before, 'Connected towns')!.gold;
    const caravan = before
      .filter((line) => line.origin === 'route')
      .reduce((sum, line) => sum + line.gold, 0);
    const bills = before.filter((line) => line.bill === true);
    expect(roads).toBeGreaterThan(0);
    expect(caravan).toBeGreaterThan(0);
    expect(bills.some((line) => line.source.startsWith('Unit maintenance'))).toBe(true);
    const income = foldEmpireIncome(before).gold;
    expect(income).toBeCloseTo(roads + caravan, 6);
    // Stated for this board: the connection and its trading post, and the caravan.
    expect(income).toBeCloseTo(8.5, 6);

    hold(state, 'theContentedCity');
    const after = explainEmpireLines(state, 0);
    expect(after.filter(line => line.origin === 'share')).toEqual([]);
    const billed = after.filter((line) => line.bill === true);
    expect(billed.map((line) => [line.source, line.gold])).toEqual(bills.map((line) => [line.source, line.gold]));
    const owed = billed.reduce((sum, line) => sum + line.gold, 0);
    expect(owed).toBeLessThan(0);
    expect(foldEmpireLines(after).gold).toBeCloseTo(income + owed, 6);
    expect(foldEmpireLines(after).gold).toBeCloseTo(foldEmpireLines(before).gold, 6);
  });

  it('keeps the trade ledger and its total intact', () => {
    const { state } = realm();
    const before = tradeLedger(state, 0);
    hold(state, 'theContentedCity');
    const after = tradeLedger(state, 0);
    expect(after.lines).toEqual(before.lines);
    expect(after.total).toBe(before.total);
    expect(after.total).toBeCloseTo(after.lines.reduce((sum, one) => sum + one.gold, 0), 6);
  });

  it('preserves a card’s empire gold and science', () => {
    const { state } = realm();
    lend('empireWithoutEnd', [{ kind: 'pays', where: 'empire', gold: 6, science: 4 } as CardEffect]);
    hold(state, 'empireWithoutEnd');
    const before = foldEmpireIncome(explainEmpireLines(state, 0));
    hold(state, 'theContentedCity');
    expect(foldEmpireIncome(explainEmpireLines(state, 0))).toEqual(before);
  });

  it('banks what the list folds to, and the rates read the same', () => {
    const { state, capital, second } = realm();
    hold(state, 'theContentedCity');
    const empire = foldEmpireLines(explainEmpireLines(state, 0)).gold;
    const towns = foldCity(state, capital, [], capital.queue[0]).gold + foldCity(state, second, [], second.queue[0]).gold;
    // A rate reads the standing lines, and no card in this realm pays the empire.
    expect(foldEmpireRates(state, 0).goldPerTurn).toBeCloseTo(towns + empire, 6);
    const held = seat(state).gold;
    collectYields(state);
    expect(seat(state).gold).toBeCloseTo(held + towns + empire, 6);
  });

  it('prints the town gold loss on the card and prices only town gold', () => {
    const { state, capital, second } = realm();
    const towns = foldCity(state, capital).gold + foldCity(state, second).gold;
    const stamp = foldCardImpact(explainCardImpact(state, 0, { kind: 'doctrine', id: 'theContentedCity' as DoctrineId }));
    expect(stamp.gold).toBeCloseTo(-towns / 4, 6);
    const row = doctrineDef('theContentedCity').effects.filter(effect => effect.kind === 'percentYields');
    const ctx = valueContext(state, seat(state));
    expect(scoreEffects(row, ctx)).toBeCloseTo(scoreEffects([{ kind: 'percentYields', yield: 'gold', percent: -25 }], ctx), 6);
  });

  it('describes both the happiness demand and town gold changes', () => {
    expect(describeCard('theContentedCity').map((clause) => stripRefs(clause.text))).toEqual(['-25% happiness demanded per citizen', '-25% gold in every city']);
  });
});

describe('Empire Without End', () => {
  it('gives +1 authority for each town held (the row before 2026-12-18)', () => {
    asBefore('empireWithoutEnd');
    const state = bareState(30, 10);
    town(state, 3, 3);
    town(state, 12, 3);
    hold(state, 'empireWithoutEnd');
    const named = (): number => linesNaming(explainAuthority(state, 0), 'Empire Without End');
    expect(named()).toBe(2);
    town(state, 22, 3);
    expect(named()).toBe(3);
  });

  it('has no drawback: no town costs more, and no town grows slower', () => {
    const state = bareState(24, 10);
    town(state, 3, 3);
    const founded = town(state, 12, 3, 6);
    const writ = townWrit(state, founded);
    const growth = foldGrowthPercent(explainGrowthPercent(state, founded));
    hold(state, 'empireWithoutEnd');
    expect(townWrit(state, founded)).toBe(writ);
    expect(foldGrowthPercent(explainGrowthPercent(state, founded))).toBe(growth);
  });
});

describe('The Physiocrats', () => {
  it('pays +2 food, +2 production and +2 gold on an improved tile, and nothing on tended or wild ground', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    raiseImprovement(at(state, 5, 4), 'farm', 0);
    const tended = at(state, 6, 5);
    tended.feature = 'forest';
    raiseImprovement(tended, 'forestGarden', 0);
    bumpRevision(state);
    const farm = hexPays(state, city, 5, 4);
    const garden = hexPays(state, city, 6, 5);
    const wild = hexPays(state, city, 4, 5);
    hold(state, 'thePhysiocrats');
    expect(hexPays(state, city, 5, 4)).toEqual({
      ...farm,
      food: farm.food + 2,
      production: farm.production + 2,
      gold: farm.gold + 2,
    });
    expect(hexPays(state, city, 6, 5)).toEqual(garden);
    expect(hexPays(state, city, 4, 5)).toEqual(wild);
  });
});

describe('The Cathedral Lodges', () => {
  it('doubles the whole of a Manufactory’s hex, another card’s line included, and no other work', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const site = at(state, 5, 4);
    site.riverEdges = 1;
    raiseImprovement(site, 'manufactory', 0);
    raiseImprovement(at(state, 6, 5), 'farm', 0);
    hold(state, 'theGiftOfTheRiver');
    hold(state, 'thePhysiocrats');
    const plant = hexPays(state, city, 5, 4);
    const farm = hexPays(state, city, 6, 5);
    expect(plant.production).toBeGreaterThan(0);
    hold(state, 'theCathedralLodges');
    expect(hexPays(state, city, 5, 4)).toEqual({
      food: 2 * plant.food,
      production: 2 * plant.production,
      gold: 2 * plant.gold,
      science: 2 * plant.science,
      culture: 2 * plant.culture,
      faith: 2 * plant.faith,
    });
    expect(hexPays(state, city, 6, 5)).toEqual(farm);
  });

  it('gives a town with a Manufactory +30% toward wonders and Great Work points, and nothing else (the row before 2026-12-18)', () => {
    asBefore('theCathedralLodges');
    const state = bareState(24, 10);
    const works = town(state, 5, 5, 4);
    const other = town(state, 16, 5, 4);
    raiseImprovement(at(state, 5, 4), 'manufactory', 0);
    bumpRevision(state);
    expect(state.tileOwner[tileIndex(state.map, 5, 4)]).toBe(works.id);
    hold(state, 'theCathedralLodges');
    const lodges = (city: City, item: Parameters<typeof productionModifiers>[2]): number =>
      (item?.kind === 'project' ? cardGreatWorkBonuses(state, city) : productionModifiers(state, city, item))
        .filter((line) => line.card === 'theCathedralLodges')
        .reduce((sum, line) => sum + line.percent, 0);
    const wonder = { kind: 'building', id: 'pyramids' } as never;
    const work = { kind: 'project', id: 'greatWork' } as never;
    const monument = { kind: 'building', id: 'monument' } as never;
    const warrior = { kind: 'unit', id: 'warrior' } as never;
    expect(lodges(works, wonder)).toBe(30);
    expect(lodges(works, work)).toBe(30);
    expect(lodges(works, monument)).toBe(0);
    expect(lodges(works, warrior)).toBe(0);
    expect(lodges(other, wonder)).toBe(0);
    expect(lodges(other, work)).toBe(0);
  });
});

describe('The High Towns', () => {
  /** A town at (5, 5) with mountains set on the given hexes, baked as mapgen bakes them. */
  function peaks(cells: readonly (readonly [number, number])[]): { state: GameState; city: City } {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    for (const [col, row] of cells) at(state, col, row).terrain = 'mountain';
    markMountainAdjacency(state.map);
    bumpRevision(state);
    return { state, city };
  }

  it('opens the mountains in a town’s borders to its citizens', () => {
    const { state, city } = peaks([[5, 4]]);
    const peak = at(state, 5, 4);
    expect(isWorkableTile(peak)).toBe(false);
    expect(assignableTiles(state, city)).not.toContain(peak);
    hold(state, 'theHighTowns');
    expect(cardCityRuleAt(state, city, 'workMountains')).toBe(true);
    expect(assignableTiles(state, city)).toContain(peak);
    // Only this seat's towns.
    const theirs = town(state, 10, 8, 1, 1);
    expect(cardCityRuleAt(state, theirs, 'workMountains')).toBe(false);
  });

  it('pays +4 production on a lone mountain (the row before 2026-12-27)', () => {
    asBefore('theHighTowns');
    const { state, city } = peaks([[5, 4]]);
    const before = hexPays(state, city, 5, 4);
    hold(state, 'theHighTowns');
    expect(hexPays(state, city, 5, 4)).toEqual({ ...before, production: before.production + 4 });
  });

  it('pays each hex +1 production for each mountain beside it, so +2 beside two (the row before 2026-12-27)', () => {
    asBefore('theHighTowns');
    const { state, city } = peaks([[5, 4]]);
    const peak = at(state, 5, 4);
    const beside = tileNeighbors(state.map, peak).filter((tile) => tile.terrain !== 'mountain' && tile !== at(state, 5, 5));
    const one = beside[0]!;
    // A second mountain beside `one`, and not beside the town's own hex or the first peak's far side.
    const second = tileNeighbors(state.map, one).find(
      (tile) =>
        tile.terrain !== 'mountain' &&
        tile !== at(state, 5, 5) &&
        !tileNeighbors(state.map, tile).includes(at(state, 5, 5)),
    )!;
    second.terrain = 'mountain';
    markMountainAdjacency(state.map);
    bumpRevision(state);
    expect(one.mountainsBeside).toBe(2);
    const far = at(state, 9, 8);
    expect(far.mountainsBeside).toBeUndefined();
    const before = foldTileLines(explainTileYield(one, cityContext(state, city)));
    const farBefore = hexPays(state, city, far.col, far.row);
    hold(state, 'theHighTowns');
    expect(foldTileLines(explainTileYield(one, cityContext(state, city)))).toEqual({
      ...before,
      production: before.production + 2,
    });
    expect(hexPays(state, city, far.col, far.row)).toEqual(farBefore);
    // One labelled line, not one per peak.
    const named = explainTileYield(one, cityContext(state, city)).filter((line) =>
      line.source.includes('High Towns'),
    );
    expect(named.length).toBe(1);
  });

  it('pays a mountain beside another mountain for both lines (the row before 2026-12-27)', () => {
    asBefore('theHighTowns');
    const { state, city } = peaks([
      [5, 4],
      [6, 4],
    ]);
    const before = hexPays(state, city, 5, 4);
    expect(at(state, 5, 4).mountainsBeside).toBe(1);
    hold(state, 'theHighTowns');
    expect(hexPays(state, city, 5, 4).production).toBe(before.production + 5);
  });
});

describe('The Mandarinate', () => {
  /** The percentage The Mandarinate puts on this town's science and on its culture. */
  function rates(state: GameState, city: City): { science: number; culture: number; stages: string[] } {
    const lines = explainCardPercentYields(state, city).filter((line) => line.card === 'theMandarinate');
    const on = (voice: string): number =>
      lines.filter((line) => line.yield === voice).reduce((sum, line) => sum + line.percent, 0);
    return { science: on('science'), culture: on('culture'), stages: lines.map((line) => line.stage) };
  }

  it('stops at +30%, and pays nothing when authority is negative (the row before 2026-12-18)', () => {
    asBefore('theMandarinate');
    const state = bareState(24, 10);
    const city = town(state, 5, 5, 4);
    hold(state, 'theMandarinate');
    hold(state, 'empireWithoutEnd');
    lend('empireWithoutEnd', [{ kind: 'authority', amount: 50 }]);
    bumpRevision(state);
    expect(authorityOf(state, 0)).toBeGreaterThan(30);
    expect(rates(state, city).science).toBe(30);
    expect(rates(state, city).culture).toBe(30);
    lend('empireWithoutEnd', [{ kind: 'authority', amount: -50 }]);
    bumpRevision(state);
    expect(authorityOf(state, 0)).toBeLessThan(0);
    expect(rates(state, city)).toEqual({ science: 0, culture: 0, stages: [] });
  });

  it('charges 1 more for each town, the capital, founded and captured alike (batch DT19c) (the row before 2026-12-18)', () => {
    asBefore('theMandarinate');
    const state = bareState(30, 10);
    const capital = town(state, 3, 3);
    const founded = town(state, 12, 3);
    const seized = town(state, 22, 3, 1, 1);
    seized.ownerId = 0;
    seized.captured = true;
    bumpRevision(state);
    const plainFounded = townWrit(state, founded);
    const plainSeized = townWrit(state, seized);
    expect(townWrit(state, capital)).toBe(0);
    hold(state, 'theMandarinate');
    // "Each of your towns": the capital costs 1.
    expect(townWrit(state, capital)).toBe(1);
    expect(townWrit(state, founded)).toBe(plainFounded + 1);
    expect(townWrit(state, seized)).toBe(plainSeized + 1);
    // The founding preview agrees, for a further town and for a seat's first.
    expect(foundingQuote(state, 12, 8)).toBe(plainFounded + 1);
    const first = bareState();
    hold(first, 'theMandarinate');
    expect(foundingQuote(first, 5, 5)).toBe(1);
  });

  it('cancels against The Commanderies, as the proposal intended (the row before 2026-12-18)', () => {
    asBefore('theMandarinate');
    const state = bareState(24, 10);
    town(state, 3, 3);
    const founded = town(state, 12, 3);
    const plain = townWrit(state, founded);
    hold(state, 'theMandarinate');
    hold(state, 'theCommanderies');
    expect(townWrit(state, founded)).toBe(plain);
  });

  it('moves the town’s real science and culture in the fold', () => {
    const state = bareState(24, 10);
    const city = town(state, 5, 5, 4);
    addBuilding(state, city, 'monument');
    refreshCityDerived(state, city);
    bumpRevision(state);
    const before = foldCity(state, city);
    expect(before.culture).toBeGreaterThan(0);
    lend('theMandarinate', [...BEFORE.theMandarinate!, { kind: 'authority', amount: 100 }]);
    hold(state, 'theMandarinate');
    expect(foldCity(state, city).culture).toBeCloseTo(before.culture * 1.3, 6);
  });


  it('gives +1% science and +1% culture for each point of spare authority, at the empire stage (the row before 2026-12-27)', () => {
    const spareRow = { kind: 'pays', where: 'empire', basis: 'count', count: 'authoritySurplus', percent: 1, stage: 'empire' } as const;
    lend('theMandarinate', [{ ...spareRow, to: 'science' }, { ...spareRow, to: 'culture' }]);
    const state = bareState(24, 10);
    const city = town(state, 5, 5, 4);
    town(state, 16, 5, 4);
    hold(state, 'theMandarinate');
    const spare = authorityOf(state, 0);
    expect(spare).toBeGreaterThan(0);
    expect(spare).toBeLessThanOrEqual(30);
    expect(rates(state, city)).toEqual({ science: spare, culture: spare, stages: ['empire', 'empire'] });
  });
});

describe('The Highland Clans (batch DT6)', () => {
  /** The hill line of the row, for the bots. */
  const hillLine = doctrineDef('theHighlandClans').effects.find((effect) => effect.kind === 'pays')!;

  it('takes 1 off the authority of a town on hills, and off no other town', () => {
    const state = bareState(24, 10);
    const capital = town(state, 3, 3);
    at(state, 12, 3).hills = true;
    const high = town(state, 12, 3);
    const low = town(state, 20, 3);
    const before = { high: townWrit(state, high), low: townWrit(state, low) };
    expect(before.high).toBeGreaterThan(0);
    hold(state, 'theHighlandClans');
    expect(townWrit(state, capital)).toBe(0);
    expect(townWrit(state, high)).toBe(before.high - 1);
    expect(townWrit(state, low)).toBe(before.low);
  });

  it('quotes the cheaper town on the founding preview', () => {
    const state = bareState(24, 10);
    town(state, 3, 3);
    at(state, 12, 3).hills = true;
    bumpRevision(state);
    const hill = foundingQuote(state, 12, 3);
    const flat = foundingQuote(state, 20, 3);
    hold(state, 'theHighlandClans');
    expect(foundingQuote(state, 12, 3)).toBe(hill - 1);
    expect(foundingQuote(state, 20, 3)).toBe(flat);
    // The town founded there costs what the preview quoted.
    expect(townWrit(state, town(state, 12, 3))).toBe(hill - 1);
  });

  it('discounts a captured town and a puppet on hills, which the ladder never reached (batch DT19c)', () => {
    const state = bareState(30, 10);
    town(state, 3, 3);
    at(state, 12, 3).hills = true;
    at(state, 22, 3).hills = true;
    const seized = town(state, 12, 3, 1, 1);
    seized.ownerId = 0;
    seized.captured = true;
    const puppet = town(state, 22, 3, 1, 1);
    puppet.ownerId = 0;
    puppet.captured = true;
    puppet.puppet = true;
    bumpRevision(state);
    expect(townWrit(state, seized)).toBe(RULES.meters.authority.capturedCity);
    expect(townWrit(state, puppet)).toBe(RULES.meters.authority.capturedCity - RULES.war.puppetAuthorityRelief);
    hold(state, 'theHighlandClans');
    expect(townWrit(state, seized)).toBe(RULES.meters.authority.capturedCity - 1);
    expect(townWrit(state, puppet)).toBe(RULES.meters.authority.capturedCity - RULES.war.puppetAuthorityRelief - 1);
  });

  it('keeps a capital on hills free', () => {
    const state = bareState(24, 10);
    at(state, 5, 5).hills = true;
    const capital = town(state, 5, 5);
    hold(state, 'theHighlandClans');
    expect(townWrit(state, capital)).toBe(0);
  });

  it('reads the row through `cityCost`, so no live row reads the ladder’s `hillCityCost`', () => {
    expect(doctrineDef('theHighlandClans').effects[0]).toEqual({
      kind: 'meterRule',
      rule: 'cityCost',
      delta: -1,
      scope: { test: 'onHills' },
      noMinimum: true,
    });
  });

  it('pays +1 food on a hill beside the town, and nothing on flat ground beside it', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const [hill, flat] = tileNeighbors(state.map, at(state, 5, 5));
    hill!.hills = true;
    bumpRevision(state);
    const hillBefore = hexPays(state, city, hill!.col, hill!.row);
    const flatBefore = hexPays(state, city, flat!.col, flat!.row);
    hold(state, 'theHighlandClans');
    expect(hexPays(state, city, hill!.col, hill!.row)).toEqual({ ...hillBefore, food: hillBefore.food + 1 });
    expect(hexPays(state, city, flat!.col, flat!.row)).toEqual(flatBefore);
  });

  it('pays nothing on a hill two hexes from any town', () => {
    const state = bareState();
    const city = town(state, 5, 5, 4);
    const far = at(state, 7, 5);
    far.hills = true;
    bumpRevision(state);
    expect(tileNeighbors(state.map, far).some((next) => next.col === 5 && next.row === 5)).toBe(false);
    const before = hexPays(state, city, 7, 5);
    hold(state, 'theHighlandClans');
    expect(hexPays(state, city, 7, 5)).toEqual(before);
  });

  it('counts any seat’s town: a hill beside a rival’s town pays the town working it (reading 45)', () => {
    const state = bareState(24, 10);
    const city = town(state, 5, 5, 4);
    at(state, 7, 5).hills = true;
    bumpRevision(state);
    hold(state, 'theHighlandClans');
    const alone = hexPays(state, city, 7, 5);
    town(state, 8, 5, 3, 1);
    expect(hexPays(state, city, 7, 5).food).toBe(alone.food + 1);
  });

  it('gives the bots a price for a worked hill beside the town, and none without one', () => {
    const state = bareState();
    const city = town(state, 5, 5, 2);
    const [hill, flat] = tileNeighbors(state.map, at(state, 5, 5));
    hill!.hills = true;
    city.workedTiles = [{ col: flat!.col, row: flat!.row }];
    bumpRevision(state);
    expect(scoreEffects([hillLine], valueContext(state, seat(state)))).toBe(0);
    city.workedTiles = [{ col: hill!.col, row: hill!.row }];
    bumpRevision(state);
    expect(scoreEffects([hillLine], valueContext(state, seat(state)))).toBeGreaterThan(0);
  });
});

describe('The Curator of Waters (batch DT6)', () => {
  /** What the queue's percentages from this card come to for one row. */
  function curatorPercent(state: GameState, city: City, item: { kind: string; id: string }): number {
    return productionModifiers(state, city, item as never)
      .filter((entry) => entry.card === 'theCuratorOfWaters')
      .reduce((sum, entry) => sum + entry.percent, 0);
  }

  const bonus = doctrineDef('theCuratorOfWaters').effects.find((effect) => effect.kind === 'productionBonus')!;

  it('gives +2 happiness for each public work, town by town, and nothing for another building', () => {
    const state = bareState(24, 10);
    const first = town(state, 3, 3, 3);
    const second = town(state, 15, 3, 3);
    addBuilding(state, first, 'granary');
    addBuilding(state, first, 'cistern');
    addBuilding(state, first, 'monument');
    bumpRevision(state);
    hold(state, 'theCuratorOfWaters');
    expect(linesNaming(explainHappiness(state, 0), 'Curator of Waters')).toBe(4);
    addBuilding(state, second, 'aqueduct');
    bumpRevision(state);
    expect(linesNaming(explainHappiness(state, 0), 'Curator of Waters')).toBe(6);
    addBuilding(state, second, 'monument');
    bumpRevision(state);
    expect(linesNaming(explainHappiness(state, 0), 'Curator of Waters')).toBe(6);
  });

  it('builds a public work 50% faster, and no other row', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    hold(state, 'theCuratorOfWaters');
    // The Well and the Bimaristan are public works since 2026-12-21.
    for (const id of ['granary', 'aqueduct', 'watermill', 'garden', 'publicBath', 'cistern', 'well', 'bimaristan']) {
      expect(curatorPercent(state, city, { kind: 'building', id }), id).toBe(50);
    }
    // The Harbour is a gold building since the build of 2026-12-18.
    expect(curatorPercent(state, city, { kind: 'building', id: 'harbour' })).toBe(0);
    expect(curatorPercent(state, city, { kind: 'building', id: 'monument' })).toBe(0);
    expect(curatorPercent(state, city, { kind: 'building', id: 'pyramids' })).toBe(0);
    expect(curatorPercent(state, city, { kind: 'unit', id: 'settler' })).toBe(0);
  });

  it('adds no authority line', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    addBuilding(state, city, 'granary');
    bumpRevision(state);
    const authority = explainAuthority(state, 0);
    hold(state, 'theCuratorOfWaters');
    expect(explainAuthority(state, 0)).toEqual(authority);
  });

  it('prices the bonus below one that speeds every building, and at nothing once none is left to raise', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    // The bonus is priced on what the towns plan to build.
    city.queue = [{ kind: 'building', id: 'granary' }];
    bumpRevision(state);
    const every: CardEffect = { kind: 'productionBonus', category: 'building', percent: 50 };
    const open = scoreEffects([bonus], valueContext(state, seat(state)));
    expect(open).toBeGreaterThan(0);
    expect(open).toBeLessThanOrEqual(scoreEffects([every], valueContext(state, seat(state))));
    for (const id of ['granary', 'aqueduct', 'watermill', 'harbour', 'garden', 'publicBath', 'cistern', 'well', 'bimaristan']) {
      addBuilding(state, city, id as never);
    }
    city.queue = [];
    bumpRevision(state);
    expect(scoreEffects([bonus], valueContext(state, seat(state)))).toBe(0);
  });
});

describe('All Roads Lead to Rome (batch DT6)', () => {
  /** A capital, a connected town, and a town with no trading post. */
  function roads(): { state: GameState; capital: City; joined: City; apart: City } {
    const state = bareState(24, 10);
    const capital = town(state, 3, 5, 4);
    const joined = town(state, 9, 5, 3);
    const apart = town(state, 15, 5, 3);
    writeEstablishedPost(state, joined, 0);
    bumpRevision(state);
    expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([joined.id]);
    return { state, capital, joined, apart };
  }

  /** The capital's percentages from this card, by voice. */
  function capitalShares(state: GameState, city: City): Record<string, number> {
    const shares: Record<string, number> = {};
    for (const entry of explainCardPercentYields(state, city)) {
      if (entry.card === 'allRoadsLeadToRome') shares[entry.yield] = entry.percent;
    }
    return shares;
  }

  it('gives the capital +3% production and gold for each connected town, itself included, and no other town', () => {
    const { state, capital, joined, apart } = roads();
    hold(state, 'allRoadsLeadToRome');
    // The capital is a connected town (the ruling of 2026-12-19), so it counts
    // beside the joined town.
    expect(capitalShares(state, capital)).toEqual({ production: 6, gold: 6 });
    expect(capitalShares(state, joined)).toEqual({});
    expect(capitalShares(state, apart)).toEqual({});
    writeEstablishedPost(state, apart, 0);
    bumpRevision(state);
    expect(capitalShares(state, capital)).toEqual({ production: 9, gold: 9 });
  });

  it('stops at +45%, however many towns are connected (the row before 2026-12-18)', () => {
    asBefore('allRoadsLeadToRome');
    const state = bareState(90, 6);
    const capital = town(state, 2, 3, 4);
    for (let col = 7; col <= 82; col += 5) town(state, col, 3, 1);
    for (const city of state.cities) if (city !== capital) writeEstablishedPost(state, city, 0);
    bumpRevision(state);
    expect(connectedCities(state, 0)).toHaveLength(16);
    hold(state, 'allRoadsLeadToRome');
    expect(capitalShares(state, capital)).toEqual({ production: 45, gold: 45 });
  });

  it('charges 2 more authority for a town not joined, and nothing for a joined town (the row before 2026-12-18)', () => {
    asBefore('allRoadsLeadToRome');
    const { state, joined, apart } = roads();
    const before = { joined: townWrit(state, joined), apart: townWrit(state, apart) };
    hold(state, 'allRoadsLeadToRome');
    expect(townWrit(state, joined)).toBe(before.joined);
    expect(townWrit(state, apart)).toBe(before.apart + 2);
  });

  it('does not charge the capital (reading 7)', () => {
    const { state, capital } = roads();
    // The capital is a connected town, and the notConnected scope leaves it out.
    expect(cityScopeAdmits(state, capital, { test: 'connected' })).toBe(true);
    expect(cityScopeAdmits(state, capital, { test: 'notConnected' })).toBe(false);
    expect(townWrit(state, capital)).toBe(0);
    hold(state, 'allRoadsLeadToRome');
    expect(townWrit(state, capital)).toBe(0);
  });

  it('lifts the charge the turn the town is connected (the row before 2026-12-18)', () => {
    asBefore('allRoadsLeadToRome');
    const { state, apart } = roads();
    hold(state, 'allRoadsLeadToRome');
    const charged = townWrit(state, apart);
    writeEstablishedPost(state, apart, 0);
    bumpRevision(state);
    expect(townWrit(state, apart)).toBe(charged - 2);
  });

  it('leaves the charge out of the founding preview, because no one can yet say if a town will be joined', () => {
    const { state } = roads();
    const before = foundingQuote(state, 20, 5);
    hold(state, 'allRoadsLeadToRome');
    expect(foundingQuote(state, 20, 5)).toBe(before);
  });
});

describe('The Inward Roads (batch DT7)', () => {
  /** A capital, a connected town, a town not connected, and a rival's town. */
  function board(): { state: GameState; capital: City; joined: City; apart: City; abroad: City } {
    const state = bareState(40, 10);
    state.wars = [];
    const capital = town(state, 3, 4, 6);
    const joined = town(state, 8, 4, 6);
    const apart = town(state, 20, 4, 6);
    const abroad = town(state, 30, 4, 6, 1);
    writeEstablishedPost(state, joined, 0);
    capital.buildings.push('market', 'market');
    seat(state).metSeats.push(1);
    bumpRevision(state);
    expect(connectedCities(state, 0).map((entry) => entry.city.id)).toEqual([joined.id]);
    return { state, capital, joined, apart, abroad };
  }

  /** The percentage The Inward Roads puts on this town, in one voice. */
  function rate(state: GameState, city: City, voice: string): number {
    return explainCardPercentYields(state, city)
      .filter((line) => line.card === 'theInwardRoads' && line.yield === voice)
      .reduce((sum, line) => sum + line.percent, 0);
  }

  it('gives +20% science and culture to a connected town and the capital, and no other town (the row before 2026-12-27)', () => {
    asBefore('theInwardRoads');
    const { state, capital, joined, apart, abroad } = board();
    hold(state, 'theInwardRoads');
    // The capital is a connected town (the ruling of 2026-12-19).
    for (const city of [capital, joined]) {
      expect(rate(state, city, 'science'), city.name).toBe(20);
      expect(rate(state, city, 'culture'), city.name).toBe(20);
      expect(rate(state, city, 'gold'), city.name).toBe(0);
    }
    for (const city of [apart, abroad]) {
      expect(rate(state, city, 'science'), city.name).toBe(0);
      expect(rate(state, city, 'culture'), city.name).toBe(0);
    }
  });

  it('refuses a caravan to another empire, byte-identical, and leaves home routes open (the row before 2026-12-18)', () => {
    asBefore('theInwardRoads');
    const { state, capital, joined, abroad } = board();
    expect(routeStartable(state, 0, capital.id, abroad.id)).toBeNull();
    hold(state, 'theInwardRoads');
    const sentence = routeStartable(state, 0, capital.id, abroad.id)!;
    expect(sentence).toContain('The Inward Roads');
    const before = JSON.stringify(state);
    const hired = applyCommand(state, {
      type: 'buyRoute',
      playerId: 0,
      fromCityId: capital.id,
      toCityId: abroad.id,
    });
    expect(hired.ok ? '' : hired.error).toBe(sentence);
    expect(JSON.stringify(state)).toBe(before);
    expect(routeStartable(state, 0, capital.id, joined.id)).toBeNull();
  });

  it('gives a bot a positive price where the towns are joined and no route runs abroad', () => {
    const { state, joined } = board();
    joined.buildings.push('library', 'monument');
    refreshCityDerived(state, joined);
    bumpRevision(state);
    const player = seat(state);
    const ctx = valueContext(state, player);
    const percents = BEFORE.theInwardRoads!.filter((effect) => effect.kind !== 'rule');
    expect(scoreEffects(percents, ctx)).toBeGreaterThan(0);
  });
});

// --- batch DT12: the land ---------------------------------------------------------

const TWENTY_TURNS = { test: 'standingSince', turns: 20 } as const;

/** Lays a work with an age, on a hex a town can work. */
function workAged(state: GameState, col: number, row: number, improvement: string, age: number) {
  const tile = at(state, col, row);
  if (improvement === 'forestGarden') tile.feature = 'forest';
  raiseImprovement(tile, improvement as never, state.turn - age);
  bumpRevision(state);
  return tile;
}

/** Sets a town to work exactly these hexes, so a count of worked hexes is the count written. */
function workOnly(state: GameState, city: City, ...hexes: (readonly [number, number])[]): void {
  city.workedTiles = hexes.map(([col, row]) => ({ col, row }));
  bumpRevision(state);
}

describe('The Georgics (batch DT12)', () => {
  it('pays its +1 production from ten real turns, because a work counts as twice as old (the row before 2026-12-18)', () => {
    asBefore('theGeorgics');
    const state = bareState();
    state.turn = 40;
    const city = town(state, 5, 5, 4);
    workAged(state, 5, 4, 'farm', 10);
    workAged(state, 6, 5, 'farm', 9);
    workAged(state, 4, 5, 'farm', 20);
    const before = [hexPays(state, city, 5, 4), hexPays(state, city, 6, 5), hexPays(state, city, 4, 5)];
    hold(state, 'theGeorgics');
    expect(hexPays(state, city, 5, 4).production).toBe(before[0]!.production + 1);
    expect(hexPays(state, city, 6, 5).production).toBe(before[1]!.production);
    expect(hexPays(state, city, 4, 5).production).toBe(before[2]!.production + 1);
    const lines = explainTileYield(at(state, 5, 4), cityContext(state, city));
    expect(lines.filter((line) => line.source.includes('The Georgics'))).toHaveLength(1);
  });

  it('pays nothing on a tended work, which is not an improvement', () => {
    const state = bareState();
    state.turn = 40;
    const city = town(state, 5, 5, 4);
    workAged(state, 5, 4, 'forestGarden', 30);
    const before = hexPays(state, city, 5, 4);
    hold(state, 'theGeorgics');
    expect(hexPays(state, city, 5, 4)).toEqual(before);
    // The work still counts as twice as old for a card that asks its age.
    expect(
      tileConditionHolds(at(state, 5, 4), TWENTY_TURNS, undefined, undefined, state.turn, groundFactsFor(state, 0)),
    ).toBe(true);
  });

  it('compares twice the real age and adds nothing to it (the row before 2026-12-18)', () => {
    asBefore('theGeorgics');
    // Break the Sod's reward once added ten turns here. Batch DS3 changed that
    // reward to a farm yield, so the factor is the only age law left.
    const state = bareState();
    state.turn = 40;
    town(state, 5, 5, 4);
    const nine = workAged(state, 5, 4, 'farm', 9);
    const ten = workAged(state, 6, 5, 'farm', 10);
    hold(state, 'theGeorgics');
    const ground = groundFactsFor(state, 0);
    expect(ground.workAgeFactor).toBe(2);
    // 9 * 2 is 18, short of twenty. 10 * 2 is 20.
    expect(tileConditionHolds(nine, TWENTY_TURNS, undefined, undefined, state.turn, ground)).toBe(false);
    expect(tileConditionHolds(ten, TWENTY_TURNS, undefined, undefined, state.turn, ground)).toBe(true);
  });

  it('reaches a town scope that asks a work’s age, and leaves a building’s age and the hex’s stamp alone (the row before 2026-12-18)', () => {
    asBefore('theGeorgics');
    const state = bareState();
    state.turn = 40;
    const city = town(state, 5, 5, 4);
    const farm = workAged(state, 5, 4, 'farm', 0);
    workOnly(state, city, [5, 4]);
    addBuilding(state, city, 'granary');
    // Ten real turns later, for the work and for the building alike.
    state.turn = 50;
    bumpRevision(state);
    const works: CityScope = { test: 'workingImprovement', improvements: ['farm'], standingTurns: 20 };
    const stones = { test: 'hasBuilding', building: 'granary', standingTurns: 20 } as const;
    expect(cityScopeAdmits(state, city, works)).toBe(false);
    expect(cityScopeAdmits(state, city, stones)).toBe(false);
    hold(state, 'theGeorgics');
    expect(cityScopeAdmits(state, city, works)).toBe(true);
    expect(cityScopeAdmits(state, city, stones)).toBe(false);
    expect(farm.improvedOn).toBe(40);
  });

  it('reads the larger factor of two rows, and is one for a seat without it', () => {
    const state = bareState();
    expect(cardWorkAgeFactor(state, 0)).toBe(1);
    expect(groundFactsFor(state, 0).workAgeFactor).toBeUndefined();
    hold(state, 'theGeorgics');
    lend('boundToTheSoil', [{ kind: 'workAge', factor: 2 }]);
    hold(state, 'boundToTheSoil');
    expect(cardWorkAgeFactor(state, 0)).toBe(2);
    expect(cardWorkAgeFactor(state, 1)).toBe(1);
  });
});

describe('The Planted Towns (batch DT12)', () => {
  /** A town of the given size with this queue, its basket holding enough for the first row. */
  function raising(state: GameState, population: number, ...rows: string[]): City {
    const city = town(state, 5, 5, population);
    city.queue = rows.map((id) => ({ kind: 'unit', id }) as never);
    city.hammerBasket = 500;
    bumpRevision(state);
    return city;
  }

  it('founds a town of four citizens with a Monument, all four at work (the row before 2026-12-18)', () => {
    asBefore('thePlantedTowns');
    const state = bareState();
    hold(state, 'thePlantedTowns');
    const city = foundCityAt(state, 0, at(state, 5, 5));
    expect(city.population).toBe(4);
    expect(city.buildings).toContain('monument');
    expect(city.workedTiles).toHaveLength(4);
    expect(foundCityAt(state, 1, at(state, 1, 1)).population).toBe(1);
  });

  it('takes a citizen for a trained settler, and re-seats the town at once (the row before 2026-12-18)', () => {
    asBefore('thePlantedTowns');
    const state = bareState();
    hold(state, 'thePlantedTowns');
    const city = raising(state, 5, 'settler');
    expect(city.workedTiles).toHaveLength(5);
    const done = settleProduction(state, city);
    expect(done?.unitId).toBeDefined();
    expect(city.population).toBe(4);
    expect(city.workedTiles).toHaveLength(4);
  });

  it('takes the same citizen when a windfall finishes the settler (the row before 2026-12-18)', () => {
    asBefore('thePlantedTowns');
    const state = bareState();
    hold(state, 'thePlantedTowns');
    const city = raising(state, 5, 'settler');
    expect(settleProductionWindfall(state, city)[0]?.unitId).toBeDefined();
    expect(city.population).toBe(4);
    expect(city.workedTiles).toHaveLength(4);
  });

  it('takes nothing for a bought, a levied or a free settler (the row before 2026-12-18)', () => {
    asBefore('thePlantedTowns');
    const state = bareState();
    hold(state, 'thePlantedTowns');
    const city = raising(state, 5);
    const tile = at(state, 5, 5);
    const item = { kind: 'unit', id: 'settler', tile } as const;
    realiseItem(state, city, item, { bought: 'gold' });
    expect(city.population).toBe(5);
    realiseItem(state, city, { ...item, tile: at(state, 5, 4) }, { untrained: true });
    expect(city.population).toBe(5);
    realiseItem(state, city, { ...item, tile: at(state, 6, 5) }, { free: true });
    expect(city.population).toBe(5);
  });

  it('takes nothing for a settler bought through the command, and only the levy’s own citizen for a levied one (the row before 2026-12-18)', () => {
    asBefore('thePlantedTowns');
    const state = bareState();
    hold(state, 'thePlantedTowns');
    const city = raising(state, 5);
    seat(state).gold = 5000;
    const bought = applyCommand(state, {
      type: 'purchaseItem',
      playerId: 0,
      cityId: city.id,
      item: { kind: 'unit', id: 'settler' },
      currency: 'gold',
    });
    expect(bought.ok, bought.ok ? '' : bought.error).toBe(true);
    expect(city.population).toBe(5);
    lend('boundToTheSoil', [{ kind: 'levy', use: 'settler', minPopulation: 2 }]);
    hold(state, 'boundToTheSoil');
    const levied = applyCommand(state, { type: 'levyCitizen', playerId: 0, cityId: city.id, use: 'settler' });
    expect(levied.ok, levied.ok ? '' : levied.error).toBe(true);
    expect(city.population).toBe(4);
  });

  it('takes nothing for another trained unit, and nothing without the Doctrine (the row before 2026-12-18)', () => {
    asBefore('thePlantedTowns');
    const state = bareState();
    hold(state, 'thePlantedTowns');
    const city = raising(state, 5, 'worker');
    expect(settleProduction(state, city)?.unitId).toBeDefined();
    expect(city.population).toBe(5);
    const other = bareState();
    const plain = raising(other, 5, 'settler');
    expect(settleProduction(other, plain)?.unitId).toBeDefined();
    expect(plain.population).toBe(5);
  });

  it('sets aside a further settler the smaller town may not raise, and only that row (the row before 2026-12-18)', () => {
    asBefore('thePlantedTowns');
    const state = bareState();
    hold(state, 'thePlantedTowns');
    const city = raising(state, 2, 'settler', 'settler', 'worker');
    expect(settleProduction(state, city)?.unitId).toBeDefined();
    expect(city.population).toBe(1);
    expect(city.queue.map((row) => row.id)).toEqual(['worker']);
  });

  it('leaves a town its last citizen (the row before 2026-12-18)', () => {
    asBefore('thePlantedTowns');
    const state = bareState();
    hold(state, 'thePlantedTowns');
    const city = raising(state, 1);
    realiseItem(state, city, { kind: 'unit', id: 'settler', tile: at(state, 5, 5) });
    expect(city.population).toBe(1);
  });
});

describe('The Hydraulic Empire (batch DT13)', () => {
  /** A hex with fresh water beside this town, its only worked hex. */
  function wet(state: GameState, city: City, col: number, row: number) {
    at(state, col, row).freshwater = true;
    workOnly(state, city, [col, row]);
    return at(state, col, row);
  }

  it('makes no line for a town with no public work, and none on a dry hex', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    wet(state, city, 5, 4);
    addBuilding(state, city, 'monument');
    bumpRevision(state);
    hold(state, 'theHydraulicEmpire');
    expect(scopedCardTileLines(state, city)).toEqual([]);
    addBuilding(state, city, 'granary');
    bumpRevision(state);
    expect(scopedCardTileLines(state, city).map((line) => line.source)).toEqual([
      expect.stringContaining('×1'),
    ]);
    const dry = at(state, 6, 5);
    expect(dry.freshwater).toBe(false);
    expect(
      explainTileYield(dry, cityContext(state, city)).some((entry) => entry.source.includes('Hydraulic')),
    ).toBe(false);
  });

  it('counts a farm the law waters, as the hex test does', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    addBuilding(state, city, 'granary');
    // A river farm, and a dry farm beside it that The Water Courts waters.
    const river = at(state, 5, 4);
    river.freshwater = true;
    raiseImprovement(river, 'farm', 0);
    const dry = tileNeighbors(state.map, river).find((tile) => tile !== at(state, 5, 5))!;
    expect(dry.freshwater).toBe(false);
    raiseImprovement(dry, 'farm', 0);
    bumpRevision(state);
    hold(state, 'theHydraulicEmpire');
    const paid = (tile: typeof dry): boolean =>
      explainTileYield(tile, cityContext(state, city)).some((entry) => entry.source.includes('Hydraulic'));
    expect(paid(river)).toBe(true);
    expect(paid(dry)).toBe(false);
    const qanat = tileNeighbors(state.map, dry).find(tile => tile !== river && tile !== at(state, city.col, city.row))!;
    raiseImprovement(qanat, 'qanat', state.turn);
    bumpRevision(state);
    expect(paid(dry)).toBe(true);
  });

  it('shows a build preview the public work it would raise', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    wet(state, city, 5, 4);
    hold(state, 'theHydraulicEmpire');
    const today = foldTileLines(explainTileYield(at(state, 5, 4), cityContext(state, city)));
    const preview = foldTileLines(explainTileYield(at(state, 5, 4), cityContext(state, city, ['aqueduct'])));
    expect(preview.food).toBe(today.food + 1);
    expect(preview.production).toBe(today.production + 1);
    // And the preview stayed a preview.
    expect(city.buildings).not.toContain('aqueduct');
  });

  it('reaches a town’s own hex as every hex line does: what rises above the floor is inherited', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    at(state, 5, 5).freshwater = true;
    addBuilding(state, city, 'granary');
    addBuilding(state, city, 'aqueduct');
    bumpRevision(state);
    const before = foldCentre(state, city);
    hold(state, 'theHydraulicEmpire');
    // Grassland pays 2 food and no production under a floor of 2 and 2, so +2 food
    // rises above the floor and +2 production only reaches it.
    expect(foldCentre(state, city)).toEqual({ ...before, food: before.food + 2 });
  });

  it('follows the stones when a town changes hands', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    wet(state, city, 5, 4);
    addBuilding(state, city, 'granary');
    hold(state, 'theHydraulicEmpire');
    expect(scopedCardTileLines(state, city)).toHaveLength(1);
    city.ownerId = 1;
    bumpRevision(state);
    expect(scopedCardTileLines(state, city)).toEqual([]);
  });


  it('pays the hexes of two towns by each town’s own public works', () => {
    const state = bareState(24, 10);
    const rich = town(state, 3, 3, 3);
    const poor = town(state, 15, 3, 3);
    wet(state, rich, 3, 2);
    wet(state, poor, 15, 2);
    addBuilding(state, rich, 'granary');
    addBuilding(state, rich, 'aqueduct');
    addBuilding(state, poor, 'cistern');
    bumpRevision(state);
    const richBefore = hexPays(state, rich, 3, 2);
    const poorBefore = hexPays(state, poor, 15, 2);
    const richBanks = foldCity(state, rich);
    const poorBanks = foldCity(state, poor);
    hold(state, 'theHydraulicEmpire');
    expect(hexPays(state, rich, 3, 2)).toEqual({
      ...richBefore,
      food: richBefore.food + 2,
      production: richBefore.production + 2,
    });
    expect(hexPays(state, poor, 15, 2)).toEqual({
      ...poorBefore,
      food: poorBefore.food + 1,
      production: poorBefore.production + 1,
    });
    // And in the fold each town banks, where each works only that hex.
    expect(foldCity(state, rich).food).toBe(richBanks.food + 2);
    expect(foldCity(state, poor).food).toBe(poorBanks.food + 1);
    // One hex row, read apart by the two towns.
    expect(scopedCardTileLines(state, rich).map((line) => [line.food, line.production])).toEqual([[2, 2]]);
    expect(scopedCardTileLines(state, poor).map((line) => [line.food, line.production])).toEqual([[1, 1]]);
  });


  it('never pays through the empire-wide context, because that has no town to count', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    addBuilding(state, city, 'granary');
    hold(state, 'theHydraulicEmpire');
    const hex = at(state, 5, 4);
    hex.freshwater = true;
    const names = (ctx: ReturnType<typeof cityContext>): boolean =>
      explainTileYield(hex, ctx).some((entry) => entry.source.includes('Hydraulic'));
    expect(names(cityContext(state, city))).toBe(true);
    expect(names(yieldContextFor(state, 0))).toBe(false);
  });


  it('reaches six with the six ordinary public works, and leaves the Harbour out (the build of 2026-12-18)', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    wet(state, city, 5, 4);
    const plain = hexPays(state, city, 5, 4);
    for (const id of ['granary', 'aqueduct', 'watermill', 'harbour', 'garden', 'publicBath', 'cistern']) {
      addBuilding(state, city, id as never);
    }
    bumpRevision(state);
    hold(state, 'theHydraulicEmpire');
    expect(hexPays(state, city, 5, 4)).toEqual({
      ...plain,
      food: plain.food + 6,
      production: plain.production + 6,
    });
  });
});

describe('The Builder Kings (batch DT13)', () => {
  it('pays a Manufactory +2 production for each wonder in the town working it (the row before 2026-12-18)', () => {
    asBefore('theBuilderKings');
    const state = bareState(24, 10);
    const city = town(state, 3, 3, 3);
    const other = town(state, 15, 3, 3);
    raiseImprovement(at(state, 3, 2), 'manufactory', 0);
    raiseImprovement(at(state, 15, 2), 'manufactory', 0);
    addBuilding(state, city, 'pyramids');
    addBuilding(state, city, 'stonehenge');
    addBuilding(state, other, 'monument');
    bumpRevision(state);
    const here = hexPays(state, city, 3, 2);
    const there = hexPays(state, other, 15, 2);
    hold(state, 'theBuilderKings');
    expect(hexPays(state, city, 3, 2)).toEqual({ ...here, production: here.production + 4 });
    // A town with no wonder makes no line, whatever the other town holds.
    expect(hexPays(state, other, 15, 2)).toEqual(there);
    // A farm is not a Manufactory.
    raiseImprovement(at(state, 2, 3), 'farm', 0);
    bumpRevision(state);
    expect(
      explainTileYield(at(state, 2, 3), cityContext(state, city)).some((entry) =>
        entry.source.includes('Builder Kings'),
      ),
    ).toBe(false);
  });

  it('does not count the Magnum Opus as a wonder (the row before 2026-12-18)', () => {
    asBefore('theBuilderKings');
    const state = bareState();
    const city = town(state, 5, 5, 3);
    raiseImprovement(at(state, 5, 4), 'manufactory', 0);
    addBuilding(state, city, 'theMagnumOpus');
    bumpRevision(state);
    hold(state, 'theBuilderKings');
    expect(scopedCardTileLines(state, city)).toEqual([]);
  });

  it('gives +25% production toward a wonder, and not toward the Magnum Opus or an ordinary row (the row before 2026-12-18)', () => {
    asBefore('theBuilderKings');
    const state = bareState();
    const city = town(state, 5, 5, 3);
    hold(state, 'theBuilderKings');
    const percent = (kind: string, id: string): number =>
      productionModifiers(state, city, { kind, id } as never)
        .filter((entry) => entry.card === 'theBuilderKings')
        .reduce((sum, entry) => sum + entry.percent, 0);
    expect(percent('building', 'pyramids')).toBe(25);
    expect(percent('building', 'theMagnumOpus')).toBe(0);
    expect(percent('building', 'monument')).toBe(0);
    expect(percent('unit', 'settler')).toBe(0);
  });

  it('is doubled with the rest of the hex under The Cathedral Lodges (the row before 2026-12-18)', () => {
    asBefore('theBuilderKings');
    const state = bareState();
    const city = town(state, 5, 5, 3);
    raiseImprovement(at(state, 5, 4), 'manufactory', 0);
    addBuilding(state, city, 'pyramids');
    bumpRevision(state);
    const bare = hexPays(state, city, 5, 4);
    hold(state, 'theBuilderKings');
    hold(state, 'theCathedralLodges');
    expect(hexPays(state, city, 5, 4).production).toBe(2 * (bare.production + 2));
  });
});

describe('The Censors (batch DT13)', () => {
  /** One census in this resolution: the phase, then the clock, as the pipeline runs them. */
  function takeCensus(state: GameState) {
    state.census.nextTurn = state.turn;
    runCensus(state);
    const record = lastCensus(state)!;
    state.turn += 1;
    bumpRevision(state);
    return record;
  }

  /** What the row's own happiness line pays this seat. */
  function censorsHappiness(state: GameState, playerId = 0): number {
    return linesNaming(explainHappiness(state, playerId), 'The Censors');
  }

  it('gives every town a citizen at a census, puppets too, with no growth riders', () => {
    const state = bareState(24, 10);
    const capital = town(state, 3, 3, 3);
    const puppet = town(state, 15, 3, 1);
    puppet.puppet = true;
    const rival = town(state, 3, 8, 3, 1);
    hold(state, 'theCensors');
    lend('theCensors', [
      ...doctrineDef('theCensors').effects,
      // A rider that would pay on growth, to show that a census citizen is not growth.
      { kind: 'windfallRider', occasion: 'growth', grant: { yield: 'gold', amount: 50 } },
    ]);
    const gold = seat(state).gold;
    takeCensus(state);
    expect(capital.population).toBe(4);
    expect(puppet.population).toBe(2);
    expect(rival.population).toBe(3);
    expect(seat(state).gold).toBe(gold);
    // It counts toward the town's largest size, and the town re-seats at once.
    expect(capital.largestSize).toBe(4);
    expect(capital.workedTiles).toHaveLength(4);
    expect(puppet.workedTiles).toHaveLength(2);
  });

  it('names each town once in the payout, in founding order, with one note', () => {
    const state = bareState(24, 10);
    const first = town(state, 3, 3, 3);
    const second = town(state, 15, 3, 3);
    hold(state, 'theCensors');
    const payout = windfallPayout(state, 0, 'census', 0, 0, { population: 6 });
    expect(payout.citizens?.map((entry) => [entry.townId, entry.amount])).toEqual([
      [first.id, 1],
      [second.id, 1],
    ]);
    expect(payout.lines).toEqual([expect.objectContaining({ note: '+1 citizen in 2 cities' })]);
  });

  it('pays nothing to a seat with no town', () => {
    const state = bareState();
    hold(state, 'theCensors');
    const payout = windfallPayout(state, 0, 'census', 0, 0, { population: 0 });
    expect(payout.citizens).toBeUndefined();
  });

  it('adds +1 happiness in each town for each census led, and nothing for a census another seat leads', () => {
    const state = bareState(24, 10);
    // Seat 0 is ahead on every figure that can read above nought, and a tie goes
    // to the first seat, so a census that names a leader names seat 0.
    town(state, 3, 3, 6);
    town(state, 15, 3, 6);
    town(state, 3, 8, 1, 1);
    hold(state, 'theCensors', 0);
    hold(state, 'theCensors', 1);
    let led = 0;
    for (let index = 0; index < 12 && led < 2; index++) {
      const record = takeCensus(state);
      if (record.leaderId === 0) led += 1;
      expect(record.leaderId === 1, 'the fixture lets seat 1 lead').toBe(false);
      expect(censorsHappiness(state, 0)).toBe(2 * led);
      expect(censorsHappiness(state, 1)).toBe(0);
    }
    expect(led).toBe(2);
    // Seat 1's town still gained its citizens.
    expect(state.cities.find((city) => city.ownerId === 1)!.population).toBe(1 + state.census.taken.length);
  });

  it('does not count a census led before the Doctrine was taken', () => {
    const state = bareState(24, 10);
    town(state, 3, 3, 6);
    const before = takeCensus(state);
    before.leaderId = 0;
    // Taken on the next turn, as a chosen offer stamps it.
    hold(state, 'theCensors');
    seat(state).statecraft.doctrineTurns = { theCensors: state.turn };
    bumpRevision(state);
    expect(censorsHappiness(state)).toBe(0);
    // A census in the resolution of the turn it was taken does count.
    const after = takeCensus(state);
    after.leaderId = 0;
    bumpRevision(state);
    expect(censorsHappiness(state)).toBe(1);
  });

  it('counts for every town the seat holds now, a town founded later too', () => {
    const state = bareState(24, 10);
    town(state, 3, 3, 6);
    hold(state, 'theCensors');
    takeCensus(state).leaderId = 0;
    bumpRevision(state);
    expect(censorsHappiness(state)).toBe(1);
    town(state, 15, 3, 1);
    expect(censorsHappiness(state)).toBe(2);
  });

  it('asks the count of a town or of nobody as the row says', () => {
    const state = bareState();
    const city = town(state, 5, 5, 3);
    hold(state, 'theCensors');
    takeCensus(state).leaderId = 0;
    const row = doctrineDef('theCensors').effects.find((effect) => effect.kind === 'pays')!;
    if (row.kind !== 'pays') throw new Error('the row is a pays row');
    expect(countOf(state, 0, 'theCensors', row, city)).toBe(1);
    expect(countOf(state, 0, 'theCensors', row)).toBe(0);
    const { within: _within, ...realm } = row;
    expect(countOf(state, 0, 'theCensors', realm)).toBe(1);
  });


  it('moves the meter with no other write, so the census announces itself', () => {
    const state = bareState(24, 10);
    town(state, 3, 3, 6);
    town(state, 3, 8, 1, 1);
    // Only the happiness line: nothing else in this census could bump the clock.
    lend('theCensors', doctrineDef('theCensors').effects.filter((effect) => effect.kind === 'pays'));
    hold(state, 'theCensors');
    let led = 0;
    for (let index = 0; index < 12 && led === 0; index++) {
      const before = happinessOf(state, 0);
      state.census.nextTurn = state.turn;
      runCensus(state);
      if (lastCensus(state)!.leaderId === 0) {
        led += 1;
        expect(happinessOf(state, 0)).toBe(before + 1);
      }
      state.turn += 1;
      bumpRevision(state);
    }
    expect(led).toBe(1);
  });
});

describe('Human Sacrifice (batch DT19)', () => {
  const FASTING = 'riteOfFasting' as RiteId;
  const VOTIVE = 'votiveOffering' as RiteId;

  /** Three towns of seat 0, a rival's, and a seat that holds the Doctrine and knows The Fast's rite. */
  function board() {
    const state = bareState(36, 14);
    const capital = town(state, 3, 3, 6);
    const second = town(state, 12, 3, 4);
    const third = town(state, 21, 3, 4);
    const rival = town(state, 3, 10, 4, 1);
    hold(state, 'humanSacrifice');
    seat(state).charteredRites.push(FASTING);
    bumpRevision(state);
    return { state, capital, second, third, rival };
  }

  function sacrifice(state: GameState, city: City, rite: unknown = FASTING) {
    return applyCommand(state, {
      type: 'levyCitizen',
      playerId: 0,
      cityId: city.id,
      use: 'rite',
      rite: rite as RiteId,
    });
  }

  it('lets the capital levy for a rite, and no other town', () => {
    const { state, capital, second } = board();
    expect(levyOptions(state, 0, capital).map((option) => option.use)).toEqual(['rite']);
    expect(levyError(state, 0, capital, 'rite', FASTING)).toBeNull();
    expect(levyOptions(state, 0, second)).toEqual([]);
    expect(levyError(state, 0, second, 'rite', FASTING)).toMatch(/None of your cards/);
    expect(sacrifice(state, second).ok).toBe(false);
    expect(sacrifice(state, capital).ok).toBe(true);
  });

  it('asks nothing of a seat without the Doctrine', () => {
    const { state, capital } = board();
    seat(state).statecraft.doctrines.length = 0;
    bumpRevision(state);
    expect(levyOptions(state, 0, capital)).toEqual([]);
    expect(sacrifice(state, capital).ok).toBe(false);
  });

  it('says the rite in every town the seat holds, for the citizen alone', () => {
    const { state, capital, second, third, rival } = board();
    second.puppet = true;
    const player = seat(state);
    // An empty bank and no prophet: the citizen is the whole price.
    player.faithPool = 0;
    const faithSpent = player.faithSpent ?? 0;
    expect(state.units.some((unit) => unit.ownerId === 0 && unit.type === 'prophet')).toBe(false);
    const before = { population: capital.population, others: second.population, units: state.units.length };

    expect(sacrifice(state, capital).ok).toBe(true);

    for (const city of [capital, second, third]) expect(cityRite(state, city), city.name).toBe(FASTING);
    expect(cityRite(state, rival)).toBeNull();
    expect(capital.population).toBe(before.population - 1);
    expect(second.population).toBe(before.others);
    expect(player.citizensLevied).toBe(1);
    expect(player.faithPool).toBe(0);
    expect(player.faithSpent ?? 0).toBe(faithSpent);
    expect(state.units).toHaveLength(before.units);
    // The town has re-seated, with the citizen gone.
    expect(capital.workedTiles.length).toBeLessThanOrEqual(capital.population);
  });

  it('leaves the price of later rites where it was: a rite costs a flat price for the age', () => {
    const { state, capital } = board();
    const price = riteCostFor(state, 0);
    const rival = riteCostFor(state, 1);
    expect(sacrifice(state, capital).ok).toBe(true);
    expect(riteCostFor(state, 0)).toBe(price);
    expect(riteCostFor(state, 1)).toBe(rival);
  });

  it('leaves a town what the great rite would leave it', () => {
    const levied = board();
    const said = board();
    seat(said.state).faithPool = 100_000;
    expect(sacrifice(levied.state, levied.capital).ok).toBe(true);
    const done = greatRiteAt(said.state, seat(said.state), FASTING);
    expect(done.cities.map((city) => city.id)).toEqual([said.capital, said.second, said.third].map((city) => city.id));
    expect(levied.second.timed).toEqual(said.second.timed);
    expect(levied.third.timed).toEqual(said.third.timed);
  });

  it('pays the rite’s riders in each town: The Rogations grows by one a town', () => {
    const { state, capital } = board();
    const player = seat(state);
    const rogations = 'theRogations' as OrderId;
    player.statecraft.orders.push(rogations);
    player.statecraft.slots.push({ card: rogations, sealedUntil: state.turn });
    bumpRevision(state);
    expect(sacrifice(state, capital).ok).toBe(true);
    expect(player.statecraft.tallies.find((row) => row.card === rogations)?.count).toBe(3);
  });

  it('allows the lasting Sabbath rite from either a levy or the great rite', () => {
    const { state, capital } = board();
    seat(state).charteredRites.push('riteOfTheSabbath');
    bumpRevision(state);
    seat(state).faithPool = 100_000;
    const refusal = levyError(state, 0, capital, 'rite', 'riteOfTheSabbath');
    expect(refusal).toBeNull();
    // The two share the realm's clauses (`realmRiteError`).
    expect(refusal).toBe(realmRiteError(state, 0, 'riteOfTheSabbath'));
    expect(sacrifice(state, capital, 'riteOfTheSabbath').ok).toBe(true);
  });

  it('greys the line when the seat knows no rite that can reach every town', () => {
    const { state, capital } = board();
    const player = seat(state);
    // The bench holds every technology, and the tree teaches most rites.
    player.techsResearched = [];
    player.charteredRites = ['riteOfTheSabbath'];
    bumpRevision(state);
    const line = levyOptions(state, 0, capital)[0]!;
    expect(line.blocked).toBeNull();
    expect(line.rites?.map((choice) => choice.rite)).toEqual(['riteOfTheSabbath']);
    player.charteredRites = [];
    bumpRevision(state);
    expect(levyOptions(state, 0, capital)[0]!.blocked).toMatch(/no rite/);
    expect(levyOptions(state, 0, capital)[0]!.rites).toEqual([]);
  });

  it('leaves the state byte-identical when a levy for a rite is refused', () => {
    const { state, capital, second } = board();
    const refusals: unknown[] = [
      // No rite named.
      { type: 'levyCitizen', playerId: 0, cityId: capital.id, use: 'rite' },
      // A word the game does not know.
      { type: 'levyCitizen', playerId: 0, cityId: capital.id, use: 'rite', rite: 'riteOfNothing' },
      // A rite this seat was not taught.
      { type: 'levyCitizen', playerId: 0, cityId: capital.id, use: 'rite', rite: 'riteOfTheSabbath' },
      // A rite that acts at once.
      { type: 'levyCitizen', playerId: 0, cityId: capital.id, use: 'rite', rite: VOTIVE },
      // Another town.
      { type: 'levyCitizen', playerId: 0, cityId: second.id, use: 'rite', rite: FASTING },
      // Another seat's town.
      { type: 'levyCitizen', playerId: 1, cityId: capital.id, use: 'rite', rite: FASTING },
    ];
    for (const command of refusals) {
      const before = JSON.stringify(state);
      const result = applyCommand(state, command as Command);
      expect(result.ok, JSON.stringify(command)).toBe(false);
      expect(JSON.stringify(state)).toBe(before);
    }
    // A capital down to one citizen may not levy either.
    capital.population = 1;
    refreshCityDerived(state, capital);
    const before = JSON.stringify(state);
    expect(sacrifice(state, capital).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('refuses a rite named on any other levy', () => {
    const { state, capital } = board();
    const player = seat(state);
    const levy = 'levyOfTheLand' as OrderId;
    player.statecraft.orders.push(levy);
    player.statecraft.slots.push({ card: levy, sealedUntil: state.turn });
    bumpRevision(state);
    const before = JSON.stringify(state);
    const result = applyCommand(state, {
      type: 'levyCitizen',
      playerId: 0,
      cityId: capital.id,
      use: 'production',
      rite: FASTING,
    });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
    expect(levyError(state, 0, capital, 'production')).toBeNull();
  });

  describe('the wait', () => {
    /** Seat 0 with these Orders in chairs, on the DT19 board. */
    function withOrders(...cards: string[]) {
      const made = board();
      const player = seat(made.state);
      for (const card of cards) {
        player.statecraft.orders.push(card as OrderId);
        player.statecraft.slots.push({ card: card as OrderId, sealedUntil: made.state.turn });
      }
      bumpRevision(made.state);
      return made;
    }

    it('is two turns for every levy in every town, read off the same stamp', () => {
      const { state, second } = withOrders('levyOfTheLand');
      const command: Command = { type: 'levyCitizen', playerId: 0, cityId: second.id, use: 'production' };
      expect(levyStandingWait(state, 0)).toBe(2);
      expect(applyCommand(state, command).ok).toBe(true);
      expect(levyError(state, 0, second, 'production')).toMatch(/can levy again in 2 turns/);
      state.turn += 1;
      expect(levyError(state, 0, second, 'production')).toMatch(/can levy again in 1 turn/);
      state.turn += 1;
      expect(levyError(state, 0, second, 'production')).toBeNull();
    });

    it('reads the rule’s five turns without the Doctrine', () => {
      const { state, second } = withOrders('levyOfTheLand');
      seat(state).statecraft.doctrines.length = 0;
      bumpRevision(state);
      expect(levyStandingWait(state, 0)).toBe(RULES.cities.levy.everyTurns);
      const command: Command = { type: 'levyCitizen', playerId: 0, cityId: second.id, use: 'production' };
      expect(applyCommand(state, command).ok).toBe(true);
      state.turn += 2;
      expect(levyError(state, 0, second, 'production')).toMatch(/can levy again in 3 turns/);
    });

    it('binds the rite too: a capital that levied for a rite waits two turns', () => {
      const { state, capital } = withOrders('levyOfTheLand');
      expect(sacrifice(state, capital).ok).toBe(true);
      expect(levyError(state, 0, capital, 'rite', FASTING)).toMatch(/can levy again in 2 turns/);
      expect(levyError(state, 0, capital, 'production')).toMatch(/can levy again in 2 turns/);
    });

    it('uses the two-turn wait for the General Levy during war and peace', () => {
      const { state, second } = withOrders('theGeneralLevy');
      // The bench's two seats start at war; this half is about peace.
      const wars = state.wars;
      state.wars = [];
      const command: Command = { type: 'levyCitizen', playerId: 0, cityId: second.id, use: 'conscript' };
      expect(applyCommand(state, command).ok).toBe(true);
      state.turn += 1;
      // At peace it waits the Doctrine's two, not the General Levy's one.
      expect(levyError(state, 0, second, 'conscript')).toMatch(/can levy again in 1 turn/);
      state.wars = wars;
      expect(levyError(state, 0, second, 'conscript')).toMatch(/can levy again in 1 turn/);
      state.turn++;
      expect(levyError(state, 0, second, 'conscript')).toBeNull();
    });

    it('keeps the shorter of the two when a row’s wartime pace is the longer', () => {
      const { state, second } = board();
      expect(state.wars.length).toBeGreaterThan(0);
      lend('humanSacrifice', [
        { kind: 'levy', every: 2 },
        { kind: 'levy', use: 'production', everyAtWar: 3 },
      ]);
      bumpRevision(state);
      expect(levyOptions(state, 0, second).map((option) => [option.use, option.every])).toEqual([['production', 2]]);
    });
  });

  it('opens the cards marked "Needs a levy", with no Order that grants one', () => {
    const { state } = board();
    expect(holdsLevyGrant(state, 0)).toBe(true);
    // The row of `every` alone grants no levy, as a row with no use never has.
    lend('humanSacrifice', [{ kind: 'levy', every: 2 }]);
    expect(holdsLevyGrant(state, 0)).toBe(false);
  });

  it('reaches the second capital under The Two Capitals, as a card’s capital does', () => {
    const { state, capital, second, third } = board();
    hold(state, 'theTwoCapitals');
    capital.population = 6;
    second.population = 8;
    third.population = 3;
    bumpRevision(state);
    expect(levyError(state, 0, capital, 'rite', FASTING)).toBeNull();
    expect(levyError(state, 0, second, 'rite', FASTING)).toBeNull();
    expect(levyError(state, 0, third, 'rite', FASTING)).toMatch(/None of your cards/);
  });

  it('prints one clause for each half, with no raw reference', () => {
    const clauses = describeCard('humanSacrifice' as DoctrineId).map((clause) => clause.text);
    expect(clauses).toEqual([
      'your towns may levy every 2 turns instead of every 5',
      'your capital may spend one citizen to perform a rite you know in every town you hold, with no faith and no prophet; each town it reaches raises the price of later rites',
    ]);
  });

  it('replays to the same state', () => {
    const CONFIG = {
      seed: 31,
      sizeName: 'duel',
      players: [
        { name: 'Ada', color: '#d4502e' },
        { name: 'Bors', color: '#3a7fe8' },
      ],
    };
    const prepared = () => {
      const game = createGame(CONFIG);
      const founder = game.state.units.find((unit) => unit.ownerId === 0)!;
      const capital = foundCityAt(game.state, 0, at(game.state, founder.col, founder.row));
      capital.population = 6;
      refreshCityDerived(game.state, capital);
      hold(game.state, 'humanSacrifice');
      seat(game.state).charteredRites.push(FASTING);
      bumpRevision(game.state);
      return { game, capital };
    };
    const first = prepared();
    const command: Command = { type: 'levyCitizen', playerId: 0, cityId: first.capital.id, use: 'rite', rite: FASTING };
    expect(dispatch(first.game, command).ok).toBe(true);
    const second = prepared();
    for (const logged of first.game.log) expect(applyCommand(second.game.state, logged).ok).toBe(true);
    expect(snapshotState(second.game.state)).toBe(snapshotState(first.game.state));
    expect(first.game.log).toEqual([command]);
    // The log stays plain JSON.
    expect(JSON.parse(JSON.stringify(first.game.log))).toEqual([command]);
  });
});

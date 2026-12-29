import { SPAN, planAt } from './planTurnsHelpers';
import { useFixtures } from './aiExpansionistFixtures';
useFixtures();
/**
 * **Expansionist batch E13: bot pricing** (`docs/plans/expansionist-themes-triage.md`,
 * the E13 section).
 *
 * Before this batch the Expansionist shapes of batches E9 to E12 met a zero or
 * the general stand-in. This file pins what E13 adds:
 *
 *   · **a price for each new shape**, read off the board where the board can
 *     say it and off one knob in `score.expansionist` where it cannot: The Two
 *     Harvests, Commission: Break the Sod, Rule input 3, Rule input 4 and
 *     Rule input 5;
 *   · **the shapes the board prices with no knob**: Rule input 6'
 *     `atLeast`, Rule input 7's promise and The Aediles' forecast;
 *   · **the shapes at nought for a seat with no levy card**: Rule input 8,
 *     Rule input 9 and Veteran Colonies. Since the bot levy batch they
 *     are priced on the levy rate (`aiLevy.test.ts`), and a seat that holds
 *     no card raising a soldier, with no army over what it wants, reads
 *     nought for all three;
 *   · **the five Expansionist commissions**, priced by Dominion batch D16's
 *     commission price, with their institutions priced as their effects;
 *   · **what a town holds**: a town that Rule input 3 gives an Aqueduct
 *     gains nothing more from building one.
 *
 * Every figure is computed here off the sheet or off the context the arm read,
 * the discipline of `aiAppraisal.test.ts`, `aiCommissions.test.ts` and
 * `aiScientific.test.ts`.
 */

import { describe, expect, it } from 'vitest';

import { lendDoctrineEffects } from './statecraftHelpers';

import { valueContext } from '../../src/ai/bot';
import { withAiTuning } from '../../src/ai/aiConfig';
import {
  type ValueContext,
  explainBuildingRow,
  explainCommission,
  explainCounted,
  scoreEffects,
} from '../../src/ai/value';
import { explainLump } from '../../src/ai/gifts';
import {
  buildTurns,
  delayDiscount,
  meterWeight,
  valueOfYields,
} from '../../src/ai/prices';
import aiJson from '../../data/ai.json';

import { BUILDING_IDS, buildingDef, isPublicWork } from '../../src/sim/buildingData';
import { buildingProductionCost, foodUpkeep, foundCityAt, ownedTiles, refreshCityDerived } from '../../src/sim/cities';
import { explainGuildInflow, foldGuildInflow } from '../../src/sim/guilds';
import { type GameMap, type Tile, createMap, getTileAt, raiseImprovement } from '../../src/sim/map';
import { writeEstablishedPost } from '../../src/sim/posts';
import { happinessOf } from '../../src/sim/meters';
import { RULES } from '../../src/sim/rulesData';
import {
  type City,
  type GameState,
  type Player,
  addBuilding,
  bumpRevision,
  playerById,
} from '../../src/sim/state';
import { townHoldsBuilding } from '../../src/sim/statecraft/evaluator';
import {
  type CardEffect,
  type CardPaysEffect,
  type DoctrineId,
  type OrderId,
  doctrineDef,
  orderDef,
} from '../../src/sim/statecraftData';
import { buildError, researchExpansion } from '../../src/sim/tech';
import { type TechId } from '../../src/sim/techData';
import { recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { foldCity } from '../../src/sim/yields/town';
import { newGame } from './newGameHelpers';

const EXPANSIONIST = aiJson.score.expansionist;

// --- the bench ---------------------------------------------------------------

/** A blank board with two seats and nothing on it: `aiScientific`'s bench. */
function bench(): GameState {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width: 24, height: 12, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(24 * 12).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  return state;
}

function at(map: GameMap, col: number, row: number): Tile {
  const tile = getTileAt(map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

function seat(state: GameState, playerId: number): Player {
  const player = playerById(state, playerId);
  if (!player) throw new Error(`no seat ${playerId}`);
  return player;
}

/** Seat 0 with `towns` towns of six, on turn `turn`. */
function board(towns = 1, turn = 20): { state: GameState; player: Player; cities: City[] } {
  const state = bench();
  const cities: City[] = [];
  for (let index = 0; index < towns; index++) {
    const city = foundCityAt(state, 0, at(state.map, 3 + 6 * index, 5));
    city.population = 6;
    cities.push(city);
  }
  state.turn = turn;
  recomputeAllVisibility(state);
  bumpRevision(state);
  return { state, player: seat(state, 0), cities };
}

/**
 * Seats each town's citizens on its hexes, so that each town makes more food than
 * its citizens eat. `board` sets the population and leaves the citizens where the
 * founding put them, which leaves a town of six working one hex and short of food.
 * (The towns are dry and unhappy, so the growth channel's factor is at its floor
 * of nought, and a share of the surplus lifts it a little above.)
 */
function surplusTowns(state: GameState, cities: readonly City[]): void {
  for (const city of cities) refreshCityDerived(state, city);
  bumpRevision(state);
  for (const city of cities) expect(foldCity(state, city).food).toBeGreaterThan(foodUpkeep(city));
}

/** The hexes a town owns, its own centre left out. */
function ring(state: GameState, city: City): Tile[] {
  return ownedTiles(state, city).filter((tile) => tile.col !== city.col || tile.row !== city.row);
}

/**
 * Lays works on hexes, each `age` turns old, and sets the town to work them.
 * The town works only the hexes this helper has handed it, so a count of
 * worked hexes is the count the test wrote.
 */
function work(state: GameState, city: City, hexes: Tile[], improvement: string, age: number): void {
  for (const tile of hexes) raiseImprovement(tile, improvement as never, state.turn - age);
  const laid = WORKED.get(city) ?? [];
  laid.push(...hexes.map((tile) => ({ col: tile.col, row: tile.row })));
  WORKED.set(city, laid);
  city.workedTiles = [...laid];
  bumpRevision(state);
}

const WORKED = new WeakMap<City, { col: number; row: number }[]>();

/** Seats an Order in the next chair, the way the live list reads it. */
function slot(state: GameState, player: Player, id: string): void {
  const card = id as OrderId;
  if (!player.statecraft.orders.includes(card)) player.statecraft.orders.push(card);
  const free = player.statecraft.slots.findIndex((chair) => chair === null);
  const chair = free >= 0 ? free : player.statecraft.slots.length;
  player.statecraft.slots[chair] = { card, sealedUntil: state.turn };
  bumpRevision(state);
}

/** The same sheet with one Expansionist knob set. */
function tuned(knob: keyof typeof EXPANSIONIST, value: number): Parameters<typeof withAiTuning>[0] {
  return { score: { expansionist: { [knob]: value } } } as Parameters<typeof withAiTuning>[0];
}

/** One effect of an Order row. */
function effectOf(id: string, index = 0): CardEffect {
  return orderDef(id as OrderId).effects[index]!;
}

/** A citizen's food at this seat's mean town, off the simulation's curve. */
function growthFood(meanPopulation: number): number {
  const rules = RULES.cities;
  return rules.growthBase + rules.growthLinear * Math.pow(Math.max(1, meanPopulation), rules.growthExponent);
}

// --- the new shapes, off their knobs --------------------------------------------

describe('a price for each Expansionist shape of E9 to E12 (E13)', () => {
  it('prices Rule input 1 by the tended-land lines it opens, and the works it names', () => {
    const { state, player, cities } = board(1, 20);
    const hexes = ring(state, cities[0]!);
    work(state, cities[0]!, hexes.slice(0, 3), 'farm', 5);
    work(state, cities[0]!, hexes.slice(3, 4), 'mine', 5);
    const harvests = [effectOf('commerceOpenMarket')];
    // No card of this seat pays on tended land: the knob alone, for the four
    // works of the named rows inside the borders.
    expect(scoreEffects(harvests, valueContext(state, player))).toBe(EXPANSIONIST.fieldsTended * 4);
    const doubled = withAiTuning(tuned('fieldsTended', EXPANSIONIST.fieldsTended * 2), () =>
      scoreEffects(harvests, valueContext(state, player)),
    );
    expect(doubled).toBe(EXPANSIONIST.fieldsTended * 2 * 4);
    // Rule input 2 pays +2 food, +1 production and +1 culture on
    // each worked tended hex: the four worked works now count.
    slot(state, player, 'commerceSaltTithes');
    const ctx = valueContext(state, player);
    const hex = valueOfYields({ food: 2, production: 1, culture: 1 }, ctx);
    expect(scoreEffects(harvests, ctx)).toBe(4 * hex + EXPANSIONIST.fieldsTended * 4);
    // Seated, the card is priced by what it adds, not at nought.
    slot(state, player, 'commerceOpenMarket');
    const seated = valueContext(state, player);
    expect(scoreEffects(harvests, seated)).toBe(
      4 * valueOfYields({ food: 2, production: 1, culture: 1 }, seated) + EXPANSIONIST.fieldsTended * 4,
    );
  });

  it('prices Break the Sod’s reward as the farm line it leaves', () => {
    // Batch DS3 (`docs/plans/deck-simplification-2026-11-10.md`) changed the
    // reward from older works to +1 food on farms.
    const { state, player, cities } = board(1, 40);
    const hexes = ring(state, cities[0]!);
    work(state, cities[0]!, hexes.slice(0, 3), 'farm', 12);
    const id = 'commissionBreakTheSod' as OrderId;
    const farms: CardEffect[] = orderDef(id).commission!.reward[0]!.lasting!;
    expect(farms).toEqual([
      { kind: 'pays', where: 'hex', food: 1, on: { test: 'improvement', improvement: 'farm' } },
    ]);
    // The commission's institution is priced as its effect: the food on the
    // three worked farms.
    const ctx = valueContext(state, player);
    expect(scoreEffects(farms, ctx)).toBeGreaterThan(0);
    const reward = explainCommission(id, ctx)!.terms[0]!.parts!;
    const lasting = reward.find((term) => term.label === 'for the rest of the game: pays')!;
    expect(lasting.value).toBe(scoreEffects(farms, ctx));
  });

  it('prices Rule input 3 as the Aqueduct in each connected town, the capital included', () => {
    const { state, player, cities } = board(3, 20);
    // The growth bonus needs a town whose growth is not stopped by unhappiness.
    player.timed = [{ card: 'theRoyalHousehold', effect: {
      kind: 'happiness', amount: -happinessOf(state, player.id),
    }, expiresTurn: state.turn + 1 }];
    bumpRevision(state);
    const cura = [effectOf('travellersLetters')];
    // The Aqueduct pays a share of each town's food surplus (bot batch BP5), so
    // the citizens are seated on their hexes and the towns have one.
    surplusTowns(state, cities);
    // The second town holds a trading post and the third does not.
    writeEstablishedPost(state, cities[1]!, 0);
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const each = explainBuildingRow('aqueduct', ctx, undefined).total;
    expect(each).toBeGreaterThan(0);
    // The capital and the joined town (the capital is a connected town since
    // the ruling of 2026-12-19), and the `heldLater` share of the town not yet
    // joined.
    expect(scoreEffects(cura, ctx)).toBe(each * (2 + EXPANSIONIST.heldLater * 1));
    // A town that built its own Aqueduct gains nothing from the card.
    cities[1]!.buildings.push('aqueduct');
    bumpRevision(state);
    const built = valueContext(state, player);
    expect(scoreEffects(cura, built)).toBe(
      explainBuildingRow('aqueduct', built, undefined).total * (1 + EXPANSIONIST.heldLater * 1),
    );
  });

  it('prices Rule input 4 by the guild bars of the towns that can form a guild', () => {
    const { state, player, cities } = board(1, 20);
    const burghers = [effectOf('thePathfindersCompany')];
    const city = cities[0]!;
    // A town of six is not one of Rule input 4' towns.
    expect(scoreEffects(burghers, valueContext(state, player))).toBe(0);
    // A town of twelve with no renown building forms no guild.
    city.population = 12;
    bumpRevision(state);
    expect(scoreEffects(burghers, valueContext(state, player))).toBe(0);
    // With a Library the scholars may form, and half of the bar is priced.
    city.buildings.push('library');
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const inflow = foldGuildInflow(explainGuildInflow(state, city));
    expect(inflow).toBeGreaterThan(0);
    expect(scoreEffects(burghers, ctx)).toBe(1 * (0.5 * inflow * EXPANSIONIST.guildPoint));
  });

  it('prices Rule input 5 by the farms and pastures a new mine or quarry would mark', () => {
    const { state, player, cities } = board(1, 20);
    const city = cities[0]!;
    const hexes = ring(state, city);
    for (const tile of hexes.slice(0, 3)) raiseImprovement(tile, 'farm' as never, state.turn);
    // One farm takes the first mark, one the second, and one carries both.
    hexes[1]!.marks = ['marl'];
    hexes[2]!.marks = ['marl', 'marlSecond'];
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const owned = ownedTiles(state, city).length;
    // A mark pays a turn for the rest of the game, so one firing in full is that
    // reading at the lump exchange read the other way (bot batch BP4).
    const firing =
      valueOfYields({ food: 2 * (EXPANSIONIST.markBesideRing / owned) }, ctx) * aiJson.score.lumpTurns;
    const rate = 1 / planAt(state.turn);
    const pits = orderDef('theMineralTrade' as OrderId).effects;
    expect(scoreEffects([pits[0]!], ctx)).toBe(firing * rate);
    expect(scoreEffects(pits, ctx)).toBe(firing * rate + firing * rate);
  });

  it('reads Rule input 6’ two mountains off the board, with no knob', () => {
    const { state, player, cities } = board(1, 20);
    const schools = effectOf('landSpeculation') as Extract<CardEffect, { kind: 'percentYields' }>;
    const open = { ...schools } as Record<string, unknown>;
    delete open.scope;
    const hexes = ring(state, cities[0]!);
    hexes[0]!.terrain = 'mountain' as never;
    bumpRevision(state);
    expect(scoreEffects([schools], valueContext(state, player))).toBe(0);
    hexes[1]!.terrain = 'mountain' as never;
    bumpRevision(state);
    const ctx = valueContext(state, player);
    expect(scoreEffects([schools], ctx)).toBeGreaterThan(0);
    expect(scoreEffects([schools], ctx)).toBe(scoreEffects([open as unknown as CardEffect], ctx));
  });

  it('promises Rule input 7 the public works the towns could raise, and forecasts The Aediles', () => {
    const { state, player, cities } = board(2, 20);
    for (const step of researchExpansion(state, player.id, 'earthenware' as TechId)) {
      if (!player.techsResearched.includes(step)) player.techsResearched.push(step);
    }
    cities[0]!.buildings.push('granary');
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const good = effectOf('privatePatronage') as CardPaysEffect;
    const counted = explainCounted(good, ctx, 'privatePatronage' as OrderId);
    // One Granary stands; the second town could raise one.
    expect(counted.terms[0]!.value).toBe(1);
    let open = 0;
    let hammers = 0;
    for (const city of cities) {
      for (const id of BUILDING_IDS.filter(isPublicWork)) {
        if (townHoldsBuilding(state, city, id)) continue;
        if (buildError(state, player.id, 'building', id, city) !== null) continue;
        open += 1;
        hammers += buildingProductionCost(id, state, player.id);
      }
    }
    expect(open).toBeGreaterThan(0);
    const promise = counted.terms[1]!;
    expect(promise.label).toMatch(/more the towns could raise/);
    expect(promise.value).toBe(open * delayDiscount(buildTurns(hammers / open, ctx), ctx));
    // The Aediles' count of public works finished: the forecast table's figure.
    const aediles = effectOf('theAediles', 2) as CardPaysEffect;
    const tally = explainCounted(aediles, ctx, 'theAediles' as OrderId);
    expect(tally.terms[1]!.value).toBeCloseTo((aiJson.score.tallyForecast.publicWorkCompleted / SPAN) * planAt(state.turn), 10);
    expect(tally.terms[1]!.value).toBeGreaterThan(0);
  });
});

// --- what reads nought without a levy card ------------------------------------

describe('the levy cards and the retired soldier read nought without a levy card (E13)', () => {
  it('prices Rule input 8, Rule input 9 and Veteran Colonies at nought for a seat with no levy card', () => {
    const { state, player } = board(2, 20);
    const ctx = valueContext(state, player);
    for (const id of ['civicReceipts', 'provisioningContracts', 'veteranColonies']) {
      expect(scoreEffects(orderDef(id as OrderId).effects, ctx), id).toBe(0);
    }
  });

  it('prices a grant of citizens at the food that grows them, at the rate of its moment', () => {
    const { state, player } = board(2, 20);
    const ctx = valueContext(state, player);
    const rider = (occasion: string): CardEffect[] => [
      { kind: 'windfallRider', occasion, grant: { citizens: 1 } } as CardEffect,
    ];
    // A soldier retired: this seat holds no army over what it wants and no
    // levy that raises one, so it forecasts no retirement (`retireRate`).
    expect(scoreEffects(rider('disband'), ctx)).toBe(0);
    // Growth is: five growths in each of two towns, over twenty turns. Each
    // firing is the citizen's food in full (bot batch BP4).
    const each = valueOfYields({ food: 1 * growthFood(6) }, ctx);
    expect(scoreEffects(rider('growth'), ctx)).toBe(each * (10 / 20));
  });
});

// --- the commissions -----------------------------------------------------------

describe('Expansionist commission prices', () => {
  const liveRows = ['commissionBreakTheSod', 'commissionBreadAndWater', 'commissionTheReclaimedLands', 'theDomesdaySurvey'];
  const retiredRows = ['theCommonRoad', 'theReturnLeg', 'theFactorsHouses'];

  it('prices each institution as its effect', () => {
    const { state, player, cities } = board(2, 20);
    const hexes = ring(state, cities[0]!);
    work(state, cities[0]!, hexes.slice(0, 3), 'farm', 5);
    const orchards = ring(state, cities[1]!).slice(0, 2);
    for (const tile of orchards) tile.feature = 'forest';
    work(state, cities[1]!, orchards, 'wildOrchard', 5);
    cities[0]!.buildings.push('aqueduct');
    bumpRevision(state);
    const ctx: ValueContext = valueContext(state, player);
    for (const id of [...retiredRows, ...liveRows]) {
      const priced = explainCommission(id as OrderId, ctx);
      expect(priced, id).not.toBeNull();
      const terms = priced!.terms[0]!.parts!.filter(entry => entry.label.startsWith('for the rest of the game: '));
      const effects = orderDef(id as OrderId).commission!.reward.flatMap(reward => reward.lasting ?? []);
      expect(terms, id).toHaveLength(effects.length);
      for (const [index, effect] of effects.entries()) {
        const term = terms[index]!;
        expect(term.label, id).toBe(`for the rest of the game: ${effect.kind}`);
        expect(term.value, id).toBeGreaterThan(0);
        const board = scoreEffects([effect], ctx);
        if (board !== 0) expect(term.value, `${id} ${effect.kind}`).toBe(board);
      }
    }
  });
});

// --- what a town holds ---------------------------------------------------------

describe('a town that holds the Aqueduct through Rule input 3 (E13)', () => {
  it('gains nothing from building a real one', () => {
    const { state, player, cities } = board(2, 20);
    surplusTowns(state, cities);
    writeEstablishedPost(state, cities[1]!, 0);
    bumpRevision(state);
    const joined = cities[1]!;
    const before = explainBuildingRow('aqueduct', valueContext(state, player), joined);
    expect(before.total).toBeGreaterThan(0);
    slot(state, player, 'travellersLetters');
    expect(townHoldsBuilding(state, joined, 'aqueduct')).toBe(true);
    const ctx = valueContext(state, player);
    const after = explainBuildingRow('aqueduct', ctx, joined);
    expect(after.total).toBe(0);
    expect(after.terms[0]!.label).toMatch(/already holds the Aqueduct/);
    // The capital is a connected town (the ruling of 2026-12-19), so it holds
    // one too and gains nothing from building its own.
    expect(townHoldsBuilding(state, cities[0]!, 'aqueduct')).toBe(true);
    expect(explainBuildingRow('aqueduct', ctx, cities[0]!).total).toBe(0);
    // The card is priced the same seated, so the bot does not bench it.
    expect(scoreEffects([effectOf('travellersLetters')], ctx)).toBe(
      explainBuildingRow('aqueduct', ctx, undefined).total * 2,
    );
    expect(buildingDef('aqueduct').publicWork).toBe(true);
  });
});

describe('the land’s Doctrines (batch DT12)', () => {
  it('prices The Georgics’ factor by the age lines it brings forward, off each work’s real age', () => {
    const { state, player, cities } = board(1, 40);
    const hexes = ring(state, cities[0]!);
    work(state, cities[0]!, hexes.slice(0, 2), 'farm', 12);
    work(state, cities[0]!, hexes.slice(2, 3), 'farm', 5);
    const factor: CardEffect[] = [{ kind: 'workAge', factor: 2 }];
    // No card reads a work's age: the knob, for the 12 + 12 + 5 turns it adds.
    const knob = EXPANSIONIST.workAge * 29;
    expect(scoreEffects(factor, valueContext(state, player))).toBe(knob);
    // Dark Earth pays +2 food on a farm of twenty turns. Doubled, the two farms of
    // twelve pay and the farm of five does not.
    slot(state, player, 'darkEarth');
    const ctx = valueContext(state, player);
    expect(scoreEffects(factor, ctx)).toBe(2 * valueOfYields({ food: 2 }, ctx) + knob);
  });

  it('reads nothing for a factor the seat already holds, and nothing for an empty row', () => {
    const { state, player, cities } = board(1, 40);
    work(state, cities[0]!, ring(state, cities[0]!).slice(0, 2), 'farm', 12);
    expect(scoreEffects([{ kind: 'workAge' }], valueContext(state, player))).toBe(0);
    // The Georgics held the factor before the Expansionist build of 2026-12-18,
    // so the row is lent it for this test.
    const restore = lendDoctrineEffects('theGeorgics' as DoctrineId, [{ kind: 'workAge', factor: 2 }]);
    try {
      player.statecraft.doctrines.push('theGeorgics');
      bumpRevision(state);
      expect(scoreEffects([{ kind: 'workAge', factor: 2 }], valueContext(state, player))).toBe(0);
    } finally {
      restore();
    }
  });

  it('prices The Wildwood Compact’s free works at the seat’s tended-work rate, leaving Rule input 1’ fields out', () => {
    const { state, player, cities } = board(1, 40);
    const free: CardEffect[] = [{ kind: 'rule', rule: 'tendedWorksFree' }];
    const hexes = ring(state, cities[0]!);
    work(state, cities[0]!, hexes.slice(0, 2), 'farm', 5);
    slot(state, player, 'commerceOpenMarket');
    // A farm that counts as tended for the cards still costs its charge.
    expect(scoreEffects(free, valueContext(state, player))).toBe(0);
    for (const tile of hexes.slice(2, 4)) tile.feature = 'forest';
    work(state, cities[0]!, hexes.slice(2, 4), 'forestGarden', 5);
    const ctx = valueContext(state, player);
    const charge = explainLump({ production: EXPANSIONIST.tendedCharge }, ctx).total;
    expect(charge).toBeGreaterThan(0);
    expect(scoreEffects(free, ctx)).toBe((2 / 40) * charge);
  });

  it('prices The Planted Towns’ drawback as a citizen a settler, at the founding rate', () => {
    const { state, player } = board(2, 40);
    const cost: CardEffect[] = [{ kind: 'rule', rule: 'trainedSettlerCostsCitizen' }];
    const ctx = valueContext(state, player);
    // The citizen's food in full, as the founding rider prices one (bot batch BP4).
    const citizen = valueOfYields({ food: growthFood(6) }, ctx);
    expect(citizen).toBeGreaterThan(0);
    expect(scoreEffects(cost, ctx)).toBeCloseTo(-(2 / 40) * citizen, 8);
  });

  it('counts what a seat loses when a hex line on unimproved land stops paying on tended land', () => {
    const { state, player, cities } = board(1, 40);
    const arcadia: CardEffect[] = [{ kind: 'rule', rule: 'tendedCountsImproved' }];
    const hexes = ring(state, cities[0]!);
    hexes[0]!.feature = 'forest';
    work(state, cities[0]!, hexes.slice(0, 1), 'forestGarden', 5);
    // Rule input 13 pays +2 culture on unimproved land, so Arcadia takes it off the
    // one tended hex this town works.
    slot(state, player, 'thePlantersCharter');
    const ctx = valueContext(state, player);
    expect(scoreEffects(arcadia, ctx)).toBe(-valueOfYields({ culture: 2 }, ctx));
  });
});

describe('town counts on a hex, and the census (batch DT13)', () => {
  const rowOf = (id: string, index = 0): CardEffect => doctrineDef(id as DoctrineId).effects[index]!;
  const HYDRAULIC = rowOf('theHydraulicEmpire');
  // The Builder Kings' Manufactory line from before the Expansionist build of
  // 2026-12-18, which gave the row a new rule. The shape is still priced here.
  const BUILDER_LINE: CardEffect = {
    kind: 'pays',
    where: 'hex',
    basis: 'count',
    count: 'wonders',
    within: 'city',
    on: { test: 'improvement', improvement: 'manufactory' },
    production: 2,
  };

  /** The town works these wet hexes and nothing else. */
  function workWet(state: GameState, city: City, hexes: Tile[]): void {
    for (const tile of hexes) tile.freshwater = true;
    const laid = WORKED.get(city) ?? [];
    laid.push(...hexes.map((tile) => ({ col: tile.col, row: tile.row })));
    WORKED.set(city, laid);
    city.workedTiles = [...laid];
    bumpRevision(state);
  }

  it('prices a hex line counted by its town hex by hex, each town counting its own', () => {
    const { state, player, cities } = board(2, 40);
    workWet(state, cities[0]!, ring(state, cities[0]!).slice(0, 2));
    workWet(state, cities[1]!, ring(state, cities[1]!).slice(0, 3));
    addBuilding(state, cities[0]!, 'granary');
    addBuilding(state, cities[0]!, 'aqueduct');
    addBuilding(state, cities[1]!, 'granary');
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const helping = valueOfYields({ food: 1, production: 1 }, ctx);
    expect(helping).toBeGreaterThan(0);
    // Two hexes at two public works, and three hexes at one.
    expect(scoreEffects([HYDRAULIC], ctx)).toBe((2 * 2 + 3 * 1) * helping);
  });

  it('reads nothing for a town with no public work, and never the stand-in', () => {
    const { state, player, cities } = board(1, 40);
    workWet(state, cities[0]!, ring(state, cities[0]!).slice(0, 2));
    const ctx = valueContext(state, player);
    expect(scoreEffects([HYDRAULIC], ctx)).toBe(0);
  });

  it('prices The Builder Kings’ line off the Manufactories a town with wonders works', () => {
    const { state, player, cities } = board(2, 40);
    work(state, cities[0]!, ring(state, cities[0]!).slice(0, 1), 'manufactory', 5);
    work(state, cities[1]!, ring(state, cities[1]!).slice(0, 1), 'manufactory', 5);
    addBuilding(state, cities[0]!, 'pyramids');
    addBuilding(state, cities[0]!, 'stonehenge');
    bumpRevision(state);
    const ctx = valueContext(state, player);
    // The second town works a Manufactory and holds no wonder.
    expect(scoreEffects([BUILDER_LINE], ctx)).toBe(2 * valueOfYields({ production: 2 }, ctx));
  });

  it('prices The Censors’ citizen once for each town, at the calendar’s rate', () => {
    const { state, player } = board(3, 40);
    const rider = rowOf('theCensors');
    const ctx = valueContext(state, player);
    // Each firing in full, times the calendar's rate (bot batch BP4).
    const citizen = valueOfYields({ food: growthFood(6) }, ctx);
    const rate = 2 / (RULES.census.min + RULES.census.max);
    expect(scoreEffects([rider], ctx)).toBeCloseTo(rate * citizen * 3, 8);
  });

  it('prices The Censors’ happiness at the offer off the censuses still to come', () => {
    const { state, player } = board(2, 40);
    const line = rowOf('theCensors', 1);
    const ctx = valueContext(state, player);
    // No census led, so nothing has been banked yet. The figure is the calendar's
    // censuses over the horizon, an even share of two seats, in two towns.
    const censuses =
      (2 / (RULES.census.min + RULES.census.max)) * planAt(state.turn);
    const happiness = meterWeight(ctx, 'happiness');
    expect(scoreEffects([line], ctx)).toBeCloseTo(censuses * (1 / 2) * 2 * happiness, 8);
  });

  it('adds what a seat has led since it took the Doctrine, in each town', () => {
    const { state, player } = board(2, 40);
    const line = rowOf('theCensors', 1);
    player.statecraft.doctrines.push('theCensors');
    player.statecraft.doctrineTurns = { theCensors: 30 };
    const record = (turn: number, leaderId: number | null) =>
      ({ turn, stat: 'cities', rows: [], leaderId, taker: 'hipparchus' }) as never;
    state.census.taken.push(record(20, 0), record(32, 0), record(35, 1));
    bumpRevision(state);
    const ctx = valueContext(state, player);
    // One census counts, the one led on turn 32, and it pays in both towns. Two of
    // the three were led by this seat, so its share is three of five.
    const censuses =
      (2 / (RULES.census.min + RULES.census.max)) * planAt(state.turn);
    const happiness = meterWeight(ctx, 'happiness');
    expect(scoreEffects([line], ctx)).toBeCloseTo((2 + censuses * (3 / 5) * 2) * happiness, 8);
  });
});


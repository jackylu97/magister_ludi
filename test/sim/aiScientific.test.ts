import { SPAN, planAt } from './planTurnsHelpers';
import { useFixtures } from './aiScientificFixtures';
useFixtures();
/**
 * **Scientific batch S13: bot pricing** (`docs/plans/scientific-build-triage.md`,
 * the S13 section).
 *
 * Before this batch a technology charter scored nothing, the bot priced a
 * technology at its column alone, and the Scientific shapes of batches S0 to S9
 * met a zero or the general stand-in. This file pins the three things S13 adds:
 *
 *   · **a charter's price**: what knowing its technology gives (its traits as
 *     strength lines, its buildings, its work rows, its own effects),
 *     discounted for the research turns at the folded price;
 *   · **the folded price in research**: the chains, the plan's landings and
 *     the cheapest fallback read `foldTechCost(explainTechCost(...))`, so a
 *     drafted charter technology carries its premium;
 *   · **a price for each new Scientific shape**, read off the board where the
 *     board can say it and off one knob in `score.scientific` where it cannot.
 *
 * Every figure is computed here off the sheet or off the context the arm read,
 * the discipline of `aiAppraisal.test.ts` and `aiCommissions.test.ts`.
 */

import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { withAiTuning } from '../../src/ai/aiConfig';
import { researchRoad, techChain } from '../../src/ai/chain';
import { foldTerms } from '../../src/ai/decision';
import { reachableTechs } from '../../src/ai/plan';
import {
  type ValueContext,
  explainBuildingRow,
  explainCardEffects,
  explainCharter,
  explainCharterKnowledge,
  explainCommission,
  explainCounted,
  explainEffects,
  explainTechTraits,
  explainTechWorks,
  scoreEffects,
  workPlacementTerms,
  techCostFor,
  researchPathForecast,
} from '../../src/ai/value';
import { explainLump } from '../../src/ai/gifts';
import {
  bagOfTileYield,
  buildTurns,
  delayDiscount,
  meterWeight,
  explainYields,
  valueOfYields,
  voiceWeight,
} from '../../src/ai/prices';
import aiJson from '../../data/ai.json';

import { buildingDef, isWonder } from '../../src/sim/buildingData';
import { buildingProductionCost, channelSurplus, foundCityAt, ownedTiles, refreshCityDerived } from '../../src/sim/cities';
import { FAMILIES, greatPersonDef } from '../../src/sim/greatPeopleData';
import { leaderAbilityDef } from '../../src/sim/leaderData';
import { IMPROVEMENT_IDS, type ImprovementId, improvementDef, workForFamily } from '../../src/sim/improvementData';
import { improvementGroundError, improvementYieldDelta } from '../../src/sim/improvements';
import { type GameMap, type Tile, createMap, getTileAt, tileNeighbors } from '../../src/sim/map';
import { renownPerTurn, renownThreshold } from '../../src/sim/renown';
import { RULES } from '../../src/sim/rulesData';
import {
  type City,
  type GameState,
  type Player,
  bumpRevision,
  createUnit,
  playerById,
} from '../../src/sim/state';
import {
  ORDER_IDS,
  type CardEffect,
  type CardPaysEffect,
  type DoctrineId,
  type OrderId,
  doctrineDef,
  orderDef,
} from '../../src/sim/statecraftData';
import { explainTechCost, foldTechCost, researchExpansion } from '../../src/sim/tech';
import { TECH_IDS, type TechId, techDef } from '../../src/sim/techData';
import { recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { cityContext } from '../../src/sim/yields/hex';
import { tileContextField } from '../../src/ai/ground';
import { readCity } from '../../src/sim/readings';
import { foldCity } from '../../src/sim/yields/town';
import { newGame } from './newGameHelpers';
import { lendDoctrineEffects } from './statecraftHelpers';

const COMMISSION = aiJson.score.commission;
const SCIENTIFIC = aiJson.score.scientific;

// --- the bench ---------------------------------------------------------------

/** A blank board with two seats and nothing on it: `aiCommissions`' bench. */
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

/** Seat 1 is met, and knows these technologies. */
function meet(state: GameState, player: Player, techs: string[]): void {
  const rival = seat(state, 1);
  player.metSeats = [1];
  rival.metSeats = [0];
  rival.techsResearched = techs as TechId[];
  bumpRevision(state);
}

/** The folded price of a road, written out off the simulation's own fold. */
function foldedRoad(state: GameState, player: Player, tech: TechId): number {
  let beakers = 0;
  for (const step of researchExpansion(state, player.id, tech)) {
    beakers += foldTechCost(explainTechCost(state, player, step));
  }
  return beakers;
}

/** The forecast rate of a counted occasion, written out off the sheet. */
function smoothed(record: number, forecastOverHorizon: number, turn: number): number {
  const fallback = (forecastOverHorizon * COMMISSION.priorShare) / SPAN;
  return (record + fallback * COMMISSION.priorTurns) / (turn + COMMISSION.priorTurns);
}

/** The same sheet with one Scientific knob set. */
function tuned(knob: keyof typeof SCIENTIFIC, value: unknown): Parameters<typeof withAiTuning>[0] {
  return { score: { scientific: { [knob]: value } } } as Parameters<typeof withAiTuning>[0];
}

/** A strength line's price, before any share: points × military × threat. */
function strength(ctx: ValueContext, points: number): number {
  return points * ctx.ai.weights.military * (1 + ctx.threat);
}

const LIVE_CHARTERS = ORDER_IDS.filter((id) => {
  const def = orderDef(id);
  return def.charter?.unlocks.tech !== undefined && def.retired !== true && def.deferred === undefined;
});

// --- a charter's price ---------------------------------------------------------

describe('a technology charter is priced as what knowing its technology gives (S13)', () => {
  it('prices every live charter, on top of the row’s own walk', () => {
    const { state, player } = board(3);
    const ctx = valueContext(state, player);
    // Includes every live technology charter in the Scientific and shared pools.
    expect(LIVE_CHARTERS).toHaveLength(18);
    for (const id of LIVE_CHARTERS) {
      const priced = explainCharter(id, ctx)!;
      expect(priced, id).not.toBeNull();
      expect(foldTerms(priced.terms), id).toBe(priced.total);
      expect(Number.isFinite(priced.total), id).toBe(true);
      const def = orderDef(id);
      const card = explainCardEffects(id, def.effects, ctx);
      expect(card.total, id).toBe(explainEffects(def.effects, ctx, id).total + priced.total);
    }
    // A row that opens no technology is no charter.
    expect(explainCharter('scientificTheAlmanac' as OrderId, ctx)).toBeNull();
  });

  it('discounts what knowing it gives by the research turns, at the folded price', () => {
    const { state, player } = board(2);
    const ctx = valueContext(state, player);
    const id = 'theBronzeFoundersCharter' as OrderId;
    const tech = 'casting' as TechId;
    const priced = explainCharter(id, ctx)!;
    // The wait reads Casting's discounted charter price.
    expect(techCostFor(ctx, tech)).toBe(Math.floor(techDef(tech).cost / 2));
    const beakers = foldedRoad(state, player, tech);
    expect(priced.terms[0]!.value).toBe(explainCharterKnowledge(tech, ctx).total);
    expect(priced.terms[1]!.op).toBe('mul');
    expect(priced.terms[1]!.value).toBe(delayDiscount(beakers / Math.max(1, ctx.scienceRate), ctx));
    expect(priced.total).toBeGreaterThan(0);
  });

  it('is worth nothing once its technology is opened or known', () => {
    const { state, player } = board(1);
    const id = 'theBronzeFoundersCharter' as OrderId;
    expect(explainCharter(id, valueContext(state, player))!.total).toBeGreaterThan(0);
    player.charteredTechs.push('casting' as TechId);
    bumpRevision(state);
    expect(explainCharter(id, valueContext(state, player))!.total).toBe(0);
  });

  it('prices a trait as its lines, at the share of the army on its line', () => {
    const { state, player, cities } = board(1);
    const tech = 'casting' as TechId;
    const traits = techDef(tech).traits!;
    const lines = (ctx: ValueContext, index: number): number =>
      explainEffects(traits[index]!.effects, ctx).total;
    // No army at all: each line is assumed to make up the knob's share.
    const bare = valueContext(state, player);
    const none = explainTechTraits(tech, bare);
    expect(none.terms[0]!.value).toBe(lines(bare, 0) * SCIENTIFIC.traitLine);
    expect(none.terms[1]!.value).toBe(lines(bare, 1) * SCIENTIFIC.traitLine);
    // Two spearmen and nothing else: the Hoplite reaches the whole army.
    createUnit(state, 0, 'spearman', cities[0]!.col + 1, cities[0]!.row);
    createUnit(state, 0, 'spearman', cities[0]!.col - 1, cities[0]!.row);
    bumpRevision(state);
    const armed = valueContext(state, player);
    const held = explainTechTraits(tech, armed);
    expect(held.terms[0]!.value).toBe(lines(armed, 0) * 1);
    expect(held.terms[1]!.value).toBe(lines(armed, 1) * SCIENTIFIC.traitLine);
    // The knob is the floor, and the panel moves it.
    const wider = withAiTuning(tuned('traitLine', SCIENTIFIC.traitLine * 2), () => {
      const ctx = valueContext(state, player);
      return explainTechTraits(tech, ctx).terms[1]!.value / lines(ctx, 1);
    });
    expect(wider).toBe(SCIENTIFIC.traitLine * 2);
  });

  it('prices a great house as one copy, and an ordinary shelf in every town', () => {
    const { state, player } = board(3);
    const ctx = valueContext(state, player);
    /** `scoreUnlockedBuilding`'s arithmetic, written out, for so many copies. */
    const shelf = (id: 'mouseion' | 'specularium', copies: number): number => {
      const def = buildingDef(id);
      const bag: Record<string, number> = {};
      for (const voice of ['food', 'production', 'gold', 'science', 'culture', 'faith']) {
        bag[voice] = (def as unknown as Record<string, number | undefined>)[voice] ?? 0;
      }
      const each = valueOfYields(bag, ctx) + explainBuildingRow(id, ctx).total;
      if (each <= 0) return 0;
      const turns = buildTurns(buildingProductionCost(id, state, player.id), ctx);
      return each * copies * delayDiscount(turns, ctx);
    };
    const knowing = (tech: TechId, label: string): number =>
      explainCharterKnowledge(tech, ctx).terms.find((term) => term.label.startsWith(label))!.value;
    expect(buildingDef('mouseion').oncePerEmpire).toBe(true);
    expect(knowing('cataloguing' as TechId, 'the Mouseion')).toBe(shelf('mouseion', 1));
    expect(knowing('optics' as TechId, 'the Glasshouse')).toBe(shelf('specularium', 3));
    expect(knowing('optics' as TechId, 'the Glasshouse')).toBeGreaterThan(0);
  });

  it('raises the Archive charter price as the seat holds more charters', () => {
    const { state, player } = board(2);
    const worth = () => explainCharter('theArchivistsCharter', {
      ...valueContext(state, player), scienceRate: 500, medianProduction: 100,
    })!.total;
    const before = worth();
    player.statecraft.orders.push('theHerbalistsCharter', 'theGlassmakersCharter');
    bumpRevision(state);
    expect(worth()).toBeGreaterThan(before);
  });

  it('prices the Night Watch through its rite when Astronomy is still a draft choice', () => {
    const { state, player, cities } = board(1);
    const worth = () => explainCharterKnowledge('astronomy', valueContext(state, player));
    const initial = worth();
    expect(initial.terms.some(term => term.label.includes('Night Watch'))).toBe(true);
    expect(initial.total).toBeGreaterThan(0);
    cities[0]!.population += 4;
    bumpRevision(state);
    expect(worth().total).toBeGreaterThan(initial.total);
  });

  it('lists every ordinary worker improvement once in the default plan', () => {
    // A retired row (the Floating Gardens, 2026-11-27) is in no plan.
    const workerWorks = IMPROVEMENT_IDS.filter(id => {
      const row = improvementDef(id);
      return row.greatPerson === undefined && row.tended !== true && row.retired !== true;
    });
    expect([...aiJson.workers.improvements].sort()).toEqual([...workerWorks].sort());
  });

  it('values direct charters on eligible sites until the seat holds the charter', () => {
    const { state, player } = board(1);
    const price = (id: OrderId) => explainCharter(id, valueContext(state, player))!.total;
    expect(price('theMegaliths')).toBeGreaterThan(0);
    expect(price('theCliffMonasteries')).toBe(0);
    at(state.map, 3, 3).terrain = 'mountain';
    at(state.map, 3, 4).mountainsBeside = 1;
    bumpRevision(state);
    expect(price('theCliffMonasteries')).toBeGreaterThan(0);
    player.statecraft.orders.push('theMegaliths', 'theCliffMonasteries');
    bumpRevision(state);
    expect(price('theMegaliths')).toBe(0);
    expect(price('theCliffMonasteries')).toBe(0);
  });

  it('prices the Paradise Garden’s happiness when a town owns the site, even when no citizen works it', () => {
    const { state, player, cities } = board(1);
    const ctx = valueContext(state, player);
    const city = cities[0]!;
    const owned = ownedTiles(state, city).find(tile => tile.col !== city.col)!;
    city.workedTiles = [];
    const ground = tileContextField(state, player.id);
    const gain = (tile: Tile) => workPlacementTerms(ctx, tile, 'paradiseGarden', ground)
      .find(term => term.label.includes('happiness'))?.value ?? 0;
    expect(gain(owned)).toBe(meterWeight(ctx, 'happiness'));
    expect(gain(at(state.map, 20, 8))).toBe(0);
    owned.improvement = 'paradiseGarden';
    const loss = workPlacementTerms(ctx, owned, 'farm', ground).find(term => term.label.includes('happiness'));
    expect(loss?.value).toBe(-meterWeight(ctx, 'happiness'));
  });

  it('uses a custom worker roster when pricing a charter or a technology', () => {
    const { state, player, cities } = board(1);
    const tile = ownedTiles(state, cities[0]!).find(tile => tile.col !== cities[0]!.col)!;
    tile.improvement = 'mine';
    bumpRevision(state);
    const ctx = valueContext(state, player);
    expect(explainTechWorks('smelting', ctx).total).toBeGreaterThan(0);
    const limited = { ...ctx, ai: { ...ctx.ai, workers: { ...ctx.ai.workers, improvements: ['farm'] } } };
    expect(explainCharter('theMegaliths', limited)!.total).toBe(0);
    expect(explainTechWorks('smelting', limited).total).toBe(0);
  });

  it('prices a smelter more highly where it can work beside a mine', () => {
    const { state, player, cities } = board(1);
    const worth = () => explainTechWorks('smelting', valueContext(state, player)).total;
    const bare = worth();
    const tile = ownedTiles(state, cities[0]!).find(tile => tile.col !== cities[0]!.col)!;
    tile.improvement = 'mine';
    bumpRevision(state);
    expect(worth()).toBeGreaterThan(bare);
  });

  it('prices the works the towns would lay, where the ground allows them', () => {
    const { state, player } = board(2);
    const ctx = valueContext(state, player);
    expect(explainTechWorks('surveying', ctx).total).toBe(0);
    for (const city of state.cities) at(state.map, city.col, city.row - 1).hills = true;
    bumpRevision(state);
    const qanat = explainTechWorks('surveying', valueContext(state, player));
    expect(qanat.terms).toHaveLength(1);
    expect(qanat.total).toBeGreaterThan(0);
    const more = withAiTuning(tuned('worksPerTown', 2), () =>
      explainTechWorks('surveying', valueContext(state, player)).total);
    expect(more).toBe(qanat.total);
    // The Physic Garden needs fresh water, and this dry bench has none: no
    // garden, and Herbals' happiness for each garden counts nothing.
    const herbals = 'herbals' as TechId;
    expect(explainTechWorks(herbals, ctx).total).toBe(0);
    const dry = explainCharterKnowledge(herbals, ctx).total;
    expect(dry).toBe(0);
    // Water one hex of each town: a garden a town, its science, and the
    // happiness Herbals pays for each garden.
    for (const city of state.cities) {
      const tile = ownedTiles(state, city).find(hex => !hex.hills && (hex.col !== city.col || hex.row !== city.row))!;
      tile.freshwater = true;
    }
    bumpRevision(state);
    const wet = valueContext(state, player);
    const garden = explainTechWorks(herbals, wet);
    const science = explainYields({ science: 2 }, wet).total;
    expect(garden.total).toBe(science * 2);
    const knowledge = explainCharterKnowledge(herbals, wet);
    const rules = knowledge.terms.find((term) => term.label.startsWith('the rules'))!;
    // Two gardens counted, at what one helping pays: two happiness.
    expect(rules.value).toBe(2 * (2 * wet.prices.happiness));
  });
});

// --- research at the folded price ---------------------------------------------

describe('research reads the folded price (S13)', () => {
  it('credits research progress only to its own technology and carries overflow forward', () => {
    const { state, player } = board(1);
    const road: TechId[] = ['earthenware', 'letters'];
    player.researching = road[0]!;
    const initial = valueContext(state, player);
    const first = techCostFor(initial, road[0]!);
    const second = techCostFor(initial, road[1]!);
    player.sciencePool = first + second / 2;
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const forecast = researchPathForecast(ctx, road);
    expect(forecast.landings.get(road[0]!)).toBe(0);
    expect(forecast.beakers).toBe(second / 2);
    expect(forecast.delay).toBe(second / 2 / Math.max(1, ctx.scienceRate));
    expect(researchPathForecast(ctx, [road[1]!]).beakers).toBe(second);
  });

  it('keeps later saved progress from moving a prerequisite earlier', () => {
    const { state, player } = board(1);
    player.researching = 'earthenware';
    player.sciencePool = 0;
    const initial = valueContext(state, player);
    const first = techCostFor(initial, 'earthenware');
    player.techProgress = { letters: techCostFor(initial, 'letters') + first };
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const forecast = researchPathForecast(ctx, ['earthenware', 'letters']);
    expect(forecast.beakers).toBe(first);
    expect(forecast.landings.get('letters')).toBe(forecast.landings.get('earthenware'));
  });

  it('can fund several technologies from a pool with no current research target', () => {
    const { state, player } = board(1);
    player.researching = null;
    player.sciencePool = 10000;
    bumpRevision(state);
    const forecast = researchPathForecast(valueContext(state, player), ['earthenware', 'letters']);
    expect(forecast.beakers).toBe(0);
    expect([...forecast.landings.values()]).toEqual([0, 0]);
  });

  it('prices a drafted charter technology’s road at its folded cost', () => {
    const { state, player } = board(1);
    player.charteredTechs.push('casting' as TechId);
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const tech = 'casting' as TechId;
    const road = researchRoad(state, player, ctx, tech);
    let column = 0;
    for (const step of road.road) column += Math.floor(techDef(step).cost * (techDef(step).charter ? 0.5 : 1));
    expect(road.beakers).toBe(foldedRoad(state, player, tech));
    // The road sums ordinary prices and the discounted charter price.
    expect(road.beakers).toBe(column);
    // The plan's landing reads the same price.
    const landing = reachableTechs(ctx).get(tech)!;
    expect(landing).toBe(Math.max(0, road.beakers - player.sciencePool) / Math.max(1, ctx.scienceRate));
  });

  it('never lands a charter technology this seat has not drafted', () => {
    const { state, player } = board(1);
    expect(reachableTechs(valueContext(state, player)).has('casting' as TechId)).toBe(false);
    player.charteredTechs.push('casting' as TechId);
    bumpRevision(state);
    expect(reachableTechs(valueContext(state, player)).has('casting' as TechId)).toBe(true);
  });

  it('prices a drafted charter technology’s traits in its chain', () => {
    const { state, player } = board(1);
    player.charteredTechs.push('casting' as TechId);
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const chain = techChain(state, player, ctx, 'casting' as TechId);
    const gifts = chain.terms[0]!.parts!;
    // Since bot batch BP7 a charter node is read as the draft reads its charter
    // (`explainCharterKnowledge`), and the traits are one term of that reading.
    const known = gifts.find((term) => term.label.startsWith('what knowing it gives'));
    expect(known).toBeDefined();
    // The reading waits for its node like every other gift of the road.
    expect(known!.parts![0]!.value).toBe(explainCharterKnowledge('casting' as TechId, ctx).total);
    const traits = explainCharterKnowledge('casting' as TechId, ctx).terms.find((term) =>
      term.label.startsWith('the traits'),
    );
    expect(traits?.value).toBe(explainTechTraits('casting' as TechId, ctx).total);
    expect(known!.value).toBeGreaterThan(0);
  });
});

// --- the Scientific commissions -------------------------------------------------

describe('a Scientific commission is forecast from the research itself (S13)', () => {
  /** The wait half: the discount the price is multiplied by. */
  function waitOf(id: OrderId, ctx: ValueContext): number {
    const term = explainCommission(id, ctx)!.terms[1]!;
    expect(term.op).toBe('mul');
    return term.value;
  }

  it('waits for the nearest charter technology opened, for The Royal Charter Commission', () => {
    const { state, player } = board(1);
    player.charteredTechs.push('casting' as TechId, 'herbals' as TechId);
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const id = 'theRoyalCharterCommission' as OrderId;
    const beakers = Math.min(
      foldedRoad(state, player, 'casting' as TechId),
      foldedRoad(state, player, 'herbals' as TechId),
    );
    const turns = Math.min(planAt(state.turn), Math.max(1, Math.ceil(beakers / Math.max(1, ctx.scienceRate))));
    expect(waitOf(id, ctx)).toBe(delayDiscount(turns, ctx));
  });

  it('keeps the rate reading for The Royal Charter Commission with no charter opened', () => {
    const { state, player } = board(1, 20);
    const ctx = valueContext(state, player);
    const rate = smoothed(0, aiJson.score.tallyForecast.charterTechCompleted, 20);
    const turns = Math.min(planAt(state.turn), Math.ceil(1 / rate));
    expect(waitOf('theRoyalCharterCommission' as OrderId, ctx)).toBe(delayDiscount(turns, ctx));
  });

  it('waits for Alchemy at its folded price, for Rule input 1', () => {
    const { state, player } = board(1);
    const ctx = valueContext(state, player);
    const beakers = foldedRoad(state, player, 'alchemy' as TechId);
    const turns = Math.min(planAt(state.turn), Math.max(1, Math.ceil(beakers / Math.max(1, ctx.scienceRate))));
    expect(waitOf('commerceOpenMarket' as OrderId, ctx)).toBe(delayDiscount(turns, ctx));
  });
});

// --- the Scientific stand-ins ------------------------------------------------------

describe('a price for each Scientific shape of S0 to S9 (S13)', () => {
  it('prices Rule input 2 by the beakers it saves, and Rule input 3 at nothing (DS9)', () => {
    const { state, player } = board(1, 20);
    player.charteredTechs.push('casting' as TechId);
    bumpRevision(state);
    const ctx = valueContext(state, player);
    // One charter opened, and the forecast expects no more than that.
    const folded = techCostFor(ctx, 'casting' as TechId);
    const book = orderDef('commerceSaltTithes' as OrderId).effects;
    const office = orderDef('travellersLetters' as OrderId).effects;
    expect(scoreEffects(book, ctx)).toBe(explainLump({ science: 0.15 * folded }, ctx).total);
    expect(scoreEffects(book, ctx)).toBeGreaterThan(0);
    // Batch DS9 removed the charter premium, so the rule that took it away
    // saves nothing.
    expect(scoreEffects(office, ctx)).toBe(0);
  });

  it('prices The Almanac as its Library line alone, with no cost rule left (DS6)', () => {
    // Batch R1 made the Library discount a cost rule (`buildingCost`). Batch
    // DS6 removed that half of the card, and the rule with it: the card is
    // its production in each town with a Library (+3 since the ruling of
    // 2026-12-03), a finite price.
    const { state, player } = board(2, 20);
    const effects = orderDef('scientificTheAlmanac' as OrderId).effects;
    expect(effects).toEqual([
      { kind: 'pays', where: 'city', scope: { test: 'hasBuilding', building: 'library' }, production: 3 },
    ]);
    expect(Number.isFinite(scoreEffects(effects, valueContext(state, player)))).toBe(true);
  });

  it('prices The Translation Movement by the missing technologies in earlier ages', () => {
    const { state, player } = board(1, 20);
    const effects = orderDef('theTranslationMovement').effects;
    expect(scoreEffects(effects, valueContext(state, player))).toBe(0);
    player.techsResearched = TECH_IDS.filter(tech => tech !== 'mining' && tech !== 'earthenware');
    player.sciencePool = 500;
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const missing = techCostFor(ctx, 'mining') + techCostFor(ctx, 'earthenware');
    expect(scoreEffects(effects, ctx)).toBeCloseTo(explainLump({ science: missing / 3 }, ctx).total);
  });

  it('prices Rule input 4 by the renown each great person costs less', () => {
    const { state, player, cities } = board(1, 20);
    const effects = orderDef('thePathfindersCompany' as OrderId).effects;
    expect(scoreEffects(effects, valueContext(state, player))).toBe(0);
    cities[0]!.buildings.push('library');
    player.greatPeopleRecruited = 2;
    player.greatPeopleByFamily = { scholar: 2 };
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const curve = RULES.renown;
    const price = (at: number): number => Math.floor(curve.base + curve.linear * at + at ** curve.exponent);
    // Two scholars at half a step each: one step fewer.
    const saved = price(2) - price(1);
    const pace = renownPerTurn(state, 0) / renownThreshold(state, player);
    expect(pace).toBeGreaterThan(0);
    expect(scoreEffects(effects, ctx)).toBe(saved * pace * ctx.ai.weights.renown);
  });

  describe('The Two Capitals (batch DT17)', () => {
    const SECOND_RULE: CardEffect[] = [{ kind: 'rule', rule: 'secondCapital' } as CardEffect];

    /** Puts these Orders in seat 0's chairs. */
    function seatOrders(state: GameState, player: Player, ids: readonly string[]): void {
      for (const id of ids) {
        player.statecraft.orders.push(id as OrderId);
        player.statecraft.slots.push({ card: id as OrderId, sealedUntil: state.turn });
      }
      bumpRevision(state);
    }

    /** What one Order's rows are worth to this seat now. */
    function orderWorth(state: GameState, player: Player, id: string): number {
      return scoreEffects(orderDef(id as OrderId).effects, valueContext(state, player), id as OrderId);
    }

    it('reads nothing for a seat with one town', () => {
      const { state, player } = board(1, 60);
      seatOrders(state, player, ['theSumOfKnowledge']);
      expect(scoreEffects(SECOND_RULE, valueContext(state, player))).toBe(0);
    });

    it('reads nothing for a seat with no capital line', () => {
      const { state, player } = board(3, 60);
      expect(scoreEffects(SECOND_RULE, valueContext(state, player))).toBe(0);
    });

    it('reads each capital row once more, for a `where` row and for a scoped row', () => {
      const { state, player } = board(3, 60);
      player.techsResearched = TECH_IDS.slice(0, 2);
      seatOrders(state, player, ['marketDay', 'theMineralTrade']);
      const sum = orderWorth(state, player, 'marketDay');
      const hearth = orderWorth(state, player, 'theMineralTrade');
      expect(sum).toBeGreaterThan(0);
      expect(hearth).toBeGreaterThan(0);
      expect(scoreEffects(SECOND_RULE, valueContext(state, player))).toBeCloseTo(sum + hearth, 8);
    });

    it('prices no capital row outside the Orders, Doctrines and beliefs', () => {
      const { state, player } = board(3, 60);
      // A civic Order with no capital line of its own, so Divine Mandate's count pays.
      const civic = ORDER_IDS.find((id) => {
        const def = orderDef(id);
        return def.type === 'civic' && !def.retired && !JSON.stringify(def.effects).includes('apital');
      })!;
      seatOrders(state, player, [civic]);
      player.statecraft.government = 'divineMandate' as never;
      player.leader = 'nezahualcoyotl' as never;
      player.pantheon.beliefs.push('keeperOfTheHearth' as never);
      player.legacies.push({ id: 'sappho', age: 1 } as never, { id: 'christineDePizan', age: 1 } as never);
      bumpRevision(state);
      expect(scoreEffects(SECOND_RULE, valueContext(state, player))).toBe(0);
      // An Order's line beside them is priced, and they add nothing to it.
      player.techsResearched = TECH_IDS.slice(0, 2);
      seatOrders(state, player, ['marketDay']);
      const sum = orderWorth(state, player, 'marketDay');
      expect(scoreEffects(SECOND_RULE, valueContext(state, player))).toBeCloseTo(sum, 8);
    });

    it('prices a capital belief once more', () => {
      const { state, player } = board(3, 60);
      const none = scoreEffects(SECOND_RULE, valueContext(state, player));
      player.pantheon.beliefs.push('smallAncestorWorship' as never);
      bumpRevision(state);
      expect(scoreEffects(SECOND_RULE, valueContext(state, player))).toBeGreaterThan(none);
    });

    it('prices a row the same with the `trueCapital` scope as without it', () => {
      const { state, player, cities } = board(3, 60);
      cities[0]!.population = 9;
      const civic = ORDER_IDS.find((id) => orderDef(id).type === 'civic' && !orderDef(id).retired)!;
      seatOrders(state, player, [civic]);
      const ctx = valueContext(state, player);
      // The two capital rows Divine Mandate carried until batch G1, written
      // here: the new Divine Mandate pays a share in towns with a wonder, and no
      // other row counts the seated Civic cards in the capital.
      const oldMandate = (to: 'faith' | 'culture'): CardEffect =>
        ({
          kind: 'pays',
          where: 'capital',
          basis: 'count',
          to,
          amount: 1,
          count: 'slottedOrdersOfSlot',
          slot: 'civic',
          scope: { test: 'trueCapital' },
        }) as CardEffect;
      const rows = [
        oldMandate('faith'),
        oldMandate('culture'),
        ...leaderAbilityDef('flowerAndSong').effects,
        ...greatPersonDef('sappho').legacy!.slice(0, 1),
      ] as CardPaysEffect[];
      expect(rows.map((row) => row.scope?.test)).toEqual(['trueCapital', 'trueCapital', 'trueCapital', 'trueCapital']);
      for (const row of rows) {
        const plain: CardEffect =
          row.where === 'capital' ? { ...row, scope: undefined } : { ...row, scope: { test: 'capital' } };
        const price = scoreEffects([row], ctx);
        expect(price).toBeGreaterThan(0);
        expect(price).toBeCloseTo(scoreEffects([plain], ctx), 8);
      }
    });

    it('prices a Doctrine’s capital row the same way as an Order’s', () => {
      const { state, player } = board(3, 60);
      const row: CardEffect[] = [{ kind: 'pays', where: 'city', gold: 2, scope: { test: 'capital' } } as CardEffect];
      const restore = lendDoctrineEffects('thePeripateticSchool' as DoctrineId, row);
      try {
        player.statecraft.doctrines.push('thePeripateticSchool' as DoctrineId);
        bumpRevision(state);
        const ctx = valueContext(state, player);
        expect(scoreEffects(row, ctx)).toBeGreaterThan(0);
        expect(scoreEffects(SECOND_RULE, ctx)).toBeCloseTo(scoreEffects(row, ctx), 8);
      } finally {
        restore();
      }
    });

    it('takes the second town’s share of a row counted by the capital’s citizens', () => {
      const { state, player, cities } = board(3, 60);
      cities[0]!.population = 8;
      cities[1]!.population = 4;
      cities[2]!.population = 2;
      seatOrders(state, player, ['marketDay', 'theRoundCity']);
      const market = orderWorth(state, player, 'marketDay');
      const round = orderWorth(state, player, 'theRoundCity');
      expect(market).toBeGreaterThan(0);
      expect(scoreEffects(SECOND_RULE, valueContext(state, player))).toBeCloseTo((market + round) * (4 / 8), 8);
    });

    it('takes off what a row that skips the capital would pay the second town', () => {
      const { state, player, cities } = board(3, 60);
      const row: CardEffect[] = [{ kind: 'pays', where: 'city', gold: 1, scope: { test: 'notCapital' } } as CardEffect];
      const restore = lendDoctrineEffects('thePeripateticSchool' as DoctrineId, row);
      try {
        player.statecraft.doctrines.push('thePeripateticSchool' as DoctrineId);
        bumpRevision(state);
        const ctx = valueContext(state, player);
        // Two towns are reached, so the second town is half of what the row pays.
        expect(cities).toHaveLength(3);
        expect(scoreEffects(SECOND_RULE, ctx)).toBeCloseTo(-scoreEffects(row, ctx) / 2, 8);
      } finally {
        restore();
      }
    });

    it('prices a capital row at both towns once the seat holds the rule, and the rule the same', () => {
      const { state, player } = board(3, 60);
      player.techsResearched = TECH_IDS.slice(0, 2);
      seatOrders(state, player, ['theSumOfKnowledge']);
      const once = orderWorth(state, player, 'theSumOfKnowledge');
      const before = scoreEffects(SECOND_RULE, valueContext(state, player));
      const restore = lendDoctrineEffects('thePeripateticSchool' as DoctrineId, SECOND_RULE);
      try {
        player.statecraft.doctrines.push('thePeripateticSchool' as DoctrineId);
        bumpRevision(state);
        expect(orderWorth(state, player, 'theSumOfKnowledge')).toBeCloseTo(once * 2, 8);
        expect(scoreEffects(SECOND_RULE, valueContext(state, player))).toBeCloseTo(before, 8);
      } finally {
        restore();
      }
    });

    it('does not count a citizen twice for a seat that holds the rule (Market Day)', () => {
      const { state, player, cities } = board(3, 60);
      cities[0]!.population = 8;
      cities[1]!.population = 4;
      cities[2]!.population = 2;
      seatOrders(state, player, ['marketDay']);
      const before = orderWorth(state, player, 'marketDay');
      const restore = lendDoctrineEffects('thePeripateticSchool' as DoctrineId, SECOND_RULE);
      try {
        player.statecraft.doctrines.push('thePeripateticSchool' as DoctrineId);
        bumpRevision(state);
        // Eight citizens and four: half as much again, and not three times as much.
        expect(orderWorth(state, player, 'marketDay')).toBeCloseTo(before * 1.5, 8);
      } finally {
        restore();
      }
    });

    it('sets the lines the card adds against the growth it costs', () => {
      const { state, player, cities } = board(4, 60);
      for (const city of cities) {
        city.population = 3;
        refreshCityDerived(state, city);
      }
      bumpRevision(state);
      const effects = doctrineDef('theTwoCapitals' as DoctrineId).effects;
      const growth = effects.find((effect) => effect.kind === 'rulePercent')!;
      const ctx = valueContext(state, player);
      // The growth line costs what the growth channel loses in every town but the
      // capital, each at its own surplus (bot batch BP5, fault B6), and no longer
      // a share of the empire's food a turn.
      const surplus = (city: City, percent = 0): number =>
        channelSurplus(state, city, foldCity(state, city, [], null, readCity(state, city)), percent);
      const lost = cities.slice(1).reduce((sum, city) => sum + surplus(city, -25) - surplus(city), 0);
      expect(lost).toBeLessThan(0);
      expect(scoreEffects([growth], ctx, 'theTwoCapitals' as DoctrineId)).toBeCloseTo(lost * voiceWeight(ctx, 'food'), 9);
      const bare = scoreEffects(effects, ctx, 'theTwoCapitals' as DoctrineId);
      expect(bare).toBeLessThan(
        scoreEffects(effects.filter((effect) => effect !== growth), ctx, 'theTwoCapitals' as DoctrineId),
      );
      player.techsResearched = [...player.techsResearched, ...TECH_IDS.slice(0, 40)] as TechId[];
      seatOrders(state, player, ['theSumOfKnowledge']);
      const paid = scoreEffects(effects, valueContext(state, player), 'theTwoCapitals' as DoctrineId);
      expect(paid).toBeGreaterThan(bare);
    });
  });

  describe('The Platonic Academy (batch DT16)', () => {
    const ACADEMY_RULE: CardEffect[] = [{ kind: 'rule', rule: 'everyWorkIsAcademy' } as CardEffect];

    /** What a person's work pays a seat on one hex, at the seat's prices. */
    function pays(state: GameState, player: Player, city: City, work: ImprovementId): number {
      const tile = ownedTiles(state, city).find(
        (hex) => improvementGroundError(state, player.id, hex, 'academy') === null,
      )!;
      const delta = improvementYieldDelta(tile, work, cityContext(state, city));
      return valueOfYields(bagOfTileYield(delta), valueContext(state, player));
    }

    /** The figure the arm should read, written out from the pieces the docblock names. */
    function expected(state: GameState, player: Player, city: City): number {
      const pace = renownPerTurn(state, player.id) / renownThreshold(state, player);
      // One person called and no work standing, so the seat lays no share of its people.
      const share = player.greatPeopleRecruited <= 0 ? 1 / 2 : 0;
      let gain = 0;
      for (const family of FAMILIES) {
        gain += pays(state, player, city, 'academy') - pays(state, player, city, workForFamily(family)!);
      }
      return (pace * share * planAt(state.turn) * (gain / FAMILIES.length)) / 2;
    }

    it('reads nothing for a seat that earns no renown', () => {
      const { state, player } = board(1, 20);
      expect(scoreEffects(ACADEMY_RULE, valueContext(state, player))).toBe(0);
    });

    it('prices what an Academy pays over what each family would have laid', () => {
      const { state, player, cities } = board(1, 20);
      cities[0]!.buildings.push('library');
      bumpRevision(state);
      const figure = expected(state, player, cities[0]!);
      expect(scoreEffects(ACADEMY_RULE, valueContext(state, player))).toBeCloseTo(figure, 8);
    });

    it('reads the seat’s own lines: pay on an Academy raises it, and pay on a Landmark lowers it', () => {
      const score = (rows: readonly CardEffect[]): number => {
        const { state, player, cities } = board(1, 20);
        cities[0]!.buildings.push('library');
        const restore = lendDoctrineEffects('thePeripateticSchool' as DoctrineId, rows);
        try {
          player.statecraft.doctrines.push('thePeripateticSchool' as DoctrineId);
          bumpRevision(state);
          return scoreEffects(ACADEMY_RULE, valueContext(state, player));
        } finally {
          restore();
        }
      };
      const line = (improvement: string): CardEffect[] => [
        { kind: 'pays', where: 'hex', science: 6, on: { test: 'improvement', improvement } } as CardEffect,
      ];
      const plain = score([]);
      expect(score(line('academy'))).toBeGreaterThan(plain);
      expect(score(line('landmark'))).toBeLessThan(plain);
    });
  });

  it('prices Rule input 6 by the technology riders seated', () => {
    const { state, player } = board(1, 20);
    const effects = orderDef('landSpeculation' as OrderId).effects;
    expect(scoreEffects(effects, valueContext(state, player))).toBe(0);
    const workshops = 'theRoyalWorkshops' as OrderId;
    player.statecraft.orders.push(workshops);
    player.statecraft.slots[0] = { card: workshops, sealedUntil: state.turn };
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const rider = scoreEffects(orderDef(workshops).effects, ctx);
    expect(rider).toBeGreaterThan(0);
    expect(scoreEffects(effects, ctx)).toBe(rider);
  });

  it('prices the line rules and the army rules off their knobs', () => {
    const { state, player, cities } = board(1, 20);
    const ctx = valueContext(state, player);
    const rule = (name: string): CardEffect[] => [{ kind: 'rule', rule: name } as CardEffect];
    const points = ctx.ai.weights.military * (1 + ctx.threat);
    expect(scoreEffects(rule('moveAfterAttack'), ctx)).toBe(SCIENTIFIC.moveAfterAttack * points);
    expect(scoreEffects(rule('blockades'), ctx)).toBe(SCIENTIFIC.blockades * points);
    // The two upgrade rules count the combat units with an upgrade ahead: two
    // warriors, and not the worker.
    expect(scoreEffects(rule('upgradeHeals'), ctx)).toBe(0);
    createUnit(state, 0, 'warrior', cities[0]!.col + 1, cities[0]!.row);
    createUnit(state, 0, 'warrior', cities[0]!.col - 1, cities[0]!.row);
    createUnit(state, 0, 'worker', cities[0]!.col, cities[0]!.row + 1);
    bumpRevision(state);
    const armed = valueContext(state, player);
    const military = armed.ai.weights.military * (1 + armed.threat);
    expect(scoreEffects(rule('upgradeHeals'), armed)).toBe(SCIENTIFIC.upgradeHeals * 2 * military);
    expect(scoreEffects(rule('upgradeIgnoresResource'), armed)).toBe(
      SCIENTIFIC.upgradeIgnoresResource * 2 * military,
    );
    // The Nassau Reforms (batch DT14) reads the same count, times the row's figure.
    const drilled = [{ kind: 'rule', rule: 'upgradeStrength', value: 2 } as CardEffect];
    expect(scoreEffects(drilled, armed)).toBe(SCIENTIFIC.upgradeStrength * 2 * 2 * military);
    expect(scoreEffects(rule('upgradeStrength'), armed)).toBe(0);
    const twice = withAiTuning(tuned('blockades', SCIENTIFIC.blockades * 2), () =>
      scoreEffects(rule('blockades'), valueContext(state, player)),
    );
    expect(twice).toBe(2 * scoreEffects(rule('blockades'), armed));
  });

  it('prices the Opus rules off the race and the rivals raising it', () => {
    const { state, player } = board(1, 20);
    const breach: CardEffect[] = [{ kind: 'rule', rule: 'workBreach', percent: 5 }];
    expect(scoreEffects(breach, valueContext(state, player))).toBe(0);
    const rival = foundCityAt(state, 1, at(state.map, 18, 5));
    rival.queue = [{ kind: 'project', id: 'greatWork' }];
    state.players[1]!.work = { points: 100, boons: [] };
    player.metSeats = [1];
    bumpRevision(state);
    expect(scoreEffects(breach, valueContext(state, player))).toBe(SCIENTIFIC.workBreach);
    // The race is out of reach on this young board, so the early start and the
    // closed door are worth nothing yet.
    const ctx = valueContext(state, player);
    const race = ctx.race === null || ctx.race.open ? 0 : Math.max(0, ctx.race.worth);
    expect(scoreEffects([{ kind: 'rule', rule: 'opusEarly', percent: 50 }], ctx)).toBe(0);
    expect(scoreEffects([{ kind: 'rule', rule: 'closedBook', turns: 10 }], ctx)).toBe(SCIENTIFIC.closedBook * race);
  });

  it('prices Rule input 7 by the rows the current research opens', () => {
    const { state, player } = board(1, 20);
    const effects = orderDef('privatePatronage' as OrderId).effects;
    expect(scoreEffects(effects, valueContext(state, player))).toBe(0);
    player.researching = 'bronzeWorking' as TechId;
    bumpRevision(state);
    const unlocks = techDef('bronzeWorking' as TechId).unlocks;
    const rows =
      (unlocks.buildings ?? []).filter((id) => !isWonder(id)).length + (unlocks.units ?? []).length;
    expect(rows).toBeGreaterThan(0);
    expect(scoreEffects(effects, valueContext(state, player))).toBe(SCIENTIFIC.prototypes * rows);
  });

  it('prices Rule input 8 and Rule input 9 off the works in the borders', () => {
    const { state, player, cities } = board(1, 20);
    const studium = orderDef('civicReceipts' as OrderId).effects;
    const mines = orderDef('provisioningContracts' as OrderId).effects;
    expect(scoreEffects(studium, valueContext(state, player))).toBe(0);
    expect(scoreEffects(mines, valueContext(state, player))).toBe(0);
    // An Academy, and a manufactory beside it, both inside the town's borders.
    const ring = ownedTiles(state, cities[0]!).filter(
      (hex) => hex.col !== cities[0]!.col || hex.row !== cities[0]!.row,
    );
    const academy = ring[0]!;
    const near = tileNeighbors(state.map, academy);
    const beside = ring.find((hex) => hex !== academy && near.includes(hex))!;
    academy.improvement = 'academy' as never;
    beside.improvement = 'manufactory' as never;
    bumpRevision(state);
    // The manufactory stands beside an Academy; the Academy beside no other.
    expect(scoreEffects(studium, valueContext(state, player))).toBe(SCIENTIFIC.worksCountAs);
    // Iron under the Academy: one deposit under the work, one more copy.
    academy.resource = 'iron' as never;
    for (const step of researchExpansion(state, player.id, 'ironWorking' as TechId)) {
      if (!player.techsResearched.includes(step)) player.techsResearched.push(step);
    }
    bumpRevision(state);
    expect(scoreEffects(mines, valueContext(state, player))).toBe(1 * 1 * SCIENTIFIC.strategicCopy);
  });

  it('prices the Scientific combat conditions at their shares', () => {
    const { state, player } = board(1, 20);
    const ctx = valueContext(state, player);
    // The Soldier-Scholars' strength line, the third condition priced here, was
    // cut in batch DS2 with its condition. Batch DS6 left The Strategikon's
    // condition with the Academy alone; its share is the same knob.
    const strategikon = orderDef('theStrategikon' as OrderId).effects[0]!;
    expect(scoreEffects([strategikon], ctx)).toBe(strength(ctx, 4) * 1 * SCIENTIFIC.nearLearning);
    // The Edge of the Sword: nothing with nobody met, then the share of the
    // met empires that know fewer technologies.
    const edge = orderDef('theEdgeOfTheSword' as OrderId).effects[0]!;
    expect(scoreEffects([edge], ctx)).toBe(0);
    meet(state, player, []);
    const met = valueContext(state, player);
    expect(scoreEffects([edge], met)).toBe(strength(met, 3) * 1 * (1 * SCIENTIFIC.vsFewerTechs));
  });

  it('prices the Scientific scales at the count known and expected', () => {
    const { state, player, cities } = board(1, 20);
    // Rule input 10: +1 for each technology of the lead, at most +8.
    const proving = orderDef('theCommonRoad' as OrderId).effects[0]!;
    meet(state, player, []);
    const ctx = valueContext(state, player);
    const lead = player.techsResearched.length;
    expect(lead).toBeGreaterThan(0);
    const points = Math.min(1 * ((lead + (SCIENTIFIC.countForecast.techLead / SPAN) * planAt(state.turn)) / 1), 8);
    expect(scoreEffects([proving], ctx)).toBeCloseTo(strength(ctx, points), 10);
    // The Hoplite's line counted the citizens of the town it stood in until
    // batch DS6 made it a plain +2, which is priced at its amount whatever the
    // town's size.
    const hoplite = techDef('casting' as TechId).traits![0]!.effects;
    expect(hoplite).toHaveLength(1);
    cities[0]!.population = 9;
    bumpRevision(state);
    const big = valueContext(state, player);
    expect(scoreEffects(hoplite, big)).toBe(strength(big, 2) * 1 * 1);
  });

  it('prices The Great Catalogue per held charter, and Rule input 11 at its share', () => {
    const { state, player, cities } = board(2, 20);
    cities[0]!.queue = [{ kind: 'project', id: 'greatWork' }];
    player.techsResearched.push('alchemy');
    const catalogue = orderDef('theGreatCatalogue' as OrderId).effects[0]!;
    const designs = orderDef('theReturnLeg' as OrderId).effects[0]!;
    const flat = (effect: CardEffect): CardEffect => {
      const open = { ...effect } as Record<string, unknown>;
      delete open.count;
      delete open.max;
      delete open.aheadOfMet;
      return open as unknown as CardEffect;
    };
    player.statecraft.orders.push('theBronzeFoundersCharter', 'theHerbalistsCharter');
    bumpRevision(state);
    const ctx = valueContext(state, player);
    // The arm's own term, before the hammer premium beside it.
    const arm = (effect: CardEffect): number => explainEffects([effect], ctx).terms[0]!.value;
    // Both held charters count before their technologies are researched.
    expect(arm(catalogue)).toBeGreaterThan(arm(flat(catalogue)) * 2);
    expect(arm(designs)).toBe(arm(flat(designs)) * SCIENTIFIC.aheadOfMet);
    expect(voiceWeight(ctx, 'production')).toBeGreaterThan(0);
  });

  it('forecasts the Scientific counts that grow', () => {
    const { state, player } = board(1, 20);
    const ctx = valueContext(state, player);
    const potential = (count: CardPaysEffect['count']): number => {
      const effect: CardPaysEffect = { kind: 'pays', where: 'empire', basis: 'count', to: 'science', amount: 1, count };
      return explainCounted(effect, ctx).terms[1]!.value;
    };
    // Technologies known: this seat's pace of research.
    expect(potential('techsKnown')).toBe(
      smoothed(player.techsResearched.length, aiJson.score.tallyForecast.techCompleted, 20) * planAt(state.turn),
    );
    // Charters drafted: the knob, smoothed with the seat's record (none).
    const drafted =
      ((0 + (SCIENTIFIC.countForecast.chartersDrafted / SPAN) * COMMISSION.priorTurns) /
        (20 + COMMISSION.priorTurns)) *
      planAt(state.turn);
    expect(potential('chartersDrafted')).toBe(drafted);
    // The lead and the guildsmen: the knob alone.
    expect(potential('techLead')).toBeCloseTo((SCIENTIFIC.countForecast.techLead / SPAN) * planAt(state.turn), 10);
    expect(potential('guildsmen')).toBeCloseTo((SCIENTIFIC.countForecast.guildsmen / SPAN) * planAt(state.turn), 10);
  });

  it('prices the Scientific grants: a great person, renown by price, a grant by citizens', () => {
    const { state, player } = board(2, 20);
    player.techsResearched.push('mining' as TechId);
    player.researching = 'bronzeWorking' as TechId;
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const rate = player.techsResearched.length / 20;
    const rider = (grant: Record<string, unknown>): CardEffect[] => [
      { kind: 'windfallRider', occasion: 'tech', grant } as CardEffect,
    ];
    // Each grant in full, times the rate: a rider takes no lump exchange (bot batch BP4).
    const next = renownThreshold(state, player) * ctx.ai.weights.renown;
    expect(scoreEffects(rider({ greatPerson: 'scholar' }), ctx)).toBe(next * rate);
    const cost = techCostFor(ctx, 'bronzeWorking' as TechId);
    expect(
      scoreEffects(rider({ renown: 0.05, renownFamily: 'scholar', fromOccasion: 'techCost' }), ctx),
    ).toBe(0.05 * cost * ctx.ai.weights.renown * rate);
    const journeymen = orderDef('theJourneymen' as OrderId).effects;
    expect(scoreEffects(journeymen, ctx)).toBe(
      valueOfYields({ production: 3 }, ctx) * 2 * 1 * 6 * rate,
    );
  });
});

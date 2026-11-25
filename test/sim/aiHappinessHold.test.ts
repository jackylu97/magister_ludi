/**
 * **A seat with no spare happiness stops favouring food** (the user's ruling of
 * 2026-11-25, `docs/flags.md`, "After the three-state bot comparison": "the
 * cities should de-prioritize food when there isn't spare happiness right?").
 *
 * These tests pin the four parts of the fix:
 *
 *   - **the room** (`happinessRoom`): the meter less what the citizens due this
 *     turn will demand;
 *   - **the price**: a point of happiness is read after that growth, and below
 *     zero it is the whole loss the deficit rule takes, with no band ceiling;
 *   - **the hold** (`happinessHoldCommand`): a town due to grow is held back
 *     when its citizen is worth less than its loss, towns leave the food
 *     sheets, held towns grow again when there is room, and no town starves;
 *   - **the deal**: a luxury is also priced at the loss its points below zero
 *     cause over the deal.
 *
 * Each board is arranged by hand, as in `aiDeficitPrice.test.ts`.
 */

import { describe, expect, it } from 'vitest';

import { aiConfigFor, withAiTuning } from '../../src/ai/aiConfig';
import { explainCitizen, happinessHoldCommand, valueContext } from '../../src/ai/bot';
import { citizenKeepTerm, happinessRoom, hasSpareHappiness } from '../../src/ai/citizen';
import { deficitLossAtTable, deficitPointLoss, explainDeficitLoss, yieldWeight } from '../../src/ai/prices';
import { dealIncomeValue, tradeResourcePrices } from '../../src/ai/tradeValue';
import { meterPrices } from '../../src/ai/wants';
import aiJson from '../../data/ai.json';
import { foodUpkeep, foundCityAt, growthThreshold, refreshCityDerived } from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import { type GameMap, type Tile, createMap, getTileAt } from '../../src/sim/map';
import { happinessOf } from '../../src/sim/meters';
import { type City, type GameState, type Player, bumpRevision, playerById } from '../../src/sim/state';
import { highestAge } from '../../src/sim/techData';
import { recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { foldCity } from '../../src/sim/yields/town';
import { newGame } from './newGameHelpers';

/** A blank board with two seats and nothing on it. */
function bench(width = 34, height = 16): GameState {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width, height, terrain: 'grassland' });
  // Plains on every other hex, so a town told to avoid growth has hexes with
  // less food to move its people to.
  for (const tile of state.map.tiles) if ((tile.col + tile.row) % 2 === 0) tile.terrain = 'plains';
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(width * height).fill(null);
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

/**
 * Seat 0 with one town of each population given, in a row. The palace pays
 * six happiness and each citizen demands one, so towns of three and two
 * stand at +1.
 */
function settled(populations: readonly number[]): GameState {
  const state = bench();
  state.turn = 50;
  populations.forEach((population, index) => {
    const city = foundCityAt(state, 0, at(state.map, 3 + index * 5, 6));
    city.population = population;
    refreshCityDerived(state, city);
  });
  recomputeAllVisibility(state);
  bumpRevision(state);
  return state;
}

/** Every town of seat 0 one turn from its next citizen. */
function allDue(state: GameState): void {
  for (const city of state.cities) city.foodBasket = growthThreshold(city.population);
  bumpRevision(state);
}

/**
 * A sheet under which a point of happiness below zero costs more than any
 * citizen brings: the yields the deficit lowers are made dear, and the food
 * and hammers a citizen works are made cheap.
 */
const DEAR_DEFICIT = {
  weights: {
    gold: [400, 400, 400, 400],
    culture: [400, 400, 400, 400],
    food: [0.1, 0.1, 0.1, 0.1],
    production: [0.1, 0.1, 0.1, 0.1],
  },
  growth: { smallCityPremium: 0 },
} as never;

/** What one town's next citizen brings, before its keep. */
function gainOf(state: GameState, city: City): number {
  const ctx = valueContext(state, seat(state, 0));
  return explainCitizen(state, city, ctx).total - (citizenKeepTerm(ctx, city.population)?.value ?? 0);
}

/** Applies a decision's command and fails the test if it is refused. */
function apply(state: GameState, command: Parameters<typeof applyCommand>[1]): void {
  const result = applyCommand(state, command);
  expect(result.ok).toBe(true);
}

describe('the room left after this turn’s growth', () => {
  it('is the meter less what the citizens due this turn demand', () => {
    const state = settled([3, 2]);
    expect(happinessOf(state, 0)).toBe(1);
    expect(happinessRoom(state, 0).due).toEqual([]);
    expect(hasSpareHappiness(happinessRoom(state, 0))).toBe(true);
    allDue(state);
    const room = happinessRoom(state, 0);
    expect(room.due.map((city) => city.id)).toEqual(state.cities.map((city) => city.id));
    expect(room.room).toBe(1 - 2 * room.citizen);
    expect(hasSpareHappiness(room)).toBe(false);
  });
});

describe('the price of a point of happiness', () => {
  it('is read after the citizens due this turn', () => {
    const state = settled([3, 2]);
    allDue(state);
    withAiTuning(DEAR_DEFICIT, () => {
      const ctx = valueContext(state, seat(state, 0));
      // The meter stands at +1, so the point as it stands is free.
      expect(deficitPointLoss(ctx, 'happiness')).toBe(0);
      const room = happinessRoom(state, 0);
      const loss = deficitPointLoss(ctx, 'happiness', room.room);
      expect(loss).toBeGreaterThan(aiJson.weights.happiness);
      const prices = meterPrices(null, ctx);
      expect(prices.happiness).toBeCloseTo(loss, 9);
      expect(prices.notes.happiness).toMatch(/after the citizens due this turn/);
    });
  });

  it('has no band ceiling below zero, while authority keeps it', () => {
    const state = settled([4, 4, 4, 4, 4]);
    expect(happinessOf(state, 0)).toBeLessThan(0);
    withAiTuning(DEAR_DEFICIT, () => {
      const ctx = valueContext(state, seat(state, 0));
      const high = aiJson.weights.happiness * aiJson.priorities.priceBandHigh;
      const loss = deficitPointLoss(ctx, 'happiness');
      expect(loss).toBeGreaterThan(high);
      expect(meterPrices(null, ctx).happiness).toBeCloseTo(loss, 9);
      expect(meterPrices(null, ctx).authority).toBeLessThanOrEqual(
        aiJson.weights.authority * aiJson.priorities.priceBandHigh,
      );
    });
  });
});

describe('a seat with no spare happiness', () => {
  it('holds back the town whose citizen is worth least, and moves it off food', () => {
    const state = settled([3, 2]);
    allDue(state);
    withAiTuning(DEAR_DEFICIT, () => {
      const player = seat(state, 0);
      const [big, small] = state.cities as [City, City];
      const ctx = valueContext(state, player);
      const loss = -explainDeficitLoss(ctx, 'happiness', 0, -1).total;
      expect(gainOf(state, big)).toBeLessThan(loss);
      // On a tie the first town in `state.cities` order is held.
      const least = gainOf(state, small) < gainOf(state, big) ? small : big;
      const decision = happinessHoldCommand(state, player);
      expect(decision).not.toBeNull();
      expect(decision!.kind).toBe('focus');
      const command = decision!.command as { type: string; cityId: number; focus?: string; avoidGrowth?: boolean };
      expect(command.type).toBe('setCitizenFocus');
      expect(command.cityId).toBe(least.id);
      expect(command.avoidGrowth).toBe(true);
      expect(['production', 'gold']).toContain(command.focus);
      expect(decision!.summary).toMatch(/stops growing/);
      apply(state, decision!.command);
      // The town is fed and no longer due, so the room is back at nought.
      expect(foldCity(state, least).food).toBeGreaterThanOrEqual(foodUpkeep(least));
      expect(happinessRoom(state, 0).due.map((city) => city.id)).not.toContain(least.id);
      expect(happinessRoom(state, 0).room).toBe(0);
    });
  });

  it('moves every other town off the food sheets, and then has nothing more to do', () => {
    const state = settled([3, 2]);
    allDue(state);
    withAiTuning(DEAR_DEFICIT, () => {
      const player = seat(state, 0);
      const orders: { cityId: number; focus?: string; avoidGrowth?: boolean }[] = [];
      for (let guard = 0; guard < 10; guard++) {
        const decision = happinessHoldCommand(state, player);
        if (decision === null) break;
        orders.push(decision.command as never);
        apply(state, decision.command);
      }
      // One town is held, and growth of the other still fits in the room.
      expect(orders.filter((order) => order.avoidGrowth === true)).toHaveLength(1);
      for (const city of state.cities) {
        expect(['production', 'gold']).toContain(city.focus);
        expect(foldCity(state, city).food).toBeGreaterThanOrEqual(foodUpkeep(city));
      }
      expect(happinessRoom(state, 0).room).toBeGreaterThanOrEqual(0);
      expect(happinessHoldCommand(state, player)).toBeNull();
    });
  });

  it('lets a citizen that pays for its loss arrive', () => {
    // A small empire at the table's own weights: a citizen brings more than
    // the two percent of a few yields that one more point below zero takes.
    const state = settled([3, 2]);
    allDue(state);
    const player = seat(state, 0);
    for (let guard = 0; guard < 10; guard++) {
      const decision = happinessHoldCommand(state, player);
      if (decision === null) break;
      expect((decision.command as { avoidGrowth?: boolean }).avoidGrowth).toBeUndefined();
      apply(state, decision.command);
    }
    // No town is held back. Both still leave the food sheets, so they grow
    // more slowly, and both are fed.
    for (const city of state.cities) {
      expect(city.avoidGrowth).toBeUndefined();
      expect(['production', 'gold']).toContain(city.focus);
      expect(foldCity(state, city).food).toBeGreaterThanOrEqual(foodUpkeep(city));
    }
  });

  it('lets a held town grow again once there is room', () => {
    const state = settled([3, 2]);
    allDue(state);
    const player = seat(state, 0);
    withAiTuning(DEAR_DEFICIT, () => {
      const decision = happinessHoldCommand(state, player)!;
      apply(state, decision.command);
    });
    const held = state.cities.find((city) => city.avoidGrowth === true)!;
    expect(held).toBeDefined();
    // The other town loses a citizen and is no longer due, so the meter has
    // room for the held town's next citizen.
    const other = state.cities.find((city) => city !== held)!;
    other.population -= 1;
    other.foodBasket = 0;
    refreshCityDerived(state, other);
    bumpRevision(state);
    expect(hasSpareHappiness(happinessRoom(state, 0))).toBe(true);
    const decision = happinessHoldCommand(state, player);
    expect(decision).not.toBeNull();
    const command = decision!.command as { cityId: number; avoidGrowth?: boolean };
    expect(command.cityId).toBe(held.id);
    expect(command.avoidGrowth).toBe(false);
    expect(decision!.summary).toMatch(/may grow again/);
    apply(state, decision!.command);
    expect(held.avoidGrowth).toBeUndefined();
    // Released at the brink of its next citizen, it is due again.
    expect(happinessRoom(state, 0).due.map((city) => city.id)).toContain(held.id);
  });

  it('sends no order when focus orders are switched off', () => {
    const state = settled([3, 2]);
    allDue(state);
    withAiTuning({ ...(DEAR_DEFICIT as object), driver: { focusOrders: 0 } } as never, () => {
      expect(happinessHoldCommand(state, seat(state, 0))).toBeNull();
    });
  });
});

describe('a luxury in a deal', () => {
  it('is priced at the loss its points below zero cause over the deal', () => {
    const state = settled([4, 4, 4, 4]);
    const player = seat(state, 0);
    const ai = aiConfigFor(player.persona, player.id);
    const before = happinessOf(state, 0);
    // The wine a deal would lend, read the way the quote reads it.
    const lent: GameState = {
      ...state,
      deals: [
        ...state.deals,
        { id: -1, a: 0, b: -1, terms: { a: {}, b: { luxuries: ['wine'] } }, untilTurn: state.turn + 20 },
      ],
    };
    const after = happinessOf(lent, 0);
    expect(after).toBeGreaterThan(before);
    expect(after).toBeLessThanOrEqual(0);
    const quote = tradeResourcePrices(state, 0, ai)('wine', 1, false);
    const line = quote.terms.find((term) => term.label.includes('lost below zero'));
    expect(line).toBeDefined();
    const age = highestAge(player.techsResearched);
    const goldWeight = yieldWeight(ai, 'gold', age);
    const expected = (deficitLossAtTable(state, 0, ai, age, 'happiness', after, before) / goldWeight) * dealIncomeValue(ai);
    expect(line!.value).toBeGreaterThan(0);
    expect(line!.value).toBeCloseTo(expected, 9);
    // The comfort reading still counts every point, as it did before.
    expect(quote.terms.find((term) => term.label.includes('current empire balance'))!.value).toBeGreaterThan(0);
  });

  it('adds nothing for points that stay above zero', () => {
    const state = settled([2]);
    const player = seat(state, 0);
    expect(happinessOf(state, 0)).toBeGreaterThan(0);
    const quote = tradeResourcePrices(state, 0, aiConfigFor(player.persona, player.id))('wine', 1, false);
    expect(quote.terms.find((term) => term.label.includes('lost below zero'))!.value).toBe(0);
  });
});

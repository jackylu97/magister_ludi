/**
 * **The bots price a meter below zero the way the rule charges it** (the user's
 * ruling of 2026-11-25, `docs/flags.md`, "Deficits of happiness and authority:
 * one slope each": "make sure the bots price it appropriately").
 *
 * Before this, the expansion chain charged each point of authority a new town
 * put below zero at the meter's price (10 to 30), read only the authority the
 * empire had now, and counted no settler already raised. One bot at +8
 * authority with nine settlers walking founded nine towns and reached −12.
 * These tests pin the four parts of the fix:
 *
 *   - **the share** (`deficitShare`): a change of a meter is charged the
 *     rule's own slope inside the limit, and its share of the whole loss past
 *     it, so a town never looks free;
 *   - **the loss** (`explainDeficitLoss`): that share of the empire's own
 *     yields, in the one currency;
 *   - **the chain**: a new town is charged the loss, after the authority of
 *     the settlers ahead of it;
 *   - **the settler**: it founds only where the town is worth more than the
 *     loss, and the price of a point below zero is at least the loss.
 *
 * Each board is arranged by hand, `aiAppraisal.test.ts`' bench.
 */

import { describe, expect, it } from 'vitest';

import { withAiTuning } from '../../src/ai/aiConfig';
import { nextBotDecision, valueContext } from '../../src/ai/bot';
import { expansionChain, foundingHoldBack } from '../../src/ai/chain';
import { type BotDecision, type ValueTerm, foldTerms } from '../../src/ai/decision';
import {
  deficitPointLoss,
  deficitShare,
  delayDiscount,
  explainDeficitLoss,
  ratesOf,
  voiceWeight,
} from '../../src/ai/prices';
import { meterPrices } from '../../src/ai/wants';
import aiJson from '../../data/ai.json';
import { foundCityAt, refreshCityDerived } from '../../src/sim/cities';
import { applyCommand } from '../../src/sim/commands';
import { type GameMap, type Tile, createMap, getTileAt } from '../../src/sim/map';
import {
  DEFICIT_YIELDS,
  authorityOf,
  deficitPercent,
  happinessOf,
  meterEffects,
  yieldPercent,
} from '../../src/sim/meters';
import { RULES } from '../../src/sim/rulesData';
import { type GameState, type Player, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import { EXPLORED, recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { newGame } from './newGameHelpers';

const WRIT = RULES.meters.authority;
const SLOPE = RULES.meters.deficit;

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
 * Seat 0 with `towns` towns of four citizens in a row, past the opening book.
 * The capital is free and each founded town costs three authority, so the
 * palace's six cover two founded towns: three towns stand at zero.
 */
function settled(towns: number): GameState {
  const state = bench();
  state.turn = 50;
  for (let index = 0; index < towns; index++) {
    const city = foundCityAt(state, 0, at(state.map, 3 + index * 5, 6));
    city.population = 4;
    refreshCityDerived(state, city);
  }
  // Give the expansion plan an explored site to price.
  state.visibility[0]!.fill(EXPLORED);
  recomputeAllVisibility(state);
  // The bench wrote the board by hand, so it says the world moved.
  bumpRevision(state);
  return state;
}

/** Every label in a term tree, flattened. */
function labelsOf(terms: readonly ValueTerm[]): string {
  return terms
    .map((term) => (term.parts === undefined ? term.label : `${term.label} | ${labelsOf(term.parts)}`))
    .join(' | ');
}

/** The first term anywhere in a tree whose label matches. */
function findTerm(terms: readonly ValueTerm[], match: RegExp): ValueTerm | null {
  for (const term of terms) {
    if (match.test(term.label)) return term;
    const inside = term.parts === undefined ? null : findTerm(term.parts, match);
    if (inside !== null) return inside;
  }
  return null;
}

/** The label of the chain's loss term. */
const LOSS = /what the authority it puts below zero would cost every turn/;

describe('the share of the loss a change is charged', () => {
  it('charges nothing while the meter stays at zero or above', () => {
    expect(deficitShare('authority', 5, 2)).toBe(0);
    expect(deficitShare('authority', 3, 0)).toBe(0);
    expect(deficitShare('happiness', 1, 0)).toBe(0);
    // A recovery is not a loss.
    expect(deficitShare('authority', -6, -3)).toBe(0);
  });

  it('is the rule’s own slope inside the limit', () => {
    // Only the points that land below zero are charged.
    expect(deficitShare('authority', 2, -1)).toBe(SLOPE.authority.percentPerPoint);
    expect(deficitShare('authority', -3, -6)).toBe(3 * SLOPE.authority.percentPerPoint);
    expect(deficitShare('happiness', -3, -6)).toBe(3 * SLOPE.happiness.percentPerPoint);
  });

  it('never prices a town as free once the loss has stopped at its limit', () => {
    // At −20 authority the loss is already at its limit, so the margin of three
    // more points is nothing. The share is the town's part of the whole loss.
    expect(deficitPercent('authority', -23) - deficitPercent('authority', -20)).toBe(0);
    const share = deficitShare('authority', -20, -23);
    expect(share).toBeCloseTo((SLOPE.authority.limitPercent * 3) / 23, 10);
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(3 * SLOPE.authority.percentPerPoint);
  });
});

describe('the loss, in the one currency', () => {
  it('is the share of what the towns make before the meters, one term per yield', () => {
    const state = settled(4);
    const player = seat(state, 0);
    expect(authorityOf(state, 0)).toBe(WRIT.palaceCapacity - 3 * WRIT.foundedCity);
    const ctx = valueContext(state, player);
    const loss = explainDeficitLoss(ctx, 'authority', -3, -6);
    const rates = ratesOf(ctx);
    const effects = meterEffects(state, 0);
    const perTurn: Record<string, number | undefined> = {
      production: rates.productionPerTurn,
      science: rates.sciencePerTurn,
      culture: rates.culturePerTurn,
    };
    let expected = 0;
    for (const id of DEFICIT_YIELDS.authority) {
      const rate = Math.max(0, perTurn[id] ?? 0);
      const base = (rate * 100) / Math.max(1, 100 + yieldPercent(effects, id));
      expected -= ((base * 12) / 100) * voiceWeight(ctx, id);
    }
    expect(loss.total).toBeLessThan(0);
    expect(loss.total).toBeCloseTo(expected, 9);
    expect(foldTerms(loss.terms)).toBe(loss.total);
    expect(labelsOf(loss.terms)).toMatch(/production -/);
    // Nothing is charged when nothing lands below zero.
    expect(explainDeficitLoss(ctx, 'authority', 6, 3).terms).toEqual([]);
  });
});

describe('the next town is charged the loss it causes', () => {
  it('charges nothing for a town the empire can still govern', () => {
    // Two towns: three points spare, and the next town costs three.
    const state = settled(2);
    const ctx = valueContext(state, seat(state, 0));
    expect(authorityOf(state, 0)).toBe(WRIT.foundedCity);
    const chain = ctx.expansion!;
    expect(findTerm(chain.terms, LOSS)).toBeNull();
    expect(foldTerms(chain.terms)).toBe(chain.worth);
  });

  it('charges a town that puts authority below zero, and more after the settlers ahead of it', () => {
    const state = settled(2);
    const player = seat(state, 0);
    const ctx = valueContext(state, player);
    const probe = ctx.expansion!.site;
    const settler = ctx.expansion!.settler;
    const now = authorityOf(state, 0);
    const cost = probe.costs.authority;
    const priced = (ahead: number) => expansionChain(state, player, ctx, probe, { id: settler, walking: false, ahead });

    // One settler ahead spends the spare three, so this town lands three under.
    const one = priced(1);
    const oneLoss = findTerm(one.terms, LOSS)!;
    expect(oneLoss).not.toBeNull();
    const discount = delayDiscount(one.walkDelay, ctx);
    const before = now - cost;
    expect(oneLoss.value).toBeCloseTo(explainDeficitLoss(ctx, 'authority', before, before - cost).total * discount, 9);
    expect(oneLoss.value).toBeLessThan(0);
    expect(foldTerms(one.terms)).toBe(one.worth);

    // Two ahead and the same town lands deeper, at the same slope a point.
    const two = priced(2);
    const twoLoss = findTerm(two.terms, LOSS)!;
    expect(twoLoss.value).toBeCloseTo(oneLoss.value, 9);
    expect(labelsOf(two.terms)).toMatch(/after the 2 towns this empire's settlers are already for/);
    // With none ahead the town is free of the charge.
    expect(findTerm(priced(0).terms, LOSS)).toBeNull();
    expect(two.worth).toBeLessThan(priced(0).worth);
  });

  it('prices the queue’s settler after every settler the seat already has', () => {
    // Three towns at zero, two of them raising a settler. The third town's
    // settler comes after both, so it is priced six points under before it
    // founds anything.
    const state = settled(3);
    expect(authorityOf(state, 0)).toBe(0);
    for (const city of state.cities.slice(0, 2)) city.queue = [{ kind: 'unit', id: 'settler' }];
    const third = state.cities[2]!;
    third.queue = [];
    bumpRevision(state);
    let decision: BotDecision | null = null;
    for (let guard = 0; guard < 40; guard++) {
      const next = nextBotDecision(state, 0);
      if (next === null) break;
      if (next.command.type === 'setCityProduction' && (next.command as { cityId: number }).cityId === third.id) {
        decision = next;
        break;
      }
      if (!applyCommand(state, next.command).ok) break;
    }
    expect(decision).not.toBeNull();
    const row = decision!.candidates.find((entry) => entry.label === 'Settler');
    expect(row).toBeDefined();
    expect(labelsOf(row!.terms)).toMatch(/after the 2 towns this empire's settlers are already for/);
    expect(foldTerms(row!.terms)).toBe(row!.score);
  });
});

describe('a settler founds only where it still pays', () => {
  it('founds freely while the meters stay at zero or above', () => {
    const state = settled(2);
    const player = seat(state, 0);
    const ctx = valueContext(state, player);
    expect(foundingHoldBack(state, player, ctx, { authority: WRIT.foundedCity, happiness: 1 })).toBeNull();
  });

  it('waits when the loss is worth more than the town, and founds when the town is worth more', () => {
    const state = settled(4);
    const player = seat(state, 0);
    expect(authorityOf(state, 0)).toBeLessThan(0);
    const costs = { authority: WRIT.foundedCity, happiness: 1 };
    // Hammers made dear: the loss of three more points outweighs any town.
    withAiTuning({ weights: { production: [1000, 1000, 1000, 1000] } } as never, () => {
      const ctx = valueContext(state, player);
      expect(foundingHoldBack(state, player, ctx, costs)).toMatch(/a turn in yields lost below zero/);
    });
    // A town made dear: it is worth founding into the same deficit.
    withAiTuning({ weights: { city: 1_000_000 } } as never, () => {
      const ctx = valueContext(state, player);
      expect(foundingHoldBack(state, player, ctx, costs)).toBeNull();
    });
  });

  it('does not found on legal ground when founding would not pay', () => {
    const state = settled(4);
    const settler = createUnit(state, 0, 'settler', 24, 10);
    recomputeAllVisibility(state);
    bumpRevision(state);
    withAiTuning({ weights: { production: [1000, 1000, 1000, 1000] } } as never, () => {
      let order: BotDecision | null = null;
      for (let guard = 0; guard < 40; guard++) {
        const next = nextBotDecision(state, 0);
        if (next === null) break;
        const command = next.command as { unitId?: number; settlerUnitId?: number };
        if (command.unitId === settler.id || command.settlerUnitId === settler.id) {
          order = next;
          break;
        }
        if (!applyCommand(state, next.command).ok) break;
      }
      expect(order).not.toBeNull();
      expect(order!.command.type).not.toBe('foundCity');
      expect(order!.summary).toMatch(/Does not found/);
    });
  });
});

describe('the price of a point below zero', () => {
  it('is at least what the rule takes for it, inside the band for authority', () => {
    const state = settled(5);
    const player = seat(state, 0);
    const ctx = valueContext(state, player);
    for (const meter of ['authority', 'happiness'] as const) {
      const value = meter === 'authority' ? authorityOf(state, 0) : happinessOf(state, 0);
      expect(value).toBeLessThan(0);
      const prior = aiJson.weights[meter];
      const high = prior * aiJson.priorities.priceBandHigh;
      const floor = deficitPointLoss(ctx, meter);
      expect(floor).toBeGreaterThan(0);
      const price = meterPrices(null, ctx)[meter];
      // Happiness has no ceiling below zero (the ruling of 2026-11-25, "After
      // the three-state bot comparison"); `aiHappinessHold.test.ts` pins it.
      const ceiling = meter === 'authority' ? high : Infinity;
      expect(price).toBeCloseTo(Math.min(ceiling, Math.max(prior, floor)), 9);
    }
  });

  it('is the table’s own figure for a meter above zero', () => {
    const state = settled(1);
    const ctx = valueContext(state, seat(state, 0));
    expect(deficitPointLoss(ctx, 'authority')).toBe(0);
    expect(meterPrices(null, ctx).authority).toBe(aiJson.weights.authority);
  });
});

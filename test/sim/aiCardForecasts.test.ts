/**
 * **The bot prices a card before the board has what the card reads** (2026-12-27,
 * `docs/flags.md`, "Bots price the new cards"). A measurement of thirty bot games
 * found 31 of 118 Doctrines priced at nothing in half the readings or more. This
 * file holds the four forecasts that replaced those prices:
 *
 *   - a grant scaled by a measure ("15 science for each citizen") reads a
 *     forecast of the measure, for every live card;
 *   - a rule with no exact price is a share of what the empire makes, and is
 *     priced before the books show it;
 *   - a hex card counts improvements the workers have not built yet;
 *   - a commission whose figure still reads nothing has a price.
 */

import { describe, expect, it } from 'vitest';

import aiJson from '../../data/ai.json';
import { valueContext } from '../../src/ai/bot';
import {
  explainBeyondStamp,
  explainCardStamp,
  explainCommission,
  occasionMeasureForecast,
  scoreEffects,
} from '../../src/ai/value';
import { foundCityAt } from '../../src/sim/cities';
import { createMap, getTileAt } from '../../src/sim/map';
import { type GameState, bumpRevision, createUnit, playerById } from '../../src/sim/state';
import {
  type CardEffect,
  type OccasionMeasure,
  type WindfallOccasion,
  DOCTRINE_IDS,
  ORDER_IDS,
  doctrineDef,
  orderDef,
} from '../../src/sim/statecraftData';
import { recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { newGame } from './newGameHelpers';

/** One seat with one town of `citizens` on unimproved hills, and a second seat it has not met. */
function bench(citizens = 6): GameState {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width: 24, height: 12, terrain: 'grassland' });
  for (const tile of state.map.tiles) tile.hills = true;
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(24 * 12).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  const town = foundCityAt(state, 0, getTileAt(state.map, 6, 6)!);
  town.population = citizens;
  createUnit(state, 0, 'warrior', 6, 6);
  state.turn = 40;
  recomputeAllVisibility(state);
  bumpRevision(state);
  return state;
}

const contextOf = (state: GameState) => valueContext(state, playerById(state, 0)!);

/** Every effect inside a value: the row's own, and those a commission or an institution holds. */
function* nodes(value: unknown): Generator<Record<string, unknown>> {
  if (Array.isArray(value)) {
    for (const item of value) yield* nodes(item);
  } else if (value !== null && typeof value === 'object') {
    yield value as Record<string, unknown>;
    for (const item of Object.values(value)) yield* nodes(item);
  }
}

describe('a grant scaled by a measure', () => {
  it('has a forecast of the measure, for every live card', () => {
    const ctx = contextOf(bench());
    const missing: string[] = [];
    const rows = [
      ...ORDER_IDS.map((id) => ({ id: id as string, row: orderDef(id) as { retired?: boolean } })),
      ...DOCTRINE_IDS.map((id) => ({ id: id as string, row: doctrineDef(id) as { retired?: boolean } })),
    ].filter(({ row }) => row.retired !== true);
    for (const { id, row } of rows) {
      for (const node of nodes(row)) {
        const grant = node.grant as { fromOccasion?: OccasionMeasure; pressure?: unknown } | undefined;
        if (node.kind !== 'windfallRider' || grant?.fromOccasion === undefined) continue;
        // Priced hex by hex, by `tilePurchaseFiringWorth`.
        if (node.occasion === 'tilePurchase') continue;
        // A press of faith has a price of its own (`pressureGrantWorth`).
        if (grant.pressure !== undefined) continue;
        const read = occasionMeasureForecast(node.occasion as WindfallOccasion, grant.fromOccasion, ctx);
        if (read === null) missing.push(`${id}: ${String(node.occasion)} by ${grant.fromOccasion}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('pays more in bigger towns', () => {
    const rider: CardEffect = {
      kind: 'windfallRider',
      occasion: 'growth',
      grant: { yield: 'culture', amount: 3, fromOccasion: 'population' },
    };
    const small = contextOf(bench(4));
    const large = contextOf(bench(8));
    const flat: CardEffect = { ...rider, grant: { yield: 'culture', amount: 3 } };
    expect(scoreEffects([rider], small) / scoreEffects([flat], small)).toBeCloseTo(4, 6);
    expect(scoreEffects([rider], large) / scoreEffects([flat], large)).toBeCloseTo(8, 6);
  });
});

describe('a rule priced by its share', () => {
  it('grows with the empire, and never falls under the stand-in', () => {
    const rule: CardEffect[] = [{ kind: 'rule', rule: 'capitalTakesBestLuxuryHexes' }];
    const small = scoreEffects(rule, contextOf(bench(4)));
    expect(small).toBeGreaterThanOrEqual(aiJson.score.unknownEffect);
    const rich = bench(4);
    for (let col = 10; col < 22; col += 4) foundCityAt(rich, 0, getTileAt(rich.map, col, 6)!).population = 4;
    bumpRevision(rich);
    expect(scoreEffects(rule, contextOf(rich))).toBeGreaterThan(small);
  });

  it('is priced before the books show anything', () => {
    // The Colleganza before a trade route, The Canons before a building bought with
    // faith, The Peregrini before a great-person work, The Serapeum before a god.
    const ctx = contextOf(bench());
    for (const id of ['theColleganza', 'theCanonsOfTheHolySepulchre', 'thePeregrini', 'theSerapeum'] as const) {
      expect(explainCardStamp(ctx, id)?.total, id).toBe(0);
      expect(explainBeyondStamp(doctrineDef(id).effects, ctx, id).total, id).toBeGreaterThan(0);
    }
  });
});

describe('a card that waits for the board', () => {
  it('counts mines the workers have not built (The Stone Tallies)', () => {
    const ctx = contextOf(bench());
    expect(explainCardStamp(ctx, 'theStoneTallies')?.total).toBe(0);
    expect(explainBeyondStamp(orderDef('theStoneTallies').effects, ctx, 'theStoneTallies').total).toBeGreaterThan(0);
  });

  it('prices a commission whose figure still reads nothing (The First Embassy)', () => {
    expect(explainCommission('commissionTheFirstEmbassy', contextOf(bench()))!.total).toBeGreaterThan(0);
  });

  it('gives a goal on captured towns no price while the seat plans no war', () => {
    expect(explainCommission('theVictoryMint', contextOf(bench()))!.total).toBe(0);
  });
});

describe('what a new town starts with (2026-12-28)', () => {
  const rider = (effect: object): number => {
    const state = bench();
    return scoreEffects([{ kind: 'foundingRider', ...effect } as CardEffect], valueContext(state, playerById(state, 0)!));
  };

  it('prices extra hexes, a claim radius and a free unit above nothing', () => {
    expect(rider({ claims: 3 })).toBeGreaterThan(0);
    expect(rider({ claimRadius: 2 })).toBeGreaterThan(0);
    expect(rider({ unit: 'bestMelee' })).toBeGreaterThan(0);
  });

  it('prices more hexes higher, and a radius of one at nothing, because the first ring is free', () => {
    expect(rider({ claims: 6 })).toBeGreaterThan(rider({ claims: 3 }));
    expect(rider({ claimRadius: 1 })).toBe(0);
  });

  it('prices the public works only once the capital holds one', () => {
    expect(rider({ capitalPublicWorks: true })).toBe(0);
  });
});

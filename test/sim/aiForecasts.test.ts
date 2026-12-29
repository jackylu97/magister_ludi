/**
 * The three forecasts of step 4 of `docs/plans/bot-decision-forecasts.md`: how long
 * a seat plans for, what a one-time gift buys, and what the towns build next.
 */
import { describe, expect, it } from 'vitest';
import aiJson from '../../data/ai.json';
import { nextBotDecision, valueContext } from '../../src/ai/bot';
import { type BuildPlan, type PlannedRow, buildPlan, fillPlan } from '../../src/ai/buildPlan';
import { explainLump } from '../../src/ai/gifts';
import { incomeTurns, planTurns } from '../../src/ai/prices';
import { type ValueContext, scoreEffects } from '../../src/ai/value';
import { applyCommand } from '../../src/sim/commands';
import { foundCityAt, refreshCityDerived } from '../../src/sim/cities';
import { createMap, getTileAt } from '../../src/sim/map';
import { type City, type GameState, bumpRevision, newGame, playerById } from '../../src/sim/state';
import type { OrderId } from '../../src/sim/statecraftData';
import { recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { planAt } from './planTurnsHelpers';

/** Blank grassland, seat 0 with one town for each population, seven hexes apart. */
function board(populations: readonly number[], techs: readonly string[] = [], turn = 40): { state: GameState; towns: City[] } {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width: 40, height: 12, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(40 * 12).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  state.turn = turn;
  playerById(state, 0)!.techsResearched.push(...(techs as never[]));
  const towns = populations.map((population, index) => {
    const town = foundCityAt(state, 0, getTileAt(state.map, 3 + 7 * index, 5)!);
    town.population = population;
    town.queue = [];
    refreshCityDerived(state, town);
    return town;
  });
  recomputeAllVisibility(state);
  bumpRevision(state);
  return { state, towns };
}

const contextOf = (state: GameState): ValueContext => valueContext(state, playerById(state, 0)!);

const HAMMERS = 12;

/** The plan with every town making twelve hammers and every building worth the same. */
function planOf(ctx: ValueContext, worth: (id: string) => number = () => 10): BuildPlan {
  const plan = buildPlan(ctx, () => HAMMERS, (id) => worth(id), () => 0);
  expect(plan).not.toBeNull();
  return plan!;
}

const sum = (rows: readonly PlannedRow[]): number => rows.reduce((total, row) => total + row.hammers, 0);

describe('how long a seat plans for', () => {
  it('counts down with the game and stops at the floor', () => {
    for (const turn of [1, 40, 80, 115, 300]) {
      expect(planTurns(contextOf(board([4], [], turn).state))).toBe(planAt(turn));
    }
    expect(planAt(1)).toBe(aiJson.score.gameTurns - 1);
    expect(planAt(300)).toBe(aiJson.priorities.horizonFloor);
  });
});

describe('what a one-time gift is worth', () => {
  it('folds to its own printed terms, and is worth more when it is larger', () => {
    const ctx = contextOf(board([4, 4]).state);
    for (const voice of ['gold', 'faith', 'culture', 'science', 'food', 'production'] as const) {
      const small = explainLump({ [voice]: 20 }, ctx);
      const large = explainLump({ [voice]: 200 }, ctx);
      expect(small.terms.reduce((total, term) => total + term.value, 0)).toBeCloseTo(small.total, 6);
      expect(small.total).toBeGreaterThan(0);
      expect(large.total).toBeGreaterThan(small.total);
    }
  });

  it('is nothing for nothing, and a price is a loss', () => {
    const ctx = contextOf(board([4, 4]).state);
    expect(explainLump({}, ctx).total).toBe(0);
    expect(explainLump({ gold: -100 }, ctx).total).toBeLessThan(0);
  });

  it('is worth less near the end, when what it buys has fewer turns to pay', () => {
    const early = contextOf(board([4, 4], [], 40).state);
    const late = contextOf(board([4, 4], [], 118).state);
    expect(incomeTurns(late)).toBeLessThan(incomeTurns(early));
    // A price is points a turn, so the whole worth is the price times the turns left.
    const whole = (ctx: ValueContext): number => explainLump({ gold: 200 }, ctx).total * planTurns(ctx);
    expect(whole(late)).toBeLessThan(whole(early));
  });
});

describe('what the towns will build', () => {
  it('spends what the towns make and no more, the queue first', () => {
    const { state, towns } = board([4, 4], ['stonecraft', 'calendar', 'writing']);
    towns[0]!.queue = [{ kind: 'building', id: 'monument' }];
    bumpRevision(state);
    const ctx = contextOf(state);
    const rows = fillPlan(ctx, planOf(ctx));
    expect(rows[0]).toMatchObject({ category: 'building', building: 'monument' });
    expect(rows[0]!.city.id).toBe(towns[0]!.id);
    for (const town of towns) {
      expect(sum(rows.filter((row) => row.city.id === town.id))).toBeLessThanOrEqual(HAMMERS + 1e-9);
    }
  });

  it('plans no building that a town may not raise, and no wonder twice', () => {
    const { state } = board([4, 4, 4], ['stonecraft', 'calendar', 'writing']);
    const ctx = contextOf(state);
    const rows = fillPlan(ctx, planOf(ctx));
    expect(rows.some((row) => row.building === 'university')).toBe(false);
    const wonders = rows.filter((row) => row.category === 'wonder').map((row) => row.building);
    expect(new Set(wonders).size).toBe(wonders.length);
  });

  it('takes the building worth most for a hammer first, and a bonus can change which', () => {
    const { state } = board([4], ['stonecraft', 'calendar', 'writing']);
    const ctx = contextOf(state);
    const plan = planOf(ctx, (id) => (id === 'monument' ? 12 : 10));
    const share = (id: string, lift: number): number =>
      sum(fillPlan(ctx, plan, (_city, choice) => (choice.id === id ? lift : 1)).filter((row) => row.building === id));
    const passed = plan.open[0]!.choices.filter((choice) => share(choice.id, 1) === 0);
    expect(passed.length).toBeGreaterThan(0);
    expect(share(passed[0]!.id, 1000)).toBeGreaterThan(0);
  });

  it('gives a town that raises only soldiers nothing for a building bonus', () => {
    const { state, towns } = board([4]);
    towns[0]!.queue = Array.from({ length: 12 }, () => ({ kind: 'unit' as const, id: 'warrior' as const }));
    bumpRevision(state);
    const ctx = contextOf(state);
    const rows = fillPlan(ctx, planOf(ctx));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.category === 'unit')).toBe(true);
  });

  it('does not start again when a price inside it is read on a copy of the context', () => {
    const { state } = board([4], ['stonecraft', 'calendar', 'writing']);
    const ctx = contextOf(state);
    let asked = 0;
    const plan = buildPlan(ctx, () => HAMMERS, () => {
      asked += 1;
      expect(buildPlan({ ...ctx, cities: 1 }, () => HAMMERS, () => 1, () => 0)).toBeNull();
      return 10;
    }, () => 0);
    expect(asked).toBeGreaterThan(0);
    expect(plan).not.toBeNull();
    // The guard is off again once the plan is made.
    expect(buildPlan({ ...ctx }, () => HAMMERS, () => 1, () => 0)).not.toBeNull();
  });

  it('prices a bonus for one town at one town’s share of the plan', () => {
    const { state, towns } = board([4, 4, 4], ['stonecraft', 'calendar', 'writing']);
    for (const town of towns) town.queue = [{ kind: 'building', id: 'monument' }];
    bumpRevision(state);
    const ctx = contextOf(state);
    const bonus = [{ kind: 'productionBonus', category: 'building', percent: 100 } as const];
    const all = scoreEffects(bonus, ctx);
    expect(all).toBeGreaterThan(0);
    expect(scoreEffects(bonus, { ...ctx, cities: 1 })).toBeCloseTo(all / 3, 6);
  });

  it('follows a queue that changes', () => {
    const { state, towns } = board([4], ['stonecraft', 'calendar', 'writing']);
    const first = (): PlannedRow => {
      const ctx = contextOf(state);
      return fillPlan(ctx, planOf(ctx))[0]!;
    };
    towns[0]!.queue = [{ kind: 'building', id: 'monument' }];
    bumpRevision(state);
    expect(first().building).toBe('monument');
    towns[0]!.queue = [{ kind: 'unit', id: 'warrior' }];
    bumpRevision(state);
    expect(first().unit).toBe('warrior');
  });
});

describe('the two purchases that no town makes', () => {
  /** A seat with towns, a purse and the card that opens the purchase. */
  function buyer(gold: number, card: 'theLongitudePrize' | 'merchantPrinces'): GameState {
    const { state } = board([6, 6], ['stonecraft', 'calendar', 'writing', 'letters', 'epicPoetry']);
    const player = playerById(state, 0)!;
    player.gold = gold;
    if (card === 'theLongitudePrize') {
      player.statecraft.doctrines.push(card);
      player.researching = 'husbandry' as never;
    } else {
      player.statecraft.orders.push(card as OrderId);
      player.statecraft.slots[0] = { card: card as OrderId } as never;
    }
    bumpRevision(state);
    return state;
  }

  /** What the seat's own turn does with the purchase, up to sixty decisions. */
  function buys(state: GameState, type: 'buyResearch' | 'purchaseGreatPersonOffer'): boolean {
    for (let step = 0; step < 60; step++) {
      const decision = nextBotDecision(state, 0);
      if (decision === null || decision.command.type === 'endTurn') return false;
      expect(applyCommand(state, decision.command).ok).toBe(true);
      if (decision.command.type === type) return true;
    }
    return false;
  }

  it('finishes a technology with gold when the purse is deep, and saves when it is not', () => {
    const rich = buyer(3000, 'theLongitudePrize');
    const want = contextOf(rich).wants.gold.find((row) => row.research !== undefined);
    expect(want).toBeDefined();
    expect(want!.worth).toBeGreaterThan(0);
    expect(buys(rich, 'buyResearch')).toBe(true);

    const poor = buyer(0, 'theLongitudePrize');
    expect(contextOf(poor).wants.gold.some((row) => row.research !== undefined)).toBe(false);
    expect(buys(poor, 'buyResearch')).toBe(false);
  });

  it('buys a great person with a deep purse, and saves when it is not', () => {
    const rich = buyer(6000, 'merchantPrinces');
    expect(contextOf(rich).wants.gold.find((row) => row.person !== undefined)?.worth).toBeGreaterThan(0);
    expect(buys(rich, 'purchaseGreatPersonOffer')).toBe(true);

    const poor = buyer(0, 'merchantPrinces');
    expect(contextOf(poor).wants.gold.some((row) => row.person !== undefined)).toBe(false);
    expect(buys(poor, 'purchaseGreatPersonOffer')).toBe(false);
  });

  it('counts the renown already banked as part of the price', () => {
    const fresh = buyer(6000, 'merchantPrinces');
    const near = buyer(6000, 'merchantPrinces');
    playerById(near, 0)!.renownPool = 30;
    bumpRevision(near);
    const worth = (state: GameState): number => contextOf(state).wants.gold.find((row) => row.person !== undefined)!.worth;
    expect(worth(near)).toBeLessThan(worth(fresh));
  });

  it('offers neither to a seat without the card', () => {
    const { state } = board([6, 6], ['stonecraft', 'calendar', 'writing', 'letters', 'epicPoetry']);
    playerById(state, 0)!.gold = 6000;
    bumpRevision(state);
    expect(contextOf(state).wants.gold.some((row) => row.person !== undefined || row.research !== undefined)).toBe(false);
  });
});

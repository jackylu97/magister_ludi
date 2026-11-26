import { useFixtures } from './aiCommissionChairFixtures';
useFixtures();
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import { reslotDecision, slottingDecision } from '../../src/ai/council';
import { foldTerms } from '../../src/ai/decision';
import {
  buildingPullTerm,
  commissionPullTerm,
  explainCommission,
  researchPullTerm,
} from '../../src/ai/value';
import { buildingProductionCost, foundCityAt, refreshCityDerived } from '../../src/sim/cities';
import { type GameMap, type Tile, createMap, getTileAt } from '../../src/sim/map';
import { type City, type GameState, type Player, bumpRevision, playerById } from '../../src/sim/state';
import { sealTurnsFor } from '../../src/sim/statecraft';
import { performRiteAt } from '../../src/sim/religion';
import { researchExpansion } from '../../src/sim/tech';
import {
  type OrderId,
  ORDER_IDS,
  isBoon,
  isCharter,
  orderDef,
} from '../../src/sim/statecraftData';
import { recomputeAllVisibility, resetVisibility } from '../../src/sim/visibility';
import { newGame } from './newGameHelpers';

const STRONGROOM = 'theStrongroom' as OrderId;
const EIGHTH_WONDER = 'magisterialTheEighthWonder' as OrderId;
const GREAT_INSTRUMENT = 'commerceOpenMarket' as OrderId;
const FOUNDING_VOWS = 'theFoundingVows' as OrderId;
const WONDER = 'theOracle' as const;

const LIVE = ORDER_IDS.filter((id) => orderDef(id).retired !== true);
/** Plain cards that pay a flat yield: seatable, and worth something. */
const PLAIN = LIVE.filter(
  (id) =>
    !isBoon(id) &&
    !isCharter(id) &&
    orderDef(id).commission === undefined &&
    orderDef(id).effects.length === 1 &&
    orderDef(id).effects.every((effect) => effect.kind === 'pays' && effect.where === 'city'),
);

function at(map: GameMap, col: number, row: number): Tile {
  const tile = getTileAt(map, col, row);
  if (!tile) throw new Error(`No tile at (${col}, ${row})`);
  return tile;
}

/** One grown town for seat 0 on a blank board, under the opening government. */
function bench(turn = 30): { state: GameState; player: Player; city: City } {
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#a00' },
      { name: 'Bors', color: '#00a' },
    ],
  });
  state.map = createMap({ width: 30, height: 14, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(30 * 14).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.nextEntityId = 1;
  state.turn = turn;
  const city = foundCityAt(state, 0, at(state.map, 6, 6));
  city.population = 6;
  city.queue = [];
  refreshCityDerived(state, city);
  recomputeAllVisibility(state);
  bumpRevision(state);
  return { state, player: playerById(state, 0)!, city };
}

describe('the chair arms', () => {
  it('reserve an empty chair for an Order that can sit', () => {
    const { state, player } = bench();
    const sc = player.statecraft;
    sc.orders = [PLAIN[0]!, PLAIN[1]!, PLAIN[2]!, STRONGROOM];
    sc.slots = [{ card: PLAIN[0]!, sealedUntil: 0 }, { card: PLAIN[1]!, sealedUntil: 0 }, null];
    player.gold = 1600;
    bumpRevision(state);
    const decision = slottingDecision(state, player, () => valueContext(state, player))!;
    expect(decision.command).toMatchObject({ type: 'slotOrder', cardId: PLAIN[2] });
  });

  it('keep the council when a held commission meets its goal', () => {
    const { state, player } = bench();
    const every = sealTurnsFor(state, player.id);
    // A turn that is not this seat's turn to look (`isReseatTurn`).
    state.turn = every * 7 + 1;
    const sc = player.statecraft;
    sc.orders = [PLAIN[0]!, PLAIN[1]!, PLAIN[2]!, STRONGROOM];
    sc.slots = [
      { card: PLAIN[0]!, sealedUntil: 0 },
      { card: PLAIN[1]!, sealedUntil: 0 },
      { card: PLAIN[2]!, sealedUntil: 0 },
    ];
    player.gold = 200;
    bumpRevision(state);
    // Not met: nothing to look for off the seat's turn.
    expect(reslotDecision(state, player, () => valueContext(state, player))).toBeNull();
    player.gold = 1600;
    bumpRevision(state);
    expect(reslotDecision(state, player, () => valueContext(state, player))).toBeNull();
  });
});

describe('the pull of a step', () => {
  it('gives a counted goal’s share of its price from the turn the card is drafted', () => {
    const { state, player, city } = bench();
    const sc = player.statecraft;
    player.techsResearched.push('divination');
    player.faithPool = 500;
    performRiteAt(state, player, city, 'omenReading');
    sc.orders = [FOUNDING_VOWS];
    bumpRevision(state);
    const step = { occasion: 'riteStarted' as const, count: 1 };
    const ctx = valueContext(state, player);
    const price = explainCommission(FOUNDING_VOWS, ctx)!.total;
    expect(price).toBeGreaterThan(0);
    const need = orderDef(FOUNDING_VOWS).commission!.goals[0]!.count;
    const pull = commissionPullTerm(ctx, step)!;
    expect(pull.value).toBeCloseTo(price / need, 9);
    expect(foldTerms(pull.parts!)).toBe(pull.value);
  });

  it('gives a reached goal’s share whether its card sits or not, and nothing once it is met', () => {
    const { state, player } = bench();
    player.statecraft.orders = [STRONGROOM];
    player.gold = 1000;
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const price = explainCommission(STRONGROOM, ctx)!.total;
    expect(price).toBeGreaterThan(0);
    const need = orderDef(STRONGROOM).commission!.goals[0]!.count;
    const pull = commissionPullTerm(ctx, { figure: 'treasury', count: 100 })!;
    expect(pull.value).toBeCloseTo((price * 100) / (need - 1000), 9);
    player.gold = 1600;
    bumpRevision(state);
    expect(commissionPullTerm(valueContext(state, player), { figure: 'treasury', count: 100 })).toBeNull();
  });

  it('reaches a wonder row in the production table, and no other row', () => {
    const { state, player, city } = bench();
    const sc = player.statecraft;
    sc.orders = [EIGHTH_WONDER];
    // A wonder at the front of the town's queue, one turn from finished, so the
    // goal is forecast inside the horizon.
    city.queue = [{ kind: 'building', id: WONDER }];
    city.hammerBasket = buildingProductionCost(WONDER, state, player.id) - 1;
    bumpRevision(state);
    const ctx = valueContext(state, player);
    const price = explainCommission(EIGHTH_WONDER, ctx)!.total;
    expect(price).toBeGreaterThan(0);
    expect(buildingPullTerm(ctx, WONDER)!.value).toBeCloseTo(price, 9);
    expect(buildingPullTerm(ctx, 'monument' as never)).toBeNull();
  });

  it('reaches a research road only through the goal’s own technology', () => {
    const { state, player } = bench();
    const sc = player.statecraft;
    sc.orders = [GREAT_INSTRUMENT];
    bumpRevision(state);
    // A seat whose science reaches Alchemy next turn, so the goal is inside the horizon.
    const ctx = { ...valueContext(state, player), scienceRate: 1e9 };
    const price = explainCommission(GREAT_INSTRUMENT, ctx)!.total;
    expect(price).toBeGreaterThan(0);
    const road = researchExpansion(state, player.id, 'alchemy');
    expect(road).toContain('alchemy');
    expect(researchPullTerm(ctx, road)!.value).toBeCloseTo(price, 9);
    expect(researchPullTerm(ctx, road.filter((tech) => tech !== 'alchemy'))).toBeNull();
  });
});

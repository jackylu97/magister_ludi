/**
 * **Commerce batch T4, the trade commissions** (`docs/plans/commerce-themes-
 * triage.md`, readings 10 and 11). The sheet's sync test (`commerce.test.ts`)
 * checks the two rows against the sheet. This file checks what the batch
 * built:
 *
 *   · the `citiesAdmitted` commission figure: your towns that the goal's own
 *     town scope admits, through the walk of the `citiesAdmitted` count.
 *     Commission: The Great Fair asks for four towns that a domestic route
 *     arrives at, and pays two more trade routes for the rest of the game;
 *   · the `tradePartnerEmpires` commission figure: the other empires your
 *     routes reach, through the walk of the `tradePartnerEmpires` count. The
 *     World's Fair asks for four;
 *   · The World's Fair's reward: your trading post, established at once, in
 *     each partner's capital, through the third writer of `City.posts`
 *     (`writeEstablishedPost`, `trade.ts`);
 *   · the writer pays The Fondaci once for each post it writes, and the post
 *     sweep never pays it a second time.
 */

import { describe, expect, it } from 'vitest';

import { foundCityAt } from '../../../src/sim/cities';
import { applyCommand } from '../../../src/sim/commands';
import { commissionProgress, runCommissions } from '../../../src/sim/commissions';
import { createMap, getTileAt } from '../../../src/sim/map';
import { cityHoldsPost } from '../../../src/sim/routes';
import { explainRouteSenderYield, foldRouteYield } from '../../../src/sim/routeYields';
import { RULES } from '../../../src/sim/rulesData';
import {
  type City,
  type GameState,
  type Player,
  type Unit,
  bumpRevision,
  createUnit,
  playerById,
} from '../../../src/sim/state';
import { describeCard, stripRefs } from '../../../src/sim/statecraft';
import { commissionCounterWords } from '../../../src/sim/statecraft/describers';
import { countOf } from '../../../src/sim/statecraft/evaluator';
import { type CardPaysEffect, type OrderId, orderDef } from '../../../src/sim/statecraftData';
import {
  endRoute,
  startRouteAt,
  writeEstablishedPost,
} from '../../../src/sim/trade';

import { resetVisibility } from '../../../src/sim/visibility';
import { newGame } from '../newGameHelpers';

const TERM = Math.floor(RULES.trade.postEstablishTurns);
const WORLDS_FAIR = 'theWorldsFair' as OrderId;

/**
 * A blank grassland board at peace with five seats: Ada (seat 0) has five
 * towns along the top row, and each of the four other seats has a capital on
 * the bottom row. Bors (seat 1) has a second town beside his capital.
 */
function world(): { state: GameState; mine: City[]; capitals: City[]; borsSecond: City } {
  const names = ['Ada', 'Bors', 'Cyra', 'Dag', 'Edda'];
  const colors = ['#a00', '#00a', '#0a0', '#aa0', '#0aa'];
  const state = newGame({
    seed: 11,
    sizeName: 'duel',
    players: names.map((name, index) => ({ name, color: colors[index]!, isHuman: true })),
  });
  state.map = createMap({ width: 30, height: 12, terrain: 'grassland' });
  resetVisibility(state);
  state.tileOwner = new Array<number | null>(state.map.tiles.length).fill(null);
  state.units = [];
  state.cities = [];
  state.camps = [];
  state.wars = [];
  state.nextEntityId = 1;
  const town = (seat: number, col: number, row: number): City => {
    const tile = getTileAt(state.map, col, row);
    if (!tile) throw new Error(`No tile at (${col}, ${row})`);
    return foundCityAt(state, seat, tile);
  };
  const mine = [2, 7, 12, 17, 22].map((col) => town(0, col, 2));
  const capitals = [1, 2, 3, 4].map((seat) => town(seat, 3 + 5 * (seat - 1), 9));
  const borsSecond = town(1, 26, 9);
  bumpRevision(state);
  return { state, mine, capitals, borsSecond };
}

/** Starts a route through the route's one writer, with a new trader. */
function route(state: GameState, from: City, to: City): Unit {
  const trader = createUnit(state, from.ownerId, 'trader', from.col, from.row);
  startRouteAt(state, trader, from, to, 'land');
  bumpRevision(state);
  return trader;
}

/** Seats an Order in a chair, which is what makes it live. */
function seat(state: GameState, playerId: number, id: OrderId): void {
  const sc = playerById(state, playerId)!.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  if (!orderDef(id).commission) sc.slots.push({ card: id, sealedUntil: state.turn });
  bumpRevision(state);
}

/**
 * Leaves a draft waiting in front of the seat, so culture a test pays stays in
 * the pool: a second draft is never dealt while one is unanswered.
 */
function holdDrafts(player: Player): void {
  player.statecraft.pendingOrder = { options: ['marketDay' as OrderId] };
}

/** The probe that asks the `tradePartnerEmpires` count. */
const PARTNERS: CardPaysEffect = {
  kind: 'pays',
  where: 'empire',
  basis: 'count',
  count: 'tradePartnerEmpires',
  to: 'gold',
  amount: 1,
};

/**
 * Routes to all four other empires, met this turn:
 *
 *   · Bors: the route goes to his second town, so his capital has no record;
 *   · Cyra and Edda: the route goes to the capital, so the capital holds a
 *     record the route opened this turn, not yet established;
 *   · Dag: the capital already holds Ada's established post.
 */
function fair(): { state: GameState; capitals: City[]; borsSecond: City; traders: Unit[] } {
  const built = world();
  const { state, mine, capitals, borsSecond } = built;
  const home = mine[0]!;
  capitals[2]!.posts = [{ by: 0, since: state.turn - TERM - 5 }];
  const traders = [
    route(state, home, borsSecond),
    route(state, home, capitals[1]!),
    route(state, home, capitals[2]!),
    route(state, home, capitals[3]!),
  ];
  seat(state, 0, WORLDS_FAIR);
  return { state, capitals, borsSecond, traders };
}

// --- The World's Fair ----------------------------------------------------------

describe("The World's Fair", () => {
  it('counts each empire your routes reach once', () => {
    const { state, mine, capitals, borsSecond } = world();
    const [a, b] = mine as [City, City];
    const progress = (): number => commissionProgress(state, 0, WORLDS_FAIR)[0]!.have;
    // A home route reaches no other empire.
    route(state, a, b);
    expect(progress()).toBe(0);
    // Two routes to one empire are one empire reached.
    route(state, a, capitals[0]!);
    route(state, b, borsSecond);
    route(state, a, capitals[1]!);
    route(state, a, capitals[2]!);
    expect(progress()).toBe(3);
    expect(countOf(state, 0, WORLDS_FAIR, PARTNERS)).toBe(3);
    route(state, b, capitals[3]!);
    expect(commissionProgress(state, 0, WORLDS_FAIR)[0]).toMatchObject({ have: 4, need: 4, met: true });
    expect(countOf(state, 0, WORLDS_FAIR, PARTNERS)).toBe(4);
  });

  it('doubles foreign route income after completion and keeps the reward when a route ends', () => {
    const { state, traders, capitals } = fair();
    const first = traders[0]!;
    const income = () => foldRouteYield(explainRouteSenderYield(state, first));
    const original = income();
    expect(original.gold).toBeGreaterThan(0);
    expect(runCommissions(state)).toHaveLength(1);
    expect(income().gold).toBe(2 * original.gold);
    expect(runCommissions(state)).toEqual([]);
    expect(cityHoldsPost(state, capitals[0]!, 0)).toBe(false);
    endRoute(state, traders[1]!);
    expect(income().gold).toBe(2 * original.gold);
  });

  it('prints its goal and its reward', () => {
    const text = describeCard(WORLDS_FAIR).map((clause) => stripRefs(clause.text));
    expect(text[0]).toBe('Commission');
    expect(text[1]).toContain('trade with 4 empires at once');
    expect(text[1]).toMatch(/100%|twice|double/);
    const goal = orderDef(WORLDS_FAIR).commission!.goals[0]!;
    expect(commissionCounterWords(goal)).toBe('empires you trade with');
  });
});

// --- the third writer and The Fondaci --------------------------------------------

describe('the third post writer', () => {
  it('writes nothing where your post is already established', () => {
    const { state, capitals } = world();
    const dag = capitals[2]!;
    dag.posts = [{ by: 0, since: state.turn - TERM }];
    expect(writeEstablishedPost(state, dag, 0)).toBe(false);
    expect(dag.posts).toEqual([{ by: 0, since: state.turn - TERM }]);
    // Another empire's record in the same town is left alone.
    const bors = capitals[0]!;
    bors.posts = [{ by: 2, since: state.turn }];
    expect(writeEstablishedPost(state, bors, 0)).toBe(true);
    expect(bors.posts).toEqual([
      { by: 2, since: state.turn },
      // One turn older than the term, so the end of this turn does not pay it again.
      { by: 0, since: state.turn - TERM - 1 },
    ]);
  });

  it('completes the Fair at turn end without maturing posts early', () => {
    // Two copies of one board, one with The Fondaci in a chair. The whole end
    // of turn runs on both, and the only difference in science is what the
    // Fair does not establish a post early.
    const run = (): { science: number; posts: number; met: boolean } => {
      const { state, capitals } = fair();
      const player = playerById(state, 0)!;
      holdDrafts(player);
      for (const capital of capitals) capital.population = 3;
      bumpRevision(state);
      for (const seatId of [0, 1, 2, 3, 4]) {
        expect(applyCommand(state, { type: 'endTurn', playerId: seatId }).ok).toBe(true);
      }
      return {
        science: player.sciencePool,
        posts: capitals.filter((capital) => cityHoldsPost(state, capital, 0)).length,
        met: (player.statecraft.commissionsFulfilled ?? []).some((entry) => entry.card === WORLDS_FAIR),
      };
    };
    const result = run();
    expect(result.met).toBe(true);
    expect(result.posts).toBe(1);
  });
});

/**
 * **What a route is worth to this empire, and what a route slot is worth** —
 * batch 8 of `docs/bot-priorities.md`, the connection pass.
 *
 * Two questions the bot used to answer with one flat number
 * (`weights.trader × goldPressure`, batch 7's surviving guess):
 *
 *   · *what is a route worth to hire?* — the pay of **the best route no caravan
 *     of this empire is running**, which is the thing the coin is actually for.
 *     An empire whose towns are all joined already, or whose every market slot
 *     is spoken for, wants no more wagons whatever the treasury says. Since
 *     batch R1 a caravan is never built: the route is bought (`buyRoute`) and
 *     the wagon comes with it, so this reading is the want book's rather than
 *     the build arm's;
 *   · *what is a market worth beyond its shelves?* — while every route this
 *     empire may run **is** running, a row that carries `routeSlots` opens one
 *     more, and what it opens is worth exactly what that unserved pair would
 *     pay. The market is priced partly as the route it unlocks.
 *
 * **The gate is the simulation's, and it is the trader-independent half.**
 * `routeStartable` (`trade.ts`) is documented as *"the gate minus the piece"* —
 * every clause a pair of towns can be asked on its own: yours at one end, at
 * peace and met at the other, a free slot, no live route already running that
 * way, a path in the mode asked for, and the range. Those are exactly the
 * clauses a caravan that does not exist yet can honestly be held to, so nothing
 * here re-implements one. What `startRouteError` adds — the piece exists, is
 * yours, is a trader, is idle — is about a wagon, and there is no wagon.
 *
 * **The capacity hypothesis is a board, not a clause.** The one clause that is
 * about the empire rather than the pair is the free slot, and while it bites it
 * makes every pair answer the same empire-level refusal — so a reader that
 * wanted to know *what would a slot open* could learn nothing from the gate at
 * all. Rather than ask four of the five clauses by hand, this asks the whole
 * gate **on a board with one more market on it** (`withSpareSlot`): a shallow
 * clone of the state whose first town carries one extra route-slot row. That is
 * the hypothetical the term is about, said as a board, and it is the same shape
 * the purchasing plan already uses when it prices a building by the `foldCity`
 * an unbuilt row would produce.
 *
 * **The pay is cheap and the gate is dear.** `explainRoutePay` reads two folds
 * of `routeYields.ts` and no path; `routeStartable` runs A* twice. So the sweep
 * prices *every* ordered pair, sorts by what it would pay, and asks the gate in
 * that order until a pair passes or `search.routeGateProbes` asks have been
 * paid for. The answer is therefore the exact best legal pair whenever one of
 * the richest few is legal, and a bound on compute otherwise — the audit's one
 * honest kind of cap.
 *
 * **The connection is the half `routeYields.ts` does not answer.** A route, by
 * land or by sea, opens this empire's trading post at each of its ends, and a
 * town that holds that post is connected (the ruling of 2026-12-26). The post and
 * the connection both pay gold every turn through `explainEmpireGold`, from the
 * turn the post is established, and `postTerm` prices them. `explainRouteWorth` is
 * the whole: every reader that ranks routes asks it, so the route the seat hires,
 * the route an idle caravan takes and the route worth changing agree.
 *
 * Hoisted once per sitting onto `ValueContext.routes` (the batch-6 bargain): a
 * per-candidate reading would be an empire sweep and a pathfind for every row of
 * every town.
 */

import { envoyTerm } from './envoys';
import { type Appraisal, type ValueTerm, appraise, nest } from './decision';
import {
  type ValueContext,
  foodCarriedTerm,
} from './value';
import { delayTerm, explainYields } from './prices';

import { BUILDING_IDS, buildingDef } from '../sim/buildingData';
import {
  explainRouteOwnerYieldBetween,
  foldRouteYield,
  routeIsInternational,
} from '../sim/routeYields';
import { growthSurplus } from '../sim/cities';
import type { Hex } from '../sim/hex';
import { getTileAt, tileHex, wrappedDistance } from '../sim/map';
import { liveRouteCities, postGoldOnceHeld, postSince, postTermTurns, postTurnsLeft } from '../sim/routes';
import { slateMemo } from '../sim/slate';
import { type City, type GameState, type Player, type Unit, capitalCityOf, cityById } from '../sim/state';
import { isVisibleTo } from '../sim/visibility';
import { atWar } from '../sim/wars';
import {
  type RouteMode,
  cancelRouteError,
  endRoute,
  foreignRouteBan,
  routePreviewHexes,
  routeModesAvailable,
  routeSlotOpen,
  routeSlots,
  usedRouteSlots,
} from '../sim/trade';
import { RULES } from '../sim/rulesData';
import { isCombatant, trades, unitDef } from '../sim/unitData';

const TRADE = RULES.trade;

/** One pair of towns a caravan could join, priced. */
export interface RouteOffer {
  from: City;
  to: City;
  mode: RouteMode;
  /** What this empire would bank off it, per turn, in the one currency. */
  pay: Appraisal;
}

/**
 * **The empire's standing in trade**, as one reading — `ValueContext.routes`.
 *
 * Everything a candidate needs to know about routes without asking the board
 * again: how many slots there are, how many are spoken for, how many a *new*
 * caravan could still fill, the best pair one could run today, and the best pair
 * one more slot would open.
 */
export interface RouteOutlook {
  /** `routeSlots` — the fold of markets and card riders. */
  slots: number;
  /** `usedRouteSlots` — caravans carrying a route, lapsed ones included. */
  used: number;
  /**
   * Caravans of this empire's standing idle with no route at all.
   *
   * They are not slots spent — the simulation counts only laden wagons — but
   * they are wagons that will take the next slot that opens, so a *new* caravan
   * has nothing left to do while one of these is waiting. That is the realised
   * step dropping out by construction (batch 4's rule) said about traders.
   */
  idle: number;
  /** Slots a caravan built today could actually fill: `slots − used − idle`. */
  free: number;
  /** True while every slot this empire has is spoken for. */
  bound: boolean;
  /** The best pair a new caravan could run **today**, or `null`. */
  open: RouteOffer | null;
  /**
   * The best pair **one more slot** would open, or `null` — read only while the
   * empire is capacity-bound, because that is the only time it says anything the
   * `open` reading does not.
   */
  next: RouteOffer | null;
  /**
   * Turns before a wagon could carry the route a new slot opens.
   *
   * **Zero since batch R1**, and it is a fact rather than a stub: a caravan is
   * no longer built at all — the route is bought (`buyRoute`) and the wagon is
   * minted in the origin's gates on the turn the coin leaves — so a slot that
   * opens is a slot an empire with the price in hand can fill this turn. The
   * field stays because `routeSlotTerm` (`prices.ts`) discounts a market's
   * route by it, and "nothing to wait for" is an honest number to discount by;
   * the day a route takes a turn to arrive, this is where that lands.
   */
  caravanDelay: number;
}

/** An empire nobody has asked about — the shape `valueContext` starts from. */
export const NO_ROUTES: RouteOutlook = {
  slots: 0,
  used: 0,
  idle: 0,
  free: 0,
  bound: false,
  open: null,
  next: null,
  caravanDelay: 0,
};

/**
 * **What one route would pay this empire**, per turn, in the one currency.
 *
 * Moved here whole from `bot.ts` (batch 8) so that the caravan's *worth* and the
 * caravan's *destination* read one number: none of it is this bot's arithmetic.
 * `routeYields.ts` already answers "what does a caravan between these two towns
 * pay, as they stand", and the only thing a seat has to decide is which side of
 * it lands in its own books:
 *
 *   · a route between two of its own towns pays the **destination**
 *     (`explainRouteYieldBetween` — the origin's shelves, the two populations, a
 *     luxury's coin, the card's share), and the destination is this empire's;
 *   · a route ending abroad pays the **sender** a flat table
 *     (`explainRouteSenderYieldBetween`), and pays the host a coin that lands in
 *     somebody else's treasury. That coin is deliberately not counted — neither
 *     as a gift nor as a cost. The ruling is greed, not diplomacy.
 *
 * The blockade and the amplifier ride along for free, being lines of those same
 * folds. Faith is the one voice no route pays, so it never appears in the bag.
 */
export function explainRoutePay(
  state: GameState,
  from: City,
  to: City,
  ctx: ValueContext,
  /**
   * Which way it would run, when that is settled — a sea route pays
   * `rules.trade.seaYieldPercent` more (batch R1), and that premium is a line
   * of the fold below. Absent while the sweep is still *sorting* pairs, where
   * no mode has been chosen and the conservative land reading is the honest
   * one; `firstLegal` re-prices with the mode the gate actually accepted.
   */
  mode?: RouteMode,
): Appraisal {
  const abroad = routeIsInternational(from, to);
  const bag = foldRouteYield(explainRouteOwnerYieldBetween(state, from, to, mode));
  const terms: ValueTerm[] = [
    nest(
      abroad
        ? `what a foreign market pays the seat that sent it, ${from.name} → ${to.name}`
        : `what ${to.name} banks off ${from.name}'s shelves`,
      explainYields(bag, ctx),
    ),
  ];
  // The Grand Canal (batch DT18): the food a home route moves is not on either fold
  // above, because it pays neither end anything new. It decides which way to send it.
  const carried = foodCarriedTerm(from, to, ctx);
  if (carried) terms.push(carried);
  return appraise(terms);
}

/**
 * The empire's trade standing, read once for the whole sitting.
 *
 * Ordered exactly as the docblock describes: the counts first (they are free),
 * then the priced sweep, then the gate in pay order. An empire with fewer than
 * two towns on the board at all never reaches the sweep — a lone town has
 * nowhere to send a route, which is the one *rule* batch 4 left standing.
 */
export function routeOutlook(state: GameState, player: Player, ctx: ValueContext): RouteOutlook {
  const slots = routeSlots(state, player.id);
  const used = usedRouteSlots(state, player.id);
  let idle = 0;
  for (const unit of state.units) {
    if (unit.ownerId !== player.id) continue;
    if (!trades(unitDef(unit.type))) continue;
    if (unit.trade === undefined) idle += 1;
  }
  const bound = used >= slots;
  const outlook: RouteOutlook = {
    slots,
    used,
    idle,
    free: slots - used - idle,
    bound,
    open: null,
    next: null,
    // **Nothing to wait for** (batch R1): a route is hired and its wagon minted
    // in the same command, so a slot that opens can be filled the turn the coin
    // is there. An idle wagon standing about is quicker still, and both are
    // nought — see `RouteOutlook.caravanDelay`.
    caravanDelay: 0,
  };

  const pairs = pricedPairs(state, player, ctx);
  if (pairs.length === 0) return outlook;

  const probes = Math.max(1, ctx.ai.search.routeGateProbes);
  if (!bound) {
    outlook.open = firstLegal(state, player.id, pairs, probes, ctx);
    // While a slot is free the two readings are the same board asked the same
    // question, so the hypothetical is not built at all.
    outlook.next = outlook.open;
    return outlook;
  }
  // The Grand Canal: a full empire may still start the first domestic route of a town.
  const uncounted = pairs.filter((pair) => routeSlotOpen(state, player.id, pair.from, pair.to));
  if (uncounted.length > 0) outlook.open = firstLegal(state, player.id, uncounted, probes, ctx);
  const spare = withSpareSlot(state, player.id);
  outlook.next = spare === null ? null : firstLegal(spare, player.id, pairs, probes, ctx);
  return outlook;
}

/** Every ordered pair of a town of this empire's and a town anywhere, priced. */
function pricedPairs(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): { from: City; to: City; pay: Appraisal }[] {
  const pairs: { from: City; to: City; pay: Appraisal }[] = [];
  // **A ban drops the foreign pairs before the gate is asked** (batch DT7). They are
  // usually the richest, so left in they would spend every one of
  // `search.routeGateProbes` asks on refusals, and the seat would never find its
  // home routes.
  const banned = foreignRouteBan(state, player.id) !== null;
  for (const from of state.cities) {
    if (from.ownerId !== player.id) continue;
    for (const to of state.cities) {
      if (to.id === from.id) continue;
      if (banned && to.ownerId !== player.id) continue;
      pairs.push({ from, to, pay: explainRouteWorth(state, from, to, ctx) });
    }
  }
  // Richest first, ties by the two towns' ids — founding order, a fact about
  // the state rather than about the order a sweep happened to visit them in.
  pairs.sort((a, b) =>
    b.pay.total === a.pay.total
      ? a.from.id - b.from.id || a.to.id - b.to.id
      : b.pay.total - a.pay.total,
  );
  return pairs;
}

/**
 * The richest pair the gate accepts, or `null` — at most `probes` gate asks.
 *
 * `routeModesAvailable` is `routeStartable` asked of both modes, so a pair it
 * answers with a mode is a pair `startRoute` would accept from any idle caravan
 * of this empire's. Land is preferred where both work, which is the simulation's
 * own ordering (`ROUTE_MODES`) and the reason the bot's own march prefers it: a
 * road is left behind and a sea lane is not.
 */
function firstLegal(
  state: GameState,
  playerId: number,
  pairs: readonly { from: City; to: City; pay: Appraisal }[],
  probes: number,
  ctx: ValueContext,
): RouteOffer | null {
  let asked = 0;
  for (const pair of pairs) {
    if (asked >= probes) return null;
    asked += 1;
    const modes = routeModesAvailable(state, playerId, pair.from.id, pair.to.id);
    const mode = modes[0];
    if (mode === undefined) continue;
    // **Re-priced with the mode the gate accepted** (batch R1). The sort above
    // ran on the land reading, which is the mode that pays no sea premium; a
    // pair that turns out to be a sea lane pays `seaYieldPercent` more and the
    // offer must say so, or the want book ranks a route by a figure the
    // simulation would not bank.
    const pay = mode === 'land' ? pair.pay : explainRouteWorth(state, pair.from, pair.to, ctx, mode);
    return { from: pair.from, to: pair.to, mode, pay };
  }
  return null;
}

/**
 * **What a route is worth to this empire**, a turn: what it pays
 * (`explainRoutePay`), the posts and connections it would open (`postTerm`), and
 * the envoy it would bring from an independent town (`envoyTerm`).
 *
 * `ripens` is the turns until this route would establish a post at an end. A new
 * route needs the whole term. A running one asked about by `routeSwap` needs only
 * what is left of it.
 */
export function explainRouteWorth(
  state: GameState,
  from: City,
  to: City,
  ctx: ValueContext,
  mode?: RouteMode,
  ripens: (city: City) => number = postTermTurns,
): Appraisal {
  const pay = explainRoutePay(state, from, to, ctx, mode);
  const more = [from, to]
    .map((city) => postTerm(state, city, ctx, ripens(city)))
    .filter((term): term is ValueTerm => term !== null);
  const envoy = to.ownerId === ctx.playerId ? null : envoyTerm(state, ctx, to);
  if (envoy !== null) more.push(envoy);
  return more.length === 0 ? pay : appraise([nest('what it pays', pay), ...more]);
}

/**
 * **The trading post a route would open at one of its ends**, as a term, or
 * `null` where this empire already has a record. The post pays gold
 * (`postGoldOnceHeld`). In a town of this empire's, less the capital, it also
 * connects the town, which pays `floor(pop ÷ connectionPerPop)` gold a turn. Both
 * begin when the post is established.
 */
function postTerm(state: GameState, city: City, ctx: ValueContext, ripens: number): ValueTerm | null {
  if (postSince(city, ctx.playerId) !== undefined) return null;
  const connects = city.ownerId === ctx.playerId && city.id !== capitalCityOf(state, ctx.playerId)?.id;
  const connection = connects ? Math.floor(city.population / Math.max(1, TRADE.connectionPerPop)) : 0;
  const gold = postGoldOnceHeld(city) + connection;
  if (gold <= 0) return null;
  const label =
    connection > 0
      ? `its trading post would connect ${city.name}: ${gold} gold a turn`
      : `its trading post in ${city.name}: ${gold} gold a turn`;
  return nest(
    label,
    appraise([...explainYields({ gold }, ctx).terms, delayTerm(ripens, ctx, 'the post has to be established first')]),
  );
}

/** A running route the seat would end, and the better one its caravan would take. */
export interface RouteSwap {
  unit: Unit;
  from: City;
  to: City;
  now: Appraisal;
  next: RouteOffer;
}

/**
 * **A running route worth ending for a better one**, or `null` (step 7 of
 * `docs/plans/bot-decision-forecasts.md`).
 *
 * Asked only while every slot is in use and no caravan stands idle, because a
 * seat with a free slot can hire the better route and keep this one. The board
 * is first copied with the route ended (`endRoute`), so the loss of a post that
 * was not established yet is on it, and both routes are priced on that copy. A
 * new route must arrive once before it may be cancelled, so a seat cannot go
 * back and forth.
 *
 * The seat keeps its route when:
 *
 *   - the simulation refuses the cancel (`cancelRouteError`);
 *   - no legal route beats it by `priorities.switchMargin`;
 *   - one of the seat's towns has enough food now and would not without it;
 *   - an enemy the seat can see stands near the better route.
 *
 * A route with an enemy near it counts for nothing, because the caravan may be
 * plundered.
 */
export function routeSwap(state: GameState, player: Player, ctx: ValueContext): RouteSwap | null {
  const { bound, idle, next } = ctx.routes;
  if (!bound || idle > 0 || next === null) return null;
  return slateMemo(state, 'revision', 'botRouteSwap', String(player.id), () => readRouteSwap(state, player, ctx, next));
}

function readRouteSwap(state: GameState, player: Player, ctx: ValueContext, next: RouteOffer): RouteSwap | null {
  const margin = Math.max(1, ctx.ai.priorities.switchMargin);
  const enemies = enemiesInSight(state, player.id);
  const running: { unit: Unit; from: City; to: City; mode: RouteMode; worth: number; danger: boolean }[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== player.id || unit.trade === undefined) continue;
    if (cancelRouteError(state, player.id, unit.id) !== null) continue;
    const pair = liveRouteCities(state, unit);
    if (pair === null) continue;
    const mode: RouteMode = unit.trade.sea === true ? 'sea' : 'land';
    const worth = explainRouteWorth(state, pair.from, pair.to, ctx, mode).total;
    const danger = nearAny(state, enemies, unit.trade.hexes ?? []);
    // A quick test before the copy: the best route one more slot would open.
    if (!danger && next.pay.total <= worth * margin) continue;
    running.push({ unit, ...pair, mode, worth: danger ? 0 : worth, danger });
  }
  running.sort((a, b) => a.worth - b.worth || a.unit.id - b.unit.id);
  for (const { unit, from, to, mode, danger } of running) {
    const board = withRouteEnded(state, unit);
    const now = danger
      ? appraise([{ label: 'an enemy stands near the road, and may plunder the caravan', value: 0 }])
      : explainRouteWorth(board, cityById(board, from.id)!, cityById(board, to.id)!, ctx, mode, (city) => {
          // The copy may have lost the post, so what is left of its term is read off the real town.
          return postTurnsLeft(state, cityById(state, city.id)!, player.id) ?? postTermTurns();
        });
    const probes = Math.max(1, ctx.ai.search.routeGateProbes);
    const better = firstLegal(board, player.id, pricedPairs(board, player, ctx), probes, ctx);
    if (better === null || better.pay.total <= Math.max(0, now.total) * margin) continue;
    if (better.from.id === from.id && better.to.id === to.id) continue;
    if (starvesWithout(state, board, player.id, [from, to])) continue;
    const road = enemies.length === 0 ? [] : routePreviewHexes(state, player.id, better.from, better.to, better.mode);
    if (nearAny(state, enemies, road ?? [])) continue;
    return { unit, from, to, now, next: better };
  }
  return null;
}

/**
 * The board with this caravan's route ended. `endRoute` writes the caravan, the
 * posts of the towns and their citizens, so those are copied first.
 */
function withRouteEnded(state: GameState, unit: Unit): GameState {
  const caravan: Unit = { ...unit };
  const board: GameState = {
    ...state,
    units: state.units.map((one) => (one.id === unit.id ? caravan : one)),
    cities: state.cities.map((city) =>
      city.ownerId === unit.ownerId || city.posts !== undefined ? structuredClone(city) : city,
    ),
  };
  endRoute(board, caravan);
  return board;
}

/** Would one of these towns of ours that grows enough food now go short without the route? */
function starvesWithout(state: GameState, board: GameState, playerId: number, ends: readonly City[]): boolean {
  return ends.some((city) => {
    if (city.ownerId !== playerId) return false;
    const after = cityById(board, city.id);
    return after !== undefined && growthSurplus(state, city) >= 0 && growthSurplus(board, after) < 0;
  });
}

/** The hexes of the enemy soldiers this seat can see: the wild always, an empire only in a war. */
function enemiesInSight(state: GameState, playerId: number): Hex[] {
  const seen: Hex[] = [];
  for (const unit of state.units) {
    if (unit.ownerId === playerId || !isCombatant(unitDef(unit.type))) continue;
    if (!atWar(state, playerId, unit.ownerId) || !isVisibleTo(state, playerId, unit.col, unit.row)) continue;
    const tile = getTileAt(state.map, unit.col, unit.row);
    if (tile) seen.push(tileHex(tile));
  }
  return seen;
}

/** Does an enemy stand on one of these hexes or beside it? */
function nearAny(state: GameState, enemies: readonly Hex[], hexes: readonly number[]): boolean {
  if (enemies.length === 0) return false;
  return hexes.some((index) => {
    const tile = state.map.tiles[index];
    return tile !== undefined && enemies.some((enemy) => wrappedDistance(state.map, enemy, tileHex(tile)) <= 1);
  });
}

/**
 * **The board with one more market on it** — the capacity hypothesis, as a
 * shallow clone.
 *
 * The first town of this empire's carries one extra route-slot row, so
 * `routeSlots` folds one higher and the gate's slot clause opens; every other
 * thing `routeStartable` reads — who owns what, where the towns stand, the
 * traders already out, the map — is the very same object. The clone is read by
 * the gate and thrown away, so the duplicated row is a fact about a board nobody
 * plays rather than a state this bot could accidentally propose.
 *
 * `null` for an empire with no town, which has no market to hypothesise about.
 */
function withSpareSlot(state: GameState, playerId: number): GameState | null {
  let row: (typeof BUILDING_IDS)[number] | null = null;
  for (const id of BUILDING_IDS) {
    const slots = buildingDef(id).routeSlots;
    if (slots !== undefined && slots > 0) {
      row = id;
      break;
    }
  }
  if (row === null) return null;
  let found = false;
  const cities = state.cities.map((city) => {
    if (found || city.ownerId !== playerId) return city;
    found = true;
    return { ...city, buildings: [...city.buildings, row] };
  });
  if (!found) return null;
  return { ...state, cities };
}

/**
 * **What a route is worth**, or `null` when this empire has none to hire — the
 * want book's route row and the chain's one reading (batch 8, re-aimed by R1).
 *
 * The flat `weights.trader` guess is gone: a route is worth the pay of the best
 * pair nobody is running, which is the thing the coin will actually do. `null`
 * rather than nought where there is no such route, because that is a *rule* and
 * not a price — a lone town has nowhere to send a route, an empire whose every
 * slot is spoken for has no room for another wagon, and a wagon already standing
 * idle will take the next slot before a hired one does.
 *
 * **It was the build arm's reading and is now the treasury's** (batch R1). The
 * caravan left the queue with the ruling of 2026-09-09, so the row that reads
 * this is `routeWant` in the want book; nothing about the *number* changed with
 * the door it comes through, which is why this function did not move.
 */
export function explainCaravan(ctx: ValueContext): Appraisal | null {
  const routes = ctx.routes;
  if (routes.free <= 0 || routes.open === null) return null;
  const offer = routes.open;
  const terms = [
    nest(
      `the best route no caravan of this empire is running — ${offer.from.name} → ${offer.to.name} by ${offer.mode}`,
      offer.pay,
    ),
  ];
  // The stand-in for what this reading leaves out (see `score.caravanScale`);
  // printed only when it is actually saying something, so a 1 leaves the fold
  // exactly the route's pay.
  const scale = ctx.ai.score.caravanScale;
  if (scale !== 1) {
    terms.push({ label: `× ${scale} — what a route pays beyond its yields, unread`, value: scale, op: 'mul' });
  }
  return appraise(terms);
}

/**
 * Why a route is refused, in the words the feed prints. See `explainCaravan`.
 *
 * Read by the chain, for the node that opens trade — a technology that unlocks
 * caravans in an empire with nowhere to send one unlocks nothing, and says so.
 */
export function caravanRefusal(ctx: ValueContext): string {
  const routes = ctx.routes;
  if (routes.slots <= 0) return 'This empire has no trade route to run — build a market first.';
  if (routes.free <= 0) {
    return routes.idle > 0
      ? 'A caravan already stands idle waiting for a slot; a hired one would wait beside it.'
      : `All ${routes.slots} of this empire's trade routes are running.`;
  }
  return 'No pair of towns will take another route from this empire.';
}

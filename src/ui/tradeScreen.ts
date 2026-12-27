/**
 * **Caravans and Roads**: a chart of towns beside a route book (layout C of the
 * second pass, chosen by the user on 2026-11-26; `docs/flags.md`, "Foreign
 * courts and Caravans").
 *
 * The screen has three parts:
 *
 *   · **The chart** (`caravanChart.ts`): the seat's explored land, its roads,
 *     the running routes, and the towns it knows, at their true places. Press a
 *     town of yours and it becomes the origin: the towns it can reach stay
 *     bright and the rest fade. Press a bright town and that route is chosen.
 *   · **The route book**, two tabs. "Send a caravan" lists candidates in five
 *     kinds (Richest, Feeds a town, Connects a town, Science and culture, Foreign
 *     partners), several in each, ranked. A chosen route shows what each end
 *     gets, land or sea, how far, and its road, with one Send. "Running" lists
 *     the routes that run, with what each pays, the turns it has run, its road
 *     and Cancel.
 *   · **The Posts tab** lists the seat's own towns first, each connected, being
 *     connected or not connected, and then its trading posts abroad (the ruling
 *     of 2026-12-26: a connected town is a town with your trading post).
 *   · **The roads strip** at the foot: the hexes laid and the road bill, from
 *     `explainEmpireGold`'s own line.
 *
 * The user's rulings on the second pass, each kept here:
 *
 *   · the chart shows only what the seat has explored (`chartTowns`,
 *     `chartGround`);
 *   · no caravan badges on the chart; an idle caravan is named in the book;
 *   · the chart zooms (wheel, pinch, drag, + - 0);
 *   · no door to the deals (it stays on Foreign courts), and no route totals in the head;
 *   · the price of a hire is on the hire button only;
 *   · an end of a route that gets nothing is not printed (`routeEnds`).
 *
 * And the ruling on the first mock-ups: **the paving preview treats every
 * running route's road as already laid**. `freshHexes` counts only hexes no
 * running route will pave. In the same way "Connects a town" leaves out a town
 * that a running route is connecting (`readRouteNetwork`). This changes a
 * recommendation, not a rule.
 *
 * **One reading.** Every pair is priced by `readRoutes` and nothing else, once
 * a revision. The candidate lists are worked out for the chosen origin only, or
 * for the kind on show when no origin is chosen.
 *
 * The pure half is everything above `createTradeScreen`, for `figures.ts`'
 * reason: a ranking, an end of a route, a command's ids are the part that can
 * be quietly wrong, so each is a function somebody can call.
 */

import {
  type RouteMode,
  type RouteYieldLine,
  type TradeGoldLine,
  ROUTE_MODES,
  explainEmpireGold,
  explainRouteHomeShareBetween,
  explainRouteOwnerYieldBetween,
  explainRouteSenderYield,
  explainRouteSlots,
  explainRouteYield,
  explainRouteYieldBetween,
  foldRouteYield,
  idleTraders,
  routeCities,
  routeIsInternational,
  routeIsLive,
  cancelRouteError,
  runningRoutes as countRunningRoutes,
  usedRouteSlots,
} from '../sim/trade';
import {
  type RouteLeg,
  type RouteNetwork,
  type RouteReadingRow,
  type RoutesReading,
  foldOnRevision,
  readCity,
  readRouteNetwork,
  readRoutes,
} from '../sim/readings';
import {
  emptyCityYields,
  explainFoodCarried,
  foodAlongRoute,
  growthSurplus,
  growthThreshold,
  turnsToFill,
} from '../sim/cities';
import { explainEmpireIncomeShares } from '../sim/yields/empire';
import { foldCity } from '../sim/yields/town';
import { routePrice } from '../sim/purchase';
import { anyCardDef, cardSurplusCarrier, describeCard, faithPaysForGold, liveEffects, spendableGold } from '../sim/statecraft';
import type { CardId } from '../sim/statecraftData';
import { hasMetSeat } from '../sim/diplomacy';
import { getTileAt, offsetToAxial, tileIndex, wrappedDistance } from '../sim/map';
import { routeAge } from '../sim/routes';
import { RULES } from '../sim/rulesData';
import { type City, type GameState, capitalCityOf, playerById, isBarbarian } from '../sim/state';
import { seatPeople } from '../sim/leaderData';
import { cityDisplayName } from './cityDisplay';
import { YIELD_GLYPH, figure, signedFigure } from './figures';
import {
  type PostReading,
  type PostStatus,
  NO_ROUTE_CAPACITY,
  connectionReading,
  hasFreeRouteSlot,
  postReading,
  routeFigures,
  tradeFigureRuns,
} from './tradeLines';

export { type PostReading, type PostStatus, postReading };
import { setYieldText, splitYieldText } from './yieldMark';
import { createModalShell } from './modalShell';
import { element } from './dom';
import { stripRefs } from './keywords';
import {
  type CaravanChart,
  type ChartLine,
  type ChartScene,
  type ChartTown,
  type ChartTownState,
  chartTowns,
  createCaravanChart,
  townIsCharted,
} from './caravanChart';
import './tradeScreen.css';

// --- the running half -------------------------------------------------------

/** One caravan of this seat that is carrying a route. See `runningRoutes`. */
interface RunningRoute {
  unitId: number;
  /** Where the piece is standing right now. */
  col: number;
  row: number;
  fromCityId: number;
  toCityId: number;
  fromName: string;
  toName: string;
  /** True when the far end is another empire's town. */
  abroad: boolean;
  /** The route's own mode, off `Unit.trade`. A running route's mode is settled. */
  mode: RouteMode;
  /** "+3🌾 +2⚙ +1💰", or "nothing yet": what the seat takes. */
  figures: string;
  /** The lines `figures` is the fold of: the hover ledger. */
  lines: RouteYieldLine[];
  /**
   * **Why this route may not be cancelled yet**, or `null` when it may:
   * `cancelRouteError`'s own sentence (batch TR2). A route may be cancelled only
   * after its caravan has reached the far town once.
   */
  cancelBlock: string | null;
  /** Gold this route alone pays, for the ledger's fold. */
  gold: number;
  /** The turns since the route opened, or `null` for a route with no date. */
  age: number | null;
  /** "Uruk ⇄ Nippur · +3🌾 +2⚙ +1💰". */
  text: string;
}

/**
 * Every caravan of this seat that is carrying a route, in `state.units` order.
 *
 * A route has no term since batch TR2, so a route runs until it is cancelled
 * here, or a war, a plunder or a lost town ends it.
 */
export function runningRoutes(state: GameState, playerId: number): RunningRoute[] {
  const rows: RunningRoute[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const route = unit.trade;
    if (route === undefined) continue;
    const pair = routeCities(state, unit);
    const fromName = pair ? cityDisplayName(state, pair.from) : 'a lost city';
    const toName = pair ? cityDisplayName(state, pair.to) : 'a lost city';
    // The seat's own take: for a route abroad the sender's fold, not the host's.
    const foreign = pair !== null && routeIsInternational(pair.from, pair.to);
    const lines = foreign
      ? explainRouteSenderYield(state, unit)
      : explainRouteYield(state, unit);
    const fold = foldRouteYield(lines);
    const figures = routeFigures(fold);
    rows.push({
      unitId: unit.id,
      col: unit.col,
      row: unit.row,
      fromCityId: route.from,
      toCityId: route.to,
      fromName,
      toName,
      abroad: foreign,
      mode: route.sea === true ? 'sea' : 'land',
      figures,
      lines,
      cancelBlock: cancelRouteError(state, playerId, unit.id),
      gold: fold.gold,
      age: routeAge(state, route) ?? null,
      text: `${fromName} ⇄ ${toName} · ${figures}`,
    });
  }
  return rows;
}

/** One line of the treasury's trade ledger. */
interface TradeLedgerLine {
  source: string;
  /** Signed gold. The one voice the ledger totals. */
  gold: number;
  /** The figures the line is shown with: a route quotes all its voices. */
  figures: string;
}

/** The ledger: the lines, and the gold they fold to. */
interface TradeLedger {
  lines: TradeLedgerLine[];
  /** The fold, and the only sum of one. */
  total: number;
  used: number;
  slots: number;
  /** "2 / 3". */
  chip: string;
}

/**
 * What trade is paying this empire, as the ordered list the total is the fold of
 * (rule 5).
 *
 * One line per running route, then `explainEmpireGold`'s lines, then the share
 * a card takes of the income (The Contented City, batch DT20). Gold is the one
 * voice that totals, because it is the one voice every source here shares.
 * The screen no longer prints this (the user, 2026-11-26: "this route yield
 * also not needed"); the treasury's other readers still ask it.
 */
export function tradeLedger(
  state: GameState,
  playerId: number,
  // The empire-scale lines, asked once (2026-08-29).
  empire: readonly TradeGoldLine[] = explainEmpireGold(state, playerId) as readonly TradeGoldLine[],
): TradeLedger {
  const lines: TradeLedgerLine[] = [];
  const routes = runningRoutes(state, playerId);
  for (const route of routes) {
    lines.push({
      source: `${route.fromName} ⇄ ${route.toName}`,
      gold: route.gold,
      figures: route.figures,
    });
  }
  for (const line of empire) {
    lines.push({
      source: line.source,
      gold: line.gold,
      figures: `${signedFigure(line.gold)}${YIELD_GLYPH.gold}`,
    });
  }
  let total = 0;
  for (const route of routes) total += route.gold;
  for (const line of empire) total += line.gold;
  let income = 0;
  for (const route of routes) income += route.gold;
  for (const line of empire) if (line.kind === 'income') income += line.gold;
  for (const share of explainEmpireIncomeShares(state, playerId, { ...emptyCityYields(), gold: income })) {
    lines.push({
      source: share.source,
      gold: share.gold,
      figures: `${signedFigure(share.gold)}${YIELD_GLYPH.gold}`,
    });
    total += share.gold;
  }
  const slots = explainRouteSlots(state, playerId).reduce((sum, line) => sum + line.slots, 0);
  const used = usedRouteSlots(state, playerId);
  return { lines, total, used, slots, chip: `${figure(used)} / ${figure(slots)}` };
}

// --- the trading posts ----------------------------------------------------------

/**
 * What a connected town of this size pays the treasury each turn: its connection
 * gold and its trading post's gold, before cards. The capital pays no connection
 * gold, so ask `postGoldAtSize` about it.
 */
export function connectedGoldAtSize(city: City): number {
  return connectionGold(city) + postGoldAtSize(city);
}

/** What an established, paying post in a town of this size pays each turn (`postGold`'s own sum). */
export function postGoldAtSize(city: City): number {
  return RULES.trade.postGold + (connectionGold(city) * RULES.trade.postConnectionPercent) / 100;
}

/** "in 6 turns". */
function inTurns(turns: number): string {
  return `in ${figure(turns)} ${turns === 1 ? 'turn' : 'turns'}`;
}

/**
 * The sentence a running route prints about the posts at its two ends.
 *
 * It says which posts are established, which are still to come and in how
 * many turns, and what a cancel would lose. A post that is not yet established
 * is lost only when the seat's last route to that town ends (`closePost`,
 * `trade.ts`), so `lastRouteTo` says whether this route is the last one.
 */
export function runningPostWords(
  state: GameState,
  seat: number,
  from: City,
  to: City,
  lastRouteTo: (cityId: number) => boolean,
): string {
  const ends = [from, to].map((city) => ({ city, post: postReading(state, city, seat) }));
  const done = ends.filter((end) => end.post !== null && end.post.status !== 'growing');
  const coming = ends.filter((end) => end.post !== null && end.post.status === 'growing');
  const parts: string[] = [];
  if (done.length === 2) {
    parts.push(`Posts established in ${from.name} and ${to.name}. You can move this caravan and keep both.`);
  } else if (done.length === 1) {
    const only = coming.length === 0 ? ' You can move this caravan and keep the post.' : '';
    parts.push(`Post established in ${done[0]!.city.name}.${only}`);
  }
  if (coming.length > 0) {
    const same = coming.length === 2 && coming[0]!.post!.turnsLeft === coming[1]!.post!.turnsLeft;
    if (same) {
      parts.push(`Posts in ${from.name} and ${to.name} ${inTurns(coming[0]!.post!.turnsLeft)}.`);
    } else {
      for (const end of coming) parts.push(`Post in ${end.city.name} ${inTurns(end.post!.turnsLeft)}.`);
    }
    const lost = coming.filter((end) => lastRouteTo(end.city.id));
    if (lost.length === 2) parts.push('If you cancel now, you lose both.');
    else if (lost.length === 1) {
      parts.push(
        coming.length === 1
          ? 'If you cancel now, you lose it.'
          : `If you cancel now, you lose the post in ${lost[0]!.city.name}.`,
      );
    }
  }
  return parts.join(' ');
}

/** Is this one of the seat's own towns that is not its capital? Only those need connecting. */
function needsConnecting(state: GameState, seat: number, city: City): boolean {
  return city.ownerId === seat && city.id !== capitalCityOf(state, seat)?.id;
}

/**
 * The sentence a route on offer prints about the posts it would open, or
 * `null` when the seat already holds an established post at both ends. A post in
 * one of the seat's own towns reads as the town being connected, except in the
 * capital, which is always connected.
 */
export function candidatePostWords(state: GameState, seat: number, from: City, to: City): string | null {
  const term = `${figure(RULES.trade.postEstablishTurns)} turns`;
  const none = [from, to].filter((city) => postReading(state, city, seat) === null);
  const joins = none.filter((city) => needsConnecting(state, seat, city));
  const fresh = none.filter((city) => !joins.includes(city));
  const coming = [from, to]
    .map((city) => ({ city, post: postReading(state, city, seat) }))
    .filter((end) => end.post !== null && end.post.status === 'growing');
  const parts: string[] = [];
  if (joins.length > 0) parts.push(`Connects ${namesList(joins.map((city) => city.name))} in ${term}.`);
  if (fresh.length === 2) parts.push(`Opens posts in ${from.name} and ${to.name}, established in ${term}.`);
  else if (fresh.length === 1) parts.push(`Opens a post in ${fresh[0]!.name}, established in ${term}.`);
  for (const end of coming) {
    parts.push(
      needsConnecting(state, seat, end.city)
        ? `${end.city.name} is connected ${inTurns(end.post!.turnsLeft)}.`
        : `Your post in ${end.city.name} is established ${inTurns(end.post!.turnsLeft)}.`,
    );
  }
  return parts.length === 0 ? null : parts.join(' ');
}

/** One seated card that reads trading posts, for the Posts tab. */
export interface PostCard {
  card: CardId;
  name: string;
  /** What the card does, in the describers' own words. */
  text: string;
}

/** The marks in a card's effect rows that mean the card reads trading posts. */
const POST_EFFECT = /holdsPost|[pP]ostCit|postsLend|postsSee|postEstablished|merchantsOpenPosts/;

/**
 * The cards in force for this seat that read trading posts, once each, in the
 * order the law lists them. A card pays for a post in its own way (a route, an
 * Academy, a payout once), so the Posts tab names the card and its text rather
 * than a figure for each town.
 */
export function postCards(state: GameState, seat: number): PostCard[] {
  const out: PostCard[] = [];
  for (const entry of liveEffects(state, seat)) {
    if (!POST_EFFECT.test(JSON.stringify(entry.effect))) continue;
    if (out.some((one) => one.card === entry.card)) continue;
    out.push({
      card: entry.card,
      name: anyCardDef(entry.card).name,
      text: describeCard(entry.card).map((line) => stripRefs(line.text)).join(' '),
    });
  }
  return out;
}

/** One of the seat's own towns, in the "Connected towns" part of the Posts tab. */
export interface ConnectedTownRow {
  city: City;
  capital: boolean;
  status: 'connected' | 'connecting' | 'apart';
  /** The seat's trading post in the town. `null` in a capital with none, and in a town that is not connected. */
  post: PostReading | null;
  /** The gold a turn it pays now, or will pay when its post is established. */
  gold: number;
  /** How that gold is made up, for the hover. */
  goldTitle: string;
}

/**
 * The seat's own towns for the Posts tab: the capital, then the connected towns,
 * then the towns being connected with the soonest first, then the towns that are
 * not connected. Ties keep the towns' founding order.
 */
export function connectedTownRows(state: GameState, seat: number): ConnectedTownRow[] {
  const rows: ConnectedTownRow[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== seat) continue;
    const post = postReading(state, city, seat);
    const reading = connectionReading(state, city, seat)!;
    const isCapital = reading.status === 'capital';
    const status = reading.status === 'capital' ? 'connected' : reading.status;
    const lines: { words: string; gold: number }[] = [];
    if (!isCapital) {
      lines.push({ words: `City connection of ${figure(city.population)} citizens`, gold: connectionGold(city) });
    }
    if (post?.status !== 'paused' && (post !== null || !isCapital)) {
      lines.push({ words: 'Trading post', gold: postGoldAtSize(city) });
    }
    rows.push({
      city,
      capital: isCapital,
      status,
      post,
      gold: lines.reduce((sum, line) => sum + line.gold, 0),
      goldTitle: lines.map((line) => `${line.words} ${signedFigure(line.gold)} gold`).join('\n'),
    });
  }
  const order = { connected: 0, connecting: 1, apart: 2 } as const;
  rows.sort(
    (a, b) =>
      Number(b.capital) - Number(a.capital) ||
      order[a.status] - order[b.status] ||
      (a.post?.turnsLeft ?? 0) - (b.post?.turnsLeft ?? 0) ||
      a.city.id - b.city.id,
  );
  return rows;
}

/** One trading post abroad, for the Posts tab. */
export interface PostRow {
  city: City;
  post: PostReading;
  /** How the post's gold is made up, for the hover. `null` unless it pays. */
  goldTitle: string | null;
}

/**
 * Every foreign town where this seat has a trading post, for the Posts tab:
 * established first, then paused, then the posts still to come with the
 * soonest first. Ties keep the towns' founding order.
 */
export function postRows(state: GameState, seat: number): PostRow[] {
  const order: Record<PostStatus, number> = { established: 0, paused: 1, growing: 2 };
  const rows: PostRow[] = [];
  for (const city of state.cities) {
    if (city.ownerId === seat) continue;
    const post = postReading(state, city, seat);
    if (post === null) continue;
    let goldTitle: string | null = null;
    if (post.status === 'established') {
      const share = post.gold - RULES.trade.postGold;
      goldTitle =
        `Trading post ${signedFigure(RULES.trade.postGold)} gold\n` +
        `${figure(RULES.trade.postConnectionPercent)}% of a city connection to ${figure(city.population)} citizens ${signedFigure(share)} gold`;
    }
    rows.push({ city, post, goldTitle });
  }
  rows.sort(
    (a, b) =>
      order[a.post.status] - order[b.post.status] ||
      a.post.turnsLeft - b.post.turnsLeft ||
      a.city.id - b.city.id,
  );
  return rows;
}

/**
 * The Posts tab's figures for the line above the tables: the towns connected
 * (the capital counted), those being connected, the posts abroad, and what the
 * treasury's own two lines pay for them (`empire` is `explainEmpireGold`'s list).
 */
export function postsTally(
  state: GameState,
  seat: number,
  empire: readonly TradeGoldLine[],
): { connected: number; connecting: number; abroad: number; gold: number } {
  const own = connectedTownRows(state, seat);
  const gold = empire
    .filter((line) => line.source.startsWith('Connected towns') || line.source.startsWith('Trading posts abroad'))
    .reduce((sum, line) => sum + line.gold, 0);
  return {
    connected: own.filter((row) => row.status === 'connected').length,
    connecting: own.filter((row) => row.status === 'connecting').length,
    abroad: postRows(state, seat).length,
    gold,
  };
}

/** How many trading posts the seat has, at home and abroad, those still being established included. */
function postCount(state: GameState, seat: number): number {
  return state.cities.filter((city) => postReading(state, city, seat) !== null).length;
}

// --- the screen's one reading, and what hangs off it --------------------------

/**
 * Everything the screen is a function of, gathered once per paint.
 *
 * `readRoutes` is the subject. `readRouteNetwork` is the running routes with
 * their paths and the roads they will lay. The rest is the purse and the idle
 * caravans.
 */
export interface TradeContext {
  state: GameState;
  seat: number;
  reading: RoutesReading;
  /**
   * The reading's rows, less the pairs this seat may not be told about: a town
   * of an empire it has not met, the wild's towns, and a town on ground the
   * seat has never explored (`townIsCharted`, the chart's fog rule).
   */
  rows: readonly RouteReadingRow[];
  /** The treasury. */
  gold: number;
  /**
   * **What the purse may spend on a hire**: the sim's own figure
   * (`spendableGold`), which the purchase gate asks too, so the screen never
   * refuses a hire the reducer would take (Letters of Credit, batch T6).
   */
  spendable: number;
  /**
   * The faith price of a hire and the faith to pay it with, when faith may pay
   * (The Commendams). `null` for every other seat, and then no choice is drawn.
   */
  faith: { price: number; spendable: number } | null;
  /** The running routes, their paths, and the roads they will lay. */
  network: RouteNetwork;
  /** Ids of this seat's towns that a running route is connecting (`RouteNetwork.connecting`). */
  connecting: ReadonlySet<number>;
  /** The tile indices of every town's centre: a junction, never a hex to pave. */
  centres: ReadonlySet<number>;
  /** True while the empire has a route slot to spend. */
  slotFree: boolean;
  /**
   * **The caravans already bought and standing with no route**, by id, in
   * `state.units` order, lowest id first (R4). A Send uses the first before it
   * hires.
   */
  idleCarts: readonly number[];
}

export function tradeContext(state: GameState, seat: number): TradeContext {
  const reading = readRoutes(state, seat);
  const rows = reading.rows.filter(
    (row) => partnerIsVisible(state, seat, row.to) && townIsCharted(state, seat, row.to),
  );
  const network = readRouteNetwork(state, seat);
  return {
    state,
    seat,
    reading,
    rows,
    gold: playerById(state, seat)?.gold ?? 0,
    spendable: spendableGold(state, seat),
    faith: faithPaysForGold(state, seat)
      ? { price: routePrice(state, seat, undefined, 'faith'), spendable: playerById(state, seat)?.faithPool ?? 0 }
      : null,
    network,
    connecting: new Set(network.connecting),
    centres: new Set(state.cities.map((city) => tileIndex(state.map, city.col, city.row))),
    slotFree: hasFreeRouteSlot(state, seat),
    idleCarts: idleTraders(state, seat).map((unit) => unit.id),
  };
}

/** May this seat be shown a row about that town at all? See `TradeContext.rows`. */
function partnerIsVisible(state: GameState, seat: number, to: City): boolean {
  if (to.ownerId === seat) return true;
  const owner = playerById(state, to.ownerId);
  if (owner === undefined || isBarbarian(state, owner.id)) return false;
  return hasMetSeat(state, seat, to.ownerId);
}

/** What a connected town of this size pays the treasury: `connectedCities`' own step. */
export function connectionGold(city: City): number {
  const per = Math.max(1, Math.floor(RULES.trade.connectionPerPop));
  return Math.floor(city.population / per);
}

/** What this pair's route would carry for its seat, or nought (batch DT18, The Grand Canal). */
function foodCarriedOn(state: GameState, row: RouteReadingRow): number {
  const percent = cardSurplusCarrier(state, row.from.ownerId)?.percent ?? 0;
  return foodAlongRoute(state, row.from, row.to, percent, foldOnRevision(state));
}

/**
 * A town's growth with a caravan's food and without it: the "next citizen"
 * fact's whole arithmetic, and the simulation's own two functions.
 *
 * The caravan's food is **added to the surplus**, because that is where a route
 * lands: `collectYields` banks a caravan's arrival into the destination's
 * basket after the town has been priced.
 */
export function growthReading(
  ctx: TradeContext,
  city: City,
  cartFood: number,
): { surplus: number; without: number | null; withCart: number | null } {
  const { state } = ctx;
  const quote = readCity(state, city);
  const surplus = growthSurplus(
    state,
    city,
    foldCity(state, city, [], undefined, quote),
    explainFoodCarried(state, city, foldOnRevision(state)),
  );
  const remaining = growthThreshold(city.population) - city.foodBasket;
  return {
    surplus: Math.round(surplus),
    without: turnsToFill(remaining, surplus),
    withCart: turnsToFill(remaining, surplus + cartFood),
  };
}

/** Every voice of a mode's fold summed: the ranking's one number. */
export function routeModeTotal(row: RouteReadingRow, mode: RouteMode): number {
  const pays = row.pays.find((entry) => entry.mode === mode);
  if (pays === undefined) return 0;
  const { food, production, gold, science, culture } = pays.total;
  return food + production + gold + science + culture;
}

/** The mode a candidate opens in: the one that pays most, ties to `ROUTE_MODES` order. */
export function bestMode(row: RouteReadingRow): RouteMode | null {
  let best: RouteMode | null = null;
  let bestTotal = -1;
  for (const mode of ROUTE_MODES) {
    if (!row.modes.includes(mode)) continue;
    const total = routeModeTotal(row, mode);
    if (total > bestTotal) {
      best = mode;
      bestTotal = total;
    }
  }
  return best;
}

/** Is a live route already running from this town to that one? Directional, as the gate is. */
export function pairIsRunning(
  state: GameState,
  playerId: number,
  from: number,
  to: number,
): boolean {
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const route = unit.trade;
    if (route === undefined) continue;
    if (route.from !== from || route.to !== to) continue;
    if (routeIsLive(state, unit)) return true;
  }
  return false;
}

/** One mode's leg of a pair, or `undefined` when that mode is not on offer. */
export function legOf(row: RouteReadingRow, mode: RouteMode): RouteLeg | undefined {
  return row.legs.find((leg) => leg.mode === mode);
}

/**
 * **The paving rule** (the user, 2026-11-26): the hexes of a land leg that
 * carry no road today **and that no running route will pave**. A road a
 * running route is laying counts as laid, so a candidate is never credited
 * with it. A town's centre is a junction and never counts. A leg is the hexes
 * walked, the origin's own hex not among them (`RouteLeg.path`).
 */
export function freshHexes(ctx: TradeContext, path: readonly { col: number; row: number }[]): number {
  const { map } = ctx.state;
  let count = 0;
  for (const step of path) {
    const tile = getTileAt(map, step.col, step.row);
    if (!tile || tile.road !== undefined) continue;
    const index = tileIndex(map, tile.col, tile.row);
    if (ctx.centres.has(index) || ctx.network.paving.has(index)) continue;
    count += 1;
  }
  return count;
}

/**
 * The ends of a route that it would connect: towns of the seat's, not its
 * capital, where the seat has no trading post and no running route is opening one.
 */
export function townsConnectedBy(ctx: TradeContext, row: RouteReadingRow): City[] {
  return [row.from, row.to].filter(
    (city) =>
      needsConnecting(ctx.state, ctx.seat, city) && postReading(ctx.state, city, ctx.seat) === null,
  );
}

/** "Naju", "Naju and Suwon", "Naju, Suwon and Jinju". */
function namesList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]!}`;
}

/** The hexes of a leg with no road today, whoever will pave them; town centres not counted. */
function unpavedHexes(ctx: TradeContext, path: readonly { col: number; row: number }[]): number {
  const { map } = ctx.state;
  let count = 0;
  for (const step of path) {
    const tile = getTileAt(map, step.col, step.row);
    if (!tile || tile.road !== undefined) continue;
    if (!ctx.centres.has(tileIndex(map, tile.col, tile.row))) count += 1;
  }
  return count;
}

// --- the five kinds -------------------------------------------------------------

export type RouteKindId = 'richest' | 'feeds' | 'connects' | 'learning' | 'partners' | 'posts';

/** The kinds of route the book ranks, in the order of the chips. */
export const ROUTE_KINDS: readonly { id: RouteKindId; label: string }[] = [
  { id: 'richest', label: 'Richest' },
  { id: 'feeds', label: 'Feeds a town' },
  { id: 'connects', label: 'Connects a town' },
  { id: 'learning', label: 'Science and culture' },
  { id: 'partners', label: 'Foreign partners' },
  { id: 'posts', label: 'New posts' },
];

/** One candidate in a kind: a pair, the way it would go, its score and its one fact. */
export interface RouteCandidate {
  row: RouteReadingRow;
  mode: RouteMode;
  score: number;
  /** The fact the kind prints under the pair, in plain words. */
  fact: string;
  /** "Connects a town" only: the towns the route would connect, by name. */
  connects?: string;
}

/** "2 turns away". */
function turnsAway(turns: number): string {
  return `${figure(turns)} ${turns === 1 ? 'turn' : 'turns'} away`;
}

/** The owners this seat already runs a route to: the first route to them is not news. */
function partnersInTrade(ctx: TradeContext): Set<number> {
  const owners = new Set<number>();
  for (const leg of ctx.network.legs) if (leg.to.ownerId !== ctx.seat) owners.add(leg.to.ownerId);
  return owners;
}

/**
 * The candidates of one kind, best first, from one origin or from every town of
 * the seat's (`origin` null). Each kind is the user's list:
 *
 *   · **Richest**: every voice the seat takes, summed, in the way that pays most.
 *   · **Feeds a town**: turns taken off a town's next citizen.
 *   · **Connects a town**: a route, by land or by sea, with an end in a town of
 *     yours that holds no trading post of yours, ranked by what the connected
 *     town would pay. A town that a running route is connecting is left out.
 *     The capital is always connected.
 *   · **Science and culture**: the routes abroad, which are the only ones that
 *     pay either.
 *   · **Foreign partners**: the first route to an empire, ranked by the towns
 *     the trading post it leaves would bring into range (`postReach`).
 *   · **New posts**: the routes to a town where the seat has no trading post
 *     yet, ranked by the gold the post would pay once it is established.
 *
 * Ties break on the pair's own ids, so the order is a fact about the state.
 */
export function routeCandidates(
  ctx: TradeContext,
  kind: RouteKindId,
  origin: number | null,
): RouteCandidate[] {
  const out: RouteCandidate[] = [];
  const offered: { row: RouteReadingRow; mode: RouteMode }[] = [];
  for (const row of ctx.rows) {
    if (!row.available) continue;
    if (origin !== null && row.from.id !== origin) continue;
    const mode = bestMode(row);
    if (mode !== null) offered.push({ row, mode });
  }
  const turnsOf = (row: RouteReadingRow, mode: RouteMode): number =>
    legOf(row, mode)?.turns ?? row.turns ?? 0;

  if (kind === 'richest') {
    for (const { row, mode } of offered) {
      const total = routeModeTotal(row, mode);
      if (total <= 0) continue;
      out.push({ row, mode, score: total * 1000 - turnsOf(row, mode), fact: turnsAway(turnsOf(row, mode)) });
    }
  } else if (kind === 'feeds') {
    // One growth reading for each town, then one division for each caravan.
    const growth = new Map<number, { surplus: number; remaining: number; without: number | null }>();
    for (const { row, mode } of offered) {
      if (row.to.ownerId !== ctx.seat) continue;
      const pays = row.pays.find((one) => one.mode === mode);
      if (pays === undefined) continue;
      const cartFood = pays.total.food + foodCarriedOn(ctx.state, row);
      if (cartFood <= 0) continue;
      let town = growth.get(row.to.id);
      if (town === undefined) {
        const read = growthReading(ctx, row.to, 0);
        town = {
          surplus: read.surplus,
          remaining: growthThreshold(row.to.population) - row.to.foodBasket,
          without: read.without,
        };
        growth.set(row.to.id, town);
      }
      const withCart = turnsToFill(town.remaining, town.surplus + cartFood);
      if (withCart === null) continue;
      // A town that would never grow without the caravan is the strongest case.
      const saved = town.without === null ? 1000 : town.without - withCart;
      if (saved <= 0) continue;
      const was = town.without === null ? 'never' : `${figure(town.without)} turns`;
      out.push({
        row,
        mode,
        score: saved * 1000 + cartFood,
        fact: `next citizen in ${figure(withCart)}, was ${was}`,
      });
    }
  } else if (kind === 'connects') {
    for (const { row, mode } of offered) {
      const towns = townsConnectedBy(ctx, row);
      if (towns.length === 0) continue;
      let gold = 0;
      for (const town of towns) gold += connectedGoldAtSize(town);
      const connects = namesList(towns.map((town) => town.name));
      out.push({
        row,
        mode,
        score: gold * 100000 + routeModeTotal(row, mode) * 100 - turnsOf(row, mode),
        fact: `connects ${connects}, ${signedFigure(gold)} gold a turn`,
        connects,
      });
    }
  } else if (kind === 'learning') {
    for (const { row, mode } of offered) {
      if (row.to.ownerId === ctx.seat) continue;
      const pays = row.pays.find((one) => one.mode === mode);
      if (pays === undefined) continue;
      const learning = pays.total.science + pays.total.culture;
      if (learning <= 0) continue;
      out.push({
        row,
        mode,
        score: learning * 100000 + pays.total.gold * 100 - turnsOf(row, mode),
        fact: turnsAway(turnsOf(row, mode)),
      });
    }
  } else if (kind === 'posts') {
    for (const { row, mode } of offered) {
      if (postReading(ctx.state, row.to, ctx.seat) !== null) continue;
      const gold = needsConnecting(ctx.state, ctx.seat, row.to) ? connectedGoldAtSize(row.to) : postGoldAtSize(row.to);
      out.push({
        row,
        mode,
        score: gold * 100000 + routeModeTotal(row, mode) * 100 - turnsOf(row, mode),
        fact: `a post here pays ${signedFigure(gold)} gold a turn`,
      });
    }
  } else {
    const trading = partnersInTrade(ctx);
    for (const { row, mode } of offered) {
      if (row.to.ownerId === ctx.seat || trading.has(row.to.ownerId)) continue;
      const people = seatPeople(ctx.state, row.to.ownerId);
      const more = row.postReach.length;
      out.push({
        row,
        mode,
        score: more * 100000 + routeModeTotal(row, mode) * 100 - turnsOf(row, mode),
        fact:
          more > 0
            ? `first route to the ${people} · its post brings ${figure(more)} more ${more === 1 ? 'town' : 'towns'} in range`
            : `first route to the ${people}`,
      });
    }
  }
  out.sort((a, b) => b.score - a.score || a.row.from.id - b.row.from.id || a.row.to.id - b.row.to.id);
  return out;
}

/** How many lines a kind shows at most. */
export const BOOK_LINES = 30;

/**
 * The lines the book shows for one kind. From one origin: the kind's order. From
 * every town: the best route to each far town first (for "Connects a town", the
 * best route to connect each town), so the list is not one town many times, then
 * the rest.
 */
export function bookLines(
  ctx: TradeContext,
  kind: RouteKindId,
  origin: number | null,
): RouteCandidate[] {
  const all = routeCandidates(ctx, kind, origin);
  if (origin !== null) return all.slice(0, BOOK_LINES);
  const seen = new Set<string>();
  const first: RouteCandidate[] = [];
  const rest: RouteCandidate[] = [];
  for (const entry of all) {
    const key = entry.connects ?? String(entry.row.to.id);
    if (seen.has(key)) rest.push(entry);
    else {
      seen.add(key);
      first.push(entry);
    }
  }
  return [...first, ...rest].slice(0, BOOK_LINES);
}

// --- what each end gets -----------------------------------------------------------

/** One end of a route and what it gets each turn. */
export interface RouteEnd {
  /** "Gyeongju gets", "You get", "The Khmer get". */
  who: string;
  /** "+5🌾 +4⚙ +3💰". */
  figures: string;
  lines: readonly RouteYieldLine[];
}

/** True when a fold pays nothing at all. */
function paysNothing(fold: ReturnType<typeof foldRouteYield>): boolean {
  return (
    fold.food === 0 &&
    fold.production === 0 &&
    fold.gold === 0 &&
    fold.science === 0 &&
    fold.culture === 0 &&
    fold.faith === 0
  );
}

/**
 * **What each end of a route gets**, from the simulation's own lists, with an
 * end that gets nothing left out (the user, 2026-11-26: "gets nothing should
 * just be omitted").
 *
 * Inside the empire the far town banks the route (`explainRouteYieldBetween`)
 * and the origin gets only what a card pays it (`explainRouteHomeShareBetween`).
 * Abroad the seat takes the sender's fold (`explainRouteOwnerYieldBetween`) and
 * the host's town takes its coin (`explainRouteYieldBetween`).
 */
export function routeEnds(
  state: GameState,
  from: City,
  to: City,
  mode: RouteMode,
  age?: number,
  /** The surveyed path of a route that does not run yet (`RouteModeReading.via`). */
  via?: readonly number[],
): RouteEnd[] {
  const ends: { who: string; lines: RouteYieldLine[] }[] = [];
  if (routeIsInternational(from, to)) {
    ends.push({ who: 'You get', lines: explainRouteOwnerYieldBetween(state, from, to, mode, age, via) });
    ends.push({
      who: `The ${seatPeople(state, to.ownerId)} get`,
      lines: explainRouteYieldBetween(state, from, to, mode, age, via),
    });
  } else {
    ends.push({
      who: `${from.name} gets`,
      lines: explainRouteHomeShareBetween(state, from, to, mode, age, via),
    });
    ends.push({ who: `${to.name} gets`, lines: explainRouteYieldBetween(state, from, to, mode, age, via) });
  }
  const out: RouteEnd[] = [];
  for (const end of ends) {
    const fold = foldRouteYield(end.lines);
    if (paysNothing(fold)) continue;
    out.push({ who: end.who, figures: routeFigures(fold), lines: end.lines });
  }
  return out;
}

/** One run of a sentence: words, or a number set in the numbers' face. */
type SentencePart = string | { n: number };

/**
 * The road of a chosen route, in plain words, under the paving rule. A sea
 * route lays none; a land route's hexes are counted against the roads already
 * laid and the roads running routes will lay.
 */
export function roadSentence(ctx: TradeContext, row: RouteReadingRow, mode: RouteMode): SentencePart[] {
  if (mode === 'sea') return ['By sea. A sea route lays no road.'];
  const leg = legOf(row, 'land');
  if (leg === undefined) return [];
  const length = leg.path.length;
  const unpaved = unpavedHexes(ctx, leg.path);
  const fresh = freshHexes(ctx, leg.path);
  if (unpaved === 0) return ['The road is laid: ', { n: length }, length === 1 ? ' hex.' : ' hexes.'];
  if (fresh === 0) return ['A running route already paves this road.'];
  const parts: SentencePart[] = ['Paves ', { n: fresh }, ' of ', { n: length }, ' hexes.'];
  if (unpaved > fresh) parts.push(' A running route paves ', { n: unpaved - fresh }, ' more.');
  return parts;
}

// --- the roads strip ---------------------------------------------------------------

/** The roads strip at the foot, read off `explainEmpireGold`. */
export interface RoadsStrip {
  /** Hexes carrying a road this seat laid. */
  laid: number;
  /** The road bill: the ledger's road line, as a negative figure, or nought. */
  upkeep: number;
  /** The ledger's road line, for the hover: "Road maintenance · 58 hexes". */
  upkeepSource: string | null;
}

/** The strip's figures. The bill is the ledger's road line, found by the words `explainEmpireGold` writes on it. */
export function roadsStrip(ctx: TradeContext, empire: readonly TradeGoldLine[]): RoadsStrip {
  let laid = 0;
  for (const tile of ctx.state.map.tiles) if (tile.road === ctx.seat) laid += 1;
  const roadLine = empire.find((line) => line.source.startsWith('Road maintenance'));
  return { laid, upkeep: roadLine?.gold ?? 0, upkeepSource: roadLine?.source ?? null };
}

// --- the one command this screen sends ------------------------------------------------

/**
 * The `buyRoute` a hire would dispatch, or `null` when it cannot: the gate
 * takes this mode of this pair, and the purse can pay. The mode is always
 * named, never left to the command's default.
 */
export function buyCommandFor(
  ctx: TradeContext,
  row: RouteReadingRow,
  mode: RouteMode,
  bank: RouteBank = 'gold',
): { fromCityId: number; toCityId: number; mode: RouteMode; currency?: 'faith' } | null {
  if (!row.modes.includes(mode)) return null;
  if (bank === 'faith') {
    if (ctx.faith === null || ctx.faith.spendable < ctx.faith.price) return null;
    return { fromCityId: row.from.id, toCityId: row.to.id, mode, currency: 'faith' };
  }
  if (ctx.spendable < ctx.reading.price) return null;
  return { fromCityId: row.from.id, toCityId: row.to.id, mode };
}

/** What a hire is paid with. Gold, unless a card lets faith pay and the player chose it. */
export type RouteBank = 'gold' | 'faith';

/** The price of a hire in one bank. */
export function hirePrice(ctx: TradeContext, bank: RouteBank): number {
  return bank === 'faith' && ctx.faith !== null ? ctx.faith.price : ctx.reading.price;
}

/**
 * **What a Send dispatches**: the caravan already bought, or the hire (R4, the
 * user: *"sending a trade route should first aim to re-use a route that's
 * already been purchased"*). Both are one command, so a hire is one press:
 * `buyRoute` mints the caravan in the origin's gates with the route already on
 * it. The gold gate applies to the hire only.
 */
type SendCommand =
  | { kind: 'send'; unitId: number; fromCityId: number; toCityId: number; mode: RouteMode }
  | { kind: 'hire'; fromCityId: number; toCityId: number; mode: RouteMode; currency?: 'faith' };

export function sendCommandFor(
  ctx: TradeContext,
  row: RouteReadingRow,
  mode: RouteMode,
  bank: RouteBank = 'gold',
): SendCommand | null {
  if (!row.modes.includes(mode)) return null;
  // The first idle caravan, in id order, so two clients send the same one.
  const cart = ctx.idleCarts[0];
  if (cart !== undefined) {
    return { kind: 'send', unitId: cart, fromCityId: row.from.id, toCityId: row.to.id, mode };
  }
  const hire = buyCommandFor(ctx, row, mode, bank);
  return hire === null ? null : { kind: 'hire', ...hire };
}

/**
 * The Send button's two lines. **The price of a hire is on the button and
 * nowhere else** (the user, 2026-11-26: "it should show on the button").
 */
export function sendWords(ctx: TradeContext, bank: RouteBank = 'gold'): { verb: string; small: string } {
  if (!ctx.slotFree) return { verb: 'Send', small: 'no route free' };
  if (ctx.idleCarts.length > 0) return { verb: 'Send', small: 'the idle caravan' };
  return { verb: 'Hire and send', small: `${figure(hirePrice(ctx, bank))} ${bank}` };
}

/** What a mode is called. */
export const MODE_LABEL: Readonly<Record<RouteMode, string>> = {
  land: 'Land',
  sea: 'Sea',
};

/**
 * A route's lines as a title attribute: the fold's own sentences, with any
 * keyword ref stripped to its name.
 */
export function routeLedgerTitle(lines: readonly RouteYieldLine[]): string {
  if (lines.length === 0) return 'This route pays nothing yet';
  return lines
    .map((line) => {
      const parts = [
        line.food === 0 ? '' : `${signedFigure(line.food)}${YIELD_GLYPH.food}`,
        line.production === 0 ? '' : `${signedFigure(line.production)}${YIELD_GLYPH.production}`,
        line.gold === 0 ? '' : `${signedFigure(line.gold)}${YIELD_GLYPH.gold}`,
        line.science === 0 ? '' : `${signedFigure(line.science)}${YIELD_GLYPH.science}`,
        line.culture === 0 ? '' : `${signedFigure(line.culture)}${YIELD_GLYPH.culture}`,
        line.faith === 0 ? '' : `${signedFigure(line.faith)}${YIELD_GLYPH.faith}`,
      ].filter((part) => part.length > 0);
      return `${stripRefs(line.source)} ${parts.join(' ')}`;
    })
    .join('\n');
}

// --- the chart's scene ----------------------------------------------------------------

/** What the book has chosen: the origin, the route, the running route lit. */
export interface BookChoice {
  origin: number | null;
  chosen: { from: number; to: number; mode: RouteMode } | null;
  /** The caravan of a running route shown on the chart, or `null`. */
  lit: number | null;
}

function selectedMode(choice: BookChoice, row: RouteReadingRow): RouteMode | null {
  const { chosen } = choice;
  return chosen?.from === row.from.id && chosen.to === row.to.id ? chosen.mode : null;
}

/** A second press releases the route, keeping any origin filter in place.
 * Direction keys and the Land/Sea controls always select explicitly. */
export function chooseRoute(
  choice: BookChoice,
  row: RouteReadingRow,
  mode: RouteMode,
  toggle: boolean,
): BookChoice {
  const release = toggle && selectedMode(choice, row) !== null;
  const chosen = release ? null : { from: row.from.id, to: row.to.id, mode };
  return { origin: choice.origin, chosen, lit: null };
}

/** A row of the reading by its two town ids. */
export function rowBetween(ctx: TradeContext, from: number, to: number): RouteReadingRow | undefined {
  return ctx.rows.find((row) => row.from.id === from && row.to.id === to);
}

/**
 * The hexes a leg's line is drawn through: the origin's centre, the hexes
 * walked, and the far town's centre when the leg ends on its doorstep.
 */
function legCells(
  from: City,
  path: readonly { col: number; row: number }[],
  to: City,
): { col: number; row: number }[] {
  const cells = [{ col: from.col, row: from.row }, ...path];
  const last = cells[cells.length - 1]!;
  if (last.col !== to.col || last.row !== to.row) cells.push({ col: to.col, row: to.row });
  return cells;
}

/**
 * **The chart's scene**: the running routes as lines (laid, still paving, by
 * sea), the chosen route and the hexes it would newly pave, the spokes from an
 * origin to its listed towns, and how each town is drawn and what a press on it
 * says. Pure, so "an origin lights the towns it can reach" is a function a test
 * can call.
 */
export function chartScene(
  ctx: TradeContext,
  choice: BookChoice,
  towns: readonly ChartTown[],
  list: readonly RouteCandidate[],
  subject: 'send' | 'running' | 'posts' = 'send',
): ChartScene {
  const { state } = ctx;
  const lines: ChartLine[] = [];
  const litLines: ChartLine[] = [];
  for (const leg of ctx.network.legs) {
    if (leg.path === null) continue;
    const cells = legCells(leg.from, leg.path, leg.to);
    const lit = choice.lit === leg.unitId;
    // Routes share roads, so the lit route is drawn last, over the rest.
    const into = lit ? litLines : lines;
    if (leg.mode === 'sea') {
      into.push({ cells, kind: 'sea', lit });
      continue;
    }
    const paving = (step: number): boolean => {
      const cell = cells[step]!;
      return ctx.network.paving.has(tileIndex(state.map, cell.col, cell.row));
    };
    into.push({ cells, kind: 'laid', lit, steps: (step) => !paving(step) });
    into.push({ cells, kind: 'paving', lit, steps: paving });
  }
  lines.push(...litLines);

  const origin = choice.origin;
  const reach = new Map<number, RouteReadingRow>();
  if (origin !== null) for (const row of ctx.rows) if (row.from.id === origin) reach.set(row.to.id, row);

  const chosenRow = choice.chosen === null ? undefined : rowBetween(ctx, choice.chosen.from, choice.chosen.to);
  if (choice.chosen !== null && chosenRow !== undefined) {
    const leg = legOf(chosenRow, choice.chosen.mode);
    if (leg !== undefined) {
      const cells = legCells(chosenRow.from, leg.path, chosenRow.to);
      // A wide dark casing under the red, so the chosen route reads on the player's own plane.
      lines.push({ cells, kind: 'pick-case' });
      lines.push({ cells, kind: choice.chosen.mode === 'sea' ? 'pick-sea' : 'pick' });
      if (choice.chosen.mode === 'land') {
        // The steps onto a hex this route would newly pave, under the paving rule.
        lines.push({
          cells,
          kind: 'pick-pave',
          steps: (step) => {
            const cell = cells[step]!;
            const tile = getTileAt(state.map, cell.col, cell.row);
            if (tile === undefined || tile.road !== undefined) return false;
            const index = tileIndex(state.map, cell.col, cell.row);
            return !ctx.centres.has(index) && !ctx.network.paving.has(index);
          },
        });
      }
    }
  }

  // The few lines that lead the open list: numbered and named on the chart, a
  // spoke to each. The rest of the reachable towns are lit and left unnamed.
  const rank = new Map<number, number>();
  if (origin !== null) {
    list.forEach((entry, index) => {
      if (index < NAMED_LINES && !rank.has(entry.row.to.id)) rank.set(entry.row.to.id, index + 1);
    });
  }
  if (choice.chosen === null && origin !== null) {
    const from = state.cities.find((city) => city.id === origin);
    if (from !== undefined) {
      for (const entry of list.slice(0, NAMED_LINES)) {
        lines.push({ cells: [from, entry.row.to], kind: 'spoke' });
      }
    }
  }
  // At rest the seat's capital is named, so the chart has a place to start from.
  const quiet = origin === null && choice.chosen === null && choice.lit === null;
  const capital = capitalCityOf(state, ctx.seat)?.id ?? null;
  const litLeg = choice.lit === null ? undefined : ctx.network.legs.find((leg) => leg.unitId === choice.lit);

  const shown = new Map<number, ChartTownState>();
  let inReach = 0;
  let outOfReach = 0;
  const chosenFrom = choice.chosen?.from ?? null;
  const chosenTo = choice.chosen?.to ?? null;
  for (const town of towns) {
    const owner = town.mine ? 'your town' : `the ${seatPeople(state, town.ownerId)}`;
    const war = town.atWar ? ', at war' : '';
    const city = state.cities.find((one) => one.id === town.id);
    const post = city === undefined ? null : postReading(state, city, ctx.seat);
    const postSay =
      post === null
        ? ''
        : post.status === 'established'
          ? ', your trading post'
          : post.status === 'paused'
            ? `, your trading post is paused (${post.pausedBy})`
            : `, your trading post ${inTurns(post.turnsLeft)}`;
    const base = `${town.name}, ${owner}${war}${postSay}`;
    const postMark = post === null ? undefined : { status: post.status, turnsLeft: post.turnsLeft };
    const isOrigin = town.id === origin || (origin === null && town.id === chosenFrom);
    const isDest = town.id === chosenTo;
    if (origin === null) {
      const onLit = litLeg !== undefined && (town.id === litLeg.from.id || town.id === litLeg.to.id);
      shown.set(town.id, {
        post: postMark,
        origin: isOrigin,
        dest: isDest,
        named: isOrigin || isDest || onLit || (quiet && town.id === capital) || (subject === 'posts' && post !== null),
        focusable: town.mine,
        say: town.mine ? `${base}. Press to see the routes from here.` : `${base}.`,
      });
      continue;
    }
    if (town.id === origin) {
      shown.set(town.id, {
        post: postMark,
        origin: true,
        named: true,
        focusable: true,
        say: `${base}. The routes start here. Press to let go.`,
      });
      continue;
    }
    const row = reach.get(town.id);
    if (row !== undefined && row.available) {
      inReach += 1;
      const ranked = rank.get(town.id);
      shown.set(town.id, {
        post: postMark,
        lit: true,
        dest: isDest,
        rank: ranked,
        named: isDest || ranked !== undefined,
        focusable: true,
        say: `${base}. Press to choose this route.`,
      });
      continue;
    }
    outOfReach += 1;
    const why = row?.refusal ?? (town.mine ? null : 'out of reach');
    shown.set(town.id, {
      post: postMark,
      dim: true,
      dest: isDest,
      focusable: town.mine,
      say: town.mine
        ? `${base}. Not reachable from here. Press to send from this town.`
        : `${base}. Cannot be reached: ${why ?? 'out of reach'}.`,
    });
  }
  let note: string | null = null;
  if (origin !== null) {
    note = `${figure(inReach)} ${inReach === 1 ? 'town' : 'towns'} in reach · ${figure(outOfReach)} out of reach`;
  }
  return {
    lines,
    towns: shown,
    note,
    focused: origin !== null || choice.chosen !== null || choice.lit !== null,
    subject: subject === 'send' ? 'send' : 'running',
    posts: subject === 'posts',
  };
}

/**
 * The land routes the chart's coast keeps on land: every running land route
 * and every land route the reading offers, each as the hexes it walks with its
 * two towns. A sea route is not guarded: it is drawn on the sea.
 */
export function guardedRoutes(ctx: TradeContext): { col: number; row: number }[][] {
  const out: { col: number; row: number }[][] = [];
  for (const leg of ctx.network.legs) {
    if (leg.mode === 'land' && leg.path !== null) out.push(legCells(leg.from, leg.path, leg.to));
  }
  for (const row of ctx.rows) {
    for (const leg of row.legs) if (leg.mode === 'land') out.push(legCells(row.from, leg.path, row.to));
  }
  return out;
}

/** How many lines of the open list are numbered, named and given a spoke on the chart. */
export const NAMED_LINES = 5;

/** How near a foreign town must be to one of the seat's for the default view to take it in, in hexes. */
const NEIGHBOUR_HEXES = 8;

/**
 * **What the chart frames** (the user, 2026-11-26: "Maybe the zoom can focus on
 * a route once it's selected?"), with a key that moves only when the choice
 * moves, so a manual zoom stands until the next choice:
 *
 *   · a route chosen by the player: its two towns and the hexes it walks;
 *   · a running route shown from the Running tab: the same;
 *   · an origin: the origin and every town it can reach;
 *   · nothing (or only the route the screen picked for an idle caravan when it
 *     opened): the seat's own towns and the known towns near them.
 */
export function chartFocus(
  ctx: TradeContext,
  choice: BookChoice,
  towns: readonly ChartTown[],
  picked: boolean,
): { key: string; cells: { col: number; row: number }[] } {
  const { state } = ctx;
  const chosen = picked ? null : choice.chosen;
  if (chosen !== null) {
    const row = rowBetween(ctx, chosen.from, chosen.to);
    const leg = row === undefined ? undefined : legOf(row, chosen.mode);
    if (row !== undefined && leg !== undefined) {
      return { key: `route:${chosen.from}:${chosen.to}:${chosen.mode}`, cells: legCells(row.from, leg.path, row.to) };
    }
  }
  if (choice.lit !== null) {
    const leg = ctx.network.legs.find((entry) => entry.unitId === choice.lit);
    if (leg !== undefined) {
      return { key: `lit:${leg.unitId}`, cells: legCells(leg.from, leg.path ?? [], leg.to) };
    }
  }
  if (choice.origin !== null) {
    const from = state.cities.find((city) => city.id === choice.origin);
    if (from !== undefined) {
      const cells: { col: number; row: number }[] = [{ col: from.col, row: from.row }];
      for (const row of ctx.rows) {
        if (row.from.id === from.id && row.available) cells.push({ col: row.to.col, row: row.to.row });
      }
      return { key: `origin:${from.id}`, cells };
    }
  }
  return { key: 'home', cells: homeCells(state, towns) };
}

/** The default view: the seat's own towns and the known towns within a short march of one. */
export function homeCells(state: GameState, towns: readonly ChartTown[]): { col: number; row: number }[] {
  const own = towns.filter((town) => town.mine);
  const near = (town: ChartTown): boolean =>
    own.some(
      (mine) =>
        wrappedDistance(state.map, offsetToAxial(mine.col, mine.row), offsetToAxial(town.col, town.row)) <=
        NEIGHBOUR_HEXES,
    );
  return towns.filter((town) => town.mine || near(town)).map((town) => ({ col: town.col, row: town.row }));
}

// --- the screen -----------------------------------------------------------------------

export interface TradeScreen {
  readonly isOpen: boolean;
  /**
   * Opens the screen. The argument is kept for the doors that still name a
   * caravan (the unit sheet's link) and is ignored: a route is bought, not
   * carried by a piece the player picked.
   */
  open(chooserUnitId?: number | null): void;
  close(): void;
  toggle(): void;
  /** The state changed. Repaints if the screen is up and anything it shows moved. */
  refresh(): void;
  dispose(): void;
}

interface TradeScreenOptions {
  /** Let a different presentation share the same route book and town controls. */
  createChart?: typeof createCaravanChart;
  /** Show the chosen mode's yields once, in its list row when present. */
  compactRouteDetail?: boolean;
  onClose?: () => void;
  overlay: HTMLElement;
  body: HTMLElement;
  closeButton: HTMLElement;
  trigger?: HTMLElement;
  /** The other controls that open this screen. See `modalShell.ts`. */
  doors?: () => readonly (HTMLElement | null | undefined)[];
  getState: () => GameState;
  getPlayerId: () => number;
  /** Hires and sends a route in one command (`buyRoute`). The screen never changes state itself. */
  buyRoute: (fromCityId: number, toCityId: number, mode: RouteMode, currency?: 'faith') => void;
  /** Sends a caravan this seat already owns (`startRoute`, R4). */
  startRoute: (unitId: number, fromCityId: number, toCityId: number, mode: RouteMode) => void;
  /** Ends a route now and frees the slot. The caravan stands idle. */
  cancelRoute: (unitId: number) => void;
  /** Brings a cell into view on the board. */
  panTo: (cell: { col: number; row: number }) => void;
  onOpen?: () => void;
}

type BookTab = 'send' | 'running' | 'posts';

function button(className: string, label?: string): HTMLButtonElement {
  const node = element('button', className, label) as HTMLButtonElement;
  node.type = 'button';
  return node;
}

/**
 * A composed figure written with every voice in its own ink (batch R3, the
 * user: *"colorize the yields in the trade screen"*). One run for each voice
 * (`tradeFigureRuns`); the drawn mark is `currentColor`-masked, so it takes
 * the ink of its run.
 */
function setTradeFigures(node: HTMLElement, text: string): void {
  const fragment = document.createDocumentFragment();
  tradeFigureRuns(text).forEach((run, index) => {
    if (index > 0) fragment.append(document.createTextNode(' '));
    const span = element('span', run.key === null ? 'trade-yield' : `trade-yield is-${run.key}`);
    setYieldText(span, run.text);
    fragment.append(span);
  });
  node.replaceChildren(fragment);
}

function figuresNode(className: string, text: string): HTMLElement {
  const node = element('span', className);
  setTradeFigures(node, text);
  return node;
}

/** A sentence with its numbers in the numbers' face. */
function sentenceNode(className: string, parts: readonly SentencePart[]): HTMLElement {
  const node = element('span', className);
  for (const part of parts) {
    if (typeof part === 'string') node.append(document.createTextNode(part));
    else node.append(element('b', 'cv-num', figure(part.n)));
  }
  return node;
}

/** A small swatch in an empire's ink, beside a foreign town's name. */
function swatch(state: GameState, ownerId: number): HTMLElement {
  const node = element('i', 'cv-swatch');
  node.style.setProperty('--cv-ink', playerById(state, ownerId)?.color ?? '#56505a');
  node.setAttribute('aria-hidden', 'true');
  return node;
}

export function createTradeScreen(options: TradeScreenOptions): TradeScreen {
  const { overlay, body, closeButton, trigger } = options;

  // The sheet wears the dark table (the audit's rule 1), as In play does.
  overlay.querySelector('.statecraft-sheet')?.classList.add('trade-sheet');
  body.classList.add('trade-body');
  const head = overlay.querySelector('.statecraft-head');
  const facts = element('p', 'cv-facts');
  if (head) head.insertBefore(facts, closeButton.parentElement === head ? closeButton : null);
  closeButton.title = 'Close (Esc)';

  // Per opening: the book's choices. Reset by `onShow`.
  let tab: BookTab = 'send';
  let kind: RouteKindId = 'richest';
  let choice: BookChoice = { origin: null, chosen: null, lit: null };
  // A proposal belongs to Send. Keep it when inspecting another page, but
  // never draw it as a running route or let it intercept a post's town press.
  let draft: BookChoice | null = null;
  /** A line about the last press: sent, cancelled, or why a town cannot be reached. */
  let said: { text: string; wanting: boolean } | null = null;
  /** True until the first paint of an opening, which picks the default route. */
  let fresh = true;
  /** The fingerprint of what is drawn. A paint that would draw the same is skipped. */
  let painted: string | null = null;
  /** The turn and seat the chart's ground was built for. */
  let worldKey: string | null = null;
  /** Which list the book shows (tab, kind, origin), so a new list opens at its top. */
  let shownList: string | null = null;
  /** True while the chosen route is the one the screen picked for an idle caravan, not the player. */
  let picked = false;
  /** What the player last chose to pay a hire with. Read through `bankOf`. */
  let payWith: RouteBank = 'gold';
  /** The bank of the next hire: the choice, while the seat still has one. */
  const bankOf = (ctx: TradeContext): RouteBank => (ctx.faith === null ? 'gold' : payWith);
  /** The chart's last framing (`chartFocus`): the chart moves only when this changes. */
  let framedKey: string | null = null;
  // Preserve a player's pan and zoom across a run of route previews.
  let returnView: { key: string; restore: () => void } | null = null;
  /**
   * What the book was last built from (`bookKey`). While it stands, a new
   * choice of route only updates affected lines and the detail card
   * (`patchChosen`): building the whole book again took most of a press.
   */
  let bookBuilt: string | null = null;

  let chart: CaravanChart | null = null;
  let room: HTMLElement | null = null;
  let book: HTMLElement | null = null;
  let strip: HTMLElement | null = null;
  /** The last paint's context and list, for the handlers. */
  let current: { ctx: TradeContext; list: RouteCandidate[] } | null = null;

  function build(): void {
    if (room !== null) return;
    chart = (options.createChart ?? createCaravanChart)({ onTown: pressTown });
    room = element('div', 'cv-room');
    book = element('aside', 'cv-book');
    book.setAttribute('aria-label', 'Route book');
    strip = element('section', 'cv-roads');
    strip.setAttribute('aria-label', 'Roads');
    room.append(chart.root, book, strip);
    body.replaceChildren(room);
  }

  /** Everything the book shows except the chosen route and the detail card. */
  function bookKey(state: GameState, seat: number): string {
    return [
      state.revision,
      seat,
      tab,
      kind,
      choice.origin ?? '-',
      choice.lit ?? '-',
      said === null ? '-' : said.text,
    ].join('|');
  }

  function fingerprint(state: GameState, seat: number): string {
    const chosen = choice.chosen;
    return [
      state.revision,
      seat,
      tab,
      kind,
      choice.origin ?? '-',
      chosen === null ? '-' : `${chosen.from}:${chosen.to}:${chosen.mode}`,
      choice.lit ?? '-',
      said === null ? '-' : said.text,
    ].join('|');
  }

  // --- the presses -------------------------------------------------------------

  function pressTown(id: number): void {
    const ctx = current?.ctx;
    if (!ctx) return;
    const town = ctx.state.cities.find((city) => city.id === id);
    const mine = town?.ownerId === ctx.seat;
    said = null;
    choice.lit = null;
    if (choice.origin === null) {
      if (!mine) return;
      choice = { origin: id, chosen: null, lit: null };
      tab = 'send';
      draw();
      return;
    }
    if (choice.origin === id) {
      choice = { origin: null, chosen: null, lit: null };
      draw();
      return;
    }
    const row = rowBetween(ctx, choice.origin, id);
    if (row === undefined || !row.available) {
      if (mine) {
        choice = { origin: id, chosen: null, lit: null };
        draw();
        return;
      }
      const from = ctx.state.cities.find((city) => city.id === choice.origin);
      const name = chart?.towns.find((each) => each.id === id)?.name ?? town?.name ?? 'That town';
      said = {
        text: `${name} cannot be reached from ${from?.name ?? 'here'}: ${row?.refusal ?? 'it is out of reach'}.`,
        wanting: true,
      };
      choice.chosen = null;
      draw();
      return;
    }
    const listed = current?.list.find((entry) => entry.row.to.id === id && entry.row.from.id === choice.origin);
    choose(row, listed?.mode ?? bestMode(row) ?? 'land', true);
  }

  function choose(row: RouteReadingRow, mode: RouteMode, toggle = false): void {
    picked = false;
    choice = chooseRoute(choice, row, mode, toggle);
    said = null;
    tab = 'send';
    draw();
  }

  function send(): void {
    const ctx = current?.ctx;
    const chosen = choice.chosen;
    if (!ctx || chosen === null || !ctx.slotFree) return;
    const row = rowBetween(ctx, chosen.from, chosen.to);
    if (row === undefined) return;
    const command = sendCommandFor(ctx, row, chosen.mode, bankOf(ctx));
    if (command === null) return;
    const before = countRunningRoutes(ctx.state, ctx.seat);
    if (command.kind === 'send') {
      options.startRoute(command.unitId, command.fromCityId, command.toCityId, command.mode);
    } else {
      options.buyRoute(command.fromCityId, command.toCityId, command.mode, command.currency);
    }
    // The screen stays open (the user, 2026-11-18: "oftentimes i want to
    // purchase multiple"); the camera goes to the origin for when it closes.
    options.panTo({ col: row.from.col, row: row.from.row });
    const after = countRunningRoutes(options.getState(), options.getPlayerId());
    if (after > before) {
      said = {
        text: `Sent: ${row.from.name} to ${row.to.name}, ${command.kind === 'send' ? 'with the idle caravan' : 'with a hired caravan'}.`,
        wanting: false,
      };
      choice.chosen = null;
    }
    draw();
  }

  function cancel(route: RunningRoute): void {
    options.cancelRoute(route.unitId);
    said = { text: `Cancelled: ${route.fromName} to ${route.toName}. The caravan is idle.`, wanting: false };
    if (choice.lit === route.unitId) choice.lit = null;
    draw();
  }

  // --- the head ------------------------------------------------------------------

  function drawFacts(ctx: TradeContext): void {
    facts.replaceChildren();
    facts.append(element('b', 'cv-num', figure(ctx.reading.used)));
    facts.append(document.createTextNode(' of '));
    facts.append(element('b', 'cv-num', figure(ctx.reading.slots)));
    facts.append(document.createTextNode(ctx.reading.slots === 1 ? ' route' : ' routes'));
    const purse = figuresNode('cv-purse', `${figure(Math.floor(ctx.gold))}${YIELD_GLYPH.gold}`);
    purse.title = 'Gold in the treasury';
    facts.append(purse);
  }

  // --- the book -------------------------------------------------------------------

  function drawTabs(ctx: TradeContext): HTMLElement {
    const tabs = element('div', 'cv-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Route book');
    const entries: { id: BookTab; label: string; count?: number }[] = [
      { id: 'send', label: 'Send a caravan' },
      { id: 'running', label: 'Running', count: ctx.network.legs.length },
      { id: 'posts', label: 'Posts', count: postCount(ctx.state, ctx.seat) },
    ];
    for (const entry of entries) {
      const node = button('cv-tab', entry.label);
      node.setAttribute('role', 'tab');
      node.setAttribute('aria-selected', String(tab === entry.id));
      node.dataset.key = `tab:${entry.id}`;
      if (entry.count !== undefined) node.append(element('b', 'cv-num', figure(entry.count)));
      node.addEventListener('click', () => {
        if (tab !== entry.id) {
          if (tab === 'send') draft = choice;
          choice = entry.id === 'send' && draft !== null ? draft : { origin: null, chosen: null, lit: null };
        }
        tab = entry.id;
        said = null;
        draw();
      });
      tabs.append(node);
    }
    return tabs;
  }

  /** "From Hanseong ×", or "From any of your towns", and the idle caravan. */
  function drawFrom(ctx: TradeContext): HTMLElement {
    const line = element('div', 'cv-from');
    line.append(element('span', 'cv-from-k', 'From'));
    const origin = choice.origin === null ? undefined : ctx.state.cities.find((city) => city.id === choice.origin);
    if (origin !== undefined) {
      const chip = element('span', 'cv-from-town', origin.name);
      const clear = button('cv-from-x', '×');
      clear.setAttribute('aria-label', 'Send from any of your towns');
      clear.title = 'Send from any of your towns';
      clear.dataset.key = 'from:clear';
      clear.addEventListener('click', () => {
        choice = { origin: null, chosen: null, lit: null };
        said = null;
        draw();
      });
      chip.append(clear);
      line.append(chip);
    } else {
      line.append(element('span', 'cv-from-any', 'any of your towns'));
    }
    // The idle caravan, named here and only here (the user: no caravan badges
    // on the chart). A press sends from the town it stands in.
    const cartId = ctx.idleCarts[0];
    if (cartId !== undefined) {
      const cart = ctx.state.units.find((unit) => unit.id === cartId);
      const town =
        cart === undefined
          ? undefined
          : ctx.state.cities.find((city) => city.col === cart.col && city.row === cart.row && city.ownerId === ctx.seat);
      const words = ctx.idleCarts.length === 1 ? 'idle caravan' : `${figure(ctx.idleCarts.length)} idle caravans`;
      if (town !== undefined) {
        const idle = button('cv-idle', `${words} at ${town.name}`);
        idle.title = `Send from ${town.name}`;
        idle.dataset.key = 'from:idle';
        idle.addEventListener('click', () => {
          choice = { origin: town.id, chosen: null, lit: null };
          said = null;
          draw();
        });
        line.append(idle);
      } else {
        line.append(element('span', 'cv-idle is-quiet', words));
      }
    }
    return line;
  }

  function drawKinds(ctx: TradeContext): HTMLElement {
    const kinds = element('div', 'cv-kinds');
    kinds.setAttribute('role', 'tablist');
    kinds.setAttribute('aria-label', 'Kind of route');
    for (const entry of ROUTE_KINDS) {
      const node = button('cv-kind', entry.label);
      node.setAttribute('role', 'tab');
      node.setAttribute('aria-selected', String(kind === entry.id));
      node.dataset.key = `kind:${entry.id}`;
      // A count only from one origin: the lists are worked out for it alone.
      if (choice.origin !== null) {
        node.append(element('b', 'cv-num', figure(routeCandidates(ctx, entry.id, choice.origin).length)));
      }
      node.addEventListener('click', () => {
        kind = entry.id;
        said = null;
        draw();
      });
      kinds.append(node);
    }
    return kinds;
  }

  /** The ends of a route as figures, each labelled when the pair alone does not say whose. */
  function drawEnds(ctx: TradeContext, row: RouteReadingRow, mode: RouteMode, compact: boolean): HTMLElement {
    return endsNode(ctx, row.from, row.to, mode, compact, undefined, row.pays.find((paid) => paid.mode === mode)?.via);
  }

  function endsNode(
    ctx: TradeContext,
    from: City,
    to: City,
    mode: RouteMode,
    compact: boolean,
    age?: number,
    via?: readonly number[],
  ): HTMLElement {
    const box = element('span', compact ? 'cv-ends' : 'cv-ends is-full');
    const row = { from, to };
    const ends = routeEnds(ctx.state, from, to, mode, age, via);
    const abroad = routeIsInternational(from, to);
    for (const end of ends) {
      const one = element('span', 'cv-gets');
      one.title = routeLedgerTitle(end.lines);
      // In a list line a route inside the empire pays its far town, which the
      // pair already names; only a second end needs its name.
      const label = compact
        ? abroad
          ? end.who === 'You get'
            ? 'you'
            : 'they'
          : end.who === `${row.to.name} gets`
            ? null
            : row.from.name
        : end.who;
      if (label !== null) one.append(element('em', 'cv-gets-k', label));
      one.append(figuresNode('cv-figs', end.figures));
      box.append(one);
    }
    return box;
  }

  function wayChip(mode: RouteMode): HTMLElement {
    const chip = element('span', `cv-way is-${mode}`, mode === 'sea' ? 'sea' : 'land');
    return chip;
  }

  /** Keep the ranking stable while previewing a different way to the same town. */
  function updateCandidate(ctx: TradeContext, line: HTMLElement, entry: RouteCandidate, index: number): void {
    const { row } = entry;
    const selected = selectedMode(choice, row);
    const active = String(selected !== null);
    if (line.getAttribute('aria-selected') !== active) line.setAttribute('aria-selected', active);
    const mode = options.compactRouteDetail ? selected ?? entry.mode : entry.mode;
    if (line.dataset.mode === mode) return;
    line.dataset.mode = mode;
    line.onclick = () => choose(row, mode, true);

    const pair = element('span', 'cv-pair');
    if (choice.origin === null) pair.append(document.createTextNode(`${row.from.name} `));
    pair.append(element('span', 'cv-arrow', '→'));
    pair.append(element('b', '', row.to.name));
    if (row.to.ownerId !== ctx.seat) pair.append(swatch(ctx.state, row.to.ownerId));
    // The ranking's fact (growth, paving, etc.) can depend on its recommended mode.
    const words = mode === entry.mode ? entry.fact : turnsAway(legOf(row, mode)?.turns ?? row.turns ?? 0);
    const fact = element('span', 'cv-fact');
    fact.append(wayChip(mode), document.createTextNode(words));
    line.replaceChildren(element('span', 'cv-no', figure(index + 1)), pair, drawEnds(ctx, row, mode, true), fact);
    const postWords = candidatePostWords(ctx.state, ctx.seat, row.from, row.to);
    if (postWords !== null) line.append(postLineNode(postWords));
    line.setAttribute(
      'aria-label',
      `${index + 1}. ${row.from.name} to ${row.to.name}, by ${mode}. ${words}.${postWords === null ? '' : ` ${postWords}`}`,
    );
  }

  function drawList(ctx: TradeContext, list: readonly RouteCandidate[]): HTMLElement {
    const box = element('div', 'cv-list');
    box.setAttribute('role', 'listbox');
    box.setAttribute('aria-label', 'Routes');
    if (!ctx.slotFree) {
      box.append(element('p', 'cv-none', NO_ROUTE_CAPACITY));
      return box;
    }
    if (list.length === 0) {
      box.append(element('p', 'cv-none', emptyWords(ctx)));
      return box;
    }
    list.forEach((entry, index) => {
      const { row } = entry;
      const line = button('cv-cand');
      line.setAttribute('role', 'option');
      line.dataset.key = `cand:${row.from.id}:${row.to.id}`;
      line.dataset.index = String(index);
      updateCandidate(ctx, line, entry, index);
      box.append(line);
    });
    if (kind === 'connects') {
      const connecting = ctx.state.cities.filter((city) => ctx.connecting.has(city.id));
      if (connecting.length > 0) box.append(element('p', 'cv-none is-note', connectingWords(connecting)));
    }
    return box;
  }

  function connectingWords(connecting: readonly City[]): string {
    const list = namesList(connecting.map((city) => city.name));
    return connecting.length === 1
      ? `${list} is left out: a running route is connecting it.`
      : `${list} are left out: running routes are connecting them.`;
  }

  function emptyWords(ctx: TradeContext): string {
    const here = choice.origin === null ? '' : ' from here';
    const connecting = ctx.state.cities.filter((city) => ctx.connecting.has(city.id));
    if (kind === 'connects') {
      const none = `No route${here} would connect another town of yours.`;
      return connecting.length > 0 ? `${none} ${connectingWords(connecting)}` : none;
    }
    if (kind === 'feeds') return `No route${here} would make a town grow faster.`;
    if (kind === 'partners') return 'You already trade with every empire in reach.';
    if (kind === 'posts') return `You have a trading post in every town in reach${here}.`;
    if (kind === 'learning') return `No route${here} pays science or culture.`;
    return `No caravan can set out${here}.`;
  }

  /** The chosen route's card: both ends, the way, the turns, the road, and Send. */
  function drawDetail(ctx: TradeContext): HTMLElement {
    const chosen = choice.chosen;
    const row = chosen === null ? undefined : rowBetween(ctx, chosen.from, chosen.to);
    if (chosen === null || row === undefined || !row.modes.includes(chosen.mode)) {
      const empty = element('div', said?.wanting === true ? 'cv-detail is-said' : 'cv-detail is-empty');
      if (said !== null) {
        empty.append(element('p', said.wanting ? 'cv-said wanting' : 'cv-said', said.text));
        empty.setAttribute('role', 'status');
      } else if (ctx.slotFree) {
        empty.append(
          element(
            'p',
            'cv-hint',
            choice.origin === null
              ? 'Press one of your towns on the chart, or a route in the list.'
              : 'Press a lit town on the chart, or a route in the list.',
          ),
        );
      }
      return empty;
    }
    const card = element('div', 'cv-detail');
    const top = element('div', 'cv-d-pair');
    top.append(element('b', '', row.from.name), element('span', 'cv-arrow', ' → '), element('b', '', row.to.name));
    card.append(top);
    // A town picked on the map may be outside the current filter or list limit.
    const yieldsInList = options.compactRouteDetail && current?.list.some((entry) => entry.row === row);
    if (!yieldsInList) card.append(drawEnds(ctx, row, chosen.mode, false));

    const road = element('p', 'cv-d-road');
    if (row.modes.length > 1) {
      const seg = element('span', 'cv-seg');
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', 'By land or by sea');
      for (const mode of ROUTE_MODES) {
        if (!row.modes.includes(mode)) continue;
        const node = button('', MODE_LABEL[mode]);
        node.setAttribute('aria-pressed', String(mode === chosen.mode));
        node.dataset.key = `mode:${mode}`;
        node.addEventListener('click', () => choose(row, mode));
        seg.append(node);
      }
      road.append(seg);
    } else {
      road.append(wayChip(chosen.mode));
    }
    const turns = legOf(row, chosen.mode)?.turns ?? row.turns;
    if (turns !== null) {
      road.append(sentenceNode('cv-d-turns', [{ n: turns }, turns === 1 ? ' turn' : ' turns']));
    }
    road.append(sentenceNode('cv-d-paves', roadSentence(ctx, row, chosen.mode)));
    card.append(road);

    // The Commendams: a choice of gold or faith, each with its price. An idle
    // caravan costs nothing, so there is nothing to choose then.
    if (ctx.faith !== null && ctx.slotFree && ctx.idleCarts.length === 0) {
      const seg = element('span', 'cv-seg cv-pay');
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', 'Pay with gold or with faith');
      for (const bank of ['gold', 'faith'] as const) {
        const node = button('');
        setYieldText(node, `${figure(hirePrice(ctx, bank))}${YIELD_GLYPH[bank]}`);
        node.setAttribute('aria-label', `Pay ${figure(hirePrice(ctx, bank))} ${bank}`);
        node.setAttribute('aria-pressed', String(bank === bankOf(ctx)));
        node.dataset.key = `pay:${bank}`;
        node.addEventListener('click', () => {
          payWith = bank;
          draw();
        });
        seg.append(node);
      }
      const pay = element('p', 'cv-d-road');
      pay.append(seg);
      card.append(pay);
    }

    const command = sendCommandFor(ctx, row, chosen.mode, bankOf(ctx));
    const words = sendWords(ctx, bankOf(ctx));
    const go = button('cv-send');
    go.dataset.key = 'send';
    go.append(element('span', 'cv-send-verb', words.verb), element('small', 'cv-send-small', words.small));
    // Keep the amounts available at the action for screen readers.
    if (yieldsInList) {
      const payouts = routeEnds(ctx.state, row.from, row.to, chosen.mode).map(({ who, figures }) => {
        const amounts = splitYieldText(figures).map((part) => part.kind === 'text' ? part.text : ` ${part.key}`);
        return `${who} ${amounts.join('')}`;
      });
      if (payouts.length) go.setAttribute('aria-description', payouts.join('. '));
    }
    const can = ctx.slotFree && command !== null;
    go.disabled = !can;
    if (!ctx.slotFree) go.title = NO_ROUTE_CAPACITY;
    else if (command === null) go.title = `The hire costs ${figure(hirePrice(ctx, bankOf(ctx)))} ${bankOf(ctx)}`;
    else
      go.title =
        command.kind === 'send'
          ? `Send the idle caravan from ${row.from.name} to ${row.to.name}`
          : `Hire a caravan in ${row.from.name} and send it to ${row.to.name}`;
    go.addEventListener('click', send);
    card.append(go);
    if (said !== null) card.append(element('p', said.wanting ? 'cv-said wanting' : 'cv-said', said.text));
    return card;
  }

  function drawRunning(ctx: TradeContext): HTMLElement {
    const box = element('div', 'cv-list is-running');
    const routes = runningRoutes(ctx.state, ctx.seat);
    if (routes.length === 0) {
      box.append(element('p', 'cv-none', 'No caravan is on the road.'));
    }
    const legOfUnit = new Map(ctx.network.legs.map((leg) => [leg.unitId, leg]));
    for (const route of routes) {
      const row = element('div', choice.lit === route.unitId ? 'cv-run is-lit' : 'cv-run');
      const show = button('cv-run-show');
      show.dataset.key = `run:${route.unitId}`;
      show.setAttribute('aria-pressed', String(choice.lit === route.unitId));
      show.title = routeLedgerTitle(route.lines);
      const pair = element('span', 'cv-pair');
      pair.append(document.createTextNode(`${route.fromName} `), element('span', 'cv-arrow', '→'), element('b', '', route.toName));
      const from = ctx.state.cities.find((city) => city.id === route.fromCityId);
      const to = ctx.state.cities.find((city) => city.id === route.toCityId);
      if (to !== undefined && to.ownerId !== ctx.seat) pair.append(swatch(ctx.state, to.ownerId));
      show.append(pair);
      if (from !== undefined && to !== undefined) {
        show.append(endsNode(ctx, from, to, route.mode, true, route.age ?? undefined));
      }
      const fact = element('span', 'cv-fact');
      fact.append(wayChip(route.mode));
      if (route.age !== null) {
        fact.append(element('b', 'cv-num', figure(route.age)));
        fact.append(document.createTextNode(route.age === 1 ? ' turn run · ' : ' turns run · '));
      }
      const leg = legOfUnit.get(route.unitId);
      if (route.mode === 'sea') fact.append(document.createTextNode('by sea'));
      else if (leg !== undefined && leg.unpaved > 0) {
        const paving = element('span', 'cv-paving');
        paving.append(element('b', 'cv-num', figure(leg.unpaved)));
        paving.append(document.createTextNode(leg.unpaved === 1 ? ' hex to pave' : ' hexes to pave'));
        fact.append(paving);
      } else fact.append(document.createTextNode('road laid'));
      show.append(fact);
      let postWords = '';
      if (from !== undefined && to !== undefined) {
        // A post still to come is lost only when the seat's last route to its town ends.
        const lastRouteTo = (cityId: number): boolean =>
          !ctx.network.legs.some(
            (other) => other.unitId !== route.unitId && (other.from.id === cityId || other.to.id === cityId),
          );
        postWords = runningPostWords(ctx.state, ctx.seat, from, to, lastRouteTo);
        if (postWords !== '') show.append(postLineNode(postWords));
      }
      show.setAttribute(
        'aria-label',
        `${route.fromName} to ${route.toName}. ${postWords === '' ? '' : `${postWords} `}${choice.lit === route.unitId ? 'Shown on the chart.' : 'Show on the chart.'}`,
      );
      show.addEventListener('click', () => {
        choice.lit = choice.lit === route.unitId ? null : route.unitId;
        choice.chosen = null;
        said = null;
        draw();
      });
      const x = button('cv-cancel', '×');
      x.dataset.key = `cancel:${route.unitId}`;
      x.setAttribute('aria-label', `Cancel the route ${route.fromName} to ${route.toName}`);
      if (route.cancelBlock !== null) {
        x.disabled = true;
        x.title = route.cancelBlock;
      } else {
        x.title = 'Cancel this route. The caravan stands idle and the route is free.';
        x.addEventListener('click', () => cancel(route));
      }
      row.append(show, x);
      box.append(row);
    }
    const free = ctx.reading.slots - ctx.reading.used;
    box.append(
      element(
        'p',
        'cv-none is-note',
        free > 0
          ? `${figure(free)} ${free === 1 ? 'route is' : 'routes are'} free.`
          // The Grand Canal: every slot is taken, and a town may still start its first one.
          : ctx.slotFree
            ? 'Every counted route is running. A town with no domestic route may still start one.'
            : NO_ROUTE_CAPACITY,
      ),
    );
    return box;
  }

  /** The line about trading posts under a route: the lozenge and the sentence. */
  function postLineNode(words: string): HTMLElement {
    const node = element('span', 'cv-postline');
    node.append(element('i', 'cv-lozenge'), document.createTextNode(words));
    return node;
  }

  /** One table of the Posts tab. */
  function postsTable(rows: readonly HTMLElement[]): HTMLElement {
    const table = element('table', 'cv-posts');
    const head = element('tr', '');
    for (const label of ['Town', 'Post', 'Yields']) {
      const th = element('th', '', label);
      th.setAttribute('scope', 'col');
      head.append(th);
    }
    const thead = element('thead', '');
    thead.append(head);
    const tbody = element('tbody', '');
    tbody.append(...rows);
    table.append(thead, tbody);
    return table;
  }

  /** The Town cell: the name, which shows the town on the chart, and a line under it. */
  function postsTownCell(ctx: TradeContext, city: City, who: string): HTMLElement {
    const town = element('td', 'cv-posts-town');
    const name = button('cv-posts-name', city.name);
    name.dataset.key = `post:${city.id}`;
    name.title = `Show ${city.name} on the chart`;
    name.addEventListener('click', () => {
      chart?.frame([{ col: city.col, row: city.row }], true);
      framedKey = `post:${city.id}`;
    });
    town.append(name);
    if (city.ownerId !== ctx.seat) town.append(swatch(ctx.state, city.ownerId));
    town.append(
      sentenceNode('cv-posts-sub', [`${who} · `, { n: city.population }, city.population === 1 ? ' citizen' : ' citizens']),
    );
    return town;
  }

  /** The Post cell of a town whose post is not established yet. */
  function postsComing(state: HTMLElement, words: string, turnsLeft: number): void {
    state.append(
      sentenceNode('cv-posts-turns', [`${words} `, { n: turnsLeft }, turnsLeft === 1 ? ' turn' : ' turns']),
      element('span', 'cv-posts-sub', 'needs its route'),
    );
  }

  /** A gold figure for the Yields cell, with how it is made up on the hover. */
  function postsGold(gold: number, title: string | null): HTMLElement {
    const node = figuresNode('cv-figs', `${signedFigure(gold)}${YIELD_GLYPH.gold}`);
    if (title !== null && title !== '') node.title = title;
    return node;
  }

  function postsLater(gold: number, title: string | null, words: string): HTMLElement {
    const later = element('span', 'cv-posts-sub');
    later.append(postsGold(gold, title), document.createTextNode(` ${words}`));
    return later;
  }

  function cardChips(cards: readonly PostCard[]): HTMLElement[] {
    return cards.map((card) => {
      const chip = element('span', 'cv-posts-card', card.name);
      chip.title = card.text;
      return chip;
    });
  }

  /** Opens "Connects a town" with the best route for this town chosen. */
  function sendToConnect(entry: RouteCandidate): void {
    tab = 'send';
    kind = 'connects';
    said = null;
    choice = { origin: null, chosen: null, lit: null };
    choose(entry.row, entry.mode);
  }

  /** One of the seat's own towns on the Posts tab. */
  function connectedRow(
    ctx: TradeContext,
    row: ConnectedTownRow,
    cards: readonly PostCard[],
    offers: readonly RouteCandidate[],
  ): HTMLElement {
    const tr = element('tr', `is-${row.status}`);
    const state = element('td', 'cv-posts-state');
    const pays = element('td', 'cv-posts-yields');
    if (row.status === 'connected') {
      state.append(element('b', '', 'Connected'));
      if (row.capital) state.append(element('span', 'cv-posts-sub', 'always, as your capital'));
      if (row.post?.status === 'paused') {
        state.append(element('span', 'cv-posts-sub', `post paused: ${row.post.pausedBy ?? ''}`));
      } else if (row.post?.status === 'growing') {
        state.append(element('span', 'cv-posts-sub', `post ${inTurns(row.post.turnsLeft)}`));
      }
      if (row.post?.status === 'growing') pays.append(postsLater(row.gold, row.goldTitle, 'when its post is established'));
      else if (row.gold !== 0) pays.append(postsGold(row.gold, row.goldTitle));
      else pays.append(element('span', 'cv-posts-sub', row.post === null ? 'No trading post here yet.' : 'Nothing while paused.'));
    } else if (row.status === 'connecting') {
      postsComing(state, 'Connected in', row.post?.turnsLeft ?? 0);
      pays.append(postsLater(row.gold, row.goldTitle, 'when connected'));
    } else {
      state.append(element('b', 'is-paused', 'Not connected'));
      const offer = offers.find((entry) => townsConnectedBy(ctx, entry.row).some((city) => city.id === row.city.id));
      const send = button('cv-posts-send', 'Send a caravan');
      send.dataset.key = `connect:${row.city.id}`;
      if (!ctx.slotFree) {
        send.disabled = true;
        send.title = NO_ROUTE_CAPACITY;
      } else if (offer === undefined) {
        send.disabled = true;
        send.title = 'No route can reach this town now.';
      } else {
        send.title = `Choose the best route that connects ${row.city.name}`;
        send.addEventListener('click', () => sendToConnect(offer));
      }
      state.append(send);
      pays.append(postsLater(row.gold, row.goldTitle, 'when connected'));
    }
    if (row.post !== null) pays.append(...cardChips(cards));
    tr.append(postsTownCell(ctx, row.city, row.capital ? 'your capital' : 'your town'), state, pays);
    return tr;
  }

  /** One trading post abroad on the Posts tab. */
  function abroadRow(ctx: TradeContext, row: PostRow, cards: readonly PostCard[]): HTMLElement {
    const tr = element('tr', `is-${row.post.status}`);
    const state = element('td', 'cv-posts-state');
    const pays = element('td', 'cv-posts-yields');
    if (row.post.status === 'established') {
      state.append(element('b', '', 'Established'));
      pays.append(postsGold(row.post.gold, row.goldTitle));
    } else if (row.post.status === 'paused') {
      state.append(element('b', 'is-paused', 'Paused'), element('span', 'cv-posts-sub', row.post.pausedBy ?? ''));
      pays.append(element('span', 'cv-posts-sub', 'Nothing while paused.'));
    } else {
      postsComing(state, 'In', row.post.turnsLeft);
      pays.append(postsLater(postGoldAtSize(row.city), null, 'when established'));
    }
    pays.append(...cardChips(cards));
    tr.append(postsTownCell(ctx, row.city, seatPeople(ctx.state, row.city.ownerId)), state, pays);
    return tr;
  }

  /**
   * The Posts tab: the seat's own towns first, then its trading posts abroad.
   * "Connected" is the word for one of the seat's own towns with its post.
   */
  function drawPosts(ctx: TradeContext): HTMLElement {
    const box = element('div', 'cv-list is-posts');
    const cards = postCards(ctx.state, ctx.seat);
    const own = connectedTownRows(ctx.state, ctx.seat);
    const offers = own.some((row) => row.status === 'apart') ? routeCandidates(ctx, 'connects', null) : [];
    box.append(
      element('h4', 'cv-posts-h', 'Connected towns'),
      postsTable(own.map((row) => connectedRow(ctx, row, cards, offers))),
      element('h4', 'cv-posts-h', 'Posts abroad'),
    );
    const abroad = postRows(ctx.state, ctx.seat);
    const term = figure(RULES.trade.postEstablishTurns);
    if (abroad.length > 0) box.append(postsTable(abroad.map((row) => abroadRow(ctx, row, cards))));
    else box.append(element('p', 'cv-none', 'You have no trading post in a foreign town.'));
    box.append(
      element(
        'p',
        'cv-none is-note',
        `A trade route, by land or by sea, opens your trading post at each of its two towns. The post is established after ${term} turns and then stays. One of your own towns with your post is connected.` +
          (cards.length === 0 ? '' : ' Point at a card to read what it adds to a post.'),
      ),
    );
    return box;
  }

  function drawStrip(ctx: TradeContext): void {
    if (strip === null) return;
    const roads = roadsStrip(ctx, explainEmpireGold(ctx.state, ctx.seat));
    strip.replaceChildren();
    strip.append(element('h4', 'cv-roads-title', 'Roads'));
    const cell = (label: string, value: HTMLElement, extra = ''): HTMLElement => {
      const node = element('span', `cv-rd${extra}`);
      node.append(element('em', 'cv-rd-k', label), value);
      return node;
    };
    strip.append(cell('Laid', sentenceNode('cv-rd-v', [{ n: roads.laid }, roads.laid === 1 ? ' hex' : ' hexes'])));
    const upkeep = cell('Road maintenance', element('b', 'cv-rd-v is-neg', `${signedFigure(roads.upkeep)} gold`));
    if (roads.upkeepSource !== null) upkeep.title = roads.upkeepSource;
    strip.append(upkeep);
  }

  // --- the paint -------------------------------------------------------------------

  function draw(): void {
    const state = options.getState();
    const seat = options.getPlayerId();
    build();
    const ctx = tradeContext(state, seat);

    // The first paint of an opening: a full ledger opens on Running, and an
    // idle caravan finds the best route already chosen, so Send is one press.
    if (fresh) {
      fresh = false;
      if (!ctx.slotFree) tab = 'running';
      else if (ctx.idleCarts.length > 0) {
        const best = bookLines(ctx, 'richest', null)[0];
        if (best !== undefined) {
          choice.chosen = { from: best.row.from.id, to: best.row.to.id, mode: best.mode };
          picked = true;
        }
      }
    }
    // A choice the state no longer offers is let go.
    if (choice.chosen !== null) {
      const row = rowBetween(ctx, choice.chosen.from, choice.chosen.to);
      if (row === undefined || !row.modes.includes(choice.chosen.mode)) choice.chosen = null;
    }
    if (choice.origin !== null && !state.cities.some((city) => city.id === choice.origin && city.ownerId === seat)) {
      choice.origin = null;
    }
    if (choice.lit !== null && !ctx.network.legs.some((leg) => leg.unitId === choice.lit)) choice.lit = null;

    const mark = fingerprint(state, seat);
    if (mark === painted) return;
    painted = mark;

    const list = tab === 'send' && ctx.slotFree ? bookLines(ctx, kind, choice.origin) : [];
    current = { ctx, list };

    // Read the book's keyboard and scroll before anything is written, so the
    // reads cost no layout of their own. They are kept across the repaint
    // while the list is the same list.
    const active = document.activeElement as HTMLElement | null;
    const focusKey = active !== null && book?.contains(active) ? (active.dataset.key ?? null) : null;
    const listKey = `${tab}|${kind}|${choice.origin ?? '-'}`;
    const listTop = listKey === shownList ? (book?.querySelector('.cv-list')?.scrollTop ?? 0) : 0;
    shownList = listKey;

    // The chart's ground is built once for each opening, and again if the turn
    // moved under it (a hot-seat seat change, a turn resolved).
    const key = `${state.turn}|${seat}`;
    if (chart !== null) {
      if (key !== worldKey) {
        worldKey = key;
        returnView = null;
        chart.setHome(homeCells(state, chartTowns(state, seat)));
        chart.setWorld({ state, seat, routes: guardedRoutes(ctx) });
      }
      // The chart follows the choice: a route, an origin, or home. It moves
      // only when the choice moves, so the player's own zoom stands till then.
      // Framed before the scene is set, so the chart's size is read before
      // anything on the page has changed.
      const focus = chartFocus(ctx, choice, chart.towns, picked || choice.chosen === null);
      if (focus.key !== framedKey) {
        const previewing = choice.lit !== null || (!picked && choice.chosen !== null);
        if (previewing && framedKey !== null && (framedKey === 'home' || framedKey.startsWith('origin:'))) {
          const restore = chart.savePan?.();
          returnView = restore ? { key: framedKey, restore } : null;
        }
        if (!previewing && returnView?.key === focus.key) returnView.restore();
        else chart.frame(focus.cells, framedKey !== null);
        if (!previewing) returnView = null;
        framedKey = focus.key;
      }
      chart.setScene(chartScene(ctx, choice, chart.towns, list, tab));
    }

    const bookMark = bookKey(state, seat);
    const rebuild = !(tab === 'send' && bookMark === bookBuilt && book !== null);
    if (!rebuild) {
      patchChosen(ctx);
    } else {
      bookBuilt = bookMark;
      drawFacts(ctx);
      book?.replaceChildren();
      book?.append(drawTabs(ctx));
      if (tab === 'send') {
        book?.append(drawFrom(ctx), drawKinds(ctx), drawList(ctx, list), drawDetail(ctx));
      } else {
        book?.append(tab === 'posts' ? drawPosts(ctx) : drawRunning(ctx));
        if (said !== null) {
          const note = element('div', said.wanting ? 'cv-detail is-said' : 'cv-detail is-empty');
          note.setAttribute('role', 'status');
          note.append(element('p', said.wanting ? 'cv-said wanting' : 'cv-said', said.text));
          book?.append(note);
        }
      }
    }
    const listNode = book?.querySelector<HTMLElement>('.cv-list');
    // A patched list is the same node, still at its scroll.
    if (listNode && rebuild) listNode.scrollTop = listTop;
    if (focusKey !== null) {
      book?.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
    }
    // Keep the chosen line in view.
    const on = book?.querySelector<HTMLElement>('.cv-cand[aria-selected="true"]');
    if (on && listNode) {
      const top = on.offsetTop - listNode.offsetTop;
      if (top < listNode.scrollTop || top + on.offsetHeight > listNode.scrollTop + listNode.clientHeight) {
        listNode.scrollTop = Math.max(0, top - 8);
      }
    }
    if (rebuild) drawStrip(ctx);
  }

  /** Keep the list in place across changes of route or mode. */
  function patchChosen(ctx: TradeContext): void {
    if (book === null || current === null) return;
    for (const line of book.querySelectorAll<HTMLElement>('.cv-cand')) {
      const index = Number(line.dataset.index);
      const entry = current.list[index];
      if (entry !== undefined) updateCandidate(ctx, line, entry, index);
    }
    book.querySelector('.cv-detail')?.replaceWith(drawDetail(ctx));
  }

  // --- the keys -----------------------------------------------------------------------

  /**
   * The screen's keys, taken before the shell's Escape. Escape lets go of one
   * thing at a time (the chosen route, then the origin, then the lit route) and
   * closes the screen only when nothing is chosen. + - 0 zoom the chart; the
   * arrows move through the book's lines.
   */
  function onKey(event: KeyboardEvent): boolean {
    const target = event.target as HTMLElement | null;
    if (target !== null && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return false;
    if (event.key === 'Escape') {
      if (choice.chosen !== null) choice.chosen = null;
      else if (choice.origin !== null) choice.origin = null;
      else if (choice.lit !== null) choice.lit = null;
      else if (said !== null) said = null;
      else return false;
      event.preventDefault();
      event.stopPropagation();
      draw();
      return true;
    }
    if (chart?.handleKey(event) === true) {
      event.preventDefault();
      return true;
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && target?.closest('.cv-list') && book?.contains(target)) {
      const items = [...(book.querySelectorAll<HTMLElement>(tab === 'send' ? '.cv-cand' : '.cv-run-show'))];
      const at = items.indexOf(target.closest<HTMLElement>(tab === 'send' ? '.cv-cand' : '.cv-run-show')!);
      const next = items[Math.max(0, Math.min(items.length - 1, at + (event.key === 'ArrowDown' ? 1 : -1)))];
      if (next !== undefined) {
        if (tab === 'send') {
          const entry = current?.list[Number(next.dataset.index)];
          if (entry !== undefined) choose(entry.row, entry.mode);
          book.querySelector<HTMLElement>(`[data-key="${CSS.escape(next.dataset.key ?? '')}"]`)?.focus({ preventScroll: false });
        } else {
          next.focus();
        }
      }
      event.preventDefault();
      return true;
    }
    return false;
  }

  /**
   * The frame (`modalShell.ts`). What this screen hangs on it is the facts about
   * one opening: the tab, the kind, the origin and the chosen route are a
   * conversation, not the empire, so each opening starts from the defaults.
   */
  const shell = createModalShell({
    overlay,
    body,
    closeButton,
    trigger,
    doors: options.doors,
    onOpen: () => options.onOpen?.(),
    onShow: () => {
      painted = null;
      worldKey = null;
      shownList = null;
      framedKey = null;
      returnView = null;
      bookBuilt = null;
      picked = false;
      fresh = true;
      tab = 'send';
      kind = 'richest';
      choice = { origin: null, chosen: null, lit: null };
      draft = null;
      said = null;
    },
    draw,
    onKey,
    onClose: () => {
      painted = null;
      said = null;
      options.onClose?.();
    },
    onDispose: () => {
      chart?.dispose();
      chart = null;
      room = null;
      book = null;
      strip = null;
      facts.remove();
      current = null;
    },
  });

  return {
    get isOpen(): boolean {
      return shell.isOpen;
    },
    open(): void {
      shell.open();
    },
    close: shell.close,
    toggle: shell.toggle,
    refresh: shell.refresh,
    dispose: shell.dispose,
  };
}

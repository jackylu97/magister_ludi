/**
 * What the interface says about caravans: the route a caravan is carrying, the
 * routes a town is an end of, and the two sentences a plunder is news in.
 *
 * Pure, and separated from the surfaces that print it — the unit sheet, the
 * city panel, the Trade screen and the top bar's gold card — for `figures.ts`'
 * reason and `offerSpread`'s: this suite has no jsdom, so the half of a panel
 * that can be *quietly wrong* has to be a function somebody can call. Everything
 * below is a reader of the simulation or a sentence built out of one; nothing
 * here decides a rule.
 *
 * The thing that used to be worth arguing about
 * --------------------------------------------
 * A **preview** of a route that has not been sent. `explainRouteYield` takes a
 * *caravan*, because a route lives on the piece carrying it (`trade.ts`'s
 * structural decision) — and a candidate partner has to quote what the route
 * *would* pay before any of that exists. This file used to get that by handing
 * the evaluator a **copy** of the trader wearing a route it was not carrying:
 * legal, invisible to the state, and one refactor away from being a lie.
 *
 * It is gone, and the offer it priced is gone with it (2026-08-28, the user's
 * ruling): there is no send mode and no board full of plates any more, so this
 * file no longer previews anything. `explainRouteYieldBetween` (`trade.ts`) is
 * the sim's own answer to "what would a route between these two towns pay", and
 * the Trade screen — the one surface that asks — asks *it* directly
 * (`tradeScreen.ts`, `tradeOrigins`). One implementation, no copy in between.
 */

import { cityHoldsPost, cityPostPays, postGold, postSince, postTurnsLeft, routeAge, routeMode } from '../sim/routes';
import { atWar } from '../sim/wars';
import { seatPeople } from '../sim/leaderData';
import { signedYield } from '../sim/yieldFormat';
import { type City, type GameState, type Unit, capitalCityOf } from '../sim/state';
import {
  type RouteEndReport,
  type RouteYieldLine,
  type TraderPlunder,
  explainRouteOwnerYieldBetween,
  explainRouteYield,
  foldRouteYield,
  routeCities,
  routeIsInternational,
  routeSlots,
  anyRouteSlotOpen,
  usedRouteSlots,
} from '../sim/trade';
import { cityDisplayName } from './cityDisplay';
import { type YieldKey, METER_MARK_GLYPH, YIELD_GLYPH, signedFigure } from './figures';
import { splitYieldText } from './yieldMark';

/**
 * The voices a route pays, in the order every surface prints them.
 *
 * Three of them for a domestic route and five since a route may end abroad (the
 * international ruling of 2026-09-03) — one list, because a caravan's figures
 * are printed by the same sentence wherever they land and a second list for the
 * foreign case is exactly the drift this file exists to end. A domestic fold
 * reads byte-identically: its two new voices are zero, and a zero is left out.
 *
 * **Six since batch C8**, which gave a trade route a faith voice. That was not a
 * new thing a caravan could carry so much as a thing it had been carrying
 * unpaid: Mansa Musa's The Hajj promises faith on two route rows and printed it
 * on the card face while the fold had nowhere to put it. Leaving faith out here
 * would have reproduced the same fault one layer up — the town banks the faith
 * and the panel does not mention it — so the list follows the fold.
 */
const ROUTE_KEYS = [
  'food',
  'production',
  'gold',
  'science',
  'culture',
  'faith',
] as const;

/**
 * "+3🌾 +2⚙ +1💰" — what a route is worth, zeroes left out.
 *
 * Composed in `YIELD_GLYPH` and printed through `setYieldText` by whoever shows
 * it, which is the seam `yieldMark.ts` describes: this builds the sentence, the
 * printer draws the marks. A route worth nothing at all says so in words rather
 * than as a row of `+0`s — a partner with no buildings and eight people between
 * the two towns is a real answer and it is the argument *against* sending.
 */
export function routeFigures(fold: {
  food: number;
  production: number;
  gold: number;
  /** Absent on a caller that has only ever known the domestic three. */
  science?: number;
  culture?: number;
  /** Absent on a caller written before a caravan could carry faith (C8). */
  faith?: number;
}): string {
  const parts = ROUTE_KEYS.filter((key) => (fold[key] ?? 0) !== 0).map(
    (key) => `${signedFigure(fold[key] ?? 0)}${YIELD_GLYPH[key]}`,
  );
  return parts.length === 0 ? 'nothing yet' : parts.join(' ');
}

/**
 * One voice's worth of a composed figure — `+3🌾` — and the voice it is in.
 *
 * `key` is `null` for a run that names no voice: "nothing yet", or any words a
 * figure is written among. Such a run still goes through the mark printer, so a
 * glyph inside it is drawn rather than typed; it simply takes no colour.
 */
interface TradeFigureRun {
  key: YieldKey | null;
  text: string;
}

/**
 * A composed route figure cut into **one run per voice**, so the trade sheet can
 * print each in its own ink (batch R3, the user: *"colorize the yields in the
 * trade screen"* — the mark and the number alike).
 *
 * A string in and a list out, rather than a second composer beside
 * `routeFigures`: every surface on that sheet already holds the figure as a
 * *string* — a card's `figures`, a running route's, the ledger's line — and
 * handing four of them a parts list would have meant four interfaces changing
 * to say a thing the string already says. `splitYieldText` is the same walk the
 * printer takes, so the cut is made where the marks are and nowhere else, and a
 * voice this file never heard of colours itself the day it is composed in.
 *
 * The **mark closes its run**, which is what makes the colour cover both halves:
 * `+3🌾` is one span, and the drawn mark inside it is `currentColor`-masked
 * (`yieldMark.ts`), so the figure's ink is the mark's ink by construction rather
 * than by two rules agreeing. The separator between runs is left to the caller —
 * it belongs to neither voice, and a leading space inside a coloured span is a
 * space in the wrong colour.
 */
export function tradeFigureRuns(text: string): TradeFigureRun[] {
  const runs: TradeFigureRun[] = [];
  let plain = '';
  for (const part of splitYieldText(text)) {
    if (part.kind === 'mark') {
      runs.push({ key: part.key, text: `${plain.trimStart()}${YIELD_GLYPH[part.key]}` });
      plain = '';
      continue;
    }
    // A meter glyph is not a voice and takes no colour, so it rides the plain
    // run — where the printer still draws it, since `setYieldText` knows both
    // tables. A trade figure has never carried one; this is the honest fallback
    // rather than a dropped character.
    plain += part.kind === 'text' ? part.text : METER_MARK_GLYPH[part.key];
  }
  if (plain.trim() !== '') runs.push({ key: null, text: plain.trimStart() });
  return runs;
}

/** "2 of 3 routes" — what the empire is running against what it may. */
export function routeSlotsLine(state: GameState, playerId: number): string {
  const held = routeSlots(state, playerId);
  return `${usedRouteSlots(state, playerId)} of ${held} route${held === 1 ? '' : 's'}`;
}

/**
 * Is there a route slot free — the one refusal the interface says in its **own**
 * words (user, 2026-08-28).
 *
 * Asked here rather than by reading `routeStartable`'s sentence, because
 * matching prose to decide what a refusal *meant* is how two files start
 * disagreeing the first time one of them is reworded. The two counts are the
 * sim's own and the question is the sim's own clause; only the sentence below
 * is ours, and it is ours because the user wrote it.
 *
 * Under The Grand Canal a full empire may still start a domestic route from a town
 * that has none, so the question is the simulation's `anyRouteSlotOpen`.
 */
export function hasFreeRouteSlot(state: GameState, playerId: number): boolean {
  return anyRouteSlotOpen(state, playerId);
}

/**
 * The user's own words for a full route ledger, verbatim (2026-08-28).
 *
 * The **one** sentence in trade the interface does not take from the reducer,
 * and it is a deliberate exception rather than a drift: the sim's clause says
 * which of two states the empire is in ("no trade routes — build a market" /
 * "all 2 of your trade routes are running"), and the user asked for one line
 * that says what to *do* about either. Every surface that greys for the slot
 * clause prints exactly this — the trader's sheet and every Start button on the
 * Trade screen — so the two cannot say different things about one fact.
 *
 * Batch TR1 changed one word: "harbours" became "lighthouses", because the
 * Harbour no longer gives a trade route and the Lighthouse does (the user's
 * ruling of 2026-11-10, `docs/flags.md` (ggggggg): "Each market/lighthouse
 * should only give 1 trade route").
 */
export const NO_ROUTE_CAPACITY =
  'Not enough trade route capacity. Build markets and lighthouses to gain more.';

/** A caravan's live route, as the unit sheet reads it. See `routeReading`. */
export interface RouteReading {
  fromName: string;
  toName: string;
  /** "+3🌾 +2⚙ +1💰", or "nothing yet". */
  figures: string;
  /** The lines `figures` is the fold of — the hover ledger. */
  lines: RouteYieldLine[];
  /**
   * True when this route runs **by sea** (the ruling of 2026-09-03) — the
   * caravan sails and lays no road.
   *
   * Said out loud on the line only for a sea route, which is presence-is-state
   * read as prose: by land is what a route has always been and needs no word,
   * and a sheet that labelled both would put a badge on every caravan in a game
   * with no coast in it.
   */
  sea: boolean;
  /**
   * True when the route ends in **another empire's** town (the international
   * ruling of 2026-09-03).
   *
   * `sea`'s sibling and read the same way — a fact about the route that changes
   * the sentence rather than a second sentence. It also says which fold `lines`
   * came from: a foreign route's figures are what the **sender** takes, because
   * the sheet it is printed on is the sender's.
   */
  foreign: boolean;
  /** "Caravan · Uruk ⇄ Nippur · +3🌾 +2⚙ +1💰". */
  line: string;
}

/**
 * What this caravan is carrying, or `null` for a piece with no route.
 *
 * No turn count: a route has no term since batch TR2, and runs until it is
 * cancelled or something else ends it.
 */
export function routeReading(state: GameState, unit: Unit, pair = routeCities(state, unit)): RouteReading | null {
  const route = unit.trade;
  if (!route) return null;
  const fromName = pair ? cityDisplayName(state, pair.from) : 'a lost city';
  const toName = pair ? cityDisplayName(state, pair.to) : 'a lost city';
  // **Whose sheet this is** decides which fold it prints (the international
  // ruling of 2026-09-03): a domestic route's every voice is banked by the
  // destination, which is this seat's town too, so its own fold is the honest
  // answer — while a route ending abroad pays this seat directly and pays the
  // partner a coin that is none of this sheet's business.
  const foreign = pair !== null && routeIsInternational(pair.from, pair.to);
  const lines = pair
    ? explainRouteOwnerYieldBetween(state, pair.from, pair.to, routeMode(route), routeAge(state, route))
    : [];
  const figures = routeFigures(foldRouteYield(lines));
  const sea = route.sea === true;
  const way = sea ? ' · by sea' : '';
  return {
    fromName,
    toName,
    figures,
    lines,
    sea,
    foreign,
    line: `Caravan · ${fromName} ⇄ ${toName}${way} · ${figures}`,
  };
}

/** One route a city is an end of. See `cityRouteRows`. */
interface CityRouteRow {
  /** True when this town is the route's **origin** — where the caravan set out. */
  outbound: boolean;
  /** "← Ur · +3🌾 +2⚙" (pays here) or "→ Nippur" (pays there). */
  text: string;
  /** The town at the route's other end, by its shown name. */
  place: string;
  /**
   * What the route pays this seat, as the trade sheet prints it
   * (`routeReading`): the destination's fold for a route inside the empire,
   * the sender's for one that ends abroad. "nothing yet" for a route worth
   * nothing so far. The city screen's Trade routes row prints it on the right.
   */
  figures: string;
}

/**
 * Every route this town is an end of, its own first.
 *
 * Two readings and they are deliberately not symmetric, and which one carries
 * the figures **flipped with the direction of payment** (2026-08-27: the
 * origin's buildings set the figure, the destination banks it —
 * `docs/trade.md`'s Revisions). An **inbound** route is this city's asset now
 * — it pays *here*, off the partner's buildings — so it carries what it is
 * worth. An **outbound** route pays somewhere else and is a fact about the
 * partner: naming it is enough.
 *
 * Walked in `state.units` order like every other sweep, so the list is a fact
 * about the state rather than about who happened to ask.
 */
function* routesAtCity(state: GameState, city: City) {
  for (const unit of state.units) {
    const route = unit.trade;
    if (!route || unit.ownerId !== city.ownerId || (route.from !== city.id && route.to !== city.id)) continue;
    const pair = routeCities(state, unit);
    if (pair) yield { unit, route, pair };
  }
}

/** The closed summary needs only the count of valid routes. */
export function cityRouteCount(state: GameState, city: City): number {
  return Array.from(routesAtCity(state, city)).length;
}

export function cityRouteRows(state: GameState, city: City): CityRouteRow[] {
  const rows: CityRouteRow[] = [];
  for (const { unit, route, pair } of routesAtCity(state, city)) {
    // What it pays the seat, read as the trade sheet reads it (`routeReading`).
    const reading = routeReading(state, unit, pair)!;
    const figures = reading.figures;
    if (route.from === city.id) {
      const place = cityDisplayName(state, pair.to);
      rows.push({ outbound: true, text: `→ ${place}`, place, figures });
    } else {
      const place = cityDisplayName(state, pair.from);
      const here = routeFigures(foldRouteYield(explainRouteYield(state, unit)));
      rows.push({ outbound: false, text: `← ${place} · ${here}`, place, figures });
    }
  }
  return rows;
}

/**
 * "✶ A caravan of Uruk's plundered: +30💰, +10🌾 +10⚙ → Nippur" — the
 * pillager's half.
 *
 * The camp bounty's sentence one occasion over, and built to the same shape on
 * purpose: the gold first because it is always paid, then the goods and the town
 * that received them, then the **forfeited** clause when there was nowhere to
 * put them. `TraderPlunder.warning` is the sim's own words for that, and it is
 * said out loud for the camp's reason — a boon that vanished silently is the
 * interface keeping a secret.
 *
 * `victim` is the empire that lost the caravan, named by the caller: the plunder
 * report carries a seat id and naming a seat is the interface's business.
 */
export function plunderSpoilsSentence(plunder: TraderPlunder, victim: string): string {
  return `✶ A caravan of ${victim}’s plundered: ${plunderSpoils(plunder)}`;
}

/**
 * "+30💰, +10🌾 +10⚙ → Nippur · grows to 5" — what a plunder was *worth*, with
 * no sentence around it.
 *
 * Split out of `plunderSpoilsSentence` because there are now two occasions that
 * quote the figures and only one of them is the pillager watching from
 * elsewhere: an attack this seat **ordered** says it in the attacker's own words
 * ("Warrior plunders the caravan of Uruk: …", `reportCombatNotice` in
 * `controls.ts`), and it must not read as a third-party report of something the
 * player just did. Two sentences, one composer — the figures cannot drift, which
 * is the only part of this that is arithmetic.
 */
export function plunderSpoils(plunder: TraderPlunder): string {
  // A plunder is a windfall, composed exactly and printed rounded (batch X).
  const parts = [`${signedYield(plunder.gold)}${YIELD_GLYPH.gold}`];
  if (plunder.cityName !== null) {
    const goods = [
      `${signedYield(plunder.food)}${YIELD_GLYPH.food}`,
      `${signedYield(plunder.production)}${YIELD_GLYPH.production}`,
    ].join(' ');
    const grew = plunder.grownTo === null ? '' : ` · grows to ${plunder.grownTo}`;
    parts.push(`${goods} → ${plunder.cityName}${grew}`);
  } else if (plunder.warning !== null) {
    parts.push(plunder.warning);
  }
  return parts.join(', ');
}

/**
 * "Your route to Nippur has ended" — a route that stopped, in one line.
 *
 * Every sentence below **names the destination and says the route ended**, and
 * that is the ruling of 2026-09-17 (`docs/flags.md` (jjjjjj)). An earlier
 * sentence read "The caravan from Uruk has come home" for every ending, which
 * read as good news about an *arrival*, so a player never connected it to the
 * route disappearing. A route is named by where it was **bound**, like the
 * plunder sentence beside it, because that is the thing the player chose and
 * the thing they have lost. Each sentence also says that the cart is idle,
 * because the next Send uses it before it hires another.
 *
 * Since batch TR2 a route has no term, so no route ends by coming home and
 * every report names its reason (`RouteEndReport.ended`).
 */
export function routeEndSentence(state: GameState, report: RouteEndReport): string {
  const named = (id: number): string => {
    const city = state.cities.find((row) => row.id === id);
    return city ? cityDisplayName(state, city) : 'a lost city';
  };
  const to = named(report.to);
  switch (report.ended) {
    case 'war':
      return `✶ Your route to ${to} has ended — the war has closed the road. The cart is idle.`;
    case 'razed':
      return `✶ Your route to ${to} has ended — the town is pulled down. The cart is idle.`;
    case 'partnerLost':
      return `✶ Your route to ${to} has ended — its towns are no longer both yours. The cart is idle.`;
    case 'ban':
      return `✶ Your route to ${to} has ended — your law forbids trade with other empires. The cart is idle.`;
    default: {
      const unhandled: never = report.ended;
      void unhandled;
      return `✶ Your route to ${to} has ended. The cart is idle.`;
    }
  }
}

/**
 * "Your caravan to Nippur was plundered" — the other half, and the one that
 * costs something.
 *
 * **The one sentence both paths print.** A cart is lost either by a blow
 * (`CombatOutcome.plundered`) or by a piece simply walking onto it
 * (`ArrivalReport.plundered`), and until the ruling of 2026-09-17 only the
 * first told the owner anything at all (`docs/flags.md` (jjjjjj)).
 *
 * It reads the destination off the report rather than taking a name, and that
 * is the fix rather than a tidying. The caravan is off the board by the time
 * anybody reports this and the route died with it (`trade.ts` — a plundered
 * caravan is a plundered route), so the far end cannot be re-derived; the
 * interface's first answer was a snapshot of its own caravans taken before the
 * command was dispatched, which can only work when the raider's client and the
 * owner's are the same one. `TraderPlunder.toCityId` is carried at settle time
 * instead, so a rival's order names the loss as well as one's own does. A far
 * end that cannot be named still gets an honest sentence rather than a guess.
 */
export function plunderLossSentence(state: GameState, plunder: TraderPlunder): string {
  const city =
    plunder.toCityId === null
      ? undefined
      : state.cities.find((row) => row.id === plunder.toCityId);
  return city === undefined
    ? '✶ Your caravan was plundered'
    : `✶ Your caravan to ${cityDisplayName(state, city)} was plundered`;
}

// --- the trading posts ----------------------------------------------------------

/** Where a post stands: paying, not yet established, or stopped for now. */
export type PostStatus = 'established' | 'growing' | 'paused';

/** This seat's trading post in one town. See `postReading`. */
export interface PostReading {
  status: PostStatus;
  /** The turns until it is established. Nought once it is. */
  turnsLeft: number;
  /** Why an established post pays nothing now, or `null`. */
  pausedBy: string | null;
  /** The gold the post pays each turn now (`postGold`). Nought unless established and paying. */
  gold: number;
}

/**
 * This seat's trading post in this town, or `null` if it has none.
 *
 * A route opens a post at both of its ends. The post is established after
 * `rules.trade.postEstablishTurns` turns and then stays for good. A war with
 * the town's owner or a blockade of the town stops its pay and nothing else
 * (`cityPostPays`, `routes.ts`).
 */
export function postReading(state: GameState, city: City, seat: number): PostReading | null {
  if (postSince(city, seat) === undefined) return null;
  const turnsLeft = postTurnsLeft(state, city, seat) ?? 0;
  if (!cityHoldsPost(state, city, seat)) return { status: 'growing', turnsLeft, pausedBy: null, gold: 0 };
  if (cityPostPays(state, city, seat)) {
    return { status: 'established', turnsLeft: 0, pausedBy: null, gold: postGold(state, city, seat) };
  }
  const pausedBy = atWar(state, seat, city.ownerId)
    ? `at war with the ${seatPeople(state, city.ownerId)}`
    : 'the town is blockaded';
  return { status: 'paused', turnsLeft: 0, pausedBy, gold: 0 };
}

/** How one of the seat's own towns stands: always connected, connected, being connected, or not. */
export interface ConnectionReading {
  status: 'capital' | 'connected' | 'connecting' | 'apart';
  /** Turns until the trading post here is established. Zero unless `connecting`. */
  turnsLeft: number;
}

/**
 * Is this town of the seat's connected (the ruling of 2026-12-26: a connected
 * town is a town with your established trading post)? `null` for a town of
 * another seat's, which is never "connected": it holds your trading post or not.
 *
 * It reads only the post's date. The map label asks it for every town, and
 * whether a post pays now would ask about blockades too.
 */
export function connectionReading(state: GameState, city: City, seat: number): ConnectionReading | null {
  if (city.ownerId !== seat) return null;
  if (capitalCityOf(state, seat)?.id === city.id) return { status: 'capital', turnsLeft: 0 };
  const turnsLeft = postTurnsLeft(state, city, seat);
  if (turnsLeft === undefined) return { status: 'apart', turnsLeft: 0 };
  return turnsLeft > 0 ? { status: 'connecting', turnsLeft } : { status: 'connected', turnsLeft: 0 };
}

/** "Connected", "Connected in 4 turns", "Not connected". The same words on every surface. */
export function connectionWords(reading: ConnectionReading): string {
  if (reading.status === 'apart') return 'Not connected';
  if (reading.status !== 'connecting') return 'Connected';
  return `Connected in ${reading.turnsLeft} ${reading.turnsLeft === 1 ? 'turn' : 'turns'}`;
}

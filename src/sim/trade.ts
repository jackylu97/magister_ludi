import { recordScalingOccasion } from './statecraft/draft';
import { wagerIncome } from './wagerMilestoneData';
/**
 * Trade: caravans, and the lifecycle of the route one carries (`docs/trade.md`).
 *
 * The **verbs and the plumbing** — sending a caravan, refusing a send, the
 * slots an empire may fill, ending a route, and what plundering one pays. The
 * verbs proper are in `commands.ts` and the shuttle is a phase in `turn.ts`,
 * exactly as every other subsystem splits.
 *
 * What left, and why
 * ------------------
 * Two of this file's four sides moved out on 2026-08-28 and are **re-exported
 * from here**, so every screen keeps one import site for trade:
 *
 *   · what a route *pays* → `routeYields.ts` (with the pair resolution, which is
 *     what "this route still describes the board" means);
 *   · what the empire's treasury makes and loses beyond its towns → the roads,
 *     the connection fill and the four-line ledger → `empireGold.ts`.
 *
 * Both are **leaves that import neither `cities.ts` nor this file**, and that is
 * the whole point. `cities.ts` folds a caravan's lines into `foldCity` and
 * banks `empireGold` in `collectYields`, while this module asks `cities.ts` for
 * the nearest town and the windfall settlements — so the two largest modules in
 * the simulation imported each other at load time, which surfaced once as a
 * `foldTile is not a function` at test load. The rule that replaces it is
 * asserted rather than reasoned about: `test/mapgen/moduleCycles.test.ts` loads
 * every `src/sim` module first in turn, and `test/sim/cities.test.ts` reads
 * `cities.ts` and fails if `./trade` reappears in it.
 *
 * The route is the piece
 * ---------------------
 * There is no `GameState.routes`. A route lives on the caravan carrying it
 * (`Unit.trade`), which is the one structural decision the design doc left open,
 * and it is settled this way because every other shape needs a rule for what
 * happens to the register when the piece dies. With the route on the piece a
 * plundered caravan is a plundered route, "how many am I running" is a count of
 * units, and nothing anywhere can hold a row pointing at a unit that is not
 * there. The cost is that a route is only ever as durable as its trader — which
 * is exactly the tension the user asked for when they said a caravan can be
 * pillaged.
 *
 * Nothing is snapshotted
 * ----------------------
 * What a route pays is derived every turn from the two cities as they stand: an
 * origin that finishes a library raises the route next turn, and either end
 * changing hands stops paying at all. `Unit.trade` carries four
 * facts and not one number. That is rule 5 read from the far end — the totals
 * are the fold of `explainRouteYield`, and there is no second ledger to keep in
 * step.
 *
 * The caravan is a route, not a piece you position
 * ------------------------------------------------
 * The user's ruling of 2026-08-28, and it replaced a verb: *"the caravan has an
 * action 'start route' and you choose from an available trade route in the trade
 * screen (from any city). Once chosen, the caravan teleports to the origin city
 * and begins the route as before. I want to remove all micromanagement of
 * units."*
 *
 * So `startRoute` names **both** cities and the trader's own position is
 * irrelevant — it may be standing in a field, in the wrong town, or wherever it
 * stopped when its last route ended. The command teleports it into the origin's
 * gates and the route begins there. That is a deliberate trade of simulation for
 * ergonomics, and it is the right trade for exactly the reason the ruling gives:
 * walking a caravan to the town it should set out from is a chore with no
 * decision in it, and the decision — *which pair of towns is worth a route* —
 * was being buried under the chore.
 *
 * The consequence for the gate is that the *unit* half and the *route* half come
 * apart, so they are two functions over one implementation: `routeStartable`
 * answers everything a pair of towns can be asked on its own (the screen greys a
 * row with it before any trader is chosen) and `startRouteError` is that plus
 * the three clauses only a piece can answer. Nothing is duplicated between them.
 *
 * A route may end abroad
 * ----------------------
 * The user's ruling of 2026-09-03, and it closed the deferral this docblock used
 * to state: a route had to join two cities of the **same empire**, because
 * without a war state and without diplomacy "trade with me" had nothing to mean
 * and a foreign route would have been a gift with no way to refuse it. Both
 * exist now, so the clause became two questions asked of the partner's seat —
 * **at peace**, and **met** — and nothing else about the gate changed: the
 * slots, the one-route-per-direction rule, the mode and the range are asked of a
 * foreign pair exactly as they are of an own one.
 *
 * What a foreign route *pays* is a different table read by a different clause,
 * and it is in `routeYields.ts` where every other route figure is: no building
 * lines at all, a flat science, culture and coin to the **sender**, and one coin
 * to the **host** as a line in that town's own fold. A war between the two ends
 * stops it paying the instant it is declared (`routeCities`) and the broom that
 * follows the declaration ends it properly (`cancelRoutesBetween`).
 *
 * **A caravan trades at the gates.** A foreign city hex is closed to a march and
 * always was, so a leg ending abroad ends on the partner's doorstep rather than
 * inside it — see `routeGoals`, which is the whole of that rule and the reason
 * no rule of movement, stacking or capture had to be touched to ship this.
 *
 * The road is not owned by anybody who walks it
 * ---------------------------------------------
 * `Tile.road` carries the *builder's* seat, and it is asked exactly one question:
 * who pays the upkeep. Movement never asks (`isRoadStep` in `pathfind.ts` reads
 * presence and nothing else) — an invader uses your roads, which is Civ's rule
 * and the honest one.
 *
 * A route is entirely land, or entirely sea
 * -----------------------------------------
 * The user's ruling of 2026-09-03, and it began as a bug: *"trade routes
 * shouldn't create roads over water, trade routes should stay entirely either
 * land only routes or water only routes. For the purpose of building roads, we
 * should have an option to go by sea or go by land when available."*
 *
 * A caravan's ordinary profile lets it embark, so the shortest path between two
 * towns across a bay was a march with a swim in the middle — and `layRoadUnder`
 * paved every hex it rested on, sea included. The fix is not a clause in the
 * paving; it is that **a route has a mode** (`RouteMode`), the mode is a
 * narrowing of the survey the caravan walks (`routeProfile`), and the two
 * narrowings are exhaustive:
 *
 *   · **land** — `embarks: false`, which is the profile The Founders' Road has
 *     always surveyed with (`layFoundingRoad`, `cities.ts`), for the same reason
 *     said the other way round: a road does not cross water, so a route that
 *     lays road may not either;
 *   · **sea** — confined to the water and to the route's two harbours
 *     (`MoveProfile.ports`, second reading), and it **lays no road at all**.
 *
 * The choice rides on the command (`StartRouteCommand.mode`) and then on the
 * route (`TradeRoute.sea`), because the return leg is re-pathed by a phase
 * (`marchTraders`) that has no command to read. An absent mode is resolved by
 * `surveyRoute`'s stated default: **land where a land path exists, else sea**.
 */

import { buildingDef } from './buildingData';
import {
  nearestOwnedCity,
  payOccasionRiders,
  refreshCityDerived,
  settleGrowthWindfall,
  settleProductionWindfall,
} from './cities';
// **A function-level cycle, and the documented kind** (`statecraft.ts` ↔
// `cities.ts` is the precedent): `diplomacy.ts` imports this module for the war
// broom (`cancelRoutesBetween`) and this module asks it one question back — have
// these two empires met — inside a gate, never at load time. Nothing here reads
// a value from it while modules are being evaluated, which is the whole of the
// claim `test/mapgen/moduleCycles.test.ts` asserts by loading every module in
// `src/sim` first in turn.
import { hasMetSeat } from './diplomacy';
import { type Tile, getTileAt, tileHex, tileIndex, tileNeighbors, wrappedDistance } from './map';
import {
  type Cell,
  type MoveProfile,
  type SearchProof,
  findPathToFirst,
  moveProfile,
  pathTurns,
} from './pathfind';
import { RULES } from './rulesData';
import {
  type City,
  type GameState,
  type Unit,
  cityById,
  playerById,
  realPlayers,
  unitById,
  isBarbarian,
} from './state';
import { atWar } from './wars';
import {
  cardActionRule,
  cardBehaviorRule,
  cardRulePercent,
  payWindfallGrants,
  windfallPayout,
} from './statecraft/evaluator';
import { cardRouteSlots, settleCultureWindfall } from './statecraft/draft';
// Expansionist batch E12: what a town holds, a card's grants included.
// Commerce batch T3: the card that makes a home route pay its origin a copy.
// Batch DT7: the card behind a ban, by name, for the refusal's sentence.
import { cardHoldingRule, townBuildings } from './statecraft/evaluator';
import { type UnitTypeId, trades, unitDef } from './unitData';
import { fullMovement } from './units';
// The two halves that had to leave (2026-08-28). `cities.ts` folds a caravan's
// lines into `foldCity` and banks `empireGold` in `collectYields`, and while
// both lived here that made the two largest modules in the simulation import
// each other at load time. They now sit where neither hub can reach back —
// `routeYields.ts` and `empireGold.ts` import no city and no trade — and this
// file imports what it still uses and **re-exports the rest**, so a screen that
// reads a route and the ledger together still has one import site for trade.
import { routeCities, routeIsLive } from './routeYields';
// The mode's own three names, from the leaf that owns them (see the re-export
// below): a `export … from` binds nothing locally, and every gate in this file
// is written in terms of a mode.
import {
  type RouteMode,
  ROUTE_MODES,
  caravanTypeFor,
  cityPostPays,
  postEstablishedThisTurn,
  postSince,
  postTermTurns,
  routeIsInternational,
} from './routes';
import { bumpEconomy } from './slate';
// The kept leg surveys (the Caravans screen's open time, 2026-11-26). A leaf
// that imports nothing of trade: the measurement it keeps is handed down as a
// closure (`routeLegSurvey`).
import { type LegHoist, type LegSurvey, keptLegSurvey } from './routeSurveys';

export {
  type RouteYieldLine,
  cityRouteYields,
  explainRouteSenderYield,
  explainRouteSenderYieldBetween,
  explainRouteOriginYieldBetween,
  explainRouteOwnerYieldBetween,
  explainRouteHomeShareBetween,
  explainRouteYield,
  explainRouteYieldBetween,
  foldRouteYield,
  routeCities,
  routeIsInternational,
  routeIsLive,
  senderRouteYields,
} from './routeYields';
export {
  type ConnectedCity,
  type TradeGoldLine,
  connectedCities,
  empireGold,
  explainEmpireGold,
  roadsBuiltBy,
} from './empireGold';

const TRADE = RULES.trade;

// --- what a route is --------------------------------------------------------

/** Every unit of this empire currently carrying a route, in `state.units` order. */
export function tradersOf(state: GameState, playerId: number): Unit[] {
  const list: Unit[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    if (unit.trade === undefined) continue;
    list.push(unit);
  }
  return list;
}

/**
 * **Every cart of this empire's standing with no route on it** — the wagons a
 * Send re-uses before it hires one (the R4 ruling, 2026-09-09: *"sending a trade
 * route should first aim to re-use a route that's already been purchased"*).
 *
 * `tradersOf`'s mirror, and the pair is the point: that one is the laden wagons
 * (the slots actually spent), this one is the bought-and-waiting. A route that
 * ends (a cancel, a war, a lost town, a ban) leaves its cart on the board — the
 * piece is kept, not spent — so hiring a second while it waits is a coin paid
 * for nothing.
 *
 * Asked of **`UnitDef.routeOnly`** rather than of `trades`, which is the ruling's
 * own word and the honest marker for the question: `trades` answers "may this
 * piece carry a route" and would one day take a cargo ship bought at a shipyard;
 * `routeOnly` answers "this piece exists *because* a route was hired", and that
 * is exactly the wagon the sheet is looking for. Nothing here names a trader.
 *
 * `state.units` order, which is id order (`createUnit` appends and ids only
 * climb) — so "the first idle cart" is the lowest id, the same answer on every
 * client and in every replay.
 */
export function idleTraders(state: GameState, playerId: number): Unit[] {
  const list: Unit[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    if (unitDef(unit.type).routeOnly !== true) continue;
    if (unit.trade !== undefined) continue;
    list.push(unit);
  }
  return list;
}

/**
 * **Is there anywhere at all to send a cart** — the cheap half of the gate, and
 * the ruling's own definition of "nothing to send".
 *
 * R4 asks End Turn to prompt a seat that has an idle cart *and* a route it could
 * open, and says the other case out loud: *"an idle cart with nothing to send
 * (no partner, no slot) blocks nothing"*. Those two words are this function —
 * the slot clause and the partner clause of `routeStartable`, and **not** the
 * path or the range, which are A* twice a pair.
 *
 * That cut is deliberate and it is about cost, not about laziness. `firstBlocker`
 * is asked by the interface once a press and by the bot's driver once an *ask*,
 * dozens of times a turn on a state whose revision moves under it — so the
 * memoised `readRoutes` (619ms fresh on a thirteen-town board) may not be asked
 * from there at all. What is left is a walk of the towns with no pathfinding in
 * it, and it errs the only way a nag may err: toward prompting for a partner
 * that turns out to be out of range, where the sheet then says so in the gate's
 * own sentence.
 */
export function hasSendablePair(state: GameState, playerId: number): boolean {
  const free = usedRouteSlots(state, playerId) < routeSlots(state, playerId);
  if (!free && !cardActionRule(state, playerId, 'firstDomesticRouteFree')) return false;
  // The routes already running, keyed by the ordered pair — the gate's third
  // clause, taken once rather than per pair (a caravan runs A→B; B→A is its own
  // route, ruled 2026-09-03).
  const running = new Set<string>();
  for (const other of tradersOf(state, playerId)) {
    if (routeIsLive(state, other)) running.add(`${other.trade!.from}:${other.trade!.to}`);
  }
  // The gate's ban clause (batch DT7), or End Turn would prompt a seat under The
  // Sea Ban for a partner it may never send to, every turn.
  const banned = foreignRouteBan(state, playerId) !== null;
  for (const from of state.cities) {
    if (from.ownerId !== playerId) continue;
    for (const to of state.cities) {
      if (to.id === from.id) continue;
      if (to.ownerId !== playerId) {
        if (banned) continue;
        const them = playerById(state, to.ownerId);
        if (them === undefined || isBarbarian(state, them.id)) continue;
        if (atWar(state, playerId, to.ownerId)) continue;
        if (!hasMetSeat(state, playerId, to.ownerId)) continue;
      }
      if (!free && !routeSlotOpen(state, playerId, from, to)) continue;
      if (!running.has(`${from.id}:${to.id}`)) return true;
    }
  }
  return false;
}

/**
 * The city this caravan is walking toward on the leg it is on now.
 *
 * `null` when the route has stopped describing the board, which is the shuttle's
 * signal to end it.
 */
export function routeTarget(state: GameState, unit: Unit): City | null {
  const pair = routeCities(state, unit);
  if (!pair || !unit.trade) return null;
  return unit.trade.outbound ? pair.to : pair.from;
}

/** True when the unit is standing on this city's centre. */
export function standsIn(unit: Unit, city: City): boolean {
  return unit.col === city.col && unit.row === city.row;
}

/**
 * Ends a route now, leaving the piece where it is.
 *
 * The key is *deleted* rather than flagged, because presence is the state (see
 * `Unit.trade`): a trader that has never been sent and one whose route ended
 * must serialise identically. The destination is re-seated through the
 * register's own helper, because that town has just stopped receiving a
 * caravan's food and the panel it would otherwise lie to is that one
 * (`refreshCityDerived`).
 */
export function endRoute(state: GameState, unit: Unit): void {
  const route = unit.trade;
  if (!route) return;
  delete unit.trade;
  // The commercial post at each end, before the destination is re-seated: a
  // route that ends before its empire's presence here ripened takes the record
  // with it, and one that ends after it changes nothing. See `closePost`.
  closePost(state, cityById(state, route.from), unit.ownerId);
  closePost(state, cityById(state, route.to), unit.ownerId);
  // Under The Estado da Índia a route also opened posts in the towns it
  // passed. See `closePassedPosts`.
  closePassedPosts(state, unit.ownerId);
  const to = cityById(state, route.to);
  if (to && to.ownerId === unit.ownerId) refreshCityDerived(state, to);
  refreshRouteOrigin(state, unit.ownerId, cityById(state, route.from), to);
}

/** A new or cancelled route can change what its origin city receives. */
function refreshRouteOrigin(
  state: GameState, playerId: number, from: City | undefined, to: City | undefined,
): void {
  if (from && to && from.ownerId === playerId) refreshCityDerived(state, from);
}

// --- commercial posts -------------------------------------------------------

/**
 * **The writers of `City.posts`.** There are three, all in this file:
 *
 *   · `openPost` (this function): a route opens a record at each of its ends;
 *   · `closePost`: a record that has not yet ripened is dropped when this
 *     empire's last route to the town ends;
 *   · `writeEstablishedPost` (Commerce batch T4, The World's Fair): a reward
 *     puts down a post that is established at once.
 *
 * The design (`docs/six-decks-first-cut.md`): *"A paying route that reaches its
 * destination and completes a normal twenty-turn term establishes that
 * operator's commercial post at both endpoints. Starting/cancelling does not
 * qualify."*
 *
 * Written as a **date opened and a date kept** rather than as a sweep that looks
 * for ripe routes each turn. An empire's first caravan to a town opens the
 * record; the record ripens on its own after the post term
 * (`postTermTurns`, `routes.ts`), because a date compared against `state.turn`
 * needs nobody to visit it; and a route that ends *before* it ripened takes it
 * away again, which is exactly what "starting and cancelling does not qualify"
 * asks for. So nothing ticks, and the route's rule lives in this function and
 * `closePost`. The one sweep of the records (`runPostEstablishments`, Commerce
 * batch T3) only reads them, to pay the moment a post is established.
 *
 * What continuity means here: **at least one route touching the town**. An
 * empire that keeps a trade route to Uruk running, replaces the caravan or
 * runs a second one beside it has never left, so the record stands and its date
 * is the one it opened with. The moment that empire's last route to the town
 * ends, an unripe record goes — and a ripe one stays for good.
 */
function openPost(state: GameState, city: City, playerId: number): void {
  if (city.posts === undefined) city.posts = [];
  if (city.posts.some((post) => post.by === playerId)) return;
  city.posts.push({ by: playerId, since: state.turn });
}

/**
 * `openPost`'s other half — drop an unripe record when this empire's last route
 * to the town ends.
 *
 * `state.units` is walked rather than a counter kept, for `countRoutesAt`'s
 * reason one file down: `Unit.trade` is the route and there is no register, so
 * a count kept anywhere else is a second answer that can fall out of step. The
 * caravan whose route is ending has already had `unit.trade` deleted by
 * `endRoute`, so it does not count itself.
 *
 * An **established** post is never touched here, and that is the whole of
 * "going to war does not remove these posts": war ends routes, ending a route
 * reaches this function, and this function looks at a ripe record and leaves.
 */
function closePost(state: GameState, city: City | undefined, playerId: number): void {
  if (!city) return;
  const posts = city.posts;
  if (posts === undefined) return;
  const at = posts.findIndex((post) => post.by === playerId);
  if (at < 0) return;
  if (state.turn - posts[at]!.since >= postTermTurns()) return;
  // Under The Estado da Índia a route that passes the town keeps the record
  // too (`openPassedPosts`).
  const passing = cardBehaviorRule(state, playerId, 'routesPostInPassedTowns');
  const hex = tileIndex(state.map, city.col, city.row);
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const route = unit.trade;
    if (route === undefined) continue;
    if (route.from === city.id || route.to === city.id) return;
    if (passing && route.hexes !== undefined && route.hexes.includes(hex)) return;
  }
  posts.splice(at, 1);
  // Presence is the state, `Unit.trade`'s rule: a town no empire keeps a house
  // in serialises exactly as a town that never had one.
  if (posts.length === 0) delete city.posts;
}

/**
 * **Opens this empire's post in each town a caravan's leg passes**, under the
 * `routesPostInPassedTowns` rule (The Estado da Índia, the Commerce Doctrines
 * of 2026-12-16). A town is passed when its own hex is on the leg
 * (`TradeRoute.hexes`), as for The Caravan Guards. The two ends have their
 * records already (`startRouteAt`). Each record is an ordinary `openPost`
 * record, so it ripens after `postTermTurns` and pays the moment a post is
 * established through the sweep.
 *
 * Called by `writeRouteLeg` each time a leg is written, so a town the return
 * leg passes is opened too. A record a leg opened stays while the route runs,
 * even when a later leg takes another path, and `closePassedPosts` drops it
 * when the route ends before it ripened. A part of `openPost`'s writer, so
 * the register of the three writers there still holds.
 */
function openPassedPosts(state: GameState, unit: Unit): void {
  const route = unit.trade;
  if (route === undefined || route.hexes === undefined) return;
  if (!cardBehaviorRule(state, unit.ownerId, 'routesPostInPassedTowns')) return;
  let opened = false;
  for (const city of state.cities) {
    if (city.id === route.from || city.id === route.to) continue;
    if (!route.hexes.includes(tileIndex(state.map, city.col, city.row))) continue;
    if (postSince(city, unit.ownerId) !== undefined) continue;
    openPost(state, city, unit.ownerId);
    opened = true;
  }
  if (opened) bumpEconomy(state);
}

/**
 * **Drops each unripe record of this empire that no route of its touches any
 * more**, under the `routesPostInPassedTowns` rule. `endRoute` calls it after
 * the two ends' own `closePost`, because a route may have opened records in
 * the towns it passed (`openPassedPosts`), and those towns are not its ends.
 * Each town goes through `closePost`, which keeps a ripe record and a record
 * that another route still touches. A seat without the rule has no such
 * records, so the walk is skipped.
 */
function closePassedPosts(state: GameState, playerId: number): void {
  if (!cardBehaviorRule(state, playerId, 'routesPostInPassedTowns')) return;
  for (const city of state.cities) {
    if (postSince(city, playerId) === undefined) continue;
    closePost(state, city, playerId);
  }
}

/**
 * **The third writer of `City.posts`**: puts down this empire's post in this
 * town, established at once (Commerce batch T4, The World's Fair; the
 * triage's reading 11). Returns whether a post was written. The three writers
 * are `openPost`, `closePost` and this function, all in this file (see
 * `openPost`).
 *
 * The record is dated a full post term back (`postTermTurns`), so
 * `cityHoldsPost` is true from this turn on. `closePost` never drops a
 * record that old, so no route ending later can remove it.
 *
 *   · **A town that already holds this empire's established post** gains
 *     nothing, and nothing is paid.
 *   · **A record that has not yet ripened** (a route opened it less than a
 *     post term ago) is dated back in place. The empire keeps one record a town,
 *     and the post is established now rather than when its term is up.
 *   · **No record**: one is added.
 *
 * Each post written pays the moment a post is established once, through
 * `payPostEstablished`, so The Fondaci pays for it. The sweep
 * (`runPostEstablishments`) never pays it a second time: it pays a record
 * only on the turn that is exactly one term after its date. The commissions
 * phase, which calls this writer, runs after the sweep in the same turn, and
 * from the next turn on the record is more than a term old.
 *
 * The write is announced (`bumpEconomy`), because a post reaches the counts
 * and scopes the empire-wide walks read (`holdsPost`, `postCities`).
 */
export function writeEstablishedPost(state: GameState, city: City, playerId: number): boolean {
  const since = state.turn - postTermTurns();
  const posts = city.posts ?? [];
  const held = posts.find((post) => post.by === playerId);
  if (held !== undefined && state.turn - held.since >= postTermTurns()) return false;
  if (held !== undefined) held.since = since;
  else posts.push({ by: playerId, since });
  city.posts = posts;
  bumpEconomy(state);
  payPostEstablished(state, city, playerId);
  return true;
}

/**
 * **Pays the moment one of this empire's posts is established**: the
 * `postEstablished` windfall occasion (Commerce batch T3, The Fondaci; the
 * triage's reading 12). Returns whether anything was paid.
 *
 * The one helper that fires the moment, so every way a post becomes
 * established pays the same riders. Its callers are the moment's seams:
 *
 *   · `runPostEstablishments` below, the sweep of `City.posts` in the
 *     `roadJoinings` phase, for each post whose term ends on the turn that is
 *     resolving;
 *   · `writeEstablishedPost` below (Commerce batch T4, The World's Fair),
 *     which puts down a post already established and calls this itself. It
 *     dates its post so that the sweep never sees it ripen: a post written in
 *     the `commissions` phase and dated a full term back is past this turn's
 *     sweep, and the next sweep finds it a turn past its term.
 *
 * The facts are the post's town (`townId`) and its citizens (`population`), so
 * a rider pays by the size of the town the post stands in. Food and
 * production land in this empire's town nearest to the post
 * (`payOccasionRiders`). A barbarian holds no post and is paid nothing.
 */
function payPostEstablished(state: GameState, city: City, playerId: number): boolean {
  const player = playerById(state, playerId);
  if (player === undefined || player.eliminated === true) return false;
  return payOccasionRiders(
    state,
    player,
    'postEstablished',
    { col: city.col, row: city.row },
    { townId: city.id, population: city.population },
  );
}

/**
 * **The sweep that pays the moment a post is established** (Commerce batch
 * T3, The Fondaci). It runs once a turn, inside the `roadJoinings` phase
 * (`turn.ts`), and asks every post record whether its term ends on the turn
 * that is resolving (`postEstablishedThisTurn`, `routes.ts`). For each one
 * that does, it calls `payPostEstablished`.
 *
 * **Why a sweep, and why in that phase.** A post becomes established by date
 * alone (`cityHoldsPost`): no command and no phase writes anything on that
 * turn, so the only way to notice the turn is to compare every record's date
 * with the turn. A stamp on the record (for example a "paid" flag) would need
 * the same sweep to write it, and it would put a new key in every save that
 * holds a post. The comparison stores nothing, and it is true on one turn only
 * for each record. The sweep runs in an existing phase rather than a new one,
 * because each phase raises `GameState.revision` once, and a new phase would
 * change the bytes of every game for a sweep that writes nothing in a game
 * where no card pays the moment. The `roadJoinings` phase pays the other
 * "first time" moment (a town joined to its capital), before `collectYields`,
 * so a culture or science grant reaches this turn's draft and research. It
 * also runs before `commissions`, which is what lets a writer in that phase
 * call the helper itself (see `payPostEstablished`).
 *
 * The walk is `state.cities` in array order, then each town's records in
 * their own order, so a replay pays in the same sequence. Every post counts,
 * at home or abroad, whether or not it pays that turn: a war or a blockade
 * stops a post's income, not its record (the triage's reading 12). A route
 * writes a post at both of its ends, so one route can establish two.
 */
export function runPostEstablishments(state: GameState): void {
  const seats = new Set<number>();
  for (const player of realPlayers(state)) {
    if (player.eliminated !== true) seats.add(player.id);
  }
  // Copies of both lists, so a rider that founds or changes a town cannot
  // move the walk under itself.
  for (const city of [...state.cities]) {
    const posts = city.posts;
    if (posts === undefined) continue;
    for (const post of [...posts]) {
      if (!seats.has(post.by)) continue;
      if (!postEstablishedThisTurn(state, post)) continue;
      payPostEstablished(state, city, post.by);
    }
  }
}

/**
 * **Does this route run between these two empires?** Its two ends held one by
 * each, either way round, read as the board stands now. An end whose city has
 * vanished answers no (see `cancelRoutesBetween`). `cityById` rather than
 * `routeCities`, deliberately: that reader refuses a pair whose two ends are
 * not both the caravan's owner's, which is the yield question, and a route
 * spanning two empires is precisely the shape asked about here.
 */
function routeSpansPair(state: GameState, route: { from: number; to: number }, x: number, y: number): boolean {
  const from = cityById(state, route.from);
  const to = cityById(state, route.to);
  if (!from || !to) return false;
  return (from.ownerId === x && to.ownerId === y) || (from.ownerId === y && to.ownerId === x);
}

/**
 * **The caravans a war between these two would send home**, in
 * `state.units` order, without ending them: the pieces `cancelRoutesBetween`
 * would drop, by the same test. Pure. The declaration's confirm card reads it
 * to say what follows (Quiet Table, build stage 1).
 */
export function routesBetween(state: GameState, x: number, y: number): Unit[] {
  if (x === y) return [];
  return state.units.filter((unit) => unit.trade !== undefined && routeSpansPair(state, unit.trade, x, y));
}

/**
 * Ends every route running **between these two empires**, in `state.units`
 * order, and says which ones it dropped.
 *
 * The trade half of a declaration (`docs/war-diplomacy.md`, section 5: "trade
 * routes between the two empires cancel on declaration"). It goes through
 * `endRoute` rather than deleting keys itself, so the destination is re-seated
 * exactly as it is when any other route ends and there is one implementation
 * of "this route is over".
 *
 * A route is *between* the two empires when its two ends are held one by each,
 * **read as the board stands now** rather than as it stood when the caravan set
 * out. It was written for the pair rather than for the one story that could fire
 * when it was written — a route came to span two empires only by an end
 * *changing hands* — and the international ruling of 2026-09-03 needed no second
 * rule because of it: a route sent abroad at peace is ended by this same sweep
 * the turn the peace ends. `routeCities` stops it *paying* on the same
 * declaration, so the broom is the tidying rather than the rule.
 *
 * An end whose city has vanished is left alone: a route describing a city that
 * is not there is `marchTraders`' to drop, and dropping it here would be a
 * second answer to a question that already has one.
 */
export function cancelRoutesBetween(
  state: GameState,
  x: number,
  y: number,
): RouteEndReport[] {
  const dropped: RouteEndReport[] = [];
  if (x === y) return dropped;
  for (const unit of state.units) {
    const route = unit.trade;
    if (route === undefined) continue;
    // The pair test is `routeSpansPair`'s, shared with `routesBetween`.
    if (!routeSpansPair(state, route, x, y)) continue;
    dropped.push({
      unitId: unit.id,
      ownerId: unit.ownerId,
      from: route.from,
      to: route.to,
      ended: 'war',
    });
    endRoute(state, unit);
  }
  return dropped;
}

/**
 * Every route with an end in this city, ended — the razing half of the same
 * rule, and `cancelRoutesBetween`'s sibling.
 *
 * A town that is pulled down stops being an end of anything, and the caravan
 * walking to it has nowhere to arrive. It is a separate function rather than a
 * clause because the question is about *one city* rather than about a pair, and
 * folding them would mean passing a city id where a player id goes.
 */
export function cancelRoutesAt(state: GameState, cityId: number): RouteEndReport[] {
  const dropped: RouteEndReport[] = [];
  for (const unit of state.units) {
    const route = unit.trade;
    if (route === undefined) continue;
    if (route.from !== cityId && route.to !== cityId) continue;
    dropped.push({
      unitId: unit.id,
      ownerId: unit.ownerId,
      from: route.from,
      to: route.to,
      ended: 'razed',
    });
    endRoute(state, unit);
  }
  return dropped;
}

/**
 * One caravan's route that ended with no cancel of its owner's behind it.
 *
 * The news the owner's client cannot work out for itself. Every ending here is
 * decided somewhere that client does not see: inside *somebody else's* command
 * (a declaration, a razing), inside the owner's own law (a ban adopted), or
 * inside a resolution (`marchTraders`, `turn.ts`). Afterwards the key is simply
 * gone from the piece, and no diff of two boards can say why.
 *
 * Deliberately **not** raised for `cancelRoute` (`commands.ts`): that ending is
 * a command the player just issued, and a command already knows what it did.
 *
 * Until batch TR2 a route could also end at home when its term ran out, and the
 * report carried a `renewed` flag for a route that started again. A route has
 * no term now, so every report names what ended it.
 */
export interface RouteEndReport {
  /** The caravan carrying (or that carried) the route. */
  unitId: number;
  ownerId: number;
  /** The two ends, exactly as `TradeRoute.from`/`to` name them. */
  from: number;
  to: number;
  /**
   * **What ended it** (the ruling of 2026-09-17, `docs/flags.md` (jjjjjj),
   * filed against a sentence that told a player their caravan had come home
   * when its partner had been lost):
   *
   *   · **war** — a declaration swept every route between the two empires;
   *   · **razed** — a town at one end was pulled down;
   *   · **partnerLost** — a town at one end stopped being this empire's;
   *   · **ban** — the owner holds The Sea Ban or The Inward Roads
   *     (`noForeignRoutes`) and the route runs to another empire's town
   *     (batch TR2).
   *
   * There is deliberately no marker for a caravan that could not find a path:
   * a jam never ends a route (`marchOneTrader`), and a plundered caravan ends
   * its route by dying, which is `TraderPlunder`'s news and not this list's.
   */
  ended: 'war' | 'razed' | 'partnerLost' | 'ban';
}

// --- how many routes an empire may run --------------------------------------

/** One labelled source of route capacity. See `explainRouteSlots`. */
interface RouteSlotLine {
  /** "Market · Uruk", or a card's own label. Printed verbatim. */
  source: string;
  /** Routes this source is worth. */
  slots: number;
}

/**
 * How many routes this empire may run at once, as the ordered list it is the
 * fold of (rule 5).
 *
 * Two sources and one number. **Buildings**, counted per building standing on
 * the board — four markets are four routes, and a captured market changes whose
 * caravans it pays for with no bookkeeping at all — and **cards**, through the
 * `routeRider` shape read where every card effect is read (`cardRouteSlots` in
 * `statecraft.ts`). The Great Lighthouse is the first rider, so the shape is
 * live rather than declared and forgotten.
 *
 * Cities are walked in `state.cities` order and each city's `buildings` in build
 * order, so the list is a fact about the state rather than about a sweep.
 */
export function explainRouteSlots(state: GameState, playerId: number): RouteSlotLine[] {
  const lines: RouteSlotLine[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    // What the town holds (`townBuildings`, Expansionist batch E12).
    for (const id of townBuildings(state, city)) {
      const def = buildingDef(id);
      const slots = def.routeSlots;
      if (slots !== undefined && slots !== 0) {
        lines.push({ source: `${def.name} · ${city.name}`, slots });
      }
    }
  }
  for (const line of cardRouteSlots(state, playerId)) {
    lines.push({ source: line.source, slots: line.delta });
  }
  return lines;
}

/** The fold of `explainRouteSlots`. */
export function routeSlots(state: GameState, playerId: number): number {
  let total = 0;
  for (const line of explainRouteSlots(state, playerId)) total += line.slots;
  return total;
}

/**
 * How many routes this empire has **running**: a count of caravans carrying a
 * route. An idle cart carries none and is not counted.
 *
 * The hire price reads this count (`explainRoutePrice`, `purchase.ts`, batch
 * TR2): each running route adds `rules.trade.routePricePerRunningRoute`, whether
 * or not it takes a slot.
 */
export function runningRoutes(state: GameState, playerId: number): number {
  return tradersOf(state, playerId).length;
}

/**
 * How many of this empire's route slots are spoken for: the routes running, less
 * the ones The Grand Canal leaves out (`firstDomesticRouteFree`), which is one
 * for each town that is the start of a route to another town of the empire. The
 * slot comes back when the route ends: a cancel, a war, a lost town, a ban, or a
 * plunder.
 */
export function usedRouteSlots(state: GameState, playerId: number): number {
  const running = runningRoutes(state, playerId);
  if (running === 0 || !cardActionRule(state, playerId, 'firstDomesticRouteFree')) return running;
  return running - domesticOrigins(state, playerId).size;
}

/** The towns of this empire that are the start of a route between two of its towns. */
function domesticOrigins(state: GameState, playerId: number): Set<number> {
  const origins = new Set<number>();
  for (const trader of tradersOf(state, playerId)) {
    const from = cityById(state, trader.trade!.from);
    const to = cityById(state, trader.trade!.to);
    if (from?.ownerId === playerId && to?.ownerId === playerId) origins.add(from.id);
  }
  return origins;
}

/**
 * **May this empire run one more route between these two towns?** Yes while a slot
 * is free. Under The Grand Canal the first domestic route of a town needs none.
 * Both route gates ask here, and so does every screen that says "no free slot".
 */
export function routeSlotOpen(state: GameState, playerId: number, from: City, to: City): boolean {
  if (usedRouteSlots(state, playerId) < routeSlots(state, playerId)) return true;
  return (
    from.ownerId === playerId &&
    to.ownerId === playerId &&
    cardActionRule(state, playerId, 'firstDomesticRouteFree') &&
    !domesticOrigins(state, playerId).has(from.id)
  );
}

/**
 * **Can this empire start any route at all?** Yes while a slot is free, or while a
 * town may still start the domestic route The Grand Canal does not count. The
 * screens ask this before they say that every route is running.
 */
export function anyRouteSlotOpen(state: GameState, playerId: number): boolean {
  if (usedRouteSlots(state, playerId) < routeSlots(state, playerId)) return true;
  const own = state.cities.filter((city) => city.ownerId === playerId);
  return own.length > 1 && own.some((from) =>
    routeSlotOpen(state, playerId, from, from === own[0] ? own[1]! : own[0]!));
}

// --- starting a route -------------------------------------------------------

/**
 * How far a caravan may be sent to *this* partner, in turns of its own march.
 *
 * The base is `rules.trade.rangeTurns`; each **trading post** among the two
 * endpoints adds `rules.trade.postRangeTurns`. That is the user's ruling and the
 * whole of what a post is for — the first route to a town is the expensive one,
 * and every route after it reaches further.
 *
 * **And this empire's law on top** (batch C7, The Harbour Chain). `CardRule`'s
 * `seaRouteRange` is a percentage on the base figure, read here and nowhere
 * else, so the gate and every screen that prints a reach agree by construction.
 * Two things about where it lands:
 *
 *   · it is taken of the **base** and the posts' turns are added afterwards, so
 *     a card whose words are "+3 range" adds exactly three whatever the pair
 *     holds. Taking it of the sum would have paid more for a well-established
 *     pair than the card prints, which is the kind of quiet extra a player
 *     cannot check;
 *   · it is asked **only of a sea route**, because that is what the rule's own
 *     name says. A land route reads the table's figure and nothing else, which
 *     is what every game without the card reads.
 *
 * Floored once and never below a single turn.
 */
export function routeRange(
  state: GameState,
  playerId: number,
  from: City,
  to: City,
  mode: RouteMode = 'land',
): number {
  let base = TRADE.rangeTurns;
  // `routeRange` (The Trade Winds) reaches every medium; `seaRouteRange` only
  // the sea. Both are percentages on the same base and sum before it is taken.
  let percent = 0;
  for (const line of cardRulePercent(state, playerId, 'routeRange', from)) percent += line.percent;
  if (mode === 'sea') {
    for (const line of cardRulePercent(state, playerId, 'seaRouteRange')) percent += line.percent;
  }
  if (percent !== 0) base = Math.max(1, Math.floor((base * (100 + percent)) / 100));
  const posts = (from.tradingPost === true ? 1 : 0) + (to.tradingPost === true ? 1 : 0);
  return base + TRADE.postRangeTurns * posts;
}

/**
 * **Is the range waived for a route to this town?** The Admiralty of Trade's
 * one clause (batch C7; widened in Commerce batch T3, `ActionRuleId`'s
 * `postsWaiveRouteRange`, the triage's reading 18).
 *
 * Two conditions, both the card's own printed words: the law is held, and the
 * **destination** holds a **paying** post of this empire's. A land route and a
 * sea route are asked the same, and the origin needs no post. `cityPostPays`
 * rather than `cityHoldsPost`, because the design says so: *"foreign post
 * income and card range privileges are suspended during war or while the host
 * city is blockaded"*, and a privilege is what this is.
 *
 * It waives the range clause and nothing else. Every other refusal in
 * `routeStartable` still runs: a lane no caravan can use, a partner not met, a
 * war, a full slot table and a route already running that way are all still
 * refused.
 */
function rangeWaived(state: GameState, playerId: number, to: City): boolean {
  if (!cardActionRule(state, playerId, 'postsWaiveRouteRange')) return false;
  return cityPostPays(state, to, playerId);
}

/**
 * **Why this empire may send no caravan abroad**, or `null` when it may (batch
 * DT7, the `noForeignRoutes` rule of The Sea Ban and The Inward Roads).
 *
 * The one place the sentence is written. `gateRoute` refuses with it, so a hire, a
 * send, the Trade screen's greyed row and the unit sheet all say the same words.
 * The Trade screen's heading and the bots' route sweep ask whether it is `null`,
 * and they never read the words.
 */
export function foreignRouteBan(state: GameState, playerId: number): string | null {
  const card = cardHoldingRule(state, playerId, 'noForeignRoutes');
  return card === null ? null : `Under ${card}, your caravans may not travel to other empires`;
}

/**
 * **Is this caravan's route abroad under its owner's ban?** (batch TR2, the
 * reading taken on The Sea Ban and The Inward Roads, `docs/flags.md`
 * (ggggggg)).
 *
 * Until batch TR2 a route already abroad when the ban came ran out its term and
 * could not renew. A route has no term now, so it would run for ever, and the
 * reading is that the ban ends it. Two places end such a route:
 *
 *   · `endRoutesBannedAbroad` below, from `applyChooseDoctrine`, on the command
 *     that adopts the Doctrine, so the routes end at once;
 *   · `marchOneTrader` (`turn.ts`), every turn, for a route that comes to run
 *     abroad later, for example when its far town passes to another empire at
 *     peace.
 *
 * A fact about the two towns as they stand, like `routeIsInternational`. A route
 * whose far town comes into this empire's own hands is domestic, and the ban
 * does not touch it.
 */
export function routeBannedAbroad(state: GameState, unit: Unit): boolean {
  const pair = routeCities(state, unit);
  if (pair === null || !routeIsInternational(pair.from, pair.to)) return false;
  return foreignRouteBan(state, unit.ownerId) !== null;
}

/**
 * **Ends every route of this seat that runs abroad, when the seat is under a
 * ban**, and says which ones it ended (batch TR2). Each cart stays where it
 * stands, idle, as after any other ending.
 *
 * Called by `applyChooseDoctrine` (`commands.ts`) after the law is forgotten,
 * so the ban it asks about is the one just adopted. A seat under no ban ends
 * nothing and pays only the one law lookup. `state.units` order, like every
 * sweep, through `endRoute`, the one implementation of "this route is over".
 */
export function endRoutesBannedAbroad(state: GameState, playerId: number): RouteEndReport[] {
  const dropped: RouteEndReport[] = [];
  if (foreignRouteBan(state, playerId) === null) return dropped;
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const route = unit.trade;
    if (route === undefined) continue;
    const pair = routeCities(state, unit);
    if (pair === null || !routeIsInternational(pair.from, pair.to)) continue;
    dropped.push({
      unitId: unit.id,
      ownerId: unit.ownerId,
      from: route.from,
      to: route.to,
      ended: 'ban',
    });
    endRoute(state, unit);
  }
  return dropped;
}

/**
 * A caravan that does not exist, standing in the origin's gates.
 *
 * Every distance question a route asks — is there a land road, and how many
 * turns is it — is a fact about **the two towns and the roster's caravan**, not
 * about the piece that happens to be chosen: the trader teleports to the origin
 * before it walks a step, so measuring from wherever it is standing now would be
 * measuring the wrong march. So the search is run against a probe, and both
 * gates run the same one.
 *
 * The probe carries **no real id** (`-1`), and that is a simplification the
 * stacking ruling paid for: it used to have to impersonate whichever unladen
 * caravan was parked in the destination's gates, because `findPath` refuses a
 * goal nobody could stop on and the gate had already ruled such a caravan was
 * not a wall. Traders stack freely now (`stacksFreely`, `units.ts`), so nothing
 * of this empire's can be in a caravan's way at either end and the exclusion has
 * nothing left to exclude.
 */
function caravanProbe(playerId: number, type: UnitTypeId, from: City): Unit {
  const def = unitDef(type);
  return {
    id: -1,
    ownerId: playerId,
    type,
    col: from.col,
    row: from.row,
    hp: def.maxHp,
    movesLeft: def.movement,
    hasAttacked: false,
  };
}

/**
 * The probe above, with the roster row looked up for you — `null` on a world
 * with no caravan at all.
 *
 * Exported for `readRoutes` (`readings.ts`, batch R1), which surveys the same
 * march the gate surveys and must survey it with the *same* piece, or its road
 * count and its turn count would describe some other wagon. Every other caller
 * of a probe is inside this file.
 */
export function caravanProbeFor(state: GameState, playerId: number, from: City): Unit | null {
  const type = caravanTypeFor(state, playerId);
  return type === null ? null : caravanProbe(playerId, type, from);
}

// --- land or sea ------------------------------------------------------------

/**
 * Which way a route runs, and the two readings of it — **re-exported by name**
 * from the leaf that owns them since batch R1 (`routes.ts`; a star re-export
 * comes out empty in a cycle).
 *
 * They moved down for the pair resolution's reason exactly: `routeYields.ts`
 * reads the mode now, because a sea route pays `rules.trade.seaYieldPercent`
 * more as a line of its own fold, and that file may not import this one. One
 * import site for a route is still `trade.ts`.
 */
export {
  type RouteMode,
  ROUTE_MODES,
  cityHoldsPost,
  cityPostPays,
  foreignPostCities,
  postSince,
  postTermTurns,
  routeMode,
} from './routes';

/**
 * The movement profile a caravan surveys and walks **one mode's** route with.
 *
 * A **narrowing** of the piece's own profile in both arms, which is the safety
 * argument `findPath`'s `mover` parameter already states: an override that
 * widened what a mover may do would path a piece somewhere it cannot go, while
 * one that narrows can only ever refuse a route the piece could have walked.
 * Both arms here narrow, so the walk the pipeline commits (`advanceAlongPath`,
 * which prices with the piece's *full* profile) can never be stopped by ground
 * the survey admitted.
 *
 *   · **land** drops embarkation. Every hex of the path is dry, so
 *     `layRoadUnder` pavings a caravan makes are all on land by construction —
 *     the bug's actual fix, and it is a fact about the *path* rather than a
 *     clause in the writer.
 *   · **sea** hands the mover its two harbours as `MoveProfile.ports` and
 *     nothing else, so every dry hex on the map but the route's own two ends is
 *     impassable to it. It keeps the piece's own `embarks`, which is the whole
 *     of why a sea route needs Sailing: an empire that cannot put a caravan on
 *     the water has no sea path to be offered.
 *
 * The harbour set is built from the two cities in the order they are named and
 * is only ever asked `.has`, so nothing about an outcome depends on it.
 */
export function routeProfile(
  state: GameState,
  unit: Unit,
  mode: RouteMode,
  from: City,
  to: City,
  // The piece's own profile, for a caller that built it already on this board
  // (`measureLeg`). It must be `moveProfile(state, unit)`.
  base: MoveProfile = moveProfile(state, unit),
): MoveProfile {
  if (mode === 'land') return { ...base, embarks: false };
  const harbours = new Set<Tile>();
  const start = getTileAt(state.map, from.col, from.row);
  if (start) harbours.add(start);
  const goal = getTileAt(state.map, to.col, to.row);
  if (goal) harbours.add(goal);
  return { ...base, ports: harbours };
}

/**
 * Where a leg of this route actually **ends on the board** — the partner's own
 * centre at home, and its *doorstep* abroad.
 *
 * **A caravan trades at the gates** (the international ruling of 2026-09-03,
 * and the one thing about it the ruling did not have to say because the
 * movement rules already had). A foreign city hex is closed to a march —
 * `canTransit` refuses it outright so that no ordinary walk can make a town
 * uncapturable, and the garrison standing in it refuses the hex besides — so a
 * route ending abroad cannot end *inside* the partner. It ends one hex out:
 * the caravan lays its road up to the gates, the goods go in without the cart,
 * and not one rule of movement, stacking, capture or arrival had to be bent to
 * let a foreign piece stand where a foreign piece may not stand.
 *
 * The candidates are the partner's six neighbours ordered by **how near they
 * are to the origin**, then by column and row — a fact about the two towns, so
 * two players' boards resolve the same doorstep, and the near side of a town is
 * the side a caravan would come at anyway. `surveyRoute` walks them in this
 * order and takes the first that has a path, which is at most six searches and
 * in practice one.
 *
 * A leg toward a town of the **mover's own** empire is one candidate, unchanged:
 * the centre itself. It is keyed on the mover rather than on the pair because
 * both legs ask this — the way out ends abroad and the way home ends at home,
 * and a rule written as "the two ends differ" would send a caravan to its own
 * doorstep on the return.
 */
function routeGoals(state: GameState, mover: Unit, from: City, to: City): Tile[] {
  const centre = getTileAt(state.map, to.col, to.row);
  if (!centre) return [];
  if (to.ownerId === mover.ownerId) return [centre];
  const origin = getTileAt(state.map, from.col, from.row);
  const doorsteps = tileNeighbors(state.map, centre).map((tile) => ({
    tile,
    away:
      origin === undefined
        ? 0
        : wrappedDistance(state.map, tileHex(origin), tileHex(tile)),
  }));
  doorsteps.sort(
    (a, b) => a.away - b.away || a.tile.col - b.tile.col || a.tile.row - b.tile.row,
  );
  return doorsteps.map((entry) => entry.tile);
}

/**
 * Has this caravan finished the leg it is on — standing in the town it was
 * walking to, or on its doorstep when the town is not its owner's.
 *
 * `standsIn` is still the whole of the answer at home, and `routeGoals` is why
 * there is a second half: an international leg ends on the gates rather than
 * inside them, so "arrived" has to be asked the same way the path was found or
 * a caravan would walk to the doorstep and stand there for ever waiting to be
 * somewhere it may not be.
 *
 * Adjacency is read off the map's own neighbours rather than a distance, so a
 * wrapped board answers this exactly as `findPath` walked it.
 */
export function routeArrived(state: GameState, unit: Unit, target: City): boolean {
  if (standsIn(unit, target)) return true;
  if (target.ownerId === unit.ownerId) return false;
  const centre = getTileAt(state.map, target.col, target.row);
  if (!centre) return false;
  for (const tile of tileNeighbors(state.map, centre)) {
    if (tile.col === unit.col && tile.row === unit.row) return true;
  }
  return false;
}

/**
 * The path one leg of a live route walks, in the route's own mode — the send's
 * first leg and every leg the shuttle re-paths afterwards.
 *
 * `surveyRoute`'s mechanism with the mode already settled, and it exists so
 * that the **goal** is resolved in one place: a leg abroad ends on the
 * doorstep (`routeGoals`), and a shuttle that found its own goal would walk a
 * caravan at a hex the gate never priced.
 */
export function routeLegPath(
  state: GameState,
  unit: Unit,
  from: City,
  to: City,
  mode: RouteMode,
  // The piece's own profile and a proof kept across calls, for `measureLeg`.
  // Every other caller leaves both out.
  base: MoveProfile = moveProfile(state, unit),
  proof?: SearchProof,
): Cell[] | null {
  const profile = routeProfile(state, unit, mode, from, to, base);
  // `findPathToFirst` rather than `findPath` in a loop, and the answer is the
  // same hex for hex: the six doorsteps share one search's reachability proof,
  // so a partner across water costs one flooded continent instead of six. Its
  // docblock carries the argument.
  return findPathToFirst(state, unit, routeGoals(state, unit, from, to), profile, proof);
}

/**
 * **One leg's survey: `routeLegPath`, and the turns of the march along it** on a
 * full purse, which is the figure the range clause compares.
 *
 * The plain measurement, and the only one. `routeLegSurvey` hands it to the kept
 * surveys (`routeSurveys.ts`), which call it on a miss with what the scope has
 * built already: the probe's profile for its town, and for a land leg the proof
 * shared by the land searches from that town. Both are the values this would
 * build for itself on the same board, so the answer is the same with or without
 * them.
 */
function measureLeg(
  state: GameState,
  probe: Unit,
  from: City,
  to: City,
  mode: RouteMode,
  hoist?: LegHoist,
): LegSurvey {
  const base = hoist?.base ?? moveProfile(state, probe);
  const path = routeLegPath(state, probe, from, to, mode, base, hoist?.proof);
  if (path === null) return { path: null, turns: null };
  // A full purse: the range is a fact about the two towns, not about how much
  // any caravan has left today. See `pathTurns`.
  const full = fullMovement(probe, state);
  return { path, turns: pathTurns(state, probe, path, { left: full, refill: full }, base) };
}

/**
 * **One leg's path and its turns, as the gate reads them**: `measureLeg`, kept
 * while nothing the search reads has moved (`keptLegSurvey`, `routeSurveys.ts`).
 *
 * Kept only inside a scope that writes no board (`withFieldsHeld`): the route
 * reading and the bots' decisions. Everywhere else this measures, so the reducer
 * and the turn's phases never read a kept survey. `probe` is the roster's caravan
 * in the origin's gates (`caravanProbeFor`). Read the path; never write it.
 */
export function routeLegSurvey(
  state: GameState,
  probe: Unit,
  from: City,
  to: City,
  mode: RouteMode,
): LegSurvey {
  return keptLegSurvey(state, probe, from, to, mode, (hoist) => measureLeg(state, probe, from, to, mode, hoist));
}

/** What one survey found: the mode a send would run in, and the path it walks. */
interface RouteSurvey {
  /** The mode settled on — the one asked for, or the default's answer. */
  mode: RouteMode;
  /** The path that mode would walk, or `null` when it has none. */
  path: readonly Cell[] | null;
  /** Turns of the march along `path` on a full purse, or `null` where `path` is. */
  turns: number | null;
}

/**
 * The **one** resolution of "which way does this route run, and can it".
 *
 * The gate and the reducer both go through it, so a greyed row, a refused
 * command and the path a caravan is actually set walking cannot disagree about
 * a mode — `routeStartable`'s own argument one field over.
 *
 * **The default, when the command names no mode: land where a land path exists,
 * else sea.** It is stated as a fact about the *path* rather than about
 * legality, deliberately: a rule that fell through to sea whenever land was
 * merely *out of range* would make the mode of a route depend on a number, and
 * a player reading a log would have to price the march to know what happened.
 * The interface names the mode explicitly on every send, so the default is what
 * an old save, a hand-written command and the bot's fallback resolve to — see
 * `bestRouteMode`, which asks the question the other way round.
 *
 * A pair with no path either way reports **land**, so the refusal above reads in
 * the plain voice a landlocked world deserves.
 */
function surveyRoute(
  state: GameState,
  probe: Unit,
  from: City,
  to: City,
  mode?: RouteMode,
): RouteSurvey {
  // The centre at home, the doorsteps abroad, in the order `routeGoals` states —
  // through `routeLegSurvey`, which is `routeLegPath` and its turns, so the
  // survey, the send and the shuttle all aim at the same hex.
  const walk = (which: RouteMode): LegSurvey => routeLegSurvey(state, probe, from, to, which);
  if (mode !== undefined) return { mode, ...walk(mode) };
  const land = walk('land');
  if (land.path !== null) return { mode: 'land', ...land };
  const sea = walk('sea');
  return sea.path === null ? { mode: 'land', path: null, turns: null } : { mode: 'sea', ...sea };
}

/**
 * The mode a `startRoute` naming `mode` (or naming none) will actually run in.
 *
 * The reducer's reading, asked **after** `startRouteError` has passed: the gate
 * settled the question already, and this asks it again rather than threading a
 * second return value through a function whose whole contract is "a sentence or
 * `null`". It is the same survey against the same probe, so it is the same
 * answer.
 */
export function routeModeFor(
  state: GameState,
  playerId: number,
  fromCityId: number,
  toCityId: number,
  mode?: RouteMode,
): RouteMode {
  if (mode !== undefined) return mode;
  const type = caravanTypeFor(state, playerId);
  const from = cityById(state, fromCityId);
  const to = cityById(state, toCityId);
  if (!type || !from || !to) return 'land';
  return surveyRoute(state, caravanProbe(playerId, type, from), from, to, undefined).mode;
}

/** One mode's answer from the gate, with what its survey found. See `explainRouteGates`. */
export interface RouteGateLine {
  /** The mode asked about, and — where nothing was asked — the one the survey settled on. */
  mode: RouteMode;
  /** `routeStartable`'s own sentence, or `null` when this mode is on offer. */
  refusal: string | null;
  /**
   * The leg the gate's survey walked, or `null` where it refused before
   * surveying and where no path exists at all. **Read it; never write it** — it
   * is the very array the gate priced its range clause off.
   */
  path: readonly Cell[] | null;
  /**
   * Turns of the caravan's own march along that leg, on a **full purse** — the
   * figure the range clause is measured against, and the one the Trade screen
   * prints. `null` wherever `path` is.
   */
  turns: number | null;
}

/**
 * The gate asked of **every** mode at once, each answer carrying what its survey
 * found — the list `routeModesAvailable` is the fold of, and the whole of what a
 * caller who wants the march as well as the verdict has to ask (rule 5).
 *
 * It exists because the answer and the evidence were being bought twice
 * (`docs/flags.md` item (fffff)). `readRoutes` asked `routeModesAvailable` for
 * the modes, asked `routeStartable` again for the refusal's *sentence*, and then
 * walked the land leg a third time to count the hexes a cart would pave — three
 * surveys of one pair, of which two were the identical search. Handing the
 * survey out with the verdict makes that one walk, and it is still one
 * implementation of the gate: every line here is `routeStartable`'s own answer,
 * which is why that function is now the refusal off this one.
 *
 * In `ROUTE_MODES` order, which is the order the interface draws the buttons in.
 */
export function explainRouteGates(
  state: GameState,
  playerId: number,
  fromCityId: number,
  toCityId: number,
): RouteGateLine[] {
  // The pair's clauses once, then each mode's survey: the clauses that come
  // before the survey do not read the mode (`gatePair`).
  const pair = gatePair(state, playerId, fromCityId, toCityId);
  return ROUTE_MODES.map((mode) =>
    typeof pair === 'string' ? refusedBefore(mode, pair) : gateMode(state, playerId, pair, mode),
  );
}

/**
 * The modes this pair of towns could actually be joined by, in `ROUTE_MODES`
 * order — what the Trade screen offers as buttons.
 *
 * Each arm is the **whole** gate asked of that mode (`routeStartable`), never a
 * path test on its own: a mode is on offer exactly when the command naming it
 * would be accepted, so a button the screen draws is a button that works. Two
 * entries means a real choice; one means today's single Start; none means the
 * row is refused, and the sentence to print is `routeStartable`'s own.
 */
export function routeModesAvailable(
  state: GameState,
  playerId: number,
  fromCityId: number,
  toCityId: number,
): RouteMode[] {
  const modes: RouteMode[] = [];
  for (const line of explainRouteGates(state, playerId, fromCityId, toCityId)) {
    if (line.refusal === null) modes.push(line.mode);
  }
  return modes;
}

/**
 * The mode this caravan should be sent on, or `null` when neither works — the
 * bot's reading, and `routeModesAvailable`'s single-answer twin.
 *
 * First in `ROUTE_MODES` order, so a land route is preferred wherever one is
 * legal: the road it wears is worth something to the empire afterwards and a
 * sea lane leaves nothing behind. It asks `startRouteError` rather than
 * `routeStartable` because the bot has a piece in hand.
 */
export function bestRouteMode(
  state: GameState,
  playerId: number,
  unitId: number,
  fromCityId: number,
  toCityId: number,
): RouteMode | null {
  for (const mode of ROUTE_MODES) {
    if (startRouteError(state, playerId, unitId, fromCityId, toCityId, mode) === null) return mode;
  }
  return null;
}

/**
 * Why a route could not be started between these two towns, or `null` when one
 * could — **the gate minus the piece**.
 *
 * This is what the Trade screen greys a row with before any trader has been
 * chosen, and it is the whole of what a pair of towns can be asked on its own:
 *
 *   1. the origin is **a city of yours**, the destination is **another city** —
 *      yours, or a **foreign** one whose empire you are **at peace with** and
 *      have **met** (the international ruling of 2026-09-03);
 *      and no Doctrine of yours bars routes abroad (`foreignRouteBan`, batch DT7);
 *   2. a **free slot** (`routeSlots` against `usedRouteSlots`);
 *   3. **no live route already runs this way** — same origin, same
 *      destination; the reverse leg is its own route (ruled 2026-09-03), so a
 *      pair carries at most two caravans, one each way;
 *   4. a path exists **in the mode asked for** for the roster's caravan, priced
 *      through the very `findPath` the march will walk — `surveyRoute` resolves
 *      an absent `mode` to land-or-sea by its documented default, so a caller
 *      that names nothing still gets one honest answer rather than a survey of
 *      ground no caravan will actually cross;
 *   5. the destination is **in range**, measured by `pathTurns` on a *full*
 *      purse — a fact about the distance between two towns, not about how much
 *      any particular caravan has left today.
 *
 * There were **six**, and the one that went is the gates: "both towns have room
 * for a caravan" was a real question while a trader took the hex's one civilian
 * slot, and the user's ruling of 2026-08-28 answered it once and for all — a
 * trader is its own stacking category and any number of them share a hex, so
 * neither a settler in the gates nor a caravan already parked there can refuse a
 * route. The clause is deleted rather than left standing and always true,
 * because a gate that can never close is a gate a reader has to disprove.
 *
 * `startRouteError` is this plus the three clauses only a piece can answer, so
 * there is one implementation of all five and a greyed row and a rejected
 * command cannot disagree about why.
 */
export function routeStartable(
  state: GameState,
  playerId: number,
  fromCityId: number,
  toCityId: number,
  mode?: RouteMode,
): string | null {
  return gateRoute(state, playerId, fromCityId, toCityId, mode).refusal;
}

/**
 * The gate above, with the survey it ran handed back rather than dropped.
 *
 * `routeStartable` is this function's `refusal` and nothing else, so there is
 * still exactly one implementation of the five clauses and the doc on it is the
 * doc of record. The split exists for `explainRouteGates`' reason: a caller that
 * wants the leg as well as the verdict was paying for the search twice, and a
 * gate that answers "no, and here is the march I measured it against" costs the
 * caller nothing it was not already buying.
 *
 * The **path is the survey's own array** and the `turns` beside it the very
 * figure clause 5 compared against the range — never a second reading taken
 * afterwards, which is the whole point.
 */
function gateRoute(
  state: GameState,
  playerId: number,
  fromCityId: number,
  toCityId: number,
  mode?: RouteMode,
): RouteGateLine {
  const pair = gatePair(state, playerId, fromCityId, toCityId);
  return typeof pair === 'string' ? refusedBefore(mode ?? 'land', pair) : gateMode(state, playerId, pair, mode);
}

/**
 * A refusal taken before any ground was surveyed: the mode is the one asked
 * about (land where a caller named none, which is `surveyRoute`'s own default),
 * and there is no march to report because none was measured.
 */
function refusedBefore(mode: RouteMode, sentence: string): RouteGateLine {
  return { mode, refusal: sentence, path: null, turns: null };
}

/** A pair that passed clauses 1 to 3, with the probe the survey walks. See `gatePair`. */
interface GatedPair {
  from: City;
  to: City;
  probe: Unit;
}

/**
 * **Clauses 1 to 3 of the gate**: the two towns, the slot, and no route already
 * running that way. The sentence of the first that refuses, or the pair and its
 * probe.
 *
 * None of these reads the mode, so `explainRouteGates` asks them once for both
 * modes (the Caravans screen's open time, 2026-11-26). `gateRoute` is this and
 * `gateMode`, in that order, and that is still the one implementation.
 */
function gatePair(
  state: GameState,
  playerId: number,
  fromCityId: number,
  toCityId: number,
): GatedPair | string {
  const type = caravanTypeFor(state, playerId);
  if (!type) return 'This world has no caravans';

  const from = cityById(state, fromCityId);
  if (!from) return `No city with id ${String(fromCityId)}`;
  const to = cityById(state, toCityId);
  if (!to) return `No city with id ${String(toCityId)}`;
  if (from.ownerId !== playerId) return `${from.name} belongs to another empire`;
  if (to.id === from.id) return `A route joins two different cities`;
  if (to.ownerId !== playerId) {
    // **The foreign half, and it is three questions** (the international ruling of
    // 2026-09-03, `docs/trade.md`). The ban comes first, because it is about this
    // empire's own law and holds whoever the partner is (batch DT7). War comes
    // next, because a seat at war has necessarily met the seat it is fighting, so
    // asking the other way round would answer a declaration with "you have not met
    // them". There is no open-borders clause: a caravan passes freely by the
    // standing war ruling, and the ruling says so out loud.
    const banned = foreignRouteBan(state, playerId);
    if (banned !== null) return banned;
    const them = playerById(state, to.ownerId);
    const name = them?.name ?? 'them';
    if (atWar(state, playerId, to.ownerId)) return `You are at war with ${name}`;
    if (!hasMetSeat(state, playerId, to.ownerId)) return `You have not met ${name}`;
  }

  if (!routeSlotOpen(state, playerId, from, to)) {
    const slots = routeSlots(state, playerId);
    return slots === 0
      ? 'You have no trade routes — build a market'
      : `All ${slots} of your trade routes are running`;
  }

  for (const other of tradersOf(state, playerId)) {
    const route = other.trade!;
    // Same origin AND same destination — the reverse leg is its own route
    // (the user's ruling of 2026-09-03: Brightwater→Aldermarch must not
    // preclude Aldermarch→Brightwater). The either-direction reading this
    // replaces existed to stop caravans stacking on one rich partner; the
    // directional gate keeps the pair to two, one each way, which is the
    // stacking the ruling accepts.
    const joins = route.from === from.id && route.to === to.id;
    if (joins && routeIsLive(state, other)) {
      return `A caravan already runs from ${from.name} to ${to.name}`;
    }
  }

  const goal = getTileAt(state.map, to.col, to.row);
  if (!goal) return `${to.name} is off the map`;
  if (!getTileAt(state.map, from.col, from.row)) return `${from.name} is off the map`;

  return { from, to, probe: caravanProbe(playerId, type, from) };
}

/** **Clauses 4 and 5 of the gate**, for one mode: the path, and the range. See `gatePair`. */
function gateMode(
  state: GameState,
  playerId: number,
  pair: GatedPair,
  mode?: RouteMode,
): RouteGateLine {
  const { from, to, probe } = pair;
  // One survey, and the mode it settled on is what the refusal is *about*: a
  // player who asked for the sea is told about the sea, and a caller who named
  // nothing is told about the ground the default actually chose.
  const survey = surveyRoute(state, probe, from, to, mode);
  const { path, turns } = survey;
  if (!path || turns === null) {
    return {
      mode: survey.mode,
      refusal:
        survey.mode === 'sea'
          ? `No sea lane a caravan could sail from ${from.name} to ${to.name}`
          : `No road a caravan could walk from ${from.name} to ${to.name}`,
      path: null,
      turns: null,
    };
  }

  const range = routeRange(state, playerId, from, to, survey.mode);
  // `turns` is the march along `path` on a full purse, measured with the path
  // (`measureLeg`): the range is a fact about the two towns, not about how much
  // any caravan has left today.
  // **The waiver, asked only where the distance would refuse** — The Admiralty
  // of Trade. It is the last clause of the gate because it is the narrowest: a
  // pair that is in range anyway never has to ask, and a pair that is not is
  // still refused for every other reason above.
  const refused = turns > range && !rangeWaived(state, playerId, to);
  // The march is reported either way — a row refused for distance is still a row
  // a screen prints the distance of.
  return {
    mode: survey.mode,
    refusal: refused ? `${to.name} is ${turns} turns away; a caravan may be sent ${range}` : null,
    path,
    turns,
  };
}

/**
 * Why *this* caravan cannot start *this* route, or `null` when it can.
 *
 * `routeStartable` and three clauses more, in the order a player meets them: the
 * piece exists, it is **yours**, it is a **trader** (`UnitDef.trades`), and it is
 * **idle** — a caravan runs one route at a time, and a second `startRoute` would
 * silently abandon the first.
 *
 * There was a fourth — "the origin's gates have room for *this* piece" — and it
 * went with the gate clause in `routeStartable`, for the same reason: since the
 * stacking ruling a trader is its own category and always fits, so
 * `hasStackingRoom` could only ever have answered yes. Nothing is left that only
 * a piece can answer about *where it lands*; the three above are all about the
 * piece itself.
 *
 * Where the trader is standing is asked nowhere at all — see the module
 * docblock. It teleports.
 */
export function startRouteError(
  state: GameState,
  playerId: number,
  unitId: number,
  fromCityId: number,
  toCityId: number,
  mode?: RouteMode,
): string | null {
  const unit = unitById(state, unitId);
  if (!unit) return `No unit with id ${String(unitId)}`;
  if (unit.ownerId !== playerId) return `Unit ${unit.id} does not belong to player ${playerId}`;

  const def = unitDef(unit.type);
  if (!trades(def)) return `A ${def.name} carries no trade route`;
  if (unit.trade !== undefined) return `${def.name} ${unit.id} is already carrying a route`;

  return routeStartable(state, playerId, fromCityId, toCityId, mode);
}

// --- reaching the far town, and cancelling ----------------------------------

/**
 * **Has this caravan reached its route's destination at least once?** (batch
 * TR2, the user's ruling of 2026-11-10: *"routes can only be cancelled after
 * they've completed one trip to the destination city"*).
 *
 * Three clauses, and any one is enough:
 *
 *   · `TradeRoute.reached` is set. `marchOneTrader` writes it on the
 *     resolution that turns the caravan round at the destination;
 *   · the caravan is walking home (`outbound` false). It can only have turned
 *     round at the destination, so this holds for a route built by hand too;
 *   · the caravan is standing at the destination now (`routeArrived`, the
 *     march's own test). A cart arrives during the resolution's walk and is
 *     turned round on the next resolution, so for the turn between the two the
 *     cart is at the far town and the flag is not yet written.
 *
 * Read by `cancelRouteError` alone.
 */
export function routeReached(state: GameState, unit: Unit): boolean {
  const route = unit.trade;
  if (route === undefined) return false;
  if (route.reached === true || !route.outbound) return true;
  const pair = routeCities(state, unit);
  return pair !== null && routeArrived(state, unit, pair.to);
}

/**
 * **Why this caravan's route may not be cancelled now**, or `null` when it may
 * — the whole rule of `cancelRoute`, and the one gate every surface that offers
 * a cancel asks (the Trade screen's Running tab, through `runningRoutes`).
 *
 * The piece exists, it is yours, it carries a route, and that route has
 * reached its destination once (`routeReached`). Before that, the refusal is a
 * sentence a player can act on: it names the town and says when the cancel
 * opens.
 */
export function cancelRouteError(state: GameState, playerId: number, unitId: number): string | null {
  const unit = unitById(state, unitId);
  if (!unit) return `No unit with id ${String(unitId)}`;
  if (unit.ownerId !== playerId) return `Unit ${unit.id} does not belong to player ${playerId}`;
  const route = unit.trade;
  if (route === undefined) return `Unit ${unit.id} is not carrying a trade route`;
  if (routeReached(state, unit)) return null;
  const to = cityById(state, route.to);
  const where = to === undefined ? 'its destination' : to.name;
  return `This caravan has not reached ${where} yet. You can cancel the route after it arrives there once.`;
}

/**
 * Writes the route and sets the caravan walking. Validates nothing — the
 * mechanism.
 *
 * Three writes and each is a rule:
 *
 *   · **`Unit.trade`**, which *is* the route (module docblock). It carries no
 *     end date: a route runs until something ends it;
 *   · **a trading post at both ends**, permanently. History, never cleared —
 *     the range every later caravan is sent on;
 *   · **the path**, toward the destination. The send is an *order*, not a march:
 *     the pipeline walks it like any other standing order
 *     (`spendLeftoverMovement`, at the end of this turn and of every turn after
 *     it), which is what keeps the walk in one place instead of two.
 *
 * The **teleport is not here**, and that is deliberate: putting a piece on a hex
 * means answering what was standing there, which is `arriveOnTile`'s job and
 * `arrival.ts` imports *this* module (`settleTraderPlunder`) and `roads.ts`
 * (`layRoadUnder`).
 * So the reducer moves the piece through the one seam and then calls this, which
 * is the same split `applyMoveUnit` makes with `advanceAlongPath`. The caravan
 * is therefore already standing in `from`'s gates when the path is found here.
 *
 * The destination is re-seated because a route that has just been opened is a
 * route whose destination is already receiving its food — the mid-turn
 * register's rule (`refreshCityDerived`), and the reason the city panel does
 * not wait for the turn to end to tell the truth.
 *
 * **The mode is written before the path is found**, and both are the caller's
 * settled answer rather than this function's guess: `applyStartRoute` resolves
 * it through `routeModeFor` off the very survey the gate passed, so the route
 * the piece carries and the ground it is aimed across are one decision. A land
 * route writes no `sea` key at all — presence is the state. A new route has not
 * reached its destination yet, so it writes no `reached` key either.
 */
export function startRouteAt(
  state: GameState,
  unit: Unit,
  from: City,
  to: City,
  mode: RouteMode,
): void {
  unit.trade = {
    from: from.id,
    to: to.id,
    // **The turn this road opened** — written here and nowhere else, and never
    // rewritten, so `state.turn - startedTurn` is how long it has run unbroken.
    // See the field.
    startedTurn: state.turn,
    outbound: true,
    ...(mode === 'sea' ? { sea: true as const } : {}),
  };
  from.tradingPost = true;
  to.tradingPost = true;
  openPost(state, from, unit.ownerId);
  openPost(state, to, unit.ownerId);

  // Through the one goal resolution (`routeLegPath`): a route abroad is walked
  // to the partner's doorstep, which is the hex the gate priced the range on.
  const path = routeLegPath(state, unit, from, to, mode);
  if (path && path.length > 0) {
    unit.path = path.map((cell) => ({ col: cell.col, row: cell.row }));
    writeRouteLeg(state, unit, path);
  } else {
    // The teleport already cleared whatever order the piece was under; an
    // origin that *is* the destination is refused by the gate, so this is only
    // reachable on a board that changed under a caller validating nothing.
    delete unit.path;
  }
  refreshCityDerived(state, to);
  refreshRouteOrigin(state, unit.ownerId, from, to);
}

/**
 * **Records the leg a caravan is about to walk** on its route
 * (`TradeRoute.hexes`): the hex it stands on, then each hex of the path.
 *
 * The one writer. `startRouteAt` calls it for the first leg and
 * `marchOneTrader` (`turn.ts`) for each leg after a turn-round, with the path
 * each has just handed the piece, so the record and the march are one path.
 * It bumps the economy clock only when the list changed, because route lines
 * read it (`routeWalk`).
 */
export function writeRouteLeg(state: GameState, unit: Unit, path: readonly Cell[]): void {
  const route = unit.trade;
  if (route === undefined) return;
  const hexes = [tileIndex(state.map, unit.col, unit.row)];
  for (const cell of path) {
    const index = tileIndex(state.map, cell.col, cell.row);
    if (!hexes.includes(index)) hexes.push(index);
  }
  const before = route.hexes;
  if (before === undefined || before.length !== hexes.length || !before.every((hex, at) => hex === hexes[at])) {
    route.hexes = hexes;
    bumpEconomy(state);
  }
  // The Estado da Índia: a leg opens a post in each town it passes. Asked on
  // every leg, not only a changed one, so a route that was running when the
  // card was taken opens its posts at its next turn-round.
  openPassedPosts(state, unit);
}

/**
 * **The hexes a route between these towns would walk**, for the send preview:
 * the survey's path in the mode named, as `routeWalk` wants it. `undefined`
 * when the seat can build no caravan or the pair has no path in that mode.
 */
export function routePreviewHexes(
  state: GameState,
  playerId: number,
  from: City,
  to: City,
  mode: RouteMode,
): number[] | undefined {
  const probe = caravanProbeFor(state, playerId, from);
  if (probe === null) return undefined;
  const path = routeLegSurvey(state, probe, from, to, mode).path;
  if (path === null) return undefined;
  const hexes = [tileIndex(state.map, from.col, from.row)];
  for (const cell of path) {
    const index = tileIndex(state.map, cell.col, cell.row);
    if (!hexes.includes(index)) hexes.push(index);
  }
  return hexes;
}

// --- plunder ----------------------------------------------------------------

/** What killing a laden caravan paid, for the line the interface announces it in. */
export interface TraderPlunder {
  /** The empire that lost the caravan. */
  fromOwnerId: number;
  /**
   * Where the dead route was bound (`TradeRoute.to`), or `null` for a cart
   * carrying nothing a destination could be read off.
   *
   * **The owner's half of this report, and it is carried rather than looked up
   * because there is nothing left to look it up on.** A plundered caravan is a
   * plundered route (this module's own rule): the piece is off the board and
   * the route was the piece, so by the time anybody says "your caravan to
   * Nippur was plundered" the only record of Nippur is this line. The
   * interface's first answer was a snapshot of every caravan taken *before* the
   * command was dispatched, which worked exactly as long as the raider and the
   * reader were the same client — and a rival's order never passes through the
   * victim's funnel at all (`docs/flags.md` (jjjjjj)).
   *
   * A city **id**, not a name: naming a town is the interface's business, the
   * same split `RouteEndReport` makes with both of its ends.
   */
  toCityId: number | null;
  /**
   * The hex the cart was taken on. `at`'s copy rather than the caller's object,
   * so a report cannot alias a tile.
   *
   * Carried for `toCityId`'s reason one field over: the owner is told about a
   * corner of the map they were not watching, and a notice they cannot pan to
   * is a notice they cannot act on.
   */
  at: Cell;
  gold: number;
  /** Food actually banked. Zero when there was nowhere to bank it. */
  food: number;
  /** Hammers actually banked. Zero for the same reason. */
  production: number;
  /** The city that received the goods, or `null` when none did. */
  cityName: string | null;
  /** The size that city grew to on the spot, or `null`. */
  grownTo: number | null;
  /** Why the goods were forfeited, or `null`. */
  warning: string | null;
}

/**
 * Pays the plunder for a caravan `playerId` has just destroyed. Validates
 * nothing — the caller has already established that the piece was a laden trader
 * and has taken it off the board; this is the mechanism.
 *
 * `settleCampBounty`'s twin one occasion over, and deliberately built from the
 * same three parts, because it is the same sentence: *this lands in the town
 * closest to where you are standing*. The gold is the occasion's own figure and
 * the riders scale it; the food and the hammers scale by the same ratio, so a
 * card that says "+50% on plundered caravans" means the caravan and not a third
 * of it (Entry XVIII.5 — a rider is part of the printed number).
 *
 * **A barbarian collects nothing.** The wild has no cities, so `nearestOwnedCity`
 * answers `null` and the goods are forfeited with the warning said out loud — the
 * camp bounty's rule exactly, and the caravan dies either way. Inventing a
 * destination would be worse than saying so.
 *
 * It takes the **caravan** rather than the seat that owned it, and that is the
 * owner's half of the report arriving: who lost it and where it was bound are
 * two readings of one piece, and asking a caller to carry them separately is
 * asking two callers to agree. The piece has already been taken off the board
 * by the time this runs — it is the record of what was taken, not a unit on the
 * map — which is why every field is read out of it here and now.
 */
export function settleTraderPlunder(
  state: GameState,
  playerId: number,
  caravan: Unit,
  at: Cell,
): TraderPlunder {
  const plunder: TraderPlunder = {
    fromOwnerId: caravan.ownerId,
    toCityId: caravan.trade?.to ?? null,
    at: { col: at.col, row: at.row },
    gold: 0,
    food: 0,
    production: 0,
    cityName: null,
    grownTo: null,
    warning: null,
  };
  const player = playerById(state, playerId);
  if (!player) return plunder;

  const bounty = TRADE.pillageBounty;
  recordScalingOccasion(state, playerId, 'pillageTrader');
  const payout = windfallPayout(state, playerId, 'pillageTrader', bounty.gold);
  plunder.gold = payout.amount;
  player.gold += wagerIncome(state, player.id, 'faithGold', plunder.gold);
  // The banks are a line of the meters too (batch M3, `slate.ts`).
  bumpEconomy(state);

  const city = nearestOwnedCity(state, playerId, at);
  if (!city) {
    plunder.warning = 'no city to receive the goods';
    payWindfallGrants(state, player, payout, at);
    settleCultureWindfall(state, player);
    return plunder;
  }

  const scale = (figure: number): number =>
    Math.floor((figure * payout.amount) / Math.max(1, bounty.gold));
  plunder.food = scale(bounty.food);
  plunder.production = scale(bounty.production);
  city.foodBasket += plunder.food;
  city.hammerBasket += plunder.production;
  plunder.cityName = city.name;

  payWindfallGrants(state, player, payout, at);
  // Both buckets, through the register's own wrappers: a caravan's grain can
  // fill a basket and its cargo can finish a granary, and a one-time grant
  // settles the instant it lands (Entry XVIII).
  const grown = settleGrowthWindfall(state, city);
  if (grown) plunder.grownTo = grown.population;
  settleProductionWindfall(state, city);
  settleCultureWindfall(state, player);
  return plunder;
}


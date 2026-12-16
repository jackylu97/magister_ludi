/**
 * **The readings — the town's list and the empire's, remembered on the economy
 * clock.**
 *
 * ---
 *
 * **The three verbs, and only three** (batch E3b, `docs/audit/evaluations.md`
 * §4b step 7; the table of what was renamed is `docs/yields.md`, "The three
 * verbs"). Every exported reading of a yield in this system is one of:
 *
 *   · **`explainX(…)`** returns a **labelled list** and never a bare number.
 *     `explainTileYield`, `explainCity`, `explainEmpireLines`, `explainLedger`,
 *     `explainCardImpact`. Rule 5 lives here: a source that pays joins the
 *     list, and nothing computes a total beside it. (`explainCity` is the one
 *     that returns a *record around* its list — the lines, their fold, and the
 *     percent list that is not applied to them — because steps 1–11 produce two
 *     artefacts and a caller wants both; every other `explain…` is an array.)
 *   · **`foldX(…)`** is **the one sum** of such a list — `foldTileLines`,
 *     `foldCityFlats`, `foldEmpireLines`, `foldCardYields`. Where a layer's fold
 *     is more than an addition it says so and stays a fold: `foldCity` is the
 *     town's total, which *is* the flats plus step 12's two stages and step
 *     13's unrest gate, because a town's total is staged by definition and a
 *     second verb for the multiplication would invite a second answer.
 *     `foldEmpireRates` is the empire's books summed for a card that asks what
 *     a turn is worth.
 *   · **`readX(state, …)`** is the **memo** — `explain` + `fold`, keyed on a clock
 *     (see the table below), and it lives in **this file and nowhere else**. That is
 *     the whole difference between the second verb and the third: a fold is taken,
 *     a reading is remembered.
 *
 * `test/sim/verbs.test.ts` is the register: an exported reading named for the
 * old vocabulary (`…Yield(s)`, `…Total`, `…Rate(s)`, `…Reading`, `…Quote`,
 * `…Aggregate`, `…Sums`) fails there unless it carries one of the three verbs,
 * every `read…` export is in this file, and every `explain…` returns a list.
 *
 * ---
 *
 * The user's ideal (`docs/audit/evaluations.md` §2b, 2026-09-07): *information
 * flows one way; downstream subscribers never publish upwards and subscribe to a
 * single source of truth rather than recalculating; variables are cached and
 * updated with the user's actions, so yields that have not changed are not
 * recalculated.*
 *
 * The target, in the same terms, and this file is it: **one revision on the
 * state** (bumped by `applyCommand` and once per turn phase; deterministic and
 * replayed), every derived reading a memo keyed `(revision, seat | town)` in a
 * leaf, the town publishing its labelled **list** once per revision and every
 * reader — panel, Ledger, lens, card impact, bot — reading that list and never
 * walking the layers themselves. The twenty-two-entry register of mid-turn
 * mutations then goes: a writer moves the state, the revision moves with it, and
 * the caches follow without being told.
 *
 * **There is no event bus and there should not be one.** A reader is a pure
 * function of `(state)` and the revision *is* the subscription: ask again, and
 * you are handed either the same object (nothing moved) or a fresh one (it did).
 * `updatePanel` in `main.ts` is then exactly "the revision moved — re-read".
 *
 * **What the counter promises, and what it does not.** It moves on every
 * accepted command and once after each end-of-turn phase — the two ways the
 * simulation moves at all — so a *reader at rest* is never handed a stale
 * answer. It says nothing about the inside of a handler or the inside of a
 * phase, where the world is halfway moved; nothing here is asked from in there,
 * and `collectYields` deliberately keeps its own readings for that reason as
 * well as for the leaf rule below. A caller that mutates the state by hand —
 * a bench, a fixture — is a writer, and calls `bumpRevision` the way a command
 * does. That is the whole contract, and it is stated on `GameState.revision`.
 *
 * The one memo that is not held in this file is `liveReading` (the card
 * evaluator's), and since batch E3a it is keyed the same way — the revision,
 * the seat and the cut, on a `WeakMap` on the state. Its print is gone and so
 * are the re-asked conditions; the benches announce their hand mutations
 * instead (§4c.1 of `docs/audit/evaluations.md`, `test/sim/benches.test.ts`).
 *
 * Three facts about the memos, and each of them is load-bearing — they are
 * implemented in `slate.ts` now (see below) and stated on it:
 *
 *   · **`WeakMap` on the state, never a field of it.** `snapshotState` is
 *     `JSON.stringify(state)`, so anything hung on `GameState` is in every save
 *     hash and every replay comparison in the suite. A cache that changed a
 *     snapshot would not be a cache, it would be a rule. `liveReading`'s own
 *     bargain, one file over.
 *   · **Read by lookup only** (CLAUDE.md rule 2). Nothing here iterates a `Map`;
 *     every fold walks an array in its own order, so no outcome can depend on
 *     insertion order.
 *   · **A revision that has moved throws the whole slate away** rather than
 *     invalidating an entry. One integer compare, and no question of which
 *     entries a mutation reached — which is the entire point of keying on the
 *     world rather than on a walk of it.
 *
 * **Where it sits in the graph**: above `cities.ts` and below every reader. It
 * is a leaf in the sense CLAUDE.md means — imported by many, importing few, and
 * *never* imported by `cities.ts`, which would be a runtime cycle
 * (`test/mapgen/moduleCycles.test.ts` is the gate). That is why `collectYields`
 * still takes its own readings rather than calling in here; the phase's own
 * docblock says what else keeps it there.
 *
 * ---
 *
 * **The slate itself lives one file down** (batch M1, `src/sim/slate.ts`), and
 * this file is a tenant of it rather than its owner.
 *
 * The reason is the graph again, read from the other side. Two readings the bot
 * spends a quarter of its turn on — `meterEffects` (`meters.ts`) and
 * `controlledHoldings` (`cities.ts`) — are asked from *inside* the pipeline, by
 * `empirePercents`, `borderGrowth`, `explainGrowthPercent` and
 * `tilePurchaseError`. Every one of those is below this file and none of them
 * may import it. A memo they can reach has to sit under them; a memo that sat in
 * a second `WeakMap` would be a second cache with a second lifetime, which is
 * the thing this file was built to prevent. So there is **one** slate, in a leaf
 * with no runtime imports at all, and three tenants above it and two below.
 *
 * They are **not** `read…` verbs and must not be renamed into them: the third
 * verb lives here and nowhere else (`test/sim/verbs.test.ts`), and neither of
 * those two is a reading of a *yield* in the first place. What they share with
 * the three below is the slate, which is the part that has to be shared.
 *
 * The slate adds one rule to the contract above, and it is the one this file
 * never needed: **a write announces itself where it happens** (batch M3). Until
 * then the slate was *suspended* for the length of every handler and every
 * phase, because the revision is raised after the fact; measured, that window
 * was eight per cent of a bot's game. Now every mutation that changes what a
 * tenant folds moves the clock on the line it happens, a source-reading register
 * (`test/sim/slateRegister.test.ts`) fails the day one forgets, and
 * `setSlateShadow` recomputes every hit to prove it. `slate.ts`'s docblock is
 * the statement of record.
 *
 * ---
 *
 * **A tenant names its clock** (batch M2, `slate.ts`, "The two clocks").
 *
 * The revision moves on every accepted command, and a seat sends dozens a turn
 * that move a piece and nothing else. M1's closing finding was that what was
 * left of the two empire walks in the profile was *misses*: one walk per command
 * rather than one per question. So there is a coarser **economy** clock beside
 * the revision, moved by every phase and by every command kind except the five
 * that touch only positions and orders (the register is `COMMAND_CLOCKS` in
 * `commands.ts`), and each tenant declares which of the two it is a reading of.
 *
 * | tenant | clock | why |
 * |---|---|---|
 * | `meterEffects` | economy | walks towns, buildings, luxuries and law — and, through the card evaluator, the **garrisons** standing in the towns and the **banks** behind them (M3's correction: The Long Watch counts pieces and Pilgrim Roads counts banked faith, so the seams that write one announce) |
 * | `controlledHoldings` | ground | reads resources and ownership, which survive a change confined to a garrison |
 * | `readEmpirePercents` | economy | those, plus the treasury |
 * | `readMeter` | economy | the lines and total for happiness or authority |
 * | `readCity` | economy | a town's list; see below |
 * | `readEmpire` | economy | that reading summed, with the empire's own lines |
 * | `readEmpireRates` | economy | base rates, using the same city totals as the headline |
 *
 * A town's list can see a piece, for instance a hull in the harbour mouth or a
 * garrison in a town. It sits on the economy clock since batch P1 because every
 * step that such a reading can see now announces (`stepIsSeen`, `movement.ts`), and
 * a step nothing can see does not. So a seat that gives a hundred plain orders
 * prices its empire once. What each reading can see of a piece is listed on
 * `stepIsSeen`, and `POSITION_READERS` in `test/sim/slateRegister.test.ts` fails
 * when something new reads a position there.
 *
 * Only readers at rest may ask these three. They fold fields that a write inside a
 * handler or a phase does not announce, such as `City.queue`. That is why
 * `collectYields`, `windfallPayout` and the other callers inside the simulation take
 * `explainCity` and `foldEmpireRates` directly. See `readEmpireRates`.
 */

import type { City, GameState } from './state';
import { type BuildingId, buildingDef } from './buildingData';
import {
  emptyCityYields,
  foldUnitCost,
  type CityYields,
  type UnitCostLine,
} from './cities';
import { getTileAt, tileIndex } from './map';
import { type Cell, withFieldsHeld } from './pathfind';
import { connectedCities } from './roads';
import { type MeterId, type MeterStanding, explainAuthority, explainHappiness, meterStanding } from './meters';
import { explainRoutePrice } from './purchase';
import { RULES } from './rulesData';
import { rankSites, type SiteCandidate } from './sites';
import {
  type RouteYieldLine,
  explainRouteOwnerYieldBetween,
  foldRouteYield,
  routeIsInternational,
} from './routeYields';
import {
  type RouteGateLine,
  type RouteMode,
  caravanProbeFor,
  explainRouteGates,
  routeCities,
  routeLegPath,
  routeMode,
  routeRange,
  routeSlots,
  usedRouteSlots,
  routePreviewHexes,
} from './trade';
import { isExploredBy } from './visibility';
import {
  empirePercents,
  explainCity,
  foldCity,
  type CityReading,
  cityBuildingLine,
  explainBuildingYield,
  type EmpirePercents,
} from './yields/town';
import {
  explainEmpireLines,
  foldEmpireLines,
  foldEmpireRates,
  type EmpireYieldLine,
} from './yields/empire';
import { type EmpireRates, readingAtRest } from './statecraft/evaluator';
import { CITY_YIELD_KEYS } from './resourceData';
import type { WagerMetric } from './wagerMilestoneData';
import { wagerMetricNow } from './wagerMilestones';
import { memoTableRow, slateMemo } from './slate';

/** The guide and the top bar use the same meter after a command. A change to
 * the economy invalidates both the total and its labelled contributions. */
export function readMeter(state: GameState, playerId: number, meter: MeterId): MeterStanding {
  return slateMemo(state, 'economy', meter, String(playerId), () => {
    const lines = meter === 'happiness'
      ? explainHappiness(state, playerId)
      : explainAuthority(state, playerId);
    return meterStanding(lines);
  });
}

/** One town's whole reading: its labelled list, and what it banks. */
export interface TownReading {
  city: City;
  /** Steps 1–11 of `docs/yields.md` — the list, the flats, the percentages. */
  reading: CityReading;
  /**
   * Steps 12 and 13: the two stages over the flats, toward whatever is at the
   * **front** of the queue, then the unrest gate — the very call
   * `collectYields` banks with, so a reader and the resolution cannot disagree
   * about a barracks' hammers.
   */
  total: CityYields;
}

/** One empire's whole reading: its towns, its own lines, and the fold of both. */
interface EmpireReading {
  playerId: number;
  /** In `state.cities` order — founding order, which is every phase's order. */
  towns: readonly TownReading[];
  /** Research estimates use only the science produced by cities. */
  cityScience: number;
  /** Steps 15–19: `explainEmpireLines`, the stage line included. */
  lines: readonly EmpireYieldLine[];
  /** The empire stage's own reconciliation lines, one per voice that moved. */
  stage: readonly EmpireYieldLine[];
  /** The meter tiers and the arrears, taken once for the seat. */
  empire: EmpirePercents;
  /**
   * Step 19: every town's total plus the fold of the empire's lines — **the
   * headline**, and since batch E3b the only spelling of it.
   *
   * Each town is priced *toward whatever it is building*, which is the call
   * `collectYields` banks with: a barracks puts a share of its town's hammers
   * behind a unit, and a strip quoting the unmodified rate would be a headline
   * the turn resolution disagrees with. On top of the towns is everything the
   * empire banks beyond them (`explainEmpireLines`, batch H19: the luxuries'
   * signatures, the caravans abroad, the treasury's ledger, the cards'
   * empire-scale payouts, and the empire stage over the additive fold of them).
   * None of that belongs to a town — a city connection is a fact about the
   * *road* between one and the capital, road maintenance is charged on hexes, a
   * garrison's wages are charged on the army rather than on whichever town it
   * happens to be standing in (Entry XLI), and a route ending in a foreign town
   * pays the empire that *sent* it.
   *
   * `topBar.ts`'s `civYields` was this fold with a second name on it and is
   * gone (batch E3b): the strip, the Ledger, the faith rung and the bot all read
   * this field.
   */
  totals: CityYields;
}

/**
 * **The empire's half of every town's percentages, taken once per seat per
 * tick of the economy clock** — the hoist the top bar's strip, `foldEmpireRates` and the bot each
 * used to do by hand, done once for all of them.
 *
 * `empirePercents` is a pure function of `(state, playerId)` that sweeps every
 * city and every unit the empire holds for the two meters, and `explainCity`'s
 * fourth parameter exists precisely so a loop can pay for it once instead of
 * once per town. Handing this in is that bargain kept for every reader at once;
 * the figure is unchanged by construction, because this is the very call the
 * default would have made.
 */
export function readEmpirePercents(state: GameState, playerId: number): EmpirePercents {
  // **On the economy clock** (batch M2, `slate.ts`), with the two walks beneath
  // it: this is `meterEffects` plus one question of the treasury, and neither
  // can see where a piece is standing. A seat that spends its turn marching pays
  // for it once rather than once a step.
  return slateMemo(state, 'economy', 'percents', String(playerId), () =>
    readingAtRest(() => empirePercents(state, playerId)),
  );
}

// Fixed building yields are shared across towns. Only science per citizen reads population.
const buildingLinesAtPopulation = memoTableRow((id: BuildingId, population: number) =>
  explainBuildingYield(id).map((entry) => Object.freeze(cityBuildingLine(entry, population))),
);

function readBuildingLines(id: BuildingId, population: number) {
  return buildingLinesAtPopulation(id, buildingDef(id).sciencePerPop === 0 ? 0 : population);
}

/**
 * **One town's labelled list, once per tick of the economy clock** — steps 1–11 of
 * `docs/yields.md`, and the single source of truth every surface that prints a
 * town's yields now subscribes to.
 *
 * It is deliberately the *plain* reading: no `hypothetical`, the seat's own
 * meters. A what-if is a different question about a different town and asks
 * `explainCity` directly, which is what keeps this memo the answer to exactly one
 * question — "what does this town make, as the board stands".
 *
 * Keyed on the city's **id**, so a reading survives a caller holding a stale
 * `City` object only in the sense that it answers about the town rather than
 * about the pointer; every mutation to that town moves the economy clock and
 * throws the slate away.
 */
export function readCity(state: GameState, city: City): CityReading {
  // On the economy clock (batch P1). The list can see a piece, for instance a
  // hull that cuts a caravan's pay, and every such step announces (`stepIsSeen`,
  // `movement.ts`). Any other accepted command moves this clock when it ends, and
  // the only commands that may leave it still are the five in `COMMAND_CLOCKS`.
  return slateMemo(state, 'economy', 'towns', String(city.id), () => readingAtRest(() => {
    const empire = readEmpirePercents(state, city.ownerId);
    return explainCity(state, city, [], empire, undefined, readBuildingLines);
  }));
}

/**
 * **Any town's fold, taken off its `readCity` list** (batch DT18, The Grand Canal).
 * What a screen hands to `explainFoodCarried`, because the food a route carries reads
 * the fold of a town other than the one on screen. Only the list is remembered, so a
 * fold here costs the stages and not a walk of the town's hexes. The name is older
 * than batch P1: the list is on the economy clock now.
 */
export function foldOnRevision(state: GameState): (town: City) => CityYields {
  return (town) => foldCity(state, town, [], undefined, readCity(state, town));
}

/**
 * **One empire's whole reading, once per tick of the economy clock** — its towns'
 * lists and totals, its own lines with the empire stage among them, and the fold of
 * the two, which is what the turn resolution banks.
 *
 * The order is the phase's: every town in `state.cities` order (founding order),
 * then the empire's list, then the sum. `explainEmpireLines` is asked **last**
 * for the reason it is asked last in the resolution — a `pays` rate reads
 * the rates the standing lines produced — and it is handed the seat's meters so
 * that the towns above and the lines below are read against one answer to "is
 * this empire content, and is it in debt".
 */
export function readEmpire(state: GameState, playerId: number): EmpireReading {
  // On the economy clock, for `readCity`'s reason exactly: this is that reading
  // summed, over lines that include the caravans abroad and the army's upkeep.
  return slateMemo(state, 'economy', 'empires', String(playerId), () =>
    readingAtRest(() => empireReading(state, playerId)),
  );
}

/** Both the headline and the base rates price production against the current queue item. */
export function readCurrentTown(state: GameState, city: City): TownReading {
  return slateMemo(state, 'economy', 'townsAtCurrentProduction', String(city.id), () => {
    const reading = readCity(state, city);
    return { city, reading, total: foldCity(state, city, [], city.queue[0], reading) };
  });
}

/**
 * **The empire's per-turn books, for a reader at rest**: `foldEmpireRates`,
 * remembered on the economy clock and folded off the `readCity` lists, so a bot that
 * asks on every decision pays for its towns once. The profile that started batch P1
 * had this fold at 23% of a late-game turn, nearly all of it from the bot.
 *
 * **Why the memo is here and not on `foldEmpireRates` itself.** That fold has callers
 * inside the simulation: `windfallPayout`, `actGainOf`, `runCensus` and the
 * `empireYield` count. They ask in the middle of a handler or a phase. Its readings
 * reach fields a write there does not announce, such as `City.queue` and a town's
 * baskets, so a memo at that level could return a stale answer. The `empireYield`
 * count also asks it under a recursion cut that gives a different answer on purpose,
 * and a memo would mix the two.
 *
 * What would make this stale is a write by one of the five commands `COMMAND_CLOCKS`
 * lets leave the clock still, which changes something this folds and says nothing.
 * The answer is shared by every asker, so none of them may change it, and the type
 * says so.
 *
 * **The four readings here are readers at rest, and say so** (bot batch BP9). Each
 * computes inside `readingAtRest` (`statecraft/evaluator.ts`), so the `empireYield`
 * count inside a town's list reads its own fold of the empire from the slate, under
 * its cut, rather than folding the empire once for every town. Money at Work and
 * Bills of Exchange made one reading of an empire of N towns cost N × N town
 * readings without it. The count's figure is the same: the fold it remembers is the
 * one it would take, and it is thrown away when the economy clock moves.
 */
export function readEmpireRates(state: GameState, playerId: number): Readonly<EmpireRates> {
  return slateMemo(state, 'economy', 'rates', String(playerId), () =>
    readingAtRest(() =>
      foldEmpireRates(state, playerId, {
        percents: readEmpirePercents(state, playerId),
        totalOf: (city) => readCurrentTown(state, city).total,
      }),
    ),
  );
}

// --- the routes on offer ----------------------------------------------------

/**
 * What one **mode** of one pair would pay this empire, per turn — the labelled
 * list and its fold, from the simulation's own folds.
 *
 * Two folds and not one, because a route ending abroad pays the *sender* out of
 * a different table (`explainRouteSenderYieldBetween`) and pays the host a coin
 * that lands in somebody else's books. `abroad` says which of the two this is,
 * so a screen never has to ask the question a second way.
 */
interface RouteModeReading {
  mode: RouteMode;
  /** True when the fold below is the sender's — the partner is another empire's. */
  abroad: boolean;
  /** Rule 5: the labelled list, with the sea premium among the lines. */
  lines: readonly RouteYieldLine[];
  /** The fold of it — `foldRouteYield`, and never a sum taken beside it. */
  total: ReturnType<typeof foldRouteYield>;
  /** The hexes the gate's survey walks in this mode (`routePreviewHexes`), for a screen that prices the pair again. */
  via?: readonly number[];
}

/** One ordered pair of towns, read whole. See `readRoutes`. */
export interface RouteReadingRow {
  from: City;
  to: City;
  /**
   * The modes the gate would accept **today**, in `ROUTE_MODES` order — the
   * whole of `routeStartable` asked of each, so a mode listed here is a mode
   * `buyRoute` takes.
   */
  modes: readonly RouteMode[];
  /** `modes.length > 0`. The Trade screen's Available-or-not. */
  available: boolean;
  /**
   * Why not, in `routeStartable`'s **own sentence** — the land mode's, which is
   * the one a player meets first — or `null` when the pair is available.
   */
  refusal: string | null;
  /** What each available mode would pay, in `modes` order. */
  pays: readonly RouteModeReading[];
  /**
   * How many hexes of the land leg a cart would **pave** — hexes with no road on
   * them today, the origin's own excepted (a caravan starts there and a road is
   * worn by arriving somewhere).
   *
   * `null` when no land leg exists at all — a sea-only pair and a cart that
   * lays nothing — and on a pair the gate refused, which is not surveyed.
   */
  roadHexes: number | null;
  /**
   * Turns of a caravan's own march between the two, on the leg the survey found
   * — `pathTurns` on a full purse, exactly as the range clause measures it.
   *
   * `null` on a pair the gate refused: the survey is A* and a route nobody may
   * send has no march to price. See the note in `routesReading`.
   */
  turns: number | null;
  /**
   * The leg each offered mode would walk, in `modes` order.
   *
   * These are the gate's own surveys (`RouteGateLine.path`). The reading used
   * to drop them after counting `roadHexes`. The Caravans chart keeps them so it
   * can draw a chosen route, and so it can count what a route would pave once
   * the roads of the running routes are laid (`readRouteNetwork`). Read them;
   * never write them.
   */
  legs: readonly RouteLeg[];
  /**
   * The towns a **trading post at the partner** would bring into range — town
   * ids, in `state.cities` order.
   *
   * The sim's own rule and nothing beside it (`routeRange`): the base is
   * `rules.trade.rangeTurns` and each post among two endpoints adds
   * `rules.trade.postRangeTurns`, so a partner that has never been an end of a
   * route is a partner whose *first* route buys every later one three more
   * turns of reach. Empty when the partner already carries a post.
   *
   * Measured off the turn counts this very reading took, treating the march as
   * symmetric — the one stated approximation here, and a cheap one: a caravan's
   * step price differs by direction only where a zone of control tolls one way,
   * and the alternative is a second A* per pair per partner.
   */
  postReach: readonly number[];
}

/** One mode's leg of a pair on offer: the hexes a caravan would walk or sail. */
export interface RouteLeg {
  mode: RouteMode;
  /**
   * The hexes walked, in order, the far end last; the origin's own hex is not
   * among them (`findPath` leaves the start out). Abroad, the far end is the
   * doorstep.
   */
  path: readonly Cell[];
  /** Turns of the caravan's march along `path` on a full purse: the figure the range is measured on. */
  turns: number;
}

/** Every pair this empire could send a caravan between, priced. See `readRoutes`. */
export interface RoutesReading {
  playerId: number;
  /** `routeSlots` — the fold of markets and card riders. */
  slots: number;
  /** `usedRouteSlots` — caravans carrying a route. An idle cart is not counted. */
  used: number;
  /** What one route costs to hire today — `routePrice`, one figure for them all. */
  price: number;
  /**
   * The lines `price` is the fold of (`explainRoutePrice`): the base, the
   * routes running, and any card's rider (batch TR2). Empty on a world with no
   * caravan, where `price` is nought.
   */
  priceLines: readonly UnitCostLine[];
  /**
   * Every ordered pair of a town of this empire's and a town anywhere, in
   * `state.cities` order twice over — founding order, a fact about the state
   * rather than about the sweep.
   */
  rows: readonly RouteReadingRow[];
}

/**
 * **Every route this empire could send, read once per revision** — the Trade
 * screen's whole subject, and the fix for the lag the user reported
 * (2026-09-09, `docs/flags.md` item (iii): *"please look into the performance
 * of the trade screen, it gets quite laggy"*).
 *
 * The screen's cost was never the drawing — it still is not: a reopen on an
 * unmoved revision builds the whole sheet's DOM in under two milliseconds
 * (measured in the browser on the fixture below). Every open used to re-price
 * every ordered pair from scratch: the gate runs A* for each mode and then
 * `pathTurns` over the path it found — so a late board of a dozen towns paid a
 * few hundred pathfinding searches every time the sheet was opened, and again on
 * every redraw within it.
 *
 * The third verb is the whole answer (CLAUDE.md rule 5's `readX`): this is
 * `explain` + `fold` for every pair at once, memoised on the slate, so the
 * hundredth ask in one revision costs a `Map` lookup. A screen that redraws its
 * filters, its tabs and its sort orders off one reading pays for the walk once
 * per accepted command instead of once per render.
 *
 * **On the revision, not the economy clock**, and for `readCity`'s reason said
 * about a different piece: what a caravan pays is cut when either end is
 * blockaded (`cityBlockaded`), which is a reading of where a hull is standing —
 * and the *gate* below is worse than that, since a pair's legality reads the
 * traders already out, the war register and the ground a march would cross. One
 * enemy ship moved changes this reading with nothing else on the board
 * different.
 *
 * Everything in a row is the simulation's own: the gate is `explainRouteGates`
 * (which is `routeStartable` per mode, with the march it measured), the pay is
 * `routeYields.ts`'s two folds with the sea premium among their lines, the price
 * is `routePrice`, the range is `routeRange`. Nothing here re-implements a rule;
 * it remembers the answers.
 *
 * **And asks each of them once** (the user's second mark, 2026-09-15,
 * `docs/flags.md` item (fffff): *"it seems to be slow again"*). The memo was
 * doing its job — a repaint inside one revision is a `Map` lookup — but the
 * *cold* walk was buying the same answer three times for every pair: the modes,
 * then the refusal's sentence, then the land leg again to count what a cart
 * would pave. Measured on `standard-t120-s1` (41 towns, seat 0's seven), that
 * was 43% of the reading, and `routeLegPath`'s six doorsteps flooding a whole
 * continent apiece where a partner sits across water was most of the rest. One
 * gate call per pair and one search per unreachable partner took the reading's
 * cold cost from 1.40s to 0.50s, with every figure on the sheet unchanged.
 *
 * **A town the seat has never found is not in the reading** (batch R3, the
 * user's second mark of 2026-09-09: *"the unavailable routes tab should not
 * display routes to cities that haven't been discovered by the player (city
 * center needs to be revealed)"*). The clause is `isExploredBy` on the
 * partner's own centre hex — the seat's **chart**, not its sight, so a town on
 * explored ground stays a partner a player may reason about, which is the same
 * rule the board's towns are drawn by (`townKnownTo`).
 *
 * It sits here rather than on the screen because this is *the seat's* reading:
 * `readRoutes` takes a seat and answers for that seat, and a row filtered out
 * on one surface would still be counted on the tab beside it. The reading is
 * therefore the seat's knowledge, and the bot's omniscience is the bot's — the
 * bot never asks this verb (its trade arm sweeps `routeModesAvailable` over the
 * true board, `src/ai/routes.ts`), so nothing it decides is narrowed by a fog
 * rule written for a sheet.
 */
export function readRoutes(state: GameState, playerId: number): RoutesReading {
  // **Inside `withFieldsHeld`** (the Caravans screen's open time, 2026-11-26).
  // The reading writes no board, so the two fields of a search are swept once
  // for the seat rather than once a search, and the leg surveys are kept while
  // the ground they read stays the same (`routeSurveys.ts`). A command that moves
  // a piece of this seat's, or sends a caravan, changes nothing a survey reads,
  // so the next reading asks the gate's other clauses and the pay again and
  // takes the paths from what was kept.
  return slateMemo(state, 'revision', 'routes', String(playerId), () =>
    withFieldsHeld(() => routesReading(state, playerId)),
  );
}

/** One running route of a seat, with the way its caravan walks out. See `readRouteNetwork`. */
export interface RunningRouteLeg {
  /** The caravan that carries the route. */
  unitId: number;
  from: City;
  to: City;
  mode: RouteMode;
  /**
   * The way out, as `routeLegPath` finds it today from the origin's gates: the
   * hexes walked, in order, the origin's own hex not among them (`findPath`
   * leaves the start out). `null` when no way is open at the moment (a jam,
   * which the caravan waits out).
   */
  path: readonly Cell[] | null;
  /** Hexes of `path` with no road yet, town centres not counted. Always nought by sea. */
  unpaved: number;
}

/** The seat's running routes and the roads they will lay. See `readRouteNetwork`. */
export interface RouteNetwork {
  legs: readonly RunningRouteLeg[];
  /**
   * The tile indices a running land route still has to pave. Asked by
   * membership only, so its order never decides anything.
   */
  paving: ReadonlySet<number>;
  /** The towns joined to the capital by road today, in `state.cities` order. */
  joined: readonly number[];
  /** The towns joined once every running land route has laid its road. Includes `joined`. */
  joinedWhenLaid: readonly number[];
}

/**
 * **The seat's running routes, with their paths and the roads they will lay**,
 * once per revision (the Caravans chart, 2026-11-26).
 *
 * The user's ruling on the first mock-ups: *"the road paving preview should
 * assume that all active trade routes will complete, so that the
 * recommendation for 'paves a road' doesn't recommend a road that will be
 * paved by an existing route."* This reading is the half of that rule the
 * screen cannot work out alone: the hexes each running land route has still to
 * pave (`paving`), and which towns will reach the capital once those hexes are
 * roads (`joinedWhenLaid`). The rule itself is a reading too. No road is laid
 * and no outcome changes.
 *
 * A running route keeps no path of its own between legs, so each one is walked
 * again here: `routeLegPath` from the origin's gates with the roster's caravan
 * (`caravanProbeFor`), the same search the send and the shuttle use. That is
 * one search for each running route, at most one for each route slot.
 *
 * `joinedWhenLaid` is `connectedCities` with the paving hexes counted as road,
 * so the fill's own rules hold: never through another seat's ground, a town
 * is a junction.
 */
export function readRouteNetwork(state: GameState, playerId: number): RouteNetwork {
  return slateMemo(state, 'revision', 'routeNetwork', String(playerId), () =>
    routeNetwork(state, playerId),
  );
}

function routeNetwork(state: GameState, playerId: number): RouteNetwork {
  const legs: RunningRouteLeg[] = [];
  const paving = new Set<number>();
  // A town is a junction already, so its centre is never a hex still to pave.
  const centres = new Set(state.cities.map((city) => tileIndex(state.map, city.col, city.row)));
  for (const unit of state.units) {
    if (unit.ownerId !== playerId || unit.trade === undefined) continue;
    const pair = routeCities(state, unit);
    if (pair === null) continue;
    const mode = routeMode(unit.trade);
    const probe = caravanProbeFor(state, playerId, pair.from);
    const path = probe === null ? null : routeLegPath(state, probe, pair.from, pair.to, mode);
    let unpaved = 0;
    if (path !== null && mode === 'land') {
      for (const step of path) {
        const tile = getTileAt(state.map, step.col, step.row);
        if (!tile || tile.road !== undefined) continue;
        const index = tileIndex(state.map, tile.col, tile.row);
        if (centres.has(index)) continue;
        unpaved += 1;
        paving.add(index);
      }
    }
    legs.push({ unitId: unit.id, from: pair.from, to: pair.to, mode, path, unpaved });
  }
  return {
    legs,
    paving,
    joined: connectedCities(state, playerId).map((entry) => entry.city.id),
    joinedWhenLaid: connectedCities(state, playerId, paving).map((entry) => entry.city.id),
  };
}

/**
 * **The sites this seat should be told about, once per revision** — the ranked
 * few, already cut to `ui.recommendedSites` (`rankSites`, `sites.ts`).
 *
 * The lens draws these and the hover card explains them, and they read one list
 * so the marker on the board and the words under the cursor cannot disagree
 * about which hexes are recommended. The **bot** does not ask this verb: its
 * settler asks `explainSite` about the hexes its own march can reach, with its
 * own refusals on top (a hostile near the site, a route to it), so what is
 * shared between the two is the *reading* rather than the shortlist.
 *
 * **On the revision, and it has to be.** The sweep's three gates are a chart
 * (`isExploredBy` — one step of a scout opens new ground), the founding rule
 * (`foundingErrorAt` — one town founded refuses a whole ring around it) and the
 * ground itself as this seat sees it (a reveal technology, an improvement, a
 * border bought). Every one of those moves on a command that need not touch a
 * town's books, so the coarser clock would hand the settler yesterday's answer.
 *
 * It is the most expensive reading in this file by some way — a ring walk per
 * candidate hex, over a search radius around every town and settler the seat
 * holds — and that is the whole reason it is a memo: the lens rebuilds it on
 * each repaint, and the hover card asks again on every mouse move.
 */
export function readSites(state: GameState, playerId: number): readonly SiteCandidate[] {
  return slateMemo(state, 'revision', 'sites', String(playerId), () =>
    rankSites(state, playerId),
  );
}

/** A row still being written. `postReach` is filled by a second pass. */
type DraftRouteRow = Omit<RouteReadingRow, 'postReach'> & { postReach: number[] };

function routesReading(state: GameState, playerId: number): RoutesReading {
  const rows: DraftRouteRow[] = [];
  // The turn counts this sweep measures, keyed on the unordered pair, so the
  // post-reach pass below can ask "how far is that town from this one" without
  // a second search. See `RouteReadingRow.postReach` for the symmetry it leans
  // on and why it is cheap.
  const turnsBetween = new Map<string, number>();

  for (const from of state.cities) {
    if (from.ownerId !== playerId) continue;
    for (const to of state.cities) {
      if (to.id === from.id) continue;
      // The discovery clause (batch R3, see the docblock): a partner whose
      // centre hex is not on this seat's chart is no row at all — not offered,
      // not refused, not counted. A town of this seat's own is always on it,
      // and asking anyway is one array read rather than a special case.
      if (!isExploredBy(state, playerId, to.col, to.row)) continue;
      // **One gate, asked once, with its own survey in hand** (the performance
      // ruling of 2026-09-15, `docs/flags.md` item (fffff)). This row used to
      // buy the same answer three times over: `routeModesAvailable` for the
      // modes, `routeStartable` again for the refusal's *sentence*, and then a
      // third search of the land leg to count the hexes a cart would pave — of
      // which two were the identical A\*, and on a developed board that was
      // 43% of the whole reading. `explainRouteGates` is the gate handing back
      // what it already measured; nothing here decides a rule.
      const gates = explainRouteGates(state, playerId, from.id, to.id);
      const modes: RouteMode[] = [];
      for (const line of gates) if (line.refusal === null) modes.push(line.mode);
      const pays: RouteModeReading[] = [];
      const abroad = routeIsInternational(from, to);
      for (const mode of modes) {
        // The path the gate surveyed, so a line that reads what the route
        // passes (`routeWalk`) is in the preview. A kept survey: no new search.
        const via = routePreviewHexes(state, playerId, from, to, mode);
        const lines = explainRouteOwnerYieldBetween(state, from, to, mode, undefined, via);
        pays.push({ mode, abroad, lines, total: foldRouteYield(lines), ...(via === undefined ? {} : { via }) });
      }
      // **The leg the gate walked, and only for a pair the gate took.** The
      // land leg is what a cart paves and what the range was measured on, and
      // the sea leg is the fallback for a pair with no land at all — but both
      // are A*, and a pair the gate has already refused has no cart to measure.
      // That keeps the reading's cost proportional to the routes actually **on
      // offer** rather than to the square of the board, which matters most in
      // exactly the state a player is in most of the game: the gate refuses on
      // the slot clause *before* it searches, so on a board with every route
      // running this whole reading costs 1.6ms against the 318ms an
      // unconditional survey cost (measured, a played thirteen-town map, 72
      // pairs).
      //
      // The consequence is stated rather than hidden: an unavailable row
      // carries no `turns` and no `roadHexes`, and it does not contribute to
      // the post-reach pass. That is honest — a post's reach is about routes
      // this seat could run — and the row still carries the gate's own sentence,
      // which is what the Unavailable tab prints.
      const gate = (mode: RouteMode): RouteGateLine | undefined =>
        gates.find((line) => line.mode === mode);
      const offered = (mode: RouteMode): RouteGateLine | undefined => {
        const line = gate(mode);
        return line !== undefined && line.refusal === null ? line : undefined;
      };
      const land = offered('land');
      const walked = land ?? offered('sea');
      const turns = walked?.turns ?? null;
      const paved = land?.path ?? null;
      if (turns !== null) turnsBetween.set(pairKey(from.id, to.id), turns);
      // The surveys the gate already made, kept rather than dropped. No new
      // search: these are the same arrays `turns` and `roadHexes` were read off.
      const legs: RouteLeg[] = [];
      for (const mode of modes) {
        const line = offered(mode);
        if (line?.path && line.turns !== null) legs.push({ mode, path: line.path, turns: line.turns });
      }
      rows.push({
        from,
        to,
        modes,
        available: modes.length > 0,
        // The land mode's sentence: it is the one a player meets first, and a
        // pair with no land at all is told about the sea by it anyway (the gate
        // words its refusal after the mode it was asked about).
        refusal: modes.length > 0 ? null : (gate('land')?.refusal ?? null),
        pays,
        roadHexes: paved === null ? null : unpavedHexes(state, paved),
        turns,
        legs,
        postReach: [],
      });
    }
  }

  // **The post's reach, in one pass over what the sweep already measured.** A
  // route sets a trading post at *both* ends for ever (`startRouteAt`), so the
  // thing worth telling a player about a pair is which towns the partner's new
  // post pulls into range — the reason `rules.trade.postRangeTurns` exists at
  // all, and the fact the user's mock prints beside a card.
  const extra = RULES.trade.postRangeTurns;
  for (const row of rows) {
    if (row.to.tradingPost === true || extra <= 0) continue;
    const reached: number[] = [];
    for (const other of state.cities) {
      if (other.id === row.to.id || other.id === row.from.id) continue;
      const turns = turnsBetween.get(pairKey(row.to.id, other.id));
      if (turns === undefined) continue;
      // The land reading (`routeRange`'s own default), which is what the
      // approximation below already assumes: this loop is measuring reach off
      // turn counts it took for whichever mode the gate surveyed, and a seat
      // holding a card that lengthens its *sea* routes is quoted the shorter
      // figure here — the honest direction to be wrong in, since the reach a
      // post is promised is never more than the reach it buys.
      const range = routeRange(state, playerId, row.to, other);
      if (turns > range && turns <= range + extra) reached.push(other.id);
    }
    row.postReach = reached;
  }

  // The price and its lines from one ask, so the figure the sheet prints is the
  // fold of the ledger it hovers. `routePrice` is this fold.
  const priceLines = explainRoutePrice(state, playerId) ?? [];
  return {
    playerId,
    slots: routeSlots(state, playerId),
    used: usedRouteSlots(state, playerId),
    price: foldUnitCost(priceLines),
    priceLines,
    rows,
  };
}

/** The unordered pair, as a key. Ids, never objects — the map is read by lookup. */
function pairKey(a: number, b: number): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

/**
 * How many hexes of this leg carry no road yet — what a land cart would pave.
 *
 * The **first** cell is skipped: it is the origin's own gates, and a road is
 * worn by *arriving* somewhere (`layRoadUnder`, and the same reason
 * `applyStartRoute` writes the route after the arrival). Presence of `Tile.road`
 * is the whole question — the builder's seat on it is `explainEmpireGold`'s
 * business, not a cart's.
 */
function unpavedHexes(state: GameState, path: readonly { col: number; row: number }[]): number {
  let count = 0;
  for (let at = 1; at < path.length; at += 1) {
    const step = path[at]!;
    const tile = getTileAt(state.map, step.col, step.row);
    if (tile && tile.road === undefined) count += 1;
  }
  return count;
}

function empireReading(state: GameState, playerId: number): EmpireReading {
  const empire = readEmpirePercents(state, playerId);
  const towns: TownReading[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    towns.push(readCurrentTown(state, city));
  }
  // A `pays` rate card reads the empire's books (bot batch BP15). This reading is
  // at rest, so the books are `readEmpireRates`, folded off the town lists read
  // just above, and not a second fold of every town. The figure is the same: it
  // is `foldEmpireRates` with the very calls the fresh fold would make, kept.
  const lines = explainEmpireLines(state, playerId, empire, () => readEmpireRates(state, playerId));
  const totals = emptyCityYields();
  for (const town of towns) {
    for (const key of CITY_YIELD_KEYS) totals[key] += town.total[key];
  }
  const cityScience = totals.science;
  const banked = foldEmpireLines(lines);
  for (const key of CITY_YIELD_KEYS) totals[key] += banked[key];

  return {
    playerId,
    towns,
    cityScience,
    lines,
    stage: lines.filter((line) => line.origin === 'stage'),
    empire,
    totals,
  };
}

/** The wager screen redraws when a piece moves. Reuse standing totals until
 * the economy changes. The score uses the latest lifetime tally, which can
 * change within a phase. Age counters belong to the open age. */
export function readWagerMetric(state: GameState, playerId: number, metric: WagerMetric): number {
  if (metric === 'score' || metric === 'scienceCulture' || metric === 'faithGold' || metric === 'purchases' || metric === 'buildings') {
    return wagerMetricNow(state, playerId, metric);
  }
  return slateMemo(state, 'economy', 'wagerMetrics', `${playerId}:${metric}`, () => wagerMetricNow(state, playerId, metric));
}

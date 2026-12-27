/**
 * What a trade route *pays*, and the resolution of the pair it pays between.
 *
 * A **leaf on the city side**, and that is the whole reason the module exists
 * (2026-08-28). These readers used to live in `trade.ts`, which was the right
 * home for the *rule* and the wrong one for the *layering*: `trade.ts` asks
 * `cities.ts` what a town is and where the nearest one stands, and `cities.ts`
 * asked `trade.ts` back for the caravan lines `foldCity` folds — so the two
 * hubs imported each other and either could be the first module evaluated. That
 * is the cycle `roads.ts` narrowed and this file closes: nothing here imports
 * `cities.ts` or `trade.ts`, so the fold `collectYields` needs is on the far
 * side of nothing.
 *
 * Nothing about the rules changed in the move. Every figure is still read off
 * the two cities *as they stand* — an origin that finishes a library raises the
 * route next turn, and either end changing hands stops it paying at all — and
 * the totals are still the fold of `explainRouteYield` (rule 5), with no second
 * ledger to keep in step. The route still lives on the caravan carrying it
 * (`Unit.trade`); `trade.ts` still owns the verbs, the lifecycle and the slots,
 * and re-exports these names so a screen still has one import site for a route.
 *
 * The pair resolution (`routeCities`, `routeIsLive`) came with them because it
 * is what "this route still describes the board" *means*, and the yield readers
 * are its first callers. It has since moved **one file further down**
 * (`routes.ts`, batch E4b) and is re-exported from here by name: a card's scope
 * needs to ask whether a route ends in a town (`routeEndsHere`), the evaluator
 * that answers it is a file this one imports, and a leaf is where a question two
 * hubs ask has to live. Every caller still has one import site for a route.
 */

import { cityBlockaded } from './blockade';
import {
  type BuildingCategory,
  type BuildingId,
  isBuildingOfCategory,
} from './buildingData';
// Furs' Æra III coin a caravan, read through the one luxury evaluator. Like
// `statecraft.ts` beside it, this module reaches `cities.ts` only *through*
// another file and only inside a function — the leaf claim in the docblock above
// is about what this file imports directly, and it still holds for `cities.ts`
// and `trade.ts` themselves.
import { resourceRouteYields } from './resourceEffects';
import { RULES } from './rulesData';
import {
  type RouteMode,
  liveRouteCities,
  routeAge,
  routeCities,
  routeHexes,
  routeIsInternational,
  routeIsLive,
  routeMode,
} from './routes';
import { slateMemo } from './slate';
import type { City, GameState, Unit } from './state';
import { cardAmplifier, cardRouteShareLines, cardRouteYieldLines, routeStopLines } from './statecraft/evaluator';
// Expansionist batch E12: what a town holds, a card's grants included.
// Commerce batch T3: the card that makes a home route pay its origin a copy.
import { cardReturnLeg, townBuildings } from './statecraft/evaluator';
import { CITY_YIELD_KEYS, type ResourceId } from './resourceData';
import type { CardId } from './statecraftData';
import { trades, unitDef } from './unitData';

const TRADE = RULES.trade;
const ABROAD = RULES.trade.international;

/**
 * Which building categories pay a route in **food**, and which in **hammers**.
 *
 * The user's table, as two lists rather than as a switch: a caravan brings food
 * to a town from the places its partner *consumes* into (granaries, theatres,
 * libraries) and brings goods from the places its partner *makes* in (workshops,
 * barracks, markets). `faith` is deliberately in neither — a temple counts for
 * nothing on a trade route, which is the ruling exactly.
 *
 * Lists rather than tuning numbers because this is the shape of the rule and not
 * a figure anybody would retune; the figures (one point per building, one gold
 * per ten people) are in `data/rules.json` where figures belong.
 */
const FOOD_CATEGORIES: readonly BuildingCategory[] = ['food', 'culture', 'science'];
const PRODUCTION_CATEGORIES: readonly BuildingCategory[] = ['production', 'military', 'gold'];

// --- what a route is, when it is still one ----------------------------------

/**
 * The pair resolution, re-exported **by name** from the leaf that now owns it
 * (`routes.ts` — a star re-export comes out empty in a cycle). One import site
 * for a route, exactly as `trade.ts` re-exports these onward for the screens.
 */
export {
  type RouteCrossing,
  type RouteEnd,
  type RouteMode,
  ROUTE_MODES,
  countRoutesAt,
  liveRouteCities,
  routeAge,
  routeCities,
  routeHexes,
  routeIsInternational,
  routeIsLive,
  routeMode,
} from './routes';

// --- what a route pays ------------------------------------------------------

/**
 * One labelled line of what a route pays — its **destination**
 * (`explainRouteYieldBetween`) or, when it ends abroad, the empire that
 * **sent** it (`explainRouteSenderYieldBetween`).
 *
 * **All six voices since batch C8.** The line began with three; the
 * international ruling of 2026-09-03 added science and culture together, as one
 * decision; and faith stayed out with the stated reason *"nothing pays it"* —
 * an absence for want of a card, not a rule that a caravan may not carry faith.
 * The user's Commerce sheet asked for one (Pilgrim Markets, a road that passes a
 * shrine), so the voice joined the same way the last two did: a field of the
 * line, summed by `foldRouteYield` like any other and staged and banked by the
 * same code, with no second path anywhere.
 *
 * Every line that does not mention faith carries nought, so a route that passes
 * no shrine reads exactly as it always did.
 */
export interface RouteYieldLine {
  card?: CardId;
  resource?: ResourceId;
  /** What the interface prints: "Caravan from Uruk · 3 buildings". */
  source: string;
  food: number;
  production: number;
  gold: number;
  science: number;
  culture: number;
  faith: number;
}

/** A line with the rarely-used voices at zero — every domestic line's shape. */
function line(
  source: string,
  bag: {
    food?: number;
    production?: number;
    gold?: number;
    science?: number;
    culture?: number;
    faith?: number;
  },
): RouteYieldLine {
  return {
    source,
    food: bag.food ?? 0,
    production: bag.production ?? 0,
    gold: bag.gold ?? 0,
    science: bag.science ?? 0,
    culture: bag.culture ?? 0,
    faith: bag.faith ?? 0,
  };
}

/** How many of a city's buildings fall in one of these categories. */
function buildingsInCategories(
  buildings: readonly BuildingId[],
  categories: readonly BuildingCategory[],
): number {
  let count = 0;
  for (const id of buildings) {
    // A row of two kinds counts once for a list that names either kind.
    if (categories.some((kind) => isBuildingOfCategory(id, kind))) count += 1;
  }
  return count;
}

/**
 * What one caravan's route pays, as the ordered list its totals are the fold of
 * (rule 5).
 *
 * **The origin's buildings set the figure and the destination banks it** — the
 * user's reversal of 2026-08-27 (`docs/trade.md`'s Revisions), quoted there
 * verbatim: "it is best for routes from the capital to later settles, to feed
 * the later settles." Reading the *origin's* buildings is what makes that true —
 * a well-built capital sends its own goods outward rather than harvesting
 * whatever a raw young settle happens to have standing, and a route into that
 * settle is worth sending precisely because the settle itself pays nothing yet.
 *
 * Three lines, and each is the user's table read literally, now off the
 * **origin**:
 *
 *   · **+1🌾 per `buildingsPerFood` food, culture or science buildings**
 *     standing in the origin (2 since the 2026-09-03 nerf);
 *   · **+1⚙ per `buildingsPerProduction` production, military or gold
 *     buildings** there;
 *   · **+1💰 per `rules.trade.goldPerCombinedPop` people** across the two towns.
 *
 * Every figure is read off the cities *as they stand*, so an origin that
 * finishes a library raises the route the next turn — see the module docblock.
 * A route whose pair no longer describes the board pays nothing and answers an
 * empty list. A route has no term (batch TR2), so nothing else stops it paying.
 *
 * **A route ending abroad reads none of this** (2026-09-03): its destination
 * fold is one coin and its sender fold is a flat table, both one function down.
 *
 * Wonders count as buildings of their own category, which is what
 * `BuildingDef.category` being on *every* row buys: the Colossus is a gold
 * building to a caravan and a `wonder` to a production bonus, and both readings
 * are true at once.
 */
export function explainRouteYield(state: GameState, unit: Unit): RouteYieldLine[] {
  if (!routeIsLive(state, unit)) return [];
  const pair = routeCities(state, unit);
  if (!pair) return [];
  // **The mode is read off the piece's own route** (batch R1), never guessed:
  // a caravan carrying `sea` is paid the sea premium and one carrying nothing
  // is not, which is `routeMode`'s whole job one file down.
  return explainRouteYieldBetween(
    state,
    pair.from,
    pair.to,
    routeMode(unit.trade!),
    routeAge(state, unit.trade!),
  );
}

/**
 * What a route *would* pay between these two cities, as they stand — the same
 * fold `explainRouteYield` answers for a caravan already carrying one, with the
 * caravan subtracted out.
 *
 * Split out so the interface's send preview stops handing `explainRouteYield` a
 * *copy* of the trader wearing a fake `Unit.trade` — a route's figures are a
 * pure function of the two cities and never needed a piece at all, which this
 * makes literal: `explainRouteYield` is now this function once it has resolved
 * the pair, so there is exactly one implementation of the three lines and the
 * preview and the paying caravan cannot drift apart on what they promise.
 *
 * `state` was unused when this was split out — every figure read off `from`/`to`
 * alone — and stayed on the signature anyway, for the reason every `explain…`
 * function in this module takes it: *"the day a route's yield gains a card or a
 * wonder rider, that rider is read off the state and this is where it joins,
 * not a second function with the state parameter added back."* That day came
 * twice, and it joined here both times — the Merchant League's share, and now
 * furs' coin a caravan (`resourceRouteYields`).
 *
 * **A route ending abroad pays this town one coin and nothing else** (the
 * international ruling of 2026-09-03). None of the building rates is read: a
 * foreign library is not the sender's to harvest, and the host is not being
 * paid out of its own shelves either — it is being paid for the market. What
 * the *sender* takes is a fold of its own, `explainRouteSenderYieldBetween`,
 * because it lands in a different empire's books.
 *
 * **The mode is asked for since batch R1**, because a sea route pays
 * `rules.trade.seaYieldPercent` more (the user's ruling of 2026-09-09) and that
 * is a line of this list like any other. It is **optional and defaults to
 * land**, which is the mode that pays no premium: a caller that has not chosen
 * yet — a preview of a pair, a sweep pricing every pair in order to sort them —
 * is told the conservative figure rather than one it has not earned, and every
 * caller that *knows* the mode names it. `explainRouteYield` reads it off the
 * caravan's own route, so a route already running is never priced as anything
 * but what it is.
 */
export function explainRouteYieldBetween(
  state: GameState,
  from: City,
  to: City,
  mode: RouteMode = 'land',
  age?: number,
  via?: readonly number[],
): RouteYieldLine[] {
  // Printed on the *destination's* sheet ("Caravan from Uruk · 3 buildings"),
  // naming the origin — the town this figure was read off, not the town
  // reading it.
  return routeLinesBetween(state, from, to, mode, age, (note) => `Caravan from ${from.name} · ${note}`, via);
}

/**
 * `explainRouteYieldBetween`'s body, with the label handed in (Commerce batch
 * T3). The destination's fold names the origin ("Caravan from Uruk"), and The
 * Return Leg's copy at the origin names the destination ("Caravan to
 * Lagash"). The label is words only: every figure is the same either way, so
 * the copy and the route it copies cannot disagree.
 */
function routeLinesBetween(
  state: GameState,
  from: City,
  to: City,
  mode: RouteMode,
  age: number | undefined,
  label: (note: string) => string,
  via?: readonly number[],
): RouteYieldLine[] {
  const lines: RouteYieldLine[] = [];

  if (routeIsInternational(from, to)) {
    const host = Math.floor(ABROAD.hostGold);
    if (host !== 0) lines.push(line(label('a foreign market'), { gold: host }));
    // The host's coin is a fact about the market, not about the crossing, so
    // the sea premium is deliberately **not** taken of it: the ruling raises
    // what a sea route *pays the seat that sent it*, and that fold is
    // `explainRouteSenderYieldBetween`'s. A card paid the host a grant here
    // until batch DS4 (The Common Road's coin); no row does now.
    return blockaded(state, from, to, lines);
  }

  // A yield per SO-MANY buildings, floored — the 2026-09-03 nerf ("cut their
  // yields by ~half") turned the old one-per-building rule into a divisor knob
  // (`buildingsPerFood`/`buildingsPerProduction`, 2 as ruled). The line still
  // names the buildings counted, because that is the figure a player can check
  // against the origin's own sheet.
  //
  // The origin's buildings are what it holds (`townBuildings`, Expansionist
  // batch E12), so a building a card says the town holds is carried too.
  const shelf = townBuildings(state, from);
  const foodBuildings = buildingsInCategories(shelf, FOOD_CATEGORIES);
  const food = Math.floor(foodBuildings / Math.max(1, Math.floor(TRADE.buildingsPerFood)));
  if (food > 0) {
    lines.push(
      line(label(`${foodBuildings} ${foodBuildings === 1 ? 'building' : 'buildings'}`), { food }),
    );
  }

  const hammerBuildings = buildingsInCategories(shelf, PRODUCTION_CATEGORIES);
  const hammers = Math.floor(
    hammerBuildings / Math.max(1, Math.floor(TRADE.buildingsPerProduction)),
  );
  if (hammers > 0) {
    lines.push(
      line(label(`${hammerBuildings} ${hammerBuildings === 1 ? 'building' : 'buildings'}`), {
        production: hammers,
      }),
    );
  }

  const people = from.population + to.population;
  const per = Math.max(1, Math.floor(TRADE.goldPerCombinedPop));
  const gold = Math.floor(people / per);
  if (gold > 0) lines.push(line(label(`${people} people`), { gold }));

  // **The luxury's coin**, one line per paying kind and one kind per route —
  // furs' Æra III. Before the card's share on purpose: a percentage takes what
  // the flats have already reached, which is the order `explainEmpireGold` states
  // for the connections line ("the share is taken of the total the flat has
  // already reached"), and the alternative would have been the Merchant League
  // quietly declining to carry one of the goods in the cart.
  //
  // The **origin's** owner again, for `cardAmplifier`'s reason: a route belongs
  // to the seat that sent it, and a caravan into a rival's town is not enriched
  // by the rival's mines. Deliberately **domestic only** (2026-09-03): a
  // luxury's coin is a fact about what this empire's own caravans carry between
  // its own towns, and the international fold is the ruling's flat table with
  // nothing riding on it — the riders the ruling *did* name were flagged and not
  // built, and quietly adding one that was not named would be worse.
  for (const bag of resourceRouteYields(state, from.ownerId)) {
    lines.push({ ...line(label(bag.source), bag), resource: bag.resource });
  }

  // **What a card puts on the caravan itself** — Silk Roads' coin, the
  // Caravanserai's grain. *Before* `amplify`, and that ordering is the whole
  // grammar the user's marks revealed: put yields on a thing, then multiply the
  // thing. A line added after the share would be a line "double your trade route
  // yields" could not see.
  cardLines(state, from, to, lines, label, age, mode, undefined, via);
  stopLines(state, from, to, lines, label, via);
  return finishRouteLines(state, from, to, lines, label, mode, age);
}

/** Apply the same route modifiers to each payment before its recipient banks it. */
function finishRouteLines(
  state: GameState, from: City, to: City, lines: RouteYieldLine[],
  label: (note: string) => string, mode: RouteMode, age?: number,
): RouteYieldLine[] {
  if (lines.length === 0) return lines;
  shares(state, from, to, lines, label, age, mode);
  bySea(mode, lines, label);
  amplify(state, from, lines, label, mode);
  if (to.captured && from.ownerId === to.ownerId) {
    const law = cardReturnLeg(state, from.ownerId, 'doubleCapturedDestinationRoutes');
    if (law) lines.push({ ...line(label(law.source), foldRouteYield(lines)), card: law.card });
  }
  return blockaded(state, from, to, lines);
}

/**
 * **What the crossing is worth** — `rules.trade.seaYieldPercent` on a route run
 * by sea, and nothing at all on one run by land (the user's ruling of
 * 2026-09-09: *"sea routes should pay +50%"*).
 *
 * A line of the list rather than a multiplication of the totals, which is rule 5
 * for a caravan exactly as `amplify` is: the sheet says the goods came over the
 * water, and the Ledger, the Trade screen and the bot all see the same figure
 * because there is only the one.
 *
 * **Why the mode was worth nothing before.** `RouteMode` changed three things
 * and no number — which path is surveyed, whether a road is laid, and how
 * exposed the route is to a hull in a harbour mouth — and every one of the
 * three is *against* the sea: a land cart leaves a road behind that pays its
 * empire for ever, and a sea lane leaves nothing and can be shut by one
 * warship. So a sea route was strictly the worse choice wherever both were
 * legal, and the mode was only ever a choice on paper.
 *
 * Placed **after** the flats, the cards' lines and their shares, and **before**
 * the amplifier, which is this fold's stated grammar (put yields on a thing,
 * then multiply the thing): the premium takes the whole cart as the cards have
 * loaded it, and a law that doubles trade route yields then doubles the premium
 * with everything else it doubles. The blockade below still takes the lot back,
 * which is the honest reading of a shut harbour — the premium is *for* the
 * crossing, and there is no crossing.
 *
 * Exact rather than floored, `amplify`'s own bargain since batch X: half again
 * on a one-gold caravan is half a gold rather than nothing at all, and the
 * town's own fold floors once at the end where Entry XVII floors.
 */
function bySea(
  mode: RouteMode,
  lines: RouteYieldLine[],
  label: (note: string) => string,
): void {
  if (mode !== 'sea') return;
  const percent = TRADE.seaYieldPercent;
  if (percent === 0) return;
  const total = foldRouteYield(lines);
  const extra = {
    food: (total.food * percent) / 100,
    production: (total.production * percent) / 100,
    gold: (total.gold * percent) / 100,
    science: (total.science * percent) / 100,
    culture: (total.culture * percent) / 100,
    faith: (total.faith * percent) / 100,
  };
  if (extra.food === 0 && extra.production === 0 && extra.gold === 0) {
    if (extra.science === 0 && extra.culture === 0 && extra.faith === 0) return;
  }
  lines.push(line(label(`by sea ${percent > 0 ? '+' : ''}${percent}%`), extra));
}

/**
 * **The cards' own lines on the caravan** — the flats an Order or a building puts
 * on a route, read off the **origin's** empire (`cardRouteYieldLines`).
 *
 * One function over both folds, exactly as `amplify` is one over both, and for
 * its reason: a law that stopped applying the moment a caravan crossed a border
 * would be a law no card says. Which books the line lands in is the *caller's*
 * question — a domestic route's whole figure is banked by its destination, and a
 * route ending abroad carries this line in the sender's own fold — so an empire's
 * card never pays a foreign host.
 */
function cardLines(
  state: GameState,
  from: City,
  to: City,
  lines: RouteYieldLine[],
  label: (note: string) => string,
  age?: number,
  /**
   * Which way the road runs — handed down so a row that names a medium
   * (`CardPaysEffect.mode`, The Harbour Chain's coin by the mile) is asked about
   * the crossing this caravan actually makes. Both folds above hold it already,
   * for the sea premium.
   */
  mode?: RouteMode,
  payTo?: 'origin',
  /** A surveyed path for a route that does not run yet (`routeWalk`'s `via`). */
  via?: readonly number[],
): void {
  // **The one count this fold takes, and the one thing only this module can
  // answer**: the road's own length, hoisted before the walk and only when a row
  // asks for it. `routeHexes` is the one reading of how far apart two towns are
  // (see it for why it is the distance and not the walked path), and a game
  // whose cards say nothing about the miles measures none.
  let hexes = -1;
  for (const paid of cardRouteYieldLines(state, from, to, age, mode, payTo, via)) {
    let helpings = 1;
    let note = paid.source;
    if (paid.minHexes !== undefined) {
      if (hexes < 0) hexes = routeHexes(state, from, to);
      // The Paiza: a shorter route is not paid this line at all.
      if (hexes < paid.minHexes) continue;
    }
    if (paid.perHexes !== undefined) {
      if (hexes < 0) hexes = routeHexes(state, from, to);
      // `helpings`' own arithmetic one module over: floored, so a road two hexes
      // short of the next helping is paid for the ones it has walked.
      helpings = Math.floor(hexes / paid.perHexes);
      note = `${paid.source} · ${hexes} hex${hexes === 1 ? '' : 'es'}`;
      // A pair close enough to be under one helping carries the row and pays
      // nothing for it: the honest zero rather than an absent line.
      if (helpings === 0) continue;
    }
    lines.push({
      ...line(label(note), {
        food: paid.food * helpings,
        production: paid.production * helpings,
        gold: paid.gold * helpings,
        science: paid.science * helpings,
        culture: paid.culture * helpings,
        faith: paid.faith * helpings,
      }),
      card: paid.card,
    });
  }
}

/**
 * **The roadside works the route passes** (the Waystation, `paysRoutes`): one
 * line for each, carrying the yields of its hex (`routeStopLines`). Placed with
 * the cards' flat lines, so a share and the amplifier read it like any other.
 */
function stopLines(
  state: GameState,
  from: City,
  to: City,
  lines: RouteYieldLine[],
  label: (note: string) => string,
  via?: readonly number[],
): void {
  for (const stop of routeStopLines(state, from, to, via)) lines.push(line(label(stop.source), stop.bag));
}

/**
 * **A card's share of what the road already carries**, voice by voice — The Silk
 * Exchange's doubled beakers and songs (`CardRouteYieldEffect.share`).
 *
 * `amplify`'s narrow cousin, and the pair is deliberately two functions: that
 * one is the Merchant League's *whole caravan* raised by one figure, and this is
 * a row naming which voices it raises. A card that wanted the whole cart says
 * `effectAmplifier`; a card that wanted the beakers alone could not, and that is
 * the field's whole reason to exist.
 *
 * Placed **after** the flats and **before** the amplifier, which is the fold's
 * own grammar (put yields on a thing, then multiply the thing): a share reads
 * every flat line above it, its own row's included, and the amplifier then reads
 * the share like any other line. Every share is computed off the **same**
 * handed-in fold and floored **per row and per voice**, which is
 * `cardYieldConversions`' discipline one ledger over: two rows raising the songs
 * never read each other, so their order cannot change what either pays, and two
 * half-points buy two halves rather than rounding into a free one.
 *
 * Each row is its own labelled line (rule 5), so the sheet says which card
 * raised what; a row whose share comes to nothing at all is not printed.
 */
function shares(
  state: GameState,
  from: City,
  to: City,
  lines: RouteYieldLine[],
  label: (note: string) => string,
  age?: number,
  /** Which way the road runs. See `cardLines`' own parameter. */
  mode?: RouteMode,
): void {
  const rows = cardRouteShareLines(state, from, to, age, mode);
  if (rows.length === 0) return;
  // The fold **as it stands before any share spoke**, so two of them read the
  // same road and their order cannot change what either pays —
  // `cardYieldConversions`' rule, one ledger over.
  const base = foldRouteYield(lines);
  // **The road's own length**, measured only if a row asks — `cardLines`' hoist
  // one clause over, and the same reason it lives here rather than in the
  // evaluator: only something holding both ends can answer how far apart they
  // are (`CardPaysEffect.minHexes`, batch C3).
  let hexes = -1;
  for (const row of rows) {
    if (row.minHexes !== undefined) {
      if (hexes < 0) hexes = routeHexes(state, from, to);
      // A road short of the threshold carries the row and pays nothing for it.
      if (hexes < row.minHexes) continue;
    }
    const share = (voice: keyof typeof base): number =>
      row.yield === 'all' || row.yield === voice
        ? Math.floor((base[voice] * row.percent) / 100)
        : 0;
    const extra = {
      food: share('food'),
      production: share('production'),
      gold: share('gold'),
      science: share('science'),
      culture: share('culture'),
      faith: share('faith'),
    };
    if (
      extra.food === 0 &&
      extra.production === 0 &&
      extra.gold === 0 &&
      extra.science === 0 &&
      extra.culture === 0 &&
      extra.faith === 0
    ) {
      continue;
    }
    lines.push({ card: row.card, ...line(label(`${row.source} ${row.percent > 0 ? '+' : ''}${row.percent}%`), extra) });
  }
}

/**
 * **The card's share, as a line of its own** — the Merchant League's fifty
 * percent, and rule 5 for a caravan: the amplifier does not multiply the totals
 * afterwards, it adds what it is worth to the list the totals are the fold of,
 * so the sheet says where the extra food came from.
 *
 * The **origin's** owner is asked, because a route belongs to the seat that sent
 * it and the law that pays it is that seat's law — a caravan
 * into a rival's town is not enriched by the rival's charter. Percentages sum
 * before one multiplication and each voice is floored once, exactly as Entry
 * XVII sums within a stage.
 *
 * One function over both folds since the international ruling, and that is the
 * whole reason it left `explainRouteYieldBetween`: an amplifier that read the
 * domestic list and not the sender's would be a law that stopped applying the
 * moment a caravan crossed a border, which no card says.
 */
function amplify(
  state: GameState,
  from: City,
  lines: RouteYieldLine[],
  label: (note: string) => string,
  mode: RouteMode,
): void {
  const sources: { source: string; card?: CardId; percent: number }[] = [];
  const percent = cardAmplifier(state, from.ownerId, 'routeYields', undefined, mode, sources);
  if (percent === 0) return;
  const total = foldRouteYield(lines);
  // Exact since batch X: half again on a two-gold caravan is one gold, and half
  // again on a one-gold caravan is half a gold rather than nothing at all.
  const extra = {
    food: (total.food * percent) / 100,
    production: (total.production * percent) / 100,
    gold: (total.gold * percent) / 100,
    science: (total.science * percent) / 100,
    culture: (total.culture * percent) / 100,
    faith: (total.faith * percent) / 100,
  };
  if (extra.food === 0 && extra.production === 0 && extra.gold === 0) {
    if (extra.science === 0 && extra.culture === 0 && extra.faith === 0) return;
  }
  // The last card takes the remainder so the route still pays the combined percentage.
  const remaining = { ...extra };
  sources.forEach((source, index) => {
    const paid = { ...remaining };
    if (index < sources.length - 1) {
      for (const key of CITY_YIELD_KEYS) {
        paid[key] = total[key] * source.percent / 100;
        remaining[key] -= paid[key];
      }
    }
    const note = sources.length === 1 ? 'cards' : source.source;
    lines.push({ ...line(label(`${note} ${source.percent > 0 ? '+' : ''}${source.percent}%`), paid), card: source.card });
  });
}

/**
 * **The blockade, last, and it takes back everything above it.**
 *
 * A heavy hull in the mouth of either town's harbour stops the route paying —
 * the user's ruling with the naval line, and the heavy hull's whole reason to
 * be slow. Written as a **negative line** rather than an early return, which is
 * rule 5 doing the work it exists for: the sheet says *why* the caravan stopped
 * paying, on the row where the number went, instead of a total quietly becoming
 * zero and a player wondering what broke.
 *
 * Either end, because a blockade is about goods that cannot move: a hull off the
 * origin stops them leaving and one off the destination stops them arriving, and
 * there is no honest reading under which only one of those counts. It is applied
 * after the amplifier so it cancels the card's share too — a law that pays a
 * percentage of nothing pays nothing — and it is applied to the **sender's**
 * fold on the same argument: a blockaded port trades with nobody, at home or
 * abroad.
 *
 * `cityBlockaded` is the same reading `siegeField` marks the sea lane with
 * (`blockade.ts`, a leaf so this module can ask it without importing the fight),
 * so a port that is besieged from the water is a port whose caravans have
 * stopped.
 */
function blockaded(
  state: GameState,
  from: City,
  to: City,
  lines: RouteYieldLine[],
): RouteYieldLine[] {
  const cut = cityBlockaded(state, from) ? from : cityBlockaded(state, to) ? to : null;
  if (cut === null) return lines;
  // A blocked route pays nothing. Keep the gross breakdown for the route panel.
  for (const entry of lines) {
    delete entry.card;
    delete entry.resource;
  }
  const total = foldRouteYield(lines);
  const empty =
    total.food === 0 &&
    total.production === 0 &&
    total.gold === 0 &&
    total.science === 0 &&
    total.culture === 0 &&
    total.faith === 0;
  if (empty) return lines;
  lines.push(
    line(`Blockaded · ${cut.name}`, {
      food: -total.food,
      production: -total.production,
      gold: -total.gold,
      science: -total.science,
      culture: -total.culture,
      faith: -total.faith,
    }),
  );
  return lines;
}

/**
 * What a route ending **abroad** pays the empire that sent it, as the ordered
 * list its totals are the fold of (rule 5) — empty for a route between two of
 * one empire's own towns.
 *
 * The ruling of 2026-09-03, and the whole of it: a flat +🔬 +🎭 +💰, a further
 * coin per so-many people across the two markets, and **no building lines** —
 * the reason a foreign route is worth sending is the crossing itself, not the
 * partner's shelves.
 *
 * Two lines rather than four, because two are what a player can check: the flat
 * one is the ruling's own table and the coin names the population it counted.
 * The card amplifier rides both exactly as it rides a domestic route
 * (`amplify`), and a blockade at either end takes the lot back.
 *
 * It is the **sender's** list and therefore lands in the sender's books
 * (`collectYields`, `cities.ts`), which is the one thing about an international
 * route that is not like a domestic one: a domestic route's every voice is
 * banked by the destination.
 */
export function explainRouteSenderYieldBetween(
  state: GameState,
  from: City,
  to: City,
  mode: RouteMode = 'land',
  age?: number,
  via?: readonly number[],
): RouteYieldLine[] {
  if (!routeIsInternational(from, to)) return [];
  const lines: RouteYieldLine[] = [];
  // Named on the *sender's* sheet, so it names the town the caravan is walking
  // to — the mirror of the destination fold's "Caravan from Uruk".
  const label = (note: string): string => `Caravan to ${to.name} · ${note}`;

  const flat = {
    science: Math.floor(ABROAD.science),
    culture: Math.floor(ABROAD.culture),
    gold: Math.floor(ABROAD.gold),
  };
  if (flat.science !== 0 || flat.culture !== 0 || flat.gold !== 0) {
    lines.push(line(label('a foreign market'), flat));
  }

  const people = from.population + to.population;
  const per = Math.max(1, Math.floor(ABROAD.goldPerCombinedPop));
  const gold = Math.floor(people / per);
  if (gold > 0) lines.push(line(label(`${people} people`), { gold }));

  // The sender's own cards on its own caravan — see `cardLines`. It rides the
  // foreign fold exactly as the amplifier does, because the line belongs to the
  // seat that sent the goods and this is that seat's book.
  cardLines(state, from, to, lines, label, age, mode, undefined, via);
  stopLines(state, from, to, lines, label, via);
  return finishRouteLines(state, from, to, lines, label, mode, age);
}

/** Pay an origin-specific card line once, including on international routes. */
export function explainRouteOriginYieldBetween(
  state: GameState, from: City, to: City, mode: RouteMode = 'land', age?: number, via?: readonly number[],
): RouteYieldLine[] {
  const lines: RouteYieldLine[] = [];
  const label = (note: string): string => `Caravan to ${to.name} · ${note}`;
  cardLines(state, from, to, lines, label, age, mode, 'origin', via);
  return finishRouteLines(state, from, to, lines, label, mode, age);
}

/** Show all payments the sender receives when comparing routes. */
export function explainRouteOwnerYieldBetween(
  state: GameState, from: City, to: City, mode: RouteMode = 'land', age?: number, via?: readonly number[],
): RouteYieldLine[] {
  const abroad = routeIsInternational(from, to);
  const lines = abroad
    ? explainRouteSenderYieldBetween(state, from, to, mode, age, via)
    : explainRouteYieldBetween(state, from, to, mode, age, via);
  lines.push(...explainRouteHomeShareBetween(state, from, to, mode, age, via));
  return lines;
}

/**
 * What a route pays its **origin town** beside what it pays the far end: The
 * Return Leg's copy on a route inside the empire, and the origin's own card
 * lines either way.
 *
 * It is the tail `explainRouteOwnerYieldBetween` adds to the far end's list,
 * split out so the Caravans screen can print each end of a route on its own
 * ("Hanseong gets", "Gyeongju gets") from the same lines. Most routes pay the
 * origin nothing, and then the screen prints no line for it.
 */
export function explainRouteHomeShareBetween(
  state: GameState, from: City, to: City, mode: RouteMode = 'land', age?: number, via?: readonly number[],
): RouteYieldLine[] {
  const lines: RouteYieldLine[] = [];
  if (!routeIsInternational(from, to)) lines.push(...returnLegBetween(state, from, to, mode, age, undefined, via));
  lines.push(...explainRouteOriginYieldBetween(state, from, to, mode, age, via));
  return lines;
}

/** `explainRouteSenderYieldBetween` for a caravan already carrying the route. */
export function explainRouteSenderYield(state: GameState, unit: Unit): RouteYieldLine[] {
  if (!routeIsLive(state, unit)) return [];
  const pair = routeCities(state, unit);
  if (!pair) return [];
  return explainRouteSenderYieldBetween(
    state,
    pair.from,
    pair.to,
    routeMode(unit.trade!),
    routeAge(state, unit.trade!),
  );
}

/**
 * Every line this empire's **outbound foreign** routes pay it, in `state.units`
 * order — `cityRouteYields`' sibling one bank over.
 *
 * The sweep `collectYields` banks the sender's half out of. It is a per-empire
 * reading rather than a per-city one because that is where the yields land: a
 * route's science and culture belong to the seat's pools and its gold to the
 * seat's treasury, exactly as the empire-scale luxury lines beside it do. The
 * origin town is named in the line's own label, so nothing is lost by not
 * banking it there.
 */
export function senderRouteYields(state: GameState, playerId: number): RouteYieldLine[] {
  const lines: RouteYieldLine[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    if (unit.trade === undefined) continue;
    lines.push(...explainRouteSenderYield(state, unit));
  }
  return lines;
}

/** The fold of `explainRouteYield`, and the only sum of one. */
export function foldRouteYield(lines: readonly RouteYieldLine[]): {
  food: number;
  production: number;
  gold: number;
  science: number;
  culture: number;
  faith: number;
} {
  const total = { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
  for (const entry of lines) {
    total.food += entry.food;
    total.production += entry.production;
    total.gold += entry.gold;
    total.science += entry.science;
    total.culture += entry.culture;
    total.faith += entry.faith;
  }
  return total;
}

/**
 * One line of The Return Leg's copy: a route line, with the card that pays it.
 */
interface ReturnLegLine extends RouteYieldLine {
  card: CardId;
}

/**
 * **What this town's home routes pay it back** (Commerce batch T3, The Return
 * Leg; the triage's reading 16): a copy of everything each domestic route
 * leaving this town pays its destination, while the town's owner holds the
 * `homeRoutesPayOrigin` rule. Read at step 6 of `explainCity`, after the
 * routes arriving (`docs/yields.md`).
 *
 * The copy is the route's own list, line by line, as `explainRouteYield`
 * gives it to the destination: the base, every card line, every share, the
 * sea premium, the amplifier and the blockade. The same function makes both,
 * with a different label (`routeLinesBetween`), so the figures cannot drift.
 * Each line names the card first: "Order · The Return Leg · Caravan to
 * Lagash · 3 buildings".
 *
 * The copy is not a route line:
 *
 *   · it is not in `cityRouteYields`, so a card that reads or multiplies a
 *     route never sees it, and it never travels again;
 *   · it is staged with the town's other flats at step 12, as the routes
 *     arriving are.
 *
 * A route to another empire is not copied: its sender's half is already the
 * sender's (`explainRouteSenderYieldBetween`). A broken route pays its
 * destination nothing, so it copies nothing. `state.units` order.
 */
export function cityReturnLegYields(state: GameState, city: City): ReturnLegLine[] {
  const lines: ReturnLegLine[] = [];
  const law = cardReturnLeg(state, city.ownerId);
  if (law === null) return lines;
  for (const unit of state.units) {
    const route = unit.trade;
    if (route?.from !== city.id) continue;
    const pair = liveRouteCities(state, unit);
    if (pair === null || routeIsInternational(pair.from, pair.to)) continue;
    lines.push(...returnLegBetween(state, pair.from, pair.to, routeMode(route), routeAge(state, route), law));
  }
  return lines;
}

function returnLegBetween(
  state: GameState, from: City, to: City, mode: RouteMode, age?: number,
  law = cardReturnLeg(state, from.ownerId),
  via?: readonly number[],
): ReturnLegLine[] {
  if (!law) return [];
  const copy = routeLinesBetween(state, from, to, mode, age, note => `Caravan to ${to.name} · ${note}`, via);
  return copy.map(entry => ({ ...entry, source: `${law.source} · ${entry.source}`, card: law.card }));
}

/**
 * Every route line this city receives — one caravan's list after another, in
 * `state.units` order.
 *
 * A route pays its **destination** (`unit.trade.to`), so this is the filter on
 * `to` and not on `from` — a town receives the caravans sent *to* it, off
 * whatever their *origins* have built.
 *
 * The caravan's **owner is not asked** (the international ruling of
 * 2026-09-03), and that clause going is the whole of how a host is paid: a
 * foreign caravan is exactly a caravan whose owner is not this town's, and the
 * line it brings is the host's coin. `explainRouteYield` still refuses a route
 * the board has stopped agreeing with, so a hostile caravan's route pays nobody
 * the turn war is declared.
 *
 * Folded into `foldCity` exactly as `explainCardCityYields` and `cityResourceYields`
 * are, and **staged like any other flat** (Entry XVII): a route's food is a
 * per-turn yield, not a windfall, so it rides the city's percentages and the
 * empire's meters like the granary beside it. The gold rides with it and lands
 * in the treasury through the same `collectYields`, which is what "the gold joins
 * the empire's gold in the same pass" means with no second bank.
 */
export function cityRouteYields(state: GameState, city: City): RouteYieldLine[] {
  const lines: RouteYieldLine[] = [];
  for (const unit of caravansOnBoard(state)) {
    if (unit.trade?.to === city.id) lines.push(...explainRouteYield(state, unit));
    if (unit.trade?.from !== city.id) continue;
    const pair = liveRouteCities(state, unit);
    if (pair) lines.push(...explainRouteOriginYieldBetween(
      state, pair.from, pair.to, routeMode(unit.trade), routeAge(state, unit.trade),
    ));
  }
  return lines;
}

/**
 * Every piece that can carry a route, in `state.units` order, because each town asks
 * this for each reading and most pieces cannot.
 *
 * Remembered on the economy clock. It holds the pieces themselves, so a route and its
 * ends are read live. Only a piece appearing, leaving or changing its row can make the
 * list wrong, and `createUnit`, `removeUnit` and `upgradeUnits` all announce.
 */
function caravansOnBoard(state: GameState): readonly Unit[] {
  return slateMemo(state, 'economy', 'caravans', '', () =>
    state.units.filter((unit) => trades(unitDef(unit.type))),
  );
}

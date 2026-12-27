/**
 * The two empire meters: **happiness**, the vertical limiter, and **authority**,
 * the horizontal one.
 *
 * Design ledger, Entry I (the skeleton) and Entry XIV (the ratified v1). The
 * shape is deliberately the simplest one that could work: two global numbers,
 * each the fold of a signed list, each read by the interface and by the turn
 * pipeline through the same function.
 *
 * Nothing here is stored
 * ----------------------
 * Neither meter is a field on anything. Both are pure functions of the board —
 * who owns which cities, how big they are, which luxuries are dug up, how far
 * the tree has been walked — and a stored copy would be one more thing that can
 * disagree with the world it describes. That is the same argument
 * `explainTileYield` makes one grade smaller, and it is CLAUDE.md's rule 5: the
 * evaluator returns the *list*, the total is the fold of the list, and there is
 * no second implementation of the arithmetic anywhere.
 *
 * The one thing this module cannot derive is whether a city was taken by force,
 * because a captured town is indistinguishable from a founded one the turn
 * after — hence `City.captured`, the only state Milestone 10 added.
 *
 * A war loss costs no happiness. War weariness was removed by the user's ruling
 * of 2026-11-23 (`docs/flags.md`, "Eight simpler rules").
 *
 * Happiness = supply − demand
 * ---------------------------
 *   supply   the palace, plus a flat sum per *unique* improved luxury
 *   demand   per city, `demandPerPop · charged citizens` — linear, and the whole
 *            of what a town asks for. It carried a superlinear surcharge above a
 *            threshold (Entry I's second commitment, the tall tax) until
 *            2026-09-09, when the user removed crowding unhappiness altogether
 *            (`docs/flags.md` item (kkk)): what a town costs is now a figure a
 *            player can count off the board, and the vertical limiter is the
 *            citizens themselves against the happiness there is to feed them.
 *
 * Authority = capacity − used
 * ---------------------------
 *   capacity the palace, plus a grant per age *advance*, plus whatever the
 *            empire has *built* — one line per building type that declares an
 *            `authorityCapacity` (the monument's 1, today)
 *   used     the capital free, a founded city 3, a captured one 4 (Entry
 *            XIV.D.2). A coastal town costs the same as any founded town since
 *            batch TT1: the user said its discount was confusing and the player
 *            could not see it (`docs/flags.md` (iiiiiii)).
 *
 * Neither meter is ever a hard cap (Entry I's first commitment). Going under
 * zero is legal, priced, and reversible; End Turn never gates on it.
 *
 * The import cycle with `cities.ts`, and why it is safe
 * ----------------------------------------------------
 * This module asks `cities.ts` for facts about cities and territory — which city
 * is the capital, which stands on the coast, which luxuries the empire has dug
 * up — and `cities.ts` asks this module for the multipliers it must apply inside
 * `foldCity`. That is a genuine cycle and it is deliberate: the alternatives
 * were to duplicate the territory rules here (two implementations of "does this
 * empire control this resource", which is exactly what rule 5 forbids) or to
 * apply the multipliers somewhere other than the one evaluator every surface
 * reads, which would let a build estimate lie.
 *
 * It is safe because it is a *function-level* cycle only: neither module reads a
 * binding from the other while modules are being evaluated. Everything at the
 * top level here comes from `rules.json`, and the same is true over there.
 * Nothing in this file may grow a top-level call into `cities.ts`.
 */

import { BUILDING_IDS, type BuildingId, buildingDef, buildingPlural } from './buildingData';
import { buildingDemandRelief, buildingHappiness } from './buildingEffects';
import { improvementDef } from './improvementData';
import {
  type ResourceHolding,
  capitalCityOf,
  cityTile,
  controlledHoldings,
  lentCopyPercent,
  nextCityName,
} from './cities';
import type { Tile } from './map';
import { type ResourceRule, resourceDef } from './resourceData';
import {
  foldRulePercent,
  importedLuxuries,
  lentLuxuriesKept,
  resourceAuthority,
  resourceHappiness,
  resourceRulePercent,
  resourceTierBoost,
} from './resourceEffects';
import { type MeterStep, RULES } from './rulesData';
import { slateMemo } from './slate';
import type { CardId } from './statecraftData';
import {
  type CityCostRows,
  cardAmplifier,
  cardAmplifierFlat,
  cardAuthority,
  cardBuildingHappiness,
  cardCityCostRows,
  cardHappiness,
  cardMeterFlag,
  cardCitizenRelief,
  cardMeterRule,
  cardProspectCityCost,
  cardRuleIsScoped,
  cardRulePercent,
  cardTierBoost,
  foldCardRulePercent,
  townBuildings,
  townShelf,
} from './statecraft/evaluator';
import { type City, type GameState, playerById } from './state';
import { eraNumeral, highestAge } from './techData';

const METERS = RULES.meters;
const WAR = RULES.war;

// --- the breakdown ----------------------------------------------------------

/** Which side of a meter a line stands on. */
export type MeterPart = 'gain' | 'cost';

/**
 * One line of a meter's ledger: what it is, which side it is on, and what it is
 * worth **signed** — gains positive, costs negative, so the fold is a plain sum.
 *
 * `part` is carried rather than inferred from the sign because a line may be
 * worth nothing and still be worth *saying*: the capital costs zero authority,
 * and "Aldermarch (capital) free" is the single most useful line in that list.
 */
export interface MeterContribution {
  /** Display label. A city's name, a luxury's, "Palace", "Æra II". */
  source: string;
  part: MeterPart;
  value: number;
  /**
   * **The card that paid this line**, when one card paid all of it: a card's
   * own happiness or authority line, or its tier boost (batch UX8b, so a meter
   * can be split by source the way the Ledger splits a yield). Absent on every
   * line no card paid — the palace, a luxury, a town's demand.
   */
  card?: CardId;
  /**
   * What each card standing on a building paid of `value`, on a building's
   * line (Feast Days on a temple). The rest of `value` is the building's own.
   * Absent when no card stands on it. See `meterCardShares`.
   */
  cards?: readonly MeterCardShare[];
  /**
   * **The building that paid this line**, on a building's line: a town's
   * contentment from its shelves, or the writ a kind of building supplies. The
   * part of `value` the cards in `cards` did not pay is this building's own.
   * A handle for the score's sources in play (`explainInPlayMeters`,
   * `ledgerFold.ts`), which counts a wonder's line and not a temple's.
   */
  building?: BuildingId;
}

/** One card's part of a meter line. */
interface MeterCardShare {
  card: CardId;
  value: number;
}

/**
 * **What each card paid of one meter line**: the whole line for a line a card
 * paid (`card`), the cards' parts of a building's line (`cards`), and nothing
 * for a line no card paid. The one reading a per-source split of a meter takes,
 * so a caller never has to know which field a line uses.
 */
export function meterCardShares(entry: MeterContribution): readonly MeterCardShare[] {
  if (entry.card !== undefined) return [{ card: entry.card, value: entry.value }];
  return entry.cards ?? [];
}

/** The total: the fold of the list, and the only place a meter is summed. */
export function foldMeter(list: readonly MeterContribution[]): number {
  let total = 0;
  for (const entry of list) total += entry.value;
  return total;
}

/**
 * A meter read as three numbers: the two sides and the difference between them.
 *
 * The sides exist because authority is *shown* as `used / capacity` — one chip
 * saying how much of the writ is spent — and they are sub-folds of the same
 * list rather than a second computation. `cost` is reported as a positive
 * magnitude, which is how a player says it ("six of eight"), not how the list
 * stores it.
 */
export interface MeterStanding {
  entries: MeterContribution[];
  total: number;
  gain: number;
  cost: number;
}

export function meterStanding(entries: MeterContribution[]): MeterStanding {
  let gain = 0;
  let cost = 0;
  for (const entry of entries) {
    if (entry.part === 'gain') gain += entry.value;
    else cost -= entry.value;
  }
  return { entries, total: foldMeter(entries), gain, cost };
}

// --- happiness --------------------------------------------------------------

/**
 * What one city of this size demands: `demandPerPop` a citizen, and nothing
 * else.
 *
 * **Linear since 2026-09-09** (the user, `docs/flags.md` item (kkk): "lets
 * remove crowding unhappiness altogether"). The surcharge a town over a
 * threshold used to pay on top of its citizens is gone with its three rules, and
 * gone rather than zeroed: a shape the data can switch back on is a shape every
 * reader still has to reason about, and this one had been switched off and on
 * twice inside a fortnight. A town's appetite is now the one fact a player can
 * count on the board.
 */
export function happinessDemand(population: number): number {
  return METERS.happiness.demandPerPop * population;
}

/**
 * What this empire's luxuries multiply a rule by — one, plus their summed
 * percentage.
 *
 * Two of the three rules a `rulePercent` may name are scalings of an existing
 * base and both are read through this: sugar and honey take a tenth off what a
 * citizen demands, and furs take a tenth off a border tile (that one lands in
 * `cities.ts`, where border costs live). Summed and applied once, exactly as the
 * yield percentages are inside a stage, so two such luxuries read as −20% rather
 * than as 0.9 × 0.9. A rule has one stage and always will: there is nothing for a
 * second multiplication to be *about*.
 */
function ruleFactor(
  state: GameState,
  playerId: number,
  rule: ResourceRule,
  city?: City,
): number {
  // Both vocabularies, summed and applied once — additive inside the rule, the
  // reading Entry XVII settles for a stage and the only one under which a
  // luxury's −5% and a card's −15% read as −20% rather than as ×0.95×0.85.
  //
  // **The town is handed on where the caller holds one** (batch GP2, Omar Khayyam's
  // *"−15% happiness cost in cities with 10 or more citizens"*). A scope is a
  // question about a *city*, so `cardRulePercent` skips a scoped row for every
  // caller that passes none — which is what keeps the realm-wide reading
  // byte-identical to the one it always gave. The luxuries' half is an empire
  // fact and takes no town: sugar and honey are held by the realm.
  const percent =
    foldRulePercent(resourceRulePercent(state, playerId, rule)) +
    foldCardRulePercent(cardRulePercent(state, playerId, rule, city));
  return 1 + percent / 100;
}


/**
 * Happiness, as the ordered list it is the fold of.
 *
 * Supply first and demand after, because that is the order the sentence is read
 * in — what the empire has, then what it is being asked for. Cities are walked
 * in `state.cities` order, which is founding order, so the list a player reads
 * this turn is the list they read last turn with one more line on it.
 *
 * A town is **one cost line** — "Ur · 11 citizens −11" — and since 2026-09-09
 * that is the whole of what a town asks for. The second line a big town used to
 * carry beside it, the surcharge for being crowded, left the game with its rule
 * (`docs/flags.md` item (kkk)); what forgives part of the line is still written
 * beside it as a gain, never as a quieter cost.
 */
export function explainHappiness(state: GameState, playerId: number): MeterContribution[] {
  const rules = METERS.happiness;
  const list: MeterContribution[] = [];

  // The palace, and only if there is one. An empire with no cities has no
  // capital and no palace happiness — which is turn one, before the settler
  // stops walking.
  if (capitalCityOf(state, playerId) !== undefined) {
    list.push({ source: 'Palace', part: 'gain', value: rules.palace });
  }

  // Unique, and in the resource table's order: see `controlledHoldings`. The
  // line says *how* the empire holds it — "Gems · mine" against "Gems · city" —
  // because the two are worth the same and are lost in completely different
  // ways, and a player deciding whether to defend a hill or a town needs to know
  // which one is paying for their contentment.
  // The Grand Bazaar reaches *into* this figure rather than beside it — the one
  // `effectAmplifier` the vocabulary has, and the reason it is a hook at all: a
  // card that said "+2 happiness per luxury" would be a different card, because
  // it would not follow the luxury table when that table is retuned. Applied and
  // floored **per line**, so five luxuries at +50% pay five rounded points
  // rather than one rounded total.
  const luxuryBoost = cardAmplifier(state, playerId, 'luxuryHappiness');
  // **Ea-nāṣir's malice**, the amplifier's other dial: a *whole point* off what
  // each luxury counts for, which no percentage can say exactly. Applied before
  // the share and floored at nothing per line — a luxury never costs happiness —
  // for the reason the share is applied per line: five luxuries at one fewer are
  // five points, not one rounding of a total.
  const luxuryStep = cardAmplifierFlat(state, playerId, 'luxuryHappiness');
  for (const holding of controlledHoldings(state, playerId, 'luxury')) {
    const each = Math.max(0, rules.perUniqueLuxury + luxuryStep);
    list.push({
      source: `${resourceDef(holding.id).name} · ${viaWord(holding)}`,
      part: 'gain',
      value: Math.floor((each * (100 + luxuryBoost)) / 100),
    });
  }
  // **The luxuries a foreign post lends this empire**, at the share the rule
  // sets (The Capitulations, Commerce batch T5): the flat every luxury pays is one of the fourteen figures "every effect halved" reaches,
  // and it is the only one that is not read through `copiesFor` — it is the
  // meter's own line rather than the row's. Said here, immediately after the
  // seams and in the same two amplifiers, so there is one arithmetic for what a
  // luxury is worth in contentment and one place a step or a share is applied.
  //
  // Floored per line for the loop above's reason exactly: five loans at a share
  // of a point are five roundings, never one rounding of a total.
  for (const id of importedLuxuries(state, playerId)) {
    const each = Math.max(0, rules.perUniqueLuxury + luxuryStep);
    const value = Math.floor((each * (100 + luxuryBoost) * RULES.trade.importedLuxuryPercent) / 10000);
    if (value === 0) continue;
    list.push({ source: `${resourceDef(id).name} · on loan`, part: 'gain', value });
  }
  // **The kinds kept only through copies lent away** (Commerce batch T5, The
  // Commenda; the triage's reading 2): at the card's share, in the same two
  // amplifiers and floored per line, as a loan above is. A kind the empire
  // still controls is paid in full by the first loop and is not here.
  const kept = lentLuxuriesKept(state, playerId);
  if (kept.length > 0) {
    const share = lentCopyPercent(state, playerId);
    for (const id of kept) {
      const each = Math.max(0, rules.perUniqueLuxury + luxuryStep);
      const value = Math.floor((each * (100 + luxuryBoost) * share) / 10000);
      if (value === 0) continue;
      list.push({ source: `${resourceDef(id).name} · lent out`, part: 'gain', value });
    }
  }
  // A luxury whose signature is *more happiness* says so on a line of its own
  // rather than swelling the flat line above it — "Wine +4" is what a luxury is
  // worth and "Wine · vintage +2" is what this one is, and a player choosing
  // which seam to improve first needs to see the two apart. One evaluator reads
  // the vocabulary (`resourceEffects.ts`); this only folds what it returns.
  for (const line of resourceHappiness(state, playerId)) {
    list.push({ source: line.source, part: 'gain', value: line.amount });
  }
  // Amber does not pay happiness; it makes contentment *worth more*. Its line
  // is here so the ledger accounts for it, worth zero on the meter itself —
  // `MeterContribution` carries `part` precisely so a line can be worth nothing
  // and still be worth saying (see its docblock), and a player whose bonus
  // jumped five points is entitled to find the reason in this list.
  for (const line of resourceTierBoost(state, playerId).lines) {
    list.push({ source: `${line.source} · +${line.amount} points to the positive-happiness bonus`, part: 'gain', value: 0 });
  }
  // The empire's law, in the same two shapes the luxuries use: a card that pays
  // happiness is a line, and a card that makes contentment *worth more* is a
  // line worth zero that says so. One evaluator reads the card vocabulary
  // (`statecraft.ts`); this only folds what it returns.
  for (const line of cardHappiness(state, playerId)) {
    list.push({ source: line.source, part: 'gain', value: line.amount, card: line.card });
  }
  for (const line of cardTierBoost(state, playerId).lines) {
    const unit = line.proportional === true ? '%' : ' points';
    list.push({
      source: `${line.source} · +${line.amount}${unit} to the positive-happiness bonus`,
      part: 'gain',
      value: 0,
      card: line.card,
    });
  }
  // And the contentment the empire has *built*. Its own line for the reason
  // every other supply here has one — a player about to lose a town is entitled
  // to know what leaves with it — and folded through the one evaluator that
  // reads a building's non-yield fields (`buildingEffects.ts`), so nothing in
  // this meter has ever heard of a funeral games.
  // The card lines standing **on** those buildings ride in with them (batch B2,
  // Feast Days' temple half): resolved by the one evaluator, folded onto the row
  // they name, and skipped by `cardHappiness` above so nothing is counted twice.
  // Each town's buildings are what it holds (`townBuildings`, Expansionist
  // batch E12), so a building a card grants pays here as a built one does.
  for (const line of buildingHappiness(
    state,
    playerId,
    cardBuildingHappiness(state, playerId),
    (city) => townBuildings(state, city),
  )) {
    // The cards standing on the building ride along by part (`cards`), so the
    // line still names one thing in one place and a split can still say who paid.
    const cards = line.cards?.map((paid) => ({ card: paid.card, value: paid.amount }));
    list.push(
      cards === undefined
        ? { source: line.source, part: 'gain', value: line.amount, building: line.building }
        : { source: line.source, part: 'gain', value: line.amount, cards, building: line.building },
    );
  }

  // What a citizen costs, less whatever sugar and honey take off it. One demand
  // line to multiply since 2026-09-09, the crowding surcharge beside it having
  // left the game: "the happiness cost for population" and "what this town's
  // citizens ask for" are now the same sentence.
  /**
   * **The realm's factor, and the towns' own where the law names some of them**
   * (batch GP2, Omar Khayyam).
   *
   * A `rulePercent` on `happinessDemand` may carry a `CityScope` — *"−15% in
   * cities with ten or more citizens"* — and a scoped rate is a different number
   * in each town, so the factor cannot be hoisted once for an empire whose law
   * holds one. It still is for every empire whose law does not, which is almost
   * all of them: `cardRuleIsScoped` asks the question once and the sweep pays for
   * the shape only where the shape is in play. The unscoped reading is
   * byte-identical to the one this line always gave, since `cardRulePercent`
   * skips a scoped row for a caller holding no town.
   */
  const scopedDemand = cardRuleIsScoped(state, playerId, 'happinessDemand');
  const realmDemand = ruleFactor(state, playerId, 'happinessDemand');
  // One tile scan serves every city and player until ownership or its improvements change.
  const happyWorks = slateMemo(state, 'ground', 'improvementHappiness', 'cities', () => {
    const byCity = new Map<number, { name: string; amount: number }[]>();
    for (let i = 0; i < state.map.tiles.length; i++) {
      const id = state.map.tiles[i]!.improvement;
      if (!id) continue;
      const work = improvementDef(id);
      const cityId = state.tileOwner[i];
      if (!work.happiness || cityId == null) continue;
      const lines = byCity.get(cityId) ?? [];
      lines.push({ name: work.name, amount: work.happiness });
      byCity.set(cityId, lines);
    }
    return byCity;
  });
  // The Scattered Hearths' waiver: the first citizens of every town are simply
  // not counted. Applied to *who is charged* rather than to what each one asks
  // for — a discount on the rate is Toleration Edicts and is already `demand`
  // above — and read outside the factor for that reason.
  const free = Math.max(0, cardMeterRule(state, playerId, 'freeCitizens', 0));
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    for (const work of happyWorks.get(city.id) ?? []) {
      list.push({ source: `${city.name} · ${work.name}`, part: 'gain', value: work.amount });
    }
    const demand = scopedDemand
      ? ruleFactor(state, playerId, 'happinessDemand', city)
      : realmDemand;
    const charged = Math.max(0, city.population - free);
    // The one cost line a town writes, and the figure both reliefs below are a
    // share **of** — each of them a gain against the whole of it, never a
    // smaller number printed here.
    const citizens = rules.demandPerPop * charged * demand;
    list.push({
      // The label says *how many are being charged* when that is not everybody,
      // because a line reading "Ur · 5 citizens" beside a cost for two is a
      // ledger a player cannot check.
      source:
        charged === city.population
          ? `${city.name} · ${city.population} citizens`
          : `${city.name} · ${charged} of ${city.population} citizens`,
      part: 'cost',
      value: -citizens,
    });
    /**
     * **The justices sit** (the charters, 2026-09-04): a building may forgive a
     * share of what its own town's citizens demand.
     *
     * Written as a **gain line** against the full citizen cost, which is the
     * puppet's discipline four lines down and hard rule 5: a player charged less
     * is entitled to see the discount and which town it came from, and a
     * quieter cost line above would have printed a smaller number with nothing
     * to point at. It relieves the *citizens* alone — the cost of governing is
     * the price of holding a town at all, and a court that discounted that
     * would be discounting the wrong thing.
     *
     * It forgave the town's *crowding* until the crowding term left the game
     * (2026-09-09, `docs/flags.md` item (kkk)). The line is the same line and
     * the fold is the same fold, one cost line over; a share of everything a
     * town's citizens ask for is deliberately worth more than a share of a
     * surcharge only a big town paid, since happiness is the court's reason to
     * exist.
     *
     * Through the one evaluator that reads a building's non-yield fields, so
     * this meter has still never heard of an assize court.
     */
    const relief = (citizens * buildingDemandRelief(townShelf(state, city))) / 100;
    if (relief > 0) {
      list.push({ source: `${city.name} · the justices sit`, part: 'gain', value: relief });
    }
    /**
     * **A puppet's citizens ask for less** (`rules.war.puppetHappinessPercent`,
     * Civ V's rule).
     *
     * Written as a **gain line** against the full demand rather than as a
     * quieter cost line, and that is hard rule 5 rather than a stylistic
     * choice: a player who is being charged less is entitled to see the
     * discount and to find out which town it came from. The alternative — two
     * cost lines priced off a different factor — would print a smaller number
     * with no explanation anywhere for why it was smaller.
     *
     * It relieves the **citizens**, which since 2026-09-09 is the whole of what
     * the town's own population asks for (it relieved the crowding beside them
     * while there was a crowding line to relieve); the cost of governing is
     * untouched, for the same reason the demand factor does not touch it — that
     * is the price of holding one more town at all, and a puppet is still a town
     * you hold.
     *
     * **Off the full citizen line, not off what the court left of it** — which
     * is the arithmetic this pair has always had: both reliefs were gains
     * against the whole of the cost line each named, and a puppet with a court
     * banked both shares of the same figure rather than one of the other's
     * remainder. Two independent gains read the way the ledger prints them, and
     * the alternative (a share of a remainder) would make one line's value
     * depend on the order the other happened to be pushed in.
     */
    let relieved = relief > 0 ? relief : 0;
    if (city.puppet === true) {
      const share = Math.max(0, Math.min(100, WAR.puppetHappinessPercent)) / 100;
      const relief = citizens * (1 - share);
      if (relief > 0) {
        list.push({ source: `${city.name} · puppet`, part: 'gain', value: relief });
        relieved += relief;
      }
    }
    /**
     * **A card forgives a share of what the citizens cost** (`citizenRelief`,
     * the Expansionist build of 2026-12-18: The Vici, Bread and Circuses). A
     * gain line for each row against the town's citizen line, as the two
     * reliefs above are. A row with `above` reaches only the charged citizens
     * past that many. All the reliefs together never pass the citizen line, so
     * a town is never paid for its citizens.
     */
    for (const row of cardCitizenRelief(state, city)) {
      const reached = Math.max(0, city.population - Math.max(free, row.above));
      const share = (rules.demandPerPop * reached * demand * row.percent) / 100;
      const value = Math.min(share, Math.max(0, citizens - relieved));
      if (value <= 0) continue;
      list.push({ source: `${city.name} · ${row.source}`, part: 'gain', value });
      relieved += value;
    }
  }

  return list;
}

/**
 * "mine", "city", "academy" — how a holding reads on a ledger line.
 *
 * Asked of the **holding** rather than of the resource table, since the works
 * opened seams (2026-08-27): iron wants a mine and may be held by an academy, so
 * a word derived from `improvementForResource` would name the improvement the
 * player did not build. The holding already carries which one opened it
 * (`ResourceHolding.improvement`); this only lowercases it.
 */
function viaWord(holding: ResourceHolding): string {
  // A seam another empire lent says so, and it is the one word on this line
  // that names a *relationship* rather than a thing standing on a hill —
  // which is exactly what a player about to let a bargain lapse needs to read.
  if (holding.via === 'lent') return 'lent';
  // Held as the patron of an independent town (Jingdezhen's porcelain).
  if (holding.via === 'patron') return 'patron';
  if (holding.via === 'city' || holding.improvement === null) return 'city';
  return improvementDef(holding.improvement).name.toLowerCase();
}

/** The empire's happiness. The fold of `explainHappiness`, and nothing else. */
export function happinessOf(state: GameState, playerId: number): number {
  return foldMeter(explainHappiness(state, playerId));
}

// --- authority --------------------------------------------------------------

/**
 * How many age *advances* this player has made: one per age past the one every
 * game opens in.
 *
 * `highestAge` (`techData.ts`) is the single age derivation and this is the only
 * thing that counts off it. Entry I prices the *advance* — "palace 4 · age
 * advance +2" — so an empire still in the Ancient age has advanced nothing and
 * holds a bare palace's writ, which is what makes the fourth city the first one
 * that binds.
 */
export function agesAdvanced(state: GameState, playerId: number): number {
  const player = playerById(state, playerId);
  if (!player) return 0;
  return Math.max(0, highestAge(player.techsResearched) - 1);
}

/**
 * A city that does not exist yet, priced as if it did.
 *
 * Entry VIII's pre-decision delta: the settler's sheet quotes "Authority 8/10 →
 * 10/10" *before* the city is founded, and it does it by asking this same
 * evaluator with the site attached rather than by adding two somewhere in the
 * interface. A projection computed by a second implementation is a projection
 * that can lie.
 */
interface AuthorityProspect {
  /** Where the city would stand. */
  site: Tile;
}

/** What one city costs its owner, and why. Shared by real and prospective ones. */
function cityAuthorityCost(
  name: string,
  captured: boolean,
  capital: boolean,
  /**
   * The town is a **puppet** — taken and not yet annexed (`City.puppet`).
   *
   * Read strictly *before* `captured`, which is the same precedence rule the
   * rest of this ladder keeps: a puppet is a seizure the captor has not
   * digested, so it is priced as a puppet and not as a conquest. Every puppet
   * is captured, so the two arms can never both be the answer.
   */
  puppet = false,
  /**
   * What a captured and a **hill** city cost *this empire*, after whatever its
   * Statecraft rewrote (`meterRule`). Passed in rather than looked up, because
   * this function is deliberately free of the state — it prices a
   * *prospective* city too, and both callers know the empire.
   */
  costs: CityCosts = {
    captured: METERS.authority.capturedCity,
    hills: METERS.authority.foundedCity,
    puppet: Math.max(0, METERS.authority.capturedCity - RULES.war.puppetAuthorityRelief),
  },
  /** The town's own hex is hills. Hill Forts' half of the ground. */
  hills = false,
): MeterContribution {
  const rules = METERS.authority;
  // A **puppet** first, and then captured: that is the precedence rule. The
  // puppet's own relief is for not having digested the thing you took
  // (Entry XIV.D.2).
  if (puppet) {
    return { source: `${name} · puppet`, part: 'cost', value: -costs.puppet };
  }
  if (captured) {
    return { source: `${name} · captured`, part: 'cost', value: -costs.captured };
  }
  if (capital) return { source: `${name} · capital`, part: 'cost', value: -rules.capital };
  if (hills) {
    return { source: `${name} · on hills`, part: 'cost', value: -costs.hills };
  }
  return { source: name, part: 'cost', value: -rules.foundedCity };
}

/**
 * Every line the empire's *buildings* add to its writ, one per building type, in
 * `BUILDING_IDS` order.
 *
 * Data-driven and grouped, and both halves matter. There is no monument case
 * anywhere in this module: a building supplies capacity iff its row declares an
 * `authorityCapacity`, so the second such building is a line in `buildings.json`
 * and nothing else. And the line counts a *type* rather than naming each town —
 * "Monuments ×3 +3" is what a player wants to know about their monuments, while
 * three lines saying "Ur · monument +1" would bury the four lines below them
 * that say where the writ is actually going.
 *
 * A type nobody has built is not in the list. A capacity of zero is not a gain,
 * and the empty rows would be a list of everything the player has not done.
 */
function buildingCapacity(state: GameState, playerId: number): MeterContribution[] {
  const list: MeterContribution[] = [];
  for (const id of BUILDING_IDS) {
    const capacity = buildingDef(id).authorityCapacity;
    if (capacity === undefined || capacity === 0) continue;
    let count = 0;
    for (const city of state.cities) {
      if (city.ownerId !== playerId) continue;
      // What the town holds (`townBuildings`, Expansionist batch E12).
      if (townBuildings(state, city).includes(id)) count += 1;
    }
    if (count === 0) continue;
    const name = buildingDef(id).name;
    list.push({
      source: count === 1 ? name : `${buildingPlural(name, count)} ×${count}`,
      part: 'gain',
      value: capacity * count,
      building: id,
    });
  }
  return list;
}

/**
 * Authority, as the ordered list it is the fold of: capacity first — the palace,
 * the ages, then what the empire has built — and then every city that spends it.
 *
 * `prospect` prices a city that has not been founded yet — see
 * `AuthorityProspect`. It is appended last, exactly where a new city would land
 * in `state.cities`, and it takes the capital's free ride when the player has no
 * cities at all, because the first city a player founds *is* their capital.
 */
export function explainAuthority(
  state: GameState,
  playerId: number,
  prospect?: AuthorityProspect,
): MeterContribution[] {
  const rules = METERS.authority;
  const list: MeterContribution[] = [];
  const capital = capitalCityOf(state, playerId);

  if (capital !== undefined) {
    list.push({ source: 'Palace', part: 'gain', value: rules.palaceCapacity });
  }
  // One line per advance rather than one line worth the lot: "Æra II +2" is the
  // gift the turn splash announced, and a player should be able to find it again.
  for (let age = 2; age <= agesAdvanced(state, playerId) + 1; age++) {
    list.push({ source: `Æra ${eraNumeral(age)}`, part: 'gain', value: rules.perAge });
  }
  // The writ an empire has *built*, after the writ it was born with and before
  // anything spends it: gains together, in the order they were earned.
  list.push(...buildingCapacity(state, playerId));
  // And the writ it has *dug up*. A luxury that supplies authority is capacity
  // like any other and reads as its own line, never as a discount on what a city
  // costs — see `resourceAuthority`.
  for (const line of resourceAuthority(state, playerId)) {
    list.push({ source: line.source, part: 'gain', value: line.amount });
  }
  // And the writ it has *legislated*. Capacity like any other and its own line,
  // never a discount on what a city costs — a card that wants cities cheaper
  // says so with a `meterRule` instead (Hegemony, Client Kings), which is what
  // keeps the two halves of this meter meaning what they meant.
  for (const line of cardAuthority(state, playerId)) {
    list.push({ source: line.source, part: 'gain', value: line.amount, card: line.card });
  }

  // What a seized and a hill town cost this empire, asked once for the sweep.
  const costs = cityCosts(state, playerId);
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    const line = cityAuthorityCost(
      city.name,
      city.captured,
      city.id === capital?.id,
      city.puppet === true,
      costs,
      cityTile(state.map, city).hills,
    );
    // **And what this empire's law says about *this* town** (`meterRule`
    // `cityCost`, D2b). The ladder above prices a kind of *ground* and its arms
    // are exclusive; a card that reprices the towns keeping two culture houses
    // could not have been a fourth arm without deciding where in that precedence
    // it sat, so it lands here, on whatever the ladder priced.
    //
    // **The floor is two-sided**, and both halves are load-bearing. A discount
    // never takes a town below one, which is every such card's own printed words
    // ("minimum one"); and it never *charges* a town that was already free,
    // which is what keeps it a discount — a capital costs nothing and a relieved
    // puppet may too, and a naïve floor at one would have made a gift raise
    // their price. Written as `max(min(cost, 1), cost + delta)`, which is those
    // two sentences and nothing else.
    //
    // **A set price replaces all of it** (Dominion batch D4): The Proconsuls'
    // garrisoned conquests and The Universal Monarchy's captured towns cost
    // no authority. Otherwise a percentage scales the ladder's price first
    // (The Universal Monarchy's founded towns cost twice as much), floored
    // once, and the deltas apply to the result with the two-sided floor. A
    // discount that prints no minimum (batch DT19c, The Highland Clans) comes
    // first and may reach nothing.
    line.value = withCityCostRows(line.value, cardCityCostRows(state, city));
    list.push(line);
  }

  if (prospect) list.push(prospectAuthorityCost(state, playerId, prospect.site));

  return list;
}

/**
 * **One town's line after the `cityCost` rows that reach it.** The meter's sweep
 * and the founding preview both come here (batch DT1), so the two cannot apply
 * the rows differently. `value` is the line as the ladder priced it: a cost, so
 * negative or nought. The comment in `explainAuthority` gives the order.
 */
function withCityCostRows(value: number, rows: CityCostRows): number {
  if (rows.value !== null) return rows.value > 0 ? -rows.value : 0;
  let priced = value;
  if (rows.percent !== 0) {
    const scaled = Math.floor((-priced * (100 + rows.percent)) / 100);
    priced = scaled > 0 ? -scaled : 0;
  }
  // Before the other deltas, so a row that prints "minimum one" still takes no town
  // below one by its own discount. `+ 0` keeps a free town at 0 and not -0.
  if (rows.discount !== 0) priced = -Math.max(0, -priced + rows.discount) + 0;
  if (rows.delta !== 0) {
    const cost = -priced;
    priced = -Math.max(Math.min(cost, 1), cost + rows.delta);
  }
  return priced;
}

/**
 * What a *seized* and a *hill* town cost this empire, after whatever its
 * Statecraft rewrote (`meterRule`).
 *
 * Hegemony and Client Kings each *shift* the captured price by a point, and
 * `cardMeterRule` composes the shapes. Hoisted into a function of its own
 * because two readings ask it — the meter's sweep over the empire's towns, and
 * the preview of a town that does not exist yet (`prospectAuthorityCost`) — and
 * a preview with a second copy of these calls is a preview that can disagree
 * with the meter it is previewing.
 *
 * **Floored at one, and only here.** The 2026-08-28 ruling turned both
 * captured-city cards from a set into a delta, and two deltas plus an upgrade
 * level can reach past zero — a conquest that cost *nothing* would make the
 * whole meter free to a warlord who drafted twice, which is the one thing
 * Entry XIV.D.2 prices. The floor sits on this reading rather than inside
 * `cardMeterRule` because the fold is generic and its other tenants have honest
 * zeroes.
 */
function cityCosts(state: GameState, playerId: number): CityCosts {
  const rules = METERS.authority;
  return {
    captured: Math.max(
      1,
      cardMeterRule(state, playerId, 'capturedCityCost', rules.capturedCity),
    ),
    // **Off the ordinary founded price**, because that is what the card shifts:
    // Hill Forts prints "cities on hills cost 1 fewer authority", and one fewer
    // than what a town costs anywhere else is the only reading of it. Floored at
    // zero rather than at one — a hill town that costs nothing is a card doing
    // its job, and the floor is only here because a delta plus an upgrade level
    // can otherwise turn a cost into a gain.
    hills: Math.max(0, cardMeterRule(state, playerId, 'hillCityCost', rules.foundedCity)),
    /**
     * **A puppet is the captured price, relieved** (`rules.war
     * .puppetAuthorityRelief`) — a relief off whatever a conquest costs this
     * empire *after* its own cards, never a price of its own. So Hegemony makes
     * puppets cheaper in the same breath it makes annexations cheaper, and the
     * *difference* between the two — which is the whole of the decision a captor
     * is being offered — stays the one number the rule book names.
     *
     * Floored at nothing rather than at one, unlike the captured price above:
     * the floor there exists because two card deltas plus an upgrade could turn
     * a cost into a gain, and this reading inherits that floor already. A puppet
     * that costs a conqueror nothing at all is the relief doing its job.
     */
    puppet: Math.max(
      0,
      Math.max(1, cardMeterRule(state, playerId, 'capturedCityCost', rules.capturedCity)) -
        RULES.war.puppetAuthorityRelief,
    ),
  };
}

/** What each kind of ground costs this empire in writ. See `cityCosts`. */
interface CityCosts {
  captured: number;
  hills: number;
  /** What a seized town that has not been annexed costs. See `cityCosts`. */
  puppet: number;
}

/**
 * The one authority line a city founded on this hex would add, priced exactly
 * where a new city would land in `state.cities`.
 *
 * The **only** implementation of "what would that town cost the writ", read by
 * both surfaces that ask: the settler sheet's projection, through
 * `explainAuthority`'s `prospect`, and the hover readout's founding preview,
 * through `explainFoundingCost`. It takes the capital's free ride when the
 * player has no cities at all, because the first city a player founds *is* their
 * capital.
 */
function prospectAuthorityCost(
  state: GameState,
  playerId: number,
  site: Tile,
): MeterContribution {
  const line = cityAuthorityCost(
    nextCityName(state, playerId),
    false,
    capitalCityOf(state, playerId) === undefined,
    // A city nobody has founded yet is nobody's puppet.
    false,
    cityCosts(state, playerId),
    site.hills,
  );
  // The `cityCost` rows a town not yet founded can answer (batch DT1, The
  // Universal Monarchy doubling it). See `cardProspectCityCost`.
  line.value = withCityCostRows(line.value, cardProspectCityCost(state, playerId, site));
  return line;
}

/** A founding preview's line, and which meter it lands on. */
export interface FoundingCost extends MeterContribution {
  meter: 'authority' | 'happiness';
}

/**
 * What founding a city on this hex would cost, on both meters, as the labelled
 * list the interface's one-line preview is the fold of (CLAUDE.md rule 5).
 *
 * Every line is priced by the same readings the meters themselves use, and that
 * is the whole point of the function existing: the authority half is
 * `prospectAuthorityCost` — literally the line `explainAuthority` would append
 * for this site, `meterRule` cards and all — and the happiness half asks
 * `ruleFactor` and `cardMeterRule` exactly as `explainHappiness`'s demand loop
 * does. A preview that added two somewhere in the interface is a preview that
 * can lie, and this one gets a hill town's discount and the Manifest of the
 * Steppe's surcharge right without knowing either card's name.
 *
 * Two things are deliberately **not** in the list (there were three until
 * 2026-09-09, when the crowding surcharge a founding never carried anyway left
 * the game with its rules — `docs/flags.md` item (kkk)):
 *
 *   the palace    a first city hands its founder a palace, on both meters. That
 *                 is a fact about founding *at all*, identical on every hex, and
 *                 this list exists to be compared between hexes — a constant on
 *                 both sides of the comparison is noise. The capital's free ride
 *                 *is* here, because that one is a fact about the price.
 *   the borders   what the town would work, and what its bounds would cost, are
 *                 the settler lens's radius preview and a different question.
 *
 * Signed like every `MeterContribution`: costs negative, so a fold is a plain
 * sum and the interface prints `foldMeter` of each half.
 */
export function explainFoundingCost(
  state: GameState,
  playerId: number,
  site: Tile,
): FoundingCost[] {
  const rules = METERS.happiness;
  const list: FoundingCost[] = [];

  list.push({ meter: 'authority', ...prospectAuthorityCost(state, playerId, site) });

  // The happiness half: what the one citizen a town is founded with asks for,
  // through the same readers the meter uses, so a card that discounts a citizen
  // lands here the way it lands on the meter. One line since 2026-09-09 — the
  // crowding a size would have carried is not a rule any more.
  const name = nextCityName(state, playerId);
  const demand = ruleFactor(state, playerId, 'happinessDemand');
  list.push({
    meter: 'happiness',
    source: `${name} · 1 citizen`,
    part: 'cost',
    value: -rules.demandPerPop * demand,
  });
  return list;
}

/** One meter's half of a founding preview, in the shape a fold takes. */
export function foundingCostLines(
  lines: readonly FoundingCost[],
  meter: 'authority' | 'happiness',
): FoundingCost[] {
  return lines.filter((line) => line.meter === meter);
}

/** The empire's authority. The fold of `explainAuthority`, and nothing else. */
export function authorityOf(
  state: GameState,
  playerId: number,
  prospect?: AuthorityProspect,
): number {
  return foldMeter(explainAuthority(state, playerId, prospect));
}

// --- what the meters do -----------------------------------------------------

/**
 * The rung of a ladder a value stands on, as a signed whole percent.
 *
 * The deepest rung that admits it, so a table's order does not matter and a
 * value at +12 takes the +20% rung rather than the +10% one it also satisfies.
 * "Deepest" is by magnitude, which is the same reading on both sides of zero.
 *
 * `clamp` is a magnitude cap applied afterwards, so extending the table cannot
 * accidentally hand out a bonus the design has not signed off on.
 */
export function stepPercent(
  steps: readonly MeterStep[],
  value: number,
  clamp = Infinity,
): number {
  let percent = 0;
  for (const step of steps) {
    const applies =
      (step.whenAtOrAbove !== undefined && value >= step.whenAtOrAbove) ||
      (step.whenAtOrBelow !== undefined && value <= step.whenAtOrBelow) ||
      (step.whenBelow !== undefined && value < step.whenBelow);
    if (!applies) continue;
    if (Math.abs(step.percent) > Math.abs(percent)) percent = step.percent;
  }
  return Math.sign(percent) * Math.min(Math.abs(percent), clamp);
}

/**
 * The bonus tier a meter total earns: +5 → +10%, +10 → +20%. A total below
 * zero earns nothing here. Since the user's ruling of 2026-11-25
 * (`docs/flags.md`, "Deficits of happiness and authority: one slope each") a
 * deficit costs a share for each point instead, which is `deficitPercent`.
 *
 * `boost` raises a **positive** rung by so many percentage points and is applied
 * *after* the clamp, which is the whole of amber's signature and the reason it
 * is a parameter rather than another entry in the ladder. Applied before the
 * clamp it would do nothing at all at the top rung, because `tierClamp` is the
 * top rung's magnitude. It never touches a deficit: an unhappy empire is not
 * punished more for owning amber.
 */
export function tierPercent(value: number, boost = 0): number {
  const percent = stepPercent(METERS.tiers, value, METERS.tierClamp);
  return percent > 0 ? percent + boost : percent;
}

/**
 * **The writ's bonus with no top rung** (The Sovereign Writ, Expansionist batch
 * E5; the triage's reading 39): the ladder's first bonus rung, paid once for
 * every step of its size. With the ladder's +10% at five points, fifteen spare
 * points pay +30%. Below the first rung it pays nothing, as the ladder does, and
 * a deficit is never read here.
 */
export function uncappedTierPercent(value: number): number {
  let first: MeterStep | undefined;
  for (const step of METERS.tiers) {
    if (step.whenAtOrAbove === undefined || step.whenAtOrAbove <= 0 || step.percent <= 0) continue;
    if (first === undefined || step.whenAtOrAbove < first.whenAtOrAbove!) first = step;
  }
  if (first === undefined || value < first.whenAtOrAbove!) return 0;
  return Math.floor(value / first.whenAtOrAbove!) * first.percent;
}

/**
 * The growth stifle a happiness total earns, on its own steeper ladder: any
 * deficit −75%, and −10 or below −100%, so a town does not grow at all (the
 * user's ruling of 2026-11-23, `docs/flags.md`, "Eight simpler rules"; design
 * ledger, Entry XIV.D.4).
 *
 * Not the tier table, deliberately. A happiness deficit is meant to stop a wide
 * empire *growing* rather than to shave a tenth off it, and the first rung is
 * `< 0` rather than `≤ 0` because an empire in exact balance is balanced.
 */
export function growthStiflePercent(value: number): number {
  return stepPercent(METERS.growthStifle, value);
}

/**
 * What an authority total does to border-culture accrual on its own ladder:
 * any deficit at all freezes borders outright (−100%).
 *
 * The horizontal half of Entry XIV's doctrine, and `growthStiflePercent`'s exact
 * mirror image one meter over — happiness owns the vertical and stops a wide
 * empire *growing*; authority owns the horizontal and stops an over-reached one
 * *spreading*. Same `< 0` boundary for the same reason: balance is balance.
 *
 * Separate from `deficitPercent` because the two answer different questions.
 * The slope says how much of the economy a deficit costs; this says whether
 * borders move at all, and it is total at the first point below zero.
 */
export function borderFreezePercent(value: number): number {
  return stepPercent(METERS.borderFreeze, value);
}

/**
 * **What a meter below zero costs**, as a signed percent of the yields that
 * meter's deficit lowers (`DEFICIT_YIELDS`). Each point below zero takes
 * `percentPerPoint`, and the loss stops at `limitPercent` (the user's ruling of
 * 2026-11-25, `docs/flags.md`, "Deficits of happiness and authority: one slope
 * each"). Both numbers for each meter are in `rules.json` (`meters.deficit`).
 *
 * A slope and not a step, so the first point below zero already costs the rate
 * and each further point costs the same again. Authority's slope is the steeper
 * one: the user's reason is that a player chooses when to found or take a town.
 *
 * A meter can stand at a fraction (a luxury takes a tenth off what a citizen
 * demands), so the points are not rounded: half a point below zero costs half
 * the rate. The result is rounded to a tenth of a percent, so that sums of
 * tenths do not print as 5.000000001%.
 */
export function deficitPercent(meter: MeterId, value: number): number {
  if (!(value < 0)) return 0;
  const rule = METERS.deficit[meter];
  const loss = Math.min(Math.round(-value * rule.percentPerPoint * 10) / 10, rule.limitPercent);
  return loss > 0 ? -loss : 0;
}

/**
 * The yields a meter can multiply. Food is not among them — see `growth`.
 * Gold and faith joined on 2026-11-23 for the happiness malus alone (the
 * user's ruling, `docs/flags.md`, "Follow-ups to the eight simpler rules").
 * Every member reaches the empire stage of the town's basket
 * (`empirePercents`, `yields/town.ts`) and of the empire's own lines
 * (`stageEmpireFold`, `yields/empire.ts`) as a labelled line.
 */
export type ModifiedYield = 'production' | 'gold' | 'science' | 'culture' | 'faith';

export type MeterId = 'happiness' | 'authority';

/**
 * The yields each meter's deficit lowers, in the whole empire. Happiness spares
 * production and food, because a town's growth already pays for unhappiness
 * (the user's follow-up ruling of 2026-11-23). Authority spares gold and faith.
 * Exported so the bots price the loss off the list the economy applies.
 */
export const DEFICIT_YIELDS: Readonly<Record<MeterId, readonly ModifiedYield[]>> = {
  happiness: ['gold', 'science', 'culture', 'faith'],
  authority: ['production', 'science', 'culture'],
};

/**
 * True for the effect that is a meter's deficit slope: a loss on yields. The
 * growth stifle moves no yield and the border freeze moves only the border
 * channel, so neither is one. The hover card says the slope's rule beside it.
 */
export function isDeficitEffect(effect: MeterEffect): boolean {
  return effect.percent < 0 && !effect.growth && effect.yields.length > 0;
}

/**
 * One thing a meter is currently doing to the economy.
 *
 * A list rather than a set of numbers because rule 5 applies to modifiers too:
 * the city panel prints one line per entry, the HUD chip names the ones that are
 * biting, and the multipliers below are folds of the same list. An effect worth
 * zero percent is never in it — a modifier that does nothing is not a modifier.
 */
export interface MeterEffect {
  meter: MeterId;
  /** The meter total that earned it, so a line can say why. */
  value: number;
  /** Signed whole percent. */
  percent: number;
  /** The yields it multiplies. Empty when it is the growth stifle. */
  yields: ModifiedYield[];
  /** True when it multiplies food surplus toward growth instead of a yield. */
  growth: boolean;
  /**
   * True when it multiplies the culture a city banks toward its next border
   * tile (`borderGrowth` in `cities.ts`).
   *
   * A third channel beside `yields` and `growth` rather than a fourth
   * `ModifiedYield`, because border culture is not a yield: the same culture is
   * banked twice — once into `City.culture`, which buys ground, and once into
   * `Player.culturePool`, which will buy civics — and only the first of the two
   * answers to the writ. A yield entry would move both.
   *
   * It rides on the *same effect* as the writ's production bonus rather than on
   * a line of its own, because it is the same fact about the empire: a writ that
   * runs is a writ that builds and claims. The freeze is its own effect, because
   * that is a different fact.
   */
  borders: boolean;
}

/**
 * Everything the two meters are doing to this player's economy right now.
 *
 * The asymmetry between the four cases is the design, not an oversight
 * (Entry XIV.D.4):
 *
 *   happiness ≥ +5   science and culture: contentment buys thought, not iron.
 *   happiness < 0    growth, on its own steep ladder, applied after every other
 *                    growth percentage (`explainGrowthPercent`). At −10 or
 *                    below, towns stop growing.
 *   happiness < 0    and gold, science, culture and faith fall by
 *                    `deficitPercent`: 2% for each point below zero, up to 75%
 *                    (the user's ruling of 2026-11-25, `docs/flags.md`,
 *                    "Deficits of happiness and authority: one slope each").
 *                    Production and food are not lowered.
 *   authority ≥ +5   production *and border growth*: authority that is spare
 *                    builds and claims.
 *   authority < 0    borders freeze outright: land follows authority
 *                    (playable.md item 2), and the same test bars buying land
 *                    with gold.
 *   authority < 0    and production, science and culture fall by
 *                    `deficitPercent`: 4% for each point below zero, up to 75%.
 *                    Over-extension taxes the whole economy, because it is the
 *                    only lawful width tax (Entry I's third commitment).
 *
 * The freeze and the slope are separate entries because they are separate
 * rules: the freeze is total at the first point below zero, and the slope grows
 * with each point.
 */
export function meterEffects(state: GameState, playerId: number): MeterEffect[] {
  // **Remembered on the economy clock** (batch M1, re-keyed by M2; `slate.ts`).
  // This is the reading
  // `empirePercents`, `borderGrowth`, `explainGrowthPercent` and
  // `tilePurchaseError` all ask, and the one the bot reaches through every one
  // of them — 11.3% of a turn measured, with `explainHappiness`'s walk of every
  // luxury the empire holds inside it.
  //
  // The memo is **here rather than on the two folds below**, because this is the
  // question every one of those callers actually asks: `happinessOf` and
  // `authorityOf` are asked directly only by surfaces that ask once. The slate
  // is suspended while a writer holds the world open, so `collectYields` and
  // `expandBorders` still read a world halfway moved exactly as they always did.
  //
  // The **economy** clock rather than the revision (batch M2). This file walks
  // `state.cities`, the buildings on them, the empire's luxuries and its law,
  // and never opens `state.units` — but the **card evaluator** it folds does:
  // The Long Watch pays for each unit standing in one of this empire's cities,
  // so a piece created, killed, taken or moved changes this answer. That is
  // batch M3's correction to M2's table, found by the shadow run; every seam
  // that writes a piece announces (`src/sim/slate.ts`, and the register in
  // `test/sim/slateRegister.test.ts`). A seat's happiness is taken once per
  // thing that could change it rather than once per command.
  return slateMemo(state, 'economy', 'meterEffects', String(playerId), () =>
    meterEffectsOf(state, playerId),
  );
}

function meterEffectsOf(state: GameState, playerId: number): MeterEffect[] {
  const effects: MeterEffect[] = [];

  const happiness = happinessOf(state, playerId);
  const boost = cardTierBoost(state, playerId);
  const points = resourceTierBoost(state, playerId).points + boost.points;
  const ladderBonus = tierPercent(happiness);
  const uncapped = ladderBonus > 0 && cardMeterFlag(state, playerId, 'happinessUncapped');
  const base = uncapped
    ? Math.max(ladderBonus, uncappedTierPercent(happiness)) + points
    : tierPercent(happiness, points);
  // Scale the full positive bonus after the tier clamp and fixed increases.
  const bonus = base > 0 ? (base * (100 + boost.percent)) / 100 : 0;
  if (bonus > 0) {
    effects.push({
      meter: 'happiness',
      value: happiness,
      percent: bonus,
      yields: ['science', 'culture'],
      growth: false,
      borders: false,
    });
  }
  // **Below zero, a share for each point** (the user's ruling of 2026-11-25,
  // `docs/flags.md`, "Deficits of happiness and authority: one slope each"). It
  // lowers every yield but production and food: "unhappiness should lower all
  // yields except production and food (growth already penalized)" (the user,
  // "Follow-ups to the eight simpler rules"). No card boost reaches it.
  const unhappy = deficitPercent('happiness', happiness);
  if (unhappy < 0) {
    effects.push({
      meter: 'happiness',
      value: happiness,
      percent: unhappy,
      yields: [...DEFICIT_YIELDS.happiness],
      growth: false,
      borders: false,
    });
  }
  const stifle = growthStiflePercent(happiness);
  if (stifle !== 0) {
    effects.push({
      meter: 'happiness',
      value: happiness,
      percent: stifle,
      yields: [],
      growth: true,
      borders: false,
    });
  }

  const authority = authorityOf(state, playerId);
  // The Sovereign Writ (Expansionist batch E5) lifts the ceiling off the bonus
  // half of the ladder and leaves the deficits as they are.
  const ladder = tierPercent(authority);
  const writ =
    ladder > 0 && cardMeterFlag(state, playerId, 'writUncapped')
      ? Math.max(ladder, uncappedTierPercent(authority))
      : ladder;
  if (writ > 0) {
    effects.push({
      meter: 'authority',
      value: authority,
      percent: writ,
      yields: cardMeterFlag(state, playerId, 'surplusAuthorityFaith') ? ['production', 'faith'] : ['production'],
      growth: false,
      borders: true,
    });
  }
  // **Below zero, a share for each point**, on production, science and
  // culture (the ruling of 2026-11-25). Steeper than happiness's slope.
  const overdrawn = deficitPercent('authority', authority);
  if (overdrawn < 0) {
    effects.push({
      meter: 'authority',
      value: authority,
      percent: overdrawn,
      yields: [...DEFICIT_YIELDS.authority],
      growth: false,
      borders: false,
    });
  }
  // The freeze, after the slope and on its own line, because it is its own
  // rule: it is total at the first point below zero, and it is the reason the
  // panel can say "borders frozen" instead of printing a rate of zero and
  // leaving the player to guess. See `borderFreezePercent`.
  const freeze = borderFreezePercent(authority);
  if (freeze !== 0) {
    effects.push({
      meter: 'authority',
      value: authority,
      percent: freeze,
      yields: [],
      growth: false,
      borders: true,
    });
  }

  return effects;
}

/**
 * What the **meters** put on one yield: the percentages that touch it, summed.
 *
 * Summed and not compounded, and that is a legibility decision the ledger makes
 * explicitly — a +10% and a −10% have to read as nothing at all, which they do
 * not if they are multiplied one after the other. Every line here is Entry
 * XVII's *global* stage: a tier is the empire leaning on all its cities at once,
 * which is what the global stage exists for. The city stage — buildings, category
 * bonuses, a luxury scoped to the towns that hold it — is summed separately and
 * applied first (`foldCityStages` in `cities.ts`).
 */
export function yieldPercent(effects: readonly MeterEffect[], yieldId: ModifiedYield): number {
  let percent = 0;
  for (const effect of effects) {
    if (!effect.growth && effect.yields.includes(yieldId)) percent += effect.percent;
  }
  return percent;
}

/**
 * The same figure as a multiplier — **the global stage's factor alone**, which
 * is the whole of what a city's yield is multiplied by only when nothing local
 * is also modifying it. Since the luxuries pass the meters are no longer the
 * only source of a percentage on a yield, and since Entry XVII they are not even
 * the only *stage*, so `foldCity` folds `foldCityStages` instead of calling
 * this — it survives for callers asking only what the meters are doing.
 */
export function yieldFactor(effects: readonly MeterEffect[], yieldId: ModifiedYield): number {
  return 1 + yieldPercent(effects, yieldId) / 100;
}

/**
 * The percentage the meters put on food *surplus* toward growth: summed, not
 * compounded, exactly like the border channel below.
 *
 * Its own channel, and deliberately not part of Entry XVII's two-stage pipeline:
 * the stifle multiplies the surplus a city banks rather than the food yield it
 * harvests (Entry XIV.D.4), so it is neither a city-stage nor a global-stage
 * percentage on a yield — it is a different rule with a different consumer
 * (`growthSurplus`). The city panel names it on the Growth line for the same
 * reason it names the writ on the Borders line: a modifier belongs to the number
 * it modifies.
 */
export function growthPercent(effects: readonly MeterEffect[]): number {
  let percent = 0;
  for (const effect of effects) {
    if (effect.growth) percent += effect.percent;
  }
  return percent;
}

/**
 * What food *surplus* toward growth is multiplied by. Floored at zero: the worst
 * the meter can do is stall a city, never eat it.
 */
export function growthFactor(effects: readonly MeterEffect[]): number {
  return Math.max(0, 1 + growthPercent(effects) / 100);
}

/**
 * The percentage the meters put on border-culture accrual: summed, not
 * compounded, exactly like every other channel here.
 */
export function borderPercent(effects: readonly MeterEffect[]): number {
  let percent = 0;
  for (const effect of effects) {
    if (effect.borders) percent += effect.percent;
  }
  return percent;
}

/**
 * What a city's border-culture accrual is multiplied by. Floored at zero, like
 * `growthFactor`: the worst the writ can do is stop a border, never march it
 * backwards — territory is never taken away by a meter.
 */
export function borderFactor(effects: readonly MeterEffect[]): number {
  return Math.max(0, 1 + borderPercent(effects) / 100);
}

/**
 * Is this empire's writ so overdrawn that its borders have stopped moving?
 *
 * The one test, asked in three places: the accrual (`borderGrowth`), the
 * `purchaseTile` command, and the authority chip's hover. Land follows the writ,
 * so an empire that cannot grow into ground cannot buy it either — otherwise the
 * freeze would be a tax on the poor and nothing at all on the rich.
 *
 * Phrased as "the factor has reached zero" rather than "authority is negative"
 * so that the freeze stays a fact about `borderFreeze` in `rules.json`: soften
 * that table to −50% and this correctly stops reporting a freeze.
 */
export function bordersFrozen(effects: readonly MeterEffect[]): boolean {
  return borderFactor(effects) <= 0;
}

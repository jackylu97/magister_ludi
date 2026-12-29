/**
 * **The want book, and what a coin is worth because of it.**
 *
 * Batch 1 of the priority system (`docs/bot-priorities.md`), and the answer to
 * the audit's finding 2: *"the knob IS the behavior. Nothing prices 'is this
 * purchase worth more than holding the coin'."* Six thresholds used to stand
 * where that price belonged — `spending.goldSpendAbove`, `goldReserve`,
 * `faithSpendAbove`, `faithReserve`, `religion.pantheonSpendAbove`,
 * `prophetSpendAbove` — and each of them was a policy wearing a constant: an
 * empire with nine hundred coins and three unbuilt towns sat on them because a
 * number in a file said 150, not because holding was worth more than buying.
 *
 * This module writes the price down instead. A **want** is one thing this empire
 * would spend a bank on, carrying what it costs, what it is worth, how long
 * until it pays, and the arithmetic that made the worth. A **book** is every
 * want in both banks. And a **shadow price** is the one number the book yields
 * back to the rest of the bot: what a coin, or a point of faith, is worth to
 * this empire *today*.
 *
 * Three rules hold it together, and they are `value.ts`' three said again:
 *
 *   · **Every worth is the fold of its printed terms.** Nothing here computes a
 *     number and describes it afterwards; a want's `worth` is `appraise`'s
 *     total over the very list the spectate feed prints. A description written
 *     beside arithmetic drifts from it.
 *   · **It never restates a rule.** What is for sale, at what price, in which
 *     bank, in which town is `purchaseError` and `explainPurchaseCost` — the
 *     simulation's own single gate, exactly as `goldPurchase` always asked it.
 *     What a building would pay is `foldCity` asked hypothetically. This file
 *     only ever *weights* an answer somebody else computed.
 *   · **It stores nothing.** The book is built from `GameState` every time it is
 *     asked; there is no plan, no incumbent and no memory, which is principle 3
 *     of the spec and the reason replays are untouched.
 *
 * **The price formula, as implemented.**
 *
 *     perCoin(want) = want.worth ÷ max(1, want.price)
 *     best(c)       = max over c's wants of perCoin × score.lumpTurns
 *     prior(c)      = weights[c] at this age × (c is gold ? goldPressure : 1)
 *     price(c)      = clamp(best(c), prior × priceBandLow, prior × priceBandHigh)
 *
 * The `lumpTurns` multiplication is the one step the spec's line does not spell,
 * and it is the exchange rate `explainLump` already uses in the other direction:
 * a want's worth is a *stock* and a weight is a *rate*, so "points per coin"
 * becomes "points per coin a turn" by the same twenty turns that turn a great
 * person's purse into an income. Without it the two sides of the comparison
 * would be an order of magnitude apart and the band would swallow the book.
 *
 * The band is the damping. The weight table stops being the live value of gold
 * and faith and becomes the **prior**: the board may argue with the designer by
 * a factor of `priceBandHigh`, and no further. Two ends of it are pinned as
 * tests — a live founder want over a thin faith rate rides the ceiling, and an
 * empire whose only wants are poor value sits on the floor. An empire with **no
 * want at all** skips the clamp entirely and prices at `prior` (batch X13): a
 * shop with nothing in it says nothing about the coin in the purse.
 *
 * **What the personas do with it.** The zealot used to buy its gods with two
 * lowered thresholds (`spending.faithSpendAbove: 20`, `religion.prophetSpendAbove:
 * 5`). Both are gone, and its intent is carried by the two numbers it already
 * had: `weights.faith` at roughly double the balanced sheet, which doubles the
 * whole band its faith price moves in, and `religion.prophetTechValue` at 950,
 * which is what the first god and the first religion are worth in its book. A
 * zealot's faith is dear because its wants are dear, which is the sentence the
 * thresholds were approximating.
 *
 * **Deferred, deliberately** (batch 2/3, per the brief):
 *
 *   · **Gold's bridge role.** A university bought today compresses the tech
 *     chain's delay, and that is a want the purchasing plan should carry. It
 *     needs the chain — the goal's remaining beakers over the science rate plus
 *     the realisation build-times — which is batch 3's template, and wiring half
 *     of it here would mean writing `explainTechGifts` twice. Batch 1 ships the
 *     purchasing plan and the faith plan alone.
 *   · ~~**What an augur's rites are worth.**~~ **Closed by batch H12.** A rite is
 *     a town's verb now, not a piece's charge, and it is priced as one: the
 *     blessing's effects over the turns it runs, through the same evaluator a
 *     card goes through, for one town (`ritePlan`). The whole faith side went
 *     with it — a prophet is the best act it has in it, an apostle is the relic
 *     it would leave, and a rite the bank cannot pay yet stays in the book so
 *     that faith has something to be held for.
 *   · **"Legal but for the price."** The simulation has one gate and it asks
 *     about the bank last, so a want beyond the purse comes back as a refusal
 *     rather than as a price. Both gates also report the bank's shortfall as a
 *     number: `purchaseGate` for a purchase (read in `reachOf`) and
 *     `riteShortfall` for a rite (read in `riteOutOfReach`).
 *
 * **Batch 4 adds the constraints** (`meterPrices`, at the foot of the file), and
 * they are priced by the same formula around a different reading: what is short
 * of authority or of happiness is not a row in a book but a *chain*, and the
 * quotient that stands in for "worth per coin" is the expansion chain's payoff
 * over the points founding would over-spend. Everything else — the band, the
 * prior, the clamp, the printed note — is the shape above, said once more.
 */

import { type Appraisal, type ValueTerm, appraise, foldTerms, nest } from './decision';
// The soldier forecast (batch BP1): how many soldiers the seat's gold can pay
// for, read the way the disband arm reads it. A leaf with no edge back here.
import { type ArmySupport, soldiersCarried } from './armySupport';
import { happinessRoom } from './citizen';
import {
  type ExpansionChain,
  chainCompression,
  chainStepFor,
  raceTerm,
} from './chain';
import {
  type MissionProspect,
  missionProspects,
  missionsInHand,
  purgeProspects,
  rankMissions,
} from './missions';
import {
  type ValueContext,
  explainBeliefChoice,
  explainBuildingRow,
  explainProjectRow,
  explainEffects,
  explainRite,
  explainGreatRite,
  explainForecastCount,
  explainSoldier,
  expectedBestOrder,
  hexPurchaseRiderTerm,
  // Bot batch BP6: a want's step toward an open commission.
  commissionPullTerm,
  ordinaryBuildingPullTerm,
  surplusPointWorth,
  holdsHexPurchaseRider,
  expectedGreatPersonWorth,
  personRate,
} from './value';
import { explainLump, lumpOfPoints } from './gifts';
import {
  type PricedMeter,
  VOICES,
  deficitPointLoss,
  delayDiscount,
  delayTerm,
  explainUpkeepCost,
  explainYields,
  bagOfTileYield,
  newResourceTerms,
  yieldDelta,
  yieldWeight,
  planTurns,
  incomeTurns,
} from './prices';

import { BUILDING_IDS, type BuildingId, buildingDef, isWonder } from '../sim/buildingData';
import {
  type CityYields,
  type TileCurrency,
  bestExpansionTile,
  borderGrowth,
  buildingProductionCost,
  capitalCityOf,
  citizenWeightsFor,
  mirrorRowFor,
  tileCopies,
  tileOwnerCityId,
  tileOwnerPlayerId,
  tilePurchaseError,
  tilePurchasePrice,
  workRadiusTiles,
  yieldScore,
} from '../sim/cities';
import { improvementErrorAt } from '../sim/improvements';
import {
  cityContext,
  explainTileYield,
  foldTileLines,
} from '../sim/yields/hex';
import {
  explainCity,
  foldCity,
} from '../sim/yields/town';
// The town's and the empire's published readings, remembered on
// the economy clock. The bot subscribes to the same source of truth the panel,
// the top bar and the Ledger do (batch E2). See `readings.ts`.
import { readCity, readEmpirePercents } from '../sim/readings';
import { type ImprovementId, improvementYield, workForFamily } from '../sim/improvementData';
import { getTileAt, mapRange, neighborTiles, tileHex, tileIndex, wrappedDistance } from '../sim/map';
import type { GameMap, Tile } from '../sim/map';
import { type TileYield, isWaterTerrain } from '../sim/terrainData';
import {
  type PurchasableItem,
  type PurchasableProject,
  type PurchaseSubject,
  bankOf,
  explainPurchaseCost,
  purchaseGate,
  purchaseHexBlocker,
} from '../sim/purchase';
import {
  OFFER_PURCHASE_IDS,
  type OfferPurchaseId,
  greatPersonOfferPrice,
  greatPersonPurchaseError,
  greatPersonPurchaseOpen,
} from '../sim/greatPeople';
import { renownThreshold } from '../sim/renown';
import { explainResearchPurchase, researchPurchaseError } from '../sim/tech';
import {
  LIVE_RITE_IDS,
  RELIGION,
  type RiteId,
  beliefDef,
  poolBeliefs,
  riteDef,
} from '../sim/religionData';
import {
  beliefPool,
  gainBeliefError,
  hasOpenBeliefSlot,
  holySites,
  nextBeliefPool,
  nextFaithRungCost,
  religionBeliefPool,
  riteCostFor,
  riteError,
  riteShortfall,
  cityRiteCoversRealm,
  explainGreatRiteCost,
  foldGreatRiteCost,
  greatRiteError,
  greatRiteShortfall,
  greatRiteUnavailable,
  roadJoinedCities,
  roadStrength,
} from '../sim/religion';
import { RULES } from '../sim/rulesData';
import { canStopOn, moveProfile, stepCost, transitField, zocField } from '../sim/pathfind';
import { type TileOwnerField, playerById, tileOwnerField } from '../sim/state';
import type { City, GameState, Player, Unit } from '../sim/state';
import { isExploredBy } from '../sim/visibility';
import {
  anyCardDef,
  cardPressureRule,
  cardRareWeight,
  deckUpgradeOf,
  expectedHandBags,
  orderRarityBase,
  nextDraftCost,
  spendableGold,
  buildingRelicOffer,
} from '../sim/statecraft';
import { cardBuysProject, effectsOfKind, faithMayBuyHexes, faithPaysForGold } from '../sim/statecraft/evaluator';
import { type OrderId } from '../sim/statecraftData';
import { PROJECT_IDS, type ProjectId, projectDef } from '../sim/projectData';
import { authorityOf } from '../sim/meters';
import { type TechId, techDef } from '../sim/techData';
import {
  UNIT_TYPE_IDS,
  type UnitTypeId,
  isCombatant,
  isNaval,
  unitDef,
  unitStampStrength,
} from '../sim/unitData';
import { buildingUpkeepFor } from '../sim/upkeep';
import { round } from './decision';
// **The trade standing, and what a route is worth** (batch 8, re-aimed by R1).
// A runtime import and not a cycle: `value.ts` reads `RouteOutlook` type-only,
// so nothing here is evaluated before the module that answers it.
import { explainCaravan } from './routes';
import type { RouteMode } from '../sim/trade';
// **The town folds, one leaf down** (batch X1d). The chains price a building
// step per copy off the very same grid, and a chain may not stand on the book
// that stands on it — so the reading both books were already sharing moved to
// the leaf all three can reach. See `townFolds.ts`.
import { type TownFolds, townFolds } from './townFolds';
import { foundedReligionOf, hasFoundedReligion } from './ground';


// The arithmetic lives in `value.ts` since batch DT10, because The Hospitium's and
// The Jinshi's prices need it there and `value.ts` does not import this file. The
// plan and the tests still ask for it here.
export { expectedBestOrder };

/**
 * The two **banks** the book prices. The two *constraints* — authority and
 * happiness — are priced by `meterPrices` at the foot of this file rather than
 * by a want book, and the difference is not an omission: a bank is a stock that
 * arrives at a rate and is spent on rows the simulation will sell you, so it has
 * a book; a meter is a capacity nothing accrues, so what prices it is the one
 * thing in the bot that is short of it. See `meterPrices`.
 */
type WantCurrency = 'gold' | 'faith' | 'culture';

/**
 * The banks a **spend arm** can actually spend (`bankSpend`, `bot.ts`).
 *
 * Culture fills a meter and the meter deals a hand, so its book's first row is
 * the draft plan. Since Magisterial batch MG11 culture is also a bank of the
 * purchase verb, under Magnificence (`cultureBuysWonders`), for the world
 * wonder at the front of a town's queue. So the culture book may also hold a
 * row with a `buy` (`cultureWonderWants`, Magisterial batch MG17), and the
 * spend arm weighs it against the draft the culture would otherwise buy.
 */
export type BankCurrency = 'gold' | 'faith' | 'culture';

/**
 * One thing this empire would spend a bank on, priced.
 *
 * `worth` is the fold of `terms` and never anything else; `price` is the
 * simulation's own (`explainPurchaseCost`), or the coins a hold row is holding.
 * The ranking everything downstream does is `worth ÷ price` — worth per coin —
 * which is why the price is not folded into the worth: a cheap small thing and
 * a dear large one have to stay comparable.
 */
export interface Want {
  /** Plain words: "Granary at Uruk", "hold toward Prophet at Lagash". */
  label: string;
  currency: WantCurrency;
  /** What the bank would pay for it, today, in that bank's own coin. */
  price: number;
  /** The fold of `terms`. */
  worth: number;
  /** Turns until it starts paying. Zero for a purchase — delivery is instant. */
  delay: number;
  terms: ValueTerm[];
  /**
   * The purchase the spend arm can execute *this turn*, when the rules allow
   * one. Absent on a want the purse cannot reach and on every hold row — those
   * are opinions about coins, not commands.
   */
  buy?: { cityId: number; item: PurchasableItem | PurchasableProject };
  /**
   * **The hex the spend arm could buy this turn** — the tile want's `buy`
   * (batch 8). A second field rather than a union on the one above, because a
   * tile is bought by a different verb (`purchaseTile`) held to a different gate
   * (`tilePurchaseError`), and a shape that hid two commands behind one key
   * would be the spend arm branching on the absence of a field.
   */
  ground?: { cityId: number; col: number; row: number };
  /**
   * **The rite this town could perform this turn** — the rites' want since they
   * became city verbs (2026-09-06, `docs/history/fewer-things.md` §3).
   *
   * A third field beside `buy` and `ground` for `ground`'s stated reason: a rite
   * is a different verb (`performRite`) held to a different gate (`riteError`),
   * and a shape that hid three commands behind one key would be the spend arm
   * branching on the absence of a field. It is priced in faith like a purchase
   * and ranked against every other faith row by worth per coin, which is exactly
   * what the ruling asks — a rite is now a thing the bank buys.
   */
  rite?: { cityId: number; rite: RiteId };
  /**
   * **The great rite this empire could start this turn** (the ruling of
   * 2026-11-26): one rite in every town, for the great rite's price, with no
   * prophet. A field of its own beside `rite` for `ground`'s reason: it is a
   * different verb (`greatRite`) held to a different gate (`greatRiteError`).
   */
  greatRite?: { rite: RiteId };
  /**
   * **The route this empire could hire this turn** — batch R1, the ruling of
   * 2026-09-09 that took the caravan out of the build queue.
   *
   * A fourth field beside `buy`, `ground` and `rite` for their stated reason: a
   * route is a different verb (`buyRoute`) held to a different gate
   * (`routeStartable` plus the purse), and a shape that hid four commands
   * behind one key would be the spend arm branching on the absence of a field.
   * It is priced in gold like a purchase and ranked against every other gold
   * row by worth per coin, which is exactly what the ruling asks — a caravan is
   * now a thing the treasury buys instead of a thing a town's hammers make.
   */
  route?: { fromCityId: number; toCityId: number; mode: RouteMode };
  /**
   * **The great person's offer this empire could buy this turn** (Merchant Princes,
   * Sacred Patronage and the scholar draft): `purchaseGreatPersonOffer`, held to
   * `greatPersonPurchaseError`. The offer arm then chooses the name.
   */
  person?: OfferPurchaseId;
  /**
   * **The technology under way, finished for coins** (The Longitude Prize):
   * `buyResearch`, held to `researchPurchaseError`.
   */
  research?: TechId;
  /** True when the bank cannot pay the price today. Saving rows come of these. */
  outOfReach: boolean;
  /**
   * What a **hold row** is keeping coins back for: the standing wage bill, or a
   * want the purse has still to reach. Absent on a purchase.
   *
   * A hold row is how "spend nothing below 150" stopped being a knob: the spend
   * arm buys the best want whose worth per coin beats the best hold row's, and
   * an empire whose wages are dear or whose next want is close simply holds.
   *
   * `'army'` is the third kind (batch BP1): coins held toward the wage of a
   * soldier the levy wants and the gold cannot pay for (`armyWageRow`).
   */
  holding?: 'wages' | 'saving' | 'army';
}

/** Every want this empire has, by bank. Iterated as arrays, in build order. */
export interface WantBook {
  gold: Want[];
  faith: Want[];
  /**
   * **The draft plan** (batch 6) — one row, the next hand this empire's culture
   * would deal it, or none at all when there is nothing left in its pool to
   * deal. It is the whole of what culture buys, which is why it is a plan of
   * one and not a book.
   */
  culture: Want[];
}

/** An empire that has not been asked yet — the shape `valueContext` starts from. */
export const NO_WANTS: WantBook = { gold: [], faith: [], culture: [], };

/**
 * The readings the book needs that are facts about the *empire* rather than
 * about a row — hoisted by the caller, `valueContext`'s own bargain, because
 * every one of them prices the whole realm through the simulation's books and
 * asking per want would be forty empire sweeps to choose one purchase.
 */
export interface WantInputs {
  /** `solvency.reserveTurnsOfUpkeep × the standing bill` — the wage cover. */
  wageReserve: number;
  /** Net gold a turn, as the simulation's own books read it. */
  goldRate: number;
  /** Faith a turn, likewise. */
  faithRate: number;
  /**
   * What a soldier of this type is worth standing in this town, or `null` when
   * the empire does not want one — `bot.ts`' own reading, handed in rather than
   * imported so this module stays the leaf `value.ts` and `bot.ts` both stand
   * on (`roads.ts`' bargain one system over).
   */
  soldierWorth: (city: City, id: UnitTypeId) => Appraisal | null;
  /** What a worker bought in this town is worth: the build list's reading (`explainWorkerCraving`). */
  workerWorth: (city: City, id: UnitTypeId) => Appraisal;
  /** Culture a turn, as the simulation's own books read it. The draft's clock. */
  cultureRate: number;
  /**
   * What one Order card is worth to this empire — `explainCard`'s appraisal,
   * handed in for `soldierWorth`'s reason exactly: the reading belongs to the
   * policy, and this module is the leaf `value.ts` and `bot.ts` both stand on.
   */
  cardWorth: (id: OrderId) => Appraisal;
  /**
   * **The levy** — how many field soldiers this empire wants standing, how many
   * it holds, and in one clause why it wants that many.
   *
   * `soldierWorth`'s and `cardWorth`'s bargain a third time: the reading is
   * `bot.ts`' (the standing army an empire this size keeps, the emergency of a
   * column at the gate, and the appetite that comes of having charted the wild),
   * handed in rather than imported so this module stays the leaf `value.ts` and
   * `bot.ts` both stand on. It is a value rather than a function because it is
   * one fact about the empire and every faith soldier in the book is charged
   * against the same one.
   */
  levy: LevyReading;
  /**
   * **What the seat's gold can pay for** (batch BP1, `docs/flags.md` (ooooooo)
   * P2): the soldier forecast's inputs (`armySupport.ts`), read once for the
   * book. The wage row (`armyWageRow`) is read off it.
   */
  army: ArmySupport;
  /**
   * **The soldier this seat would raise next**, with its worth and its wage
   * (`recruitFor`, `bot.ts`), or `null`. A function, because only the wage row
   * asks it and only when the levy is short, and the answer walks the roster.
   */
  recruit: () => { name: string; wage: number; worth: Appraisal } | null;
  /**
   * **What a settler bought in this town is worth** (bot batch BP10): the next
   * town at the site that settler would be for, or nothing when every site in
   * reach of the town already has a settler of the seat for it
   * (`settlerSites.ts`). `bot.ts`' reading, the one the queue's settler row
   * folds, handed in for `soldierWorth`'s reason.
   */
  settlerWorth: (city: City) => ValueTerm[];
}

/** What the levy wants, what it holds, and the sentence that says why. */
interface LevyReading {
  wanted: number;
  held: number;
  note: string;
}

/** Worth per coin — the one ranking. A price of nought cannot divide. */
export function worthPerCoin(want: Want): number {
  return want.worth / Math.max(1, want.price);
}

/**
 * **What this seat may spend from a bank on a purchase now** (Commerce batch
 * T9). Gold is the simulation's own figure, `spendableGold`: the treasury,
 * plus the credit Letters of Credit opens. It is the one reading every gold
 * purchase gate asks, so the purse and the gates agree about what is within
 * reach. Without the card it is the treasury itself. Faith has no credit, so
 * it is the pool.
 *
 * The bot keeps its own reserve on top of this figure (`bankSpend`, `bot.ts`).
 * Gold poured into a wonder or the Magnum Opus is not a purchase and still
 * reads the treasury itself (`contributionCommand`).
 */
export function purseOf(state: GameState, player: Player, currency: BankCurrency): number {
  return currency === 'gold' ? spendableGold(state, player.id) : bankOf(player, currency);
}

/** Both plans, in one book. */
export function wantBook(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  inputs: WantInputs,
): WantBook {
  // **One sitting, one set of town folds** (batch X3). Both books price a shelf
  // by what the town would actually make with it, and before this batch only one
  // of them did — see `faithPlan`. Now that they ask the same question the answer
  // is taken once: the same town's standing yields, and the same (town, row)
  // hypothetical, are folded on first ask and remembered for the rest of the
  // sitting rather than recomputed per book.
  const folds = townFolds(state, player);
  return {
    gold: purchasingPlan(state, player, ctx, inputs, folds),
    faith: faithPlan(state, player, ctx, inputs, folds),
    // The draft plan first: it is the culture bank's bar (`bankSpend`), and
    // the wonders culture may buy under Magnificence after it (Magisterial
    // batch MG17).
    culture: [...draftPlan(state, player, ctx, inputs), ...cultureWonderWants(state, player, ctx, folds)],
  };
}

// --- the purchasing plan ----------------------------------------------------

/**
 * **What this empire would do with a coin** — every purchasable row in every
 * town, the standing wage reserve, and a hold row for every want the purse has
 * still to reach.
 *
 * The walk is `goldPurchase`'s own, row-outer and town-inner, so ties break
 * where they always broke: `BUILDING_IDS` order, then founding order. What it
 * no longer does is stop at the first town that can take delivery — a book has
 * to hold all of them, because a granary is worth a different number in a town
 * of six than in a town of two and the ranking is over the numbers.
 *
 * A row's worth is exactly the queue's (`buildCandidates`): what the town would
 * *actually* make with it (`foldCity` asked hypothetically, staged and
 * percentaged by the real arithmetic), plus what the row gives beyond a yield,
 * less its standing maintenance. What a purchase does not carry is the queue's
 * `÷ turns of build effort`: delivery is instant, which is the whole of what a
 * purse is for, and `delay` says so by being zero.
 */
function purchasingPlan(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  inputs: WantInputs,
  folds: TownFolds = townFolds(state, player),
): Want[] {
  const wants: Want[] = [];
  // The town folds are the sitting's (`townFolds`, batch X3) — the standing
  // reading taken once a town and the hypothetical memoised per pair, so the
  // faith book below prices the same shelf off the same arithmetic rather than
  // off a second sweep of its own.
  const towns = folds.towns;

  for (const id of BUILDING_IDS) {
    const upkeep = buildingUpkeepFor(state, player.id, id);
    // **No income floor here either** (batch 7). The row below subtracts
    // `explainUpkeepCost` at gold's shadow price, and a want whose wage outweighs
    // what it makes simply ranks under the hold row the book already carries —
    // which is the whole shape of batch 1 (a threshold became a comparison) said
    // one last time about `solvency.stopMaintainedBelow`.
    for (let index = 0; index < towns.length; index++) {
      const city = towns[index]!;
      const item: PurchasableItem = { kind: 'building', id };
      const reach = reachOf(state, player, city, item, 'gold');
      if (reach === null) continue;
      const delta = yieldDelta(folds.with(index, id), folds.standing(index));
      const terms: ValueTerm[] = [
        nest('what this town would actually make with it', explainYields(delta, ctx)),
        nest('what its row gives beyond a yield', explainBuildingRow(id, ctx, city)),
        nest('its standing maintenance', explainUpkeepCost(upkeep, ctx), 'sub'),
      ];
      const bridge = bridgeTerm(ctx, city, id);
      if (bridge !== null) terms.push(bridge);
      // **The purse in the bead race** (batch 5): a row that pays a bead bought
      // is a bead earned this turn rather than in a dozen, and it carries the
      // race's own share through the same door the queue and the beeline use.
      const race = raceTerm(ctx, { kind: 'building', id });
      if (race !== null) terms.push(race);
      const bought = commissionPullTerm(ctx, { occasion: 'buildingPurchased', count: 1 });
      if (bought !== null) terms.push(bought);
      const completion = ordinaryBuildingPullTerm(ctx, id);
      if (completion !== null) terms.push(completion);
      wants.push(want(`${buildingDef(id).name} at ${city.name}`, 'gold', reach, city, item, terms));
    }
  }

  // **A town with nobody standing in it**, which is the one thing the old arm
  // broke its building order for and is now simply a want with a large number
  // on it. `soldierWorth` answers `null` everywhere else, so a quiet empire
  // enumerates no soldiers at all and the walk stays cheap.
  for (const id of UNIT_TYPE_IDS) {
    for (const city of towns) {
      const worth = inputs.soldierWorth(city, id);
      if (worth === null) continue;
      const item: PurchasableItem = { kind: 'unit', id };
      const reach = reachOf(state, player, city, item, 'gold');
      if (reach === null) continue;
      wants.push(
        want(`${unitDef(id).name} at ${city.name}`, 'gold', reach, city, item, [
          nest('what this piece is worth to this town', worth),
        ]),
      );
    }
  }

  wants.push(...projectWants(state, player, ctx, towns, 'gold'));

  // **The ground at the frontier** (batch 8): every hex a town of this empire
  // could buy today, priced by the sim's own ladder and appraised by what it
  // would pay the town that bought it. See `tileWants`.
  for (const [index, city] of towns.entries()) {
    if (!city.puppet) wants.push(...tileWants(state, ctx, city, folds.standing(index)));
  }

  // **The route the treasury could hire** (batch R1). The caravan left the
  // build queue with the ruling of 2026-09-09, so the thing that used to be a
  // row in a town's basket is a row in this book — priced by the simulation
  // (`routePrice`, through `reachOf` like every other purchase) and worth
  // exactly what the build arm used to say a caravan was worth.
  const route = routeWant(state, player, ctx);
  if (route !== null) wants.push(route);
  wants.push(...personWants(state, player, ctx, 'gold'));
  const research = researchWant(state, player, ctx, 'gold');
  if (research !== null) wants.push(research);

  const reserve = wageReserveRow(ctx, inputs.wageReserve);
  if (reserve !== null) wants.push(reserve);
  const army = armyWageRow(ctx, inputs);
  if (army !== null) wants.push(army);
  // The purse, credit included (`purseOf`, Commerce batch T9), so a want the
  // credit already reaches is not also a row the seat saves toward.
  for (const row of savingRows(wants, ctx, purseOf(state, player, 'gold'), inputs.goldRate)) {
    wants.push(row);
  }
  return wants;
}

/**
 * **A city project a card sells** (The Choregia's Festival), at what one
 * completion pays. A town that still holds its effect is passed over, so one
 * town is not bought the same ten turns again and again. Both banks ask it,
 * because The Commendams sells the same project for faith.
 */
function projectWants(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  towns: readonly City[],
  currency: 'gold' | 'faith',
): Want[] {
  const wants: Want[] = [];
  for (const id of PROJECT_IDS) {
    if (!cardBuysProject(state, player.id, id)) continue;
    for (const city of towns) {
      if (holdsProject(state, city, id)) continue;
      const item: PurchasableProject = { kind: 'project', id };
      const reach = reachOf(state, player, city, item, currency);
      if (reach === null) continue;
      wants.push(
        want(`${projectDef(id).name} at ${city.name}`, currency, reach, city, item, [
          nest('what one completion of it pays', explainProjectRow(id, ctx, city)),
        ]),
      );
    }
  }
  return wants;
}

/**
 * **The route this empire would hire, as a want** — batch R1, and the arm that
 * replaces the caravan the build queue used to raise.
 *
 * **One row, not one per pair**, and that is a claim about cost rather than a
 * simplification. What a route *pays* is cheap to ask (two folds of
 * `routeYields.ts`) and what a route is *legal* is dear (`routeStartable` runs
 * A* for each mode), so `routeOutlook` already prices every ordered pair, sorts
 * them by pay, and asks the gate down that order until one passes or
 * `search.routeGateProbes` asks have been paid for. The pair it comes back with
 * *is* the best route this empire could hire today — one row for it is one row
 * for the decision, and a row per pair would be a want book that costs a
 * hundred pathfinding searches to build.
 *
 * The worth is `explainCaravan`'s, unchanged and deliberately so: what a route
 * is worth did not move when the way you get one did, and the build arm, the
 * chain and this row all still read the one appraisal.
 *
 * The price is the simulation's, through `reachOf` like every other purchase —
 * so a route the treasury cannot reach comes back as a saving row and pulls
 * coins toward itself exactly as an unaffordable granary does, rather than
 * vanishing out of the book.
 *
 * The origin town is where the price is *asked*, never who pays: the treasury
 * pays, which is `purchaseError`'s route clause one file over.
 */
export function routeWant(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  currency: 'gold' | 'faith' = 'gold',
): Want | null {
  const offer = ctx.routes.open;
  if (offer === null) return null;
  const worth = explainCaravan(ctx);
  if (worth === null) return null;
  const reach = reachOf(state, player, offer.from, { kind: 'route' }, currency);
  if (reach === null) return null;
  const folded = appraise([
    nest(`the route it would open — ${offer.from.name} → ${offer.to.name} by ${offer.mode}`, worth),
  ]);
  return {
    label: `a route ${offer.from.name} → ${offer.to.name} by ${offer.mode}`,
    currency,
    price: reach.price,
    worth: folded.total,
    delay: 0,
    terms: folded.terms,
    outOfReach: reach.outOfReach,
    ...(reach.outOfReach
      ? {}
      : {
          route: { fromCityId: offer.from.id, toCityId: offer.to.id, mode: offer.mode },
        }),
  };
}

/**
 * **A great person's offer, bought** (step 4 of `docs/plans/bot-decision-forecasts.md`):
 * one want for each purchase the seat's cards open in this bank.
 *
 * It is worth the best name the offer is expected to deal, less two costs. The
 * purchase fills the renown pool to the next call and the choice empties it, so the
 * renown already banked is spent too. That is why it pays to buy soon after a call
 * and to wait just before one. And every name taken makes the later calls dearer.
 */
export function personWants(state: GameState, player: Player, ctx: ValueContext, currency: 'gold' | 'faith'): Want[] {
  const wants: Want[] = [];
  for (const id of OFFER_PURCHASE_IDS) {
    if (!greatPersonPurchaseOpen(state, player.id, id)) continue;
    const refusal = greatPersonPurchaseError(state, player.id, id, currency);
    const price = greatPersonOfferPrice(state, player.id, id, currency);
    // Refused for a reason that is not the bank: no want at all. The gate names one
    // reason, so it is asked again of the same board with a full bank.
    if (refusal !== null) {
      const rich = { ...player, gold: player.gold + price, faithPool: player.faithPool + price };
      const board = { ...state, players: state.players.map((seat) => (seat.id === player.id ? rich : seat)) };
      if (greatPersonPurchaseError(board, player.id, id, currency) !== null) continue;
    }
    const narrow = id === 'scholarDraft';
    const terms: ValueTerm[] = [
      nest('the great person it is expected to call', expectedGreatPersonWorth(ctx, narrow ? 'scholar' : undefined)),
    ];
    if (!narrow && player.renownPool > 0) {
      terms.push(nest('the renown already banked, which the choice spends', lumpOfPoints(player.renownPool * ctx.ai.weights.renown, ctx), 'sub'));
    }
    const dearer = renownThreshold(state, { ...player, greatPeopleRecruited: player.greatPeopleRecruited + 1 }) -
      renownThreshold(state, player);
    const later = Math.max(0, dearer) * personRate(ctx) * ctx.ai.weights.renown;
    if (later > 0) terms.push({ label: 'the later calls it makes dearer', value: -later });
    const folded = appraise(terms);
    wants.push({
      label: narrow ? 'a draft of great scholars' : 'a great person’s offer',
      currency,
      price,
      worth: folded.total,
      delay: 0,
      terms: folded.terms,
      outOfReach: refusal !== null,
      ...(refusal === null ? { person: id } : {}),
    });
  }
  return wants;
}

/**
 * **The technology under way, bought** (The Longitude Prize): the science it still
 * needs, priced as a gift of science (`explainLump`), which is worth the turns it
 * takes off every road the seat is on.
 */
export function researchWant(state: GameState, player: Player, ctx: ValueContext, currency: 'gold' | 'faith'): Want | null {
  const quote = explainResearchPurchase(state, player);
  if (quote === null || quote.science <= 0) return null;
  if (currency === 'faith' && !faithPaysForGold(state, player.id, 'goldBuysResearch')) return null;
  const folded = appraise([
    nest(`the ${Math.round(quote.science)} science it still needs`, explainLump({ science: quote.science }, ctx)),
  ]);
  const outOfReach = researchPurchaseError(state, player.id, currency) !== null;
  return {
    label: `finish ${techDef(quote.techId).name}`,
    currency,
    price: quote.gold,
    worth: folded.total,
    delay: 0,
    terms: folded.terms,
    outOfReach,
    ...(outOfReach ? {} : { research: quote.techId }),
  };
}

/**
 * **The hexes a town could buy, as wants** — batch 8 of
 * `docs/bot-priorities.md`, and the game's first gold sink joins the book.
 *
 * `tilePurchaseError` (`cities.ts`) is the one rule: a hex the writ has frozen, a
 * hex the purse cannot reach, a hex off the frontier and a **puppet's** whole ring
 * are refusals of the simulation's own, and a want the rules would strike is a
 * want the spend arm must not carry. Which hexes are *asked* that question is
 * `pricedOffers` below, and that is batch X6's whole subject.
 *
 * What a hex is worth has two halves and they are different kinds of thing:
 *
 *   · **the ground it would work.** A citizen only moves to a bought hex if the
 *     hex beats the poorest one the town works today, so that is what is
 *     charged: the *delta* over that hex, at the town's own prices, through the
 *     simulation's own citizen scorer (`yieldScore`, the very ordering
 *     `assignCitizens` will use). A hex nobody would move to pays nothing today
 *     and says so — which is the honest reading of a fourth-ring tundra beside a
 *     town of three;
 *   · **the seam it owns.** A luxury or a strategic kind this empire has no copy
 *     of anywhere on its ground is worth `site.newLuxuryBonus` /
 *     `newStrategicBonus` — the site scorer's own numbers, through the site
 *     scorer's own door (`newResourceTerms`), off the **one** uniqueness reading
 *     (`ValueContext.realm`). That is the ruling's whole point: the two arms
 *     cannot disagree about which silk is the first silk, and neither of them
 *     asks whether the seam is *worked* — a copy owned and unimproved is a copy.
 *
 *     Since batch R5 a **strategic** seam adds a second line to that: the copies
 *     the hex actually rolled, at `site.strategicCopyValue` each, tapered on
 *     what this empire can already spare. A unit holds its copy while it lives,
 *     so copies are army rather than a signature, and an eight-copy iron hill is
 *     a very different hex from a three-copy one. The whole shape is argued at
 *     `newResourceTerms`.
 *
 * Buying a tile changes where existing citizens work. It does not add a
 * citizen, so this delta carries no additional happiness demand.
 *
 * The stated crudeness: the delta is not re-asked of the whole town
 * (`assignCitizens` may shuffle three citizens rather than one), and the seam's
 * *signature* is not priced at all — a luxury's effect list is
 * `resourceEffects.ts`' to read and cannot be asked hypothetically, which is the
 * same note the great person's work carries.
 *
 * **What a hex is worth, and what it costs to ask** (batch X6). Everything above
 * is a fact about the *town* or about the *hex*, and none of it is a fact about
 * the empire — so the six town-level readings are taken once here (the context,
 * the poorest worked hex, the citizen's keep, the border's clock, the hex the
 * borders would take next, and the share that hex is owed) and the loop below
 * spends them. `quote` is the whole of the per-hex appraisal in one closure, so
 * the bounded walk and the unbounded one cannot fold a hex differently: they
 * choose which hexes are quoted and nothing else.
 */
function tileWants(
  state: GameState,
  ctx: ValueContext,
  city: City,
  standing: CityYields,
  /** The bank: gold, or faith under The Temenos, whose hexes also pay their faith. */
  currency: TileCurrency = 'gold',
): Want[] {
  const marked = currency === 'faith' ? faithHexYield(state, city.ownerId) : 0;
  // **The town's own reading, hoisted** (batch 9): a context is a fact about the
  // town — its shelves, its rites, its scoped cards, the faith it follows — and
  // it was being rebuilt for every worked hex and again for every hex on offer.
  // One reading, spent by both loops below.
  const here = cityContext(state, city);
  // The town's default sheet at its owner's age, the one `assignCitizens`
  // places a town with no focus by.
  const sheet = citizenWeightsFor(state, city.ownerId);
  // The poorest hex the town works today, hoisted per town: what a citizen
  // moving to bought ground would give up.
  let poorest: { score: number; yields: TileYield } | null = null;
  for (const at of city.workedTiles) {
    const tile = getTileAt(state.map, at.col, at.row);
    if (!tile) continue;
    const yields = foldTileLines(explainTileYield(tile, here));
    const score = yieldScore(yields, sheet);
    if (poorest === null || score < poorest.score) poorest = { score, yields };
  }
  // **The one hex a coin buys nothing but time on** — the hex this town's own
  // culture is about to claim for nothing (`bestExpansionTile`, the simulation's
  // own chooser). Buying *that* one gains its yield for the turns until the
  // claim and not a turn more, so it is charged the share of the horizon those
  // turns are; buying any other hex leaves the town permanently one hex ahead of
  // where its borders would have put it, and is charged nothing.
  //
  // The distinction is the whole of the honest reading: culture claims hexes in
  // its own preference order, so a coin spent on the hex at the head of that
  // order is a coin spent on *sooner*, and a coin spent anywhere else is a coin
  // spent on *more*.
  const horizon = planTurns(ctx);
  const wait = borderGrowth(state, city, standing).turns;
  const next = bestExpansionTile(state, city);
  const soonShare = wait === null ? 1 : Math.min(1, wait / horizon);
  // **What a hex bought moves toward the seat's open commissions** (bot batch
  // BP6, B12): one more hex owned, and one hex claimed. Facts about the seat,
  // not the hex, so read once a town. `null` for a seat with no such goal open.
  const owned = commissionPullTerm(ctx, { figure: 'hexesOwned', count: 1 });
  const claimed = commissionPullTerm(ctx, { occasion: 'hexClaimed', count: 1 });

  const quote = (tile: Tile, price: number | null): Appraisal | null => {
    const yields = foldTileLines(explainTileYield(tile, here));
    if (marked !== 0) yields.faith = (yields.faith ?? 0) + marked;
    const terms: ValueTerm[] = [];
    const beats = poorest === null || yieldScore(yields, sheet) > poorest.score;
    if (beats) {
      const bag = bagOfTileYield(yields);
      if (poorest !== null) {
        const worst = bagOfTileYield(poorest.yields);
        for (const voice of VOICES) {
          const had = worst[voice];
          if (had !== undefined) bag[voice] = (bag[voice] ?? 0) - had;
        }
      }
      terms.push(
        nest(
          poorest === null
            ? `what (${tile.col},${tile.row}) would pay ${city.name}`
            : `what (${tile.col},${tile.row}) pays over the poorest hex ${city.name} works today`,
          explainYields(bag, ctx),
        ),
      );
    } else {
      terms.push({
        label: `no citizen of ${city.name} would move to (${tile.col},${tile.row}) today`,
        value: 0,
      });
    }
    terms.push(...newResourceTerms(ctx, ctx.realm, tile.resource, 'on the hex', tileCopies(tile)));
    // **One more hex owned** (bot batch BP6, B12), for a goal that counts the
    // hexes in the borders (The Domesday Survey). Inside the hex's own worth,
    // so the claim share below scales it: a hex the borders would claim soon
    // anyway is one sooner, not one more.
    if (owned !== null) terms.push(owned);
    const owed = next !== null && next.col === tile.col && next.row === tile.row;
    const share = owed ? soonShare : 1;
    const claim: ValueTerm = {
      label: owed
        ? `× ${Math.round(share * 100) / 100} — ${city.name}'s borders would claim this very hex in ` +
          `${String(wait)} turns anyway, against a ${horizon}-turn horizon`
        : `× 1 — its borders are pointed elsewhere, so this hex is one more rather than one sooner`,
      value: share,
      op: 'mul',
    };
    // **What the seat's cards pay once for buying it** (Commerce batch T9,
    // Land Speculation's culture on a hex with a resource): after the claim
    // share and not scaled by it, because the borders claiming the hex fire no
    // rider. Only the coin's purchase pays it. See `hexPurchaseRiderTerm`.
    const rider = price === null ? null : hexPurchaseRiderTerm(ctx, tile, price);
    // **A hex claimed** (bot batch BP6, B12), for a goal that counts hexes
    // bought, given by an outpost or a cleared camp (The Wide Country). After
    // the claim share, as the rider is: the borders claiming a hex count
    // nothing toward it.
    const folded = appraise([
      nest(`the hex at (${tile.col},${tile.row})`, appraise(terms)),
      claim,
      ...(rider === null ? [] : [rider]),
      ...(claimed === null ? [] : [claimed]),
    ]);
    return folded.total <= 0 ? null : folded;
  };

  const wants: Want[] = [];
  for (const offer of pricedOffers(state, ctx, city, quote, currency)) {
    wants.push({
      label: `the hex at (${offer.col},${offer.row}) for ${city.name}`,
      currency,
      price: offer.price,
      worth: offer.worth.total,
      delay: 0,
      terms: offer.worth.terms,
      outOfReach: false,
      ground: { cityId: city.id, col: offer.col, row: offer.row },
    });
  }
  return wants;
}

/** Is this project's ten-turn effect on this town now? */
export function holdsProject(state: GameState, city: City, id: ProjectId): boolean {
  return city.timed?.some((entry) => entry.card === id && entry.expiresTurn > state.turn) === true;
}

/** What The Temenos pays on a hex bought with faith, off its own row. */
function faithHexYield(state: GameState, playerId: number): number {
  let faith = 0;
  for (const { effect } of effectsOfKind(state, playerId, 'pays')) {
    if (effect.where === 'hex' && effect.on?.test === 'boughtWithFaith') faith += effect.faith ?? 0;
  }
  return faith;
}

/** A hex this town may buy, with the ladder's price and the arm's appraisal. */
interface PricedHex {
  col: number;
  row: number;
  price: number;
  worth: Appraisal;
}

/**
 * **The bound, and the measurement that asked for it** — batch X6
 * (`docs/audit/bot-pass-2.md`, Part 3). `tileWants` was the hottest arm in the
 * bot at **21% of a turn** and bought six hexes in a hundred and fifty, and the
 * profile says where the money went: not in folding a hex — that is a tile fold
 * and it is cheap — but in *asking the ladder about* one. `purchasableTiles`
 * prices and gates **every** unowned frontier hex of every town, and
 * `tilePurchaseError`'s writ clause reads `meterEffects`, which walks every town
 * of the empire and every luxury it holds (`explainHappiness` →
 * `controlledHoldings`, the walk the audit measured at 17% of the bot). Twenty
 * hexes a town, five towns, once a sitting: a hundred empire-wide happiness
 * walks to buy a hex once a decade.
 *
 * So the arm asks the expensive question of fewer hexes, in two cuts, and neither
 * of them changes what a quoted hex is worth:
 *
 *   · **a hex nobody would work and no seam sits on is not priced at all.** Its
 *     appraisal was already nought — the ground term is a printed zero and there
 *     is no seam beside it — and a want of nought was dropped one line later.
 *     `quote` returns `null` for it before the rule is asked anything. This is
 *     the cut that does the work: most of a town's frontier is ground its
 *     citizens would not move to. Since Commerce batch T9, a seat holding a
 *     card that pays on a hex bought asks the ladder's price first, because the
 *     card may pay a share of it (`hexPurchaseRiderTerm`); the ladder is the
 *     cheap half;
 *   · **the rest are ranked and the best `expansion.hexOffersPriced` of them are
 *     put to the rule.** The ranking is **worth per coin** — the book's own
 *     ordering, the very number `spendCommand` picks the top of — so what the
 *     bound drops is what the spend arm would have ranked last. The price is
 *     asked of all of them because the ladder is cheap (`explainTilePurchase`,
 *     2.4% of a turn against `tilePurchaseError`'s 13.3%); the *rule* is asked of
 *     the few.
 *
 * **Top-N by worth per coin rather than `bestExpansionTile`'s ring**, which was
 * the audit's own suggestion, and the reason is that the two rank by different
 * things: `expansionScore` is the *culture*'s preference (yield weights of its
 * own, a resource bonus, a ring penalty) and the book buys by worth per coin. A
 * first-copy silk three rings out is the most valuable hex on the frontier to this
 * arm and can sit nowhere near the hex the borders would take next. Ranking by
 * the book's own number cannot disagree with the book. `bestExpansionTile` is
 * still read — it is what tells a hex it is owed the *sooner* share — and it is
 * read once a town rather than once a hex.
 *
 * **Two of the rule's own clauses are asked here cheaply, and neither is the
 * authority.** The frontier (six neighbours and a tile-owner lookup) and the
 * purse (a price against what the seat holds) decide what is *asked about*;
 * `tilePurchaseError` decides what may be *bought*, and every offer that becomes
 * a want has been through it. They are asked twice rather than trusted once
 * because both are cheap and both would otherwise spend a slot on a hex the rule
 * was always going to strike — a hex off the frontier or beyond the treasury was
 * never a want under the old walk either. A want the rules would strike still
 * cannot reach the spend arm.
 */
function pricedOffers(
  state: GameState,
  ctx: ValueContext,
  city: City,
  quote: (tile: Tile, price: number | null) => Appraisal | null,
  currency: TileCurrency = 'gold',
): PricedHex[] {
  const owner = city.ownerId;
  // Whether a card of this seat pays on a hex bought (Commerce batch T9).
  const riders = holdsHexPurchaseRider(ctx);
  const { map } = state;
  // The sweep reading of who owns a hex, hoisted for exactly this loop's lifetime
  // (`tileOwnerField`'s own rule): `state.tileOwner` holds a **town's** id, and
  // the frontier is an empire's.
  const owners = tileOwnerField(state);
  // What the seat may spend on a hex, credit included (`purseOf`, Commerce
  // batch T9), which is what `tilePurchaseError` asks.
  const seat = playerById(state, owner);
  const purse = seat === undefined ? 0 : purseOf(state, seat, currency);
  const asked: (PricedHex & { index: number; rank: number })[] = [];
  // The town's own reach (`workRadiusOf`, The Common Domain since Expansionist
  // batch E3), the same one the purchase gate asks.
  for (const tile of workRadiusTiles(state, city)) {
    const index = tileIndex(map, tile.col, tile.row);
    if (state.tileOwner[index] !== null) continue;
    if (!atTheFrontier(map, owners, owner, tile)) continue;
    // The price first where a card pays on the hex bought (Commerce batch T9,
    // Land Speculation), because what it pays is read off the price. The two
    // cuts are the same cuts either way, asked in the other order; a seat with
    // no such card asks the ladder only of the hexes it quotes, as before.
    let price: number | null = null;
    if (riders) {
      price = tilePurchasePrice(state, owner, city.id, { col: tile.col, row: tile.row });
      if (price > purse) continue;
    }
    const worth = quote(tile, price);
    if (worth === null) continue;
    if (price === null) {
      price = tilePurchasePrice(state, owner, city.id, { col: tile.col, row: tile.row });
      if (price > purse) continue;
    }
    asked.push({
      col: tile.col,
      row: tile.row,
      price,
      worth,
      index,
      rank: worth.total / Math.max(1, price),
    });
  }
  // Worth per coin, then the board's own order — `worthPerCoin`'s comparison and
  // `purchasableTiles`' tie-break, so two hexes of the same bargain are chosen
  // between by the map rather than by the walk.
  asked.sort((a, b) => b.rank - a.rank || a.index - b.index);
  const cap = Math.max(0, Math.round(ctx.ai.expansion.hexOffersPriced));
  const kept: (PricedHex & { index: number })[] = [];
  for (const offer of asked.slice(0, cap)) {
    const cell = { col: offer.col, row: offer.row };
    if (tilePurchaseError(state, owner, city.id, cell, currency) !== null) continue;
    kept.push(offer);
  }
  // Back into the board's order before they are pushed, so the book's rows sit
  // where they always sat and a tie between two hexes breaks where it always did.
  kept.sort((a, b) => a.index - b.index);
  return kept;
}

/**
 * Does this hex touch ground this empire already holds? `tilePurchaseError`'s
 * frontier question, asked cheaply so the expensive one is asked of fewer hexes
 * (batch X6). It narrows what is *asked*; it permits nothing, and the offers it
 * lets through still go to the rule before any of them becomes a want.
 *
 * The owner reading is the field's rather than the raw array's for the reason
 * `tileOwnerField` gives: a hex records the **town** that claimed it, and a
 * frontier is an empire's — a hex wedged between two of your own towns is
 * frontier however it was claimed.
 */
function atTheFrontier(
  map: GameMap,
  owners: TileOwnerField,
  playerId: number,
  tile: Tile,
): boolean {
  for (const neighbour of neighborTiles(map, tileHex(tile))) {
    if (owners.at(tileIndex(map, neighbour.col, neighbour.row)) === playerId) return true;
  }
  return false;
}

/**
 * **Gold's bridge role, as a term on the row it bridges** — the batch-1 deferral,
 * closed in batch 3 (`docs/bot-priorities.md`).
 *
 * A university delivered by the purse is a university nobody has to spend a
 * dozen turns raising, so every step of the chain from that one onward starts
 * paying that much sooner. `chainCompression` is that difference, read off the
 * chain object the context already carries rather than recomputed, and it prints
 * the turns it bought.
 *
 * **A term rather than a second row**, which is the one place this departs from
 * the spec's wording and does so deliberately: the purchasing plan already walks
 * every building in every town, so a chain step for sale is *already* a row here.
 * A second row naming the same coins in the same town would be the same purchase
 * ranked twice, and `shadowPrices` takes a **maximum over the rows** — a
 * duplicate would quietly raise the price of gold on the strength of a want the
 * empire has only one of.
 *
 * A town that already holds the row is skipped: it is not a town the step is owed
 * by, and buying it there is not a thing the rules allow anyway.
 */
function bridgeTerm(ctx: ValueContext, city: City, id: BuildingId): ValueTerm | null {
  if (city.buildings.includes(id)) return null;
  const found = chainStepFor(ctx.chains, 'building', id);
  if (found === null) return null;
  const compression = chainCompression(found.chain, found.step, ctx);
  if (compression.terms.length === 0) return null;
  return nest(
    `it buys the ${techDef(found.chain.goal).name} engine the turns this town would have spent raising it`,
    compression,
  );
}

/**
 * **The wages, as a want** — the one survivor of the old spending knobs
 * (`solvency.reserveTurnsOfUpkeep`), and it is a want rather than a floor
 * because that is what it always was.
 *
 * Its worth is what the coins it covers are worth *as a lump*, which puts its
 * worth per coin at exactly the prior: holding a coin is worth what the table
 * says a coin is worth, no more and no less. Everything the book can buy is
 * measured against that line, so an empire buys when a purchase beats holding
 * and holds when it does not — which is the sentence `goldSpendAbove` was
 * spelling with a constant.
 *
 * It also anchors the **floor of gold's price** in any empire that owes
 * anything at all, which is why an empire with nothing to buy still does not
 * price a coin at nothing.
 */
function wageReserveRow(ctx: ValueContext, reserve: number): Want | null {
  if (reserve <= 0) return null;
  const terms: ValueTerm[] = [
    nest('what the wages these coins cover are worth', explainLump({ gold: reserve }, ctx)),
  ];
  return {
    label: `${Math.round(reserve)} gold held against the standing bill`,
    currency: 'gold',
    price: reserve,
    worth: foldTerms(terms),
    delay: 0,
    terms,
    outOfReach: false,
    holding: 'wages',
  };
}

/**
 * **The wage of a soldier the gold cannot pay for, as a want** (batch BP1,
 * `docs/flags.md` (ooooooo) P2). The user: *"the bot should plan ahead about how
 * many soldiers its able to support, and put greater weight on gold when it's
 * needed for soldiers"*.
 *
 * The levy says how many soldiers this seat wants (`levyReading`), and the
 * forecast says how many more its gold can pay for (`soldiersCarried`). When the
 * levy wants more than the gold pays for, one more coin a turn of income is what
 * the next soldier is waiting for. So this row holds coins toward that soldier's
 * wage, and its worth is what that soldier would be worth to the levy: the
 * soldier's own worth (`explainSoldier`) less the share of the levy the gold
 * already pays for, the build arm's own charge (`military.levySurplusSlope`).
 *
 * It is a hold row, like the wage cover above it, and it reaches the rest of the
 * bot through the one mechanism that moves the worth of gold: the shadow price
 * is the best worth per coin in this book (`priceOf`). Its price is the wage
 * over `score.lumpTurns` turns, the exchange rate between a coin once and a coin
 * a turn, so its worth per coin a turn is the soldier's worth over its wage.
 * The band (`priorities.priceBandHigh`) is what keeps that from running away.
 * The spend arm reads it as a bar as well: a seat whose levy is waiting on its
 * income holds its coins, and the treasury it keeps is part of what the
 * forecast lets it pay for.
 *
 * No row when the levy is met, when the gold pays for all of it, or when the
 * seat has no soldier it could raise.
 */
function armyWageRow(ctx: ValueContext, inputs: WantInputs): Want | null {
  const levy = inputs.levy;
  if (levy.wanted <= levy.held) return null;
  const recruit = inputs.recruit();
  if (recruit === null || recruit.wage <= 0) return null;
  const carried = soldiersCarried(inputs.army, recruit.wage, ctx.ai);
  const paid = Math.max(0, levy.held + Math.max(-levy.held, carried));
  if (paid >= levy.wanted) return null;
  const share = Math.max(0, 1 - (paid / levy.wanted) * ctx.ai.military.levySurplusSlope);
  if (share <= 0 || recruit.worth.total <= 0) return null;
  const terms: ValueTerm[] = [
    nest(`what a ${recruit.name} is worth`, recruit.worth),
    {
      label:
        `× ${round(share)}: the levy wants ${round(levy.wanted)} soldiers and the gold pays for ` +
        `${round(paid)} (${round(inputs.army.net)} gold a turn, ${inputs.army.treasury} in hand)`,
      value: share,
      op: 'mul',
    },
  ];
  const lump = incomeTurns(ctx);
  return {
    label: `the wage of a ${recruit.name} the levy wants and the gold cannot pay: ${recruit.wage} gold a turn`,
    currency: 'gold',
    price: recruit.wage * lump,
    worth: foldTerms(terms),
    delay: 0,
    terms,
    outOfReach: false,
    holding: 'army',
  };
}

// --- the faith plan ---------------------------------------------------------

/**
 * **What this empire would do with a point of faith** — the god it has not
 * consecrated, the religion it has not founded, and whatever else the faith
 * bank is priced in, town by town.
 *
 * The appetite that used to be an *order* (`faithAppetiteOrder`, ranks 0/1/2
 * over two lowered thresholds) is now a *worth*, and the ranking falls out of
 * the arithmetic: the ladder's first rung carries `religion.prophetTechValue`
 * for forty faith and a prophet that would found a religion carries what the
 * founding would pay — floored at that same appetite — for a hundred and twenty,
 * so the god sorts above the faith exactly while there is no god, which is the
 * order the ladder used to hand-write.
 *
 * The restraint the ladder also carried — *take the god first and save for the
 * prophet* — is the saving row's job and is better for it: an empire whose faith
 * rate can reach the prophet inside the horizon holds for it, and one whose rate
 * cannot is no longer told to bank faith for eighty turns against a price it
 * will never see. **What the ladder is about to spend is taken off that saving**
 * (batch H12, ruling i): a rung is charged at the deal, by the phase, with no
 * decision asked of anybody.
 *
 * A row this empire already has one of is left out of the book **only where its
 * worth cannot count them** (batch X3, and see `alreadyCounted`): a second
 * prophet standing beside an idle first is faith that bought nothing, and that
 * is what the bar was written for — but the same bar was refusing a second
 * Templar for ever, in an empire whose levy was ten soldiers short. A soldier
 * and a settler are priced by readings that already know how many this empire
 * holds, so for those two the count is a charge rather than a door.
 */
function faithPlan(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  inputs: WantInputs,
  folds: TownFolds = townFolds(state, player),
): Want[] {
  const wants: Want[] = [];
  const towns = folds.towns;
  const noPantheon = player.pantheon.beliefs.length === 0;
  const unfounded = !hasFoundedReligion(state, player.id);
  // **How far off the god is**, for the one row whose wait is another row (see
  // `faithRowTerms`). Asked once for the whole plan rather than per town.
  const godTurns = noPantheon ? turnsToFirstGod(state, player, inputs.faithRate, ctx) : 0;
  // What a preacher could still spread, read once for the book (`missions.ts`).
  const spread: SpreadReading = {
    prospects: missionProspects(state, player, ctx),
    inHand: missionsInHand(state, player.id),
  };

  for (const id of UNIT_TYPE_IDS) {
    const def = unitDef(id);
    // A **withdrawn** row is out of the book entirely: the augur's own bank
    // refuses it (`purchaseError`), and a want the purse can never reach would
    // be a saving row banking faith for ever against a price nobody sells.
    if (def.retired === true) continue;
    // **The bar, narrowed to the rows it was written for** (batch X3). See
    // `alreadyCounted`: a row whose worth already reads how many of it this
    // empire holds is charged for the ones standing, not refused because of them.
    const standing = ownsAny(state, player.id, id);
    if (standing && !alreadyCounted(def)) continue;
    // A prophet that waits to found is the founding. A second one adds nothing.
    if (standing && def.prophesies === true && unfounded) continue;
    // **A row that gold also sells is priced as the gold book prices it** (the
    // user, 2026-12-28: *"the faith should use the same system that gold uses for
    // prioritizing purchases"*). Only a row that faith alone sells has terms of
    // its own below.
    const faithOnly = def.purchase?.currency === 'faith';
    for (const city of towns) {
      const item: PurchasableItem = { kind: 'unit', id };
      // A row the faith bank does not price at all answers `null` here before
      // any gate is asked, which is what keeps this loop cheap: the treasury's
      // rows fall out on the first question.
      if (explainPurchaseCost(state, player.id, city.id, item, 'faith') === null) continue;
      const reach = reachOf(state, player, city, item, 'faith');
      if (reach === null) continue;
      if (!faithOnly && def.foundsCity !== true) {
        // Gold sells no worker, so a worker is priced as the build list prices it.
        const worth = def.charges === undefined ? inputs.soldierWorth(city, id) : inputs.workerWorth(city, id);
        if (worth === null) continue;
        wants.push(
          want(`${def.name} at ${city.name}`, 'faith', reach, city, item, [
            nest('what this piece is worth to this town', worth),
          ]),
        );
        continue;
      }
      wants.push(
        want(
          `${def.name} at ${city.name}`,
          'faith',
          reach,
          city,
          item,
          faithRowTerms(state, player, ctx, {
            id,
            city,
            standing,
            spread,
            prophet: def.prophesies === true,
            apostle: def.proclaims === true,
            founder: def.prophesies === true && unfounded,
            noPantheon,
            godTurns,
            levy: inputs.levy,
            settler: def.foundsCity === true ? () => inputs.settlerWorth(city) : null,
          }),
        ),
      );
    }
  }

  // **The faith bank a building opens** (the Almshouse's civilians, the
  // Reliquary's rows) **and the four faith houses sold out of it** (batch B3:
  // the Mosque, the Wat, the Gurdwara, the Dar-e Mehr, each bought with faith
  // and only in a town that keeps the faith that opened it).
  // `explainPurchaseCost` answers `null` unless the row and the town open the
  // bank between them, so the whole clause is the sim's own and this loop costs
  // one question per row in an empire that has neither.
  //
  // **The row is the gold loop's row, line for line** (batch X3), and that it
  // was not is the audit's finding 3. This loop folded `explainBuildingRow` and
  // the upkeep and stopped — and `explainBuildingRow` is *what a row gives
  // beyond a yield*, so a Gurdwara's kitchen and its school and its faith were
  // worth nothing at all to the book that was supposed to be buying it. A Mosque
  // read its one writ; a Dar-e Mehr read a percentage of a faith line the fold
  // never took. The gold loop had asked the right question since batch 1 — what
  // would this town actually *make* with it, `foldCity` asked hypothetically and
  // staged by the real arithmetic — and the asymmetry between two loops pricing
  // the same shelf was the whole of the defect. The hypothetical is the sitting's
  // (`townFolds`): where both books enumerate one row in one town it is folded
  // once, so the second question is free.
  for (const id of BUILDING_IDS) {
    const upkeep = buildingUpkeepFor(state, player.id, id);
    for (let index = 0; index < towns.length; index++) {
      const city = towns[index]!;
      const item: PurchasableItem = { kind: 'building', id };
      if (explainPurchaseCost(state, player.id, city.id, item, 'faith') === null) continue;
      const reach = reachOf(state, player, city, item, 'faith');
      if (reach === null) continue;
      const delta = yieldDelta(folds.with(index, id), folds.standing(index));
      const terms: ValueTerm[] = [
        nest('what this town would actually make with it', explainYields(delta, ctx)),
        nest('what its row gives beyond a yield', explainBuildingRow(id, ctx, city)),
        nest('its standing maintenance', explainUpkeepCost(upkeep, ctx), 'sub'),
      ];
      // The bridge and the race are the gold row's other two terms, and they are
      // here for the same reason the delta is: a shelf that shortens a chain or
      // mints a bead does so whichever bank paid for it, and a second loop that
      // read a row differently is exactly what this batch came to close.
      const bridge = bridgeTerm(ctx, city, id);
      if (bridge !== null) terms.push(bridge);
      const race = raceTerm(ctx, { kind: 'building', id });
      if (race !== null) terms.push(race);
      const bought = commissionPullTerm(ctx, { occasion: 'buildingPurchased', count: 1 });
      if (bought !== null) terms.push(bought);
      const completion = ordinaryBuildingPullTerm(ctx, id);
      if (completion !== null) terms.push(completion);
      wants.push(want(`${buildingDef(id).name} at ${city.name}`, 'faith', reach, city, item, terms));
    }
  }

  // The great people and the technology faith may buy (Sacred Patronage, The Commendams).
  wants.push(...personWants(state, player, ctx, 'faith'));
  const research = researchWant(state, player, ctx, 'faith');
  if (research !== null) wants.push(research);

  // **The hexes faith may buy** (The Temenos, The Commendams), as the gold book prices them.
  if (faithMayBuyHexes(state, player.id)) {
    for (const [index, city] of towns.entries()) {
      if (!city.puppet) wants.push(...tileWants(state, ctx, city, folds.standing(index), 'faith'));
    }
  }

  // **What only gold bought before The Commendams**: a project and a route.
  if (faithPaysForGold(state, player.id)) {
    wants.push(...projectWants(state, player, ctx, towns, 'faith'));
    const route = routeWant(state, player, ctx, 'faith');
    if (route !== null) wants.push(route);
  }

  // **The faith ladder** (schema 71): the consecration nobody has to walk to.
  const ladder = ladderPlan(state, player, ctx, inputs);
  for (const row of ladder) wants.push(row);
  // **The rites** (schema 72): a town's verb, bought out of this same bank and
  // ranked against everything else in it by worth per coin.
  for (const row of ritePlan(state, player, ctx)) wants.push(row);
  // **The great rite** (2026-11-26): the same bank, one rite in every town.
  for (const row of greatRitePlan(state, player, ctx)) wants.push(row);

  // **The ladder spends at the deal** (ruling i, schema 80), so the faith it is
  // about to take is not faith anything else may save — batch H12. An empire one
  // rung short of a consecration will have the rung taken out of its bank by the
  // `religion` phase the instant it covers it, with no decision asked of anybody;
  // a saving row that counted that faith toward a prophet would be forecasting a
  // bank the simulation has already spoken for, and the empire would then hold
  // for a price it never reaches. Nought while a hand is pending: the rung it
  // carries was paid when it was dealt, and the pool this reads is already the
  // charged one.
  const claim = ladderClaim(player, ladder);
  const spare = Math.max(0, bankOf(player, 'faith') - claim);
  for (const row of savingRows(wants, ctx, spare, inputs.faithRate)) {
    wants.push(row);
  }
  return wants;
}

/**
 * **What the ladder is about to take out of this bank** — the next rung's price
 * while a rung is open, nought otherwise.
 *
 * Read off the ladder plan's own row rather than re-asked, so the number the
 * saving rows discount by and the number the book prices the rung at cannot
 * disagree; a plan with no row is an empire the ladder cannot deal to at all
 * (`ladderPlan`'s own three refusals), and nothing is owed.
 */
function ladderClaim(player: Player, ladder: readonly Want[]): number {
  if (player.pantheon.pending !== undefined) return 0;
  let owed = 0;
  for (const row of ladder) owed = Math.max(owed, row.price);
  return owed;
}

/**
 * **What the next rung of the faith ladder is worth** — `draftPlan`'s shape one
 * currency over (schema 71, `docs/history/fewer-things.md` §3).
 *
 * A rung is not a purchase: nothing is bought, the offer opens on its own when
 * the bank crosses the threshold and the pick takes the faith. But that is
 * exactly what a *draft* is on the other ladder, and `draftPlan` already prices
 * one — so this is the same three lines: what the hand would deal, over the
 * pool it is dealt from, discounted by how long the bank still has to fill.
 *
 * Two crudenesses, both written down rather than hidden:
 *
 *   · **the best god in the pool, not the best of the hand.** `expectedBestOrder`
 *     does the distribution properly for Orders and is typed to them; the belief
 *     bag is small and every god in it is permanent, so the ceiling is a fair
 *     stand-in and it errs high by exactly the width of a three-card hand.
 *   · **the first god's appetite is now here** (schema 74). It was the augur's
 *     row until the augur was withdrawn, and the ladder is the only way to a
 *     first god; counting it in both places would have the bot value faith twice for
 *     one god.
 *
 * Empty for an empire the ladder cannot deal to at all — no open slot, an offer
 * already outstanding, an empty bag — which is `planFaithRung`'s own answer,
 * asked with the bank set aside so a rung that is merely unaffordable still
 * prints (that is the whole point of a want: it is what the faith is *for*).
 */
function ladderPlan(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  inputs: WantInputs,
): Want[] {
  if (player.pantheon.pending !== undefined) return [];
  if (!hasOpenBeliefSlot(state, player.id)) return [];
  const pool = beliefPool(state, player);
  if (pool.length === 0) return [];

  const cost = nextFaithRungCost(player);
  let best: Appraisal | null = null;
  for (const id of pool) {
    const folded = explainEffects(beliefDef(id).effects ?? [], ctx);
    if (best === null || folded.total > best.total) best = folded;
  }
  if (best === null) return [];

  const bank = bankOf(player, 'faith');
  const delay = Math.max(0, cost - bank) / Math.max(1, inputs.faithRate);
  const terms: ValueTerm[] = [
    nest(
      // Since batch R2a the bag holds every live god this empire lacks, a
      // rival's gods included, so the label says whose gods are left out.
      `the best of the ${pool.length} god${pool.length === 1 ? '' : 's'} this empire does not hold`,
      best,
    ),
  ];
  // **The first god's appetite, moved here** (schema 74, the C1 debt closed).
  // The augur's row carried `religion.prophetTechValue` for "this empire holds
  // no belief at all" and the augur is withdrawn; the ladder is the only way to
  // a first god now, so the appetite is the ladder's. Counted once, on the first
  // rung only, exactly as it was counted once on the augur.
  if (player.pantheon.beliefs.length === 0) {
    terms.push({
      label: 'the first god — this empire holds no belief at all',
      value: ctx.ai.religion.prophetTechValue,
    });
  }
  terms.push(delayTerm(delay, ctx, 'the faith has still to fill'));
  const folded = appraise(terms);
  return [
    {
      label: `the next consecration (rung ${player.pantheon.rungs + 1})`,
      currency: 'faith',
      price: cost,
      worth: folded.total,
      delay,
      terms: folded.terms,
      outOfReach: bank < cost,
    },
  ];
}

/**
 * What a faith row is worth, by the markers on it — never by its name, which is
 * the discipline `src/sim/` keeps and a reader of the same tables has no
 * business breaking.
 *
 * **Batch H12 gave the two clergy rows a reading of their own.** They used to
 * meet one constant apiece: a prophet was `religion.prophetTechValue` and an
 * apostle was worth the faith it cost, which is the same sentence as *"this bot
 * cannot see what either of them does"*. What they do is now priced through the
 * evaluators everything else in the book goes through:
 *
 *   · **a prophet is the best of the acts it could perform** (`prophetTerms`) —
 *     founding a faith, drawing another rung of one already founded, or raising
 *     a further holy site where its arm would raise one (since bot batch BP10;
 *     the rite over the whole realm is no longer priced, because no arm of this
 *     bot says it). Its two charges buy **one** of the acts this
 *     book prices — founding and deepening take both (`chargeCostOf`,
 *     `rules.religion.prophetCosts`) — so its worth is the best of them and not
 *     their sum;
 *   · **an apostle is the relic it would leave** (`explainRelic`), which is a
 *     shelf paying a stated trickle in a town that has topped out a cathedral.
 *     Its other two charges stay stand-ins and say so;
 *   · **everything else** is worth exactly the faith it costs, which puts it
 *     level with holding — the inquisitor's purge is the one row left there, and
 *     a purge is a negative lump on somebody else's tide, which this bot has no
 *     reading of in this currency.
 *
 * The **appetite is a floor now, not the price** (see `prophetTerms`). And the
 * `firstGod` clause is gone with the augur: no row consecrates any more, the
 * ladder is the only way to a first god, and its appetite is `ladderPlan`'s.
 *
 * **Batch X3 dispatches the last clause on the row's markers**, the way
 * `unitRoleValue` dispatches the queue's. *"Worth at least the faith it costs"*
 * was written as the floor under an unreadable row and it had quietly become the
 * price of the two most readable rows in the bank: a Knights Templar — a
 * twelve-strength heavy horse that rides as whatever the empire's best is
 * (`UnitMirrorSpec`) — and every ordinary soldier a Reliquary or a Cathedral
 * puts on sale. A lump of its own price is a number that is a function of the
 * price and of nothing else: double the price and the piece is worth twice as
 * much, which is the one thing a piece is certainly not. So the clause asks the
 * markers first, and the fall-through is what it was written to be — the floor
 * under a row nothing here can read:
 *
 *   · **`isCombatant`** → `explainSoldier`, the very fold the queue prices a
 *     spear by, plus the mirror it fights as (`mirrorTerm`) and the levy it is
 *     the next of (`levyTerm`);
 *   · **`foundsCity`** → the expansion chain, which is `unitRoleValue`'s whole
 *     answer for a settler and is right for one bought out of an Almshouse for
 *     exactly the same reason: a settler makes nothing anywhere, and the town it
 *     founds is what the chain prices;
 *   · **a hull** falls through with the rest. This bot has no opinion about
 *     ships (`unitRoleValue` refuses one outright), and a naval row priced as a
 *     soldier would be a fleet bought by a landlocked empire.
 */
function faithRowTerms(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  row: {
    id: UnitTypeId;
    /** Whether this empire already holds one of these. */
    standing: boolean;
    spread: SpreadReading;
    /** The town the row is bought in. */
    city: City;
    prophet: boolean;
    apostle: boolean;
    founder: boolean;
    noPantheon: boolean;
    godTurns: number;
    levy: LevyReading;
    /** A settler's worth in this town (`WantInputs.settlerWorth`), for a row that founds. */
    settler: (() => ValueTerm[]) | null;
  },
): ValueTerm[] {
  const def = unitDef(row.id);
  const charges = Math.max(1, def.charges ?? 1);
  if (row.prophet) return prophetTerms(state, player, ctx, row, charges);
  if (row.apostle) {
    // The relic is for the first apostle. One that already stands will leave it.
    const relic = row.standing ? null : explainRelic(state, player, ctx);
    const terms = relic === null ? [] : [nest(`the relic it would leave at ${relic.town}`, relic.worth)];
    return [...terms, ...missionTerms(state, player, ctx, row, charges - (relic === null ? 0 : 1))];
  }
  if (def.purges === true) {
    const best = purgeProspects(state, player, ctx)[0];
    // One purge is priced and not every charge: the second finds most of the
    // same citizens already turned.
    return best === undefined ? [] : [nest(`a purge at ${best.city.name}`, best.worth)];
  }
  if (isCombatant(def) && def.category !== 'naval') {
    const soldier = appraise([
      nest('what this piece is worth as a soldier', explainSoldier(row.id, ctx)),
      ...mirrorTerm(state, player, ctx, row.id),
    ]);
    return [
      nest('what this soldier is worth', soldier),
      levyTerm(soldier.total, row.levy, ctx.ai.military.levySurplusSlope),
    ];
  }
  if (def.foundsCity === true && row.settler !== null) return row.settler();
  // Nothing here prices this row, so it is worth nothing and is not bought.
  return [];
}

/** What a preacher could still spread: the towns that would take a mission, and the missions in hand. */
interface SpreadReading {
  prospects: readonly MissionProspect[];
  inHand: number;
}

/**
 * **The missions a preacher bought in this town would open**, one term each: the
 * best towns it could go to, after the ones that preachers in hand will take.
 * So each further preacher is worth less, and the last is worth nothing.
 */
function missionTerms(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  row: { id: UnitTypeId; city: City; spread: SpreadReading },
  charges: number,
): ValueTerm[] {
  const { prospects, inHand } = row.spread;
  if (charges <= 0 || prospects.length <= inHand) return [];
  const from = getTileAt(state.map, row.city.col, row.city.row);
  if (!from) return [];
  const missions = Math.floor(charges / Math.max(1, RULES.religion.missionCharges));
  return rankMissions(state, player, ctx, prospects, from, unitDef(row.id).movement)
    .slice(inHand, inHand + missions)
    .map((prospect) => nest(`a mission in ${prospect.city.name}`, prospect.worth));
}

/**
 * **Does this row's own worth already count the ones this empire holds?**
 *
 * The question `ownsAny` was standing in for, asked honestly. A prophet is spent
 * whole on one act and a second one standing beside an idle first is faith that
 * bought nothing. Since 2026-12-28 a preacher is priced by its missions, less the
 * ones preachers in hand will open, so the count is in its worth too. A **soldier** and a **settler** are not: what a soldier is worth is
 * `explainSoldier` less the levy already standing, and what a settler is worth is
 * the expansion chain, whose steps drop out as they are realised. Both readings
 * fall to nothing on their own when the empire has enough, and both of them were
 * being refused at the door instead — which is why a Templar was a thing this bot
 * bought once a game at most, whatever the war looked like.
 *
 * A hull is deliberately not on this list: it falls to the lump, and a lump is
 * not a count.
 */
function alreadyCounted(def: ReturnType<typeof unitDef>): boolean {
  if (def.foundsCity === true) return true;
  // A preacher is worth the missions left after the ones in hand (`missionTerms`).
  if (def.proclaims === true || def.prophesies === true) return true;
  return isCombatant(def) && def.category !== 'naval';
}

/**
 * **The horse a mirroring row fights as** — nothing, for every row that mirrors
 * none.
 *
 * `UnitDef.mirrors` (batch B2) says a Knights Templar is worth whatever mounted
 * row the age has taught this empire, and `realiseItem` makes that true by
 * *stamping* the difference on the piece the day it is called. So the roster's
 * own `combatStrength` — the figure `explainSoldier` reads — is the floor of what
 * a Templar is, not the whole of it, and a book that read the floor was pricing a
 * knight as a light horseman.
 *
 * Two readings of the simulation's, and no third of this file's: `mirrorRowFor`
 * answers *which* row (the tree's gate, a bank's rows excluded, so the mirror
 * never measures itself) and `unitStampStrength` reads what a stamp is worth in a
 * fight. The stamp itself is composed here the way `realiseItem` composes it, and
 * that is the one clause of the rules this restates — written down as the
 * coupling it is, and pinned by a test that calls a Templar on a board and
 * compares the piece the simulation actually stamps against the strength this
 * term prints.
 */
function mirrorTerm(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  id: UnitTypeId,
): ValueTerm[] {
  const mirrored = mirrorRowFor(state, player.id, id);
  if (mirrored === null) return [];
  const stamp = { strength: unitDef(mirrored).combatStrength - unitDef(id).combatStrength };
  const lift = unitStampStrength({ type: id, stamp });
  if (lift === 0) return [];
  return [
    {
      label:
        `it rides as the ${unitDef(mirrored).name} this empire could raise today — ` +
        `${lift > 0 ? '+' : ''}${lift} strength × ${ctx.ai.weights.military}`,
      value: lift * ctx.ai.weights.military,
    },
  ];
}

/**
 * **What the levy still wants, charged as the queue charges it** — the surplus,
 * never the shortfall (`unitRoleValue`'s own shape, batch 4's wage-aware levy).
 *
 * At an empty levy it is nothing and the piece is worth exactly what it is worth;
 * at the levy it charges the whole of that back, so the next one has to beat a
 * rite on the strength of the emergency alone; past it the charge keeps growing,
 * so an army nobody needs prices itself out one purchase at a time. That is the
 * arithmetic that replaces `ownsAny`'s door for a soldier: a second Templar is
 * worth what the levy still wants, and a fifth is worth less than holding.
 *
 * The reading is `bot.ts`' — handed in through `WantInputs` rather than
 * recomputed, for `soldierWorth`'s stated reason exactly. A levy this file
 * counted for itself would be a levy the town and the bank could disagree about.
 */
function levyTerm(worth: number, levy: LevyReading, slope: number): ValueTerm {
  const surplus = levy.wanted <= 0 ? 1 : levy.held / levy.wanted;
  return {
    label:
      `this empire wants ${round(levy.wanted)} soldier${levy.wanted === 1 ? '' : 's'} and holds ` +
      `${levy.held} — ${round(surplus * 100)}% of a levy already standing (${levy.note})`,
    // `military.levySurplusSlope` (E1a) — the queue's slope, read here too so
    // the purse and the town charge a full levy alike. One is the old slope.
    value: -worth * surplus * slope,
  };
}

/**
 * **What a prophet is worth: the best single thing it could do** — batch H12.
 *
 * A prophet carries two charges and every act this book prices spends both of
 * them: founding, deepening and a further site are the two-charge acts of the
 * ruled ladder (`chargeCostOf`, `docs/religion-v2.md`). So the honest price of
 * one is the best of its acts rather than the sum of them:
 *
 *   · **found the faith** (`explainFounding`) — the stones, the rungs the
 *     founding deals, the founder's trickle over the towns the tide would reach;
 *   · **deepen it** (`explainNextRung`) — one more follower or enhancer belief,
 *     priced by the evaluator a belief is always priced by;
 *   · **raise a further holy site** (`explainStones`, batch F3) — the other
 *     two-charge act of an empire that has already founded, and the cheapest
 *     thing on the sheet: a site is stones and a tide, never a rule. Since bot
 *     batch BP10 only in a town where the prophet's arm would raise one
 *     (`siteRaisableFrom`).
 *
 * **The rite over every town is not a prophet's act** since the ruling of
 * 2026-11-26: it is the great rite, which needs no prophet (`greatRitePlan`
 * prices it beside the town rites). So a prophet is never bought for it. Bot
 * batch BP10 had already stopped pricing it here, because no arm sent the old
 * `empireRite` act.
 *
 * **The appetite is the floor, not the price.** `religion.prophetTechValue` is
 * what this empire *says* a first faith is worth — it is the same number the
 * beeline leans on to open the door at all (`chain.ts`, `ValueContext.faithAppetite`)
 * — and the board's own reading of a founding is a rate of a dozen or two points
 * a turn against it. Adding the two would pay twice for one religion; replacing
 * the appetite with the reading would quietly withdraw the design addendum the
 * knob *is*, and the zealot's sheet with it. So the reading stands where it
 * beats the appetite and the appetite stands where it does not, printed as the
 * difference so a reader of the feed can see which one is talking.
 */
function prophetTerms(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  row: {
    id: UnitTypeId;
    city: City;
    founder: boolean;
    noPantheon: boolean;
    godTurns: number;
    standing: boolean;
    spread: SpreadReading;
  },
  charges: number,
): ValueTerm[] {
  const acts: { label: string; worth: Appraisal }[] = [];
  if (row.founder) {
    acts.push({ label: 'the faith it would found', worth: explainFounding(state, player, ctx) });
  } else {
    // A prophet that stands will take the rung or raise the site, so a second is
    // priced by its missions alone.
    const missions = missionTerms(state, player, ctx, row, charges);
    if (missions.length > 0) acts.push({ label: 'the missions it would open', worth: appraise(missions) });
    const rung = row.standing ? null : explainNextRung(state, player, ctx);
    if (rung !== null) acts.push({ label: `another rung of ${rung.faith}`, worth: rung.worth });
    // **The fourth act, since batch F3**: a prophet of an empire that already
    // has a faith may raise a *further* holy site. It is on the list so that a
    // faith with every rung taken still has something to want a prophet for, and
    // it is priced as the stones alone (`explainStones`) so it never outbids a
    // belief that is actually available.
    //
    // **Only where the prophet's arm would raise one** (bot batch BP10). A bought
    // prophet stands on the centre of the town that bought it, and the arm
    // raises a further site only on that town's ground, one step off the centre,
    // and only while the town holds no site (`prophetCommand`, `bot.ts`). Before
    // BP10 the stones were priced in every town, so a seat whose towns all held a
    // site kept buying prophets that then slept.
    if (!row.standing && siteRaisableFrom(state, player, row.city)) {
      const stones = explainStones(ctx);
      if (stones.terms.length > 0) acts.push({ label: 'a further holy site', worth: stones });
    }
  }
  // **No rite over every town**: that is the great rite since 2026-11-26, and
  // it needs no prophet (`greatRitePlan`), so a prophet is never worth buying
  // for it.

  let best: { label: string; worth: Appraisal } | null = null;
  for (const act of acts) {
    if (best === null || act.worth.total > best.worth.total) best = act;
  }

  const terms: ValueTerm[] =
    best === null
      ? []
      : [nest(`the best act this prophet has in it — ${best.label}`, best.worth)];
  if (!row.founder) return terms;

  // **The appetite, as the floor under a founding.** Printed as what it adds
  // rather than folded away, so the feed says whether the board or the sheet is
  // deciding — and nothing is added at all once the board reads higher.
  const appetite = ctx.ai.religion.prophetTechValue;
  const read = best === null ? 0 : best.worth.total;
  if (read < appetite) {
    terms.push({
      label:
        'the empire’s stated appetite for a first faith stands above the board’s own reading of it',
      value: appetite - read,
    });
  }
  // A prophet bought before any god is a prophet that cannot found: the ladder
  // has to deal a pantheon first, and how long that takes is `turnsToFirstGod`.
  if (row.noPantheon) terms.push(delayTerm(row.godTurns, ctx, 'the god comes first'));
  return terms;
}

/**
 * **What founding a religion is worth** — the ruling of 2026-09-07 (item bb),
 * priced in four lines and no constants of this file's own.
 *
 *   · **the stones themselves.** A holy site is an improvement like any other and
 *     pays what its row pays (`improvementYield`), read off the improvement
 *     table's own inverse (`workForFamily('prophet')`) rather than by name;
 *   · **the rungs the founding deals.** `plantHolySiteAt` deals a belief hand and
 *     owes a second, both out of the follower bag, and a belief is priced as a
 *     choice (`explainBeliefChoice`, `value.ts`), the reading the belief offer
 *     reads. The best two of the bag, because two hands cannot deal one belief
 *     twice;
 *   · **the founder's trickle.** `RELIGION.founderTrickle` is a pair of ordinary
 *     `pays` count rows and they are read as ordinary rows
 *     (`explainForecastCount`) — the board's own count is nought for an empire
 *     with no faith, so the count handed in is the tide's reach;
 *   · **the tide's reach** is what supplies that count: the foreign towns a holy
 *     site raised here could press on, times `religion.tideShare` — the share of
 *     them this bot expects actually to convert.
 *
 * Two things it deliberately does **not** count, both to avoid paying twice:
 * the empire's own towns converting (a belief of the founding is a first pick, so
 * its city clauses are already priced in every town the seat holds,
 * `explainBeliefChoice`), and the
 * later rungs of the ladder the founding opens (each of those wants a prophet of
 * its own, and that prophet is the row this function is pricing, one purchase
 * later).
 */
function explainFounding(state: GameState, player: Player, ctx: ValueContext): Appraisal {
  const terms: ValueTerm[] = [...explainStones(ctx).terms];
  const rungs = foundingRungs(ctx);
  if (rungs.terms.length > 0) terms.push(nest('the rungs the founding deals', rungs));
  const reach = tideReach(state, player, ctx);
  if (reach > 0) {
    terms.push(
      nest(
        'the founder’s trickle',
        explainForecastCount(
          RELIGION.founderTrickle,
          reach,
          'foreign towns inside a holy site’s reach, at this sheet’s share of them',
          ctx,
        ),
      ),
    );
  }
  return appraise(terms);
}

/**
 * **What the stones themselves pay** — the holy site read as what it is, an
 * improvement, priced by the yields on its row (`improvementYield`, read off the
 * improvement table's own inverse rather than by name).
 *
 * One function because there are two acts that raise them now (batch F3): the
 * founding, where the stones are one line of four, and a **later planting**,
 * where they are the whole of it. A prophet that raises a second site draws no
 * belief and moves no seat — the tide it adds is a fact about towns this bot
 * already counts once in `tideReach` for the founding — so pricing it as the
 * stones and nothing else is the honest floor, and it is deliberately the
 * cheapest act on a prophet's sheet.
 */
function explainStones(ctx: ValueContext): Appraisal {
  if (HOLY_SITE === null) return appraise([]);
  return appraise([
    nest('the stones it raises', explainYields(bagOfTileYield(improvementYield(HOLY_SITE)), ctx)),
  ]);
}

/**
 * The two beliefs the founding's own hands would take — the best two of the
 * follower bag, each priced as a first pick (`explainBeliefChoice`): in every town
 * the seat holds, as though each followed the faith (bot batch BP5, fault B7).
 *
 * The best *two* rather than twice the best, because the second hand is dealt
 * from a bag the first has been taken out of (`payBeliefDebt`), so a bag whose
 * single best row is enormous does not pay this empire twice for it. The same
 * ceiling `ladderPlan` writes down rides here — the best of a bag rather than
 * the expected best of a hand — and it errs high by the width of a hand.
 */
function foundingRungs(ctx: ValueContext): Appraisal {
  const scored: number[] = [];
  // A belief of the founding is a first pick, so it is priced in every town the
  // seat holds (bot batch BP5, `explainBeliefChoice`).
  for (const id of poolBeliefs('follower', ctx.state.smallDecks === true)) {
    scored.push(explainBeliefChoice(id, ctx).total);
  }
  scored.sort((a, b) => b - a);
  const taken = scored.slice(0, FOUNDING_HANDS);
  if (taken.length === 0) return appraise([]);
  return appraise(
    taken.map((value, index) => ({
      label:
        index === 0
          ? 'the best follower belief the founding could take'
          : 'the next best, for the hand the founding owes',
      value,
    })),
  );
}

/**
 * How many belief hands a founding is worth: the one `plantHolySiteAt` deals and
 * the one it owes (`PlayerPantheon.owed`). Two, and it is the simulation's own
 * shape rather than a number this file chose — a third hand would want a third
 * prophet.
 */
const FOUNDING_HANDS = 2;

/**
 * **What one more rung of a faith already founded is worth** — a prophet's other
 * whole-piece act (`gainBelief`), `null` when the ladder has nothing left to
 * deal this empire.
 *
 * The pool is the simulation's own answer (`nextBeliefPool`: followers to three,
 * then enhancers to two, plus any room The Seven Councils opens), its door is the
 * reducer's (`gainBeliefError`, which keeps enhancers behind Theology; read here
 * since bot batch BP10), the bag is the one it would actually draw from, and a belief is priced
 * as a choice, in the towns the faith can expect to hold (`explainBeliefChoice`,
 * bot batch BP5). The stated
 * ceiling is `ladderPlan`'s, said once more: the best of the bag rather than the
 * expected best of a hand.
 */
function explainNextRung(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): { faith: string; worth: Appraisal } | null {
  const religion = foundedReligionOf(state, player.id);
  if (religion === null) return null;
  const pool = nextBeliefPool(state, religion);
  if (pool === null) return null;
  // **Only a rung a prophet could take now** (bot batch BP10). `nextBeliefPool`
  // names the next pool but not its door: the enhancer pool waits on a
  // technology, and the prophet's arm deepens only when the reducer's gate
  // (`gainBeliefError`) says yes. Before BP10 a seat with its follower beliefs
  // full and no Theology bought prophets for an enhancer it could not take, and
  // they slept.
  if (deepenRefusal(state, player) !== null) return null;
  const bag = religionBeliefPool(religion, pool, state.smallDecks === true);
  let best: Appraisal | null = null;
  // Each belief priced as a choice, in the towns the faith can expect to hold
  // (bot batch BP5, `explainBeliefChoice`).
  for (const id of bag) {
    const folded = explainBeliefChoice(id, ctx);
    if (best === null || folded.total > best.total) best = folded;
  }
  if (best === null) return null;
  return {
    faith: religion.name,
    worth: appraise([nest(`the best of the ${bag.length} ${pool} beliefs it could still take`, best)]),
  };
}

/**
 * **The foreign towns a holy site raised in this realm could press on**, times
 * the share of them this sheet expects to convert (`religion.tideShare`).
 *
 * The count is the tide's own geometry asked of the board: `rules.religion`'s
 * `siteRange` around each of this empire's towns — a prophet plants beside one of
 * them — read through **this seat's own fog** (`isExploredBy`), which is batch
 * H2's rule for every reading of the world the bot has not necessarily seen. A
 * neighbour nobody has met presses nobody, as far as this empire can honestly
 * say.
 *
 * **The roads count too** (the ruling of 2026-11-27, which restored pressure
 * along roads): a foreign town joined by road to one of this empire's towns is
 * pressed at any distance once that town follows, so it is reached whatever
 * the range. A road presses less than a holy site, so a town reached only by
 * road counts as the road's strength over the site's (`roadStrength`, a
 * quarter of a town's strength since the ruling of 2026-11-27), never more
 * than one town. The fill crosses only hexes this seat has explored
 * (`roadJoinedCities`' `admits`), so a road the seat has never seen joins
 * nothing.
 *
 * Crude in one stated way: a town inside the range is counted whether or not it
 * already follows somebody else's faith, and a temple there doubles what that
 * faith presses. That is what `religion.tideShare` is for — the sheet's
 * opinion of how much of the reach becomes a congregation, in one number a
 * tuner can move.
 */
function tideReach(state: GameState, player: Player, ctx: ValueContext): number {
  const range = RULES.religion.siteRange;
  const towns = ownedCities(state, player.id);
  if (towns.length === 0) return 0;
  const seats = towns
    .map((city) => getTileAt(state.map, city.col, city.row))
    .filter((tile): tile is NonNullable<typeof tile> => tile !== undefined)
    .map((tile) => tileHex(tile));
  // Read for membership only.
  const byRoad = new Set(
    roadJoinedCities(state, towns, (tile) => isExploredBy(state, player.id, tile.col, tile.row)).map(
      (city) => city.id,
    ),
  );
  // A town reached only by road counts as the share of a holy site's pressure
  // that a road carries (a quarter of a town's strength against a site's
  // strength), so the reading follows `rules.religion` and this seat's cards.
  const site = RULES.religion.siteStrength + cardPressureRule(state, player.id, 'siteStrength');
  const roadShare = site > 0 ? Math.min(1, roadStrength(state, player.id) / site) : 0;
  let reached = 0;
  for (const city of state.cities) {
    if (city.ownerId === player.id) continue;
    if (!isExploredBy(state, player.id, city.col, city.row)) continue;
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    const where = tileHex(tile);
    if (seats.some((seat) => wrappedDistance(state.map, seat, where) <= range)) {
      reached += 1;
      continue;
    }
    if (byRoad.has(city.id)) reached += roadShare;
  }
  return reached * Math.max(0, ctx.ai.religion.tideShare);
}

/**
 * **What an apostle's relic would pay, and where** — `null` when no town of this
 * empire could keep one.
 *
 * A relic is a *building* (`BuildingDef.placed`): never built, never bought, left
 * by an act in a town that has topped out a cathedral, one per town. So it is
 * priced exactly as the purchasing plan prices a shelf — the town's own yields
 * asked hypothetically, staged and percentaged by the simulation's arithmetic —
 * and not as a number read off the row, which would miss every percentage the
 * town carries.
 *
 * The gate is `placeRelicError`'s, restated in the only way this file may: the
 * row is `placed`, the town must not already hold one, and there must be a
 * cathedral to keep it in. That last clause is asked of the simulation by asking
 * for the *yield delta* — a town with no cathedral simply is not offered as the
 * seat. The first town that would take one is the one priced, in founding order,
 * because an apostle walks and any of them will do.
 */
function explainRelic(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): { town: string; worth: Appraisal } | null {
  if (RELIC === null) return null;
  const empire = readEmpirePercents(state, player.id);
  for (const city of ownedCities(state, player.id)) {
    const offer = buildingRelicOffer(state, city);
    if (offer) return { town: city.name, worth: explainYields({ science: offer.effect.science, culture: offer.effect.culture }, ctx) };
    if (city.buildings.includes(RELIC)) continue;
    if (!cityKeepsRelics(city)) continue;
    const standing = readCity(state, city);
    const before = foldCity(state, city, [], null, standing);
    const after = foldCity(state, city, [RELIC], null, explainCity(state, city, [RELIC], empire, standing));
    const worth = explainYields(yieldDelta(after, before), ctx);
    if (worth.terms.length === 0) continue;
    return { town: city.name, worth };
  }
  return null;
}

/**
 * Would this town keep a relic — has it a **consecrated** shelf standing?
 *
 * `placeRelicError` asks `cityKeepsRelics` (`religion.ts`), which is not
 * exported; what it means is the cathedral's own marker, and the marker is what
 * is read here rather than a building's name. A town with a consecrated shelf is
 * a town an apostle may leave a relic in, which is the clause this file needs and
 * the only one it restates — written down as the coupling it is, and pinned by a
 * test that asks the simulation's own refusal of the same board.
 */
function cityKeepsRelics(city: City): boolean {
  for (const id of city.buildings) {
    if (buildingDef(id).consecrated === true) return true;
  }
  return false;
}

/** The stones a prophet plants, off the improvement table's own inverse. */
const HOLY_SITE: ImprovementId | null = workForFamily('prophet');

/** The shelf an apostle leaves, off the building table's own `placed` marker. */
const RELIC: BuildingId | null = BUILDING_IDS.find((id) => buildingDef(id).placed === true) ?? null;

/**
 * **What a rite is worth to this town, for the faith it asks** — the rites'
 * want since they became city verbs (2026-09-06).
 *
 * One row per town per rite the empire knows, priced exactly as a purchase is:
 * `price` is the simulation's own figure (`riteCostFor`) and `worth` is what
 * the blessing pays over the turns it runs. The ranking downstream is worth per
 * coin, so a rite competes with a prophet and a faith-bought building in one
 * list — which is the whole point of pricing it at all.
 *
 * Three clauses and one honest gap:
 *
 *   · **only the rites this empire knows and this town may say.** `riteError` is
 *     the simulation's own gate and it is asked here, so a town with no chapel,
 *     a town already keeping one, and a rite behind an unread technology all
 *     fall out for the sim's own reasons rather than for a guess of this file's;
 *   · **a blessing is timed, and says so.** The effects run for `duration`
 *     turns, so they are worth their share of `score.lumpTurns` — the same
 *     exchange the great person's calm and aura go through;
 *   · **the effects are read by the fold the drafts use** (`explainEffects`), so
 *     a rite is priced by exactly the reader a slotted Order is.
 *
 * **The scope, corrected** (batch H12). `explainEffects` prices a city clause in
 * *every* town — the standing bargain of `value.ts`, and right for a card, which
 * is held by an empire. A rite is said over **one** town, so it is priced through
 * a context that says the empire has one (`townScoped`), and every city-scoped
 * arm in the evaluator then pays it once. Left alone, the arithmetic ran away
 * with the board: Omen Reading (a science line per shelf, `where: 'city'`) was
 * read at the realm's shelves times the realm's towns, which is 861 points of
 * blessing on an eight-town board and a rite outranking a prophet by two to one.
 *
 * A count each town keeps for itself reads this town's since batch DT19b
 * (`explainCountedByTown`, `value.ts`), so a rite that counts shelves reads the ones
 * standing here. Since bot batch BP5 (fault B6) a hex line reads this town's
 * worked hexes (`workedHexesAdmitting`), and a share of the food surplus reads this
 * town's surplus (`growthShareWorth`). Before that, Rite of the Harvest was priced
 * over every town's hexes, and the Rite of Fasting as the loss of every town's
 * harvest.
 */
function ritePlan(state: GameState, player: Player, ctx: ValueContext): Want[] {
  const wants: Want[] = [];
  const here = townScoped(ctx);
  for (const city of ownedCities(state, player.id)) {
    const price = riteCostFor(state, player.id, city);
    for (const id of LIVE_RITE_IDS) {
      const refusal = riteError(state, player.id, city.id, id);
      // **A rite the bank cannot yet pay is still a want** (batch H12) — the
      // whole of `reachOf`'s bargain, one verb over, and the reason it had to be
      // fixed: `riteError` asks about the bank *last*, exactly as `purchaseError`
      // does, so a rite this town could say the moment the faith arrived was
      // falling out of the book entirely. An empire whose every rite was two
      // turns' faith away therefore had no faith wants at all, priced its bank
      // off the table with nothing in the book to argue up from, and banked a
      // currency it had told itself it had no use for.
      const short = refusal !== null && riteOutOfReach(state, player, city.id, id);
      if (refusal !== null && !short) continue;
      // The town is handed in (Devotion batch DV9), so a rite whose blessing
      // is a fact about the town that keeps it (the Sabbath's production) is
      // priced in this town.
      const blessing = explainRite(id, here, city);
      // **A step toward an open commission** (bot batch BP6, B12): a rite
      // started, for a goal that counts them (The Founding Vows).
      const pull = commissionPullTerm(ctx, { occasion: 'riteStarted', count: 1 });
      const worth = pull === null ? blessing : appraise([nest('the blessing', blessing), pull]);
      const row: Want = {
        label: `${riteDef(id).name} at ${city.name}`,
        currency: 'faith',
        price,
        worth: worth.total,
        delay: 0,
        terms: worth.terms,
        outOfReach: short,
      };
      if (!short) row.rite = { cityId: city.id, rite: id };
      wants.push(row);
    }
  }
  return wants;
}

/**
 * **What the great rite is worth, for the faith it asks** (the ruling of
 * 2026-11-26): one row for each rite the empire could start in every town, at
 * the great rite's price (`foldGreatRiteCost`). It needs a holy city and no
 * prophet, so no prophet is bought or spent for it.
 *
 *   · **the simulation's own gate** (`greatRiteError`) decides which rites are
 *     rows, and a rite only the bank refuses stays as a row to save toward
 *     (`greatRiteShortfall`), as `ritePlan` keeps a rite out of reach;
 *   · **the worth** is `explainGreatRite`: each town's blessing, less what the
 *     rites it takes off still had to give;
 *   · **a step toward an open commission** for each town it starts a rite in
 *     (The Founding Vows counts rites started).
 *
 * Under The Rites Commonwealth the capital's own rite already reaches every
 * town for one rite's price, which is never dearer than the great rite, so
 * the plan offers nothing and `ritePlan` prices the capital's rite instead.
 */
function greatRitePlan(state: GameState, player: Player, ctx: ValueContext): Want[] {
  if (greatRiteUnavailable(state, player.id) !== null) return [];
  const capital = capitalCityOf(state, player.id);
  if (capital !== undefined && cityRiteCoversRealm(state, player.id, capital)) return [];
  const price = foldGreatRiteCost(explainGreatRiteCost(state, player.id));
  const towns = ownedCities(state, player.id).length;
  const wants: Want[] = [];
  for (const id of LIVE_RITE_IDS) {
    const refusal = greatRiteError(state, player.id, id);
    const short = refusal !== null && greatRiteShortfall(state, player.id, id) !== null;
    if (refusal !== null && !short) continue;
    const blessing = explainGreatRite(id, ctx);
    const pull = commissionPullTerm(ctx, { occasion: 'riteStarted', count: towns });
    const worth = pull === null ? blessing : appraise([nest('the blessing', blessing), pull]);
    const row: Want = {
      label: `the great rite: ${riteDef(id).name} in every town`,
      currency: 'faith',
      price,
      worth: worth.total,
      delay: 0,
      terms: worth.terms,
      outOfReach: short,
    };
    if (!short) row.greatRite = { rite: id };
    wants.push(row);
  }
  return wants;
}

/**
 * True when the faith bank is the only reason this town may not say this rite
 * yet. The rite gate answers that itself (`riteShortfall`), so nothing here
 * rebuilds its refusal sentence, the same way `reachOf` reads `purchaseGate`
 * for a purchase.
 */
function riteOutOfReach(state: GameState, player: Player, cityId: number, id: RiteId): boolean {
  return riteShortfall(state, player.id, cityId, id) !== null;
}

/**
 * What `gainBeliefError` would say to a prophet of this seat with its charges
 * whole and a move to act with: the reducer's own gate, asked of a shallow copy
 * of the board with one such piece added on a town of the seat (bot batch BP10;
 * the positional copy of `plantErrorOn`, `bot.ts`). Nothing is put on the real
 * board. `null` when a prophet could deepen the faith now.
 */
function deepenRefusal(state: GameState, player: Player): string | null {
  const type = UNIT_TYPE_IDS.find((id) => unitDef(id).prophesies === true);
  const town = state.cities.find((city) => city.ownerId === player.id);
  if (type === undefined || town === undefined) return 'no prophet and no town';
  const piece = {
    id: state.nextEntityId,
    ownerId: player.id,
    type,
    col: town.col,
    row: town.row,
    hp: 100,
    movesLeft: 1,
    hasAttacked: false,
    chargesLeft: unitDef(type).charges ?? 0,
  } as Unit;
  return gainBeliefError({ ...state, units: [...state.units, piece] }, player.id, piece.id);
}

/**
 * **Could a prophet bought in this town raise a further holy site?** (bot
 * batch BP10) The prophet's arm raises one only on the ground of a town that
 * holds no site, and it walks only one hex off the centre it is bought on
 * (`holySiteStep`, `bot.ts`). So the town must hold no site, and a hex beside
 * its centre that belongs to it must take the stones (`improvementErrorAt`,
 * the ground's half of the rule). The prophet's own gate (`plantHolySiteError`)
 * is the arm's to ask when the piece stands there.
 */
function siteRaisableFrom(state: GameState, player: Player, city: City): boolean {
  if (HOLY_SITE === null) return false;
  for (const site of holySites(state)) {
    if (tileOwnerCityId(state, site.col, site.row) === city.id) return false;
  }
  const centre = getTileAt(state.map, city.col, city.row);
  if (centre === undefined) return false;
  for (const tile of mapRange(state.map, tileHex(centre), 1)) {
    if (tile.col === city.col && tile.row === city.row) continue;
    if (tileOwnerCityId(state, tile.col, tile.row) !== city.id) continue;
    if (improvementErrorAt(state, player.id, tile, HOLY_SITE) === null) return true;
  }
  return false;
}

/**
 * **How long until this empire has a god at all** — the ladder's next rung over
 * what its faith bank fills at.
 *
 * **The augur's last reading, re-aimed** (batch H12). It used to hunt the roster
 * for the cheapest row marked `consecrates` and price it through
 * `explainPurchaseCost`; the augur is retired, no row consecrates any more, and
 * the search therefore answered "no god in sight" on every board in the game —
 * a dead branch quietly pricing every godless empire's prophet at nothing. The
 * ladder is the only way to a first god now (schema 71), it deals itself, and
 * what it asks is `nextFaithRungCost`.
 *
 * `max(1, rate)` is `savingRows`' bargain said again: an empire banking nothing
 * is treated as banking a point a turn rather than as never arriving. An empire
 * the ladder cannot deal to at all — no slot open, an empty bag — answers the
 * horizon, which is the honest reading of *there is no god in sight*.
 */
function turnsToFirstGod(
  state: GameState,
  player: Player,
  rate: number,
  ctx: ValueContext,
): number {
  if (!hasOpenBeliefSlot(state, player.id)) return planTurns(ctx);
  if (beliefPool(state, player).length === 0) return planTurns(ctx);
  const cost = nextFaithRungCost(player);
  return Math.max(0, cost - bankOf(player, 'faith')) / Math.max(1, rate);
}

// --- the draft plan ----------------------------------------------------------

/**
 * **What this empire's culture is filling toward** — the next draft, priced
 * (batch 6 of `docs/bot-priorities.md`).
 *
 * Culture is the third priced currency and the odd one of the three: nothing
 * sells anything for it. It fills a meter, the meter deals a hand of Orders, and
 * the only decision it ever reaches is *which card* (`orderDecision`). So its
 * book is one row long and that row is the hand:
 *
 *     worth = E[best of the hand the real draw would deal]
 *             − what a new card displaces, when every slot is full
 *             × the discount on the turns the meter has still to fill
 *     price = the draft's own culture cost, discounts included (`nextDraftCost`)
 *     delay = (cost − pool) ÷ culture a turn
 *
 * Three things are worth saying beside the arithmetic:
 *
 *   · **the expectation is over the *real* draw** — the pool of the seat's tier,
 *     the hand's real width and the rarity odds (`expectedBestOrder`). It is
 *     arithmetic, never a simulation: nothing here touches `state.rng`, which it
 *     could not do anyway without changing every seeded outcome in the game.
 *   · **the replacement is what a card displaces, not what it adds.** An empire
 *     with an empty slot gets the whole of the card; an empire whose slots are
 *     all full has to bench something to play it, so the worst card it has
 *     benched is what the new one is really worth more than. Crude — the new
 *     card may not fit the slot the worst one is in — and written down as crude.
 *   · **the delay is the meter's, and it is discounted like every other
 *     promise.** A draft eighty turns out is worth nothing today and prints as
 *     nothing, which is the whole reason a young empire's culture is cheap and a
 *     cultured one's is dear.
 *
 * `null`-shaped (an empty list) for an empire whose pool is empty — every card
 * of its government already held — because there is then nothing a draft could
 * deal and culture really is worth its floor.
 */
export function draftPlan(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  inputs: WantInputs,
): Want[] {
  const sc = player.statecraft;
  // **The seat's own bags** (the decks rework, D1a): the deal's positions read
  // as a plan, empty when the pool is exhausted — and an exhausted pool is a
  // draft that charges nothing and deals nothing, so culture is worth its floor.
  const bags = expectedHandBags(state, player);
  if (bags.length === 0) return [];
  // A seat that pays for its next tier fills toward that price. The hand of the
  // present tier stands for its worth, which leaves out the government and so
  // reads low.
  const upgrade = deckUpgradeOf(state, player);
  const cost = upgrade?.cost ?? nextDraftCost(state, player);
  const size = bags.length;
  const shelf = new Set<OrderId>();
  for (const bag of bags) for (const id of bag) shelf.add(id);
  const score = (id: OrderId): number => inputs.cardWorth(id).total;
  const hand = expectedBestOrder(bags, score, cardRareWeight(state, player.id), orderRarityBase(state, player));
  const delay = Math.max(0, cost - player.culturePool) / Math.max(1, inputs.cultureRate);

  const terms: ValueTerm[] = [
    {
      label:
        `the best of the ${size}-card hand a draft would deal, ` +
        `over ${shelf.size} card${shelf.size === 1 ? '' : 's'} its decks can still deal`,
      value: hand,
    },
  ];
  const displaced = replacementCost(sc, score);
  if (displaced !== null) {
    terms.push({
      label: `less ${cardNameOf(displaced.card)}, the worst card it would have to bench`,
      value: displaced.score,
      op: 'sub',
    });
  }
  terms.push(delayTerm(delay, ctx, 'the culture has still to fill'));

  const folded = appraise(terms);
  return [
    {
      label:
        upgrade !== null
          ? `the upgrade to tier ${upgrade.tier}`
          : `the next draft (hand ${sc.tierPicks + 1} of tier ${sc.tier})`,
      currency: 'culture',
      price: cost,
      worth: folded.total,
      delay,
      terms: folded.terms,
      outOfReach: player.culturePool < cost,
    },
  ];
}

/**
 * **The wonders culture may buy, as wants** (Magisterial batch MG17;
 * Magnificence, batch MG11).
 *
 * Under the rule `cultureBuysWonders` a town may buy the world wonder at the
 * front of its queue with culture from the draft pool, one culture for each
 * hammer it still needs. The price and the gate are the simulation's
 * (`explainPurchaseCost` and `purchaseGate` through `reachOf`), so a seat that
 * does not hold the rule, or a town whose front row is not a world wonder,
 * has no row here.
 *
 * The wonder is already being raised, so what a purchase buys is time: the
 * wonder lands now rather than when the town would finish it. The row is
 * worth what the town would make with the wonder (the purchase plan's own
 * reading: the town fold, what the row gives beyond a yield, and the bead
 * race), times the difference between the two delay discounts. Its price is
 * in culture, and the spend arm buys it only when it beats the draft plan's
 * row, the hand the same culture would deal (`bankSpend`, `bot.ts`).
 */
function cultureWonderWants(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  folds: TownFolds,
): Want[] {
  const wants: Want[] = [];
  const towns = folds.towns;
  for (let index = 0; index < towns.length; index++) {
    const city = towns[index]!;
    const front = city.queue[0];
    if (front === undefined || front.kind !== 'building' || !isWonder(front.id)) continue;
    const id = front.id;
    const item: PurchasableItem = { kind: 'building', id };
    const reach = reachOf(state, player, city, item, 'culture');
    if (reach === null) continue;
    const made = Math.max(1, folds.standing(index).production);
    const needed = Math.max(0, buildingProductionCost(id, state, player.id) - city.hammerBasket);
    const wait = Math.ceil(needed / made);
    const sooner = delayDiscount(0, ctx) - delayDiscount(wait, ctx);
    const delta = yieldDelta(folds.with(index, id), folds.standing(index));
    const terms: ValueTerm[] = [
      nest('what this town would actually make with it', explainYields(delta, ctx)),
      nest('what its row gives beyond a yield', explainBuildingRow(id, ctx, city)),
    ];
    const race = raceTerm(ctx, { kind: 'building', id });
    if (race !== null) terms.push(race);
    terms.push({
      label: `× ${round(sooner)} — it lands now instead of in ${wait} turn${wait === 1 ? '' : 's'}`,
      value: sooner,
      op: 'mul',
    });
    wants.push(want(`${buildingDef(id).name} at ${city.name}, bought with culture`, 'culture', reach, city, item, terms));
  }
  return wants;
}

/**
 * **What a new card would have to displace** — the worst card sitting in a slot,
 * or `null` while any slot is empty.
 *
 * A card taken into an empty slot costs nothing to play. A card taken into a
 * full government has to bench one, and the one it benches is the worst of them,
 * so what the draft is really worth is the difference. Held-but-unslotted cards
 * are not counted as a cost: they are the ordinary state of an empire that has
 * drafted more than its government seats, and the slots may widen.
 */
function replacementCost(
  sc: Player['statecraft'],
  score: (id: OrderId) => number,
): { card: OrderId; score: number } | null {
  if (sc.slots.length === 0) return null;
  let worst: { card: OrderId; score: number } | null = null;
  for (const slot of sc.slots) {
    if (slot === null) return null;
    const value = score(slot.card);
    if (worst === null || value < worst.score) worst = { card: slot.card, score: value };
  }
  return worst;
}

// --- saving ------------------------------------------------------------------

/**
 * **Saving is a row**, one per want the bank cannot reach — the spec's line, and
 * the reason a bot with sixty coins does not buy a trinket while a four-hundred
 * coin want is three turns away.
 *
 *     worth = want.worth × (H − turnsToAfford) ÷ H
 *     turnsToAfford = (price − held) ÷ max(1, rate)
 *
 * `H` is `planTurns`. A want a whole horizon out discounts to
 * nothing and drops out of the book rather than folding to a negative, which is
 * the spec's own `max(0, H − delay)` said as a filter. The `max(1, rate)` is
 * the brief's: an empire whose books are flat is treated as making a coin a
 * turn rather than as never affording anything, which keeps a stalled treasury
 * from pricing every want at infinity.
 *
 * A saving row never carries a `buy`. It is an opinion about coins.
 *
 * Exported for the tests and for nothing else: the arithmetic above is a
 * *decision* the board can only demonstrate statistically, and the three-turn
 * case the spec pins ("a four-hundred-coin want three turns out beats a
 * sixty-coin trinket now") is a claim about this function.
 */
export function savingRows(wants: readonly Want[], ctx: ValueContext, held: number, rate: number): Want[] {
  const horizon = planTurns(ctx);
  const rows: Want[] = [];
  for (const wanted of wants) {
    if (!wanted.outOfReach || wanted.holding !== undefined) continue;
    const short = wanted.price - held;
    if (short <= 0) continue;
    const turns = short / Math.max(1, rate);
    if (turns >= horizon) continue;
    const discount = (horizon - turns) / horizon;
    const terms: ValueTerm[] = [
      nest(`what ${wanted.label} is worth`, { total: wanted.worth, terms: wanted.terms }),
      {
        label: `× ${round(discount)} — ${round(turns)} turns of saving against a ${horizon}-turn horizon`,
        value: discount,
        op: 'mul',
      },
    ];
    rows.push({
      label: `hold toward ${wanted.label}`,
      currency: wanted.currency,
      price: wanted.price,
      worth: foldTerms(terms),
      delay: turns,
      terms,
      outOfReach: true,
      holding: 'saving',
    });
  }
  return rows;
}

// --- the shadow prices -------------------------------------------------------

/** A price, and the sentence that says why it reads what it does. */
interface ShadowPrices {
  gold: number;
  faith: number;
  /** The draft plan's own reading, banded like the other two (batch 6). */
  culture: number;
  notes: { gold: string; faith: string; culture: string };
}

/** The two constraints' prices, and their sentences. See `meterPrices`. */
interface MeterPrices {
  authority: number;
  happiness: number;
  notes: { authority: string; happiness: string };
}

/**
 * **What a point of writ and a point of contentment are worth to this empire** —
 * the constraint half of the price vocabulary (batch 4 of
 * `docs/bot-priorities.md`), read off exactly the same formula the two banks are:
 *
 *     price(m) = clamp( max(prior, worth-per-point of the hungriest blocked chain),
 *                       prior × priceBandLow, prior × priceBandHigh )
 *
 * with `prior(m) = weights[m]`, the table's own statement about the meter.
 *
 * **The `max(prior, …)` is the one deliberate difference from a bank**, and it is
 * the difference between a stock and a capacity. An empire whose only wants are
 * poor value prices a coin at the band's *floor*, and rightly: a coin whose best
 * use returns almost nothing is worth little. Headroom on a meter is not like
 * that — it is a standing
 * tier bonus (`tierPercent`, ±10/20% of every town's production, science and
 * culture) that no empty want book can revoke, and halving what the designer said
 * a point of writ was worth because nothing happens to be blocked on it this turn
 * would be a price arguing with a fact. So a constraint's band only ever ratchets
 * *up*, and `priceBandLow` is unreachable for the two meters by construction.
 *
 * **The hungriest blocked chain** is, today, the expansion chain and only it: the
 * one thing in this bot that names a number of meter points it is short of
 * (`ExpansionChain.short`) and a worth those points would unlock
 * (`ExpansionChain.payoff`, the town before its invests). Worth per point is that
 * quotient, which is the marginal reading the spec's formula asks for — *one more
 * point of writ buys me a third of a town* — and it is why the audit's example
 * pins as a test: a town blocked on two points of writ against a payoff of a
 * hundred prices writ at fifty, the ceiling clamps it to three times the table,
 * and an authority-capacity building outbids its flat-weight self.
 *
 * The payoff is read **before** the chain's own constraint charge, which is not a
 * nicety: the charge is the price times the shortfall, so reading the price off
 * the charged worth would be a fixed point nobody asked for — batch 1's one
 * honest pass, said again one currency over.
 *
 * **Below zero, a point is worth at least what the rule takes for it** (the
 * user's ruling of 2026-11-25, `docs/flags.md`, "Deficits of happiness and
 * authority: one slope each"). Each point of a meter below zero costs a share
 * of the empire's yields every turn (`deficitPointLoss`, `prices.ts`), so that
 * loss is a third reading inside the same `max`. For authority it stays inside
 * the band. The founding itself is charged the loss in full by the expansion
 * chain (`explainDeficitLoss`), so the town does not depend on this price.
 *
 * **For happiness the loss has no ceiling, and it is read after this turn's
 * growth** (the ruling of 2026-11-25, "After the three-state bot comparison").
 * A temple, a luxury or a card is worth the loss it saves, and that loss can
 * be many times the table's figure in a large empire. See `meterPrice`.
 */
export function meterPrices(chain: ExpansionChain | null, ctx: ValueContext): MeterPrices {
  const authority = meterPrice('authority', chain, ctx);
  const happiness = meterPrice('happiness', chain, ctx);
  return {
    authority: authority.price,
    happiness: happiness.price,
    notes: { authority: authority.note, happiness: happiness.note },
  };
}

function meterPrice(
  meter: PricedMeter,
  chain: ExpansionChain | null,
  ctx: ValueContext,
): { price: number; note: string } {
  const prior = ctx.ai.weights[meter];
  const low = prior * ctx.ai.priorities.priceBandLow;
  const high = prior * ctx.ai.priorities.priceBandHigh;
  const short = chain === null ? 0 : chain.short[meter];
  // **Happiness is read after this turn's growth, and is not capped** (the
  // user's ruling of 2026-11-25, "After the three-state bot comparison": the
  // towns of a seat with no spare happiness stop favouring food, and the seat
  // values happiness against the real loss). The point is taken from the
  // meter less the citizens due this turn (`happinessRoom`), so a seat whose
  // growth is about to use up its spare happiness prices the next point as a
  // point below zero. And the band's ceiling does not apply to that reading:
  // late in the game a point below zero takes more from a large empire than
  // three times the table's figure, and a temple capped at the band would be
  // worth less than the loss it saves. Authority keeps the ceiling.
  const room = meter === 'happiness' ? happinessRoom(ctx.state, ctx.playerId) : null;
  const deficit = deficitPointLoss(ctx, meter, room === null ? undefined : room.room);
  const spare = room?.room ?? authorityOf(ctx.state, ctx.playerId);
  const cardWorth = surplusPointWorth(ctx, meter, spare);
  if (cardWorth > 0) {
    const base = Math.max(prior, Math.min(high, short > 0 ? chain!.payoff / short : 0));
    return { price: base + cardWorth, note: `the next point also earns ${round(cardWorth)} from active cards` };
  }
  const marginal = short <= 0 ? 0 : chain!.payoff / short;
  if (deficit > prior && deficit >= marginal) {
    const capped = meter === 'authority' && deficit > high;
    const after = room !== null && room.due.length > 0 ? ' after the citizens due this turn' : '';
    return {
      price: capped ? high : Math.max(low, deficit),
      note:
        `the next point of ${meter} below zero${after} would cost ${round(deficit)} a turn in lost yields` +
        (capped ? ', capped by the band' : ''),
    };
  }
  if (short <= 0) {
    return {
      price: Math.min(high, Math.max(low, prior)),
      note: `nothing this empire wants is over-spending its ${meter}`,
    };
  }
  const price = Math.min(high, Math.max(low, Math.max(prior, marginal)));
  const capped = marginal > high ? ', capped by the band' : marginal < prior ? ', under the table' : '';
  return {
    price,
    note:
      `the next town is worth ${round(chain!.payoff)} and over-spends ${round(short)} ${meter}` +
      capped,
  };
}

/**
 * **What a coin and a point of faith are worth to this empire** — the book's
 * one answer to the rest of the bot (`ValueContext.prices`).
 *
 * See the module docblock for the formula. Two properties are worth saying
 * beside it, because both are pinned as tests:
 *
 *   · **the ceiling** — a live founder want (six hundred points of appetite for
 *     a hundred and twenty faith) prices faith far above anything the table
 *     would say, and the band is what stops it running away with the empire;
 *   · **the floor** — a want that is worth almost nothing per coin cannot drag
 *     the price below `priceBandLow` of the table, so the arms stop chasing a
 *     currency that has no use. An empire with **no want at all** is a
 *     different sentence and does not touch the floor: it prices at the table's
 *     own prior (batch X13), because an empty shop says nothing about a coin.
 *
 * The maximum is taken over **every** want including the hold rows, which is
 * the definition rather than a nicety: holding coins against the wages is one
 * of the things a coin can do, and it is often the best one.
 */
export function shadowPrices(book: WantBook, ctx: ValueContext): ShadowPrices {
  const gold = priceOf(book.gold, ctx, 'gold');
  const faith = priceOf(book.faith, ctx, 'faith');
  // **Culture's price is the draft plan's** (batch 6), through the same clamp
  // around the same kind of prior. Its book is one row long, so the maximum is
  // that row — which is the honest reading, because a draft is the one thing
  // culture buys.
  const culture = priceOf(book.culture, ctx, 'culture');
  return {
    gold: gold.price,
    faith: faith.price,
    culture: culture.price,
    notes: { gold: gold.note, faith: faith.note, culture: culture.note },
  };
}

function priceOf(
  wants: readonly Want[],
  ctx: ValueContext,
  currency: WantCurrency,
): { price: number; note: string } {
  const prior = priorPrice(ctx, currency);
  const lump = incomeTurns(ctx);
  const low = prior * ctx.ai.priorities.priceBandLow;
  const high = prior * ctx.ai.priorities.priceBandHigh;
  let best = 0;
  let chosen: Want | null = null;
  for (const wanted of wants) {
    const marginal = worthPerCoin(wanted) * lump;
    if (marginal > best) {
      best = marginal;
      chosen = wanted;
    }
  }
  if (chosen === null) {
    // **Nothing to buy is not worthless** (batch X13, `docs/flags.md` (sss)).
    // An empty book used to fall through the clamp below at `best = 0` and come
    // out at `priceBandLow × prior` — the floor — which said the empire's coin
    // was worth *half the table's own statement about it* on the strength of
    // having nothing in the shop today. That is a claim about the shop, not
    // about the coin, and it moved every gold-paying row and every tech that
    // unlocks one by a factor of six between one turn and the next. With no
    // want at all the honest answer is the anchor the band is drawn around:
    // the table, carrying gold's pressure (`priorPrice`).
    return { price: prior, note: `nothing this empire could buy — ${currency} at the table's prior` };
  }
  const price = Math.min(high, Math.max(low, best));
  const capped = best > high ? ', capped by the band' : best < low ? ', lifted to the band' : '';
  return {
    price,
    note:
      `${chosen.label} is worth ${round(chosen.worth)} for ${Math.round(chosen.price)} ${currency}` +
      capped,
  };
}

/**
 * The table's own statement about a voice — the anchor the band is drawn
 * around, and what the price falls back to when there is nothing in the book.
 *
 * **Gold's prior carries the pressure**, which is what keeps the collapse lever
 * (Entry LIX) whole: a bleeding empire's coins start dear, the band moves with
 * them, and no fold multiplies by the pressure twice because nothing downstream
 * multiplies by it at all any more.
 */
function priorPrice(ctx: ValueContext, currency: WantCurrency): number {
  const table = yieldWeight(ctx.ai, currency, ctx.age);
  return currency === 'gold' ? table * ctx.goldPressure : table;
}

// --- asking the simulation ---------------------------------------------------

/**
 * Is this row a want at all, and can the bank reach it — or is the answer no?
 *
 * `purchaseError` is the **single gate**, exactly as it is in the spend arm and
 * as `buildError` is for the queue: the wonder clause, the augur's bank, the
 * one-unit-per-city stamp, the spawn tile and the tree are all its and none of
 * them is restated here.
 *
 * The one thing its sentence cannot answer on its own is "would this be legal
 * if I could pay": the bank is the last clause it asks, so a want beyond the
 * purse comes back as a refusal like any other. `purchaseGate` answers it. It
 * returns the gate's sentence and, beside it, the bank's shortfall when the
 * bank is the only clause that refused, both from one pass through the gate.
 * A test builds a poor empire and checks the book still holds the want, so the
 * bot keeps saving toward what it cannot yet afford.
 *
 * **The three answers, in the order they are asked** (batch P3b re-ordered them,
 * and the order is the whole of what keeps item (hhhh) from widening the book).
 * A refusal is *one* sentence, so the arms below are exclusive whichever way
 * round they stand — but only one order is cheap, and only one order makes the
 * reading plain:
 *
 *   1. **the money clause**, exactly the reading this had before P3;
 *   2. **the piece in the town's own hex**, which is a thing this seat can move
 *      rather than a reason to stop wanting a soldier (item (hhhh), the ruling
 *      of 2026-09-10). The row is kept and priced *exactly as before* — the step
 *      costs no coin and changes nothing about what the piece is worth — and the
 *      spend arm asks `stepAsideFor` again at the moment it fires, walks the
 *      blocker one hex, and buys in the same turn. Turns are simultaneous, so
 *      both commands land in one resolution and the town is garrisoned again by
 *      the end of it. A blocker with nowhere to go is the honest `outOfReach`:
 *      the want stands, a saving row comes of it, and nothing is refused;
 *   3. **every other refusal is struck from the book, exactly as it was before
 *      P3** — the once-per-class-per-turn stamp, a shelf already standing, a
 *      boxed-in town with no piece in it to move, a row the tree has not opened.
 *      Item (hhhh) added *one* answer to this reading and may not add a second.
 *
 * **The purse is asked again in arm 2, and it has to be.** The room clause sits
 * in front of the money clause, so a blocked hex hides whether this empire could
 * have paid at all — and a book that answered "within reach" for a want a
 * penniless seat cannot buy would have the spend arm marching a garrison about
 * for nothing. It is the money clause's own comparison, the price against what
 * the bank holds, and it is sound because the money clause is the *last* thing
 * `purchaseError` asks: past the room there is nothing else left to refuse for.
 * A seat that cannot pay is short whatever the blocker does, so the walk that
 * looks for somewhere to put it is not taken at all.
 *
 * **The order also stops the work being done twice.** The book prices every
 * building in every town and most of those rows come back refused (a shelf
 * already standing, a tech not yet held); asking `purchaseHexBlocker` in front
 * of the money clause spent a second whole `purchaseError` — `buildError` and
 * all — on every one of them, and `stepAsideFor` a whole-map `zocField` on top
 * of that. The expensive question is now asked only of the rows it is *about*:
 * a unit, refused, whose town has a piece of its own category standing in it.
 * Measured, the saving is inside the noise — a book costs some sixty
 * milliseconds on a played board either way, and the yield folds are all of it —
 * so this is redundancy removed rather than a hot loop cooled.
 */
function reachOf(
  state: GameState,
  player: Player,
  city: City,
  item: PurchaseSubject,
  currency: BankCurrency,
): { price: number; outOfReach: boolean } | null {
  // **The gate first, the price only where a row can stay** (bot batch BP14). Both
  // are pure readings, so the order changes no answer: a row with no price is
  // struck either way, and a row the gate refuses for a reason that is neither the
  // bank nor a piece of the seat's own in the way (clause 3 below) is struck
  // whatever it costs. Most refused rows are buildings a town holds or cannot
  // raise, and their price is no longer folded.
  //
  // **The price comes from the gate** (bot batch BP16, the audit's finding 4).
  // The gate prices a purchase to ask the bank, so where it got that far (it
  // took the purchase, or only the bank refused) its `price` is the very total
  // `explainPurchaseCost` gives, and it is not folded again. Only a unit with a
  // piece in the way is priced here, because that clause comes before the bank.
  const { refusal, shortfall, price } = purchaseGate(state, player.id, city.id, item, currency);
  if (refusal !== null && shortfall === null && item.kind !== 'unit') return null;
  if (refusal === null) return price === null ? null : { price, outOfReach: false };
  // 1 — the money clause: every other clause passed and only the bank is short.
  if (shortfall !== null) return price === null ? null : { price, outOfReach: true };
  // 2 — the one refusal this seat can act on: a piece of its own in the way.
  // Only a unit is ever refused for it, and the gate's answer is handed down
  // rather than asked for a second time (see `purchaseHexBlocker`) — the
  // sentence is still composed and compared inside the simulation.
  if (item.kind === 'unit') {
    const blocker = purchaseHexBlocker(state, player.id, city.id, item, currency, refusal);
    if (blocker !== null) {
      const priced = explainPurchaseCost(state, player.id, city.id, item, currency);
      if (priced === null) return null;
      // A seat that cannot pay is short whatever the blocker does, so the walk
      // that looks for somewhere to put it is never taken for one.
      if (purseOf(state, player, currency) < priced.total) return { price: priced.total, outOfReach: true };
      const stuck = stepAsideForBlocker(state, player, city, blocker) === null;
      return { price: priced.total, outOfReach: stuck };
    }
  }
  // 3 — every other refusal strikes the row, exactly as it always did.
  return null;
}

/**
 * **Where the piece in the way would step**, or `null` when there is nowhere.
 *
 * One reading, asked twice: the book asks it to decide whether a blocked want is
 * still within reach (through `stepAsideForBlocker`, with the piece the gate has
 * just named), and the spend arm asks it here at the moment it fires to get the
 * command. Deliberately *not* stored on the `Want` — a book is built once a turn
 * (`BotSitting`) and a hex the blocker could step to three decisions ago is
 * exactly the sort of fact that goes stale while nobody is looking.
 *
 * The choice, in the ruling's own order:
 *
 *   · **it must be somewhere the piece may come to rest** — `canStopOn`, the
 *     simulation's own reading, which carries the water a land piece may not
 *     stand on, the foreign town it may not walk into and the stacking cap that
 *     started all this. Nothing here restates any of them;
 *   · **friendly ground first**. A garrison that steps outside its own borders
 *     to make room has solved one problem by walking into another;
 *   · then the **cheapest** step, priced through `stepCost` — the one price of a
 *     step (CLAUDE.md), asked with a `zocField` hoisted once for this walk;
 *   · then **neighbour order**, which is `HEX_DIRECTIONS`' and therefore the
 *     same on every machine (hard rule 2).
 *
 * The piece must be able to move **now**: a march ordered at zero movement is
 * accepted as *orders* and clears nothing this turn, so a spent garrison would
 * have the spend arm proposing the same step for ever. `movesLeft > 0` is the
 * whole guard — `advanceAlongPath` spends a step for any positive allowance —
 * and a town whose garrison has already marched is simply out of reach until
 * tomorrow.
 *
 * Somebody else's piece is never moved, for the obvious reason.
 */
export function stepAsideFor(
  state: GameState,
  player: Player,
  city: City,
  item: PurchaseSubject,
  currency: BankCurrency,
): { unitId: number; col: number; row: number } | null {
  const blocker = purchaseHexBlocker(state, player.id, city.id, item, currency);
  return blocker === null ? null : stepAsideForBlocker(state, player, city, blocker);
}

/**
 * The walk itself, taken with the piece already named — `reachOf`'s door into
 * `stepAsideFor` (batch P3b).
 *
 * Two callers and one reading: the arm about to act asks `stepAsideFor`, which
 * asks the gate who is in the way and then comes here; the book has *just* asked
 * the gate for its own reasons and comes straight here with the answer. Nothing
 * about the choice differs between them — which is the point of it being one
 * function rather than two — and what is saved is a second walk of the whole of
 * `purchaseError` for every row the book prices.
 */
function stepAsideForBlocker(
  state: GameState,
  player: Player,
  city: City,
  blocker: Unit,
): { unitId: number; col: number; row: number } | null {
  if (blocker.ownerId !== player.id || blocker.movesLeft <= 0) return null;
  const centre = getTileAt(state.map, city.col, city.row);
  if (!centre) return null;
  const mover = moveProfile(state, blocker);
  const field = zocField(state, blocker.ownerId);
  // Who stands where, once for the ring of six. Nothing moves during this walk.
  const ground = transitField(state, blocker.ownerId);
  let best: { tile: Tile; cost: number; friendly: boolean } | null = null;
  const naval = isNaval(unitDef(blocker.type));
  for (const tile of neighborTiles(state.map, tileHex(centre))) {
    // **Never onto the water** for a land piece (`docs/flags.md` (xxxxxx) part
    // 2): the step ends its march at sea, and the bot then left it there.
    if (!naval && isWaterTerrain(tile.terrain)) continue;
    if (!canStopOn(state, blocker, tile, mover, ground)) continue;
    const price = stepCost(state.map, centre, tile, mover, field);
    if (price === null) continue;
    const friendly = tileOwnerPlayerId(state, tile.col, tile.row) === player.id;
    if (
      best === null ||
      (friendly && !best.friendly) ||
      (friendly === best.friendly && price.cost < best.cost)
    ) {
      best = { tile, cost: price.cost, friendly };
    }
  }
  return best === null ? null : { unitId: blocker.id, col: best.tile.col, row: best.tile.row };
}

// --- small shared shapes ------------------------------------------------------

/** One purchase want, folded. `buy` is set only where the rules allow one today. */
function want(
  label: string,
  currency: WantCurrency,
  reach: { price: number; outOfReach: boolean },
  city: City,
  item: PurchasableItem | PurchasableProject,
  terms: ValueTerm[],
): Want {
  const folded = appraise(terms);
  return {
    label,
    currency,
    price: reach.price,
    worth: folded.total,
    delay: 0,
    terms: folded.terms,
    outOfReach: reach.outOfReach,
    ...(reach.outOfReach ? {} : { buy: { cityId: city.id, item } }),
  };
}

/**
 * **The same opinion, read as though this empire held one town** — the context a
 * rite is priced through (batch H12).
 *
 * `ValueContext.cities` is the number every city-scoped arm of the evaluator
 * multiplies a clause by, because a *card* is held by an empire and pays in every
 * town of it. A rite is not held by an empire: it is said over one town, for ten
 * turns, and paid for once. So the honest reading is the same evaluator asked of
 * the same board with that one number set to one.
 *
 * A copy rather than a mutation, for the context's own stated lifetime rule — and
 * taken **once per plan** rather than per row, because the memos in `value.ts`
 * and `prices.ts` are keyed on the context object and a fresh one per rite would
 * price the whole empire's books five times a town.
 */
function townScoped(ctx: ValueContext): ValueContext {
  return { ...ctx, cities: 1 };
}

/** This empire's towns, in founding order — an array, so the walk is the log's. */
function ownedCities(state: GameState, playerId: number): City[] {
  const towns: City[] = [];
  for (const city of state.cities) {
    if (city.ownerId === playerId) towns.push(city);
  }
  return towns;
}

/** Does this empire hold any piece of this type at all? */
function ownsAny(state: GameState, playerId: number, type: UnitTypeId): boolean {
  for (const unit of state.units) {
    if (unit.ownerId === playerId && unit.type === type) return true;
  }
  return false;
}

/** A card's own printed name, for a row a reader has to recognise. */
function cardNameOf(id: OrderId): string {
  return anyCardDef(id).name;
}


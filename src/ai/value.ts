/**
 * **One currency, and every opinion priced in it.**
 *
 * Tier 1 of the ladder Entry LIII wrote down (*"scored greedy on the sim's own
 * explainers → one value currency + weights"*). The bot's v0 answered every
 * question with a *fixed list* — a build order, a preference for an effect
 * label, the cheapest open technology — and a fixed list cannot trade a library
 * against a swordsman, which is the only question a 4X seat ever really asks.
 *
 * This module is the exchange rate. `data/ai.json`'s `weights` block says what
 * one per-turn point of each of the six voices is worth **in this age**, and
 * what a bead, a die, a technology, a citizen, a city and a point of combat
 * strength are worth beside them. Everything here folds some *shape* — a bag of
 * yields, a card's effects, a technology's gifts — into that one number, so
 * `bot.ts` can compare things that have nothing else in common.
 *
 * Three rules hold this file together, and each of them is load-bearing:
 *
 *   · **It is pure and it is flat.** No state is mutated, nothing is cached
 *     between calls, and every constant is a key in `data/ai.json`. The vector
 *     is the *optimizer's surface*: the successor on the ladder is self-play
 *     parameter tuning, which needs a flat JSON file it can rewrite and a
 *     scoring function that reads it fresh. A weight in a `const` is a weight a
 *     tuner cannot reach.
 *   · **It never reads a rule.** Deltas come from the simulation's own folds —
 *     `foldCity(state, city, [candidate])` against `foldCity(state, city)`
 *     is the whole of "what would this building pay", staged by Entry XVII and
 *     hypothetical-aware because the simulation already does that arithmetic.
 *     This module only ever *weights* an answer somebody else computed.
 *   · **Every shape has an arm, and an unread one is named** (batch H2 of
 *     `docs/audit/orchestrator.md`). `scoreEffect` switches on an aliased
 *     discriminant and ends in a `never`, exactly as `applyCommand`'s reducer
 *     does, so a member of `CardEffect` declared in `statecraftData.ts` with no
 *     arm here stops compiling. The earlier reading of this rule — *"a `never`
 *     check would make adding a card shape a compile error in the AI, which is
 *     not where that decision belongs"* — was measured wrong by the audit: 23 of
 *     the 46 shapes fell through the `default` and 161 live effect rows were
 *     worth one constant apiece, which is not a decision anybody made. A shape
 *     with no honest reading still scores `score.unknownEffect`, but it now says
 *     so **by name** with a line saying why, and adding a shape is a compile
 *     error that costs one such arm. Zero is still never the answer: it would
 *     make a card this bot cannot read strictly worse than a blank one.
 *
 * Why it is its own module rather than more of `bot.ts`: the two answer
 * different questions. `bot.ts` is a *policy* — what does this seat do next —
 * and every function in it ends in a `Command`. This is an *appraisal*, and
 * every function in it ends in a number. The seam is also what makes the
 * scoring testable without playing a game.
 *
 * **Every appraisal returns its arithmetic** (the spectate pass)
 * ---------------------------------------------------------------
 * Each fold below comes in two forms: an `explain…` that returns an `Appraisal`
 * — a labelled term list and the number it folds to — and the plain
 * `valueOf…`/`score…` name, which is that appraisal's `.total` and nothing else.
 * The number is **computed by folding the terms** (`foldTerms`), not computed
 * separately and described afterwards, so a printed breakdown and the bot's
 * actual comparison can never disagree. The fold walks the list in the order the
 * clauses were written, which is why the totals are bit-for-bit what they were
 * before the terms existed: a regrouped floating-point sum is a different
 * number, and the bot's contract is that the same board produces the same
 * command.
 */

import { humanOrderRarity } from '../sim/difficulty';
import { GREAT_WORK as GREAT_WORK_RULES } from '../sim/greatWorkData';
import { foldEmpireRates } from '../sim/yields/empire';
import { seatBest } from './councilPlan';
import { type TileContextField, tileContextField } from './ground';
import { type BestChance, type HandOdds, bestOfHand, expectedBest, handFromBags, rerollGain } from './handOdds';
import type { AiConfig, RuleShareId } from './aiConfig';
// The seat's books, a type only: `armySupport.ts` is a leaf this file only names.
import type { SeatBooks } from './armySupport';
import { type Appraisal, type ValueTerm, appraise, foldTerms, nest } from './decision';
import { decisionMemoShadow, decisionMemoTally, keepingEpoch, keepingScope, withGuard } from './decisionMemo';
// **Type-only, and deliberately so.** `wants.ts` reads this module's folds at
// runtime; this module only needs to *name* the book its context carries. The
// import is erased at build, so the leaf stays a leaf — `statecraft.ts`'
// documented exception one system over.
import { declarationLean } from './diplomacy';
import { followShare } from './missions';
import type { WantBook } from './wants';
import { tilePurchaseForecast } from './tilePurchaseForecast';
// Type-only for the same reason: `chain.ts` reads this module's folds at
// runtime, and this module only needs to *name* the chains its context carries.
import type { BeadChain, ExpansionChain, TechChain } from './chain';
import type { FoundingSite } from './settlerSites';
/**
 * Type-only, and deliberately: `routes.ts` reads this file at runtime (the pay
 * of a route is `explainYields` of the simulation's own fold), so a value import
 * back would be the cycle `test/mapgen/moduleCycles.test.ts` exists to catch one
 * system over. The *term* a route slot is worth is therefore built here, beside
 * `hammerTerm`, and the *reading* it is built from is built there.
 */

import type { RouteOutlook } from './routes';

import {
  BUILDING_IDS,
  type BuildingId,
  buildingDef,
  buildingRowSupplies,
  isBuildingId,
  isBuildingOfCategory,
  isPublicWork,
  isWonder,
} from '../sim/buildingData';
// **The one place a building's non-yield facts are read** (CLAUDE.md), and batch
// X8 reads five more of them through it: the demand a court forgives, the coin
// an assay house takes off a price, the wages a throne rebates, what a keep
// mends, what a chapel pays the augurs — beside the walls' hit points X5 already
// folds. Every one of them is asked of `{ buildings: [id] }`, a town holding this
// row and nothing else, so the appraisal never touches a `BuildingDef` field the
// simulation reads for itself.
import {
  buildingAdjacentHeal,
  buildingCityHp,
  buildingDemandRelief,
  buildingPurchaseDiscount,
  buildingRitePay,
  buildingUnitUpkeepRebate,
  foldBuildingCityStat,
} from '../sim/buildingEffects';
// **The levy, as the chain and the town both read it** (batch X1) — the pieces
// this empire is still short, which is what an upkeep rebate on the next piece
// raised here is a rebate *on*. The import is safe in this direction: that
// module names this one's context as a **type** and nothing else, so it is a
// leaf and this is not a cycle.
import { type PlannedRow, buildPlan, fillPlan, plainRows } from './buildPlan';
import { levyReading } from './campaign';
// The citizen levy (the bot levy batch) reads the same leaf for the garrison a
// town is owed, whether a war is on, and which pieces are field soldiers.
import { atWarWithAnybody, fieldSoldiersOf, garrisonAt, garrisonOwed } from './campaign';
// The town's and the empire's published readings, remembered on
// the economy clock. The bot subscribes to the same source of truth the panel,
// the top bar and the Ledger do. See `readings.ts`.
import { readCity, readCurrentTown, readEmpire, readEmpireRates } from '../sim/readings';
import {
  buildingProductionCost,
  // Bot batch BP7: the piece The Sword of State hands over.
  bestMeleeFor,
  bestOfClassFor,
  capitalCityOf,
  carriableSurplus,
  type CityYields,
  channelSurplus,
  projectEffectTurns,
  cityResources,
  controlledResources,
  draftCompletionHammers,
  frontFinishHammers,
  explainFoodCarried,
  foodAlongRoute,
  growthSurplus,
  growthThreshold as citizenGrowthThreshold,
  lendableCopies,
  nextBorderCost,
  otherCarryingRoutes,
  ownedTiles,
  projectBurstHere,
  projectCost,
  resourceCopies,
  spawnTileFor,
  surplusShareCarried,
  tileOwnerCityId,
  tileOwnerField,
  tileOwnerPlayerId,
  uniqueWorkLimit,
  unitProductionCost,
} from '../sim/cities';
// Scientific batch S13: the ground half of a work's gate, asked of a row whose
// technology the seat does not know yet (`worksForecast`).
import { improvementCardError, improvementGroundError, improvementLeaderError, improvementTechError, improvementYieldDelta } from '../sim/improvements';
// Batch X5c: a wall's hit points are read as a share of the bar the simulation
// itself keeps, and priced against the strength that same simulation says the
// town fights with — `cityMaxHp` and `cityBaseStrength`, never a hand-read row.
import { cityBaseStrength, cityMaxHp } from '../sim/combat';
import { foldCity } from '../sim/yields/town';
// Batch X2: the one condition that asks what a hex already *pays* has to be
// handed the hex's own fold, and the fold is the town's — see
// `workedHexesAdmitting`.
import { cityContext, foldTile, yieldContextFor } from '../sim/yields/hex';
import { explainEmpireGold } from '../sim/empireGold';
import {
  type Tile,
  getTileAt,
  improvementAge,
  mapRange,
  tileHex,
  tileIndex,
  tileNeighbors,
  wrappedDistance,
} from '../sim/map';
import { authorityOf, happinessDemand, happinessOf, meterEffects, tierPercent } from '../sim/meters';
import { explainRenown, ladderSteps, renownPerTurn, renownShareReaches, renownThreshold } from '../sim/renown';
// Dominion batch D16: a commission is priced off the simulation's own reading
// of how far its goal has come and of the figures a reward reads, so the card
// face, the HUD chip and the bot cannot disagree about either.
import { commissionFigure, commissionProgress, townFigure } from '../sim/commissions';
// Bot batch BP6: a met goal whose reward cannot land yet keeps its card in the
// chair, so the chair price asks the same question the phase asks.
// Magisterial batch MG17: the work a garden goal names and the seat's work
// families, read where the goals read them.
import { gardenWorkFor, townWorksWorked, workFamiliesHeld } from '../sim/commissions';
// Dominion batch D16: The Upstarts' line is read through feature B's own
// answer to "which empires know more technologies than this one". Scientific
// batch S13 reads the mirror (The Edge of the Sword) and the gap (The
// Translation Movement) through the same module.
import { knowsFewerTechs, knowsMoreTechs, metRivals, techGap, unitAheadOfMet } from '../sim/rivals';
import { allianceGain } from '../sim/alliancePay';
import { alliancesHeld, allyBy, pactBetween } from '../sim/pacts';
// The pair resolution and a road's own length, off the leaf every fold reads
// them from — so an appraisal and a caravan cannot disagree about which roads
// are running or how far apart their two towns are.
import {
  FAMILIES,
  type Family,
  LIVE_GREAT_PERSON_IDS,
  type PersonSpendGrant,
  greatPersonDef,
  isGreatPersonId,
} from '../sim/greatPeopleData';
// Magisterial batch MG17: what an act pays, read through the act's own seams,
// so the act this bot prices and the act the reducer banks are one figure.
import { actProjectOf, agedActFactor } from '../sim/greatPeople';
import { experienceOf, holdsRank, ranksHeld, ranksReached, rankStrength } from '../sim/ranks';
import {
  cityHoldsPost,
  cityPostPays,
  liveRouteCities,
  postGold,
  postSince,
  routeCities,
  routeHexes,
  routeIsInternational,
  routeIsLive,
  routeMode,
} from '../sim/routes';
// Commerce batch T9: The Return Leg is priced off the route's own fold, the
// list the rule copies.
import { explainRouteSenderYield, explainRouteYield, foldRouteYield, senderRouteYields } from '../sim/routeYields';
// Commerce batch T9: the luxuries a seat holds, lends and borrows, read where
// the happiness meter and the luxury yields read them.
import {
  cityResourceYields,
  empireResourceYields,
  importedLuxuries,
  unitHealthBonus,
  resourceTierBoost,
} from '../sim/resourceEffects';
import { lentCopiesAwayBy, lentCopyCount, seatsMayBargain } from '../sim/deals';
import { atWar } from '../sim/wars';
import { RESOURCE_IDS, type ResourceId, resourceDef } from '../sim/resourceData';
// Devotion batch DV9: the rites a town keeps, the price of a rite and of a
// clergy's act, and the holy sites, read where the rules read them.
import {
  type ChargeVerbName,
  availableRites,
  // Bot batch BP7: Stonehenge's free god, at the next rung's price.
  beliefPool,
  chargeCostOf,
  cityRite,
  cityRites,
  cityRiteTurnsLeft,
  holySites,
  nextFaithRungCost,
  pantheonSlots,
  plantingCost,
  religionBeliefPool,
  riteTurnsFor,
  riteUnitTargets,
  keptRiteSchedule,
  cityRiteCoversRealm,
  riteCostFor,
  explainRerollCost,
  ritesDisplacedBy,
} from '../sim/religion';
import {
  LIVE_RITE_IDS,
  RELIGION,
  type BeliefId,
  type ReligionBeliefPool,
  type RiteId,
  beliefDef,
  beliefPoolOf,
  isBeliefId,
  isRiteId,
  riteDef,
} from '../sim/religionData';
// Bot batch BP3: a card is priced on its stamp's own two boards, and the books
// read on them are remembered on the economy clock.
import { type CardImpactSubject, cardImpactWorlds } from '../sim/cardImpact';
import { slateMemo } from '../sim/slate';
// Devotion batch DV9: a faith purchase's price and gate, asked as the want book
// asks them, so the bot and the bank agree about what faith may buy.
import { explainPurchaseCost, purchaseGate } from '../sim/purchase';
import { HEX_MARK_IDS, type HexMarkId, type HexMarkRule, RULES } from '../sim/rulesData';
import {
  type PlayerStatecraft,
  type EmpireRates,
  buildingMatchesYieldPercent,
  // Batch DT17: The Two Capitals.
  cardCapitalIds,
  // Batch DT18: The Grand Canal.
  cardSurplusCarrier,
  // Batch DT19c: The Contented City.
  cardEmpireIncomeShares,
  cityBeliefUnlocksBuilding,
  cityScopeAdmits,
  secondCapitalCity,
  commissionFulfilledTurn,
  countOf,
  // Batch R2d: a building share is priced over the building's package.
  explainBuildingPackage,
  foldBuildingPackage,
  // Batch R3: The Kept Secret's condition, the simulation's own reading.
  knowsUniqueTech,
  liveEffects,
  opusCityOf,
  chairIndicesAtPosition,
  periodicProbe,
  slotTypesOf,
  statecraftOf,
  tileConditionHolds,
  routeGarrisons,
  destinationCitizens,
} from '../sim/statecraft';
// Straight from their own layers rather than through the `statecraft.ts`
// index: through the index, the build warns of a circular import between
// chunks.
import {
  HAND_POSITIONS,
  doctrineBagFor,
  draftCost,
  draftCostFor,
  deckUpgradeOf,
  deckUpgradePrice,
  expectedHandBags,
  foreignCardBag,
  isRainbowSeat,
  isSlotted,
  offerSize,
  rarityFirstOdds,
  rarityOdds,
  orderRarityBase,
} from '../sim/statecraft/draft';
import {
  chairFitFor,
  chairFitWithout,
  neverSeatedError,
} from '../sim/statecraft/council';
import {
  type GroundFacts,
  // Batch G1: the kinds a tier-26 government raises, so its price reads them.
  CARD_TYPE_RAISED_KINDS,
  cardTypeAmplifierMatches,
  wonderWorkYieldLines,
  cardActionRule,
  cardCollectionShare,
  chairReadingsAt,
  cardRareWeight,
  cardRarityPoints,
  townRangeReach,
  cardRulePercent,
  effectsOfKind,
  garrisonedUnitIds,
  nearbyHealingTargets,
  unitIdsNearGenerals,
  cardBehaviorRule,
  groundFactsFor,
  yieldClausesOf,
  ownBeliefsOf,
  helpings,
  oneOfAKind,
  tradePartnerSeats,
  tradingPartnerSeats,
  alliancePayTimes,
  cardEmpireRenownShares,
  greatPersonFamiliesGained,
  surplusRowReaches,
  // Bot batch BP3: a growth rule's surplus that a card moves into production is
  // on the books, so the stamp holds it.
  surplusMoverFor,
  foreignGroup,
  townBuildings,
  townHoldsBuilding,
  townShelf,
  unitMatches,
  anyCardDef,
  cardLevyAftermaths,
  cardLevyShortestTurns,
  timedEffectIsLive,
  explainFollowerLinesAbroad,
  // Batch K2: the kinds a second reading leaves out, The Apostolic Camera's row
  // test and the voices an empire banks, so a price reads what the walk reads.
  CHAIR_READS_ONCE,
  GOD_READS_ONCE,
  GOVERNMENT_READ_NOT_AT_ALL,
  VOICES_AN_EMPIRE_BANKS,
  isLineAbroadRow,
  // Batch K2: the one walk for "does this scope name X".
  scopeAsks,
  yieldAmplifierReads,
  heldReligions,
  buildingPassesTest,
  productionBonusReaches,
  buildingUpkeepRebateMatches,
  cardTierBoost,
  isCityScopedCount,
  isRaisingWonderOrOpus,
  noMetEmpireAhead,
  offTheChairRows,
  techPriceRowReaches,
  // The Trapezitai: the credit a row gives, counted as the simulation counts it.
  creditOfRow,
} from '../sim/statecraft/evaluator';
// The citizen levy's own figures, read where the levy verb reads them, so the
// bot and the city panel price one levy alike (the bot levy batch).
import { levyBankGains, levyHammers, levyGrantFor, levyRiteChoices, levyStandingWait, opusWorkshop, wonderWorkshop } from '../sim/levies';
// Bot batch BP8: a camp is priced by the raiders it sends, at the wild's own
// muster cadence.
import { campCadence } from '../sim/barbarians';
// Expansionist batch E13: The Burghers' faster guild bar is priced off the
// simulation's own reading of a town's bar, its share cap and its trades.
import { explainGuildInflow, idleCitizens, nextGuildFamily } from '../sim/guilds';
import { canFormGuild } from '../sim/specialists';
import {
  type CardPaysEffect,
  type ForeignGroup,
  type CardEffect,
  type CardId,
  type RiderBuildingTest,
  type CardPeriodicEffect,
  type CharterSpec,
  charterImprovements,
  type CityScope,
  type CombatCondition,
  type CommissionFigure,
  type CommissionGoal,
  type CommissionReward,
  type CountKind,
  type GrantCount,
  type OccasionMeasure,
  type OrderId,
  type OrderRarity,
  type RateSource,
  type TallyOccasion,
  type TileCondition,
  type UnitFilter,
  type WindfallOccasion,
  type LevyUse,
  type CardLevyEffect,
  type ChairType,
  type Band,
  GOVERNMENT_TIERS,
  LEVY_USES,
  doctrineDef,
  governmentDef,
  governmentsAtTier,
  isCharter,
  isDoctrineId,
  isGovernmentId,
  isOrderId,
  countedTypeOf,
  orderDef,
  orderKeyword,
  scalerShape,
  onDraftUnitCount,
} from '../sim/statecraftData';
import { courtOf } from '../sim/independents';
import { PROJECT_IDS, type ProjectId, isGreatWorkProject, projectBurstFor, projectDef, projectRenownFor } from '../sim/projectData';
// `citiesOf` is the one town walk every evaluator uses (CLAUDE.md) and batch
// X2's scope reading is asked over it, so the import is no longer type-only.
import {
  type City,
  type GameState,
  type Player,
  bankedTowardItem,
  bankedTowardTech,
  citiesOf,
  isIndependentSeat,
  cityById,
  cityReligion,
  countFirsts,
  foundedReligion,
  playerById,
  realPlayers,
} from '../sim/state';
// Scientific batch S13: a technology's price is the simulation's own fold
// (`explainTechCost`, `foldTechCost`), so the bot and the reducer charge the
// same beakers for a charter technology and its premium.
import {
  availableTechs,
  techsShutByCharter,
  buildError,
  explainTechCost,
  foldTechCost,
  hasAbility,
  isUnlocked,
  researchExpansion,
} from '../sim/tech';
import { ALL_TECH_IDS, LAST_TECH_AGE, type TechAge, type TechId, buildingMatchesAge, highestAge, isTechId, techDef } from '../sim/techData';
import { improvementCountsAs, isUniqueImprovement, IMPROVEMENT_IDS, type ImprovementId, improvementDef, improvementYield, isTendedWork, workForFamily } from '../sim/improvementData';
import { readTileYield } from '../sim/terrainData';
import {
  UNIT_TYPE_IDS,
  type UnitTypeId,
  isCombatant,
  isNaval,
  isUnitTypeId,
  unitDef,
  unitMaxHp,
  unitStampStrength,
} from '../sim/unitData';
import { explainBuildingUpkeep, unitUpkeep, unitUpkeepTotal } from '../sim/upkeep';
import { isExploredBy, isVisibleTo } from '../sim/visibility';
import { round } from './decision';
import { signed } from './decision';
// The prices every reading here is quoted in (`prices.ts`). That file imports
// only the `ValueContext` type back, so this value import is not a cycle.
import { explainLump, lumpOfPoints, paymentCost } from './gifts';
import {
  type Voice,
  type YieldBag,
  VOICES,
  ageBand,
  bagOfTileYield,
  buildTurns,
  costOfUpkeep,
  delayDiscount,
  delayTerm,
  explainUpkeepCost,
  explainYields,
  hammerPrice,
  hammerTerm,
  meterWeight,
  meterWords,
  onContext,
  ratesOf,
  routeSlotTerm,
  valueOfYields,
  voiceWeight,
  weightWords,
  yieldWeight,
  planTurns,
  forecastRate,
  forecastAhead,
  incomeTurns,
} from './prices';
// How far a card's scope reaches (`scopeReach.ts`). That file imports only the
// `ValueContext` type back, so this value import is not a cycle.
import {
  capitalAdmits,
  capturesAhead,
  improvedHexesAhead,
  scopePromisesABuilding,
  empireIncomeShareWorth,
  groundOfHexLine,
  hexPercentShareOf,
  killsAtWar,
  oneTownShare,
  promisedMirror,
  promisedYieldPercent,
  realmTownsAdmitting,
  scopeNote,
  scopeShare,
  townAhead,
  townHolding,
  townsAdmitting,
  townsAtWar,
  warIntent,
  wholeShareOf,
  workedHexesAdmitting,
} from './scopeReach';

/**
 * Everything an appraisal needs to know about *this empire, this turn* that is
 * not in the thing being appraised.
 *
 * Hoisted once per decision (`valueContext` in `bot.ts`) rather than derived per
 * candidate, for `tileOwnerField`'s stated reason one system over: `netGold`
 * prices every city in the empire, and asking it once per building row would be
 * forty empire sweeps to choose one queue item. **Its lifetime is one
 * decision** — the same bargain — because a context that outlived its loop would
 * appraise against a treasury the state has moved past.
 */
export interface ValueContext {
  /**
   * **The seat's own configuration** — `aiConfigFor(player.persona)`, which is
   * the balanced sheet for most seats and a sparse override of it for the rest.
   *
   * It rides in the context rather than being swapped into a module global for
   * one reason, and it is the reason two personas are a feature at all: two
   * seats appraise *in the same turn*, and a global swapped between them would
   * make a decision a function of whichever seat asked last. A context is
   * already the thing whose lifetime is one decision (see below), so the seat's
   * taste belongs in it beside the seat's treasury.
   */
  ai: AiConfig;
  /**
   * **The board this opinion is about**, and whose seat is holding it.
   *
   * Here for the readings that cannot be made off a row at all — what this
   * empire *actually* counts today (`countOf`), and which of its towns could
   * still raise a given building. Its lifetime is the context's, which is one
   * decision, for the stated reason: a board that outlived its loop would be
   * appraised against a world the state has moved past.
   *
   * Nothing here mutates it, and nothing here reads sim randomness — this file
   * is still pure and flat. It reads the simulation's own folds, which is the
   * module's second rule rather than an exception to it.
   */
  state: GameState;
  /** Whose appraisal this is. The seat every reading above is taken for. */
  playerId: number;
  /** The empire's age, from `highestAge`. Indexes every yield weight. */
  age: TechAge;
  /**
   * Towns held. **Uncapped since batch 7** — `score.cityCap` clipped it at six so
   * that an "in every town" card could not run away with a wide empire, and the
   * acceptance says a wide empire simply *does* get more out of one.
   */
  cities: number;
  /**
   * **The seat's books for the sitting** (batch BP1, `docs/flags.md`
   * (ooooooo) P2): the net gold a turn and the army's wages, read once when the
   * sitting opened (`seatBooks`, `bot.ts`). The disband arm, the soldier forecast
   * (`armySupport.ts`) and this context's own gold pressure all read the net from
   * here, so they cannot disagree inside a turn.
   */
  books: SeatBooks;
  /**
   * How much dearer a coin is than the weight table says, ≥ 1.
   *
   * **The collapse lever** (design ledger Entry LIX finding 1: both seats at
   * −125💰/turn and −1,642 in the treasury by t160). One number does two jobs
   * and that is deliberate: gold *deltas* are multiplied by it, so a market
   * outbids a library when the books are bleeding, and gold *upkeep* is charged
   * at it, so a maintained building stops looking free. A single knob keeps the
   * two halves from ever disagreeing about how bad the debt is.
   */
  goldPressure: number;
  /**
   * Why the pressure reads what it does, when the reason is not simply the
   * books — today only the opening grace (`solvency.graceTreasury`). Empty
   * otherwise, and appended to every printed pressure so a reader of the feed
   * can see a 1 that was *decided* rather than merely arrived at.
   *
   * A label, never a number: it changes no fold, so no pin moves.
   */
  pressureNote: string;
  /**
   * Enemy combat pieces standing within `threat.radius` of one of this empire's
   * towns, each counted by its owner's weight (`threatLevel`, `bot.ts`): one for
   * the wild and for an empire at war with this one, a share for a peaceful
   * neighbour's (batch BP1). Zero in a quiet world, and not always a whole number.
   */
  threat: number;
  /** Weighted enemies near each city, for defenses that protect only that city. */
  cityThreats?: ReadonlyMap<number, number>;
  /**
   * **What the seat has sighted** — the wild's camps it has charted and the
   * hostile pieces it can see (`sightedThreat` in `bot.ts`), read through this
   * empire's own fog and never off the true board.
   *
   * `threat`'s wider sibling and deliberately not a replacement for it: that one
   * is "an enemy is at my gate", this one is "there is a lot of wild out there".
   * Two counts rather than one number because the two are weighted separately
   * (`threat.armyPerSightedCamp`, `armyPerSightedHostile`) and because a printed
   * appetite that could not say *what* it had seen would be a number a reader of
   * the feed has to take on trust.
   */
  sighted: { camps: number; hostiles: number };
  /**
   * **This seat's war plans and its recent fighting** (bot batch BP4), read
   * once for the context in `warOutlook` (`bot.ts`). The kill, capture and
   * death riders are priced at rates read from it (`occasionRate`), so a seat
   * that plans a war prices the bonuses for killing above a seat that does not.
   */
  warOutlook: WarOutlook;
  /**
   * 1 while this empire holds a god and has founded no religion, 0 otherwise —
   * the one window in which the road to a prophet is the most valuable thing on
   * the chart. `threat`'s sibling: a fact about the world that swings one term
   * of the appraisal and swings back when it is answered.
   */
  faithAppetite: number;
  /**
   * **What a coin and a point of faith are worth to *this* empire, today** —
   * the shadow prices (`shadowPrices`, `wants.ts`), and the numbers every fold
   * below prices a gold or a faith yield at.
   *
   * The weight table is no longer the live value of those two voices; it is the
   * **prior** and the band anchor. What replaces it is a reading of the empire's
   * own want book: if the best thing a coin could do is finish a granary at
   * eight points a coin, a coin is worth eight, and a market that pays four of
   * them a turn is worth what a market that pays four of them is *really* worth
   * to this empire. If there is nothing left to buy, a coin is worth the floor
   * of the band and the arms stop chasing gold they have no use for.
   *
   * **Gold's price subsumes `goldPressure`.** The prior it is banded around is
   * `weights.gold × goldPressure`, so a bleeding empire's prices start dear and
   * the multiplication is not taken twice — which is why nothing below
   * multiplies a gold term by the pressure any more.
   *
   * **The two constraints join them in batch 4** — `authority` and `happiness`,
   * read through `meterWeight` rather than `voiceWeight` because a meter is not
   * a yield: it is a *capacity*, and a point of it is only dear while something
   * this empire wants is over-spending it. See `meterPrices` in `wants.ts`.
   *
   * The four remaining voices read the table exactly as before (`voiceWeight`).
   * **Hammers are deliberately not among them**, and that is batch 4's one
   * written-down non-delivery: see `chain.ts`' note on what a hammer costs.
   */
  prices: {
    gold: number;
    faith: number;
    /**
     * **What a point of culture is worth to this empire** (batch 6) — the draft
     * plan's own reading. Culture buys exactly one thing in this game, the next
     * draft, so its price is what that draft's hand is worth per point of the
     * meter it fills: an empire whose government's pool is full of cards it
     * wants prices culture dear, and one whose slots are full of better cards
     * than the pool can deal prices it at the band's floor.
     */
    culture: number;
    authority: number;
    happiness: number;
  };
  /**
   * Why each price reads what it does — "faith is dear: the first religion is
   * worth 600 for 120 faith". Printed beside every priced term, and a **label**
   * like `pressureNote`: it changes no fold, so no pin moves.
   */
  priceNotes: {
    gold: string;
    faith: string;
    culture: string;
    authority: string;
    happiness: string;
  };
  /**
   * **The book the prices were read off** — every want this empire has in
   * either bank, ranked by nothing and priced by everything (`wants.ts`).
   *
   * It rides on the context because it is built there and because the spend
   * arms need the very list the prices came from: a book rebuilt in the arm
   * would be a second walk of the same rows that could disagree with the price
   * every other arm is reading.
   *
   * It is appraised at the **prior** — a want book priced at the shadow prices
   * it is itself about to set would be a fixed point nobody has asked for, and
   * one honest pass is what batch 1 ships. See `valueContext` in `bot.ts`.
   */
  wants: WantBook;
  /**
   * **The expansion chain** (`expansionChain`, `chain.ts`) — the next town this
   * empire would found, priced as a chain: the settler it has still to raise,
   * the walk to the site, the writ and the contentment founding would spend.
   *
   * `null` when there is nowhere legal to found inside the search radius, which
   * is an empire with no expansion chain rather than one with a worthless one.
   *
   * It rides on the context for `wants`' reason exactly — it is built once per
   * decision, and the two arms that read it (the settler candidate and the
   * escort soldier) would otherwise each walk the map for it. It is also what
   * the two **constraint prices** are read off, which is why it is built before
   * them and appraised, like the book, at the prior.
   */
  expansion: ExpansionChain | null;
  /**
   * **The legal sites near this empire's towns** (bot batch BP10,
   * `settlerSites.ts`): every hex within `expansion.siteSearchRadius` of a town
   * of the seat where a town may be founded, nearest to a town first. Read once
   * for the context, from the board alone. Where a settler is priced or sent,
   * each site is asked again for its legality and against the claims of the
   * seat's other settlers, so a town founded during the turn is seen.
   */
  sites: readonly FoundingSite[];
  /**
   * **Every tech chain this empire is executing** (`liveChains`, `chain.ts`) —
   * the research goal it is aiming at, and one per technology it holds whose
   * buildings some town of its has still to raise.
   *
   * Batch 3's touch point (b): a build candidate that **is** a step of one of
   * these folds `chain.worth ÷ chain.stepsRemaining` as a labelled term, and a
   * purchase that would deliver one folds what the delivery buys the chain in
   * turns. It rides on the context for `wants`' reason exactly — it is built
   * once per decision, and an arm that rebuilt it would be a second walk of the
   * same rows that could disagree with the one the other arms read.
   *
   * Appraised at the **prior**, like the book: chains priced at shadow prices
   * they are themselves about to help set would be a fixed point nobody asked
   * for. See `valueContext` in `bot.ts`.
   */
  chains: TechChain[];
  /**
   * **What a middling town of this empire makes in a turn** — the median of its
   * towns' `foldCity().production`, and 1 for an empire with no town at all.
   *
   * The one estimate behind every *build* delay in the bot (batch 2 of
   * `docs/bot-priorities.md`): a row costs hammers, and "how long until this is
   * standing" is that cost over what a town actually makes. The **median**
   * rather than the mean because one hammer-rich capital beside three hamlets
   * should not tell the beeline that every town raises a library in four turns.
   *
   * Hoisted here for the context's stated bargain: `explainTechGifts` is asked
   * of fifty nodes a turn and a counted card of every row in a hand, and each of
   * them would otherwise price every town in the empire to answer one division.
   */
  medianProduction: number;
  /**
   * **What this empire's busiest town makes in a turn** — the median's sibling,
   * taken in the same sweep, and the denominator of exactly one delay: the
   * twelve-hundred-hammer great work (`beadChain`, batch 5).
   *
   * A capstone is not raised by a middling town and never has been: the endgame
   * arm picks the busiest town for it (`isOpusTown`), so the honest estimate of
   * *when the work would stand* is that town's rate rather than the empire's
   * middle one. Every other build delay in the bot stays on the median, because
   * every other row is one a middling town really does raise.
   */
  bestProduction: number;
  /**
   * **Beakers a turn, as the simulation's own books read them**
   * (`foldEmpireRates().sciencePerTurn`) — the denominator of every *research*
   * delay, and hoisted for the same reason as the median above: the worker plan
   * asks "how far off is the node on my plan" once per hex.
   */
  scienceRate: number;
  /**
   * **The bead race, as a chain** (`beadChain`, `chain.ts`, batch 5) — the road
   * from here to a closed great work, priced at `weights.victory` and delayed by
   * the rod, the road and the raising.
   *
   * `null` when no row on the table is the finish line at all. Otherwise it is
   * present on every context and **worth nothing at all** until the race is
   * within reach, which is the batch's null half: an empire twenty beads short
   * at a bead every thirty turns prices the curtain at zero and no candidate
   * anywhere carries its term.
   *
   * It is built **first** of the four things hanging on this context, because the
   * tech chains read it (a node carrying `paysBead` is a step of the race) and
   * nothing it reads is a chain.
   */
  race: BeadChain | null;
  /**
   * **What this empire's trade stands at** (`routeOutlook`, `routes.ts`, batch
   * 8) — the slots it holds, the ones spoken for, the best route a new caravan
   * could run, and the best one more slot would open.
   *
   * It rides on the context for `wants`' reason exactly: the gate behind it runs
   * A* over a pair of towns, and a caravan's worth is asked of every town's
   * build list and a market's of every row of every town. Asked per candidate it
   * would be a pathfind each; asked once it is one sweep of the towns.
   *
   * Built on the **prior**, like the book and the chains — a route priced at the
   * shadow prices it is itself about to help set would be the fixed point batch
   * 1 refused.
   */
  routes: RouteOutlook;
  /**
   * **Every resource kind standing on this empire's own ground** — improved or
   * not, worked or not, revealed or not (batch 8's uniqueness ruling).
   *
   * The one reading of *"is this seam new to us"*, shared by the site scorer and
   * by the tile the purchasing plan would buy, so the two cannot disagree about
   * what a first silk is worth. It is deliberately **potential** rather than
   * access: a copy inside the borders that nobody has mined yet is still a copy,
   * because the investment that opens it is an investment this empire may make
   * whenever it likes, and paying twice for the same signature is what the bonus
   * exists to prevent.
   *
   * Hoisted here for `medianProduction`'s reason: it is one sweep of the map,
   * and the settler's arm asks it of two hundred candidate hexes.
   */
  realm: ReadonlySet<ResourceId>;
  /**
   * **How many copies of each strategic resource this empire could still spend**
   * — `availableCopies` per kind, taken once (batch R5).
   *
   * The reading that tells a first copy apart from a ninth. Under the copies
   * model a unit holds one copy of what it needs for as long as it lives, so a
   * seam is two different things at once: the first copy of a kind switches on
   * that kind's empire-wide bonus, once and forever, and every copy after it is
   * one more unit this empire may field. An empire with twenty spare horses
   * gains almost nothing from a twenty-first; an empire with none gains a whole
   * branch of its roster back. `newResourceTerms` is where the two are priced
   * apart, and this is the number it tapers on.
   *
   * **Access, not ground** — `availableCopies` counts what the empire may draw
   * on and subtracts what its army and its queues have already spoken for. That
   * is deliberately the other reading from `realm` above: `realm` answers "have
   * we a seam of this kind anywhere in our borders", which is the right question
   * for a bonus paid once, and this answers "have we a copy to hand", which is
   * the right question for a copy that gets spent.
   *
   * Hoisted for `realm`'s reason: `availableCopies` walks this seat's units and
   * its towns' queues, and the settler's arm prices two hundred candidate hexes
   * in one decision, so it is taken once per kind per decision rather than once
   * per hex. Strategic kinds only — nothing else has copies to spend.
   *
   * **Not memoised, and it does not need to be.** Batch R1 refused to put
   * `availableCopies` on either clock and argued it at length in
   * `src/sim/cities.ts`; nothing here weakens that. Measured on a duel board
   * played sixty turns: **28 µs** for all seven kinds, against **11.6 µs** for
   * `realmResources` sitting beside it and **17.5 ms** for the whole context
   * they both ride on. That is **0.16%** of one decision's hoisting, so the walk
   * runs fresh and the question of caching it does not arise.
   */
  spare: ReadonlyMap<ResourceId, number>;
  /**
   * **Read the board as it is today, with no promise** (bot batch BP3). Set only
   * on the copy `todayContext` makes, which also has no tech chains. Under it the
   * readings that would count a shelf, a town or a count still to come count
   * nothing for them: the chains' promised buildings, a wonder's town, the
   * potential half of a counted line, a stand-in for cards held later.
   *
   * Its one use is to split the walk of an effect the books already show into
   * the part a card's stamp holds and the growth the bot still prices
   * (`beyondTheStamp`). Absent everywhere else, so no other reading moves.
   */
  today?: true;
  /**
   * **A belief is being chosen** (bot batch BP5, fault B7). Set only on the copy
   * `faithChoiceContext` makes, which prices an enhancer belief at a choice. Under
   * it a count of the towns that follow the seat's religion also counts the
   * seat's own towns that the religion can expect to hold (`faithTowns`), as a
   * promise. Absent everywhere else, so no Order's count moves.
   */
  faithChoice?: true;
  /**
   * **The sitting this context belongs to** (bot batch BP15, stage 2), or absent
   * for a context built outside one. `seatContext` (`bot.ts`) builds the
   * sitting's context with one, and every context made from it by a spread (the
   * prior, the chains', the book's, the final one, `todayContext` and the rest)
   * carries the same object. A few readings that do not depend on the prices a
   * context holds, or whose prices were judged close enough, are kept on it for
   * the whole sitting rather than once for each context or each tick of the
   * economy clock: the card stamps (`stampReadingOf`) and the chair reading
   * (`chairReading`). Its identity is the key; nothing reads inside it.
   */
  sitting?: SittingKey;
}

/** The identity a sitting's contexts share (`ValueContext.sitting`). It holds nothing. */
export interface SittingKey {
  readonly seat: number;
}

/**
 * **What a seat's war plans and recent fighting say** (bot batch BP4,
 * `docs/flags.md` (ooooooo) B2). Every field is read off the board or off the
 * records the game already keeps; nothing here is stored.
 *
 * The plans are two readings: whether the seat is at war with another empire
 * now, and how close it stands to declaring one (`declarationLean`, read with
 * its own sheet). The fighting is the war-loss list the game keeps
 * (`Player.warLosses`): each record names the empire that destroyed
 * or took the piece or town, so the pieces and towns this seat took inside the
 * window are a count of records on the other seats' lists.
 */
export interface WarOutlook {
  /** At war with another empire now. The wild does not count. */
  atWar: boolean;
  /** The largest lean toward a war on a rival, 0 to 1. Read only at peace. */
  lean: number;
  /** Soldiers spare of the garrisons its towns are owed (`strikeForce`). */
  spare: number;
  /** Rival pieces it destroyed or took in the recent window, a turn. */
  kills: number;
  /** Towns it took from rivals in the recent window, a turn. */
  towns: number;
  /** Its own pieces rivals destroyed or took in the recent window, a turn. */
  losses: number;
}

// The prices that every reading below is built on live in `prices.ts`.

// --- the rows ---------------------------------------------------------------

/**
 * A building's worth **beyond its yields** — everything the hypothetical
 * `foldCity` cannot see.
 *
 * The split is exactly the simulation's own: flat yields fold in `foldCity`
 * (so a candidate handed to it as a `hypothetical` is already priced, staged and
 * percentaged by the real arithmetic), while happiness, authority capacity, the
 * defensive stat, the renown trickle, a wonder's `effects` and a capstone's
 * completion grants are read *off the row* — which is `buildingEffects.ts`' own
 * division of labour one reader over.
 *
 * A **bead** is where the endgame enters the build list: the Opus and the
 * Observatory's three great works each carry `onComplete: [{ grant: 'bead' }]`,
 * and `weights.bead` is what makes a thousand-hammer row worth starting. The row
 * that `endsTheGame` carries `weights.victory` on top, because finishing it is
 * not a bead — it is the curtain (Entry LVIII).
 *
 * **A row's per-turn lines are rates and its completion lines are lumps, and the
 * two are priced through the one exchange** (batch X12, the ruling on
 * `docs/flags.md` item (ggg) said one fold over from the projects). Happiness, a
 * wall, a route slot, the renown trickle: those go on paying every turn the row
 * stands, and `push` amortises them over the turns of effort the raising costs.
 * The renown a capstone pays *when it is finished*, the glass bead, the free
 * technology: those arrive once and never again, and folded at full weight beside
 * the rates they were the biggest number on a wonder's row — a Walls of Uruk read
 * its ten renown as though it paid ten renown a turn for ever. Each goes through
 * `lumpOfPoints` now, `explainLump`'s sibling for a gift that is points rather
 * than a bag of voices, at the same `score.lumpTurns`. The one grant that stays a
 * standing thing is the free **piece**: it is on the board from the turn it lands
 * and goes on being a piece.
 *
 * The bead is the race's while the race is live, never both (`raceIsLive`) — the
 * arm that appraises this row folds `raceTerm` beside it, and one bead paid twice
 * is what that gate exists to stop.
 *
 * Nothing here compares a building against a name: every clause is a marker on
 * the row, which is the discipline `src/sim/` keeps and a reader of the same
 * tables has no business breaking.
 *
 * **Every field of the row is accounted for** (batch X8): it is either folded
 * here or it names its reason in `BUILDING_ROW_SILENT` below, and a source
 * register (`aiAppraisal.test.ts`) fails the day `BuildingDef` grows a field that
 * is neither. The audit's own list — `demandRelief`, `unitUpkeepRebate`,
 * `purchaseDiscount`, `healsAdjacent`, `ritePays` — joins the fold here; the
 * `tileYields` and `irrigates` beside them are *silent on purpose*, because the
 * caller's own `foldCity` hypothetical already pays them (see the register).
 *
 * `city` is the town that would raise it, and it sharpens the one term that is a
 * function of a town's **size** — the demand a court forgives. `hammerPrice`'s
 * bargain exactly: absent, the fold prices the empire's middling town, which is
 * the honest fallback for a caller that does not say who is asking.
 *
 * **A town that already holds the row through a card gains nothing from what it
 * does** (Expansionist batch E13): The Cura Aquarum's towns hold an Aqueduct
 * they did not build (`townHoldsBuilding`, E12). A real one built there adds no
 * water and no growth line, because the town fold counts a building once, so
 * this fold prints one line at nought and keeps only the wager term, which
 * reads what was built.
 *
 * `wager` false leaves the wager term out. The price of a building a card
 * grants (`heldBuildingWorth`) asks it that way, because a held building is not
 * built and a wager counts only what was built.
 */
export function explainBuildingRow(
  id: BuildingId,
  ctx: ValueContext,
  city?: City,
): Appraisal {
  const def = buildingDef(id);
  const terms: ValueTerm[] = [];
  if (city !== undefined && !city.buildings.includes(id) && townHoldsBuilding(ctx.state, city, id)) {
    terms.push({
      label: `${city.name} already holds the ${def.name} through a card, so it does nothing more here`,
      value: 0,
    });
    return appraise(terms);
  }
  const defended = middlingTown(ctx, city);
  const defenseThreat = defended === undefined ? 0 : (ctx.cityThreats?.get(defended.id) ?? ctx.threat);
  if (def.happiness !== undefined) {
    terms.push({
      label: `${signed(def.happiness)} happiness × ${meterWords(ctx, 'happiness')}`,
      value: def.happiness * meterWeight(ctx, 'happiness'),
    });
  }
  if (def.authorityCapacity !== undefined) {
    // **The capacity row, at the empire's own price** (batch 4): a Palace annex
    // in an empire whose next town is blocked on writ is worth what that town
    // is worth per point of writ, not what the table says a point is worth in
    // the abstract. That is the whole of the audit's authority example.
    terms.push({
      label: `${signed(def.authorityCapacity)} authority × ${meterWords(ctx, 'authority')}`,
      value: def.authorityCapacity * meterWeight(ctx, 'authority'),
    });
  }
  if (def.cityStat !== undefined) {
    // A wall is worth what a soldier's worth of strength is worth, scaled by how
    // much this empire currently minds being attacked.
    terms.push({
      label: `${signed(def.cityStat.amount)} town strength × ${ctx.ai.weights.military} × ${round(1 + defenseThreat)} threat`,
      value: def.cityStat.amount * ctx.ai.weights.military * (1 + defenseThreat),
    });
  }
  // **The other half of a wall** (batch X5, `docs/audit/bot-pass-2.md` Part 2
  // row 2 and change 5). `cityStat` is the strength a town *fights* with and
  // `cityHp` is the bar a besieger has to empty, and this fold read one and not
  // the other — so the seven rows of the wall chain were appraised at half of
  // what they do, and the three that carry no strength at all (the Walls of
  // Uruk, the Great Wall, the Keep) at nothing.
  //
  // Read through `buildingCityHp`, the one place a building's non-yield facts
  // are read (`buildingEffects.ts`) and the very list `cityMaxHp` folds, asked
  // of a town holding this row and nothing else — never `def.cityHp`, which
  // would be a second opinion about the walls beside the simulation's own.
  //
  // **A point of hit points is not a point of strength** (batch X5c, the flags
  // board's item (ggg)). X5 priced this line at the strength line's own rate —
  // `points × weights.military × (1 + threat)` — and the t100 bench sent the
  // bill: the wall half *alone* cost the mean seat nine citizens, thirty-four
  // food and nine science, palisades going up before granaries. The two
  // quantities do not share a unit. Strength is the number a town rolls into
  // every exchange it is ever in, and a point of it is the point a soldier
  // carries; hit points are the *bar* an attacker has to empty, they only ever
  // buy time, and a palisade's twenty of them beside a base of a hundred is not
  // twenty soldiers standing on the wall — it is a fifth again of however long
  // the town already lasts.
  //
  // So the line is a **share of the town's bar** — `healsAdjacent`'s shape one
  // fold over (batch X8: a mend is a share of a piece, never points of strength,
  // because it cannot exceed the bar it fills). The share is the row's hit
  // points over `cityMaxHp` asked of *this town holding the row*, which is the
  // simulation's own fold and moves as the town's other walls go up — the second
  // palisade in a town is worth less of the bar than the first was, which is
  // exactly what a diminishing wall chain should read. What the share is a share
  // *of* is what the town's own defence is worth at the rate the strength line
  // above already uses: `cityBaseStrength × weights.military`. A wall that adds
  // a fifth to the bar is worth a fifth of what defending this town is worth.
  //
  // Still scaled by the **same** existing factor, `1 + defenseThreat`, so the two
  // halves of one wall move together — an empire with a column at its gate wants
  // the whole row more, not half of it more. No new knob: the rate, the bar and
  // the strength are all readings that already exist.
  //
  // The town is the one that would raise it, or — for a caller that names none,
  // the chain's — this empire's middling town, `hammerPrice`'s bargain and
  // `townPopulation`'s, said once more. An empire with no towns at all reads
  // nothing here: there is no bar to be a share of, and no defence to be worth a
  // share of it.
  const hp = foldBuildingCityStat(buildingCityHp({ buildings: [id] }));
  const walled = hp === 0 ? undefined : middlingTown(ctx, city);
  if (hp !== 0 && walled !== undefined) {
    // The bar is the one the town would have, its card-held walls included
    // (`townShelf`, Expansionist batch E13), as the simulation's siege reads it.
    const holding = townHolding(walled, id);
    const share = hp / Math.max(1, cityMaxHp(holding, townShelf(ctx.state, holding), ctx.state));
    const defence = cityBaseStrength(ctx.state, walled) * ctx.ai.weights.military;
    terms.push({
      label:
        `${signed(hp)} town hit points — ${round(share)} of the town’s bar × ` +
        `${round(defence)} what its defence is worth × ${round(1 + defenseThreat)} threat`,
      value: share * defence * (1 + defenseThreat),
    });
  }
  // **The five rows nobody read** (batch X8, `docs/audit/bot-pass-2.md` Part 2
  // row 6): nine fields with zero hits in `src/ai/`, of which four are already
  // paid by the caller's own yield delta (see `BUILDING_ROW_SILENT`) and these
  // five are what a row *does* that no yield can say. Each is read through
  // `buildingEffects.ts` — asked of a town holding this row and nothing else —
  // and priced through a rate this file already carries.
  for (const term of rowCharterTerms(id, ctx, city)) terms.push(term);
  if (def.renown !== undefined) {
    terms.push({
      label: `${signed(def.renown.perTurn)} renown a turn × ${ctx.ai.weights.renown}`,
      value: def.renown.perTurn * ctx.ai.weights.renown,
    });
    // **A completion grant is a lump** (batch X12; see the fold's docblock).
    // Renown on completion arrives once, when the stones are up.
    const once = def.renown.onComplete ?? 0;
    if (once !== 0) {
      terms.push(
        nest(
          `${signed(once)} renown on completion, paid once`,
          lumpOfPoints(once * ctx.ai.weights.renown, ctx),
        ),
      );
    }
  }
  for (const grant of def.onComplete ?? []) {
    // Each of these lands **once**, the turn the row is finished, and each used
    // to be folded at its full weight beside the row's per-turn lines — see the
    // fold's docblock for what that did to a wonder's score.
    if (grant.grant === 'bead') {
      if (!raceIsLive(ctx)) {
        terms.push(
          nest('a glass bead on completion, paid once', lumpOfPoints(ctx.ai.weights.bead, ctx)),
        );
      }
    } else if (grant.grant === 'unit') {
      // A piece is the one grant that is **not** a lump: it stands on the board
      // from the turn it arrives and goes on being a piece, which is what
      // `weights.military × combatScale` already means everywhere else in this
      // file (`unitStatPoints` reads the same "a piece" figure).
      terms.push({ label: 'a free piece on completion', value: ctx.ai.weights.military * ctx.ai.score.combatScale });
    } else if (grant.grant === 'freeRerolls') {
      terms.push({ label: 'free draft rerolls', value: paymentCost('faith', grant.amount * explainRerollCost(ctx.state, ctx.playerId, 'order', 'faith', true).total, ctx) });
    } else if (grant.grant === 'windfall') {
      terms.push(nest(`${grant.yield} on completion, paid once`, magisterialDraftGrantWorth(grant, ctx)));
    } else if (grant.grant === 'greatPerson') {
      terms.push(nest('a great person on completion', magisterialDraftGrantWorth(grant, ctx)));
    } else if (grant.grant === 'tech') {
      terms.push(
        // Priced at this age's band of `weights.techByAge` (E1a): a free node
        // is worth what holding one more technology is worth *now*.
        nest('a free technology, granted once', lumpOfPoints(ageBand(ctx.ai.weights.techByAge, ctx.age), ctx)),
      );
    } else if (grant.grant === 'faithRung' || grant.grant === 'doctrineDraft' || grant.grant === 'building') {
      // **The three grants bot pass 3 found unread** (batch BP7, P9): each read
      // through the reading that exists for what it hands over. See
      // `completionGrantTerm`.
      terms.push(completionGrantTerm(grant, ctx, city));
    } else {
      const unhandled: never = grant;
      void unhandled;
      terms.push({ label: 'a grant this bot cannot read', value: ctx.ai.score.unknownEffect });
    }
  }
  if (def.endsTheGame === true) terms.push({ label: 'it ends the game', value: ctx.ai.weights.victory });
  // **The route it opens** (batch 8): a market is shelves *and* a slot, and the
  // slot is worth what the pair it would join would pay — but only while every
  // slot this empire has is spoken for. See `routeSlotTerm`. The figure is the
  // row's flat `routeSlots`, because a building's route capacity no longer
  // grows with its town (batch TR1).
  const route = routeSlotTerm(def.routeSlots ?? 0, ctx);
  if (route !== null) terms.push(route);
  terms.push(nest('its written effects', explainWrittenEffects(id, ctx, city)));
  return appraise(terms);
}

/**
 * **Three completion grants, each read through the reading that exists** (bot pass
 * 3, batch BP7; `docs/flags.md` (ooooooo) P9). Until this batch each fell to
 * `score.unknownEffect`, two points, so Stonehenge's whole row read 18 and it
 * waited 83.5 turns for a builder (`docs/audit/bot-pass-3-competitiveness.md`).
 *
 *   · **a god, free** (`faithRung`, Stonehenge): the faith the next rung of the
 *     ladder would cost (`nextFaithRungCost`), as a lump, because the pick spends
 *     no faith. Nothing while the pantheon's bag is empty, because the hand would
 *     deal nothing;
 *   · **a Doctrine offer** (`doctrineDraft`, the Theatre of Dionysus): the bot's
 *     price for a Doctrine offer (`doctrineOfferWorth`), the reading a commission's
 *     Doctrine offer takes. A Doctrine is held for good, so it is a rate;
 *   · **a building, free** (`building`, the Theatre's Festival Court): the hammers
 *     it would cost this seat to raise (`buildingProductionCost`), as a lump.
 *     Nothing in a town that already holds it, because the grant then does not
 *     land.
 */
function completionGrantTerm(
  grant: Extract<NonNullable<ReturnType<typeof buildingDef>['onComplete']>[number], { grant: 'faithRung' | 'doctrineDraft' | 'building' }>,
  ctx: ValueContext,
  city?: City,
): ValueTerm {
  const player = playerById(ctx.state, ctx.playerId);
  switch (grant.grant) {
    case 'faithRung': {
      if (player === undefined || beliefPool(ctx.state, player).length === 0) {
        return { label: 'a free god on completion: no god is left in the bag', value: 0 };
      }
      const faith = nextFaithRungCost(player);
      return nest(
        `a free god on completion: the ${round(faith)} faith the next rung would cost, paid once`,
        explainLump({ faith }, ctx),
      );
    }
    case 'doctrineDraft': {
      const offer = doctrineOfferWorth(ctx);
      return {
        label:
          offer.options === 0
            ? 'a Doctrine offer on completion: no Doctrine of its government’s tier is left to offer'
            : `a Doctrine offer on completion: the best of ${offer.options} Doctrines, held for good`,
        value: offer.worth,
      };
    }
    case 'building': {
      const name = buildingDef(grant.building).name;
      if (city !== undefined && city.buildings.includes(grant.building)) {
        return { label: `a free ${name} on completion: ${city.name} already holds one`, value: 0 };
      }
      const hammers = buildingProductionCost(grant.building, ctx.state, ctx.playerId);
      return nest(
        `a free ${name} on completion: the ${round(hammers)} hammers it would cost, paid once`,
        explainLump({ production: hammers }, ctx),
      );
    }
    default: {
      const unhandled: never = grant;
      void unhandled;
      return { label: 'a grant this bot cannot read', value: ctx.ai.score.unknownEffect };
    }
  }
}

/**
 * **A building's written effects.** A wonder or a capstone is read by the empire's
 * walk, so its rows say which towns they reach. An ordinary building's rows reach only
 * the town it stands in (`cityBuildingEffects`), so a counted row is read in that town
 * (batch DT19b): a Festival Court pays for its own town's citizens, not the realm's.
 * With no town named, it is read for the mean town. Its other rows, such as a Workshop's
 * bonus, still read the realm. That over-read is older than this batch, and fixing it
 * would re-price every shelf at once, so it is left for its own change.
 */
function explainWrittenEffects(id: BuildingId, ctx: ValueContext, city: City | undefined): Appraisal {
  const effects = buildingDef(id).effects ?? [];
  const empireWide = oneOfAKind(id);
  const counted: CardEffect[] = [];
  const rest: CardEffect[] = [];
  for (const effect of effects) {
    if (effect.kind === 'pays' && effect.where === 'city' && effect.basis === 'count' &&
        effect.scope?.test === 'hasBuilding' && effect.scope.building === id) {
      // The proposed building supplies its own condition, even before its charter is drafted.
      const { scope: _builtHere, ...inThisTown } = effect;
      counted.push(inThisTown);
    } else if (!empireWide && effect.kind === 'pays' && effect.basis === 'count') {
      counted.push(effect);
    } else rest.push(effect);
  }
  if (counted.length === 0) return explainEffects(rest, ctx);
  const town = city === undefined ? undefined : townHolding(city, id);
  const own = explainEffects(counted, oneTownContext(ctx), undefined, town);
  return rest.length === 0 ? own : appraise([...own.terms, ...explainEffects(rest, ctx).terms]);
}

/**
 * This seat's book, priced for one town. One copy for each book, because the memos in
 * this file are keyed on the context object.
 */
const ONE_TOWN_CONTEXT = new WeakMap<ValueContext, ValueContext>();
function oneTownContext(ctx: ValueContext): ValueContext {
  if (ctx.cities <= 1) return ctx;
  return onContext(ONE_TOWN_CONTEXT, ctx, () => ({ ...ctx, cities: 1 }));
}

/**
 * **The five charter lines** — what a row does that is neither a yield nor a
 * wall, folded here so `explainBuildingRow` stays the one list.
 *
 * Each is the audit's own sentence, priced through a rate this file already
 * carries and read through `buildingEffects.ts`, which is the one place a
 * building's non-yield facts are read. None of them adds a knob.
 *
 * The three that are facts about **one town** — the demand forgiven, the coin
 * an assay house saves, the wages a throne rebates — are priced at *this
 * empire's own tempo shared among its towns*, because the fold's callers hand it
 * no town (they may: see `city`). That is `medianProduction`'s stated crudeness
 * said once more, and it is deliberately not a guess dressed as a fact: a town
 * that would buy twice as much as its neighbour is read as buying the average.
 */
function rowCharterTerms(
  id: BuildingId,
  ctx: ValueContext,
  city: City | undefined,
): ValueTerm[] {
  // A town holding this row and nothing else — every clause below is the
  // simulation's own reading of it, never a `BuildingDef` field read twice.
  const held = { buildings: [id] };
  const terms: ValueTerm[] = [];
  const townShare = 1 / Math.max(1, ctx.cities);

  // **The justices sit** — a share of one town's own citizen demand forgiven, at
  // the meter's live price. It is a percentage *of a cost that scales with the
  // town*, which is the row's own docblock in the appraisal's words: a court is
  // worth a little in a hamlet and worth its fifteen percent of twelve in a
  // capital of twelve, which is the shape a flat happiness line could not have.
  // The percent is the simulation's own reading of the row and the demand is the
  // simulation's own reading of the town — neither is re-derived here.
  //
  // It was a share of the *crowding* until 2026-09-09, when that term left the
  // game (`docs/flags.md` item (kkk)); the term follows the cost line the row
  // now discounts, and is worth more for it.
  const relief = buildingDemandRelief(held);
  if (relief > 0) {
    const size = townPopulation(ctx, city);
    const forgiven = (happinessDemand(size) * relief) / 100;
    if (forgiven > 0) {
      terms.push({
        label:
          `${relief}% of what a town of ${round(size)} asks for — ` +
          `${round(forgiven)} happiness × ${meterWords(ctx, 'happiness')}`,
        value: forgiven * meterWeight(ctx, 'happiness'),
      });
    }
  }

  // **The throne pays the wages** — a coin off the keep of every piece raised in
  // this town, for that piece's whole life (`Unit.upkeepRebate`, stamped at the
  // raising). What it is a rebate *on* is the levy's own shortfall — the pieces
  // this empire has still to raise, the reading the chain and the town already
  // share (`levyReading`, batch X1) — in this town's share of the raising.
  const rebate = foldBuildingCityStat(buildingUnitUpkeepRebate(held));
  if (rebate > 0) {
    const pieces = levyReading(ctx).shortfall * townShare;
    if (pieces > 0) {
      terms.push(
        nest(
          `${round(rebate)} off the keep of each of the ${round(pieces)} pieces this town has still to raise`,
          explainUpkeepCost(rebate * pieces, ctx),
        ),
      );
    }
  }

  // **The assayers weigh the coin** — a signed percent off everything this town
  // buys, and *out of the treasury only*, which is the row's own ratified words
  // (`explainPurchaseCost` asks it for gold and never for faith). What it saves
  // is a share of what the purse turns over, which is the reading the occasion
  // register already takes for a purchase: the empire's coin a turn.
  const discount = foldBuildingCityStat(buildingPurchaseDiscount(held));
  if (discount < 0) {
    const turnover = Math.max(0, ratesOf(ctx).goldPerTurn ?? 0) * townShare;
    const saved = (-discount / 100) * turnover;
    if (saved > 0) {
      terms.push(
        nest(
          `${-discount}% off what this town buys — ${round(turnover)} coin a turn passes through it`,
          explainUpkeepCost(saved, ctx),
        ),
      );
    }
  }

  // **The keep mends** — hit points put back on friendly pieces resting in or
  // beside the town, every turn. Priced as a share of a piece rather than as
  // points of strength (the audit's own defect, said of `unitStat`'s heal one
  // arm over): a mend cannot exceed the bar it is filling, so a hundred a turn
  // is *one piece back on its feet*, not a hundred spearmen. Scaled by the wall
  // line's own `1 + ctx.threat`, because a garrison nobody is shooting at is a
  // garrison at full health.
  const heal = foldBuildingCityStat(buildingAdjacentHeal(held));
  if (heal > 0) {
    const share = Math.min(1, heal / pieceBar());
    terms.push({
      label:
        `${round(heal)} mended a turn beside it — ${round(share)} of a piece × ` +
        `${ctx.ai.weights.military} × ${ctx.ai.score.combatScale} × ${round(1 + ctx.threat)} threat`,
      value: share * ctx.ai.weights.military * ctx.ai.score.combatScale * (1 + ctx.threat),
    });
  }

  // **The chapel keeps the feast** — what a rite performed in this town pays its
  // empire, once every time one is said. The cadence is the rules' rite tempo
  // (a town keeps one rite for its blessing's length, `riteTempo`), taken per
  // town so that the row is worth what it pays *here*; the rite's own blessing
  // is the want book's (`explainRite`, `wants.ts`) and is deliberately not
  // counted twice. The chapel pays for every rite said, a Votive Offering
  // included, so it keeps this reading rather than the season pace the `rite`
  // moment reads since Devotion batch DV9.
  const rite = buildingRitePay(held);
  if (rite > 0) {
    const rate = riteTempo(ctx) * townShare;
    if (rate > 0) {
      terms.push(
        nest(
          `${round(rite)} culture every rite said here, about ${round(rate)} of a rite a turn`,
          explainYields({ culture: rite * rate }, ctx),
        ),
      );
    }
  }
  if (buildingDef(id).riteDurationPercent) {
    const town = middlingTown(ctx, city);
    const known = availableRites(ctx.state, ctx.playerId).filter(rite => riteDef(rite).duration);
    if (town && known.length) {
      const before = { ...town, buildings: town.buildings.filter(held => held !== id) };
      const after = townHolding(before, id);
      const cost = riteCostFor(ctx.state, ctx.playerId, town);
      const saved = known.reduce((sum, rite) => {
        const shorter = riteTurnsFor(ctx.state, ctx.playerId, rite, before)!;
        const longer = riteTurnsFor(ctx.state, ctx.playerId, rite, after)!;
        return sum + cost * (1 / shorter - 1 / longer);
      }, 0) / known.length;
      terms.push(nest('faith saved between rite starts', explainYields({ faith: saved }, ctx)));
    }
  }
  return terms;
}

/**
 * **The size of a middling town of this empire** — the population half of
 * `medianProduction`, and taken the same way, for the same reason: a fold asked
 * of a row rather than of a town has to answer for *some* town, and the middle
 * one is the answer that does not flatter the capital.
 */
function townPopulation(ctx: ValueContext, city: City | undefined): number {
  if (city !== undefined) return city.population;
  const sizes: number[] = [];
  for (const town of citiesOf(ctx.state, ctx.playerId)) sizes.push(town.population);
  if (sizes.length === 0) return 1;
  sizes.sort((a, b) => a - b);
  const middle = Math.floor(sizes.length / 2);
  return sizes.length % 2 === 1 ? sizes[middle]! : (sizes[middle - 1]! + sizes[middle]!) / 2;
}

/**
 * **The middling town itself**, where a fold needs the town and not its size.
 *
 * `townPopulation`'s question asked of the whole object, for the wall line
 * (batch X5c), which wants two readings of one town — the bar it would carry
 * with the row and the strength it fights with — and would be answering about
 * two different towns if it took them apart. The caller's own town when it named
 * one; otherwise the empire's median by population, ties broken by the town's id
 * so a sweep of the same board always reads the same town.
 *
 * `undefined` for an empire with no towns: a fold about walls has nothing to say
 * about a realm that has nothing to wall.
 */
function middlingTown(ctx: ValueContext, city: City | undefined): City | undefined {
  if (city !== undefined) return city;
  const towns = citiesOf(ctx.state, ctx.playerId).slice();
  if (towns.length === 0) return undefined;
  towns.sort((a, b) => a.population - b.population || a.id - b.id);
  return towns[Math.floor(towns.length / 2)];
}

/**
 * **The bar one piece carries** — the roster's own maximum, through the
 * simulation's `unitMaxHp` rather than off `UnitDef.maxHp`, so a piece's health
 * has one reading in this bot as it has one in the game.
 *
 * The first fighting row of the table, which is every fighting row today: the
 * question this answers is *"what share of a piece does a mend put back"*, and
 * the roster states one bar for all of them. A table that one day states two
 * would want the empire's own pieces asked instead, and this is where that would
 * be argued rather than quietly indexed past.
 */
function pieceBar(): number {
  const type = UNIT_TYPE_IDS.find((id) => isCombatant(unitDef(id)));
  return type === undefined ? 1 : unitMaxHp({ type });
}

/**
 * **Why a town cannot raise a row it is standing on the wrong ground for** — the
 * simulation's own sentence, for the rows that carry a `requiresSite`.
 *
 * `docs/audit/bot-pass-2.md`'s "knows, does not price": thirteen live rows want a
 * harbour, a desert, a mountain beside the town, and `canQueueBuilding` drops
 * every one of them out of the candidate list without a word — a **silent
 * absence** where every other refusal in this bot is a printed one (`rejected`,
 * `decision.ts`). The refusal is `buildError`'s, never a paraphrase, and it names
 * the site the way a player is told ("The Colossus wants a harbour").
 *
 * `null` for a row this is not about: one with no site at all, one the town holds
 * already, one the town may actually raise, and — deliberately — one whose site
 * *is* satisfied and which is refused for some other reason. Those last are
 * somebody else's sentence, and a build list that printed forty of them a town
 * would be a feed nobody can read.
 *
 * It lives here rather than in the arm because it is a *reading*, and because the
 * arm that would print it (`buildCandidates`, `bot.ts`) is one line away from it.
 */
export function siteRefusal(
  ctx: ValueContext,
  city: City,
  id: BuildingId,
): string | null {
  const site = buildingDef(id).requiresSite;
  if (site === undefined) return null;
  if (city.buildings.includes(id)) return null;
  if (cityScopeAdmits(ctx.state, city, site)) return null;
  return buildError(ctx.state, ctx.playerId, 'building', id, city);
}

/**
 * **Every field of `BuildingDef` this fold folds**, and the line each becomes.
 *
 * `test/sim/statecraft.test.ts`' fold registry one table over, and it is here for
 * that register's reason exactly: a field of the row that no reader reads is a
 * promise the data makes and the bot cannot see, and until batch X8 there were
 * nine of them. The register test reads the interface's own field names out of
 * `src/sim/buildingData.ts` and fails the day one is neither folded here nor
 * excused in `BUILDING_ROW_SILENT` — so a designer adding a field to a building
 * row is *told*, once, that the appraisal has an opinion to form about it.
 *
 * The value is the words, not a number: what the fold prints for that field.
 */
export const BUILDING_ROW_FOLDED: Readonly<Record<string, string>> = {
  happiness: 'happiness supplied, at the meter’s live price',
  authorityCapacity: 'authority supplied, at the meter’s live price',
  cityStat: 'town strength, at the military weight and the threat',
  cityHp: 'a share of the town’s bar, worth that share of its defence (batch X5c)',
  demandRelief: 'a share of a town’s citizen demand forgiven, at the happiness price',
  unitUpkeepRebate: 'a coin off the keep of every piece the levy is still short',
  purchaseDiscount: 'a percent off the coin this town turns over, at the gold price',
  healsAdjacent: 'a share of a piece mended a turn, at the wall line’s rate',
  riteDurationPercent: 'the faith saved by keeping a town’s rite for longer',
  ritePays: 'what a rite said here pays, at the register’s own rite cadence',
  renown: 'the trickle and the completion, at the renown weight',
  onComplete: 'the bead, the piece, the technology — a grant apiece',
  endsTheGame: 'the curtain, at the victory weight',
  routeSlots: 'the pair a slot would open, while every slot is spoken for',
  effects: 'its written effects, through the card evaluator',
};

/**
 * **Every field of `BuildingDef` this fold deliberately does not fold**, and the
 * one-line reason for each.
 *
 * Three kinds of reason, and the register is worth reading for the shape of them:
 *
 *   · **paid elsewhere** — the flat yields, the tile lines, the cistern's water
 *     for the fields. The caller hands the row to `foldCity` as a `hypothetical`
 *     and gets Entry XVII's own arithmetic back, tile lines and all; folding them
 *     here as well would pay twice for one shelf;
 *   · **not a worth at all** — the words, the two fields that are the *price*,
 *     and the markers that say who may raise the row and out of which bank.
 *     Every one of those is asked by the *rules*
 *     before the row ever reaches this fold (`canQueueBuilding` → `buildError`),
 *     so a term for one would be a term about a candidate that does not exist;
 *   · **no reading yet**, named — the growth channel, the percentage a row
 *     grants, the bank a row opens. Each is a written-down gap with a batch
 *     behind it, and each says which.
 */
export const BUILDING_ROW_SILENT: Readonly<Record<string, string>> = {
  name: 'the words; the candidate is printed under it and it is worth nothing',
  article: 'grammar',
  note: 'player prose about the row, never a number',
  deferred: 'the half of the row that is not built; there is nothing to price',
  placeholder: 'a stand-in row’s own confession, read by the data tests',
  category: 'a label the caravan reads — what it pays a route is priced in `routeYields.ts`, folded by `routeOutlook`',
  alsoCategory: 'a second kind the row counts as; the card readings that name a kind ask `isBuildingOfCategory`, and the caravan’s count does too',
  size: 'the price, not the worth: `explainBuildingCost`, which every caller charges as cost and turns',
  column: 'the price again — the column a row with no node is priced at',
  costPercent:
    'the price again: the row’s premium is a line of `explainBuildingCost` (Scientific batch S4, the Mouseion), so every caller charges it as cost and turns',
  food: 'the caller’s `foldCity` hypothetical pays it, staged and percentaged',
  production: 'the caller’s `foldCity` hypothetical pays it, and `hammerTerm` prices the compression',
  gold: 'the caller’s `foldCity` hypothetical pays it',
  science: 'the caller’s `foldCity` hypothetical pays it',
  culture: 'the caller’s `foldCity` hypothetical pays it',
  faith: 'the caller’s `foldCity` hypothetical pays it',
  sciencePerPop: 'the caller’s `foldCity` hypothetical pays it, floored per building as the sim floors it',
  tileYields: 'the caller’s hypothetical reaches the ground: `cityContext` hands the candidate to `buildingTileLines`, so the harbour’s water is already in the yield delta',
  irrigates: 'the same hypothetical: `cityContext` asks `buildingsIrrigate` of the town plus this row, so the farms it waters are in the yield delta',
  restoresMovementOn: 'it hands a piece its allowance back on one hex — tempo on the ground, and this appraisal prices no march at all (`waters`’ finding, one channel over)',
  faithBuysWonders: 'it lifts a refusal and opens a bank, `faithPurchases`’ reading exactly: what the bank would buy is the faith book’s, and the book cannot be asked of a town that does not hold the row yet',
  waters: 'the dry-settle penalty is a percentage on the **growth surplus**, and this appraisal prices no growth channel at all (batch X5’s finding (c), queued for a ruling)',
  productionBonus: 'a row that *grants* a percentage — the audit’s Part 2 row 3, which wants the town’s own base and is its own batch',
  faithPurchases: 'it opens a bank; what the bank would buy is the faith book’s reading (`faithPlan`), and the book cannot be asked of a town that does not hold the row yet',
  purchase: 'which bank sells the row — a price, asked through `explainPurchaseCost` by the books that spend',
  purchaseOnly: 'a way to acquire, not a worth: the queue is refused and the purchase arm admits it',
  grantedOnly: 'nothing builds or buys it; the rules refuse the candidate',
  placed: 'an act leaves it standing; there is no candidate to appraise',
  retired: 'off the buildable set — `buildError` refuses it before the fold',
  awaitsTech: 'not yet in the world — `buildError` refuses it before the fold',
  unlockedByCard: 'availability, asked by `isUnlocked` before the fold',
  unlockedByLeader: 'availability again, one table over — the figure’s own sheet names it, asked by `isUnlocked` before the fold',
  cardTech: 'availability, asked by `isUnlocked` before the fold, and the column that prices the row',
  worldUnlockTech: 'availability, asked by `isUnlocked` before the fold',
  followingOnly: 'availability, asked of the congregation by `purchaseError` before the fold',
  requiresReligion: 'availability in one town, asked by `buildError` of the town’s religion before the fold',
  requiresSite: 'a refusal rather than a worth — `siteRefusal` prints the simulation’s own sentence for the sited rows',
  oncePerEmpire: 'one per realm: a refusal `buildError` makes, which a card may lift (batch C7) — never a worth',
  empireBuilding:
    'the *class*, split from the limit beside it in batch C7: it decides the price line (`docs/production-costs.md`) and which card clauses name the row, both of which are folded where they are read, so the marker itself is worth nothing on its own',
  publicWork:
    'a class the cards read (Expansionist batch E11): The Aediles counts each one finished and The Public Good each one held, so what it is worth is the cards’ and is read where they are priced (batch E13: the count’s promise in `potentialTownsFor`, the tally’s forecast in `score.tallyForecast`). The marker is worth nothing on its own',
  wonder: 'one per world: the production category and the claim, both the rules’ business; what a wonder pays is its `effects`, its `renown` and its grants, all folded above',
  consecrated: 'the patron roll — uniform over the consecrations, and this bot has no reading of a patron',
  acceptsContributions: 'a way to pay a basket; the bot has no contribution arm to price it for',
  queueFloor: 'a law about the queue, not a worth: the reducer refuses a shorter one and the driver simply builds a two-row list in that town (batch S2)',
};

/**
 * **What one point of a `unitStat` is worth to one piece**, by which stat it is
 * — the `stat` half of batch X8 (`docs/audit/bot-pass-2.md` Part 2 row 8).
 *
 * The threat multiple is the caller's, so the three arms below are about the
 * *stat* alone and nothing here has to remember what a quiet world is. A
 * `combatScale`'s worth of military weight is what this file already means by
 * "a piece" (`unlocksUnit`, the completion grant), so the two readings that need
 * one ask the same number.
 *
 * The last arm asks `weights.unitEdge` rather than `weights.military`, and the
 * split is batch U9's: a hex of movement is not a point of combat strength, and
 * while the two knobs happened to hold the same figure nothing had to say so.
 * The strength ladder moved one of them and not the other.
 */
function unitStatPoints(
  stat: 'movement' | 'sight' | 'heal' | 'charges' | 'range',
  amount: number,
  ctx: ValueContext,
): number {
  const piece = ctx.ai.weights.military * ctx.ai.score.combatScale;
  if (stat === 'heal') return (Math.min(Math.abs(amount), pieceBar()) / pieceBar()) * Math.sign(amount) * piece;
  return amount * ctx.ai.weights.unitEdge;
}

/**
 * **What one completion of a city project is worth to this town**, as a lump
 * in the per-turn currency, so the caller's amortisation treats it like every
 * other row (the city projects of 2026-12-20).
 *
 * Three terms, one for each thing a completion pays, and every figure is the
 * simulation's own (`projectCost`, `projectBurstFor`, `projectRenownFor`):
 *
 *   - **the burst**: a bag paid once, through `explainLump`, the bot's one
 *     exchange between a stock and a flow (`score.lumpTurns`);
 *   - **the renown**: points paid once, through `lumpOfPoints` at
 *     `weights.renown`, as a building's renown on completion is;
 *   - **the ten-turn effect** in this town (`explainProjectEffect`).
 *
 * The build planner scores this beside every other row and divides by the
 * turns the town needs, so a town builds a project when nothing in its list
 * is worth more. That is the simple rule the build list asks for.
 *
 * `city` is the town that would build it. A caller with no town in hand (the
 * tree's reading of a node's gifts) reads the capital, or a nominal count of
 * citizens when there is none.
 *
 * The Great Work project is not a completion and is worth nothing here: its
 * worth is the race's, through `raceTerm` and the Great Work's own arms.
 */
export function explainProjectRow(id: ProjectId, ctx: ValueContext, city?: City): Appraisal {
  if (projectDef(id).greatWork === true) return appraise([]);
  const cost = projectCost(ctx.state, ctx.playerId, id);
  const terms: ValueTerm[] = [];
  const burst = projectBurstHere(ctx.state, ctx.playerId, id, cost);
  if (burst !== null && burst.amount !== 0) {
    terms.push(nest(`${burst.amount} ${burst.yield} at once`, explainLump({ [burst.yield]: burst.amount }, ctx)));
  }
  const renown = projectRenownFor(id, cost, RULES.production.projects.renownShare);
  if (renown.amount !== 0) {
    terms.push(
      nest(`${renown.amount} renown at once`, lumpOfPoints(renown.amount * ctx.ai.weights.renown, ctx)),
    );
  }
  const town = city ?? capitalCityOf(ctx.state, ctx.playerId);
  const citizens = town?.population ?? ctx.ai.score.nominalCount;
  const effect = explainProjectEffect(id, ctx, citizens);
  if (effect.terms.length > 0) {
    terms.push(nest(`its effect on a town of ${citizens} for ${projectEffectTurns(ctx.state, ctx.playerId)} turns`, effect));
  }
  return appraise(terms);
}

/**
 * **What a city project's ten-turn effect is worth in a town of `citizens`**,
 * as a lump. Read off the row's own effects, so a retuned row needs no code:
 *
 *   - a `happiness` line is points for each turn, at the happiness price
 *     (`meterWeight`), held under the band's ceiling as the levy's relief is,
 *     because below zero that price has no ceiling;
 *   - a `pays` line counted per citizen is a yield for each turn, for the
 *     citizens the town has now, through `explainLump`.
 *
 * Any other line is not read: no project row carries one. Two readers: a
 * project row (`explainProjectRow`) and a great person's act, which gives a town
 * a project's effect (`actProjectOf`, `explainHeldProject`).
 */
export function explainProjectEffect(
  id: ProjectId,
  ctx: ValueContext,
  citizens: number,
  /** The turns it runs for this seat, its cards included. */
  turns = projectEffectTurns(ctx.state, ctx.playerId),
): Appraisal {
  if (turns === 0) return appraise([]);
  let happiness = 0;
  const bag: YieldBag = {};
  for (const effect of projectDef(id).effects ?? []) {
    if (effect.kind === 'happiness') {
      happiness += effect.amount;
      continue;
    }
    if (effect.kind !== 'pays' || effect.basis !== 'count' || effect.count !== 'population') continue;
    const voice = VOICES.find((key) => key === effect.to);
    if (voice === undefined) continue;
    const helpings = Math.floor(Math.max(0, citizens) / Math.max(1, effect.per ?? 1));
    bag[voice] = (bag[voice] ?? 0) + (effect.amount ?? 0) * helpings * turns;
  }
  const terms: ValueTerm[] = [];
  if (happiness !== 0) {
    const price = Math.min(meterWeight(ctx, 'happiness'), ctx.ai.weights.happiness * ctx.ai.priorities.priceBandHigh);
    terms.push(
      nest(
        `${happiness} happiness for ${turns} turns × ${round(price)} the happiness price`,
        lumpOfPoints(happiness * turns * price, ctx),
      ),
    );
  }
  const yields = explainLump(bag, ctx);
  if (yields.terms.length > 0) terms.push(nest(`its yield for each citizen, for ${turns} turns`, yields));
  return appraise(terms);
}

/**
 * **Is the bead race live for this seat** — the one question the two folds below
 * ask before printing a bead of their own.
 *
 * A row that pays a bead carries the race's share from the arm that appraises it
 * (`raceTerm`, `chain.ts`), and that share *is* what the bead is worth while the
 * race is on. `readNodeGifts` has made the same either/or since batch 5 — the
 * flat weight, or the race's share, never both — and these two folds now make it
 * too. Read off `ValueContext.race`, which this module already carries as a type,
 * because a value import of `chain.ts` would be the cycle the module docblock's
 * type-only import exists to avoid.
 */
function raceIsLive(ctx: ValueContext): boolean {
  return ctx.race !== null && ctx.race.live;
}

/**
 * What a soldier of this type is worth to this empire right now.
 *
 * The strength reading is the roster's own — `combatStrength`, or a shooter's
 * `rangedStrength` when it is the higher — and the *threat* term is what makes
 * this a defence policy rather than a standing preference for the biggest
 * number: an empire with an enemy column beside a town values a spear far above
 * the library it would otherwise start, and values it right back down again the
 * turn the column is gone (design addendum 1). `threat.militaryBonus` is the
 * whole of that opinion and it is a number in the data file.
 */
export function explainSoldier(id: UnitTypeId, ctx: ValueContext): Appraisal {
  const def = unitDef(id);
  if (!isCombatant(def)) return appraise([]);
  const strength = Math.max(def.combatStrength, def.rangedStrength ?? 0);
  return appraise([
    { label: `${strength} strength × ${ctx.ai.weights.military}`, value: strength * ctx.ai.weights.military },
    {
      label: `${round(ctx.threat)} enemy pieces near a town × ${ctx.ai.threat.militaryBonus}`,
      value: ctx.threat * ctx.ai.threat.militaryBonus,
    },
  ]);
}

// The readings of a card's scope (batch X2) live in `scopeReach.ts`.

// --- cards ------------------------------------------------------------------

/**
 * A card's effects, folded into the one currency — the honest small version of
 * the valuation Entry LIII called *"a real valuation: what the card would pay
 * *this* empire on *this* board"*.
 *
 * It is deliberately **not** that. A true appraisal would ask the evaluators in
 * `statecraft.ts` to answer hypothetically, which they are not built to do; this
 * is a flat sum over the shapes whose *magnitude* is legible from the row alone,
 * with a nominal stand-in wherever the row's figure is a rate ("per city", "per
 * copy", "on each such tile"). The nominal figures are `score.nominal*` and are
 * tuning surface like everything else.
 *
 * **One shape is no longer a guess** (2026-09-04): a `pays` count is priced by
 * the count the simulation itself would pay it by, plus the promise of what the
 * empire could come to count, discounted by its own delay. See `explainCounted`
 * — and note
 * the `card`, which is threaded through for the one count whose answer belongs
 * to the holding rather than to the board (a growing card's own counter).
 *
 * The v0 this replaces counted **labels** — how many of a card's effects wore a
 * `kind` from a list of liked strings — which could not tell +1💰 from +6💰 and
 * ranked a card with three tiny effects above a card with one enormous one.
 *
 * **`statecraft.ts` is still the only module that switches on what a
 * `CardEffect.kind` *means*** (CLAUDE.md), and this does not break that: nothing
 * here computes an effect, applies one, or folds one into a total the game
 * reads. It reads a magnitude off a row to form an opinion, which is what a
 * player does looking at a card, and the opinion never leaves this file.
 */
export function explainEffects(
  effects: readonly CardEffect[],
  ctx: ValueContext,
  card?: CardId,
  /**
   * **The one town these effects land in, when the caller knows it** (Devotion
   * batch DV9). The rite plan hands the town that would keep the rite, so the
   * Sabbath's production is that town's own (`sabbathWorth`). Since bot batch
   * BP5 (fault B6) a hex line reads that town's worked hexes and a share of the
   * food surplus reads that town's surplus, so a rite is priced in the town it
   * is said over. Every other shape reads the context as before, so a caller
   * that names no town gets the figures it always got.
   */
  town?: City,
): Appraisal {
  // **Kept for the decision** (bot batch BP14, `decisionMemo.ts`), as
  // `explainCardEffects` is: the key is the context, the card and the town (the
  // town by identity, because a caller may hand a copy of a town holding one
  // more building), and the effects list by identity.
  const kept = keptOn(EFFECT_PRICES_KEPT, ctx);
  if (kept === null) return freshEffects(effects, ctx, card, town);
  const key = `${card ?? ''}|${town?.id ?? ''}`;
  const held = kept.get(key);
  decisionMemoTally.effectsAsked += 1;
  if (held !== undefined && held.town === town && sameEffects(held.effects, effects)) {
    decisionMemoTally.effectsKept += 1;
    if (decisionMemoShadow()) shadowKept('effects price', key, held.appraisal, freshEffects(effects, ctx, card, town));
    return held.appraisal;
  }
  const appraisal = freshEffects(effects, ctx, card, town);
  kept.set(key, { effects, town, appraisal });
  return appraisal;
}

/** `explainEffects`' reading, taken fresh. */
function freshEffects(effects: readonly CardEffect[], ctx: ValueContext, card?: CardId, town?: City): Appraisal {
  const terms: ValueTerm[] = [];
  for (const effect of withBestFaithBuildingRule(effects, ctx)) {
    // **One shape is priced as an appraisal rather than as a number** — a
    // counted effect, whose worth is a real reading of the board multiplied by a
    // discounted promise, and whose arithmetic a reader of the feed has to be
    // able to see. `nest` keeps the outer sum's grouping exactly as it was.
    if (effect.kind === 'pays' && effect.basis === 'count') {
      // **The label says what it used to say.** Eight kinds became one field
      // pair (batch E5), so a term labelled by the bare `kind` would print
      // "pays" eight times over in the spectator's feed. `paysWord` writes the
      // dimensions back into the word — no figure moves.
      terms.push(nest(paysWord(effect) + scopeNote(effect, ctx), explainCounted(effect, ctx, card, town)));
      continue;
    }
    terms.push({
      // **The ground the clause landed on is in the label** (batch X2): a term
      // reading nought because two towns of five admit it has to say so, or the
      // feed prints a zero nobody can account for.
      label: (effect.kind === 'pays' ? paysWord(effect) : effect.kind) + scopeNote(effect, ctx, town),
      value:
        effect.kind === 'productionToCulture' && town !== undefined
          ? sabbathWorth(ctx, town)
          : scoreEffect(effect, ctx, town),
    });
    // **The hammer premium** (batch 6): a card that pays production shortens
    // every engine this empire is still raising, exactly as a mine does, and it
    // walks through the same door. The empire reading — a card names no town.
    const hammers = hammerTerm(productionOf(effect, ctx, town), ctx);
    if (hammers !== null) terms.push(hammers);
  }
  const ownRows = secondCapitalOwnRows(effects, ctx);
  if (ownRows !== 0) terms.push({ label: 'the second capital is spared the row beside it', value: ownRows });
  return appraise(terms);
}

/**
 * **The per-turn yield a percentage is assumed to be a percentage of** — the
 * nominal helping, times how many helpings a nominal assumes.
 *
 * `score.nominalYield` was retired into `score.unknownEffect` in batch 7, and
 * this is where the merge is spelt. The two knobs were never independent: an
 * unread rider was already priced `unknownEffect × nominalCount` (the
 * `offerRider` arm), which is the same six the nominal yield carried, said as
 * *one thing this bot cannot read, three helpings of it*. So a percentage is
 * priced against exactly that, and a tuner who moves the stand-in moves both
 * readings of it together rather than keeping two numbers in step by hand.
 *
 * It is a function rather than a constant because the sheet is per seat: a
 * persona (or the arena's tuning sheet) may say what an unread thing is worth,
 * and the answer has to be that seat's.
 */
function nominalRate(ctx: ValueContext): number {
  return ctx.ai.score.unknownEffect * ctx.ai.score.nominalCount;
}

/**
 * **How many hammers a turn this effect actually pays this empire** — the one
 * question `hammerTerm` needs of a card, and `null`-shaped (nought) for every
 * shape that pays none.
 *
 * The three legible shapes are the ones whose figure is a *bag*: a card that
 * says "+2 production in every town", one that says "+2 to the empire", and one
 * that dresses a hex. The percentage shapes are counted at the same nominal
 * yield `scoreEffect` prices them against (`nominalRate`), because that is what
 * this bot means by "a percentage of a town's hammers" everywhere else.
 *
 * Everything else answers nought, which is honest rather than lazy: a card whose
 * hammers this bot cannot read is a card whose hammers it should not claim a
 * compression for.
 *
 * `town` is `explainEffects`' town: a hex line counts the hexes of that town only.
 */
function productionOf(effect: CardEffect, ctx: ValueContext, town?: City): number {
  const nominal = nominalRate(ctx);
  switch (effect.kind) {
    // The one shape that pays a voice (batch E5). Only its **flat** bases carry
    // hammers a queue could read off the row alone; a count, a mirror, a share
    // and a rate are priced in `scoreEffect` and claim no compression here,
    // exactly as they did before the merge.
    case 'pays': {
      if ((effect.basis ?? 'flat') !== 'flat') return 0;
      const hammers = bagOf(effect).production ?? 0;
      // **The same grounds `scorePays` counts** (batch X2), and it has to be the
      // same or the compression premium would be claimed on hammers the arm
      // beside it does not believe in. The capital was `× cities` here and one
      // town there; it is one town in both now, which is what the field says.
      if (effect.where === 'city') return hammers * townsAdmitting(ctx, effect.scope);
      if (effect.where === 'capital') return hammers * capitalAdmits(ctx, effect.scope);
      // A whole share pays hammers too (batch DT3). `hammerTerm` claims nothing
      // on a negative figure, so Crop Rotation's loss is priced at the table's
      // weight alone, as every other negative hammer is.
      if (effect.where === 'hex') {
        return (
          hammers * workedHexesAdmitting(ctx, effect, town) +
          (hexPercentShareOf(ctx, effect, town).production ?? 0) +
          (wholeShareOf(ctx, effect, town).production ?? 0)
        );
      }
      if (effect.where === 'empire') return hammers;
      return 0;
    }
    case 'productionBonus':
      // The same share the arm takes (`scientificBonusShare`, Scientific batch
      // S13), so the premium is claimed on the hammers the arm believes in.
      return (
        (effect.percent / 100) *
        bonusHammers(effect, ctx)
      );
    case 'percentYields':
      if (effect.yield !== 'production' && effect.yield !== 'all') return 0;
      return (effect.percent / 100) * nominal * townsAdmitting(ctx, effect.scope);
    default:
      return 0;
  }
}

export function scoreEffects(
  effects: readonly CardEffect[],
  ctx: ValueContext,
  card?: CardId,
): number {
  return explainEffects(effects, ctx, card).total;
}

/**
 * How many voices a caravan pays at all — `RouteYieldLine`'s five (faith is not
 * among them, because nothing pays a caravan in it).
 *
 * The **shape of the ledger** and not a tuning knob, which is why it is here and
 * not in `data/ai.json`: a designer who added a sixth voice to a route would be
 * changing what a route *is*, and this number would move with the interface it
 * counts. It is used once, as the stand-in for "how much of a road is beakers"
 * when a card raises one voice of it.
 */
const ROUTE_VOICES = 5;

/**
 * **What the one yield-paying shape is worth** — batch E5's merged arm.
 *
 * `CardPaysEffect` collapsed eight kinds into one (`docs/audit/e5-yield-shape.md`),
 * and this is those eight readings with **every figure unchanged**, chosen by
 * (`where`, `basis`) instead of by eight names. Its own function rather than a
 * case body because five bases is more than a `switch` arm should hold, and the
 * dispatch reads as a walk of the two dimensions.
 *
 * **The house bargain the old arms struck is gone** (batch X2). A line narrowed
 * to the coast used to be counted in every town, which made a coastal clause
 * worth as much to a landlocked realm as to a maritime one; the town count is
 * now `townsAdmitting` and the hex count `workedHexesAdmitting`, both asked of
 * the simulation's own predicates. The one ground still unevaluated is the
 * road's — `origin` and `destination` narrow which *caravans* carry a line, and
 * what a caravan pays is `routes.ts`' fold rather than this file's count.
 *
 * `town` is `explainEffects`' town: a hex line counts the hexes of that town only
 * (bot batch BP5, fault B6).
 */
function scorePays(effect: CardPaysEffect, ctx: ValueContext, town?: City): number {
  const basis = effect.basis ?? 'flat';

  if (basis === 'count') {
    // Priced by `explainCounted`, which `explainEffects` calls directly — this
    // is the fallback for a caller that only wants the number.
    return explainCounted(effect, ctx).total;
  }

  if (basis === 'share') {
    // A share of the town's own fold of `from`, paid as `to` — the same
    // arithmetic the evaluator does (`cardYieldConversions`), read off the
    // empire's books rather than off one town's. **The scope takes its share of
    // those books** (batch X2): the conversion is floored per town, so a clause
    // two towns of five admit converts about two fifths of the empire's rate.
    if (effect.from === undefined) return 0;
    if (effect.fromOthers !== undefined) {
      // One town is paid (The Congress of Princes), whatever the seat's own books say.
      const towns = Math.min(1, townsAdmitting(ctx, effect.scope));
      return towns * voiceWeight(ctx, effect.to as Voice) * foreignShareOf(effect.fromOthers, effect.from, effect.percent ?? 0, ctx);
    }
    // A hex's share of its own fold (The Book of Ingenious Devices) is read off the
    // worked hexes, as the other shares of a hex are.
    if (effect.where === 'hex' || effect.on !== undefined) return valueOfYields(hexPercentShareOf(ctx, effect, town), ctx);
    const from = ratesOf(ctx)[rateKeyOf(effect.from)] ?? 0;
    if (from <= 0) return 0;
    return (
      voiceWeight(ctx, effect.to as Voice) *
      ((effect.percent ?? 0) / 100) *
      from *
      (effect.fromEmpire ? Math.min(1, ctx.cities * scopeShare(ctx, effect.scope)) : scopeShare(ctx, effect.scope))
    );
  }

  if (basis === 'mirror') {
    // What the buildings of one category pay in `from`, paid again as `to`.
    // The simulation's own reading, off the rows this empire has raised — the
    // `buildingYieldPercent` arm's sweep with the share fixed at one. **The
    // scope is asked of each town** (batch X2) rather than of none: the sweep
    // already has a town in hand, so the honest filter is exact here and not a
    // share of anything.
    if (effect.from === undefined) return 0;
    let sum = 0;
    for (const city of ctx.state.cities) {
      if (city.ownerId !== ctx.playerId) continue;
      if (!cityScopeAdmits(ctx.state, city, effect.scope, ctx.playerId)) continue;
      // What the town holds for the row's effects, a card's grant included
      // (`townBuildings`, Expansionist batch E13), as the fold pays it.
      for (const id of townBuildings(ctx.state, city)) {
        if (effect.category === undefined || !isBuildingOfCategory(id, effect.category)) continue;
        const base = buildingDef(id)[effect.from as Voice] ?? 0;
        if (base === 0) continue;
        sum += voiceWeight(ctx, effect.to as Voice) * base;
      }
    }
    // And the shelves the live chains still owe, each at its own delay — batch
    // X1e's promise half. See `promisedMirror`.
    return sum + promisedMirror(effect, ctx);
  }

  if (basis === 'rate') {
    // The books are exactly this basis' input: so many of one rate buy one
    // helping of the payout. `RateSource` names a field of the very reading
    // `collectYields` hands the evaluator, so nothing is estimated.
    if (effect.fromRate === undefined) return 0;
    if (effect.fromOthers !== undefined) {
      const from = VOICES.find((voice) => rateKeyOf(voice) === effect.fromRate);
      if (from === undefined) return 0;
      return voiceWeight(ctx, effect.to as Voice) * foreignShareOf(effect.fromOthers, from, effect.percent ?? 0, ctx);
    }
    const per = effect.per === undefined || effect.per <= 0 ? 1 : effect.per;
    const rate = rateSourceValue(effect.fromRate, ctx);
    if (effect.percent !== undefined) return scorePayout({ ...effect, amount: rate * effect.percent / 100 }, ctx);
    const helpings = Math.floor(rate / per);
    if (helpings === 0) return 0;
    return helpings * scorePayout(effect, ctx);
  }

  // --- the flat bag, at each of the four grounds ----------------------------

  if (effect.where === 'hex') {
    // A `CardYieldBag` on the row, plus an optional percentage on whatever the
    // hex's improvement already pays. The percentage is read off what each hex's
    // works pay (`hexPercentShareOf`, batch DT19b).
    // **How many hexes** was `score.nominalTiles` — one flat guess, three — and
    // is now the ground the clause actually lands on (batch X2).
    //
    // A row paid **once per peak** (`perAdjacentMountain`, Pachacuti's farms) is
    // read here at **one helping**, and deliberately: every hex the condition
    // admits has at least one mountain beside it, so this is an honest floor
    // rather than a guess, and there is no board-free stand-in for "how many
    // peaks" that would not be a tuned constant. It costs nothing today — a
    // leader's own line is never drafted, so this arm never prices one.
    //
    // A whole share (`wholePercent`, batch DT3) is read off the worked hexes
    // themselves, so it joins after the count rather than inside it.
    return (
      valueOfYields(bagOf(effect), ctx) * workedHexesAdmitting(ctx, effect, town) +
      valueOfYields(hexPercentShareOf(ctx, effect, town), ctx) +
      valueOfYields(wholeShareOf(ctx, effect, town), ctx) +
      (town === undefined
        ? worksAheadWorth(effect, ctx) + valueOfYields(bagOf(effect), ctx) * improvedHexesAhead(ctx, effect)
        : 0)
    );
  }

  if (effect.where === 'route') {
    // Paid on every caravan this empire is running, counted by the simulation.
    const each = valueOfYields(bagOf(effect), ctx);
    const routes = countProbe(ctx, 'tradeRoutes');
    // **The share on top of the flats** — The Silk Exchange's doubled beakers.
    // Priced exactly as the amplifier that raises a whole caravan is
    // (`scoreAmplifier`'s `routeYields` arm): the best road this empire has
    // open, times the roads it is running, times the share — because a
    // percentage of a route is a percentage of what that route already pays
    // and there is no second reading of what a route pays.
    //
    // A row naming **one voice** is worth a share of one voice, and the stand-
    // in for "how much of a caravan is beakers" is a flat fraction rather than
    // a walk of the road's own fold: the fold needs a pair of towns and this
    // appraisal has a card. Named, and deliberately an under-reading — the
    // alternative was pricing a doubled voice as a doubled caravan.
    const best = ctx.routes.open?.pay.total ?? ctx.routes.next?.pay.total ?? 0;
    let share = 0;
    for (const row of effect.share ?? []) {
      const part = row.yield === 'all' ? 1 : 1 / ROUTE_VOICES;
      share += best * routes * (row.percent / 100) * part;
    }
    return each * routesPaid(effect, routes, ctx) + share;
  }

  // The empire once, the capital once (it *is* one town — `scorePayout`'s
  // reading of the same field), and the town in every town the scope admits —
  // which since batch X2 is a count and no longer a figure of speech.
  if (effect.where === 'empire') return valueOfYields(bagOf(effect), ctx);
  if (effect.where === 'capital') {
    return valueOfYields(bagOf(effect), ctx) * capitalAdmits(ctx, effect.scope);
  }
  return valueOfYields(bagOf(effect), ctx) * townsAdmitting(ctx, effect.scope);
}

/**
 * **What a line on one kind of great-person work pays on the works still to
 * come** (The Pandidakterion's academies). The works this seat lays over the
 * horizon, an even share for each kind, each at the line's own yields and at its
 * share of a mean worked hex. Nought for any other line, and on today's board.
 */
function worksAheadWorth(effect: CardPaysEffect, ctx: ValueContext): number {
  if (ctx.today === true || effect.on?.test !== 'improvement') return 0;
  const work = effect.on.improvement;
  if (improvementDef(work).greatPerson === undefined) return 0;
  const kinds = IMPROVEMENT_IDS.filter((id) => improvementDef(id).greatPerson !== undefined).length;
  const horizon = planTurns(ctx);
  const works = (personRate(ctx) * workLaidShare(ctx) * horizon) / Math.max(1, kinds);
  if (works <= 0) return 0;
  // What the work itself pays, which is most of what its hex pays.
  const hex = valueOfYields(bagOfTileYield(improvementYield(work)), ctx);
  const each = valueOfYields(bagOf(effect), ctx) + ((effect.wholePercent ?? 0) / 100) * hex;
  return works * each * oneTownShare(ctx);
}

/**
 * **How many of this seat's routes a flat route line pays.** Every route it runs,
 * except for two narrowings the simulation can answer from the board:
 *
 *   · `minHexes` (The Paiza): the routes that are long enough now;
 *   · `allyTown` (The Paper Road): the routes that reach an ally now, and at
 *     least one for each alliance the seat holds while it has the routes,
 *     because a seat with an ally can send a route there.
 */
function routesPaid(effect: CardPaysEffect, routes: number, ctx: ValueContext): number {
  const ally = scopeAsks(effect.destination, (part) => part.test === 'allyTown');
  if (effect.minHexes === undefined && !ally) return routes;
  let paid = 0;
  for (const unit of ctx.state.units) {
    if (unit.ownerId !== ctx.playerId || !routeIsLive(ctx.state, unit)) continue;
    const pair = routeCities(ctx.state, unit);
    if (pair === null) continue;
    if (effect.minHexes !== undefined && routeHexes(ctx.state, pair.from, pair.to) < effect.minHexes) continue;
    if (ally && !cityScopeAdmits(ctx.state, pair.to, effect.destination, ctx.playerId)) continue;
    paid += 1;
  }
  return ally ? Math.min(routes, Math.max(paid, alliancesHeld(ctx.state, ctx.playerId))) : paid;
}

/**
 * One effect, in the one currency. `town` is `explainEffects`' town, read by the
 * two arms that can price one town on its own: a hex line and a share of the food
 * surplus (bot batch BP5, fault B6).
 */
function scoreEffect(effect: CardEffect, ctx: ValueContext, town?: City): number {
  const nominal = nominalRate(ctx);
  // Switching on an **aliased discriminant** still narrows `effect` inside each
  // case and — unlike switching on `effect.kind` — leaves `kind` (not `effect`)
  // as the `never` the exhaustiveness check needs in `default`. `applyCommand`'s
  // idiom (`commands.ts`), and here for batch H2's reason: a shape with no arm
  // is a card this bot cannot see, and half the vocabulary had none.
  const kind = effect.kind;
  switch (kind) {
    // **The one shape that pays a voice** (batch E5). Eight arms until the
    // merge, and the same eight readings below, chosen by the row's own two
    // dimensions rather than by eight names for them — every figure unchanged.
    case 'pays':
      return scorePays(effect, ctx, town);
    // **The town count is the scope's** (batch X2): the Bank's twenty percent is
    // paid in the towns a caravan ends at (`routeEndsHere`), not in all of them,
    // and `townsAdmitting` is the simulation's own answer to which those are.
    case 'percentYields': {
      const percent = effect.percent / 100;
      const towns = townsAdmitting(ctx, effect.scope);
      const income = empireIncomeShareWorth(effect, ctx);
      if (effect.yield === 'all') {
        let sum = 0;
        for (const voice of VOICES) sum += voiceWeight(ctx, voice) * percent * nominal;
        return sum * towns + income;
      }
      // The Staple Towns: the voice a town makes most of. Not read per town
      // here; the stand-in is the voice this bot weighs highest.
      if (effect.yield === 'largest') {
        let best = 0;
        for (const voice of VOICES) best = Math.max(best, voiceWeight(ctx, voice));
        return best * percent * nominal * towns + income;
      }
      return voiceWeight(ctx, effect.yield as Voice) * percent * nominal * towns + income;
    }
    case 'greatWorkBonus': {
      const funding = workFundingShare(ctx);
      if (funding === 0) return 0;
      if (effect.currency) {
        const rates = ratesOf(ctx);
        const rate = effect.currency === 'gold' ? rates.goldPerTurn : rates.faithPerTurn;
        const conversion = effect.currency === 'gold' ? GREAT_WORK_RULES.pointsPerGold : GREAT_WORK_RULES.pointsPerFaith;
        return Math.max(0, rate ?? 0) * conversion * effect.percent / 100 * voiceWeight(ctx, 'production') * funding;
      }
      const worth = voiceWeight(ctx, 'production') * nominal * townsAdmitting(ctx, effect.scope) * effect.percent * countedBonusShare(effect, ctx, town) / 100 * funding;
      // The Athanor of Prague counts one yield, and a town gives one of three.
      return effect.from === undefined ? worth : worth / 3;
    }
    case 'productionBonus':
      // A bonus counted per charter technology known (The Great Catalogue) or
      // held only while ahead of the met empires (The Great Designs) is scaled
      // by `scientificBonusShare` (Scientific batch S13). Every other bonus
      // multiplies by one there, so its price is unchanged.
      return (
        voiceWeight(ctx, 'production') *
        (effect.percent / 100) *
        bonusHammers(effect, ctx)
      );
    // The three constraint arms read the **live** meter price (batch 4), so a
    // card that supplies writ is worth more to an empire whose next town is
    // blocked on writ than to one with capacity to spare.
    case 'happiness':
      // `per: 'city'` in the towns the scope admits (batch X2) — seventeen live
      // rows carry one, and a contentment written for the coast is worth
      // nothing at all inland.
      return (
        effect.amount *
        meterWeight(ctx, 'happiness') *
        (effect.per === 'city' ? townsAdmitting(ctx, effect.scope) : 1)
      );
    case 'authority':
      // No `scope` on this shape — the field is `happiness`' and this one's row
      // never took it. Left at the realm's own count, which is what "per city"
      // says when nothing narrows it.
      return effect.amount * meterWeight(ctx, 'authority') * (effect.per === 'city' ? ctx.cities : 1);
    case 'happinessTierBoost': {
      const happiness = happinessOf(ctx.state, ctx.playerId);
      if (tierPercent(happiness) <= 0) return 0;
      const boost = cardTierBoost(ctx.state, ctx.playerId);
      const fixed = boost.points + resourceTierBoost(ctx.state, ctx.playerId).points;
      const bonus = tierPercent(happiness, fixed);
      const live = meterEffects(ctx.state, ctx.playerId).find(
        (entry) => entry.meter === 'happiness' && entry.yields.length > 0,
      )?.percent ?? 0;
      const rates = ratesOf(ctx);
      const rate = (rates.sciencePerTurn ?? 0) * voiceWeight(ctx, 'science') +
        (rates.culturePerTurn ?? 0) * voiceWeight(ctx, 'culture');
      const increase = ((effect.points ?? 0) * (100 + boost.percent) + bonus * (effect.percent ?? 0)) / 100;
      return (rate * increase) / (100 + live);
    }
    case 'combatLine':
      // A line against an empire that knows more technologies (Dominion batch
      // D15, The Upstarts) is worth the share of fights where that is true.
      // Every other condition keeps the full price it has always had.
      // The Scientific conditions and counts (Scientific batch S13) take their
      // share in `scientificLinePoints` and `scientificLineShare`. A line that
      // names none of them gets its amount and a share of one there.
      //
      // A line for the pieces a levy raised (Watch and Ward, Expansionist batch
      // E10) is worth the share of the army that levies raise. Bots levy since
      // the bot levy batch, so the share is read off the levied pieces standing
      // and the levy rate this seat expects. See `leviedArmyShare`.
      //
      // **A line for a piece standing on a great-person work** (Magisterial
      // batch MG9, The Custodians; priced in batch MG17) is worth the share of
      // this seat's fights fought on a work. See `workStandingShare`.
      return (
        scientificLinePoints(effect, ctx) *
        ctx.ai.weights.military *
        (1 + ctx.threat) *
        (namesCondition(effect.when, 'vsMoreTechs') ? vsMoreTechsShare(ctx) : 1) *
        (namesCondition(effect.when, 'standingOnWork') ? workStandingShare(ctx) : 1) *
        scientificLineShare(effect.when, ctx) *
        (effect.levied === undefined ? 1 : leviedArmyShare(effect.levied, ctx))
      );
    case 'unitStat':
      if (effect.enemyOccupant) return unitStatPoints(effect.stat, -effect.amount, ctx) * ctx.threat;
      // One piece's worth, and — since batch X2 — nothing at all when the towns
      // the clause names do not exist: a stat handed to the pieces of coastal
      // towns is worth nothing to a realm with none.
      if (townsAdmitting(ctx, effect.scope) === 0) return 0;
      // **And it reads which stat it is** (batch X8, the audit's Part 2 row 8).
      // The arm multiplied `amount` by the military weight whatever the stat
      // said, so Field Hospitals' `heal: 100` scored as a hundred points of
      // strength — the strongest card in the game by arithmetic accident. The
      // six stats are three questions:
      //
      //   · **combatPercent** is a percentage *of* a piece, so it is priced
      //     against what this file already calls a piece (`combatScale`);
      //   · **heal** is hit points a resting piece gets back, capped by the bar
      //     it fills (`pieceBar`) — a full mend is one piece back on its feet,
      //     and half a bar is half of one;
      //   · **movement · sight · range · charges** are points of a piece's own
      //     quality, and stay at the rate this arm has always read them at. The
      //     day one of them wants a reading of its own it takes a case here.
      //
      // A line for units standing in a connected town (Dominion batch D14,
      // The Relay Stations) reaches only the part of the army that starts its
      // turn in such a town. See `connectedTownShare`.
      return (
        unitStatPoints(effect.stat, effect.amount, ctx) *
        (1 + ctx.threat) *
        (effect.where === 'connectedTown' ? connectedTownShare(ctx) :
          effect.where === 'ownTownKeepingRite' ? townsAdmitting(ctx, { test: 'keepingRite' }) / Math.max(1, ctx.cities) : 1)
      );
    case 'renown': {
      // **A counted trickle is worth what it counts today** — Patronage's
      // citizens (batch O2). `countProbe` is the simulation's own reading, the
      // same door every counted `pays` goes through, so a card paying renown per
      // citizen and a card paying gold per citizen cannot disagree about how
      // many there are. A row with no count is the flat this arm always read;
      // `per` (the three older multipliers) is left where it was, which is a
      // standing under-read of the Council of Elders and not this batch's.
      const helpings =
        effect.count === undefined
          ? 1
          : Math.floor(
              countProbe(ctx, effect.count, effect.voice) /
                (effect.countPer === undefined || effect.countPer <= 0 ? 1 : effect.countPer),
            );
      const capped =
        effect.max === undefined ? helpings : Math.min(helpings, Math.max(0, effect.max));
      return effect.amount * capped * ctx.ai.weights.renown;
    }
    case 'upkeepRebate': {
      const maxAge = effect.buildingAgeAtMost;
      if (maxAge !== undefined) {
        let gold = 0;
        for (const bill of explainBuildingUpkeep(ctx.state, ctx.playerId)) {
          if (buildingUpkeepRebateMatches(bill.building, maxAge)) gold += bill.gold;
        }
        return costOfUpkeep(gold, ctx);
      }
      // A rebate is gold that never leaves, priced at the same pressure-adjusted
      // rate the bill is charged at — so a card that pays the army's wages
      // becomes the best card in the hand exactly when the treasury is bleeding.
      //
      // Centurions (batch DT1): a rebate narrowed to a rank counts the seat's
      // pieces holding it, as the `upkeepSurcharge` arm below does.
      if (effect.rank !== undefined) {
        const rank = effect.rank;
        const ranked = ctx.state.units.filter(
          (unit) => unit.ownerId === ctx.playerId && holdsRank(unit, rank),
        ).length;
        return costOfUpkeep((effect.amount ?? 1) * ranked, ctx);
      }
      // The Swiss Contracts: the units this seat has bought, or the share of its
      // army it usually buys (`score.commerce.boughtUnitShare`) if that is more.
      if (effect.bought === true) {
        const army = ctx.state.units.filter((unit) => unit.ownerId === ctx.playerId && !unit.freeUpkeep);
        const bought = army.filter((unit) => unit.bought === true).length;
        const units = Math.max(bought, army.length * ctx.ai.score.commerce.boughtUnitShare);
        return costOfUpkeep((effect.amount ?? 1) * units, ctx);
      }
      return costOfUpkeep((effect.amount ?? 1) * ctx.ai.score.nominalCount, ctx);
    }
    // --- the engine shapes (batch A of `docs/fewer-things-plan.md`) ----------
    // Every one of them is priced off **what this empire actually holds**, which
    // is `explainCounted`'s own rule read one shape over: an engine is worth what
    // it multiplies, so a deck with nothing to multiply prices it near nought —
    // and that is the honest reading rather than a stand-in. It is also the
    // *written-down* debt of this pass (`docs/history/fewer-things.md` §5): a card
    // appraised in isolation cannot see the deck it would be drafted into, and
    // the marginal reading `V(deck ∪ card) − V(deck)` is batch F2's.
    case 'cardYieldAmplifier': {
      if (effect.reads === 'buildingOrders' || effect.reads === 'capitalCards' || effect.reads === 'purchaseOrders' || effect.reads === 'townCards') {
        return targetedYieldAmplifierWorth(effect, ctx);
      }
      const each = (effect.amount ?? 0) + ((effect.percent ?? 0) / 100) * nominal;
      if (each === 0) return 0;
      // The amplifier's **own** scope, beside the amplified lines' (batch X2):
      // an engine that runs only in the towns of a kind this realm has none of
      // multiplies nothing. One live row carries one.
      if (townsAdmitting(ctx, effect.scope) === 0) return 0;
      let sum = 0;
      for (const voice of VOICES) {
        if (effect.yield !== 'all' && effect.yield !== voice) continue;
        sum += voiceWeight(ctx, voice) * each * amplifiedLines(ctx, voice);
      }
      return sum;
    }
    case 'buildingYieldPercent': {
      // A share of what the matching shelves already pay, read off the
      // buildings the empire has actually raised — the simulation's own
      // selector (`buildingMatchesYieldPercent`) asked rather than a second
      // copy of it. The scope is asked of each town in the same sweep (batch
      // X2) — exact here rather than a share, because the walk already has a
      // town in hand.
      //
      // **Over the building's package** (batch R2d), as step 9 takes the
      // share: the row, the building's own lines and every line a card or a
      // luxury puts on it in the town (`explainBuildingPackage`). So Rumi is
      // priced with the card lines on a temple and The Bourse with the lines on
      // a gold building, and a `pays` selector reaches every building that
      // supplies the voice.
      let sum = 0;
      for (const city of ctx.state.cities) {
        if (city.ownerId !== ctx.playerId) continue;
        // A scope on a town's size asks the size it is expected to reach
        // (`townAhead`), so The Universitas is not read as if no town grew.
        if (!cityScopeAdmits(ctx.state, townAhead(ctx, city, effect.scope), effect.scope, ctx.playerId)) continue;
        // What the town holds, a card's grant included (`townBuildings`,
        // Expansionist batch E13): the shelves the fold raises.
        for (const id of townBuildings(ctx.state, city)) {
          if (!buildingMatchesYieldPercent(ctx.state, city, id, effect)) continue;
          const paid = foldBuildingPackage(explainBuildingPackage(ctx.state, city, id));
          for (const voice of VOICES) {
            if (effect.yield !== undefined && effect.yield !== 'all' && effect.yield !== voice) {
              continue;
            }
            const base = paid[voice];
            if (base === 0) continue;
            sum += voiceWeight(ctx, voice) * base * (effect.percent / 100);
          }
        }
      }
      // **Plus the shelves this empire is about to raise** (batch X1e): a card
      // that boosts libraries is worth something to an empire whose live chain
      // owes three of them, each copy discounted at the turn it lands. See
      // `promisedYieldPercent` — the same arithmetic, asked of the copies.
      return sum + promisedYieldPercent(effect, ctx);
    }
    case 'slotPosition': {
      // Worth exactly what the card in that chair is worth, over again — asked of
      // the same appraisal, with the two deck-reading shapes filtered out so an
      // engine pointed at an engine cannot recur.
      //
      // A `whole` chair (batch DT9, The Arthashastra) is priced by the best card
      // the seat holds, and not by today's occupant: the chair is new and empty
      // when the card is offered, and the seat logic puts that best card in it.
      if (effect.whole === true) return countedChairWorth(effect.factor, ctx);
      const holder = playerById(ctx.state, ctx.playerId);
      if (!holder || effect.factor === 1) return 0;
      let total = 0;
      for (const index of chairIndicesAtPosition(holder, effect.position, effect.slot)) {
        const seated = holder.statecraft.slots[index]?.card;
        if (!isOrderId(seated)) continue;
        const inner = orderDef(seated).effects.filter((held) => held.kind !== 'slotPosition' && held.kind !== 'cardYieldAmplifier');
        total += (effect.factor - 1) * scoreEffects(inner, ctx, seated);
      }
      return total;
    }
    case 'periodic':
      // A windfall spread over its period: what one firing pays, divided by how
      // often it comes round. The shortener below is the same figure differenced.
      return periodicWorth(effect, ctx) / periodicPeriodOf(effect, 0);
    case 'cityRenownPercent': {
      if (effect.where === 'empire') {
        const shares = cardEmpireRenownShares(ctx.state, ctx.playerId);
        const base = explainRenown(ctx.state, ctx.playerId)
          .filter(line => line.perTurn && !shares.some(share => share.source === line.source) &&
            (effect.family === undefined || line.family === effect.family))
          .reduce((sum, line) => sum + line.amount, 0);
        return base * effect.percent / 100 * ctx.ai.weights.renown;
      }
      // A share of what a **middling** town of this empire earns — the single-
      // town reading, kept. Batch X2 changes which towns are middled: the mean
      // is taken over the towns the scope admits, so a clause no town admits
      // reads nothing instead of reading the realm's average.
      let total = 0;
      let towns = 0;
      for (const city of ctx.state.cities) {
        if (city.ownerId !== ctx.playerId) continue;
        if (!cityScopeAdmits(ctx.state, city, effect.scope, ctx.playerId)) continue;
        towns += 1;
        // What the town holds, as the renown fold reads it (`townBuildings`,
        // Expansionist batch E13). A share that names its rows (The Peripatetic
        // School, batch DT6) reads those rows alone.
        for (const id of townBuildings(ctx.state, city)) {
          if (effect.of !== undefined && !renownShareReaches(id, effect.of)) continue;
          total += buildingDef(id).renown?.perTurn ?? 0;
        }
      }
      const mean = towns === 0 ? 0 : total / towns;
      return mean * (effect.percent / 100) * ctx.ai.weights.renown;
    }
    case 'offerRider':
      // **More cards in an Order hand** (Officials by Merit, and The Hall of
      // Wonders' counted cards, Magisterial batch MG6; priced in batch MG17):
      // the hands the seat buys, times what the extra cards add to each. A
      // rider on any other hand keeps the stand-in. See `offerRiderWorth`.
      return offerRiderWorth(effect, ctx);
    case 'rulePercent':
      return scoreRulePercent(effect, ctx, town);
    // --- batch H2: the shapes that used to fall through the `default` --------
    case 'windfallRider':
      return scoreWindfallRider(effect, ctx);
    case 'routeRider': {
      // **Priced as the route it opens** — `routeSlotTerm`, the very door a
      // market's `routeSlots` walks through, so a card that grants a slot and a
      // shelf that grants one cannot disagree about what a slot is worth. It
      // answers nothing while this empire has a slot going spare, which is the
      // reading and not a silence: a second key to an empty room.
      //
      // **Once per town that admits it**, where the row is scoped
      // (Harbourmasters, batch O2): the fold lines up one slot per admitting
      // town, so the appraisal counts the same towns — `townsAdmitting`, the
      // scope reading batch X2 gave every other arm — and a realm with no
      // harbour is offered a card worth nothing, which is what it is.
      //
      // **Once per helping of a count**, where the row counts something and
      // has no scope (The Harbour Chain's harbours, The Merchant Guilds'
      // merchants; read since Commerce batch T9). The count is the
      // simulation's own (`countOf`, with the row's `building` and `family`,
      // as `cardRouteSlots` asks it), with what the seat expects to gain over
      // the horizon, and then the row's own `per` and `max` (`helpings`). A
      // scope is read first and a count is ignored beside it, as the fold does.
      const towns =
        effect.scope !== undefined
          ? townsAdmitting(ctx, effect.scope)
          : effect.count !== undefined
            ? routeRiderHelpings(effect, ctx)
            : 1;
      if (towns === 0) return 0;
      const slot = routeSlotTerm((effect.extra ?? 1) * towns, ctx);
      return slot === null ? 0 : slot.value;
    }
    case 'slotRider': {
      // **A chair is a card put to work** (bot batch BP7): the best card the seat
      // holds off its chairs, or the card it expects to draft, read through
      // `extraChairsWorth`. A chair closed (Scutage) keeps the old stand-in; a
      // Doctrine's stamp already holds what the closing costs.
      // A chair counted by alliances (The Heqin) is read as one when none is held yet:
      // a seat with a friend can make one. A chair for each town a scope admits
      // (The Mandarinate) is read off the board, and as one when no town is large
      // enough yet.
      const held = effect.count === undefined ? 1
        : effect.count === 'citiesAdmitted' ? Math.max(1, townsAdmitting(ctx, effect.admits))
        : countProbe(ctx, effect.count);
      const groups = effect.count === undefined
        ? 1
        : Math.min(
            effect.max ?? Infinity,
            Math.floor((effect.count === 'alliances' ? Math.max(1, held) : held) / (effect.per ?? 1)),
          );
      const extra = (effect.extra ?? 1) * groups;
      if (extra <= 0) return ctx.ai.score.unknownEffect * ctx.ai.score.nominalCount * extra;
      const sc = statecraftOf(ctx.state, ctx.playerId);
      if (effect.slot !== undefined && effect.slot !== 'wildcard' && sc !== undefined) {
        const bench = sc.orders.filter((id) => !isSlotted(sc, id) && neverSeatedError(sc, id) === null);
        const chair = effect.slot;
        const fits = chairFitFor(ctx.state, ctx.playerId);
        const fit = bench.filter((id) => fits(id, chair)).length;
        return extraChairsWorth(extra, ctx) * ((1 + fit) / (1 + bench.length));
      }
      return extraChairsWorth(extra, ctx);
    }
    case 'effectAmplifier':
      return scoreAmplifier(effect, ctx);
    case 'unlocksBuilding': {
      // A charter is worth the shelf it opens, in the towns that would raise it,
      // discounted for the raising — `explainCounted`'s buildable-towns reading
      // said about one named row. The row itself is priced by
      // `explainBuildingRow` + the yields the queue would read, which is the
      // build arm's own reading of a shelf and not a second one.
      return scoreUnlockedBuilding(effect.building, ctx, effect.scope);
    }
    case 'unlocksUnit': {
      // **A line of soldiers the bank may call**, priced as one of them: the
      // reading `periodicMuster` gives a gifted piece, without its cadence,
      // because a row opened is an *option* on a soldier rather than a soldier
      // every so many turns — and the empire pays for each one it takes, out of
      // a bank this appraisal has no reason to believe is empty.
      //
      // A mirroring row (`UnitDef.mirrors`) is worth what the best of its line
      // is worth, which `combatScale` is already the empire-free reading of, so
      // the Templars are not under-read for carrying a floor on their row.
      return ctx.ai.weights.military * ctx.ai.score.combatScale;
    }
    case 'meterRule':
      return scoreMeterRule(effect, ctx);
    case 'cityStat': {
      // **The wall reading `explainBuildingRow` already uses**, exactly — strength
      // points against how much this empire currently minds being attacked — so a
      // wall written as a top-level `cityStat` field and one written as an
      // `effects` entry are worth the same thing. It is deliberately **not**
      // multiplied by the towns: the field's own arm does not, and a card's
      // defence in every town is therefore under-read by the town count, which is
      // the price of the two readings agreeing. Sight is not a fighting line and
      // has no reading in this currency — a hex seen is worth what is standing
      // on it.
      //
      // **What batch X2 changes here is the sign and not the size**: the single-
      // town reading stands, because multiplying it by the towns would put this
      // arm and `explainBuildingRow`'s field arm at odds — but a wall clause no
      // town admits is worth nothing rather than one town's wall. Five live rows
      // carry a scope.
      if (effect.stat === 'sight') return ctx.ai.score.unknownEffect;
      if (effect.stat === 'hp') {
        return citiesOf(ctx.state, ctx.playerId).reduce((total, city) => {
          if (!cityScopeAdmits(ctx.state, city, effect.scope)) return total;
          const max = cityMaxHp(city, townShelf(ctx.state, city), ctx.state);
          return total + effect.amount / max * cityBaseStrength(ctx.state, city) * ctx.ai.weights.military * (1 + ctx.threat);
        }, 0);
      }
      // **The town raising the Opus** (The Bulwark of Marvels, Magisterial
      // batch MG3; priced in batch MG17): the share of the horizon one of this
      // seat's towns raises it, read before the scope, which no town admits
      // while the Opus is not begun. See `opusRaisingShare`.
      const opus = effect.scope?.test === 'raisingOpus' ? opusRaisingShare(ctx) : 1;
      if (opus === 0) return 0;
      if (opus === 1 && townsAdmitting(ctx, effect.scope) === 0) return 0;
      // **A counted wall pays a helping at a time** (Devotion batch DV9): The
      // Sacred Precincts' faith buildings, and every other row with a `count`.
      // The helpings are the mean over the towns the scope admits, through the
      // simulation's own count with the row's `category` and `within`, so the
      // single-town reading above still holds. See `cityStatHelpings`. A count
      // the row reads across the empire (`within: 'empire'`, The Bulwark's
      // wonders) is asked with no town narrowing it there.
      const helped = effect.count === undefined ? 1 : cityStatHelpings(effect, ctx);
      return effect.amount * helped * ctx.ai.weights.military * (1 + ctx.threat) * opus;
    }
    case 'conditionRule':
      // **A gated clause is worth its clauses, while the gate is open.** The
      // condition is the simulation's own (`liveEffects` evaluates it), and this
      // file cannot ask it hypothetically — so the honest reading is the one the
      // board gives: the inner effects at full price when the empire's own walk
      // already carries them, and nothing when it does not. A card whose gate is
      // shut is a card doing nothing today, which is what the evaluator says.
      if (effect.when.test === 'atWar') return warIntent(ctx) * scoreEffects(effect.then, ctx);
      // The War Academies hold only on the turn of a technology, so their clauses
      // are worth the share of turns that complete one.
      if (effect.when.test === 'technologyThisTurn') {
        return Math.min(1, occasionRate('tech', ctx)) * scoreEffects(effect.then, ctx);
      }
      return conditionIsLive(effect.when, ctx) ? scoreEffects(effect.then, ctx) : 0;
    case 'purchaseRider': {
      // **A rider on the faith bank alone** (Devotion batch DV3, The Offering
      // Chests' `currency`; priced in batch DV9) is read off the faith bank.
      // The gold reading below would price a faith discount by the treasury,
      // which is the wrong bank. See `faithRiderWorth`.
      if (effect.currency === 'faith') return faithRiderWorth(effect, ctx);
      // A discount on a bank this empire actually spends out of: the share it
      // takes off, over what the purse turns over in a turn. `on: 'building'`
      // and `on: 'all'` reach more of the book than a unit filter does, and the
      // filter itself is not evaluated — a `UnitFilter` is the roster's question
      // and the bot's purse does not know which rows it will spend on next.
      const spend = Math.max(0, ratesOf(ctx).goldPerTurn ?? 0);
      const towns = citiesOf(ctx.state, ctx.playerId);
      const admitted = effect.scope === undefined ? 1
        : towns.filter(town => cityScopeAdmits(ctx.state, town, effect.scope, ctx.playerId)).length / Math.max(1, towns.length);
      let share = 1;
      if (effect.currency === 'gold' && (effect.buildingFilter || effect.buildingCategory || Object.keys(effect.class).length > 0)) {
        // Weight restricted discounts by the purchases the empire plans to make.
        let total = 0;
        let eligible = 0;
        for (const want of ctx.wants.gold) {
          const item = want.buy?.item;
          if (!item || want.worth <= 0) continue;
          total += want.worth;
          if (item.kind === 'building') {
            if (effect.on !== 'building' && effect.on !== 'all' && effect.on !== 'everyPurchase') continue;
            if (effect.buildingCategory && !isBuildingOfCategory(item.id, effect.buildingCategory)) continue;
            if (effect.buildingFilter && !buildingMatchesAge(item.id, ctx.age, effect.buildingFilter)) continue;
          } else if (item.kind === 'project') {
            if (effect.on !== 'everyPurchase') continue;
          } else if (effect.on === 'building' || !unitMatches(item.id, effect.class)) continue;
          eligible += want.worth;
        }
        if (total > 0) {
          share = eligible / total;
        } else if (effect.buildingFilter) {
          // An empty want book still has a known shelf of unlocked buildings.
          const shelf = BUILDING_IDS.filter(id => !isWonder(id) && !buildingDef(id).endsTheGame &&
            isUnlocked(ctx.state, ctx.playerId, 'building', id));
          share = shelf.filter(id => buildingMatchesAge(id, ctx.age, effect.buildingFilter!)).length /
            Math.max(1, shelf.length);
        }
      }
      return (-effect.percent / 100) * spend * admitted * share * voiceWeight(ctx, 'gold');
    }
    case 'foundingRider':
      return scoreFoundingRider(effect, ctx);
    case 'pantheonSlots':
      // Room for another god, priced at what the faith book says a belief is
      // worth. That book is `wants.ts`, which reads *this* file — so the reading
      // cannot be taken here without the cycle `moduleCycles.test.ts` exists to
      // catch, and a slot meets the stand-in **per slot**. Written down rather
      // than bent: closing it means moving the belief appraisal into a leaf.
      // A row with a pool (batch DT15, The Seven Councils) is room for a belief, and
      // this file can read a belief's effects, so it needs no stand-in.
      if (effect.pool !== undefined) return beliefSlotWorth(effect.amount, effect.pool, ctx);
      return effect.amount * ctx.ai.score.unknownEffect * ctx.ai.score.nominalCount;
    case 'buildingRelic':
      return scoreEffects([{ kind: 'pays', where: 'city', scope: { test: 'hasBuilding', building: effect.building },
        science: effect.science, culture: effect.culture }], ctx);
    case 'pressure':
    case 'pressureRule':
      // **The tide has no reading in this currency.** What a point of pressure
      // is worth is what a converted town is worth, and this bot has no model of
      // a conversion at all: `religion.prophetTechValue` prices the *first*
      // religion and nothing prices the hundredth follower. Named rather than
      // guessed, and it is the one family in the vocabulary where the stand-in
      // is the honest answer rather than a debt.
      return ctx.ai.score.unknownEffect;
    case 'unitStamp': {
      // Strength on every piece raised from here on reads exactly as `unitStat`
      // does — the same points on the same ledger, paid to pieces not yet built.
      // **Hit points have no reading in this currency**: a hit point is a
      // fraction of a piece and a stamp names no piece, so that half is named.
      //
      // **A stamp that only reaches a bank reaches a fraction of the levy**
      // (Mercenaries, batch O2): a seat that builds most of its army is paid for
      // the part of it the treasury buys, and this bot keeps no estimate of that
      // split. Half is written down as the stand-in it is — an honest halving of
      // a line whose other half is the plan's arithmetic — rather than the full
      // reading, which would price a hired sword as a standing army.
      // A stamp on the pieces a levy raises (The Trained Bands, Expansionist
      // batch E1) reaches the share of new soldiers that levies raise, read
      // off the levy rate this seat expects (the bot levy batch). See
      // `leviedRecruitShare`.
      //
      // **A levied stamp's rank is priced as the strength the rank adds**
      // (`rankStrength`), because The Trained Bands' whole text is a rank and
      // would otherwise read nought. Every other stamp still prices a rank at
      // nothing, the Dominion batch D1 reading; whether to price those too is
      // a follow-up, not this batch's.
      //
      // The share a bought stamp reaches is `score.commerce.boughtUnitShare`
      // since Commerce batch T9 (one half, the figure this arm always used).
      //
      // **A timed effect hung on the stamped unit** (Commerce batch T6,
      // Mercenary Contracts' upkeep waiver; priced in batch T9) is read as the
      // units it reaches costing less. See `timedStampWorth`.
      //
      // **A stamp narrowed to a town of a kind** reaches the pieces raised in such
      // towns, read as the share of towns the scope admits (batch DT19b). The Ribats'
      // +3 read whole for a seat with no devout town.
      const bought = effect.bought === undefined ? 1 : ctx.ai.score.commerce.boughtUnitShare;
      const levied = effect.levied === undefined ? 1 : leviedRecruitShare(effect.levied, ctx);
      const born = scopeShare(ctx, effect.scope);
      const rank =
        effect.levied !== undefined && effect.rank !== undefined ? rankStrength(effect.rank) : 0;
      const strength =
        ((effect.strength ?? 0) + rank) * bought * levied * born * ctx.ai.weights.military * (1 + ctx.threat);
      const timed = effect.timed === undefined ? 0 : timedStampWorth(effect, bought * levied * born, ctx);
      return strength + (effect.hp === undefined ? 0 : ctx.ai.score.unknownEffect * levied * born) + timed;
    }
    case 'rule':
      // **A flag rule declared true.** What a rule is worth is a fact about the
      // rule, not about the shape it is written in, so each rule has its own case
      // in `ruleWorth`.
      return ruleWorth(effect, ctx);
    case 'metaRule':
      // A rule of Statecraft itself — how long a chair is sealed. What a seal
      // costs is the difference between two draft plans, which is `wants.ts`'
      // question for `pantheonSlots`' stated reason. Named. Double Time's
      // repeats (Dominion batch D7) are the second rule, and take the same
      // stand-in: what they are worth is the seat's other Orders, which this
      // arm does not read.
      //
      // The Age of Reason's `techCountsTwice` (Scientific batch S6) is read
      // off those Orders (batch S13): the technology riders and tallies the
      // seat has seated, paid again.
      if (effect.rule === 'techCountsTwice') return techCountsTwiceWorth(effect.value, ctx);
      if (effect.rule === 'scalersCountTwice') return scalersCountTwiceWorth(effect.value, ctx);
      // **The Immortals' `legaciesCountTwice`** (Magisterial batch MG8; priced
      // in batch MG17): the legacies the seat holds and will hold, read again.
      // See `immortalsWorth`.
      if (effect.rule === 'legaciesCountTwice') return immortalsWorth(effect.value, ctx);
      // Batch DT9: The Serapeum and The Union of Lublin read a source again.
      if (effect.rule === 'godsCountTwice') return godsAgainWorth(effect.value, ctx);
      if (effect.rule === 'governmentsOfTier') return otherGovernmentsWorth(ctx);
      if (effect.rule === 'beliefYieldsCountTwice') return beliefsAgainWorth(effect.value, ctx);
      return ctx.ai.score.unknownEffect;
    case 'levy':
      // **Bots levy since the bot levy batch** (the user's answer of
      // 2026-10-23 to question 2 of `docs/plans/expansionist-themes-triage.md`).
      // A levy row is priced at the levy rate this seat expects, by the four
      // halves a row may carry. See `levyCardWorth`.
      return levyCardWorth(effect, ctx);
    case 'workAge':
      // **The age lines it brings forward** (The Georgics, batch DT12; priced
      // first in batch E13). See `workAgeWorth`.
      return workAgeWorth(effect, ctx);
    case 'drill': {
      if (cardBehaviorRule(ctx.state, ctx.playerId, 'noExperience')) return 0;
      // A drill pays only units in reach that can still improve their rank.
      const top = RULES.combat.ranks.ladder.elite;
      const perPoint = top.experience > 0 ? top.strength / top.experience : 0;
      const every = Math.max(1, Math.floor(effect.every ?? 1));
      const reached = effect.where === 'garrison'
        ? garrisonedUnitIds(ctx.state, ctx.playerId)
        : unitIdsNearGenerals(ctx.state, ctx.playerId);
      const trainees = ctx.state.units.filter((unit) => reached.has(unit.id) && !holdsRank(unit, 'elite')).length;
      return (
        trainees * ((effect.experience * perPoint) / every) * ctx.ai.weights.military * (1 + ctx.threat)
      );
    }
    case 'surplusToProduction': {
      // **Food spent on the build instead of on growth** (Dominion batch D7,
      // The Laws of Lord Shang), off the board as it stands: each town whose
      // front row the card reaches moves its food surplus, as the growth
      // channel computes it, into production. Priced as that production less
      // the food it no longer stores, so a seat that wants growth more than
      // hammers prices the card below nothing.
      return surplusMoved(effect, ctx) * (voiceWeight(ctx, 'production') - voiceWeight(ctx, 'food'));
    }
    case 'harvest': {
      // **What the army abroad would bring home each turn** (Dominion batch D7,
      // War Feeds Itself), off the board as it stands: each unit the row
      // admits on a hex owned by an empire this seat is at war with, and what
      // that hex yields as this empire sees it. Nothing while at peace.
      const enemies: number[] = [];
      for (const war of ctx.state.wars) {
        if (war.a === ctx.playerId) enemies.push(war.b);
        else if (war.b === ctx.playerId) enemies.push(war.a);
      }
      if (enemies.length === 0) return 0;
      const sight = yieldContextFor(ctx.state, ctx.playerId);
      let worth = 0;
      for (const unit of ctx.state.units) {
        if (unit.ownerId !== ctx.playerId || !unitMatches(unit.type, effect.class)) continue;
        const owner = tileOwnerPlayerId(ctx.state, unit.col, unit.row);
        if (owner === null || !enemies.includes(owner)) continue;
        const tile = getTileAt(ctx.state.map, unit.col, unit.row);
        if (tile === undefined) continue;
        const bag = foldTile(tile, sight);
        for (const voice of VOICES) worth += bag[voice] * voiceWeight(ctx, voice);
      }
      return worth;
    }
    case 'cardTypeAmplifier':
      // **A share of what the seated cards of one type give** (batch G1, the
      // tier-26 governments). See `cardTypeAmplifierWorth`.
      return cardTypeAmplifierWorth(effect, ctx);
    case 'productionToCulture':
      // **A town's production turned into culture** (Devotion batch DV4, the
      // Rite of the Sabbath; priced in batch DV9): the culture gained less the
      // production lost. This arm is not handed a town, so it reads this
      // seat's middling town in every town it holds. The rite plan hands the
      // town that would keep the rite (`explainEffects`' `town`). See
      // `sabbathWorth`.
      return sabbathWorth(ctx);
    default:
      return unreadEffect(kind, ctx);
  }
}

/**
 * The `default` branch of the appraiser.
 *
 * `kind` is typed `never`, so the moment a member of `CardEffect` has no `case`
 * above this call stops compiling — `unhandledCommand`'s idiom (`commands.ts`),
 * and the whole of what batch H2 buys structurally. It still answers a number at
 * runtime, because a row may have arrived from a save file written by a later
 * build: `score.unknownEffect`, never zero, for the module's own stated reason.
 */
function unreadEffect(_kind: never, ctx: ValueContext): number {
  return ctx.ai.score.unknownEffect;
}

/**
 * **What a flag rule is worth to this seat**: the `rule` arm of `scoreEffect`, as
 * one switch with a case for every `CardFlagRuleId` (batch K2). A rule added to the
 * data fails the type check here until it has a case, as a new shape fails
 * `scoreEffect`. Each case calls the rule's own price, and each rule that has none
 * yet is a named case that takes the stand-in (`score.unknownEffect`).
 *
 * The cases are grouped by the batch that priced them, as the deck functions they
 * replace were. No rule has two prices, so the order of the cases does not matter.
 */
function ruleWorth(effect: Extract<CardEffect, { kind: 'rule' }>, ctx: ValueContext): number {
  const stand = ctx.ai.score.unknownEffect;
  // A point of strength at this seat's threat, which the Scientific rules price in.
  const strength = ctx.ai.weights.military * (1 + ctx.threat);
  const scientific = ctx.ai.score.scientific;
  const rule = effect.rule;
  switch (rule) {
    // --- zone of control ----------------------------------------------------
    // A border's toll is a screen, not a strength: every hex this empire owns tolls
    // a foreign march, so it is priced per town it covers, and not per hex. A toll is
    // not a strength point, and counting the border would make one card outweigh an
    // army. So it asks `unitEdge`, for the reason on that knob (batch U9). Before
    // U9, this read `military`, and the strength ladder would have halved what a
    // screened town is worth without anybody deciding to.
    case 'actAfterKill':
      return occasionRate('kill', ctx) * ctx.ai.weights.unitEdge * (1 + ctx.threat);
    case 'doubleGarrisonBonus': {
      const ids = garrisonedUnitIds(ctx.state, ctx.playerId);
      const qualified = ctx.state.units.filter(unit =>
        ids.has(unit.id) && (effect.rank === undefined || holdsRank(unit, effect.rank)));
      let worth = 0;
      for (const { effect: pay, card } of effectsOfKind(ctx.state, ctx.playerId, 'pays')) {
        if (pay.count !== 'garrison' || !(isOrderId(card) || isDoctrineId(card) || isGovernmentId(card))) continue;
        const count = qualified.filter(unit => !pay.class || unitMatches(unit.type, pay.class)).length;
        worth += count * scorePayout(pay, ctx);
      }
      return worth;
    }
    case 'borders':
      return ctx.ai.weights.unitEdge * (1 + ctx.threat) * ctx.cities;
    // A picket walked past for nothing (Riders of the Steppe, O2). Its worth is the
    // difference between two marches, which is the plan's arithmetic and not a
    // card's, so it takes the stand-in. The Chosen Men's institution keeps the rule
    // for Elite units only, so it keeps a share of the stand-in
    // (`score.dominion.zocRank`).
    case 'ignored':
      return effect.rank !== undefined ? stand * ctx.ai.score.dominion.zocRank : stand;

    // --- Dominion: two rules that cost the holder (batch D8) ----------------
    // The Soldiers' Share forbids founding, which costs the next town this seat
    // would found: the expansion chain's payoff, and nothing when there is nowhere
    // left to found. The Servian Reforms' units never gain experience, which is
    // real and not forecast, so it is the stand-in, as a cost.
    case 'noFounding':
      return -(ctx.expansion?.payoff ?? 0);
    case 'noExperience':
      return -stand;

    // --- Dominion batches D11 to D14 (knobs in `score.dominion`, batch D16) --
    case 'rallyToGeneral':
      return rallyWorth(effect.class, ctx);
    case 'garrisonWorks':
      return garrisonWorksWorth(effect.max, effect.scope, ctx);
    case 'shoreRaid':
      return shoreRaidWorth(ctx);
    case 'siegeProductionBlock':
      return siegeProductionBlockWorth(ctx) + warIntent(ctx) * ctx.ai.score.dominion.siegeProductionBlock;

    // --- Expansionist batches E9 and E12, and batch DT12 (knobs in
    // `score.expansionist`, batch E13) ---------------------------------------
    case 'fieldsTended': // The Two Harvests
      return fieldsTendedWorth(effect.improvements, ctx);
    case 'holdsBuilding': // The Cura Aquarum
      return heldBuildingWorth(effect, ctx);
    case 'tendedWorksFree': // The Wildwood Compact
      return tendedWorksFreeWorth(ctx);
    case 'trainedSettlerCostsCitizen': // The Planted Towns
      return settlerCitizenCost(ctx);
    case 'tendedCountsImproved': // Arcadia
      return tendedImprovedWorth(ctx);

    // --- Scientific batches S1 to S9 (knobs in `score.scientific`, batch S13) --
    // Points of strength, priced as a strength line is.
    case 'moveAfterAttack':
      return scientific.moveAfterAttack * strength;
    case 'blockades':
      return scientific.blockades * strength;
    // Points of strength a turn for each combat unit with an upgrade ahead of it.
    case 'upgradeHeals':
      return scientific.upgradeHeals * upgradeableUnits(ctx) * strength;
    case 'upgradeIgnoresResource':
      return scientific.upgradeIgnoresResource * upgradeableUnits(ctx) * strength;
    // The same count, times the strength one upgrade adds (batch DT14, The Nassau
    // Reforms).
    case 'upgradeStrength':
      return scientific.upgradeStrength * (effect.value ?? 0) * upgradeableUnits(ctx) * strength;
    // Points for each met rival raising the Magnum Opus.
    case 'workBreach':
      return scientific.workBreach * rivalsFundingWork(ctx);
    // A share of the bead race's worth, while no empire knows the technology that
    // opens the Opus.
    case 'opusEarly':
      return 0;
    case 'closedBook':
      return scientific.closedBook * raceWorthWhileShut(ctx);
    // Points for each building or unit the current research opens.
    case 'prototypes':
      return scientific.prototypes * rowsOfResearch(ctx);
    // Points for each great person's work beside the named work.
    case 'worksCountAs':
      return scientific.worksCountAs * worksBeside(effect.improvement, ctx);
    case 'everyWorkIsAcademy':
      return everyWorkIsAcademyWorth(ctx);
    case 'holySitesCountAsAcademies': {
      const sites = citiesOf(ctx.state, ctx.playerId).flatMap(city => ownedTiles(ctx.state, city))
        .filter(tile => tile.improvement === 'holySite' || tile.improvement === 'academy');
      return sites.length * scientific.worksCountAs;
    }
    case 'convertCapturedTown':
      return holdsFaith(ctx) ? occasionRate('capture', ctx) * devoutTownWorth(ctx, meanPopulation(ctx)) * incomeTurns(ctx) : 0;
    case 'empireBuildingCountsAsWonderCompletion': {
      const towns = citiesOf(ctx.state, ctx.playerId);
      const queued = towns.filter(town => {
        const item = town.queue[0];
        return item?.kind === 'building' && isBuildingId(item.id) && buildingDef(item.id).empireBuilding;
      }).length;
      let worth = 0;
      for (const { effect: rider } of effectsOfKind(ctx.state, ctx.playerId, 'windfallRider')) {
        if (rider.occasion !== 'buildingCompletion' || !rider.wonder || !rider.grant) continue;
        worth += firingPoints(windfallGrantWorth(rider.grant, ctx));
      }
      return queued * worth / planTurns(ctx);
    }
    case 'doubleCapturedDestinationRoutes': {
      let gain = 0;
      for (const unit of ctx.state.units) {
        if (unit.ownerId !== ctx.playerId || !unit.trade) continue;
        const pair = liveRouteCities(ctx.state, unit);
        if (!pair?.to.captured || pair.to.ownerId !== ctx.playerId) continue;
        gain += valueOfYields(foldRouteYield(explainRouteYield(ctx.state, unit)), ctx);
      }
      return gain;
    }
    case 'secondCapital': // batch DT17, The Two Capitals
      return secondCapitalWorth(ctx);

    // --- Commerce batches T3 to T6 (knobs in `score.commerce`, batch T9) -----
    case 'homeRoutesPayOrigin': // The Return Leg
      return returnLegWorth(ctx);
    // The Grand Canal: one more running route for each town, once the seat has two
    // towns to join.
    case 'firstDomesticRouteFree': {
      if (ctx.cities < 2) return 0;
      const slot = routeSlotTerm(ctx.cities, ctx);
      return slot === null ? stand : slot.value;
    }
    case 'postsWaiveRouteRange': // The Admiralty of Trade
      return postRangeWorth(ctx);
    // The Capitulations. An Order carrying it is read by the marginal reading
    // instead (`foldReadEngine`).
    case 'postsLendLuxuries':
      return postLoansWorth(ctx);
    case 'postsHoldEveryLuxury': // The Sogdian Colonies
      return postLoansWorth(ctx, true);
    case 'buysOnCredit': // Letters of Credit, The Trapezitai
      return creditWorth(creditOfRow(ctx.state, ctx.playerId, effect), ctx);
    case 'routesCarrySurplus': // batch DT18, The Grand Canal
      return surplusCarriedWorth(effect.percent ?? 0, ctx);

    // --- Devotion batches DV3 to DV8 (knobs in `score.devotion`, batch DV9) --
    // The Gifts of the Faithful, The Lay Brothers, The Offered Stones.
    case 'faithBuysBuildings':
      return faithShelfWorth(effect, ctx);
    // The Commendams opens the whole shelf to faith, so it is worth at least the
    // best building faith could buy.
    case 'faithBuysAsGold':
      return Math.max(stand, faithShelfWorth(FAITH_SHELF_OPEN, ctx));
    // The Estates General: a share of a hand for each extra card, at the rate
    // this seat's culture buys hands.
    case 'picksPerHand': {
      const extra = Math.max(0, (effect.value ?? 1) - 1);
      const culture = Math.max(0, ratesOf(ctx).culturePerTurn ?? 0);
      return extra * ctx.ai.score.magisterial.secondPickShare * culture * voiceWeight(ctx, 'culture');
    }
    case 'followersShareSight': // The Confessors
      return followerSightWorth(ctx);
    case 'postsSee': // The Merchant Newsletters
    case 'friendsShareSight': // The Resident Ambassadors
      return sharedSightWorth(rule, ctx);
    case 'capitalBuildsSecond': // The Bâtiments du Roi
      return secondItemWorth(effect.percent ?? 0, ctx);
    case 'chargePrice': // The Anchorites
      return chargePriceWorth(effect, ctx);
    case 'apostlesPlantHolySites': // The Abbeys
      return abbeysWorth(ctx);
    case 'workInterdict': // The Interdict
      return workInterdictWorth(ctx);
    case 'faithfulKillsConvert': // The Turning of Swords
      return turningWorth(ctx);
    case 'twoRites': // The Double Feast
      return secondRiteWorth(ctx);
    case 'followerBeliefsPayAbroad': // batch DT15, The Apostolic Camera
      return followerLinesAbroadWorth(ctx);

    // --- Magisterial batches MG6 to MG16 (knobs in `score.magisterial`, batch
    // MG17) ------------------------------------------------------------------
    // Officials by Merit costs this bot nothing: it rerolls only a free belief
    // hand (`beliefRedeal`), never an Order hand.
    case 'noOrderReroll':
      return 0;
    case 'wonderHammersMoveOn': // The Envious Eye
      return enviousEyeWorth(ctx);
    case 'cultureBuysWonders': // Magnificence
      return magnificenceWorth(ctx);
    case 'cardsFitAnyChair': // The Mixed Constitution
      return widerFitWorth(ctx);
    case 'actThenWork': // The Universal Genius
      return actThenWorkWorth(ctx);
    case 'wondersAreWorks':
      return citiesOf(ctx.state, ctx.playerId).reduce((value, city) =>
        value + wonderWorkYieldLines(ctx.state, city).reduce((sum, line) => sum + valueOfYields(bagOf(line), ctx), 0), 0);
    case 'worksPullRivalHexes': // The Pull of the Masters
      return pullWorth(ctx);
    // Batch DT10: the two Doctrines that change what an Order hand deals.
    case 'thirdCardForeign':
      return hospitiumWorth(ctx);
    case 'rareWeight':
      return jinshiWorth(effect, ctx);
    case 'rerollOffers': // The Second Reading
      return rerollOffersWorth(ctx);
    // Batch DT11: Scutage's bench. Its lost chair is its `slotRider` row.
    case 'collectionPays':
      return scutageWorth(effect, ctx);
    // Batch DT16: The Peregrini's discount. Its hex line is an ordinary `pays` row.
    case 'workCheapensPerson':
      return workCheapensPersonWorth(effect, ctx);
    case 'merchantsOpenPosts': // The Levant Company
      return merchantPostsWorth(effect, ctx);

    // --- the Doctrine rules that refuse this seat something (batch DT7) ------
    // They belong to no one deck: The Sea Ban and The Inward Roads share a rule
    // across two. Three are costs and print as negative worth. `0 - x` rather than
    // `-x`, so a seat that loses nothing reads 0 and not -0. Canossa is the one
    // that also protects.
    case 'noForeignRoutes':
      return 0 - foreignRoutesLost(ctx);
    case 'oneBorrowerPerLuxury': {
      let extra = 0;
      for (const id of controlledResources(ctx.state, ctx.playerId, 'luxury')) {
        extra += Math.max(0, lendableCopies(ctx.state, ctx.playerId, id) - 1);
      }
      return -extra * ctx.ai.war.luxuryGptBaseline * voiceWeight(ctx, 'gold');
    }
    case 'noLuxuryLending':
      return 0 - luxuryLoansLost(ctx);
    case 'buysOnlyInScope':
      return 0 - shutTreasuriesCost(effect, ctx);
    case 'faithfulPeace':
      return faithfulPeaceWorth(ctx);

    // --- the rules that take the stand-in -----------------------------------
    // Each is priced at its share of what the empire makes (`ruleShareWorth`).
    //
    // The verbs. Three open the great-person draft, priced as a button this bot
    // does not press. A free chop is a saving on a worker's turn, which is the
    // plan's currency and not a card's. Named, and a debt on H3 rather than here.
    case 'freeChop':
    case 'buyGreatPersonWithGold':
    case 'buyGreatPersonWithFaith':
    case 'buyScholarDraftWithFaith':
    // A second bank for one shelf (al-Khwārizmī, GP2). Its worth is the difference
    // between two plans: what the faith bank would otherwise have bought, against a
    // library that arrives several turns sooner. That is `wants.ts`' arithmetic and
    // not a card's. Named, and a debt on the purchase arm rather than here.
    case 'faithBuysScienceBuildings':
    // The other verbs, which this arm does not price yet.
    case 'pacifyOnCapture':
    case 'doubleOverflow':
    case 'unitJumpsQueue':
    case 'capitalRiteOverRealm':
    case 'capitalBuysWithoutLimit':
    case 'buysWithoutResources':
    case 'goldBuysWonders':
    case 'goldBuysRedraw':
    case 'goldBuysFrozenTiles':
    case 'buildsEverywhere':
    case 'wonderTownBuysWithoutLimit':
    case 'boughtUnitsCountAsTrained':
    case 'campClaimsGround':
    case 'faithBuysUnits':
    case 'faithBuysWonders':
    // The world's rules: the wild converting its killers, and a realm's roads laid
    // free. Neither is a rate and neither has a fold. Named.
    case 'barbarianKillsConvert':
    case 'freeCityRoads':
    // A movement point given back on a raid this bot decides to make (Riders of
    // the Steppe; Tyranny's until batch G1). Its worth is the difference
    // between two marches, which is the plan's arithmetic and not a card's, and
    // it is worth nothing to a seat that never raids. Named, and not guessed at
    // from a card's face.
    case 'freePillage':
    // Insurance on a cart nobody has attacked yet (Jang Bogo, GP2). What it is worth
    // is the chance a caravan is plundered times what a caravan carries, and this
    // bot keeps no estimate of the first. The Muda's `foreignTradersUnplunderable`
    // (batch DT6) is the same insurance on the carts abroad.
    case 'tradersUnplunderable':
    case 'foreignTradersUnplunderable':
    // The other behaviours, which this arm does not price yet.
    case 'barbariansPassive':
    case 'noCampClearing':
    case 'noHealAbroad':
    case 'moveAfterKill':
    case 'noFortify':
    case 'cityRestoresMovement':
    case 'freeLanding':
    case 'attackKeepsFortification':
    case 'secondAttack':
    case 'breachInOneBlow':
    case 'woodsWalk':
    case 'farmChainsWater':
    case 'siegeScreened':
    // Fresh water: what it is worth is what the rows it opens are worth. That is
    // `buildError`'s question asked of a board where the rule is already live, a
    // hypothetical inside `src/sim/` this bot may not ask for. Named.
    case 'freshwater':
    // The other town rules, which this arm does not price yet.
    case 'pacified':
    case 'workMountains':
    case 'widerWaterReach':
    // The Palladium and The Wall Guns, one stand-in for each town they serve.
    case 'cannotBeBesieged':
    case 'wallsShoot':
      return ruleShareWorth(rule, ctx) * scopedTownShare(effect.scope, ctx);
    // The Akinji: at least what this seat's raids pay it already, because every
    // hex it marches over becomes one more raid.
    case 'marchPillages':
      return Math.max(ruleShareWorth(rule, ctx), pillagePlunderWorth(ctx) * occasionRate('pillage', ctx));
    // The rules of the Commerce Doctrines of 2026-12-16, at their shares. The
    // bots do not press the Longitude Prize's button, so its share is nought.
    case 'routesCountAsGoldBuildings':
    case 'luxuryHexesTakeBuildingBonuses':
    case 'capitalTakesBestLuxuryHexes':
    case 'luxuryHexesCopyBestNeighbour':
    // The Tier III cards of 2026-12-27 that change what a town makes or what the
    // cards count now. The stamp reads each one exactly, as it does these.
    case 'garrisonedBestHexTwice':
    case 'foodSurplusAlsoBuilds':
    case 'faithBoughtCountAsFaith':
    case 'worksKeepFestival':
    case 'routesPostInPassedTowns':
    case 'goldBuysResearch':
    case 'secondGoldBuildings':
    // The counts-as rules of the small playtest set, not priced yet.
    case 'faithAndGoldBuildingsPair':
    case 'publicWorksCountAsScience':
    case 'militaryBuildingsCountAsScience':
    case 'goldBuildingsCountTwice':
    case 'treasuryCountsTwice':
    case 'faithfulTownsCountAsConnected':
    case 'capturedCountAsFounded':
    case 'widerReach':
    // The deck rework of 2026-12-24, not priced yet.
    case 'firstEnvoyCountsTwice':
    case 'patronTownsSendUnits':
    case 'campsOnMap':
    case 'worksAreWonders':
    case 'actsHoldScholarProject':
    case 'faithBuysHexes':
    case 'goldBuysProject':
    case 'capitalCultureBuildingsCountTwice':
    case 'garrisonFromBeside':
    // The Tier III cards of 2026-12-27 about purchases, movement, commissions and
    // quests, not priced yet.
    case 'extraMilitaryPurchase':
    case 'slowBorders':
    case 'commissionsReturn':
    case 'questsPayAnotherTown':
    case 'questsJoinPatronTown':
    // Two independent towns. A patronage is priced whole (`envoys.ts`).
    case 'holdsLuxury':
    case 'holdsMissingStrategics':
    // The rules of the Expansionist build of 2026-12-18, not priced yet.
    case 'secondUniqueImprovements':
    case 'citizensCountTwice':
    case 'connectedTownsShareCapitalWorks':
    case 'publicWorksPayConnectedNeighbours':
    case 'levyPaysConnectedNeighbours':
    case 'engineerRushPaysConnectedNeighbours':
    case 'townRangeReach':
    // The Concert of Europe and The High Towns: the stamp reads each one exactly.
    case 'alliesPatronBonuses':
    case 'mountainsAreManufactories':
    // The Tier IV cards of 2026-12-27, one stand-in each.
    case 'festivalsAndSymposiums':
    case 'spendingCallsMerchants':
    case 'bordersWound':
    case 'bordersAreRoads':
      return ruleShareWorth(rule, ctx);
    case 'faithfulEnemiesSlow': // The Excommunications
      return excommunicationWorth(effect.percent ?? 0, ctx);
    // The Court of Rudolf II and The Inward Roads: one for each town they reach.
    case 'techStartsSymposium':
    case 'capitalSharesBuildings':
      return ruleShareWorth(rule, ctx) * scopedTownShare(effect.scope, ctx);
    case 'partnerTechScience': // The Foreign Correspondents
      return partnerScienceWorth(effect.percent ?? 0, ctx);
    case 'alliancesPayTwice': // The Grand Alliance
      return grandAllianceWorth(ctx);
    default:
      return unreadRule(rule, ctx);
  }
}

/**
 * **What this seat makes a turn, in points**: the six yields of its books at its
 * own prices. A context priced for one town reads that town's share.
 */
function realmWorth(ctx: ValueContext): number {
  const books = booksOf(ctx.state, ctx.state, ctx.playerId);
  const bag: YieldBag = {};
  for (const voice of VOICES) bag[voice] = Math.max(0, books[voice]);
  return valueOfYields(bag, ctx) * oneTownShare(ctx);
}

/**
 * **A rule the bot has no exact price for, as a share of what the empire makes**
 * (`score.ruleShare`; `docs/flags.md`, "Bots price the new cards", 2026-12-27).
 *
 * These rules used to read the stand-in `score.unknownEffect`, two points on
 * every board. A late empire makes thousands of points a turn, so the bots gave
 * them no weight in any choice. A share grows with the empire, as the other
 * cards in the hand do. A rule the table does not name reads `other`. The
 * stand-in stays as the floor, so a rule is never priced at nothing.
 */
function ruleShareWorth(rule: RuleShareId, ctx: ValueContext): number {
  const table = ctx.ai.score.ruleShare;
  return Math.max(ctx.ai.score.unknownEffect, (table[rule] ?? table.other) * realmWorth(ctx));
}

/**
 * **The Excommunications**: the production that enemy towns lose while they
 * follow the seat's religion. It needs both a war and a following town, so each
 * rival counts by the war there is, or by how near either side stands to
 * declaring one (`declarationLean`), and each of its towns by the part of the
 * plan's turns on which it is likely to follow (`followShare`). A hammer that one
 * of several rivals loses helps the seat only against that rival, so the sum is
 * shared by the number of rivals.
 */
function excommunicationWorth(percent: number, ctx: ValueContext): number {
  const { state, playerId } = ctx;
  const player = playerById(state, playerId);
  const faiths = heldReligions(state, playerId);
  if (player === undefined || faiths.length === 0) return 0;
  const rivals = realPlayers(state).filter((rival) => rival.id !== playerId && !rival.eliminated);
  let lost = 0;
  for (const rival of rivals) {
    const war = atWar(state, playerId, rival.id)
      ? 1
      : Math.max(declarationLean(state, rival, player), declarationLean(state, player, rival));
    if (war <= 0) continue;
    for (const city of citiesOf(state, rival.id)) {
      let share = 0;
      for (const faith of faiths) share += followShare(state, ctx, city, faith.id);
      if (share <= 0) continue;
      const made = foldCity(state, city, [], null, readCity(state, city)).production;
      lost += war * Math.min(1, share) * made;
    }
  }
  return (lost * Math.abs(percent) * voiceWeight(ctx, 'production')) / (100 * Math.max(1, rivals.length));
}

/**
 * The part of the seat's towns a rule reaches, and at least one town of them:
 * a rule for towns with a wonder is worth something before the first wonder.
 */
function scopedTownShare(scope: CityScope | undefined, ctx: ValueContext): number {
  const towns = Math.max(1, ctx.cities);
  return Math.min(1, Math.max(1, townsAdmitting(ctx, scope)) / towns);
}

/**
 * **The forecast of a rule the books show only once the board has what it
 * reads** (The Colleganza before the first trade route), or `null` for any other
 * effect. A rule is on this list when `score.ruleShare` names it.
 */
function shareForecast(effect: CardEffect, ctx: ValueContext): number | null {
  if (effect.kind !== 'rule' && effect.kind !== 'metaRule') return null;
  return ctx.ai.score.ruleShare[effect.rule] === undefined ? null : ruleShareWorth(effect.rule, ctx);
}

// --- the readings the newly-armed shapes take (batch H2) ---------------------

/** A voice's key in the books. `food`/`production` are read, never banked. */
function rateKeyOf(voice: string): keyof EmpireRates {
  return `${voice}PerTurn` as keyof EmpireRates;
}

/**
 * **What a `RateSource` reads on this board**. The evaluator uses the same
 * books and meters for `pays` rates. The two
 * meters read **positive part only**, which is that function's own rule: "per
 * point of positive happiness" is what the cards say, and a conversion that paid
 * a malus would be a card that rewards misery.
 */
function rateSourceValue(source: RateSource, ctx: ValueContext): number {
  if (source === 'renownPerTurn') return renownPerTurn(ctx.state, ctx.playerId);
  if (source === 'happiness') return Math.max(0, happinessOf(ctx.state, ctx.playerId));
  if (source === 'authority') return Math.max(0, authorityOf(ctx.state, ctx.playerId));
  return Math.max(0, ratesOf(ctx)[source] ?? 0);
}

/**
 * **What the board says about how often things happen to this empire** — one
 * sweep, remembered for the sitting, and the input behind `occasionRate`.
 *
 * Two of the five come off a sweep of the map and three off the towns, and all
 * five are *records the board already keeps* rather than forecasts: the citizens
 * standing are the growths that happened, the shelves standing are the buildings
 * that were finished. The map half is read through **this seat's own fog**
 * (`isExploredBy`) — a tempo read off ground the empire has never seen would be
 * the bot cheating at its own estimate.
 */
interface BoardTempo {
  /** Unclaimed ruins and villages on ground this seat has charted. */
  discoveries: number;
  /** Wooded hexes inside its own borders — the felling ground. */
  canopy: number;
  /** Citizens standing, less one per town: every growth that ever happened. */
  growths: number;
  /** Shelves standing across the realm. */
  buildings: number;
  /**
   * Of those, the ones put up in the recent window (`recentWindow`), read off
   * each town's age stamps (`City.buildingTurns`). Bot batch BP4.
   */
  recentBuildings: number;
  /** What its citizens demand in contentment (`happinessDemand`, per town). */
  demand: number;
}

const TEMPO_MEMO = new WeakMap<ValueContext, BoardTempo>();
function boardTempo(ctx: ValueContext): BoardTempo {
  return onContext(TEMPO_MEMO, ctx, () => {
    let growths = 0;
    let buildings = 0;
    let recentBuildings = 0;
    let demand = 0;
    const span = recentWindow(ctx);
    for (const city of ctx.state.cities) {
      if (city.ownerId !== ctx.playerId) continue;
      growths += Math.max(0, city.population - 1);
      buildings += city.buildings.length;
      recentBuildings += stampedSince(city, city.buildings, span, ctx.state.turn);
      demand += happinessDemand(city.population);
    }
    const owner = tileOwnerField(ctx.state);
    const tiles = ctx.state.map.tiles;
    let discoveries = 0;
    let canopy = 0;
    for (let index = 0; index < tiles.length; index++) {
      const tile = tiles[index]!;
      if (tile.feature !== undefined && owner.at(index) === ctx.playerId) canopy += 1;
      if (tile.discovery === undefined) continue;
      if (!isExploredBy(ctx.state, ctx.playerId, tile.col, tile.row)) continue;
      discoveries += 1;
    }
    return { discoveries, canopy, growths, buildings, recentBuildings, demand };
  });
}

/**
 * **The turns back a recent pace is read over** (bot batch BP4):
 * `score.recentTurns`, and never more than the turns played.
 */
function recentWindow(ctx: ValueContext): number {
  return Math.max(1, Math.min(Math.floor(ctx.ai.score.recentTurns), ctx.state.turn));
}

/**
 * How many of these buildings of a town went up in the last `span` turns, by
 * the town's age stamps (`City.buildingTurns`), in its present owner's hands.
 *
 * Only a stamp after the founding turn counts, because a building a town is
 * founded with is a gift of the founding and not a building finished. Only a
 * stamp after the town's last capture counts (`City.capturedOn`), because a
 * town keeps its stamps when it is taken, and what its old owner built is not
 * this seat's pace. A building with no stamp is not counted.
 */
function stampedSince(city: City, ids: readonly BuildingId[], span: number, turn: number): number {
  const stamps = city.buildingTurns;
  if (stamps === undefined) return 0;
  const after = Math.max(city.foundedTurn, city.capturedOn ?? city.foundedTurn);
  let count = 0;
  for (const id of ids) {
    const at = stamps[id];
    if (at !== undefined && at > after && turn - at < span) count += 1;
  }
  return count;
}

/**
 * **Buildings this seat finishes a turn** (bot batch BP4): the pace over the
 * whole game, or over the recent window when that runs higher. An empire raises
 * more buildings as it grows, so its whole-game pace reads low late. Measured on
 * the six-seat game, seeds 999 and 42, at turn 100: 1.35 to 2.7 buildings a
 * turn real, 0.3 to 1.2 read over the whole game.
 */
function buildingPace(ctx: ValueContext): number {
  const tempo = boardTempo(ctx);
  return Math.max(tempo.buildings / Math.max(1, ctx.state.turn), tempo.recentBuildings / recentWindow(ctx));
}

/**
 * Pieces of the wild this seat kills a turn: its own record over the turns
 * played (`Player.enemiesKilled` less `unitsKilled`), as the other riders read
 * a record, and never below the forecast table's `barbarianKill` over the
 * horizon, the figure every seat read before batch BP4. See `recordPace`.
 */
function wildKillRate(ctx: ValueContext): number {
  return recordPace('barbarianKill', ctx);
}

/**
 * **A seat's own record of an occasion, a turn** (bot batch BP4): the record
 * over the turns played, and never below the forecast table's figure for the
 * occasion over the horizon. A record over the whole game reads low late, when
 * the empire and its army are bigger than their average, so this reading takes
 * no smoothing toward the table: measured on the six-seat game, the smoothed
 * record read the wild's kills at 0.24 a turn against 0.40 real, and the plain
 * record at 0.29. The table's figure is the floor for a young seat.
 */
function recordPace(occasion: TallyOccasion, ctx: ValueContext): number {
  const record = occasionRecord(occasion, ctx) ?? 0;
  const floor =
    forecastRate(ctx.ai.score.tallyForecast[occasion], ctx);
  return Math.max(Math.max(0, record) / Math.max(1, ctx.state.turn), floor);
}

/**
 * **The share of this seat's combat pieces that a rider's unit filter admits**
 * (bot batch BP4): a kill, a pillage or a death that names the piece that did it
 * (`CardWindfallRiderEffect.class`) fires only for that piece, so the rate is
 * narrowed to the share of the army that could be it. Letters of Marque pays for
 * a kill by a ship, and a seat with no warship reads nothing. Read off the board
 * as it stands. Remembered for the context, by the filter.
 */
const CLASS_SHARE_MEMO = new WeakMap<ValueContext, Map<UnitFilter, number>>();
function classShare(filter: UnitFilter, ctx: ValueContext): number {
  const held = onContext(CLASS_SHARE_MEMO, ctx, () => new Map<UnitFilter, number>());
  const found = held.get(filter);
  if (found !== undefined) return found;
  let pieces = 0;
  let admitted = 0;
  for (const unit of ctx.state.units) {
    if (unit.ownerId !== ctx.playerId || !isCombatant(unitDef(unit.type))) continue;
    pieces += 1;
    if (unitMatches(unit.type, filter)) admitted += 1;
  }
  const share = pieces === 0 ? 0 : admitted / pieces;
  held.set(filter, share);
  return share;
}

/**
 * **How often an occasion comes round for this empire, per turn** — the register
 * batch H2 adds, and the denominator every `windfallRider` is priced over.
 *
 * The brief allowed either "count the recent turns" or "estimate from the
 * board", and this is **the board's own record wherever the board keeps one**:
 * the technologies held over the turns played, the citizens standing, the
 * shelves raised, the hexes bought. Those are exact histories rather than
 * guesses, and they cost one sweep between them (`boardTempo`).
 *
 * Where the board keeps no record, the reading is a **stock over the horizon** —
 * the ruins it has charted, the wooded hexes inside its borders, the camps it
 * has sighted, all read as "these get answered over a planning horizon". That is
 * crude and is written down as crude; it is not a forecast dressed as a fact.
 *
 * A rite is a town's verb this bot now says, so its reading is the tempo the
 * rules allow: a town keeps one for its blessing's length (batch H12).
 *
 * **The war moments read the seat's war plans and its fighting** (bot batch
 * BP4, `docs/flags.md` (ooooooo) B2). They used to read `ValueContext.threat`,
 * which counts enemy pieces near this seat's towns: a reading of danger, and not
 * of how often this seat kills or takes a town. A kill is now a kill of the wild
 * at the seat's own record, plus its kill pace at war times its intent
 * (`warIntent`); a capture, and the unrest and razing that follow one, is its
 * town pace at war times its intent; a declaration and a peace are about one war
 * over the horizon at full intent. A death is the seat's own record, or its
 * recent losses to rivals when they run higher. A raid is the seat's own record
 * of hexes pillaged, because this bot gives no pillage order and a rider on a
 * raid is a price for a habit the seat does not have. Measured on the six-seat
 * game with two decks a seat, seeds 999 and 42, each tenth turn from 30 to 120
 * against the next 20 turns: kills read 0.41 a turn against 0.46 real (0.10
 * before), 0.80 against 0.72 for a seat at war; deaths 0.17 against 0.27 (0.05
 * before).
 *
 * **A building finished** reads the recent window as well as the whole game
 * (`buildingPace`), since batch BP4: 0.55 a turn against 0.85 real, and 0.23
 * before, on the same samples.
 *
 * Since Devotion batch DV9 the rite's moment is read off the seasons the seat's
 * towns keep now rather than off the rules' ceiling, because the bots say few
 * rites and a rider priced at every town's full tempo was a price for a habit
 * the seat does not have (`seasonRate`).
 */
function occasionRate(occasion: WindfallOccasion, ctx: ValueContext): number {
  const horizon = planTurns(ctx);
  const turns = Math.max(1, ctx.state.turn);
  const player = ctx.state.players[ctx.playerId];
  const tempo = boardTempo(ctx);
  switch (occasion) {
    case 'growth':
      return tempo.growths / turns;
    case 'ageEntered':
      return ctx.age >= LAST_TECH_AGE ? 0 : Math.max(1, ctx.age - 1) / Math.max(horizon, turns);
    case 'buildingCompletion':
      return buildingPace(ctx);
    case 'unitCompletion':
      // The riders pay for every unit gained, a conscript included, which is
      // what `Player.unitsGained` counts (batch BP2).
      return unitsGainedMatching(ctx) / turns;
    case 'completion':
      return buildingPace(ctx) + unitsGainedMatching(ctx) / turns;
    case 'found':
      // Towns standing over turns played. It over-counts a captured town and
      // under-counts an empire that has lost one; the settled record of what
      // this seat's founding tempo has been is the honest middle.
      return ctx.cities / turns;
    case 'tech':
      return (player?.techsResearched.length ?? 0) / turns;
    case 'tilePurchase':
      // The seat's record, smoothed with the table's default, so a seat that has
      // yet to buy a hex still reads a little (batch DT19b, The Laurion Leases).
      return occasionForecastRate('hexClaimed', ctx);
    case 'discovery':
      return tempo.discoveries / horizon;
    case 'chop':
      return tempo.canopy / horizon;
    case 'camp':
      return ctx.sighted.camps / horizon;
    case 'kill':
      // The wild at the seat's own record, and rivals at its kill pace at war
      // times its intent (bot batch BP4). See `warIntent`.
      return wildKillRate(ctx) + warIntent(ctx) * killsAtWar(ctx);
    case 'death':
      // The seat's own record of pieces lost, or its losses to rivals in the
      // recent window when they run higher (bot batch BP4).
      return Math.max(recordPace('unitLost', ctx), ctx.warOutlook.losses);
    case 'capture':
      return warIntent(ctx) * townsAtWar(ctx);
    case 'pillage':
    case 'pillageTrader':
      // The seat's own record of hexes pillaged (bot batch BP4). This bot gives
      // no pillage order, so the record is what it really does.
      return occasionForecastRate('hexPillaged', ctx);
    case 'declareWar':
      // About one war over the horizon at full intent (bot batch BP4).
      return warIntent(ctx) / horizon;
    case 'purchase': {
      // What the purse turns over, against the cheapest thing it is saving for.
      const cheapest = cheapestWantPrice(ctx);
      if (cheapest === null) return 0;
      return Math.max(0, ratesOf(ctx).goldPerTurn ?? 0) / cheapest;
    }
    case 'periodic': {
      // Exactly the clocks this empire has slotted, summed as frequencies.
      let rate = 0;
      for (const held of slottedOrderEffects(ctx)) {
        if (held.kind !== 'periodic') continue;
        rate += 1 / periodicPeriodOf(held, 0);
      }
      return rate;
    }
    case 'improvementBuilt':
      // The Flood Festival's burned country (batch S). A rider here names one
      // improvement, and the bot has no tempo for laying a particular one, so
      // it is priced at a modest one a town over the horizon rather than
      // guessed per improvement.
      return ctx.cities / horizon;
    case 'rite':
      // **A season started** (Devotion batch DV4's season rule; priced in
      // batch DV9). The moment is paid only for a rite with no `atOnce`, so
      // the rate is the seasons this seat's towns keep now over a season's
      // length, never below the table's `riteStarted` forecast. A realm that
      // knows no season starts none. See `seasonRate`.
      return seasonRate(ctx);
    case 'townConverted':
      // **A town turning to this seat's religion** (Devotion batch DV6,
      // feature F; priced in batch DV9), read from the seat's followers
      // abroad: the towns its faith has turned over the faith's own life,
      // smoothed toward the table's forecast. A seat paid by no religion is
      // paid nothing. See `conversionRate`.
      return conversionRate(ctx);
    case 'greatPersonAct':
      // **A great person is called and spent once in a long while**, and there
      // is no honest per-turn figure for it without this bot predicting its own
      // renown — which is exactly the thing `beadPerOccasion`'s arm refuses to
      // do one table down. So the tempo is the seat's own **exchange rate for a
      // one-off** (`score.lumpTurns`, the rate that already turns a great
      // person's purse into a per-turn figure), read as one act a span: rare,
      // and rare in the same currency every other lump in this file is rare in.
      //
      // A row that names a family divides this by the roster — see
      // `scoreWindfallRider`, which is where the narrowing belongs because it is
      // the only reader holding the row.
      return 1 / incomeTurns(ctx);
    case 'rankEarned':
      // **Ranks earned over turns played** (Dominion batch D1): the seat's own
      // record (`Player.ranksEarned`), read the way `unitCompletion` reads the
      // units it has built. A seat whose units have earned no rank yet is paid
      // nothing for one, which is `tilePurchase`'s reading of a habit not yet
      // started.
      return (player?.ranksEarned ?? 0) / turns;
    case 'pacified':
      // **A town leaves unrest about as often as one is taken** (Dominion batch
      // D4): almost every town in unrest is a capture, so the rate is the
      // capture's own reading.
      return warIntent(ctx) * townsAtWar(ctx);
    case 'raze':
      // Dominion batch D5. Razing a captured town is war's business, so it is
      // read at the capture's rate.
      return warIntent(ctx) * townsAtWar(ctx);
    case 'draftRerolled':
      return occasionForecastRate('draftRerolled', ctx);
    case 'greatPersonGained':
      // Dominion batch D5. A great person is gained about as rarely as one is
      // spent, so this is `greatPersonAct`'s reading.
      return 1 / incomeTurns(ctx);
    case 'peace':
      // Dominion batch D6. A war ends about as often as one is fought, so a
      // peace is read at the declaration's rate (bot batch BP4).
      return warIntent(ctx) / horizon;
    case 'projectHeld':
      return projectHeldRate(ctx);
    case 'questCompleted': {
      // **Quests finished over turns played**, and the quests open to the seat
      // now, each read as one finished over the horizon.
      const open = (ctx.state.independents ?? []).filter(
        (town) => courtOf(town, ctx.playerId)?.quest !== undefined,
      ).length;
      return Math.max((player?.questsCompleted ?? 0) / turns, open / horizon);
    }
    case 'commissionMet':
      // Dominion batch D11, The Ovation. The rate at which this seat meets
      // commissions: its own record, with a cautious default (batch D16).
      return commissionMetRate(ctx);
    case 'sizeRecord':
      // **A town passes its largest size about as often as it grows**
      // (Expansionist batch E2): a growth lost to a famine or a levy and grown
      // back is not a record, and that is rare enough that growth's own reading
      // is the honest middle.
      return tempo.growths / turns;
    case 'census':
      // **The calendar's own rate** (Expansionist batch E2): one census every
      // `rules.census.min` to `max` turns, drawn evenly, so the mean gap.
      return 2 / Math.max(2, RULES.census.min + RULES.census.max);
    case 'joinedToCapital':
      // **Nearly every town the empire founds is connected in time** (Expansionist
      // batch E2), so the founding's own reading.
      return ctx.cities / turns;
    case 'disband':
      // **A soldier retired in a town** (Dominion batch D7; the bot levy
      // batch). This bot retires a surplus soldier in one of its towns when a
      // seated card pays a citizen for it (`retireCommand`, `bot.ts`), and it
      // never disbands to feed a wonder. So the rate is what that arm would
      // retire: the soldiers standing over what the seat wants, spread over
      // the horizon, and the share of levied soldiers it expects to send home
      // once the need that raised them has passed. `scoreWindfallRider` gives
      // this rate only to a grant of citizens.
      return retireRate(ctx);
    case 'cardDrafted': {
      // **A card enters the collection about as often as this seat drafts**
      // (Commerce batch T7; priced in batch T9). The Court Painter and The
      // Accessions Register ride it (Magisterial batches MG2 and MG5). The rate is
      // the seat's pace of drafting: the culture it makes a turn over the
      // price of its next draft. A draft ends in a pick unless the seat
      // passes, and this bot seldom passes, so the whole pace is used. A
      // charter pick and a free draft also fire the moment, and they are left
      // out, so the rate reads low rather than high. The price is the seat's
      // own, discounts included (Magisterial batch MG5, `draftCostFor`).
      const culture = Math.max(0, ratesOf(ctx).culturePerTurn ?? 0);
      return culture / Math.max(1, afterNextDraftCost(ctx));
    }
    case 'hexClaimed': {
      // A town's first ring gives a board estimate of founding claims. Bought tiles have their own record.
      let founded = 0;
      for (const city of citiesOf(ctx.state, ctx.playerId)) {
        if (city.captured) continue;
        const centre = getTileAt(ctx.state.map, city.col, city.row);
        if (centre) founded += tileNeighbors(ctx.state.map, centre).filter(tile =>
          ctx.state.tileOwner[tileIndex(ctx.state.map, tile.col, tile.row)] === city.id).length;
      }
      return occasionForecastRate('hexClaimed', ctx) + founded / turns;
    }
    case 'postEstablished':
      // **A trading post established** (Commerce batch T3, The Fondaci; priced
      // in batch T9), forecast from the posts the seat's routes have opened
      // and its own record. See `postEstablishedRate`.
      return postEstablishedRate(ctx);
    case 'governmentAdopted':
      // **A government adopted** (Magisterial batch MG7, feature G; The Sed
      // Festival; priced in batch MG17) at the ladder's pace: the government
      // tiers the seat's drafts reach over the horizon, and an offer already
      // banked. See `adoptionRate`.
      return adoptionRate(ctx);
    case 'greatPersonSpent':
      // **A great person spent** (Magisterial batch MG8; The Last Commission
      // and Sacred Patronage; priced in batch MG17) at the seat's own pace:
      // the people it gains, and the people standing now. See
      // `greatPersonSpentRate`.
      return greatPersonSpentRate(ctx);
    case 'citizenSpent':
    case 'levy':
      // **A levy** (batch R1, The Terraces of Moray) at the levy rate this
      // seat expects (`levyOutlook`), the rate its levy cards are priced at.
      return levyOutlook(ctx).rate;
    case 'missionOpened': {
      // A mission opens for each charge the seat's preachers still hold, over
      // the horizon.
      const charges = ctx.state.units.reduce((sum, unit) => {
        const row = unitDef(unit.type);
        return unit.ownerId === ctx.playerId && (row.proclaims || row.prophesies) ? sum + (unit.chargesLeft ?? 0) : sum;
      }, 0);
      return charges / planTurns(ctx);
    }
    case 'riteCompleted':
      // A rite that a town keeps completes once in its ten turns, so the rate is
      // the one it is started at.
      return seasonRate(ctx);
    case 'faithSpent':
      // **Faith spent** (batch R1, The Pilgrim Staff). Faith is spent in many
      // small lumps, so the moment is read as one a turn, and its measure as
      // the faith a turn brings in (`occasionMeasureForecast`): over a long
      // game a seat spends about what it makes.
      return 1;
    default:
      return unreadOccasion(occasion);
  }
}

/**
 * **The culture the draft after the next one costs this seat**, discounts
 * included (Magisterial batch MG5, The Open Door): `draftCostFor` in the
 * seat's tier with one more pick. The two draft moments read their pace off it. A seat
 * the board does not hold reads the ladder's second rung.
 */
function afterNextDraftCost(ctx: ValueContext): number {
  const player = ctx.state.players[ctx.playerId];
  if (player === undefined) return draftCost(0, 1);
  return draftCostFor(ctx.state, player, player.statecraft.tier, player.statecraft.tierPicks + 1);
}

/**
 * The `default` branch of the occasion register. `occasion` is typed `never`, so
 * a member added to `WindfallOccasion` stops this compiling — `unreadEffect`'s
 * idiom one table down, and for its reason: a rider on an occasion nobody
 * priced is a card the bot cannot see.
 */
function unreadOccasion(_occasion: never): number {
  return 0;
}

/** The cheapest thing the gold book is saving for, or `null` for an empty book. */
function cheapestWantPrice(ctx: ValueContext): number | null {
  let cheapest: number | null = null;
  for (const want of ctx.wants.gold) {
    if (want.price <= 0) continue;
    if (cheapest === null || want.price < cheapest) cheapest = want.price;
  }
  return cheapest;
}

/**
 * **A rider on an occasion, priced as the occasion's own frequency times what
 * the rider grants** — the 43-row family the audit named first, and the reason
 * batch H2 is not merely an exhaustiveness check.
 *
 * Three multiplications, each of them a reading rather than a guess: how often
 * the occasion comes round (`occasionRate`, off the board's own record and,
 * for the war moments, off the seat's war plans), what one firing hands over
 * (`windfallGrantWorth`), and the row's own multipliers (`perAge`,
 * `perSlottedOrder`), which are the evaluator's own and are read off the board
 * exactly as `windfallPayout` reads them.
 *
 * **Each firing is priced at its full value** (bot batch BP4, `docs/flags.md`
 * (ooooooo) B2). A rider that fires r times a turn and pays L each time pays
 * r × L a turn, which is already a rate, as a periodic boon is priced
 * (`periodicWorth`). Until BP4 the grant also went through the lump exchange
 * (`explainLump`, ÷ `score.lumpTurns`), so every rider was priced at a
 * twentieth of what it pays: the audit measured a median of 1/55 of the real
 * pay over ten riders. A stand-in in the grant (a heal, a pressure lump the bot
 * cannot price) keeps its figure for each firing, because it prices nothing.
 *
 * **The `percent` half is the one thing here that is not read**: it scales *the
 * occasion's own payout*, and what a chop or a camp pays is composed inside
 * `windfallPayout` from rules this file does not carry. It meets the stand-in,
 * scaled by the share, so The Woodwrights' doubled chop still sorts above a
 * fifty-percent one.
 *
 * **The narrowings the rate reads** (bot batch BP4), because a price twenty
 * times larger makes each one matter:
 *
 *   · `vsBarbarians` reads the wild's half of the kill rate alone;
 *   · `class` reads the share of the seat's combat pieces the filter admits
 *     for a kill, a raid or a death (`classShare`), and the units gained that
 *     match it for a unit finished;
 *   · `oncePerTurn` and `oncePerTurns` cap the rate at one firing in that many
 *     turns, as the card's own stamp caps it.
 *
 * Two narrowing flags are deliberately **not** discounted for:
 * `capturedWonder` narrows a capture whose rate is already small, and
 * `atPopulation` fires once in the life of every town, which the growth rate
 * over-counts and the horizon discounts back.
 */
function scoreWindfallRider(
  effect: Extract<CardEffect, { kind: 'windfallRider' }>,
  ctx: ValueContext,
  captureAmplifier = false,
): number {
  // **A soldier is retired only for a citizen** (the bot levy batch). The
  // retire arm (`retireCommand`, `bot.ts`) fires only when a seated card pays
  // one, so a disband rider that pays anything else (The Legions' Labour's
  // hammers toward a wonder) rides a moment this bot never makes.
  if (effect.occasion === 'disband' && (effect.grant?.citizens ?? 0) <= 0) return 0;
  // **A hex bought, read hex by hex** (Commerce batch T9, Land Speculation): a
  // rider with a tile test or a grant scaled by the price is priced off the
  // hexes this seat would buy. See `tilePurchaseFiringWorth`.
  if (
    effect.occasion === 'tilePurchase' &&
    (effect.on !== undefined || effect.grant?.fromOccasion !== undefined)
  ) {
    const rate = capRate(effect, occasionRate('tilePurchase', ctx));
    return rate <= 0 ? 0 : rate * tilePurchaseFiringWorth(effect, ctx);
  }
  if (effect.occasion === 'purchase' && effect.anyBuilding && effect.grant?.fromOccasion === 'faith') {
    // Estimate the share of the faith budget that can go toward buildings.
    // Rites and units can compete for that same income.
    let buildingDemand = 0;
    let demand = 0;
    for (const want of ctx.wants.faith) {
      if (want.holding || want.price <= 0) continue;
      demand += want.price;
      if (want.buy?.item.kind === 'building') buildingDemand += want.price;
    }
    if (demand === 0 || buildingDemand === 0 || effect.grant.yield === undefined) return 0;
    const spending = Math.max(0, ratesOf(ctx).faithPerTurn ?? 0) * buildingDemand / demand;
    return spending * (effect.grant.amount ?? 0) * voiceWeight(ctx, effect.grant.yield as Voice);
  }
  let rate = finishedRowRate(effect, ctx) ?? riderOccasionRate(effect, ctx);
  // **A family is one of five**, and unlike the flags above it really does
  // narrow a rate the forecast gives whole: a great person is called and spent
  // whatever family they belong to, so a rider written on the artists fires on a
  // fifth of those moments. Read off the roster rather than as a constant, so a
  // sixth family the day a great admiral lands moves the discount with it.
  if (effect.family !== undefined) rate /= Math.max(1, FAMILIES.length);
  if (effect.occasion === 'projectHeld' && effect.project !== undefined) rate = projectHeldRate(ctx, effect.project);
  // **A rite in a town of a kind** (Devotion batch DV9, The Psalter's devout
  // towns): the seasons are the realm's, and the rider pays on the share of
  // them started in a town its `inTown` admits. Unit completions use the
  // same city share, so a city-only copy is not priced as an empire-wide one.
  if (effect.occasion === 'rite' || effect.occasion === 'riteCompleted' || effect.occasion === 'unitCompletion') {
    rate *= riteTownShare(ctx, effect.inTown);
  }
  // **A work laid by a great person** (Magisterial batch MG9, The Landmark
  // Bounds; priced in batch MG17): a rider whose tile test is a great-person
  // work fires at the pace this seat lays works, not at a worker's pace. See
  // `personRate` and `workLaidShare`.
  if (effect.occasion === 'improvementBuilt' && effect.on?.test === 'greatWork') {
    rate = personRate(ctx) * workLaidShare(ctx);
  }
  // **Only while a town raises the Opus** (Magisterial batch MG8, The Last
  // Commission's `whileRaisingOpus`; priced in batch MG17): the share of the
  // horizon the seat raises it. See `opusRaisingShare`.
  if (effect.whileRaisingOpus === true) rate *= opusRaisingShare(ctx);
  if (effect.whileFundingGreatWork === true) rate *= workFundingShare(ctx);
  // **Only a hand the seat paid for** (Magisterial batch MG10, The Second
  // Sitting's `paidHand`) narrows nothing here: a card's rate is already
  // read off the hands the seat buys with culture, and a free hand is not
  // among them.
  rate = capRate(effect, rate);
  if (rate <= 0) return 0;
  let each = 0;
  if (effect.percent !== undefined) {
    each += (effect.percent / 100) * ctx.ai.score.unknownEffect * ctx.ai.score.nominalCount;
  }
  if (effect.grant !== undefined) {
    each += firingPoints(windfallGrantWorth(effect.grant, ctx, effect.occasion, effect.inTown, captureAmplifier));
  }
  if (each === 0) return 0;
  if (effect.perAge === true) each *= Math.max(1, ctx.age);
  if (effect.perSlottedOrder === true) each *= slottedOrderCount(ctx);
  // The full value of one firing times how often it fires: a rate, with no
  // lump exchange (bot batch BP4).
  return each * rate;
}

/**
 * **The rate of a rider's moment, narrowed by who did it** (bot batch BP4).
 * `occasionRate` is the rate for the whole seat; a rider that asks for a kill
 * of the wild (`vsBarbarians`), or for a moment made by one kind of piece
 * (`class`), fires on part of it. See `scoreWindfallRider`.
 */
function riderOccasionRate(
  effect: Extract<CardEffect, { kind: 'windfallRider' }>,
  ctx: ValueContext,
): number {
  const occasion = effect.occasion;
  // The Devshirme: the share of the other empires' towns that are large enough.
  if (effect.populationAtLeast !== undefined) {
    const floor = effect.populationAtLeast;
    const others = realPlayers(ctx.state).filter((seat) => seat.id !== ctx.playerId);
    const towns = others.flatMap((seat) => citiesOf(ctx.state, seat.id));
    return (occasionRate(occasion, ctx) * towns.filter((town) => town.population >= floor).length) / Math.max(1, towns.length);
  }
  if (occasion === 'death' && effect.rank !== undefined) {
    const rank = effect.rank;
    const army = ctx.state.units.filter(unit => unit.ownerId === ctx.playerId && isCombatant(unitDef(unit.type)));
    const eligible = army.filter(unit => holdsRank(unit, rank) && (!effect.class || unitMatches(unit.type, effect.class)));
    return occasionRate(occasion, ctx) * eligible.length / Math.max(1, army.length);
  }
  if (effect.vsFewerTechs === true) {
    if (occasion !== 'kill' || effect.vsBarbarians === true) return 0;
    return occasionRate(occasion, ctx) * vsFewerTechsShare(ctx) *
      (effect.class === undefined ? 1 : classShare(effect.class, ctx));
  }
  // The Condottieri: only the kills of the units this seat bought.
  if (effect.bought === true) return occasionRate(occasion, ctx) * ctx.ai.score.commerce.boughtUnitShare;
  if (occasion === 'kill' && effect.vsBarbarians === true) {
    const wild = wildKillRate(ctx);
    return effect.class === undefined ? wild : wild * classShare(effect.class, ctx);
  }
  if (effect.class !== undefined) {
    if (occasion === 'unitCompletion' || occasion === 'completion') {
      // A building finished names no piece, so only the units gained count.
      return unitsGainedMatching(ctx, effect.class) / Math.max(1, ctx.state.turn);
    }
    if (occasion === 'kill' || occasion === 'pillage' || occasion === 'death') {
      return occasionRate(occasion, ctx) * classShare(effect.class, ctx);
    }
  }
  return occasionRate(occasion, ctx);
}

/**
 * A rider's rate, never above the card's own limit: one firing a turn under
 * `oncePerTurn` (Field Academies), one in that many turns under `oncePerTurns`
 * (The New Code). Bot batch BP4.
 */
function capRate(effect: Extract<CardEffect, { kind: 'windfallRider' }>, rate: number): number {
  let capped = rate;
  if (effect.oncePerTurn === true) capped = Math.min(capped, 1);
  if (effect.oncePerTurns !== undefined && effect.oncePerTurns > 0) {
    capped = Math.min(capped, 1 / effect.oncePerTurns);
  }
  return capped;
}

/**
 * **How often a completion rider's own rows are finished, per turn**, or `null` for a
 * rider on no such row (batch DT19b).
 *
 * `occasionRate` counts every building and unit this seat has finished, so The Escorial
 * read every Granary as a wonder. A rider asking for a wonder fires at this seat's pace
 * of finishing wonders (`occasionForecastRate`). A rider naming a row, a shelf or the
 * great houses fires at the pace those rows have stood, or, for a seat that has yet to
 * raise one, at the pace its towns could raise those open now, over the horizon. That is
 * `occasionRate`'s reading of a stock with no record.
 *
 * What a town rebuilds or loses moves the record a little either way, as the board's
 * other records do. A `first` rider is not narrowed further, because a standing row
 * was the first of its kind in its town. Since bot batch BP4 the rows put up in the
 * recent window count too, when their pace runs higher (`buildingPace`'s reason).
 */
const FINISHED_ROW_MEMO = new WeakMap<
  ValueContext,
  Map<Extract<CardEffect, { kind: 'windfallRider' }>, number>
>();
function finishedRowRate(
  effect: Extract<CardEffect, { kind: 'windfallRider' }>,
  ctx: ValueContext,
): number | null {
  if (effect.occasion !== 'completion' && effect.occasion !== 'buildingCompletion') return null;
  if (effect.wonder === true) return occasionForecastRate('wonderCompleted', ctx);
  const test: RiderBuildingTest = {};
  if (effect.building !== undefined) test.building = effect.building;
  if (effect.buildingCategory !== undefined) test.buildingCategory = effect.buildingCategory;
  if (effect.empireBuilding !== undefined) test.empireBuilding = effect.empireBuilding;
  const tests = effect.anyOf ?? [test];
  // A rider on every kind of building (The Pythagorean Brotherhood) is still read by
  // its kinds: a kind pays once.
  if (effect.anyOf === undefined && effect.oncePerBuildingKind !== true && Object.keys(test).length === 0) return null;
  const memo = onContext(FINISHED_ROW_MEMO, ctx, () => new Map());
  const held = memo.get(effect);
  if (held !== undefined) return held;
  const passes = (id: BuildingId): boolean => tests.some((one) => buildingPassesTest(id, one));
  if (effect.oncePerBuildingKind) {
    const already = new Set(ctx.state.firsts.filter(first => first.kind === 'buildingKind' && first.playerId === ctx.playerId).map(first => first.key));
    const remaining = openRows(ctx).filter(row => passes(row.id) && !already.has(row.id));
    const rate = remaining.length / planTurns(ctx);
    memo.set(effect, rate);
    return rate;
  }
  const span = recentWindow(ctx);
  let standing = 0;
  let recent = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    const passing = city.buildings.filter(passes);
    standing += passing.length;
    recent += stampedSince(city, passing, span, ctx.state.turn);
  }
  let open = 0;
  for (const { id, towns } of openRows(ctx)) if (passes(id)) open += towns.length;
  // The recent window as well as the whole game (bot batch BP4), as
  // `buildingPace` reads every building.
  const rate = Math.max(
    standing / Math.max(1, ctx.state.turn),
    recent / span,
    open / planTurns(ctx),
  );
  memo.set(effect, rate);
  return rate;
}

/** Orders this empire has in a chair — `perSlottedOrder`'s own multiplier. */
function slottedOrderCount(ctx: ValueContext): number {
  const sc = statecraftOf(ctx.state, ctx.playerId);
  if (sc === undefined) return 0;
  let held = 0;
  for (const slot of sc.slots) {
    if (slot !== null) held += 1;
  }
  return held;
}

/**
 * How many towns a grant to every town reaches (Dominion batch D5): every town,
 * or the towns a scope admits.
 */
function everyTownCount(ctx: ValueContext, toEveryTown: true | CityScope): number {
  return toEveryTown === true ? ctx.cities : townsAdmitting(ctx, toEveryTown);
}

/**
 * What a grant's count finds today (`WindfallGrantSpec.perCount`, Dominion
 * batch D5), through the simulation's own `countOf`, so the bot and the rules
 * count alike.
 */
function grantCountNow(ctx: ValueContext, spec: GrantCount): number {
  const found = countOf(ctx.state, ctx.playerId, '' as CardId, {
    kind: 'pays',
    where: 'empire',
    basis: 'count',
    to: 'authority',
    amount: 0,
    count: spec.count,
    ...(spec.building !== undefined ? { building: spec.building } : {}),
    ...(spec.family !== undefined ? { family: spec.family } : {}),
    // Magisterial batch MG14: the hexes a `tilesInBorders` count asks about.
    ...(spec.tile !== undefined ? { tile: spec.tile } : {}),
  });
  const step = spec.per === undefined || spec.per <= 0 ? 1 : spec.per;
  return Math.floor(found / step);
}

/**
 * **What drafting an Order hands over, once** (`OrderDef.onDraft`, Dominion
 * batch D5): The Sword of State's unit and The Cleruchy's settler. Read as the
 * gifted piece `windfallGrantWorth` reads, because a draft is a moment and the
 * card does nothing seated. Zero for a card with no such field.
 *
 * A great person (Magisterial batch MG6, The Wandering Muse), a windfall and
 * a foreign card (batch MG14, The Grand Retrospective and The Cabinet of
 * Curiosities) are priced since batch MG17. See `magisterialDraftGrantWorth`.
 *
 * **Bot pass 3, batch BP7** (`docs/flags.md` (ooooooo) B10):
 *
 *   · **a unit is the hammers it would cost** (`unitProductionCost`), as a lump,
 *     in place of a twentieth of a soldier's worth. A trader is the route it
 *     would run (`draftedUnitWorth`);
 *   · **a payment of yields is worth what it buys** (`explainLump`, `gifts.ts`,
 *     the user's ruling of 2026-12-28), and any other payment takes the same
 *     exchange as every other gift (`incomeTurns`). BP7 spread a Boon over all
 *     the turns the game had left, which read a gift made now as if it were paid
 *     out a little each turn.
 *
 * A card drawn from another deck (The Cabinet of Curiosities) is held, so it is
 * a rate already and is not spread.
 */
export function onDraftWorth(id: CardId, ctx: ValueContext): number {
  if (!isOrderId(id)) return 0;
  const grants = orderDef(id).onDraft ?? [];
  if (grants.length === 0) return 0;
  let once = 0;
  let rate = 0;
  for (const grant of grants) {
    switch (grant.grant) {
      case 'unit': {
        const towns = grant.toEveryTown === undefined
          ? [capitalCityOf(ctx.state, ctx.playerId)]
          : citiesOf(ctx.state, ctx.playerId).filter((town) => cityScopeAdmits(ctx.state, town, grant.toEveryTown, ctx.playerId));
        for (const town of towns) {
          if (town === undefined) continue;
          const piece = draftedUnitWorth(grant.unit, onDraftUnitCount(grant.count), ctx, town);
          once += piece.once;
          rate += piece.rate;
        }
        break;
      }
      case 'experience': {
        if (cardBehaviorRule(ctx.state, ctx.playerId, 'noExperience')) break;
        const top = RULES.combat.ranks.ladder.elite;
        for (const unit of ctx.state.units) {
          if (unit.ownerId !== ctx.playerId || !isCombatant(unitDef(unit.type))) continue;
          const before = experienceOf(unit);
          const gain = Math.min(grant.amount, Math.max(0, top.experience - before));
          rate += gain * top.strength / top.experience * ctx.ai.weights.military;
          const strength = Math.max(0, unitDef(unit.type).combatStrength + unitStampStrength(unit));
          for (const rank of ranksReached(before, before + gain)) {
            for (const { effect } of effectsOfKind(ctx.state, ctx.playerId, 'windfallRider')) {
              if (effect.occasion !== 'rankEarned' || (effect.rank && effect.rank !== rank) || !effect.grant) continue;
              const grant = effect.grant;
              const amount = grant.fromOccasion === 'strength' ? (grant.amount ?? 0) * strength : grant.amount;
              once += firingPoints(windfallGrantWorth({ ...grant, amount }, ctx));
            }
          }
        }
        break;
      }
      case 'freeRerolls':
        rate += paymentCost('faith', grant.amount * explainRerollCost(ctx.state, ctx.playerId, 'order', 'faith', true).total, ctx);
        break;
      case 'doctrineOffer':
        rate += doctrineOfferWorth(ctx).worth;
        break;
      case 'effects':
        rate += explainEffects(grant.effects, ctx, id).total *
          (grant.turns === undefined ? 1 : Math.min(grant.turns, planTurns(ctx)) / planTurns(ctx));
        break;
      case 'greatPerson':
      case 'windfall':
        rate += magisterialDraftGrantWorth(grant, ctx).total;
        break;
      case 'citizensInEveryTown':
        rate += explainLump({ food: citiesOf(ctx.state, ctx.playerId).length * grant.amount * growthThreshold(ctx) }, ctx).total;
        break;
      case 'tech':
        once += currentResearchWorth(ctx);
        break;
      case 'healAll':
        once += ctx.state.units.filter(unit => unit.ownerId === ctx.playerId).reduce((sum, unit) => sum + Math.max(0, unitDef(unit.type).maxHp - unit.hp), 0) * ctx.ai.weights.military;
        break;
      case 'strongestYield': {
        const rates = foldEmpireRates(ctx.state, ctx.playerId);
        const voices = ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const;
        const best = voices.reduce((held, voice) => (rates[`${voice}PerTurn`] ?? 0) > (rates[`${held}PerTurn`] ?? 0) ? voice : held);
        rate += explainLump({ [best]: grant.turns * (rates[`${best}PerTurn`] ?? 0) }, ctx).total;
        break;
      }
      case 'technologyChoice': {
        const player = playerById(ctx.state, ctx.playerId)!;
        const options = ALL_TECH_IDS.filter(tech => techDef(tech).age === grant.age && !techDef(tech).repeatCostMultiplier && !player.techsResearched.includes(tech));
        rate += explainLump({ science: Math.max(0, ...options.map(tech => foldTechCost(explainTechCost(ctx.state, player, tech)))) }, ctx).total;
        break;
      }
      case 'completeQueues': {
        const hammers = citiesOf(ctx.state, ctx.playerId)
          .reduce((sum, city) => sum + draftCompletionHammers(ctx.state, city), 0);
        rate += explainLump({ production: hammers }, ctx).total;
        break;
      }
      case 'foreignCard': {
        const player = playerById(ctx.state, ctx.playerId);
        if (player !== undefined) rate += foreignCardWorth(player, ctx);
        break;
      }
      default: {
        const unhandled: never = grant;
        void unhandled;
      }
    }
  }
  return rate + once / incomeTurns(ctx);
}

/**
 * **A unit a draft hands over** (bot batch BP7, B10), as points paid once
 * (`once`) or points a turn (`rate`). Only units the capital can place count:
 *
 *   · a **trader** runs the best route a new caravan could run today
 *     (`RouteOutlook.open`), while a route slot is free for it. A route runs
 *     until something ends it, so this is a rate. With no free slot the trader
 *     waits, and it is worth nothing now;
 *   · **any other piece** is the hammers it would cost this seat to raise
 *     (`unitProductionCost`), weighed as a lump of production. `'bestMelee'` is
 *     the best melee unit the seat can build now (`bestMeleeFor`), as the grant
 *     resolves it, and nothing when there is none.
 */
function draftedUnitWorth(
  unit: UnitTypeId | 'bestMelee' | 'bestRanged' | 'bestSiege',
  count: number,
  ctx: ValueContext,
  capital = capitalCityOf(ctx.state, ctx.playerId),
): { once: number; rate: number } {
  if (capital === undefined) return { once: 0, rate: 0 };
  const type = unit === 'bestSiege' ? bestOfClassFor(ctx.state, ctx.playerId, 'siege')
    : unit === 'bestRanged' ? bestOfClassFor(ctx.state, ctx.playerId, 'ranged')
    : unit === 'bestMelee' ? bestMeleeFor(ctx.state, ctx.playerId) : unit;
  if (type === null) return { once: 0, rate: 0 };
  const placed = countDraftUnitPlacements(ctx.state, capital, type, count);
  if (placed === 0) return { once: 0, rate: 0 };
  if (unitDef(type).foundsCity) return { once: 0, rate: placed * ctx.ai.weights.city };
  if (unitDef(type).category === 'trader') {
    const routes = ctx.routes;
    if (routes.free <= 0 || routes.open === null) return { once: 0, rate: 0 };
    return { once: 0, rate: routes.open.pay.total * Math.min(placed, routes.free) };
  }
  const hammers = unitProductionCost(ctx.state, ctx.playerId, type);
  return { once: placed * explainYields({ production: hammers }, ctx).total, rate: 0 };
}

/** Use the same placement rules as the grant, with a private unit list for repeat placements. */
function countDraftUnitPlacements(
  state: GameState,
  capital: City,
  type: UnitTypeId,
  count: number,
): number {
  if (count === 0) return 0;
  if (count === 1) return spawnTileFor(state, capital, type) === null ? 0 : 1;

  const units = [...state.units];
  const def = unitDef(type);
  for (let placed = 0; placed < count; placed++) {
    const tile = spawnTileFor({ ...state, units }, capital, type);
    if (tile === null) return placed;
    if (placed + 1 === count) break;
    units.push({
      id: state.nextEntityId + placed,
      ownerId: capital.ownerId,
      type,
      col: tile.col,
      row: tile.row,
      hp: def.maxHp,
      movesLeft: def.movement,
      hasAttacked: false,
    });
  }
  return count;
}

/**
 * **What one firing of a rider's grant is worth**, in two parts (bot batch
 * BP4): what it pays in full, once (`once`), and the stand-ins for what the bot
 * does not price (`flat`).
 *
 * `once` is the points a one-time grant is worth before any lump exchange: a
 * voice-shaped grant at the voice's price (`explainYields`), a piece at what a
 * piece is worth, a blessing for all its turns. A grant that lasts (a mark on
 * the land, a hex claimed, a town turned) is priced by its reading a turn, and
 * its `once` is that reading times `score.lumpTurns`: the bot's one exchange
 * between a stock and a flow, read the other way. A grant quoted **in turns of
 * a rate** (The Lyceum's extra turn of culture) reads the empire's own books
 * for the rate, which is `windfallPayout`'s own reading.
 *
 * `flat` holds the stand-ins (`score.unknownEffect`): a **heal** is a fraction
 * of a piece and no piece is named; **healAll** is the same sentence over an
 * army whose composition is not this appraisal's subject; a pressure lump on
 * a moment the bot does not read is the same. A stand-in prices nothing, so no
 * exchange converts it.
 *
 * A rider at a rate reads `once + flat` for each firing (`firingPoints`). One
 * firing set beside a rate, the pass in a draft, reads `once ÷ lumpTurns +
 * flat` (`firingPerTurn`), which is what every reader read before BP4.
 */
function windfallGrantWorth(
  grant: NonNullable<Extract<CardEffect, { kind: 'windfallRider' }>['grant']>,
  ctx: ValueContext,
  /**
   * The moment the grant rides, when the caller knows it. Commerce batch T9
   * reads a grant scaled by the moment's own measure (`fromOccasion`) for the
   * one moment it can forecast a measure for (`occasionMeasureForecast`).
   * Without it, or for any other moment, the row's `amount` is priced as it
   * stands, the reading every rider had before.
   */
  occasion?: WindfallOccasion,
  /**
   * The towns the rider is narrowed to (`CardWindfallRiderEffect.inTown`),
   * when the caller holds the row. Devotion batch DV9 reads it for one
   * measure: the citizens of the town a rite is started in
   * (`occasionMeasureForecast`).
   */
  inTown?: true | CityScope,
  captureAmplifier = false,
): FiringWorth {
  const lumpTurns = incomeTurns(ctx);
  let once = 0;
  let flat = 0;
  // Average over met rivals. Only the fallback science grows under a capture reward bonus.
  if (grant.experienceAllMilitary && !cardBehaviorRule(ctx.state, ctx.playerId, 'noExperience')) {
    const top = RULES.combat.ranks.ladder.elite;
    for (const unit of ctx.state.units) {
      if (unit.ownerId !== ctx.playerId || !isCombatant(unitDef(unit.type))) continue;
      const gained = Math.min(grant.experienceAllMilitary, Math.max(0, top.experience - experienceOf(unit)));
      once += gained * top.strength / top.experience * ctx.ai.weights.military * lumpTurns;
    }
  }
  if (grant.capturedTechnology) {
    const rivals = metRivals(ctx.state, ctx.playerId);
    const chances = rivals.map(rival => {
      const gap = techGap(ctx.state, ctx.playerId, rival.id);
      if (gap.length) return captureAmplifier ? 0 : Math.min(...gap.map(tech => techCostFor(ctx, tech)));
      const towns = citiesOf(ctx.state, rival.id).filter(town => isVisibleTo(ctx.state, ctx.playerId, town.col, town.row));
      const citizens = towns.reduce((total, town) => total + town.population, 0) / Math.max(1, towns.length);
      return citizens * (grant.amount ?? 0);
    });
    const expected = chances.reduce((sum, amount) => sum + amount, 0) / Math.max(1, chances.length);
    once += explainYields({ science: expected }, ctx).total;
  } else if (grant.yield !== undefined && grant.amount !== undefined) {
    const bag: YieldBag = {};
    const measure =
      grant.fromOccasion === undefined || occasion === undefined
        ? null
        : occasionMeasureForecast(occasion, grant.fromOccasion, ctx, inTown);
    let figure =
      grant.fromRate === undefined
        ? grant.amount
        : grant.amount * rateSourceValue(grant.fromRate, ctx);
    if (measure !== null) {
      // The moment's measure is read first and the rate is not asked, as
      // `windfallPayout` reads it; then the row's ceiling and its rounding.
      figure = grant.amount * measure;
      if (grant.max !== undefined) figure = Math.min(figure, grant.max);
      if (grant.whole === true) figure = Math.floor(figure);
    }
    bag[grant.yield as Voice] = figure;
    // **Where the food and hammers land** (Dominion batch D3). A grant to every
    // town pays once for each town. A grant to the nearest town a scope admits
    // pays one town at most, and nothing until a town qualifies; the count is
    // `townsAdmitting`'s, so a town a chain has promised the building to counts
    // as part of one, as it does for every scoped clause. A banked voice lands
    // in the treasury whatever the row says, so only food and production are
    // scaled.
    const landed = grant.yield === 'food' || grant.yield === 'production';
    const towns =
      !landed
        ? 1
        : grant.toEveryTown !== undefined
          ? everyTownCount(ctx, grant.toEveryTown)
          : grant.toNearest !== undefined
            ? Math.min(1, townsAdmitting(ctx, grant.toNearest))
            : 1;
    // A grant paid once for each item a count finds (Dominion batch D5) is
    // worth that many grants: the simulation's own count, read now.
    const counted = grant.perCount === undefined ? 1 : grantCountNow(ctx, grant.perCount);
    // A grant scaled by each town's own citizens (Scientific batch S6, The
    // Journeymen; priced in batch S13) is read at this seat's mean town.
    const people = grant.fromTownPopulation === true ? meanPopulation(ctx) : 1;
    once += explainYields(bag, ctx).total * towns * counted * people * (grant.permanentTownYield ? lumpTurns : 1);
  }
  // **Scientific batch S13**: a great person handed over (S8, The Invitations)
  // and renown scaled by the technology's folded price (S6, The Scholars'
  // Fame). See `scientificGrantWorth`.
  once += scientificGrantWorth(grant, ctx, occasion);
  if (grant.heal !== undefined) flat += ctx.ai.score.unknownEffect;
  if (grant.healAll === true) flat += ctx.ai.score.unknownEffect;
  // **Dominion batch D3's four pillage extras**, each read close to the heal
  // above. A full heal is one piece made whole, which `healAll` already prices
  // as the stand-in. A strike is a blow on enemy walls, priced as military
  // strength at the share of the raider it strikes with. Unrest in a rival
  // town and the spread to the works beside the hex are real and hard to
  // forecast, so each is the stand-in, as `pressure` below is.
  if (grant.healFull === true) flat += ctx.ai.score.unknownEffect;
  if (grant.strike !== undefined) {
    flat += (grant.strike.percent / 100) * ctx.ai.weights.military * (1 + ctx.threat);
  }
  if (grant.unrestBeside === true) flat += ctx.ai.score.unknownEffect;
  if (grant.pillageBeside === true) flat += ctx.ai.score.unknownEffect;
  // Dominion batch D8, The Soldiers' Share: the heal around the hex is the
  // stand-in, as `healAll` is. The rank is priced at nothing, as every rank a
  // card gives is (the D1 follow-up: the bot gives nothing for a rank).
  if (grant.healNearby) {
    const heal = grant.healNearby;
    let recovered = 0;
    for (const speaker of ctx.state.units) {
      if (speaker.ownerId !== ctx.playerId || !speaker.chargesLeft) continue;
      const row = unitDef(speaker.type);
      if (!row.proclaims && !row.prophesies) continue;
      const targets = nearbyHealingTargets(ctx.state, ctx.playerId, speaker, [heal]);
      const total = targets.reduce((sum, { unit, hp }) =>
        unit.id !== speaker.id || speaker.chargesLeft! > chargeCostOf(ctx.state, ctx.playerId, 'openMission')
          ? sum + hp - unit.hp : sum, 0);
      recovered = Math.max(recovered, total);
    }
    flat += ctx.ai.weights.military * recovered / Math.max(1, RULES.healing.perTurnIfRested);
  }
  if ((grant.healWithin ?? 0) > 0) flat += ctx.ai.score.unknownEffect;
  // Dominion batch D8, The Scourge of God: the effects hung on one unit,
  // priced as a timed grant's are and shared out over the army, because a
  // strength line is priced for every unit and this one reaches one.
  if (grant.actorTimed !== undefined) {
    const turns = Math.max(0, grant.actorTimed.turns);
    const army = Math.max(1, countProbe(ctx, 'unitsInField'));
    once += (scoreEffects(grant.actorTimed.effects, ctx) * turns) / army;
  }
  if (grant.unit !== undefined) {
    // `explainBuildingRow`'s own reading of a gifted piece, so a wonder's spear
    // and a card's spear are worth the same thing. Since Dominion batch D5 a unit
    // can be raised in every town a scope admits, one unit for each.
    // The Guarantor Powers' two for each independent town.
    const copies =
      grant.unitCount === undefined
        ? 1
        : grant.unitCount * (grant.perCount === undefined ? 1 : grantCountNow(ctx, grant.perCount));
    const units = copies * (grant.toEveryTown !== undefined ? everyTownCount(ctx, grant.toEveryTown) : 1);
    if (grant.unitRank) flat += units * rankStrength(grant.unitRank) * ctx.ai.weights.military;
    if (grant.unit === 'same') {
      const gained = ctx.state.players[ctx.playerId]?.unitsGained ?? {};
      let count = 0;
      let totalOnce = 0;
      let totalRate = 0;
      for (const type of UNIT_TYPE_IDS) {
        const number = gained[type] ?? 0;
        if (number <= 0) continue;
        const piece = draftedUnitWorth(type, units, ctx);
        count += number;
        totalOnce += piece.once * number;
        totalRate += piece.rate * number;
      }
      if (count > 0) {
        once += totalOnce / count;
        flat += totalRate / count;
      } else {
        const piece = draftedUnitWorth('bestMelee', units, ctx);
        once += piece.once;
        flat += piece.rate;
      }
    } else if (grant.unit === 'bestRanged' || grant.unit === 'bestMelee' || grant.unit === 'bestSiege') {
      const piece = draftedUnitWorth(grant.unit, units, ctx);
      once += piece.once;
      flat += piece.rate;
    } else {
      once += units * ctx.ai.weights.military * ctx.ai.score.combatScale;
    }
  }
  // Dominion batch D5: science toward a technology the empire lacks, which is
  // real and hard to price, so it is the stand-in.
  if (grant.completeResearch) once += currentResearchWorth(ctx);
  // The Registan: the production its towns still need for their front items.
  if (grant.completeQueues !== undefined) {
    const scope = grant.completeQueues;
    const hammers = citiesOf(ctx.state, ctx.playerId)
      .filter((town) => cityScopeAdmits(ctx.state, town, scope, ctx.playerId))
      .reduce((sum, town) => sum + frontFinishHammers(ctx.state, town), 0);
    once += explainYields({ production: hammers }, ctx).total;
  }
  // The Devshirme: a card of another empire's, as The Cabinet of Curiosities'.
  if (grant.cardFromFormerOwner === true) {
    const player = playerById(ctx.state, ctx.playerId);
    if (player !== undefined) flat += foreignCardWorth(player, ctx);
  }
  if (grant.towardFallenTech !== undefined) flat += ctx.ai.score.unknownEffect;
  // **A free Order hand** (Dominion batch D5's The New Code; The Unveiling,
  // The Symposium and The Second Sitting of the Magisterial deck; priced in
  // batch MG17): what a hand is worth to this seat, the culture it would
  // otherwise pay for one, which `handWorth` reads as a lump. See `handWorth`.
  if (grant.freeDraft || grant.orderDraft) once += handWorth(ctx) * lumpTurns;
  if (grant.freeRerolls) once += grant.freeRerolls * explainRerollCost(ctx.state, ctx.playerId, 'order', 'faith', true).total * voiceWeight(ctx, 'faith');
  if (grant.timed !== undefined) {
    const turns = Math.max(0, grant.timed.turns);
    once += scoreEffects(grant.timed.effects, ctx) * turns;
  }
  if (grant.mark !== undefined) {
    // **A lasting mark on a town's land** (Expansionist batch E3): what the mark
    // pays each turn on the hexes an average town of this empire would have
    // marked now. A mark pays for the rest of the game, so it is priced as a
    // rate, and its `once` is that rate at the lump exchange read the other
    // way; that it keeps paying past the horizon is left out, the same rough
    // price a building's yield gets.
    const rule = RULES.improvements.hexMarks[grant.mark];
    const owner = tileOwnerField(ctx.state);
    let hexes = 0;
    for (let index = 0; index < ctx.state.map.tiles.length; index++) {
      if (owner.at(index) !== ctx.playerId) continue;
      if (tileConditionHolds(ctx.state.map.tiles[index]!, rule.while)) hexes += 1;
    }
    const perTown = hexes / Math.max(1, ctx.cities);
    const pays = readTileYield(rule.yields);
    const bag: YieldBag = {};
    for (const voice of VOICES) {
      if (pays[voice] !== 0) bag[voice] = pays[voice] * perTown;
    }
    once += valueOfYields(bag, ctx) * lumpTurns;
  }
  // **A lasting mark on the six hexes around the moment's hex** (Expansionist
  // batch E9, The Marl Pits; priced in batch E13). A rate, as `mark` above is.
  // See `markBesideWorth`.
  if (grant.markBeside !== undefined) once += markBesideWorth(grant.markBeside, ctx) * lumpTurns;
  // **The unowned hexes beside the moment's hex** (Magisterial batch MG9, The
  // Landmark Bounds; priced in batch MG17): the land a claim takes, as a
  // rate, as `mark` above is. See `claimBesideWorth`.
  if (grant.claimBeside === true) once += claimBesideWorth(ctx) * lumpTurns;
  // **Citizens in the town the moment names** (Expansionist batch E10,
  // Veteran Colonies; priced in batch E13): the food that grows them, as a
  // lump, as a commission's citizens are priced. The moment is a soldier
  // retired in one of the seat's towns, and since the bot levy batch this bot
  // retires one when the card pays for it, so `occasionRate`'s `disband` is
  // no longer nought. The user's ruling of 2026-10-23 (reading 25) counts a
  // unit raised for free too, so the price does not ask what the unit cost.
  //
  // A grant to every town (batch DT13, The Censors) pays once for each town.
  if (grant.citizens !== undefined && grant.citizens > 0) {
    const towns = grant.toEveryTown === undefined ? 1 : everyTownCount(ctx, grant.toEveryTown);
    once += explainYields({ food: Math.floor(grant.citizens) * growthThreshold(ctx) }, ctx).total * towns;
  }
  if (grant.lastingTownYieldsPerRank) {
    const troops = ctx.state.units.filter(unit => unit.ownerId === ctx.playerId && isCombatant(unitDef(unit.type)));
    const ranks = troops.reduce((sum, unit) => sum + ranksHeld(unit), 0);
    if (troops.length) once += explainYields(grant.lastingTownYieldsPerRank, ctx).total * ranks / troops.length * lumpTurns;
  }
  if (grant.pressure !== undefined) {
    // **A lump of faith pressed on somebody else's towns** — The Crusade's.
    // Named rather than priced, and the reason is the appraisal's own boundary:
    // what a converted citizen is worth is a fact about *whose* town it is and
    // what beliefs are hung on it, which is a walk of another empire's ledger
    // this file does not take. `unknownEffect` is the floor this module uses
    // wherever a clause is real and unpriceable, and the debt is written here.
    //
    // **Two lumps are priced since Devotion batch DV9**: the one a founding
    // presses on the new town (The Parishes) and the one a conversion presses
    // around the town that turned (Pentecost). See `pressureGrantWorth`. Every
    // other lump keeps the stand-in. A priced lump is a reading a turn, so its
    // `once` is that reading at the lump exchange read the other way.
    const pressed = pressureGrantWorth(grant, occasion, ctx);
    if (pressesPriced(occasion)) once += pressed * lumpTurns;
    else flat += pressed;
  }
  return { once, flat };
}

/**
 * **One firing of a grant, in its two parts** (bot batch BP4). See
 * `windfallGrantWorth`.
 */
interface FiringWorth {
  /** What the firing pays in full, once, before any lump exchange. */
  once: number;
  /** The stand-ins for what the bot does not price, for each firing. */
  flat: number;
}

/** One firing at full value, for a rider priced at its rate. */
function firingPoints(worth: FiringWorth): number {
  return worth.once + worth.flat;
}

/**
 * One firing as a per-turn figure, for a single firing set beside a rate (the
 * pass in a draft): the full value through the lump exchange, and the
 * stand-ins as they are.
 */
function firingPerTurn(worth: FiringWorth, ctx: ValueContext): number {
  return worth.once / incomeTurns(ctx) + worth.flat;
}

/**
 * **Every `CardRule`, priced by the fold the simulation already keeps of it** —
 * the audit's "high" row (finding 4's second half), and the arm that used to
 * read one rule of nine.
 *
 * A negative percentage is a discount and a positive one a surcharge
 * (`CardRule`'s own sign), so every clause below reads `-percent` where the card
 * is giving something back. Each takes the fold its rule actually modifies:
 *
 *   · **roadStepCost** — the share of a step, over the pieces in the field;
 *   · **unitUpkeep** — the payroll itself (`unitUpkeepTotal`), at gold's price,
 *     which is the same door `explainUpkeepCost` charges a wage through;
 *   · **happinessDemand** — what this empire's citizens demand
 *     (`happinessDemand` per town), at the live happiness price;
 *   · **growthSurplus**: a share of each town's food surplus, which is the
 *     channel the rule multiplies, at the food weight (`growthShareWorth`);
 *   · **growthCarryover** — a share of what a growth *cost*, banked back, times
 *     how often this empire grows (`occasionRate`), as a lump;
 *   · **settlerCost** — the hammers the settler this empire is actually raising
 *     would stop owing, as a lump. Nothing when no expansion chain is live,
 *     which is the reading: a cheaper settler is worth nothing to an empire with
 *     nowhere to put one;
 *   · **tilePurchase** — the share off a hex, times the hexes this seat's own
 *     record says it buys.
 *
 * **Two rules keep the stand-in and say why**: `borderCulture` and `borderCost`
 * both buy *ground*, and what a hex nobody owns is worth is the settle table's
 * currency (`site.yieldWeights`) rather than this one — the two-weight-tables
 * gap batch 4 wrote down and nobody has closed.
 */
function scoreRulePercent(
  effect: Extract<CardEffect, { kind: 'rulePercent' }>,
  ctx: ValueContext,
  town?: City,
): number {
  // The growth channel is read town by town, each town against the scope, so it
  // takes no share of the realm here (bot batch BP5). See `growthShareWorth`.
  if (effect.rule === 'growthSurplus') return growthShareWorth(effect, ctx, town);
  // **The scope takes its share of the realm's books** (batch X2). Every reading
  // below is an empire-wide rate, such as the payroll or the demand, and a
  // rewrite three towns of eight admit rewrites about three eighths of it. Three
  // live rows carry a scope; a rewrite no town admits is rewriting nothing.
  const admits = scopeShare(ctx, effect.scope);
  return admits === 0 ? 0 : admits * ruleRewriteValue(effect, ctx);
}

/** The realm's reading of each share of the food surplus, kept for the sitting. */
const GROWTH_SHARE_MEMO = new WeakMap<ValueContext, Map<CardEffect, number>>();

/**
 * **What a share of the food surplus is worth a turn** (`rulePercent`
 * `growthSurplus`; bot batch BP5, fault B6 of
 * `docs/audit/bot-pass-3-card-values.md`).
 *
 * The rule changes a town's surplus: the food left after its citizens eat, times
 * the town's growth percentages. So the change in each town is the growth channel
 * read with the share added and without it (`channelSurplus`, the channel's own
 * arithmetic and floor). A town the scope does not admit changes nothing, and so
 * does a town with no surplus, because the channel does not multiply a deficit.
 * The sum is weighed at the food weight.
 *
 * This used to read the whole empire's food a turn (`foodPerTurn`), which counts
 * each town's harvest and not its surplus. So the Rite of Fasting read as the
 * loss of every town's harvest, and five Doctrines with a growth rule read high.
 *
 * `town` is the one town the line lands in: a rite said there. With no town, the
 * realm's towns are read, and a context priced for one town (`townScoped`,
 * `wants.ts`) takes its share of them, the mean town.
 */
function growthShareWorth(
  effect: Extract<CardEffect, { kind: 'rulePercent' }>,
  ctx: ValueContext,
  town?: City,
): number {
  if (town !== undefined) return growthMoved(effect, ctx, [town]) * voiceWeight(ctx, 'food');
  const memo = onContext(GROWTH_SHARE_MEMO, ctx, () => new Map<CardEffect, number>());
  let moved = memo.get(effect);
  if (moved === undefined) {
    moved = growthMoved(effect, ctx, citiesOf(ctx.state, ctx.playerId)) * oneTownShare(ctx);
    memo.set(effect, moved);
  }
  return moved * voiceWeight(ctx, 'food');
}

/** The food a turn the share changes in these towns. See `growthShareWorth`. */
function growthMoved(
  effect: Extract<CardEffect, { kind: 'rulePercent' }>,
  ctx: ValueContext,
  towns: readonly City[],
): number {
  const state = ctx.state;
  let moved = 0;
  for (const city of towns) {
    if (effect.scope !== undefined && !cityScopeAdmits(state, city, effect.scope, ctx.playerId)) continue;
    const made = foldCity(state, city, [], null, readCity(state, city));
    moved += channelSurplus(state, city, made, effect.percent) - channelSurplus(state, city, made);
  }
  return moved;
}

function ruleRewriteValue(
  effect: Extract<CardEffect, { kind: 'rulePercent' }>,
  ctx: ValueContext,
): number {
  const share = effect.percent / 100;
  const rule = effect.rule;
  switch (rule) {
    case 'defeatedShipJoins': {
      const rivals = ctx.state.units.filter(unit => unit.ownerId !== ctx.playerId && isNaval(unitDef(unit.type)));
      return rivals.length === 0 ? 0 : share * ctx.ai.weights.military *
        (rivals.reduce((sum, unit) => sum + unitDef(unit.type).combatStrength, 0) / rivals.length) * occasionRate('kill', ctx);
    }
    case 'roadStepCost':
      return -share * ctx.ai.weights.military * countProbe(ctx, 'unitsInField');
    case 'unitUpkeep':
      return -share * costOfUpkeep(unitUpkeepTotal(ctx.state, ctx.playerId), ctx);
    case 'happinessDemand':
      return -share * boardTempo(ctx).demand * meterWeight(ctx, 'happiness');
    case 'growthSurplus':
      // Read town by town before the scope's share is taken (`scoreRulePercent`),
      // so this arm is not reached from there. It is kept so the switch stays
      // exhaustive, and it gives the same reading.
      return growthShareWorth(effect, ctx);
    case 'guildInflow':
      // **A share of what the guild bars take in** (Expansionist batch E10,
      // The Burghers; priced in batch E13). See `guildInflowWorth`.
      return guildInflowWorth(share, ctx);
    case 'growthCarryover': {
      const rate = occasionRate('growth', ctx);
      if (rate <= 0) return 0;
      // What a growth costs is the threshold the town just spent; the realm's
      // mean population is what prices it, off the simulation's own curve.
      const kept = share * growthThreshold(ctx);
      return explainLump({ food: kept }, ctx).total * rate;
    }
    case 'settlerCost': {
      const chain = ctx.expansion;
      if (chain === null) return 0;
      return explainLump({ production: -share * chain.hammers }, ctx).total;
    }
    case 'tilePurchase': {
      const rate = occasionRate('tilePurchase', ctx);
      if (rate <= 0) return 0;
      const tiles = tilePurchaseForecast(ctx);
      const price = tiles.length === 0 ? 0 : tiles.reduce((sum, row) =>
        sum + (effect.tile === undefined || hexPasses(row.tile, effect.tile, ctx) ? row.price : 0), 0,
      ) / tiles.length;
      return explainLump({ gold: -share * price }, ctx).total * rate;
    }
    case 'borderCulture':
    case 'borderCost':
      // Both buy ground, and ground is priced by the settle table rather than by
      // this currency — the two weight tables batch 4 wrote down as a known gap.
      return ctx.ai.score.unknownEffect;
    case 'seaRouteRange':
      // **Not priced yet** (batch C7, which added the rule): extra reach is
      // worth the partners it brings inside the gate, and the bot picks partners
      // off what a pair pays rather than off how far it may be sent. Named so
      // the exhaustiveness check below goes on catching the next member.
      return ctx.ai.score.unknownEffect;
    case 'routeRange':
      // Not priced, for `seaRouteRange`'s reason: the bot picks partners off
      // what a pair pays rather than off how far it may be sent.
      return ctx.ai.score.unknownEffect;
    case 'rerollCost':
      // Officials by Merit: a dearer reroll costs the seat what it adds to each
      // reroll it makes.
      if (share > 0) {
        const price = explainRerollCost(ctx.state, ctx.playerId, 'order', 'faith', true).total;
        return -paymentCost('faith', share * price, ctx) * occasionRate('draftRerolled', ctx);
      }
      return ctx.ai.score.unknownEffect;
    case 'faithContribution':
      // **Not priced yet** (the Devotion deck batch, which added both): a
      // cheaper reroll and a deeper faith contribution are worth the faith they
      // save, and the bot prices neither verb off a rate today.
      return ctx.ai.score.unknownEffect;
    case 'goldContribution':
      // **The hammers the same gold buys** (batch DT8, The Opera del Duomo). See
      // `goldContributionWorth`.
      return goldContributionWorth(effect, share, ctx);
    case 'techPrice':
      // **The beakers the row saves or adds** (batch DT8, The Court of Rudolf
      // II). See `techPriceWorth`.
      return techPriceWorth(effect, share, ctx);
    case 'riteCost':
      // **The faith each season no longer costs** (batch DT8, The Capitulary of
      // Herstal). See `riteDiscountWorth`.
      return riteDiscountWorth(share, ctx);
    case 'pacificationRate':
      // **Faster pacification is worth something only while at war** (The
      // Satraps, Dominion batch D4). Read as a share of the stand-in, scaled by
      // how often a town is taken (`occasionRate`'s capture reading), because
      // the bot does not forecast how long its towns will stay in unrest.
      return share * ctx.ai.score.unknownEffect * occasionRate('capture', ctx);
    case 'damageTaken':
      // **Less or more damage, read as strength** (The Truce of God, The Volley
      // Fire). Damage grows by a fixed factor for each strength point, so a
      // factor on the damage is a number of points. A combat line of that many
      // points would be worth twice this, because the rule helps only a
      // defender.
      return (
        (-Math.log(Math.max(0.05, 1 + share)) / RULES.combat.strengthExponent) *
        ctx.ai.weights.military *
        (1 + ctx.threat) *
        0.5 *
        (effect.class === undefined ? 1 : classShare(effect.class, ctx))
      );
    case 'unitExperience':
    case 'cityHealing':
      // Two independent towns, Zürich and Valletta. The bot prices a patronage
      // whole (`envoys.ts`), so these are a share of the stand-in.
      return share * ctx.ai.score.unknownEffect;
    case 'siegeDamage':
      return share * warIntent(ctx) * ctx.ai.score.dominion.siegeProductionBlock;
    case 'campMuster':
      // **Not priced** (Dominion batch D7, The Hunting Grounds). More raiders
      // near home are a cost and a supply of kills at once, and the bot
      // forecasts neither, so the rule is worth nothing to it by itself.
      return 0;
    case 'unitCost': {
      // **A cheaper unit is more hammers toward it** (Dominion batch D8, The
      // Servian Reforms). A cost cut of a share s buys what a production bonus
      // of s / (1 − s) toward the same units buys, so it is priced as that
      // bonus is (`productionBonus` in `scoreEffect`): the production weight,
      // the nominal rate and every town. A cost that rises is the same reading
      // with the sign turned round.
      if (share <= -1) return ctx.ai.score.unknownEffect;
      const bonus = -share / (1 + share);
      const planned = { kind: 'productionBonus', category: 'unit', percent: 100, class: effect.class } as const;
      return voiceWeight(ctx, 'production') * bonus * bonusHammers(planned, ctx);
    }
    case 'charterTechCost':
      // **The beakers it saves on the charter technologies this seat will
      // research** (Scientific batch S0, The Commonplace Book; priced in batch
      // S13). See `charterSavingWorth`. A seat that has drafted no charter and
      // expects to draft none saves nothing.
      return charterSavingWorth(share, ctx);
    case 'charterPremium':
      // **The Patent Office** (retired). It took away the charter premium, and
      // since batch DS9 there is no premium, so it saves nothing.
      return 0;
    case 'gapTechCost':
      // **The beakers it saves on the gap** (Scientific batch S3, The
      // Translation Movement; priced in batch S13): the technologies a met
      // empire already knows, at their folded price, as a lump.
      return gapSavingWorth(share, ctx);
    case 'scholarLadderStep':
      // **The renown it saves on each great person** (Scientific batch S8,
      // The Royal Readers; priced in batch S13). See `scholarStepWorth`.
      return scholarStepWorth(share, ctx);
    case 'greatPersonCost': {
      // **Great people come sooner** (batch G1, the Aristocracy). Cutting the
      // price by a share is worth the renown a turn that would buy the same
      // speed: the cut divided by what is left of the price. A surcharge reads
      // below nought, and the cut is held under the whole price.
      const cut = Math.min(0.9, -share);
      return (cut / (1 - cut)) * renownPerTurn(ctx.state, ctx.playerId) * ctx.ai.weights.renown;
    }
    case 'draftCost':
      // **The culture each hand no longer costs** (Magisterial batch MG5, The
      // Open Door; priced in batch MG17). See `draftDiscountWorth`.
      return draftDiscountWorth(share, ctx);
    default:
      return unreadRule(rule, ctx);
  }
}

/**
 * `rule` is `never` here: a member added to `CardRule` (`ruleRewriteValue`) or to
 * `CardFlagRuleId` (`ruleWorth`) stops this compiling.
 */
function unreadRule(_rule: never, ctx: ValueContext): number {
  return ctx.ai.score.unknownEffect;
}

/** What a citizen costs this empire's middling town, off the simulation's curve. */
function growthThreshold(ctx: ValueContext): number {
  let population = 0;
  let towns = 0;
  for (const city of ctx.state.cities) {
    if (city.ownerId !== ctx.playerId) continue;
    population += city.population;
    towns += 1;
  }
  const mean = towns === 0 ? 1 : population / towns;
  const rules = RULES.cities;
  return rules.growthBase + rules.growthLinear * Math.pow(Math.max(1, mean), rules.growthExponent);
}

/**
 * **A percentage on somebody else's table**, priced by the table it points at.
 *
 * Four of the eight targets are figures the empire's per-turn books carry, and
 * for an **Order** they are read by the marginal door instead (`foldReadEngine`
 * — the fold knows which lines are live and this walk cannot). This arm is what
 * answers for the rows the margin has no pair for: a technology's, a great
 * person's, a belief's. It reads the same figures, one level cruder.
 *
 *   · `routeYields` — a share of what the caravans on the road pay, read off the
 *     best route this empire is running (`RouteOutlook`) times the slots it has
 *     spoken for. Crude in one stated way: the *best* route stands in for the
 *     mean of them;
 *   · `connectionYields` — a flat step on every connected town, read as every
 *     town but the seat of government, which is the upper reading (a town
 *     that is not connected pays nothing);
 *   · `luxuryHappiness` / `luxuryDuplicates` — the shelf this realm holds, at
 *     the rules' own `perUniqueLuxury`, at the live happiness price;
 *   · `triumphRenown` — a share of the renown this empire earns a turn;
 *   · `greatPersonAct` and `riteDuration` — named and unread. An act's worth is
 *     `bot.ts`' question (it prices the act it is choosing between) and a rite's
 *     length is not a rate at all, which is F2's own written-down cut.
 */
function scoreAmplifier(
  effect: Extract<CardEffect, { kind: 'effectAmplifier' }>,
  ctx: ValueContext,
): number {
  const share = (effect.percent ?? 0) / 100;
  const flat = effect.amount ?? 0;
  switch (effect.target) {
    case 'routeYields': {
      if (effect.mode !== undefined) {
        let pay = 0;
        for (const unit of ctx.state.units) {
          if (unit.ownerId !== ctx.playerId || !unit.trade || routeMode(unit.trade) !== effect.mode) continue;
          const pair = liveRouteCities(ctx.state, unit);
          if (!pair) continue;
          const lines = routeIsInternational(pair.from, pair.to)
            ? explainRouteSenderYield(ctx.state, unit) : explainRouteYield(ctx.state, unit);
          pay += valueOfYields(foldRouteYield(lines), ctx);
        }
        return share * pay;
      }
      const running = Math.max(0, ctx.routes.used);
      const best = ctx.routes.open?.pay.total ?? ctx.routes.next?.pay.total ?? 0;
      return share * best * running;
    }
    case 'connectionYields': {
      // The connection gold, read off the ledger that pays it: the **income**
      // lines of `explainEmpireGold` are the connected towns, a luxury's share of
      // their connection gold, and the trading posts. This target does not raise
      // what a post pays, so the posts' gold comes off. Every other line is a
      // bill. Off the line's own `kind` since
      // batch H19 rather than off its sign, which was wrong on one line and
      // silently: a charter's payroll rebate is a positive figure that is not a
      // road's coin at all. The flat step is per connected town, which is what a
      // connection's gold is quoted in.
      let roads = 0;
      for (const line of explainEmpireGold(ctx.state, ctx.playerId)) {
        if (line.kind === 'income') roads += line.gold;
      }
      for (const city of ctx.state.cities) roads -= postGold(ctx.state, city, ctx.playerId);
      const joined = Math.max(0, ctx.cities - 1);
      // A card that takes a share of the income (The Contented City) takes it of what
      // this row adds too, because the fold halves the roads after the row's step.
      let kept = 100;
      for (const taken of cardEmpireIncomeShares(ctx.state, ctx.playerId)) {
        if (taken.yield === 'gold') kept += taken.percent;
      }
      return ((share * roads + flat * joined) * kept * voiceWeight(ctx, 'gold')) / 100;
    }
    case 'luxuryCounts':
      return 0; // The card stamp prices the changed card counts from the simulation.
    case 'luxuryHappiness':
    case 'luxuryDuplicates': {
      // **A share narrowed to a luxury's yields** (Commerce batch T5, The Casa
      // da Índia; priced in batch T9) pays no happiness, so the happiness
      // reading below would be wrong. An Order carrying it is read by the
      // marginal reading (`foldReadsAmplifier`), the luxury fold itself; this
      // is the cruder reading for a row the margin has no pair for. See
      // `extraCopyYieldsWorth`.
      if (effect.yieldsOnly === true) return share * extraCopyYieldsWorth(ctx);
      const goods = countProbe(ctx, 'uniqueLuxuries');
      const each = RULES.meters.happiness.perUniqueLuxury;
      return (flat + share * each) * goods * meterWeight(ctx, 'happiness');
    }
    case 'triumphRenown':
      return share * renownPerTurn(ctx.state, ctx.playerId) * ctx.ai.weights.renown;
    case 'greatPersonUses': {
      const family = effect.family;
      const people = ctx.state.units.filter(unit => unit.ownerId === ctx.playerId && unit.person &&
        (family === undefined || greatPersonDef(unit.person).family === family) && !unit.extraUsesTaken).length;
      // One more act, priced as a merchant's: The Fair's gold in every town
      // (section 6 of the city projects plan). Until that ruling an act paid
      // turns of the empire's income, and this read the gold rate.
      const fair = actProjectOf('merchant');
      const burst = fair === null ? null : projectBurstHere(ctx.state, ctx.playerId, fair, projectCost(ctx.state, ctx.playerId, fair));
      const gold = burst === null ? 0 : burst.amount * citiesOf(ctx.state, ctx.playerId).length;
      return share * (people / planTurns(ctx) + occasionForecastRate('greatPersonGained', ctx)) *
        gold * voiceWeight(ctx, 'gold');
    }
    case 'projectBurst': {
      // **The share of the bursts the seat's towns will bank** (the deck rework
      // of 2026-12-24): one burst at the seat's cost, times the pace it holds
      // that project, times the share.
      const id = effect.project;
      const printed = id === undefined ? null : projectBurstFor(id, projectCost(ctx.state, ctx.playerId, id));
      return printed === null ? 0 : share * printed.amount * projectHeldRate(ctx, id) * voiceWeight(ctx, printed.yield);
    }
    case 'projectDuration': {
      // **The turns a longer celebration adds** (The Feast of the Muses): what one
      // effect pays each turn in a mean town, for the turns the share adds, at the
      // pace the seat holds projects. The mean is over the kinds of project.
      const kinds = PROJECT_IDS.filter((id) => !isGreatWorkProject(id));
      const citizens = Math.floor(meanPopulation(ctx));
      const lump = kinds.reduce((sum, id) => sum + explainProjectEffect(id, ctx, citizens, RULES.production.projects.effectTurns).total, 0);
      return share * projectHeldRate(ctx) * (lump / Math.max(1, kinds.length)) * incomeTurns(ctx);
    }
    case 'greatPersonAct':
    case 'riteDuration':
      // An act is priced where it is chosen (`bot.ts` weighs the acts it is
      // choosing between), and a blessing's length is not a rate and appears in
      // no reading of one — F2's own written-down cut, kept.
      return ctx.ai.score.unknownEffect;
    case 'strategicCopies':
    case 'luxuryMineCopies':
      // **Not priced yet** (batch C7 added the first, batch C8 the second).
      // Copies are not a yield: what a spare seam is worth is whether it unlocks
      // a row the seat wanted to build or a bargain it wanted to strike, and
      // both of those are weighed where they are chosen rather than as a rate
      // here. Named so the exhaustiveness check below goes on catching the next
      // member.
      //
      // Royal Assays' copies are luxuries, which do have a rate — a duplicate
      // luxury pays happiness — so this one could be priced. It is not, because
      // what an extra copy is worth depends on whether the empire is already
      // over the duplicate threshold, and that reading belongs beside the
      // happiness meter rather than in an amplifier arm.
      return ctx.ai.score.unknownEffect;
    case 'lentLuxuryCopies':
      // **What a copy lent away still pays this seat** (Commerce batch T5, The
      // Commenda; priced in batch T9). An Order carrying it is read by the
      // marginal reading (`foldReadsAmplifier`), the luxury fold itself, and
      // the deal appraisal prices the share kept when it lends a copy
      // (`lentCopyPercent`, read by `explainSide` in `diplomacy.ts`). This is
      // the cruder reading for a row the margin has no pair for: each kind the
      // seat holds only through copies it lent, at the share of a luxury's
      // happiness. A kind's yields are left out, so it reads low.
      // The copies it could still lend join in (`commerceCountAhead`), because a
      // seat is offered The Forbidden Silks before it lends anything.
      return (
        share *
        (lentOnlyKinds(ctx) + (ctx.today === true ? 0 : (commerceCountAhead(LENT_COPIES, ctx)?.more ?? 0))) *
        RULES.meters.happiness.perUniqueLuxury *
        meterWeight(ctx, 'happiness')
      );
    case 'depositWorkCopies':
      // **The extra copies, at a stand-in price each** (Scientific batch S5,
      // The School of Mines; priced in batch S13). The board says how many
      // works stand on a strategic deposit inside the borders. What one more
      // copy is worth is weighed where a copy is spent, so it is the knob
      // `score.scientific.strategicCopy`.
      return depositCopiesWorth(effect, ctx);
    case 'captureRewards': {
      // **A share of what the seat's own capture riders are worth** (Dominion
      // batch D6, Vae Victis): each seated Order's capture rider, priced as the
      // rider arm prices it, scaled by the share. A seat with no capture rider
      // seated gains nothing from it yet. A Doctrine's rider is not scaled, so
      // only the seated Orders are read.
      let riders = 0;
      for (const held of slottedOrderEffects(ctx)) {
        if (held.kind === 'windfallRider' && held.occasion === 'capture') {
          riders += scoreWindfallRider(held, ctx, true);
        }
      }
      return share * riders;
    }
    case 'pillageRewards': {
      // **A share of what this seat's raids pay** (Dominion batch D12, Harry
      // the Border; priced in batch D16). Read as Vae Victis' capture share is
      // read one target up: the plunder a raid pays this seat, at the rate it
      // raids, times the share. A row narrowed to a class reaches only the
      // raids those units make, and the bot does not plan which unit raids, so
      // that part is the stand-in `score.dominion.pillageRewards`.
      const reach = effect.class === undefined ? 1 : ctx.ai.score.dominion.pillageRewards;
      return share * pillagePlunderWorth(ctx) * occasionRate('pillage', ctx) * reach;
    }
    case 'generalAura': {
      // **A share of the aura, for each great general the seat has in the
      // field** (Dominion batch D8, The Strategoi). The aura is strength on the
      // units near the general, priced as a strength line is, at the share. A
      // seat with no general gains nothing from it yet.
      const generals = generalsInField(ctx);
      const aura = RULES.greatPeople.generalAuraStrength;
      const shared = share * aura * ctx.ai.weights.military * (1 + ctx.threat) * generals;
      // **The flat step** (Dominion batch D12, The Marshalate; priced in batch
      // D16): strength added to the aura, once for each item its count finds,
      // up to its cap. The simulation reads one general's aura, so the step is
      // worth one aura while any general stands in the field, and nothing
      // before then. The aura reaches only the units near the general, which
      // is the stand-in `score.dominion.auraStep`.
      if (flat === 0 || generals === 0) return shared;
      const counted = effect.perCount === undefined ? 1 : grantCountNow(ctx, effect.perCount);
      const most = effect.max === undefined ? Number.POSITIVE_INFINITY : Math.max(0, effect.max);
      const steps = Math.min(flat * counted, most);
      return (
        shared + steps * ctx.ai.score.dominion.auraStep * ctx.ai.weights.military * (1 + ctx.threat)
      );
    }
    case 'generalAuraRange': {
      // **A longer aura covers more ground** (The Marshals of the Empire). The
      // hexes it covers grow with the square of the reach, so the aura's own
      // worth is taken at the ground added, for a seat with a general out.
      if (flat === 0 || generalsInField(ctx) === 0) return 0;
      const base = RULES.greatPeople.generalAuraRange;
      const covered = (reach: number): number => 3 * reach * (reach + 1);
      const more = covered(base + flat) / covered(base) - 1;
      return more * RULES.greatPeople.generalAuraStrength * ctx.ai.score.dominion.auraStep *
        ctx.ai.weights.military * (1 + ctx.threat);
    }
    default:
      return unreadTarget(effect.target, ctx);
  }
}

/** The count of copies lent, as `commerceCountAhead` takes one. */
const LENT_COPIES: CardPaysEffect = {
  kind: 'pays', where: 'empire', basis: 'count', to: 'gold', amount: 0, count: 'copiesLent',
};

/** `target` is `never`: a member added to `AmplifierTarget` stops this compiling. */
function unreadTarget(_target: never, ctx: ValueContext): number {
  return ctx.ai.score.unknownEffect;
}

/**
 * **A charter, priced as the shelf it opens** — the twelve `unlocksBuilding`
 * rows, which the shape's own docblock calls deferred and which are anything but:
 * every one of them names a live building the tree otherwise never offers.
 *
 * The reading is the build arm's: what the row pays a town beyond its yields
 * (`explainBuildingRow`), over the towns that would raise it, discounted for the
 * raising (`buildTurns`) and charged the hammers through `explainLump`. It is
 * deliberately **not** `foldCity`' hypothetical delta — that wants a town in
 * hand and this is asked of a card in a hand — so the flats on the row are added
 * from the row itself, which is what `explainBuildingRow`'s caller does.
 *
 * `scope` matters for a faith house (batch DT15, The House of Worship): see
 * `faithHouseTowns`. Every other scoped row reads as it always did.
 */
function scoreUnlockedBuilding(id: BuildingId, ctx: ValueContext, scope?: CityScope): number {
  const def = buildingDef(id);
  const bag: YieldBag = {};
  for (const voice of VOICES) bag[voice] = def[voice] ?? 0;
  const each = valueOfYields(bag, ctx) + explainBuildingRow(id, ctx).total;
  if (each <= 0) return 0;
  // **The empire is handed in** (H11's handover): a `oncePerEmpire` row's price
  // carries a line for the towns already held, so a context-less asking quotes
  // the four-town breakeven to a realm of one and to a realm of twelve alike.
  // A wonder is raised once, in the town that builds fastest, so its wait is read
  // there and not in the middle town.
  const cost = buildingProductionCost(id, ctx.state, ctx.playerId);
  const turns = isWonder(id) ? Math.ceil(cost / Math.max(1, ctx.bestProduction)) : buildTurns(cost, ctx);
  // A great house stands once in the empire (`oncePerEmpire`), so it is one
  // copy, not one a town (Scientific batch S13: the Mouseion, the Bimaristan
  // and the Tophane a charter opens). No `unlocksBuilding` row names such a
  // building, so no card's price moves. A wonder is one copy too.
  const copies =
    def.followingOnly === true && scope !== undefined
      ? faithHouseTowns(id, scope, ctx)
      : def.oncePerEmpire === true || isWonder(id)
        ? Math.min(1, ctx.cities)
        : ctx.cities;
  return each * copies * delayDiscount(turns, ctx);
}

/**
 * The towns where a scoped row would open a faith house that is shut today: towns the
 * scope admits, that do not stand on a belief opening it already, and that have not
 * raised one. So The House of Worship reads the towns it changes, and a seat that holds
 * Minarets gains nothing from its Mosque line.
 */
function faithHouseTowns(id: BuildingId, scope: CityScope, ctx: ValueContext): number {
  let towns = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    if (!cityScopeAdmits(ctx.state, city, scope, ctx.playerId)) continue;
    if (cityBeliefUnlocksBuilding(ctx.state, city, id) || townHoldsBuilding(ctx.state, city, id)) continue;
    towns += 1;
  }
  return towns;
}

/**
 * **The Seven Councils**: the best belief the seat could still add to that house, read
 * as `wants.ts` reads the next rung, at `score.devotion.beliefSlotShare`. It is a share
 * because a slot is not a belief: the seat must still buy a prophet and fill the rungs
 * before it.
 *
 * Only the founder may teach a religion (`gainBeliefError`), and the room is the
 * founder's too (`poolSlotsFor`). So a seat that only captured a holy city gains
 * nothing, and a founder that lost its holy city still gains the room.
 */
function beliefSlotWorth(amount: number, pool: ReligionBeliefPool, ctx: ValueContext): number {
  const religion = foundedReligion(ctx.state, ctx.playerId);
  if (religion === undefined) return 0;
  let best = 0;
  // Each belief priced as a choice, in the towns the faith can expect to hold
  // (bot batch BP5, `explainBeliefChoice`).
  for (const id of religionBeliefPool(religion, pool, ctx.state.smallDecks === true)) {
    best = Math.max(best, explainBeliefChoice(id, ctx).total);
  }
  return amount * best * Math.max(0, ctx.ai.score.devotion.beliefSlotShare);
}

/**
 * **A constant of the meters, rewritten** — the nine `meterRule` rows, priced by
 * what the constant costs this empire today.
 *
 * Every one of them is a figure in `rules.meters` that a town pays or a citizen
 * demands, so the reading is the same shape throughout: how much of the meter
 * the change hands back (or takes), times the towns it lands in, at the meter's
 * **live** price (`meterWeight` — batch 4's door, so a card that frees writ is
 * worth more to an empire whose next town is blocked on writ).
 *
 * `value` replaces the constant and `delta` shifts it, exactly as the shape
 * says. A rule that names a cost this empire is not paying — a hill town's
 * writ in a realm on the plain — used to be read as the towns it *could* land
 * in, capped at the realm; since batch X2 it is read as the towns of that kind,
 * because the kinds the two rules name are two tests the scope union already
 * carries and `townsAdmitting` will answer them.
 */
const METER_RULE_SCOPES: Record<'capturedCityCost' | 'hillCityCost', CityScope> = {
  // Frozen at module scope for the memo's sake and not merely for tidiness: the
  // memo is keyed on the scope **object**, so a fresh literal per call would
  // remember nothing and ask the board again every time.
  capturedCityCost: { test: 'captured' },
  hillCityCost: { test: 'onHills' },
};

function scoreMeterRule(
  effect: Extract<CardEffect, { kind: 'meterRule' }>,
  ctx: ValueContext,
): number {
  const authority = RULES.meters.authority;
  const rule = effect.rule;
  switch (rule) {
    case 'freeCitizens': {
      // Citizens that demand nothing — contentment handed back, per town.
      const change = effect.delta ?? effect.value ?? 0;
      return change * RULES.meters.happiness.demandPerPop * ctx.cities * meterWeight(ctx, 'happiness');
    }
    case 'capturedCityCost':
    case 'hillCityCost': {
      const standing = rule === 'capturedCityCost' ? authority.capturedCity : authority.foundedCity;
      const after = effect.value ?? standing + (effect.delta ?? 0);
      // Writ handed back **per town of the kind**, and since batch X2 the kind is
      // counted rather than assumed. Each of the two rules names a fact the
      // scope union already has a test for, so the count is `townsAdmitting`'s
      // and this arm still knows nothing about what a hill is. A realm with no
      // captured town is handed back no writ for captured towns, which is what
      // the rule says and the opposite of what this arm used to say.
      return (
        (standing - after) *
        townsAdmitting(ctx, METER_RULE_SCOPES[rule]) *
        meterWeight(ctx, 'authority')
      );
    }
    case 'cityCost': {
      // **What the towns a scope admits cost, rewritten** (D2b). The two arms
      // above price one *kind of ground* apiece off a frozen scope; this one
      // carries its own, so the very same arithmetic reads it straight off the
      // row — a delta of writ handed back (or spent) per admitting town, at the
      // meter's weight. A row naming no scope reaches every town, which is what
      // `townsAdmitting` answers for an absent scope and what the rule means.
      //
      // The two-sided floor the meter applies is deliberately **not** modelled:
      // an appraisal is a rate and the floor bites only in the towns that were
      // already free, which are the capital and a relieved puppet.
      //
      // **A set price and a percentage** (Dominion batch D4) are read the same
      // way, off the founded town's price as the stand-in for what a town
      // costs: a town set to cost nothing hands that price back, and +100%
      // spends it again.
      const towns = townsAdmitting(ctx, effect.scope);
      const standing = authority.foundedCity;
      if (effect.value !== undefined) {
        return (standing - effect.value) * towns * meterWeight(ctx, 'authority');
      }
      const scaled = -(standing * (effect.percent ?? 0)) / 100;
      return (scaled - (effect.delta ?? 0)) * towns * meterWeight(ctx, 'authority');
    }
    case 'borderFreezeExempt':
      // Borders that keep growing through a writ deficit. What that is worth is
      // ground, and ground is the settle table's currency — `borderCulture`'s
      // stated gap, said once more.
      return ctx.ai.score.unknownEffect;
    case 'authorityUnitProductionExempt':
      // Named by no live row. Pieces that cost no writ — priced as the writ the
      // army this empire fields would otherwise spend, which is nothing today
      // because no rule charges one.
      return ctx.ai.score.unknownEffect;
    case 'surplusAuthorityFaith':
    case 'happinessUncapped':
    case 'writUncapped':
      // The current extra bonus is included in the card's yield snapshot.
      // Use the existing fallback only for its future value below the top tier.
      return ctx.today === true ? 0 : ctx.ai.score.unknownEffect;
    case 'citizenRelief':
      // The Vici and Bread and Circuses: a share of the citizens' cost
      // forgiven in the towns the scope admits. Not priced yet; the stand-in
      // keeps the price finite.
      return ctx.ai.score.unknownEffect;
    default:
      return unreadMeterRule(rule, ctx);
  }
}

/** `rule` is `never`: a member added to `MeterRuleId` stops this compiling. */
function unreadMeterRule(_rule: never, ctx: ValueContext): number {
  return ctx.ai.score.unknownEffect;
}

/**
 * **What a new town is founded with**, times how often this empire founds one.
 *
 * A citizen is the growth channel's own reading (a citizen is worth what the
 * ground it works pays, and this file's cheapest honest statement of that is the
 * threshold it did not have to grow through); a building is the charter's
 * reading one shape over; a trading post is the
 * connection gold it opens and its own flat gold. The
 * founding rate is `occasionRate`'s.
 *
 * **Each founding at its full value** (bot batch BP4, the windfall riders' fault
 * B2 on this rider): the citizens' food in full, and the building and the post,
 * which pay a turn for as long as the town stands, at that reading times
 * `score.lumpTurns`, the bot's one exchange between a stock and a flow read the
 * other way. Times the rate, that is a rate. Until BP4 the citizens went through
 * the lump exchange and the building and road were read as one turn of pay, so
 * the rider was priced at a twentieth of what it pays.
 */
function scoreFoundingRider(
  effect: Extract<CardEffect, { kind: 'foundingRider' }>,
  ctx: ValueContext,
): number {
  const rate = occasionRate('found', ctx);
  if (rate <= 0) return 0;
  const lumpTurns = incomeTurns(ctx);
  let each = 0;
  if (effect.population !== undefined) {
    each += explainYields({ food: effect.population * growthThreshold(ctx) }, ctx).total;
  }
  // The Colonial Charters copies each public work the capital holds now.
  const copied = effect.capitalPublicWorks === true
    ? (capitalCityOf(ctx.state, ctx.playerId)?.buildings ?? []).filter((id) => isPublicWork(id))
    : [];
  for (const id of effect.building === undefined ? copied : [effect.building, ...copied]) {
    const def = buildingDef(id);
    const bag: YieldBag = {};
    for (const voice of VOICES) bag[voice] = def[voice] ?? 0;
    each += (valueOfYields(bag, ctx) + explainBuildingRow(id, ctx).total) * lumpTurns;
  }
  // **The hexes a town starts with** are the culture its borders do not have to
  // make for them (`nextBorderCost`), as a citizen is the food it does not have to
  // eat. A radius (The Staked Claims) counts the hexes past the first ring that
  // this seat's towns found free of other empires, on average.
  const hexes = (effect.claims ?? 0) + claimedByRadius(effect.claimRadius ?? 0, ctx);
  if (hexes > 0) {
    let culture = 0;
    for (let n = 0; n < Math.floor(hexes); n++) culture += nextBorderCost(n);
    each += explainYields({ culture }, ctx).total;
  }
  // The unit is worth the hammers it costs, as a unit from a draft is.
  if (effect.unit !== undefined) {
    const unit = draftedUnitWorth(effect.unit, 1, ctx);
    each += unit.once + unit.rate * lumpTurns;
  }
  if (effect.tradingPost === true) {
    // The town is connected at once, so it pays connection gold every turn (read
    // at `rules.trade.connectionPerPop`, as the road home was before the ruling of
    // 2026-12-26), and the post pays its own flat gold. The road that comes with
    // it (`effect.roads`) pays no gold, so it is not priced.
    each += (RULES.trade.connectionPerPop + RULES.trade.postGold) * voiceWeight(ctx, 'gold') * lumpTurns;
  }
  if (effect.fromLargest !== undefined && effect.fromLargest > 0) {
    // The Great Colonies (Expansionist batch E2): the citizens a new town
    // starts with above the usual one, read off this empire's largest town
    // now, at the price of the citizen above.
    let largest = 0;
    for (const city of ctx.state.cities) {
      if (city.ownerId === ctx.playerId) largest = Math.max(largest, city.population);
    }
    const extra = Math.max(0, Math.floor(largest / effect.fromLargest) - 1);
    if (extra > 0) each += explainYields({ food: extra * growthThreshold(ctx) }, ctx).total;
  }
  return each * rate;
}

/**
 * The hexes a new town claims from a radius, past its first ring: the average over
 * this seat's towns of the hexes there that no other empire holds.
 */
function claimedByRadius(radius: number, ctx: ValueContext): number {
  const towns = citiesOf(ctx.state, ctx.playerId);
  if (radius <= 1 || towns.length === 0) return 0;
  let free = 0;
  for (const city of towns) {
    const centre = getTileAt(ctx.state.map, city.col, city.row);
    if (!centre) continue;
    for (const tile of mapRange(ctx.state.map, tileHex(centre), radius)) {
      if (wrappedDistance(ctx.state.map, tileHex(centre), tileHex(tile)) <= 1) continue;
      const owner = tileOwnerPlayerId(ctx.state, tile.col, tile.row);
      if (owner === null || owner === ctx.playerId) free += 1;
    }
  }
  return free / towns.length;
}

/**
 * **Is this empire's own walk already carrying the gated clause?** — the reading
 * a `conditionRule` is priced by.
 *
 * The condition is the simulation's (`liveEffects` evaluates it under
 * `conditionDepth`, the one stated cut), and this file may not ask it
 * hypothetically. What it *can* do is ask the same question of the same board,
 * which is what these five arms are: every one reads the fold the evaluator
 * reads, and the two cannot disagree about a board they are both looking at.
 *
 * `keepingRite` and `atWarWithOpusBuilder` walk the towns or the wars; the
 * rest are folds and register lookups, already hoisted onto the context or
 * memoised.
 */
function conditionIsLive(
  when: Extract<CardEffect, { kind: 'conditionRule' }>['when'],
  ctx: ValueContext,
): boolean {
  switch (when.test) {
    case 'cityCountAtMost':
      return ctx.cities <= when.value;
    case 'cityCountAtLeast':
      return ctx.cities >= when.value;
    case 'authorityNegative':
      return authorityOf(ctx.state, ctx.playerId) < 0;
    case 'authorityPositive':
      return authorityOf(ctx.state, ctx.playerId) > 0;
    case 'happinessNegative':
      return happinessOf(ctx.state, ctx.playerId) < 0;
    case 'happinessNonnegative':
      return happinessOf(ctx.state, ctx.playerId) >= 0;
    case 'atWar': {
      // The register itself, which is the whole of why this reading is honest:
      // the wild is never in it, so raiders cannot open a war clause.
      for (const war of ctx.state.wars) {
        if (war.a !== ctx.playerId && war.b !== ctx.playerId) continue;
        const other = war.a === ctx.playerId ? war.b : war.a;
        if (when.withEmpire !== true || !isIndependentSeat(ctx.state, other)) return true;
      }
      return false;
    }
    case 'atPeace': {
      // The exact complement of the arm above it, off the same register and for
      // its reason: a realm that has burnt a hundred camps and signed nothing is
      // at peace, so The Long Peace prices at what the rule will actually pay.
      for (const war of ctx.state.wars) {
        if (war.a === ctx.playerId || war.b === ctx.playerId) return false;
      }
      return true;
    }
    case 'keepingRite': {
      // Through `cityRite`, the simulation's own reading of what a town is
      // keeping — the same predicate the gate itself goes through, so the bot
      // prices The Rite of the Sky by exactly the fires the rule will see.
      for (const city of ctx.state.cities) {
        if (city.ownerId !== ctx.playerId) continue;
        if (cityRite(ctx.state, city) !== null) return true;
      }
      return false;
    }
    case 'atWarWithOpusBuilder': {
      // The simulation's own reading of who is raising the Opus.
      for (const war of ctx.state.wars) {
        if (war.a !== ctx.playerId && war.b !== ctx.playerId) continue;
        const rival = war.a === ctx.playerId ? war.b : war.a;
        if (opusCityOf(ctx.state, rival) !== null) return true;
      }
      return false;
    }
    case 'rivalHoldsMoreTowns': {
      // The simulation's own reading: the empires this seat has met, against
      // the towns it holds now.
      const seat = ctx.state.players[ctx.playerId];
      if (!seat) return false;
      return seat.metSeats.some((other) => citiesOf(ctx.state, other).length > ctx.cities);
    }
    case 'noMetEmpireAhead':
      // Batch DT6, The Directorate of Arms: the simulation's own reading, so the
      // bot prices the strength only while the seat is not behind an empire it
      // has met.
      return noMetEmpireAhead(ctx.state, ctx.playerId);
    case 'knowsUniqueTech':
      // Batch R3, The Kept Secret: the simulation's own reading, so the bot
      // prices the capital's shares only while the rule pays them.
      return knowsUniqueTech(ctx.state, ctx.playerId);
    case 'technologyThisTurn':
      return ctx.state.players[ctx.playerId]?.technologyTurn === ctx.state.turn;
    default:
      return unreadCondition(when);
  }
}

/** `when` is `never`: a member added to `EmpireCondition` stops this compiling. */
function unreadCondition(_when: never): boolean {
  return false;
}

// --- the deck, as the engines read it ---------------------------------------

/** A count asked with no payout to read. `RENOWN_PROBE`'s twin, one file over. */
function countProbe(
  ctx: ValueContext,
  count: CardPaysEffect['count'],
  voice?: CardPaysEffect['voice'],
): number {
  return countOf(ctx.state, ctx.playerId, '' as CardId, {
    kind: 'pays',
    where: 'empire',
    basis: 'count',
    count,
    // The voice a `buildingsSupplying` count counts the suppliers of (The
    // Royal Tutors' science, batch R2d). Absent counts nothing, as it does on
    // the row.
    voice,
    to: 'authority',
    amount: 0,
  });
}

/** Every effect on every Order this empire currently has in a chair. */
function slottedOrderEffects(ctx: ValueContext): CardEffect[] {
  const sc = statecraftOf(ctx.state, ctx.playerId);
  if (sc === undefined) return [];
  const list: CardEffect[] = [];
  for (const slot of sc.slots) {
    if (!slot || !isOrderId(slot.card)) continue;
    for (const effect of orderDef(slot.card).effects) list.push(effect);
  }
  return list;
}

/** Price the current lines that the building or capital selector would raise. */
function targetedYieldAmplifierWorth(
  amplifier: Extract<CardEffect, { kind: 'cardYieldAmplifier' }>,
  ctx: ValueContext,
  recurringOnly = false,
): number {
  let worth = 0;
  for (const { card, effect } of liveEffects(ctx.state, ctx.playerId)) {
    if (recurringOnly && effect.kind === 'windfallRider') continue;
    if (!yieldAmplifierReads(amplifier, card, effect)) continue;
    worth += Math.max(0, scoreEffects([effect], ctx, card)) * amplifiedTownShare(amplifier.scope, effect, ctx);
  }
  return ((amplifier.percent ?? 0) / 100) * worth;
}

/**
 * The share of a line's towns that an amplifier's own scope admits too (The
 * Municipal Charters' towns of 9 or fewer citizens). One for an amplifier with
 * no scope. A count of towns and not of their sizes, which is close enough: the
 * lines it raises pay each small town alike.
 */
function amplifiedTownShare(scope: CityScope | undefined, effect: CardEffect, ctx: ValueContext): number {
  if (scope === undefined || effect.kind !== 'pays') return 1;
  const both: CityScope = effect.scope === undefined ? scope : { test: 'all', of: [scope, effect.scope] };
  const reached = effect.where === 'capital' ? capitalAdmits : townsAdmitting;
  const paid = reached(ctx, effect.scope);
  return paid <= 0 ? 0 : Math.min(1, reached(ctx, both) / paid);
}

/**
 * **How many line instances an amplifier would find**, in one voice — the count
 * that makes the additive engine worth anything at all.
 *
 * Read off the deck the seat is holding, in the shapes the evaluator actually
 * pays per line: a per-town line is one per town **the line's own scope admits**,
 * an empire line is one, a hex line is one per worked hex it lands on — the same
 * counts `scoreEffect`'s `pays` arm uses since batch X2, so a card's own ground
 * and an amplifier's reading of it agree. They have to: an amplifier priced off
 * a line count the amplified card does not believe in is two files disagreeing
 * about the same deck.
 */
function amplifiedLines(ctx: ValueContext, voice: Voice): number {
  let lines = 0;
  for (const effect of slottedOrderEffects(ctx)) {
    if (effect.kind !== 'pays') continue;
    if ((effect.basis ?? 'flat') === 'flat') {
      if ((bagOf(effect)[voice] ?? 0) <= 0) continue;
      if (effect.where === 'city') lines += townsAdmitting(ctx, effect.scope);
      else if (effect.where === 'empire') lines += 1;
      else if (effect.where === 'capital') lines += capitalAdmits(ctx, effect.scope);
      else if (effect.where === 'hex') lines += workedHexesAdmitting(ctx, effect);
    } else if (effect.basis === 'count') {
      if (effect.stage !== undefined || effect.to !== voice) continue;
      if ((effect.amount ?? 0) <= 0) continue;
      if (effect.where === 'city') lines += townsAdmitting(ctx, effect.scope);
      else if (effect.where === 'capital') lines += capitalAdmits(ctx, effect.scope);
      else lines += 1;
    }
  }
  return lines;
}

/** A periodic clock, with a shortener taken off it. The simulation's floor. */
function periodicPeriodOf(effect: CardPeriodicEffect, shorten: number): number {
  return Math.max(2, Math.floor(effect.everyTurns) - shorten);
}

/**
 * **What one firing of a periodic boon pays**, in this empire's own money.
 *
 * The count is the simulation's (`countOf`, through the row's own probe), so a
 * boon quoted "per faith building" is priced by the faith buildings this empire
 * has actually raised — `explainCounted`'s first rule, one shape over.
 */
function periodicWorth(effect: CardPeriodicEffect, ctx: ValueContext): number {
  // The Landsturm: the units it raises, priced as a grant of the same units.
  if (effect.unit !== undefined) {
    return firingPoints(windfallGrantWorth({ unit: effect.unit, toEveryTown: effect.toEveryTown ?? true }, ctx, 'periodic'));
  }
  if (effect.pays === undefined) return 0;
  const each = effect.amount ?? 1;
  let figure = Math.floor(effect.amount ?? 0);
  if (effect.count !== undefined) {
    const per = effect.per === undefined || effect.per <= 0 ? 1 : effect.per;
    let times = Math.floor(
      countOf(ctx.state, ctx.playerId, '' as CardId, periodicProbe(effect)) / per,
    );
    if (effect.max !== undefined) times = Math.min(times, effect.max);
    figure = Math.max(0, times) * each;
  }
  if (figure === 0) return 0;
  if (effect.pays === 'freeRerolls') {
    return figure * explainRerollCost(ctx.state, ctx.playerId, 'order', 'faith', true).total * voiceWeight(ctx, 'faith');
  }
  return voiceWeight(ctx, effect.pays) * figure;
}

// --- the stamp's books: what a card changes about a turn ---------------------

/**
 * **The whole of what this empire makes in a turn**, in the nine channels an
 * appraisal in this file knows how to weigh — batch F2's `V`
 * (`docs/fewer-things-plan.md`, row F2).
 *
 * Six of them are the empire's own per-turn books: every town's total plus the
 * fold of the empire's own lines (`readEmpire`, the headline the top bar prints
 * and the turn banks). The other three are the standing readings the card arms
 * already weigh: what the empire earns in renown a turn, and where its two meters
 * stand. Nothing is estimated and no stand-in appears anywhere in it.
 *
 * **The headline, not the base rate** (bot batch BP3). This read
 * `foldEmpireRates` and added the cards' empire lines to it, staged on their own.
 * The stage floors once over the whole fold, so two halves staged apart could
 * part from the turn's books by a coin or a beaker, and the bot's price of a card
 * then parted from the card's stamp. The headline is the very sum
 * `explainCardImpact` folds, so the two now agree to the last digit
 * (`test/sim/aiCardStamp.slow.test.ts`).
 */
interface DeckReading {
  food: number;
  production: number;
  gold: number;
  science: number;
  culture: number;
  faith: number;
  renown: number;
  happiness: number;
  authority: number;
}

/** The nine channels, read off one board. See `stampReadingOf`. */
function deckReading(state: GameState, playerId: number): DeckReading {
  const books = readEmpire(state, playerId).totals;
  return {
    food: books.food,
    production: books.production,
    gold: books.gold,
    science: books.science,
    culture: books.culture,
    faith: books.faith,
    renown: renownPerTurn(state, playerId),
    happiness: happinessOf(state, playerId),
    authority: authorityOf(state, playerId),
  };
}

/**
 * The difference between two readings, weighted — **the** printed arithmetic of
 * a marginal reading, and the reason the total and the breakdown cannot disagree:
 * the value of the reading *is* the fold of these terms, so a channel that moved
 * is a line a reader of the feed can see.
 *
 * The two meters are weighed at `meterWeight` and the renown at `weights.renown`,
 * which is exactly what the flat card arms above weigh them at — the whole point
 * of the reading is that it changes *what* is counted, never *how* it is priced.
 */
function readingTerms(before: DeckReading, after: DeckReading, ctx: ValueContext): ValueTerm[] {
  const terms: ValueTerm[] = [];
  for (const voice of VOICES) {
    const delta = after[voice] - before[voice];
    if (delta === 0) continue;
    const weight = voiceWeight(ctx, voice);
    terms.push({
      label: `${voice} ${signed(delta)} a turn × ${round(weight)} ${weightWords(ctx, voice)}`,
      value: delta * weight,
    });
  }
  const renown = after.renown - before.renown;
  if (renown !== 0) {
    terms.push({
      label: `renown ${signed(renown)} a turn × ${round(ctx.ai.weights.renown)}`,
      value: renown * ctx.ai.weights.renown,
    });
  }
  for (const meter of ['happiness', 'authority'] as const) {
    const delta = after[meter] - before[meter];
    if (delta === 0) continue;
    terms.push({
      label: `${meter} ${signed(delta)} × ${meterWords(ctx, meter)}`,
      value: delta * meterWeight(ctx, meter),
    });
  }
  return terms;
}

/**
 * **Which card this is to the stamp**, or `null` for a card the bot does not
 * stamp (bot batch BP3, `docs/flags.md` (ooooooo), the B8 ruling).
 *
 * Three classes are stamped:
 *
 *   · an **Order** that may take a chair. A Boon, a charter and a commission
 *     already met never sit (`neverSeatedError`, the card half of the slot
 *     command's gate), so a stamp that seated one would read a council the
 *     game can never hold. The ruling keeps the bot's own reading for them;
 *   · a **Doctrine**, held for the rest of the game on the ghost the command
 *     would leave (`ghostSeatUnderDoctrine`);
 *   · a **belief**: a pantheon god, which is the seat's own, and since bot batch
 *     BP5 a follower or enhancer belief of the religion the seat founded. The
 *     sim's stamp puts that belief on the religion's shelf, so a follower belief
 *     is paid only in the towns that follow now (fault B7). The towns the faith
 *     can expect to hold beyond those are the bot's own reading
 *     (`explainBeliefBeyond`). A seat with no religion has no shelf, and the
 *     stamp has no pair for it.
 *
 * A government is not stamped: its stamp is the whole adoption, the council
 * re-seated with it, and `adoptionTable` (`council.ts`) prices the signature and
 * the new chairs as two terms of its own.
 */
function stampSubject(id: CardId, ctx: ValueContext): CardImpactSubject | null {
  if (isOrderId(id)) {
    const sc = statecraftOf(ctx.state, ctx.playerId);
    if (sc === undefined || neverSeatedError(sc, id) !== null) return null;
    return { kind: 'order', id };
  }
  if (isDoctrineId(id)) return { kind: 'doctrine', id };
  if (isBeliefId(id)) return { kind: 'belief', id };
  return null;
}

/**
 * The empire's books on the two boards of one card's stamp, and the chair an
 * Order takes there. See `explainCardStamp`.
 */
interface StampReading {
  before: DeckReading;
  after: DeckReading;
  chair?: number;
}

/**
 * **The books on the stamp's two boards**, remembered on the economy clock.
 *
 * The two boards are the simulation's own (`cardImpactWorlds`, `cardImpact.ts`):
 * the card in the first empty chair that fits it, or in a chair added at the end
 * of the council, and never in the chair of a card it would push out (fault B4
 * of the audit). A seated card is read the other way round, with its chair
 * emptied and the council re-seated as the unslot command would leave it.
 *
 * **Why the economy clock cannot go stale here.** Each board is `state` itself
 * or a shallow copy of it with one seat's council, pantheon or Doctrines changed.
 * So both readings are functions of what `state` holds, and of nothing else:
 * the towns, the ground, the law, the banks and the pieces that the slate's
 * tenants fold. Every write to any of that moves the economy clock where it
 * happens, and every command that changes a council or a pantheon is an
 * economy command (`COMMAND_CLOCKS`, `commands.ts`). A reading taken under one
 * stamp of that clock is therefore the reading any later ask under the same
 * stamp would take. The shadow check (`setSlateShadow`) recomputes every hit
 * and fails on a difference; `test/sim/aiCardStamp.test.ts` runs a bot game
 * under it.
 *
 * The weights are not in the memo. A reading is weighed by the context that
 * asks for it, so the want book's prior and the seat's live prices share one
 * reading of the boards.
 */
function stampReadingOf(ctx: ValueContext, id: CardId): StampReading | null {
  const subject = stampSubject(id, ctx);
  if (subject === null) return null;
  // **Kept for the sitting** (bot batch BP15, stage 2; BP14's "stamps kept for
  // the sitting"). A slotting, a purchase or a build order moves the economy
  // clock, and every card was then stamped again on two boards at the next
  // council decision: on seed 999's turns 120 to 123, 85 of 255 stamps were a
  // card stamped again in the same sitting. In a sitting each card's stamp is
  // now the one taken at its first ask. How play can differ: a card stamped
  // before the seat seated another card, bought a building or changed a build
  // is priced on the books as they were then, so a card that pays more (or
  // less) beside the one just seated is not seen to until the next sitting. A
  // kept stamp whose chair another card has taken since is read again, so no
  // card is priced in a chair it can no longer have. The treasury is never read
  // off a stamp: what a purchase can afford is read on the live board
  // (`bankSpend`).
  const sitting = ctx.sitting;
  if (sitting === undefined) return economyStampReading(ctx, id, subject);
  let held = SITTING_STAMPS.get(sitting);
  if (held === undefined) {
    held = new Map();
    SITTING_STAMPS.set(sitting, held);
  }
  if (held.has(id)) {
    const kept = held.get(id) ?? null;
    // A stamp names the chair the card would take. When another card has taken
    // that chair since, the kept reading would price this card in a chair it can
    // no longer have (a chair that reads a card twice, say), so it is read again.
    if (kept === null || !chairTakenByAnother(ctx, id, kept.chair)) return kept;
  }
  const reading = economyStampReading(ctx, id, subject);
  held.set(id, reading);
  return reading;
}

/** Does another card now sit in the chair a kept stamp named for this card? */
function chairTakenByAnother(ctx: ValueContext, id: CardId, chair: number | undefined): boolean {
  if (chair === undefined) return false;
  const sc = statecraftOf(ctx.state, ctx.playerId);
  const slot = sc?.slots[chair];
  return slot !== undefined && slot !== null && slot.card !== id;
}

/** The card stamps kept for a sitting, by card. Lookup only; nothing iterates it. */
const SITTING_STAMPS = new WeakMap<SittingKey, Map<CardId, StampReading | null>>();

/** `stampReadingOf`'s reading on the economy clock, for a context with no sitting and for a sitting's first ask. */
function economyStampReading(ctx: ValueContext, id: CardId, subject: CardImpactSubject): StampReading | null {
  const state = ctx.state;
  const playerId = ctx.playerId;
  return slateMemo(state, 'economy', 'botCardStamp', `${playerId}:${id}`, () => {
    const worlds = cardImpactWorlds(state, playerId, subject);
    if (worlds === null) return null;
    const reading: StampReading = {
      before: booksOf(worlds.without, state, playerId),
      after: booksOf(worlds.with, state, playerId),
    };
    if (worlds.chair !== undefined) reading.chair = worlds.chair;
    return reading;
  });
}

/**
 * The nine channels of one board. The real board's are remembered on the
 * economy clock, because every stamp on it reads them; a ghost board is read
 * once and dropped with the stamp that built it.
 */
function booksOf(board: GameState, real: GameState, playerId: number): DeckReading {
  if (board !== real) return deckReading(board, playerId);
  return slateMemo(real, 'economy', 'botBooks', String(playerId), () => deckReading(real, playerId));
}

/**
 * **The chair a stamped Order takes on its stamp's board**, or `null` for a card
 * the bot prices with its own readings. The seat logic (`slotPairTerms`,
 * `council.ts`) asks it because a stamp already counts the chair it reads the
 * card in: a seated card is read in its own chair, and a chair that reads a card
 * twice is in that card's stamp.
 */
export function cardStampChair(ctx: ValueContext, id: CardId): number | null {
  const reading = stampReadingOf(ctx, id);
  if (reading === null) return null;
  return reading.chair ?? null;
}

/** One seat's Statecraft, replaced, on a board that shares everything else. */
function rewritten(
  state: GameState,
  playerId: number,
  sc: PlayerStatecraft,
): GameState {
  const players = state.players.map((player) =>
    player.id === playerId ? { ...player, statecraft: sc } : player,
  );
  return { ...state, players };
}

/**
 * **The shapes the bot's own walk cannot read at all**: the register batch F2
 * turns on. A card that carries one is priced by its stamp (`explainCardStamp`)
 * even where the bot otherwise walks its effects, as when it prices a whole pool
 * for the draft plan (see `CardReading`).
 *
 * Each of the four multiplies something that is already on the board and is
 * therefore worth what the board makes it worth, never what a row alone says:
 *
 *   · `cardYieldAmplifier` — the deck engine. Its lines are the *other* slotted
 *     Orders', so a card counted per town, a card scoped to the capital and a
 *     card dressing hexes all pay differently, and only the fold knows which;
 *   · `buildingYieldPercent` — the category payoff, which is worth a share of
 *     shelves this empire has actually raised, staged and floored by the town's
 *     own percentages (and composed with any `appliedLast` doubler already
 *     slotted, which no reading of one row could see);
 *   · `cityRenownPercent` — the same sentence in the renown channel;
 *   · `effectAmplifier`, and only where its target is a figure the per-turn books
 *     carry (see `foldReadsAmplifier`). **The Exchequer** is this clause: batch F
 *     named it the deck's clearest trade payoff and the one the bot most
 *     under-priced, because it fell to `score.unknownEffect` — six points for
 *     doubling every caravan in the realm.
 *
 * Everything else keeps the arm it has, and three of them by explicit ruling:
 * `periodic` and `periodShorten` pay a **windfall** rather than a rate, so the
 * per-turn books cannot see them at all; `slotPosition` is priced as the doubled
 * card's own reading, which is the brief's own sentence and reaches the half of a
 * card (combat, rules) no yield fold carries.
 */
function foldReadEngine(effect: CardEffect): boolean {
  switch (effect.kind) {
    case 'cardYieldAmplifier':
    case 'buildingYieldPercent':
    case 'cityRenownPercent':
      return true;
    case 'effectAmplifier':
      return foldReadsAmplifier(effect.target);
    case 'rule':
      // **The Capitulations' loans** (Commerce batch T5; read here since batch
      // T9). Each foreign town holding the seat's paying post lends it a
      // luxury at the loan's share, and the happiness meter and the luxury yields
      // carry the loan, so the books see exactly what the rule adds. It is the luxury fold, read with the card and without.
      return effect.rule === 'postsLendLuxuries' || effect.rule === 'postsHoldEveryLuxury';
    default:
      return false;
  }
}

/**
 * Which `AmplifierTarget`s land in the per-turn books. **Six** do since Commerce
 * batch T9, which adds the copies lent away (The Commenda). The first five are
 * a route's pay, a founder's trickle, the two luxury readings (which are
 * happiness) and, since batch H2, the roads' own coin: `connectionYields` is folded into
 * `explainEmpireGold`'s connection line, which is inside `goldPerTurn`, so the
 * fold reads it exactly. No Order or Doctrine carries that one today — the two
 * live rows are a technology's and a great person's, and neither class is
 * stamped (`stampSubject`), so it moves no board; it is here because the
 * register is a statement about *where a figure lives*, not about which rows
 * happen to use it.
 *
 * `riteDuration` and `greatPersonAct` do not: the first moves the turn a blessing
 * is stamped to expire on, which is not a rate and never appears in a reading of
 * one, and the second is a lump this file does not price. Both keep
 * `score.unknownEffect`, which is honest.
 */
function foldReadsAmplifier(target: string): boolean {
  return (
    target === 'routeYields' ||
    target === 'luxuryHappiness' ||
    target === 'luxuryDuplicates' ||
    target === 'luxuryCounts' ||
    target === 'connectionYields' ||
    // The Commenda (Commerce batch T5; read here since batch T9): a copy lent
    // away still counts as a share of a copy, so the counts, the happiness
    // and the luxury yields in the books move with it.
    target === 'lentLuxuryCopies'
  );
}

/** Does this row carry a shape the marginal reading is for? See `foldReadEngine`. */
export function hasFoldReadEngine(effects: readonly CardEffect[]): boolean {
  for (const effect of effects) {
    if (foldReadEngine(effect)) return true;
  }
  return false;
}

/**
 * **What a card pays now, read on the empire's books with the card in place**
 * (bot batch BP3, `docs/flags.md` (ooooooo), the B8 ruling), or `null` for a
 * card the bot does not stamp (`stampSubject`) or that the stamp has no pair for.
 *
 * The user asked whether the bot's card prices could be worked out by the
 * simulation itself, and the ruling taken from that is this reading: where the
 * sim can stamp a card on a copy of the seat's state, the bot takes that figure
 * as the card's pay now. The two boards are the card stamp's own
 * (`cardImpactWorlds`), and the figure is the difference between the nine
 * channels this file weighs (`deckReading`): the six voices of the empire's
 * books, renown a turn, and the two meters. So a percentage is read off the
 * yield it multiplies (fault B3), an engine in a full council is read in a chair
 * of its own and benches nothing (fault B4), and a route's ends, a line paid per
 * neighbour and a share of unimproved hexes are read where the rules pay them
 * (fault B8). A card shape added tomorrow is read the same way the day it lands.
 *
 * The six voices and the two meters are exactly the stamp's fold
 * (`foldCardImpact` of `explainCardImpact`); `test/sim/aiCardStamp.slow.test.ts`
 * holds the two equal over recorded positions. Renown is the one channel the
 * card's face does not print, and it is read here on the same two boards.
 *
 * The hammer premium is added on the hammers the books found, as for every
 * other candidate that raises production (`hammerTerm`): the production channel
 * has already paid the table's weight, and the premium is the difference.
 */
export function explainCardStamp(ctx: ValueContext, id: CardId): Appraisal | null {
  const reading = stampReadingOf(ctx, id);
  if (reading === null) return null;
  const terms = readingTerms(reading.before, reading.after, ctx);
  const hammers = hammerTerm(reading.after.production - reading.before.production, ctx);
  if (hammers !== null) terms.push(hammers);
  return appraise(terms);
}

/**
 * **What a whole council pays, against the one this seat has now** (step 6 of
 * `docs/plans/bot-decision-forecasts.md`).
 *
 * A card's stamp answers for one card beside the present council. It can add a
 * chair that the seat does not have, so it cannot say what a swap loses. Here
 * `after` is the seat as the commands would leave it, with the old card gone
 * and the rest of the council moved as the rules move it. The books of the two
 * empires are compared whole. So a happiness card that leaves also takes what
 * another card was paying for that happiness.
 *
 * The part the books cannot show (`explainBeyondStamp`) is added for each card
 * that comes in and taken off for each card that goes out, and so is a
 * government's when it changes. A card in a chair that counts twice is counted
 * as the present board counts that chair.
 *
 * Each council is read once for a stamp of the economy clock. The key is what a
 * council change can alter: the government, the cards in the chairs and the
 * cards held.
 */
export function explainCouncilChange(ctx: ValueContext, after: Player): Appraisal {
  const state = ctx.state;
  const now = playerById(state, ctx.playerId);
  if (now === undefined) return appraise([]);
  const old = now.statecraft;
  const sc = after.statecraft;
  const key = [
    now.id,
    sc.government,
    sc.slots.map((slot) => slot?.card ?? '-').join(','),
    // The same arrangement can earn different rewards on the way there.
    sc.tallies.map(row => `${row.card}=${row.count}`).join(','),
    sc.orders.length,
    sc.orders[sc.orders.length - 1] ?? '-',
  ].join(':');
  const books = slateMemo(state, 'economy', 'botCouncil', key, () =>
    deckReading({ ...state, players: state.players.map((seat) => (seat.id === after.id ? after : seat)) }, now.id),
  );
  const before = booksOf(state, state, now.id);
  const terms = readingTerms(before, books, ctx);
  const hammers = hammerTerm(books.production - before.production, ctx);
  if (hammers !== null) terms.push(hammers);
  const unseen = (id: CardId, times: number): number =>
    times * explainBeyondStamp(anyCardDef(id).effects ?? [], ctx, id).total;
  const count = (seat: PlayerStatecraft): Map<OrderId, number> => {
    const seated = new Map<OrderId, number>();
    seat.slots.forEach((slot, chair) => {
      if (slot !== null && isOrderId(slot.card)) seated.set(slot.card, chairReadingsAt(state, now.id, chair));
    });
    return seated;
  };
  const had = count(old);
  const has = count(sc);
  for (const [id, times] of has) {
    const gain = times - (had.get(id) ?? 0);
    const value = gain === 0 ? 0 : unseen(id, gain);
    if (value !== 0) terms.push({ label: `${anyCardDef(id).name}: what the books cannot show`, value });
  }
  for (const [id, times] of had) {
    const value = has.has(id) ? 0 : unseen(id, -times);
    if (value !== 0) terms.push({ label: `${anyCardDef(id).name} leaves: what the books cannot show`, value });
  }
  if (sc.government !== old.government) {
    const value = unseen(sc.government, 1) - unseen(old.government, 1);
    if (value !== 0) terms.push({ label: 'the governments: what the books cannot show', value });
  }
  return appraise(terms);
}

/**
 * **What the empire's books gain between two boards that share its cards**: the
 * reading for a change that is no card, such as a patronage or a town that turns
 * to the seat's religion (step 7 of `docs/plans/bot-decision-forecasts.md`).
 *
 * `with` and `without` build the two boards, and one of them is usually the real
 * one. The difference is read once for a stamp of the economy clock, and `key`
 * names the change.
 */
export function explainBooksGain(
  ctx: ValueContext,
  key: string,
  without: () => GameState,
  withIt: () => GameState,
): Appraisal {
  const { state, playerId } = ctx;
  const read = slateMemo(state, 'economy', 'botBooksGain', `${playerId}:${key}`, () => ({
    before: booksOf(without(), state, playerId),
    after: booksOf(withIt(), state, playerId),
  }));
  const terms = readingTerms(read.before, read.after, ctx);
  const hammers = hammerTerm(read.after.production - read.before.production, ctx);
  if (hammers !== null) terms.push(hammers);
  return appraise(terms);
}

/**
 * **How a card is read: by its stamp, or by the bot's own walk of its effects**
 * (bot batch BP3).
 *
 *   · `'stamp'`: a decision about this card: an offer the seat is answering, a
 *     chair it is filling, a council it is choosing. A card the bot stamps
 *     (`stampSubject`) is its stamp plus what a stamp cannot see
 *     (`explainBeyondStamp`).
 *   · `'walk'`: an estimate over a whole pool: the draft plan's expected best
 *     card and a reroll's, which price every card the decks could
 *     still deal. A stamp costs one sweep of the empire's towns, and a pool is
 *     forty cards or more, so the walk prices these as it always did. The one
 *     exception is a card the walk cannot read at all (`hasFoldReadEngine`),
 *     which is stamped in both readings, as it was before this batch.
 *
 * `docs/plans/performance-pass-2026-11-06.md`, "Bot batch BP3", has the cost.
 */
export type CardReading = 'stamp' | 'walk';

/**
 * **A card's effects, in the one currency**: its stamp and what a stamp cannot
 * see where the card is stamped, and the bot's walk of its effects elsewhere.
 * See `CardReading` for which reading a caller gets.
 *
 * A stamped card is the sum of two terms: what it pays now (`explainCardStamp`)
 * and what the stamp cannot see (`explainBeyondStamp`). A card the bot does not
 * stamp, or one the stamp has no pair for, is walked (`explainEffects`).
 *
 * A commission's reward and a technology charter's technology are added after
 * either reading. Both are one-time lumps on a forecast, which a stamp of a
 * turn's books cannot see.
 */
export function explainCardEffects(
  id: CardId,
  effects: readonly CardEffect[],
  ctx: ValueContext,
  reading: CardReading = 'walk',
): Appraisal {
  // **Kept for the decision** (bot batch BP14, `decisionMemo.ts`): the same card
  // on the same context and the same effects, asked again inside one decision,
  // is the price already taken. The key is the context (by identity), the card,
  // the reading and the effects list (by identity, or both empty).
  const kept = keptOn(CARD_PRICES_KEPT, ctx);
  if (kept === null) return freshCardEffects(id, effects, ctx, reading);
  const key = `${id}|${reading}`;
  const held = kept.get(key);
  decisionMemoTally.cardAsked += 1;
  if (held !== undefined && sameEffects(held.effects, effects)) {
    decisionMemoTally.cardKept += 1;
    if (decisionMemoShadow()) shadowKept('card price', key, held.appraisal, freshCardEffects(id, effects, ctx, reading));
    return held.appraisal;
  }
  const appraisal = freshCardEffects(id, effects, ctx, reading);
  kept.set(key, { effects, town: undefined, appraisal });
  return appraisal;
}

/**
 * **One decision's kept prices, on one context** (bot batch BP14): the
 * `decisionMemo.ts` epoch and the board's revision they were taken at, and the
 * prices by the guards open when each was taken (`keepingScope`) and then by
 * key. A new epoch or revision starts an empty table. Maps for lookup only;
 * nothing iterates them.
 */
interface KeptPrices {
  epoch: number;
  revision: number;
  byScope: Map<string, Map<string, KeptPrice>>;
}
interface KeptPrice {
  effects: readonly CardEffect[];
  town: City | undefined;
  appraisal: Appraisal;
}
const CARD_PRICES_KEPT = new WeakMap<ValueContext, KeptPrices>();
const EFFECT_PRICES_KEPT = new WeakMap<ValueContext, KeptPrices>();

/**
 * This context's table for the current decision and the guards open now, or
 * `null` outside a decision.
 */
function keptOn(memo: WeakMap<ValueContext, KeptPrices>, ctx: ValueContext): Map<string, KeptPrice> | null {
  const epoch = keepingEpoch();
  if (epoch === 0) return null;
  let held = memo.get(ctx);
  if (held === undefined || held.epoch !== epoch || held.revision !== ctx.state.revision) {
    held = { epoch, revision: ctx.state.revision, byScope: new Map() };
    memo.set(ctx, held);
  }
  const scope = keepingScope();
  let table = held.byScope.get(scope);
  if (table === undefined) {
    table = new Map();
    held.byScope.set(scope, table);
  }
  return table;
}

/** The same effects list: the same array, or two empty ones (`?? []` builds a new one each ask). */
function sameEffects(a: readonly CardEffect[], b: readonly CardEffect[]): boolean {
  return a === b || (a.length === 0 && b.length === 0);
}

/** The shadow check of a kept price (`setDecisionMemoShadow`): throws when the fresh price differs. */
function shadowKept(what: string, key: string, held: Appraisal, fresh: Appraisal): void {
  const was = JSON.stringify(held);
  const now = JSON.stringify(fresh);
  if (was === now) return;
  throw new Error(`decision memo shadow: the kept ${what} for ${key} is stale\n  kept:  ${was.slice(0, 300)}\n  fresh: ${now.slice(0, 300)}`);
}

/** `explainCardEffects`' reading, taken fresh. */
function freshCardEffects(
  id: CardId,
  effects: readonly CardEffect[],
  ctx: ValueContext,
  reading: CardReading,
): Appraisal {
  const stamped = reading === 'stamp' || hasFoldReadEngine(effects) ? explainStampFirst(id, effects, ctx) : null;
  // A follower or enhancer belief is always priced as a choice (bot batch BP5):
  // nothing asks the price of one the religion already holds.
  const own =
    stamped ?? (isFaithShelfBelief(id) ? explainBeliefChoice(id, ctx, effects) : explainEffects(effects, ctx, id));
  // **A commission is priced as its reward** (Dominion batch D16). Its row
  // usually carries no effects, so without this term every commission was
  // worth nothing to a bot. A card that is not a commission returns its own
  // appraisal untouched, so no other price moves.
  const commission = isOrderId(id) ? explainCommission(id, ctx) : null;
  // **A technology charter is priced as what knowing the technology gives**
  // (Scientific batch S13). Its row carries no effects and never takes a
  // chair, so without this term every charter was worth nothing to a bot.
  const charter = isOrderId(id) ? explainCharter(id, ctx) : null;
  if (commission === null && charter === null) return own;
  const terms: ValueTerm[] = [];
  if (own.terms.length > 0) terms.push(nest('its own effects', own));
  if (commission !== null) terms.push(nest('what meeting the commission pays', commission));
  if (charter !== null) terms.push(nest('what knowing its technology gives', charter));
  return appraise(terms);
}

/**
 * The stamp and what it cannot see, as two terms, or `null` when the card is
 * not stamped. See `explainCardEffects`.
 */
function explainStampFirst(id: CardId, effects: readonly CardEffect[], ctx: ValueContext): Appraisal | null {
  const stamp = explainCardStamp(ctx, id);
  if (stamp === null) return null;
  const terms: ValueTerm[] = [nest('what it pays now, on the empire’s books with the card in place', stamp)];
  const beyond = isFaithShelfBelief(id) ? explainBeliefBeyond(id, effects, ctx) : explainBeyondStamp(effects, ctx, id);
  if (beyond.terms.length > 0) terms.push(nest('what the books cannot show', beyond));
  return appraise(terms);
}

/**
 * **What a stamp cannot see, in the bot's own readings** (bot batch BP3).
 *
 * The ruling keeps the bot's readings for four things only: the rates of moments
 * still to come, growth, one-time lumps, and cards that cannot be seated. This
 * is the first two, effect by effect; the lumps are `explainCommission`,
 * `explainCharter` and `onDraftWorth`, and the cards that cannot sit are walked
 * whole (`stampSubject`).
 *
 * Each effect gets one of three answers from `beyondTheStamp`:
 *
 *   · **the stamp sees all of it**: a line on the books now, with no promise in
 *     the bot's reading of it. No term;
 *   · **the stamp sees its pay now, and the bot reads its growth**: the towns
 *     and shelves the tech chains promise, the counts still to come, a stand-in
 *     for later cards. The term is the bot's walk of the effect less the same walk
 *     on a context that reads the board as it is today (`todayContext`), so the
 *     part the stamp already holds is never priced twice;
 *   · **the stamp sees none of it**: a rider, a combat line, a rule of play, an
 *     unlock, a chair still empty. The term is the bot's walk of the effect.
 *
 * `test/sim/aiCardStamp.slow.test.ts` checks the split: a card the bot reads as
 * wholly unseen must leave the books where they were, and a card of lines the
 * books show must cost exactly its stamp.
 */
export function explainBeyondStamp(
  effects: readonly CardEffect[],
  ctx: ValueContext,
  card?: CardId,
): Appraisal {
  const terms: ValueTerm[] = [];
  for (const effect of withBestFaithBuildingRule(effects, ctx)) {
    const term = beyondTheStamp(effect, ctx, card);
    if (term !== null && term.value !== 0) terms.push(term);
  }
  return appraise(terms);
}

/**
 * **How much of one effect the stamp can see**: the classification behind
 * `explainBeyondStamp`.
 *
 *   · `'books'`: it pays the empire's books now, and the stamp holds all of
 *     that; only a promise in the bot's walk of it is left to price;
 *   · `'none'`: the stamp cannot see it at all;
 *   · `'own'`: a shape whose split is its own (`beyondTheStamp` reads it).
 *
 * The switch is on an aliased discriminant and ends in a `never`, as
 * `scoreEffect` does, so a shape added to `CardEffect` stops this compiling
 * until somebody says how much of it the books carry. That is the decision a new
 * shape needs, and the slow check is what holds the answer to the books.
 */
export type StampSight = 'books' | 'none' | 'own';

/**
 * Exported for `test/sim/aiCardStamp.slow.test.ts`, which holds each answer to
 * the books: an effect read as `'none'` must leave them where they were.
 */
export function stampSight(effect: CardEffect): StampSight {
  const kind = effect.kind;
  switch (kind) {
    // --- the books: yields, meters and renown a turn, now -------------------
    case 'pays':
    case 'percentYields':
    case 'productionBonus':
    case 'happiness':
    case 'authority':
    case 'happinessTierBoost':
    case 'renown':
    case 'upkeepRebate':
    case 'buildingYieldPercent':
    case 'cityRenownPercent':
    case 'cardTypeAmplifier':
    case 'productionToCulture':
    case 'workAge':
      return 'books';
    case 'cardYieldAmplifier':
      return effect.reads === 'purchaseOrders' ? 'own' : 'books';
    case 'rulePercent':
      // A share of the food surplus is growth, which no turn's books show, unless
      // a card moves that surplus into production (see `ownBeyond`).
      if (effect.rule === 'growthSurplus') return 'own';
      return rulePercentInBooks(effect.rule) ? 'books' : 'none';
    case 'meterRule':
      return meterRuleInBooks(effect.rule) ? 'books' : 'none';
    case 'effectAmplifier':
      return amplifierSight(effect.target);
    case 'rule':
      return flagRuleSight(effect);
    // --- split their own way (see `beyondTheStamp`) -------------------------
    case 'surplusToProduction':
    case 'slotPosition':
    case 'conditionRule':
    case 'metaRule':
    case 'slotRider':
      return 'own';
    // --- nothing the books carry: moments, pieces, rules of play, unlocks ---
    case 'greatWorkBonus':
    case 'combatLine':
    case 'unitStat':
    case 'unitStamp':
    case 'windfallRider':
    case 'foundingRider':
    case 'offerRider':
    case 'routeRider':
    case 'cityStat':
    case 'drill':
    case 'harvest':
    case 'levy':
    case 'unlocksBuilding':
    case 'unlocksUnit':
    case 'pantheonSlots':
    case 'purchaseRider':
    case 'buildingRelic':
    case 'pressureRule':
    case 'pressure':
    case 'periodic':
      return 'none';
    default:
      return unreadSight(kind);
  }
}

/** `kind` is `never`: a member added to `CardEffect` stops this compiling. */
function unreadSight(_kind: never): StampSight {
  return 'none';
}

/**
 * The part of one effect a stamp cannot see, as a term, or `null` when the
 * stamp sees all of it. See `explainBeyondStamp` and `stampSight`.
 */
function beyondTheStamp(effect: CardEffect, ctx: ValueContext, card?: CardId): ValueTerm | null {
  const label = effect.kind === 'pays' ? paysWord(effect) : effect.kind;
  const sight = stampSight(effect);
  // **A rule priced by its share** (`shareForecast`): the forecast, less what the
  // card already pays on the books. So a rule that waits for its first route or
  // its first god has a price before then, and what it pays now is never counted
  // twice.
  const forecast = sight === 'none' ? null : shareForecast(effect, ctx);
  if (forecast !== null) {
    const now = card === undefined ? 0 : Math.max(0, explainCardStamp(ctx, card)?.total ?? 0);
    const seen = sight === 'own' ? (ownBeyond(effect, ctx, card, label)?.value ?? 0) : 0;
    const more = Math.max(seen, forecast - now);
    return more <= 0 ? null : { label: `${label}: what it is expected to pay later`, value: more };
  }
  switch (sight) {
    case 'books': {
      // The promise half of the bot's walk: the walk less the walk of today.
      const later = walkOne(effect, ctx, card) - walkOne(effect, todayContext(ctx), card);
      return later === 0 ? null : { label: `${label}: what the towns are expected to add`, value: later };
    }
    case 'none':
      return { label: `${label}: what the books cannot show`, value: walkOne(effect, ctx, card) };
    case 'own':
      return ownBeyond(effect, ctx, card, label);
  }
}

/**
 * The bot's walk of one effect, as `explainEffects` prices it inside a card.
 */
function walkOne(effect: CardEffect, ctx: ValueContext, card?: CardId): number {
  return explainEffects([effect], ctx, card).total;
}

/** The walk of a list, less what the books show. See `explainBeyondStamp`. */
function beyondTotal(effects: readonly CardEffect[], ctx: ValueContext, card?: CardId): number {
  return explainBeyondStamp(effects, ctx, card).total;
}

/**
 * The four shapes that split their own way:
 *
 *   · **a surplus moved into production** (The Laws of Lord Shang): the books
 *     carry the production it adds, and not the growth the food would have
 *     bought, so the growth lost is the term;
 *   · **a chair read again** (`slotPosition`): a chair that counts the card in it
 *     twice is in that card's stamp, so what is left is the second reading of
 *     the part the books cannot show. A new chair of its own (`whole`, The
 *     Arthashastra) is empty when the card is drafted, so it is read whole;
 *   · **a gated clause**: its clauses, read the same way, while the gate is open;
 *   · **a rule of Statecraft** (`metaRule`): the sources it reads again, read the
 *     same way. A seal's length and a turn's repeats are not on the books at
 *     all, and The Age of Reason reads riders and tallies still to come;
 *   · **a share of the food surplus** (`rulePercent` `growthSurplus`). It is growth,
 *     which no turn's books show, so the walk prices it, except in a town whose
 *     surplus a card moves into production (The Laws of Lord Shang): there the
 *     share is production on the books and the stamp holds it. So the term is
 *     the walk less the share of the surplus that is moved;
 *   · **a chair opened or closed** (`slotRider`). A Doctrine's stamp is the
 *     council as its command would lay it out, so a chair it closes takes its
 *     card off the books and the stamp holds that loss (Scutage). A chair it opens
 *     is empty until a later card fills it, so that is a promise and the walk's
 *     stand-in is the term. An Order's stamp lays out no chair at all, so its
 *     rider is read whole;
 *   · **The Mixed Constitution** (`cardsFitAnyChair`), read by direction. Not
 *     seated, its stamp seats it and moves no other card, so the wider fit is a
 *     promise the books cannot show, and the walk is the term. Seated, its stamp
 *     is its chair emptied and the council re-seated by the plain fit, so the
 *     books already lose the cards only the wide fit seats. The term is then what
 *     the walk prices beyond that: the cards the wide fit would seat that are not
 *     seated yet.
 */
function ownBeyond(effect: CardEffect, ctx: ValueContext, card: CardId | undefined, label: string): ValueTerm | null {
  let value = 0;
  if (effect.kind === 'surplusToProduction') {
    value = -surplusMoved(effect, ctx) * voiceWeight(ctx, 'food');
  } else if (effect.kind === 'cardYieldAmplifier' && effect.reads === 'purchaseOrders') {
    // The stamp includes today's Scaler payments. A purchase also triggers
    // one-time payments, and the Scalers can grow before the horizon ends.
    value = targetedYieldAmplifierWorth(effect, ctx) -
      targetedYieldAmplifierWorth(effect, todayContext(ctx), true);
  } else if (effect.kind === 'slotPosition') {
    if (effect.whole === true) return { label: `${label}: a chair still to fill`, value: walkOne(effect, ctx, card) };
    const holder = playerById(ctx.state, ctx.playerId);
    if (!holder || effect.factor === 1) return null;
    let total = 0;
    for (const index of chairIndicesAtPosition(holder, effect.position, effect.slot)) {
      const seated = holder.statecraft.slots[index]?.card;
      if (!isOrderId(seated)) continue;
      const inner = orderDef(seated).effects.filter((held) => held.kind !== 'slotPosition' && held.kind !== 'cardYieldAmplifier');
      total += (effect.factor - 1) * beyondTotal(inner, ctx, seated);
    }
    value = total;
  } else if (effect.kind === 'conditionRule') {
    value = conditionIsLive(effect.when, ctx) ? beyondTotal(effect.then, ctx, card) : 0;
  } else if (effect.kind === 'metaRule') {
    value = metaRuleBeyond(effect, ctx);
  } else if (effect.kind === 'rulePercent' && effect.rule === 'growthSurplus') {
    value = walkOne(effect, ctx, card) * (1 - surplusMovedShare(ctx));
  } else if (effect.kind === 'effectAmplifier' && effect.target === 'strategicCopies') {
    // The stamp includes income paid per copy. The walk prices spare copies for units and trade.
    value = walkOne(effect, ctx, card);
  } else if (effect.kind === 'slotRider') {
    const closes = (effect.extra ?? 1) < 0 && card !== undefined && isDoctrineId(card);
    value = closes ? 0 : walkOne(effect, ctx, card);
  } else if (effect.kind === 'rule' && effect.rule === 'cardsFitAnyChair') {
    value = walkOne(effect, ctx, card);
    const sc = statecraftOf(ctx.state, ctx.playerId);
    if (card !== undefined && isOrderId(card) && sc !== undefined && isSlotted(sc, card)) {
      value = Math.max(0, value - (explainCardStamp(ctx, card)?.total ?? 0));
    }
  }
  return value === 0 ? null : { label: `${label}: what the books cannot show`, value };
}

/**
 * **A rule of Statecraft**, less what the books show. The three that read a
 * source again (the gods, the legacies, the other governments of the tier) are
 * that source's own split; the rest are wholly unseen.
 */
function metaRuleBeyond(effect: Extract<CardEffect, { kind: 'metaRule' }>, ctx: ValueContext): number {
  const rule = effect.rule;
  switch (rule) {
    case 'godsCountTwice':
      return godsAgainWorth(effect.value, ctx, beyondTotal);
    case 'legaciesCountTwice':
      // The legacies held are their own split, and the ones still to come are
      // read whole, at the roster's mean (`immortalsWorth`'s second half).
      return immortalsWorth(effect.value, ctx, beyondTotal);
    case 'governmentsOfTier':
      return otherGovernmentsWorth(ctx, beyondTotal);
    case 'beliefYieldsCountTwice':
      return beliefsAgainWorth(effect.value, ctx, beyondTotal);
    case 'techCountsTwice':
    case 'scalersCountTwice':
    case 'sealTurns':
    case 'turnEffectRepeats':
    case 'commissionsCountTwice':
    case 'ritesCountTwice':
      return walkOne(effect, ctx);
    default:
      return unreadMetaRule(rule);
  }
}

/** `rule` is `never`: a member added to `MetaRuleId` stops this compiling. */
function unreadMetaRule(_rule: never): number {
  return 0;
}

/**
 * **The context that reads the board as it is today**: no tech chain, so no
 * shelf is promised; no forecast of a count still to come; no town counted for
 * a row it has not raised. Used only to take the promise half out of the walk
 * of an effect the books already show (`beyondTheStamp`).
 *
 * Remembered on the context it is made from, so its own memos live as long as
 * that context does, and the walk asks it once a card.
 */
const TODAY_MEMO = new WeakMap<ValueContext, ValueContext>();

function todayContext(ctx: ValueContext): ValueContext {
  if (ctx.today === true) return ctx;
  return onContext(TODAY_MEMO, ctx, () => ({ ...ctx, chains: [], today: true }));
}

/**
 * A reading of a list of effects, in the one currency: the walk
 * (`walkLines`), or the walk less what the books show (`beyondTotal`). The
 * three rules that read a source again take one, so a stamp's split reaches the
 * gods, the legacies and the governments they read.
 */
type LinesReading = (lines: readonly CardEffect[], ctx: ValueContext, card?: CardId) => number;

/** The walk of a list of effects. See `LinesReading`. */
const walkLines: LinesReading = (lines, ctx, card) => explainEffects(lines, ctx, card).total;

/**
 * **The food surplus a surplus row moves into production a turn**, off the board
 * as it stands: each town whose front row the row reaches, its surplus as the
 * growth channel computes it. The Laws of Lord Shang's price reads it, and so does
 * the growth the stamp cannot see.
 */
function surplusMoved(effect: Extract<CardEffect, { kind: 'surplusToProduction' }>, ctx: ValueContext): number {
  let moved = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    if (!surplusRowReaches(ctx.state, city, effect, city.queue[0])) continue;
    moved += Math.max(0, channelSurplus(ctx.state, city));
  }
  return moved;
}

/**
 * **The share of this seat's food surplus that a card moves into production now**,
 * town by town as step 14 moves it (`surplusMoverFor`, the growth channel's own
 * surplus). Nought for a seat with no such card.
 */
function surplusMovedShare(ctx: ValueContext): number {
  let moved = 0;
  let all = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    const surplus = Math.max(0, channelSurplus(ctx.state, city));
    all += surplus;
    if (surplusMoverFor(ctx.state, city, city.queue[0]) !== null) moved += surplus;
  }
  return all <= 0 ? 0 : moved / all;
}

/**
 * Current upkeep and happiness demand already affect the empire's totals. Price
 * them through the card stamp so the forecast does not count the same benefit
 * twice.
 */
function rulePercentInBooks(rule: Extract<CardEffect, { kind: 'rulePercent' }>['rule']): boolean {
  switch (rule) {
    case 'unitUpkeep':
    case 'happinessDemand':
      return true;
    case 'defeatedShipJoins':
    case 'roadStepCost':
    case 'growthSurplus':
    case 'guildInflow':
    case 'growthCarryover':
    case 'settlerCost':
    case 'tilePurchase':
    case 'borderCulture':
    case 'borderCost':
    case 'seaRouteRange':
    case 'routeRange':
    case 'rerollCost':
    case 'faithContribution':
    case 'goldContribution':
    case 'techPrice':
    case 'riteCost':
    case 'pacificationRate':
    case 'campMuster':
    case 'damageTaken':
    case 'unitExperience':
    case 'cityHealing':
    case 'siegeDamage':
    case 'unitCost':
    case 'charterTechCost':
    case 'charterPremium':
    case 'gapTechCost':
    case 'scholarLadderStep':
    case 'greatPersonCost':
    case 'draftCost':
      return false;
    default:
      return unreadBooksRule(rule);
  }
}

/**
 * **Does the authority or happiness meter show what this meter rule changes,
 * now?** A town's writ price and a citizen's demand do. A border that keeps
 * growing and a piece that costs no writ do not.
 */
function meterRuleInBooks(rule: Extract<CardEffect, { kind: 'meterRule' }>['rule']): boolean {
  switch (rule) {
    case 'freeCitizens':
    case 'capturedCityCost':
    case 'hillCityCost':
    case 'cityCost':
    case 'surplusAuthorityFaith':
    case 'happinessUncapped':
    case 'writUncapped':
    case 'citizenRelief':
      return true;
    case 'borderFreezeExempt':
    case 'authorityUnitProductionExempt':
      return false;
    default:
      return unreadBooksRule(rule);
  }
}

/** A strategic copy can pay recurring income and can also supply a unit or a trade. */
function amplifierSight(target: Extract<CardEffect, { kind: 'effectAmplifier' }>['target']): StampSight {
  switch (target) {
    case 'routeYields':
    case 'connectionYields':
    case 'luxuryHappiness':
    case 'luxuryDuplicates':
    case 'luxuryCounts':
    case 'lentLuxuryCopies':
      return 'books';
    case 'strategicCopies':
      return 'own';
    case 'triumphRenown':
    case 'greatPersonUses':
    case 'projectBurst':
    case 'projectDuration':
    case 'greatPersonAct':
    case 'riteDuration':
    case 'luxuryMineCopies':
    case 'depositWorkCopies':
    case 'captureRewards':
    case 'pillageRewards':
    case 'generalAura':
    case 'generalAuraRange':
      return 'none';
    default:
      return unreadSight(target);
  }
}

/** A member added to one of the three unions above stops this compiling. */
function unreadBooksRule(_rule: never): boolean {
  return false;
}

/**
 * **How much of a flag rule the stamp can see.** Most rules are rules of play: a
 * move, a purchase, a verb, a piece that may do something. The books show none
 * of that. The rules that do land on the books now are the ones that change what
 * a hex, a town, a route or a card already pays.
 *
 * The Mixed Constitution splits its own way (`ownBeyond`).
 */
function flagRuleSight(effect: Extract<CardEffect, { kind: 'rule' }>): StampSight {
  const rule = effect.rule;
  switch (rule) {
    // Other cards can pay these wonders immediately. The stamp already includes that income.
    case 'wondersAreWorks':
    case 'holySitesCountAsAcademies':
    case 'faithAndGoldBuildingsPair':
    case 'publicWorksCountAsScience':
    case 'militaryBuildingsCountAsScience':
    case 'goldBuildingsCountTwice':
    case 'routesCountAsGoldBuildings':
    case 'luxuryHexesTakeBuildingBonuses':
    case 'capitalTakesBestLuxuryHexes':
    case 'luxuryHexesCopyBestNeighbour':
    case 'garrisonedBestHexTwice':
    case 'foodSurplusAlsoBuilds':
    case 'faithBoughtCountAsFaith':
    case 'worksKeepFestival':
    case 'treasuryCountsTwice':
    case 'faithfulTownsCountAsConnected':
    case 'capturedCountAsFounded':
    case 'doubleCapturedDestinationRoutes':
    case 'doubleGarrisonBonus':
    case 'fieldsTended':
    case 'holdsBuilding':
    case 'tendedCountsImproved':
    case 'secondCapital':
    case 'homeRoutesPayOrigin':
    case 'postsLendLuxuries':
    case 'postsHoldEveryLuxury':
    case 'holdsLuxury':
    case 'holdsMissingStrategics':
    case 'worksAreWonders':
    case 'capitalCultureBuildingsCountTwice':
    case 'garrisonFromBeside':
    case 'followerBeliefsPayAbroad':
    case 'collectionPays':
    // The rules of the Expansionist build of 2026-12-18 that change what the
    // cards count or pay now, which the books show.
    case 'citizensCountTwice':
    case 'connectedTownsShareCapitalWorks':
    case 'publicWorksPayConnectedNeighbours':
    case 'townRangeReach':
    case 'alliesPatronBonuses':
    case 'mountainsAreManufactories':
    // The gold, the culture and the mission pay are on the books. The science is
    // not, and that part is left out.
    case 'alliancesPayTwice':
      return 'books';
    case 'cardsFitAnyChair':
      return 'own';
    case 'convertCapturedTown':
    case 'empireBuildingCountsAsWonderCompletion':
    case 'borders':
    case 'ignored':
    case 'noFounding':
    case 'noExperience':
    case 'rallyToGeneral':
    case 'garrisonWorks':
    case 'shoreRaid':
    case 'siegeProductionBlock':
    case 'tendedWorksFree':
    case 'trainedSettlerCostsCitizen':
    case 'moveAfterAttack':
    case 'blockades':
    case 'upgradeHeals':
    case 'upgradeIgnoresResource':
    case 'upgradeStrength':
    case 'workBreach':
    case 'opusEarly':
    case 'closedBook':
    case 'prototypes':
    case 'worksCountAs':
    case 'everyWorkIsAcademy':
    case 'postsWaiveRouteRange':
    case 'buysOnCredit':
    case 'goldBuysResearch':
    case 'secondGoldBuildings':
    case 'routesPostInPassedTowns':
    case 'routesCarrySurplus':
    case 'faithBuysBuildings':
    case 'followersShareSight':
    case 'postsSee':
    case 'friendsShareSight':
    // The second row's production goes into a bucket, not into the town's yields.
    case 'capitalBuildsSecond':
    case 'chargePrice':
    case 'apostlesPlantHolySites':
    case 'workInterdict':
    case 'faithfulKillsConvert':
    case 'twoRites':
    case 'noOrderReroll':
    case 'wonderHammersMoveOn':
    case 'cultureBuysWonders':
    case 'actThenWork':
    case 'worksPullRivalHexes':
    case 'thirdCardForeign':
    case 'rareWeight':
    case 'workCheapensPerson':
    case 'noForeignRoutes':
    case 'oneBorrowerPerLuxury':
    case 'noLuxuryLending':
    case 'buysOnlyInScope':
    case 'faithfulPeace':
    case 'freeChop':
    case 'buyGreatPersonWithGold':
    case 'buyGreatPersonWithFaith':
    case 'buyScholarDraftWithFaith':
    case 'faithBuysScienceBuildings':
    case 'pacifyOnCapture':
    case 'doubleOverflow':
    case 'unitJumpsQueue':
    case 'rerollOffers':
    case 'capitalRiteOverRealm':
    case 'capitalBuysWithoutLimit':
    case 'buysWithoutResources':
    case 'goldBuysWonders':
    case 'goldBuysRedraw':
    case 'goldBuysFrozenTiles':
    case 'buildsEverywhere':
    case 'wonderTownBuysWithoutLimit':
    case 'boughtUnitsCountAsTrained':
    case 'campClaimsGround':
    case 'faithBuysUnits':
    case 'faithBuysWonders':
    case 'barbarianKillsConvert':
    case 'freeCityRoads':
    case 'freePillage':
    case 'tradersUnplunderable':
    case 'foreignTradersUnplunderable':
    case 'barbariansPassive':
    case 'noCampClearing':
    case 'noHealAbroad':
    case 'actAfterKill':
    case 'moveAfterKill':
    case 'noFortify':
    case 'cityRestoresMovement':
    case 'freeLanding':
    case 'attackKeepsFortification':
    case 'secondAttack':
    case 'breachInOneBlow':
    case 'woodsWalk':
    case 'farmChainsWater':
    case 'siegeScreened':
    case 'freshwater':
    case 'pacified':
    case 'workMountains':
    case 'widerWaterReach':
    case 'widerReach':
    // An envoy's worth is a patronage the books see one turn later, a client's
    // unit is not a yield, and a camp seen is not one either.
    case 'firstEnvoyCountsTwice':
    case 'patronTownsSendUnits':
    case 'campsOnMap':
    // Acts and purchases the seat has still to make.
    case 'actsHoldScholarProject':
    case 'firstDomesticRouteFree':
    case 'faithBuysHexes':
    case 'goldBuysProject':
    // A second work in a town, and hammers paid by a levy or an engineer, come
    // later and only when the seat acts. The books cannot see them.
    case 'secondUniqueImprovements':
    case 'levyPaysConnectedNeighbours':
    case 'engineerRushPaysConnectedNeighbours':
    // A merchant's posts come when the seat uses a merchant.
    case 'merchantsOpenPosts':
    // The Tier III cards about war, movement, purchases, commissions and quests.
    case 'extraMilitaryPurchase':
    case 'wallsShoot':
    case 'slowBorders':
    case 'marchPillages':
    case 'commissionsReturn':
    case 'questsPayAnotherTown':
    case 'questsJoinPatronTown':
    case 'cannotBeBesieged':
    case 'partnerTechScience':
    // The Tier IV cards that pay on a moment, or in a war.
    case 'techStartsSymposium':
    case 'festivalsAndSymposiums':
    case 'spendingCallsMerchants':
    case 'capitalSharesBuildings':
    // A second card and a second bank pay only when the seat acts.
    case 'picksPerHand':
    case 'faithBuysAsGold':
    case 'bordersWound':
    case 'bordersAreRoads':
    case 'faithfulEnemiesSlow':
      return 'none';
    default:
      return unreadFlagSight(rule);
  }
}

/** `rule` is `never`: a member added to `CardFlagRuleId` stops this compiling. */
function unreadFlagSight(_rule: never): StampSight {
  return 'none';
}

// --- counted effects, at the delay discount ---------------------------------

/**
 * **What a counted card is worth: what this empire counts today, plus a
 * discounted share of what it could come to count.**
 *
 * The ruling of 2026-09-04. Until it, every `pays` count on every card was
 * priced at `score.nominalCount` — one flat guess, three — which meant a growing
 * card that had watched twelve barbarians fall was worth exactly what the same
 * card was worth the turn it was drafted, and a card paying per barracks was
 * worth the same to an empire with six of them and to one with none.
 *
 *     value = (realized + discount × (potential − realized)) ÷ per × what one helping pays
 *
 * The discount was a flat λ until batch 2 of `docs/bot-priorities.md` and is now
 * `delayDiscount` off the buildable path's own **build** delay: the towns that
 * would raise the counted row have to raise it first, and how long that takes is
 * the row's cost over `medianProduction`.
 *
 * **Realized** is the simulation's own answer: `countOf` (`statecraft.ts`), the
 * very reading the evaluator pays the card by. Asked at empire scale first, and
 * — only when that answers nothing — summed over this empire's towns, which is
 * how a *city-scoped* count (a garrison, a town's worked hills) is reached
 * without this file learning which counts those are. That fallback cannot
 * over-count: an empire-scale arm ignores the town it is handed, so a count that
 * answered zero for the realm answers zero for every town in it.
 *
 * **Potential** is honest or it is absent, and there are exactly three paths:
 *
 *   · a row naming a **building** or a **category** — its subjects are things
 *     towns build, so the potential is `potentialTownsFor`: the towns where the
 *     simulation's own `buildError` says the row could go up. Read off the
 *     effect's fields rather than off its `CountKind`, so nothing here switches
 *     on the union;
 *   · a **tally** — the growing cards, whose subject is the rest of the game and
 *     not the board at all. `score.tallyForecast` says what an occasion is
 *     expected still to bring, per occasion; an occasion the table does not name
 *     forecasts nothing and prints that it did not. **No discount rides on it**
 *     (batch 2): a forecast is already "occasions expected over the horizon" and
 *     carries its own uncertainty, so the flat λ that used to multiply it was
 *     discounting the same doubt twice — an accident of the one-knob era rather
 *     than a decision;
 *   · **everything else** — hexes revealed, luxuries held, citizens, camps
 *     cleared — takes the realized reading alone. There is no honest potential
 *     reading of "tiles this empire will have explored", and a guess dressed as
 *     one is worse than the silence.
 *
 * `score.nominalCount` survives as exactly one thing: the **last resort** for a
 * count nothing on this board can answer — a `tally` met with no card in hand,
 * which is a row-borne counter with no holder (no such row exists today).
 */
export function explainCounted(
  effect: CardPaysEffect,
  ctx: ValueContext,
  card?: CardId,
  /** The one town the line lands in, when the caller knows it. See `explainEffects`. */
  town?: City,
): Appraisal {
  // **The front row is a town's own count** (Devotion batch DV9, The Rising
  // Nave), paid in the town it is counted in. See `explainFrontRow`.
  if (effect.count === 'frontRowTenths') return explainFrontRow(effect, ctx);
  // **A hex line counted by its town** (batch DT13). See `explainHexCounted`.
  if (effect.where === 'hex') return explainHexCounted(effect, ctx, card, town);
  // **A line each town counts for itself** (batch DT19b). See `explainCountedByTown`.
  if (countsTownByTown(effect)) return explainCountedByTown(effect, ctx, card, town);
  const ai = ctx.ai;
  const terms: ValueTerm[] = [];
  const realized = realizedCount(effect, ctx, card);
  if (realized === null) {
    terms.push({
      label: `${effect.count} — no counter this bot can read, at ${ai.score.nominalCount} nominal`,
      value: ai.score.nominalCount,
    });
  } else {
    terms.push({ label: `${realized} ${effect.count} today`, value: realized });
    for (const term of potentialTerms(effect, ctx)) terms.push(term);
  }
  // The row's own cap, as a subtraction rather than as a clamp somewhere the
  // fold cannot see it. A capped card is a card whose late helpings are worth
  // nothing, and that is a thing a reader of the feed should be told.
  const counted = terms.reduce((sum, term) => sum + term.value, 0);
  const per = effect.per === undefined || effect.per <= 0 ? 1 : effect.per;
  if (effect.max !== undefined && counted > effect.max * per) {
    terms.push({
      label: `− everything past the row's cap of ${effect.max} helping${effect.max === 1 ? '' : 's'}`,
      value: counted - effect.max * per,
      op: 'sub',
    });
  }
  if (per !== 1) terms.push({ label: `÷ ${per} counted per helping`, value: per, op: 'div' });
  terms.push({
    label: `× ${round(scorePayout(effect, ctx))} — what one helping pays`,
    value: scorePayout(effect, ctx),
    op: 'mul',
  });
  return appraise(terms);
}

/**
 * Does the fold ask this counted line of one town at a time, and pay each town for
 * its own count? `isCityScopedCount` is the simulation's own answer. A line paid to
 * the empire's bank with such a count pays nothing in the fold, so it stays on the
 * empire reading. A meter is summed over the towns whatever the row's `where`
 * (`cardHappiness`, `cardAuthority`).
 */
function countsTownByTown(effect: CardPaysEffect): boolean {
  if (!isCityScopedCount(effect)) return false;
  return (
    effect.where === 'city' ||
    effect.where === 'capital' ||
    effect.to === 'happiness' ||
    effect.to === 'authority'
  );
}

/**
 * **What a line each town counts for itself pays this seat a turn** (batch DT19b).
 *
 * This is the fold's own sum (`explainCardCityYields`): over the towns the scope
 * admits, each town's count, at the row's `per` and `max` in that town, times what
 * one helping pays in one town. Summing the towns' counts and then multiplying by
 * the towns, as this bot did, read three towns of one Monument under The Choregia at
 * 405 where the fold pays 135. The old sum also ignored the scope, floored the sum
 * rather than each town, and held a cap meant for one town against the whole realm.
 *
 * `town` is the one town the line lands in, when the caller knows it: a rite said
 * there, or an ordinary building raised there. A context priced for one town with no
 * town named (`oneTownContext`) reads the mean town.
 *
 * A scope the chains promise to admit (`townsAdmitting`) counts each promised town
 * at the mean town's helpings, because it has no count of its own yet.
 */
function explainCountedByTown(
  effect: CardPaysEffect,
  ctx: ValueContext,
  card: CardId | undefined,
  town: City | undefined,
): Appraisal {
  const state = ctx.state;
  const asked = card ?? ('' as CardId);
  const read = (city: City): number =>
    helpings(countOf(state, ctx.playerId, asked, effect, city), effect.per, effect.max);
  const admits = (city: City): boolean =>
    effect.scope === undefined || cityScopeAdmits(state, city, effect.scope, ctx.playerId);
  const terms: ValueTerm[] = [];
  let today = 0;
  let room = 1;
  if (town !== undefined) {
    today = admits(town) ? read(town) : 0;
    terms.push({ label: `${today} helpings today, in ${town.name}`, value: today });
  } else {
    const all =
      effect.where === 'capital'
        ? cardCapitalIds(state, ctx.playerId).flatMap((id) => cityById(state, id) ?? [])
        : citiesOf(state, ctx.playerId);
    let admitted = 0;
    let everywhere = 0;
    for (const city of all) {
      const paid = read(city);
      everywhere += paid;
      if (!admits(city)) continue;
      admitted += 1;
      today += paid;
    }
    const promised =
      effect.where === 'capital' ? 0 : Math.max(0, realmTownsAdmitting(ctx, effect.scope) - admitted);
    if (promised > 0 && all.length > 0) today += (promised * everywhere) / all.length;
    const share = oneTownShare(ctx);
    today *= share;
    room = (admitted + promised) * share;
    terms.push({
      label: `${round(today)} helpings today, each of ${round(room)} towns counting its own`,
      value: today,
    });
  }
  // The promise half reads a total over the towns, so one helping in one town prices it.
  const per = effect.per === undefined || effect.per <= 0 ? 1 : effect.per;
  for (const term of potentialTerms(effect, ctx)) {
    const more = term.value / per;
    const left = effect.max === undefined ? more : Math.min(more, Math.max(0, effect.max * room - today));
    today += left;
    terms.push({ label: term.label, value: left });
  }
  const payout = scorePayout(effect, ctx);
  terms.push({ label: `× ${round(payout)}, what one helping pays in one town`, value: payout, op: 'mul' });
  return appraise(terms);
}

/**
 * **What a counted row would pay at a count the caller has forecast** — batch
 * H12, and the one thing `explainCounted` structurally cannot do.
 *
 * `explainCounted` asks the *board* what this empire counts, which is exactly
 * right for a card being drafted and exactly wrong for the founder's trickle: an
 * empire that has founded no religion has no following city anywhere, so the
 * board's honest answer is nought and the row a prophet is being bought *for*
 * prices at nothing. The count is the caller's here, and the caller has to have
 * a reason for it — `why` is printed beside the number so a reader of the feed
 * sees whose forecast it is.
 *
 * Everything after the count is `explainCounted`'s own arithmetic said again in
 * the same order — the row's cap, `per` helpings, then `scorePayout` — so the
 * trickle a prophet is priced by and the trickle a card would double are read
 * through one reading of one payout. A row that is not a `pays` count at all
 * falls to `scoreEffect`, which is what it would have got anywhere else.
 */
export function explainForecastCount(
  effects: readonly CardEffect[],
  count: number,
  why: string,
  ctx: ValueContext,
): Appraisal {
  const terms: ValueTerm[] = [];
  for (const effect of effects) {
    if (effect.kind !== 'pays' || effect.basis !== 'count') {
      terms.push({
        label: effect.kind === 'pays' ? paysWord(effect) : effect.kind,
        value: scoreEffect(effect, ctx),
      });
      continue;
    }
    const per = effect.per === undefined || effect.per <= 0 ? 1 : effect.per;
    const capped = effect.max === undefined ? count : Math.min(count, effect.max * per);
    const payout = scorePayout(effect, ctx);
    const what = effect.count ?? 'nothing';
    const inner: ValueTerm[] = [{ label: `${round(capped)} ${what} — ${why}`, value: capped }];
    if (capped < count) {
      inner.push({
        label: `(the row caps at ${effect.max} helping${effect.max === 1 ? '' : 's'})`,
        value: 0,
      });
    }
    if (per !== 1) inner.push({ label: `÷ ${per} counted per helping`, value: per, op: 'div' });
    inner.push({
      label: `× ${round(payout)} — what one helping pays`,
      value: payout,
      op: 'mul',
    });
    terms.push(nest(what, appraise(inner)));
  }
  return appraise(terms);
}

/** Price the additional production, food, faith or strength that one point of spare capacity grants. */
export function surplusPointWorth(ctx: ValueContext, meter: 'happiness' | 'authority', spare: number): number {
  if (spare < 0) return 0;
  const count = meter === 'happiness' ? 'happinessSurplus' : 'authoritySurplus';
  let worth = 0;
  for (const { effect } of effectsOfKind(ctx.state, ctx.playerId, 'pays')) {
    if (effect.basis !== 'count' || effect.count !== count) continue;
    const per = Math.max(1, effect.per ?? 1);
    const cap = effect.max ?? Infinity;
    const added = Math.min(cap, Math.floor((spare + 1) / per)) - Math.min(cap, Math.floor(spare / per));
    if (added <= 0) continue;
    if (effect.stage && effect.where === 'city' && effect.to && effect.to !== 'authority' && effect.to !== 'happiness') {
      const voice = effect.to;
      for (const town of citiesOf(ctx.state, ctx.playerId)) {
        if (!cityScopeAdmits(ctx.state, town, effect.scope, ctx.playerId)) continue;
        const yields = foldCity(ctx.state, town, [], null, readCity(ctx.state, town));
        worth += added * yields[voice] * (effect.percent ?? 0) / 100 * voiceWeight(ctx, voice);
      }
    } else worth += scorePayout(effect, ctx) * added;
  }
  if (meter === 'authority') {
    for (const { effect } of effectsOfKind(ctx.state, ctx.playerId, 'combatLine')) {
      if (effect.scaled?.count !== 'authoritySurplus') continue;
      const per = Math.max(1, effect.scaled.per);
      const cap = effect.scaled.max ?? Infinity;
      const before = Math.min(cap, Math.floor(spare / per) * effect.amount);
      const after = Math.min(cap, Math.floor((spare + 1) / per) * effect.amount);
      worth += (after - before) * ctx.ai.weights.military * (1 + ctx.threat);
    }
  }
  return worth;
}

/**
 * What this empire counts **today**, or `null` when nothing on the board can
 * answer at all.
 *
 * `countOf` is asked rather than reimplemented, for the module's second rule:
 * the count that pays the card and the count that prices it are one function, so
 * they cannot drift. See `explainCounted` for the empire-then-towns order.
 */
/**
 * **How many hexes of road this empire is running, all told** — the count
 * `routeLength` is answered by, summed over the caravans actually on the board.
 *
 * Not a stand-in: `routeHexes` (`routes.ts`) is the simulation's own reading of
 * how far apart two towns are, and it is the figure the caravan's fold pays by,
 * so the appraisal and the payout cannot part company. Summed rather than
 * averaged because the row pays **per road** — a realm running three long roads
 * is worth three roads' worth of miles, and `explainCounted` then divides by the
 * row's own `per` exactly as the fold does per caravan.
 *
 * A seat running nothing reads nought, which is the honest figure and the whole
 * of what a card by the mile is worth to it.
 */
function liveRouteHexes(ctx: ValueContext): number {
  let total = 0;
  for (const unit of ctx.state.units) {
    if (unit.ownerId !== ctx.playerId) continue;
    if (!routeIsLive(ctx.state, unit)) continue;
    const pair = routeCities(ctx.state, unit);
    if (pair === null) continue;
    total += routeHexes(ctx.state, pair.from, pair.to);
  }
  return total;
}

function realizedCount(
  effect: CardPaysEffect,
  ctx: ValueContext,
  card?: CardId,
): number | null {
  if (effect.count === 'tally' && card === undefined) return null;
  // **A road's own length is answered where a road is in hand**, which is the
  // fold and never `countOf` (see `CountKind`'s `routeLength`). Summed over the
  // caravans this seat is running, off `routeHexes` — the very reading the fold
  // pays by — so the feed prints the miles rather than a nought the count is
  // obliged to give it.
  if (effect.count === 'routeLength') return liveRouteHexes(ctx);
  if (effect.count === 'destinationCitizens') {
    let citizens = 0;
    for (const unit of ctx.state.units) {
      if (unit.ownerId !== ctx.playerId || !routeIsLive(ctx.state, unit)) continue;
      const pair = routeCities(ctx.state, unit);
      if (pair !== null) citizens += destinationCitizens(ctx.state, pair.from, pair.to);
    }
    return citizens;
  }
  // The same reason one count over: the garrisoned towns a route passes are
  // answered by the fold. Summed over the caravans this seat is running.
  if (effect.count === 'routeGarrisons') {
    let towns = 0;
    for (const unit of ctx.state.units) {
      if (unit.ownerId !== ctx.playerId || !routeIsLive(ctx.state, unit)) continue;
      const pair = routeCities(ctx.state, unit);
      if (pair !== null) towns += routeGarrisons(ctx.state, pair.from, pair.to);
    }
    return towns;
  }
  // Ignored by every arm but `tally`, which is guarded above — `countOf`'s own
  // docblock says so, and a probe that satisfies the type is the pattern
  // `statecraft.ts` already uses for a count asked without a card.
  const asked = card ?? ('' as CardId);
  const empire = countOf(ctx.state, ctx.playerId, asked, effect);
  if (empire !== 0) return empire;
  let total = 0;
  for (const city of ctx.state.cities) {
    if (city.ownerId !== ctx.playerId) continue;
    total += countOf(ctx.state, ctx.playerId, asked, effect, city);
  }
  return total;
}

/**
 * The promise half, discounted by its own delay — one printed term, or none
 * where there is no honest reading of one. See `explainCounted` for the three
 * paths.
 *
 * Each path answers with the **difference** (what the empire does not yet count
 * but could), never with a total, which is why `realized` is not a parameter:
 * `potentialTownsFor` skips a town already counted and a forecast is what is
 * still to come.
 *
 * **The forecast carries no discount.** `score.tallyForecast` is stated as
 * occasions still expected *over the horizon* — the estimate already — so
 * multiplying it by a delay factor would price the same uncertainty twice. That
 * double-discount was the flat λ's accident and batch 2 removes it; what the
 * forecast is worth is the forecast.
 *
 * The buildable-towns path does carry one, because its promise has a real wait
 * in it: somebody has to raise the row. The delay is `buildTurns` of what those
 * towns would be raising, and the multiplication prints as a part of the term.
 */
function potentialTerms(effect: CardPaysEffect, ctx: ValueContext): ValueTerm[] {
  // A context that reads the board as it is today counts nothing still to come
  // (bot batch BP3, `ValueContext.today`).
  if (ctx.today === true) return [];
  if (effect.count === 'tally') {
    if (effect.alsoTallies?.length && effect.tally) {
      return [effect.tally, ...effect.alsoTallies].flatMap((tally) =>
        potentialTerms({ ...effect, tally, alsoTallies: undefined }, ctx));
    }
    const occasion = effect.tally;
    if (occasion === 'goldPurchase') {
      // **The Strongbox** (batch R1): a purchase with gold of any kind. The
      // table keeps no forecast, so the pace is the purchase moment's own
      // reading over the horizon: what the purse turns over against the
      // cheapest thing it is saving for (`occasionRate`).
      const horizon = planTurns(ctx);
      const more = occasionRate('purchase', ctx) * horizon;
      return [
        {
          label: `+ ${round(more)} more purchases with gold over the horizon (the gold a turn brings in, against the cheapest thing wanted)`,
          value: more,
        },
      ];
    }
    const perSpan = occasion === undefined ? undefined : ctx.ai.score.tallyForecast[occasion];
    const forecast = perSpan === undefined ? undefined : forecastAhead(perSpan, ctx);
    if (occasion === 'buildingCompleted') {
      const horizon = planTurns(ctx);
      const more = Math.max(ordinaryBuildingPace(ctx) * horizon, forecast ?? 0);
      return [{ label: `+ ${round(more)} more buildings finished over the horizon`, value: more }];
    }
    if (forecast === undefined) {
      return [
        {
          label: `no forecast for ${occasion ?? 'an unnamed occasion'} — the promise is unpriced`,
          value: 0,
        },
      ];
    }
    if (occasion === 'sizeRecord' && effect.minPopulation !== undefined) {
      const more = qualifyingGrowthRecords(effect.minPopulation, ctx);
      return [{ label: `+ ${round(more)} new population records at ${effect.minPopulation} citizens or more over the horizon`, value: more }];
    }
    if (occasion === 'sizeRecord') {
      // **A town passing its largest size** (The Grain Census; bot batch BP7,
      // B10). The rider's own pace (`occasionRate`: the seat's growths over the
      // turns played) over the horizon, and never fewer than the table's figure,
      // because a whole-game pace reads low once the empire is bigger than its
      // average (`docs/plans/performance-pass-2026-11-06.md`, BP4's rates).
      const horizon = planTurns(ctx);
      const more = Math.max(occasionRate('sizeRecord', ctx) * horizon, forecast);
      return [
        {
          label: `+ ${round(more)} more towns past their largest size over the horizon (the seat's pace of growth; never fewer than ${forecast})`,
          value: more,
        },
      ];
    }
    if (occasion === 'riteStarted') {
      // **The seasons the seat's towns keep now** (Devotion batch DV9, The
      // Rogations): only a rite with no `atOnce` counts, and a season kept
      // now was started inside its own length, so the kept seasons over that
      // length are this seat's pace. The table's figure is the floor. See
      // `seasonPace`.
      const pace = seasonPace(ctx);
      const horizon = planTurns(ctx);
      const more = Math.max(pace.rate * horizon, forecast);
      return [
        {
          label: `+ ${round(more)} more seasons started over the horizon (${pace.why}; never fewer than ${forecast})`,
          value: more,
        },
      ];
    }
    return [
      {
        label: `+ ${forecast} more ${occasion} to come, over the horizon`,
        value: forecast,
      },
    ];
  }
  if (effect.count === 'commissionsMet') {
    // **The commissions still to be met** (Dominion batch D11, The Res
    // Gestae; priced in batch D16). The tally path's reading for a count that
    // is a record rather than a card's own counter: this seat's rate of
    // meeting commissions over the horizon, with no discount, because the
    // rate is the estimate already (see `commissionMetRate`).
    const more = commissionMetRate(ctx) * planTurns(ctx);
    return [{ label: `+ ${round(more)} more commissions met, over the horizon`, value: more }];
  }
  if (effect.count === 'censusesLed') {
    // **The censuses still to be led** (batch DT13, The Censors). A seat takes the
    // Doctrine with none led since, so the realized half reads nothing at the
    // offer. See `censusLeadOutlook`.
    const outlook = censusLeadOutlook(effect, ctx);
    return [
      {
        label: `+ ${round(outlook.more)} more helpings over the horizon (${outlook.why})`,
        value: outlook.more,
      },
    ];
  }
  if (effect.count === 'citizensLevied') {
    // **The citizens still to be levied** (The Labour Rolls; the bot levy
    // batch). The tally path's reading for a count that is a record: the levy
    // rate this seat expects, over the horizon, with no discount, because the
    // rate is the estimate already (see `levyOutlook`).
    const outlook = levyOutlook(ctx);
    const more = outlook.rate * planTurns(ctx);
    return [
      {
        label: `+ ${round(more)} more citizens levied over the horizon, at about ${round(outlook.rate)} a turn (${outlook.why})`,
        value: more,
      },
    ];
  }
  // **The Scientific counts that grow** (Scientific batch S13): technologies
  // and charter technologies known, charters drafted, the lead, the gap and
  // the guildsmen. The same reading as a tally's: what is still expected over
  // the horizon, with no discount. See `scientificCountAhead`.
  //
  // **The Commerce counts that grow** (Commerce batch T9): copies lent, deal
  // partners, the citizens of foreign towns holding the seat's post, and the
  // world's routes. The same reading, with no discount. See
  // `commerceCountAhead`.
  //
  // **The Devotion count that grows** (Devotion batch DV9): the faith spent.
  // The same reading, with no discount. See `devotionCountAhead`.
  //
  // **The Magisterial counts that grow** (Magisterial batch MG17): the Orders
  // held, the decks among them and the Doctrines held. The same reading, with
  // no discount. See `magisterialCountAhead`.
  const ahead =
    effect.count === undefined
      ? null
      : (scientificCountAhead(effect.count, ctx) ??
        commerceCountAhead(effect, ctx) ??
        devotionCountAhead(effect, ctx) ??
        magisterialCountAhead(effect.count, ctx, effect.seated) ??
        recordCountAhead(effect, ctx));
  if (ahead !== null) {
    return [
      {
        label: `+ ${round(ahead.more)} more ${effect.count} expected over the horizon (${ahead.why})`,
        value: ahead.more,
      },
    ];
  }
  // **The towns the faith can expect to hold** (bot batch BP5, fault B7): at a
  // belief choice, a count of the towns that follow the seat's religion also
  // counts its own towns that the religion can expect to hold and does not yet.
  // See `faithTowns`.
  const faith: ValueTerm[] = [];
  const turned = followingCountAhead(effect, ctx);
  if (turned > 0) {
    faith.push({
      label: `+ ${round(turned)} more ${effect.count} in the seat's towns its faith can expect to hold`,
      value: turned,
    });
  }
  const buildable = potentialTownsFor(effect, ctx);
  if (buildable === null) return faith;
  const turns = buildTurns(buildable.cost, ctx);
  const discount = delayDiscount(turns, ctx);
  return [
    ...faith,
    {
      label: `+ ${buildable.open} more the towns could raise, discounted for the raising`,
      value: buildable.open * discount,
      parts: [
        { label: `${buildable.open} more the towns could raise`, value: buildable.open },
        delayTerm(turns, ctx, 'the towns must still raise it'),
      ],
    },
  ];
}

/**
 * **How much more of a record this seat expects over the horizon**: quests
 * finished, envoys, towns captured, gods and beliefs, trading posts, and the
 * wonders of one town. Each starts a game at nothing, so a card that counts one
 * read nothing when it was offered. `null` for any other count.
 */
function recordCountAhead(
  effect: Pick<CardPaysEffect, 'count' | 'within' | 'where'>,
  ctx: ValueContext,
): { more: number; why: string } | null {
  const horizon = planTurns(ctx);
  switch (effect.count) {
    case 'questsCompleted':
    // A finished quest pays an envoy, so both grow at the pace of quests.
    case 'envoys':
      return { more: occasionRate('questCompleted', ctx) * horizon, why: 'at this seat’s pace of quests' };
    case 'citiesCaptured':
      return { more: capturesAhead(ctx), why: 'by its war plans' };
    case 'beliefsHeld':
      return { more: beliefsAhead(ctx), why: 'the gods this seat may still choose' };
    case 'allPostCities':
    case 'postCities':
      return { more: postEstablishedRate(ctx) * horizon, why: 'at this seat’s pace of trading posts' };
    case 'wonders': {
      // Only a count of one town's wonders. An empire-wide count reads the wonders
      // the towns could raise (`potentialTownsFor`). The capital raises most of a
      // seat's wonders, so a capital line takes them all; any other line an even share.
      if (effect.within !== 'city') return null;
      return { more: occasionForecastRate('wonderCompleted', ctx) * horizon, why: 'at this seat’s pace of wonders' };
    }
    default:
      return null;
  }
}

/** The gods this seat may still choose, its pantheon's open places, each at half for the wait. */
function beliefsAhead(ctx: ValueContext): number {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return 0;
  return Math.max(0, pantheonSlots(ctx.state, ctx.playerId) - player.pantheon.beliefs.length) / 2;
}

/**
 * **The censuses this seat expects to lead over the horizon** (batch DT13, The
 * Censors). The calendar's own rate times this seat's share of the censuses so
 * far, with one census for each seat assumed before any were taken, so a seat at
 * the start of a game reads an even share. A line narrowed to the town pays each
 * town for each census, so the figure is one for each town, as `realizedCount`'s
 * walk over the towns reads the censuses already led.
 */
function censusLeadOutlook(effect: CardPaysEffect, ctx: ValueContext): { more: number; why: string } {
  const taken = ctx.state.census?.taken ?? [];
  let led = 0;
  for (const record of taken) {
    if (record.leaderId === ctx.playerId) led += 1;
  }
  const seats = Math.max(1, realPlayers(ctx.state).length);
  const share = (led + 1) / (taken.length + seats);
  const censuses = occasionRate('census', ctx) * planTurns(ctx);
  const towns = effect.within === 'city' ? ctx.cities : 1;
  return {
    more: censuses * share * towns,
    why: `${round(censuses)} censuses, ${round(share)} of them led, in ${towns} towns`,
  };
}

/**
 * **What a hex line counted by its town pays this seat a turn** (batch DT13, The
 * Hydraulic Empire and The Builder Kings).
 *
 * Each worked hex the line lands on pays one helping for each thing its own town
 * counts, so the walk asks `countOf` once per hex with that hex's town in hand.
 * This is what the fold pays, where a mean count per town would pay a hex in a
 * town of six public works the same as a hex in a town of none. The walk is
 * `groundOfHexLine`, so it cannot disagree with `workedHexesAdmitting` about the
 * ground.
 *
 * **No promise half.** `potentialTownsFor` reads no potential for a line narrowed
 * to one town, for the reason its docblock gives, and a hex row is one.
 *
 * `town` is the one town the line lands in, when the caller knows it, and only its
 * hexes are walked (`groundOfHexLine`).
 */
function explainHexCounted(effect: CardPaysEffect, ctx: ValueContext, card?: CardId, town?: City): Appraisal {
  const ground = groundOfHexLine(ctx, effect, town);
  const asked = card ?? ('' as CardId);
  let paid = 0;
  let selectedYieldValue = 0;
  for (const { city, tile } of ground.hexes) {
    const count = helpings(countOf(ctx.state, ctx.playerId, asked, effect, city), effect.per, effect.max);
    paid += count;
    if (effect.ownYieldOnly && tile.improvement) {
      const native = improvementYield(tile.improvement);
      const bag = bagOf(effect);
      for (const voice of VOICES) if (native[voice] <= 0) bag[voice] = 0;
      selectedYieldValue += count * valueOfYields(bag, ctx);
    }
  }
  if (effect.ownYieldOnly) return appraise([{
    label: 'Own improvement yields, counted from the other works in each town',
    value: selectedYieldValue / ground.over,
  }]);
  const today = paid / ground.over;
  const payout = valueOfYields(bagOf(effect), ctx);
  return appraise([
    {
      label: `${round(today)} helpings today, on ${round(ground.hexes.length / ground.over)} worked hexes, each town counting its own`,
      value: today,
    },
    { label: `× ${round(payout)}, what one helping pays on one hex`, value: payout, op: 'mul' },
  ]);
}

/**
 * **How many more of the counted thing this empire's towns could raise today,
 * and what raising one costs** — `null` when the row's subject is not something
 * a town builds.
 *
 * The cost is the **mean** of the rows actually counted open, which is the one
 * number a delay can be taken off when a category names several: a card counting
 * "any wonder" is a promise whose wait is the wait for the rows it would count,
 * and the mean of them is the honest middle. A single-building row answers its
 * own cost exactly, which is the common case and the one the tests pin.
 *
 * The gate is `buildError`, the simulation's own — the tech, the age marker, the
 * site, the world's one copy of a wonder, the Cathedral's town that follows a
 * religion (`BuildingDef.requiresReligion`) and **a row the cut withdrew**
 * (`retired`) are all its and none of them is restated here, because the town
 * is handed in and the simulation answers for it. The one clause this file adds is not a rule but the count's own
 * arithmetic: a town that already holds the row is realized, not potential (see
 * the loop). Bounded by construction: towns × the building table once, asked of
 * a card that is being appraised rather than per turn of a game.
 *
 * A line narrowed to one town (`within: 'city'`) reads no potential: what it
 * pays is a fact about the town the payment is made in, and an empire-wide
 * count of buildable ground would be an answer to a different question.
 *
 * **Two counts name their rows by a rule, not by a field.** `publicWorks`
 * (The Public Good, Expansionist batch E13) counts the rows that carry
 * `BuildingDef.publicWork`, so its promise is the public works the towns could
 * raise. `buildingsSupplying` (batch R2b) counts the rows that supply its
 * `voice`, so its promise is the rows whose category is that voice or whose
 * own row pays it (`buildingRowSupplies`). These are the only places this fold
 * reads a `CountKind`, because neither effect carries a field that names the
 * rows: `voice` alone also belongs to `empireYield`, which counts no building.
 */
function potentialTownsFor(
  effect: CardPaysEffect,
  ctx: ValueContext,
): { open: number; cost: number } | null {
  if (effect.within === 'city') return null;
  const wanted: BuildingId[] =
    effect.building !== undefined
      ? [effect.building]
      : effect.category !== undefined
        ? BUILDING_IDS.filter((id) => isBuildingOfCategory(id, effect.category!))
        : // The list form (`buildingsOfCategories`) — the same reading with more
          // than one word in it, so a row counting science *and* faith houses has
          // a promise half like every other row that names what a town builds.
          effect.categories !== undefined && effect.categories.length > 0
          ? BUILDING_IDS.filter((id) => effect.categories?.some((kind) => isBuildingOfCategory(id, kind)))
          : effect.count === 'publicWorks'
            ? BUILDING_IDS.filter(isPublicWork)
            : // The buildings that supply a voice (batch R2b): the rows whose
              // category is the voice or whose own row pays it. Only rows a
              // town does not hold are read below, and such a building's
              // package is its row, so this is `buildingSupplies`' own answer
              // for them (batch R2d). A card that makes another row supply
              // the voice is not foreseen here; it is counted the turn the
              // building stands.
              effect.count === 'buildingsSupplying' && effect.voice !== undefined
              ? BUILDING_IDS.filter((id) => buildingRowSupplies(id, effect.voice!))
              : [];
  if (wanted.length === 0) return null;
  // **A count of following towns counts their buildings only** (bot batch BP5,
  // fault B7: The Scriptoria read every town's faith houses). So the promise is
  // the buildings that the towns the faith can expect to hold could raise.
  const faith =
    effect.count !== undefined && FOLLOWING_COUNTS.has(effect.count) ? new Set(faithTowns(ctx).expectedIds) : null;
  let open = 0;
  let hammers = 0;
  for (const city of ctx.state.cities) {
    if (city.ownerId !== ctx.playerId) continue;
    if (faith !== null && !faith.has(city.id)) continue;
    for (const id of wanted) {
      // A row this town already holds is **realized**, not potential — it is
      // already in the count the line above printed, and counting it twice would
      // pay the empire for the same barracks under both headings. Not a rule
      // restated: `buildError` is about whether a queue may hold the row (a town
      // rebuilding one is the reducer's business), and this is about whether the
      // *count* would grow. "Holds" is what the count reads: a card's grant
      // included (`townHoldsBuilding`, Expansionist batch E13), so a town that
      // The Cura Aquarum gives an Aqueduct is not promised a second one.
      if (townHoldsBuilding(ctx.state, city, id)) continue;
      if (buildError(ctx.state, ctx.playerId, 'building', id, city) !== null) continue;
      open += 1;
      // The folded price, size and column and all, asked **of this empire**
      // (H11): a row says only how big a thing it is, and a unique's price rises
      // with the towns already held.
      hammers += buildingProductionCost(id, ctx.state, ctx.playerId);
    }
  }
  return { open, cost: open === 0 ? 0 : hammers / open };
}

/**
 * A `pays` count's payout, per unit of whatever it counts.
 *
 * **`where` is read** (batch H2, the audit's finding 6): the simulation pays a
 * `where: 'city'` line in **every** town (`explainCardCityYields`, `statecraft.ts`), so
 * a line priced once was an under-price by the whole of the empire's city count
 * on five live rows — Imperium, the Assembly Hall's two, the Smithy's and Sima
 * Qian's. The multiplier is `ValueContext.cities`, which is the count every
 * other city-scoped arm in this file uses and is uncapped since batch 7. **The
 * scope is evaluated** since batch X2 — the count is `townsAdmitting`, the
 * simulation's own answer to which towns a line lands in, and a count narrowed
 * to the coast no longer pays a landlocked realm.
 *
 * `'capital'` pays once, which is what it says; `'empire'` pays once, which is
 * what it has always been read as.
 */
function scorePayout(pays: CardPaysEffect, ctx: ValueContext): number {
  // **The caravan's count pays the bag** (batch GP2, the one (`where`, `basis`)
  // pair whose helping is not said with `to`): a road's line is a bag in
  // `RouteYieldLine` and the fold multiplies bags. Asked first, because `to` is
  // absent on such a row and the stand-in below would otherwise swallow it. A
  // hex's count pays the bag for the same reason (batch DT13).
  if ((pays.where === 'route' || pays.where === 'hex') && (pays.basis ?? 'flat') === 'count') {
    return valueOfYields(bagOf(pays), ctx);
  }
  const to = pays.to;
  if (to === undefined) return ctx.ai.score.unknownEffect;
  // `stage` is the discriminant of the percentage payout — see `CardPaysEffect`.
  if (pays.stage !== undefined) {
    return voiceWeight(ctx, to as Voice) * ((pays.percent ?? 0) / 100) * nominalRate(ctx);
  }
  const amount = pays.amount ?? 0;
  if (to === 'happiness') return amount * meterWeight(ctx, 'happiness');
  if (to === 'authority') return amount * meterWeight(ctx, 'authority');
  const bag: YieldBag = {};
  bag[to as Voice] = amount;
  // A line each town counts for itself has its towns in the count already, so one
  // helping pays one town (batch DT19b, `explainCountedByTown`).
  if (pays.where === 'city') {
    return valueOfYields(bag, ctx) * (countsTownByTown(pays) ? 1 : townsAdmitting(ctx, pays.scope));
  }
  if (pays.where === 'capital') {
    // A count of the capital's citizens already sums both capitals for a seat under
    // The Two Capitals (`countOf`), so it pays one helping per citizen and no more.
    const towns = capitalAdmits(ctx, pays.scope);
    const once = pays.count === 'capitalPopulation' || countsTownByTown(pays);
    return valueOfYields(bag, ctx) * (once ? Math.min(1, towns) : towns);
  }
  return valueOfYields(bag, ctx);
}

/**
 * **What a `pays` term is called in the feed** — the dimensions written back
 * into a word.
 *
 * Batch E5 merged eight kinds into one, and the appraisal labelled each term by
 * its bare `kind`; a spectator reading eight identical "pays" lines would have
 * lost exactly what the merge was meant to make legible. So a term says its two
 * dimensions instead. Nothing but the label moves — every figure in this file is
 * the figure the eight arms computed.
 */
function paysWord(effect: CardPaysEffect): string {
  const basis = effect.basis ?? 'flat';
  return `pays ${effect.where} ${basis}`;
}

/** The six voices off any effect that carries a `CardYieldBag`. */
function bagOf(effect: object): YieldBag {
  const bag: YieldBag = {};
  for (const voice of VOICES) {
    const amount = (effect as Record<string, unknown>)[voice];
    if (typeof amount === 'number') bag[voice] = amount;
  }
  return bag;
}

// --- commissions (Dominion batch D16) ----------------------------------------

/**
 * **What a commission is worth to this seat**, or `null` for a row that is not
 * a commission (Dominion batch D16).
 *
 * A commission row usually carries no effects. It pays its reward once its goal
 * is met, so before this batch every commission was worth nothing to a bot. It
 * is priced in two steps:
 *
 *   · **the reward.** A one-time reward (yields, a unit, a great person,
 *     citizens, a timed blessing) is a lump, through `explainLump` or
 *     `lumpOfPoints`, the bot's one exchange rate between a stock and a flow. A
 *     lasting reward (an institution, a free building, a Wildcard chair) pays
 *     every turn for the rest of the game, so it is priced as a rate, as a
 *     card's own effects are;
 *   · **the wait.** The whole reward is discounted by `delayTerm` over the
 *     turns the goal is forecast to take (`commissionForecast`), so a goal the
 *     seat will not meet inside the horizon is worth nothing.
 *
 * It reads every deck's commissions the same way, because it reads only the
 * row's `commission` field and the simulation's own progress on it. A
 * commission this seat has already met is worth nothing more: its reward has
 * been paid, and its institution is already one of the seat's live effects.
 */
export function explainCommission(id: OrderId, ctx: ValueContext): Appraisal | null {
  const spec = orderDef(id).commission;
  if (spec === undefined) return null;
  const sc = statecraftOf(ctx.state, ctx.playerId);
  if (sc !== undefined && commissionFulfilledTurn(sc, id) !== undefined) {
    return appraise([{ label: 'already met, and its reward is paid', value: 0 }]);
  }
  const reward: ValueTerm[] = [];
  for (const line of spec.reward) {
    reward.push(...rewardTerms(line, spec.goals, ctx));
  }
  const forecast = commissionForecast(id, ctx);
  return appraise([
    nest('the reward', appraise(reward)),
    delayTerm(forecast.turns, ctx, forecast.why),
  ]);
}

/**
 * **One step toward a goal** that an arm prices (bot batch BP6, B12): the
 * moment of a counted goal or the figure of a reached one, how many the step
 * adds, and the technologies it completes, for a goal on one technology.
 */
export interface CommissionStep {
  occasion?: TallyOccasion;
  figure?: CommissionFigure;
  count: number;
  techs?: readonly TechId[];
}

/**
 * **What one step toward the seat's open commissions is worth**, as one printed
 * term, or `null` when no open commission counts the step (bot pass 3, batch
 * BP6; `docs/flags.md` (ooooooo) B12: *"while a seat holds an open Commission,
 * the remaining reward joins the price of each action that moves the goal"*).
 *
 * It is touch point (b) of `docs/bot-priorities.md`, the share a chain hands
 * each of its steps (`chainTerm`, `bot.ts`), said for a commission. The share
 * of one goal part is the commission's price (`explainCommission`: the reward
 * at the delay of its forecast) times the part of what is still to come that
 * this step brings, at most all of it. A goal with a floor counts only some
 * moments, so its share is cut to `score.commission.floorShare`, as its
 * forecast is.
 *
 * A counted part grows only while its card sits in a chair, so a step counts
 * for it only then. A reached part counts the step whether the card sits or
 * not, because the card is seated when the goal is met. A part already met
 * gives nothing. A goal the seat will not meet inside the horizon has a price
 * of nought, so its steps read nothing: the pull keeps a seat on a goal it can
 * reach and does not start a goal it cannot, such as a war it would not choose.
 *
 * The arms that ask it: the production table (a wonder: one wonder completed,
 * and its hammers put into a wonder), the beeline (the technologies on a road),
 * the rite plan (a rite started), the gold book (a building bought with gold)
 * and the hex planner (a hex claimed, one more hex owned).
 */
export function commissionPullTerm(ctx: ValueContext, step: CommissionStep): ValueTerm | null {
  if (step.count <= 0) return null;
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return null;
  const sc = player.statecraft;
  const parts: ValueTerm[] = [];
  for (const id of sc.orders) {
    const spec = orderDef(id).commission;
    if (spec === undefined || commissionFulfilledTurn(sc, id) !== undefined) continue;
    // Asked of the row first, which is cheap, so a commission no step moves
    // reads no progress at all.
    const moves = spec.goals.some(
      (goal) =>
        (goal.kind === 'counted' && goal.occasion === step.occasion) ||
        (goal.kind === 'reached' && goal.figure === step.figure),
    );
    if (!moves) continue;
    let share = 0;
    let what = '';
    for (const part of commissionProgress(ctx.state, ctx.playerId, id)) {
      if (part.met) continue;
      const goal = part.goal;
      let adds = 0;
      if (goal.kind === 'counted' && step.occasion === goal.occasion) {
        adds = goal.tech === undefined ? step.count : (step.techs ?? []).includes(goal.tech) ? 1 : 0;
        if (goalHasFloor(goal)) adds *= ctx.ai.score.commission.floorShare;
      } else if (goal.kind === 'reached' && step.figure === goal.figure) {
        adds = step.count;
      }
      if (adds <= 0) continue;
      const remaining = part.need - part.have;
      if (remaining <= 0) continue;
      const here = Math.min(1, adds / remaining);
      if (here > share) {
        share = here;
        what = `${round(Math.min(adds, remaining))} of the ${round(remaining)} ${goal.kind === 'counted' ? goal.occasion : goal.figure} still to come`;
      }
    }
    if (share <= 0) continue;
    const price = explainCommission(id, ctx)?.total ?? 0;
    if (price <= 0) continue;
    parts.push({ label: `${orderDef(id).name}: ${what}, × ${round(share)} of its price ${round(price)}`, value: price * share });
  }
  if (parts.length === 0) return null;
  const folded = appraise(parts);
  return { label: 'a step toward an open commission', value: folded.total, parts: folded.terms };
}

/**
 * **The steps of several moments, as one term**, or `null` when none of them
 * pulls. A row that moves two goals at once (a wonder is one wonder completed
 * and its hammers put into a wonder) carries one term with both.
 */
function pullOfSteps(ctx: ValueContext, steps: readonly CommissionStep[]): ValueTerm | null {
  const found: ValueTerm[] = [];
  for (const step of steps) {
    const term = commissionPullTerm(ctx, step);
    if (term !== null) found.push(...(term.parts ?? [term]));
  }
  if (found.length === 0) return null;
  const folded = appraise(found);
  return { label: 'a step toward an open commission', value: folded.total, parts: folded.terms };
}

/**
 * **A building row's step toward the seat's open commissions** (bot batch BP6,
 * B12), for the production table: a world wonder is one wonder completed, and
 * a wonder or the Magnum Opus takes its cost in hammers put into a wonder (the
 * `wonderProduction` tally counts the hammers a town puts into either). An
 * ordinary building counts once toward a goal for finished buildings.
 */
export function buildingPullTerm(ctx: ValueContext, id: BuildingId): ValueTerm | null {
  const def = buildingDef(id);
  const wonder = isWonder(id);
  if (!wonder && def.endsTheGame !== true) return ordinaryBuildingPullTerm(ctx, id);
  const steps: CommissionStep[] = [
    { occasion: 'wonderProduction', count: buildingProductionCost(id, ctx.state, ctx.playerId) },
  ];
  if (wonder) steps.push({ occasion: 'wonderCompleted', count: 1 });
  return pullOfSteps(ctx, steps);
}

const ORDINARY_BUILDING_PULL = new WeakMap<ValueContext, ValueTerm | null>();

/** A built or bought ordinary building advances the same counted goal. */
export function ordinaryBuildingPullTerm(ctx: ValueContext, id: BuildingId): ValueTerm | null {
  if (isWonder(id) || buildingDef(id).endsTheGame === true) return null;
  return onContext(ORDINARY_BUILDING_PULL, ctx, () =>
    commissionPullTerm(ctx, { occasion: 'buildingCompleted', count: 1 }),
  );
}

/**
 * **A research road's step toward the seat's open commissions** (bot batch BP6,
 * B12), for the beeline: every technology on the road is one completed, and
 * each charter technology on it is one charter technology completed. A goal on
 * one technology (The Great Instrument's Alchemy) counts only a road through
 * that technology.
 */
export function researchPullTerm(ctx: ValueContext, road: readonly TechId[]): ValueTerm | null {
  if (road.length === 0) return null;
  const charters = road.filter((tech) => techDef(tech).charter === true).length;
  const steps: CommissionStep[] = [{ occasion: 'techCompleted', count: road.length, techs: road }];
  if (charters > 0) steps.push({ occasion: 'charterTechCompleted', count: charters, techs: road });
  return pullOfSteps(ctx, steps);
}

/** One appraisal a camp, by its tile index, for the life of a context. */
const CAMP_MEMO = new WeakMap<ValueContext, Map<number, Appraisal>>();

/**
 * Price a camp from its bounty, card rewards, commission progress, expected
 * raids and the settlement site it blocks. Raid value applies only when our
 * town is the nearest target and is inside the camp's attack radius. Expected
 * losses use the simulation's muster cadence and chance of training a unit.
 *
 * Cache each camp for this planning context because several soldiers can ask
 * for the same target. Clearing a remote camp can still pay its bounty.
 */
export function explainCamp(ctx: ValueContext, camp: { col: number; row: number }): Appraisal {
  const memo = onContext(CAMP_MEMO, ctx, () => new Map<number, Appraisal>());
  const key = tileIndex(ctx.state.map, camp.col, camp.row);
  const held = memo.get(key);
  if (held !== undefined) return held;
  const reading = readCamp(ctx, camp);
  memo.set(key, reading);
  return reading;
}

function readCamp(ctx: ValueContext, camp: { col: number; row: number }): Appraisal {
  const state = ctx.state;
  const rules = RULES.barbarians;
  const terms: ValueTerm[] = [];

  // The riders on a cleared camp: a percentage scales the camp's own payout,
  // and a grant is a voice the camp never pays.
  let percent = 0;
  const grants: ValueTerm[] = [];
  for (const { effect } of effectsOfKind(state, ctx.playerId, 'windfallRider')) {
    if (effect.occasion !== 'camp') continue;
    if (effect.percent !== undefined) percent += effect.percent;
    if (effect.grant === undefined) continue;
    let each = firingPerTurn(windfallGrantWorth(effect.grant, ctx, 'camp', effect.inTown), ctx);
    if (effect.perAge === true) each *= Math.max(1, ctx.age);
    if (effect.perSlottedOrder === true) each *= slottedOrderCount(ctx);
    if (each !== 0) grants.push({ label: 'a card that pays when a camp is cleared', value: each });
  }
  const scale = Math.max(0, 100 + percent) / 100;
  terms.push(
    nest(
      `the bounty, ${round(rules.campClearGold * scale)} gold and ${round(rules.campClearFood * scale)} food, paid once`,
      explainLump({ gold: rules.campClearGold * scale, food: rules.campClearFood * scale }, ctx),
    ),
  );
  if (grants.length > 0) terms.push(nest('what this seat’s cards pay when it clears a camp', appraise(grants)));

  const pull = commissionPullTerm(ctx, { occasion: 'campCleared', count: 1 });
  if (pull !== null) terms.push(pull);

  // The raids: a raider marches on the nearest town of a real empire.
  const centre = getTileAt(state.map, camp.col, camp.row);
  if (centre !== undefined) {
    const here = tileHex(centre);
    let ours = Number.POSITIVE_INFINITY;
    let theirs = Number.POSITIVE_INFINITY;
    for (const city of state.cities) {
      const owner = playerById(state, city.ownerId);
      if (owner === undefined || owner.barbarian === true) continue;
      const tile = getTileAt(state.map, city.col, city.row);
      if (tile === undefined) continue;
      const distance = wrappedDistance(state.map, here, tileHex(tile));
      if (city.ownerId === ctx.playerId) ours = Math.min(ours, distance);
      else theirs = Math.min(theirs, distance);
    }
    const melee = bestMeleeFor(state, ctx.playerId);
    const reach = Math.max(0, rules.campAttackRadius);
    const musterChance = Math.max(0, Math.min(100, rules.musterChancePercent)) / 100;
    if (ours <= theirs && ours <= reach && melee !== null && musterChance > 0) {
      const cadence = campCadence(state, camp);
      const hammers = unitProductionCost(state, ctx.playerId, melee) * Math.max(0, ctx.ai.camps.raidLoss);
      terms.push(
        nest(
          `the raiders it sends at this seat: its nearest town of a real empire is ours, ${ours} hexes off`,
          appraise([
            nest(
              `one raid costs ${round(hammers)} hammers of ${unitDef(melee).name}`,
              explainYields({ production: hammers }, ctx),
            ),
            { label: `× ${round(musterChance * 100)}% chance of a unit at each muster`, value: musterChance, op: 'mul' },
            { label: `÷ ${cadence} turns between musters`, value: cadence, op: 'div' },
          ]),
        ),
      );
    } else if (ours > theirs) {
      terms.push({
        label: `its raiders go to another empire's town first (${theirs} hexes off, ours ${ours})`,
        value: 0,
      });
    } else if (ours > reach) {
      terms.push({ label: `our nearest town is beyond this camp's ${reach}-hex attack radius`, value: 0 });
    } else if (musterChance === 0) {
      terms.push({ label: 'this camp cannot train new raiders under the current rules', value: 0 });
    }
    // The ground a settler would found on, inside the guard's ring.
    const chain = ctx.expansion;
    if (chain !== null && chain.refused === null) {
      const site = getTileAt(state.map, chain.site.tile.col, chain.site.tile.row);
      if (site !== undefined && wrappedDistance(state.map, here, tileHex(site)) <= rules.campUnitRadius) {
        const horizon = planTurns(ctx);
        const share = Math.max(0, ctx.ai.camps.siteShare);
        terms.push({
          label:
            `the site at (${chain.site.tile.col},${chain.site.tile.row}) lies inside its guard ring: ` +
            `${round(share)} of the next town's worth ${round(chain.payoff)}, over the ${horizon}-turn horizon`,
          value: (chain.payoff * share) / horizon,
        });
      }
    }
  }
  return appraise(terms);
}

/**
 * **How many turns this seat needs to meet a commission's goal**, and why.
 *
 * Every part of the goal must be met, so the forecast is the slowest part. A
 * part already met takes one turn, because goals are checked at the end of the
 * turn. The forecast never runs past the horizon, where the discount is
 * already nothing.
 *
 *   · **A counted part** needs its remaining occasions at this seat's rate of
 *     them (`occasionForecastRate`). A goal with a floor counts only some
 *     moments, so its rate is cut to `score.commission.floorShare`. The
 *     progress is the card's own tally, so a commission already part of the
 *     way there is nearer.
 *   · **A reached part** needs the rest of its figure at the pace the figure
 *     has grown so far this game. Every figure starts the game near nothing,
 *     so the figure over the turns played is its average growth. The same
 *     `score.commission.priorTurns` slows a young seat's reading, with no
 *     default behind it.
 */
function commissionForecast(id: OrderId, ctx: ValueContext): { turns: number; why: string } {
  const horizon = planTurns(ctx);
  let turns = 1;
  let why = 'the goal is met, and pays at the end of the turn';
  for (const part of commissionProgress(ctx.state, ctx.playerId, id)) {
    if (part.met) continue;
    const goal = part.goal;
    // **Every town, or nothing** (Devotion batch DV9, Commission: The State
    // Church): the goal's figure reads nought until every town is admitted, so
    // the forecast reads the towns admitted and the towns still to admit
    // instead. See `everyTownProgress`.
    const standing = everyTownProgress(goal, ctx) ?? { have: part.have, need: part.need };
    const remaining = standing.need - standing.have;
    if (goal.kind === 'reached' && goal.figure === 'sameElementStages' && ctx.race) {
      const player = ctx.state.players[ctx.playerId]!;
      const completed = Math.floor((player.work?.points ?? 0) / GREAT_WORK_RULES.stagePoints);
      const choicesLeft = GREAT_WORK_RULES.stages.length - (player.work?.boons.length ?? 0);
      const possible = standing.have + choicesLeft >= standing.need;
      const nextPoints = Math.max(0, (completed + remaining) * GREAT_WORK_RULES.stagePoints - (player.work?.points ?? 0));
      turns = Math.max(turns, possible ? Math.ceil(nextPoints / Math.max(1, ctx.race.fundingRate)) : horizon);
      why = possible ? 'repeat an element as the remaining stages complete' : 'not enough stage choices remain';
      continue;
    }
    // A goal met by completing a technology is forecast from the research
    // itself (Scientific batch S13): The Great Instrument's Alchemy and The
    // Royal Charter Commission's charter technology. See `researchGoalForecast`.
    const forecast = researchGoalForecast(goal, ctx) ?? townPopulationGoalForecast(goal, ctx);
    if (forecast !== null) {
      if (forecast.turns < turns) continue;
      turns = Math.max(1, forecast.turns);
      why = forecast.why;
      continue;
    }
    // **The Magisterial goals** (Magisterial batch MG17): a wonder its towns
    // are raising, and the figures of the council, the collection and the
    // works, each read off the board. See `magisterialGoalForecast`.
    const magisterial = magisterialGoalForecast(goal, standing.have, standing.need, ctx);
    if (magisterial !== null) {
      if (magisterial.turns < turns) continue;
      turns = Math.max(1, magisterial.turns);
      why = magisterial.why;
      continue;
    }
    const floor = goalHasFloor(goal) ? ctx.ai.score.commission.floorShare : 1;
    const rate =
      goal.kind === 'counted'
        ? Math.max(occasionForecastRate(goal.occasion, ctx) * floor, buildingGoalRate(goal, ctx))
        : Math.max(smoothedRate(standing.have, 0, ctx), reachedGoalFloor(goal, ctx));
    const needed = rate > 0 ? Math.min(horizon, Math.ceil(remaining / rate)) : horizon;
    if (needed < turns) continue;
    turns = Math.max(1, needed);
    const what = goal.kind === 'counted' ? goal.occasion : goal.figure;
    why =
      rate > 0
        ? `${round(remaining)} more ${what} still to come, at about ${round(rate)} a turn`
        : `${round(remaining)} more ${what} still to come, and no pace to forecast them from`;
  }
  return { turns, why };
}

/**
 * **The least pace a reached goal is forecast at.** A figure grows slowly or not
 * at all in its first turns, so its own record forecast "have 30 citizens" at
 * several hundred turns, and "meet another empire" never. The deck's goals are
 * sized to be met, so a seat is expected to meet one in
 * `score.commission.goalShare` of the horizon. A goal on captured towns waits on
 * a war, so it reads the seat's war plans instead.
 */
function reachedGoalFloor(goal: Extract<CommissionGoal, { kind: 'reached' }>, ctx: ValueContext): number {
  // A goal on every town reads the towns it has already (`everyTownProgress`).
  if (goal.every === true) return 0;
  if (scopeAsks(goal.admits, (part) => part.test === 'captured')) return occasionRate('capture', ctx);
  const horizon = planTurns(ctx);
  return goal.count / (horizon * Math.max(0.01, ctx.ai.score.commission.goalShare));
}

/**
 * **The pace of a goal on one building** (Commission: The Twin Shrines): the goal
 * in `score.commission.goalShare` of the horizon when the towns could raise as
 * many as it asks now, and nought otherwise.
 */
function buildingGoalRate(goal: Extract<CommissionGoal, { kind: 'counted' }>, ctx: ValueContext): number {
  if (goal.building === undefined || goal.occasion !== 'buildingCompleted') return 0;
  const open = openRows(ctx).find((row) => row.id === goal.building)?.towns.length ?? 0;
  if (open < goal.count) return 0;
  const horizon = planTurns(ctx);
  return goal.count / (horizon * Math.max(0.01, ctx.ai.score.commission.goalShare));
}

/** Count only growth that crosses the card's floor and the town's existing size record. */
function qualifyingGrowthRecords(minPopulation: number, ctx: ValueContext): number {
  const horizon = planTurns(ctx);
  const state = ctx.state;
  const read = (town: City): CityYields => foldCity(state, town, [], null, readCity(state, town));
  let records = 0;
  for (const town of citiesOf(state, ctx.playerId)) {
    const surplus = growthSurplus(state, town, read(town), explainFoodCarried(state, town, read));
    if (surplus <= 0) continue;
    let food = town.foodBasket;
    let population = town.population;
    const previousRecord = town.largestSize ?? population;
    // Use today's surplus and each new size's cost. Growth settles once per turn.
    for (let turn = 0; turn < horizon; turn++) {
      food += surplus;
      const needed = citizenGrowthThreshold(population);
      if (food < needed) continue;
      food -= needed;
      population++;
      if (population > previousRecord && population >= minPopulation) records++;
    }
  }
  return records;
}

/** Use each town's own growth because a surplus in one town cannot make another qualify. */
function townPopulationGoalForecast(goal: CommissionGoal, ctx: ValueContext): { turns: number; why: string } | null {
  if (goal.kind !== 'reached' || goal.figure !== 'townsAtPopulation' || goal.populationAtLeast === undefined) return null;
  const population = goal.populationAtLeast;
  const horizon = planTurns(ctx);
  const towns = citiesOf(ctx.state, ctx.playerId);
  if (towns.length < goal.count) return { turns: horizon, why: `${goal.count} towns are needed for the goal` };

  const arrivals = towns.map((town) => {
    if (town.population >= population) return 0;
    let food = -town.foodBasket;
    for (let size = town.population; size < population; size++) food += citizenGrowthThreshold(size);
    // Growth settles at most one citizen per town at the end of a turn.
    const wait = food <= 0 ? 0 : Math.ceil(regrowTurns(town, food, ctx));
    return Math.max(population - town.population, wait);
  }).sort((a, b) => a - b);
  return {
    turns: Math.min(horizon, arrivals[goal.count - 1] ?? horizon),
    why: `time for ${goal.count} towns to reach ${population} citizens at their current growth`,
  };
}

/** Does a counted goal count only some moments (`GoalFloor`)? */
function goalHasFloor(goal: CommissionGoal): boolean {
  if (goal.kind !== 'counted') return false;
  return (
    goal.minPopulation !== undefined ||
    goal.minTownsTaken !== undefined ||
    goal.rank !== undefined ||
    goal.work !== undefined ||
    goal.building !== undefined
  );
}

/**
 * **A rate read off a record, with a cautious default behind it**: `(record +
 * default × priorTurns) ÷ (turns played + priorTurns)`, per turn.
 *
 * A young seat's record is a few turns long and says little, so the default
 * carries it. An old seat's record is long, so its own pace wins. A `null`
 * record is an occasion the board keeps no record of, and the default is all
 * there is to go on.
 */
function smoothedRate(record: number | null, fallback: number, ctx: ValueContext): number {
  if (record === null) return fallback;
  const weight = Math.max(0, ctx.ai.score.commission.priorTurns);
  const span = Math.max(0, ctx.state.turn) + weight;
  if (span <= 0) return fallback;
  return (Math.max(0, record) + fallback * weight) / span;
}

const BUILDING_COMPLETION_PACE = new WeakMap<ValueContext, number>();

/**
 * **How often the seat's towns hold a city project**, for each turn (the deck
 * rework of 2026-12-24). The projects finished over the turns played, or one for
 * each town over the length of a project's effect when the board says less: any
 * town may build one at any time, so a card that pays for them gives the seat a
 * reason to. A named project is an even share of that pace.
 */
function projectHeldRate(ctx: ValueContext, id?: ProjectId): number {
  const done = (ctx.state.players[ctx.playerId]?.projectsCompleted ?? 0) / Math.max(1, ctx.state.turn);
  const ready = ctx.cities / (2 * Math.max(1, RULES.production.projects.effectTurns));
  const pace = Math.max(done, ready * ctx.ai.score.commission.priorShare);
  const kinds = PROJECT_IDS.filter((project) => !isGreatWorkProject(project)).length;
  return id === undefined ? pace : pace / Math.max(1, kinds);
}

/** Use recent ordinary buildings as an estimate. The board keeps no lifetime count. */
function ordinaryBuildingPace(ctx: ValueContext): number {
  return onContext(BUILDING_COMPLETION_PACE, ctx, () => {
    const turns = recentWindow(ctx);
    let recent = 0;
    for (const town of citiesOf(ctx.state, ctx.playerId)) {
      const ordinary = town.buildings.filter((id) => !isWonder(id) && buildingDef(id).endsTheGame !== true);
      recent += stampedSince(town, ordinary, turns, ctx.state.turn);
    }
    return recent / turns;
  });
}

/**
 * **How often this seat meets an occasion a commission counts**, per turn.
 *
 * The seat's own record (`occasionRecord`), with a cautious default taken
 * from `score.tallyForecast`: that table's occasions over the horizon, cut to
 * `score.commission.priorShare`. An occasion the table does not name has no
 * default.
 */
function occasionForecastRate(occasion: TallyOccasion, ctx: ValueContext): number {
  const fallback =
    forecastRate(ctx.ai.score.tallyForecast[occasion], ctx) * ctx.ai.score.commission.priorShare;
  // **Seasons are read off the towns** (Devotion batch DV9, The Founding
  // Vows): the board keeps no record of rites started, but the seasons the
  // seat's towns keep now are its recent pace (`seasonPace`). The cautious
  // default is the floor.
  if (occasion === 'riteStarted') return Math.max(seasonPace(ctx).rate, fallback);
  if (occasion === 'buildingCompleted') return Math.max(ordinaryBuildingPace(ctx), fallback);
  // **The production put into wonders** (Magisterial batch MG17, Commission:
  // The Wonder of the Age): no record, but the towns raising a wonder or the
  // Opus now are its pace. See `wonderHammerRate`.
  if (occasion === 'wonderProduction') return Math.max(wonderHammerRate(ctx), fallback);
  if (occasion === 'projectHeld') return Math.max(projectHeldRate(ctx), fallback);
  // The board keeps no record of discoveries claimed, so the ones in sight are read.
  if (occasion === 'discoveryClaimed') return Math.max(occasionRate('discovery', ctx), fallback);
  // A seat at war, or planning one, takes towns sooner than its record says.
  if (occasion === 'cityCaptured') {
    return Math.max(occasionRate('capture', ctx), smoothedRate(occasionRecord(occasion, ctx), fallback, ctx));
  }
  return smoothedRate(occasionRecord(occasion, ctx), fallback, ctx);
}

/**
 * **How many times this seat has met an occasion this game**, off the records
 * the board keeps, or `null` where it keeps none.
 *
 * Every record here is a lifetime count the simulation writes for its own
 * cards (`Player.enemiesKilled`, `ranksEarned`, `hexesPillaged` and so on), so
 * the bot reads what the seat has done rather than guessing. Two records are
 * partial and say so: buying a hex is one of the three ways to claim one, and
 * a great person recruited stands in for one spent. Switches on an aliased
 * discriminant and ends in a `never`, so a new occasion stops this compiling.
 */
function occasionRecord(occasion: TallyOccasion, ctx: ValueContext): number | null {
  const player = ctx.state.players[ctx.playerId];
  if (player === undefined) return null;
  const kind = occasion;
  switch (kind) {
    case 'barbarianKill':
      // Every kill, less the kills of other empires' units.
      return Math.max(0, (player.enemiesKilled ?? 0) - player.unitsKilled);
    case 'unitKilled':
      return player.enemiesKilled ?? 0;
    case 'unitLost':
      return player.unitsLost;
    case 'goldSpent':
      return player.goldSpent;
    case 'goldSpentOnBuildings':
      // No record splits the gold by what it bought. All gold spent buying is a
      // little high for a seat that also buys units.
      return player.goldSpent;
    case 'unitTrained':
      // Every unit gained (batch BP2). The tally leaves out a bought piece and
      // a conscript, and the board keeps no count of either, so this is a
      // little high for a seat that buys or levies many.
      return unitsGainedMatching(ctx);
    case 'unitGained':
      return unitsGainedMatching(ctx);
    case 'militaryGained':
      return unitsGainedMatching(ctx, { category: 'military' });
    case 'campCleared':
      return player.campsCleared;
    case 'cityCaptured':
      return player.citiesCaptured;
    case 'wonderOrCapitalCaptured':
      // No record of its own. A town that held a wonder or was a first town
      // is some of the towns taken, the share a goal's floor keeps.
      return player.citiesCaptured * ctx.ai.score.commission.floorShare;
    case 'hexClaimed':
      return player.tilesPurchased;
    case 'greatPersonSpent':
      return player.greatPeopleRecruited;
    case 'wonderAnywhere':
      return ctx.state.wonders.length;
    case 'rankEarned':
      return player.ranksEarned ?? 0;
    case 'hexPillaged':
      return player.hexesPillaged ?? 0;
    case 'sizeRecord':
      return boardTempo(ctx).growths;
    case 'improvementBuilt':
    case 'uniqueImprovementBuilt':
      return citiesOf(ctx.state, ctx.playerId).reduce((sum, city) => sum + ownedTiles(ctx.state, city).filter(tile => tile.improvement !== undefined && (occasion === 'improvementBuilt' || isUniqueImprovement(tile.improvement))).length, 0);
    case 'publicWorkCompleted':
      // Expansionist batch E11, The Aediles (batch E13). No record of its own:
      // the public works this seat's towns have built. It is partial, as
      // `hexClaimed` is, because a captured town's works count here and not
      // in the tally. A work a card holds for a town was never built, so it
      // does not count.
      return publicWorksBuilt(ctx);
    case 'techCompleted':
      // Scientific batch S6: every technology this seat holds, charters
      // included, as the tally counts them.
      return player.techsResearched.length;
    case 'charterTechCompleted':
      // Scientific batch S6: the charter technologies among them.
      return player.techsResearched.filter((id) => isTechId(id) && techDef(id).charter === true)
        .length;
    case 'buildingCompleted': return null;
    // The projects finished. A project an act held is not in the record.
    case 'projectHeld': return player.projectsCompleted ?? 0;
    // The board keeps no count of discoveries claimed.
    case 'discoveryClaimed': return null;
    case 'citizenSpent': return player.citizensLevied ?? 0;
    case 'commissionMet': return player.statecraft.commissionsFulfilled?.length ?? 0;
    case 'pillageTrader': return null;
    case 'buildingPurchased':
    case 'riteStarted':
    case 'foreignCityConverted':
    case 'warEnded':
      return null;
    case 'faithPurchase':
    case 'goldPurchase':
      // Batch R1, The Strongbox. The board keeps no count of purchases with
      // gold, so there is no record and the forecast reads the default.
      return null;
    case 'orderSeated': return null;
    case 'draftRerolled': return null;
    case 'orderGained': return countProbe(ctx, 'ordersHeld');
    case 'greatPersonGained': return player.greatPeopleRecruited;
    case 'wonderCompleted':
      // Magisterial batch MG4, Commission: The Eighth Wonder (batch MG17). The
      // claim register names the empire that finished each wonder, so it is
      // this seat's full record. A wonder its towns are raising now is read
      // off the board (`magisterialGoalForecast`).
      return ctx.state.wonders.filter((claim) => claim.playerId === ctx.playerId).length;
    case 'wonderProduction':
      // Magisterial batch MG4, Commission: The Wonder of the Age (batch MG17).
      // The board keeps no record of the production put into wonders, so the
      // rate is read off the towns raising one now (`occasionForecastRate`).
      return null;
    default:
      return unreadTally(kind);
  }
}

/** `occasion` is `never` here: a member added to `TallyOccasion` stops this compiling. */
function unreadTally(_occasion: never): number | null {
  return null;
}

/**
 * **Units this seat has ever gained whose type the filter admits**, every unit
 * when there is no filter (batch BP2, `docs/flags.md` (ooooooo) B9).
 *
 * Read off `Player.unitsGained`, the sim's record of every unit `realiseItem`
 * brings into being: trained, bought, granted or levied. Every pace the bot
 * reads for units (a rider on a unit gained, a Scaler's count, the rally, the
 * timed stamp, the levied share) reads this. The bot used to read
 * `Player.unitsBuilt`, which counts only the settler and the worker because it
 * sets their price, so every military pace read close to nought.
 */
export function unitsGainedMatching(ctx: ValueContext, filter?: UnitFilter): number {
  const gained = ctx.state.players[ctx.playerId]?.unitsGained;
  if (gained === undefined) return 0;
  let total = 0;
  for (const type of UNIT_TYPE_IDS) {
    const count = gained[type] ?? 0;
    if (count === 0 || !unitMatches(type, filter)) continue;
    total += count;
  }
  return total;
}

/**
 * **How often this seat meets a commission**, per turn: its record of met
 * commissions, with `score.commission.metOverHorizon` as the cautious default.
 * The Ovation's moment and The Res Gestae's count both read it.
 */
function commissionMetRate(ctx: ValueContext): number {
  const sc = statecraftOf(ctx.state, ctx.playerId);
  const record = sc?.commissionsFulfilled?.length ?? 0;
  return smoothedRate(record, forecastRate(ctx.ai.score.commission.metOverHorizon, ctx), ctx);
}

/**
 * Each term prices one part of the commission reward.
 *
 * Read in the order `payCommission` reads a row: a row paid to each town pays
 * nothing else, and every other field adds its own term. Each figure the
 * reward reads off the board when the goal is met is read now, and never as
 * less than the goal itself guarantees (a treasury goal of 2,000 pays at least
 * on 2,000).
 */
function rewardTerms(
  reward: CommissionReward,
  goals: readonly CommissionGoal[],
  ctx: ValueContext,
): ValueTerm[] {
  const terms: ValueTerm[] = [];
  if (reward.bead !== undefined) {
    terms.push(nest('a bead for the Great Work', lumpOfPoints(ctx.ai.weights.bead, ctx)));
  }
  if (reward.eachTown === true) {
    if (reward.yield === undefined || reward.amount === undefined) return terms;
    if (reward.fromFigure !== undefined) {
      // Each town from its own figure: the towns' figures add up to the
      // empire's, so the whole reward is the amount times the empire's figure.
      const from = reward.fromFigure;
      let figure = reward.scope === undefined ? rewardFigure(reward, goals, ctx)
        : citiesOf(ctx.state, ctx.playerId).filter(town => cityScopeAdmits(ctx.state, town, reward.scope, ctx.playerId))
          .reduce((sum, town) => sum + (townFigure(ctx.state, town, from) ?? 0), 0);
      if (from === 'townPopulation' && reward.scope?.test === 'populationAtLeast') {
        for (const goal of goals) {
          if (goal.kind !== 'reached' || goal.figure !== 'townsAtPopulation') continue;
          const floor = goal.populationAtLeast ?? 0;
          if (floor >= reward.scope.value) figure = Math.max(figure, goal.count * floor);
        }
      }
      const bag: YieldBag = { [reward.yield]: reward.amount * figure };
      terms.push(
        nest(
          `${reward.amount} ${reward.yield} for each of ${round(figure)} ${reward.fromFigure}, once`,
          explainLump(bag, ctx),
        ),
      );
      return terms;
    }
    // A reward to the towns of a kind is priced at no fewer than one such town:
    // the goal that pays it usually makes one (Man the Walls' garrisons).
    const towns = Math.max(townsAdmitting(ctx, reward.scope), Math.min(1, ctx.cities));
    const bag: YieldBag = { [reward.yield]: reward.amount * towns };
    terms.push(
      nest(
        `${reward.amount} ${reward.yield} in each of ${round(towns)} towns, once`,
        explainLump(bag, ctx),
      ),
    );
    return terms;
  }
  if (reward.yield !== undefined && reward.amount !== undefined) {
    const figure = rewardFigure(reward, goals, ctx);
    const bag: YieldBag = { [reward.yield]: reward.amount * figure };
    terms.push(nest(`${round(reward.amount * figure)} ${reward.yield}, once`, explainLump(bag, ctx)));
  }
  if (reward.unit !== undefined) {
    // A combat unit is a piece, as a gifted soldier is everywhere else in this
    // file. A civilian is priced as a worker, the one civilian the weight table
    // prices. Both arrive once, so both go through the lump.
    const fights = reward.unit === 'bestMelee' || isCombatant(unitDef(reward.unit));
    const points = fights
      ? ctx.ai.weights.military * ctx.ai.score.combatScale
      : ctx.ai.weights.worker;
    terms.push(nest(`a free ${reward.unit}, once`, lumpOfPoints(points, ctx)));
  }
  if (reward.timed !== undefined) {
    // The timed grant's reading in `windfallGrantWorth`: the effects for as
    // many turns as they hold, as a share of the lump's turns.
    const turns = Math.max(0, reward.timed.turns);
    const share = turns / incomeTurns(ctx);
    terms.push({
      label: `its effects for ${turns} turns`,
      value: scoreEffects(reward.timed.effects, ctx) * share,
    });
  }
  if (reward.greatPerson !== undefined) {
    // A great person, priced at the renown the seat's next one would cost.
    const player = ctx.state.players[ctx.playerId];
    const renown = player === undefined ? 0 : renownThreshold(ctx.state, player);
    terms.push(
      nest(
        'a great person, at the renown one costs',
        lumpOfPoints(renown * ctx.ai.weights.renown, ctx),
      ),
    );
  }
  if (reward.citizens !== undefined && reward.citizens > 0) {
    const to = reward.citizensTo ?? 'capital';
    const towns = to === 'capital' ? 1 : to === 'eachTown' ? ctx.cities : Math.min(Math.max(0, to.smallest), ctx.cities);
    const food = reward.citizens * towns * growthThreshold(ctx);
    terms.push(nest(`${reward.citizens} citizens in ${towns} towns, once`, explainLump({ food }, ctx)));
  }
  if (reward.building !== undefined) {
    // A building pays every turn it stands, so it is a rate: the founding
    // rider's reading of a building raised free.
    const def = buildingDef(reward.building);
    const bag: YieldBag = {};
    for (const voice of VOICES) bag[voice] = def[voice] ?? 0;
    terms.push({
      label: `a free ${reward.building}`,
      value: valueOfYields(bag, ctx) + explainBuildingRow(reward.building, ctx).total,
    });
  }
  if (reward.wildcardChairs !== undefined && reward.wildcardChairs > 0) {
    // A chair for the rest of the game, as `slotRider` prices one
    // (`extraChairsWorth`, bot batch BP7).
    terms.push({
      label: `${reward.wildcardChairs} more Wildcard chairs`,
      value: extraChairsWorth(reward.wildcardChairs, ctx),
    });
  }
  for (const effect of reward.lasting ?? []) {
    // Price the reward on today's board and at the minimum its own goal requires.
    const guaranteed = guaranteedCount(effect, goals);
    const foreignShare = effect.kind === 'pays' && effect.where === 'route' &&
      effect.crossing === 'international' && effect.share?.length === 1 && effect.share[0]?.yield === 'all'
      ? effect.share[0].percent / 100 : undefined;
    // An active route can still earn the reward when there is no new route to open.
    const board = foreignShare === undefined ? lastingWorth(effect, ctx)
      : valueOfYields(foldRouteYield(senderRouteYields(ctx.state, ctx.playerId)), ctx) * foreignShare;
    const counted =
      guaranteed === 0
        ? 0
        : explainForecastCount([effect], guaranteed, 'what the goal guarantees', ctx).total;
    // **And never less than the towns the goal guarantees** (Devotion batch
    // DV9, Commission: The State Church): a goal that admits so many towns of
    // the effect's own scope leaves at least that many when it is met. See
    // `guaranteedTownsWorth`.
    const towns = guaranteedTownsWorth(effect, goals, ctx);
    let routesWorth = 0;
    if (foreignShare !== undefined) {
      const base = RULES.trade.international;
      for (const goal of goals) {
        if (goal.kind !== 'reached' || goal.figure !== 'tradePartnerEmpires') continue;
        // Each required partner entails a route that pays the foreign sender rate.
        routesWorth = goal.count * foreignShare *
          valueOfYields({ gold: base.gold, science: base.science, culture: base.culture }, ctx);
      }
    }
    const floor = Math.max(counted, towns.worth, routesWorth);
    terms.push({
      label:
        floor > board && floor === routesWorth
          ? 'for the rest of the game: the foreign routes the goal requires'
          : floor > board
          ? counted >= towns.worth
            ? `for the rest of the game: ${effect.kind}, at the ${guaranteed} the goal guarantees`
            : `for the rest of the game: ${effect.kind}, in the ${towns.towns} towns the goal guarantees`
          : `for the rest of the game: ${effect.kind}`,
      value: Math.max(board, floor),
    });
  }
  if (reward.postsInPartnerCapitals === true) {
    // **Your trading post in each partner's capital** (Commerce batch T4, The
    // World's Fair; priced in batch T9). See `partnerPostTerms`.
    for (const term of partnerPostTerms(goals, ctx)) terms.push(term);
  }
  if (reward.doctrineOffer === true) {
    // **A Doctrine offer** (Magisterial batch MG7, Commission: The Golden
    // Bull; priced in batch MG17): the best Doctrine the offer would deal.
    // See `doctrineOfferWorth`.
    const offer = doctrineOfferWorth(ctx);
    terms.push({
      label:
        offer.options === 0
          ? 'a Doctrine offer, once: no Doctrine of its government’s tier is left to offer'
          : `a Doctrine offer, once: the best of ${offer.options} Doctrines, held for good`,
      value: offer.worth,
    });
  }
  if (reward.claimWithin !== undefined && reward.claimWithin > 0) {
    // **The unowned land around the goal's work** (Magisterial batch MG15,
    // Commission: The Paradise Garden; priced in batch MG17), held for good.
    // See `claimWithinWorth`.
    const land = claimWithinWorth(reward.claimWithin, goals, ctx);
    terms.push({
      label: `the ${land.hexes} unowned hexes within ${reward.claimWithin} of a work, held for good`,
      value: land.worth,
    });
  }
  return terms;
}

/**
 * The figure a reward's `amount` is scaled by: `fromFigure` read now, but
 * never less than the goal guarantees; `fromGoal` from what the goal will
 * count; otherwise one.
 */
function rewardFigure(
  reward: CommissionReward,
  goals: readonly CommissionGoal[],
  ctx: ValueContext,
): number {
  if (reward.fromFigure !== undefined) {
    const now = commissionFigure(ctx.state, ctx.playerId, reward.fromFigure);
    if (reward.fromFigure === 'foreignFollowingPopulation') {
      const towns = goalFigure('foreignTownsFollowing', goals);
      return Math.max(now, towns * Math.max(1, convertTownPopulation(ctx)));
    }
    return Math.max(now, goalFigure(reward.fromFigure, goals));
  }
  if (reward.fromGoal !== undefined) {
    // The towns the goal takes, each at least as large as its floor and as
    // large as this seat's own middling town, the one size the bot can read.
    let figure = 0;
    for (const goal of goals) {
      if (goal.kind !== 'counted') continue;
      figure +=
        reward.fromGoal === 'population'
          ? goal.count * Math.max(goal.minPopulation ?? 0, meanPopulation(ctx))
          : goal.count;
    }
    return figure;
  }
  return 1;
}

/** The count a reached goal asks of this figure, or nought when no goal asks it. */
function goalFigure(
  figure: CommissionReward['fromFigure'],
  goals: readonly CommissionGoal[],
): number {
  let most = 0;
  for (const goal of goals) {
    if (goal.kind === 'reached' && goal.figure === figure) most = Math.max(most, goal.count);
  }
  return most;
}

/** The mean citizens of this seat's towns, or one for a seat with none. */
function meanPopulation(ctx: ValueContext): number {
  let people = 0;
  let towns = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    people += city.population;
    towns += 1;
  }
  return towns === 0 ? 1 : people / towns;
}

/**
 * **What an institution pays each turn, for the rest of the game.**
 *
 * The effect's own price on this board. One case reads more: an effect that
 * pays in towns or hexes of a kind this seat holds none of (a captured town, a
 * citadel, the town the goal marks) reads nothing today, but the goal that
 * grants it usually makes one. So such an effect is priced at one town (or one
 * hex) of what it pays: the same effect with the narrowing taken off, shared
 * over the towns (or hexes) it would then reach. It is the wonder idiom of
 * `townsAdmitting` read one shape over.
 */
function lastingWorth(effect: CardEffect, ctx: ValueContext): number {
  const board = scoreEffects([effect], ctx);
  if (board !== 0) return board;
  if (effect.kind === 'pays' && effect.where === 'hex') {
    if (effect.on === undefined && effect.scope === undefined) return board;
    const open: CardPaysEffect = { ...effect };
    delete open.on;
    delete open.scope;
    const hexes = workedHexesAdmitting(ctx, open);
    return hexes <= 0 ? board : scoreEffects([open], ctx) / hexes;
  }
  if (!('scope' in effect) || effect.scope === undefined || ctx.cities <= 0) return board;
  const open = { ...effect };
  delete open.scope;
  return scoreEffects([open], ctx) / ctx.cities;
}

// --- the Dominion stand-ins (batch D16) --------------------------------------

/** Does a combat condition ask this test, alone or inside an `all`? */
function namesCondition(when: CombatCondition, test: CombatCondition['test']): boolean {
  if (when.test === test) return true;
  if (when.test === 'all') return when.of.some((part) => namesCondition(part, test));
  return false;
}

/**
 * **The share of fights a line against a more learned empire pays in** (The
 * Upstarts): the empires met that know more technologies than this seat, over
 * the empires met, times `score.dominion.vsMoreTechs` (the share of fights
 * against an empire rather than the wild). Nothing while the seat has met
 * nobody.
 */
function vsMoreTechsShare(ctx: ValueContext): number {
  const rivals = metRivals(ctx.state, ctx.playerId);
  if (rivals.length === 0) return 0;
  let ahead = 0;
  for (const rival of rivals) {
    if (knowsMoreTechs(ctx.state, ctx.playerId, rival.id)) ahead += 1;
  }
  return (ahead / rivals.length) * ctx.ai.score.dominion.vsMoreTechs;
}

/** The `connected` town scope, frozen once so the scope memo can remember it. */
const CONNECTED_TOWNS: CityScope = { test: 'connected' };

/**
 * **The share of the army a line for units in a connected town reaches** (The
 * Relay Stations): the share of this seat's towns that are connected (the
 * capital is one, by the ruling of 2026-12-19), times
 * `score.dominion.connectedTown` (the share of the army that starts a turn in
 * a town).
 */
function connectedTownShare(ctx: ValueContext): number {
  if (ctx.cities <= 0) return 0;
  const joined = townsAdmitting(ctx, CONNECTED_TOWNS) / ctx.cities;
  return joined * ctx.ai.score.dominion.connectedTown;
}

/** Great generals this seat has standing in the field. */
function generalsInField(ctx: ValueContext): number {
  let generals = 0;
  for (const unit of ctx.state.units) {
    if (unit.ownerId !== ctx.playerId || unit.person === undefined) continue;
    if (!isGreatPersonId(unit.person)) continue;
    if (greatPersonDef(unit.person).family === 'general') generals += 1;
  }
  return generals;
}

/**
 * **Rally to the Standard**: the units of the rule's class this seat gains a
 * turn (its record of units completed over the turns played), each worth
 * `score.dominion.rallyToGeneral` of a piece for appearing beside a general.
 * Nothing while no general stands in the field, because then the rule moves
 * nobody.
 */
function rallyWorth(filter: UnitFilter | undefined, ctx: ValueContext): number {
  if (generalsInField(ctx) === 0) return 0;
  const rate = unitsGainedMatching(ctx, filter) / Math.max(1, ctx.state.turn);
  const piece = ctx.ai.weights.military * ctx.ai.score.combatScale;
  return rate * ctx.ai.score.dominion.rallyToGeneral * piece;
}

/**
 * **The Limitanei**: one more worked hex for each combat unit of this seat on
 * the hex of a town the rule admits, up to the rule's cap, each worth
 * `score.dominion.garrisonWorks` of the seat's mean worked hex. Counted off
 * the board as it stands, as `cardGarrisonSeats` counts the garrison.
 */
function garrisonWorksWorth(
  cap: number | undefined,
  scope: CityScope | undefined,
  ctx: ValueContext,
): number {
  const most = cap === undefined ? Number.POSITIVE_INFINITY : Math.max(0, cap);
  let seats = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    if (scope !== undefined && !cityScopeAdmits(ctx.state, city, scope, ctx.playerId)) continue;
    let garrison = 0;
    for (const unit of ctx.state.units) {
      if (unit.ownerId !== ctx.playerId || unit.col !== city.col || unit.row !== city.row) continue;
      if (isCombatant(unitDef(unit.type))) garrison += 1;
    }
    seats += Math.min(garrison, most);
  }
  if (seats === 0) return 0;
  return seats * meanWorkedHex(ctx) * ctx.ai.score.dominion.garrisonWorks;
}

/**
 * What one hex this seat works is worth a turn, on average, through each
 * town's own reading of its hexes. Remembered for the sitting.
 */
const WORKED_HEX_MEMO = new WeakMap<ValueContext, number>();
function meanWorkedHex(ctx: ValueContext): number {
  return onContext(WORKED_HEX_MEMO, ctx, () => {
    let worth = 0;
    let hexes = 0;
    for (const city of citiesOf(ctx.state, ctx.playerId)) {
      const context = cityContext(ctx.state, city);
      for (const cell of city.workedTiles) {
        const tile = getTileAt(ctx.state.map, cell.col, cell.row);
        if (tile === undefined) continue;
        worth += valueOfYields(bagOfTileYield(foldTile(tile, context)), ctx);
        hexes += 1;
      }
    }
    const mean = hexes === 0 ? 0 : worth / hexes;
    return mean;
  });
}

/**
 * **What one raid pays this seat**: the base plunder (`improvements.
 * pillageGold`) and the grants of every pillage rider on its seated Orders,
 * each at the rider arm's own reading. A rider's `percent` scales the base
 * plunder, as `windfallPayout` scales it.
 *
 * In full, with no lump exchange (bot batch BP4): both readers multiply it by a
 * number of raids a turn, which makes it a rate, as a rider at its rate is
 * (`scoreWindfallRider`).
 */
function pillagePlunderWorth(ctx: ValueContext): number {
  let share = 1;
  let grants = 0;
  for (const held of slottedOrderEffects(ctx)) {
    if (held.kind !== 'windfallRider' || held.occasion !== 'pillage') continue;
    share += (held.percent ?? 0) / 100;
    if (held.grant !== undefined) grants += firingPoints(windfallGrantWorth(held.grant, ctx));
  }
  const base = explainYields({ gold: RULES.improvements.pillageGold }, ctx).total;
  return base * share + grants;
}

/** The empires this seat is at war with, off the war register. */
function enemiesOf(ctx: ValueContext): number[] {
  const enemies: number[] = [];
  for (const war of ctx.state.wars) {
    if (war.a === ctx.playerId) enemies.push(war.b);
    else if (war.b === ctx.playerId) enemies.push(war.a);
  }
  return enemies;
}

/**
 * **The Longships**: each warship of this seat raids at the end of a turn of
 * war, so the price is its warships, times the share that find an enemy work
 * on the shore (`score.dominion.shoreRaid`), times what one raid pays. That is
 * raids a turn times the plunder in full (`pillagePlunderWorth`, bot batch BP4).
 * Nothing at peace, as War Feeds Itself's harvest is worth nothing at peace.
 */
function shoreRaidWorth(ctx: ValueContext): number {
  if (enemiesOf(ctx).length === 0) return 0;
  let ships = 0;
  for (const unit of ctx.state.units) {
    if (unit.ownerId !== ctx.playerId) continue;
    const def = unitDef(unit.type);
    if (def.category === 'naval' && isCombatant(def)) ships += 1;
  }
  if (ships === 0) return 0;
  return ships * ctx.ai.score.dominion.shoreRaid * pillagePlunderWorth(ctx);
}

/** A siege can stop ordinary production as well as Great Work funding. */
function siegeProductionBlockWorth(ctx: ValueContext): number {
  let raising = 0;
  for (const rival of metRivals(ctx.state, ctx.playerId)) {
    if (citiesOf(ctx.state, rival.id).length > 0) raising += 1;
  }
  return raising * ctx.ai.score.dominion.siegeProductionBlock;
}

// --- the Scientific stand-ins (batch S13) ------------------------------------

/**
 * **What a technology costs this seat, in beakers**: the simulation's own price
 * list, folded (`foldTechCost(explainTechCost(...))`). A charter technology
 * carries its premium, and every card that changes a price (The Commonplace
 * Book, The Patent Office, The Translation Movement) is counted, so the bot
 * and the reducer charge the same figure.
 *
 * Every reader of a technology's price in the bot asks this: the goal search
 * and its chains (`chain.ts`), the plan's landings (`plan.ts`) and the cheapest
 * fallback (`bot.ts`). It is remembered for the sitting, because those readers
 * ask it of the same nodes many times in one decision, and the price cannot
 * change inside one.
 */
const TECH_COST_MEMO = new WeakMap<ValueContext, Map<TechId, number>>();
export function techCostFor(ctx: ValueContext, tech: TechId): number {
  const held = onContext(TECH_COST_MEMO, ctx, () => new Map<TechId, number>());
  const found = held.get(tech);
  if (found !== undefined) return found;
  const player = playerById(ctx.state, ctx.playerId);
  const cost =
    player === undefined
      ? techDef(tech).cost
      : foldTechCost(explainTechCost(ctx.state, player, tech));
  held.set(tech, cost);
  return cost;
}

/** A grant of current research covers the unfinished part of the selected node. */
function currentResearchWorth(ctx: ValueContext): number {
  const player = ctx.state.players[ctx.playerId];
  if (!player?.researching || !isTechId(player.researching)) return 0;
  return explainYields({ science: Math.max(0, techCostFor(ctx, player.researching) - player.sciencePool) }, ctx).total;
}

/**
 * Forecast an ordered research path at the current science rate. Progress
 * belongs to its technology. Only an unassigned pool can fund any first node.
 * Overflow can pay later nodes in the same turn, but progress parked on a later
 * node cannot make an earlier node arrive sooner.
 */
export function researchPathForecast(ctx: ValueContext, road: readonly TechId[]): {
  beakers: number;
  delay: number;
  landings: ReadonlyMap<TechId, number>;
} {
  const player = playerById(ctx.state, ctx.playerId);
  let balance = player?.researching == null ? -(player?.sciencePool ?? 0) : 0;
  let beakers = 0;
  const rate = Math.max(1, ctx.scienceRate);
  const landings = new Map<TechId, number>();
  for (const tech of road) {
    balance += techCostFor(ctx, tech) - (player === undefined ? 0 : bankedTowardTech(player, tech));
    beakers = Math.max(beakers, balance);
    landings.set(tech, beakers / rate);
  }
  return { beakers, delay: beakers / rate, landings };
}

/** Additional science needed for a technology and its unfinished prerequisites. */
function researchBeakersTo(ctx: ValueContext, tech: TechId): number {
  return researchPathForecast(ctx, researchExpansion(ctx.state, ctx.playerId, tech)).beakers;
}

/**
 * **What a technology charter is worth to this seat**, or `null` for a row
 * that opens no technology.
 *
 * A charter acts once, on the pick: it opens a technology this seat may then
 * research (`applyCharter`). The row has no effects and never takes a chair,
 * so before this batch every charter was worth nothing to a bot. Its worth is
 * what knowing the technology gives (`explainCharterKnowledge`), discounted by
 * `delayTerm` for the turns until the seat knows it. Those turns are the
 * beakers of the technology and every node it still needs, at the folded price
 * (the charter premium included), over the seat's science rate.
 *
 * The research beakers are a wait and not a cost, which is how the goal search
 * reads every node (`techChain`): the wait is charged by the discount.
 *
 * A charter whose technology the seat already knows or has already opened is
 * worth nothing more. That is also why a held charter is never worth a chair.
 *
 * **A charter that opens something else** (bot pass 3, batch BP7; `docs/flags.md`
 * (ooooooo) B10) is priced through the reading that exists for what it opens
 * (`explainCharterOpening`). Before this batch the seven live ones read nothing.
 */
export function explainCharter(id: OrderId, ctx: ValueContext): Appraisal | null {
  const unlocks = orderDef(id).charter?.unlocks;
  if (unlocks === undefined) return null;
  const tech = unlocks.tech;
  if (tech === undefined) return explainCharterOpening(unlocks, ctx);
  // A retired charter may name a technology the tree no longer holds (the
  // Metallurgists' and the Naturalists'). It opens nothing, so it is no charter.
  if (!isTechId(tech)) return null;
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return null;
  const name = techDef(tech).name;
  if (player.techsResearched.includes(tech) || player.charteredTechs.includes(tech)) {
    return appraise([{ label: `${name} is already open to this empire`, value: 0 }]);
  }
  const beakers = researchBeakersTo(ctx, tech);
  const turns = beakers / Math.max(1, ctx.scienceRate);
  return appraise([
    nest(`what knowing ${name} gives`, explainCharterKnowledge(tech, ctx)),
    delayTerm(
      turns,
      ctx,
      `${round(beakers)} beakers to research ${name} and what it needs, at the folded price`,
    ),
  ]);
}

/**
 * **What a charter that opens no technology is worth** (bot pass 3, batch BP7;
 * `docs/flags.md` (ooooooo) B10, as the proposal of 2026-11-12 put it: "price
 * each Charter through the reading that exists for what it opens"):
 *
 *   · **a building** (The Planters' Charter): the shelf it opens, in the towns
 *     that would raise it (`scoreUnlockedBuilding`), the reading a technology's
 *     building and an `unlocksBuilding` card take;
 *   · **a unit** (Numidian Cavalry, The Chartered Company): the `unlocksUnit`
 *     reading, a line of soldiers priced as one of them;
 *   · **a rite** (The Fast, The Sabbath Laws): one town's blessing
 *     (`explainRite`, on a one-town context as the levy's rite reads it), times
 *     the seat's towns, at nought or more, because the seat need not say a rite
 *     that costs it;
 *   · **improvements** use the best known legal sites and their neighbours.
 *
 * Something the seat has opened already is worth nothing more.
 */
function explainCharterOpening(unlocks: CharterSpec['unlocks'], ctx: ValueContext): Appraisal | null {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return null;
  const terms: ValueTerm[] = [];
  // A retired charter may name a row the tables no longer hold (The Purple Works'
  // and The Dye Vats' buildings), as a retired technology charter may. Such a row
  // opens nothing.
  if (unlocks.building !== undefined && isBuildingId(unlocks.building)) {
    const id = unlocks.building;
    const name = buildingDef(id).name;
    terms.push(
      player.charteredBuildings.includes(id)
        ? { label: `the ${name} is already open to this empire`, value: 0 }
        : { label: `the ${name}, in the towns that would raise it`, value: scoreUnlockedBuilding(id, ctx) },
    );
  }
  if (unlocks.unit !== undefined && isUnitTypeId(unlocks.unit)) {
    terms.push({
      label: `the ${unitDef(unlocks.unit).name}, a piece the towns may raise`,
      value: scoreEffects([{ kind: 'unlocksUnit', unit: unlocks.unit }], ctx),
    });
  }
  if ((unlocks.rites ?? []).length > 0) {
    const here: ValueContext = { ...ctx, cities: 1 };
    const towns = Math.max(0, ctx.cities);
    for (const rite of unlocks.rites ?? []) {
      if (!isRiteId(rite)) continue;
      const name = riteDef(rite).name;
      if (player.charteredRites.includes(rite)) {
        terms.push({ label: `${name} is already open to this empire`, value: 0 });
        continue;
      }
      const blessing = explainRite(rite, here);
      // **The parts carry the multiplication** (bot batch BP10): the slow fold
      // audit found this term printing one town's blessing as its only part
      // beside a value of that blessing times the towns, on the first board
      // where a seat with two towns drafted The Fast. The value is the fold.
      const parts: ValueTerm[] = [
        nest('one town’s blessing', blessing),
        blessing.total > 0
          ? { label: `× ${towns} town${towns === 1 ? '' : 's'}`, value: towns, op: 'mul' }
          : { label: '× 0: a rite that pays nothing is not said', value: 0, op: 'mul' },
      ];
      terms.push({
        label: `${name}: one town’s blessing × ${towns} town${towns === 1 ? '' : 's'}, at nought or more`,
        value: foldTerms(parts),
        parts,
      });
    }
  }
  for (const id of charterImprovements({ unlocks })) {
    const value = charterSiteValue(ctx, id);
    terms.push({ label: `${improvementDef(id).name} on the best legal sites`, value });
  }
  return terms.length === 0 ? null : appraise(terms);
}

/** Index tiles beside owned works that gain from a new neighbour. An ordinary farm rarely affects another work. */
function nearReceiver(ctx: ValueContext, tile: Tile): boolean {
  const { state, playerId } = ctx;
  const sites = slateMemo(state, 'economy', 'workReceivingNeighbours', String(playerId), () => {
    const found: Record<number, true> = {};
    for (const city of citiesOf(state, playerId)) {
      for (const candidate of ownedTiles(state, city)) {
        if (!candidate.improvement || !improvementDef(candidate.improvement).perNeighbour) continue;
        for (const near of tileNeighbors(state.map, candidate)) found[tileIndex(state.map, near.col, near.row)] = true;
      }
    }
    return found;
  });
  return sites[tileIndex(state.map, tile.col, tile.row)] === true;
}

/** Benefits that do not require a citizen on the proposed tile. Both workers and Charter picks use this estimate. */
export function workPlacementTerms(ctx: ValueContext, tile: Tile, id: ImprovementId, ground: TileContextField): ValueTerm[] {
  const def = improvementDef(id);
  const old = tile.improvement ? improvementDef(tile.improvement) : undefined;
  const terms: ValueTerm[] = [];
  if (def.claimsUnowned !== undefined) {
    let value = 0;
    for (const near of mapRange(ctx.state.map, tileHex(tile), def.claimsUnowned)) {
      if (tileOwnerCityId(ctx.state, near.col, near.row) !== null || !isExploredBy(ctx.state, ctx.playerId, near.col, near.row)) continue;
      value += claimedHexWorth(ctx, near);
    }
    if (value) terms.push({ label: 'the known unowned ground it claims', value });
  }
  const happiness = (def.happiness ?? 0) - (old?.happiness ?? 0);
  if (happiness && tileOwnerPlayerId(ctx.state, tile.col, tile.row) === ctx.playerId) {
    terms.push({ label: 'happiness from the owned improvement', value: happiness * meterWeight(ctx, 'happiness') });
  }
  const defense = (def.defense ?? 0) - (old?.defense ?? 0);
  if (defense) terms.push({ label: 'strength when defending this tile', value: defense * ctx.ai.workers.workDefenseValue });
  const renown = (def.renown?.amount ?? 0) - (old?.renown?.amount ?? 0);
  if (renown) terms.push({ label: 'renown each turn', value: renown * ctx.ai.score.scientific.workGift });
  if (!def.givesNeighbours && !def.watersBeside && !old?.givesNeighbours && !old?.watersBeside && !nearReceiver(ctx, tile)) return terms;

  const after: Tile = { ...tile, improvement: id };
  let value = 0;
  for (const next of tileNeighbors(ctx.state.map, tile)) {
    const townId = tileOwnerCityId(ctx.state, next.col, next.row);
    if (townId === null) continue;
    const city = cityById(ctx.state, townId);
    if (!city || city.ownerId !== ctx.playerId || (city.col === next.col && city.row === next.row)) continue;
    const local = ground(next);
    const worksHere = city.workedTiles.some(cell => cell.col === next.col && cell.row === next.row);
    const share = worksHere ? 1 : ctx.ai.score.magisterial.claimedHexShare;
    const matches = (target: Tile, rule: TileCondition) =>
      tileConditionHolds(target, rule, undefined, undefined, ctx.state.turn, local?.ground);
    const received = next.improvement && improvementDef(next.improvement).perNeighbour;
    if (received) {
      const count = Number(matches(after, received.on)) - Number(matches(tile, received.on));
      if (count) value += count * share * valueOfYields(received.yields, ctx);
    }
    for (const [gift, sign] of [[def.givesNeighbours, 1], [old?.givesNeighbours, -1]] as const) {
      if (gift && matches(next, gift.on)) value += sign * share * valueOfYields(gift.yields, ctx);
    }
    if (def.watersBeside && !old?.watersBeside && !next.freshwater && !local?.irrigates &&
        !local?.ground?.watered?.(next) && next.improvement && improvementCountsAs(next.improvement, 'farm')) {
      value += share * ctx.ai.score.scientific.workGift;
    }
  }
  if (value) terms.push({ label: 'the change on neighbouring fields, weighted by use', value });
  return terms;
}

/** Direct charters open a work immediately if the seat meets its other requirements. */
function charterSiteValue(ctx: ValueContext, id: ImprovementId): number {
  const state = ctx.state;
  if (!ctx.ai.workers.improvements.includes(id) || improvementCardError(state, ctx.playerId, id) === null ||
      improvementLeaderError(state, ctx.playerId, id) !== null || improvementTechError(state, ctx.playerId, id) !== null) return 0;
  return availableSiteValue(ctx, id);
}

const SITE_VALUES = new WeakMap<ValueContext, Map<ImprovementId, number>>();

/** Both a charter and a technology price the best legal sites visible to the seat. */
function availableSiteValue(ctx: ValueContext, id: ImprovementId): number {
  const memo = onContext(SITE_VALUES, ctx, () => new Map<ImprovementId, number>());
  const cached = memo.get(id);
  if (cached !== undefined) return cached;
  const state = ctx.state;
  const def = improvementDef(id);
  const borderReach = def.beyondBorders;
  const ground = tileContextField(state, ctx.playerId);
  const seen = new Set<Tile>();
  let total = 0;
  for (const city of citiesOf(state, ctx.playerId)) {
    const owned = ownedTiles(state, city);
    const tiles = borderReach === undefined ? owned : owned.flatMap(tile => mapRange(state.map, tileHex(tile), borderReach));
    const scores: number[] = [];
    for (const tile of tiles) {
      if (seen.has(tile)) continue;
      seen.add(tile);
      if (!isExploredBy(state, ctx.playerId, tile.col, tile.row) || improvementGroundError(state, ctx.playerId, tile, id) !== null) continue;
      const own = improvementYieldDelta(tile, id, ground(tile));
      const value = valueOfYields(bagOfTileYield(own), ctx) + foldTerms(workPlacementTerms(ctx, tile, id, ground));
      if (value > 0) scores.push(value);
    }
    scores.sort((a, b) => b - a);
    const limit = def.onePerTown ? uniqueWorkLimit(state, ctx.playerId) : ctx.ai.score.scientific.worksPerTown;
    for (const score of scores.slice(0, limit)) total += score;
  }
  memo.set(id, total);
  return total;
}

/**
 * **What knowing a technology gives, before any wait**: its traits as strength
 * lines (`explainTechTraits`), its buildings as the shelves they open
 * (`scoreUnlockedBuilding`, the reading of a charter's shelf), its units as a
 * piece each (the `unlocksUnit` reading), its work rows (`explainTechWorks`)
 * and its own card effects (`explainTechEffects`).
 *
 * The goal search reads the buildings and units itself, town by town, so it
 * asks only the traits, the works and the effects of this file
 * (`readNodeGifts`, `chain.ts`).
 */
export function explainCharterKnowledge(tech: TechId, ctx: ValueContext): Appraisal {
  const def = techDef(tech);
  const terms: ValueTerm[] = [];
  const traits = explainTechTraits(tech, ctx);
  if (traits.terms.length > 0) terms.push(nest('the traits it gives a line of units', traits));
  for (const id of def.unlocks.buildings ?? []) {
    terms.push({
      label: `the ${buildingDef(id).name}, in the towns that would raise it`,
      value: scoreUnlockedBuilding(id, ctx),
    });
  }
  for (const id of def.unlocks.units ?? []) {
    terms.push({
      label: `the ${unitDef(id).name}, a piece the towns may raise`,
      value: ctx.ai.weights.military * ctx.ai.score.combatScale,
    });
  }
  const rites = (def.unlocks.abilities ?? []).flatMap((ability) => isRiteId(ability) ? [ability] : []);
  if (rites.length) {
    const opening = explainCharterOpening({ rites }, ctx);
    if (opening) terms.push(...opening.terms);
  }
  const works = explainTechWorks(tech, ctx);
  if (works.terms.length > 0) terms.push(nest('the works it opens', works));
  if ((def.effects ?? []).length > 0) {
    terms.push(nest('the rules the technology itself carries', explainTechEffects(tech, ctx)));
  }
  return appraise(terms);
}

/**
 * **A technology's traits, as strength lines on one line of units** (the
 * traits of Scientific batch S1).
 *
 * Each trait's effects are priced as a card's are (`explainEffects`), and then
 * taken at the share of the army the line makes up (`lineShare`). A card's
 * strength line is priced as if it reached every unit; a trait never does, and
 * the share says so.
 */
export function explainTechTraits(tech: TechId, ctx: ValueContext): Appraisal {
  const terms: ValueTerm[] = [];
  for (const trait of techDef(tech).traits ?? []) {
    const share = lineShare(trait.line, ctx);
    terms.push(
      nest(
        `${trait.name}, on the ${unitDef(trait.line).name} line`,
        appraise([
          nest('its lines, as a card pays them', explainEffects(trait.effects, ctx)),
          {
            label: `× ${round(share)}: the share of the army on that line`,
            value: share,
            op: 'mul',
          },
        ]),
      ),
    );
  }
  return appraise(terms);
}

/**
 * **The share of this seat's combat units on one line**, never less than
 * `score.scientific.traitLine`. The bot does not plan its army by line, so a
 * seat with none of the line yet is assumed to field some; a seat that fields
 * more is paid for what it fields.
 */
function lineShare(line: UnitTypeId, ctx: ValueContext): number {
  let combatants = 0;
  let onLine = 0;
  for (const unit of ctx.state.units) {
    if (unit.ownerId !== ctx.playerId || !isCombatant(unitDef(unit.type))) continue;
    combatants += 1;
    if (unitMatches(unit.type, { line })) onLine += 1;
  }
  const seen = combatants === 0 ? 0 : onLine / combatants;
  return Math.max(ctx.ai.score.scientific.traitLine, seen);
}

// A technology's unlocks are fixed. The worker list and the player's rights can change.
const WORK_UNLOCKS = new Map<TechId, ImprovementId[]>();

function worksOpenedBy(tech: TechId, ctx: ValueContext): ImprovementId[] {
  let unlocks = WORK_UNLOCKS.get(tech);
  if (!unlocks) {
    unlocks = IMPROVEMENT_IDS.filter(id => improvementDef(id).requiresTech === tech);
    WORK_UNLOCKS.set(tech, unlocks);
  }
  return unlocks.filter(id =>
    ctx.ai.workers.improvements.includes(id) &&
    improvementLeaderError(ctx.state, ctx.playerId, id) === null &&
    improvementCardError(ctx.state, ctx.playerId, id) === null
  );
}

/**
 * **How many works of a row this seat is assumed to lay**: in each town, the
 * hexes it owns where the row's ground allows it (`improvementGroundError`, the
 * terrain, water and neighbour half of the gate, which does not ask for the
 * technology), up to one for a row that may stand once in each town (the
 * Physic Garden) and up to `score.scientific.worksPerTown` for any other row.
 *
 * The bot's improvement plan decides where works go, and it cannot be asked
 * about a row whose technology the seat does not know yet, so this is the
 * stand-in. Remembered for the sitting: it walks every hex the seat owns.
 */
const WORKS_MEMO = new WeakMap<ValueContext, Map<ImprovementId, number>>();
function worksForecast(id: ImprovementId, ctx: ValueContext): number {
  const held = onContext(WORKS_MEMO, ctx, () => new Map<ImprovementId, number>());
  const found = held.get(id);
  if (found !== undefined) return found;
  const perTown =
    improvementDef(id).onePerTown === true ? uniqueWorkLimit(ctx.state, ctx.playerId) : ctx.ai.score.scientific.worksPerTown;
  let works = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    let ground = 0;
    for (const tile of ownedTiles(ctx.state, city)) {
      if (improvementGroundError(ctx.state, ctx.playerId, tile, id) === null) ground += 1;
    }
    works += Math.min(ground, perTown);
  }
  held.set(id, works);
  return works;
}

/**
 * **The work rows a technology opens, priced as the works the towns would
 * lay**: what one work yields (`explainYields` of the row's own yields), plus
 * `score.scientific.workGift` for each gift that is not a yield (a Qanat's
 * water for the farms beside it), times the works forecast.
 */
export function explainTechWorks(tech: TechId, ctx: ValueContext): Appraisal {
  const terms: ValueTerm[] = [];
  for (const id of worksOpenedBy(tech, ctx)) {
    const row = improvementDef(id);
    if (row.perNeighbour) {
      const value = availableSiteValue(ctx, id);
      if (value > 0) terms.push({ label: `the ${row.name} on the best eligible sites`, value });
      continue;
    }
    const works = worksForecast(id, ctx);
    if (works <= 0) continue;
    const parts: ValueTerm[] = [];
    const yields = explainYields(bagOfTileYield(readTileYield(row.yields)), ctx);
    if (yields.terms.length > 0) parts.push(nest('what one work yields', yields));
    const gifts = row.watersBeside === true ? 1 : 0;
    if (gifts > 0) {
      parts.push({
        label: `${gifts} gift${gifts === 1 ? '' : 's'} that is not a yield × ${ctx.ai.score.scientific.workGift}`,
        value: gifts * ctx.ai.score.scientific.workGift,
      });
    }
    if (parts.length === 0) continue;
    parts.push({ label: `× ${round(works)} works the towns would lay`, value: works, op: 'mul' });
    terms.push(nest(`the ${row.name}`, appraise(parts)));
  }
  return appraise(terms);
}

/**
 * **A technology's own card effects**, priced as a card's are, except that an
 * effect counting the works the technology opens (Herbals' happiness for each
 * Physic Garden) is priced at the works forecast (`explainForecastCount`). The
 * board counts none of them before the seat knows the technology, so its own
 * reading would be nought.
 *
 * With no such effect, this is `explainEffects` of the row, term for term.
 */
export function explainTechEffects(tech: TechId, ctx: ValueContext): Appraisal {
  const effects = techDef(tech).effects;
  if (!effects?.length) return appraise([]);
  const works = worksOpenedBy(tech, ctx);
  const terms: ValueTerm[] = [];
  for (const effect of effects) {
    const work = countedWork(effect, works);
    const priced =
      work === null
        ? explainEffects([effect], ctx)
        : explainForecastCount(
            [effect],
            worksForecast(work, ctx),
            `the ${improvementDef(work).name} works the towns would lay`,
            ctx,
          );
    for (const term of priced.terms) terms.push(term);
  }
  return appraise(terms);
}

/** The work an effect counts in the borders, when it is one of `works`; else `null`. */
function countedWork(effect: CardEffect, works: readonly ImprovementId[]): ImprovementId | null {
  if (effect.kind !== 'pays' || effect.basis !== 'count' || effect.count !== 'tilesInBorders') {
    return null;
  }
  const tile = effect.tile;
  if (tile === undefined || tile.test !== 'improvement') return null;
  return works.includes(tile.improvement) ? tile.improvement : null;
}

/**
 * **How much more of a Scientific count this seat expects over the horizon**,
 * and why, or `null` for a count that is not one of them.
 *
 *   · technologies known grow at this seat's pace of research, the
 *     `techCompleted` forecast (`occasionForecastRate`);
 *   · charter technologies known grow at the `charterTechCompleted` forecast,
 *     and never by less than the charters already drafted and not yet known;
 *   · charters drafted are smoothed with the seat's own record (the charters
 *     it holds) toward `score.scientific.countForecast.chartersDrafted`;
 *   · the lead, the gap and the guildsmen have no record of growth, so the
 *     knob alone is the forecast.
 */
function scientificCountAhead(
  count: NonNullable<CardPaysEffect['count']>,
  ctx: ValueContext,
): { more: number; why: string } | null {
  const horizon = planTurns(ctx);
  const table = ctx.ai.score.scientific.countForecast;
  switch (count) {
    case 'techsKnown':
      return {
        more: occasionForecastRate('techCompleted', ctx) * horizon,
        why: 'at this seat’s pace of research',
      };
    case 'charterTechsKnown': {
      const opened = openedCharterTechs(ctx).length;
      const pace = occasionForecastRate('charterTechCompleted', ctx) * horizon;
      return {
        more: Math.max(opened, pace),
        why: `${opened} charter technolog${opened === 1 ? 'y' : 'ies'} opened and not yet known`,
      };
    }
    case 'chartersDrafted': {
      const held = countProbe(ctx, 'chartersDrafted');
      return {
        more: smoothedRate(held, forecastRate(table.chartersDrafted, ctx), ctx) * horizon,
        why: 'at this seat’s pace of drafting charters',
      };
    }
    case 'techLead':
      return { more: forecastAhead(table.techLead, ctx), why: 'score.scientific.countForecast.techLead' };
    case 'techGap':
      return { more: forecastAhead(table.techGap, ctx), why: 'score.scientific.countForecast.techGap' };
    case 'guildsmen':
      return { more: forecastAhead(table.guildsmen, ctx), why: 'score.scientific.countForecast.guildsmen' };
    default:
      return null;
  }
}

/** The charter technologies this seat has opened and does not know yet. */
function openedCharterTechs(ctx: ValueContext): TechId[] {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return [];
  return player.charteredTechs.filter((tech) => !player.techsResearched.includes(tech));
}

/**
 * **The hammers a turn a production bonus would act on** (step 4 of
 * `docs/plans/bot-decision-forecasts.md`): the rows the seat's towns are about to
 * raise that the bonus reaches (`buildPlan`), at the simulation's own test
 * (`productionBonusReaches`). So a bonus toward soldiers is worth the soldiers this
 * seat plans, and a bonus toward a kind of building that no town may raise is worth
 * nothing.
 *
 * Three kinds of row are not planned, and keep their own forecast:
 *
 *   · **the Magnum Opus**, raised once and late (`opusRaisingShare`);
 *   · **a project** (The Grove of Academus), at the turns a town gives to it;
 *   · **a wonder** nobody has queued yet: the hammers the seat's pace puts into
 *     wonders (`wonderHammerRate`), in the towns the bonus admits.
 *
 * A bonus that grows with a count takes the count it is expected to reach
 * (`countedBonusShare`).
 */
function bonusHammers(effect: Extract<CardEffect, { kind: 'productionBonus' }>, ctx: ValueContext): number {
  const counted = countedBonusShare(effect, ctx);
  const plan = effect.category === 'project' || (OPUS_ID !== undefined && effect.building === OPUS_ID)
    ? null
    : buildPlan(ctx, (city) => townHammers(ctx, city), (id) => plannedWorth(id, ctx), (id, city) => explainProjectRow(id, ctx, city).total);
  if (plan === null) {
    // The plan is being made, and this bonus is on a building it is ranking.
    return nominalRate(ctx) * townsAdmitting(ctx, effect.scope) * unplannedShare(effect, ctx) * counted;
  }
  const reached = (rows: readonly PlannedRow[]): number => {
    let hammers = 0;
    for (const row of rows) {
      if (productionBonusReaches(ctx.state, row.city, effect, row.category, row.unit, row.building, row.project)) {
        hammers += row.hammers;
      }
    }
    return hammers;
  };
  // The towns are planned twice, because a bonus also changes what they pick. A row
  // the bonus brings forward takes the place of one that paid nearly as well, so its
  // hammers count for half.
  const without = reached(plainRows(ctx, plan));
  const lift = 1 + Math.max(0, effect.percent * counted) / 100;
  // Only the building and wonder rows are chosen, so a bonus toward units moves nothing.
  const withIt = effect.category === 'unit' || lift === 1 ? without : reached(fillPlan(ctx, plan, (city, choice) =>
    choice.category === effect.category &&
    productionBonusReaches(ctx.state, city, effect, choice.category, undefined, choice.id) ? lift : 1));
  let hammers = without + Math.max(0, withIt - without) / 2;
  if (effect.category === 'wonder') {
    const ahead = effect.aheadOfMet === true ? ctx.ai.score.scientific.aheadOfMet : 1;
    hammers = Math.max(hammers, (wonderHammerRate(ctx) * ahead * townsAdmitting(ctx, effect.scope)) / Math.max(1, ctx.cities));
  }
  // A context may ask for fewer towns than the seat holds: a rite is priced for one
  // (`cities: 1`). The plan is the whole seat's, so it is read at that share.
  const held = Math.max(1, citiesOf(ctx.state, ctx.playerId).length);
  return hammers * counted * Math.min(1, ctx.cities / held);
}

/** What a building pays one town, near enough to rank it: its printed yields and its effects. */
function plannedWorth(id: BuildingId, ctx: ValueContext): number {
  const def = buildingDef(id);
  const bag: YieldBag = {};
  for (const voice of VOICES) bag[voice] = def[voice] ?? 0;
  return valueOfYields(bag, ctx) + explainBuildingRow(id, ctx).total;
}

/** The share of a town's hammers a bonus reaches where the plan does not say. */
function unplannedShare(effect: Extract<CardEffect, { kind: 'productionBonus' }>, ctx: ValueContext): number {
  // The Grove of Academus: only the turns a town spends on that project.
  if (effect.category === 'project') {
    const cost = effect.project === undefined ? 0 : projectCost(ctx.state, ctx.playerId, effect.project);
    const made = Math.max(1, ratesOf(ctx).productionPerTurn ?? 0);
    return Math.min(1, (projectHeldRate(ctx, effect.project) * cost) / made);
  }
  if (OPUS_ID !== undefined && effect.building === OPUS_ID) return opusRaisingShare(ctx) / Math.max(1, ctx.cities);
  return 1;
}

/** Both production and Work bonuses use the same forecast for counted cards. */
function countedBonusShare(
  effect: Extract<CardEffect, { kind: 'productionBonus' | 'greatWorkBonus' }>,
  ctx: ValueContext,
  town?: City,
): number {
  if (effect.count === undefined) return 1;
  const ahead = scientificCountAhead(effect.count, ctx) ?? magisterialCountAhead(effect.count, ctx);
  const count = countOf(ctx.state, ctx.playerId, '' as CardId, {
    kind: 'pays', where: 'empire', basis: 'count', to: 'production', amount: 0,
    count: effect.count, admits: effect.admits, tile: effect.tile,
  }, town);
  const per = effect.per === undefined || effect.per <= 0 ? 1 : effect.per;
  const forecast = (count + (ahead?.more ?? 0)) / per;
  return effect.max === undefined ? forecast : Math.min(forecast, Math.max(0, effect.max));
}

/** Only value dedicated funding after the victory path enters the planning horizon. */
function workFundingShare(ctx: ValueContext): number {
  if (!ctx.race?.live) return 0;
  if (ctx.race.open) return 1;
  return Math.max(0, Math.min(1, ctx.ai.score.magisterial.workFundingShare));
}

/** One building row this seat could raise now: in how many towns, and at what cost in all. */
interface OpenRow {
  id: BuildingId;
  towns: readonly City[];
  hammers: number;
}

/**
 * The buildings, wonders left out, this seat's towns could raise now, in table order.
 * Remembered for the sitting, because it asks `buildError` of every row in every town.
 */
const OPEN_ROWS_MEMO = new WeakMap<ValueContext, readonly OpenRow[]>();
function openRows(ctx: ValueContext): readonly OpenRow[] {
  return onContext(OPEN_ROWS_MEMO, ctx, () => {
    const rows: OpenRow[] = [];
    const towns = citiesOf(ctx.state, ctx.playerId);
    for (const id of BUILDING_IDS) {
      if (isWonder(id)) continue;
      const inTowns = towns.filter((city) =>
        !townHoldsBuilding(ctx.state, city, id) &&
        buildError(ctx.state, ctx.playerId, 'building', id, city) === null,
      );
      const open = inTowns.length;
      if (open > 0) {
        rows.push({ id, towns: inTowns, hammers: open * buildingProductionCost(id, ctx.state, ctx.playerId) });
      }
    }
    return rows;
  });
}

/**
 * **The points a Scientific scaled strength line is worth** (the Grenadier
 * trait, The Proving Ground). The scale's count is read as the Scientific
 * counts are read (`scientificCountAhead`). Batch DT6 adds the wonders and the
 * beliefs a seat holds, which are not Scientific but are read the same way. The
 * scale's cap holds. A line with any other scale, or none, answers its own amount.
 * (The Hoplite's count of the citizens of the town a unit stands in went in
 * batch DS6, with its knob.)
 */
function scientificLinePoints(
  effect: Extract<CardEffect, { kind: 'combatLine' }>,
  ctx: ValueContext,
): number {
  const scale = effect.scaled;
  if (scale === undefined) return effect.amount;
  const per = scale.per > 0 ? scale.per : 1;
  let helpings: number;
  switch (scale.count) {
    case 'authoritySurplus':
      helpings = Math.floor(Math.max(0, authorityOf(ctx.state, ctx.playerId)) / per);
      break;
    case 'goldIncome':
      helpings = Math.floor(Math.max(0, ratesOf(ctx).goldPerTurn ?? 0) / per);
      break;
    case 'greatPersonFamilies':
      helpings = greatPersonFamiliesGained(ctx.state, ctx.playerId) / per;
      break;
    case 'greatPeopleGained':
      helpings = countProbe(ctx, 'greatPeopleGained') / per;
      break;
    case 'chartersDrafted':
    case 'charterTechsKnown':
    case 'techLead': {
      const ahead = scientificCountAhead(scale.count, ctx);
      helpings = (countProbe(ctx, scale.count) + (ahead?.more ?? 0)) / per;
      break;
    }
    case 'wonders': {
      // The Carroccio (batch DT6): the wonders held, and those this seat's own
      // pace promises over the horizon.
      const horizon = planTurns(ctx);
      const ahead = occasionForecastRate('wonderCompleted', ctx) * horizon;
      helpings = (countProbe(ctx, 'wonders') + ahead) / per;
      break;
    }
    case 'beliefsHeld':
      // The Paean (batch DT6): the gods and beliefs held now, and the gods the
      // seat may still choose (`beliefsAhead`), as the ledger count reads them.
      helpings = (countProbe(ctx, 'beliefsHeld') + (ctx.today === true ? 0 : beliefsAhead(ctx))) / per;
      break;
    default:
      return effect.amount;
  }
  const points = effect.amount * helpings;
  return scale.max === undefined ? points : Math.min(points, Math.max(0, scale.max));
}

/**
 * **The share of fights a Scientific condition holds in**: The Edge of the
 * Sword's `vsFewerTechs` (`vsFewerTechsShare`) and The Strategikon's
 * `nearLearning`, each at its knob in `score.scientific`. Any other condition
 * answers one.
 */
function scientificLineShare(when: CombatCondition, ctx: ValueContext): number {
  const knobs = ctx.ai.score.scientific;
  let share = 1;
  if (namesCondition(when, 'vsFewerTechs')) share *= vsFewerTechsShare(ctx);
  if (namesCondition(when, 'nearLearning')) share *= knobs.nearLearning;
  if (namesCondition(when, 'aheadOfEveryMetEmpire')) share *= aheadOfMetShare(ctx);
  return share;
}

/**
 * **The share of this seat's army that no met empire can build** (The Directorate
 * of Arms): its combat units that pass `unitAheadOfMet`, over all of them. A seat
 * that has met nobody or has no army reads `score.scientific.aheadOfMet`, the
 * share of the time the bot expects to be ahead.
 */
function aheadOfMetShare(ctx: ValueContext): number {
  const army = ctx.state.units.filter(
    (unit) => unit.ownerId === ctx.playerId && isCombatant(unitDef(unit.type)),
  );
  if (army.length === 0 || metRivals(ctx.state, ctx.playerId).length === 0) {
    return ctx.ai.score.scientific.aheadOfMet;
  }
  return army.filter((unit) => unitAheadOfMet(ctx.state, ctx.playerId, unit.type)).length / army.length;
}

/**
 * **The share of fights a line against a less learned empire pays in** (The
 * Edge of the Sword): `vsMoreTechsShare`'s mirror. The empires met that know
 * fewer technologies than this seat, over the empires met, times
 * `score.scientific.vsFewerTechs`. Nothing while the seat has met nobody.
 */
function vsFewerTechsShare(ctx: ValueContext): number {
  const rivals = metRivals(ctx.state, ctx.playerId);
  if (rivals.length === 0) return 0;
  let behind = 0;
  for (const rival of rivals) {
    if (knowsFewerTechs(ctx.state, ctx.playerId, rival.id)) behind += 1;
  }
  return (behind / rivals.length) * ctx.ai.score.scientific.vsFewerTechs;
}

/** Does this scope name this capital test, directly or inside an `all` or an `any`? */
function scopeNames(scope: CityScope | undefined, test: 'capital' | 'notCapital'): boolean {
  return scopeAsks(scope, (part) => part.test === test);
}

/**
 * **The Two Capitals** (`secondCapital`, batch DT17): every capital line on this
 * seat's Orders, Doctrines and beliefs pays once more, at the town that would be the second.
 * Only those three classes are asked, because no other row reaches the second town
 * (`cardCapitalIds`).
 *
 * Each row is priced through `scoreEffects` on the seat's own board, so a line is
 * worth here what it is worth anywhere else.
 *
 *   - A row counted by the capital's citizens pays for the second town's citizens,
 *     so it takes that town's share of the citizens the count reads.
 *   - Any other capital row pays the same again. For a seat that already holds the
 *     rule the price has both towns in it, so one town is the price over two.
 *   - A row that skips the capital loses the second town, which is one of the towns
 *     the scope admits.
 *
 * A scope with further tests asks them of the second town (batch DT19b). The growth
 * line is the card's other row, priced by `ruleRewriteValue` and read back for the
 * second town by `secondCapitalOwnRows`.
 */
function secondCapitalWorth(ctx: ValueContext): number {
  const second = secondCapitalCity(ctx.state, ctx.playerId);
  if (second === undefined) return 0;
  const passes = (scope: CityScope | undefined): boolean => {
    const rest = scope === undefined ? undefined : scopeWithoutCapital(scope);
    return rest === undefined || cityScopeAdmits(ctx.state, second, rest, ctx.playerId);
  };
  const capitals = cardCapitalIds(ctx.state, ctx.playerId);
  let citizens = 0;
  for (const id of capitals) citizens += cityById(ctx.state, id)?.population ?? 0;
  let worth = 0;
  for (const { card, effect } of liveEffects(ctx.state, ctx.playerId)) {
    if (!isOrderId(card) && !isDoctrineId(card) && !isBeliefId(card)) continue;
    const pays = effect.kind === 'pays' ? effect : undefined;
    const scope = (effect as { scope?: CityScope }).scope;
    if (!passes(scope)) continue;
    if (scopeNames(scope, 'notCapital')) {
      const towns = townsAdmitting(ctx, scope);
      if (towns > 0) worth -= scoreEffects([effect], ctx, card) / towns;
      continue;
    }
    if (pays?.count === 'capitalPopulation') {
      if (citizens > 0) worth += scoreEffects([effect], ctx, card) * (second.population / citizens);
      continue;
    }
    if (pays?.where === 'capital' || scopeNames(scope, 'capital')) {
      worth += scoreEffects([effect], ctx, card) / capitals.length;
    }
  }
  return worth;
}

/**
 * A scope with its tests about the capital taken out, or `undefined` if nothing is
 * left. Only a plain test or an `all` can be narrowed so: an `any` keeps its meaning
 * only whole, so it is left as it is.
 */
function scopeWithoutCapital(scope: CityScope): CityScope | undefined {
  if (scope.test === 'capital' || scope.test === 'notCapital') return undefined;
  if (scope.test !== 'all') return scope;
  const of = scope.of.flatMap((inner) => scopeWithoutCapital(inner) ?? []);
  return of.length === 0 ? undefined : { test: 'all', of };
}

/**
 * **The Two Capitals' own rows on the town it makes a capital** (batch DT19b). Before a
 * seat holds the rule, a `notCapital` row beside it reads the second town as one it
 * reaches, so a seat of two towns read a cost for a growth line that slows nothing. This
 * takes that town's share of the row back out. A seat that holds the rule reads the row
 * right already.
 */
function secondCapitalOwnRows(effects: readonly CardEffect[], ctx: ValueContext): number {
  if (!effects.some((effect) => effect.kind === 'rule' && effect.rule === 'secondCapital')) return 0;
  const second = secondCapitalCity(ctx.state, ctx.playerId);
  if (second === undefined || cardCapitalIds(ctx.state, ctx.playerId).includes(second.id)) return 0;
  let back = 0;
  for (const effect of effects) {
    const scope = (effect as { scope?: CityScope }).scope;
    if (!scopeNames(scope, 'notCapital') || !cityScopeAdmits(ctx.state, second, scope!, ctx.playerId)) continue;
    const towns = townsAdmitting(ctx, scope);
    if (towns > 0) back -= scoreEffect(effect, ctx) / towns;
  }
  return back;
}

/** This seat's combat units whose type upgrades to another. */
function upgradeableUnits(ctx: ValueContext): number {
  let units = 0;
  for (const unit of ctx.state.units) {
    if (unit.ownerId !== ctx.playerId) continue;
    const def = unitDef(unit.type);
    if (isCombatant(def) && def.upgradesTo !== undefined) units += 1;
  }
  return units;
}

/** Met rivals with unfinished Great Work stages. */
function rivalsFundingWork(ctx: ValueContext): number {
  let raising = 0;
  for (const rival of metRivals(ctx.state, ctx.playerId)) {
    if ((rival.work?.points ?? 0) > 0 && (rival.work?.points ?? 0) < GREAT_WORK_RULES.stagePoints * GREAT_WORK_RULES.stages.length) raising += 1;
  }
  return raising;
}

/**
 * The bead race's worth (`ctx.race`), while no empire knows the technology
 * that opens the Magnum Opus; nought once one does, or with no race at all.
 * The race is worth nothing until it is within reach, so these cards are too.
 */
function raceWorthWhileShut(ctx: ValueContext): number {
  const race = ctx.race;
  if (race === null || race.open) return 0;
  return Math.max(0, race.worth);
}

/** The buildings (never a wonder) and units the technology being researched opens. */
function rowsOfResearch(ctx: ValueContext): number {
  const tech = playerById(ctx.state, ctx.playerId)?.researching ?? null;
  if (tech === null) return 0;
  const unlocks = techDef(tech).unlocks;
  const buildings = (unlocks.buildings ?? []).filter((id) => !isWonder(id)).length;
  return buildings + (unlocks.units ?? []).length;
}

/** Hexes inside this seat's borders that pass a tile test, through `countOf`. */
function tilesInBordersWhere(ctx: ValueContext, tile: TileCondition): number {
  return countOf(ctx.state, ctx.playerId, '' as CardId, {
    kind: 'pays',
    where: 'empire',
    basis: 'count',
    count: 'tilesInBorders',
    tile,
    to: 'authority',
    amount: 0,
  });
}

/**
 * Great people's works inside the borders that stand beside a work of the row.
 *
 * Walked here rather than asked of `countOf`, because the border count hands
 * the tile test no ring of neighbours and so cannot answer `beside`. The test
 * itself is the simulation's (`tileConditionHolds`), with the ring of six.
 */
function worksBeside(improvement: ImprovementId | undefined, ctx: ValueContext): number {
  if (improvement === undefined) return 0;
  const rule: TileCondition = {
    test: 'all',
    of: [{ test: 'greatWork' }, { test: 'beside', of: { test: 'improvement', improvement } }],
  };
  const ground = groundFactsFor(ctx.state, ctx.playerId);
  let works = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    for (const tile of ownedTiles(ctx.state, city)) {
      const ring = (): readonly Tile[] => tileNeighbors(ctx.state.map, tile);
      if (tileConditionHolds(tile, rule, undefined, ring, ctx.state.turn, ground)) works += 1;
    }
  }
  return works;
}

/**
 * **The Platonic Academy** (`everyWorkIsAcademy`, batch DT16): each work this seat
 * lays from now on is an Academy. So it gains an Academy's pay less what each family
 * would have laid, averaged over the families, and a scholar's own part is nought.
 *
 * Each row is asked of the simulation on one hex the seat could lay it on
 * (`improvementYieldDelta`, with the town's own lines). So The Peripatetic School's
 * pay on an Academy counts for the card, and a card's pay on a Landmark counts
 * against it. One hex is enough, because the hex's own yield is in every row's delta
 * and cancels in the difference.
 *
 * New works arrive at the pace this seat lays them (`personRate`, `workLaidShare`),
 * and each pays until the end of the horizon, so the mean standing is half of what
 * arrives. `immortalsWorth` reads later legacies the same way. The hexes a Citadel
 * would have claimed (`workGifts`, `plan.ts`) are not taken off here, so the card reads
 * a little high for a seat with many generals.
 */
function everyWorkIsAcademyWorth(ctx: ValueContext): number {
  const academy = workForFamily('scholar');
  if (academy === null) return 0;
  const pace = personRate(ctx) * workLaidShare(ctx);
  if (pace <= 0) return 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    const tile = ownedTiles(ctx.state, city).find(
      (hex) => improvementGroundError(ctx.state, ctx.playerId, hex, academy) === null,
    );
    if (tile === undefined) continue;
    const context = cityContext(ctx.state, city);
    const pays = (work: ImprovementId): number =>
      valueOfYields(bagOfTileYield(improvementYieldDelta(tile, work, context)), ctx);
    const academyPays = pays(academy);
    let gain = 0;
    for (const family of FAMILIES) {
      const own = workForFamily(family);
      if (own !== null) gain += academyPays - pays(own);
    }
    const horizon = planTurns(ctx);
    return (pace * horizon * (gain / Math.max(1, FAMILIES.length))) / 2;
  }
  return 0;
}

/**
 * **The School of Mines**: one more copy, `amount` times, for each strategic
 * deposit inside the borders under a work of the effect's row, each at
 * `score.scientific.strategicCopy`.
 */
function depositCopiesWorth(
  effect: Extract<CardEffect, { kind: 'effectAmplifier' }>,
  ctx: ValueContext,
): number {
  const improvement = effect.improvement;
  if (improvement === undefined) return 0;
  const deposits = tilesInBordersWhere(ctx, {
    test: 'all',
    of: [
      { test: 'improvement', improvement },
      { test: 'resourceKind', kind: 'strategic' },
    ],
  });
  return Math.floor(effect.amount ?? 0) * deposits * ctx.ai.score.scientific.strategicCopy;
}

/**
 * **The Age of Reason** (`techCountsTwice`): each technology counted `value`
 * times by this seat's Orders. So the riders on a technology its seated Orders
 * carry pay `value − 1` more times (`scoreWindfallRider`), and a tally of
 * technologies completed grows `value − 1` times faster over the horizon
 * (`score.tallyForecast`, at what one helping pays). Nothing with no such Order
 * seated.
 */
function techCountsTwiceWorth(value: number, ctx: ValueContext): number {
  const extra = Math.max(0, Math.floor(value) - 1);
  if (extra === 0) return 0;
  let again = 0;
  for (const held of slottedOrderEffects(ctx)) {
    if (held.kind === 'windfallRider' && held.occasion === 'tech') {
      again += scoreWindfallRider(held, ctx);
      continue;
    }
    if (held.kind !== 'pays' || held.basis !== 'count' || held.count !== 'tally') continue;
    if (held.tally !== 'techCompleted' && held.tally !== 'charterTechCompleted') continue;
    const forecast = forecastAhead(ctx.ai.score.tallyForecast[held.tally], ctx);
    const per = held.per === undefined || held.per <= 0 ? 1 : held.per;
    again += (forecast / per) * scorePayout(held, ctx);
  }
  return extra * again;
}

/** Value only the additional gains expected from Scalers in chairs. */
function scalersCountTwiceWorth(value: number, ctx: ValueContext): number {
  const sc = statecraftOf(ctx.state, ctx.playerId);
  const multiplier = Math.floor(value);
  if (sc === undefined || multiplier <= 1 || ctx.today === true) return 0;
  let extra = 0;
  for (const slot of sc.slots) {
    const card = slot?.card;
    if (card === undefined || !isOrderId(card) || orderKeyword(card) !== 'scaler') continue;
    for (const { line } of scalerShape(orderDef(card).effects).parts) {
      const current = countOf(ctx.state, ctx.playerId, card, line);
      const ahead = potentialTerms(line, ctx).reduce((sum, term) => sum + term.value, 0);
      const usual = helpings(current + ahead, line.per, line.max);
      const doubled = helpings(current + multiplier * ahead, line.per, line.max);
      extra += (doubled - usual) * scorePayout(line, ctx);
    }
  }
  return extra;
}

/**
 * **The charter technologies this seat will research**: the ones it has opened
 * and does not know, and, where the `charterTechCompleted` forecast expects
 * more over the horizon, that many more at the mean price of the charter
 * technologies of its age and the next that it has not opened. Returned as
 * their folded price, in beakers.
 */
function charterBeakersAhead(ctx: ValueContext): number {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return 0;
  const opened = openedCharterTechs(ctx);
  let folded = 0;
  for (const tech of opened) folded += techCostFor(ctx, tech);
  const horizon = planTurns(ctx);
  const future = occasionForecastRate('charterTechCompleted', ctx) * horizon - opened.length;
  if (future > 0) {
    const open = ALL_TECH_IDS.filter((tech) => {
      const def = techDef(tech);
      return (
        def.charter === true &&
        def.age <= ctx.age + 1 &&
        !player.techsResearched.includes(tech) &&
        !player.charteredTechs.includes(tech)
      );
    });
    if (open.length > 0) {
      let meanFolded = 0;
      for (const tech of open) meanFolded += techCostFor(ctx, tech) / open.length;
      folded += future * meanFolded;
    }
  }
  return folded;
}

/**
 * **The Commonplace Book**: the beakers the cut saves on the charter
 * technologies this seat will research (`charterBeakersAhead`), as a lump,
 * taken of their whole folded price. A cut never saves more than the whole of
 * what it cuts. The Patent Office cut the charter premium, which batch DS9
 * removed, so it is priced at nothing.
 */
function charterSavingWorth(share: number, ctx: ValueContext): number {
  const base = charterBeakersAhead(ctx);
  if (base <= 0) return 0;
  const saved = -Math.max(-1, share) * base;
  return explainLump({ science: saved }, ctx).total;
}

/**
 * **The Translation Movement**: the beakers the cut saves on the gap (the
 * technologies a met empire knows and this seat does not, `techGap`), at their
 * folded price, as a lump. Nothing while the seat has met nobody or is behind
 * nobody.
 */
function gapSavingWorth(share: number, ctx: ValueContext): number {
  return beakerSavingWorth(share, techGap(ctx.state, ctx.playerId), ctx);
}

/**
 * **What a change of `share` in the price of these technologies saves**, as a lump
 * (batch DT19b). Only the ones this seat would research within the horizon count
 * (`techsWithinHorizon`), since every other price here stops at the horizon. Read
 * whole, The Court of Rudolf II's cut on the fourth age's chain scored in the
 * thousands for a seat in the second age, with those beakers a hundred turns away.
 */
function beakerSavingWorth(share: number, techs: readonly TechId[], ctx: ValueContext): number {
  const soon = techsWithinHorizon(ctx);
  let beakers = 0;
  for (const tech of techs) {
    if (soon.includes(tech)) beakers += techCostFor(ctx, tech);
  }
  if (beakers <= 0) return 0;
  return explainLump({ science: -Math.max(-1, share) * beakers }, ctx).total;
}

/**
 * **The technologies this seat would research within the horizon**: what it makes a
 * turn over the horizon, plus what it has banked, spent on the cheapest it may still
 * research first. A column is a price, so cheapest first is close to the tree's own
 * order. Remembered for the sitting.
 */
const SOON_TECHS_MEMO = new WeakMap<ValueContext, readonly TechId[]>();
function techsWithinHorizon(ctx: ValueContext): readonly TechId[] {
  return onContext(SOON_TECHS_MEMO, ctx, () => {
    const player = playerById(ctx.state, ctx.playerId);
    const soon: TechId[] = [];
    if (player !== undefined) {
      const income = Math.max(0, ratesOf(ctx).sciencePerTurn ?? 0);
      let budget = Math.max(0, player.sciencePool) + income * planTurns(ctx);
      const shut = techsShutByCharter(player);
      const open = ALL_TECH_IDS.filter((tech) => !player.techsResearched.includes(tech) && !shut.includes(tech));
      // `sort` keeps table order between equal prices.
      open.sort((a, b) => techCostFor(ctx, a) - techCostFor(ctx, b));
      for (const tech of open) {
        const cost = techCostFor(ctx, tech);
        if (cost > budget) break;
        budget -= cost;
        soon.push(tech);
      }
    }
    return soon;
  });
}

/**
 * **The Court of Rudolf II**: the beakers a `techPrice` row saves on the
 * technologies it reaches that this seat has yet to research, at their folded
 * price, as a lump. A row that raises the price reads as a cost, so the card's
 * worth is the chain still to research against the rest of the age. A seat that
 * has researched everything a row reaches gains and loses nothing from it.
 */
function techPriceWorth(
  effect: Extract<CardEffect, { kind: 'rulePercent' }>,
  share: number,
  ctx: ValueContext,
): number {
  const known = playerById(ctx.state, ctx.playerId)?.techsResearched ?? [];
  const reached = ALL_TECH_IDS.filter((tech) => !known.includes(tech) && techPriceRowReaches(effect, tech, ctx.age));
  return beakerSavingWorth(share, reached, ctx);
}

/**
 * **The Royal Readers**: the renown each great person costs less, times how
 * often this seat recruits one, at `weights.renown`.
 *
 * Each great scholar the seat has gained counts as a smaller step on the price
 * ladder (`ladderSteps`, `renown.ts`), so the next price falls by the
 * difference the fewer steps make on the ladder's own curve (`rules.renown`,
 * the curve `renownThreshold` reads, as `growthThreshold` reads the growth
 * curve). The recruiting pace is the renown the seat earns a turn over the
 * price of the next great person. Nothing with no scholar gained.
 */
function scholarStepWorth(share: number, ctx: ValueContext): number {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return 0;
  const recruited = Math.max(0, Math.floor(player.greatPeopleRecruited));
  const scholars = Math.min(recruited, Math.max(0, Math.floor(player.greatPeopleByFamily?.scholar ?? 0)));
  if (scholars === 0) return 0;
  const steps = ladderSteps(ctx.state, player);
  const fewer = Math.min(steps, scholars * Math.max(-1, Math.min(1, -share)));
  const curve = RULES.renown;
  const price = (at: number): number =>
    Math.floor(curve.base + curve.linear * at + at ** curve.exponent);
  const saved = price(steps) - price(Math.max(0, steps - fewer));
  const pace = renownPerTurn(ctx.state, ctx.playerId) / Math.max(1, renownThreshold(ctx.state, player));
  return saved * pace * ctx.ai.weights.renown;
}

/**
 * **The Scientific grants**: a great person handed over (The Invitations),
 * priced as a commission's great person is, at the renown the next one costs;
 * and renown scaled by the folded price of the technology just completed (The
 * Scholars' Fame), at the price of what the seat researches now
 * (`researchCostNow`). Both are paid once, and are read in full: the renown
 * at `weights.renown`, with no lump exchange, because `windfallGrantWorth`
 * returns what one firing pays in full (bot batch BP4).
 *
 * A flat renown grant is paid once too, since batch DT4. The Kitabkhana's whole
 * text is such a grant, so a price of nothing would mean a bot never takes it.
 * The same reading now prices The Court Painter's renown and Up Through the
 * Ranks'. A renown grant scaled by another measure (Looted Art, The Champion's
 * Portion) keeps the reading it had.
 */
function scientificGrantWorth(
  grant: NonNullable<Extract<CardEffect, { kind: 'windfallRider' }>['grant']>,
  ctx: ValueContext,
  occasion?: WindfallOccasion,
): number {
  let worth = 0;
  if (grant.greatPerson !== undefined) {
    const player = playerById(ctx.state, ctx.playerId);
    const renown = player === undefined ? 0 : renownThreshold(ctx.state, player);
    worth += renown * ctx.ai.weights.renown;
  }
  if (grant.renown !== undefined && grant.fromOccasion === 'techCost') {
    worth += grant.renown * researchCostNow(ctx) * ctx.ai.weights.renown;
  }
  // Renown scaled by the coin of a purchase or the cost of a project (The Patron's
  // Ledger, The Crowned Poets).
  if (
    grant.renown !== undefined && occasion !== undefined &&
    (grant.fromOccasion === 'gold' || grant.fromOccasion === 'projectCost')
  ) {
    worth += grant.renown * (occasionMeasureForecast(occasion, grant.fromOccasion, ctx) ?? 0) * ctx.ai.weights.renown;
  }
  if (grant.renown !== undefined && grant.fromOccasion === undefined) {
    worth += grant.renown * ctx.ai.weights.renown;
  }
  return worth;
}

/**
 * The folded price of what this seat researches now, or the mean of what it
 * could start when it researches nothing. Nought with nothing open.
 */
function researchCostNow(ctx: ValueContext): number {
  const tech = playerById(ctx.state, ctx.playerId)?.researching ?? null;
  if (tech !== null) return techCostFor(ctx, tech);
  const open = availableTechs(ctx.state, ctx.playerId);
  if (open.length === 0) return 0;
  let sum = 0;
  for (const id of open) sum += techCostFor(ctx, id);
  return sum / open.length;
}

/**
 * **A commission goal met by completing a technology, forecast from the
 * research itself**, or `null` to keep the rate reading.
 *
 *   · A goal on one named technology (The Great Instrument's Alchemy) takes
 *     the beakers of that technology and what it needs, at the folded price,
 *     over the science rate. A technology the seat already knows, or may not
 *     research (a charter technology it has not opened), is beyond the
 *     horizon.
 *   · A goal on any charter technology (The Royal Charter Commission) takes the
 *     nearest charter technology the seat has opened and does not know. With
 *     none opened, the seat may still draft one, so the rate reading stays.
 *
 * Never past the horizon, where the discount is already nothing.
 */
function researchGoalForecast(
  goal: CommissionGoal,
  ctx: ValueContext,
): { turns: number; why: string } | null {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return null;
  const horizon = planTurns(ctx);
  const rate = Math.max(1, ctx.scienceRate);
  const turnsFor = (beakers: number): number =>
    Math.min(horizon, Math.max(1, Math.ceil(beakers / rate)));
  if (goal.kind === 'reached') {
    if (goal.figure !== 'researchBeforeAlchemyComplete') return null;
    const remaining = ALL_TECH_IDS.filter(id => id !== 'alchemy' && !techDef(id).charter && !player.techsResearched.includes(id));
    const beakers = remaining.reduce((sum, id) => sum + Math.max(0, techCostFor(ctx, id) - bankedTowardTech(player, id)), 0);
    return { turns: turnsFor(beakers), why: `${round(beakers)} science for the remaining technologies` };
  }
  if (goal.tech !== undefined) {
    const tech = goal.tech;
    const name = techDef(tech).name;
    if (player.techsResearched.includes(tech)) {
      return { turns: horizon, why: `${name} is already known, so it cannot be completed again` };
    }
    if (techDef(tech).charter === true && !player.charteredTechs.includes(tech)) {
      return { turns: horizon, why: `${name} is a charter technology this empire has not opened` };
    }
    const beakers = researchBeakersTo(ctx, tech);
    return {
      turns: turnsFor(beakers),
      why: `${round(beakers)} beakers to research ${name}, at the folded price`,
    };
  }
  if (goal.occasion !== 'charterTechCompleted') return null;
  let nearest: { tech: TechId; beakers: number } | null = null;
  for (const tech of openedCharterTechs(ctx)) {
    const beakers = researchBeakersTo(ctx, tech);
    if (nearest === null || beakers < nearest.beakers) nearest = { tech, beakers };
  }
  if (nearest === null) return null;
  return {
    turns: turnsFor(nearest.beakers),
    why: `${round(nearest.beakers)} beakers to research ${techDef(nearest.tech).name}, the nearest charter technology opened`,
  };
}

// --- the Expansionist stand-ins (batch E13) ----------------------------------

/**
 * **Does a tile test ask this test, alone or nested?** Walks the three members
 * that hold other tests: `all`, `any` and `beside`.
 */
function tileTestAsks(on: TileCondition, test: TileCondition['test']): boolean {
  if (on.test === test) return true;
  if (on.test === 'all' || on.test === 'any') return on.of.some((part) => tileTestAsks(part, test));
  if (on.test === 'beside') return tileTestAsks(on.of, test);
  return false;
}

/**
 * **What this seat's live lines gain when its ground facts change**, in points
 * a turn: the part of an Expansionist rule the board can say.
 *
 * Three rows change what the tile test answers for the seat's own cards: The
 * Georgics multiplies a work's age (`workAgeFactor`), The Two Harvests counts
 * more works as tended (`tendedFields`), and Arcadia counts tended works as
 * improved (`tendedImproved`). So the price of each is what the seat's live
 * lines pay on the changed ground, less what they pay now. The lines read are:
 *
 *   · each live hex line (`where: 'hex'`, flat) whose tile test asks `test`,
 *     over the hexes the seat's citizens work, at what the line pays on one
 *     hex (`scorePays`' own reading);
 *   · each live count of hexes in the borders (`tilesInBorders`, not narrowed
 *     to one town) whose tile test asks `test`, at its helpings, its cap and
 *     what one helping pays (`scorePayout`).
 *
 * The tile test is the simulation's own (`tileConditionHolds`), asked with the
 * clock, the ring of six for a hex line, and the two sets of ground facts, so
 * the bot and the rules agree about which hexes are old enough or tended. Two
 * readings are left out, and each makes the price lower, not higher: a town
 * scope asked of the changed ground (no live row has one since batch DS3 cut
 * The Garden of the World's happiness) and a count narrowed to one town.
 *
 * The live list (`effectsOfKind`) holds the seated Orders, the Doctrines, the
 * institutions of commissions met and the technologies, so a card already
 * working for the seat is counted.
 */
function liveLinesGain(
  ground: GroundFacts,
  altered: GroundFacts,
  test: TileCondition['test'],
  ctx: ValueContext,
): number {
  const state = ctx.state;
  const towns = citiesOf(state, ctx.playerId);
  const turn = state.turn;
  let gain = 0;
  for (const { effect } of effectsOfKind(state, ctx.playerId, 'pays')) {
    const basis = effect.basis ?? 'flat';
    if (effect.where === 'hex' && basis === 'flat') {
      const on = effect.on;
      if (on === undefined || !tileTestAsks(on, test)) continue;
      let more = 0;
      for (const city of towns) {
        if (effect.scope !== undefined && !cityScopeAdmits(state, city, effect.scope, ctx.playerId)) continue;
        for (const cell of city.workedTiles) {
          const tile = getTileAt(state.map, cell.col, cell.row);
          if (tile === undefined) continue;
          const ring = (): readonly Tile[] => tileNeighbors(state.map, tile);
          const after = tileConditionHolds(tile, on, undefined, ring, turn, altered);
          const before = tileConditionHolds(tile, on, undefined, ring, turn, ground);
          more += (after ? 1 : 0) - (before ? 1 : 0);
        }
      }
      if (more === 0) continue;
      // A share of the works reads each hex at the mean share of the hexes the row
      // lands on today, because the hexes it would reach have no such reading yet.
      const landed = workedHexesAdmitting(ctx, effect);
      const shared = landed <= 0 ? 0 : valueOfYields(hexPercentShareOf(ctx, effect), ctx) / landed;
      gain += more * (valueOfYields(bagOf(effect), ctx) + shared);
      continue;
    }
    if (basis !== 'count' || effect.count !== 'tilesInBorders' || effect.within !== undefined) continue;
    const rule = effect.tile;
    if (rule === undefined || !tileTestAsks(rule, test)) continue;
    let after = 0;
    let before = 0;
    for (const city of towns) {
      for (const tile of ownedTiles(state, city)) {
        if (tileConditionHolds(tile, rule, undefined, undefined, turn, altered)) after += 1;
        if (tileConditionHolds(tile, rule, undefined, undefined, turn, ground)) before += 1;
      }
    }
    if (after === before) continue;
    const per = effect.per === undefined || effect.per <= 0 ? 1 : effect.per;
    const helpings = (count: number): number => {
      const whole = Math.floor(count / per);
      return effect.max === undefined ? whole : Math.min(whole, Math.max(0, effect.max));
    };
    gain += (helpings(after) - helpings(before)) * scorePayout(effect, ctx);
  }
  return gain;
}

/**
 * **The Georgics** (`workAge`, batch DT12): the seat's works count `factor`
 * times as old for its cards. Two parts:
 *
 *   · what the seat's live age lines gain now, read off the board
 *     (`liveLinesGain` with the factor added to the ground facts). A line that
 *     asks a work twenty turns old pays on the works that are ten turns old;
 *   · `score.expansionist.workAge` for each turn the factor adds to each work
 *     inside the borders. This stands in for the age cards the seat may hold
 *     later, and for the works laid later, which reach each age sooner. A
 *     factor adds more turns to an older work, so it is read off each work's
 *     own age.
 *
 * A factor replaces a smaller one, as `cardWorkAgeFactor` reads two rows.
 * Commission: Break the Sod's reward once added a number of turns here
 * (`turns`), until batch DS3 gave the card a farm yield.
 *
 * The Georgics' own hex line is not in this price. The hex arm prices it, at the
 * works' ages today (`groundOfHexLine`, with its clock since batch DT19b).
 */
function workAgeWorth(effect: Extract<CardEffect, { kind: 'workAge' }>, ctx: ValueContext): number {
  const ground = groundFactsFor(ctx.state, ctx.playerId);
  const factorNow = ground.workAgeFactor ?? 1;
  const factor = Math.max(factorNow, effect.factor ?? 1);
  if (factor === factorNow) return 0;
  const altered: GroundFacts = { ...ground, workAgeFactor: factor };
  const now = liveLinesGain(ground, altered, 'standingSince', ctx);
  // The stand-in for cards held later is a promise, so a context that reads the
  // board as it is today leaves it out (bot batch BP3, `ValueContext.today`).
  if (ctx.today === true) return now;
  const knob = ctx.ai.score.expansionist.workAge;
  return now + knob * (factor - factorNow) * ageOfWorks(ctx);
}

/** The real ages of the works inside this seat's borders, summed. A work with no stamp adds nothing. */
function ageOfWorks(ctx: ValueContext): number {
  let turns = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    for (const tile of ownedTiles(ctx.state, city)) {
      turns += improvementAge(tile, ctx.state.turn) ?? 0;
    }
  }
  return turns;
}

/**
 * **The Wildwood Compact** (`tendedWorksFree`): the charges saved, at the rate
 * this seat lays tended works. The rate is the works marked `tended` standing in
 * its borders over the turns played, as `occasionRate` reads a founding tempo. The
 * Two Harvests' fields stay out, because they still cost a charge (the triage's
 * reading 41). One charge is `score.expansionist.tendedCharge` hammers, as a lump.
 *
 * A bot lays no tended works (`workers.improvements`), so on a bot's own board
 * this is usually nought and the row's drawback decides.
 */
function tendedWorksFreeWorth(ctx: ValueContext): number {
  let works = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    for (const tile of ownedTiles(ctx.state, city)) {
      if (tile.improvement !== undefined && isTendedWork(tile.improvement)) works += 1;
    }
  }
  if (works === 0) return 0;
  const rate = works / Math.max(1, ctx.state.turn);
  return rate * explainLump({ production: ctx.ai.score.expansionist.tendedCharge }, ctx).total;
}

/**
 * **The Planted Towns** (`trainedSettlerCostsCitizen`): a citizen for each settler
 * trained, at the founding rate. It is the same rate and the same price of a citizen
 * as the row's `foundingRider` (`scoreFoundingRider`), so the card's two clauses are
 * read in one currency: the citizen's food in full since bot batch BP4. Written so a
 * seat that founds nothing reads 0 and not -0.
 */
function settlerCitizenCost(ctx: ValueContext): number {
  const rate = occasionRate('found', ctx);
  if (rate <= 0) return 0;
  return 0 - rate * explainYields({ food: growthThreshold(ctx) }, ctx).total;
}

/**
 * **Arcadia** (`tendedCountsImproved`): what the seat's live lines gain when its
 * tended hexes answer `improved` and stop answering `unimproved`. Both tests are
 * read, with the rule taken off and put back, so a held Arcadia is priced by what it
 * adds. No live line asks both tests, so no hex counts twice.
 *
 * `liveLinesGain` reads the flat and `percent` parts of a line and not a whole
 * share, so Crop Rotation's zeroing of wild land is left out, which makes the price
 * lower and not higher. A seat with no tended works reads 0, which is every bot that
 * has not captured any, because a bot lays none.
 */
function tendedImprovedWorth(ctx: ValueContext): number {
  const ground = groundFactsFor(ctx.state, ctx.playerId);
  const without: GroundFacts = { ...ground };
  delete without.tendedImproved;
  const withRule: GroundFacts = { ...ground, tendedImproved: true };
  return (
    liveLinesGain(without, withRule, 'improved', ctx) + liveLinesGain(without, withRule, 'unimproved', ctx)
  );
}

/**
 * **The Two Harvests** (`fieldsTended`): the seat's works of the named rows
 * count as tended for its cards. Two parts:
 *
 *   · what the seat's live tended-land lines gain, read off the board
 *     (`liveLinesGain`, with the rows taken out of the seat's tended fields
 *     and put back in). So a seated card is priced by what it adds, not at
 *     nought because its own rows are already live;
 *   · `score.expansionist.fieldsTended` for each work of the named rows inside
 *     the borders. This stands in for the tended-land cards the seat may hold
 *     later. A bot lays no tended works, so without this rule those cards pay
 *     a bot nothing.
 */
function fieldsTendedWorth(rows: readonly ImprovementId[] | undefined, ctx: ValueContext): number {
  if (rows === undefined || rows.length === 0) return 0;
  const ground = groundFactsFor(ctx.state, ctx.playerId);
  const others = (ground.tendedFields ?? []).filter((row) => !rows.includes(row));
  const without: GroundFacts = { ...ground };
  delete without.tendedFields;
  if (others.length > 0) without.tendedFields = others;
  const withRows: GroundFacts = { ...ground, tendedFields: [...others, ...rows] };
  const now = liveLinesGain(without, withRows, 'tended', ctx);
  // The stand-in for cards held later is a promise (bot batch BP3, `ValueContext.today`).
  if (ctx.today === true) return now;
  const works = tilesInBordersWhere(ctx, { test: 'anyImprovement', improvements: [...rows] });
  return now + ctx.ai.score.expansionist.fieldsTended * works;
}

/**
 * **The Cura Aquarum** (`holdsBuilding`): the named building, held in every
 * town the rule's scope admits, priced as that building's worth in each such
 * town. The worth of one copy is the build arm's reading of a shelf, as a
 * charter's shelf is priced (`scoreUnlockedBuilding`): the row's flat yields
 * and what its row does beyond them (`explainBuildingRow`). It has no build
 * wait and no hammers, because the card grants it at once, and no wager term,
 * because a wager counts only what was built.
 *
 * The towns counted:
 *
 *   · each town the scope admits that did not build the row (a town that
 *     built one gains nothing from the card). Under a `connected` scope the
 *     capital is one of them, as it is in the simulation (the ruling of
 *     2026-12-19);
 *   · `score.expansionist.heldLater` of each other town that did not build the
 *     row and that the scope does not admit yet.
 *
 * A row that names no building, or a wonder or an empire building, grants
 * nothing (`oneOfAKind`, the simulation's own cut), so it is worth nothing.
 */
function heldBuildingWorth(effect: Extract<CardEffect, { kind: 'rule' }>, ctx: ValueContext): number {
  const id = effect.building;
  if (id === undefined || oneOfAKind(id)) return 0;
  let joined = 0;
  let later = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    if (city.buildings.includes(id)) continue;
    if (effect.scope === undefined || cityScopeAdmits(ctx.state, city, effect.scope, ctx.playerId)) {
      joined += 1;
    } else {
      later += 1;
    }
  }
  const def = buildingDef(id);
  const bag: YieldBag = {};
  for (const voice of VOICES) bag[voice] = def[voice] ?? 0;
  // **On a context that reads the board as it is today** (bot batch BP3,
  // `ValueContext.today`): the yields of the copies held now, and no town still
  // to be joined. That is the part a card's stamp holds, so what is left over is
  // the towns joined later and what the row does beyond its yields.
  if (ctx.today === true) return joined * valueOfYields(bag, ctx);
  const towns = joined + ctx.ai.score.expansionist.heldLater * later;
  if (towns <= 0) return 0;
  const each = valueOfYields(bag, ctx) + explainBuildingRow(id, ctx).total;
  return each * towns;
}

/**
 * **The mark a hex would take next**, or `null`: `markOnHex`'s walk of the
 * mark's chain (`HexMarkRule.then`, `cities.ts`), read and never written. The
 * first mark in the chain the hex does not carry yet, if its own condition
 * holds there. A hex that carries the whole chain takes nothing.
 */
function nextMarkOn(tile: Tile, mark: HexMarkId, ground: GroundFacts, turn: number): HexMarkId | null {
  let next: HexMarkId | undefined = mark;
  for (let step = 0; next !== undefined && step < HEX_MARK_IDS.length; step++) {
    const rule: HexMarkRule = RULES.improvements.hexMarks[next];
    if (tile.marks?.includes(next) !== true) {
      return tileConditionHolds(tile, rule.while, undefined, undefined, turn, ground) ? next : null;
    }
    next = rule.then;
  }
  return null;
}

/**
 * **The Marl Pits** (`markBeside`): what one firing marks, as a rate, because
 * a mark pays for the rest of the game (the `mark` grant's reading).
 *
 * The rider fires on a new mine or quarry, and the mark lands on the six hexes
 * around it that lie inside the borders and pass the mark's test (a farm or a
 * pasture). Where the next mine goes is the bot's plan, which this appraisal
 * cannot ask, so the expected marks are read as:
 *
 *   · `score.expansionist.markBesideRing` hexes inside the borders around the
 *     new work;
 *   · each one marked at the board's own odds: of the hexes this seat owns,
 *     the share that would take the next mark in the chain now (`nextMarkOn`),
 *     each paying what that mark's row pays.
 *
 * Remembered for the sitting, because it walks the whole map and The Marl Pits
 * asks it once for each of its two riders.
 */
const MARK_BESIDE_MEMO = new WeakMap<ValueContext, Map<HexMarkId, number>>();
function markBesideWorth(mark: HexMarkId, ctx: ValueContext): number {
  const held = onContext(MARK_BESIDE_MEMO, ctx, () => new Map<HexMarkId, number>());
  const found = held.get(mark);
  if (found !== undefined) return found;
  const worth = readMarkBeside(mark, ctx);
  held.set(mark, worth);
  return worth;
}

/** `markBesideWorth`'s walk, once a sitting. */
function readMarkBeside(mark: HexMarkId, ctx: ValueContext): number {
  const ground = groundFactsFor(ctx.state, ctx.playerId);
  const owner = tileOwnerField(ctx.state);
  const tiles = ctx.state.map.tiles;
  let owned = 0;
  const pays: YieldBag = {};
  for (let index = 0; index < tiles.length; index++) {
    if (owner.at(index) !== ctx.playerId) continue;
    owned += 1;
    const next = nextMarkOn(tiles[index]!, mark, ground, ctx.state.turn);
    if (next === null) continue;
    const row = readTileYield(RULES.improvements.hexMarks[next].yields);
    for (const voice of VOICES) {
      if (row[voice] !== 0) pays[voice] = (pays[voice] ?? 0) + row[voice];
    }
  }
  if (owned === 0) return 0;
  const ring = ctx.ai.score.expansionist.markBesideRing / owned;
  const bag: YieldBag = {};
  for (const voice of VOICES) {
    const total = pays[voice];
    if (total !== undefined) bag[voice] = total * ring;
  }
  return valueOfYields(bag, ctx);
}

/**
 * **The Burghers** (`guildInflow`): `share` more of what each town's guild bar
 * takes in a turn, at `score.expansionist.guildPoint` a point.
 *
 * Only the towns where a faster bar brings a guildsman count: a town with no
 * renown building in a specialist family converts nobody however full its bar
 * (`nextGuildFamily`), and a town at its share cap converts nobody until it
 * grows (`canFormGuild`). The bar is the simulation's own list
 * (`explainGuildInflow`) less the cards' lines on it, because the cards' lines
 * are a share of the rest and a seated Burghers would otherwise be priced on
 * its own line.
 *
 * The rule's scope takes its share of this outside (`scoreRulePercent`), as for
 * every other rule: The Burghers' towns of twelve citizens or more.
 */
function guildInflowWorth(share: number, ctx: ValueContext): number {
  let inflow = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    if (nextGuildFamily(city, townShelf(ctx.state, city), ctx.state) === null) continue;
    if (!canFormGuild(city, idleCitizens(ctx.state, city))) continue;
    const cards = cardRulePercent(ctx.state, ctx.playerId, 'guildInflow', city).map((line) => line.source);
    for (const line of explainGuildInflow(ctx.state, city)) {
      if (!cards.includes(line.source)) inflow += line.amount;
    }
  }
  return share * inflow * ctx.ai.score.expansionist.guildPoint;
}

/**
 * **The public works this seat's towns have built** (`BuildingDef.publicWork`),
 * the record The Aediles' tally is forecast from. What was built
 * (`City.buildings`), so a work a card holds for a town does not count.
 */
function publicWorksBuilt(ctx: ValueContext): number {
  let built = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    for (const id of city.buildings) {
      if (isPublicWork(id)) built += 1;
    }
  }
  return built;
}

// --- the Commerce stand-ins (batch T9) ----------------------------------------

/**
 * **The towns holding this seat's trading-post records**, split by whether
 * each post is established yet (`cityHoldsPost`). A route writes a record at
 * both of its ends, so the seat's own towns are here as well as foreign ones.
 * `state.cities` order.
 */
function postRecords(ctx: ValueContext): { pending: City[]; established: City[] } {
  const pending: City[] = [];
  const established: City[] = [];
  for (const city of ctx.state.cities) {
    if (postSince(city, ctx.playerId) === undefined) continue;
    if (cityHoldsPost(ctx.state, city, ctx.playerId)) established.push(city);
    else pending.push(city);
  }
  return { pending, established };
}

/**
 * **How often one of this seat's trading posts is established**, per turn: the
 * rate of The Fondaci's moment (`postEstablished`). Two parts:
 *
 *   · the posts the seat's routes have opened and not yet established, read
 *     off the board. Each is established within one route term if its route
 *     keeps running, so each is one moment over the horizon;
 *   · the seat's record of established posts over the turns played, smoothed
 *     toward `score.commerce.postsOverHorizon` (`smoothedRate`). This is the
 *     pace at which its later routes open new posts.
 */
function postEstablishedRate(ctx: ValueContext): number {
  const horizon = planTurns(ctx);
  const posts = postRecords(ctx);
  const fallback = forecastRate(ctx.ai.score.commerce.postsOverHorizon, ctx);
  return posts.pending.length / horizon + smoothedRate(posts.established.length, fallback, ctx);
}

/**
 * **The citizens of a town where this seat's next post is established**: the
 * mean of the towns holding a post not yet established, or the seat's own mean
 * town when it has none.
 */
function postTownPopulation(ctx: ValueContext): number {
  const { pending } = postRecords(ctx);
  if (pending.length === 0) return meanPopulation(ctx);
  let people = 0;
  for (const city of pending) people += city.population;
  return people / pending.length;
}

/**
 * **What a moment's measure is expected to read**, for a grant scaled by it
 * (`WindfallGrantSpec.fromOccasion`), or `null` where this file keeps no
 * forecast of the measure. A grant with no forecast is priced as if the measure
 * were one, so a card that pays 15 science for each citizen reads as 15 science.
 * `test/sim/aiCardForecasts.test.ts` holds every live card to a forecast. Land
 * Speculation's price is read hex by hex (`tilePurchaseFiringWorth`).
 */
export function occasionMeasureForecast(
  occasion: WindfallOccasion,
  measure: OccasionMeasure,
  ctx: ValueContext,
  /** The towns a rider is narrowed to, read for the rite's town (batch DV9). */
  inTown?: true | CityScope,
): number | null {
  if (occasion === 'buildingCompletion' && measure === 'buildingCost') {
    const queued = citiesOf(ctx.state, ctx.playerId).flatMap(city => city.queue.slice(0, 1))
      .filter(item => item.kind === 'building' && isBuildingId(item.id));
    if (queued.length) return queued.reduce((sum, item) => sum + buildingProductionCost(item.id as BuildingId, ctx.state, ctx.playerId), 0) / queued.length;
    const built = citiesOf(ctx.state, ctx.playerId).flatMap(city => city.buildings);
    return built.length ? built.reduce((sum, id) => sum + buildingProductionCost(id, ctx.state, ctx.playerId), 0) / built.length : 0;
  }
  // Every ordinary project costs the same in one age, so any row answers.
  if (occasion === 'projectHeld' && measure === 'projectCost') {
    const any = PROJECT_IDS.find((id) => !isGreatWorkProject(id));
    return any === undefined ? 0 : projectCost(ctx.state, ctx.playerId, any);
  }
  if (occasion === 'death' && measure === 'unitCost') {
    const troops = ctx.state.units.filter((unit) => unit.ownerId === ctx.playerId && isCombatant(unitDef(unit.type)));
    if (troops.length === 0) return 0;
    return troops.reduce((sum, unit) => sum + (unit.freeUpkeep ? 0 : unitProductionCost(ctx.state, ctx.playerId, unit.type)), 0) / troops.length;
  }
  if (occasion === 'postEstablished' && measure === 'population') return postTownPopulation(ctx);
  // **Devotion batch DV9**: the citizens of the town a rite is started in (The
  // Psalter), and of the town a conversion turns (The Mass Baptisms).
  if (occasion === 'rite' && measure === 'population') return riteTownPopulation(ctx, inTown);
  if (occasion === 'townConverted' && measure === 'population') return convertTownPopulation(ctx);
  // **Magisterial batch MG17**: the culture a hand cost (The Accessions
  // Register), at the price of the seat's next hand.
  if (occasion === 'cardDrafted' && measure === 'handPrice') {
    return handPriceForecast(ctx);
  }
  // **Batch R1**: the production of a levy (The Terraces of Moray), at the
  // seat's mean levy for production, and the faith spent a turn (The Pilgrim
  // Staff), at the faith a turn brings in. See `occasionRate`.
  if (occasion === 'citizenSpent' && measure === 'population') {
    const towns = citiesOf(ctx.state, ctx.playerId).filter(town => town.population >= RULES.cities.levy.minPopulation);
    return towns.length ? towns.reduce((sum, town) => sum + town.population, 0) / towns.length : 0;
  }
  if (occasion === 'levy' && measure === 'production') return levyProductionForecast(ctx);
  if (occasion === 'faithSpent' && measure === 'faith') return Math.max(0, ratesOf(ctx).faithPerTurn ?? 0);
  // What the technology in research costs (The Jixian Academy).
  if (occasion === 'tech' && measure === 'techCost') return researchCostNow(ctx);
  // The citizens of the town that grew, finished a building, was taken or heard
  // a mission, each at the seat's own mean town.
  if (
    measure === 'population' &&
    (occasion === 'growth' || occasion === 'buildingCompletion' || occasion === 'capture' || occasion === 'missionOpened')
  ) {
    return meanPopulation(ctx);
  }
  // The strength of the unit that fell, trained, ranked or raided, at the mean of
  // the seat's own combat units. A rival fields much the same units.
  if (measure === 'strength') return meanStrength(ctx);
  // What one purchase costs: the cheapest thing the seat is saving for, which is
  // also what `occasionRate('purchase')` divides the income by.
  if (occasion === 'purchase' && measure === 'gold') return cheapestWantPrice(ctx) ?? 0;
  // The rate counts purchases with gold, so the faith one firing carries is the
  // faith income spread over them.
  if (occasion === 'purchase' && measure === 'faith') {
    const rate = occasionRate('purchase', ctx);
    return rate <= 0 ? 0 : Math.max(0, ratesOf(ctx).faithPerTurn ?? 0) / rate;
  }
  return null;
}

/** The mean strength of the seat's combat units, or nought for a seat with none. */
const MEAN_STRENGTH_MEMO = new WeakMap<ValueContext, number>();
function meanStrength(ctx: ValueContext): number {
  return onContext(MEAN_STRENGTH_MEMO, ctx, () => {
    let sum = 0;
    let pieces = 0;
    for (const unit of ctx.state.units) {
      const def = unitDef(unit.type);
      if (unit.ownerId !== ctx.playerId || !isCombatant(def)) continue;
      sum += def.combatStrength;
      pieces += 1;
    }
    return pieces === 0 ? 0 : sum / pieces;
  });
}

/**
 * **The production one levy pays this seat**, for a grant scaled by it (batch
 * R1, The Terraces of Moray): the food the newest citizen took to grow
 * (`levyHammers`), in the towns that may levy, averaged. Read only for the uses
 * that pay production, and as nothing while no seated card grants one, because
 * a levy that raises a unit or says a rite carries no production.
 */
function levyProductionForecast(ctx: ValueContext): number {
  const pays = levyOutlook(ctx).uses.some((use) => LEVY_PAYS_PRODUCTION.includes(use));
  if (!pays) return 0;
  const least = RULES.cities.levy.minPopulation;
  let hammers = 0;
  let towns = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    if (city.puppet === true || city.population < least) continue;
    hammers += levyHammers(city);
    towns += 1;
  }
  return towns === 0 ? 0 : hammers / towns;
}

/** The levy uses that pay production, the ones the `levy` moment carries a figure for. */
const LEVY_PAYS_PRODUCTION: readonly LevyUse[] = ['production', 'opus', 'wonder'];

/** Does this hex pass a rider's tile test, asked as the simulation asks it? */
function hexPasses(tile: Tile, on: TileCondition, ctx: ValueContext): boolean {
  return tileConditionHolds(
    tile,
    on,
    undefined,
    () => tileNeighbors(ctx.state.map, tile),
    ctx.state.turn,
    groundFactsFor(ctx.state, ctx.playerId),
  );
}

/**
 * **What one firing of a hex-bought rider pays on one hex at one price**, in
 * full, with no lump exchange (bot batch BP4). The rider's tile test is the
 * simulation's (`hexPasses`); the grant is composed in `windfallPayout`'s
 * order: a share of the price (`fromOccasion: 'gold'`), the row's ceiling, the
 * rounding down (`whole`), then the era and the council. Only a yield grant is
 * read: the one live rider with a tile test pays culture. A grant scaled by a
 * measure the moment does not carry pays nothing, as in the simulation.
 */
function hexRiderWorth(
  effect: Extract<CardEffect, { kind: 'windfallRider' }>,
  tile: Tile,
  price: number,
  ctx: ValueContext,
): number {
  if (effect.occasion !== 'tilePurchase' && effect.occasion !== 'hexClaimed') return 0;
  if (effect.on !== undefined && !hexPasses(tile, effect.on, ctx)) return 0;
  const grant = effect.grant;
  if (grant === undefined || grant.yield === undefined || grant.amount === undefined) return 0;
  const measure = grant.fromOccasion;
  if (measure !== undefined && measure !== 'gold') return 0;
  let figure = measure === 'gold' ? grant.amount * price : grant.amount;
  if (measure !== undefined && grant.max !== undefined) figure = Math.min(figure, grant.max);
  if (measure !== undefined && grant.whole === true) figure = Math.floor(figure);
  if (effect.perAge === true) figure *= Math.max(1, ctx.age);
  if (effect.perSlottedOrder === true) figure *= slottedOrderCount(ctx);
  if (figure === 0) return 0;
  const bag: YieldBag = {};
  bag[grant.yield as Voice] = figure;
  return explainYields(bag, ctx).total;
}

/**
 * Average the reward over planned purchases at their current prices. If the
 * purchase list is empty, use the available frontier from tilePurchaseForecast.
 * Keep the result for this context so card comparisons share the same sample.
 */
const HEX_RIDER_MEMO = new WeakMap<ValueContext, Map<CardEffect, number>>();
function tilePurchaseFiringWorth(
  effect: Extract<CardEffect, { kind: 'windfallRider' }>,
  ctx: ValueContext,
): number {
  const held = onContext(HEX_RIDER_MEMO, ctx, () => new Map<CardEffect, number>());
  const found = held.get(effect);
  if (found !== undefined) return found;
  const tiles = tilePurchaseForecast(ctx);
  const mean = tiles.length === 0 ? 0 : tiles.reduce((sum, row) =>
    sum + hexRiderWorth(effect, row.tile, row.price, ctx), 0,
  ) / tiles.length;
  held.set(effect, mean);
  return mean;
}

/**
 * **What this seat's live cards pay when it buys this hex at this price**, or
 * `null` when they pay nothing (Commerce batch T9: Land Speculation's culture
 * on a hex with a resource, and any flat grant on a hex bought). The hex
 * planner (`tileWants`, `wants.ts`) adds it to a hex's worth, once, beside the
 * hex's own appraisal and not scaled by it: the borders claiming a hex fire no
 * rider, so the grant is paid only if the coin buys the hex.
 *
 * Read without `windfallPayout`, which may draw a unit with the game's own
 * random numbers: an appraisal never moves `state.rng`.
 */
export function hexPurchaseRiderTerm(
  ctx: ValueContext,
  tile: Tile,
  price: number,
): ValueTerm | null {
  let worth = 0;
  for (const { effect } of effectsOfKind(ctx.state, ctx.playerId, 'windfallRider')) {
    worth += hexRiderWorth(effect, tile, price, ctx);
  }
  if (worth === 0) return null;
  // One purchase pays once, beside a hex that pays a turn: the lump exchange.
  return {
    label: `what this seat’s cards pay once when it buys (${tile.col},${tile.row})`,
    value: worth / incomeTurns(ctx),
  };
}

/**
 * **Does a live card of this seat ride the moment a hex is bought?** The hex
 * planner asks it once a town, so a seat with no such card prices its hexes
 * exactly as before (`pricedOffers`, `wants.ts`).
 */
export function holdsHexPurchaseRider(ctx: ValueContext): boolean {
  return effectsOfKind(ctx.state, ctx.playerId, 'windfallRider').some(
    (row) => row.effect.occasion === 'tilePurchase' || row.effect.occasion === 'hexClaimed',
  );
}

/**
 * **The Sea Ban and The Inward Roads**: what this seat's routes abroad pay it, read
 * through each route's own sender fold, because adopting either ends those routes
 * at once (batch TR2, `endRoutesBannedAbroad`). If the best
 * route the seat could send next also ends abroad, `score.commerce.foreignRouteOption`
 * of its pay is lost too. It is a share, because a home route would take the slot
 * and pay something.
 */
function foreignRoutesLost(ctx: ValueContext): number {
  let lost = 0;
  for (const unit of ctx.state.units) {
    if (unit.ownerId !== ctx.playerId || unit.trade === undefined) continue;
    const pair = liveRouteCities(ctx.state, unit);
    if (pair === null || !routeIsInternational(pair.from, pair.to)) continue;
    lost += valueOfYields(foldRouteYield(explainRouteSenderYield(ctx.state, unit)), ctx);
  }
  const best = ctx.routes.open ?? ctx.routes.next;
  if (best !== null && routeIsInternational(best.from, best.to)) {
    lost += Math.max(0, ctx.ai.score.commerce.foreignRouteOption) * Math.max(0, best.pay.total);
  }
  return lost;
}

/**
 * **The Forbidden Silks**: each copy this seat lends now runs out and cannot be lent
 * again, and each kind it holds twice could have been lent. Both are priced at the
 * coin a turn a luxury fetches at this bot's own table (`war.luxuryGptBaseline`).
 * A kind counts as one it could lend only when one of the copies is its own
 * (`lendableCopies`): a borrowed copy cannot be lent on.
 */
function luxuryLoansLost(ctx: ValueContext): number {
  let copies = lentCopyCount(ctx.state, ctx.playerId);
  for (const id of controlledResources(ctx.state, ctx.playerId, 'luxury')) {
    if (resourceCopies(ctx.state, ctx.playerId, id) >= 2 && lendableCopies(ctx.state, ctx.playerId, id) >= 1) {
      copies += 1;
    }
  }
  return copies * Math.max(0, ctx.ai.war.luxuryGptBaseline) * voiceWeight(ctx, 'gold');
}

/**
 * **The Flying Money**: the share of this seat's towns the rule shuts, times the
 * gold it turns over in a turn, at `score.commerce.shutTownBuys`. That knob is well
 * under one, because the coin moves to a town that may still buy, and only the
 * delay and the wrong hex are lost. The discount beside the rule is priced by the
 * `purchaseRider` arm.
 */
function shutTreasuriesCost(
  effect: Extract<CardEffect, { kind: 'rule' }>,
  ctx: ValueContext,
): number {
  const scope = effect.scope;
  if (scope === undefined) return 0;
  let towns = 0;
  let shut = 0;
  for (const city of ctx.state.cities) {
    if (city.ownerId !== ctx.playerId) continue;
    towns += 1;
    if (!cityScopeAdmits(ctx.state, city, scope, ctx.playerId)) shut += 1;
  }
  if (towns === 0) return 0;
  const spend = Math.max(0, ratesOf(ctx).goldPerTurn ?? 0);
  const share = Math.max(0, ctx.ai.score.commerce.shutTownBuys);
  return (shut / towns) * share * spend * voiceWeight(ctx, 'gold');
}

/**
 * **Canossa**: for each met rival whose capital follows this seat's religion, a war
 * that rival may not declare, at `score.devotion.faithfulPeace` of a point of
 * strength at the threat. A seat with no such rival gains nothing yet. The bar is one
 * way, so the seat gives up no conquest and there is nothing to take off.
 */
function faithfulPeaceWorth(ctx: ValueContext): number {
  if (!holdsFaith(ctx)) return 0;
  let bound = 0;
  for (const rival of metRivals(ctx.state, ctx.playerId)) {
    const capital = capitalCityOf(ctx.state, rival.id);
    if (capital !== undefined && followsSeatFaith(ctx, capital)) bound += 1;
  }
  const share = Math.max(0, ctx.ai.score.devotion.faithfulPeace);
  return bound * share * ctx.ai.weights.military * (1 + ctx.threat);
}

/**
 * **What it is worth to move this much food from `from` to `to`** (batch DT18, The
 * Grand Canal). The realm makes no more food, because the origin loses what the
 * destination gains. So one food moved is worth `score.commerce.surplusCarried` of one
 * food made. That share is what it is worth to the seat to have the food in the larger
 * town, where the cards that read a town's size pay. Moved the other way, it is the
 * same loss. Two towns of one size gain nothing.
 */
function foodMovedWorth(from: City, to: City, food: number, ctx: ValueContext): number {
  const sign = Math.sign(to.population - from.population);
  if (sign === 0 || food <= 0) return 0;
  return sign * food * Math.max(0, ctx.ai.score.commerce.surplusCarried) * voiceWeight(ctx, 'food');
}

/**
 * **The food a town would send in all if it ran a route to `to` as well as its others**,
 * less what it sends without that route. This is the route's own effect on the town.
 * A town already sending its whole surplus gains nothing from one more route: its
 * routes share what they carried before. The pair itself is left out of the others, so
 * a route already running reads what it carries now.
 */
function foodOneRouteAdds(from: City, to: City, percent: number, ctx: ValueContext): number {
  const state = ctx.state;
  const yields = foldCity(state, from, [], null, readCity(state, from));
  // Nothing for a route that could not carry: abroad, blockaded, or with no surplus.
  if (foodAlongRoute(state, from, to, percent, () => yields) <= 0) return 0;
  const others = otherCarryingRoutes(state, from, to);
  const share =
    (others + 1) * surplusShareCarried(percent, others + 1) - others * surplusShareCarried(percent, others);
  return share * carriableSurplus(state, from, yields);
}

/**
 * **The Grand Canal in the route planner**: what a home route is worth for the food it
 * would move, for a seat that holds the card, or `null`. `explainRoutePay` adds it, so
 * the seat sends its small towns' caravans to its large ones and does not drain a large
 * town to feed a small one.
 */
export function foodCarriedTerm(from: City, to: City, ctx: ValueContext): ValueTerm | null {
  if (routeIsInternational(from, to)) return null;
  const carrier = cardSurplusCarrier(ctx.state, ctx.playerId);
  if (carrier === null) return null;
  const food = foodOneRouteAdds(from, to, carrier.percent, ctx);
  const value = foodMovedWorth(from, to, food, ctx);
  if (value === 0) return null;
  const shown = Math.round(food * 10) / 10;
  return { label: `the food it would carry from ${from.name} to ${to.name} · ${shown} a turn`, value };
}

/**
 * **The Grand Canal at the offer** (`routesCarrySurplus`, batch DT18): the food the
 * seat's home routes would move, off the board as it stands, and the same for the next
 * route it could send. The percent comes from the row, because the seat may not hold
 * the card yet. Worth can be below nothing: a seat whose routes run from large towns to
 * small ones would drain the towns it wants large.
 */
function surplusCarriedWorth(percent: number, ctx: ValueContext): number {
  const state = ctx.state;
  let worth = 0;
  for (const unit of state.units) {
    if (unit.ownerId !== ctx.playerId || unit.trade === undefined) continue;
    const pair = liveRouteCities(state, unit);
    if (pair === null) continue;
    const yields = (town: City) => foldCity(state, town, [], null, readCity(state, town));
    worth += foodMovedWorth(pair.from, pair.to, foodAlongRoute(state, pair.from, pair.to, percent, yields), ctx);
  }
  const next = ctx.routes.open;
  if (next !== null && !routeIsInternational(next.from, next.to)) {
    worth += foodMovedWorth(next.from, next.to, foodOneRouteAdds(next.from, next.to, percent, ctx), ctx);
  }
  return worth;
}

/**
 * **The Return Leg**: what this seat's home routes pay their destinations, a
 * second time, because the rule copies it to each origin. Each live domestic
 * route of the seat, read through the route's own fold (`explainRouteYield`),
 * so the copy and the price are one list. A seat running no home route gains
 * nothing from the card yet.
 */
function returnLegWorth(ctx: ValueContext): number {
  let worth = 0;
  for (const unit of ctx.state.units) {
    if (unit.ownerId !== ctx.playerId || unit.trade === undefined) continue;
    const pair = liveRouteCities(ctx.state, unit);
    if (pair === null || routeIsInternational(pair.from, pair.to)) continue;
    worth += valueOfYields(foldRouteYield(explainRouteYield(ctx.state, unit)), ctx);
  }
  return worth;
}

/**
 * **The Admiralty of Trade**: for each town, at home or abroad, holding this
 * seat's paying post (`cityPostPays`), `score.commerce.postRangeWaiver` of the
 * pay of the best route the seat could run, read off the route outlook as the
 * route share arms read it (`ctx.routes`). A route to such a town ignores the
 * range limit. A seat with no paying post, or no route to run, gains nothing
 * from the card yet.
 */
function postRangeWorth(ctx: ValueContext): number {
  let towns = 0;
  for (const city of ctx.state.cities) {
    if (cityPostPays(ctx.state, city, ctx.playerId)) towns += 1;
  }
  if (towns === 0) return 0;
  const best = ctx.routes.open?.pay.total ?? ctx.routes.next?.pay.total ?? 0;
  return towns * ctx.ai.score.commerce.postRangeWaiver * Math.max(0, best);
}

/**
 * **The Capitulations**, read without the marginal reading: the luxuries this
 * seat's paying posts abroad would lend it. Each foreign town holding its
 * paying post lends the first kind it has opened that the seat does not hold,
 * as `luxuryLoans` walks them; each kind is priced at the loan's share of a
 * luxury's happiness (`rules.trade.importedLuxuryPercent`). A kind's yields are
 * left out, so it reads low. With `every` a town lends all its kinds (The
 * Sogdian Colonies).
 */
function postLoansWorth(ctx: ValueContext, every = false): number {
  const held = controlledResources(ctx.state, ctx.playerId, 'luxury');
  const claimed: ResourceId[] = [];
  let kinds = 0;
  for (const town of ctx.state.cities) {
    if (town.ownerId === ctx.playerId) continue;
    if (!cityPostPays(ctx.state, town, ctx.playerId)) continue;
    for (const id of cityResources(ctx.state, town, 'luxury')) {
      if (held.includes(id) || claimed.includes(id)) continue;
      claimed.push(id);
      kinds += 1;
      if (!every) break;
    }
  }
  const share = Math.max(0, RULES.trade.importedLuxuryPercent) / 100;
  return kinds * share * RULES.meters.happiness.perUniqueLuxury * meterWeight(ctx, 'happiness');
}

/**
 * **Letters of Credit**: the saving the credit cuts from the best want the
 * purse is saving for. For each gold want that costs more than the treasury
 * holds, the credit buys it up to `credit` coins sooner, which is that many
 * turns of the seat's gold income; the gain is the want's worth for those
 * turns, over the horizon. The best such gain is the price. The debt the
 * purchase runs up is charged where the purse spends (`bot.ts`), and the
 * creditors' later floor is not priced.
 */
function creditWorth(credit: number | undefined, ctx: ValueContext): number {
  const line = Math.max(0, credit ?? 0);
  const player = playerById(ctx.state, ctx.playerId);
  if (line === 0 || player === undefined) return 0;
  const horizon = planTurns(ctx);
  const rate = Math.max(1, ratesOf(ctx).goldPerTurn ?? 0);
  let best = 0;
  for (const want of ctx.wants.gold) {
    if (want.holding !== undefined || want.price <= 0) continue;
    const short = want.price - player.gold;
    if (short <= 0) continue;
    const sooner = Math.min(short, line) / rate;
    const gain = want.worth * Math.min(1, sooner / horizon);
    if (gain > best) best = gain;
  }
  return best;
}

/**
 * **How many helpings of a route rider's count this seat holds**, with what
 * it expects to gain over the horizon (Commerce batch T9; The Merchant Guilds'
 * merchants, The Harbour Chain's harbours). The count is `countOf`'s, asked as
 * `cardRouteSlots` asks it, with the row's `building` and `family`. The gain
 * is the Scientific or Commerce count forecast, where the count has one. The
 * row's `per` and `max` are the simulation's own `helpings`.
 */
function routeRiderHelpings(
  effect: Extract<CardEffect, { kind: 'routeRider' }>,
  ctx: ValueContext,
): number {
  if (effect.count === undefined) return 1;
  const probe: CardPaysEffect = {
    kind: 'pays',
    where: 'empire',
    basis: 'count',
    to: 'authority',
    amount: 0,
    count: effect.count,
    ...(effect.building !== undefined ? { building: effect.building } : {}),
    ...(effect.family !== undefined ? { family: effect.family } : {}),
  };
  const now = countOf(ctx.state, ctx.playerId, '' as CardId, probe);
  const ahead =
    scientificCountAhead(effect.count, ctx) ?? commerceCountAhead(probe, ctx) ?? recordCountAhead(probe, ctx);
  return helpings(now + (ahead?.more ?? 0), effect.per, effect.max);
}

/**
 * **A timed effect a stamp hangs on each unit it reaches** (Commerce batch T6,
 * Mercenary Contracts: no upkeep for twenty turns; priced in batch T9), as the
 * units costing less. The units the stamp reaches a turn are the seat's units
 * of the stamp's class gained over the turns played (`unitsGainedMatching`),
 * times `reach` (the bought share and the levied share). Each is waived a
 * wage of the seat's age (`rules.upkeep.goldPerUnitAge`, the price of a unit
 * of its age, `unitUpkeep`) for the effect's turns, so the gold a turn saved
 * is the three multiplied, priced as an upkeep bill is (`costOfUpkeep`).
 *
 * Only the waiver is read: it is the one timed effect a live stamp carries.
 * Any other timed effect on a stamp is priced at nothing.
 */
function timedStampWorth(
  effect: Extract<CardEffect, { kind: 'unitStamp' }>,
  reach: number,
  ctx: ValueContext,
): number {
  const timed = effect.timed;
  if (timed === undefined || reach <= 0) return 0;
  const turns = Math.max(0, Math.floor(timed.turns));
  if (turns === 0) return 0;
  const waives = timed.effects.some((held) => held.kind === 'upkeepRebate' && held.free === true);
  if (!waives) return 0;
  const rate = unitsGainedMatching(ctx, effect.class) / Math.max(1, ctx.state.turn);
  const wage = Math.max(1, ctx.age) * RULES.upkeep.goldPerUnitAge;
  return costOfUpkeep(rate * reach * turns * wage, ctx);
}

/**
 * **What the extra copies of this seat's luxuries would pay in flat yields**:
 * The Casa da Índia's reading when the marginal reading has no pair. Each
 * luxury yield line (`empireResourceYields`, and `cityResourceYields` in each
 * town), times the copies of its kind past the first (`resourceCopies`). An
 * amplifier already live is not taken out, so the reading is rough.
 */
function extraCopyYieldsWorth(ctx: ValueContext): number {
  const lines = [...empireResourceYields(ctx.state, ctx.playerId)];
  for (const city of citiesOf(ctx.state, ctx.playerId)) lines.push(...cityResourceYields(ctx.state, city));
  let worth = 0;
  for (const line of lines) {
    if (resourceDef(line.resource).kind !== 'luxury') continue;
    const extra = Math.max(0, resourceCopies(ctx.state, ctx.playerId, line.resource) - 1);
    if (extra === 0) continue;
    worth += extra * valueOfYields(bagOf(line), ctx);
  }
  return worth;
}

/**
 * **The kinds this seat holds only through copies it lends away**: lent in a
 * live deal, not held on its own ground and not lent to it. The Commenda's
 * subject, read whether or not the card is live (`lentLuxuriesKept` answers
 * only for a seat holding it). Resource-table order.
 */
function lentOnlyKinds(ctx: ValueContext): number {
  const lent = lentCopiesAwayBy(ctx.state, ctx.playerId);
  const held = controlledResources(ctx.state, ctx.playerId, 'luxury');
  const borrowed = importedLuxuries(ctx.state, ctx.playerId);
  let kinds = 0;
  for (const id of RESOURCE_IDS) {
    if ((lent[id] ?? 0) <= 0 || resourceDef(id).kind !== 'luxury') continue;
    if (held.includes(id) || borrowed.includes(id)) continue;
    kinds += 1;
  }
  return kinds;
}

/**
 * **How much more of a Commerce count this seat expects over the horizon**,
 * and why, or `null` for a count that is not one of them. Each reads the board
 * first and a knob in `score.commerce.countForecast` for the rest:
 *
 *   · copies lent: the spare copies the seat could lend (every copy of a kind
 *     past the first), at most the knob;
 *   · deal partners: the met empires at peace it holds no deal with, at most
 *     the knob;
 *   · the citizens of foreign towns holding its post: the towns where its post
 *     is not established yet, each counted as the row counts a town (`perTown`),
 *     and never less than the knob;
 *   · every route in the world: the knob alone;
 *   · the Orders in a chair (batch R1, The Art Dealers): the chairs still
 *     empty, which this seat fills as it drafts. A full council counts every
 *     chair already, so nothing more is expected.
 */
function commerceCountAhead(
  effect: CardPaysEffect,
  ctx: ValueContext,
): { more: number; why: string } | null {
  const state = ctx.state;
  const playerId = ctx.playerId;
  const table = ctx.ai.score.commerce.countForecast;
  switch (effect.count) {
    case 'copiesLent': {
      // Every copy of a kind past the first, and only the copies of its own: a
      // borrowed copy cannot be lent on (`lendableCopies`).
      let spare = 0;
      for (const id of controlledResources(state, playerId, 'luxury')) {
        spare += Math.min(lendableCopies(state, playerId, id), Math.max(0, resourceCopies(state, playerId, id) - 1));
      }
      return {
        more: Math.min(spare, Math.max(0, table.copiesLent)),
        why: `${spare} spare copies this seat could lend, at most ${table.copiesLent}`,
      };
    }
    case 'dealPartners': {
      const partners = tradingPartnerSeats(state, playerId);
      let open = 0;
      for (const rival of metRivals(state, playerId)) {
        if (partners.includes(rival.id)) continue;
        if (!seatsMayBargain(state, playerId, rival.id) || atWar(state, playerId, rival.id)) continue;
        open += 1;
      }
      return {
        more: Math.min(open, Math.max(0, table.dealPartners)),
        why: `${open} met empires at peace with no trade yet, at most ${table.dealPartners}`,
      };
    }
    case 'allPostCitizens':
    case 'postCitizens': {
      const each = perTownOf(effect);
      let pending = 0;
      for (const city of state.cities) {
        if (city.ownerId === playerId) continue;
        if (postSince(city, playerId) === undefined || cityHoldsPost(state, city, playerId)) continue;
        pending += Math.floor(city.population / each);
      }
      return {
        more: Math.max(pending, Math.max(0, table.postCitizens)),
        why: `${pending} from the posts this seat’s routes will establish, at least ${table.postCitizens}`,
      };
    }
    case 'worldTradeRoutes':
      return {
        more: Math.max(0, table.worldTradeRoutes),
        why: 'score.commerce.countForecast.worldTradeRoutes',
      };
    case 'slottedOrders': {
      const slots = statecraftOf(state, playerId)?.slots ?? [];
      const empty = slots.filter((slotted) => slotted === null).length;
      return { more: empty, why: `${empty} empty chairs this seat fills as it drafts` };
    }
    default:
      return null;
  }
}

/**
 * **How many citizens of a town make one of a `postCitizens` count**: the row's
 * `perTown`, read as `countOf` reads it (whole, and one at the least).
 */
function perTownOf(effect: CardPaysEffect): number {
  const perTown = effect.perTown;
  return perTown === undefined || perTown < 1 ? 1 : Math.floor(perTown);
}

/**
 * A goal requiring copies of one luxury guarantees at least one distinct luxury.
 * If it needs two or more copies, it also guarantees one duplicate luxury.
 */
function guaranteedCount(effect: CardEffect, goals: readonly CommissionGoal[]): number {
  if (effect.kind !== 'pays' || effect.basis !== 'count') return 0;
  if (effect.count === 'citiesAdmitted') {
    const scope = JSON.stringify(effect.admits ?? {});
    return Math.max(0, ...goals.map((goal) => goal.kind === 'reached' && goal.figure === effect.count &&
      JSON.stringify(goal.admits ?? {}) === scope ? goal.count : 0));
  }
  // The Twin Shrines: the goal's own buildings are among those its reward counts.
  if (effect.count === 'buildingsSupplying') {
    return Math.max(0, ...goals.map((goal) =>
      goal.kind === 'counted' && goal.building !== undefined && effect.voice !== undefined &&
      isBuildingOfCategory(goal.building, effect.voice) ? goal.count : 0));
  }
  if (effect.count === 'extraLuxuryCopies') {
    return Math.max(0, ...goals.map((goal) =>
      goal.kind === 'reached' && goal.figure === 'luxuryCopies' ? goal.count - 1 : 0));
  }
  if (effect.count !== 'duplicateLuxuries' && effect.count !== 'uniqueLuxuries') return 0;
  for (const goal of goals) {
    if (goal.kind === 'reached' && goal.figure === 'luxuryCopies' && goal.count >= (effect.count === 'uniqueLuxuries' ? 1 : 2)) return 1;
  }
  return 0;
}

/**
 * **What one more paying foreign post, in a town of this many citizens, adds
 * to this seat's live counted lines**, in points a turn: a line counting the
 * foreign towns holding its paying post (`postCities`) counts one more, and a
 * line counting their citizens (`postCitizens`) counts the town as the row
 * counts one (`perTown`). Each at its helpings, its cap and what one helping
 * pays (`scorePayout`).
 */
function onePostGain(population: number, ctx: ValueContext): number {
  let gain = 0;
  for (const { card, effect } of effectsOfKind(ctx.state, ctx.playerId, 'pays')) {
    if (effect.basis !== 'count') continue;
    let step = 0;
    if (effect.count === 'postCities' || effect.count === 'allPostCities') step = 1;
    else if (effect.count === 'postCitizens' || effect.count === 'allPostCitizens') step = Math.floor(population / perTownOf(effect));
    if (step <= 0) continue;
    const now = countOf(ctx.state, ctx.playerId, card, effect);
    const more = helpings(now + step, effect.per, effect.max) - helpings(now, effect.per, effect.max);
    if (more > 0) gain += more * scorePayout(effect, ctx);
  }
  return gain;
}

/**
 * **What The Fondaci's moment pays once for a post in a town of this many
 * citizens**, summed over the seat's live riders on `postEstablished`, as a
 * per-turn figure (a lump through `explainLump`). The grant is composed in
 * `windfallPayout`'s order, as `hexRiderWorth` composes one.
 *
 * Its callers price posts that a reward puts down, so a rider for the posts of
 * trade routes (The Silk Caravans, `byRoute`) is left out.
 */
function postRiderWorth(population: number, ctx: ValueContext): number {
  let worth = 0;
  for (const { effect } of effectsOfKind(ctx.state, ctx.playerId, 'windfallRider')) {
    if (effect.occasion !== 'postEstablished' || effect.byRoute === true) continue;
    const grant = effect.grant;
    if (grant === undefined || grant.yield === undefined || grant.amount === undefined) continue;
    const measure = grant.fromOccasion;
    if (measure !== undefined && measure !== 'population') continue;
    let figure = measure === 'population' ? grant.amount * population : grant.amount;
    if (measure !== undefined && grant.max !== undefined) figure = Math.min(figure, grant.max);
    if (measure !== undefined && grant.whole === true) figure = Math.floor(figure);
    if (effect.perAge === true) figure *= Math.max(1, ctx.age);
    if (effect.perSlottedOrder === true) figure *= slottedOrderCount(ctx);
    const bag: YieldBag = {};
    bag[grant.yield as Voice] = figure;
    worth += explainLump(bag, ctx).total;
  }
  return worth;
}

/**
 * **The Levant Company** (`merchantsOpenPosts`): the towns within the row's range
 * of the capital that hold no post of this seat, each at what one post is worth
 * (`score.commerce.postWorth` and `onePostGain`) and its moment
 * (`postRiderWorth`), times the chance that a great merchant acts within the
 * horizon. The chance stops at one, because the first act takes most of the posts.
 */
function merchantPostsWorth(effect: Extract<CardEffect, { kind: 'rule' }>, ctx: ValueContext): number {
  const capital = capitalCityOf(ctx.state, ctx.playerId);
  if (!capital) return 0;
  const reach = (effect.range ?? 0) + townRangeReach(ctx.state, ctx.playerId);
  const towns = ctx.state.cities.filter(
    (city) =>
      !cityHoldsPost(ctx.state, city, ctx.playerId) && routeHexes(ctx.state, capital, city) <= reach,
  );
  if (towns.length === 0) return 0;
  const standing = ctx.state.units.some(
    (unit) =>
      unit.ownerId === ctx.playerId && unit.person !== undefined && isGreatPersonId(unit.person) &&
      greatPersonDef(unit.person).family === 'merchant',
  );
  const horizon = planTurns(ctx);
  const chance = standing ? 1 : Math.min(1, (personRate(ctx) * horizon) / Math.max(1, FAMILIES.length));
  let worth = 0;
  for (const city of towns) {
    worth += ctx.ai.score.commerce.postWorth + onePostGain(city.population, ctx) + postRiderWorth(city.population, ctx);
  }
  return worth * chance;
}

/**
 * **The World's Fair's reward**: this seat's post, established at once, in
 * the capital of each empire its routes reach (`writeEstablishedPost`).
 *
 *   · How many: the goal's count of partners, or the partners the seat has
 *     now if more, less the partners whose capital already holds its
 *     established post.
 *   · Each post, for the rest of the game: `score.commerce.postWorth`, for the
 *     post cards the seat may hold later, and what its live counted lines gain
 *     from one more post (`onePostGain`), at the partners' mean capital.
 *   · Each post, once: The Fondaci's moment, where the seat holds a rider on
 *     it (`postRiderWorth`).
 */
function partnerPostTerms(goals: readonly CommissionGoal[], ctx: ValueContext): ValueTerm[] {
  const partners = tradePartnerSeats(ctx.state, ctx.playerId);
  const wanted = Math.max(goalFigure('tradePartnerEmpires', goals), partners.length);
  let held = 0;
  let people = 0;
  let capitals = 0;
  for (const seat of partners) {
    const capital = capitalCityOf(ctx.state, seat) ?? null;
    if (capital === null) continue;
    if (cityHoldsPost(ctx.state, capital, ctx.playerId)) {
      held += 1;
      continue;
    }
    people += capital.population;
    capitals += 1;
  }
  const posts = Math.max(0, wanted - held);
  if (posts === 0) {
    return [{ label: 'every partner’s capital already holds this seat’s post', value: 0 }];
  }
  const population = capitals > 0 ? people / capitals : meanPopulation(ctx);
  const each = ctx.ai.score.commerce.postWorth + onePostGain(population, ctx);
  const terms: ValueTerm[] = [
    {
      label: `${posts} trading posts in the partners’ capitals, for the rest of the game`,
      value: posts * each,
    },
  ];
  const once = postRiderWorth(population, ctx);
  if (once > 0) {
    terms.push({ label: `the moment each post is established, ${posts} times`, value: posts * once });
  }
  return terms;
}

/**
 * **What `step` more of a count pays this seat a turn**, through its live
 * counted lines: each `pays` line counting it, at its helpings, its cap and
 * what one helping pays (`scorePayout`), the reading `explainCounted` prices a
 * card's count by. Commerce batch T9 exports it for the deal appraisal
 * (`explainSide`, `diplomacy.ts`): a copy lent counts for Export Guilds
 * (`copiesLent`), and a new partner for The Treaty Ports (`dealPartners`).
 */
export function explainCountStep(count: CountKind, step: number, ctx: ValueContext): Appraisal {
  const terms: ValueTerm[] = [];
  if (step <= 0) return appraise(terms);
  for (const { source, card, effect } of effectsOfKind(ctx.state, ctx.playerId, 'pays')) {
    if (effect.basis !== 'count' || effect.count !== count) continue;
    const now = countOf(ctx.state, ctx.playerId, card, effect);
    const more = helpings(now + step, effect.per, effect.max) - helpings(now, effect.per, effect.max);
    if (more <= 0) continue;
    terms.push({
      label: `${source}: ${more} more helping${more === 1 ? '' : 's'} a turn`,
      value: more * scorePayout(effect, ctx),
    });
  }
  return appraise(terms);
}

// --- the citizen levy -----------------------------------------------------------

/**
 * **What this seat expects of its levies** (the bot levy batch, the user's
 * answer of 2026-10-23 to question 2 of
 * `docs/plans/expansionist-themes-triage.md`).
 *
 * A levy is the `levyCitizen` command: a town gives up one citizen for what a
 * seated card lets it buy (`levies.ts`). This file also calls the standing
 * army "the levy" (`levyReading`, `campaign.ts`). In this section the word
 * means the citizen levy only.
 *
 *   · `rate`: the levies a turn this seat expects while it holds a card that
 *     grants one. The prior is each town that may levy at all, once in each
 *     waiting period (`levyStandingWait`, so Human Sacrifice raises it), at
 *     `score.citizenLevy.priorShare` of those chances. Once
 *     the seat has levied, its own record (`Player.citizensLevied`) is
 *     smoothed with the prior (`smoothedRate`). Before that the prior stands
 *     alone, because a record of nought may only say the seat held no levy
 *     card yet;
 *   · `uses`: what the seat's seated cards let a levy buy, in `LEVY_USES`
 *     order;
 *   · `soldierRate`: the part of `rate` that raises a soldier, an even share
 *     for each use granted;
 *   · `towns`: the towns that may levy at all (not a puppet, at least the
 *     rule's smallest size).
 *
 * The rate is read whether or not a card that grants a levy is seated, because
 * such a card is priced as if it were held. It is remembered for the context,
 * as the board tempo is.
 */
interface LevyOutlook {
  rate: number;
  /** Why the rate reads what it does, for a label. */
  why: string;
  uses: readonly LevyUse[];
  soldierRate: number;
  towns: number;
}

const LEVY_OUTLOOK_MEMO = new WeakMap<ValueContext, LevyOutlook>();

export function levyOutlook(ctx: ValueContext): LevyOutlook {
  return onContext(LEVY_OUTLOOK_MEMO, ctx, () => {
    const rule = RULES.cities.levy;
    let towns = 0;
    for (const city of citiesOf(ctx.state, ctx.playerId)) {
      if (city.puppet === true || city.population < rule.minPopulation) continue;
      towns += 1;
    }
    const every = levyStandingWait(ctx.state, ctx.playerId);
    const prior = (towns * Math.max(0, ctx.ai.score.citizenLevy.priorShare)) / every;
    const record = playerById(ctx.state, ctx.playerId)?.citizensLevied ?? 0;
    const rate = record > 0 ? smoothedRate(record, prior, ctx) : prior;
    const granted = new Set<LevyUse>();
    for (const { effect } of effectsOfKind(ctx.state, ctx.playerId, 'levy')) {
      if (effect.use !== undefined) granted.add(effect.use);
    }
    const uses = LEVY_USES.filter((use) => granted.has(use));
    const soldiers = uses.filter(raisesSoldier).length;
    const outlook: LevyOutlook = {
      rate,
      why: `${record} levied so far, ${towns} town${towns === 1 ? '' : 's'} that may levy`,
      uses,
      soldierRate: uses.length === 0 ? 0 : (rate * soldiers) / uses.length,
      towns,
    };
    return outlook;
  });
}

/** Does this use raise a soldier? The muster and the conscript do. */
function raisesSoldier(use: LevyUse): boolean {
  return use === 'muster' || use === 'conscript';
}

/** Does this use raise a piece of any kind? */
function raisesPiece(use: LevyUse): boolean {
  return raisesSoldier(use) || use === 'worker' || use === 'settler';
}

/** Does a card narrowed to levied pieces (`levied`) reach a piece this use raised? */
function leviedReaches(levied: true | LevyUse | undefined, use: LevyUse): boolean {
  return levied !== undefined && (levied === true || levied === use);
}

/**
 * Levied soldiers a turn that a card narrowed to `levied` would reach: every
 * soldier a levy raises for `true`, and one use's even share of the rate for a
 * use that raises a soldier.
 */
function leviedSoldierRate(levied: true | LevyUse, outlook: LevyOutlook): number {
  if (levied === true) return outlook.soldierRate;
  if (!raisesSoldier(levied) || !outlook.uses.includes(levied)) return 0;
  return outlook.rate / outlook.uses.length;
}

/**
 * **The share of the army that levies raise**: what a combat line narrowed to
 * levied pieces reaches (Watch and Ward).
 *
 * The levied soldiers standing now, plus those the levy rate brings over the
 * horizon, against the army this seat keeps (`levyReading`'s wanted army, or
 * the soldiers it holds if that is more). Capped at the whole army.
 */
function leviedArmyShare(levied: true | LevyUse, ctx: ValueContext): number {
  const soldiers = fieldSoldiersOf(ctx.state, ctx.playerId);
  let standing = 0;
  for (const unit of soldiers) {
    if (unit.levied === undefined) continue;
    if (levied !== true && unit.levied !== levied) continue;
    standing += 1;
  }
  const horizon = planTurns(ctx);
  const coming = leviedSoldierRate(levied, levyOutlook(ctx)) * horizon;
  const army = Math.max(1, soldiers.length, levyReading(ctx).wanted);
  return Math.min(1, (standing + coming) / army);
}

/**
 * **The share of new soldiers that levies raise**: what a stamp narrowed to
 * levied pieces reaches (The Trained Bands). The levied soldier rate against
 * that rate plus the soldiers this seat gains a turn (`unitsGainedMatching`,
 * land military units only, batch BP2). The record counts the conscripts this
 * seat has levied already, so a seat that levies often reads a little low.
 */
function leviedRecruitShare(levied: true | LevyUse, ctx: ValueContext): number {
  const levies = leviedSoldierRate(levied, levyOutlook(ctx));
  if (levies <= 0) return 0;
  const soldiers = unitsGainedMatching(ctx, { category: 'military' }) / Math.max(1, ctx.state.turn);
  return levies / (levies + soldiers);
}

/**
 * **How often this seat retires a soldier in one of its towns**, per turn:
 * the `disband` moment's rate (see `occasionRate`).
 *
 * The retire arm (`retireCommand`, `bot.ts`) lets go a soldier only while the
 * army stands over what the seat wants. So the rate is the soldiers over that
 * figure now, spread over the horizon, plus the share of levied soldiers the
 * seat expects to send home once the need that raised them has passed
 * (`score.citizenLevy.retireShare`).
 */
function retireRate(ctx: ValueContext): number {
  const horizon = planTurns(ctx);
  const army = levyReading(ctx);
  const surplus = Math.max(0, army.held - army.wanted);
  return (
    surplus / horizon +
    levyOutlook(ctx).soldierRate * Math.max(0, ctx.ai.score.citizenLevy.retireShare)
  );
}

/**
 * **What a levy card is worth to this seat**, by the five halves a `levy` row
 * may carry. Each half is priced at the levy rate this seat expects
 * (`levyOutlook`):
 *
 *   · `use` (Levy of the Land, The Muster of the Fields, The Work Gangs and the
 *     rest): what one levy of this use is worth in each town the row lets levy
 *     (`explainCitizenLevy`, never below nought, because the bot does not take
 *     a levy that is worth less than nothing), at each town's share of the
 *     rate. A row that lets a town levy more often at war (The General Levy)
 *     takes that pace while a war is on. A rite (Human Sacrifice) is no more
 *     often than its season runs, because a town keeping it gains nothing from
 *     saying it again;
 *   · `after` (Seasonal Levies, The Gleaners, The Labour Feasts): what it hangs
 *     on a town, as one town's share of what the effects pay the empire, for
 *     the turns they hang, at each town's share of the rate but no more often
 *     than the row allows;
 *   · `returnsAfter` (The Mit'a): the citizen that comes home, priced as the
 *     food that grows one and discounted for the wait, once for each levy;
 *   · `noWaitEvery` (The Slack Season): one more levy in each town whose best
 *     levy is worth taking, once every so many turns;
 *   · `every` (Human Sacrifice): the extra chances a shorter wait gives each town
 *     whose best levy is worth taking, at the share of chances this seat takes
 *     (`score.citizenLevy.priorShare`). A seat with no other levy gains nothing
 *     from it yet.
 */
function levyCardWorth(effect: CardLevyEffect, ctx: ValueContext): number {
  const outlook = levyOutlook(ctx);
  const rule = RULES.cities.levy;
  const perTown = outlook.rate / Math.max(1, outlook.towns);
  let worth = 0;
  if (effect.use !== undefined) {
    const floor = Math.max(rule.minPopulation, Math.floor(effect.minPopulation ?? 0));
    let sum = 0;
    for (const city of citiesOf(ctx.state, ctx.playerId)) {
      if (city.puppet === true || city.population < floor) continue;
      if (effect.scope !== undefined && !cityScopeAdmits(ctx.state, city, effect.scope, ctx.playerId)) {
        continue;
      }
      if (effect.percentOfCost !== undefined) {
        const front = city.queue[0];
        if (front?.kind !== 'building' || !isBuildingId(front.id) || !isWonder(front.id)) continue;
        const cost = buildingProductionCost(front.id, ctx.state, ctx.playerId);
        sum += explainYields({ production: Math.floor(cost * effect.percentOfCost / 100) }, ctx).total;
      } else {
        sum += Math.max(0, explainCitizenLevy(city, effect.use, ctx, undefined, effect.faithPerCitizen, effect).total);
      }
    }
    let pace = perTown;
    if (effect.everyAtWar !== undefined && atWarWithAnybody(ctx.state, ctx.playerId)) {
      const standing = levyStandingWait(ctx.state, ctx.playerId);
      pace *= Math.max(1, standing / Math.max(1, Math.floor(effect.everyAtWar)));
    }
    if (effect.use === 'rite') {
      const plan = bestLevyRite(ctx);
      if (plan !== null) pace = Math.min(pace, 1 / Math.max(1, riteDef(plan.rite).duration ?? 1));
    }
    worth += pace * sum;
  }
  if (effect.use === undefined && effect.after !== undefined && effect.after.effects.length > 0) {
    const every = Math.max(1, Math.floor(effect.after.every));
    const turns = Math.max(0, effect.after.turns);
    const hung =
      (scoreEffects(effect.after.effects, ctx) / Math.max(1, ctx.cities)) *
      (turns / incomeTurns(ctx));
    worth += outlook.towns * Math.min(perTown, 1 / every) * hung;
  }
  if (effect.use === undefined && effect.returnsAfter !== undefined) {
    const citizen = explainLump({ food: growthThreshold(ctx) }, ctx).total;
    const wait = Math.max(1, Math.floor(effect.returnsAfter));
    worth += outlook.rate * citizen * delayDiscount(wait, ctx);
  }
  if (effect.noWaitEvery !== undefined) {
    worth += bestLevyInEachTown(ctx) / Math.max(1, Math.floor(effect.noWaitEvery));
  }
  if (effect.every !== undefined) {
    const chances = Math.max(
      0,
      1 / Math.max(1, Math.floor(effect.every)) - 1 / Math.max(1, Math.floor(rule.everyTurns)),
    );
    worth += chances * Math.max(0, ctx.ai.score.citizenLevy.priorShare) * bestLevyInEachTown(ctx);
  }
  return worth;
}

/**
 * The best levy worth taking in each town that may levy, summed. What one more
 * chance to levy everywhere would pay. A rite is left out: its pace is its season,
 * so a shorter wait adds nothing, and most towns may not say one.
 */
function bestLevyInEachTown(ctx: ValueContext): number {
  const outlook = levyOutlook(ctx);
  const least = RULES.cities.levy.minPopulation;
  let best = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    if (city.puppet === true || city.population < least) continue;
    let top = 0;
    for (const use of outlook.uses) {
      if (use === 'rite') continue;
      top = Math.max(top, explainCitizenLevy(city, use, ctx).total);
    }
    best += top;
  }
  return best;
}

/**
 * One rite: what its blessing is worth over the turns it runs. A rite pays
 * nothing the instant it lands (`RiteDef`), so the whole appraisal is the lasting
 * half.
 *
 * The context handed in is the **town-scoped** one (`townScoped`, `wants.ts`): a
 * rite is one town's blessing and every city-scoped arm of the evaluator has to
 * pay it once. See `ritePlan`.
 *
 * `city` is the town that would keep the rite, when the caller knows it
 * (Devotion batch DV9). The Sabbath moves that town's own production into
 * culture, so it is priced off that town (`explainEffects`' `town`). The
 * prophet's rite over the realm names no town and reads the middling one.
 *
 * It lives here since batch DT19, because the levy's rite reads the same price
 * and this module may not import `wants.ts` at run time.
 */
export function explainRite(id: RiteId, ctx: ValueContext, city?: City): Appraisal {
  const def = riteDef(id);
  const effects = def.effects ?? [];
  const allTowns = citiesOf(ctx.state, ctx.playerId);
  const realm = city && cityRiteCoversRealm(ctx.state, ctx.playerId, city);
  const towns = realm ? allTowns : [city];
  const lasting = appraise(towns.flatMap(town => explainEffects(effects, ctx, undefined, town).terms));
  const turns = riteTurnsFor(ctx.state, ctx.playerId, id, city ?? capitalCityOf(ctx.state, ctx.playerId) ?? undefined) ?? 0;
  if (def.unitBlessing || def.healing) {
    const units = riteUnitTargets(ctx.state, ctx.playerId, id, city);
    const force = ctx.ai.weights.military * (1 + ctx.threat);
    // Realm callers without a town multiply the result by their number of towns.
    const divisor = city ? 1 : Math.max(1, allTowns.length);
    if (def.unitBlessing) {
      const soldiers = units.filter(unit => unitDef(unit.type).combatStrength > 0 || (unitDef(unit.type).rangedStrength ?? 0) > 0);
      return appraise([{ label: `${soldiers.length} units gain strength for ${turns} turns`,
        value: soldiers.length * def.unitBlessing.strength * force * turns / (divisor * incomeTurns(ctx)) }]);
    }
    const healing = def.healing!;
    const capBonus = unitHealthBonus(ctx.state, ctx.playerId);
    const hp = units.reduce((sum, unit) => sum + Math.min(healing.amount * turns, unitMaxHp(unit, capBonus) - unit.hp), 0);
    return appraise([{ label: `${Math.max(0, hp)} health recovered by units in range`,
      value: Math.max(0, hp) * force / (divisor * Math.max(1, RULES.healing.perTurnIfRested)) }]);
  }
  const lumpTurns = incomeTurns(ctx);
  return appraise([
    {
      label: `its blessing, for ${turns} turn${turns === 1 ? '' : 's'}`,
      value: (lasting.total * turns) / lumpTurns,
      parts: [
        ...lasting.terms,
        { label: `× ${turns} turns of it`, value: turns, op: 'mul' },
        { label: `÷ ${lumpTurns} — a blessing that runs out, not a rate`, value: lumpTurns, op: 'div' },
      ],
    },
  ]);
}

/** The rite a levy would say over the realm. See `bestLevyRite`. */
interface LevyRitePlan {
  rite: RiteId;
  /** One town's blessing (`explainRite`). */
  worth: Appraisal;
  /** The towns that would gain it: those with a free place for it. */
  towns: number;
}

const LEVY_RITE_MEMO = new WeakMap<ValueContext, LevyRitePlan | null>();

/**
 * **The rite a levy should say over this seat's towns** (Human Sacrifice, batch
 * DT19), or `null` when the rite's gate takes none. The price and the command read
 * it, so the bot says the rite it priced.
 *
 * The best is one town's blessing times the towns that would gain it. A town
 * already keeping a rite counts for nothing, because the sweep would only replace
 * what it holds. Without this, a seat able to levy every two turns would spend a
 * citizen to repeat a rite that has eight turns still to run. So the bot takes this
 * levy once a season, when the towns come free.
 *
 * A tie goes to the first rite in table order, so a replay says the same one.
 * Remembered for the context, because each rite's price walks the empire's books.
 */
export function bestLevyRite(ctx: ValueContext): LevyRitePlan | null {
  return onContext(LEVY_RITE_MEMO, ctx, () => {
    // One town's context, as the rite plan's `townScoped` builds it.
    const here: ValueContext = { ...ctx, cities: 1 };
    const towns = citiesOf(ctx.state, ctx.playerId);
    let best: LevyRitePlan | null = null;
    for (const choice of levyRiteChoices(ctx.state, ctx.playerId)) {
      if (choice.blocked !== null) continue;
      const worth = explainRite(choice.rite, here);
      let free = 0;
      for (const city of towns) {
        if (ritesDisplacedBy(ctx.state, city, choice.rite).length === 0) free += 1;
      }
      if (best === null || worth.total * free > best.worth.total * best.towns) {
        best = { rite: choice.rite, worth, towns: free };
      }
    }
    return best;
  });
}

/**
 * **What the great rite with this rite is worth to this seat**, now (the
 * ruling of 2026-11-26): the rite's blessing in every town it owns, less what
 * the rites it would take off still had to give.
 *
 *   · **each town's blessing** is `explainRite` for that town, through a one-town
 *     context, as the rite plan prices a rite in one town;
 *   · **a rite taken off** (`ritesDisplacedBy`: the town's rite with one place,
 *     its older rite under The Double Feast when both places are taken, or the
 *     same rite) costs the share of its own blessing it had left, its turns left
 *     over the turns it was started for.
 *
 * The caller (`greatRitePlan`, `wants.ts`) prices it against the rite's own
 * gate and its price, so this reads no bank.
 */
export function explainGreatRite(rite: RiteId, ctx: ValueContext): Appraisal {
  const here: ValueContext = { ...ctx, cities: 1 };
  const name = riteDef(rite).name;
  const terms: ValueTerm[] = [];
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    terms.push(nest(`${name} in ${city.name}`, explainRite(rite, here, city)));
    for (const lost of ritesDisplacedBy(ctx.state, city, rite)) {
      const schedule = keptRiteSchedule(ctx.state, city, lost);
      const left = cityRiteTurnsLeft(ctx.state, city, lost);
      const share = schedule === null || schedule.duration <= 0 ? 0 : Math.min(1, left / schedule.duration);
      if (share <= 0) continue;
      const kept = explainRite(lost, here, city);
      terms.push({
        label: `what is left of ${riteDef(lost).name} in ${city.name}`,
        value: kept.total * share,
        op: 'sub',
        parts: [...kept.terms, { label: `× ${round(share * 100)}% of its turns still to run`, value: share, op: 'mul' }],
      });
    }
  }
  return appraise(terms);
}

/**
 * **What one levy of `use` is worth in this town**, now. It is the one reading
 * the levy arm (`levyDecision`, `bot.ts`) and the levy cards' prices
 * (`levyCardWorth`) share, so the bot does not draft a levy card on one
 * opinion and use it on another.
 *
 * Three parts, in the one currency:
 *
 *   · **what the citizen buys**. Hammers and beakers are a lump
 *     (`explainLump`). A rite is the best rite's blessing in each town with a
 *     free place (`bestLevyRite`). A piece is worth the hammers the seat would otherwise
 *     spend on it, as a lump, and only while the seat wants one
 *     (`levyPieceWant`): a soldier while the army is short or a town is short
 *     of its garrison; a worker while a town is raising one; a settler while
 *     the next town waits on one. Enemies near the towns multiply a soldier's
 *     worth by the share of the army that is missing, as they multiply a unit
 *     step in the tech chain. A piece nobody wants is charged the wage it
 *     would draw;
 *   · **the citizen it spends**: the food it took to grow it, as a lump. That
 *     is what this file prices a citizen at everywhere (a citizens grant, a
 *     commission's citizens, Total Mobilisation's muster). A town left small
 *     adds `growth.smallCityPremium`, as `explainCitizen` does, and the
 *     contentment the citizen stops demanding is taken off at the happiness
 *     price. Both of those last only while the town grows the citizen back, so
 *     each is taken for that share of `score.lumpTurns`, at most all of it;
 *   · **what the seated cards add**: what a card hangs on the town after a
 *     levy, the citizen The Mit'a sends home, one more citizen on The Labour
 *     Rolls, and the lines and stamps a card gives a soldier a levy raised.
 *
 * `piece` is the unit the levy menu says it would raise, when the caller has
 * it (`LevyOption.unit`); otherwise it is read here.
 */
export function explainCitizenLevy(
  city: City,
  use: LevyUse,
  ctx: ValueContext,
  piece?: UnitTypeId | null,
  faithPerCitizen?: number,
  bankRates?: Pick<CardLevyEffect, 'sciencePerCitizen' | 'renownPerCitizen' | 'after' | 'returnsAfter'>,
): Appraisal {
  const hammers = levyHammers(city);
  const unit = !raisesPiece(use) ? null : piece !== undefined ? piece : levyPieceFor(use, ctx);
  const want = unit === null ? null : levyPieceWant(city, use, ctx);
  const terms: ValueTerm[] = [
    nest('what the citizen buys', explainLevyGain(city, use, hammers, unit, want, ctx, faithPerCitizen, bankRates)),
    nest('the citizen it spends', explainLevyCitizen(city, hammers, ctx), 'sub'),
  ];
  const cards = explainLevyCards(city, use, hammers, unit !== null && want?.wanted === true ? unit : null, ctx, bankRates?.returnsAfter);
  if (cards.terms.length > 0) terms.push(nest('what the seated cards add to it', cards));
  return appraise(terms);
}

/** What the citizen buys. See `explainCitizenLevy`. */
function explainLevyGain(
  city: City,
  use: LevyUse,
  hammers: number,
  unit: UnitTypeId | null,
  want: { wanted: boolean; why: string } | null,
  ctx: ValueContext,
  faithPerCitizen?: number,
  bankRates?: Pick<CardLevyEffect, 'sciencePerCitizen' | 'renownPerCitizen' | 'after'>,
): Appraisal {
  switch (use) {
    case 'production':
      return appraise([nest(`${hammers} hammers in ${city.name}`, explainLump({ production: hammers }, ctx))]);
    case 'opus':
    case 'wonder': {
      const target =
        use === 'opus'
          ? opusWorkshop(ctx.state, city.ownerId, city)
          : wonderWorkshop(ctx.state, city.ownerId, city);
      const what = use === 'opus' ? 'the Magnum Opus' : 'a world wonder';
      if (target === null) return appraise([{ label: `no other town is raising ${what}`, value: 0 }]);
      return appraise([
        nest(`${hammers} hammers toward ${what} in ${target.name}`, explainLump({ production: hammers }, ctx)),
      ]);
    }
    case 'buyingPower': {
      const action = levyGrantFor(ctx.state, city.ownerId, city, use);
      const after = bankRates?.after ?? cardLevyAftermaths(ctx.state, city.ownerId, use).find(row => row.card === action?.card)?.after;
      if (!after) return appraise([]);
      const expires = city.timed?.find(entry => entry.card === action?.card && timedEffectIsLive(ctx.state, entry, city.ownerId))?.expiresTurn;
      const addedTurns = Math.max(0, after.turns - Math.max(0, (expires ?? ctx.state.turn) - ctx.state.turn));
      const value = scoreEffects(after.effects, ctx) * addedTurns / Math.max(1, ctx.cities * incomeTurns(ctx));
      return appraise([{ label: `Gold buying power in ${city.name} for ${addedTurns} additional turns`, value }]);
    }
    case 'scholar':
    case 'faith': {
      const current = levyGrantFor(ctx.state, city.ownerId, city, use);
      const gain = levyBankGains(city.population, {
        faithPerCitizen: faithPerCitizen ?? current?.faithPerCitizen,
        sciencePerCitizen: bankRates?.sciencePerCitizen ?? current?.sciencePerCitizen,
        renownPerCitizen: bankRates?.renownPerCitizen ?? current?.renownPerCitizen,
      });
      return appraise([
        nest('faith and science', explainLump({ faith: gain.faith, science: gain.science }, ctx)),
        nest(`${gain.renown} renown`, lumpOfPoints(gain.renown * ctx.ai.weights.renown, ctx)),
      ]);
    }
    case 'rite': {
      const plan = bestLevyRite(ctx);
      if (plan === null) return appraise([{ label: 'this empire knows no rite that can reach every town', value: 0 }]);
      // A rite's price is flat for the age since 2026-11-26, so the levy no
      // longer costs the next rite anything.
      return appraise([
        nest(`${riteDef(plan.rite).name}, the best rite this empire can say`, plan.worth),
        { label: `× ${plan.towns} town${plan.towns === 1 ? '' : 's'} with a free place for it`, value: plan.towns, op: 'mul' },
      ]);
    }
    case 'muster':
    case 'conscript':
    case 'worker':
    case 'settler': {
      if (unit === null || want === null) {
        return appraise([{ label: 'nothing this empire can raise yet', value: 0 }]);
      }
      const name = unitDef(unit).name;
      // A piece nobody wants saves no hammers, and it still draws a wage.
      if (!want.wanted) {
        return appraise([
          { label: `${name}, but ${want.why}`, value: 0 },
          nest('the wage it would draw', explainUpkeepCost(unitUpkeep(unit), ctx), 'sub'),
        ]);
      }
      const cost = unitProductionCost(ctx.state, ctx.playerId, unit);
      const terms: ValueTerm[] = [
        nest(`the ${round(cost)} hammers ${name} would cost to build, as ${want.why}`, explainLump({ production: cost }, ctx)),
      ];
      // **The threat swing, against the shortfall** (`chain.ts`' `unitTerm`):
      // a soldier now is worth more than one built later while enemies are
      // near a town and the army is short of what it wants, and no more than
      // its hammers once the army is whole. Without the shortfall, one raid
      // would make every town levy every time it may.
      if (raisesSoldier(use) && ctx.threat > 0) {
        const army = levyReading(ctx);
        const short = Math.min(1, army.wanted <= 0 ? 0 : army.shortfall / army.wanted);
        const factor = 1 + ctx.threat * short;
        if (factor > 1) {
          terms.push({
            label:
              `× ${round(factor)}: ${round(ctx.threat)} enemy piece${ctx.threat === 1 ? '' : 's'} near the towns, ` +
              `and the army is ${round(army.shortfall)} of ${round(army.wanted)} soldiers short`,
            value: factor,
            op: 'mul',
          });
        }
      }
      return appraise(terms);
    }
    default: {
      const unhandled: never = use;
      void unhandled;
      return appraise([]);
    }
  }
}

/**
 * **Does this seat want the piece a levy of this use would raise?** And the
 * plain sentence why or why not, for the feed.
 *
 *   · a soldier: while this town holds fewer soldiers than it is owed
 *     (`garrisonOwed`), or while the army is short of what the seat wants
 *     (`levyReading`, which already counts the enemies near the towns and a
 *     war's strike force);
 *   · a worker: while one of the seat's towns has a worker in its queue, which
 *     is the production table's own word that a worker is wanted;
 *   · a settler: while the expansion chain still owes the settler for the next
 *     town (`ExpansionChain.hammers` is nought once one is walking).
 */
function levyPieceWant(
  city: City,
  use: LevyUse,
  ctx: ValueContext,
): { wanted: boolean; why: string } {
  if (raisesSoldier(use)) {
    if (garrisonAt(ctx.state, ctx.playerId, city) < garrisonOwed(ctx.ai, city)) {
      return { wanted: true, why: `${city.name} is short of its garrison` };
    }
    const army = levyReading(ctx);
    const words = `the army holds ${army.held} of the ${round(army.wanted)} soldiers this seat wants`;
    return army.shortfall > 0 ? { wanted: true, why: words } : { wanted: false, why: words };
  }
  if (use === 'worker') {
    for (const town of citiesOf(ctx.state, ctx.playerId)) {
      for (const item of town.queue) {
        if (item.kind !== 'unit' || !isUnitTypeId(item.id)) continue;
        if (unitDef(item.id).modelClass === 'worker') return { wanted: true, why: `${town.name} is raising one` };
      }
    }
    return { wanted: false, why: 'no town is raising a worker' };
  }
  const chain = ctx.expansion;
  if (chain === null) return { wanted: false, why: 'there is nowhere legal to found a town' };
  if (chain.hammers <= 0 || chain.stepsRemaining <= 0) {
    return { wanted: false, why: 'the next town is not waiting on a settler' };
  }
  return { wanted: true, why: 'the next town is waiting on one' };
}

const LEVY_PIECE_MEMO = new WeakMap<ValueContext, Map<LevyUse, UnitTypeId | null>>();

/**
 * The piece a levy of this use raises for this seat. It is the levy verb's own
 * reading (`bestOfClassFor` by model class, `levies.ts`). Remembered for the
 * context, because it walks the roster through `buildError`.
 */
function levyPieceFor(use: LevyUse, ctx: ValueContext): UnitTypeId | null {
  const memo = onContext(LEVY_PIECE_MEMO, ctx, () => new Map());
  const known = memo.get(use);
  if (known !== undefined) return known;
  const piece =
    use === 'worker'
      ? bestOfClassFor(ctx.state, ctx.playerId, 'worker')
      : use === 'settler'
        ? bestOfClassFor(ctx.state, ctx.playerId, 'settler')
        : bestOfClassFor(ctx.state, ctx.playerId, 'melee');
  memo.set(use, piece);
  return piece;
}

/** The citizen a levy spends. See `explainCitizenLevy`. */
function explainLevyCitizen(city: City, hammers: number, ctx: ValueContext): Appraisal {
  const terms: ValueTerm[] = [
    nest(`the ${hammers} food it took to grow`, explainLump({ food: hammers }, ctx)),
  ];
  // Two lines are per-turn figures, and both last only while the town grows
  // the citizen back. So each is taken for that share of a lump's turns
  // (`score.lumpTurns`), and never for more than a whole lump.
  const away = regrowTurns(city, hammers, ctx);
  const lump = incomeTurns(ctx);
  const share = Math.min(1, away / lump);
  const regrow = `for the ${round(away)} turns the town takes to grow it back (at most ${lump})`;
  // The town as the levy leaves it, against this age's band of what this seat
  // calls small (`explainCitizen`'s line, read for the citizen that leaves).
  const small = ageBand(ctx.ai.growth.smallCityPop, ctx.age);
  const after = city.population - 1;
  if (after < small) {
    terms.push({
      label: `a small town's premium: ${after} citizens left, under the ${small} this seat calls small, ${regrow}`,
      value: ctx.ai.growth.smallCityPremium * share,
    });
  }
  // The keep `citizenKeepTerm` (`citizen.ts`) charges one more citizen, read
  // for the one that leaves. Asked of the simulation's curve here because
  // `citizen.ts` imports this module and cannot be imported back.
  const demand = happinessDemand(city.population) - happinessDemand(after);
  if (demand > 0) {
    // **Read inside the band** (the ruling of 2026-11-25, "After the three-state
    // bot comparison"). Below zero the happiness price has no ceiling, so it
    // can be many times the table's figure, and at that price a town would
    // spend its citizens on levies to make happiness. The ruling's fix is to
    // hold growth back, not to lose citizens, so the relief stays where the
    // band put it before.
    const price = Math.min(meterWeight(ctx, 'happiness'), ctx.ai.weights.happiness * ctx.ai.priorities.priceBandHigh);
    terms.push({
      label: `less the contentment it stops demanding: ${round(demand)} × ${round(price)} the happiness price, at most the band's ceiling, ${regrow}`,
      value: demand * price * share,
      op: 'sub',
    });
  }
  return appraise(terms);
}

/**
 * Turns this town takes to grow back the citizen a levy spends: the food it
 * took over the food the town banks a turn (`growthSurplus`, so food carried along
 * a route under The Grand Canal counts, batch DT19b), and the horizon for a town
 * that is not growing.
 */
function regrowTurns(city: City, hammers: number, ctx: ValueContext): number {
  const horizon = planTurns(ctx);
  const state = ctx.state;
  const read = (town: City): CityYields => foldCity(state, town, [], null, readCity(state, town));
  const surplus = growthSurplus(state, city, read(city), explainFoodCarried(state, city, read));
  if (surplus <= 0) return horizon;
  return Math.min(horizon, hammers / surplus);
}

/**
 * What the seated cards add to one levy in this town. See
 * `explainCitizenLevy`. `soldier` is the piece the levy raises when it is a
 * soldier the seat wants, else `null`, so a line on a levied piece is never
 * counted for a piece nobody wants.
 */
function explainLevyCards(
  city: City,
  use: LevyUse,
  hammers: number,
  soldier: UnitTypeId | null,
  ctx: ValueContext,
  returnDelay?: number,
): Appraisal {
  const state = ctx.state;
  const terms: ValueTerm[] = [];
  const lump = incomeTurns(ctx);
  // What a card hangs on the town after a levy, at most once every so many
  // turns a town (`hangAftermaths`, `levies.ts`).
  for (const { card, after } of cardLevyAftermaths(state, ctx.playerId)) {
    const name = anyCardDef(card).name;
    const last = city.levy?.after?.[card];
    const every = Math.max(1, Math.floor(after.every));
    if (last !== undefined && state.turn < last + every) {
      terms.push({ label: `${name}: hung here ${state.turn - last} turns ago, so not this time`, value: 0 });
      continue;
    }
    const turns = Math.max(0, after.turns);
    terms.push(
      nest(
        `${name}: what it hangs on ${city.name} for ${turns} turns`,
        appraise([
          nest('what it would pay in every town', explainEffects(after.effects, ctx)),
          { label: `÷ ${ctx.cities} towns, as it is hung on one`, value: Math.max(1, ctx.cities), op: 'div' },
          { label: `× ${turns} turns`, value: turns, op: 'mul' },
          { label: `÷ ${lump}, as it pays for a while and not for good`, value: lump, op: 'div' },
        ]),
      ),
    );
  }
  // The Mit'a: the citizen comes home after so many turns.
  const live = cardLevyShortestTurns(state, ctx.playerId, 'returnsAfter', use);
  const back = returnDelay === undefined ? live : Math.min(returnDelay, live ?? returnDelay);
  if (back !== null) {
    terms.push(
      nest(
        `the citizen comes home in ${back} turns`,
        appraise([
          nest(`the ${hammers} food it took to grow`, explainLump({ food: hammers }, ctx)),
          delayTerm(back, ctx, 'the citizen is away'),
        ]),
      ),
    );
  }
  // **The levy moment's riders** (batch R1, The Terraces of Moray): a yield
  // grant on every levy, scaled by the production the levy pays where the row
  // says so, in `windfallPayout`'s order (the share, the ceiling, the rounding,
  // then the era and the council). A use that pays no production carries no
  // figure, so a grant scaled by it pays nothing on that levy.
  const production = LEVY_PAYS_PRODUCTION.includes(use) ? hammers : undefined;
  for (const { source, effect } of effectsOfKind(state, ctx.playerId, 'windfallRider')) {
    if (effect.occasion !== 'levy' && effect.occasion !== 'citizenSpent') continue;
    const grant = effect.grant;
    if (grant === undefined || grant.yield === undefined || grant.amount === undefined) continue;
    const measure = grant.fromOccasion;
    const basis = measure === 'population' ? city.population : measure === 'production' ? production : undefined;
    if (measure !== undefined && basis === undefined) {
      terms.push({ label: `${source}: pays nothing on a levy for this use`, value: 0 });
      continue;
    }
    let figure = measure === undefined ? grant.amount : grant.amount * basis!;
    if (measure !== undefined && grant.max !== undefined) figure = Math.min(figure, grant.max);
    if (measure !== undefined && grant.whole === true) figure = Math.floor(figure);
    if (effect.perAge === true) figure *= Math.max(1, ctx.age);
    if (effect.perSlottedOrder === true) figure *= slottedOrderCount(ctx);
    if (figure === 0) continue;
    const bag: YieldBag = {};
    bag[grant.yield as Voice] = figure;
    terms.push(nest(`${source}: ${round(figure)} ${grant.yield} on this levy`, explainLump(bag, ctx)));
  }
  // The Labour Rolls: one more citizen on a count of citizens levied, which
  // pays for the rest of the game, up to the row's cap.
  const levied = playerById(state, ctx.playerId)?.citizensLevied ?? 0;
  for (const { source, effect } of effectsOfKind(state, ctx.playerId, 'pays')) {
    if (effect.basis !== 'count' || effect.count !== 'citizensLevied') continue;
    const per = effect.per === undefined || effect.per <= 0 ? 1 : effect.per;
    if (effect.max !== undefined && Math.floor(levied / per) >= effect.max) {
      terms.push({ label: `${source}: already at its cap`, value: 0 });
      continue;
    }
    terms.push({
      label: `${source}: one more citizen on its count, at ${per} a helping, for the rest of the game`,
      value: scorePayout(effect, ctx) / per,
    });
  }
  if (soldier !== null) {
    const military = ctx.ai.weights.military * (1 + ctx.threat);
    for (const { source, effect } of effectsOfKind(state, ctx.playerId, 'combatLine')) {
      if (!leviedReaches(effect.levied, use)) continue;
      const { levied: _levied, ...line } = effect;
      void _levied;
      terms.push({ label: `${source}: its line on the soldier, which a levy raised`, value: scoreEffect(line, ctx) });
    }
    for (const { source, effect } of effectsOfKind(state, ctx.playerId, 'unitStamp')) {
      if (!leviedReaches(effect.levied, use)) continue;
      const { levied: _levied, ...stamp } = effect;
      void _levied;
      const rank = effect.rank === undefined ? 0 : rankStrength(effect.rank) * military;
      terms.push({ label: `${source}: what it stamps on the soldier at its birth`, value: scoreEffect(stamp, ctx) + rank });
    }
  }
  return appraise(terms);
}

// --- the Devotion prices (batch DV9) ---------------------------------------------

/**
 * The `follows` scope asked from this seat's chair: a town of any empire that
 * keeps a religion this seat is paid by (`cityScopeAdmits` with the seat as the
 * viewer). Frozen once so the scope memo can remember it.
 */
const FOLLOWS_SEAT: CityScope = { test: 'follows' };

/** Is this seat paid by any religion (`heldReligions`)? */
function holdsFaith(ctx: ValueContext): boolean {
  return heldReligions(ctx.state, ctx.playerId).length > 0;
}

/** Does this town, of any empire, keep a religion this seat is paid by? */
function followsSeatFaith(ctx: ValueContext, city: City): boolean {
  return cityScopeAdmits(ctx.state, city, FOLLOWS_SEAT, ctx.playerId);
}

// --- a belief chosen: the towns the faith can expect to hold (bot batch BP5) ------

/**
 * **The seat's own towns, by what they follow** (bot batch BP5, fault B7 of
 * `docs/audit/bot-pass-3-card-values.md`).
 *
 * A follower belief pays only in the towns that follow the religion
 * (`followerBeliefEffects`), so its price has to read those towns. The user's
 * ruling (`docs/flags.md` (ooooooo), B7): *"make sure that bot's price the
 * potential across all cities when making a selection (the first religious pick
 * will always be zero because there are no followers)"*. So a choice reads the
 * towns the seat can expect to hold in its religion:
 *
 *   · **a first pick**: every town the seat holds. That is a seat that has not
 *     founded a religion yet (the founding's price), and a religion that holds
 *     no follower belief yet;
 *   · **a later pick**: the towns that follow the religion now, and the towns
 *     that follow no religion. A town that follows a rival's religion is left
 *     out, because the rival's faith holds it. In the bots' games, a town of a
 *     later founder held by an older faith seldom turned back.
 *
 * The religion is the one the seat founded (`foundedReligion`), because only
 * the founder chooses its beliefs, and a town follows it when the majority of
 * its citizens do (`cityReligion`), which is the sim's own test for where a
 * follower belief pays. Exported for `test/sim/aiCardStamp.slow.test.ts`.
 */
export interface FaithTowns {
  /** The seat's towns. */
  towns: number;
  /** Of them, the towns that follow the religion it founded, now. */
  following: number;
  /** Of them, the towns it can expect to hold in its religion. */
  expected: number;
  /** The expected towns' ids, in `state.cities` order. */
  expectedIds: readonly number[];
}

const FAITH_TOWNS_MEMO = new WeakMap<ValueContext, FaithTowns>();

export function faithTowns(ctx: ValueContext): FaithTowns {
  return onContext(FAITH_TOWNS_MEMO, ctx, () => {
    const mine = foundedReligion(ctx.state, ctx.playerId);
    const first = mine === undefined || mine.follower.length === 0;
    const towns = citiesOf(ctx.state, ctx.playerId);
    let following = 0;
    const expectedIds: number[] = [];
    for (const city of towns) {
      const kept = cityReligion(city);
      const follows = mine !== undefined && kept === mine.id;
      if (follows) following += 1;
      if (first || follows || kept === null) expectedIds.push(city.id);
    }
    return { towns: towns.length, following, expected: expectedIds.length, expectedIds };
  });
}

/** One rewrite for each data row, so the memos keyed on a row keep working. */
const AS_FOLLOWING = new WeakMap<CardEffect, CardEffect>();

/**
 * **A follower line as it reads in a town that follows the faith** (bot batch
 * BP5). The faith part of its scope comes off (`withoutFaith`), because the town
 * is taken to follow. A count of the town's followers reads its citizens
 * (Pilgrimage), because the expected board counts every citizen of an expected
 * town as a follower (`expectedFaithBoard`).
 */
function asFollowing(effect: CardEffect): CardEffect {
  const held = AS_FOLLOWING.get(effect);
  if (held !== undefined) return held;
  let open = withoutFaith(effect);
  if (open.kind === 'pays' && open.count === 'followersHere') {
    open = { ...open, count: 'population', within: 'city' };
  }
  AS_FOLLOWING.set(effect, open);
  return open;
}

/** Is this a belief of a founded faith's own shelves, a follower or an enhancer? */
function isFaithShelfBelief(id: CardId): id is BeliefId {
  return isBeliefId(id) && beliefPoolOf(id) !== null;
}

/**
 * **A follower or enhancer belief, priced as a choice, by the bot's walk** (bot
 * batch BP5, fault B7). The reading for an estimate over a whole bag (the
 * founding's two hands and the next rung, `wants.ts`; The Seven Councils'
 * room), and for a decision when the belief cannot be stamped.
 *
 *   · **a follower belief** pays city by city, in the towns that follow. So it
 *     is the walk of its lines as they read in a town that follows
 *     (`asFollowing`), over every town, times the share of the towns the faith
 *     can expect to hold (`faithTowns`). A first pick reads every town;
 *   · **an enhancer belief** pays its holder by the towns that follow anywhere.
 *     So it is the walk on a context where a count of those towns also counts
 *     the seat's own towns it can expect to hold (`faithChoiceContext`);
 *   · **a pantheon god** is the seat's own, and is walked as before.
 *
 * `effects` are the row's own unless a caller hands others.
 */
export function explainBeliefChoice(
  id: BeliefId,
  ctx: ValueContext,
  effects: readonly CardEffect[] = beliefDef(id).effects ?? [],
): Appraisal {
  const pool = beliefPoolOf(id);
  if (pool === 'enhancer') return explainEffects(effects, faithChoiceContext(ctx), id);
  if (pool !== 'follower') return explainEffects(effects, ctx, id);
  const towns = faithTowns(ctx);
  if (towns.towns === 0) return appraise([]);
  const whole = explainEffects(effects.map(asFollowing), ctx, id);
  if (whole.terms.length === 0) return whole;
  return appraise([
    nest('what it would pay if every town followed the faith', whole),
    {
      label: `× ${towns.expected} of ${towns.towns} towns the faith can expect to hold`,
      value: towns.expected / towns.towns,
      op: 'mul',
    },
  ]);
}

/**
 * **What a follower or enhancer belief's stamp cannot see, at a choice** (bot
 * batch BP5). The stamp is the sim's: the belief on the religion's shelf, paid in
 * the towns that follow now, which is the narrowing the audit's fault B7 asks for.
 * What it cannot see is the towns the faith can expect to hold that do not follow
 * yet, and what no turn's books show.
 *
 *   · **a follower belief**, line by line. A line the books show is its walk in
 *     the towns the faith can expect to hold (`explainBeliefChoice`'s reading,
 *     with the promises), less its walk in the towns that follow now with no
 *     promise, which is the part the stamp holds. Any other line is its walk in
 *     the towns the faith can expect to hold;
 *   · **an enhancer belief**: what `explainBeyondStamp` reads, on the context of
 *     a choice (`faithChoiceContext`), so the promise half counts the towns the
 *     faith can expect to hold.
 */
function explainBeliefBeyond(id: BeliefId, effects: readonly CardEffect[], ctx: ValueContext): Appraisal {
  if (beliefPoolOf(id) !== 'follower') return explainBeyondStamp(effects, faithChoiceContext(ctx), id);
  const towns = faithTowns(ctx);
  if (towns.towns === 0) return appraise([]);
  const expected = towns.expected / towns.towns;
  const following = towns.following / towns.towns;
  const terms: ValueTerm[] = [];
  for (const effect of effects) {
    const open = asFollowing(effect);
    const label = effect.kind === 'pays' ? paysWord(effect) : effect.kind;
    const later = walkOne(open, ctx, id) * expected;
    const books = stampSight(effect) === 'books';
    const value = books ? later - walkOne(open, todayContext(ctx), id) * following : later;
    if (value === 0) continue;
    terms.push({
      label: books
        ? `${label}: what the towns the faith can expect to hold would add`
        : `${label}: what the books cannot show, in the towns the faith can expect to hold`,
      value,
    });
  }
  return appraise(terms);
}

/**
 * **The context of a belief choice** (`ValueContext.faithChoice`), one for each
 * book, because the memos in this file are keyed on the context object.
 */
const FAITH_CHOICE_MEMO = new WeakMap<ValueContext, ValueContext>();

function faithChoiceContext(ctx: ValueContext): ValueContext {
  if (ctx.faithChoice === true) return ctx;
  return onContext(FAITH_CHOICE_MEMO, ctx, () => ({ ...ctx, faithChoice: true }));
}

/**
 * **The board where the towns the faith can expect to hold follow it** (bot batch
 * BP5): every expected town of the seat that does not follow its religion now has
 * all its citizens following it. A shallow copy, with a copy of each town it
 * changes, so nothing writes through into `state`. `null` for a seat that has
 * founded no religion. Only the counts of following towns are asked of it
 * (`followingCountAhead`), and those read the towns and nothing else.
 */
const EXPECTED_FAITH_BOARD = new WeakMap<ValueContext, GameState | null>();

function expectedFaithBoard(ctx: ValueContext): GameState | null {
  return onContext(EXPECTED_FAITH_BOARD, ctx, () => {
    const mine = foundedReligion(ctx.state, ctx.playerId);
    if (mine === undefined) return null;
    const expected = new Set(faithTowns(ctx).expectedIds);
    const cities = ctx.state.cities.map((city) =>
      expected.has(city.id) && cityReligion(city) !== mine.id
        ? { ...city, followers: { [mine.id]: city.population } }
        : city,
    );
    return { ...ctx.state, cities };
  });
}

/**
 * The counts of the towns that follow the seat's religion: the tide's family of
 * `CountKind` (`followingCount`, the evaluator).
 */
const FOLLOWING_COUNTS: ReadonlySet<CountKind> = new Set<CountKind>([
  'followingCities',
  'followingForeign',
  'followingPop',
  'followingForeignPop',
  'followingEmpires',
  'followingWithBuilding',
  'followingCitiesWithWonder',
  'followingBuildingsOfCategory',
]);

/**
 * **How much more a count of following towns reads at a belief choice** (bot
 * batch BP5): the count on the board where the towns the faith can expect to hold
 * follow it (`expectedFaithBoard`), less the count now. Nought off a choice, for
 * a count of another kind, and for a seat with no religion.
 */
function followingCountAhead(effect: CardPaysEffect, ctx: ValueContext): number {
  if (ctx.faithChoice !== true || effect.count === undefined || !FOLLOWING_COUNTS.has(effect.count)) return 0;
  const board = expectedFaithBoard(ctx);
  if (board === null) return 0;
  const asked = '' as CardId;
  return Math.max(0, countOf(board, ctx.playerId, asked, effect) - countOf(ctx.state, ctx.playerId, asked, effect));
}

/**
 * **The Apostolic Camera** (batch DT15): the lines it would add today, from the same
 * list the empire's fold reads, so the price and the pay cannot disagree. The towns are
 * those the founder's share counts as `followingForeign`. A seat with no foreign
 * followers yet reads 0, and it may pass.
 */
function followerLinesAbroadWorth(ctx: ValueContext): number {
  const bag: YieldBag = {};
  for (const line of explainFollowerLinesAbroad(ctx.state, ctx.playerId)) {
    for (const voice of VOICES) bag[voice] = (bag[voice] ?? 0) + line[voice];
  }
  const now = valueOfYields(bag, ctx);
  if (ctx.today === true) return now;
  // The towns this seat's faith is expected to turn over the horizon, at most the towns
  // it knows of to turn, so a seat with a religion and no followers abroad yet does not
  // read the card at nothing (batch DT19b). Each pays from the turn it turns, so the
  // mean over the horizon is half of them. A seat paid by no religion reads nothing.
  const horizon = planTurns(ctx);
  const more = Math.min(conversionRate(ctx) * horizon, turnableTowns(ctx).length) / 2;
  return now + more * followerLinesInOneTown(ctx);
}

/**
 * **How much more of a Devotion count this seat expects over the horizon**, and
 * why, or `null` for a count that is not one of them (batch DV9). One today:
 *
 *   · the faith spent (The Book of Life): the faith the seat makes a turn, off
 *     its books, times the horizon, at `score.devotion.faithSpentShare`. A bot
 *     spends the faith it banks, so the share is only what is still in the
 *     bank when the horizon ends.
 */
function devotionCountAhead(
  effect: CardPaysEffect,
  ctx: ValueContext,
): { more: number; why: string } | null {
  switch (effect.count) {
    case 'faithSpent': {
      const horizon = planTurns(ctx);
      const income = Math.max(0, ratesOf(ctx).faithPerTurn ?? 0);
      const share = Math.max(0, ctx.ai.score.devotion.faithSpentShare);
      return {
        more: income * horizon * share,
        why: `${round(income)} faith a turn for ${horizon} turns, ${share} of it spent`,
      };
    }
    default:
      return null;
  }
}

// --- the faith bank ---------------------------------------------------------------

/**
 * **What faith buys when it may buy buildings** (`faithBuysBuildings`: The
 * Gifts of the Faithful's faith buildings, The Lay Brothers' and The Offered
 * Stones' every building; priced in Devotion batch DV9).
 *
 * The rule opens a second bank for a shelf, so it is worth what a point of
 * faith buys there over what it buys elsewhere, times the faith this seat
 * makes a turn:
 *
 *   · **there**: the best row the rule opens that some town its scope admits
 *     could raise now (`buildError`) and does not hold. A row is worth its
 *     flats and what it gives beyond a yield (`explainBuildingRow`), as a
 *     charter prices the shelf it opens (`scoreUnlockedBuilding`), over its
 *     faith price (`faithPerHammer` on its folded cost; riders left out).
 *     Wonders and the row that ends the game keep their own rules, as
 *     `faithBankOpen` says. The rows are ranked first and the towns asked in
 *     that order, so the gate is asked only until a town takes the best row;
 *   · **elsewhere**: `faithElsewhere`.
 *
 * Both are worth a turn for each coin, which is how the spend arm ranks every
 * want (`worthPerCoin`). Remembered for the sitting.
 */
const FAITH_SHELF_MEMO = new WeakMap<ValueContext, Map<CardEffect, number>>();

function isFaithBuildingRule(
  effect: CardEffect,
): effect is Extract<CardEffect, { kind: 'rule' }> & { rule: 'faithBuysBuildings' } {
  return effect.kind === 'rule' && effect.rule === 'faithBuysBuildings';
}

/** Each rule adds purchase options. The same faith income can fund only the best available option. */
function withBestFaithBuildingRule(effects: readonly CardEffect[], ctx: ValueContext): readonly CardEffect[] {
  if (effects.length < 2 || !effects.some(isFaithBuildingRule)) return effects;
  const choices = effects.filter(isFaithBuildingRule);
  if (choices.length === 1) return effects;
  const best = choices.reduce((held, choice) =>
    faithShelfWorth(choice, ctx) > faithShelfWorth(held, ctx) ? choice : held,
  );
  const priced: CardEffect[] = effects.filter((effect) => !isFaithBuildingRule(effect));
  priced.splice(effects.indexOf(choices[0]!), 0, best);
  return priced;
}

function faithShelfWorth(effect: Extract<CardEffect, { kind: 'rule' }>, ctx: ValueContext): number {
  const held = onContext(FAITH_SHELF_MEMO, ctx, () => new Map<CardEffect, number>());
  const found = held.get(effect);
  if (found !== undefined) return found;
  const worth = readFaithShelf(effect, ctx);
  held.set(effect, worth);
  return worth;
}

/** The whole building shelf open to faith, as The Commendams opens it. One object, for the memo. */
const FAITH_SHELF_OPEN: Extract<CardEffect, { kind: 'rule' }> = { kind: 'rule', rule: 'faithBuysBuildings' };

function readFaithShelf(effect: Extract<CardEffect, { kind: 'rule' }>, ctx: ValueContext): number {
  const income = Math.max(0, ratesOf(ctx).faithPerTurn ?? 0);
  if (income <= 0) return 0;
  const every = citiesOf(ctx.state, ctx.playerId);
  const admitted = every.filter(
    (city) => effect.scope === undefined || cityScopeAdmits(ctx.state, city, effect.scope, ctx.playerId),
  );
  // A seat with no Shrine yet can raise one (The Eanna), so the shelf is read over
  // every town at half its worth, for the wait.
  const waits = admitted.length === 0 && ctx.today !== true && scopePromisesABuilding(effect.scope);
  const towns = waits ? every : admitted;
  if (towns.length === 0) return 0;
  const rate = RULES.production.faithPerHammer;
  const rows: { id: BuildingId; perCoin: number }[] = [];
  for (const id of BUILDING_IDS) {
    const def = buildingDef(id);
    if (isWonder(id) || def.endsTheGame === true) continue;
    if (effect.buildingCategory !== undefined && !isBuildingOfCategory(id, effect.buildingCategory)) continue;
    const price = Math.floor(buildingProductionCost(id, ctx.state, ctx.playerId) * rate);
    if (price <= 0) continue;
    const bag: YieldBag = {};
    for (const voice of VOICES) bag[voice] = def[voice] ?? 0;
    const each = valueOfYields(bag, ctx) + explainBuildingRow(id, ctx).total;
    if (each > 0) rows.push({ id, perCoin: each / price });
  }
  // Best first; the sort keeps `BUILDING_IDS` order between equal rows.
  rows.sort((a, b) => b.perCoin - a.perCoin);
  for (const row of rows) {
    for (const city of towns) {
      if (townHoldsBuilding(ctx.state, city, row.id)) continue;
      if (buildError(ctx.state, ctx.playerId, 'building', row.id, city) !== null) continue;
      return (Math.max(0, row.perCoin - faithElsewhere(ctx)) * income) / (waits ? 2 : 1);
    }
  }
  return 0;
}

/**
 * **What a point of faith buys this seat without the shelf**, a turn for each
 * coin: the best faith want that says a rite (in a town, or the great rite)
 * or calls a unit (`worthPerCoin`),
 * and never less than the floor of the faith price's band over the lump's
 * turns, the price `priceOf` (`wants.ts`) gives a book of poor bargains.
 *
 * Building purchases are left out on purpose: a card already seated has put
 * its own shelf in the book, and pricing the card against the shelf it opened
 * would price it at nothing. `skip` leaves out more rows for the same reason
 * (The Double Feast's second rites).
 */
function faithElsewhere(ctx: ValueContext, skip?: (want: WantBook['faith'][number]) => boolean): number {
  const lump = incomeTurns(ctx);
  let best = (yieldWeight(ctx.ai, 'faith', ctx.age) * ctx.ai.priorities.priceBandLow) / lump;
  for (const want of ctx.wants.faith) {
    if (want.rite === undefined && want.greatRite === undefined && want.buy?.item.kind !== 'unit') continue;
    if (want.price <= 0) continue;
    if (skip !== undefined && skip(want)) continue;
    best = Math.max(best, want.worth / want.price);
  }
  return best;
}

/**
 * **A discount on the faith bank** (`purchaseRider` with `currency: 'faith'`,
 * The Offering Chests; priced in Devotion batch DV9). The gold arm's reading,
 * one bank over: the share it takes off, times the faith this seat makes a
 * turn, at the faith rate price, times `score.devotion.faithUnitShare`, the
 * share of that faith spent on what the discount reaches. Nothing while no
 * town of this seat may buy what the rider reaches with faith
 * (`faithRiderReaches`), because then nothing is bought at the discount.
 */
function faithRiderWorth(effect: Extract<CardEffect, { kind: 'purchaseRider' }>, ctx: ValueContext): number {
  const income = Math.max(0, ratesOf(ctx).faithPerTurn ?? 0);
  if (income <= 0) return 0;
  if (!faithRiderReaches(effect, ctx)) return 0;
  const share = Math.max(0, ctx.ai.score.devotion.faithUnitShare);
  return (-effect.percent / 100) * income * share * voiceWeight(ctx, 'faith');
}

/**
 * Could a town of this seat that the rider's scope admits buy what the rider
 * reaches, with faith, today or once the bank fills? The purchase gate is the
 * simulation's (`purchaseGate`): open, or refused for the bank alone, as the
 * want book reads it (`reachOf`). A unit rider asks every unit row its `class`
 * admits; a building rider asks the faith book for a building row. Remembered
 * for the sitting.
 */
const FAITH_RIDER_MEMO = new WeakMap<ValueContext, Map<CardEffect, boolean>>();
function faithRiderReaches(
  effect: Extract<CardEffect, { kind: 'purchaseRider' }>,
  ctx: ValueContext,
): boolean {
  const held = onContext(FAITH_RIDER_MEMO, ctx, () => new Map<CardEffect, boolean>());
  const found = held.get(effect);
  if (found !== undefined) return found;
  let reaches = false;
  const on = effect.on ?? 'unit';
  if (on === 'everyPurchase') {
    reaches = cardActionRule(ctx.state, ctx.playerId, 'buyGreatPersonWithFaith') ||
      cardActionRule(ctx.state, ctx.playerId, 'buyScholarDraftWithFaith');
  }
  if (!reaches && (on === 'building' || on === 'all' || on === 'everyPurchase')) {
    reaches = ctx.wants.faith.some((want) => want.buy?.item.kind === 'building');
  }
  if (!reaches && (on === 'unit' || on === 'all' || on === 'everyPurchase')) {
    // The rows the seat has opened first, so the gate is asked of few rows.
    const opened = UNIT_TYPE_IDS.filter(
      (id) => unitMatches(id, effect.class) && isUnlocked(ctx.state, ctx.playerId, 'unit', id),
    );
    search: for (const city of citiesOf(ctx.state, ctx.playerId)) {
      if (effect.scope !== undefined && !cityScopeAdmits(ctx.state, city, effect.scope, ctx.playerId)) continue;
      for (const id of opened) {
        const gate = purchaseGate(ctx.state, ctx.playerId, city.id, { kind: 'unit', id }, 'faith');
        if (gate.refusal === null || gate.shortfall !== null) {
          reaches = true;
          break search;
        }
      }
    }
  }
  held.set(effect, reaches);
  return reaches;
}

// --- the town's own counts ----------------------------------------------------------

/**
 * **The helpings a counted wall pays in a town** (Devotion batch DV9: The
 * Sacred Precincts' faith buildings, and every other `cityStat` row with a
 * `count`). The count is the simulation's own, asked with each town in hand
 * through the probe the evaluator builds (`cityStatProbe`: the row's count, its
 * `category`, and `within: 'city'` unless the row says `'empire'`), then the
 * row's own `per` and `max` (`helpings`). The mean is taken over the towns the
 * scope admits today, or over every town when none does yet (a scope a chain
 * has promised), so the arm's single-town reading still holds.
 */
function cityStatHelpings(effect: Extract<CardEffect, { kind: 'cityStat' }>, ctx: ValueContext): number {
  const probe: CardPaysEffect = {
    kind: 'pays',
    where: 'city',
    basis: 'count',
    to: 'authority',
    amount: 0,
    count: effect.count,
    ...(effect.within === 'empire' ? {} : { within: 'city' as const }),
    ...(effect.category === undefined ? {} : { category: effect.category }),
  };
  const towns = citiesOf(ctx.state, ctx.playerId);
  let counted = towns.filter(
    (city) => effect.scope === undefined || cityScopeAdmits(ctx.state, city, effect.scope, ctx.playerId),
  );
  if (counted.length === 0) counted = towns;
  if (counted.length === 0) return 0;
  let total = 0;
  for (const city of counted) {
    total += helpings(countOf(ctx.state, ctx.playerId, '' as CardId, probe, city), effect.per, effect.max);
  }
  return total / counted.length;
}

/**
 * **The front row's count, in tenths**: its own ceiling is ten (`countOf`), and
 * a row is finished in the turn its basket reaches its cost, so while a row
 * stands at the front the count reads nought to nine. The mean of a build is
 * the middle of that. A fact about the count, not a tuning knob.
 */
const FRONT_ROW_TENTHS = 10;
const FRONT_ROW_MEAN_TENTHS = (FRONT_ROW_TENTHS - 1) / 2;

/**
 * **The Rising Nave's count** (`frontRowTenths`; Devotion batch DV9): the
 * tenths of a town's front row already in its basket, paid in each town whose
 * front row the line's scope admits.
 *
 * `explainCounted` would sum the count over every town and then pay the sum in
 * each town the scope admits, which counts one town's progress in every other
 * town. So this reading walks the towns once:
 *
 *   · a town the scope admits today counts its own tenths, through the
 *     simulation's own count with the town in hand, at the row's `per` and
 *     `max` (`helpings`);
 *   · every other town counts the mean tenths of a build, at
 *     `score.devotion.frontRowShare`, the share of a town's turns its front row
 *     is a row the scope names.
 *
 * Then what one helping pays in one town.
 */
function explainFrontRow(effect: CardPaysEffect, ctx: ValueContext): Appraisal {
  const share = Math.max(0, ctx.ai.score.devotion.frontRowShare);
  let today = 0;
  let raising = 0;
  let others = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    if (effect.scope !== undefined && !cityScopeAdmits(ctx.state, city, effect.scope, ctx.playerId)) {
      others += 1;
      continue;
    }
    raising += 1;
    today += helpings(countOf(ctx.state, ctx.playerId, '' as CardId, effect, city), effect.per, effect.max);
  }
  const per = effect.per === undefined || effect.per <= 0 ? 1 : effect.per;
  const mean =
    effect.max === undefined
      ? FRONT_ROW_MEAN_TENTHS / per
      : Math.min(FRONT_ROW_MEAN_TENTHS / per, Math.max(0, effect.max));
  // Nothing promised on a context that reads the board as it is today (bot batch
  // BP3, `ValueContext.today`).
  const promised = ctx.today === true ? 0 : others * share * mean;
  // One town's helping: the row read as though it paid once, so the scope's
  // town count is not taken a second time.
  const payout = scorePayout({ ...effect, where: 'empire' }, ctx);
  return appraise([
    { label: `${today} helpings today, in the ${raising} towns whose front row the line admits`, value: today },
    {
      label: `+ ${round(promised)} more: ${others} other towns, ${share} of their turns, ${round(mean)} helpings in the middle of a build`,
      value: promised,
    },
    { label: `× ${round(payout)}, what one helping pays in one town`, value: payout, op: 'mul' },
  ]);
}

// --- rites ----------------------------------------------------------------------------

/**
 * **The seasons this seat starts a turn, read off its towns** (Devotion batch
 * DV9). A season is a rite with no `atOnce` (the triage's reading 9), and one
 * kept now was started inside its own length, so each season the seat's towns
 * keep now counts one over that length. A town keeping two under The Double
 * Feast counts both. The row's own `duration` is the length: a card that
 * lengthens a blessing is left out, so the pace reads a little high where one
 * is held.
 */
function seasonPace(ctx: ValueContext): { rate: number; why: string } {
  let kept = 0;
  let rate = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    for (const id of cityRites(ctx.state, city)) {
      const def = riteDef(id);
      if (def.atOnce !== undefined) continue;
      kept += 1;
      const duration = keptRiteSchedule(ctx.state, city, id)?.duration ?? def.duration ?? 1;
      rate += Math.ceil(duration / RELIGION.rite.keptInterval) / Math.max(1, duration);
    }
  }
  return { rate, why: `${kept} season${kept === 1 ? '' : 's'} kept now, each over its own length` };
}

/**
 * **The rite tempo the rules allow**, per turn (batch H12): a town keeps one
 * rite at a time for `duration` turns, so a realm saying them steadily says
 * about one per town per blessing's length. Bounded by the rites the empire
 * actually knows: a realm taught none says none. The chapel's line reads it
 * (`rowCharterTerms`); the `rite` moment reads `seasonRate` since Devotion
 * batch DV9.
 */
function riteTempo(ctx: ValueContext): number {
  const known = availableRites(ctx.state, ctx.playerId).length;
  if (known === 0) return 0;
  const span = Math.max(1, riteDef(LIVE_RITE_IDS[0]!).duration ?? 1);
  return ctx.cities / span;
}

/**
 * **How often the `rite` moment comes round for this seat**, per turn: its
 * pace of seasons (`seasonPace`), never below `score.tallyForecast.riteStarted`
 * over the horizon. A seat that knows no season starts none, so it is paid
 * nothing.
 */
function seasonRate(ctx: ValueContext): number {
  const known = availableRites(ctx.state, ctx.playerId).some((id) => riteDef(id).atOnce === undefined);
  if (!known) return 0;
  const floor = forecastRate(ctx.ai.score.tallyForecast.riteStarted, ctx);
  return Math.max(seasonPace(ctx).rate, floor);
}

/**
 * **The Capitulary of Herstal**: the faith one rite no longer costs at this seat's
 * next price (`riteCostFor`), as a lump, times how often it starts one
 * (`seasonRate`). A realm that knows no rite saves nothing. The bots' rite wants read
 * `riteCostFor` too, so a seat that holds the card also buys its rites at the price
 * it is charged.
 */
function riteDiscountWorth(share: number, ctx: ValueContext): number {
  const rate = seasonRate(ctx);
  if (rate <= 0) return 0;
  const saved = -Math.max(-1, share) * riteCostFor(ctx.state, ctx.playerId);
  return explainLump({ faith: saved }, ctx).total * rate;
}

/**
 * **The share of this seat's seasons started in a town a rider admits** (The
 * Psalter's devout towns): the towns its `inTown` scope admits over the towns
 * held. A rider with no scope, or `true`, admits every town.
 */
function riteTownShare(ctx: ValueContext, inTown?: true | CityScope): number {
  if (inTown === undefined || inTown === true) return 1;
  if (ctx.cities <= 0) return 0;
  return Math.min(1, townsAdmitting(ctx, inTown) / ctx.cities);
}

/**
 * **The citizens of the town a season is started in**: the mean of this seat's
 * towns a rider's `inTown` admits, or of every town when it names none or none
 * is admitted.
 */
function riteTownPopulation(ctx: ValueContext, inTown?: true | CityScope): number {
  if (inTown === undefined || inTown === true) return meanPopulation(ctx);
  let people = 0;
  let towns = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    if (!cityScopeAdmits(ctx.state, city, inTown, ctx.playerId)) continue;
    people += city.population;
    towns += 1;
  }
  return towns === 0 ? meanPopulation(ctx) : people / towns;
}

/**
 * **The Rite of the Sabbath** (`productionToCulture`; Devotion batch DV9): the
 * town's production for the turn goes into culture instead of its basket. So
 * it is worth that production at the culture price, less the same production
 * at the price of a hammer in that town (`hammerPrice`, which is what the
 * engines the town is raising would pay for it). A town with nothing waiting
 * on its hammers prices them at the band's floor, and that is the town the
 * Sabbath suits.
 *
 * The production is the town's own fold toward its front row (`foldCity`),
 * which is the figure step 14 moves. Without a town it is this seat's middling
 * town (`medianProduction`) in every town held, the reading a card that carried
 * the shape would take.
 */
function sabbathWorth(ctx: ValueContext, city?: City): number {
  const culture = voiceWeight(ctx, 'culture');
  if (city === undefined) {
    return ctx.medianProduction * (culture - hammerPrice(ctx)) * ctx.cities;
  }
  const front = city.queue[0] ?? null;
  const moved = Math.max(0, foldCity(ctx.state, city, [], front, readCity(ctx.state, city)).production);
  return moved * (culture - hammerPrice(ctx, city));
}

/**
 * **The Double Feast** (`twoRites`; Devotion batch DV9): a town may keep a
 * second, different rite. A second rite is one more thing the faith bank can
 * buy, so it is priced as `faithShelfWorth` prices a shelf: what a point of
 * faith buys in the best second rite over what it buys elsewhere, times the
 * faith this seat makes a turn.
 *
 *   · **the best second rite**: in each of this seat's towns that keeps a rite
 *     now, each rite it knows other than the oldest one kept, priced as the
 *     rite plan prices a rite (`explainRite`, `wants.ts`): its blessing, in one
 *     town, for its length, over the lump's turns, over the rite's price in
 *     faith (`riteCostFor`);
 *   · **elsewhere**: `faithElsewhere`, leaving out the rites the faith book
 *     already offers in a town keeping one, so a seated card is not priced by
 *     the rites it opened itself.
 *
 * A seat whose towns keep no rite gains nothing from a second place yet.
 */
function secondRiteWorth(ctx: ValueContext): number {
  const income = Math.max(0, ratesOf(ctx).faithPerTurn ?? 0);
  if (income <= 0) return 0;
  const known = availableRites(ctx.state, ctx.playerId);
  if (known.length < 2) return 0;
  const price = riteCostFor(ctx.state, ctx.playerId);
  if (price <= 0) return 0;
  const lump = incomeTurns(ctx);
  // One town's context, as the rite plan's `townScoped` builds it.
  const here: ValueContext = { ...ctx, cities: 1 };
  const keeping: number[] = [];
  let best = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    const kept = cityRites(ctx.state, city);
    if (kept.length === 0) continue;
    keeping.push(city.id);
    for (const id of known) {
      if (id === kept[0]) continue;
      const def = riteDef(id);
      const turns = Math.max(1, def.duration ?? 1);
      const blessing = explainEffects(def.effects ?? [], here, undefined, city).total;
      best = Math.max(best, (blessing * turns) / lump / price);
    }
  }
  if (best <= 0) return 0;
  const elsewhere = faithElsewhere(
    ctx,
    (want) => want.rite !== undefined && keeping.includes(want.rite.cityId),
  );
  return Math.max(0, best - elsewhere) * income;
}

// --- the faith's reach ----------------------------------------------------------------

/**
 * **How often a town turns to this seat's religion, per turn** (feature F's
 * `townConverted`; Devotion batch DV9), read from the seat's followers abroad:
 * the towns its faith has turned (its first-conversion record, or the towns of
 * other empires that follow it now, whichever is more) over the life of its
 * oldest held religion, smoothed toward `score.tallyForecast.foreignCityConverted`
 * over the horizon with `score.commission.priorTurns` of weight, as
 * `smoothedRate` smooths a record. A seat paid by no religion turns nothing.
 *
 * The moment fires on every turning and The Mass Baptisms only on the first, so
 * one rate serves both: a town turned back and won again is rare enough that
 * the record of first turnings is the honest middle.
 */
function conversionRate(ctx: ValueContext): number {
  if (!holdsFaith(ctx)) return 0;
  const fallback = forecastRate(ctx.ai.score.tallyForecast.foreignCityConverted, ctx);
  const firsts = countFirsts(ctx.state, ctx.playerId, 'conversion');
  let abroad = 0;
  for (const city of ctx.state.cities) {
    if (city.ownerId !== ctx.playerId && followsSeatFaith(ctx, city)) abroad += 1;
  }
  const record = Math.max(firsts, abroad);
  const age = Math.max(0, countProbe(ctx, 'turnsSinceFounded'));
  const prior = Math.max(0, ctx.ai.score.commission.priorTurns);
  const span = age + prior;
  if (span <= 0) return fallback;
  return (record + fallback * prior) / span;
}

/**
 * **The towns this seat's faith could turn next**: towns of other empires that
 * it has explored and that do not follow its religion yet, in `state.cities`
 * order. Read through this seat's own fog, batch H2's rule for every reading of
 * the world.
 */
function turnableTowns(ctx: ValueContext): City[] {
  const towns: City[] = [];
  for (const city of ctx.state.cities) {
    if (city.ownerId === ctx.playerId) continue;
    if (!isExploredBy(ctx.state, ctx.playerId, city.col, city.row)) continue;
    if (followsSeatFaith(ctx, city)) continue;
    towns.push(city);
  }
  return towns;
}

/**
 * **The citizens of the town a conversion turns**: the mean of the towns this
 * seat's faith could turn next (`turnableTowns`), or of its own towns when it
 * knows of none.
 */
function convertTownPopulation(ctx: ValueContext): number {
  const towns = turnableTowns(ctx);
  if (towns.length === 0) return meanPopulation(ctx);
  let people = 0;
  for (const city of towns) people += city.population;
  return people / towns.length;
}

/**
 * **The share of a town a lump turns**: whole when its converts pass half the
 * town's citizens (a majority is what a town follows), and otherwise the share
 * of a majority the converts make up. The temples' share of a lump is left
 * out.
 */
function turnShare(converts: number, population: number): number {
  if (converts <= 0) return 0;
  const majority = Math.floor(Math.max(0, population) / 2) + 1;
  return Math.min(1, converts / majority);
}

/**
 * **What a lump of faith is worth to this seat, by the moment it rides**
 * (Devotion batch DV9):
 *
 *   · a founding's (The Parishes): `parishWorth`;
 *   · a death's (The Martyr's Crown): `fallenLumpWorth`;
 *   · a conversion's (Pentecost): `conversionLumpWorth`;
 *   · any other (a capture's, The Ribats since batch DS2 cut The Crusader
 *     Orders' capture lump): the stand-in it had, for the reason the arm
 *     states.
 */
function pressureGrantWorth(
  grant: NonNullable<Extract<CardEffect, { kind: 'windfallRider' }>['grant']>,
  occasion: WindfallOccasion | undefined,
  ctx: ValueContext,
): number {
  const lump = grant.pressure;
  if (lump === undefined) return 0;
  if (occasion === 'found') return parishWorth(lump, grant.fromOccasion === 'population', ctx);
  if (occasion === 'townConverted') return conversionLumpWorth(lump, ctx);
  if (occasion === 'death') return fallenLumpWorth(lump, ctx);
  return ctx.ai.score.unknownEffect;
}

/**
 * Whether `pressureGrantWorth` prices a lump on this moment, rather than
 * standing in for it (bot batch BP4, `windfallGrantWorth`'s two parts). Its
 * three priced moments, and no other.
 */
function pressesPriced(occasion: WindfallOccasion | undefined): boolean {
  return occasion === 'found' || occasion === 'townConverted' || occasion === 'death';
}

/**
 * **The Martyr's Crown's lump** (batch DT19b): pressed around the hex fought over.
 * Worth the share of one town its converts would turn (`turnShare`), at what a town
 * abroad that follows this seat's religion pays it a turn (`foreignFollowerWorth`), as
 * a lasting gain, as Pentecost's is. Battles are read as near one such town, which is
 * the middle of a lump that may reach none or several. A seat with no follower lines
 * paying abroad, or no town to turn, gains nothing from it yet.
 */
function fallenLumpWorth(lump: { amount: number; range: number }, ctx: ValueContext): number {
  if (!holdsFaith(ctx) || lump.amount <= 0 || turnableTowns(ctx).length === 0) return 0;
  const converts = Math.floor(lump.amount / Math.max(1, Math.floor(RULES.religion.pressurePerConvert)));
  return turnShare(converts, convertTownPopulation(ctx)) * foreignFollowerWorth(ctx);
}

/**
 * **The Parishes' lump**: a founding presses the seat's religion on the new
 * town, so it follows from its first turn. Worth what one more devout town pays
 * this seat a turn (`devoutTownWorth`), for the turns sooner it follows than a
 * town the tide must turn (`score.devotion.parishTurns`), as a lump. A town is
 * founded with one citizen, and the lump turns the share its converts make of a
 * majority (`turnShare`), one convert for each `pressurePerConvert` pressed.
 * A seat paid by no religion presses nothing.
 */
function parishWorth(
  lump: { amount: number; range: number },
  perCitizen: boolean,
  ctx: ValueContext,
): number {
  if (!holdsFaith(ctx) || lump.amount <= 0) return 0;
  const population = 1;
  const pressed = perCitizen ? lump.amount * population : lump.amount;
  const converts = Math.floor(pressed / Math.max(1, Math.floor(RULES.religion.pressurePerConvert)));
  const share = turnShare(converts, population);
  if (share <= 0) return 0;
  const turns = Math.max(0, ctx.ai.score.devotion.parishTurns);
  return (share * devoutTownWorth(ctx, population) * turns) / incomeTurns(ctx);
}

/**
 * **Pentecost's lump**: pressed around the town that turned, on every town
 * within its range. Worth the towns it would turn, each at what a town abroad
 * that follows this seat's religion pays it a turn (`foreignFollowerWorth`),
 * as a lasting gain, the way a lasting mark is priced.
 *
 * The towns are read off the board: for each town the faith could turn next
 * (`turnableTowns`), the other such towns within the lump's range, each at the
 * share of it the lump's converts would turn (`turnShare`). The mean over the
 * towns that could turn is one lump's reach. A turning the lump sets off in its
 * turn is left out, so the chain reads low. A seat paid by no religion presses
 * nothing.
 */
function conversionLumpWorth(lump: { amount: number; range: number }, ctx: ValueContext): number {
  if (!holdsFaith(ctx) || lump.amount <= 0) return 0;
  const converts = Math.floor(lump.amount / Math.max(1, Math.floor(RULES.religion.pressurePerConvert)));
  if (converts <= 0) return 0;
  const towns = turnableTowns(ctx);
  if (towns.length === 0) return 0;
  const hexes = towns.map((city) => {
    const tile = getTileAt(ctx.state.map, city.col, city.row);
    return tile === undefined ? null : tileHex(tile);
  });
  let turned = 0;
  for (let centre = 0; centre < towns.length; centre++) {
    const at = hexes[centre];
    if (at === null || at === undefined) continue;
    for (let other = 0; other < towns.length; other++) {
      if (other === centre) continue;
      const there = hexes[other];
      if (there === null || there === undefined) continue;
      if (wrappedDistance(ctx.state.map, at, there) > lump.range) continue;
      turned += turnShare(converts, towns[other]!.population);
    }
  }
  if (turned <= 0) return 0;
  return (turned / towns.length) * foreignFollowerWorth(ctx);
}

/**
 * **What one more town abroad following this seat's religion pays it a turn**:
 * one step of each count its live lines read of the following towns
 * (`explainCountStep`): the towns, the towns abroad, and their citizens at the
 * mean town the faith could turn next. The founder's trickle is one of those
 * lines (`liveEffects` carries it for the holder of the holy city), so a seat
 * with no card on the counts still reads its trickle here.
 */
function foreignFollowerWorth(ctx: ValueContext): number {
  const people = Math.max(1, Math.round(convertTownPopulation(ctx)));
  const camera = effectsOfKind(ctx.state, ctx.playerId, 'rule').some(
    ({ effect }) => effect.rule === 'followerBeliefsPayAbroad',
  );
  return (
    explainCountStep('followingCities', 1, ctx).total +
    explainCountStep('followingForeign', 1, ctx).total +
    explainCountStep('followingPop', people, ctx).total +
    explainCountStep('followingForeignPop', people, ctx).total +
    (camera ? followerLinesInOneTown(ctx) : 0)
  );
}

/**
 * **What this seat's follower beliefs would pay it from one more town abroad**, under
 * The Apostolic Camera (batch DT19b). The rows the Camera reads (`explainFollowerLinesAbroad`),
 * in the voices an empire banks, priced in one town. The seat's own mean town stands in
 * for the foreign one, with the faith part of each scope taken off (`withoutFaith`),
 * because the new town is the one that follows.
 */
const LINES_ABROAD_MEMO = new WeakMap<ValueContext, number>();
function followerLinesInOneTown(ctx: ValueContext): number {
  return onContext(LINES_ABROAD_MEMO, ctx, () => {
    // The voices an empire line cannot bank (food and production): a row paid in one
    // is left out, and a row's bag loses them.
    const unbanked = VOICES.filter((voice) => !VOICES_AN_EMPIRE_BANKS.includes(voice));
    const rows: CardEffect[] = [];
    for (const religion of heldReligions(ctx.state, ctx.playerId)) {
      for (const id of religion.follower) {
        if (!isBeliefId(id)) continue;
        for (const effect of beliefDef(id).effects ?? []) {
          if (!isLineAbroadRow(effect)) continue;
          if (effect.to !== undefined && (unbanked as readonly string[]).includes(effect.to)) continue;
          const banked = { ...effect };
          for (const voice of unbanked) delete banked[voice];
          rows.push(withoutFaith(banked));
        }
      }
    }
    const worth = rows.length === 0 ? 0 : explainEffects(rows, oneTownContext(ctx)).total;
    return worth;
  });
}

/**
 * **What one more of this seat's own towns pays it a turn for following its
 * religion** (devout, in the cards' word). Three readings, all off the board:
 *
 *   · one step of each count its live lines read of the following towns and
 *     their citizens (`explainCountStep`);
 *   · the follower beliefs of each religion the seat is paid by, which apply in
 *     every town that follows it;
 *   · the lines of its seated Orders whose scope asks for a devout or following
 *     town (`scopeAsksFaith`).
 *
 * The last two are priced in one town, as the rite plan prices a rite (a
 * context that holds one town), with the faith part of each scope taken off
 * (`withoutFaith`): the new town is the one that follows. A count asked of a
 * town reads the mean town there (`explainCountedByTown`). They are remembered for
 * the sitting.
 */
const DEVOUT_TOWN_MEMO = new WeakMap<ValueContext, number>();
function devoutTownWorth(ctx: ValueContext, population: number): number {
  const counted =
    explainCountStep('followingCities', 1, ctx).total +
    explainCountStep('followingPop', Math.max(1, Math.round(population)), ctx).total;
  const held = onContext(DEVOUT_TOWN_MEMO, ctx, () => readDevoutTown(ctx));
  return counted + held;
}

function readDevoutTown(ctx: ValueContext): number {
  const lines: CardEffect[] = [];
  for (const religion of heldReligions(ctx.state, ctx.playerId)) {
    for (const id of religion.follower) {
      if (!isBeliefId(id)) continue;
      for (const effect of beliefDef(id).effects ?? []) lines.push(withoutFaith(effect));
    }
  }
  for (const effect of slottedOrderEffects(ctx)) {
    if (scopeAsksFaith((effect as { scope?: CityScope }).scope)) lines.push(withoutFaith(effect));
  }
  if (lines.length === 0) return 0;
  return explainEffects(lines, { ...ctx, cities: 1 }).total;
}

/** A line with the faith part of its scope taken off (`scopeWithoutFaith`). */
function withoutFaith(effect: CardEffect): CardEffect {
  const scope = (effect as { scope?: CityScope }).scope;
  if (!scopeAsksFaith(scope)) return effect;
  const open = { ...effect } as CardEffect & { scope?: CityScope };
  const rest = scopeWithoutFaith(scope);
  if (rest === undefined) delete open.scope;
  else open.scope = rest;
  return open as CardEffect;
}

/** Does this town scope ask for a town that follows the seat's religion? */
function scopeAsksFaith(scope: CityScope | undefined): boolean {
  return scopeAsks(scope, (part) => part.test === 'follows' || (part.test === 'ownersFaith' && part.keeps === true));
}

/**
 * A scope with its faith clauses taken off, or `undefined` when nothing is
 * left. An `all` keeps its other clauses; any other scope that asks the faith
 * is taken off whole.
 */
function scopeWithoutFaith(scope: CityScope | undefined): CityScope | undefined {
  if (scope === undefined || !scopeAsksFaith(scope)) return scope;
  if (scope.test !== 'all') return undefined;
  const rest = scope.of.filter((part) => !scopeAsksFaith(part));
  if (rest.length === 0) return undefined;
  return rest.length === 1 ? rest[0] : { test: 'all', of: rest };
}

/**
 * **The Confessors** (`followersShareSight`): each town of another empire that
 * follows this seat's religion shares its sight, at `score.devotion.followerSight`
 * points a turn each. The towns following now are read off the board, and the
 * towns the faith is expected to turn over the horizon (`conversionRate`) are
 * added to them. A seat paid by no religion sees nothing more.
 */
function followerSightWorth(ctx: ValueContext): number {
  if (!holdsFaith(ctx)) return 0;
  let abroad = 0;
  for (const city of ctx.state.cities) {
    if (city.ownerId !== ctx.playerId && followsSeatFaith(ctx, city)) abroad += 1;
  }
  const horizon = planTurns(ctx);
  const more = conversionRate(ctx) * horizon;
  return (abroad + more) * Math.max(0, ctx.ai.score.devotion.followerSight);
}

/**
 * **More science toward what a trading partner knows** (The Foreign
 * Correspondents): the percentage of this seat's science a turn, by the share of
 * the technologies open to it that a partner already has.
 */
function partnerScienceWorth(percent: number, ctx: ValueContext): number {
  const { state, playerId } = ctx;
  const partners = tradingPartnerSeats(state, playerId);
  const player = playerById(state, playerId);
  if (partners.length === 0 || player === undefined) return 0;
  const open = availableTechs(state, playerId);
  const known = open.filter((tech) => partners.some((id) => playerById(state, id)?.techsResearched.includes(tech) === true));
  const science = Math.max(0, ratesOf(ctx).sciencePerTurn ?? 0);
  return open.length === 0 ? 0 : ((science * percent) / 100) * (known.length / open.length) * voiceWeight(ctx, 'science');
}

/**
 * **A second pay from every alliance** (The Grand Alliance): what the seat's
 * alliances pay it each turn now, once more. A seat with no alliance reads the
 * plain stand-in, because it can still make one.
 */
function grandAllianceWorth(ctx: ValueContext): number {
  const { state, playerId } = ctx;
  if (alliancesHeld(state, playerId) === 0) return ctx.ai.score.unknownEffect;
  const times = alliancePayTimes(state, playerId);
  let worth = 0;
  for (const type of ['trade', 'culture'] as const) {
    const ally = allyBy(state, playerId, type);
    if (ally === undefined) continue;
    const gain = allianceGain(state, playerId, ally, type);
    worth += (gain.gold * voiceWeight(ctx, 'gold') + gain.culture * voiceWeight(ctx, 'culture')) / times;
  }
  const learned = allyBy(state, playerId, 'learning');
  const player = playerById(state, playerId);
  if (learned !== undefined && player !== undefined &&
      playerById(state, learned)?.techsResearched.some((tech) => !player.techsResearched.includes(tech)) === true) {
    worth += (Math.max(0, ratesOf(ctx).sciencePerTurn ?? 0) * RULES.pacts.learningSciencePercent * voiceWeight(ctx, 'science')) / 100;
  }
  return Math.max(ctx.ai.score.unknownEffect, worth);
}

/**
 * **The Merchant Newsletters and The Resident Ambassadors**: each foreign town that
 * holds this seat's established post, or each town of a friend or an ally, at the
 * price of one town that shares its sight (`score.devotion.followerSight`). The
 * defence ally shares its sight without a card, so its towns are left out.
 */
function sharedSightWorth(rule: 'postsSee' | 'friendsShareSight', ctx: ValueContext): number {
  const { state, playerId } = ctx;
  let towns = 0;
  for (const city of state.cities) {
    if (city.ownerId === playerId) continue;
    const pact = rule === 'friendsShareSight' ? pactBetween(state, playerId, city.ownerId) : undefined;
    const seen = rule === 'postsSee' ? cityHoldsPost(state, city, playerId) : pact !== undefined && pact.alliance !== 'defence';
    if (seen) towns += 1;
  }
  return towns * Math.max(0, ctx.ai.score.devotion.followerSight);
}

/**
 * **The Bâtiments du Roi**: the share of the capital's production that also goes to
 * the second row of its queue. The bot keeps rows behind the front there
 * (`productionQueueFor`), so the share is read as if a second row always stands.
 */
function secondItemWorth(percent: number, ctx: ValueContext): number {
  const capital = capitalCityOf(ctx.state, ctx.playerId);
  if (capital === undefined || ctx.cities <= 0) return 0;
  const made = Math.max(0, readCurrentTown(ctx.state, capital).total.production);
  return ((made * percent) / 100) * voiceWeight(ctx, 'production');
}

/**
 * **A share of what other empires make in one voice** (The Congress of Princes,
 * Canossa), over the empires the card reads now. The simulation's own rounding: down
 * for each empire. A seat with no ally, or no faithful capital, gains nothing yet.
 */
function foreignShareOf(group: ForeignGroup, voice: Voice, percent: number, ctx: ValueContext): number {
  let sum = 0;
  for (const other of foreignGroup(ctx.state, ctx.playerId, group)) {
    const made = readEmpireRates(ctx.state, other.id)[rateKeyOf(voice)] ?? 0;
    sum += Math.floor((Math.max(0, made) * percent) / 100);
  }
  return sum;
}

/**
 * **The Interdict** (`workInterdict`): Circumvallation's reading, one rule over
 * (`siegeProductionBlockWorth`). For each met rival raising the Magnum Opus now
 * (`opusCityOf`), `score.devotion.workInterdict` points when the town raising
 * it follows this seat's religion, and that share of them when it does not:
 * the share of that rival's towns that follow it, as the chance the faith
 * reaches the Opus town. Nothing while nobody raises it, or while the seat is
 * paid by no religion.
 */
function workInterdictWorth(ctx: ValueContext): number {
  if (!holdsFaith(ctx)) return 0;
  let reach = 0;
  for (const rival of metRivals(ctx.state, ctx.playerId)) {
    if ((rival.work?.points ?? 0) >= GREAT_WORK_RULES.stagePoints * GREAT_WORK_RULES.stages.length) continue;
    reach += followingShareOf(ctx, [rival.id]);
  }
  return reach * Math.max(0, ctx.ai.score.devotion.workInterdict);
}

/** The share of these empires' towns that follow this seat's religion. */
function followingShareOf(ctx: ValueContext, owners: readonly number[]): number {
  let towns = 0;
  let following = 0;
  for (const city of ctx.state.cities) {
    if (!owners.includes(city.ownerId)) continue;
    towns += 1;
    if (followsSeatFaith(ctx, city)) following += 1;
  }
  return towns === 0 ? 0 : following / towns;
}

/**
 * **The Turning of Swords** (`faithfulKillsConvert`): an enemy empire's land
 * soldier this seat kills on ground that follows its religion changes sides
 * instead, once a turn. Blood Brothers' rule, read for empires and scaled to
 * war:
 *
 *   · **the kills**: this seat's record of other empires' units killed over
 *     the turns played (`Player.unitsKilled`), or, while it is at war, the
 *     threat at its gates over the horizon when that reads more;
 *   · **the ground**: the share of its enemies' towns that follow its religion
 *     (every met rival's while it is at peace), as the share of those kills
 *     made on such ground;
 *   · **the prize**: one soldier a turn at most, priced as a gifted piece is
 *     (`windfallGrantWorth`'s unit, through the lump's turns).
 *
 * Nothing while the seat is paid by no religion or has killed nobody.
 */
function turningWorth(ctx: ValueContext): number {
  if (!holdsFaith(ctx)) return 0;
  const horizon = planTurns(ctx);
  const player = playerById(ctx.state, ctx.playerId);
  const record = (player?.unitsKilled ?? 0) / Math.max(1, ctx.state.turn);
  const enemies = enemiesOf(ctx);
  const kills = Math.max(record, enemies.length > 0 ? ctx.threat / horizon : 0);
  if (kills <= 0) return 0;
  const sides = enemies.length > 0 ? enemies : metRivals(ctx.state, ctx.playerId).map((rival) => rival.id);
  const share = followingShareOf(ctx, sides);
  if (share <= 0) return 0;
  const piece = (ctx.ai.weights.military * ctx.ai.score.combatScale) / incomeTurns(ctx);
  return Math.min(1, kills * share) * piece;
}

// --- holy sites and clergy ----------------------------------------------------------------

/**
 * **How often this seat plants a further holy site, per turn** (The Anchorites
 * and The Abbeys). Only a seat that has founded its religion plants a further
 * site (`plantingCost`); the bot raises one site a town (`townWantingSite`,
 * `bot.ts`), so the towns of this seat whose ground holds no site are the most
 * it could plant, and `score.devotion.sitesOverHorizon` is the most it is
 * expected to plant over the horizon.
 */
function furtherSiteRate(ctx: ValueContext): number {
  if (plantingCost(ctx.state, ctx.playerId) !== 'plantHolySite') return 0;
  const sited: number[] = [];
  for (const site of holySites(ctx.state)) {
    const town = tileOwnerCityId(ctx.state, site.col, site.row);
    if (town !== null && !sited.includes(town)) sited.push(town);
  }
  let open = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    if (!sited.includes(city.id)) open += 1;
  }
  const horizon = planTurns(ctx);
  return Math.min(open, forecastAhead(ctx.ai.score.devotion.sitesOverHorizon, ctx)) / horizon;
}

/**
 * **What one charge of the cheapest piece carrying this marker costs this seat,
 * in faith**, or `null` when it may call none: the piece's own faith price in
 * its capital (`explainPurchaseCost`, with the price rising for each one
 * already called), over the charges it carries. A piece the seat has not
 * opened (`isUnlocked`) is left out.
 */
function chargeFaith(ctx: ValueContext, marker: 'prophesies' | 'proclaims'): number | null {
  const capital = capitalCityOf(ctx.state, ctx.playerId);
  if (capital === null || capital === undefined) return null;
  let best: number | null = null;
  for (const id of UNIT_TYPE_IDS) {
    const def = unitDef(id);
    if (def[marker] !== true || def.retired === true) continue;
    if (!isUnlocked(ctx.state, ctx.playerId, 'unit', id)) continue;
    const price = explainPurchaseCost(ctx.state, ctx.playerId, capital.id, { kind: 'unit', id }, 'faith');
    if (price === null) continue;
    const each = price.total / Math.max(1, def.charges ?? 1);
    if (best === null || each < best) best = each;
  }
  return best;
}

/**
 * **What an act costs this seat in charges without the cards that set its
 * price**: `chargeCostOf`, the one reader of the price table, asked of a board
 * with every seated Order that sets this act's price taken out of its chair.
 * So a card that sets a price is worth the same seated or in hand. Remembered
 * for the sitting, because the board without the card reads the law afresh.
 */
const BOOK_CHARGE_MEMO = new WeakMap<ValueContext, Map<ChargeVerbName, number>>();
function bookChargeCost(ctx: ValueContext, verb: ChargeVerbName): number {
  const held = onContext(BOOK_CHARGE_MEMO, ctx, () => new Map<ChargeVerbName, number>());
  const found = held.get(verb);
  if (found !== undefined) return found;
  const cost = readBookChargeCost(ctx, verb);
  held.set(verb, cost);
  return cost;
}

function readBookChargeCost(ctx: ValueContext, verb: ChargeVerbName): number {
  const sc = statecraftOf(ctx.state, ctx.playerId);
  const setsPrice = (card: string): boolean =>
    isOrderId(card) &&
    orderDef(card).effects.some(
      (effect) => effect.kind === 'rule' && effect.rule === 'chargePrice' && effect.verb === verb,
    );
  if (sc === undefined || !sc.slots.some((slot) => slot !== null && setsPrice(slot.card))) {
    return chargeCostOf(ctx.state, ctx.playerId, verb);
  }
  const slots = sc.slots.map((slot) => (slot !== null && setsPrice(slot.card) ? null : slot));
  return chargeCostOf(rewritten(ctx.state, ctx.playerId, { ...sc, slots }), ctx.playerId, verb);
}

/**
 * **The Anchorites** (`chargePrice`): a card that sets the price of an act in
 * charges. Worth the charges it saves on each act (`bookChargeCost` less the
 * card's price), at what a prophet's charge costs in faith (`chargeFaith`), as
 * a lump, at the seat's pace of that act. The one live row prices a further
 * holy site, read at `furtherSiteRate`. A row for any other act meets the
 * stand-in, named: no row prices one, and the bot keeps no pace for the others.
 */
function chargePriceWorth(effect: Extract<CardEffect, { kind: 'rule' }>, ctx: ValueContext): number {
  const verb = effect.verb;
  const value = effect.value;
  if (verb === undefined || value === undefined) return 0;
  if (verb !== 'plantHolySite') return ctx.ai.score.unknownEffect;
  const saved = Math.max(0, bookChargeCost(ctx, verb) - Math.max(0, value));
  if (saved === 0) return 0;
  const rate = furtherSiteRate(ctx);
  if (rate <= 0) return 0;
  const charge = chargeFaith(ctx, 'prophesies');
  if (charge === null) return 0;
  return rate * explainLump({ faith: saved * charge }, ctx).total;
}

/**
 * **The Abbeys** (`apostlesPlantHolySites`): an apostle may raise a further
 * holy site, at the price a prophet pays in charges. Worth the faith saved on
 * each site an apostle raises instead of a prophet: the act's charges
 * (`chargeCostOf`) times the difference between a prophet's charge and an
 * apostle's (`chargeFaith`), as a lump, at the seat's pace of further sites
 * (`furtherSiteRate`). Nothing while the seat may call no apostle or has founded
 * no religion.
 */
function abbeysWorth(ctx: ValueContext): number {
  const rate = furtherSiteRate(ctx);
  if (rate <= 0) return 0;
  const prophet = chargeFaith(ctx, 'prophesies');
  const apostle = chargeFaith(ctx, 'proclaims');
  if (prophet === null || apostle === null) return 0;
  const charges = chargeCostOf(ctx.state, ctx.playerId, 'plantHolySite');
  const saved = Math.max(0, (prophet - apostle) * charges);
  if (saved === 0) return 0;
  return rate * explainLump({ faith: saved }, ctx).total;
}

// --- commissions -------------------------------------------------------------------------

/**
 * **Where an every-town goal stands** (Devotion batch DV9, Commission: The
 * State Church), or `null` for any other goal. The goal's figure reads nought
 * until every town is admitted (`commissionFigure` with `every`), which tells a
 * forecast nothing, so this reads the towns the scope admits now (the same
 * figure without `every`) against what the goal needs: at least its count, and
 * every town the seat holds.
 */
function everyTownProgress(goal: CommissionGoal, ctx: ValueContext): { have: number; need: number } | null {
  if (goal.kind !== 'reached' || goal.every !== true) return null;
  const { every: _every, ...each } = goal;
  void _every;
  const have = commissionFigure(ctx.state, ctx.playerId, goal.figure, each);
  return { have, need: Math.max(goal.count, ctx.cities) };
}

/**
 * **What a lasting effect pays in the towns a goal guarantees** (Devotion
 * batch DV9, Commission: The State Church), and how many those are. A goal
 * that admits at least so many towns of the effect's own scope (a `reached`
 * goal on `citiesAdmitted` whose `admits` is that scope) leaves at least that
 * many when it is met, and with `every`, every town the seat holds. Each is
 * priced at one town's share of the effect with its scope taken off. Nought
 * for an effect no goal guarantees towns for.
 */
function guaranteedTownsWorth(
  effect: CardEffect,
  goals: readonly CommissionGoal[],
  ctx: ValueContext,
): { towns: number; worth: number } {
  const scope = (effect as { scope?: CityScope }).scope;
  if (scope === undefined || ctx.cities <= 0) return { towns: 0, worth: 0 };
  const key = JSON.stringify(scope);
  let towns = 0;
  for (const goal of goals) {
    if (goal.kind !== 'reached' || goal.figure !== 'citiesAdmitted' || goal.admits === undefined) continue;
    if (JSON.stringify(goal.admits) !== key) continue;
    towns = Math.max(towns, goal.count, goal.every === true ? ctx.cities : 0);
  }
  if (towns === 0) return { towns: 0, worth: 0 };
  const open = { ...effect } as CardEffect & { scope?: CityScope };
  delete open.scope;
  return { towns, worth: (scoreEffects([open as CardEffect], ctx) / ctx.cities) * towns };
}

// --- the Magisterial prices (batch MG17) -------------------------------------------------
//
// Magisterial batches MG4 to MG16 added these kinds with a stand-in price each.
// Each arm reads what it can off the board: the seat's culture and the price of
// each hand, the government ladder, its renown pace, its great people and their
// works, its wonders and the towns raising them. A knob in `score.magisterial`
// prices only the part the board cannot say.

/**
 * **The hands this seat buys over the horizon**, and why: the culture it has
 * banked and makes a turn, spent down the ladder of prices it would pay
 * (`draftCostFor`, so The Open Door's discount counts). At most one hand a
 * turn, because the phase deals at most one. Nothing while the seat's decks
 * have nothing left to deal (`expectedHandBags`). Remembered for the sitting.
 */
interface DraftPace {
  /** Hands the seat buys and takes a card from. */
  drafts: number;
  /** The Reforms among them: the tier each opens, and how many buys away it is. */
  reforms: { tier: number; at: number }[];
  why: string;
}
const DRAFT_PACE_MEMO = new WeakMap<ValueContext, DraftPace>();
function draftsAhead(ctx: ValueContext): DraftPace {
  return onContext(DRAFT_PACE_MEMO, ctx, () => {
    const horizon = planTurns(ctx);
    const player = playerById(ctx.state, ctx.playerId);
    let pace: DraftPace = { drafts: 0, reforms: [], why: 'no seat to draft for' };
    if (player !== undefined) {
      const income = Math.max(0, ratesOf(ctx).culturePerTurn ?? 0);
      if (expectedHandBags(ctx.state, player).length === 0) {
        pace = { drafts: 0, reforms: [], why: 'its decks have nothing left to deal' };
      } else {
        let budget = Math.max(0, player.culturePool) + income * horizon;
        let drafts = 0;
        // Walked as this bot plays it (`reformDecision`): so many cards, then a
        // Reform, which costs a buy and the tier's own price, and gives no card.
        let { tier, tierPicks: picks } = player.statecraft;
        const reforms: DraftPace['reforms'] = [];
        // A tier under way is paid for before the next hand.
        const underWay = deckUpgradeOf(ctx.state, player);
        if (underWay !== null) {
          budget -= underWay.cost;
          if (budget >= 0) {
            tier = underWay.tier;
            picks = 0;
            if (GOVERNMENT_TIERS.includes(tier)) reforms.push({ tier, at: 1 });
          }
        }
        for (let buys = 1; buys <= horizon; buys++) {
          const price = draftCostFor(ctx.state, player, tier, picks);
          if (price > budget) break;
          budget -= Math.max(0, price);
          if (picks >= ctx.ai.reform.cardsPerTier && GOVERNMENT_TIERS.includes(tier + 1)) {
            const next = (tier + 1) as Band;
            budget -= deckUpgradePrice(next);
            if (budget < 0) break;
            tier = next;
            picks = 0;
            reforms.push({ tier, at: buys });
          } else {
            picks += 1;
            drafts += 1;
          }
        }
        pace = {
          drafts,
          reforms,
          why: `${round(income)} culture a turn and ${round(player.culturePool)} banked buy ${drafts} hands in ${horizon} turns`,
        };
      }
    }
    return pace;
  });
}

/** Hands a turn, over the horizon. See `draftsAhead`. */
function draftsPerTurn(ctx: ValueContext): number {
  return draftsAhead(ctx).drafts / planTurns(ctx);
}

/**
 * **How many of the coming hands' cards are in force, on average over the horizon**
 * (batch DT19b). A card's price is what it pays a turn, and it goes on paying once
 * taken. So a rule that betters each hand's best card by one point adds a point a turn
 * for each hand dealt so far, which rises from nothing to all of `draftsAhead` and is
 * half of that on average. Reading it as hands a turn left The Hospitium and The Jinshi
 * at about -15 to +11 beside rows reading in the hundreds, as if a card paid for one turn.
 */
function handsInForce(ctx: ValueContext): number {
  return draftsAhead(ctx).drafts / 2;
}

/**
 * **The governments this seat adopts over the horizon** (feature G, The Sed
 * Festival; The Pandects' Doctrines): the government tiers (`GOVERNMENT_TIERS`)
 * it Reforms into over the horizon (`draftsAhead`), and a government offer
 * already banked. This bot adopts a government as soon as it is offered (it
 * never banks one), so a tier reached is an adoption.
 */
function adoptionsAhead(ctx: ValueContext): { tiers: DraftPace['reforms']; banked: boolean } {
  const sc = statecraftOf(ctx.state, ctx.playerId);
  if (sc === undefined) return { tiers: [], banked: false };
  return { tiers: draftsAhead(ctx).reforms, banked: sc.pendingGovernment !== undefined };
}

/**
 * **The next government this seat is likely to have**: its tier and the turns
 * until then, at the seat's drafting pace. `null` when none is expected before
 * the end of the plan. The draft reads it, because a card that finds no chair
 * today can sit when that government opens more of them.
 */
export function nextAdoption(ctx: ValueContext): { tier: number; turns: number } | null {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return null;
  const banked = player.statecraft.pendingGovernment;
  if (banked !== undefined) return { tier: banked.tier, turns: 0 };
  const ahead = draftsAhead(ctx);
  const next = ahead.reforms[0];
  if (next === undefined) return null;
  const pace = (ahead.drafts + ahead.reforms.length) / planTurns(ctx);
  return pace <= 0 ? null : { tier: next.tier, turns: next.at / pace };
}

/** What empty chairs are worth until the seat drafts cards for them, at its drafting pace (`chairReading`). */
export function waitingChairsWorth(chairs: number, ctx: ValueContext): number {
  const { card, pace } = chairReading(ctx);
  if (pace <= 0 || card <= 0) return 0;
  let worth = 0;
  for (let at = 1; at <= chairs; at++) worth += card * delayDiscount(at / pace, ctx);
  return worth;
}

/** Adoptions a turn, over the horizon. See `adoptionsAhead`. */
function adoptionRate(ctx: ValueContext): number {
  const ahead = adoptionsAhead(ctx);
  const count = ahead.tiers.length + (ahead.banked ? 1 : 0);
  return count / planTurns(ctx);
}

/**
 * **What an offered Order adds to the Doctrines still to come** (bot pass 3,
 * batch BP6; `docs/flags.md` (ooooooo) B1), or `null` when it adds nothing.
 *
 * The deck bonus is gone, and a greedy pick on the cards' own prices replaces
 * it. A card's price cannot see one thing: a Doctrine the seat does not hold
 * yet whose pay counts the seat's Orders. The card raises that count, so the
 * Doctrine will pay more when it comes. This reading prices that rise.
 *
 * What exists today. No Doctrine needs cards of one deck to be offered: the
 * offer deals one Doctrine from each of the seat's two decks, whatever the seat
 * holds (`drawDoctrineOffer`). No card counts the cards of a deck. The rise is
 * real only for a Doctrine with a `pays` line that counts the seat's Orders:
 * seated Orders of a type (`slottedOrdersOfSlot`, The Magnaura), seated Orders
 * (`slottedOrders`), Orders held (`ordersHeld`) or the decks among them
 * (`decksHeld`). So this is the one reading of that rise, and it reads nothing
 * for most cards.
 *
 * For each adoption the seat reaches over the horizon (`adoptionsAhead`), and
 * each Doctrine of its decks that the adoption could offer (`doctrineBagFor`):
 *
 *   · the helpings the card adds to each such line, against the line's cap;
 *   · times what one helping pays (`scorePayout`);
 *   · times one chance in the bag's size that this Doctrine is the one held
 *     after the adoption. The offer deals a few of the bag and the seat keeps
 *     one of them, so each Doctrine is held about once in that many;
 *   · times the wait until the adoption, at the seat's own drafting pace
 *     (`draftsPerTurn`).
 *
 * A card the seat already holds has made its progress, so it reads nothing.
 */
export function explainDoctrineProgress(id: OrderId, ctx: ValueContext): Appraisal | null {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return null;
  const sc = player.statecraft;
  if (sc.orders.includes(id)) return null;
  const tiers = adoptionsAhead(ctx).tiers;
  // Buys a turn, Reforms included, because `at` counts both.
  const pace = draftsPerTurn(ctx) + tiers.length / planTurns(ctx);
  if (tiers.length === 0 || pace <= 0) return null;
  const seatable = neverSeatedError(sc, id) === null;
  const terms: ValueTerm[] = [];
  for (const { tier, at } of tiers) {
    const bag = doctrineBagFor(ctx.state, player, tier);
    if (bag.length === 0) continue;
    const delay = at / pace;
    const discount = delayDiscount(delay, ctx);
    if (discount <= 0) continue;
    for (const doctrine of bag) {
      for (const effect of doctrineDef(doctrine).effects ?? []) {
        if (effect.kind !== 'pays' || effect.basis !== 'count') continue;
        const added = ordersCountAdded(effect, id, seatable, player);
        if (added <= 0) continue;
        const per = effect.per === undefined || effect.per <= 0 ? 1 : effect.per;
        const cap = effect.max === undefined ? Infinity : effect.max * per;
        const now = countOf(ctx.state, ctx.playerId, doctrine, effect);
        const helpings = (Math.min(now + added, cap) - Math.min(now, cap)) / per;
        if (helpings <= 0) continue;
        const worth = (helpings * scorePayout(effect, ctx) * discount) / bag.length;
        terms.push({
          label:
            `${doctrineDef(doctrine).name}: ${round(helpings)} more helping of its ${effect.count} count, ` +
            `one chance in ${bag.length} that it is the Doctrine held after the tier-${tier} adoption, ` +
            `some ${round(delay)} turns away`,
          value: worth,
        });
      }
    }
  }
  return terms.length === 0 ? null : appraise(terms);
}

/**
 * **How much one more Order raises a count of the seat's Orders**, for
 * `explainDoctrineProgress`: one for a count it joins, nought for a count it
 * cannot join, and the new decks it brings for `decksHeld`. A card that never
 * sits (a Boon, a charter, a met commission) joins no count of seated Orders.
 * A card's type for a count of one type is the evaluator's (`countedTypeOf`),
 * so an unsorted card counts as the type of the chair it would sit in.
 */
function ordersCountAdded(effect: CardPaysEffect, id: OrderId, seatable: boolean, player: Player): number {
  switch (effect.count) {
    case 'slottedOrdersOfSlot': {
      const slot = effect.slot;
      if (!seatable || slot === undefined) return 0;
      return countedTypeOf(id, slot) === slot ? 1 : 0;
    }
    case 'slottedOrders':
      return seatable ? 1 : 0;
    case 'ordersHeld':
      return 1;
    case 'decksHeld': {
      const seatedOnly = effect.seated === true;
      if (seatedOnly && !seatable) return 0;
      const sc = player.statecraft;
      const counted: OrderId[] = [];
      if (seatedOnly) {
        for (const slotted of sc.slots) {
          if (slotted !== null && isOrderId(slotted.card)) counted.push(slotted.card);
        }
      } else {
        counted.push(...sc.orders);
      }
      const held = new Set<string>();
      let deckless = false;
      for (const card of counted) {
        const own = orderDef(card).decks;
        if (own.length === 0) deckless = true;
        for (const deck of own) held.add(deck);
      }
      const own = orderDef(id).decks;
      if (own.length === 0) return deckless ? 0 : 1;
      return own.filter((deck) => !held.has(deck)).length;
    }
    default:
      return 0;
  }
}

/**
 * **How many more of a Magisterial count this seat expects over the horizon**,
 * and why, or `null` for a count that is not one of them. Three:
 *
 *   · the Orders held (The Universal Library, The Grand Retrospective's
 *     reading): one for each hand the seat buys (`draftsAhead`). This bot
 *     seldom passes a hand, so every hand is a card;
 *   · the decks among them (The Polymath's Study, Travelling Players): the
 *     seat's own decks, and the common cards as one more, that are not yet
 *     counted, and never more than the hands it buys;
 *   · the Doctrines held (The Pandects): one for each adoption ahead whose
 *     tier still has a Doctrine of the seat's decks to offer
 *     (`doctrineBagFor`).
 */
function magisterialCountAhead(
  count: NonNullable<CardPaysEffect['count']>,
  ctx: ValueContext,
  seated?: boolean,
): { more: number; why: string } | null {
  const player = playerById(ctx.state, ctx.playerId);
  switch (count) {
    case 'ordersHeld': {
      const pace = draftsAhead(ctx);
      return { more: pace.drafts, why: pace.why };
    }
    case 'decksHeld': {
      if (player === undefined) return { more: 0, why: 'no seat' };
      const pace = draftsAhead(ctx);
      const open = player.decks.length + 1;
      const counted = countOf(ctx.state, ctx.playerId, '' as CardId, {
        kind: 'pays',
        where: 'empire',
        basis: 'count',
        to: 'authority',
        amount: 0,
        count: 'decksHeld',
        ...(seated === true ? { seated: true as const } : {}),
      });
      const more = Math.min(pace.drafts, Math.max(0, open - counted));
      return {
        more,
        why: `${open} decks it is dealt from, the common cards among them, and ${pace.drafts} hands to find them`,
      };
    }
    case 'doctrinesHeld': {
      if (player === undefined) return { more: 0, why: 'no seat' };
      const ahead = adoptionsAhead(ctx);
      const offered = ahead.tiers.filter(({ tier }) => doctrineBagFor(ctx.state, player, tier).length > 0).length;
      return {
        more: offered,
        why: `${ahead.tiers.length} governments adopted, ${offered} of them with a Doctrine of its decks to offer`,
      };
    }
    default:
      return null;
  }
}

/**
 * **What one Order hand is worth to this seat**: the culture the next hand
 * costs it (`draftCostFor`, discounts included), at culture's price, as a
 * lump. In a seat's full context culture's price is the draft plan's own
 * worth for each culture point (`shadowPrices`), so this is what the next
 * hand is worth; before the book exists it is the table's weight. Nothing
 * while the seat's decks have nothing left to deal. Remembered for the
 * sitting.
 */
const HAND_WORTH_MEMO = new WeakMap<ValueContext, number>();
function handWorth(ctx: ValueContext): number {
  return onContext(HAND_WORTH_MEMO, ctx, () => {
    const player = playerById(ctx.state, ctx.playerId);
    let worth = 0;
    if (player !== undefined && expectedHandBags(ctx.state, player).length > 0) {
      worth = explainLump({ culture: draftCostFor(ctx.state, player) }, ctx).total;
    }
    return worth;
  });
}

/** An extra hand buys the next draft's choices. A free reroll saves the current faith price. */
export function explainPersonSpendGrant(grant: PersonSpendGrant, ctx: ValueContext): Appraisal {
  const terms: ValueTerm[] = [{ label: 'free Order drafts', value: grant.orderDrafts * handWorth(ctx) }];
  if (grant.freeRerolls) {
    terms.push(nest('free rerolls', appraise([
      { label: 'rerolls added to the stock', value: grant.freeRerolls },
      nest('× what one is worth', freeRerollWorth(ctx), 'mul'),
    ])));
  }
  return appraise(terms);
}


/**
 * **What more Wildcard chairs are worth to this seat**, a turn (bot pass 3, batch
 * BP7; `docs/flags.md` (ooooooo) P9). The Forbidden City opens one, and so do The
 * King's Friends, The Council of Ten and a commission that wins chairs. Before this
 * batch each chair was the stand-in `score.unknownEffect × score.nominalCount`.
 *
 * A Wildcard chair takes any card, so the next chair takes the best card the seat
 * holds and cannot seat now. The cards off their chairs that may sit
 * (`neverSeatedError`) use the same price as the slot decision. The highest price comes first.
 * The bot fills a free chair as soon as a held card fits it, so a card left off the
 * chairs is one no free chair takes.
 *
 * When the bench runs out, a chair waits for a card the seat has still to draft.
 * That card is the expected best of a dealt hand (`expectedBestOrder`, with a card
 * that never sits read at nought), discounted by the turns until the seat has
 * drafted enough cards to fill its free chairs and this one, at its drafting pace
 * (`draftsPerTurn`). A seat that drafts nothing more gains nothing from such a
 * chair.
 *
 * Remembered for the context. The memo holds nought while it is read, so a held
 * card that itself opens a chair (The King's Friends on the bench) does not read
 * this again.
 */
/** What `extraChairsWorth` reads: the bench's prices, best first, the free chairs, the expected card and the drafting pace. */
interface ChairReading {
  bench: number[];
  free: number;
  card: number;
  pace: number;
}
const CHAIR_WORTH_MEMO = new WeakMap<ValueContext, ChairReading>();
export function extraChairsWorth(chairs: number, ctx: ValueContext): number {
  const reading = chairReading(ctx);
  const count = Math.max(0, Math.floor(chairs));
  let worth = 0;
  for (let at = 0; at < count; at++) {
    const held = Math.max(0, reading.bench[at] ?? 0);
    // A card still to be drafted may be better than the one on the bench, even
    // after the wait, so a chair is worth the better of the two.
    const drafts = reading.free + Math.max(0, at - reading.bench.length) + 1;
    const coming = reading.pace <= 0 || reading.card <= 0
      ? 0
      : reading.card * delayDiscount(drafts / reading.pace, ctx);
    worth += Math.max(held, coming);
  }
  return worth;
}

function chairReading(ctx: ValueContext): ChairReading {
  const known = CHAIR_WORTH_MEMO.get(ctx);
  if (known !== undefined) return known;
  // **Once a sitting** (bot batch BP15, stage 2; BP14's "the chair reading
  // priced once a sitting"). The reading prices every card a hand can deal, and
  // it was read on each context that asked: the book's, the final one and the
  // copies made from them. A sitting now reads it once, on the first context
  // that asks, and every other context of the sitting takes that reading. How
  // play can differ: the cards are priced at that first context's prices (often
  // the prior's, inside the draft plan), so what a Wildcard chair is worth is
  // read at the prior's prices where it was read at the final ones before. Its
  // first reading holds the stand-in on the sitting too, so a card that opens a
  // chair still does not read itself.
  const sitting = ctx.sitting;
  if (sitting !== undefined) {
    const shared = SITTING_CHAIRS.get(sitting);
    // The stand-in while the first reading runs, not kept on this context; the
    // finished reading, kept on it.
    if (shared !== undefined && !shared.done) return shared.reading;
    if (shared !== undefined) {
      CHAIR_WORTH_MEMO.set(ctx, shared.reading);
      return shared.reading;
    }
  }
  const empty: ChairReading = { bench: [], free: 0, card: 0, pace: 0 };
  CHAIR_WORTH_MEMO.set(ctx, empty);
  if (sitting !== undefined) SITTING_CHAIRS.set(sitting, { reading: empty, done: false });
  // Read inside a guard: a price taken while the empty stand-in is in the memo
  // is kept under this guard alone (bot batch BP14, `decisionMemo.ts`).
  return withGuard(() => freshChairReading(ctx, empty));
}

/** `chairReading`'s first reading, taken while the memo holds the empty stand-in. */
function freshChairReading(ctx: ValueContext, empty: ChairReading): ChairReading {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return empty;
  const sc = player.statecraft;
  const bench: number[] = [];
  for (const id of sc.orders) {
    if (!isOrderId(id) || isSlotted(sc, id) || neverSeatedError(sc, id) !== null) continue;
    bench.push(explainCardEffects(id, orderDef(id).effects, ctx, 'walk').total);
  }
  bench.sort((a, b) => b - a);
  let free = 0;
  sc.slots.forEach((slot) => {
    if (slot === null) free += 1;
  });
  const pace = draftsPerTurn(ctx);
  const bags = expectedHandBags(ctx.state, player);
  const card =
    pace <= 0 || bags.length === 0
      ? 0
      : expectedBestOrder(
          bags,
          (id) => (neverSeatedError(sc, id) !== null ? 0 : explainCardEffects(id, orderDef(id).effects, ctx, 'walk').total),
          cardRareWeight(ctx.state, ctx.playerId),
          orderRarityBase(ctx.state, player),
        );
  const reading: ChairReading = { bench, free, card, pace };
  CHAIR_WORTH_MEMO.set(ctx, reading);
  if (ctx.sitting !== undefined) SITTING_CHAIRS.set(ctx.sitting, { reading, done: true });
  return reading;
}

/**
 * The chair reading kept for a sitting (bot batch BP15, `chairReading`): the
 * stand-in while the first reading runs, then the reading. Lookup only.
 */
const SITTING_CHAIRS = new WeakMap<SittingKey, { reading: ChairReading; done: boolean }>();

/**
 * **What more cards in a hand add to the best of it**, as a share of the hand
 * (`offerRider`). The best of `n` cards drawn from one spread of values sits
 * at `n ÷ (n + 1)` of that spread, so a hand of `m` cards is worth
 * `(m ÷ (m + 1)) ÷ (n ÷ (n + 1))` of a hand of `n`. It is the stated
 * approximation: a hand's cards are read as alike, because the cards' own
 * prices are `bot.ts`' to read.
 */
export function widerHandShare(base: number, wider: number): number {
  const n = Math.max(1, base);
  const m = Math.max(n, wider);
  if (m === n) return 0;
  return m / (m + 1) / (n / (n + 1)) - 1;
}

/**
 * **An Order hand as the simulation deals it**: one card from each bag of
 * `expectedHandBags`, the rarity first and then even over its cards
 * (`drawRarityFirst`), with no card dealt twice. `rarePercent` raises the rare
 * points, as The Jinshi does at the deal.
 */
export function orderHand(
  bags: readonly (readonly OrderId[])[],
  rarePercent = 0,
  base?: Record<OrderRarity, number>,
): HandOdds<OrderId> {
  const odds = rarityOdds(rarePercent, base);
  return handFromBags(
    bags.filter((bag) => bag.length > 0),
    (id) => orderDef(id).rarity,
    (rarity) => odds[rarity as OrderRarity],
  );
}

/**
 * **The expected best card of a dealt Order hand** (`handOdds.ts`): exact, with no
 * roll and no sample. Nought for a hand that deals nothing.
 */
export function expectedBestOrder(
  bags: readonly (readonly OrderId[])[],
  score: (id: OrderId) => number,
  rarePercent = 0,
  base?: Record<OrderRarity, number>,
): number {
  return expectedBest(orderHand(bags, rarePercent, base), score);
}

/**
 * **What a rule on the Order hand is worth to this seat** (batch DT10; The Hospitium
 * and The Jinshi): the hands in force over the horizon (`handsInForce`), times what the
 * rule adds to the best card of one hand. `read` answers the second half, in the prices
 * `handCardPrice` gives.
 *
 * Remembered for the sitting. A card's price can ask for this price again: The Golden
 * Bull is priced by the Doctrine offer it grants, and these two Doctrines can be in
 * that offer. So the memo answers nothing while the first reading runs, and the walk
 * ends.
 */
function handRuleWorth(
  key: string,
  ctx: ValueContext,
  read: (player: Player, score: (id: OrderId) => number) => number,
): number {
  // Adding nought turns a -0 into 0, for a seat that buys no hands.
  return handsInForce(ctx) * handReading(key, ctx, read) + 0;
}

/** What a rule adds to one hand, kept for the sitting under the guard above. */
const HAND_RULE_MEMO = new WeakMap<ValueContext, Map<string, number>>();
function handReading(
  key: string,
  ctx: ValueContext,
  read: (player: Player, score: (id: OrderId) => number) => number,
): number {
  let memo = HAND_RULE_MEMO.get(ctx);
  if (memo === undefined) {
    memo = new Map<string, number>();
    HAND_RULE_MEMO.set(ctx, memo);
  }
  const held = memo.get(key);
  if (held !== undefined) return held;
  memo.set(key, 0);
  // Read inside a guard: a price taken while the stand-in nought is in the memo
  // is kept under this guard alone (bot batch BP14, `decisionMemo.ts`).
  const worth = withGuard(() => {
    const player = playerById(ctx.state, ctx.playerId);
    return player === undefined ? 0 : read(player, (id) => handCardPrice(id, ctx));
  });
  memo.set(key, worth);
  return worth;
}

/** A card in a hand, as the pick would price it: its effects and what drafting it hands over. */
function handCardPrice(id: OrderId, ctx: ValueContext): number {
  return explainCardEffects(id, orderDef(id).effects, ctx).total + onDraftWorth(id, ctx);
}

/** The odds of the seat's next Order hand, and the average best of the hand a reroll would deal. */
function nextOrderHand(
  ctx: ValueContext,
  player: Player,
  score: (id: OrderId) => number,
): { spread: BestChance[]; again: number } {
  const rare = cardRareWeight(ctx.state, ctx.playerId);
  const base = orderRarityBase(ctx.state, player);
  return {
    spread: bestOfHand(orderHand(expectedHandBags(ctx.state, player), rare, base), score),
    again: expectedBestOrder(
      expectedHandBags(ctx.state, player, undefined, undefined, undefined, true),
      score,
      rare,
      base,
    ),
  };
}

/**
 * **What a free reroll in the stock is worth**: what it adds to the best card of
 * one later Order hand. A seat that holds the faith for a reroll never values it
 * above that price. The gift that adds a reroll to the stock and the reroll that
 * takes one from it both use this figure.
 */
export function freeRerollWorth(ctx: ValueContext): Appraisal {
  const gain = handReading('freeReroll', ctx, (player, score) => {
    const { spread, again } = nextOrderHand(ctx, player, score);
    return rerollGain(spread, again);
  });
  const player = playerById(ctx.state, ctx.playerId);
  const price = explainRerollCost(ctx.state, ctx.playerId, 'order', 'faith', true).total;
  if (player !== undefined && player.faithPool >= price && hasAbility(ctx.state, ctx.playerId, RELIGION.reroll.ability)) {
    const paid = paymentCost('faith', price, ctx);
    if (paid < gain) return appraise([{ label: `the ${price} faith it saves`, value: paid }]);
  }
  return appraise([{ label: 'what a new hand adds to the best card of a later one', value: gain }]);
}

/**
 * **The first reroll of each hand at no cost** (`rerollOffers`; The Second Reading
 * and one leader): what the right to a new hand adds to the best Order of a hand,
 * for the hands in force over the horizon (`handsInForce`). A seat that can already
 * pay for a reroll gains only the difference. The rule also covers Doctrine and
 * great person hands, which this leaves out, so it reads a little low.
 */
function rerollOffersWorth(ctx: ValueContext): number {
  if (cardActionRule(ctx.state, ctx.playerId, 'noOrderReroll')) return 0;
  return handRuleWorth('rerollOffers', ctx, (player, score) => {
    const { spread, again } = nextOrderHand(ctx, player, score);
    const price = explainRerollCost(ctx.state, ctx.playerId, 'order', 'faith', true).total;
    const paid = hasAbility(ctx.state, ctx.playerId, RELIGION.reroll.ability)
      ? rerollGain(spread, again - paymentCost('faith', price, ctx))
      : 0;
    return rerollGain(spread, again) - paid;
  });
}

/**
 * **The Hospitium** (`thirdCardForeign`, batch DT10): the best card of the next hand
 * with the third card foreign, less the best card with the ordinary third card. Both
 * readings use the same rare weight. A seat whose own third card is better
 * than a stranger's prints a negative worth, because the Doctrine really does take
 * that card away. A rainbow seat has nothing foreign, so it reads nothing.
 */
function hospitiumWorth(ctx: ValueContext): number {
  return handRuleWorth('hospitium', ctx, (player, score) => {
    if (isRainbowSeat(player)) return 0;
    const rare = cardRareWeight(ctx.state, ctx.playerId);
    const base = orderRarityBase(ctx.state, player);
    const wider = expectedBestOrder(expectedHandBags(ctx.state, player, true), score, rare, base);
    const plain = expectedBestOrder(expectedHandBags(ctx.state, player, false), score, rare, base);
    return wider - plain;
  });
}

/**
 * **The Jinshi** (`rareWeight`, batch DT10): the best card of the next hand with this
 * row's rise on the rare rung, less the best card without it. A row the seat already
 * holds is taken out of the second reading, so the price does not change on the turn
 * the seat takes it. Officials by Merit is priced the same way, by the `points` its
 * row adds to each rarity.
 */
function jinshiWorth(effect: Extract<CardEffect, { kind: 'rule' }>, ctx: ValueContext): number {
  const percent = effect.percent ?? 0;
  const points = effect.points ?? { common: 0, uncommon: 0, rare: 0 };
  const key = `rare:${percent}:${points.common}:${points.uncommon}:${points.rare}`;
  return handRuleWorth(key, ctx, (player, score) => {
    const live = effectsOfKind(ctx.state, ctx.playerId, 'rule').some((row) => row.effect === effect);
    const others = cardRareWeight(ctx.state, ctx.playerId) - (live ? percent : 0);
    const held = cardRarityPoints(ctx.state, ctx.playerId);
    const without = {
      common: held.common - (live ? points.common : 0),
      uncommon: held.uncommon - (live ? points.uncommon : 0),
      rare: held.rare - (live ? points.rare : 0),
    };
    const withRow = {
      common: without.common + points.common,
      uncommon: without.uncommon + points.uncommon,
      rare: without.rare + points.rare,
    };
    const bags = expectedHandBags(ctx.state, player);
    return (
      expectedBestOrder(bags, score, others + percent, orderRarityBase(ctx.state, player, withRow)) -
      expectedBestOrder(bags, score, others, orderRarityBase(ctx.state, player, without))
    );
  });
}

/**
 * **Scutage** (`collectionPays`, batch DT11): what the Orders the seat holds and has
 * not seated would pay, at the row's share. It reads the rows the walk would push,
 * so a share or a rider prices nothing here. The chair the Doctrine closes is its
 * own row, priced by the `slotRider` arm. A seat with an empty bench reads nothing.
 */
function scutageWorth(effect: Extract<CardEffect, { kind: 'rule' }>, ctx: ValueContext): number {
  const sc = statecraftOf(ctx.state, ctx.playerId);
  const share = (effect.percent ?? 0) / 100;
  if (sc === undefined || share <= 0) return 0;
  let worth = 0;
  let bench = 0;
  for (const id of sc.orders) {
    if (!isOrderId(id) || isSlotted(sc, id)) continue;
    worth += orderOffItsChair(id, share, ctx);
    bench += 1;
  }
  // The bench grows with every hand the seat takes once its chairs are full. The
  // cards to come are half of the hands it takes by the horizon, less the ones its
  // empty chairs seat, each at the mean of the cards on the bench now.
  if (ctx.today === true || bench === 0) return worth;
  const hands = (draftsPerTurn(ctx) * planTurns(ctx)) / 2;
  const more = Math.max(0, hands - sc.slots.filter((slot) => slot === null).length);
  return worth * (1 + more / bench);
}

/** One Order's yields at this share, as the walk pays them off its chair. */
function orderOffItsChair(id: OrderId, share: number, ctx: ValueContext): number {
  if (isCharter(id)) return 0;
  const rows = offTheChairRows(orderDef(id).effects, share);
  return rows.length === 0 ? 0 : scoreEffects(rows, ctx, id);
}

/**
 * **What this Order already pays with no chair**, under the seat's live Scutage, and
 * nought without it (batch DT11). A chair adds only the rest, so the seat logic takes
 * this off the card's worth, on both sides of a swap.
 */
export function orderPaysOffItsChair(id: OrderId, ctx: ValueContext): number {
  const share = cardCollectionShare(ctx.state, ctx.playerId);
  return share <= 0 ? 0 : orderOffItsChair(id, share, ctx);
}

/**
 * **More cards in an Order hand** (`offerRider` with `offer: 'order'`;
 * Officials by Merit, and The Hall of Wonders' counted cards, Magisterial
 * batch MG6): the hands in force over the horizon (`handsInForce`), times what a
 * hand is worth (`handWorth`), times what the extra cards add to it
 * (`widerHandShare`). The hand's size is the simulation's (`explainOfferSize`)
 * without this rider, and the cap of the table (`rules.offers.max`) holds. A
 * counted rider adds `extra` for each `per` of its count today, at most `max`
 * times, as the deal reads it. A rider on any other hand keeps the stand-in.
 */
function offerRiderWorth(effect: Extract<CardEffect, { kind: 'offerRider' }>, ctx: ValueContext): number {
  if (effect.rerollsOnly) {
    const before = offerSize(ctx.state, ctx.playerId, 'order');
    const wider = Math.min(RULES.offers.max, before + (effect.extra ?? 1));
    return occasionRate('draftRerolled', ctx) * handWorth(ctx) * widerHandShare(before, wider);
  }
  if (effect.rule === 'additionalCharter') {
    return handRuleWorth('additionalCharter', ctx, (player, score) => {
      const plain = expectedHandBags(ctx.state, player, undefined, false);
      const wider = expectedHandBags(ctx.state, player, undefined, true);
      if (wider.length === plain.length) return 0;
      const rare = cardRareWeight(ctx.state, player.id);
      const base = orderRarityBase(ctx.state, player);
      return expectedBestOrder(wider, score, rare, base) - expectedBestOrder(plain, score, rare, base);
    });
  }
  if (effect.rule === 'additionalCommission') {
    return handRuleWorth('additionalCommission', ctx, (player, score) => {
      const plain = expectedHandBags(ctx.state, player, undefined, undefined, false);
      const wider = expectedHandBags(ctx.state, player, undefined, undefined, true);
      if (wider.length === plain.length) return 0;
      const rare = cardRareWeight(ctx.state, player.id);
      const base = orderRarityBase(ctx.state, player);
      return expectedBestOrder(wider, score, rare, base) - expectedBestOrder(plain, score, rare, base);
    });
  }
  if (effect.rule === 'doubleScoutDiscovery') {
    const scout = ctx.state.units.some(unit => unit.ownerId === ctx.playerId && unitMatches(unit.type, { explores: true }));
    return scout ? occasionRate('discovery', ctx) * ctx.ai.score.unknownEffect : 0;
  }
  if (effect.offer !== 'order' || effect.family !== undefined) {
    return ctx.ai.score.unknownEffect * ctx.ai.score.nominalCount;
  }
  const per = effect.per === undefined || effect.per <= 0 ? 1 : effect.per;
  const times =
    effect.count === undefined
      ? 1
      : Math.min(
          effect.max === undefined ? Number.POSITIVE_INFINITY : Math.max(0, effect.max),
          Math.floor(countProbe(ctx, effect.count) / per),
        );
  const extra = (effect.extra ?? 1) * times;
  if (extra <= 0) return 0;
  const live = effectsOfKind(ctx.state, ctx.playerId, 'offerRider').some((row) => row.effect === effect);
  const max = Math.max(1, Math.floor(RULES.offers.max));
  const raw = Math.max(HAND_POSITIONS, offerSize(ctx.state, ctx.playerId, 'order')) - (live ? extra : 0);
  const base = Math.min(max, Math.max(1, raw));
  const wider = Math.min(max, base + extra);
  return handsInForce(ctx) * handWorth(ctx) * widerHandShare(base, wider);
}

/**
 * **The Open Door** (`rulePercent` on `draftCost`, Magisterial batch MG5): the
 * culture each hand no longer costs. Every point of culture the seat makes goes
 * toward its next hand, so a cut of a share of the price is that share of the
 * culture it makes a turn, at culture's price.
 */
function draftDiscountWorth(share: number, ctx: ValueContext): number {
  const income = Math.max(0, ratesOf(ctx).culturePerTurn ?? 0);
  return -Math.max(-1, share) * income * voiceWeight(ctx, 'culture');
}

/**
 * **What the culture a hand cost tells a rider** (`handPrice`, Magisterial
 * batch MG5: The Accessions Register): the price of the
 * seat's next hand (`draftCostFor`), the hand the moment will most often name.
 * A free hand has no price, and the moment's rate counts only the hands
 * the seat pays for.
 */
function handPriceForecast(ctx: ValueContext): number {
  const player = playerById(ctx.state, ctx.playerId);
  return player === undefined ? 0 : draftCostFor(ctx.state, player);
}

/**
 * **Great people this seat gains a turn**: the renown it earns a turn over the
 * price of its next great person (`renownPerTurn`, `renownThreshold`), the
 * pace The Royal Readers reads. Remembered for the sitting.
 */
const PERSON_RATE_MEMO = new WeakMap<ValueContext, number>();
export function personRate(ctx: ValueContext): number {
  return onContext(PERSON_RATE_MEMO, ctx, () => {
    const player = playerById(ctx.state, ctx.playerId);
    const rate =
      player === undefined
        ? 0
        : Math.max(0, renownPerTurn(ctx.state, ctx.playerId)) / Math.max(1, renownThreshold(ctx.state, player));
    return rate;
  });
}

/**
 * **A great person spent** (`greatPersonSpent`, Magisterial batch MG8): this
 * bot spends every person it calls, by an act or a work, so the pace is the
 * pace it gains them (`personRate`), and each person standing on the board now
 * is one more moment over the horizon.
 */
function greatPersonSpentRate(ctx: ValueContext): number {
  const horizon = planTurns(ctx);
  let standing = 0;
  for (const unit of ctx.state.units) {
    if (unit.ownerId === ctx.playerId && unit.person !== undefined) standing += 1;
  }
  return personRate(ctx) + standing / horizon;
}

/** The cards' own tile test for a great-person work. */
const GREAT_WORK: TileCondition = { test: 'greatWork' };

/**
 * **Does this hex carry a great-person work?** Asked of the cards' own tile
 * test (`tileConditionHolds` with `greatWork`), with this seat's ground facts
 * handed in as every other caller here hands them (read once a sitting), so
 * the bot reads works where the cards read them and never restates the
 * marker.
 */
const GROUND_MEMO = new WeakMap<ValueContext, GroundFacts>();
function holdsWork(ctx: ValueContext, tile: Tile | undefined): boolean {
  if (tile === undefined) return false;
  const ground = onContext(GROUND_MEMO, ctx, () => groundFactsFor(ctx.state, ctx.playerId));
  return tileConditionHolds(tile, GREAT_WORK, undefined, undefined, ctx.state.turn, ground);
}

/** The hexes this seat owns that carry a great-person work, in tile order. */
function worksInBorders(ctx: ValueContext): Tile[] {
  const owner = tileOwnerField(ctx.state);
  const tiles = ctx.state.map.tiles;
  const works: Tile[] = [];
  for (let index = 0; index < tiles.length; index++) {
    if (owner.at(index) !== ctx.playerId) continue;
    if (holdsWork(ctx, tiles[index])) works.push(tiles[index]!);
  }
  return works;
}

/**
 * **The share of this seat's great people it spends on a work** rather than
 * an act: its works standing over the people it has called. A seat that has
 * called nobody reads one half, because a person either acts or works.
 */
function workLaidShare(ctx: ValueContext): number {
  const player = playerById(ctx.state, ctx.playerId);
  const called = Math.max(0, player?.greatPeopleRecruited ?? 0);
  if (called <= 0) return 1 / 2;
  return Math.min(1, worksInBorders(ctx).length / called);
}

/**
 * **What one hex is worth to this seat a turn**: its own yield as this seat
 * sees it (`foldTile` with the seat's own context, read once a sitting), at
 * this seat's prices.
 */
const SIGHT_MEMO = new WeakMap<ValueContext, ReturnType<typeof yieldContextFor>>();
function hexYieldWorth(ctx: ValueContext, tile: Tile): number {
  const sight = onContext(SIGHT_MEMO, ctx, () => yieldContextFor(ctx.state, ctx.playerId));
  return valueOfYields(bagOfTileYield(foldTile(tile, sight)), ctx);
}

/**
 * **What a hex a card claims is worth a turn**: the hex's own yield
 * (`hexYieldWorth`) at `score.magisterial.claimedHexShare`, the share of a
 * town's land it works. The land is held for the rest of the game, so it is
 * priced as a rate, as a lasting mark is (`windfallGrantWorth`).
 */
export function claimedHexWorth(ctx: ValueContext, tile: Tile): number {
  return hexYieldWorth(ctx, tile) * Math.max(0, ctx.ai.score.magisterial.claimedHexShare);
}

/**
 * **The Landmark Bounds' claim** (`claimBeside`, Magisterial batch MG9): what
 * one firing claims. A work is laid on a hex this seat owns, so the reading is
 * the hexes it owns that hold no town: the mean worth of the unowned hexes
 * beside each of them (`claimedHexWorth`). Remembered for the sitting.
 */
const CLAIM_BESIDE_MEMO = new WeakMap<ValueContext, number>();
function claimBesideWorth(ctx: ValueContext): number {
  return onContext(CLAIM_BESIDE_MEMO, ctx, () => {
    const owner = tileOwnerField(ctx.state);
    const map = ctx.state.map;
    const centres = new Set<number>();
    for (const city of ctx.state.cities) centres.add(tileIndex(map, city.col, city.row));
    const known = new Map<number, number>();
    let sites = 0;
    let worth = 0;
    for (let index = 0; index < map.tiles.length; index++) {
      if (owner.at(index) !== ctx.playerId || centres.has(index)) continue;
      sites += 1;
      for (const next of tileNeighbors(map, map.tiles[index]!)) {
        const at = tileIndex(map, next.col, next.row);
        if (owner.at(at) !== null) continue;
        let hex = known.get(at);
        if (hex === undefined) {
          hex = claimedHexWorth(ctx, next);
          known.set(at, hex);
        }
        worth += hex;
      }
    }
    const mean = sites === 0 ? 0 : worth / sites;
    return mean;
  });
}

/**
 * **Commission: The Paradise Garden's land** (`claimWithin`, Magisterial batch
 * MG15): the unowned hexes within the radius of the work the goal names
 * (`gardenWorkFor`), or of the seat's first work while none meets the goal
 * yet, or of its capital while it has no work at all. Each at
 * `claimedHexWorth`. The land is held for the rest of the game, so the sum is
 * a rate, as a free building in a reward is.
 */
function claimWithinWorth(
  radius: number,
  goals: readonly CommissionGoal[],
  ctx: ValueContext,
): { worth: number; hexes: number } {
  let need = 0;
  for (const goal of goals) {
    if (goal.kind === 'reached' && goal.figure === 'worksBesideWork') need = Math.max(need, goal.count);
  }
  const capital = capitalCityOf(ctx.state, ctx.playerId);
  const centre =
    gardenWorkFor(ctx.state, ctx.playerId, need) ??
    gardenWorkFor(ctx.state, ctx.playerId, 0) ??
    (capital === null || capital === undefined ? undefined : getTileAt(ctx.state.map, capital.col, capital.row));
  if (centre === undefined || centre === null) return { worth: 0, hexes: 0 };
  const owner = tileOwnerField(ctx.state);
  let worth = 0;
  let hexes = 0;
  for (const tile of mapRange(ctx.state.map, tileHex(centre), Math.max(0, Math.floor(radius)))) {
    if (owner.at(tileIndex(ctx.state.map, tile.col, tile.row)) !== null) continue;
    hexes += 1;
    worth += claimedHexWorth(ctx, tile);
  }
  return { worth, hexes };
}

/**
 * **The Pull of the Masters** (`worksPullRivalHexes`, Magisterial batch MG16):
 * the rival hexes the sweep would take, read as the sweep reads them
 * (`pullRivalHexesToWorks`, `cities.ts`): beside one of this seat's works,
 * owned by another empire, no town centre, no great-person work on it, not
 * worked by its town, and within `cities.claimRadius` of one of this seat's
 * towns. Each work takes one a turn, so the board's stock is taken within a
 * few turns and is priced as land held (`claimedHexWorth`).
 */
function pullWorth(ctx: ValueContext): number {
  const map = ctx.state.map;
  const owner = tileOwnerField(ctx.state);
  const centres = new Set<number>();
  const worked = new Set<number>();
  for (const city of ctx.state.cities) {
    centres.add(tileIndex(map, city.col, city.row));
    for (const cell of city.workedTiles) worked.add(tileIndex(map, cell.col, cell.row));
  }
  const towns = citiesOf(ctx.state, ctx.playerId).map((city) => tileHex(getTileAt(map, city.col, city.row)!));
  const reach = Math.max(0, RULES.cities.claimRadius);
  const taken: number[] = [];
  let worth = 0;
  for (const work of worksInBorders(ctx)) {
    for (const next of tileNeighbors(map, work)) {
      const at = tileIndex(map, next.col, next.row);
      const held = owner.at(at);
      if (held === null || held === ctx.playerId) continue;
      if (centres.has(at) || worked.has(at) || taken.includes(at)) continue;
      if (holdsWork(ctx, next)) continue;
      const hex = tileHex(next);
      if (!towns.some((town) => wrappedDistance(map, town, hex) <= reach)) continue;
      taken.push(at);
      worth += claimedHexWorth(ctx, next);
    }
  }
  return worth;
}

/**
 * **The share of this seat's fights fought on a great-person work** (The
 * Custodians' `standingOnWork`, Magisterial batch MG9): the larger of two
 * readings, the share of its fighting units standing on a work now, and the
 * share of its land that is a work (a fight in its borders falls on a work
 * that often).
 */
function workStandingShare(ctx: ValueContext): number {
  const map = ctx.state.map;
  let army = 0;
  let onWorks = 0;
  for (const unit of ctx.state.units) {
    if (unit.ownerId !== ctx.playerId || !isCombatant(unitDef(unit.type))) continue;
    army += 1;
    if (holdsWork(ctx, getTileAt(map, unit.col, unit.row))) onWorks += 1;
  }
  const owner = tileOwnerField(ctx.state);
  let owned = 0;
  for (let index = 0; index < map.tiles.length; index++) if (owner.at(index) === ctx.playerId) owned += 1;
  const land = owned === 0 ? 0 : worksInBorders(ctx).length / owned;
  return Math.max(army === 0 ? 0 : onWorks / army, land);
}

/** The row that closes the game, the Magnum Opus. */
const OPUS_ID: BuildingId | undefined = BUILDING_IDS.find((id) => buildingDef(id).endsTheGame === true);

/**
 * **How much of the horizon this seat raises the Magnum Opus** (The Last
 * Commission's `whileRaisingOpus`, The Bulwark of Marvels' `raisingOpus`
 * scope): all of it while one of its towns raises the Opus now
 * (`opusCityOf`), `score.magisterial.workFundingShare` while some town may begin it
 * (`buildError`), and none while no town may.
 */
function opusRaisingShare(ctx: ValueContext): number {
  if (opusCityOf(ctx.state, ctx.playerId) !== null) return 1;
  if (OPUS_ID === undefined) return 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    if (buildError(ctx.state, ctx.playerId, 'building', OPUS_ID, city) === null) {
      return Math.max(0, Math.min(1, ctx.ai.score.magisterial.workFundingShare));
    }
  }
  return 0;
}

/**
 * **The Opera del Duomo**: the extra hammers this seat's gold would buy for the
 * Magnum Opus over a turn. The gold it makes buys `goldPerHammer` hammers at the
 * plain rate, and `share` more of them under the card. This reads all the gold as
 * poured, which is the upper reading, and only for the part of the horizon the seat
 * raises the Opus (`opusRaisingShare`). A row naming anything else stands at
 * `score.unknownEffect`, because no live row does and a figure would be invented.
 */
function goldContributionWorth(
  effect: Extract<CardEffect, { kind: 'rulePercent' }>,
  share: number,
  ctx: ValueContext,
): number {
  if (effect.building === undefined || effect.building !== OPUS_ID) return ctx.ai.score.unknownEffect;
  const raising = opusRaisingShare(ctx);
  if (raising <= 0) return 0;
  const gold = Math.max(0, ratesOf(ctx).goldPerTurn ?? 0);
  const hammers = (gold / Math.max(1, RULES.production.goldPerHammer)) * Math.max(-1, share);
  return voiceWeight(ctx, 'production') * hammers * raising;
}

/** What a town makes a turn, toward nothing (`townProduction`'s reading). */
function townHammers(ctx: ValueContext, city: City): number {
  return Math.max(0, foldCity(ctx.state, city, [], null, readCity(ctx.state, city)).production);
}

/**
 * **The production this seat puts into wonders and the Opus a turn**
 * (`wonderProduction`, Commission: The Wonder of the Age; The Envious Eye):
 * each town whose front row is a world wonder or the Magnum Opus
 * (`isRaisingWonderOrOpus`) adds what it makes, and every other town adds
 * `score.magisterial.wonderFrontShare` of it.
 */
function wonderHammerRate(ctx: ValueContext): number {
  const share = Math.max(0, ctx.ai.score.magisterial.wonderFrontShare);
  let rate = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    const made = townHammers(ctx, city);
    rate += isRaisingWonderOrOpus(city) ? made : made * share;
  }
  return rate;
}

/**
 * **The Envious Eye** (`wonderHammersMoveOn`, Magisterial batch MG9): when a
 * rival finishes a wonder first, the hammers banked toward it move on rather
 * than come back as gold. Each hammer is then worth what a hammer is worth
 * less the gold the refund paid (`wonderRefundGoldPerHammer`). The hammers at
 * risk are the ones banked toward world wonders now, at any place in a queue
 * (`bankedTowardItem`), and those the seat puts in over the horizon
 * (`wonderHammerRate`), at `score.magisterial.lostRaceShare`, the share a
 * rival's race takes. The stock is a lump and the flow a rate.
 */
function enviousEyeWorth(ctx: ValueContext): number {
  const share = Math.max(0, ctx.ai.score.magisterial.lostRaceShare);
  if (share === 0) return 0;
  const refund = Math.max(0, RULES.production.wonderRefundGoldPerHammer);
  const gain = voiceWeight(ctx, 'production') - refund * voiceWeight(ctx, 'gold');
  if (gain <= 0) return 0;
  let banked = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    for (const row of city.queue) {
      if (row.kind !== 'building' || !isWonder(row.id)) continue;
      banked += Math.max(0, bankedTowardItem(city, row));
    }
  }
  const lump = explainLump({ production: banked * share, gold: -banked * share * refund }, ctx).total;
  return lump + wonderHammerRate(ctx) * share * gain;
}

/**
 * **What a world wonder is worth to this seat a turn**: its flats and what it
 * gives beyond a yield (`explainBuildingRow`), the cheap row reading the faith
 * shelf uses (`readFaithShelf`).
 */
function wonderRowWorth(id: BuildingId, ctx: ValueContext): number {
  const def = buildingDef(id);
  const bag: YieldBag = {};
  for (const voice of VOICES) bag[voice] = def[voice] ?? 0;
  return valueOfYields(bag, ctx) + explainBuildingRow(id, ctx).total;
}

/**
 * **Magnificence** (`cultureBuysWonders`, Magisterial batch MG11): culture may
 * buy the world wonder at the front of a town's queue, one culture for each
 * hammer it still needs (`production.culturePerHammer`). For each town raising
 * one now, the purchase is worth the wonder landing now rather than when the
 * town finishes it (`delayDiscount` at the two waits), less the culture it
 * costs, at culture's price, as a lump. That price is what the culture would
 * buy as a hand, so a purchase that buys less than the hand counts nothing.
 * The purchase riders are left out.
 */
function magnificenceWorth(ctx: ValueContext): number {
  const rate = Math.max(0, RULES.production.culturePerHammer);
  let worth = 0;
  for (const city of citiesOf(ctx.state, ctx.playerId)) {
    const front = city.queue[0];
    if (front === undefined || front.kind !== 'building' || !isWonder(front.id)) continue;
    const needed = Math.max(
      0,
      buildingProductionCost(front.id, ctx.state, ctx.playerId) - bankedTowardItem(city, front),
    );
    if (needed <= 0) continue;
    const wait = Math.ceil(needed / Math.max(1, townHammers(ctx, city)));
    const sooner = delayDiscount(0, ctx) - delayDiscount(wait, ctx);
    const gain = wonderRowWorth(front.id, ctx) * sooner;
    const price = explainLump({ culture: Math.ceil(needed * rate) }, ctx).total;
    worth += Math.max(0, gain - price);
  }
  return worth;
}

/** Card kinds a second reading of a legacy adds nothing to: a rule is yes or no. */
const YES_OR_NO_KINDS: readonly CardEffect['kind'][] = [
  'rule',
  'metaRule',
  'unlocksBuilding',
  'unlocksUnit',
];

/** A legacy's lines that pay again when read again. */
function legacyAgain(id: string, ctx: ValueContext, read: LinesReading = walkLines): number {
  if (!isGreatPersonId(id)) return 0;
  const lines = greatPersonDef(id).legacy.filter((effect) => !YES_OR_NO_KINDS.includes(effect.kind));
  return lines.length === 0 ? 0 : read(lines, ctx);
}

/** The mean of `legacyAgain` over the names the roster deals. Remembered for the sitting. */
const ROSTER_LEGACY_MEMO = new WeakMap<ValueContext, number>();
function meanRosterLegacy(ctx: ValueContext): number {
  return onContext(ROSTER_LEGACY_MEMO, ctx, () => {
    let sum = 0;
    for (const id of LIVE_GREAT_PERSON_IDS) sum += legacyAgain(id, ctx);
    const mean = LIVE_GREAT_PERSON_IDS.length === 0 ? 0 : sum / LIVE_GREAT_PERSON_IDS.length;
    return mean;
  });
}

/**
 * **The Immortals** (`legaciesCountTwice`, Magisterial batch MG8): each live
 * legacy is read `value` times. So each legacy the seat holds and has not
 * lost pays its lines `value − 1` more times, less its yes-or-no rules, which
 * gain nothing (`YES_OR_NO_KINDS`). The people the seat will spend over the
 * horizon (`personRate`) add theirs too, at the roster's mean legacy, from
 * the middle of the horizon on average.
 */
function immortalsWorth(value: number, ctx: ValueContext, read: LinesReading = walkLines): number {
  const extra = Math.max(0, Math.floor(value) - 1);
  if (extra === 0) return 0;
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return 0;
  let held = 0;
  for (const legacy of player.legacies) {
    if (legacy.revoked === true) continue;
    held += legacyAgain(legacy.id, ctx, read);
  }
  const horizon = planTurns(ctx);
  const later = (personRate(ctx) * horizon * meanRosterLegacy(ctx)) / 2;
  return extra * (held + later);
}

/**
 * **What one seated Order pays when its chair reads it again** (batch DT9, The
 * Arthashastra). The same kinds the walk leaves out (`CHAIR_READS_ONCE`, the
 * evaluator's own list), plus the yes-or-no rules, which gain nothing, and an
 * amplifier, which the older `slotPosition` arm also leaves out so an engine
 * pointed at an engine cannot recur.
 */
export function orderReadAgain(id: OrderId, ctx: ValueContext): number {
  const lines = orderDef(id).effects.filter(
    (effect) =>
      !YES_OR_NO_KINDS.includes(effect.kind) &&
      !CHAIR_READS_ONCE.includes(effect.kind) &&
      effect.kind !== 'cardYieldAmplifier',
  );
  return lines.length === 0 ? 0 : scoreEffects(lines, ctx, id);
}

/**
 * **What a card-type amplifier is worth** (batch G1, the tier-26 governments):
 * its share of what this seat's seated cards of the type are worth, over the
 * kinds the rise reaches (`CARD_TYPE_RAISED_KINDS`, the evaluator's own list).
 * The Personal Union selects seated Orders by membership in two decks.
 *
 * Three stated readings. The rise of a small figure is at least one, and this
 * reads the plain share, so a small card is under-read. A clause inside a
 * condition is not read. A government not yet adopted is priced over the
 * council the seat has now, which an adoption re-seats with as many cards as
 * possible kept in place.
 */
function cardTypeAmplifierWorth(
  effect: Extract<CardEffect, { kind: 'cardTypeAmplifier' }>,
  ctx: ValueContext,
): number {
  if (!(effect.percent > 0)) return 0;
  const sc = statecraftOf(ctx.state, ctx.playerId);
  if (sc === undefined) return 0;
  const layout = slotTypesOf(sc);
  const live = effect.shared === true ? liveEffects(ctx.state, ctx.playerId) : undefined;
  let worth = 0;
  sc.slots.forEach((slot, index) => {
    if (slot === null || !isOrderId(slot.card)) return;
    if (!cardTypeAmplifierMatches(effect, slot.card, layout[index] ?? 'wildcard')) return;
    const effects = live === undefined
      ? orderDef(slot.card).effects
      : live.filter(({ card }) => card === slot.card).map((entry) => entry.effect);
    const lines = effects.filter((held) => CARD_TYPE_RAISED_KINDS.includes(held.kind));
    if (lines.length > 0) worth += scoreEffects(lines, ctx, slot.card);
  });
  return (effect.percent / 100) * worth;
}

/**
 * The Arthashastra's chair: the best second reading among the Orders the seat
 * holds, seated or not. Nothing for a seat holding no Order worth reading again.
 */
function countedChairWorth(factor: number, ctx: ValueContext): number {
  const extra = Math.max(0, Math.floor(factor) - 1);
  const sc = statecraftOf(ctx.state, ctx.playerId);
  if (extra === 0 || sc === undefined) return 0;
  let best = 0;
  for (const id of sc.orders) {
    if (isOrderId(id)) best = Math.max(best, orderReadAgain(id, ctx));
  }
  return extra * best;
}

/**
 * **The Serapeum** (`godsCountTwice`, batch DT9): each god the seat holds, read
 * `value − 1` more times, less its yes-or-no rules and the offers the walk reads
 * once (`GOD_READS_ONCE`, the evaluator's own list). A god not yet held is not
 * priced, so a seat with no god reads nothing.
 */
function godsAgainWorth(value: number, ctx: ValueContext, read: LinesReading = walkLines): number {
  const extra = Math.max(0, Math.floor(value) - 1);
  const player = playerById(ctx.state, ctx.playerId);
  if (extra === 0 || player === undefined) return 0;
  let again = 0;
  for (const id of player.pantheon.beliefs) {
    if (!isBeliefId(id)) continue;
    const lines = beliefDef(id).effects.filter(
      (effect) =>
        !YES_OR_NO_KINDS.includes(effect.kind) && !GOD_READS_ONCE.includes(effect.kind),
    );
    if (lines.length > 0) again += read(lines, ctx);
  }
  return extra * again;
}

/**
 * **The Holy See** (`beliefYieldsCountTwice`): the yields of every belief the
 * seat has now, read `value − 1` more times. The simulation's own lists say
 * which beliefs and which clauses (`ownBeliefsOf`, `yieldClausesOf`).
 */
function beliefsAgainWorth(value: number, ctx: ValueContext, read: LinesReading = walkLines): number {
  const extra = Math.max(0, Math.floor(value) - 1);
  if (extra === 0) return 0;
  let again = 0;
  for (const id of ownBeliefsOf(ctx.state, ctx.playerId)) {
    const lines = yieldClausesOf(beliefDef(id).effects);
    if (lines.length > 0) again += read(lines, ctx);
  }
  return extra * again;
}

/**
 * **The Union of Lublin** (`governmentsOfTier`, batch DT9): the other governments
 * of the seat's tier, read as cards of their own. Yes-or-no rules count here,
 * unlike a second reading, because the seat does not already have them. No chairs,
 * as the walk reads none (`GOVERNMENT_READ_NOT_AT_ALL`, the evaluator's own list).
 */
function otherGovernmentsWorth(ctx: ValueContext, read: LinesReading = walkLines): number {
  const sc = statecraftOf(ctx.state, ctx.playerId);
  if (sc === undefined) return 0;
  let worth = 0;
  for (const id of governmentsAtTier(governmentDef(sc.government).tier)) {
    if (id === sc.government) continue;
    const lines = governmentDef(id).effects.filter((effect) => !GOVERNMENT_READ_NOT_AT_ALL.includes(effect.kind));
    if (lines.length > 0) worth += read(lines, ctx);
  }
  return worth;
}

/**
 * **What a project a great person's act holds is worth**, summed over the
 * towns it holds it in (section 6 of `docs/plans/city-projects-2026-12-20.md`):
 * its burst in each town and its ten-turn effect for each town's size. The
 * project is the family's own (`actProjectOf`), at the owner's
 * cost by age. No renown, as the act gives none. Leonardo's amplifier is left
 * out, as everywhere in `explainActFor`.
 */
function explainHeldProject(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  family: Family,
  towns: readonly City[],
): Appraisal {
  const project = actProjectOf(family);
  if (project === null || towns.length === 0) return appraise([]);
  const name = projectDef(project).name;
  const terms: ValueTerm[] = [];
  const burst = projectBurstHere(state, player.id, project, projectCost(state, player.id, project));
  if (burst !== null && burst.amount !== 0) {
    const total = burst.amount * towns.length;
    terms.push(
      nest(
        `${burst.amount} ${burst.yield} in each of ${towns.length} town${towns.length === 1 ? '' : 's'}`,
        explainLump({ [burst.yield]: total }, ctx),
      ),
    );
  }
  for (const town of towns) {
    const effect = explainProjectEffect(project, ctx, town.population);
    if (effect.terms.length > 0) terms.push(nest(`${name} in a town of ${town.population}`, effect));
  }
  return appraise(terms);
}

/**
 * **What one great person's act is worth to this seat**, per turn — the
 * act `greatPersonActAt` would pay (moved here from `bot.ts` in Magisterial
 * batch MG17, so the card that adds an act and the arm that takes one read
 * one figure).
 *
 * Every figure is `greatPersonActAt`'s own: the same `RULES.greatPeople`
 * rows, the same era multiplier, the same `agedActFactor`, minus the one term
 * it cannot ask for (Leonardo's amplifier, a card read hypothetically).
 *
 * The scholar, the artist and the merchant hold a city project in every town,
 * and the engineer holds one in its town beside its hammers
 * (`explainHeldProject`). A general's aura is a per-turn effect that runs out,
 * so it is priced as its per-turn worth times its share of `score.lumpTurns`,
 * the same exchange rate a lump goes through, applied from the other end.
 *
 * `here` is where the piece stands or would stand, and it matters for one
 * family: a general's aura is worth what the column standing around it is
 * worth. `null`, an empire with no town, prices the two town-bound acts at
 * nothing, which is what `greatPersonActError` would refuse them for.
 */
export function explainActFor(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  family: Family | null,
  here: { col: number; row: number } | null,
): Appraisal | null {
  if (family === null) return null;
  const people = RULES.greatPeople;
  const era = highestAge(player.techsResearched);
  const aged = agedActFactor(player);
  const lumpTurns = incomeTurns(ctx);

  switch (family) {
    case 'scholar':
    case 'artist':
    case 'merchant': {
      // The act holds its project in every town (section 6 of the city
      // projects plan). The scholar's gate refuses an act with nothing under
      // study, so the bot does not price one.
      if (family === 'scholar' && player.researching === null) return null;
      const towns = citiesOf(state, player.id);
      if (towns.length === 0) return null;
      return explainHeldProject(state, player, ctx, family, towns);
    }
    case 'engineer': {
      if (here === null) return null;
      const hammers = Math.floor(people.engineerHammers * era * aged);
      // The town whose ground the piece stands on, or the capital: the act's
      // own town is the nearest owned one (`actCityFor`), and this is the cheap
      // reading of it. The engineer also holds The Harvest Feast there.
      const owner = tileOwnerCityId(state, here.col, here.row);
      const town = (owner === null ? null : cityById(state, owner)) ?? capitalCityOf(state, player.id);
      const terms: ValueTerm[] = [nest(`${hammers} hammers into a basket`, explainLump({ production: hammers }, ctx))];
      if (town) {
        const held = explainHeldProject(state, player, ctx, family, [town]);
        if (held.terms.length > 0) terms.push(nest('and the project it holds there', held));
      }
      return appraise(terms);
    }
    case 'general': {
      const blessed = here === null ? 0 : friendlyPiecesAround(state, player.id, here, people.generalRadius);
      const aura = (people.generalCombat * ctx.ai.weights.military * blessed * people.generalTurns) / lumpTurns;
      return appraise([
        {
          label:
            `${people.generalCombat} strength on ${blessed} piece${blessed === 1 ? '' : 's'} ` +
            `for ${people.generalTurns} turns`,
          value: aura,
        },
      ]);
    }
    default: {
      // No `never` check: a sixth family is a design decision in `src/sim/`,
      // and a bot that failed to compile over one would be the wrong module
      // refusing.
      return null;
    }
  }
}

/** How many of this empire's pieces stand within a radius of a hex. */
function friendlyPiecesAround(
  state: GameState,
  playerId: number,
  at: { col: number; row: number },
  radius: number,
): number {
  const from = getTileAt(state.map, at.col, at.row);
  if (!from) return 0;
  const here = tileHex(from);
  let count = 0;
  for (const other of state.units) {
    if (other.ownerId !== playerId) continue;
    const on = getTileAt(state.map, other.col, other.row);
    if (!on) continue;
    if (wrappedDistance(state.map, here, tileHex(on)) <= radius) count += 1;
  }
  return count;
}

/**
 * **Does a card of this seat let its great people act and then still lay their
 * work?** (`actThenWork`, Magisterial batch MG13.) The bot's one reading of the
 * rule, for the great-person arm (`greatPersonCommand`, `bot.ts`), which acts
 * first while it holds. The simulation reads it in the act alone
 * (`greatPersonActAt`).
 */
export function actsBeforeWork(state: GameState, playerId: number): boolean {
  return cardActionRule(state, playerId, 'actThenWork');
}

/**
 * **The Universal Genius** (`actThenWork`, Magisterial batch MG13): each great
 * person this seat calls may act and then still lay its work. Without the rule
 * a person does the better of the two; with it, the act is added. So the rule
 * is worth the mean act of the five families at the capital (`explainActFor`),
 * at the pace the seat gains people (`personRate`). The bot acts first while
 * the rule holds (`greatPersonCommand`, `bot.ts`).
 */
function actThenWorkWorth(ctx: ValueContext): number {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return 0;
  const rate = personRate(ctx);
  if (rate <= 0) return 0;
  const capital = capitalCityOf(ctx.state, ctx.playerId);
  const here = capital === null || capital === undefined ? null : { col: capital.col, row: capital.row };
  let sum = 0;
  for (const family of FAMILIES) sum += explainActFor(ctx.state, player, ctx, family, here)?.total ?? 0;
  return rate * (sum / Math.max(1, FAMILIES.length));
}

/**
 * **The Peregrini's discount** (`workCheapensPerson`, batch DT16): the renown the
 * next great person costs less, times how often this seat calls a person after
 * laying a work (`personRate`, `workLaidShare`), at `weights.renown`. Nothing for a
 * seat that earns no renown. The price read is today's, so a seat already holding a
 * discount reads a little less, which is small beside the pace.
 */
function workCheapensPersonWorth(
  effect: Extract<CardEffect, { kind: 'rule' }>,
  ctx: ValueContext,
): number {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return 0;
  const saved = (renownThreshold(ctx.state, player) * (effect.percent ?? 0)) / 100;
  return saved * personRate(ctx) * workLaidShare(ctx) * ctx.ai.weights.renown;
}

/**
 * **What one held card is worth in a chair**, for the council readings below:
 * its effects (`explainCardEffects`, with its commission's reward), or `null`
 * for a card that never takes a chair (a charter, a fulfilled commission) or
 * that widens the fit itself.
 */
function seatableWorth(id: OrderId, ctx: ValueContext): number | null {
  if (!isSeatable(id, ctx)) return null;
  return explainCardEffects(id, orderDef(id).effects, ctx).total;
}

/**
 * **Whether a held card can take a chair** in the council readings, without
 * its price: `seatableWorth`'s `null` cases. The Golden Bull's forecast
 * (`magisterialGoalForecast`) asks only this. It used to ask
 * `seatableWorth(...) !== null`, which priced every held card in no chair.
 * A drafted Golden Bull is held in no chair until the slot arm seats it, so
 * its price asked its forecast, which asked its price again, until the stack
 * ran out (turn 118 of the six-seat standard game).
 */
function isSeatable(id: OrderId, ctx: ValueContext): boolean {
  const sc = statecraftOf(ctx.state, ctx.playerId);
  // The reducer's own rule for a card that never sits (a charter, a Boon, a
  // met commission), so the two cannot disagree (batch BP2).
  if (sc === undefined || neverSeatedError(sc, id) !== null) return false;
  return !orderDef(id).effects.some((effect) => effect.kind === 'rule' && effect.rule === 'cardsFitAnyChair');
}

/**
 * **The Mixed Constitution** (`cardsFitAnyChair`, Magisterial batch MG12):
 * while it sits, every card this seat holds fits every chair. It takes a
 * Wildcard chair itself, so the reading leaves one Wildcard chair out (and a
 * chair a malice holds), seats the held cards in the rest twice, by the fit
 * the seat has without the card (`chairFitFor`, or `chairFitWithout` its own
 * chair while it sits) and by the wide one, and the rule is worth the
 * difference (`seatBest`).
 *
 * This is also what unseating it costs: when it leaves its chair the council
 * is re-seated by the plain fit (`settleCouncilFit`), and the cards only the
 * wide fit seated go back to the collection. The reslot arm (`council.ts`)
 * compares a bench card against this figure, so the bot unseats the card only
 * when the bench card is worth more than what the re-seat would lose.
 *
 * Nothing while the council has no Wildcard chair for it. Remembered for the
 * sitting, and guarded against a reading that comes back to it.
 */
const WIDE_FIT_MEMO = new WeakMap<ValueContext, number>();
const WIDE_FIT_ASKING = new WeakSet<ValueContext>();
function widerFitWorth(ctx: ValueContext): number {
  const held = WIDE_FIT_MEMO.get(ctx);
  if (held !== undefined) return held;
  if (WIDE_FIT_ASKING.has(ctx)) return 0;
  return withGuard(() => widerFitReading(ctx));
}

/** `widerFitWorth`'s first reading, taken inside its guard (bot batch BP14, `decisionMemo.ts`). */
function widerFitReading(ctx: ValueContext): number {
  WIDE_FIT_ASKING.add(ctx);
  try {
    const player = playerById(ctx.state, ctx.playerId);
    if (player === undefined) return 0;
    const sc = player.statecraft;
    const layout = slotTypesOf(sc);
    const chairs: ChairType[] = [];
    let own = false;
    for (let index = 0; index < layout.length; index++) {
      const type = layout[index]!;
      if (!own && type === 'wildcard') {
        own = true;
        continue;
      }
      chairs.push(type);
    }
    let worth = 0;
    if (own) {
      const cards: { id: OrderId; worth: number }[] = [];
      for (const id of sc.orders) {
        const value = seatableWorth(id, ctx);
        if (value !== null) cards.push({ id, worth: value });
      }
      // The fit without the card: the seat's own while the card is not
      // seated, and the fit with its chair emptied while it is.
      const seatedAt = sc.slots.findIndex(
        (slot) =>
          slot !== null &&
          isOrderId(slot.card) &&
          orderDef(slot.card).effects.some((effect) => effect.kind === 'rule' && effect.rule === 'cardsFitAnyChair'),
      );
      const without =
        seatedAt < 0 ? chairFitFor(ctx.state, ctx.playerId) : chairFitWithout(ctx.state, ctx.playerId, seatedAt);
      const wide = seatBest(chairs, cards, () => true).total;
      const plain = seatBest(chairs, cards, without).total;
      worth = Math.max(0, wide - plain);
    }
    WIDE_FIT_MEMO.set(ctx, worth);
    return worth;
  } finally {
    WIDE_FIT_ASKING.delete(ctx);
  }
}

/**
 * **What drafting an Order hands over**, for two grants of Magisterial batches
 * MG6 and MG14, as a gift paid once (`gifts.ts`):
 *
 *   · a great person (The Wandering Muse): at the renown the seat's next one
 *     costs, as a commission's great person is priced
 *     (`scientificGrantWorth`); the renown to the next rung, which the grant
 *     pays when no offer can open, is the same figure;
 *   · a windfall (The Grand Retrospective): the yield for each thing its count
 *     finds now. The card counts itself among the Orders held (the triage's
 *     reading 38), and it is not held yet when it is drafted.
 *
 * The third grant, a foreign card (The Cabinet of Curiosities), is a held card
 * and so a rate: the mean card of the bag it is drawn from (`foreignCardWorth`).
 */
function magisterialDraftGrantWorth(
  grant: Extract<NonNullable<ReturnType<typeof orderDef>['onDraft']>[number], { grant: 'greatPerson' | 'windfall' }>,
  ctx: ValueContext,
): Appraisal {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return appraise([]);
  switch (grant.grant) {
    case 'greatPerson':
      return lumpOfPoints(renownThreshold(ctx.state, player) * ctx.ai.weights.renown, ctx);
    case 'windfall': {
      let found = 0;
      if (grant.perCount !== undefined) {
        const per = grant.perCount.per === undefined || grant.perCount.per <= 0 ? 1 : grant.perCount.per;
        const raw = grantCountNow(ctx, { ...grant.perCount, per: 1 }) + (grant.perCount.count === 'ordersHeld' ? 1 : 0);
        found = Math.floor(raw / per);
      } else {
        found = 1;
      }
      if (found <= 0) return appraise([]);
      const bag: YieldBag = {};
      const rate = grant.fromRate === undefined ? 1 : rateSourceValue(grant.fromRate, ctx);
      // A scoped grant pays each town its scope admits, as the delivery does.
      const every = grant.toEveryTown;
      const towns =
        every === undefined
          ? []
          : citiesOf(ctx.state, ctx.playerId).filter(
              (town) => every === true || cityScopeAdmits(ctx.state, town, every, ctx.playerId),
            );
      const recipients = every === undefined
        ? 1
        : grant.fromTownPopulation === true
          ? towns.reduce((sum, town) => sum + town.population, 0)
          : towns.length;
      bag[grant.yield as Voice] = grant.amount * found * rate * recipients;
      return explainLump(bag, ctx);
    }
    default: {
      const unhandled: never = grant;
      void unhandled;
      return appraise([]);
    }
  }
}

/** The mean card The Cabinet of Curiosities would draw. Remembered for the sitting. */
const FOREIGN_CARD_MEMO = new WeakMap<ValueContext, number>();
function foreignCardWorth(player: Player, ctx: ValueContext): number {
  return onContext(FOREIGN_CARD_MEMO, ctx, () => {
    let worth = 0;
    for (const { id, chance } of rarityFirstOdds(foreignCardBag(ctx.state, player), 0, humanOrderRarity(ctx.state, player))) {
      worth += chance * explainCardEffects(id, orderDef(id).effects, ctx).total;
    }
    return worth;
  });
}

/**
 * **A Doctrine offer, once** (`doctrineOffer`, Commission: The Golden Bull,
 * Magisterial batch MG7): the best Doctrine of an offer dealt from the
 * Doctrines of the government's tier in the seat's decks (`doctrineBagFor`),
 * or nothing, because the bot passes an offer whose best is worth nothing.
 * The offer deals `offerSize` Doctrines from the bag, so the best is the
 * expected best of that many drawn evenly: with the bag's prices sorted
 * from low to high, the `j`-th is the best with the chance that the other
 * cards come from the `j − 1` below it. A Doctrine is held for the rest of
 * the game, so its price is a rate. Nothing while the bag is empty, which is
 * also when the commission's reward waits (`commissionRewardWaits`).
 * Remembered for the sitting.
 */
const DOCTRINE_OFFER_MEMO = new WeakMap<ValueContext, { worth: number; options: number }>();
function doctrineOfferWorth(ctx: ValueContext): { worth: number; options: number } {
  const known = DOCTRINE_OFFER_MEMO.get(ctx);
  if (known !== undefined) return known;
  // A Doctrine can price the hand that offers this grant.
  DOCTRINE_OFFER_MEMO.set(ctx, { worth: 0, options: 0 });
  const offer = readDoctrineOffer(ctx);
  DOCTRINE_OFFER_MEMO.set(ctx, offer);
  return offer;
}

function readDoctrineOffer(ctx: ValueContext): { worth: number; options: number } {
  const player = playerById(ctx.state, ctx.playerId);
  if (player === undefined) return { worth: 0, options: 0 };
  const bag = doctrineBagFor(ctx.state, player, governmentDef(player.statecraft.government).tier);
  if (bag.length === 0) return { worth: 0, options: 0 };
  const prices = bag
    .map((id) => Math.max(0, explainCardEffects(id, doctrineDef(id).effects ?? [], ctx).total))
    .sort((a, b) => a - b);
  const n = prices.length;
  const k = Math.min(n, Math.max(HAND_POSITIONS, offerSize(ctx.state, ctx.playerId, 'doctrine')));
  // C(j − 1, k − 1) ÷ C(n, k), built as a product so no factorial is taken.
  const choose = (top: number, pick: number): number => {
    if (pick < 0 || pick > top) return 0;
    let ways = 1;
    for (let i = 1; i <= pick; i++) ways = (ways * (top - pick + i)) / i;
    return ways;
  };
  const all = choose(n, k);
  let worth = 0;
  for (let j = k; j <= n; j++) worth += prices[j - 1]! * (choose(j - 1, k - 1) / all);
  return { worth, options: k };
}

/**
 * **Where a Magisterial goal will be met**, or `null` to keep the ordinary
 * rate reading (Magisterial batch MG17). Each is never past the horizon:
 *
 *   · a wonder completed (Commission: The Eighth Wonder): the front-row
 *     world wonder this seat's towns would finish first, at each town's own
 *     production; with none at the front, the rate reading;
 *   · the Orders held (The Roll of the Senate): the rest at the seat's
 *     drafting pace (`draftsPerTurn`);
 *   · a council in order (The Golden Bull): an empty typed chair that a held
 *     card of its type could fill is filled at once by the slot arm, and a
 *     chair no held card fits waits for a new card, at the drafting pace;
 *   · the families of works (The Patron's Gallery): the rest at the pace the
 *     seat lays works (`personRate` × `workLaidShare`), each new family at the
 *     share of the families it does not hold yet;
 *   · one town's wonders and works (The Ideal City): the town with the most
 *     wonders, its missing wonders at the seat's pace of wonders and its
 *     missing works at the pace it lays works, the slower of the two;
 *   · works beside a work (The Paradise Garden): the rest at the pace it lays
 *     works, at `score.magisterial.workBesideShare`.
 */
function magisterialGoalForecast(
  goal: CommissionGoal,
  have: number,
  need: number,
  ctx: ValueContext,
): { turns: number; why: string } | null {
  const horizon = planTurns(ctx);
  const remaining = Math.max(0, need - have);
  const at = (count: number, rate: number): number =>
    count <= 0 ? 1 : rate > 0 ? Math.min(horizon, Math.max(1, Math.ceil(count / rate))) : horizon;
  const works = personRate(ctx) * workLaidShare(ctx);
  if (goal.kind === 'counted') {
    if (goal.occasion !== 'wonderCompleted') return null;
    let nearest: { turns: number; name: string } | null = null;
    for (const city of citiesOf(ctx.state, ctx.playerId)) {
      const front = city.queue[0];
      if (front === undefined || front.kind !== 'building' || !isWonder(front.id)) continue;
      const needed = Math.max(
        0,
        buildingProductionCost(front.id, ctx.state, ctx.playerId) - bankedTowardItem(city, front),
      );
      const turns = Math.min(horizon, Math.max(1, Math.ceil(needed / Math.max(1, townHammers(ctx, city)))));
      if (nearest === null || turns < nearest.turns) nearest = { turns, name: `${buildingDef(front.id).name} at ${city.name}` };
    }
    if (nearest === null) return null;
    return { turns: nearest.turns, why: `${nearest.name} is the nearest wonder its towns are raising` };
  }
  switch (goal.figure) {
    case 'ordersHeld': {
      const rate = draftsPerTurn(ctx);
      return { turns: at(remaining, rate), why: `${remaining} more Orders, at about ${round(rate)} hands a turn` };
    }
    case 'councilInOrder': {
      const player = playerById(ctx.state, ctx.playerId);
      if (player === undefined) return null;
      const sc = player.statecraft;
      const layout = slotTypesOf(sc);
      const bench = sc.orders.filter(
        (id) => !sc.slots.some((slot) => slot?.card === id) && isSeatable(id, ctx),
      );
      let short = 0;
      const used: OrderId[] = [];
      for (let index = 0; index < layout.length; index++) {
        const chair = layout[index]!;
        if (chair === 'wildcard') continue;
        const card = sc.slots[index]?.card;
        // In order when the chair's card counts as the chair's own type
        // (`countedTypeOf`, the reading the goal asks), and fillable by a
        // held card that would count so.
        if (card !== undefined && isOrderId(card) && countedTypeOf(card, chair) === chair) continue;
        const fill = bench.find((id) => !used.includes(id) && countedTypeOf(id, chair) === chair);
        if (fill === undefined) short += 1;
        else used.push(fill);
      }
      const rate = draftsPerTurn(ctx);
      return {
        turns: at(short, rate),
        why:
          short === 0
            ? 'every typed chair can be filled from the cards it holds'
            : `${short} typed chairs wait for a new card of their type, at about ${round(rate)} hands a turn`,
      };
    }
    case 'worksHeld':
      return { turns: at(remaining, works), why: `${remaining} more great-person works` };
    case 'workFamilies': {
      const families = IMPROVEMENT_IDS.filter((id) => improvementDef(id).greatPerson !== undefined).length;
      const held = workFamiliesHeld(ctx.state, ctx.playerId).length;
      const rate = works * (Math.max(0, families - held) / Math.max(1, families));
      return { turns: at(remaining, rate), why: `${remaining} more families of works, at about ${round(rate)} a turn` };
    }
    case 'oneTownWorksWorked': {
      const floor = goal.wondersAtLeast ?? 0;
      let best: { wonders: number; works: number } | null = null;
      for (const city of citiesOf(ctx.state, ctx.playerId)) {
        let wonders = 0;
        for (const id of city.buildings) if (isWonder(id)) wonders += 1;
        const worked = townWorksWorked(ctx.state, city, floor);
        if (best === null || wonders > best.wonders || (wonders === best.wonders && worked > best.works)) {
          best = { wonders, works: worked };
        }
      }
      if (best === null) return null;
      const wondersShort = Math.max(0, floor - best.wonders);
      const worksShort = Math.max(0, goal.count - best.works);
      const wonderRate = occasionForecastRate('wonderCompleted', ctx);
      const turns = Math.max(at(wondersShort, wonderRate), at(worksShort, works));
      return {
        turns,
        why: `its best town needs ${wondersShort} more wonders and ${worksShort} more worked works`,
      };
    }
    case 'worksBesideWork': {
      const rate = works * Math.max(0, ctx.ai.score.magisterial.workBesideShare);
      return { turns: at(remaining, rate), why: `${remaining} more works beside a work, at about ${round(rate)} a turn` };
    }
    default:
      return null;
  }
}


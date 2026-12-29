import { missionProspects, purgeProspects, rankMissions, strippedAt } from './missions';
import { appraiseMilestoneWagers } from './wager';
import { milestoneOffer, milestonePickNeeded } from '../sim/wagerMilestones';
import { wagerMetricText } from '../sim/wagerMilestoneData';
/**
 * The first bot: one seat's next intention, as a `Command`.
 *
 * `nextBotCommand(state, playerId)` answers the only question an artificial seat
 * ever has to answer — *what would I like to do next?* — and answers it with a
 * single command, or `null` when the seat is content to hand the turn over. The
 * loop that keeps asking, dispatches, and finally ends the turn is `driver.ts`;
 * this file has no loop of its own and no memory between calls, which is what
 * makes it testable and what makes a replay reproduce a bot's whole game.
 *
 * How a seat answers an Order, Doctrine, belief or discovery offer, which chair
 * each of its cards sits in, and how it weighs a charter's faces are in
 * `council.ts` (batch S5). The helpers that name a decision's rows are in
 * `decision.ts`.
 *
 * The creed, and every clause of it is a deliberate simplification
 * ----------------------------------------------------------------
 *   · **Pure.** A function of `(state, playerId)` and nothing else: no
 *     `Math.random`, no `state.rng` (a bot that rolled dice would put its
 *     decisions *inside* the seeded stream and change every other outcome
 *     downstream of it), no DOM, no clock. Ties break by array and roster order,
 *     which are part of the state, so two identical boards produce identical
 *     commands on any machine.
 *   · **Omniscient, with one honest window.** It reads the true board rather
 *     than what its seat has charted — the fog grid is right there and most of
 *     this file does not consult it. That is a cheat and it is written down as
 *     one; the successor is a fog-honest read everywhere, which is a pass of its
 *     own because every valuation below has to learn to say "I do not know".
 *
 *     **The one window that is already honest is how big an army the seat
 *     wants** (ruled 2026-09-04). `sightedThreat` counts the wild's camps this
 *     seat has *charted* and the hostile pieces it can *see*, through
 *     `isExploredBy` and `isVisibleTo` — never through `state.camps` and
 *     `state.units` unfiltered. It is the appetite the ruling asked for and it
 *     is also the pattern the rest of the file will follow: the fog reading is
 *     a function of its own, the appraisal takes its answer, and nothing else
 *     had to learn about fog.
 *   · **Greedy, and since tier 1 *scored*.** There is still no search and no
 *     lookahead: the bot picks the best thing available now and never asks what
 *     the board looks like two turns later. What changed (design ledger Entry
 *     LIII's ladder, *"scored greedy on the sim's own explainers → one value
 *     currency + weights"*) is that "best" is a number rather than a position in
 *     a hand-written list. Every build, every draft, every research goal is
 *     appraised in one currency by `value.ts` against the weight vector in
 *     `data/ai.json`, and the fixed lists that used to answer those questions —
 *     `ai.build.buildings`, `ai.statecraft.preferredEffectKinds`, "the cheapest
 *     open node" — are gone rather than dormant. The successor is search where
 *     it pays (combat micro, operations), then self-play tuning of the vector.
 *   · **Solvent.** It reads the simulation's own books (`foldEmpireRates`,
 *     `explainEmpireGold`) and prices what it is about to owe before it owes it.
 *     Entry LIX's first finding — both seats at −125💰 a turn and −1,642 in the
 *     treasury by t160 — is the whole reason this clause exists; `goldPressure`
 *     is the soft half of the answer and the shadow price on a coin is the rest
 *     of it; `disbandCommand` is the one hard half left, because a treasury that
 *     has already run out is a fact rather than a trade-off.
 *   · **Peaceful toward real players by default, and hostile only when a seat
 *     says so.** At `military.aggression` 0 — which is every persona but one —
 *     it hunts the wild, garrisons its towns and never once attacks another
 *     nation's unit or city. It does *defend* against one: a rival's column
 *     standing near a town raises the threat term (`threatLevel`), because
 *     declining to notice an army is not diplomacy, it is negligence. Since
 *     batch BP1 a column of a rival at peace counts at a share scaled by how
 *     close that rival is to declaring, and a column at war counts in full. Above zero, the warmonger's arm wakes: soldiers hunt a
 *     rival's pieces and push at their towns with the campaign (`campaignPlan`),
 *     at exchanges loosened by the appetite (`favourableBlow`, `campaignMarch`).
 *
 *     **Since P3 that appetite is gated by an actual war.** A blow against a
 *     nation this seat is at peace with is refused by `previewCombat` and a
 *     march into its fields by `moveProfile`, so the aggressive arms below only
 *     ever fire inside a war somebody declared — and who declares, who sues and
 *     who signs is `src/ai/diplomacy.ts`. The old note here said the warmonger
 *     was starting a war nobody could end; it can now be ended, on terms, by
 *     either side.
 *   · **One seat, one sheet.** Every tuned number is read through
 *     `aiConfigFor(player.persona)` (`aiFor`, and `ValueContext.ai` for every
 *     appraisal), never off a module global — so two seats with two personas
 *     appraise differently *in the same turn*. A persona is config, rides in the
 *     save, and drives the bot rather than the reducer, so an old log replays
 *     without one.
 *
 * It never reimplements a rule
 * ----------------------------
 * Every candidate is put to the simulation's own validator before it is
 * proposed — `foundingError`, `improvementError`, `buildError`, `previewCombat`,
 * `findPath`, `startRouteError`, the four `…ChoiceError`s. A refused command
 * from this bot is therefore a *bug*, not a strategy, and `driver.ts` warns
 * loudly on one. Choosing a taken great person asks for a new offer.
 *
 * Why it lives outside `src/sim/`
 * -------------------------------
 * For `turnBlockers.ts`'s reason exactly: this is not a rule. The reducer takes
 * a command from anybody, and an opinion about which command to send is a
 * *reader* of the state. `src/sim/` must never import `src/ai/`; this module
 * imports the simulation and the one pure interface helper (`firstBlocker`),
 * and nothing else.
 */

import { AI, type AiConfig, type MixRole, aiConfigFor, aiConfigForPuppet } from './aiConfig';
import {
  ESCORT_STEP,
  type ExpansionChain,
  type SiteProbe,
  beadChain,
  chainStepFor,
  chainStepShare,
  expansionChain,
  explainTownAt,
  expansionStepShare,
  explainNextTown,
  foundingHoldBack,
  incumbentGoal,
  liveChains,
  raceTerm,
  techChain,
} from './chain';
import { type RouteMemo, boardEpoch, memoPath, memoPathToFirst, memoTurns, moverOf, routeMemo } from './routeMemo';
import {
  type FoundingSite,
  type SiteClaim,
  claimsOfOthers,
  foundingSites,
  freeSiteForTown,
  marchClaimOf,
  nearestFreeSite,
  siteClaims,
  siteIsFree,
} from './settlerSites';
// **Re-exported, not redefined** (batch 4): what the next town is worth became
// the expansion chain's payoff, so it moved into `chain.ts` — a chain may not
// stand on the policy that reads it. The name stays reachable from here because
// it is one of the three folds the persona suite pins directly.
export { explainNextTown };
import {
  type LevyReading,
  approachHexes,
  atWarWithAnybody,
  campaignTarget,
  canStorm,
  fieldSoldiersOf,
  garrisonAt,
  garrisonOwed,
  isFieldSoldier,
  isSiegePiece,
  levyReading,
  marchClaims,
  marchIsStalled,
  musterHex,
  musteredNear,
  standingsNear,
  strikeForce,
} from './campaign';
// The bot's council and its offers (batch S5): how a seat answers an Order,
// Doctrine, belief or discovery offer, seats its cards and weighs a charter.
// Council decisions receive a lazy context so they do not import this module.
import {
  adoptionTable,
  beliefDecision,
  cardName,
  discoveryDecision,
  doctrineDecision,
  explainDraftCard,
  orderDecision,
  reformDecision,
  rerollDecision,
  reslotDecision,
  slottingDecision,
} from './council';
import { declarationLean, diplomacyDecision, explainWarScore, mustStopProjection } from './diplomacy';
// What the seat's gold can pay for, read the way the disband arm reads it
// (batch BP1, P2), and the muster roll that dates the units it raised.
import {
  type ArmySupport,
  type SeatBooks,
  armySupport,
  headedIntoArrears,
  limitedSoldier,
  netNow,
  payrollOf,
  realThreat,
  soldiersCarried,
} from './armySupport';
import { type BuildMark, focusChoiceFor, noteFocusChoice, stillOnBuild } from './focusRoll';
import { markMusterTurn, raisedWithin } from './musterRoll';
import { type TileContextField, tileContextField } from './ground';
import { expectedBest, weightedHand } from './handOdds';
import {
  type Appraisal,
  type BotCandidate,
  type BotDecision,
  type ValueTerm,
  appraise,
  chosenAt,
  foldTerms,
  itemName,
  nest,
  refused,
  townSubject,
  unitLabel,
  unweighed,
} from './decision';
import { decisionMemoShadow, decisionMemoTally, inDecision } from './decisionMemo';
import { adoptHarnessMemory, readHarnessMemory } from './harnessMemory';
import {
  REOPENS,
  FIRST_PHASES,
  LAST_PHASES,
  type SeatPrint,
  type SittingPhase,
  eventsBetween,
  phaseTally,
  seatPrint,
  sittingEndCheck,
  tallyOne,
} from './sittingPhases';
import {
  type ImprovementPlan,
  type PlanEntry,
  nearbyImprovementPlan,
  buildImprovementPlan,
  explainWorkerCraving,
  rankChops,
  type ChopRow,
  type PlanRow,
  rankPlanFor,
  timedWalk,
  walklessScore,
  rankWorkSites,
  reachableGroundOn,
} from './plan';
import { NO_ROUTES, explainRoutePay, routeOutlook } from './routes';
import {
  type SittingKey,
  type ValueContext,
  type WarOutlook,
  explainBuildingRow,
  explainEffects,
  explainPersonSpendGrant,
  explainProjectRow,
  // Bot batch BP6: a row's and a road's step toward an open commission.
  buildingPullTerm,
  researchPullTerm,
  explainSoldier,
  techCostFor,
  bestLevyRite,
  explainCitizenLevy,
  // Magisterial batch MG17: the act a person would pay, moved to the appraisal
  // so the card that adds an act (The Universal Genius) reads the same figure.
  explainActFor,
  // Magisterial batch MG17: whether a person may act and then still lay its
  // work.
  actsBeforeWork,
  // Bot batch BP8: what clearing a camp is worth to this seat.
  explainCamp,
} from './value';
import {
  type YieldBag,
  VOICES,
  bagOfTileYield,
  buildTurns,
  costOfUpkeep,
  delayDiscount,
  delayTerm,
  explainDeficitLoss,
  explainUpkeepCost,
  explainYields,
  captureHappinessCost,
  newResourceTerms,
  realmResources,
  spareResourceCopies,
  townProduction,
  hammerPrice,
  hammerTerm,
  valueOfYields,
  yieldDelta,
  yieldWeight,
  ageBand,
  planTurns,
  turnsLeft,
} from './prices';
import { citizenKeepTerm, happinessRoom, hasSpareHappiness } from './citizen';
import {
  NO_WANTS,
  type BankCurrency,
  type Want,
  type WantInputs,
  holdsProject,
  meterPrices,
  purseOf,
  // Bot batch BP8: the route row, read again after a hire (`nextRouteOffer`).
  routeWant,
  shadowPrices,
  stepAsideFor,
  wantBook,
  worthPerCoin,
} from './wants';

import { BUILDING_IDS, type BuildingId, buildingDef } from '../sim/buildingData';
// The Vizier's Hall's law, read where the reducer reads it so the bot never
// sends a queue the reducer would refuse (batch S2).
import { cityKeepsRelics, cityQueueFloor } from '../sim/buildingEffects';
// Expansionist batch E13: what a town holds for a building's effects, a card's
// grant included. Straight from its layer, as `value.ts` imports it.
import { buildingRelicOffer, secondRowShare, townBuildings, townShelf } from '../sim/statecraft/evaluator';
// The bot levy batch: which seated cards grant a levy or pay for a soldier
// retired, read the way the simulation reads them.
import { cardActionRule, effectsOfKind, readingAtRest, unitMatches } from '../sim/statecraft/evaluator';
// The levy menu, with each line's refusal, exactly as the city panel lists it.
import { levyOptions } from '../sim/levies';
import {
  type GreatPersonId,
  familyVerb,
  greatPersonDef,
} from '../sim/greatPeopleData';
import { improvementDef } from '../sim/improvementData';
import {
  type QueueItem,
  bankedTowardItem,
  capitalCityOf,
  unitById,
  citiesOf,
  cityById,
  hasEndedTurn,
  playerById,
  queueItemKey,
  realPlayers,
  isBarbarian,
} from '../sim/state';
import type { City, GameState, Player, Unit } from '../sim/state';
import {
  assignableTiles,
  citizenFocusError,
  citizenWeightsFor,
  cityFocus,
  cityTile,
  foodUpkeep,
  foundingError,
  foundingErrorAt,
  growthThreshold,
  queueItemCost,
  refreshCityDerived,
  tileContextAt,
  tileCopies,
  tileOwnerCityId,
  tileOwnerPlayerId,
  tilePurchaseError,
  turnsToBuild,
  yieldScore,
} from '../sim/cities';
import { foldTile } from '../sim/yields/hex';
// The shared site reading (`docs/flags.md` item (ttttt)): the ring walk, the
// weighing of a hex and the seams in reach, which the board's own marker reads.
import { explainSite, siteWorth } from '../sim/sites';
import {
  explainCity,
  foldCity,
  type CityReading,
} from '../sim/yields/town';
// The town's and the empire's published readings, remembered on the economy
// clock. The bot subscribes to the same source of truth the panel, the top bar
// and the Ledger do. See `readings.ts`.
import { readCity, readEmpirePercents, readEmpireRates } from '../sim/readings';
import { acceptableQueue } from './queue';
import { slateMemo } from '../sim/slate';
import { type CombatForecast, attackRange, fortifyError, isFortified, previewCombat, previewCombatRisk } from '../sim/combat';
import { cachedTacticalPlan } from './tactics/memo';
import { distance as tacticalDistance } from './tactics/position';
// A unit's rank, read from its experience (batch WC3). The wounded-veteran
// clause in `favourableBlow` asks it.
import { rankName, rankOf, ranksHeld } from '../sim/ranks';
import type { Command } from '../sim/commands';
import { disbandError } from '../sim/commands';
import { cityAt } from '../sim/cities';
import { explainEmpireGold } from '../sim/empireGold';
import { autoExploreError, exploreTarget } from '../sim/explore';
import {
  familyOf,
  greatPersonActError,
  greatPersonChoiceError,
  greatPersonPurchaseError,
  greatPersonBag,
  greatPersonWorkError,
  workOf,
  familyLayingWork,
  familyWork,
} from '../sim/greatPeople';
import {
  chopError, buildsImprovements, chargesLeft, explainImprovementPreview, improvementError, improvementErrorAt, pillageError, pillageableImprovement, repairImprovementError, workChargeCost } from '../sim/improvements';
import { type ImprovementId, workForFamily } from '../sim/improvementData';
import { type Tile, getTileAt, mapRange, tileHex, tileIndex, wrappedDistance } from '../sim/map';
import type { ResourceId } from '../sim/resourceData';
import { RULES, type CitizenFocus, type CitizenLean } from '../sim/rulesData';
import { type TileYield, isWaterTerrain } from '../sim/terrainData';
import { explainFoundingCost, foldMeter, foundingCostLines } from '../sim/meters';
import {
  type MoveProfile,
  canStopOn,
  findPath,
  findPathToFirst,
  moveProfile,
  pathArrival,
  pathTurnMarks,
  pathTurns,
  reachableTiles,
  tileMoveCost,
  withFieldsHeld,
} from '../sim/pathfind';
import { PROJECT_IDS, isGreatWorkProject } from '../sim/projectData';
import {
  type ContributionOffer,
  type PurchasableItem,
  bankOf,
  contributeError,
  explainContribution,
  purchaseError,
} from '../sim/purchase';
import {
  apostlesRaiseHolySites,
  missionaryProblem,
  purgeError,
  gainBeliefError,
  holySites,
  placeRelicError,
  plantHolySiteError,
  plantingCost,
  greatRiteError,
  riteError,
} from '../sim/religion';
import { riteDef } from '../sim/religionData';
import {
  cityScopeAdmits,
  cardBehaviorRule,
  // Commerce batch T9: a unit whose upkeep a card has waived for a while
  // (Mercenary Contracts) saves nothing when it is let go.
  upkeepWaived,
} from '../sim/statecraft';
import type { LevyUse } from '../sim/statecraftData';
import { ALL_TECH_IDS, type TechId, highestAge, techDef } from '../sim/techData';
import {
  availableTechs,
  buildError,
  researchPurchaseError,
  researchExpansion,
  researchPlan,
  techsShutByCharter,
  upgradeTargetForType,
} from '../sim/tech';
import { unitUpkeep, buildingUpkeepFor, unitUpkeepOf } from '../sim/upkeep';
import {
  type RouteMode,
  ROUTE_MODES,
  routeIsInternational,
  routeStartable,
  startRouteError,
  runningRoutes,
} from '../sim/trade';
import {
  type UnitTypeId,
  UNIT_TYPE_IDS,
  isCombatant,
  isExplorer,
  isNaval,
  isRanged,
  trades,
  unitDef,
  unitMaxHp,
} from '../sim/unitData';
import { unitHealthBonus } from '../sim/resourceEffects';
import { fullMovement, sleepError, unitOfferedForOrders } from '../sim/units';
import { isExploredBy, isVisibleTo } from '../sim/visibility';
import { openMissionError } from '../sim/missionErrands';
import { greatWorkChoice, greatWorkFunding, greatWorkResearch, greatWorkSpending, projectionWar, projectionDefence } from './greatWork';
import { greatWorkOpen, greatWorkYield } from '../sim/greatWork';
import { atWar } from '../sim/wars';
import { lossTurnsCounted } from '../sim/warLosses';
import { type TurnBlocker, firstBlocker } from '../ui/turnBlockers';
import { censusBlocker } from '../sim/census';
import { round as round1 } from './decision';
import { hasFoundedReligion } from './ground';
// **The what-if grid** (batch X1d) — the standing and hypothetical folds of every
// town of one empire, at the board's own revision, shared by this arm, the chains
// and both banks. See `townFolds.ts`.
import { townFolds, townIndexOf } from './townFolds';
import { seatName, seatPeople } from '../sim/leaderData';

/**
 * The tuning surface, re-exported so every existing reader keeps its import
 * site. It lives in `aiConfig.ts` because `value.ts` reads it too — see that
 * file's docblock for why the leaf is not the top of this one.
 */
export { type AiConfig } from './aiConfig';
export { AI };
export type { BotCandidate, BotDecision, BotDecisionKind, ValueTerm } from './decision';

/**
 * **The seat's own tuning sheet.**
 *
 * A persona (`PlayerSpec.persona`, riding in the save's config) is a sparse
 * override of the whole configuration, merged and memoised by `aiConfigFor`. It
 * is asked *per seat* rather than swapped into a global for the reason two
 * personas exist at all: two seats appraise in the same turn, and a global would
 * make a decision a function of whichever seat asked last.
 *
 * Every function below that has an opinion reads this, and every appraisal reads
 * `ValueContext.ai`, which is this. There is no other door to a tuned number.
 *
 * The seat's **id** goes with the persona because a sheet may name a seat since
 * batch 7 (`setAiTuning(sheet, {playerId})`, the grid search's door). Nothing in
 * the product installs one, and a seat nobody tuned answers by identity — but
 * the id has to travel or a per-seat sheet would be a sheet nobody could read.
 */
function aiFor(player: Player): AiConfig {
  return aiConfigFor(player.persona, player.id);
}

/**
 * A handful of appraisals are exported for the tests and for nothing else: they
 * are the *decisions* each pass added, and every one of them is a pure function
 * whose behaviour a played game can only demonstrate statistically.
 * `valueContext`, `bestTechGoal`, `chooseProduction`, `explainCitizen`,
 * `explainNextTown` and `isPatientRow` are pinned directly in
 * `test/sim/aiBot.test.ts` and `test/sim/aiPersona.test.ts`; nothing in `src/`
 * calls them from outside this file. `scoreCard` was on this list until batch
 * S5 moved it to `council.ts`, which exports it for the same reason.
 */

// --- the appraisal's context ------------------------------------------------

/**
 * What every appraisal this turn is made against — the empire's age, its size,
 * how dear a coin currently is, and how much of an enemy is standing next to its
 * towns.
 *
 * **Hoisted once per decision**, `tileOwnerField`'s bargain one system over:
 * `netGoldPerTurn` prices every city in the empire through the simulation's own
 * books, and asking it once per candidate would be forty empire sweeps to choose
 * one queue item. Its lifetime is one decision, for that helper's stated reason
 * — a context that outlived its loop would appraise against a treasury the state
 * has moved past.
 */
export function valueContext(
  state: GameState,
  player: Player,
  /**
   * The seat's books for its sitting, when a sitting has already read them
   * (`seatBooks`, batch BP1). Without them the context reads its own, which is
   * what every caller outside a sitting gets.
   */
  books?: SeatBooks,
  /**
   * The sitting this context is for (bot batch BP15, stage 2), so the readings
   * kept for a sitting (`ValueContext.sitting`) are kept on it. `seatContext`
   * passes one; every other caller gets a context with none, as before.
   */
  sitting?: SittingKey,
  /** The price of a hammer only needs the technology chains. */
  through: 'chains' | 'banks' = 'banks',
): ValueContext {
  const ai = aiFor(player);
  // One reading of the empire's books for the whole context — the pressure, the
  // wage cover and both saving rates come out of it, and asking three times
  // would be three sweeps of every town to answer one question.
  const rates = readEmpireRates(state, player.id);
  // Both hammer readings in one sweep of the towns — the middling town every
  // build delay is priced off, and the busiest one the great work would be
  // raised in (`townProduction`, batch 5).
  const hammers = townProduction(state, player.id);
  // The net comes from the sitting's books (batch BP1), so the context, the
  // disband arm and the soldier forecast read one figure for the whole turn.
  const ledger = books ?? readSeatBooks(state, player.id, rates.goldPerTurn ?? 0);
  const netGold = netNow(state, player.id, ledger);
  const pressure = goldPressure(state, player, netGold);
  const age = highestAge(player.techsResearched);
  const threats = cityThreatReading(state, player);
  // **The prior**: the context as it read before the book existed, with each
  // bank priced at the table's own number. It is what the book is appraised
  // against, and the band the price is then clamped into is drawn around it.
  const prior: ValueContext = {
    ai,
    // The board, for the readings that are facts about it rather than about a
    // row — what this empire actually counts today, and which of its towns could
    // still raise a building. Its lifetime is the context's; see `ValueContext`.
    state,
    playerId: player.id,
    age,
    cities: countCities(state, player.id),
    books: ledger,
    goldPressure: pressure.value,
    pressureNote: pressure.note,
    threat: threats.total,
    cityThreats: threats.towns,
    // The seat's own chart, read once for the whole decision: two sweeps of the
    // board through the fog grid, and the wanted-army arithmetic asks for the
    // answer once per candidate row of every town.
    sighted: sightedThreat(state, player),
    // The seat's war plans and recent fighting (batch BP4), read once for the
    // whole decision: the kill and capture riders of every card priced in it
    // read their rates off this.
    warOutlook: warOutlook(state, player),
    // A god held and no religion founded: the one window in which the road to a
    // prophet is the most valuable thing on the chart. It closes itself.
    faithAppetite:
      player.pantheon.beliefs.length > 0 && !hasFoundedReligion(state, player.id) ? 1 : 0,
    prices: {
      gold: yieldWeight(ai, 'gold', age) * pressure.value,
      faith: yieldWeight(ai, 'faith', age),
      culture: yieldWeight(ai, 'culture', age),
      authority: ai.weights.authority,
      happiness: ai.weights.happiness,
    },
    priceNotes: { gold: '', faith: '', culture: '', authority: '', happiness: '' },
    wants: NO_WANTS,
    expansion: null,
    chains: [],
    // **The two denominators of every delay** (batch 2 of the priority spec),
    // hoisted here for the context's stated bargain: a build delay is a row's
    // cost over what a middling town makes, and a research delay is beakers
    // owed over beakers banked. Asked per candidate they would be an empire
    // sweep each; asked once they are two readings of books already open.
    medianProduction: hammers.median,
    bestProduction: hammers.best,
    scienceRate: rates.sciencePerTurn ?? 0,
    race: null,
    routes: NO_ROUTES,
    // **The ground, before anything is priced off it** (batch 8): which seams
    // stand on this empire's own land, for the site scorer and for the hex the
    // purchasing plan would buy. It reads the map and nothing else, so it can be
    // built with the prior.
    realm: realmResources(state, player.id),
    // **The legal sites near the seat's towns** (bot batch BP10), read off the
    // board once for the context: the expansion chain's nearest site, and the
    // ground the settler rows and the settlers' claims are read against
    // (`settlerSites.ts`).
    sites: foundingSites(state, player.id, ai.expansion.siteSearchRadius),
    // **What this empire could still commit of each strategic kind** (batch
    // R5). Taken here for `realm`'s reason exactly: the settler's arm prices two
    // hundred candidate hexes in one decision, and this is what tells the first
    // copy of a kind apart from its ninth. See `ValueContext.spare`.
    spare: spareResourceCopies(state, player.id),
    ...(sitting !== undefined ? { sitting } : {}),
  };
  // **The chains, before the book** (batch 3 of `docs/bot-priorities.md`): the
  // purchasing plan's bridge rows price what a delivery would buy a live chain in
  // turns, so the chains have to exist before the book that reads them. Both are
  // appraised at the prior, which is the same one honest pass batch 1 shipped —
  // a book and a chain priced at the shadow prices they are themselves about to
  // set would be a fixed point nobody has asked for.
  // **The expansion chain, before the book and before both prices** (batch 4).
  // It is what the two constraint prices are read off, and the book's soldier
  // rows read those prices in turn, so the order is: chains, expansion, meters,
  // book, banks. Appraised at the prior, like everything else built here.
  // The tech chains come first of all: the expansion chain reads them — a town
  // this empire does not have cannot raise the rows its engines still owe
  // (`townChainShare`) — so a context whose `chains` were still empty would price
  // the next town as though the empire were running no engines at all.
  // **The race, before every chain** (batch 5): a node that pays a bead is a step
  // of the win condition, so the tech chains read it — and it reads nothing but
  // the board, the rod and the rival's rod, so it can be built first of all.
  // **The trade reading, before every chain and before the book** (batch 8): a
  // building row that opens a route folds what that route would pay, and a
  // building row is priced by the chains, by the book and by the queue. It reads
  // the prior's prices, which is the one honest pass batch 1 shipped.
  const traded: ValueContext = { ...prior, routes: routeOutlook(state, player, prior) };
  const raced: ValueContext = { ...traded, race: beadChain(state, player, traded) };
  const engines: ValueContext = { ...raced, chains: liveChains(state, player, raced) };
  if (through === 'chains') return engines;
  const chained: ValueContext = {
    ...engines,
    expansion: nextTownChain(state, player, engines),
  };
  const meters = meterPrices(chained.expansion, chained);
  const constrained: ValueContext = {
    ...chained,
    prices: { ...chained.prices, authority: meters.authority, happiness: meters.happiness },
    priceNotes: {
      ...chained.priceNotes,
      authority: meters.notes.authority,
      happiness: meters.notes.happiness,
    },
  };
  // **What the seat's gold can pay for** (batch BP1, P2), read once for the
  // book: the purse's soldier rows are limited by it, and the wage row that
  // makes gold dearer when the levy wants soldiers the income cannot pay for is
  // read off it.
  const army = armySupport(state, player, ai, ledger);
  // All soldier prices in this book read the same army and city garrisons.
  const levy = levyReading(prior);
  const garrisons = new Map(citiesOf(state, player.id).map((city) => [city, garrisonAt(state, player.id, city)]));
  const book = wantBook(state, player, constrained, {
    wageReserve: goldReserveFor(state, player),
    goldRate: netGold,
    faithRate: rates.faithPerTurn ?? 0,
    soldierWorth: (city, id) => garrisonWorth(city, id, prior, army, levy, garrisons.get(city)!),
    workerWorth: (city, id) =>
      explainWorkerCraving(buildImprovementPlan(state, player, constrained), state, city, constrained, id),
    army,
    recruit: () => recruitFor(state, player, prior),
    // **The draft plan's two readings** (batch 6): the clock the meter fills at,
    // and what one Order is worth to this empire. The card is appraised at the
    // **prior**, like every other row of the book — a hand priced at the culture
    // price it is itself about to set would be the fixed point batch 1 refused.
    cultureRate: rates.culturePerTurn ?? 0,
    // A whole pool, so walked rather than stamped (bot batch BP3, `CardReading`).
    // Priced as a pick, with the deck terms of a draft (bot batch BP6).
    cardWorth: (id) => explainDraftCard(player, id, prior, 'walk'),
    // **The levy the faith book charges a bought soldier against** (batch X3),
    // read at the prior for `soldierWorth`'s reason: the book is what sets the
    // live price, so every row in it is appraised before that price exists.
    levy,
    // **A settler bought in a town** (bot batch BP10): the queue's own reading,
    // on the context the book is priced on, which holds the expansion chain.
    settlerWorth: (city) => settlerTerms(state, player, city, constrained),
  } satisfies WantInputs);
  const priced = shadowPrices(book, prior);
  const final: ValueContext = {
    ...constrained,
    prices: {
      ...constrained.prices,
      gold: priced.gold,
      faith: priced.faith,
      culture: priced.culture,
    },
    priceNotes: {
      ...constrained.priceNotes,
      gold: priced.notes.gold,
      faith: priced.notes.faith,
      culture: priced.notes.culture,
    },
    wants: book,
  };
  return final;
}

/**
 * **A seat's sitting at the table** — the one book and the one set of prices a
 * seat reads for the whole of its turn (batch 6 of `docs/bot-priorities.md`).
 *
 * `valueContext` is the expensive half of every decision this bot makes: it
 * prices the empire's books, walks its towns twice, builds the race, the tech
 * chains, the expansion chain and the whole want book, and it was being rebuilt
 * **per decision** — thirty or forty times in a busy seat's turn, each of them
 * answering the same questions about the same board.
 *
 * A sitting is that context, built lazily on the first arm that asks for it and
 * read by every arm after it. **A turn is one sitting**: the seat opens its
 * books once, decides everything it is going to decide against them, and closes
 * them. That is not merely cheaper, it is more coherent — two arms of the same
 * turn can no longer disagree about what a coin is worth because one of them
 * asked after the other had spent one.
 *
 * What a sitting is **not** is a licence to appraise against a board that has
 * moved. Anything a mid-turn mutation invalidates is re-read from `state` by the
 * arm that needs it and never by rebuilding the book: the spend arm asks
 * `purchaseError` and the purse (`purseOf`) at the moment it fires (see `bankSpend`), the
 * contribution arm asks `contributeError`, and every arm's command is validated
 * by the simulation before it is proposed exactly as it always was.
 *
 * The driver and the stepper each open one per seat per turn (`driver.ts`,
 * `stepper.ts`). A caller that passes none — every test that asks
 * `nextBotCommand(state, playerId)` directly, and the two exported production
 * pickers a human seat's puppets go through — gets a fresh context per ask, as
 * before.
 */
export interface BotSitting {
  /** The seat whose turn this is. A context is never shared across seats. */
  readonly playerId: number;
  /** Built on first ask, and then read. Never invalidated inside a turn. */
  ctx: ValueContext | null;
  /** The routes this seat had running when `ctx` was read (batch BP8, `nextRouteOffer`). */
  ctxRoutes: number;
  /**
   * **The next route, read after a hire** (batch BP8): the running routes it was
   * read at, and the want for the best pair the route outlook offers then.
   */
  routeOffer: { running: number; want: Want | null } | null;
  /**
   * How many times this seat has re-aimed its beeline so far this turn —
   * `driver.reaimsPerTurn`'s counter, and the sitting's second piece of memory.
   *
   * It is here rather than in the driver because it is a fact about the *seat's
   * deliberation*, not about the loop that dispatches it: the two loops
   * (`driver.ts` and `stepper.ts`) open one sitting per seat per turn in the
   * same place and drop it in the same place, so a bound carried here is the
   * same bound in both and the byte-for-byte pin between them holds.
   */
  reaims: number;
  /**
   * The towns this seat has already pointed this turn (`focusCommand`), and the
   * sitting's third piece of memory — `reaims`' sibling, and a bound of exactly
   * the same kind.
   *
   * A focus is a *standing* instruction, so the arm's own answer cannot change
   * because it was acted on (see `focusCommand`). What can change it is the rest
   * of the seat's turn: a card slotted, a government adopted, a building bought,
   * a hex purchased — any of which moves what the town's hexes pay or what it
   * eats, and any of which can make a lean the starvation guard struck a moment
   * ago legal. That is a legitimate re-reading of a board that has genuinely
   * moved (batch 6's rule: what a mid-turn mutation invalidates is re-read from
   * the state), but it is not worth a second order: the town keeps the word it
   * was given until the seat sits down again.
   *
   * Measured (seed 1, t48, seat 1): the town was told the balanced ordering, the
   * seat then slotted a card worth three bushels to it, and the same arm told it
   * the hammers four commands later.
   */
  focused: Set<number>;
  /**
   * How many times each piece already under orders has been **asked again**
   * this turn (`reaskTheMarch`), and the sitting's fourth piece of memory —
   * `focused`' sibling, keyed by unit id and bounded by `driver.reaskPerTurn`.
   *
   * It counts the *ask* rather than the order, because the ask is what costs:
   * a settler's arm scores every legal hex in its search radius and a spade's
   * builds the improvement plan, and the answer is very often silence — the
   * piece is walking to exactly the hex the arm would name again. A piece asked
   * once has had this turn's question; the board's next move is next turn's.
   *
   * A `Map` rather than a `Set` because the knob is a count and a sheet may set
   * it above one: the bound is "how many times a piece is re-asked in a turn",
   * and a register that could only say *whether* would be a knob with two
   * settings pretending to be a number.
   */
  reasked: Map<number, number>;
  /**
   * The dug-in pieces `wakeTheCampaign` has already called back this turn, and
   * since batch BP8 the ones `wakeTheHunt` has asked.
   *
   * A march that cannot take its first step leaves the trench standing, so
   * without this the arm would give the same piece the same order again on
   * the next ask, for ever. Membership only; nothing iterates it.
   */
  called: Set<number>;
  /**
   * The sleeping workers `wakeIdleWorker` has already asked this turn (batch
   * BP8), and since bot batch BP9 the sleeping settlers `wakeIdleSettler` has
   * asked. Membership only; nothing iterates it. A piece whose answer is to
   * sleep on costs one ask a turn and no more.
   */
  roused: Set<number>;
  /**
   * **The camps the hunt is about this turn** (batch BP8, `wakeTheHunt`), read
   * once at the first ask: the camps that are this seat's business whose force
   * is short and can be made whole, and the camps whose force is whole. Only a
   * pre-filter on who is asked again; the answer is still the soldier's arm on
   * the live board.
   */
  hunt: { short: { col: number; row: number }[]; whole: { col: number; row: number }[] } | null;
  /**
   * The towns whose levy menu this seat has weighed this turn and found
   * nothing worth taking (`levyDecision`, the bot levy batch). Membership
   * only; nothing iterates it.
   *
   * A town's levy is weighed after every command, because housekeeping is,
   * and each weighing asks the simulation which piece a levy would raise. A
   * town with nothing worth taking keeps that answer until the seat sits down
   * again, as a pointed town keeps its focus (`focused`). A town with a levy
   * worth taking is not remembered, so it is taken on a later ask if a better
   * town went first.
   */
  levyWeighed: Set<number>;
  /**
   * **The seat's books for this turn** (batch BP1, `docs/flags.md` (ooooooo)
   * P2): the net gold a turn and the army's wages, read once when the sitting
   * first asks (`seatBooks`) and then shared by the context, the disband arm and
   * the soldier forecast. The disband arm used to price every town in the
   * empire before every decision to read one number, which the audit measured
   * at 13.4% of a late turn. Later readings in the turn move the net by what the
   * wages have done since (`netNow`), so a unit disbanded or bought still
   * counts.
   */
  books: SeatBooks | null;
  /** How many times this sitting has read its books. One, by construction; the tests count it. */
  booksRead: number;
  /**
   * **The escort plan, at the board's revision it was read at** (bot batch
   * BP11, `escortPlan`). Every soldier's decision asks it, so it is read once
   * for each revision of the board rather than once for each soldier.
   */
  escorts: { revision: number; plan: EscortPlan } | null;
  /**
   * The escort orders `walkWithSettlers` has sent this turn, as
   * `unit>col,row` (bot batch BP11). Membership only. Each order is sent at
   * most once a turn, so the arm cannot send the same order to a piece that
   * did not move, which the driver would stop the seat for.
   */
  escortOrders: Set<string>;
  /**
   * **The worker guards for this turn, read at the first ask** (bot batch
   * BP13, `guardPlan`). The hostiles do not move inside a seat's turn, so one
   * reading a sitting is the reading of the turn.
   */
  guards: GuardPlan | null;
  /** The guard orders `guardWorkers` has sent this turn, as `unit>col,row`. Membership only. */
  guardOrders: Set<string>;
  /**
   * **The workers that stepped back from a threat this turn** (bot batch BP13c;
   * `docs/flags.md`, the bullet "BP13c"). A worker in this set stays where it
   * stepped to until the next sitting: `workerCommand` sends it no march.
   * BP13b found that of 52 step-backs, 12 were ordered out again in the same
   * turn and 7 ended the turn on the hex they fled. The guard plan is read once
   * a sitting, and a worker that reached its town read no threat there, so it
   * walked back to work. Membership only; nothing iterates it.
   */
  steppedBack: Set<number>;
  /**
   * **The threat to each hex a worker of the seat might walk to, this sitting**
   * (bot batch BP15, `threatenedTarget`), by tile index. Read at the first ask,
   * by the guard plan's own reading (`workerThreat`), and kept for the sitting:
   * the hostiles do not move inside the seat's turn, the guard plan's bargain.
   * Lookup only; nothing iterates it.
   */
  hexThreats: Map<number, GuardThreat | null>;
  /**
   * **The beeline's table, kept while the seat's research stands still** (bot
   * batch BP15, stage 2; `techGoalTable`). The context it was read on, the
   * research it was read for (`beelineKey`), and the table.
   */
  beeline: {
    ctx: ValueContext;
    key: string;
    table: TechGoalTable;
    /** The road that comes before the aim, or `null` when nothing does. See `techGoalTable`. */
    first: TechId[] | null;
    stage: string;
  } | null;
  /**
   * **The phases of the sitting that have had their say** (bot batch BP16,
   * stage B; `sittingPhases.ts`). A phase is asked at each decision until it
   * has nothing more to do, and then it is closed: it is not asked again in
   * the sitting unless an event re-opens it (`REOPENS`). Diplomacy was the
   * first phase closed this way (stage A, the audit's T2: 4,564 and 6,293 asks
   * a game for 44 and 64 answers).
   *
   * Papers from other seats are still answered at once: every paper standing
   * for this seat was sent in an earlier sitting, so it is on the table when
   * this one begins. What waits a turn is listed with the events, in
   * `docs/bot-priorities.md` ("The order of a sitting").
   */
  closed: Set<SittingPhase>;
  /** The seat's print at its last decision, for the events (`seatPrint`). */
  print: SeatPrint | null;
  /**
   * **Each bank's kept "nothing to buy"** (bot batch BP16, the audit's T3;
   * `bankSpend`): the key it was read under (the purse, the reserve, the
   * running routes) and the sitting's `routeOffer` record at that moment, or
   * `null` while the bank has not answered nothing before a gate.
   */
  spendQuiet: Record<BankCurrency, { key: string; routeOffer: BotSitting['routeOffer'] } | null>;
}

/** A fresh sitting for one seat's turn. The driver and the stepper open these. */
export function botSitting(playerId: number): BotSitting {
  return {
    playerId,
    ctx: null,
    ctxRoutes: 0,
    routeOffer: null,
    reaims: 0,
    focused: new Set<number>(),
    reasked: new Map<number, number>(),
    called: new Set<number>(),
    roused: new Set<number>(),
    hunt: null,
    levyWeighed: new Set<number>(),
    books: null,
    booksRead: 0,
    escorts: null,
    escortOrders: new Set<string>(),
    guards: null,
    guardOrders: new Set<string>(),
    steppedBack: new Set<number>(),
    hexThreats: new Map<number, GuardThreat | null>(),
    beeline: null,
    closed: new Set<SittingPhase>(),
    print: null,
    spendQuiet: { gold: null, faith: null, culture: null },
  };
}

/**
 * **The marks of a sitting that bound what it asks again** (bot batch BP16,
 * stage C1), as plain data: the pieces and towns already asked or ordered this
 * turn, the re-aims spent, and the phases closed.
 *
 * A seat plans its turn on a copy of the frozen board (`frozenBoard.ts`), and
 * the plan keeps these marks after each command. When the plan is cut, the
 * seat finishes its turn on the real board with a sitting that starts from the
 * marks the plan held at its last landed command (`resumedSitting`), so it does
 * not ask a piece again that the same sitting had already asked. Without them a
 * fresh sitting re-asked such a piece, met the order the plan had already
 * landed, and the driver's repeat guard stopped the seat (seed 2026, turn 70,
 * the first C1 games).
 *
 * The readings are not marks: the context, the books, the escort and guard
 * plans, the threats, the beeline's table, the hunt, the print and the spend
 * memo were read on the copy, so the live sitting reads them again.
 */
export interface SittingMarks {
  reaims: number;
  focused: number[];
  reasked: [number, number][];
  called: number[];
  roused: number[];
  levyWeighed: number[];
  escortOrders: string[];
  guardOrders: string[];
  steppedBack: number[];
  closed: SittingPhase[];
}

/** A copy of the sitting's marks, as they stand now. */
export function sittingMarks(sitting: BotSitting): SittingMarks {
  return {
    reaims: sitting.reaims,
    focused: [...sitting.focused],
    reasked: [...sitting.reasked],
    called: [...sitting.called],
    roused: [...sitting.roused],
    levyWeighed: [...sitting.levyWeighed],
    escortOrders: [...sitting.escortOrders],
    guardOrders: [...sitting.guardOrders],
    steppedBack: [...sitting.steppedBack],
    closed: [...sitting.closed],
  };
}

/**
 * A fresh sitting that carries these marks. `realId` gives the id a piece or
 * town has on the board the sitting will read: a copy's new id is mapped, and
 * a mark for an id with no mapping (a piece the plan made after its last landed
 * command) is dropped.
 */
export function resumedSitting(
  playerId: number,
  marks: SittingMarks,
  realId: (id: number) => number | null,
): BotSitting {
  const sitting = botSitting(playerId);
  const each = (ids: readonly number[], into: Set<number>): void => {
    for (const id of ids) {
      const real = realId(id);
      if (real !== null) into.add(real);
    }
  };
  // An escort or guard order is written `piece>col,row`.
  const orders = (keys: readonly string[], into: Set<string>): void => {
    for (const key of keys) {
      const at = key.indexOf('>');
      const real = realId(Number(key.slice(0, at)));
      if (real !== null) into.add(`${real}${key.slice(at)}`);
    }
  };
  sitting.reaims = marks.reaims;
  each(marks.focused, sitting.focused);
  for (const [id, count] of marks.reasked) {
    const real = realId(id);
    if (real !== null) sitting.reasked.set(real, count);
  }
  each(marks.called, sitting.called);
  each(marks.roused, sitting.roused);
  each(marks.levyWeighed, sitting.levyWeighed);
  orders(marks.escortOrders, sitting.escortOrders);
  orders(marks.guardOrders, sitting.guardOrders);
  each(marks.steppedBack, sitting.steppedBack);
  // A cut plan rebuilds its purchase priorities on the live board. An earlier
  // seat can make a purchase worthwhile without changing this seat's balance.
  for (const phase of marks.closed) {
    if (phase !== 'spending') sitting.closed.add(phase);
  }
  return sitting;
}

/**
 * The context this arm appraises against — the sitting's, or a fresh one.
 *
 * The seat guard is not defensive tidiness: a context carries the seat's own
 * tuning sheet, its treasury and its book, so handing seat 1's sitting to seat
 * 0's arm would be exactly the global `ValueContext.ai` exists to prevent.
 */
export function seatContext(state: GameState, player: Player, sitting?: BotSitting): ValueContext {
  if (sitting === undefined || sitting.playerId !== player.id) return valueContext(state, player);
  if (sitting.ctx === null) {
    sitting.ctx = valueContext(state, player, seatBooks(state, player, sitting), { seat: player.id });
    // The routes the book was read at, so the spend arm can tell a route hired
    // since (batch BP8, `nextRouteOffer`).
    sitting.ctxRoutes = runningRoutes(state, player.id);
  }
  return sitting.ctx;
}

/**
 * **The seat's books for its sitting**: read once, then kept (batch BP1, P2).
 * A caller with no sitting (a test, a puppet's pick) reads fresh books.
 */
function seatBooks(state: GameState, player: Player, sitting?: BotSitting): SeatBooks {
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  if (own !== null && own.books !== null) return own.books;
  const books = readSeatBooks(state, player.id, netGoldPerTurn(state, player.id));
  if (own !== null) {
    own.books = books;
    own.booksRead += 1;
  }
  return books;
}

/** The books as they read now: the net a turn, as given, and the army's wages. */
function readSeatBooks(state: GameState, playerId: number, net: number): SeatBooks {
  return { net, payroll: payrollOf(state, playerId) };
}

/**
 * **The site the expansion chain is about**, or `null` — `bot.ts`' half of
 * `SiteProbe`, handed to `chain.ts` rather than imported by it.
 *
 * The legal site whose ground pays most after the walk from the nearest town. The
 * straight distance stands for the walk here. A town that prices a settler of its
 * own asks for the route (`freeSitesFor`), and `expansion.siteSearchRadius` bounds
 * both.
 *
 * Ties are broken by map order, which is a fact about the board rather than about
 * the order a loop happened to visit hexes in.
 */
function nextTownChain(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): ExpansionChain | null {
  const ai = ctx.ai;
  // The row that founds, read off the marker and never off a name, and only
  // where the rules would actually let some town of this empire raise one.
  let settler: UnitTypeId | null = null;
  for (const id of UNIT_TYPE_IDS) {
    if (unitDef(id).foundsCity !== true) continue;
    if (!unitUnlocked(state, player, id)) continue;
    settler = id;
    break;
  }
  if (settler === null) return null;

  // Out of the context's own list (`ValueContext.sites`, bot batch BP10), which is
  // sorted nearest first and then in map order: the one whose ground pays most after the walk (step 5 of
  // `docs/plans/bot-decision-forecasts.md`), so a poor hex beside a town does not
  // stand for the whole country.
  let best: FoundingSite | null = null;
  let most = -Infinity;
  const stride = Math.max(1, unitDef(settler).movement);
  for (const site of ctx.sites) {
    const pays =
      explainTownAt(state, player, ctx, 0, explainSiteOutput(state, ctx, site.tile)).total *
      delayDiscount(Math.ceil(site.distance / stride), ctx);
    if (pays <= most) continue;
    most = pays;
    best = site;
  }
  if (best === null) return null;

  const probe = siteProbe(state, player, ctx, best.tile, best.distance, {
    // The escort question, asked of the *site* exactly as the settler's own arm
    // asks it (`marchToSite`): a settler with nothing walking beside it will not
    // walk to a hex something hostile is standing near.
    dangerous:
      nearestHostile(state, player, best.tile.col, best.tile.row, ai.war.escortRadius) !== null &&
      !escortAvailable(state, player),
  });
  return expansionChain(state, player, ctx, probe, {
    id: settler,
    walking: countOwnedAndQueued(state, player.id, settler) > 0,
  });
}

/** The chain's reading of one site: the settle table's score, the walk, the escort and the meters. */
function siteProbe(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  tile: Tile,
  distance: number,
  escort: { dangerous: boolean },
  turns?: number,
): SiteProbe {
  const lines = explainFoundingCost(state, player.id, tile);
  return {
    tile: { col: tile.col, row: tile.row },
    score: explainSiteValue(state, ctx.realm, ctx, tile).total,
    distance,
    ...(turns === undefined ? {} : { turns }),
    output: explainSiteOutput(state, ctx, tile),
    dangerous: escort.dangerous,
    costs: {
      authority: -foldMeter(foundingCostLines(lines, 'authority')),
      happiness: -foldMeter(foundingCostLines(lines, 'happiness')),
    },
  };
}

/**
 * **What a settler raised or bought in this town is worth** (bot batch BP10;
 * the user, 2026-11-15: *"aren't we having the bot look at it's available
 * settle locations to determine whether to make a settler?"*), as the terms the
 * queue's settler row and the faith purchase both fold.
 *
 * The bot raises a settler only for a site no other settler of the seat is for:
 * the free site within the search radius that pays most (`freeSitesFor`), after
 * the claims of every settler the seat has standing, marching or queued
 * (`freeSiteForTown`, `settlerSites.ts`). The claims are read off the live
 * board, so a second town that chooses a build in the same turn sees the
 * settler the first one queued. With such a site the settler is the next town
 * there, priced as the expansion chain prices a town: the town, the engines it
 * joins and the walk from this town, less what founding would spend. The
 * falloff counts every settler already for a site as a town held, because the
 * town this one founds comes after theirs. Without a site it is worth nothing.
 *
 * Since bot batch BP12 it is also worth nothing while a settler of the seat
 * sleeps in a town within the search radius of this one with no soldier coming
 * for it (`settlerWaitingNear`): that settler cannot move, and a new one raised
 * here would wait for the same ground. The user's rule: a settler that waits
 * must not be a reason to build another.
 *
 * It reads the chain's settler and its meter floor, and nothing of the chain's
 * steps. Before BP10 the row read the chain's share of whatever step was left,
 * which was the escort's when a settler already stood (BP9's open fault).
 */
function settlerTerms(state: GameState, player: Player, city: City, ctx: ValueContext): ValueTerm[] {
  const chain = ctx.expansion;
  if (chain === null) {
    return [{ label: 'nowhere this empire could still put a town, so a settler has nothing to found', value: 0 }];
  }
  // A law that forbids founding (The Soldiers' Share) leaves a settler nothing to do.
  if (cardBehaviorRule(state, player.id, 'noFounding')) {
    return [{ label: 'this empire\'s laws forbid founding towns, so a settler has nothing to do', value: 0 }];
  }
  const radius = ctx.ai.expansion.siteSearchRadius;
  // **A settler that waits is no reason to raise another** (bot batch BP12;
  // the user's rule in `docs/flags.md` (ooooooo), the bullet "BP12").
  const waiting = settlerWaitingNear(state, player, city, radius, ctx);
  if (waiting !== null) return [{ label: settlerWaitingWords(waiting), value: 0 }];
  const centre = cityTile(state.map, city);
  const claims = siteClaims(state, player.id, ctx.sites, radius, true, (from, taken) => {
    const row = rankedSites(state, player, ctx, from, chain.settler).find(
      (site) => siteIsFree(state, site, taken) && foundingErrorAt(state, player.id, site) === null,
    );
    return row ?? null;
  });
  const sites = freeSitesFor(state, player, ctx, claims, centre, chain.settler);
  if (sites.length === 0) {
    const none = nearestFreeSite(state, player.id, ctx.sites, claims, centre, radius) === null;
    return [
      {
        label: none
          ? `every legal site within ${radius} hexes of ${city.name} already has a settler of this empire ` +
            'for it, so another has nothing to found'
          : `no free site within ${radius} hexes of ${city.name} has a route that a settler could walk now`,
        value: 0,
      },
    ];
  }
  // Every settler already for a site is a town on its way, so the falloff
  // prices this one as the town after them (`explainNextTown`). Every settler
  // the seat has standing, marching or queued spends its authority first, so
  // the authority below zero is priced after all of theirs (the ruling of
  // 2026-11-25), including a settler that has no site yet and waits.
  const settler = {
    id: chain.settler,
    walking: false,
    coming: claims.length,
    ahead: foundersOwnedAndQueued(state, player.id),
  };
  let best: ExpansionChain | null = null;
  const others: ValueTerm[] = [];
  for (const site of sites) {
    const distance = wrappedDistance(state.map, tileHex(centre), tileHex(site.tile));
    const probe = siteProbe(state, player, ctx, site.tile, distance, { dangerous: false }, site.turns);
    const priced = expansionChain(state, player, ctx, probe, settler);
    const better = best === null || priced.worth > best.worth;
    const loser = better ? best : priced;
    if (loser !== null) {
      others.push({
        label: `(the site at (${loser.site.tile.col},${loser.site.tile.row}) is worth ${round1(loser.worth)})`,
        value: 0,
      });
    }
    if (better) best = priced;
  }
  return [expansionShareTerm(best!), ...others];
}

/**
 * **The free sites that a settler raised in this town could be for**: the
 * `expansion.sitesPriced` whose ground pays most after the walk, and the nearest
 * one. Each has a route from the town, and the walk is the route's own turns.
 *
 * A site with something hostile near it is left out while the seat has no soldier
 * to walk with a settler, because the settler would wait (`marchToSite`).
 */
function freeSitesFor(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  claims: readonly SiteClaim[],
  centre: Tile,
  settler: UnitTypeId,
): { tile: Tile; turns: number }[] {
  const ai = ctx.ai;
  const ranked = rankedSites(state, player, ctx, centre, settler);
  const near = nearestFreeSite(state, player.id, ctx.sites, claims, centre, ai.expansion.siteSearchRadius);
  const guarded = escortAvailable(state, player);
  const walker = hypotheticalSettler(player.id, settler, centre);
  const found: { tile: Tile; turns: number }[] = [];
  const consider = (tile: Tile): void => {
    if (found.some((row) => row.tile === tile)) return;
    if (!siteIsFree(state, tile, claims) || foundingErrorAt(state, player.id, tile) !== null) return;
    if (!guarded && nearestHostile(state, player, tile.col, tile.row, ai.war.escortRadius) !== null) return;
    const route = findPath(state, walker, tile);
    if (route !== null) found.push({ tile, turns: pathTurns(state, walker, route) });
  };
  const most = Math.max(1, ai.expansion.sitesPriced);
  // A site that a search refuses costs a whole search, so the tries are bounded.
  for (let index = 0; index < ranked.length && index < most * 4 && found.length < most; index++) {
    consider(ranked[index]!);
  }
  if (near !== null) consider(near);
  return found;
}

/** The seat's sites in reach of one town, best first by what the town there pays after the walk. */
function rankedSites(state: GameState, player: Player, ctx: ValueContext, from: Tile, settler: UnitTypeId): Tile[] {
  const here = tileHex(from);
  const stride = Math.max(1, unitDef(settler).movement);
  const rows: { tile: Tile; pays: number }[] = [];
  for (const { tile } of ctx.sites) {
    const distance = wrappedDistance(state.map, here, tileHex(tile));
    if (distance > ctx.ai.expansion.siteSearchRadius) continue;
    const town = explainTownAt(state, player, ctx, 0, explainSiteOutput(state, ctx, tile)).total;
    rows.push({ tile, pays: town * delayDiscount(Math.ceil(distance / stride), ctx) });
  }
  // `ctx.sites` is nearest to a town first and then in map order, and the sort
  // keeps that order for a tie.
  return rows.sort((a, b) => b.pays - a.pays).map((row) => row.tile);
}

/** A settler standing in a town, for asking what the board's own routes would say. */
function hypotheticalSettler(playerId: number, type: UnitTypeId, at: Tile): Unit {
  const def = unitDef(type);
  return {
    id: -1,
    ownerId: playerId,
    type,
    col: at.col,
    row: at.row,
    hp: def.maxHp,
    movesLeft: def.movement,
    hasAttacked: false,
  };
}

/**
 * **A settler of the seat that waits near this town and cannot move**, or
 * `null` (bot batch BP12): one asleep in a town of the seat within `radius`
 * hexes of `city`, the town itself included, with no soldier coming for it in
 * the escort plan. Nearest first, then by id.
 *
 * A settler sleeps in a town only while it waits: for its escort on the way,
 * for a soldier when every site near it has something hostile near it, or for
 * a safe road (`settlerCommand`, `leaveTown`). One whose escort is on the way
 * will move, so it holds nothing back. One with no soldier coming cannot move,
 * and a settler raised near it would wait for the same ground and the same
 * soldiers. On BP12's trace about half the settlers started at turns 90 to 140
 * were started while a settler of the seat already slept in one of its towns,
 * most of them within about this radius (the plan file's section "BP12"). A
 * first version held back for any settler asleep in a town, and towns at turn
 * 100 read 7% lower over the 16 end-check seeds. The radius is the settler's own
 * search radius, so a town further off, with ground of its own, still raises
 * one.
 */
function settlerWaitingNear(
  state: GameState,
  player: Player,
  city: City,
  radius: number,
  ctx: ValueContext,
): { unit: Unit; town: City; distance: number } | null {
  const centre = getTileAt(state.map, city.col, city.row);
  if (!centre) return null;
  const from = tileHex(centre);
  let best: { unit: Unit; town: City; distance: number } | null = null;
  let plan: EscortPlan | null = null;
  for (const unit of state.units) {
    if (unit.ownerId !== player.id || unit.sleeping !== true) continue;
    if (unitDef(unit.type).foundsCity !== true) continue;
    const town = cityAt(state, unit.col, unit.row);
    if (town === undefined || town.ownerId !== player.id) continue;
    const there = getTileAt(state.map, town.col, town.row);
    if (!there) continue;
    const distance = wrappedDistance(state.map, from, tileHex(there));
    if (distance > radius) continue;
    if (best !== null && (distance > best.distance || (distance === best.distance && unit.id > best.unit.id))) continue;
    plan ??= pricedEscortPlan(state, player, ctx);
    if (plan.bySettler.has(unit.id)) continue;
    best = { unit, town, distance };
  }
  return best;
}

/** The escort plan the settler price reads, once for each revision of the board in a context. */
function pricedEscortPlan(state: GameState, player: Player, ctx: ValueContext): EscortPlan {
  return contextEscortPlan(state, player, ctx);
}

/**
 * **One escort plan for each revision of the board, and one route memo, for
 * each context** (bot batch BP13). Keyed on the context's site list
 * (`ValueContext.sites`), because the plan reads only that and the sheet
 * (`ctx.ai`), and because the two contexts that ask in one sitting share it:
 * the sitting's context, and the one `valueContext` is still building when the
 * want book prices a settler (`settlerTerms`). Before BP13 each of the two
 * kept a plan of its own, so the price and the arms could read the same plan
 * twice at one revision.
 *
 * **A plan whose inputs have not moved is the same plan** (`escortPlanInputs`):
 * a new revision is read again only when one of them has.
 */
const CONTEXT_PLANS = new WeakMap<
  readonly FoundingSite[],
  { revision: number; inputs: number[]; spare: number[]; plan: EscortPlan | null; routes: RouteMemo; keep: EscortKeep }
>();
function heldPlan(player: Player, ctx: ValueContext) {
  let held = CONTEXT_PLANS.get(ctx.sites);
  if (held === undefined) {
    held = { revision: -1, inputs: [], spare: [], plan: null, routes: routeMemo(player.id), keep: escortKeep() };
    CONTEXT_PLANS.set(ctx.sites, held);
  }
  return held;
}
function contextEscortPlan(state: GameState, player: Player, ctx: ValueContext): EscortPlan {
  const held = heldPlan(player, ctx);
  if (held.plan !== null && held.revision === state.revision) return held.plan;
  held.revision = state.revision;
  // Written into the spare buffer and compared, so an ask allocates nothing.
  const inputs = escortPlanInputs(state, player, held.routes, held.spare);
  if (held.plan === null || !sameNumbers(inputs, held.inputs)) {
    held.plan = readEscortPlan(state, player, ctx, held.routes, held.keep);
  }
  held.spare = held.inputs;
  held.inputs = inputs;
  return held.plan;
}

function sameNumbers(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index++) if (a[index] !== b[index]) return false;
  return true;
}

/** Small numbers for unit types in `escortPlanInputs`. Equality only. */
const INPUT_CODES = new Map<string, number>();
function inputCode(text: string): number {
  let held = INPUT_CODES.get(text);
  if (held === undefined) {
    held = INPUT_CODES.size;
    INPUT_CODES.set(text, held);
  }
  return held;
}

/**
 * **Everything the escort plan reads, as numbers** (bot batch BP13), for a
 * context whose sheet (`ctx.ai`) and site list (`ctx.sites`) are fixed. Two
 * revisions with the same numbers give the same plan, so a command that moves
 * none of them (a build, a focus, a card, a worker's spade, a piece put to
 * sleep) keeps it. These are all of `readEscortPlan`'s inputs:
 *
 *   - every hex's owner, road and feature, every town, every piece of another
 *     seat, the pairs at war, the deals that open a border and the turn
 *     (`boardEpoch`): the routes, the site rules, the meeting hexes and the
 *     threat to a town read these;
 *   - where each of the seat's own pieces stands, and its type: who stands on
 *     a hex (the stacking cap at a meeting hex, a goal or a landing, a soldier
 *     on a settler's hex);
 *   - for each settler and each field soldier, also its health and health
 *     stamp, movement left, sleep and march: the plan reads these of no other
 *     piece (`freeEscort` refuses anything else at its first line, and the
 *     garrison counts only field soldiers);
 *   - which of the seat's towns are in unrest (`garrisonOwed`), the camps (a
 *     camp's door), the empire's bonus to a piece's health (`unitHealthBonus`)
 *     and the threat weights (`threatWeights`, read by `cityIsThreatened`).
 */
function escortPlanInputs(state: GameState, player: Player, routes: RouteMemo, out: number[]): number[] {
  out.length = 0;
  out.push(boardEpoch(routes, state), unitHealthBonus(state, player.id), -1);
  for (const unit of state.units) {
    if (unit.ownerId !== player.id) continue;
    out.push(unit.id, inputCode(unit.type), unit.col, unit.row);
    const def = unitDef(unit.type);
    if (def.foundsCity !== true && !isFieldSoldier(def)) continue;
    const path = unit.path ?? [];
    out.push(unit.hp, unit.stamp?.hp ?? 0, unit.movesLeft, unit.sleeping === true ? 1 : 0, path.length);
    for (const cell of path) out.push(cell.col, cell.row);
  }
  out.push(-2);
  for (const city of state.cities) if (city.ownerId === player.id && city.unrest !== undefined) out.push(city.id);
  out.push(-3);
  for (const camp of state.camps) out.push(camp.col, camp.row);
  out.push(-4, ...threatWeights(state, player));
  return out;
}

/** The sentence a settler row or a purchase prints when a settler already waits near the town. */
function settlerWaitingWords(waiting: { unit: Unit; town: City; distance: number }): string {
  const where = waiting.distance === 0 ? waiting.town.name : `${waiting.town.name}, ${waiting.distance} hexes off`;
  return (
    `${unitLabel(waiting.unit)} already waits in ${where}, with no soldier coming to walk with it, ` +
    'so a settler raised here now would wait for the same ground'
  );
}

/** Could any town of this empire raise this row today? The simulation's gate. */
function unitUnlocked(state: GameState, player: Player, id: UnitTypeId): boolean {
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    if (buildError(state, player.id, 'unit', id, city) === null) return true;
  }
  return false;
}

/**
 * **Is anything of this empire's already in a position to walk a settler out?**
 *
 * True when a settler of the seat already has a soldier on its hex (`coverOn`),
 * or when the seat has a soldier it could spare for an escort (`freeEscort`).
 * Since bot batch BP11 the escort is a soldier on the settler's own hex, and
 * the escort plan (`escortPlan`) sends it; this is the expansion chain's coarse
 * reading of whether the seat would have to *raise* one.
 */
function escortAvailable(state: GameState, player: Player): boolean {
  const ai = aiFor(player);
  const stride = settlerStride();
  for (const unit of state.units) {
    if (unit.ownerId !== player.id) continue;
    if (unitDef(unit.type).foundsCity === true) {
      if (coverOn(state, player, unit) !== null) return true;
      continue;
    }
    if (freeEscort(state, player, ai, unit, stride)) return true;
  }
  return false;
}

/**
 * What a soldier of this type is worth **bought** for this town — `null` only
 * for a piece this empire would never buy at all.
 *
 * The clauses of `unitRoleValue`'s soldier branch that a purse cares about: a
 * town standing empty, and the levy already standing behind it. A bought piece is
 * a wall that walks away and the queue is where an army is raised — what the
 * treasury is for is the emergency, and `threat.garrisonValue` is the number the
 * queue's own branch charges for it. The strength half is `explainSoldier`, the
 * same fold, so the two arms cannot drift.
 *
 * **The garrison is a term, not a door** (batch X13, `docs/flags.md` (sss)).
 * This used to answer `null` the moment the town held its garrison, and a `null`
 * here does not merely rank a row low — it takes the row **out of the want
 * book**, so a one-town empire with a warrior at home had no gold want in the
 * world and `priceOf` fell back on "nothing this empire could buy". The price of
 * a coin swung six-fold between the turn the garrison was met and the turn it
 * was not, and every gold-paying row and every tech that unlocks one swung with
 * it. So the shortfall is a **labelled share** of `threat.garrisonValue` that
 * reads nought when the garrison is met: the soldier keeps its own field value,
 * the row stays in the book to be compared against, and an empire that already
 * holds its towns simply prefers something else — which is a comparison, and
 * this bot's whole discipline is that a threshold is a comparison.
 *
 * **The levy is charged here too**, and that is the other half of the same
 * conversion. The faith bank has priced a bought soldier as *its worth less the
 * levy already standing* since batch X3 (`faithRowTerms` → `levyTerm`), for the
 * reason its own docblock gives: a soldier's worth is a reading that already
 * knows how many this empire holds, so the count is a **charge rather than a
 * door**. The purse was the one arm still using a door, and taking the door away
 * without putting the charge in its place left the treasury as the only way to
 * raise an army that nothing at all was counting — measured at twice the levy in
 * standing soldiers by turn 100, with the science and the buildings paying for
 * it. Same reading (`levyReading`), same shape, same words the queue and the
 * bank print, so the three arms cannot disagree about how big an army is.
 *
 * The `null`s that remain are feasibility rather than taste, and they are one
 * predicate: `isFieldSoldier`, the same reading `garrisonAt` counts by. A piece
 * that cannot hold a town cannot be bought to hold one — a civilian, a hull
 * (a system this bot has no opinion about at all, and `unitRoleValue` refuses it
 * in the same words), and, since batch X13, a **ranger**. The ranger is the new
 * name on that list and it belongs there for the batch's own reason: if a scout
 * standing in a town is not a garrison, then a scout bought for a town is not a
 * garrison either. It matters because this fold is `explainSoldier` and nothing
 * else — none of the three brakes the queue's explorer branch puts on a ranger
 * (the opening premium, the decay, the glut charge) is here — so a purse that
 * could answer "scout" would buy the cheapest strength on the roster for ever,
 * which is symptom (3) of the audit bought with coin instead of hammers.
 */
function garrisonWorth(
  city: City,
  id: UnitTypeId,
  ctx: ValueContext,
  army: ArmySupport,
  levy: LevyReading,
  held: number,
): Appraisal | null {
  const def = unitDef(id);
  if (!isFieldSoldier(def)) return null;
  // A town in unrest is owed at least `military.unrestGarrison` (batch WC1).
  const wanted = garrisonOwed(ctx.ai, city);
  const short = wanted <= 0 ? 0 : Math.max(0, Math.min(1, (wanted - held) / wanted));
  const soldier = explainSoldier(id, ctx);
  // The town's own floor first: a town short of its garrison buys its defender
  // whatever the books say, as the build arm trains it (`unpaidSoldier`).
  const unpaid = short > 0 ? null : wageRefusal(id, army, ctx.ai);
  return appraise([
    nest('what this soldier is worth', soldier),
    {
      label:
        short >= 1
          ? 'its town is standing empty'
          : short > 0
            ? `its town holds ${held} of the ${wanted} it wants`
            : `its town already holds its garrison (${held} of ${wanted})`,
      value: ctx.ai.threat.garrisonValue * short,
    },
    {
      label:
        `this empire wants ${round1(levy.wanted)} soldier${levy.wanted === 1 ? '' : 's'} and holds ` +
        `${levy.held} — ${round1(levy.standing * 100)}% of a levy already standing (${levy.note})`,
      // The slope is `military.levySurplusSlope` (E1a), one knob for the three
      // readers of the same charge; one is the old unit slope.
      value: -soldier.total * levy.standing * ctx.ai.military.levySurplusSlope,
    },
    ...(unpaid === null ? [] : [{ label: `× 0: ${unpaid}`, value: 0, op: 'mul' as const }]),
  ]);
}

/**
 * **The soldier this seat would raise next**, for the want book's wage row
 * (batch BP1, P2): the strongest field soldier its capital could start today,
 * with what it is worth (`explainSoldier`) and the wage it would draw. `null`
 * for a seat with no capital or no soldier it can raise.
 *
 * Asked of the capital alone, which is a bound on compute: the book asks it
 * once, and a roster walk through `buildError` in every town would be a walk of
 * the whole roster per town to name one row. Ties go to roster order.
 */
function recruitFor(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): { name: string; wage: number; worth: Appraisal } | null {
  const capital = capitalCityOf(state, player.id);
  if (capital === undefined) return null;
  let best: { id: UnitTypeId; strength: number } | null = null;
  for (const id of UNIT_TYPE_IDS) {
    if (!limitedSoldier(id)) continue;
    if (buildError(state, player.id, 'unit', id, capital) !== null) continue;
    const def = unitDef(id);
    const strength = Math.max(def.combatStrength, def.rangedStrength ?? 0);
    if (best === null || strength > best.strength) best = { id, strength };
  }
  if (best === null) return null;
  return { name: unitDef(best.id).name, wage: unitUpkeep(best.id), worth: explainSoldier(best.id, ctx) };
}

/**
 * What this empire's treasury gains and loses per turn, **as the simulation
 * reads it** — `foldEmpireRates` (`cities.ts`), which is the very fold
 * `collectYields` banks and a `pays` rate prices against.
 *
 * Asked rather than reimplemented, and that is the whole point: the collapse
 * Entry LIX found (both seats at −125💰 a turn by t160) is invisible to a bot
 * that estimates its own income, because the estimate would be wrong in exactly
 * the places the real books are — the four `explainEmpireGold` lines, the debt
 * percentage, the meters' staging. There is one set of books and the bot reads
 * them.
 *
 * **Asked once a sitting** (batch BP1): `seatBooks` is its one caller, and it
 * keeps the answer on the sitting for the rest of the seat's turn.
 */
function netGoldPerTurn(state: GameState, playerId: number): number {
  return readEmpireRates(state, playerId).goldPerTurn ?? 0;
}

/**
 * The standing maintenance bill: what `explainEmpireGold` is charging this
 * empire, as a positive figure.
 *
 * The negative lines only — roads, units, buildings — because what a reserve is
 * cover *for* is the bill, not the net. An empire whose connections happen to
 * cover its army this turn still owes the army next turn, and a reserve sized
 * off the net would be a reserve that vanished the moment a caravan arrived.
 */
function upkeepBill(state: GameState, playerId: number): number {
  let bill = 0;
  for (const line of explainEmpireGold(state, playerId)) {
    if (line.gold < 0) bill -= line.gold;
  }
  return bill;
}

/**
 * How much dearer a coin is than the weight table says — 1 in a healthy empire,
 * rising to `weights.debtAversion` in one that is bleeding.
 *
 * **The collapse lever** (design ledger Entry LIX, finding 1), and one number
 * doing two jobs on purpose: it multiplies the value of a gold *gain*, so a
 * market outbids a library once the books turn, and it multiplies the cost of an
 * ongoing gold *bill*, so a maintained building stops looking free. Two knobs
 * could disagree about how bad the debt is; one cannot.
 *
 * The ramp is linear over `solvency.strainSpan` below `healthyIncome`, and an
 * empire actually in arrears is pinned at full aversion however its income
 * reads — a treasury below the floor is not a trade-off, it is a fact.
 *
 * **The opening grace.** A fresh empire has one town, no market, no caravan and
 * no roads to maintain: its net gold reads as a deficit because *nothing has
 * been built yet*, not because anything is wrong, and the ramp pinned every seat
 * at full aversion by turn six of every game — twenty turns of a bot appraising
 * like a bankrupt. So while the treasury is at or above `solvency.graceTreasury`
 * **and** the game is younger than `solvency.graceTurns` **and** the books are
 * not actually falling, the pressure is 1.
 *
 * "Not actually falling" is read off the one cheap trajectory the bot honestly
 * has: `netGoldPerTurn ≥ 0`. A bot has no memory between calls (the creed's
 * first clause) and cannot difference the treasury across turns without one, so
 * a *rate* is the reading — and it is the right one anyway, because a
 * non-negative rate is exactly the statement "the treasury is not falling".
 *
 * It answers a **note beside the number** rather than a bare number, so the feed
 * can print a 1 that was decided rather than merely arrived at. The note changes
 * no fold: it is a label.
 */
function goldPressure(
  state: GameState,
  player: Player,
  /**
   * The books, read once by the caller. It is a parameter rather than a reading
   * of its own because `valueContext` now needs the very same number three times
   * over (the pressure, the wage cover, the saving rate) and
   * `foldEmpireRates` prices every town in the empire to answer.
   */
  net: number,
): { value: number; note: string } {
  const ai = aiFor(player);
  const { healthyIncome, strainSpan, arrearsTreasury, graceTreasury, graceTurns } = ai.solvency;
  const aversion = Math.max(1, ai.weights.debtAversion);
  if (player.gold < arrearsTreasury) return { value: aversion, note: '' };
  if (net >= healthyIncome) return { value: 1, note: '' };
  if (player.gold >= graceTreasury && state.turn < graceTurns && net >= 0) {
    return {
      value: 1,
      note: `early grace: ${player.gold} in hand at turn ${state.turn}, and the books are not falling`,
    };
  }
  const span = Math.max(1, strainSpan);
  const strain = Math.min(1, (healthyIncome - net) / span);
  return { value: 1 + (aversion - 1) * strain, note: '' };
}

/**
 * The reserve: what this bot never spends, **sized off the standing bill and
 * nothing else** — `solvency.reserveTurnsOfUpkeep` turns of the real
 * maintenance bill, so cover grows with what there is to cover.
 *
 * `spending.goldReserve`'s flat hundred coins is gone with the rest of the
 * spending knobs (the audit's finding 2): it was a hundred whether the empire
 * owed five a turn or a hundred and twenty-five, which is a reserve that stops
 * meaning anything at exactly the scale it starts mattering. It survives as the
 * *want* the book carries (`wageReserveRow`) — a hold row every purchase is
 * measured against — and as the hard cover `bankSpend` still asks, because a
 * score can always be outweighed and a treasury at zero is a fact rather than a
 * trade-off.
 */
function goldReserveFor(state: GameState, player: Player): number {
  // Asked on every decision through `bankSpend`. The bill is `explainEmpireGold`, one
  // of the lines of `readEmpire`, so it sits on that reading's clock and for its reason
  // (`stepIsSeen`, `movement.ts`). `reserveTurnsOfUpkeep` is the seat's own sheet.
  return slateMemo(state, 'economy', 'botGoldReserve', String(player.id), () => {
    const ai = aiFor(player);
    const turns = Math.max(0, ai.solvency.reserveTurnsOfUpkeep);
    return Math.floor(turns * upkeepBill(state, player.id));
  });
}

// There was a debt charge here (`withDebtCharge`, Commerce batch T9): a
// purchase that ran the treasury below zero was charged the science and culture
// the debt would cost. Only Letters of Credit lets a purchase go below zero, and
// since batch R1 the card also lifts that loss down to its own floor, the lowest
// a purchase may leave (`arrearsFloor`, `upkeep.ts`). No purchase can pay it, so
// the charge and its reading went.

/**
 * Count nearby combat units once for the empire and once for each city they threaten.
 * A wall protects its own city, while army planning needs the empire total.
 * The existing radius and diplomatic weights apply to both readings.
 */
function cityThreatReading(state: GameState, player: Player): { total: number; towns: ReadonlyMap<number, number> } {
  const ai = aiFor(player);
  const weights = threatWeights(state, player);
  const cities = citiesOf(state, player.id).map(city => ({
    id: city.id,
    hex: tileHex(getTileAt(state.map, city.col, city.row)!),
  }));
  const towns = new Map<number, number>(cities.map(city => [city.id, 0]));
  let total = 0;
  for (const unit of state.units) {
    const weight = weights[unit.ownerId] ?? 1;
    if (weight <= 0 || !isCombatant(unitDef(unit.type))) continue;
    const tile = getTileAt(state.map, unit.col, unit.row);
    if (tile === undefined) continue;
    const hex = tileHex(tile);
    let near = false;
    for (const city of cities) {
      if (wrappedDistance(state.map, hex, city.hex) > ai.threat.radius) continue;
      towns.set(city.id, towns.get(city.id)! + weight);
      near = true;
    }
    if (near) total += weight;
  }
  return { total, towns };
}

/**
 * **What one combat piece of each seat counts for in this seat's threat**,
 * indexed by seat id (batch BP1, P1): nothing for its own, one for the wild and
 * for an empire at war with it, and `threat.peaceShare` times the neighbour's
 * lean toward a war on this seat (`declarationLean`, `diplomacy.ts`) for an
 * empire at peace. The readers count a piece whose owner has no seat at all as
 * one, as the old count did: it is not a peaceful neighbour.
 *
 * Kept on the revision clock, `townsAreHeld`'s bargain: the threat count and the
 * disband arm's threatened-town test both ask it, and the lean reads the
 * neighbour's army and this seat's, which an accepted command can move.
 */
function threatWeights(state: GameState, player: Player): readonly number[] {
  return slateMemo(state, 'revision', 'botThreatWeights', String(player.id), () => {
    const share = Math.max(0, aiFor(player).threat.peaceShare);
    const weights: number[] = [];
    for (const other of state.players) {
      if (other.id === player.id || other.eliminated) weights[other.id] = 0;
      else if (atWar(state, player.id, other.id)) weights[other.id] = 1;
      // An independent town never attacks first.
      else if (other.independent !== undefined) weights[other.id] = 0;
      else weights[other.id] = share === 0 ? 0 : share * declarationLean(state, other, player);
    }
    return weights;
  });
}

/**
 * **This seat's war plans and its recent fighting** (bot batch BP4,
 * `docs/flags.md` (ooooooo) B2). The user asked that the bonuses for killing
 * follow the bot's inclination to go to war, so the kill and capture riders read
 * their rates off this (`occasionRate`, `value.ts`) and not off one figure for
 * every seat.
 *
 *   · **The plans**: whether the seat is at war with another empire now, and
 *     otherwise its largest lean toward a war on a rival (`declarationLean`, the
 *     first clause of its own declaration, read with its own sheet). A tall or
 *     zealot seat, whose bar cannot be reached, leans at nearly nothing.
 *   · **The army it would march**: the soldiers spare of the garrisons its towns
 *     are owed (`strikeForce`), the force the declaration itself reads.
 *   · **The fighting**: the war losses the game keeps (`Player.warLosses`,
 *     `src/sim/warLosses.ts`). Each record names who destroyed or took the piece
 *     or town, so this seat's kills and captures are the records on the other
 *     seats' lists, and its own losses are the records on its list. Read over the
 *     last `score.recentTurns` turns, never more than the loss window the records
 *     are kept for, and never more than the turns played.
 *
 * Kept on the revision clock, `threatWeights`' bargain: the lean reads both
 * armies, and an accepted command can move either.
 */
function warOutlook(state: GameState, player: Player): WarOutlook {
  return slateMemo(state, 'revision', 'botWarOutlook', String(player.id), () => {
    const ai = aiFor(player);
    const atWar = atWarWithAnybody(state, player.id);
    let lean = 0;
    if (!atWar) {
      for (const other of realPlayers(state)) {
        if (other.id === player.id || other.eliminated) continue;
        lean = Math.max(lean, declarationLean(state, player, other));
      }
    }
    const span = Math.max(
      1,
      Math.min(Math.floor(ai.score.recentTurns), lossTurnsCounted(), Math.max(1, state.turn)),
    );
    let kills = 0;
    let towns = 0;
    let losses = 0;
    for (const other of realPlayers(state)) {
      for (const loss of other.warLosses ?? []) {
        if (state.turn - loss.turn >= span) continue;
        if (other.id === player.id) {
          if (loss.kind === 'unit') losses += 1;
        } else if (loss.by === player.id) {
          if (loss.kind === 'town') towns += 1;
          else kills += 1;
        }
      }
    }
    return {
      atWar,
      lean,
      spare: strikeForce(state, player, ai).spare,
      kills: kills / span,
      towns: towns / span,
      losses: losses / span,
    };
  });
}

/**
 * **What this seat has actually sighted of the wild and of its enemies** — the
 * one fog-honest reading in this file (ruled 2026-09-04).
 *
 * Two counts, because they are two different kinds of fact and the fog answers
 * them differently:
 *
 *   · **Camps** are charted, `isExploredBy`. A camp is a fixed thing on the
 *     ground: a seat that has walked past a hill knows the camp on it is there,
 *     and it stops knowing when somebody burns the camp out — at which point the
 *     camp is not in `state.camps` at all and drops out of this count by
 *     construction. That is `discoveredCamps`' reading in `statecraft.ts`
 *     exactly, which is the precedent this borrows rather than a second opinion
 *     about what a chart remembers. The one dishonesty left is a camp that
 *     *spawned* on charted ground the seat has since walked away from; it is
 *     small, it is stated, and closing it wants a sim-side camp memory, which is
 *     a schema decision rather than a bot one.
 *   · **Hostile pieces** are seen, `isVisibleTo`. A piece is a thing that moves
 *     and the simulation keeps no memory of one — `citySightings` remembers
 *     towns and nothing else — so "I saw a column here forty turns ago" is not
 *     a fact this seat holds, and inventing it would be the omniscient read
 *     wearing a coat.
 *
 * "Hostile" is `atWar` — the wild always, a nation only while a war is actually
 * on. That is `nearestHostile`'s predicate and it is the right one here for its
 * reason: a neighbour's army walking past at peace is a fact about the world,
 * not a reason to raise a levy, and counting it would make every seat arm
 * against every seat it ever met.
 *
 * Hoisted once per decision on `ValueContext.sighted`, `threatLevel`'s bargain:
 * the wanted-army arithmetic is asked once per candidate row of every town.
 */
function sightedThreat(state: GameState, player: Player): { camps: number; hostiles: number } {
  let camps = 0;
  for (const camp of state.camps) {
    if (isExploredBy(state, player.id, camp.col, camp.row)) camps += 1;
  }
  let hostiles = 0;
  for (const unit of state.units) {
    if (unit.ownerId === player.id) continue;
    if (!isCombatant(unitDef(unit.type))) continue;
    if (!atWar(state, player.id, unit.ownerId)) continue;
    if (!isVisibleTo(state, player.id, unit.col, unit.row)) continue;
    hostiles += 1;
  }
  return { camps, hostiles };
}

/**
 * The **levy** — how many soldiers this empire wants standing, how many it
 * holds, and how many it is short — moved whole into `campaign.ts` by batch X1
 * of `docs/audit/bot-pass-2.md` (`levyReading`, and `sightedArmyWanted` with
 * it). The chain asks it too now, and `chain.ts` may not import this file; the
 * leaf's own docblock carries the three sentences and the argument.
 */

/**
 * The nearest town of this empire within `threat.radius` of a hex, or `null`.
 *
 * Shared by the threat count and the camp hunt, which is the point: "near one of
 * my towns" is one question, and a camp beside a town and a raider beside a town
 * are the same fact read twice. The two ask it at different reaches — a raider
 * inside `threat.radius` is an emergency, a camp inside `military.campHuntRadius`
 * is an errand — so the reach is the caller's and the *question* is shared.
 *
 * The reach is a required parameter rather than a default now that it is a
 * *seat's* number: a default read off a module global would be the balanced
 * seat's radius applied to a warmonger's question.
 */
function nearOwnCity(
  state: GameState,
  player: Player,
  col: number,
  row: number,
  within: number,
): { city: City; distance: number } | null {
  const from = getTileAt(state.map, col, row);
  if (!from) return null;
  const here = tileHex(from);
  let best: { city: City; distance: number } | null = null;
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    const distance = wrappedDistance(state.map, here, tileHex(tile));
    if (distance > within) continue;
    if (best === null || distance < best.distance) best = { city, distance };
  }
  return best;
}

// --- the one entry point ----------------------------------------------------

/**
 * The single next command this seat wants, or `null` when it is content to end
 * the turn.
 *
 * The order of concerns is the order the *interface* uses to nag a human
 * (`firstBlocker`), because those are exactly the decisions a seat is not
 * allowed to hand over without: an offer on the table, an idle piece, a town
 * building nothing, an unaimed science pool. Reusing that fold rather than
 * re-listing the debts here means a new blocker kind stops this switch
 * compiling, which is the point of a discriminated union.
 *
 * Between the offers and the board sits **spending**, which `firstBlocker` knows
 * nothing about because a full treasury blocks nothing at all. That is exactly
 * why it has to be here: gold and faith have no automatic sink in this game, so
 * a bot that only answered blockers would end a hundred turns rich, unbuilt and
 * losing. It goes ahead of the units and the queues because a purchase changes
 * what those decisions are about — a granary bought at noon is a granary the
 * town's citizens are already working around.
 *
 * When nothing is owed there is still *housekeeping* — four decisions that block
 * End Turn by design and would therefore never be reached by a bot that only
 * answered blockers: a banked charter (Entry XV makes adoption bankable), a card
 * standing outside a slot that fits it, **a town building a city project when
 * something else is worth more** (`projectIdleCommand`), and **re-aiming the beeline**
 * when the world changes class.
 *
 * And ahead of the purse sits the **arrears** arm, because a seat whose treasury
 * has gone under is not in a position to buy anything and the one thing it can
 * do about it that pays off this turn is stop paying a wage (`disbandCommand`).
 */
export function nextBotCommand(
  state: GameState,
  playerId: number,
  sitting?: BotSitting,
): Command | null {
  const decision = nextBotDecision(state, playerId, sitting);
  return decision === null ? null : decision.command;
}

/**
 * **The same answer, with its reasons still attached** — and the only place the
 * policy actually lives.
 *
 * `nextBotCommand` is one line over this, which is the whole discipline: there
 * is no second path a spectator could be shown that the game does not walk.
 * Every arm below returns a `BotDecision` carrying the candidates it weighed and
 * the labelled arithmetic behind each score, and every one of those numbers is
 * folded by `foldTerms` rather than described beside a separate computation —
 * see `decision.ts`. A commentary that is *not* the computation is a commentary
 * that drifts, and this bot exists to be criticised.
 *
 * Some arms weigh nothing: a worker takes the first improvement the rules will
 * accept, a prophet plants where it can. Those still report a candidate list —
 * everything they tried, in the order they tried it, each carrying the
 * simulation's own refusal — because "what the rules would not let me do" is
 * most of what a seat's turn actually consists of, and it is invisible in a
 * command log.
 */
export function nextBotDecision(
  state: GameState,
  playerId: number,
  sitting?: BotSitting,
): BotDecision | null {
  // **A decision is a reader at rest** (bot batch BP9, fault 1). The bot only
  // reads, and it asks between commands, never inside one, so every reading it
  // takes may lean on the economy clock. `readingAtRest` tells the card
  // evaluator so, and the `empireYield` count then folds an empire once rather
  // than once a town. The answers are the same.
  //
  // **A decision writes nothing** (bot batch BP14), so two more scopes keep
  // readings for the length of one decision: the search fields of each board
  // (`withFieldsHeld`, `pathfind.ts`) and the card and effect prices on each
  // context (`inDecision`, `decisionMemo.ts`). Each keeps an answer only where
  // asking again would give the same one; their docblocks say why.
  return withFieldsHeld(() => inDecision(() => decideAtRest(state, playerId, sitting)));
}

/** `decideNext`, asked inside the reader-at-rest scope. */
function decideAtRest(state: GameState, playerId: number, sitting?: BotSitting): BotDecision | null {
  return readingAtRest(() => decideNext(state, playerId, sitting));
}

/** `nextBotDecision`'s body, asked inside the reader-at-rest scope. */
function decideNext(
  state: GameState,
  playerId: number,
  sitting?: BotSitting,
): BotDecision | null {
  const player = playerById(state, playerId);
  if (!player) return null;
  // The three seats a bot never drives, and each for its own reason: the wild is
  // not a nation (`realPlayers` is the register), an eliminated seat has nothing
  // to act with, and a seat that has ended its turn has said so.
  if (player.barbarian || player.eliminated) return null;
  if (hasEndedTurn(state, playerId)) return null;
  if (state.winnerId !== null) return null;
  const workChoice = greatWorkChoice(state, player, aiFor(player));
  if (workChoice !== null) return workChoice;
  // The muster roll's mark for this turn (batch BP1): the first decision of a
  // turn writes down the next entity id, so the disband arm can tell a unit
  // raised in the last few turns from an old one. See `musterRoll.ts`.
  markMusterTurn(state);

  // **A sitting runs in phases** (bot batch BP16, stage B; `sittingPhases.ts`).
  // A caller with no sitting of this seat's (a test asking one question, a
  // puppet's pick) has nowhere to keep which phases are done, so it is asked
  // every arm in the order before this batch (`theOldPass`).
  const own = sitting !== undefined && sitting.playerId === playerId ? sitting : null;
  if (own === null) return theOldPass(state, player, sitting);
  return phasedDecision(state, player, own);
}

/**
 * **One decision of a sitting, in phases** (bot batch BP16, stage B). The order
 * of a sitting, read from top to bottom (`docs/bot-priorities.md`, "The order
 * of a sitting"):
 *
 *   1. the events since the seat's last decision open again the phases they
 *      name (`REOPENS`);
 *   2. the first phases in order (`FIRST_PHASES`: diplomacy, spending), each
 *      asked until it has nothing more to do and then closed;
 *   3. the loop (`theLoop`): the turn's blockers and the arms that move pieces;
 *   4. the last phases in order (`LAST_PHASES`: research, the council,
 *      housekeeping), asked once the loop has nothing, the same way;
 *   5. nothing: the sitting ends, and the driver sends the seat's End Turn.
 *
 * After a last phase answers, the next decision asks the loop again before
 * it, as the order before the phases did: a card seated or a town pointed can
 * change what a piece would do. Every arm keeps its own logic and sentences;
 * this changes only when an arm is asked.
 */
function phasedDecision(state: GameState, player: Player, sitting: BotSitting): BotDecision | null {
  const print = seatPrint(state, player);
  if (sitting.print !== null) {
    for (const event of eventsBetween(sitting.print, print)) {
      for (const phase of REOPENS[event]) {
        if (sitting.closed.delete(phase)) tallyOne(phaseTally.reopened, `${event}>${phase}`);
      }
    }
  }
  sitting.print = print;
  const blocker = firstBlocker(state, player.id, awakeTrenches(state, player.id));
  const phases = (list: readonly SittingPhase[]): BotDecision | null => {
    for (const phase of list) {
      if (sitting.closed.has(phase)) continue;
      const answer = askPhase(phase, state, player, sitting, blocker);
      if (answer !== null) return answer;
      sitting.closed.add(phase);
    }
    return null;
  };
  const first = phases(FIRST_PHASES);
  if (first !== null) return first;
  const moved = theLoop(state, player, sitting, blocker);
  if (moved !== null) return moved;
  const last = phases(LAST_PHASES);
  if (last !== null) return last;
  if (sittingEndCheck()) checkTheEnd(state, player, sitting);
  return null;
}

/**
 * Keep awake fortified units out of the ordinary blocker queue. A wounded
 * unit that keeps healing has no new command and would hide later blockers.
 *
 * The simulation still wakes these units when enemies appear. Bots reconsider
 * them through the campaign and camp routines. Fortified ranged units also get
 * a direct attack check, so a city archer does not depend on a march to fire.
 * Waking alone does not require a unit to leave its defensive position.
 */
function awakeTrenches(state: GameState, playerId: number): { skippedUnitIds: Set<number> } | undefined {
  let ids: Set<number> | undefined;
  for (const unit of state.units) {
    if (unit.ownerId !== playerId || unit.dugIn !== 'awake') continue;
    (ids ??= new Set<number>()).add(unit.id);
  }
  return ids === undefined ? undefined : { skippedUnitIds: ids };
}

/**
 * Does a town of this seat wait for its build? The blocker's own rule
 * (`turnBlockers.ts`): an empty queue, in a town not in unrest.
 */
function townAwaitsItsBuild(state: GameState, player: Player): boolean {
  return state.cities.some(
    (city) => city.ownerId === player.id && city.unrest === undefined && city.queue.length === 0,
  );
}

/** One arm asked inside a sitting, counted by name (`phaseTally`). */
function ask(name: string, arm: () => BotDecision | null): BotDecision | null {
  tallyOne(phaseTally.asked, name);
  const answer = arm();
  if (answer !== null) tallyOne(phaseTally.answered, name);
  return answer;
}

/**
 * **One phase's arms, in order**: the first answer, or `null` when the phase has
 * nothing more to do this sitting.
 *
 *   · **research**: a seat with no plan chooses one (the research blocker), and
 *     the beeline is re-aimed (`reaimBeeline`, bounded by
 *     `driver.reaimsPerTurn`).
 *   · **diplomacy**: `diplomacyDecision`, first of the board's business for the
 *     reason it always was: a surprise war is legal, so a declaration taken now
 *     is one this turn's soldiers act on.
 *   · **the council**: an offer standing on the empire (a discovery, an Order or
 *     Doctrine draft, a belief, a great person), the wager and the census, a
 *     banked charter, a levy, an Order into an empty chair, and a better
 *     arrangement of the chairs.
 *   · **spending**: arrears first (`disbandCommand`: a seat under water stops
 *     paying a wage before it buys anything), then the banks (`spendCommand`).
 *   · **housekeeping**: a surplus soldier retired for a citizen, a town building
 *     a project when something else is worth more, a town held back from growth or let grow again when the seat
 *     has no spare happiness (`happinessHoldCommand`), and where a town's people
 *     stand (`focusCommand`).
 */
function askPhase(
  phase: SittingPhase,
  state: GameState,
  player: Player,
  sitting: BotSitting,
  blocker: TurnBlocker | null,
): BotDecision | null {
  switch (phase) {
    case 'research': {
      if (greatWorkOpen(state) && player.beads.length < aiFor(player).greatWork.beadsWanted) {
        return ask('greatWorkResearch', () => greatWorkResearch(state, player, aiFor(player)));
      }
      if (player.researching === null) {
        const chosen = ask('blocker:research', () => researchCommand(state, player.id, sitting));
        if (chosen !== null) return chosen;
      }
      return ask('reaimBeeline', () => reaimBeeline(state, player, sitting));
    }
    case 'diplomacy':
      return ask('diplomacy', () => projectionWar(state, player, aiFor(player)) ?? diplomacyDecision(state, player, seatContext(state, player, sitting)));
    case 'council': {
      if (blocker !== null && (isOfferBlocker(blocker) || blocker.kind === 'wager' || blocker.kind === 'census')) {
        const answer = ask(`offer:${blocker.kind}`, () => answerBlocker(state, player, blocker, sitting));
        if (answer !== null) return answer;
      }
      const sc = player.statecraft;
      if (sc.pendingGovernment !== undefined) return ask('adoption', () => adoptionDecision(state, player, sitting));
      const reform = ask('reform', () => reformDecision(state, player));
      if (reform !== null) return reform;
      const levied = ask('levy', () => levyDecision(state, player, sitting));
      if (levied !== null) return levied;
      const slotted = ask('slotting', () => slottingDecision(state, player, () => seatContext(state, player, sitting)));
      if (slotted !== null) return slotted;
      return ask('reslot', () => reslotDecision(state, player, () => seatContext(state, player, sitting)));
    }
    case 'spending': {
      const workPurchase = ask('greatWorkSpending', () => greatWorkSpending(state, player, aiFor(player)));
      if (workPurchase !== null) return workPurchase;
      const cut = ask('disband', () => disbandCommand(state, player, sitting));
      if (cut !== null) return cut;
      return ask('spend', () => spendCommand(state, player, sitting));
    }
    case 'housekeeping': {
      const workFunding = ask('greatWorkFunding', () => greatWorkFunding(state, player, aiFor(player)));
      if (workFunding !== null) return workFunding;
      const retired = ask('retire', () => retireCommand(state, player, sitting));
      if (retired !== null) return retired;
      const idle = ask('projectIdle', () => projectIdleCommand(state, player, sitting));
      if (idle !== null) return idle;
      // **A town's focus is chosen for its build** (bot batch BP10), so the
      // focus waits while a town of the seat has no build. This phase comes
      // after the loop, which answers an empty queue first, so it waits only
      // for a town the loop could not give a build. Before the phases the
      // empty queues were answered before the focus arm, for the same reason.
      const held = ask('happinessHold', () => happinessHoldCommand(state, player, sitting));
      if (held !== null) return held;
      if (townAwaitsItsBuild(state, player)) return null;
      return ask('focus', () => focusCommand(state, player, sitting));
    }
    default: {
      const never: never = phase;
      void never;
      return null;
    }
  }
}

/**
 * **The loop** (bot batch BP16, stage B): what needs an answer once the five
 * phases are done, asked at every decision, because one piece's move changes
 * the next piece's best move.
 *
 *   · the turn's first blocker: an offer that appeared in the sitting, an idle
 *     piece, an idle cart, a town with an empty queue (a sleeping worker is
 *     asked before a town chooses its build, bot batch BP13c), the research
 *     plan, the rites;
 *   · then, in housekeeping's old order: a sleeping worker, the escorts, the
 *     guards, a sleeping settler, the campaign's dug-in pieces, the hunt's, and
 *     the marches asked again.
 *
 * **Which pieces are asked.** Each of these arms asks a piece at most once a
 * turn (`called`, `roused`, `reasked`, `guardOrders`, `escortOrders`), and that
 * is the "asked since it last changed" mark per piece. The one exception is the
 * campaign's stay answer, which BP9 found must be asked again after another
 * piece moves. A mark per arm (skip an arm that answered nothing while the
 * seat's pieces, towns, wars and cards stand as it read them) was built and
 * measured: it skipped 5 asks of each arm in five games of 100 turns, because
 * nearly every decision of the loop sends a unit or town order, which clears
 * it. It cost more to read than it saved, so it was taken out.
 */
function theLoop(state: GameState, player: Player, sitting: BotSitting, blocker: TurnBlocker | null): BotDecision | null {
  const ranged = ask('fortifiedRangedAttack', () => fortifiedRangedAttack(state, player, sitting));
  if (ranged !== null) return ranged;
  if (blocker !== null) {
    if (blocker.kind === 'cityProduction') {
      const spade = ask('wakeIdleWorker:beforeBuild', () => wakeIdleWorker(state, player, sitting));
      if (spade !== null) return spade;
    }
    const answer = ask(`blocker:${blocker.kind}`, () => answerBlocker(state, player, blocker, sitting));
    if (answer !== null) return answer;
  }
  const spade = ask('wakeIdleWorker', () => wakeIdleWorker(state, player, sitting));
  if (spade !== null) return spade;
  const escorts = ask('walkWithSettlers', () => walkWithSettlers(state, player, sitting));
  if (escorts !== null) return escorts;
  const guards = ask('guardWorkers', () => guardWorkers(state, player, sitting));
  if (guards !== null) return guards;
  const rousted = ask('wakeIdleSettler', () => wakeIdleSettler(state, player, sitting));
  if (rousted !== null) return rousted;
  const called = ask('wakeTheCampaign', () => wakeTheCampaign(state, player, sitting));
  if (called !== null) return called;
  const hunted = ask('wakeTheHunt', () => wakeTheHunt(state, player, sitting));
  if (hunted !== null) return hunted;
  return ask('reaskTheMarch', () => reaskTheMarch(state, player, sitting));
}

/**
 * **The end check** (bot batch BP16, stage B; `setSittingEndCheck`). At the end
 * of a sitting the old full pass is asked on a copy of the sitting, and what it
 * would still have done is counted (`phaseTally.endFound`). The copy keeps the
 * sitting's per-piece and per-town bounds, so it asks what the old order would
 * have asked at this point; it opens every phase again, diplomacy included.
 * Restore the harness memories afterward. Reading the focus choices can
 * change them, and this diagnostic must not affect a later decision.
 */
function checkTheEnd(state: GameState, player: Player, sitting: BotSitting): void {
  const memory = readHarnessMemory(state);
  try {
    phaseTally.endChecks += 1;
    const found = theOldPass(state, player, copyOfSitting(sitting));
    if (found !== null) {
      tallyOne(phaseTally.endFound, `${found.command.type}: ${found.summary.replace(/\d+/g, 'N').slice(0, 70)}`);
    }
  } finally {
    adoptHarnessMemory(state, memory);
  }
}

/** A copy of a sitting whose sets and maps the old pass may write without touching the real one. */
function copyOfSitting(sitting: BotSitting): BotSitting {
  return {
    ...sitting,
    focused: new Set(sitting.focused),
    reasked: new Map(sitting.reasked),
    called: new Set(sitting.called),
    roused: new Set(sitting.roused),
    levyWeighed: new Set(sitting.levyWeighed),
    escortOrders: new Set(sitting.escortOrders),
    guardOrders: new Set(sitting.guardOrders),
    steppedBack: new Set(sitting.steppedBack),
    hexThreats: new Map(sitting.hexThreats),
    closed: new Set<SittingPhase>(),
    spendQuiet: { ...sitting.spendQuiet },
  };
}

/**
 * **Every arm, in the order before bot batch BP16's stage B.** Asked by a caller
 * with no sitting of this seat's, and by the end check on a copy of a sitting.
 */
function theOldPass(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  const workPurchase = greatWorkSpending(state, player, aiFor(player));
  if (workPurchase !== null) return workPurchase;
  const workWar = projectionWar(state, player, aiFor(player));
  if (workWar !== null) return workWar;
  const playerId = player.id;
  const blocker = firstBlocker(state, playerId, awakeTrenches(state, playerId));
  // **An offer outranks a purse.** The four drafts are decisions the reducer is
  // holding open — the reducer refuses them from a seat that has ended its turn
  // — so they are answered before anything else is considered.
  if (blocker !== null && isOfferBlocker(blocker)) {
    const answer = answerBlocker(state, player, blocker, sitting);
    if (answer !== null) return answer;
  }
  // **Arrears outrank appetite.** A seat whose treasury has gone under is not in
  // a position to buy anything, and the one thing it can do about it that does
  // not need a turn to pay off is stop paying a wage. See `disbandCommand`.
  const cut = disbandCommand(state, player, sitting);
  if (cut !== null) return cut;

  const purchase = spendCommand(state, player, sitting);
  if (purchase !== null) return purchase;

  // **What this seat has to say to somebody else**, and it is asked *before* the
  // board for one reason: a surprise war is legal (the ruling, section 2), so a
  // declaration taken now is a declaration this turn's soldiers get to act on.
  // Every arm of it is monotone — a war cannot be declared twice, an offer that
  // already stands is refused, an answered paper leaves the table — which is
  // what lets it sit ahead of the blockers without threatening the driver's
  // loop. See `src/ai/diplomacy.ts`. The swap arm asks a bot receiver's own
  // reading of a paper (bot batch BP13).
  //
  // Asked every time here: a sitting closes it in its own phase
  // (`phasedDecision`), and a copy for the end check opens it again.
  const abroad = diplomacyDecision(state, player, seatContext(state, player, sitting));
  if (abroad !== null) return abroad;

  const ranged = fortifiedRangedAttack(state, player, sitting);
  if (ranged !== null) return ranged;

  if (blocker !== null) {
    // **A sleeping worker is asked before a town chooses its build** (bot
    // batch BP13c; the user, 2026-11-17: *"the fix should be to wake villagers
    // before deciding to build new ones"*). The idle units come before the
    // empty queues in `firstBlocker`, but a sleeping worker raises no blocker,
    // and `housekeeping` asked it only after every town had chosen. The price
    // of a new worker counts its charges either way (`explainWorkerCraving`);
    // asking it first puts it to work before the town decides.
    if (blocker.kind === 'cityProduction') {
      const spade = wakeIdleWorker(state, player, sitting);
      if (spade !== null) return spade;
    }
    const answer = answerBlocker(state, player, blocker, sitting);
    if (answer !== null) return answer;
  }
  return housekeeping(state, player, sitting);
}

/**
 * Is this blocker one of the four **offers** — a decision sitting on the empire
 * that no other seat can answer?
 *
 * The split matters for one reason: the reducer refuses `chooseDiscovery`,
 * `chooseOrder`, `chooseBelief` and `chooseGreatPerson` from a seat that has
 * ended its turn, so those four have to be answered before this bot does
 * anything it might spend its whole command budget on. The other three
 * (`idleUnit`, `cityProduction`, `research`) are nags, not doors.
 */
function isOfferBlocker(blocker: TurnBlocker): boolean {
  return (
    blocker.kind === 'discovery' ||
    blocker.kind === 'statecraft' ||
    blocker.kind === 'religion' ||
    blocker.kind === 'greatPerson'
  );
}

/**
 * What this seat sends about one piece of unfinished business.
 *
 * Every arm ends in a command the simulation has already agreed to, or in
 * `null` — and `null` here means "this bot has nothing legal to offer", which
 * the driver reports rather than swallows.
 */
function answerBlocker(
  state: GameState,
  player: Player,
  blocker: TurnBlocker,
  sitting?: BotSitting,
): BotDecision | null {
  const playerId = player.id;
  switch (blocker.kind) {
    case 'discovery': {
      const ctx = seatContext(state, player, sitting);
      return discoveryDecision(state, player, ctx, (type) => {
        const home = capitalCityOf(state, player.id);
        const role = home && unitRoleValue(state, player, home, type, ctx, buildImprovementPlan(state, player, ctx));
        return role ? { total: role.value, terms: role.terms } : { total: 0, terms: [] };
      });
    }
    case 'statecraft':
      return blocker.what === 'order'
        ? orderDecision(state, player, () => seatContext(state, player, sitting))
        : doctrineDecision(state, player, () => seatContext(state, player, sitting));
    case 'religion':
      return beliefDecision(state, player, () => seatContext(state, player, sitting));
    case 'greatPerson':
      return greatPersonDecision(state, player, sitting);
    // **The figure's row retired with the deck** (batch L6a) and its blocker
    // with the screens (L6b): a leader is two abilities live from turn one, so
    // there is no arm here because there is no longer a discriminant to name.
    case 'wager':
      return wagerDecision(state, player, sitting);
    case 'census':
      return censusDecision(state, player);
    case 'idleUnit':
      return unitCommand(state, player, blocker.unitId, sitting);
    // **The cart that came home** (R4, 2026-09-09), and it is the same arm the
    // idle-unit blocker uses. A caravan stopped raising `idleUnit` when
    // `unitAwaitsOrders` went quiet for the whole class, so without this the one
    // wagon this bot already owns would stand in a town for ever while the want
    // book refused to hire another beside it (`RouteOutlook.idle` — an idle cart
    // takes the next slot, so a hired one would only wait behind it). The arm
    // itself is unchanged: `unitCommand` routes a trader to `traderCommand`,
    // which sends it on the best pair the rules will take or stands it down.
    case 'idleTrader':
      return unitCommand(state, player, blocker.unitId, sitting);
    case 'cityProduction':
      return cityCommand(state, player, blocker.cityId, sitting);
    case 'research':
      return researchCommand(state, playerId, sitting);
    // **Renew rites** (batch RT1) is a prompt for a human at a screen, and a
    // player may pass it. The bot passes it without acting: `null` here sends
    // `nextBotDecision` on to its housekeeping, and the reducer never refuses
    // an `endTurn` for it, so a headless game cannot stall on it. It is the
    // last blocker, so passing it never hides another from the bot. The bot
    // starts rites through its own spending (`spendCommand`), as before.
    case 'renewRites':
      return null;
    default: {
      // The aliased-discriminant exhaustiveness idiom, as the reducer uses it: a
      // new blocker kind is a compile error here rather than a seat that quietly
      // cannot end its turn.
      const never: never = blocker;
      void never;
      return null;
    }
  }
}

/** Choose the wager track whose forecast reaches the most marks. */
function wagerDecision(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  if (milestonePickNeeded(state, player.id)) {
    const offer = milestoneOffer(state, player.id)!;
    const choices = appraiseMilestoneWagers(state, player.id, seatContext(state, player, sitting).ai.wager, offer);
    const best = choices[0]!;
    return { kind: 'draft', command: { type: 'chooseWager', playerId: player.id, index: best.index, age: offer.age },
      subject: seatName(state, player.id), summary: `Choose ${wagerMetricText(best.metric).name}. The forecast is ${round1(best.projected)}, which reaches ${best.beads} of its 3 marks.`,
      candidates: choices.map((choice) => ({
        label: wagerMetricText(choice.metric).name, score: choice.score, chosen: choice === best,
        terms: [{ label: `Forecast ${round1(choice.projected)} from ${round1(choice.now)} now. It reaches ${choice.beads} marks, and the next is ${round1(choice.goal)}.`, value: choice.score }],
      })),
    };
  }
  return null;
}

/**
 * **Closes the book on the census, immediately** (`docs/wager.md` §10/§6).
 *
 * The one blocker with nothing to appraise, and it never gains one: bots read
 * the true board every turn, so a page telling them where they stand tells them
 * nothing they did not already price. What it *is* is a door the driver's loop
 * must be able to walk through — the answer is strictly monotone (`censusSeen`
 * only rises, and the census it names is already taken), which is what keeps the
 * loop finite.
 *
 * The line it reports names the figure and this seat's place in it, because the
 * spectator's feed is the one surface a bot's own reasoning is read off, and
 * "why did this seat send that" should never be a mystery even when the answer
 * is "there was nothing to decide".
 */
function censusDecision(state: GameState, player: Player): BotDecision | null {
  const record = censusBlocker(state, player.id);
  if (record === null) return null;
  const place = record.rows.findIndex((row) => row.playerId === player.id);
  return {
    kind: 'draft',
    command: { type: 'dismissCensus', playerId: player.id },
    subject: seatName(state, player.id),
    summary:
      place < 0
        ? 'Files the census away — this bot reads the board itself.'
        : `Files the census away — it stands ${place + 1} of ${record.rows.length}.`,
    candidates: unweighed(['Close the book']),
  };
}

/**
 * The two decisions that block nothing and are therefore never surfaced by
 * `firstBlocker`: claiming a banked charter, and putting a held Order into a
 * slot that fits it.
 *
 * Both are strictly monotone, which is what keeps the driver's loop finite: an
 * adoption deletes the offer it answered, and a slotting fills a slot that was
 * empty. Neither can be proposed twice about the same thing.
 */
function housekeeping(
  state: GameState,
  player: Player,
  sitting?: BotSitting,
): BotDecision | null {
  const workFunding = greatWorkFunding(state, player, aiFor(player));
  if (workFunding !== null) return workFunding;
  if (player.statecraft.pendingGovernment !== undefined) return adoptionDecision(state, player, sitting);
  const reform = reformDecision(state, player);
  if (reform !== null) return reform;
  // **A worker asleep while ground waits** (batch BP8, P6). See `wakeIdleWorker`.
  // Asked before the town on a conversion re-decides its build below (bot batch
  // BP13c), for the reason the empty queue's clause in `decideNext` gives.
  const spade = wakeIdleWorker(state, player, sitting);
  if (spade !== null) return spade;

  // **A town building a project when something else is worth more**, which
  // blocks nothing, so `firstBlocker` cannot see it. See `projectIdleCommand`.
  const idle = projectIdleCommand(state, player, sitting);
  if (idle !== null) return idle;

  // **The escorts keep up** (bot batch BP11), before any settler is asked again:
  // a soldier left behind by its settler walks after it before the wild moves,
  // and a settler whose escort waits beside its town steps out. See
  // `walkWithSettlers`.
  const escorts = walkWithSettlers(state, player, sitting);
  if (escorts !== null) return escorts;

  // **The guards go to their workers** (bot batch BP13): a soldier asleep or
  // dug in is sent to a worker in danger, and let go when the danger passes.
  // See `guardWorkers`.
  const guards = guardWorkers(state, player, sitting);
  if (guards !== null) return guards;

  // **A settler asleep beside a town it could have founded** — the audit's
  // idle-settler finding, closed in batch 4. See `wakeIdleSettler`.
  const rousted = wakeIdleSettler(state, player, sitting);
  if (rousted !== null) return rousted;

  // The sleeping workers were asked at the top (bot batch BP13c).

  // **The campaign wakes its own army** — the trench's sibling of the arm above,
  // and the finding W1 could not have been built without. See `wakeTheCampaign`.
  const called = wakeTheCampaign(state, player, sitting);
  if (called !== null) return called;

  // **The hunt wakes its own pieces** (batch BP8, P5): a dug-in soldier near a
  // camp is asked again whether a force is gathering there. See `wakeTheHunt`.
  const hunted = wakeTheHunt(state, player, sitting);
  if (hunted !== null) return hunted;

  // **The march, re-asked** — the third arm of the same family (X7), and the
  // one that covers every piece the other two do not: a settler or a spade
  // walking a route it was given on a board that has since moved. See
  // `reaskTheMarch`.
  const reasked = reaskTheMarch(state, player, sitting);
  if (reasked !== null) return reasked;

  // **Re-aiming the beeline**, which blocks nothing and is therefore never
  // surfaced by `firstBlocker`: a plan laid in peacetime is still the plan when
  // a column arrives, and a bot that only answered blockers would research
  // pottery while its capital was stormed. `researchCommand` sends nothing when
  // the plan already is the goal's closure, so this is silent on every turn the
  // world has not changed class — an argument about one goal, which is why it
  // goes through `reaimBeeline`: two goals that displace each other displaced
  // each other four hundred times in one turn before batch 9 bounded it.
  const beeline = reaimBeeline(state, player, sitting);
  if (beeline !== null) return beeline;

  // **A citizen spent on a levy**, and **a surplus soldier retired for a
  // citizen** (the bot levy batch). Both block nothing. They come before the
  // focus, because a levy changes how many people a town has to place. See
  // `levyDecision` and `retireCommand`.
  const levied = levyDecision(state, player, sitting);
  if (levied !== null) return levied;
  const retired = retireCommand(state, player, sitting);
  if (retired !== null) return retired;

  // A route has no term since batch TR2, so there is no renewal to decide here
  // and no route this seat would cancel: a hired route runs until something
  // ends it, and an idle cart is re-sent through the `idleTrader` blocker.

  // **Where a town's people stand** — the hammer price's own arm (batch 6). It
  // blocks nothing, so `firstBlocker` cannot see it, which is what makes it
  // housekeeping's; and it is last, because a focus is worth a hammer or two a
  // turn and everything above it is worth a building.
  // **A seat with no spare happiness stops favouring food** (the ruling of
  // 2026-11-25). Asked before the focus arm, which leaves such a seat's towns
  // to it. See `happinessHoldCommand`.
  const held = happinessHoldCommand(state, player, sitting);
  if (held !== null) return held;
  const focus = focusCommand(state, player, sitting);
  if (focus !== null) return focus;

  const slotted = slottingDecision(state, player, () => seatContext(state, player, sitting));
  if (slotted !== null) return slotted;

  // **The arrangement, improved** (batch 8) — last, and after the empty chairs
  // are filled: a card on the bench and a chair standing open is the cheaper
  // move, and this is the one that costs a seal. See `reslotDecision`.
  return reslotDecision(state, player, () => seatContext(state, player, sitting));
}

/**
 * **Claims the charter the seat has banked** — the face whose signature, plus
 * what its held cards would be worth in the slots it opens, prices highest
 * (`adoptionTable`). `null` when no charter is banked.
 */
function adoptionDecision(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  const sc = player.statecraft;
  if (sc.pendingGovernment === undefined) return null;
  const faces = adoptionTable(state, player, sc.pendingGovernment.options, () => seatContext(state, player, sitting));
  return {
    kind: 'draft',
    command: { type: 'adoptGovernment', playerId: player.id, choiceIndex: faces.index },
    subject: seatName(state, player.id),
    summary:
      `Claims the charter it has banked as ${cardName(sc.pendingGovernment.options[faces.index]!)} — ` +
      'its own signature, plus what this empire’s held cards would be worth in the slots it opens.',
    candidates: faces.candidates,
  };
}

/**
 * **The beeline, re-aimed at most `driver.reaimsPerTurn` times a turn.**
 *
 * `researchCommand`'s idempotence argument is about one goal: it sends nothing
 * when the plan already *is* that goal's expansion, so the very next ask is
 * silent. What it does not cover is two goals that displace each other. The
 * incumbent carries `priorities.switchMargin` as a **multiplication**, so two
 * chains whose remaining worth has gone negative each make the other look better
 * the moment it holds the plan — and the seat swaps A for B for A for B until
 * the command budget cuts it off. Measured on the standard board at turn ninety
 * -four: three hundred and ninety-two `chooseResearch` commands in one turn, and
 * seventy per cent of the whole game's thinking spent on them.
 *
 * The bound is the sitting's, and it is a bound rather than a repair: nothing
 * here decides *which* goal is right, and the first re-aim of the turn goes out
 * exactly as it always did. What cannot happen any more is a second one on a
 * board the seat's own order is the only thing that changed. The research
 * blocker — a seat holding no plan at all — is a different door
 * (`answerBlocker`) and is deliberately not capped, or a seat could be left
 * unable to end its turn.
 *
 * A caller with no sitting (the tests that ask `nextBotCommand` directly) keeps
 * the old unbounded behaviour, which is the same bargain `seatContext` makes.
 */
function reaimBeeline(
  state: GameState,
  player: Player,
  sitting?: BotSitting,
): BotDecision | null {
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  if (own !== null) {
    const budget = Math.max(0, aiConfigFor(player.persona, player.id).driver.reaimsPerTurn);
    if (own.reaims >= budget) return null;
  }
  const beeline = researchCommand(state, player.id, sitting);
  if (beeline === null) return null;
  if (own !== null) own.reaims += 1;
  return beeline;
}

/**
 * **A seat with no spare happiness stops favouring food** (the user's ruling of
 * 2026-11-25, `docs/flags.md`, "After the three-state bot comparison": "the
 * cities should de-prioritize food when there isn't spare happiness right?").
 *
 * It reads `happinessRoom` (`citizen.ts`): the meter less what the citizens due
 * at the end of this turn will demand. It gives one order at a time, and every
 * order is `setCitizenFocus`: the focus and the avoid-growth mark a player sets
 * in the town's focus pane. There are three steps:
 *
 *   1. **Growth is held where the meter has no room for it.** When the room is
 *      below nought, this turn's growth puts the meter below zero. A town due
 *      to grow is told to avoid growth when its next citizen is worth less than
 *      the loss it causes. The citizen's worth is the ground and the science it
 *      brings (`explainCitizen` less its keep). The loss is what the deficit
 *      rule takes for one more point below zero (`explainDeficitLoss`), with no
 *      band. The town whose citizen is worth least is held first. A citizen
 *      worth more than its loss still arrives.
 *   2. **Food is not favoured.** While the room holds less than one more
 *      citizen, every town on the balanced or the food sheet moves to the
 *      production or the gold sheet, whichever scores higher at the seat's
 *      prices (`nonFoodSheet`). A town that cannot feed itself on either keeps
 *      its sheet.
 *   3. **Growth resumes when there is room.** When the room holds one more
 *      citizen, a held town may grow again, the most valuable citizen first. A
 *      released town is due again, so the room falls as towns are released,
 *      and the release stops when the room is used up. Its sheet is then the
 *      focus arm's to choose (`focusCommand`).
 *
 * No town loses a citizen to this. Avoiding growth trims the food surplus
 * toward nought and never below what the citizens eat (`capFoodSurplus`,
 * `cities.ts`), and the simulation refuses a sheet that leaves a town short
 * (`assignCitizens`). While there is no spare happiness, the focus arm leaves
 * every town to this one. `driver.focusOrders` at nought turns both off.
 */
export function happinessHoldCommand(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  if (aiFor(player).driver.focusOrders <= 0) return null;
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  const room = happinessRoom(state, player.id);
  const free = (city: City): boolean =>
    citizenFocusError(state, player.id, city) === null && !(own !== null && own.focused.has(city.id));
  const order = (city: City, change: { focus?: CitizenFocus; avoidGrowth?: boolean }, summary: string,
    candidates: BotCandidate[]): BotDecision => {
    if (own !== null) own.focused.add(city.id);
    return {
      kind: 'focus',
      command: { type: 'setCitizenFocus', playerId: player.id, cityId: city.id, ...change },
      subject: townSubject(city),
      summary,
      candidates,
      focus: { col: city.col, row: city.row },
    };
  };
  if (hasSpareHappiness(room)) {
    const held = citiesOf(state, player.id).filter((city) => city.avoidGrowth === true && free(city));
    if (held.length === 0) return null;
    const ctx = seatContext(state, player, sitting);
    const priced = held.map((city) => ({ city, gain: citizenGain(state, city, ctx) }));
    priced.sort((a, b) => b.gain - a.gain);
    const best = priced[0]!;
    return order(
      best.city,
      { avoidGrowth: false },
      `${best.city.name} may grow again: after the citizens due this turn, the empire has ` +
        `${round1(room.room)} happiness to spare.`,
      [citizenCandidate(best, 'grow again', true)],
    );
  }
  const ctx = seatContext(state, player, sitting);
  if (room.room < 0) {
    const loss = -explainDeficitLoss(ctx, 'happiness', room.room + room.citizen, room.room).total;
    const priced = room.due
      .filter((city) => city.avoidGrowth !== true && free(city))
      .map((city) => ({ city, gain: citizenGain(state, city, ctx) }));
    // Least valuable first. The sort is stable, so a tie keeps the order of
    // `state.cities`.
    priced.sort((a, b) => a.gain - b.gain);
    const pick = priced.find((row) => row.gain < loss);
    if (pick !== undefined) {
      const sheet = leavesFood(cityFocus(pick.city)) ? nonFoodSheet(state, pick.city, ctx) : null;
      return order(
        pick.city,
        sheet === null ? { avoidGrowth: true } : { focus: sheet.focus, avoidGrowth: true },
        `${pick.city.name} stops growing: its next citizen is worth ${round1(pick.gain)} a turn, ` +
          `less than the ${round1(loss)} a turn the next point of happiness below zero would cost.` +
          (sheet === null ? '' : ` Its people move to the ${sheet.focus} sheet.`),
        [citizenCandidate(pick, 'stop growing', true), ...(sheet === null ? [] : [sheet.candidate])],
      );
    }
  }
  for (const city of citiesOf(state, player.id)) {
    if (!free(city)) continue;
    if (own !== null) own.focused.add(city.id);
    if (!leavesFood(cityFocus(city))) continue;
    const sheet = nonFoodSheet(state, city, ctx);
    if (sheet === null) continue;
    return order(
      city,
      { focus: sheet.focus },
      `${city.name} moves to the ${sheet.focus} sheet: the empire has no spare happiness, so its ` +
        'towns do not favour food.',
      [sheet.candidate],
    );
  }
  return null;
}

/** True for the two sheets that do not favour food: the balanced sheet and the food sheet do. */
function leavesFood(focus: CitizenFocus): boolean {
  return focus === 'default' || focus === 'food';
}

/**
 * What a town's next citizen brings, a turn: `explainCitizen` without its keep,
 * so the happiness it demands can be weighed apart (`happinessHoldCommand`).
 */
function citizenGain(state: GameState, city: City, ctx: ValueContext): number {
  const keep = citizenKeepTerm(ctx, city.population);
  return explainCitizen(state, city, ctx).total - (keep?.value ?? 0);
}

/** One row of the hold's table: a town's next citizen and what it brings. */
function citizenCandidate(row: { city: City; gain: number }, label: string, chosen: boolean): BotCandidate {
  return {
    label: `${row.city.name}: ${label}`,
    score: row.gain,
    chosen,
    terms: [{ label: `what the next citizen of ${row.city.name} brings a turn, before its keep`, value: row.gain }],
  };
}

/**
 * **The better of the two sheets that do not favour food**, for a town of a
 * seat with no spare happiness (`happinessHoldCommand`), or `null` when the
 * town cannot feed itself on either.
 *
 * Each sheet is priced against the balanced one as the focus table prices it
 * (`sheetTable`): the yields the people would make on the other hexes, and the
 * hammer premium the change gains or gives up. The growth term is left out,
 * because the reason to leave food is the meter and not the sheet. So is the
 * gate that asks whether anything waits on hammers. A tie goes to production.
 */
function nonFoodSheet(
  state: GameState,
  city: City,
  ctx: ValueContext,
): { focus: CitizenLean; candidate: BotCandidate } | null {
  const forecast = focusForecasts(state, city);
  const plain = forecast('default');
  let best: { focus: CitizenLean; candidate: BotCandidate } | null = null;
  for (const focus of ['production', 'gold'] as const) {
    const placement = forecast(focus);
    if (placement.rejectedForFood || placement.food() < foodUpkeep(city)) continue;
    const delta: YieldBag = {};
    for (const voice of VOICES) delta[voice] = (placement.bag[voice] ?? 0) - (plain.bag[voice] ?? 0);
    const terms: ValueTerm[] = [nest('what the people would make on the other hexes', explainYields(delta, ctx))];
    const production = delta.production ?? 0;
    const hammers = production > 0 ? gainedHammerTerm(production, ctx) : lostHammerTerm(production, ctx);
    if (hammers !== null) terms.push(hammers);
    const score = foldTerms(terms);
    if (best === null || score > best.candidate.score) {
      best = { focus, candidate: { label: SHEET_LABELS[focus], score, chosen: true, terms } };
    }
  }
  return best;
}

/**
 * **The bot points a town's citizens** — its first `setCitizenFocus`, and the
 * arm the chain-derivative hammer price exists for (batch 6 of
 * `docs/bot-priorities.md`).
 *
 * The question is one comparison and it is the same one every other arm makes:
 * the town's people placed by the balanced sheet, against the same people placed
 * by the production sheet, with the difference priced in the one currency — the
 * yields themselves at their own weights, **plus the hammer premium** (what the
 * extra hammers buy the engines this empire is still raising). A town beside two
 * hills with a University half-owed leans on the hills; the same town with every
 * engine standing goes back to the balanced ordering, because the premium is then
 * nothing and the food it gave up is not.
 *
 * The bot asks the simulation to place the citizens in a copy of this town.
 * This accounts for locked tiles, food upkeep and avoid-growth swaps. The
 * food estimate uses the same city percentages as an actual focus command.
 *
 * The board can also change under
 * the arm — a card slotted, a government adopted, a hex bought — which is the
 * seat's other arms doing their work and is exactly the mid-turn mutation batch 6
 * says to re-read from the state. Re-reading it is right; ordering a second time
 * on it is not, and `BotSitting.focused` is that bound (`reaims`' sibling): a
 * town this seat has pointed this turn keeps its word until the seat sits down
 * again. A caller with no sitting keeps the old unbounded behaviour, which is
 * the same bargain `seatContext` and `reaimBeeline` make.
 *
 * **Since bot batch BP10 a town is pointed once a build.** The comparison is
 * priced at the seat's live prices, which move from turn to turn, so across
 * turns the answer could flip while the town worked on one thing. The arm now
 * chooses when the town starts a build and keeps that choice until the build is
 * finished or leaves the head of the queue (`focusRoll.ts`). With
 * `driver.focusOrders` at nought it sends no focus order at all.
 *
 * **Since bot batch BP13b the table holds all four sheets** (`sheetTable`): the
 * food and gold sheets are priced beside the production sheet by the same
 * arithmetic. `growth.allFocusSheets` at nought keeps the two-sheet table above
 * (`focusTableFor`).
 */
function focusCommand(
  state: GameState,
  player: Player,
  sitting?: BotSitting,
): BotDecision | null {
  // **No focus orders at all** (bot batch BP10, the user's plainer reading):
  // `driver.focusOrders` at nought, and every town keeps the balanced ordering.
  const driver = aiFor(player).driver;
  if (driver.focusOrders <= 0) return null;
  // **No spare happiness: the towns are the hold's** (the ruling of
  // 2026-11-25). See `happinessHoldCommand`, which is asked before this arm.
  if (!hasSpareHappiness(happinessRoom(state, player.id))) return null;
  // **A change only by a clear margin** (bot batch BP11): `driver.focusOrders`
  // 2. See `marginFocusCommand`.
  if (driver.focusOrders >= 2) return marginFocusCommand(state, player, driver.focusMargin, sitting);
  const ctx = seatContext(state, player, sitting);
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    // The whole gate, and it is the simulation's: a puppet chooses for itself,
    // and a seat that has ended its turn may not point anybody.
    if (citizenFocusError(state, player.id, city) !== null) continue;
    if (own !== null && own.focused.has(city.id)) continue;
    // A town held back from growth is let go by the hold first.
    if (city.avoidGrowth === true) continue;
    // **One choice a build** (bot batch BP10; the user, 2026-11-15: *"the bot
    // should simply just complete what it's working on without swapping focus
    // in cities"*). The focus is chosen when the town starts a build and kept
    // until that build is finished or leaves the head of the queue. A town
    // still on the focus this bot chose, on the build it chose it for, is left
    // alone. A town whose focus another hand changed is chosen for again. See
    // `focusRoll.ts`, which also says how a project is treated.
    const build = buildMarkOf(state, city);
    const chosen = focusChoiceFor(state, city.id);
    const same = chosen !== null && chosen.focus === cityFocus(city) && stillOnBuild(chosen, build);
    if (same && chosen.ground === build.ground) continue;
    const table = focusTableFor(state, city, ctx);
    // The same build on new ground: a change must win by the margin.
    if (same && !(focusLead(city, table) > Math.max(0, driver.focusMargin))) {
      noteFocusChoice(state, city.id, chosen.focus, build);
      continue;
    }
    // The choice is written down even when it is to keep the focus the town
    // has: that is the focus for this build too.
    noteFocusChoice(state, city.id, table.best, build);
    if (table.best === cityFocus(city)) continue;
    if (own !== null) own.focused.add(city.id);
    return {
      kind: 'focus',
      command: {
        type: 'setCitizenFocus',
        playerId: player.id,
        cityId: city.id,
        focus: table.best,
      },
      subject: townSubject(city),
      summary: table.four
        ? sheetSentence(city, table)
        : table.best === 'production'
          ? `${city.name} puts its people on the hills — the hammers are worth more to it than the ground they leave.`
          : `${city.name} goes back to the balanced ordering — nothing it is raising is waiting on hammers.`,
      candidates: table.candidates,
      focus: { col: city.col, row: city.row },
    };
  }
  return null;
}

/**
 * What the four-sheet table's answer says in the feed (bot batch BP13b). The
 * arithmetic is in the candidates; this names the sheet and its margin.
 */
function sheetSentence(city: City, table: FocusTable): string {
  if (table.best === 'default') return `${city.name} goes back to the balanced ordering: no other sheet scores above it.`;
  const score = table.sheets[table.best]?.score ?? 0;
  return (
    `${city.name} puts its people on the ${table.best} sheet: it scores ${round1(score)} over the balanced ` +
    'ordering, the best of the four sheets.'
  );
}

/**
 * **The focus changes only by a clear margin** (bot batch BP11,
 * `driver.focusOrders` 2; the user, 2026-11-15: *"maybe having the bots change
 * focus isn't a bad thing?"*).
 *
 * The same table as the other setting (`focusTable`), asked of every town once
 * a turn, with no memory of builds. The answer is read against the focus the
 * town has:
 *
 *   - a town on the balanced ordering leans on the hammers when the lean
 *     scores more than `margin`;
 *   - a town that leans goes back when the lean scores less than minus
 *     `margin`, or when one of the table's two gates refuses the lean (nothing
 *     the empire raises waits on hammers, or the town would not feed itself):
 *     a gate is the table's rule that the lean must not stand, not a score;
 *   - anything else keeps the focus the town has. A tie (both placements put
 *     the citizens on the same hexes, so the lean scores nought) never
 *     changes it.
 *
 * BP9 found that the lean's score moves from turn to turn with the live price
 * of the gold and science it gives up, by more than the lean won or lost by,
 * so the answer flipped. The margin is the band that movement stays inside.
 * A town with a focus the bot does not use is put on the table's answer.
 *
 * **With all four sheets** (`growth.allFocusSheets`, bot batch BP13b) the rule is
 * the same said once for every sheet: a town moves to the table's best sheet when
 * that sheet scores more than `margin` above the sheet the town stands on, or when
 * a gate refuses the sheet the town stands on. Anything else keeps the town where
 * it is, and a tie never moves it. On two sheets this is the list above.
 */
function marginFocusCommand(
  state: GameState,
  player: Player,
  margin: number,
  sitting?: BotSitting,
): BotDecision | null {
  const ctx = seatContext(state, player, sitting);
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  const band = Math.max(0, margin);
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    if (citizenFocusError(state, player.id, city) !== null) continue;
    if (own !== null && own.focused.has(city.id)) continue;
    if (city.avoidGrowth === true) continue;
    const table = focusTableFor(state, city, ctx);
    const now = cityFocus(city);
    let to: CitizenFocus | null = null;
    if (table.four) {
      const standing = table.sheets[now];
      const best = table.sheets[table.best];
      const lead = (best?.score ?? 0) - (standing?.score ?? 0);
      if (table.best !== now && (standing?.gated === true || lead > band)) to = table.best;
    } else if (now === 'default') {
      if (table.best === 'production' && table.edge > band) to = 'production';
    } else if (now === 'production') {
      if (table.gated || table.edge < -band) to = 'default';
    } else {
      to = table.best;
    }
    // Asked once a turn a town, so a seat's turn asks each table once.
    if (own !== null) own.focused.add(city.id);
    if (to === null || to === now) continue;
    return {
      kind: 'focus',
      command: { type: 'setCitizenFocus', playerId: player.id, cityId: city.id, focus: to },
      subject: townSubject(city),
      summary: table.four
        ? marginSheetSentence(city, table, now, band)
        : to === 'production'
          ? `${city.name} puts its people on the hills: the hammers win by ${round1(table.edge)}, more than the ${round1(band)} a change must win by.`
          : table.gated
            ? `${city.name} goes back to the balanced ordering: the table refuses the lean.`
            : `${city.name} goes back to the balanced ordering: it wins by ${round1(-table.edge)}, more than the ${round1(band)} a change must win by.`,
      candidates: table.candidates,
      focus: { col: city.col, row: city.row },
    };
  }
  return null;
}

/** What a move under the margin says when the table holds four sheets (bot batch BP13b). */
function marginSheetSentence(city: City, table: FocusTable, now: CitizenFocus, band: number): string {
  const to = table.best === 'default' ? 'the balanced ordering' : `the ${table.best} sheet`;
  const from = now === 'default' ? 'the balanced ordering' : `the ${now} sheet`;
  if (table.sheets[now]?.gated === true) return `${city.name} moves to ${to}: the table refuses ${from}.`;
  const lead = (table.sheets[table.best]?.score ?? 0) - (table.sheets[now]?.score ?? 0);
  return `${city.name} moves to ${to}: it beats ${from} by ${round1(lead)}, more than the ${round1(band)} a change must win by.`;
}

/**
 * **The focus table of one town, for a reader outside the arm** (bot batch
 * BP11): the answer, the lean's score against the balanced ordering at nought
 * (`edge`), and whether a gate refused the lean. The tests and the
 * measurement of the margin read it. Since bot batch BP13b it is the table the
 * arm reads (`focusTableFor`), so `sheets` holds every sheet it priced and
 * `edge` and `gated` are the production sheet's.
 */
export function focusReading(state: GameState, city: City, ctx: ValueContext): FocusTable {
  return focusTableFor(state, city, ctx);
}

/**
 * **One town's focus table**, as the arm reads it: what each sheet it priced
 * scores against the balanced ordering at nought, and the best of them.
 *
 * `edge` and `gated` are the production sheet's, which is the whole of the
 * two-sheet table's answer. `sheets` holds every sheet priced, the balanced one at
 * nought. `four` says which table answered.
 */
export interface FocusTable {
  best: CitizenFocus;
  edge: number;
  gated: boolean;
  candidates: BotCandidate[];
  sheets: Partial<Record<CitizenFocus, { score: number; gated: boolean }>>;
  four: boolean;
}

/**
 * The table the seat's sheet asks for (bot batch BP13b): all four sheets
 * (`sheetTable`) under `growth.allFocusSheets` 1, the balanced sheet against the
 * production sheet (`focusTable`) under 0. The two-sheet table is the code that
 * shipped before BP13b, unchanged, so the switch off plays the old arm.
 */
function focusTableFor(state: GameState, city: City, ctx: ValueContext): FocusTable {
  if (ctx.ai.growth.allFocusSheets >= 1) return sheetTable(state, city, ctx);
  const two = focusTable(state, city, ctx);
  return {
    ...two,
    sheets: { default: { score: 0, gated: false }, production: { score: two.edge, gated: two.gated } },
    four: false,
  };
}

/** The town's build as the focus roll reads it: the head of its queue and the hammers toward it. */
function buildMarkOf(state: GameState, city: City): BuildMark {
  const head = city.queue[0];
  return {
    head: head === undefined ? '-' : queueItemKey(head),
    basket: city.hammerBasket,
    ground: townGroundMark(state, city),
  };
}

/** The town's citizens, hexes and buildings, as one word that changes when they do. */
export function townGroundMark(state: GameState, city: City): string {
  return `${city.population}/${assignableTiles(state, city).length}/${city.buildings.length}`;
}

/** How far the table's best sheet beats the one the town is on, or infinity when a gate refuses that one. */
function focusLead(city: City, table: FocusTable): number {
  const now = cityFocus(city);
  if (table.best === now) return 0;
  if (!table.four) return now === 'production' && table.gated ? Infinity : Math.abs(table.edge);
  if (table.sheets[now]?.gated === true) return Infinity;
  return (table.sheets[table.best]?.score ?? 0) - (table.sheets[now]?.score ?? 0);
}

/**
 * The two placements this town could have, appraised — `focusCommand`'s table.
 *
 * The balanced candidate scores exactly nought and says so: it is the baseline
 * the other is a difference from, which is what makes the comparison a plain
 * argmax over a printed fold rather than two numbers subtracted somewhere.
 */
function focusTable(
  state: GameState,
  city: City,
  ctx: ValueContext,
): { best: CitizenFocus; edge: number; gated: boolean; candidates: BotCandidate[] } {
  const forecast = focusForecasts(state, city);
  const plainPlacement = forecast('default');
  const leanPlacement = forecast('production');
  const delta: YieldBag = {};
  for (const voice of VOICES) delta[voice] = (leanPlacement.bag[voice] ?? 0) - (plainPlacement.bag[voice] ?? 0);
  const terms: ValueTerm[] = [
    nest('what the people would make on the other hexes', explainYields(delta, ctx)),
  ];
  const hammers = gainedHammerTerm(delta.production ?? 0, ctx);
  if (hammers !== null) terms.push(hammers);
  // **The two expensive readings are asked last, and only if they can matter.**
  // The growth charge and the starvation guard both price the town through
  // `foldCity`, which walks the empire for the two meters; the cheap half above
  // decides whether they are worth asking at all, and a lean the ground has
  // already lost cannot be saved by a charge against it. `foldTerms` of a prefix is
  // the same fold — the terms below only ever subtract.
  if (foldTerms(terms) <= 0 && !leanPlacement.rejectedForFood) {
    return {
      best: 'default',
      edge: foldTerms(terms),
      gated: false,
      candidates: [
        // Not a refusal: the ground simply outweighs the hammers, and a row that
        // loses on its own fold is a scored row that loses (`decision.ts`'
        // contract — a *rejected* row carries no arithmetic, and this one's
        // arithmetic is the whole point of printing it). It loses to the
        // baseline at nought.
        {
          label: 'work the hammers',
          score: foldTerms(terms),
          chosen: false,
          terms,
        },
        {
          label: 'the balanced ordering',
          score: 0,
          chosen: true,
          terms: [{ label: 'what the town is already doing — the baseline', value: 0 }],
        },
      ],
    };
  }
  // **What the growth it gives up is worth** — the hammer premium's mirror, and
  // the term without which this arm is simply wrong. A focus trades bushels for
  // hammers, and a bushel's flat weight prices *the bushel*, never the citizen it
  // eventually becomes: the town grows later, and everything the next citizen
  // would have worked arrives later with it. That is a delay on a promise this
  // bot already prices (`explainCitizen`), so it is charged the way every other
  // delay in the system is — the discount at the turns the lean would take to
  // grow, less the discount at the turns the balanced sheet would.
  const growth = growthTerm(state, city, ctx, plainPlacement, leanPlacement);
  if (growth !== null) terms.push(growth);
  const lean: BotCandidate = {
    label: 'work the hammers',
    score: foldTerms(terms),
    chosen: false,
    terms,
  };
  // **The lean has to be the chains' idea, not the weight table's** — the spec's
  // own sentence, *"focus production while chain-bound, default otherwise"*, and
  // a measured decision rather than a taste. Without this clause the arm fires on
  // the flat weights alone (hammers outrank bushels per point in every age of
  // the table), so every town of every empire leans on the hills for ever and the
  // growth it gives up is never bought back: measured at t75 on the acceptance
  // seeds, fifteen technologies and six buildings, for six points of culture.
  // A focus is a *standing* instruction, and the honest reason to give one is
  // that something this empire has committed to is waiting on the hammers.
  // **A gate is a printed multiplication, not a refusal** (2026-09-09, the
  // M3/X12 landing). `decision.ts`' contract, pinned by `aiDecision.test.ts`,
  // is that a row the *rules* removed carries no arithmetic — and this gate and
  // the starvation guard below are the arm's own policy, not a rule: the lean
  // has to be the chains' idea (the spec's "focus production while
  // chain-bound"), and a sheet that starves the town buys nothing. Each lands
  // as a `× 0` with its reason, so the fold still reads every line X5b put on
  // it (the keep, the growth), the score is the fold, and the lean loses to
  // the baseline at nought.
  let gated = false;
  if (hammers === null || hammers.value <= 0) {
    gated = true;
    lean.terms.push({
      label: '× 0 — nothing this empire is raising is waiting on hammers',
      value: 0,
      op: 'mul',
    });
    lean.score = foldTerms(lean.terms);
  }
  if (leanPlacement.rejectedForFood || (lean.score > 0 && leanPlacement.food() < foodUpkeep(city))) {
    gated = true;
    lean.terms.push({
      label: `× 0 — ${city.name} would not feed itself on the hammers`,
      value: 0,
      op: 'mul',
    });
    lean.score = foldTerms(lean.terms);
  }
  const plain: BotCandidate = {
    label: 'the balanced ordering',
    score: 0,
    chosen: false,
    terms: [{ label: 'what the town is already doing — the baseline', value: 0 }],
  };
  const best: CitizenFocus = lean.rejected === undefined && lean.score > 0 ? 'production' : 'default';
  if (best === 'production') lean.chosen = true;
  else plain.chosen = true;
  return { best, edge: lean.score, gated, candidates: [lean, plain] };
}

/** The three sheets that name a lean, in the order a tie between them is broken. */
const LEAN_SHEETS: readonly CitizenLean[] = ['production', 'food', 'gold'];

/** What a sheet's row is called in the table. */
const SHEET_LABELS: Record<CitizenLean, string> = {
  production: 'work the hammers',
  food: 'work the harvest',
  gold: 'work the coin',
};

/**
 * **All four sheets, appraised** (bot batch BP13b; `growth.allFocusSheets` 1). The
 * user, 2026-11-16: *"ok i see, lets use that approach"*, ruled as "the bot
 * compares all four citizen sheets".
 *
 * `focusTable`'s comparison said once for each sheet a town can carry. The town's
 * people are placed by the balanced sheet and by each of the food, production and
 * gold sheets (`citizenWeightsFor`, `citizenFocusWeights`), through the
 * simulation's own scorer, and each placement is priced against the balanced one
 * in the bot's own currency:
 *
 *   - the yields it would make on the other hexes (`explainYields`);
 *   - the hammer premium (`hammerTerm`) when the sheet makes more hammers, and the
 *     premium it gives up when it makes fewer (`lostHammerTerm`), so a sheet that
 *     leaves the hills is charged for the engines that wait longer;
 *   - the growth it brings forward or puts off (`growthTerm`), which a food sheet
 *     can win as well as lose;
 *   - the two gates as they stand: the production sheet must be the chains' idea
 *     (something this empire raises waits on hammers), and no sheet may starve the
 *     town, which is the guard `assignCitizens` applies.
 *
 * The best sheet is the one that scores most above nought; a tie keeps the
 * balanced ordering, and between two lean sheets the order of `LEAN_SHEETS` breaks
 * it. **Finite as `focusCommand`'s docblock explains**: every reading here is a
 * function of the board and of the sitting's frozen prices, and never of the
 * sheet the town stands on, so acting on the answer cannot change it. The cheap
 * half is asked first as `focusTable` asks it: where a sheet keeps no more food
 * than the balanced one, the growth term can only subtract, so a sheet whose
 * yields have already lost is not priced further.
 */
function sheetTable(state: GameState, city: City, ctx: ValueContext): FocusTable {
  const forecast = focusForecasts(state, city);
  const plainPlacement = forecast('default');
  const rows: { focus: CitizenLean; candidate: BotCandidate; gated: boolean }[] = [];
  for (const focus of LEAN_SHEETS) {
    const placement = forecast(focus);
    const bag = placement.bag;
    const delta: YieldBag = {};
    for (const voice of VOICES) delta[voice] = (bag[voice] ?? 0) - (plainPlacement.bag[voice] ?? 0);
    const terms: ValueTerm[] = [nest('what the people would make on the other hexes', explainYields(delta, ctx))];
    const production = delta.production ?? 0;
    const hammers = production > 0 ? gainedHammerTerm(production, ctx) : lostHammerTerm(production, ctx);
    if (hammers !== null) terms.push(hammers);
    let gated = false;
    if (foldTerms(terms) > 0 || (bag.food ?? 0) > (plainPlacement.bag.food ?? 0)) {
      const growth = growthTerm(state, city, ctx, plainPlacement, placement);
      if (growth !== null) terms.push(growth);
      if (focus === 'production' && (hammers === null || hammers.value <= 0)) {
        gated = true;
        terms.push({ label: '× 0: nothing this empire is raising is waiting on hammers', value: 0, op: 'mul' });
      }
    }
    if (placement.rejectedForFood || (foldTerms(terms) > 0 && placement.food() < foodUpkeep(city))) {
      gated = true;
      terms.push({ label: `× 0: ${city.name} would not feed itself on the ${focus} sheet`, value: 0, op: 'mul' });
    }
    rows.push({ focus, gated, candidate: { label: SHEET_LABELS[focus], score: foldTerms(terms), chosen: false, terms } });
  }
  const plain: BotCandidate = {
    label: 'the balanced ordering',
    score: 0,
    chosen: false,
    terms: [{ label: 'the balanced sheet, the baseline the others are measured from', value: 0 }],
  };
  let best: CitizenFocus = 'default';
  let top = 0;
  for (const row of rows) {
    if (row.candidate.score > top) {
      best = row.focus;
      top = row.candidate.score;
    }
  }
  const sheets: FocusTable['sheets'] = { default: { score: 0, gated: false } };
  for (const row of rows) {
    sheets[row.focus] = { score: row.candidate.score, gated: row.gated };
    if (row.focus === best) row.candidate.chosen = true;
  }
  if (best === 'default') plain.chosen = true;
  const lean = rows.find((row) => row.focus === 'production')!;
  return {
    best,
    edge: lean.candidate.score,
    gated: lean.gated,
    candidates: [...rows.map((row) => row.candidate), plain],
    sheets,
    four: true,
  };
}

const FOCUS_HAMMER_PRICE = new WeakMap<ValueContext, number>();

/** A city must value the hammers it gives up at the same price before and after it moves its workers. */
function balancedHammerPrice(ctx: ValueContext): number {
  const cached = FOCUS_HAMMER_PRICE.get(ctx);
  if (cached !== undefined) return cached;
  const state = ctx.state;
  const focused = state.cities.filter(city => city.ownerId === ctx.playerId && cityFocus(city) !== 'default');
  let baseline = ctx;
  if (focused.length > 0) {
    // Default assignments can change the build times used to price technology chains.
    // Share the map, players, units and all cities whose assignments can stay as they are.
    const copies = new Map(focused.map(city => [city.id, { ...city, focus: 'default' as const }]));
    const view = { ...state, cities: state.cities.map(city => copies.get(city.id) ?? city) };
    let changed = false;
    for (const city of focused) {
      const copy = copies.get(city.id)!;
      refreshCityDerived(view, copy);
      changed ||= copy.workedTiles.length !== city.workedTiles.length
        || copy.workedTiles.some((tile, i) => {
          const old = city.workedTiles[i]!;
          return tile.col !== old.col || tile.row !== old.row;
        });
    }
    if (changed) baseline = valueContext(view, state.players[ctx.playerId]!, undefined, undefined, 'chains');
  }
  const price = hammerPrice(baseline);
  FOCUS_HAMMER_PRICE.set(ctx, price);
  return price;
}

/**
 * **The hammer premium a sheet gains**, as a printed term, or `null`:
 * `hammerTerm`'s reading at the balanced price (`balancedHammerPrice`).
 *
 * `hammerTerm` reads the price off the board as it stands, and that price
 * depends on the sheet the town stands on: a town on the hills raises its rows
 * sooner, so each hammer brings less forward. A table read that way judged
 * the hammers cheap from the hills and dear from the balanced sheet, so a town
 * moved back and forth between the two. The city projects of 2026-12-20 made
 * the bots choose roads with dearer rows, and `aiEndCheckLoops.test.ts` found
 * the loop. The price at the balanced sheet is the same whichever sheet the
 * town stands on, so the table's answer no longer moves when the town acts on
 * it, as `sheetTable`'s docblock says it must.
 */
function gainedHammerTerm(production: number, ctx: ValueContext): ValueTerm | null {
  if (production <= 0) return null;
  const price = balancedHammerPrice(ctx);
  const table = yieldWeight(ctx.ai, 'production', ctx.age);
  const over = price - table;
  if (over === 0) return null;
  return {
    label:
      over > 0
        ? `+${round1(production)} hammers a turn buy the engines this empire is raising — ` +
          `${round1(price)} a hammer against the table's ${round1(table)}`
        : `+${round1(production)} hammers a turn with nothing much waiting on them — ` +
          `${round1(price)} a hammer against the table's ${round1(table)}`,
    value: production * over,
  };
}

/**
 * **The hammer premium a sheet gives up**, as a printed term, or `null` (bot batch
 * BP13b). `hammerTerm`'s mirror for a negative change: the same price
 * (`hammerPrice`) over the table's weight, times the hammers lost.
 *
 * `hammerTerm` prices only a gain, because every candidate it was written for
 * raises what a town makes. A sheet that moves the people off the hills lowers it,
 * and comparing four sheets on the gain alone would favour every sheet that leaves
 * the hills whenever engines are waiting on hammers.
 */
function lostHammerTerm(production: number, ctx: ValueContext): ValueTerm | null {
  if (production >= 0) return null;
  const price = balancedHammerPrice(ctx);
  const table = yieldWeight(ctx.ai, 'production', ctx.age);
  const over = price - table;
  if (over === 0) return null;
  return {
    label: `${round1(production)} hammers a turn, each worth ${round1(price)} to this empire against the table's ${round1(table)}`,
    value: production * over,
  };
}

/**
 * **What leaning on the hammers costs this town in growth**, or `null` when it
 * costs none — `focusTable`'s second half.
 *
 * Each focus uses the city's food after the simulation assigns its citizens.
 * The next tile comes from the tiles left idle under default focus.
 *
 * A town that cannot grow at all under a sheet waits the whole horizon, which is
 * `delayDiscount`'s nothing — so a focus that would stall a town's growth
 * outright is charged the whole of the next citizen, which is right.
 *
 * **What the next citizen is worth, since X5b**: the ground it would work
 * *less what it asks the empire for its keep* — `citizenKeepTerm` (`citizen.ts`),
 * the one line `explainCitizen` and the hex purchase fold too, so the three arms
 * cannot come to three answers about one town's next citizen. That is the whole
 * of the batch here, and it is what makes this term able to change **sign**: in
 * an empire whose happiness price is riding the band's ceiling, a citizen whose
 * hex pays less than its keep is a citizen worth *less than nothing*, and a
 * focus that puts it off is a focus that pays. A crowded seat leans on the
 * hammers where a contented one would not, which is the direction the ruling
 * asked for.
 *
 * **And it still cannot be moved by acting on it.** The keep is read at the
 * town's **current** population — a citizen arrives by growth, never by a
 * command — and the ground is the balanced ordering's next hex, so both halves
 * of the citizen's worth are facts about the board rather than about the sheet
 * the town happens to be standing on. `setCitizenFocus` moves neither, which is
 * the anti-oscillation argument below, unchanged and now carrying one more
 * line.
 */
function growthTerm(
  state: GameState,
  city: City,
  ctx: ValueContext,
  plain: FocusPlacement,
  lean: FocusPlacement,
): ValueTerm | null {
  const nextHex = plain.nextTile();
  if (nextHex === undefined) return null;
  const ground = valueOfYields(
    bagOfTileYield(foldTile(nextHex, tileContextAt(state, city.ownerId, nextHex))),
    ctx,
  );
  // The keep, at the town's current population — the ruling's own line, and the
  // half of the citizen's worth that is not a fact about where its people stand.
  const keep = citizenKeepTerm(ctx, city.population);
  const worth = appraise([
    {
      label: `the ground it would work — (${nextHex.col},${nextHex.row})`,
      value: ground,
    },
    ...(keep === null ? [] : [keep]),
  ]);
  // Nothing to charge either way: a citizen worth exactly nothing is a citizen
  // whose arrival the horizon cannot price.
  if (worth.total === 0) return null;
  const remaining = Math.max(0, growthThreshold(city.population) - city.foodBasket);
  const horizon = planTurns(ctx);
  const upkeep = foodUpkeep(city);
  const turnsAt = (food: number): number => {
    const rate = food - upkeep;
    return rate <= 0 ? horizon : Math.ceil(remaining / rate);
  };
  const leanTurns = turnsAt(lean.food());
  const plainTurns = turnsAt(plain.food());
  const sooner = delayDiscount(leanTurns, ctx) - delayDiscount(plainTurns, ctx);
  if (sooner === 0) return null;
  return nest(
    `the next citizen arrives in ${leanTurns} turns instead of ${plainTurns}, ` +
      `against a ${horizon}-turn horizon`,
    appraise([
      nest('what the next citizen is worth to this town', worth),
      {
        label: `× ${round1(sooner)} — what those turns are worth against the horizon`,
        value: sooner,
        op: 'mul',
      },
    ]),
  );
}

interface FocusPlacement {
  bag: YieldBag;
  food: () => number;
  nextTile: () => Tile | undefined;
  rejectedForFood: boolean;
}

/** Compare focuses from the same starting city. Only the copied city's worked tiles can change. */
function focusForecasts(state: GameState, city: City): (focus: CitizenFocus) => FocusPlacement {
  const assignments = new Map<string, Omit<FocusPlacement, 'rejectedForFood'>>();
  return (focus) => {
    const copy = { ...city, focus };
    const view = { ...state, cities: state.cities.map(other => other.id === city.id ? copy : other) };
    const rejectedForFood = refreshCityDerived(view, copy, 'citizenFocus');
    // Different focuses often work exactly the same tiles. Share their yield and growth readings.
    const key = copy.workedTiles.map(cell => tileIndex(view.map, cell.col, cell.row)).join(',');
    let result = assignments.get(key);
    if (!result) {
      const ground = tileContextField(view, copy.ownerId);
      const worked = workedTilesOf(view, copy);
      const occupied = new Set(worked);
      let food: number | undefined;
      let next: Tile | null | undefined;
      result = {
        bag: bagOfTiles(worked, ground),
        food: () => (food ??= foldCity(view, copy, [], null, readCity(view, copy)).food),
        nextTile: () => {
          if (next === undefined) {
            const idle = assignableTiles(view, copy).filter(tile => !occupied.has(tile));
            next = rankTiles(view, idle, citizenWeightsFor(view, copy.ownerId), ground)[0] ?? null;
          }
          return next ?? undefined;
        },
      };
      assignments.set(key, result);
    }
    return { ...result, rejectedForFood };
  };
}

/** Rank the idle tiles for the next citizen. The map index breaks ties as it does in the simulation. */
function rankTiles(
  state: GameState,
  tiles: readonly Tile[],
  weights: Parameters<typeof yieldScore>[1],
  ground: TileContextField,
): Tile[] {
  const scored = tiles.map((tile) => ({
    tile,
    at: tileIndex(state.map, tile.col, tile.row),
    score: yieldScore(foldTile(tile, ground(tile)), weights),
  }));
  scored.sort((a, b) => b.score - a.score || a.at - b.at);
  return scored.map((row) => row.tile);
}

function workedTilesOf(state: GameState, city: City): Tile[] {
  const tiles: Tile[] = [];
  for (const cell of city.workedTiles) {
    const tile = getTileAt(state.map, cell.col, cell.row);
    if (tile) tiles.push(tile);
  }
  return tiles;
}

/** What a set of hexes pays, as a bag the appraisal weights. */
function bagOfTiles(tiles: readonly Tile[], ground: TileContextField): YieldBag {
  const bag: YieldBag = {};
  for (const tile of tiles) {
    const yields = bagOfTileYield(foldTile(tile, ground(tile)));
    for (const voice of VOICES) bag[voice] = (bag[voice] ?? 0) + (yields[voice] ?? 0);
  }
  return bag;
}

/**
 * **A settler asleep beside ground it could found on** — the audit's finding 1,
 * second layer: *"the idle settlers under opened gates show the next layer:
 * pieces built by value, then refused by geometry."*
 *
 * A settler that finds every site struck — a raider stands near each of them and
 * nothing of ours is walking with it — stands down, and standing down is *sleep*.
 * Sleep is right for a spade with no ground left; it is wrong for a settler,
 * because the reason it stopped is a fact about **this turn's board** and the
 * board moves. `wakeSleepers` reads a sleeper's own sight and wakes it on
 * something new coming into view, so a raider that simply *leaves* wakes nobody:
 * the measured case is a settler asleep on the same hex from turn 38 to turn 76,
 * four hexes from a legal site, in an empire that ended the game with one town.
 *
 * The fix is the seam the rules already provide — **an order is a waking**
 * (`orderedUnitId` clears `sleeping` in `applyCommand`) — so this asks the
 * settler's own arm what it would do if it were awake, and sends that. It fires
 * only when the answer is a march or a founding, never when the answer is to
 * sleep again, which is what keeps the driver's loop finite: every decision this
 * returns clears a `sleeping` bit that nothing in a turn sets, and there are
 * finitely many settlers.
 *
 * It is `housekeeping`'s and not a blocker's for the reason `projectIdleCommand`
 * is: a sleeping piece raises no `idleUnit`, so `firstBlocker` structurally
 * cannot see it.
 */
function wakeIdleSettler(
  state: GameState,
  player: Player,
  sitting?: BotSitting,
): BotDecision | null {
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  for (const unit of state.units) {
    if (unit.ownerId !== player.id || unit.sleeping !== true) continue;
    if (unitDef(unit.type).foundsCity !== true) continue;
    // **Once a turn a settler** (bot batch BP9, fault 5), `wakeIdleWorker`'s
    // bound: a settler asleep for want of a site is asked whether the board has
    // one for it at the first housekeeping of the turn, and not again at every
    // decision after. Each ask scores every hex in its search radius. A caller
    // with no sitting keeps the old unbounded ask.
    if (own !== null) {
      if (own.roused.has(unit.id)) continue;
      own.roused.add(unit.id);
    }
    const choice = settlerCommand(state, player, unit, sitting);
    if (choice === null || choice.command.type === 'sleepUnit') continue;
    return {
      kind: 'unitOrder',
      command: choice.command,
      subject: choice.subject ?? unitLabel(unit),
      tacticalOrigin: choice.tacticalOrigin,
      summary: `Rouses a sleeping settler — the board has moved. ${choice.summary}`,
      candidates: choice.candidates,
      focus: choice.focus ?? { col: unit.col, row: unit.row },
    };
  }
  return null;
}

/**
 * **A worker asleep while ground waits**, or `null` (bot pass 3, batch BP8;
 * `docs/flags.md` (ooooooo) P6: *"each cause of idle workers fixed"*).
 *
 * A worker with nothing in the plan it can reach sleeps (`standDown`), and a
 * sleeping piece raises no `idleUnit`, so `firstBlocker` never names it again.
 * `wakeSleepers` wakes a sleeper only when something new comes into its sight.
 * So a worker that slept on a turn its town's ground was finished slept on
 * while the town grew onto new hexes, the borders took more, or a technology
 * opened a new improvement. Batch BP8's measurement found such workers asleep
 * with a reachable plan entry waiting.
 *
 * `wakeIdleSettler`'s shape, for the spade: ask the worker's own arm
 * (`workerCommand`) what it would do awake, and send that. It sends only an
 * answer that is not another sleep, and asks each sleeping worker once a turn
 * (`BotSitting.roused`), so a worker with nothing to do costs one ask a turn.
 * A caller with no sitting of this seat's gets nothing, for `reaskTheMarch`'s
 * reason.
 *
 * **A preacher or an inquisitor asleep with a charge left is asked too**
 * (2026-12-28). A town founded or found since it slept may take a mission, and
 * the want book counts its charge against the next preacher (`missionsInHand`),
 * so one that slept for good would stop the seat from buying another.
 *
 * **Asked before any town of the seat chooses its build** (bot batch BP13c):
 * before an empty queue's blocker is answered (`decideNext`) and at the top of
 * `housekeeping`, ahead of the town on a conversion. Before BP13c it was asked
 * in `housekeeping` only, after every empty queue had been filled. The price of
 * a new worker counted the sleeping worker's charges then too (`spokenFor`
 * walks every spade of the seat, asleep or not), so the town's choice is the
 * same reading; the worker now goes to work before the town decides.
 */
function wakeIdleWorker(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  if (own === null) return null;
  for (const unit of state.units) {
    if (unit.ownerId !== player.id || unit.sleeping !== true) continue;
    if (unit.movesLeft <= 0 || own.roused.has(unit.id)) continue;
    const def = unitDef(unit.type);
    const spade = isPlainBuilder(def);
    if (!spade && !spreadsFaith(def)) continue;
    own.roused.add(unit.id);
    const choice = spade
      ? workerCommand(state, player, unit, sitting)
      : def.purges === true
        ? inquisitorCommand(state, player, unit, sitting)
        : def.prophesies === true
          ? prophetCommand(state, player, unit, sitting)
          : apostleCommand(state, player, unit, sitting);
    if (choice === null || choice.command.type === 'sleepUnit' || choice.command.type === 'fortify') continue;
    return {
      kind: 'unitOrder',
      command: choice.command,
      subject: choice.subject ?? unitLabel(unit),
      tacticalOrigin: choice.tacticalOrigin,
      summary: `${spade ? 'Rouses a sleeping worker — there is ground for it now.' : `Wakes a sleeping ${def.name.toLowerCase()}: there is work for it now.`} ${choice.summary}`,
      candidates: choice.candidates,
      focus: choice.focus ?? { col: unit.col, row: unit.row },
    };
  }
  return null;
}

/**
 * **The campaign wakes its own army**, or `null` — one dug-in soldier of a seat
 * at war, asked whether the board has moved under it.
 *
 * Why it has to exist. **A trench is a standing order and nothing but a march or
 * a blow ends one**: `breakFortify` (`state.ts`) has exactly three callers —
 * `advanceAlongPath` when a position changes, `applyCombat` when a piece swings,
 * and `captureUnit` — and `unitAwaitsOrders` answers *false* for anything
 * carrying `fortified`. So a soldier that stood down once is a soldier
 * `firstBlocker` never names again, and this bot only ever hears about a piece
 * through `firstBlocker`. Every stand-down in this file therefore used to be
 * permanent, which is most of what the user was actually looking at
 * (2026-09-07): *"parking units near my lands"* is a stack that dug in years ago
 * and was never asked a second question.
 *
 * A campaign cannot live with that. Its whole shape is *gather, then push*, and
 * the gathering piece has nothing to do on the turn it arrives — so it digs in,
 * and if nothing wakes it the force it was part of never reaches the strike
 * force it is waiting for.
 *
 * **The only answer it will take is a march or a blow**, and that is what makes
 * the arm monotone rather than a loop: both break the trench by construction
 * (the two callers above), so this function cannot answer twice about the same
 * piece. A dug-in piece the soldier arm would only stand down again — the hurt
 * one mending, the one already at its muster — is left exactly where it is.
 * The argument holds only for a march that takes a step, so each piece is
 * called at most once a turn (`BotSitting.called`; see the clause in the body).
 *
 * Gated on a war because it is the campaign's arm and nothing else's: a seat at
 * peace with a fortified line has no business shuffling it, and the cost of the
 * sweep is paid only by seats that are fighting.
 *
 * **A piece whose answer is to stay is asked again at the next decision, and
 * that is on purpose** (bot batch BP9, fault 2). The end check of bot pass 3
 * found this arm at 59% of seed 7's turns 109 to 116, nearly all of it in path
 * searches for pieces that then stayed. Remembering a "stay" for the rest of the
 * seat's turn would change play: in the pinned 120-turn duel, 137 stay answers
 * turned into a march or a blow later in the same turn, after another piece of
 * the seat moved off a hex, gathered at the muster or struck a blow. So the
 * answer is not remembered. What BP9 cut is the price of each ask: the march's
 * goals and the muster's goals are each searched as one list
 * (`findPathToFirst`), so a town across the water costs one failed search and
 * not four. The answers are the ones the loop of `findPath` gave.
 */
function wakeTheCampaign(
  state: GameState,
  player: Player,
  sitting?: BotSitting,
): BotDecision | null {
  if (!atWarWithAnybody(state, player.id)) return null;
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  for (const unit of state.units) {
    if (unit.ownerId !== player.id) continue;
    if (unit.movesLeft <= 0 || unit.hasAttacked === true) continue;
    if (!isFieldSoldier(unitDef(unit.type))) continue;
    // **The two ways a soldier stops asking**, and neither of them is a decision
    // this bot ever took: a trench (`fortified`) and a march to a hex it
    // will never be allowed to stand on (`marchIsStalled`). Both make
    // `unitAwaitsOrders` answer *false* for ever. Asked last of these tests because
    // `canStopOn` is the dear one, and the order of pure tests changes no answer.
    if (unit.fortified === undefined && !marchIsStalled(state, unit)) continue;
    // **One call a piece a turn.** A march that takes no step does not break the
    // trench (`breakFortify` runs only when a piece changes hex), so a dug-in
    // piece that cannot take its first step (the hex it would have to stop on
    // is full of its own side's pieces) stays dug in after the order is
    // accepted, and this arm asked again gives the same order. Before this bound the driver sent that one `moveUnit` until its
    // command budget ran out: about 390 copies a turn (the browser performance
    // audit of 2026-10-06, finding 1). The first call is kept because a piece
    // that *can* step should walk now, not at the end of the turn.
    if (own !== null && own.called.has(unit.id)) continue;
    const choice = soldierCommand(state, player, unit, sitting);
    if (choice === null) continue;
    if (choice.command.type !== 'moveUnit' && choice.command.type !== 'attack') continue;
    // A caller with no sitting cannot remember the call, so it gets the
    // narrower rule `reaskTheMarch` uses: an order to the hex the stored route
    // already ends on is the same march, and is not sent.
    if (own === null && choice.command.type === 'moveUnit') {
      const was = marchEnd(unit);
      const to = choice.command.target;
      if (was !== null && was.col === to.col && was.row === to.row) continue;
    }
    own?.called.add(unit.id);
    return {
      kind: 'unitOrder',
      command: choice.command,
      subject: choice.subject ?? unitLabel(unit),
      tacticalOrigin: choice.tacticalOrigin,
      summary: `Calls a dug-in piece back to the colours — the campaign has moved. ${choice.summary}`,
      candidates: choice.candidates,
      focus: choice.focus ?? { col: unit.col, row: unit.row },
    };
  }
  return null;
}

/**
 * **The hunt wakes its own pieces**, or `null` (bot pass 3, batch BP8;
 * `docs/flags.md` (ooooooo) P5).
 *
 * A trench is a standing order and `firstBlocker` never names a dug-in piece
 * again (see `wakeTheCampaign`), so before this batch a soldier that dug in
 * once, because no camp was worth a march that turn, stood there for the rest
 * of the game while camps came and went beside it. On seed 42 at turn 60, one
 * seat had 12 of its 13 soldiers dug in, eight of them a hex from a town, and
 * had cleared no camp. And a piece holding at a camp's door for the rest of the
 * force has to be asked again on the turn the force is whole, or it never
 * strikes.
 *
 * So one dug-in or sleeping field soldier at a time is asked the soldier's
 * questions again (`soldierCommand`), under three bounds:
 *
 *   · only while every town is held, only a piece that holds no town
 *     (`isRedundant`), and only a piece within `camps.marchReach` of a camp
 *     whose force is short and can be made whole, or beside a camp whose force
 *     is whole (`huntCamps`, read once a sitting): the hunt's own guards, asked
 *     before the dear part;
 *   · **once a turn a piece** (`BotSitting.called`, which `wakeTheCampaign`
 *     shares), marked before it is asked, so a piece whose answer is to stay
 *     costs one ask and no more;
 *   · **only a march or a blow is sent**, as in `wakeTheCampaign`: both break
 *     the trench, and a piece that would only dig in again is left where it is.
 *
 * A caller with no sitting of this seat's gets nothing, for `reaskTheMarch`'s
 * reason: without the bound the ask would repeat on every decision.
 */
function wakeTheHunt(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  if (own === null || state.camps.length === 0) return null;
  if (!townsAreHeld(state, player)) return null;
  const reach = Math.max(1, aiFor(player).camps.marchReach);
  own.hunt ??= huntCamps(state, player);
  const hunt = own.hunt;
  if (hunt.short.length === 0 && hunt.whole.length === 0) return null;
  for (const unit of state.units) {
    if (unit.ownerId !== player.id) continue;
    if (unit.fortified === undefined && unit.sleeping !== true) continue;
    if (unit.movesLeft <= 0 || unit.hasAttacked === true) continue;
    if (own.called.has(unit.id)) continue;
    if (!isFieldSoldier(unitDef(unit.type))) continue;
    const here = getTileAt(state.map, unit.col, unit.row);
    if (!here) continue;
    const from = tileHex(here);
    // A piece in reach of a camp whose force is short may join it; a piece
    // beside a camp whose force is whole may strike.
    const within = (camps: readonly { col: number; row: number }[], hexes: number): boolean =>
      camps.some((camp) => {
        const tile = getTileAt(state.map, camp.col, camp.row);
        return tile !== undefined && wrappedDistance(state.map, from, tileHex(tile)) <= hexes;
      });
    if (!within(hunt.short, reach) && !within(hunt.whole, 1)) continue;
    if (!isRedundant(state, player, unit)) continue;
    own.called.add(unit.id);
    const choice = soldierCommand(state, player, unit, sitting);
    if (choice === null) continue;
    if (choice.command.type !== 'moveUnit' && choice.command.type !== 'attack') continue;
    return {
      kind: 'unitOrder',
      command: choice.command,
      subject: choice.subject ?? unitLabel(unit),
      tacticalOrigin: choice.tacticalOrigin,
      summary: `Calls a dug-in piece out for the hunt. ${choice.summary}`,
      candidates: choice.candidates,
      focus: choice.focus ?? { col: unit.col, row: unit.row },
    };
  }
  return null;
}

/**
 * The camps `wakeTheHunt` is about, read once a sitting (batch BP8): every camp
 * within `military.campHuntRadius` of one of this seat's towns, sorted by its
 * force (`campForce`) into the ones still short that the seat can make whole and
 * the ones whose force is whole. A camp the seat cannot field a force for is in
 * neither, and wakes nobody.
 */
function huntCamps(
  state: GameState,
  player: Player,
): { short: { col: number; row: number }[]; whole: { col: number; row: number }[] } {
  const ai = aiFor(player);
  const short: { col: number; row: number }[] = [];
  const whole: { col: number; row: number }[] = [];
  for (const camp of state.camps) {
    if (nearOwnCity(state, player, camp.col, camp.row, ai.military.campHuntRadius) === null) continue;
    const force = campForce(state, player, camp, null);
    if (force.others > 0 && force.others >= force.wanted) whole.push({ col: camp.col, row: camp.row });
    else if (force.others + force.spare >= force.wanted) short.push({ col: camp.col, row: camp.row });
  }
  return { short, whole };
}

/**
 * **The march, re-asked** — one piece already under orders, asked whether the
 * board it was aimed at is still the board it is walking on (batch X7).
 *
 * Why it has to exist. Since the standing-orders ruling (2026-09-08, schema 98,
 * `docs/flags.md` (bbb)) `resetMovement` refills an allowance and **resumes
 * nothing**: `spendLeftoverMovement` is the only phase that walks a stored path,
 * and it walks it at the *end* of the turn on that turn's own points. So a
 * column opens its owner's turn standing where it stopped, holding a full
 * allowance and still carrying the rest of its route — and the simulation has
 * a predicate for exactly that piece. There are two of them, and the split is
 * `unitOfferedForOrders`' own docblock:
 *
 *   · `unitAwaitsOrders` — the **narrow** one, which answers *false* the moment
 *     a piece has a path. It is what `firstBlocker` raises, and `firstBlocker`
 *     is the only way this bot ever heard about a piece at all;
 *   · `unitOfferedForOrders` — the **wide** one, `awaits orders || (a stored
 *     path && movement left)`. It is what the interface *offers* a player, and
 *     until this batch it had no bot caller (`docs/audit/bot-pass-2.md`'s
 *     standing-orders row).
 *
 * The consequence was a piece that could not change its mind. A settler six
 * hexes from the site the expansion chain named walked all six of them while a
 * rival founded on the site, a camp appeared beside its road and better ground
 * opened two hexes off its path; a spade walked to a hex another spade improved
 * on the way. Two narrower patches already covered two cases — `wakeTheCampaign`
 * (a soldier of a seat at war) and `marchIsStalled` (a march to a hex the piece
 * will never be allowed to stand on) — and neither covers a civilian on an
 * ordinary walk across a board that simply moved.
 *
 * **`wakeIdleSettler`'s shape, generalised**, and that is the whole of the
 * implementation: ask the arm that ordered the piece what it would say *now*,
 * and send that — the arm, not a second opinion about marches, so a settler is
 * re-asked by the settle table and a worker by the improvement plan and neither
 * rule is written twice.
 *
 * Three clauses keep it from being churn:
 *
 *   · **The same destination is silence.** A re-issue whose `moveUnit` names the
 *     hex the standing path already ends on is a command that changes nothing —
 *     the piece would walk the same route at the end of the turn either way —
 *     so it is not sent. On a board that has not moved this arm emits nothing
 *     at all, which is the property that lets it sit in `housekeeping`.
 *   · **A stand-down never cancels a march.** `standDown` is every arm's last
 *     line and it is right for a piece with nothing to do *where it stands*; a
 *     piece already walking somewhere has something to do, and answering it with
 *     `sleepUnit` or `fortify` would throw away a route to replace it with
 *     nothing. `wakeIdleSettler` refuses the same answer for the same reason.
 *   · **At most `driver.reaskPerTurn` asks a piece a turn**, banked in the
 *     sitting. The bound is on the *ask*, so a piece whose answer was silence is
 *     not asked twice either — see the knob's own docblock for why the ask is
 *     the expensive half. It is also what keeps this loop finite: there are
 *     finitely many pieces and each is struck off as it is asked.
 *
 * A caller with no sitting of this seat's gets **nothing**, which is where this
 * arm and `reaimBeeline` part company. That one is idempotent by construction
 * and merely bounded; this one has no such argument to fall back on — an
 * unbounded re-ask would re-walk every marching piece's arm on every ask of the
 * driver's loop — so the bound is not a guard on the behaviour, it *is* the
 * behaviour, and an arm without it is an arm that should not run.
 */
function reaskTheMarch(
  state: GameState,
  player: Player,
  sitting?: BotSitting,
): BotDecision | null {
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  if (own === null) return null;
  const budget = Math.max(0, aiConfigFor(player.persona, player.id).driver.reaskPerTurn);
  if (budget === 0) return null;
  for (const unit of state.units) {
    if (unit.ownerId !== player.id) continue;
    // The wide predicate, asked of the simulation rather than restated here —
    // a piece with movement in hand and a route still drawn. A piece with *no*
    // route is the narrow predicate's and reaches this bot through
    // `firstBlocker`, so `was === null` is that piece and it is left alone.
    if (!unitOfferedForOrders(unit)) continue;
    // A preacher on its way to open a mission is left to its errand.
    if (unit.missionTo !== undefined) continue;
    const was = marchEnd(unit);
    if (was === null) continue;
    if ((own.reasked.get(unit.id) ?? 0) >= budget) continue;
    own.reasked.set(unit.id, (own.reasked.get(unit.id) ?? 0) + 1);
    const fresh = unitCommand(state, player, unit.id, sitting);
    if (fresh === null) continue;
    const order = fresh.command;
    // Standing down is not an answer to a piece that is already going somewhere.
    if (order.type === 'sleepUnit' || order.type === 'fortify') continue;
    // The same destination is the same march: no command, no churn.
    if (order.type === 'moveUnit' && order.target.col === was.col && order.target.row === was.row) {
      continue;
    }
    const now = fresh.focus ?? { col: unit.col, row: unit.row };
    const why = staleMarchReason(state, player, unit, was);
    return {
      ...fresh,
      summary: `Re-asks a piece already under orders — ${why}. ${fresh.summary}`,
      candidates: withReason(
        fresh.candidates,
        `re-asked: ${why}; the arm now names (${now.col},${now.row})`,
      ),
    };
  }
  return null;
}

/** Where a standing order ends, or `null` when the piece is carrying none. */
function marchEnd(unit: Unit): { col: number; row: number } | null {
  const path = unit.path;
  if (path === undefined || path.length === 0) return null;
  return path[path.length - 1] ?? null;
}

/**
 * Why the hex this piece was walking to is no longer the answer — **the
 * simulation's own sentence wherever it has one**.
 *
 * A settler's stale march has a printed refusal behind it (`foundingErrorAt`:
 * the site is inside somebody's borders, a town stands too near, a town stands
 * on it) and that refusal is the honest reason to print, exactly as every
 * refused candidate in this file prints the rules' words rather than a
 * paraphrase. Every other piece's is a plainer fact — the arm weighed the board
 * again and named somewhere else — and saying so is better than inventing a
 * cause the bot did not actually read.
 */
function staleMarchReason(
  state: GameState,
  player: Player,
  unit: Unit,
  was: { col: number; row: number },
): string {
  const tile = getTileAt(state.map, was.col, was.row);
  if (tile === undefined) return `(${was.col},${was.row}) is no longer on the board`;
  if (unitDef(unit.type).foundsCity === true) {
    const taken = foundingErrorAt(state, player.id, tile);
    if (taken !== null) return `the site at (${was.col},${was.row}) is taken — ${taken}`;
  }
  return `the board has moved under its march to (${was.col},${was.row})`;
}

/**
 * The chosen candidate's arithmetic with **one more line at the head of it**,
 * saying why the piece was asked a second time.
 *
 * A zero-valued term at the *front* of the fold, which is the one place a line
 * can be added without changing a single figure: `foldTerms` starts its
 * accumulator at zero and applies each term in order, so `0 + 0` followed by the
 * original list is bit-for-bit the original sum. That is not fussiness — the
 * slow tier asserts `foldTerms(candidate.terms) === candidate.score` with `===`,
 * and a reason that moved a score by an ulp would be a reason that broke the
 * contract it was written to explain.
 *
 * It rides the chosen row rather than a row of its own because the reason is
 * *about the choice*: a candidate scoring nothing, sitting in the table beside
 * the hexes the arm actually weighed, would read as something the bot compared.
 */
function withReason(candidates: readonly BotCandidate[], reason: string): BotCandidate[] {
  let said = false;
  const table = candidates.map((candidate) => {
    if (said || !candidate.chosen) return candidate;
    said = true;
    return { ...candidate, terms: [{ label: reason, value: 0 }, ...candidate.terms] };
  });
  // An arm that took an order without marking a row — none does today, and the
  // promise is that a re-issue always says why. A row of its own then, scoring
  // the nothing it is: the reason is said either way.
  if (!said) table.push({ label: reason, score: 0, chosen: false, terms: [{ label: reason, value: 0 }] });
  return table;
}

/**
 * **A town building a city project is asked again each turn** whether
 * something else is worth more, and given it in front of the project.
 *
 * Until 2026-12-20 a project never left the queue, so a town that started one
 * never raised the `cityProduction` blocker again, and this arm was the only
 * way such a town re-decided. Projects now complete and leave the queue (the
 * city projects of 2026-12-20), so the blocker fires again when one finishes.
 * The arm stays for a smaller reason: a project is the row a town builds when
 * nothing else is worth more, so a better row (a building a new technology
 * opened, say) goes in front of it at once and does not wait for the project
 * to finish.
 *
 * The project is never cancelled. It waits behind the new row with its hammers
 * parked (`queueAhead`), and resumes when that row is done.
 *
 * **It terminates.** It fires only while the queue's front is a project, and
 * only when `chooseProduction` (the same scorer, on the same state) names
 * something else. Once the new row is at the front, the arm is silent. Two
 * calls of one pure function on one state cannot disagree, so there is no
 * oscillation to guard against.
 *
 * **A puppet takes the same arm through a narrower door** (batch PP1): the town
 * is asked by `puppetRedecisionTable`, which defends the running project by
 * `puppet.switchMargin` and will only displace it with a building. The human
 * seat's half, `autoPickPuppets` in `controls.ts`, asks the same function.
 *
 * The Great Work project is skipped: a town in it is in a mode, and
 * `greatWorkFunding` decides it.
 */
function projectIdleCommand(
  state: GameState,
  player: Player,
  sitting?: BotSitting,
): BotDecision | null {
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    const front = city.queue[0];
    if (front === undefined || front.kind !== 'project') continue;
    if (greatWorkYield(front) !== undefined) continue;
    if (city.puppet === true) {
      const turn = puppetRedecisionTable(state, player, city, sitting);
      if (turn === null) continue;
      return puppetTurnDecision(state, player, city, turn.front, turn.wanted, turn.candidates);
    }
    const table = productionTable(state, player, city, sitting);
    const wanted = table.best;
    if (wanted === null) continue;
    // The scorer still prefers the project that is already running: nothing
    // to say.
    if (sameItem(wanted, front)) continue;
    // **And the hammers already in the project argue for finishing it**
    // (batch S2). The puppet's own re-decision charges exactly this, and the two
    // arms of one question must not disagree about what a half-paid row is
    // worth: a switch parks the basket, and a town most of the way through a
    // project is a town with something nearly in hand.
    const challenger = scoreOf(table.ranked, wanted);
    const running = scoreOf(table.ranked, front);
    if (challenger !== null && running !== null) {
      const share = strandShare(state, player, city);
      if (share > 0 && challenger <= running + Math.abs(running) * share) continue;
    }
    // The project is never cancelled. It waits behind the thing worth more.
    // Both subtractions that make the command one the reducer will take are
    // `queueAhead`'s, and its docblock is where they are argued.
    return {
      kind: 'build',
      command: {
        type: 'setCityProduction',
        playerId: player.id,
        cityId: city.id,
        queue: queueAhead(state, player, city, wanted),
      },
      subject: townSubject(city),
      summary:
        `${city.name} is building ${itemName(front)}, and ${itemName(wanted)} is worth more, ` +
        `so it goes in front.`,
      candidates: table.candidates,
      focus: { col: city.col, row: city.row },
    };
  }
  return null;
}

/**
 * **The queue with `wanted` at the front of it**, and the two subtractions that
 * make the command one the reducer will actually take.
 *
 * *Minus whatever `wanted` already is.* A town may be holding two projects,
 * and the reducer refuses a queue that names one twice (`validateQueue`) — so a
 * `wanted` the queue already holds is *promoted* to the front rather than added
 * to it. That is the same command either way and it keeps the caller's
 * termination argument exact: after it lands, `wanted` **is** the front, so the
 * guard that asked the question falls silent.
 *
 * *And minus anything the world has killed since it was queued* (2026-09-05): a
 * wonder a rival finished, a row a lost resource shut. The reducer validates the
 * WHOLE queue, so one dead row deep in the tail refused this command every turn
 * for ever — the 200-turn arena caught a seat idling fifty-six turns behind The
 * Grand Satrapy a rival had already raised. The reducer's own gate decides what
 * is dead, never a reading of ours.
 *
 * Two callers, and they are the two halves of one rule: the idling town
 * (`projectIdleCommand`) and the puppet turning off its tithe
 * (`puppetTurnDecision`). `controls.ts` sends the puppet's through the same
 * builder, so a human seat and a bot seat write byte-identical commands.
 */
export function queueAhead(
  state: GameState,
  player: Player,
  city: City,
  wanted: QueueItem,
): QueueItem[] {
  // **Walked as the reducer walks it**, not filtered row by row (batch R5). A
  // queued unit reserves its strategic copy, so a row asked on its own sees its
  // own reservation and every other row's — a horseman standing in this very
  // queue would have judged itself unbuildable and been dropped. `acceptableQueue`
  // asks each row against the rows already kept ahead of it, which is
  // `validateQueue`'s own question and therefore the only one whose answer the
  // reducer will agree with.
  const rest = city.queue.filter((item) => !sameItem(item, wanted));
  return acceptableQueue(state, player, city, [wanted, ...rest]);
}

/**
 * **"Uruk (puppet) · Uruk turns from Tithes to Library."** — the switch as its
 * own line in the decision feed (batch PP1, clause 4 of the ruling).
 *
 * It is a separate sentence from the idling town's because it is a different
 * event: that one is a town that never re-decided at all, this one is a town
 * changing its mind about a decision it took and has been running since. A
 * reader watching a seat's puppets ought to be able to see the moment one turns,
 * and `townSubject` has already told them whose choice it was not.
 */
function puppetTurnDecision(
  state: GameState,
  player: Player,
  city: City,
  front: QueueItem,
  wanted: QueueItem,
  candidates: BotCandidate[],
): BotDecision {
  return {
    kind: 'build',
    command: {
      type: 'setCityProduction',
      playerId: player.id,
      cityId: city.id,
      queue: queueAhead(state, player, city, wanted),
    },
    subject: townSubject(city),
    summary: `${city.name} turns from ${itemName(front)} to ${itemName(wanted)}.`,
    candidates,
    focus: { col: city.col, row: city.row },
  };
}

/** Two queue rows naming the same thing. `validateQueue`'s own reading. */
function sameItem(a: QueueItem, b: QueueItem): boolean {
  return a.kind === b.kind && a.id === b.id && greatWorkYield(a) === greatWorkYield(b);
}

// --- solvency ---------------------------------------------------------------

/**
 * The one piece this empire lets go, or `null` — the sharp end of Entry LIX's
 * first finding.
 *
 * The arena's two seats ended at −1,642 in the treasury with the creditors'
 * sweep unable to right it, and the reason is that a bot with no disband policy
 * has exactly one way out of a deficit: wait for the sweep to take a piece it
 * did not choose. This chooses.
 *
 * Four guards, and each closes a different way this could be a catastrophe
 * rather than a saving:
 *
 *   · it only ever fires **in arrears, or headed into arrears, and bleeding**
 *     — income under `disbandBelowIncome`, and a treasury that is under
 *     `solvency.arrearsTreasury` now or will be within `solvency.runwayTurns`
 *     turns at the present rate (`headedIntoArrears`). A rich empire with a bad
 *     turn keeps its army. A poor one with a deficit it cannot carry starts
 *     letting pieces go while it still has coin, rather than after it has
 *     none, and stops as soon as the treasury can carry what is left;
 *   · it never takes the **last garrison** of a town (`military.garrisonPerCity`
 *     is the same figure the whole military branch reads), and never any piece
 *     standing in a town with an enemy nearby;
 *   · it never takes the empire below `solvency.minArmy` pieces in total — an
 *     empire with no army at all is not solvent, it is finished;
 *   · it only takes a piece that **is actually on the payroll** (`unitUpkeepOf`,
 *     which is the *piece's* reading and so respects `Unit.freeUpkeep`): letting
 *     go of a settler saves nothing at all. Since Commerce batch T9 the reading
 *     is net of a waiver hung on the piece (`upkeepWaived`, Mercenary
 *     Contracts), so a unit that costs nothing for now is not let go first.
 *
 * Which piece: the one paying the most gold per point of strength — the worst
 * value on the payroll, which is exactly what "redundant" means when every piece
 * is doing the same job. Ties by `state.units` order, which is a fact about the
 * board and therefore part of the replay. `disbandError` is the single gate, so
 * a routed caravan is refused by the rules rather than by a clause here.
 *
 * **Monotone**, which is what keeps the driver's loop finite: every accepted
 * disband removes a piece, so the empire cannot be asked to let the same one go
 * twice.
 *
 * **Batch BP1** (`docs/flags.md` (ooooooo) P2) adds two things:
 *
 *   - **the books are the sitting's.** The net is read once when the seat's
 *     turn opens (`seatBooks`) and moved by what the wages have done since
 *     (`netNow`), so a piece let go this turn counts at once. It used to price
 *     every town in the empire before every decision.
 *   - **a new unit is kept.** A unit raised within `solvency.keepRecruitsTurns`
 *     turns (the muster roll, `raisedWithin`) is not let go, unless the net is
 *     below nought and the treasury would reach nought within
 *     `solvency.recruitRunwayTurns` turns. The build arm no longer trains a
 *     soldier the seat cannot pay for (`armySupport`), so this guard catches
 *     what the forecast could not see coming.
 *   - **under a real threat, nothing goes until the treasury runs out.** At war
 *     or with a town under attack the build arm trains to the line where the
 *     treasury would reach nought within `recruitRunwayTurns` turns, so this arm
 *     reads that line too. Measured on the second after set: without it, seats
 *     at war trained a soldier a turn and shed an old one a turn (8,170 hammers
 *     let go on seed 2; 1,175 with it).
 */
function disbandCommand(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  const ai = aiFor(player);
  const net = netNow(state, player.id, seatBooks(state, player, sitting));
  if (net >= ai.solvency.disbandBelowIncome) return null;
  const runway = Math.max(0, ai.solvency.runwayTurns);
  if (!headedIntoArrears(player.gold, net, ai)) return null;
  if (countSoldiers(state, player.id) <= Math.max(0, ai.solvency.minArmy)) return null;
  const keepTurns = Math.max(0, ai.solvency.keepRecruitsTurns);
  const runningOut = net < 0 && player.gold + net * Math.max(0, ai.solvency.recruitRunwayTurns) < 0;
  // **Under a real threat the army is kept until the treasury runs out** (batch
  // BP1). The build arm trains past the disband line while the seat is at war or
  // a town is under attack (`soldiersCarried`), so letting a piece go at that
  // same line would undo what the build arm has just decided it needs. Both arms
  // read the same line under a threat: the treasury reaching nought within
  // `solvency.recruitRunwayTurns` turns. Asked only past the two early returns
  // above, so a solvent seat never pays for the sweep.
  if (!runningOut && realThreat(state, player, ai) !== null) return null;

  const candidates: BotCandidate[] = [];
  let worst: Unit | null = null;
  let worstValue = Infinity;
  let worstCandidate: BotCandidate | null = null;
  for (const unit of state.units) {
    if (unit.ownerId !== player.id) continue;
    // **What letting it go saves**, net of a waiver hung on the unit (Commerce
    // batch T9, Mercenary Contracts' twenty turns): a waived unit costs the
    // payroll nothing until its waiver runs out, so it is not on the payroll.
    const upkeep = upkeepWaived(state, unit) ? 0 : unitUpkeepOf(unit);
    if (upkeep <= 0) {
      candidates.push(refused(unitLabel(unit), 'it is not on the payroll — letting it go saves nothing'));
      continue;
    }
    const rule = disbandError(state, player.id, unit.id);
    if (rule !== null) {
      candidates.push(refused(unitLabel(unit), rule));
      continue;
    }
    if (!isRedundant(state, player, unit)) {
      candidates.push(refused(unitLabel(unit), 'it is the last thing holding its town, or its town is threatened'));
      continue;
    }
    if (!runningOut && raisedWithin(state, unit, keepTurns)) {
      candidates.push(
        refused(
          unitLabel(unit),
          `it was raised within the last ${keepTurns} turns, and the treasury will not run out within ` +
            `${ai.solvency.recruitRunwayTurns} turns`,
        ),
      );
      continue;
    }
    const def = unitDef(unit.type);
    const strength = Math.max(1, Math.max(def.combatStrength, def.rangedStrength ?? 0));
    const value = strength / upkeep;
    // **The lowest score is the one let go**, which is the one place in this bot
    // where the best candidate is the smallest number: the sort key is strength
    // bought per coin of wage, and the worst value on the payroll is what
    // "redundant" means when every piece is doing the same job.
    const candidate: BotCandidate = {
      label: unitLabel(unit),
      score: value,
      chosen: false,
      terms: [
        { label: `${strength} strength`, value: strength },
        { label: `÷ ${upkeep} gold a turn in wages`, value: upkeep, op: 'div' },
      ],
    };
    candidates.push(candidate);
    if (value < worstValue) {
      worstValue = value;
      worst = unit;
      worstCandidate = candidate;
    }
  }
  if (worst === null) return null;
  if (worstCandidate !== null) worstCandidate.chosen = true;
  return {
    kind: 'disband',
    command: { type: 'disbandUnit', playerId: player.id, unitId: worst.id },
    subject: unitLabel(worst),
    summary:
      (player.gold < ai.solvency.arrearsTreasury
        ? `In arrears at ${player.gold} gold and ${net} a turn: lets go the worst `
        : `${player.gold} gold at ${net} a turn will not last ${runway} turns: lets go the worst `) +
      'strength-per-wage piece it is allowed to. Lowest score wins here.',
    candidates,
    focus: { col: worst.col, row: worst.row },
  };
}

// `headedIntoArrears` moved to `armySupport.ts` (batch BP1), where the soldier
// forecast solves the same test for the number of soldiers a seat can pay for.

/**
 * May this piece be let go without leaving a town open?
 *
 * A piece standing in one of this empire's towns is redundant only while the
 * town would still hold its garrison without it **and** nothing hostile is
 * standing near that town. A piece in the field is redundant by default: it is
 * not holding anything.
 */
function isRedundant(state: GameState, player: Player, unit: Unit): boolean {
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    if (city.col !== unit.col || city.row !== unit.row) continue;
    if (!redundantIn(state, player, city)) return false;
  }
  return true;
}

/** `isRedundant`'s clause for a piece standing in this town of the seat. */
function redundantIn(state: GameState, player: Player, city: City): boolean {
  // What the town is owed, which is more for a town in unrest (batch WC1).
  if (garrisonAt(state, player.id, city) - 1 < garrisonOwed(aiFor(player), city)) return false;
  return !cityIsThreatened(state, player, city);
}

// --- the citizen levy ---------------------------------------------------------

/**
 * **A citizen spent on a levy** (the bot levy batch; the user's answer of
 * 2026-10-23 to question 2 of `docs/plans/expansionist-themes-triage.md`).
 *
 * Every town of this seat, every line of its levy menu (`levyOptions`, the city
 * panel's own list, each line with the reducer's own refusal), priced by
 * `explainCitizenLevy` (`value.ts`): what the citizen buys, less the citizen
 * it spends, plus what the seated cards add to a levy. The best line worth
 * more than nothing is taken. A tie goes to the first town in founding order
 * and then to the first line in the menu's order, so a replay takes the same
 * levy.
 *
 * Kept cheap, because housekeeping is asked after every command:
 *
 *   · a seat whose seated cards grant no levy answers at once;
 *   · a town that has levied this turn is not weighed again. The waiting
 *     period is at least a turn, and on The Slack Season's turns there is no
 *     wait, so without this one town could spend citizen after citizen on one
 *     board;
 *   · a town with no line worth taking is weighed once a turn
 *     (`BotSitting.levyWeighed`).
 *
 * Monotone, which keeps the driver's loop finite: a levy stamps its town
 * (`City.levy.turn`), so no town is proposed twice in a turn.
 */
function levyDecision(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  let grants = false;
  for (const { effect } of effectsOfKind(state, player.id, 'levy')) {
    if (effect.use !== undefined) {
      grants = true;
      break;
    }
  }
  if (!grants) return null;
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  const ctx = seatContext(state, player, sitting);
  const candidates: BotCandidate[] = [];
  let best: { city: City; use: LevyUse; candidate: BotCandidate } | null = null;
  for (const city of state.cities) {
    if (city.ownerId !== player.id || city.puppet === true) continue;
    if (city.levy?.turn === state.turn) continue;
    if (own !== null && own.levyWeighed.has(city.id)) continue;
    let worthTaking = false;
    for (const option of levyOptions(state, player.id, city)) {
      const label = `${city.name}: ${option.label}`;
      if (option.blocked !== null) {
        candidates.push(refused(label, option.blocked));
        continue;
      }
      const appraisal = explainCitizenLevy(city, option.use, ctx, option.unit);
      const candidate: BotCandidate = {
        label,
        score: appraisal.total,
        chosen: false,
        terms: appraisal.terms,
      };
      candidates.push(candidate);
      if (appraisal.total <= 0) continue;
      worthTaking = true;
      if (best === null || appraisal.total > best.candidate.score) best = { city, use: option.use, candidate };
    }
    if (!worthTaking && own !== null) own.levyWeighed.add(city.id);
  }
  if (best === null) return null;
  best.candidate.chosen = true;
  const scored = candidates.filter((candidate) => candidate.rejected === undefined).length;
  // A rite is the one use whose command names more: the rite the line was priced
  // on (Human Sacrifice, batch DT19). The line is open only when the gate takes one.
  const rite = best.use === 'rite' ? bestLevyRite(ctx)?.rite : undefined;
  return {
    kind: 'levy',
    command: {
      type: 'levyCitizen',
      playerId: player.id,
      cityId: best.city.id,
      use: best.use,
      ...(rite === undefined ? {} : { rite }),
    },
    subject: townSubject(best.city),
    summary:
      `${best.city.name} spends a citizen on a levy (${best.candidate.label}): worth ` +
      `${round1(best.candidate.score)} after the citizen it costs, the best of ${scored} ` +
      `levy line${scored === 1 ? '' : 's'} the rules allow now.`,
    candidates,
    focus: { col: best.city.col, row: best.city.row },
  };
}

/**
 * The seated cards that pay a citizen for a soldier retired in one of this
 * seat's towns (Veteran Colonies): `disband` riders whose grant has citizens.
 * Read off the live law, as the simulation reads it when the moment comes.
 */
function retireRiders(state: GameState, playerId: number) {
  return effectsOfKind(state, playerId, 'windfallRider').filter(
    (row) => row.effect.occasion === 'disband' && (row.effect.grant?.citizens ?? 0) > 0,
  );
}

/**
 * **A surplus soldier retired for a citizen** (the bot levy batch).
 *
 * Veteran Colonies pays a citizen for a soldier retired in one of the seat's
 * towns. Reading 26 of `docs/plans/expansionist-themes-triage.md` is the loop
 * it makes with a levy: a citizen spent on a soldier comes home when the
 * soldier retires. This arm is the bot's half of that loop, and the rate it
 * implies is what prices the card (`occasionRate`'s `disband`, `value.ts`).
 *
 * It fires only when all of these hold. Each one stops it from leaving the
 * seat weaker than it means to be:
 *
 *   · a seated card pays a citizen for the retirement (`retireRiders`);
 *   · the seat is at war with no other empire, and no enemy is near its towns;
 *   · the army stands over what the seat wants (`levyReading`) by at least a
 *     whole soldier, so the retirement leaves it at or over that figure;
 *   · the piece stands in one of the seat's towns that the card admits, the
 *     simulation would let it go (`disbandError`), and it is not the last
 *     garrison of its town or in a threatened town (`isRedundant`).
 *
 * Which piece: the weakest, then the first in `state.units` order. A unit
 * raised for free counts as well (the user's ruling of 2026-10-23 on reading
 * 25: every military unit that retires in a town gives a citizen).
 *
 * Monotone: each retirement removes a piece, and the army count it is gated
 * on falls with it.
 */
function retireCommand(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  const riders = retireRiders(state, player.id);
  if (riders.length === 0) return null;
  if (atWarWithAnybody(state, player.id)) return null;
  const ctx = seatContext(state, player, sitting);
  if (ctx.threat > 0) return null;
  const army = levyReading(ctx);
  if (army.held - 1 < army.wanted) return null;

  const candidates: BotCandidate[] = [];
  let pick: { unit: Unit; town: City; source: string; candidate: BotCandidate } | null = null;
  for (const unit of state.units) {
    if (unit.ownerId !== player.id) continue;
    const def = unitDef(unit.type);
    if (!isFieldSoldier(def)) continue;
    const town = cityAt(state, unit.col, unit.row);
    if (town === undefined || town.ownerId !== player.id) continue;
    const rider = riders.find(
      (row) =>
        (row.effect.class === undefined || unitMatches(unit.type, row.effect.class)) &&
        (row.effect.inTown === undefined ||
          row.effect.inTown === true ||
          cityScopeAdmits(state, town, row.effect.inTown, player.id)),
    );
    if (rider === undefined) continue;
    const label = `${unitLabel(unit)} in ${town.name}`;
    const rule = disbandError(state, player.id, unit.id);
    if (rule !== null) {
      candidates.push(refused(label, rule));
      continue;
    }
    if (!isRedundant(state, player, unit)) {
      candidates.push(refused(label, 'it is the last thing holding its town, or its town is threatened'));
      continue;
    }
    const strength = Math.max(def.combatStrength, def.rangedStrength ?? 0);
    // **The lowest score is the one sent home**, as in the arrears arm: the
    // weakest piece is the one the army misses least.
    const ranks = ranksHeld(unit);
    const grant = rider.effect.grant!;
    const yields = grant.lastingTownYieldsPerRank;
    const gain = yields ? ranks * explainYields(yields, ctx).total : 0;
    const terms: ValueTerm[] = [{ label: `${strength} strength lost`, value: strength }];
    if (gain > 0) terms.push({ label: `lasting town yields from ${ranks} ranks`, value: gain, op: 'sub' });
    const candidate: BotCandidate = { label, score: foldTerms(terms), chosen: false, terms };
    candidates.push(candidate);
    if (pick === null || candidate.score < pick.candidate.score) {
      pick = { unit, town, source: rider.source, candidate };
    }
  }
  if (pick === null) return null;
  pick.candidate.chosen = true;
  return {
    kind: 'disband',
    command: { type: 'disbandUnit', playerId: player.id, unitId: pick.unit.id },
    subject: unitLabel(pick.unit),
    summary:
      `Retires ${unitLabel(pick.unit)} in ${pick.town.name}: the army holds ${army.held} soldiers ` +
      `against the ${round1(army.wanted)} this seat wants, and ${pick.source} gives the town a ` +
      'citizen for it. Lowest score wins here.',
    candidates,
    focus: { col: pick.unit.col, row: pick.unit.row },
  };
}

/**
 * Is this town threatened: do the combat pieces within `threat.radius` of it
 * count for at least one hostile piece, by `threatWeights`?
 *
 * One piece of the wild, or of an empire at war with this seat, is enough. A
 * peaceful neighbour's pieces count by their weight, so only an army of a
 * neighbour that leans toward a war on this seat makes the town threatened
 * (batch BP1, P1). This is the guard that keeps a garrison home in the disband
 * and retire arms.
 */
function cityIsThreatened(state: GameState, player: Player, city: City): boolean {
  const tile = getTileAt(state.map, city.col, city.row);
  if (!tile) return false;
  const here = tileHex(tile);
  const weights = threatWeights(state, player);
  const radius = aiFor(player).threat.radius;
  let threat = 0;
  for (const unit of state.units) {
    const weight = weights[unit.ownerId] ?? 1;
    if (weight <= 0) continue;
    if (!isCombatant(unitDef(unit.type))) continue;
    const at = getTileAt(state.map, unit.col, unit.row);
    if (!at) continue;
    if (wrappedDistance(state.map, here, tileHex(at)) > radius) continue;
    threat += weight;
    if (threat >= 1) return true;
  }
  return false;
}

/**
 * **Which name to call**, scored — batch 8 of `docs/bot-priorities.md`, where
 * every earlier build took the first legal name and said so.
 *
 * First-legal is wrong here for the reason it was wrong in the slot arm: the
 * three faces of a hand are not three helpings of one thing. A scholar's beakers
 * and a general's aura are different boons, the ground each family's work wants
 * is different ground, and a legacy is a card this bot already knows how to
 * price. So each legal name is appraised through the readers that already exist,
 * and the argmax decides:
 *
 *   · **the boon it would spend itself on** — `explainActFor`, the very
 *     appraisal the piece's own arm makes once it is standing on the board, asked
 *     of the family and of the capital it would arrive in (`settleGreatPersonChoice`
 *     puts it there);
 *   · **the best ground its work could take** — `rankWorkSites`' top row for the
 *     family's improvement, walked from that same capital, so the walk it is
 *     discounted by is the walk it would really make;
 *   · **the legacy it leaves either way** — `explainEffects` over the row's own
 *     `legacy`, which is the reader every card class in this bot goes through.
 *
 * **The act and the work are alternatives, not a sum.** A person is spent once,
 * so the fold carries whichever is worth more and prints the other as a
 * zero-valued label with its number in the label — the shape batch 4 settled on
 * for a reading that informs a decision without joining its arithmetic.
 *
 * If every name has been taken, the bot picks the first to request a redraw.
 * Otherwise it prices only the people it can still recruit.
 */
function greatPersonDecision(
  state: GameState,
  player: Player,
  sitting?: BotSitting,
): BotDecision {
  const ctx = seatContext(state, player, sitting);
  const options = player.greatPersonOffer?.options ?? [];
  const candidates: BotCandidate[] = [];
  let picked = 0;
  let best: number | null = null;
  for (let index = 0; index < options.length; index++) {
    const id = options[index]!;
    const name = greatPersonDef(id).name;
    const rule = greatPersonChoiceError(state, player.id, index);
    if (rule !== null) {
      candidates.push(refused(name, rule));
      continue;
    }
    const worth = explainGreatPerson(state, player, ctx, id);
    candidates.push({ label: name, score: worth.total, chosen: false, terms: worth.terms });
    // Strictly greater, so a tie keeps the earlier name — the hand's own order,
    // which is `drawGreatPersonOffer`'s and therefore a fact about the state.
    if (best === null || worth.total > best) {
      best = worth.total;
      picked = index;
    }
  }
  if (best !== null) {
    const redirect = rerollDecision(state, player, ctx, 'greatPerson', candidates, () => {
      const bag = greatPersonBag(state, player, player.greatPersonOffer?.family, true);
      return expectedBest(
        weightedHand(bag.candidates, bag.weights, bag.wanted),
        (id) => explainGreatPerson(state, player, ctx, id).total,
      );
    });
    if (redirect) return redirect;
    const chosen = candidates[picked];
    if (chosen !== undefined) chosen.chosen = true;
  }
  return {
    kind: 'draft',
    command: { type: 'chooseGreatPerson', playerId: player.id, optionIndex: picked },
    subject: seatName(state, player.id),
    summary:
      best === null
        ? 'Every name has been taken. Request a redraw.'
        : `Calls ${greatPersonDef(options[picked]!).name} — worth ${round1(best)} a turn to this empire, ` +
          `the best of the ${candidates.length} names on the table.`,
    candidates,
  };
}

/**
 * **What one name in a hand is worth to this empire** — `greatPersonDecision`'s
 * table, and nothing in it is new arithmetic.
 *
 * The piece does not exist yet, so both readings are taken where it *would*
 * stand: `settleGreatPersonChoice` puts a called person in the capital (or the
 * nearest town to it), so the capital is where the boon is spent and where the
 * walk to its work begins. An empire with no town at all appraises no boon and
 * no ground, and is left with the legacy — which is honest: the name is still
 * spent, the ladder still climbs, and no piece stands anywhere.
 */
function explainGreatPerson(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  id: GreatPersonId,
): Appraisal {
  const def = greatPersonDef(id);
  const seat = capitalCityOf(state, player.id);
  const here = seat === undefined ? null : { col: seat.col, row: seat.row };
  const act = explainActFor(state, player, ctx, def.family, here);
  // The work this seat's law gives the family, so a name on an offer is priced as
  // what it would lay (batch DT16, The Platonic Academy).
  const work = familyWork(state, player.id, def.family);
  // The same ring the piece's own arm walks, from the hex it would arrive on.
  const probe = here === null ? null : personProbe(player.id, here);
  const sites =
    work === null || probe === null
      ? []
      : rankWorkSites(state, player, ctx, work, probe, ctx.ai.workers.searchRadius);
  const site = sites[0] ?? null;
  const actWorth = act?.total ?? 0;
  const siteWorth = site?.score ?? 0;
  const terms: ValueTerm[] = [];
  if (act !== null && (site === null || actWorth >= siteWorth)) {
    terms.push(nest('the boon it would spend itself on', act));
    if (site !== null) {
      terms.push({
        label: `(its work would pay ${round1(siteWorth)} on ${site.entry.label} — not both: a person is spent once)`,
        value: 0,
      });
    }
  } else if (site !== null) {
    terms.push(nest(`the best ground its work could take — ${site.entry.label}`, { total: site.score, terms: site.terms }));
    if (act !== null) {
      terms.push({
        label: `(acting now would pay ${round1(actWorth)} — not both: a person is spent once)`,
        value: 0,
      });
    }
  } else {
    terms.push({ label: 'nothing to act on and nowhere its work would pay', value: 0 });
  }
  if (def.onSpend) terms.push(nest('when spent', explainPersonSpendGrant(def.onSpend, ctx)));
  if (def.legacy.length) terms.push(nest('the legacy it leaves either way', explainEffects(def.legacy, ctx)));
  return appraise(terms);
}

/**
 * **A great person who has not been called yet, standing in the capital.**
 *
 * `caravanProbe`'s bargain one system over (`trade.ts`): the question is about a
 * *place*, and the piece that will answer it does not exist yet. `rankWorkSites`
 * reads a piece's hex and nothing else about it, so the probe carries a hex, the
 * seat and no id at all.
 */
function personProbe(playerId: number, at: { col: number; row: number }): Unit | null {
  if (GREAT_PERSON_TYPE === null) return null;
  const def = unitDef(GREAT_PERSON_TYPE);
  return {
    id: -1,
    ownerId: playerId,
    type: GREAT_PERSON_TYPE,
    col: at.col,
    row: at.row,
    hp: def.maxHp,
    movesLeft: def.movement,
    hasAttacked: false,
  };
}

/**
 * The row a called great person arrives as, read off its **marker**
 * (`UnitDef.greatWork`) exactly as the unit arm reads it, never off a name —
 * `HOLY_SITE`'s discipline said about a piece rather than about a work.
 */
const GREAT_PERSON_TYPE: UnitTypeId | null =
  UNIT_TYPE_IDS.find((id) => unitDef(id).greatWork === true) ?? null;

/**
 * **The beeline.** A goal node, and the whole prerequisite closure behind it,
 * sent as one `chooseResearch`.
 *
 * The v0 took the *cheapest open node*, which is a serviceable stand-in for a
 * plan and nothing like one: it spread an empire evenly across the early tree
 * and never once decided it wanted anything. This picks a destination and lays
 * in the road, which is what `chooseResearch`'s `queue` parameter was built for
 * (Entry XXXIV: "the successor is a goal node and `chooseResearch`'s queue,
 * which already takes a distant target and fills in its prerequisites"). The
 * mode is `'replace'`, so what is installed is exactly `researchExpansion` of
 * the goal.
 *
 * **When it re-aims** is the part that has to be got right, because this is
 * asked every turn and a plan that changed its mind every turn would fill the
 * log with orders. The answer is *idempotence by construction*: it sends nothing
 * when the plan already **is** the goal's expansion. After the command lands the
 * plan is that expansion, so the very next ask is silent — and when the world
 * changes class (a column appears beside a town, and `bestTechGoal` starts
 * wanting a unit node), the plan and the wanted expansion differ once, one
 * command goes out, and they agree again. No memory, no flag, no countdown; the
 * comparison is the whole mechanism, which is `SlottedOrder.sealedUntil`'s
 * lesson applied to a plan.
 */
export function researchCommand(
  state: GameState,
  playerId: number,
  sitting?: BotSitting,
): BotDecision | null {
  const player = playerById(state, playerId);
  if (!player) return null;
  const workResearch = greatWorkResearch(state, player, aiFor(player));
  if (workResearch !== null) return workResearch;
  if (greatWorkOpen(state) && player.beads.length < aiFor(player).greatWork.beadsWanted) return null;
  const table = techGoalTable(state, player, sitting);
  const goal = table.goal;
  if (goal === null) return null;
  const wanted = researchExpansion(state, playerId, goal);
  if (wanted.length === 0) return null;
  const plan = researchPlan(player);
  const { aim } = table;
  // **A short road first, and the goal behind it.** The plan holds both, because
  // the chains and the price of science read the whole plan (`liveChains`,
  // `sciencePrice`). It takes two orders: this road, and then the goal.
  if (aim !== null && aim !== goal && startsWith(plan, wanted)) {
    if (plan[plan.length - 1] === aim) return null;
    if (plan.length === wanted.length) {
      return {
        kind: 'research',
        command: { type: 'chooseResearch', playerId, techId: aim, queue: 'append' },
        subject: seatName(state, player.id),
        summary: `Queues ${techDef(aim).name} after ${techDef(goal).name}.`,
        candidates: table.candidates,
      };
    }
  }
  if (samePlan(plan, wanted)) return null;
  return {
    kind: 'research',
    command: { type: 'chooseResearch', playerId, techId: goal, queue: 'replace' },
    subject: seatName(state, player.id),
    summary:
      `Aims at ${techDef(goal).name} and lays in the ${wanted.length}-node road behind it ` +
      `(${wanted.map((id) => techDef(id).name).join(' → ')}).`,
    candidates: table.candidates,
  };
}

/** True when the plan begins with this road, in this order. */
function startsWith(plan: readonly TechId[], road: readonly TechId[]): boolean {
  return plan.length >= road.length && road.every((id, index) => id === plan[index]);
}

/** Two plans are the same list in the same order. `tech.ts`' own comparison. */
function samePlan(a: readonly TechId[], b: readonly TechId[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

/**
 * The technology this empire most wants to hold, over every node it does not
 * have yet whose road is short enough to be a plan rather than a wish.
 *
 * The score is **what the node gives, over how far away it is**: its unlocks
 * appraised in the one currency (`techGifts`' own three keys, read off
 * `TechUnlocks`), plus `weights.tech` for the node itself, divided by the
 * beakers of its whole closure. That is a plain rate — value per beaker — and it
 * is why a cheap node with one good unlock can beat an expensive node with two.
 *
 * The **threat multiplier** is the beeline's half of the defence policy (design
 * addendum 1 and 3): while somebody's soldiers are standing near this empire's
 * towns, a unit unlock is worth `threat.techMilitaryFactor` times what it is
 * worth in peace, so the goal swings to the military branch and swings back when
 * the column leaves. Nothing is stored — the threat is read off the board and
 * the goal is recomputed, which is the same "a comparison, never a countdown"
 * discipline the timed effects keep.
 *
 * `research.goalHorizon` bounds the closure, which does two things: it keeps
 * this a **beeline** rather than a hundred-turn ambition, and it bounds the
 * work — a walk of fifty nodes' closures once a turn is nothing, a search over
 * the whole tree's power set would not be.
 *
 * Ties by `ALL_TECH_IDS` order, which is the roster and therefore part of the
 * log. The charter rows follow the sky in it, so they break no tie the sky had.
 * A charter technology this seat has not drafted is never a candidate
 * (Scientific batch S0): the reducer would refuse the plan.
 */
export function bestTechGoal(state: GameState, player: Player, sitting?: BotSitting): TechId | null {
  return techGoalTable(state, player, sitting).goal;
}

/**
 * `bestTechGoal`, with every node it weighed, **the chain that priced it** and
 * the margin that defends the one the empire is already on.
 *
 * Batch 3 of `docs/bot-priorities.md`. Two things changed here and both are the
 * spec's:
 *
 *   · **a candidate's score IS its chain's worth** (`techChain`, `chain.ts`) —
 *     the goal's steps at their own delays, less the beakers and hammers it still
 *     owes. The old rate (`gifts ÷ beakers`) is gone because the chain prices the
 *     beakers twice over otherwise: once as the delay every step waits through
 *     and once as the invest it subtracts. `research.costDivisor` was that
 *     divisor's knob and is deleted with it;
 *   · **the incumbent holds the plan by `priorities.switchMargin`.** The goal the
 *     empire is already aiming at — `incumbentGoal`, the last node of
 *     `researchPlan`, derived and never stored — carries a printed `× 1.1` term,
 *     so a challenger has to beat it by a tenth to take the plan and the argmax
 *     below stays a plain maximum. That is greedy-with-a-margin, principle 1,
 *     spelled as arithmetic rather than as a rule.
 *
 * **A chain that has turned negative is defended by the same tenth** (batch X12,
 * and the correction of what stood here before). The margin used to be a
 * multiplication and nothing else, so an incumbent below zero was made *worse*
 * for holding the plan and was displaced at once — which reads like the right
 * answer ("a plan no longer worth finishing is a plan to abandon") and is not,
 * because when *every* chain on the board reads negative it makes each of them
 * displace the other, turn after turn. What the margin means is one sentence — a
 * challenger must beat the incumbent by a tenth — and below zero that sentence is
 * a division. Abandoning a negative plan is still what happens the moment any
 * challenger clears it by a tenth; what cannot happen any more is the swap that
 * comes back the next turn.
 */
export function techGoalTable(state: GameState, player: Player, sitting?: BotSitting): TechGoalTable {
  const ctx = seatContext(state, player, sitting);
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  if (own === null) return readTechGoalTable(state, player, ctx);
  // **Kept for the sitting while the seat's research stands still** (bot batch
  // BP15, stage 2; BP14's "the beeline's table" saving). The re-aim arm asks the
  // table on almost every decision of a sitting, and between two asks the seat
  // has usually sent a command that moves the economy clock (a focus, a seat, a
  // build), so a table kept on that clock was never handed back. The table is
  // kept instead while the research it is about stands still: the techs known,
  // the plan, the pool and the cards held (a charter opens a node). How play can
  // differ: a later ask in the same sitting reads the towns' folds, the levy and
  // the commissions as they stood at the first ask, so a town that grew a
  // building or a soldier bought since does not move the goal until the next
  // sitting. A research order changes the key, so the arm that sent it reads a
  // fresh table at its next ask.
  const key = beelineKey(player);
  const held = own.beeline;
  decisionMemoTally.tableAsked += 1;
  if (held !== null && held.ctx === ctx && held.key === key) {
    decisionMemoTally.tableKept += 1;
    return held.table;
  }
  // **The second order of a plan reads the table that sent the first.** A plan
  // with a short road before the goal takes two orders (`researchCommand`), and a
  // fresh table between them would see the short road as the whole plan.
  if (held !== null && held.first !== null && held.stage === researchStage(player)) {
    const plan = researchPlan(player);
    const whole = plan.length === held.first.length || plan[plan.length - 1] === held.table.aim;
    if (whole && startsWith(plan, held.first)) return held.table;
  }
  const table = readTechGoalTable(state, player, ctx);
  const first =
    table.goal === null || table.goal === table.aim ? null : researchExpansion(state, player.id, table.goal);
  own.beeline = { ctx, key, table, first, stage: researchStage(player) };
  return table;
}

/** What a research order cannot change: the technologies known and the cards held. */
function researchStage(player: Player): string {
  return `${player.techsResearched.length}|${player.statecraft.orders.length}`;
}

/** What the beeline's kept table is about: the seat's research and the cards that open nodes. */
function beelineKey(player: Player): string {
  return (
    `${player.techsResearched.length}|${researchPlan(player).join(',')}|` +
    `${player.sciencePool}|${player.statecraft.orders.length}`
  );
}

/** The beeline's table: the goal, and every node it weighed. */
export interface TechGoalTable {
  /** What to research next: the best goal, or a short road that should come before it. */
  goal: TechId | null;
  /** The best goal of the table. It is `goal` when nothing should come before it. */
  aim: TechId | null;
  candidates: BotCandidate[];
}

/** One goal of the table, with the road to it and the turns the road takes. */
interface WeighedRoad {
  id: TechId;
  road: readonly TechId[];
  turns: number;
  worth: number;
  row: BotCandidate;
}

/**
 * **Which technology to finish before the best goal**, or `null` to go straight to
 * the goal (`docs/plans/bot-decision-forecasts.md`, step 2).
 *
 * Both orders finish the same technologies, and the simulation keeps the science
 * already spent on each. So the only difference is when each one pays. The bot
 * prices both orders whole: this one first and the goal after it, against the goal
 * first and this one after it. This replaced `research.strandWeight`, a charge for
 * the science in an unfinished technology as if a part of it were lost.
 *
 * The technology under way is always compared, so one that is nearly finished is
 * usually finished. Of the others, only the `research.orderChecks` roads that pay
 * most for each turn are compared, and each must win by `priorities.switchMargin`.
 */
function firstOnTheWay(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  roads: readonly WeighedRoad[],
  goal: WeighedRoad,
): { road: WeighedRoad; gain: number } | null {
  const checks = Math.max(0, Math.floor(ctx.ai.research.orderChecks));
  if (checks === 0) return null;
  const pace = (row: WeighedRoad): number => row.worth / Math.max(1, row.turns);
  const apart = roads.filter(
    (row) => row.turns < goal.turns && !goal.road.includes(row.id) && !row.road.includes(goal.id),
  );
  const underWay = apart.filter((row) => row.id === player.researching);
  const others = apart
    .filter((row) => row.id !== player.researching && pace(row) > pace(goal))
    // `apart` is in tree order and the sort keeps it for a tie.
    .sort((a, b) => pace(b) - pace(a))
    .slice(0, checks);
  const margin = Math.max(1, ctx.ai.priorities.switchMargin);
  let best: { road: WeighedRoad; gain: number } | null = null;
  let bar = 0;
  for (const row of [...underWay, ...others]) {
    const between = goal.road.filter((node) => !row.road.includes(node));
    const rest = row.road.filter((node) => !goal.road.includes(node));
    const goalAfter = techChain(state, player, ctx, goal.id, true, between, row.road).worth;
    const rowAfter = techChain(state, player, ctx, row.id, true, rest, goal.road).worth;
    const gain = row.worth + goalAfter - (goal.worth + rowAfter);
    const needs = row.id === player.researching ? 0 : Math.max(bar * margin, (margin - 1) * Math.abs(row.worth));
    if (gain > needs) {
      best = { road: row, gain };
      bar = gain;
    }
  }
  return best;
}

/** `techGoalTable`'s reading, taken fresh. */
function readTechGoalTable(state: GameState, player: Player, ctx: ValueContext): TechGoalTable {
  const ai = ctx.ai;
  // **One sweep for the whole table**, `valueContext`'s and the improvement
  // plan's bargain for the third time: the renewal riders below need to know how
  // much of this empire's ground a farm's second point of food would land on,
  // and the answer is a fact about the board that fifty candidate nodes share.
  const margin = Math.max(1, ai.priorities.switchMargin);
  const incumbent = incumbentGoal(player);
  const candidates: BotCandidate[] = [];
  let best: TechId | null = null;
  let bestScore = -Infinity;
  let bestCandidate: BotCandidate | null = null;
  const shut = techsShutByCharter(player);
  // A held charter's technology, when its road fits the deadline (bot batch BP7).
  // A lookup by id only; nothing below walks it.
  const deadline = charterDeadline(state, player, ctx);
  let deadlineRow: BotCandidate | null = null;
  const roads: WeighedRoad[] = [];
  for (const id of ALL_TECH_IDS) {
    if (player.techsResearched.includes(id)) continue;
    if (shut.includes(id)) continue;
    const road = researchExpansion(state, player.id, id);
    if (road.length === 0) continue;
    if (road.length > ai.research.goalHorizon && id !== deadline?.tech) {
      // Not a rejection by the rules — a rejection by this bot's own horizon,
      // which is the difference between a beeline and a hundred-turn ambition.
      candidates.push(
        refused(techDef(id).name, `${road.length} nodes away; the beeline looks ${ai.research.goalHorizon} ahead`),
      );
      continue;
    }
    const chain = techChain(state, player, ctx, id, true, road);
    const terms: ValueTerm[] = [...chain.terms];
    // **A step toward an open commission** (bot batch BP6, B12): the road's
    // technologies, for a goal that counts technologies or charter
    // technologies completed. Before the margin, so the plan it moves is held by
    // the same tenth as any other.
    const pull = researchPullTerm(ctx, road);
    if (pull !== null) terms.push(pull);
    if (id === incumbent && margin !== 1) {
      // **The margin is symmetric** (batch X12, `docs/flags.md` item (ggg)). It
      // was a multiplication and only a multiplication, which is the right
      // arithmetic for a positive plan and exactly the wrong one for a negative
      // — a chain worth −200 became worth −220 for holding the plan, so the
      // incumbent was *easier* to displace the worse it read, and two negative
      // chains each made the other look better the moment it took the plan.
      // Measured on seed 1: Satrapies and Daughter Cities swapped six times in
      // the ten turns from t108, every chain between −128 and −450.
      //
      // A margin means *a challenger must beat the incumbent by a tenth*, and
      // that sentence is a division when the number is below zero. The term is
      // printed either way, so a reader of the feed sees which of the two it was
      // and why.
      const negative = foldTerms(terms) < 0;
      terms.push(
        negative
          ? {
              label: `÷ ${round1(margin)} — holds the plan, and reads below nought; a challenger must still beat it by that much`,
              value: margin,
              op: 'div',
            }
          : {
              label: `× ${round1(margin)} — holds the plan; a challenger must beat it by that much`,
              value: margin,
              op: 'mul',
            },
      );
    }
    const candidate: BotCandidate = {
      label: techDef(id).name,
      score: foldTerms(terms),
      chosen: false,
      terms,
    };
    candidates.push(candidate);
    roads.push({ id, road, turns: chain.researchDelay, worth: chain.worth, row: candidate });
    if (id === deadline?.tech) deadlineRow = candidate;
    if (candidate.score > bestScore) {
      bestScore = candidate.score;
      best = id;
      bestCandidate = candidate;
    }
  }
  // **A held charter's technology is researched within `research.charterTurns`
  // turns** (bot pass 3, batch BP7; `docs/flags.md` (ooooooo) B10). A fixed
  // behaviour, which the proposal names as its one exception to pricing: the
  // charter's road is taken as the goal over the table's best. Its own row keeps
  // its chain's terms, so the feed still prints what the road was worth.
  if (deadline !== null && deadlineRow !== null) {
    deadlineRow.terms = [
      ...deadlineRow.terms,
      {
        label:
          `a charter this seat holds opened it: researched within ${ai.research.charterTurns} turns ` +
          `(about ${round1(deadline.turns)} turns away), over the table's best`,
        value: 0,
      },
    ];
    deadlineRow.chosen = true;
    return { goal: deadline.tech, aim: deadline.tech, candidates };
  }
  // **Another technology may come first.** The best goal can be far away, and a
  // short road can pay before it (`firstOnTheWay`).
  const goalRoad = roads.find((row) => row.id === best);
  if (goalRoad !== undefined) {
    // Asked again of each answer, because a third road may come before the second.
    // Each answer is a shorter road than the last, so the walk ends.
    let first = goalRoad;
    for (;;) {
      const sooner = firstOnTheWay(state, player, ctx, roads, first);
      if (sooner === null) break;
      sooner.road.row.terms = [
        ...sooner.road.row.terms,
        {
          label:
            `(before ${techDef(first.id).name}: ${round1(sooner.gain)} better than the other order; ` +
            'science already spent is kept)',
          value: 0,
        },
      ];
      first = sooner.road;
    }
    if (first !== goalRoad) {
      first.row.chosen = true;
      return { goal: first.id, aim: goalRoad.id, candidates };
    }
  }
  // The floor the v0 stood on: if nothing scored — an empty horizon, a finished
  // tree — take whatever is open, cheapest first, so the seat is never left with
  // an unaimed pool it cannot end its turn over.
  if (best === null) {
    const open = availableTechs(state, player.id);
    if (open.length === 0) return { goal: null, aim: null, candidates };
    // Cheapest at the folded price this empire pays (`techCostFor`;
    // Scientific batch S13), so a charter technology's premium counts.
    let cheapest: TechId = open[0]!;
    for (const id of open) {
      if (techCostFor(ctx, id) < techCostFor(ctx, cheapest)) cheapest = id;
    }
    candidates.push({
      label: techDef(cheapest).name,
      score: 0,
      chosen: true,
      terms: [{ label: 'nothing scored — the cheapest open node, so the pool is aimed at all', value: 0 }],
    });
    return { goal: cheapest, aim: cheapest, candidates };
  }
  if (bestCandidate !== null) bestCandidate.chosen = true;
  return { goal: best, aim: best, candidates };
}

/**
 * **The charter technology this seat must research now**, or `null` (bot pass 3,
 * batch BP7; `docs/flags.md` (ooooooo) B10; the proposal: "a seat that holds a
 * Charter researches its technology within 15 turns").
 *
 * The game keeps no record of the turn a charter was drafted, so the deadline is
 * read off the road instead: an opened charter technology the seat has not learnt
 * is due once the beakers of its road, at the folded price (`techCostFor`), can be
 * learnt in `research.charterTurns` turns at the seat's science rate. A road that
 * long or shorter is the goal, and it lands inside the deadline. A longer road
 * waits until the seat's science, or the nodes it learns for other goals, bring it
 * inside. Of several, the nearest, and a tie goes to the charter drafted first
 * (`Player.charteredTechs` is in draft order). Nought turns the rule off.
 */
function charterDeadline(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): { tech: TechId; turns: number } | null {
  const limit = Math.max(0, ctx.ai.research.charterTurns);
  if (limit <= 0) return null;
  const rate = Math.max(1, ctx.scienceRate);
  let due: { tech: TechId; turns: number } | null = null;
  for (const tech of player.charteredTechs) {
    if (player.techsResearched.includes(tech)) continue;
    const road = researchExpansion(state, player.id, tech);
    if (road.length === 0) continue;
    let beakers = 0;
    for (const step of road) beakers += techCostFor(ctx, step);
    const turns = beakers / rate;
    if (turns > limit) continue;
    if (due === null || turns < due.turns) due = { tech, turns };
  }
  return due;
}

/**
 * **`explainTechGifts` became `TechChain.gifts`** (batch 3 of
 * `docs/bot-priorities.md`).
 *
 * Every clause it used to compute lives in `chain.ts` now, printing the same
 * labels in the same order: the units, the buildings and their flats, the
 * projects and abilities, the renewals a `sites` survey prices, and the rules the
 * node itself carries. What the chain corrected on the way is the two things the
 * spec named — the towns a building's flats are multiplied by are now *the towns
 * that would raise it* rather than every town in the empire, and the wait a step
 * is discounted for is the whole chain's rather than one row's build. The
 * `renewalTerms` helper moved whole, as `renewalSteps`.
 */

// --- the two banks ----------------------------------------------------------

/**
 * The banks, spent — or `null` when holding is worth more than anything for
 * sale.
 *
 * **Gold and faith have no automatic sink**, and that is the whole reason this
 * arm exists. Nothing in the simulation converts a treasury into anything: a
 * purchase is a *decision*, so a seat that never decides simply accumulates. The
 * failure mode is not subtle — a bot two hundred turns in with nine hundred gold,
 * no walls and half its towns unimproved — and it is invisible to every test
 * that only asks whether commands were accepted.
 *
 * **There is no threshold any more** (the audit's finding 2). What used to open
 * the purse was `spending.goldSpendAbove` — a number in a file that *was* the
 * behaviour: at 0 the bot bought thirteen buildings a game and at 400 it bought
 * two, and nothing in between asked whether a purchase was worth more than the
 * coin. Now the want book answers exactly that, and the comparison is between
 * two things the same arithmetic priced: the best thing the bank could buy, and
 * the best reason to hold on to it. See `bankSpend`.
 *
 * `purchaseError` is still the **single gate**, exactly as `buildError` is for
 * the queue, and it is asked where it always was — inside the book.
 *
 * One context for all three arms, rather than one each: it carries the book, and
 * the book is the expensive half of asking any of these questions.
 */
function spendCommand(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  const ctx = seatContext(state, player, sitting);
  const gold = bankSpend(state, player, ctx, 'gold', sitting);
  if (gold !== null) return gold;
  // The sitting goes to every bank for the kept "nothing to buy" (bot batch
  // BP16); only the gold bank reads the next route after a hire.
  const faith = bankSpend(state, player, ctx, 'faith', sitting);
  if (faith !== null) return faith;
  // **A wonder bought with culture** (Magisterial batch MG17; Magnificence).
  // The culture book holds a buyable row only under the rule, so a seat
  // without it asks nothing here.
  const culture = bankSpend(state, player, ctx, 'culture', sitting);
  if (culture !== null) return culture;
  return contributionCommand(state, player, ctx);
}

/**
 * **The route the seat could hire next, once it has hired one this turn**, or
 * `null` (bot pass 3, batch BP8; the P8 check of `docs/flags.md` (ooooooo)).
 *
 * The want book holds one route row, the best pair the route outlook found when
 * the seat sat down (`routeWant`, `wants.ts`). The check found that after a seat
 * hired that route, the book had no other route in it until the next turn, so a
 * seat with several free slots and the gold for them hired one route a turn. So
 * when the seat's running routes differ from the ones the book was read at
 * (`BotSitting.ctxRoutes`), the route outlook is asked again (`routeOutlook`)
 * and its best pair is offered beside the book, at the book's prices and against
 * the book's bar. It is read once for each count of running routes in a sitting
 * (`BotSitting.routeOffer`), so the cost is one route outlook a hire. A caller
 * with no sitting of this seat's gets nothing.
 */
function nextRouteOffer(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  sitting?: BotSitting,
): Want | null {
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  if (own === null || own.ctx === null) return null;
  const running = runningRoutes(state, player.id);
  if (running === own.ctxRoutes) return null;
  if (own.routeOffer !== null && own.routeOffer.running === running) return own.routeOffer.want;
  const want = routeWant(state, player, { ...ctx, routes: routeOutlook(state, player, ctx) });
  own.routeOffer = { running, want };
  return want;
}

/**
 * **Buy the best want, if it beats holding the coin.**
 *
 * Two numbers, both worth per coin, both folded from printed terms:
 *
 *   · the **best buy** — the highest-ranking want in this bank the rules allow
 *     today and the reserve survives;
 *   · the **bar** — the highest-ranking *hold* row: the wages this empire owes
 *     (`wageReserveRow`), and one row per want the purse cannot yet reach,
 *     discounted by how many turns of saving it is away (`savingRows`). In the
 *     culture bank (Magisterial batch MG17) the bar is the draft plan's row:
 *     the hand the same culture would deal.
 *
 * A purchase happens when the first is at least the second, and the tie goes to
 * buying: a want level with holding is a want whose coins are doing the same
 * work either way, and a bot that never breaks the tie is the hoarder this arm
 * exists to prevent.
 *
 * The whole of the old policy falls out of that comparison. A bleeding empire
 * holds, because gold's price rises with the pressure and the wage row rises
 * with it. A rich empire with a four-hundred-coin want three turns off does not
 * buy the sixty-coin trinket, because the saving row outranks it. And an empire
 * with nine hundred coins and an unbuilt granary buys the granary, because
 * nothing about holding was ever worth more than that.
 *
 * **"Nothing to buy" is kept for the sitting** (bot batch BP16, the audit's
 * T3; `BotSitting.spendQuiet`). The arm is asked on every decision, and after
 * the first decision of a sitting it bought on about 6% of asks. When it
 * answers nothing before any live gate is asked, the answer reads only:
 *
 *   · the book and its bar, which are fixed for the sitting (`BotSitting.ctx`);
 *   · the purse in this bank (`purseOf`);
 *   · the gold reserve (`goldReserveFor`; nought in the other banks);
 *   · the next route after a hire (`nextRouteOffer`), which is a function of
 *     the seat's running routes (`runningRoutes`) and the sitting's own
 *     `routeOffer` record.
 *
 * So the answer is kept under those (the purse, the reserve, the running
 * routes, and the `routeOffer` record by identity) and handed back while they
 * stand. A "nothing" reached after a gate struck a row is not kept: the gates
 * read the live board. With the decision memo's shadow on
 * (`setDecisionMemoShadow`), a kept answer is read again and the arm throws
 * when the two differ.
 */
function bankSpend(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  currency: BankCurrency,
  sitting?: BotSitting,
): BotDecision | null {
  const own = sitting !== undefined && sitting.playerId === player.id && sitting.ctx === ctx ? sitting : null;
  // The hard cover, hoisted: it prices the whole empire's standing bill, and
  // asking it once per candidate would be one empire sweep per row for sale.
  const reserve = currency === 'gold' ? goldReserveFor(state, player) : 0;
  // **The treasury is read live, never off the book** (batch 6), once a call:
  // nothing in this arm writes to the board.
  const purse = purseOf(state, player, currency);
  if (own === null) return readBankSpend(state, player, ctx, currency, sitting, reserve, purse).decision;
  const key = `${purse}|${reserve}|${currency === 'gold' ? runningRoutes(state, player.id) : 0}`;
  const kept = own.spendQuiet[currency];
  const hit = kept !== null && kept.key === key && kept.routeOffer === own.routeOffer;
  decisionMemoTally.spendAsked += 1;
  if (hit) {
    decisionMemoTally.spendKept += 1;
    if (!decisionMemoShadow()) return null;
  }
  const read = readBankSpend(state, player, ctx, currency, sitting, reserve, purse);
  if (hit && (read.decision !== null || !read.quiet)) {
    throw new Error(
      `[ai] the kept "nothing to buy" in the ${currency} bank of seat ${player.id} is stale: ` +
        (read.decision === null ? 'the fresh answer reached a gate' : read.decision.summary),
    );
  }
  if (read.quiet) own.spendQuiet[currency] = { key, routeOffer: own.routeOffer };
  return read.decision;
}

/**
 * `bankSpend`'s reading, asked fresh. `quiet` is true when it answered nothing
 * before any live gate was asked, which is the answer `bankSpend` may keep.
 */
function readBankSpend(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  currency: BankCurrency,
  sitting: BotSitting | undefined,
  reserve: number,
  purse: number,
): { decision: BotDecision | null; quiet: boolean } {
  const wants =
    currency === 'gold' ? ctx.wants.gold : currency === 'faith' ? ctx.wants.faith : ctx.wants.culture;
  const candidates: BotCandidate[] = [];

  // The rows that hold coins back. Each one stops a purchase only when the purchase
  // would leave fewer coins than it holds (2026-12-28). Before, the best of them
  // stopped every purchase that was worth less for a coin, so a seat with 2,700 gold
  // bought nothing while it held 6 gold for its wages.
  const holds: { want: Want; always: boolean; candidate: BotCandidate }[] = [];
  // The buyable rows the treasury still covers, each beside the candidate row it
  // is printed as — so a row the live gate strikes below is marked refused in
  // place rather than printed twice.
  const offers: { want: Want; candidate: BotCandidate }[] = [];
  for (const want of wants) {
    // **The draft the culture would buy is the culture bank's bar**
    // (Magisterial batch MG17): culture spent on a wonder is culture the next
    // hand no longer has, so the draft plan's row is what holding it is worth.
    const draftRow = currency === 'culture' && want.buy === undefined;
    if (want.holding !== undefined || draftRow) {
      // Culture is spent by the draft itself, so any other use of it delays the draft.
      const candidate = wantCandidate(want, currency, false);
      holds.push({ want, always: draftRow, candidate });
      candidates.push(candidate);
      continue;
    }
    if (
      want.buy === undefined &&
      want.ground === undefined &&
      want.rite === undefined &&
      want.greatRite === undefined &&
      want.route === undefined &&
      want.person === undefined &&
      want.research === undefined
    ) {
      continue;
    }
    // **The treasury is read live, never off the book** (batch 6). The book was
    // priced when the seat sat down and a purchase since then has spent from it,
    // so the cover is asked of the purse at the moment the question is put.
    //
    // **The purse includes the seat's credit** (Commerce batch T9): what the
    // gold gates let it spend (`purseOf`, the simulation's `spendableGold`), so
    // a seat holding Letters of Credit may buy below zero. It keeps its own
    // reserve above the lowest treasury the credit allows.
    // A row worth nothing is not bought, in either bank. Before 2026-12-28 a bank
    // with no row to save toward bought the least bad one.
    if (want.worth <= 0) {
      candidates.push(refused(want.label, 'it is worth nothing to this seat'));
      continue;
    }
    if (purse - want.price < reserve) {
      candidates.push(
        refused(want.label, `${reserve} ${currency} of cover would not survive the price`),
      );
      continue;
    }
    const candidate = wantCandidate(want, currency, false);
    candidates.push(candidate);
    offers.push({ want, candidate });
  }
  // **The next route, after a hire** (batch BP8). The book holds one route row,
  // the best pair, so once the seat has hired it the book offers no second
  // route until the next turn. See `nextRouteOffer`.
  if (currency === 'gold') {
    const next = nextRouteOffer(state, player, ctx, sitting);
    if (next !== null && !next.outOfReach) {
      if (purse - next.price < reserve) {
        candidates.push(refused(next.label, `${reserve} ${currency} of cover would not survive the price`));
      } else {
        const candidate = wantCandidate(next, currency, false);
        candidates.push(candidate);
        offers.push({ want: next, candidate });
      }
    }
  }

  // **The rules are asked again at the moment of firing** — the other half of the
  // sitting's bargain (`BotSitting`). A book built once per turn can offer a row
  // this seat has *since bought*: the building now stands, or the town has spent
  // its one unit purchase this turn (`City.purchasedUnitTurn`). Asking
  // `purchaseError` of the live state before proposing keeps the driver's rule
  // that a refusal is a bug, and a struck row simply hands the bank to the next
  // best want rather than ending the arm.
  //
  // `struck` says whether a live gate has struck a row yet: a "nothing" reached
  // before that is the answer `bankSpend` may keep for the sitting.
  let struck = false;
  const sent = (decision: BotDecision): { decision: BotDecision | null; quiet: boolean } => ({ decision, quiet: false });
  for (;;) {
    let best: { want: Want; candidate: BotCandidate } | null = null;
    for (const offer of offers) {
      if (offer.candidate.rejected !== undefined) continue;
      if (best === null || worthPerCoin(offer.want) > worthPerCoin(best.want)) best = offer;
    }
    if (best === null) return { decision: null, quiet: !struck };
    let bar: Want | null = null;
    for (const hold of holds) {
      if (!hold.always && purse - best.want.price >= hold.want.price) continue;
      if (bar === null || worthPerCoin(hold.want) > worthPerCoin(bar)) bar = hold.want;
    }
    if (bar !== null && worthPerCoin(best.want) < worthPerCoin(bar)) {
      // A cheaper row may still leave the held coins alone, so the next is asked.
      best.candidate.rejected = `holding beats it: ${bar.label}`;
      continue;
    }
    for (const hold of holds) {
      if (worthPerCoin(hold.want) > worthPerCoin(best.want)) {
        hold.candidate.rejected = `${best.want.label} leaves these coins untouched`;
      }
    }
    struck = true;
    // **The rules are asked of the verb the want would fire** — the two gold
    // sinks are two commands and two gates, and the ground's is `cities.ts`'.
    const ground = best.want.ground;
    if (ground !== undefined) {
      const refusal = tilePurchaseError(state, player.id, ground.cityId, {
        col: ground.col,
        row: ground.row,
      }, currency === 'faith' ? 'faith' : 'gold');
      if (refusal !== null) {
        best.candidate.rejected = refusal;
        continue;
      }
      return sent(tileDecision(state, player, best.want, bar, candidates));
    }
    // **A rite is the third verb the faith bank fires** (schema 72). Its gate is
    // `riteError` and its command names a *town*, so it can no more share
    // `purchaseDecision` than the hex can.
    const rite = best.want.rite;
    if (rite !== undefined) {
      const refusal = riteError(state, player.id, rite.cityId, rite.rite);
      if (refusal !== null) {
        best.candidate.rejected = refusal;
        continue;
      }
      return sent(riteDecision(state, player, best.want, bar, candidates));
    }
    // **The great rite** (2026-11-26) is a fourth faith verb: its gate is
    // `greatRiteError` and its command names no town and no piece.
    const great = best.want.greatRite;
    if (great !== undefined) {
      const refusal = greatRiteError(state, player.id, great.rite);
      if (refusal !== null) {
        best.candidate.rejected = refusal;
        continue;
      }
      return sent(greatRiteDecision(state, player, best.want, bar, candidates));
    }
    // **A route is the fourth verb the treasury fires** (batch R1). Its gate is
    // two sentences and both are the simulation's — `routeStartable` for the
    // pair and `purchaseError` for the purse, in that order, which is the order
    // `applyBuyRoute` asks them in so a struck row carries the reducer's own
    // words. It can no more share `purchaseDecision` than the hex can: the
    // command names two *towns* and no item at all.
    const route = best.want.route;
    if (route !== undefined) {
      const refusal =
        routeStartable(state, player.id, route.fromCityId, route.toCityId, route.mode) ??
        purchaseError(state, player.id, route.fromCityId, { kind: 'route' }, best.want.currency);
      if (refusal !== null) {
        best.candidate.rejected = refusal;
        continue;
      }
      return sent(routeDecision(state, player, best.want, bar, candidates));
    }
    // **A great person's offer and a technology**, each with its own verb and gate.
    const person = best.want.person;
    if (person !== undefined) {
      const refusal = greatPersonPurchaseError(state, player.id, person, currency === 'faith' ? 'faith' : 'gold');
      if (refusal !== null) {
        best.candidate.rejected = refusal;
        continue;
      }
      const command: Command = {
        type: 'purchaseGreatPersonOffer', playerId: player.id, buys: person, currency: currency === 'faith' ? 'faith' : 'gold',
      };
      return sent(empirePurchaseDecision(state, player, best.want, bar, command, candidates));
    }
    const research = best.want.research;
    if (research !== undefined) {
      const refusal = player.researching !== research
        ? 'the seat is researching something else now'
        : researchPurchaseError(state, player.id, currency === 'faith' ? 'faith' : 'gold');
      if (refusal !== null) {
        best.candidate.rejected = refusal;
        continue;
      }
      const command: Command = {
        type: 'buyResearch', playerId: player.id, ...(currency === 'faith' ? { currency: 'faith' as const } : {}),
      };
      return sent(empirePurchaseDecision(state, player, best.want, bar, command, candidates));
    }
    const bought = best.want.buy!;
    // **A project the town now holds** (The Choregia): the gate would sell it a
    // second time, and the book was priced before the first one was bought.
    if (bought.item.kind === 'project' && holdsProject(state, cityById(state, bought.cityId)!, bought.item.id)) {
      best.candidate.rejected = 'this city already holds it';
      continue;
    }
    const refusal = purchaseError(state, player.id, bought.cityId, bought.item, currency);
    if (refusal !== null) {
      // **"Move it first", done** (item (hhhh)). A bought unit stands on the
      // city hex or is not sold, and the one refusal on that list this seat can
      // *act on* is a piece of its own standing in the slot. So the arm steps it
      // one hex and returns; the driver asks again inside the same turn, the
      // book's row is still there, and the purchase fires next. Two commands,
      // one resolution — turns are simultaneous, so the town is garrisoned
      // again by the time anybody else sees the board.
      //
      // Asked of the live state rather than carried on the `Want`: the book is
      // built once a turn and where a piece could step is exactly the sort of
      // fact that goes stale between decisions. `stepAsideFor` answers `null`
      // for every refusal that is not this one, for a blocker that is not this
      // seat's, for one that has already marched, and for a town with nowhere
      // to put it — and in each of those the row is struck as it always was.
      const step = bought.item.kind === 'project'
        ? null
        : stepAsideFor(state, player, cityById(state, bought.cityId)!, bought.item, currency);
      if (step !== null) return sent(stepAsideDecision(state, player, best.want, step, candidates));
      best.candidate.rejected = refusal;
      continue;
    }
    // **A settler is bought only for a site no other settler of the seat is
    // for** (bot batch BP10), asked of the live board: the book was priced when
    // the seat sat down, and a town may have queued a settler since.
    const site = bought.item.kind === 'project' ? null : settlerSiteRefusal(state, ctx, bought.cityId, bought.item);
    if (site !== null) {
      best.candidate.rejected = site;
      continue;
    }
    return sent(purchaseDecision(state, player, best.want, bar, currency, candidates));
  }
}

/**
 * **A hex, bought** — the tile want's half of `bankSpend` (batch 8).
 *
 * Its own function rather than a branch inside `purchaseDecision` for the reason
 * the field is its own: this is a different verb held to a different gate, and
 * the two only meet in the ranking that chose between them.
 */
function tileDecision(
  state: GameState,
  player: Player,
  best: Want,
  bar: Want | null,
  candidates: BotCandidate[],
): BotDecision {
  const ground = best.ground!;
  const city = cityById(state, ground.cityId)!;
  for (const candidate of candidates) {
    if (candidate.label === best.label && candidate.rejected === undefined) candidate.chosen = true;
  }
  return {
    kind: 'purchase',
    command: {
      type: 'purchaseTile',
      playerId: player.id,
      cityId: ground.cityId,
      col: ground.col,
      row: ground.row,
      ...(best.currency === 'faith' ? { currency: 'faith' as const } : {}),
    },
    subject: city.name,
    summary:
      `Buys the hex at (${ground.col},${ground.row}) for ${city.name} at ${best.price} ${best.currency} — ` +
      `${round1(worthPerCoin(best))} a coin, ` +
      (bar === null
        ? 'and this empire has nothing it would rather hold for.'
        : `against ${round1(worthPerCoin(bar))} for ${bar.label}.`),
    candidates,
    focus: { col: ground.col, row: ground.row },
  };
}

/**
 * **A rite, said** — the rite want's half of `bankSpend` (schema 72).
 *
 * Its own function rather than a branch inside `purchaseDecision` for the reason
 * `tileDecision` is: this is a different verb held to a different gate, and the
 * two only meet in the ranking that chose between them.
 */
function riteDecision(
  state: GameState,
  player: Player,
  best: Want,
  bar: Want | null,
  candidates: BotCandidate[],
): BotDecision {
  const rite = best.rite!;
  const city = cityById(state, rite.cityId)!;
  for (const candidate of candidates) {
    if (candidate.label === best.label && candidate.rejected === undefined) candidate.chosen = true;
  }
  return {
    kind: 'purchase',
    command: { type: 'performRite', playerId: player.id, cityId: rite.cityId, rite: rite.rite },
    subject: city.name,
    summary:
      `${city.name} performs ${riteDef(rite.rite).name} for ${best.price} faith — ` +
      `${round1(worthPerCoin(best))} a coin, ` +
      (bar === null
        ? 'and this empire has nothing it would rather hold for.'
        : `against ${round1(worthPerCoin(bar))} for ${bar.label}.`),
    candidates,
    focus: { col: city.col, row: city.row },
  };
}

/**
 * **The great rite, said** (the ruling of 2026-11-26): one rite in every town,
 * for the great rite's price, with no prophet. Its own function for
 * `riteDecision`'s reason: a different verb held to a different gate.
 */
function greatRiteDecision(
  state: GameState,
  player: Player,
  best: Want,
  bar: Want | null,
  candidates: BotCandidate[],
): BotDecision {
  const great = best.greatRite!;
  const capital = capitalCityOf(state, player.id);
  for (const candidate of candidates) {
    if (candidate.label === best.label && candidate.rejected === undefined) candidate.chosen = true;
  }
  return {
    kind: 'purchase',
    command: { type: 'greatRite', playerId: player.id, rite: great.rite },
    subject: capital?.name ?? seatName(state, player.id),
    summary:
      `Starts ${riteDef(great.rite).name} in every town with the great rite for ${best.price} faith — ` +
      `${round1(worthPerCoin(best))} a coin, ` +
      (bar === null
        ? 'and this empire has nothing it would rather hold for.'
        : `against ${round1(worthPerCoin(bar))} for ${bar.label}.`),
    candidates,
    ...(capital === undefined ? {} : { focus: { col: capital.col, row: capital.row } }),
  };
}

/** A purchase that names no town: a great person's offer, or the technology under way. */
function empirePurchaseDecision(
  state: GameState,
  player: Player,
  best: Want,
  bar: Want | null,
  command: Command,
  candidates: BotCandidate[],
): BotDecision {
  const capital = capitalCityOf(state, player.id);
  for (const candidate of candidates) {
    if (candidate.label === best.label && candidate.rejected === undefined) candidate.chosen = true;
  }
  return {
    kind: 'purchase',
    command,
    subject: capital?.name ?? seatName(state, player.id),
    summary:
      `Buys ${best.label} for ${best.price} ${best.currency}: ${round1(worthPerCoin(best))} a coin` +
      (bar === null ? '.' : `, against ${round1(worthPerCoin(bar))} for ${bar.label}.`),
    candidates,
    ...(capital === undefined ? {} : { focus: { col: capital.col, row: capital.row } }),
  };
}

/**
 * **A route, hired** — the route want's half of `bankSpend` (batch R1).
 *
 * Its own function rather than a branch inside `purchaseDecision` for
 * `tileDecision`'s reason exactly: this is a different verb held to a different
 * gate, and the two only meet in the ranking that chose between them. The
 * caravan the command mints is not named here at all — it does not exist until
 * the reducer writes it, which is the whole difference from the `startRoute`
 * this bot still sends a wagon already standing on (`traderCommand`).
 */
function routeDecision(
  state: GameState,
  player: Player,
  best: Want,
  bar: Want | null,
  candidates: BotCandidate[],
): BotDecision {
  const route = best.route!;
  const from = cityById(state, route.fromCityId)!;
  const to = cityById(state, route.toCityId)!;
  for (const candidate of candidates) {
    if (candidate.label === best.label && candidate.rejected === undefined) candidate.chosen = true;
  }
  return {
    kind: 'purchase',
    command: {
      type: 'buyRoute',
      playerId: player.id,
      fromCityId: route.fromCityId,
      toCityId: route.toCityId,
      mode: route.mode,
      ...(best.currency === 'faith' ? { currency: 'faith' as const } : {}),
    },
    subject: from.name,
    summary:
      `Hires a caravan for ${from.name} → ${to.name} by ${route.mode} at ${best.price} ${best.currency} — ` +
      `${round1(worthPerCoin(best))} a coin, ` +
      (bar === null
        ? 'and this empire has nothing it would rather hold for.'
        : `against ${round1(worthPerCoin(bar))} for ${bar.label}.`),
    candidates,
    focus: { col: to.col, row: to.row },
  };
}

/**
 * Why a settler bought in this town now would have no site of its own, or
 * `null` (bot batch BP10, `settlerTerms`). `null` for every row that founds no
 * town. Since bot batch BP12 also when a settler of the seat already waits in a
 * town near this one (`settlerWaitingNear`), as the queue's row reads it.
 */
function settlerSiteRefusal(
  state: GameState,
  ctx: ValueContext,
  cityId: number,
  item: PurchasableItem,
): string | null {
  if (item.kind !== 'unit' || unitDef(item.id).foundsCity !== true) return null;
  const city = cityById(state, cityId);
  if (!city) return null;
  const radius = ctx.ai.expansion.siteSearchRadius;
  // Bot batch BP12: no settler bought beside one that waits (`settlerWaitingNear`).
  const player = playerById(state, city.ownerId);
  const waiting = player === undefined ? null : settlerWaitingNear(state, player, city, radius, ctx);
  if (waiting !== null) return settlerWaitingWords(waiting);
  if (freeSiteForTown(state, city, ctx.sites, radius) !== null) return null;
  return `every legal site within ${radius} hexes of ${city.name} already has a settler of this empire for it`;
}

/** One want, sent. Split out so `bankSpend`'s live gate can loop above it. */
function purchaseDecision(
  state: GameState,
  player: Player,
  best: Want,
  bar: Want | null,
  currency: BankCurrency,
  candidates: BotCandidate[],
): BotDecision {
  const bought = best.buy!;
  const city = cityById(state, bought.cityId)!;
  for (const candidate of candidates) {
    if (candidate.label === best.label && candidate.rejected === undefined) candidate.chosen = true;
  }
  return {
    kind: 'purchase',
    command: {
      type: 'purchaseItem',
      playerId: player.id,
      cityId: bought.cityId,
      item: bought.item,
      currency,
    },
    subject: city.name,
    summary:
      `Buys ${best.label} for ${best.price} ${currency} — ${round1(worthPerCoin(best))} a coin, ` +
      (bar === null
        ? 'and this empire has nothing it would rather hold for.'
        : `against ${round1(worthPerCoin(bar))} for ${bar.label}.`),
    candidates,
    focus: { col: city.col, row: city.row },
  };
}

/**
 * **The garrison steps aside** so the thing this town just bought has somewhere
 * to stand — the first of the two commands item (hhhh) turned one purchase into.
 *
 * Its own function beside `purchaseDecision` for the reason `tileDecision` and
 * `riteDecision` are theirs: this is a different verb (`moveUnit`) and the feed
 * should say so in its own words, rather than a purchase row quietly reporting a
 * march. The candidate table is the one the arm already weighed — the want is
 * still the chosen row; what changed is only which of its two commands is being
 * issued this instant.
 *
 * Nothing is spent and nothing is decided again: the piece walks one hex, the
 * driver comes straight back, and the purchase this was for is the very next
 * thing the same arm returns.
 */
function stepAsideDecision(
  state: GameState,
  player: Player,
  best: Want,
  step: { unitId: number; col: number; row: number },
  candidates: BotCandidate[],
): BotDecision {
  const piece = state.units.find((unit) => unit.id === step.unitId)!;
  for (const candidate of candidates) {
    if (candidate.label === best.label && candidate.rejected === undefined) candidate.chosen = true;
  }
  return {
    kind: 'unitOrder',
    command: {
      type: 'moveUnit',
      playerId: player.id,
      unitId: step.unitId,
      target: { col: step.col, row: step.row },
    },
    subject: `${unitDef(piece.type).name} ${piece.id}`,
    summary:
      `Steps the ${unitDef(piece.type).name} out of the town so ${best.label} has ` +
      'somewhere to stand, and buys it in the same turn.',
    candidates,
    focus: { col: step.col, row: step.row },
  };
}

/**
 * One want, as a candidate the feed can read: **worth per coin, folded**.
 *
 * The score is the ranking and the terms are the ranking's arithmetic — the
 * want's own appraisal, then the division by the price — so the number the arm
 * compared and the number the page prints are one computation. See
 * `foldTerms`' contract in `decision.ts`.
 */
function wantCandidate(want: Want, currency: BankCurrency, chosen: boolean): BotCandidate {
  const terms: ValueTerm[] = [
    nest('what it is worth', { total: want.worth, terms: want.terms }),
    {
      label: `÷ ${Math.max(1, want.price)} ${currency}${want.holding === undefined ? '' : ' held back'}`,
      value: Math.max(1, want.price),
      op: 'div',
    },
  ];
  return { label: want.label, score: worthPerCoin(want), chosen, terms };
}

/**
 * The surplus poured into a basket that will take it — the Cathedral's verb
 * (design ledger Entry LV), **ranked through the book** since batch 3 of
 * `docs/bot-priorities.md`.
 *
 * Last of the three arms, and deliberately: a purchase delivers a thing and a
 * contribution only hurries one, so a bot with the coin for a granary buys the
 * granary first. What it catches is the case the other two cannot — an empire
 * three hundred hammers into a cathedral with nine hundred gold doing nothing.
 *
 * `contributeError` is the single gate, exactly as `purchaseError` is above: the
 * marker on the row, the front of the queue, the remaining cost and the bank are
 * all its, and none of them is restated here. The reserve is this bot's own
 * opinion and is asked of `explainContribution`'s printed `spend`, which is the
 * figure the reducer charges — so "I can give this and still keep a hundred
 * back" is never a guess.
 *
 * **What a press is worth** (the batch-1 deferral, closed): the row it hurries,
 * times the delay the hurry buys. The row is priced by the queue's own reading —
 * the hypothetical `foldCity` delta and `explainBuildingRow`, or the piece's
 * strength, or the conversion's turn — and the hurry is the difference between
 * `delayDiscount` at the turns the basket still owes and at the turns it would
 * owe after the press. Crude, and written down as crude: it is `buildTurns` off a
 * middling town's production rather than this town's front-row rate. What it
 * buys is the ranking — a press that hurries a cathedral by nine turns outranks
 * one that hurries a monument by one, and both are measured per coin against
 * **the best reason to hold the coin instead**, which is the same bar
 * `bankSpend` compares against and the reason no threshold survives here either.
 */
function contributionCommand(
  state: GameState,
  player: Player,
  ctx: ValueContext,
): BotDecision | null {
  const candidates: BotCandidate[] = [];
  let best: { currency: BankCurrency; city: City; offer: ContributionOffer; score: number } | null =
    null;
  let bestBar: Want | null = null;
  for (const currency of ['gold', 'faith'] as const) {
    // The bar: the best thing holding this coin could do instead. `bankSpend`'s
    // own comparison, asked of the same book, so the two spend arms cannot
    // disagree about what a coin is worth.
    const bar = bestHold(currency === 'gold' ? ctx.wants.gold : ctx.wants.faith);
    for (const city of state.cities) {
      if (city.ownerId !== player.id) continue;
      if (contributeError(state, player.id, city.id, currency) !== null) continue;
      const offer = explainContribution(state, player.id, city.id, currency);
      if (offer === null) continue;
      // **The reserve is the standing bill's, except at the finish line.** The
      // sized reserve (`goldReserveFor`) is what stops a growing empire spending
      // its cover; the row that `endsTheGame` is the one thing worth spending the
      // cover itself for, because there is no next turn to be solvent in. A
      // deliberate carve-out, written down as one. Faith owes nobody wages.
      const reserve =
        currency === 'faith' || frontRowEndsTheGame(city) ? 0 : goldReserveFor(state, player);
      const label = `${offer.name} at ${city.name}`;
      if (bankOf(player, currency) - offer.spend < reserve) {
        candidates.push(refused(label, `${reserve} ${currency} of cover would not survive the press`));
        continue;
      }
      const hurry = explainHurry(state, player, city, offer, ctx);
      const terms: ValueTerm[] = [
        nest(`what pouring ${offer.hammers} hammers into ${offer.name} buys`, hurry),
        { label: `÷ ${Math.max(1, offer.spend)} ${currency}`, value: Math.max(1, offer.spend), op: 'div' },
      ];
      const candidate: BotCandidate = { label, score: foldTerms(terms), chosen: false, terms };
      candidates.push(candidate);
      if (bar !== null && candidate.score < worthPerCoin(bar)) {
        candidate.rejected = `holding beats it: ${bar.label}`;
        continue;
      }
      if (best === null || candidate.score > best.score) {
        best = { currency, city, offer, score: candidate.score };
        bestBar = bar;
      }
    }
  }
  if (best === null) return null;
  const chosenLabel = `${best.offer.name} at ${best.city.name}`;
  for (const candidate of candidates) {
    if (candidate.label === chosenLabel && candidate.rejected === undefined) candidate.chosen = true;
  }
  return {
    kind: 'purchase',
    command: { type: 'contribute', playerId: player.id, cityId: best.city.id, currency: best.currency },
    subject: best.city.name,
    summary:
      `Pours ${best.offer.spend} ${best.currency} into ${best.offer.name} at ${best.city.name} — ` +
      `${round1(best.score)} a coin` +
      (bestBar === null
        ? ', and this empire has nothing it would rather hold for.'
        : `, against ${round1(worthPerCoin(bestBar))} for ${bestBar.label}.`),
    candidates,
    focus: { col: best.city.col, row: best.city.row },
  };
}

/** The best hold row in one bank — `bankSpend`'s bar, read the same way. */
function bestHold(wants: readonly Want[]): Want | null {
  let bar: Want | null = null;
  for (const want of wants) {
    if (want.holding === undefined) continue;
    if (bar === null || worthPerCoin(want) > worthPerCoin(bar)) bar = want;
  }
  return bar;
}

/**
 * **What hurrying the front row by this press is worth** — the row's own worth,
 * times the delay the hammers buy.
 *
 * The row is priced by the arm that would have built it: a building through the
 * hypothetical `foldCity` delta and `explainBuildingRow` (the queue's own
 * reading, so a contribution and a build cannot disagree about what a cathedral
 * is worth to this town), a piece through `explainSoldier`, a project through
 * `explainProjectRow`.
 *
 * The hurry is `delayDiscount` at the turns the basket owes after the press,
 * less the discount at the turns it owes now — the same discount every promise in
 * this bot is priced at, read twice.
 */
function explainHurry(
  state: GameState,
  player: Player,
  city: City,
  offer: ContributionOffer,
  ctx: ValueContext,
): Appraisal {
  const row = frontRowWorth(state, player, city, offer.item, ctx);
  const before = buildTurns(offer.remaining, ctx);
  const after = buildTurns(Math.max(0, offer.remaining - offer.hammers), ctx);
  const sooner = delayDiscount(after, ctx) - delayDiscount(before, ctx);
  return appraise([
    nest(`what ${offer.name} is worth to ${city.name}`, row),
    {
      label:
        `× ${round1(sooner)} — it lands in ${after} turn${after === 1 ? '' : 's'} instead of ` +
        `${before}, against a ${planTurns(ctx)}-turn horizon`,
      value: sooner,
      op: 'mul',
    },
  ]);
}

/** What the row at the front of a basket is worth to the town building it. */
function frontRowWorth(
  state: GameState,
  player: Player,
  city: City,
  item: QueueItem,
  ctx: ValueContext,
): Appraisal {
  if (item.kind === 'building') {
    const empire = readEmpirePercents(state, player.id);
    const standing = readCity(state, city);
    const base = foldCity(state, city, [], null, standing);
    const after = foldCity(state, city, [item.id], null, explainCity(state, city, [item.id], empire, standing));
    const terms: ValueTerm[] = [
      nest('what this town would actually make with it', explainYields(yieldDelta(after, base), ctx)),
      nest('what its row gives beyond a yield', explainBuildingRow(item.id, ctx, city)),
    ];
    // **The coin that hurries the great work** (batch 5). The Opus is the one row
    // in the game that `acceptsContributions`, so this is where a purse joins the
    // race — and it joins it through the same term the queue folds rather than
    // through a carve-out of its own.
    const race = raceTerm(ctx, { kind: 'building', id: item.id });
    if (race !== null) terms.push(race);
    return appraise(terms);
  }
  if (item.kind === 'project') {
    const terms: ValueTerm[] = [nest('what one completion of it pays', explainProjectRow(item.id, ctx, city))];
    const race = raceTerm(ctx, { kind: 'project', id: item.id });
    if (race !== null) terms.push(race);
    return appraise(terms);
  }
  const def = unitDef(item.id);
  if (isCombatant(def)) return appraise([nest('what this piece is worth', explainSoldier(item.id, ctx))]);
  if (def.foundsCity === true) return appraise([{ label: 'one more town', value: ctx.ai.weights.city }]);
  // A caravan can no longer be at the front of a basket at all (batch R1): the
  // row is refused by `buildError`, so nothing ever queues one and this arm has
  // no caravan clause to keep.
  return appraise([{ label: 'a civilian', value: ctx.ai.weights.worker }]);
}

/** Is this town's queue front the row that closes the game? */
function frontRowEndsTheGame(city: City): boolean {
  const front = city.queue[0];
  if (front === undefined || front.kind !== 'building') return false;
  return buildingDef(front.id).endsTheGame === true;
}

// --- cities -----------------------------------------------------------------

/** Start an empty queue, or fill the minimum queue required by the city's cards. */
function cityCommand(
  state: GameState,
  player: Player,
  cityId: number,
  sitting?: BotSitting,
): BotDecision | null {
  const city = cityById(state, cityId);
  if (!city || city.ownerId !== player.id) return null;
  const table = productionTable(state, player, city, sitting);
  const item = table.best;
  if (item === null) return null;
  const queue = productionQueueFor(state, player, city, table.ranked);
  if (queue.length === 0) return null;
  const behind = queue.slice(1);
  return {
    kind: 'build',
    command: { type: 'setCityProduction', playerId: player.id, cityId, queue },
    subject: townSubject(city),
    summary:
      `${city.name} starts ${itemName(item)} — best value per turn of build effort of ` +
      `${table.candidates.filter((c) => c.rejected === undefined).length} legal candidates.` +
      (behind.length === 0
        ? ''
        : ` ${behind.map((row) => itemName(row)).join(', ')} follows in the production queue.`),
    candidates: table.candidates,
    focus: { col: city.col, row: city.row },
  };
}

/**
 * Use production that can finish several items in one settlement. Reuse the
 * current ranking and queue only enough work for the configured short horizon.
 * Further units need a fresh demand estimate, so extra rows beyond the required
 * queue floor are buildings or projects. The reducer's gates still validate
 * every row together, including strategic resource reservations.
 */
export function productionQueueFor(
  state: GameState,
  player: Player,
  city: City,
  ranked: readonly RankedBuild[],
): QueueItem[] {
  // The Bâtiments du Roi builds the second row as well, so the capital keeps a row
  // ready to take its place when the front finishes.
  const rows = secondRowShare(state, city) > 0 ? 3 : 1;
  const floor = Math.max(rows, cityQueueFloor(townShelf(state, city)));
  const lookahead = Math.max(0, aiFor(player).score.queueLookaheadTurns);
  if (lookahead === 0) {
    return acceptableQueue(state, player, city, ranked.slice(0, floor).map(row => row.item));
  }
  const eligible = ranked.filter((row, index) => index < floor || (row.score > 0 && row.item.kind !== 'unit'));
  const legal = acceptableQueue(state, player, city, eligible.map(row => row.item));
  const first = legal[0];
  if (first === undefined) return [];
  let hammers = (city.queue.length === 0 ? city.hammerBasket : 0) + bankedTowardItem(city, first) +
    lookahead * foldCity(state, city, [], first, readCity(state, city)).production;
  const result: QueueItem[] = [];
  let firstCompletion = true;
  let held = false;
  for (const item of legal) {
    if (result.length >= floor && (held || (hammers <= 0 && bankedTowardItem(city, item) <= 0))) break;
    if (!held && result.length > 0) hammers += bankedTowardItem(city, item);
    result.push(item);
    if (held) continue;
    const cost = queueItemCost(state, player.id, item);
    // The Great Work project never completes, so nothing behind it is reached.
    // Every other project completes and leaves, as a building does.
    if ((item.kind === 'project' && isGreatWorkProject(item.id)) || cost === null) {
      held = true;
      continue;
    }
    hammers -= cost;
    if (hammers < 0) held = true;
    if (firstCompletion && hammers >= 0) {
      if (cardActionRule(state, player.id, 'doubleOverflow')) hammers *= 2;
      firstCompletion = false;
    }
  }
  return result;
}

/**
 * **The scored build list** — every legal candidate appraised in the one
 * currency, per turn of build effort, best first.
 *
 * This is what tier 1 is (design ledger Entry LIII's ladder: *"scored greedy on
 * the sim's own explainers"*). The v0 walked a fixed priority list — settler,
 * worker, `ai.build.buildings` in order, caravan, best soldier, project — and
 * took the first legal thing. A fixed list cannot answer the only question a
 * town ever has: *is a granary worth more here than a spearman?* A vector can,
 * because both are priced in the same currency.
 *
 * The formula, and every term of it is somebody else's arithmetic:
 *
 *     score = (value − upkeep×goldWeight×pressure) / turnsToBuild
 *
 *   · **value** for a building is the *hypothetical delta*
 *     `foldCity(state, city, [id])` − `foldCity(state, city)`, weighted —
 *     which is the simulation's own fold, already staged by Entry XVII, already
 *     percentaged, already aware that a second library pays nothing — plus what
 *     the row gives that a yield cannot say (`explainBuildingRow`: happiness,
 *     authority, walls, renown, a bead, the curtain);
 *   · **value** for a unit is its role: a town, a worker, a caravan, or strength
 *     plus whatever the threat is worth (`explainSoldier`);
 *   · **upkeep** is `buildingUpkeepFor`/`unitUpkeep` — the simulation's own
 *     maintenance reading — priced at the gold weight times `goldPressure`.
 *     **This is the collapse fix's soft half**: at full aversion a maintained
 *     library is charged four times what it is charged in a healthy empire, and
 *     simply stops winning;
 *   · **turnsToBuild** is `cities.ts`' own estimate, which knows about the
 *     basket, the barracks' percentage and the front-row rate. Amortising by it
 *     is what stops a town starting a five-hundred-hammer wonder for a yield a
 *     granary would pay in six turns.
 *
 * There is **no hard floor over the top of it** since batch 7. The upkeep line
 * above is charged at gold's shadow price, which is the pressure and the book
 * together, so a bleeding empire refuses a library by arithmetic; the income
 * threshold that used to strike every maintained row out of this table was a
 * policy wearing a constant ahead of a comparison that already said it.
 *
 * Ties break by the enumeration order — `BUILDING_IDS`, `UNIT_TYPE_IDS`,
 * `PROJECT_IDS`, all of them data order — so two identical boards produce
 * identical queues, which is the contract this whole file is written to keep.
 */
export function chooseProduction(state: GameState, player: Player, city: City): QueueItem | null {
  return productionTable(state, player, city).best;
}

/**
 * **What a puppet builds, for a seat a person is sitting in.**
 *
 * The ruling (9b): a puppet's production is *visible but uncontrollable*, and it
 * is chosen by the seat's own appraisal and issued as an ordinary logged command
 * by whichever client drives the seat. For a bot seat that client is
 * `driver.ts`, and nothing extra is needed — the `cityProduction` blocker names
 * the puppet like any other town and `cityCommand` answers it under the puppet
 * profile. For a **human** seat there is no such loop, and without this the town
 * would be a blocker its own owner is not allowed to answer: the city panel
 * locks a puppet, so End Turn would stop on a decision with no door.
 *
 * So this is the door, and it is deliberately the same one: the same
 * `productionTable`, the same profile, the same command. `controls.ts` issues it
 * at the top of End Turn (see `autoPickPuppets` there), which keeps the choice
 * inside the log and therefore inside the replay.
 *
 * It returns `null` for a town that is not a puppet, so a caller cannot use it
 * to set a queue the player is entitled to set themselves.
 */
export function puppetProduction(state: GameState, player: Player, city: City): QueueItem | null {
  if (city.puppet !== true) return null;
  if (city.ownerId !== player.id) return null;
  return productionTable(state, player, city).best;
}

/**
 * **What a puppet already running a conversion would rather be raising** — the
 * one door both seats re-decide a puppet through (batch PP1, `docs/flags.md`
 * (qqq)), and `null` for a town with nothing better to do.
 *
 * The bug it closes is a *shape* bug, not an appraisal one. A project never
 * leaves the queue (Entry XXVI: `settleProduction` banks and returns before the
 * splice), so a puppet that once chose the tithe has a non-empty queue for the
 * rest of the game — and both of the doors that give a puppet something to build
 * only ever fired on an **empty** one. The town was frozen on its first decision
 * while its empire fell over its authority cap, and a person watching the panel
 * could not say a word about it. So the question is asked again, every End Turn,
 * of exactly the towns that can no longer ask it for themselves.
 *
 * Four clauses, and each of them is a rule rather than a taste:
 *
 *   · **a puppet, and this seat's** — `puppetProduction`'s own gate, for its
 *     reason: this is not a door onto a queue the player may set themselves;
 *   · **the queue's front is a conversion**. A building in progress is never
 *     abandoned — hammers banked are hammers kept, and a town that changed its
 *     mind halfway would spend a game half-raising things. The empty queue is
 *     somebody else's arm (`puppetProduction`), and this one is silent on it;
 *   · **the replacement is a building**. A puppet's list is buildings and
 *     conversions (`buildCandidates`' filter), and swapping one conversion for
 *     another is a decision with no build in it at all;
 *   · **it beats the conversion by `puppet.switchMargin`** of that conversion's
 *     own worth, so a row a hair better than the coin the town is already
 *     minting does not cost it a turn of hammers to find out.
 *
 * **It terminates**, and by `projectIdleCommand`'s argument exactly: the same
 * pure scorer on the same state cannot disagree with itself, and once the
 * command lands the front is a building, which silences the second clause until
 * that building is finished.
 */
export function puppetRedecision(
  state: GameState,
  player: Player,
  city: City,
  sitting?: BotSitting,
): QueueItem | null {
  return puppetRedecisionTable(state, player, city, sitting)?.wanted ?? null;
}

/**
 * `puppetRedecision`, with the table it decided on and the conversion it is
 * displacing — the feed prints both, and the command needs the front row to say
 * what the town is turning away from.
 */
function puppetRedecisionTable(
  state: GameState,
  player: Player,
  city: City,
  sitting?: BotSitting,
): { wanted: QueueItem; front: QueueItem; candidates: BotCandidate[] } | null {
  if (city.puppet !== true) return null;
  if (city.ownerId !== player.id) return null;
  const front = city.queue[0];
  if (front === undefined || front.kind !== 'project') return null;
  const table = productionTable(state, player, city, sitting);
  const wanted = table.best;
  if (wanted === null || wanted.kind !== 'building') return null;
  if (sameItem(wanted, front)) return null;
  const challenger = scoreOf(table.ranked, wanted);
  const incumbent = scoreOf(table.ranked, front);
  if (challenger === null || incumbent === null) return null;
  // The margin is taken off the incumbent's **magnitude**, so it defends a
  // conversion worth −3 exactly as hard as one worth +3. See
  // `AiConfig.puppet.switchMargin` for why this one adds where the beeline's
  // multiplies.
  const margin = Math.max(0, aiFor(player).puppet.switchMargin);
  if (challenger <= incumbent + Math.abs(incumbent) * (margin + strandShare(state, player, city))) {
    return null;
  }
  return { wanted, front, candidates: table.candidates };
}

/**
 * **How hard the hammers already spent argue against changing this town's
 * mind**, as a share to add to a switching margin (batch S2, schema 111).
 *
 * Hammers stay with the row they were spent on now, so a switch does not burn
 * the basket — it *parks* it, and the town stops working on something it is
 * part of the way through. That is worth defending in proportion to how far
 * through it is: a town one hammer into a conversion is barely committed, a
 * town nine tenths of the way through it has a thing almost in hand.
 *
 * A **share** rather than a charge in points, because the two re-decisions this
 * serves compare scores in *value per turn of build effort* and the basket is in
 * hammers: multiplying a rate by a bucket would be a number in no units at all.
 * The reading is the front row's own progress, which is the one fact both
 * questions turn on, and `puppet.strandWeight` says what a whole row of it is
 * worth. **Nought shuts it off**, which makes it an arena A/B rather than a
 * rule.
 */
function strandShare(state: GameState, player: Player, city: City): number {
  const weight = Math.max(0, aiFor(player).puppet.strandWeight);
  if (weight === 0) return 0;
  const front = city.queue[0];
  if (front === undefined) return 0;
  const cost = queueItemCost(state, player.id, front);
  if (cost === null || cost <= 0) return 0;
  const progress = Math.min(1, Math.max(0, city.hammerBasket / cost));
  return progress * weight;
}

export type RankedBuild = Pick<BuildCandidate, 'item' | 'score'>;

/** A building and a project can have the same display name. Compare their queue identities. */
function scoreOf(ranked: readonly RankedBuild[], item: QueueItem): number | null {
  return ranked.find((row) => sameItem(row.item, item))?.score ?? null;
}

/**
 * `chooseProduction`, with the whole scored table it decided on.
 *
 * The **solvency floor** shows up here as a rejection rather than as a silent
 * absence, which is the point of the table: a reader wanting to know why a town
 * started a warrior instead of a library gets told the library was struck out by
 * the floor, and by what income figure.
 */
export function productionTable(
  state: GameState,
  player: Player,
  city: City,
  sitting?: BotSitting,
): { best: QueueItem | null; ranked: RankedBuild[]; candidates: BotCandidate[] } {
  // **The opening book, ahead of the scoring** — the one hard-coded build in
  // this bot. See `openingScout`.
  const opening = openingScout(state, player, city);
  if (opening !== null) {
    return {
      best: opening,
      ranked: [{ item: opening, score: 0 }],
      candidates: [
        {
          label: itemName(opening),
          score: 0,
          chosen: true,
          terms: [
            { label: 'Opening book: a scout ranges before anything else', value: 0 },
            { label: '(nothing was weighed — this is a ruling, not an appraisal)', value: 0 },
          ],
        },
      ],
    };
  }
  const ctx = puppetAwareContext(state, player, city, sitting);
  // The improvement plan, hoisted for this decision exactly as the context is:
  // the worker candidate reads it, and it walks every owned hex against every
  // improvement on the roster once rather than once per candidate.
  const plan = buildImprovementPlan(state, player, ctx);
  const restricted = buildCandidates(state, player, city, ctx, plan, city.puppet === true);
  // A puppet the restrictions leave with nothing legal to start is a blocker
  // nobody can answer, so it falls back to the unrestricted list — the solvency
  // floor's escape hatch, and for its reason exactly.
  const candidates =
    restricted.length > 0 ? restricted : buildCandidates(state, player, city, ctx, plan, false);
  if (candidates.length === 0) return { best: null, ranked: [], candidates: [] };

  // **No solvency filter any more** (batch 7). `solvency.stopMaintainedBelow`
  // struck every upkeep-bearing row out of this table below an income of one, and
  // it was written before anything in the bot priced a bill. Every candidate here
  // now carries `explainUpkeepCost` at **gold's shadow price**, which rises with
  // the pressure and again with the book — so a library's wage is charged four
  // times over in a bleeding empire and the comparison refuses it by itself. A
  // threshold on top of arithmetic that already says the same thing is the audit's
  // finding 2 said twice, and it was the last of them.
  //
  // **One limit came back, for soldiers only** (batch BP1, `docs/flags.md`
  // (ooooooo) P2), and it is not a threshold on the price: it is the disband
  // arm's own test, solved for the number of soldiers (`armySupport.ts`). A
  // soldier the seat cannot pay for is a soldier the disband arm lets go, and the
  // audit found seats training one a turn and disbanding one a turn. So such a
  // soldier cannot win the table. It still prints, with the reason. If every row
  // is refused the town builds the best of them anyway, the puppet's escape
  // hatch above, because a town must always have something to build.
  const support = armySupport(state, player, ctx.ai, ctx.books, city);
  for (const candidate of candidates) {
    const refusal = unpaidSoldier(state, player, city, candidate.item, support, ctx.ai);
    if (refusal !== null) candidate.refused = refusal;
  }
  const open = candidates.filter((candidate) => candidate.refused === undefined);
  const pool = open.length > 0 ? open : candidates;
  let best = pool[0]!;
  for (const candidate of pool) {
    if (candidate.score > best.score) best = candidate;
  }
  // A refused row prints as every refused row does: no score and no terms, and
  // the reason (`aiDecision.test.ts` holds the shape).
  const rows: BotCandidate[] = candidates.map((candidate) =>
    candidate.refused !== undefined && candidate !== best
      ? refused(itemName(candidate.item), candidate.refused)
      : {
          label: itemName(candidate.item),
          score: candidate.score,
          chosen: candidate === best,
          terms: candidate.terms,
        },
  );
  // **The whole table in its own order**, for the one caller that needs more
  // than the winner: a town holding The Vizier's Hall may not be left with a
  // one-row queue (batch S2), so the blocker's answer has to name the runner-up
  // as well. Sorted here rather than re-argmaxed there — the winner and the
  // runner-up must come off one comparison or the feed's "best of N" would be
  // describing a different table from the queue it sent. Ties keep the roster's
  // own order, which is `candidates`' order and therefore a fact a replay
  // reproduces.
  const ranked = [...pool].sort((a, b) => b.score - a.score);
  return { best: best.item, ranked, candidates: rows };
}

/**
 * **Why this soldier may not be trained, or `null`** (batch BP1, P2): the seat's
 * gold cannot pay its wage without the disband arm letting a piece go
 * (`soldiersCarried` under one).
 *
 * What moves or lifts the limit:
 *
 *   - **a real threat** (`realThreat`): a war with another empire, or a hostile
 *     piece within `threat.underAttackRadius` of a town. The seat may then train
 *     past the disband line, but not past the point where its treasury would run
 *     out within `solvency.recruitRunwayTurns` turns (`soldiersCarried`);
 *   - **an empty town**: a town short of the garrison it is owed trains its
 *     defender whatever the books say. The disband arm never takes a town's last
 *     garrison (`isRedundant`), so this piece cannot be the one let go, and each
 *     town keeps its floor of one defender;
 *   - **a piece with no wage**, which the forecast never limits.
 */
function unpaidSoldier(
  state: GameState,
  player: Player,
  city: City,
  item: QueueItem,
  support: ArmySupport,
  ai: AiConfig,
): string | null {
  if (item.kind !== 'unit' || !limitedSoldier(item.id)) return null;
  if (garrisonAt(state, player.id, city) < garrisonOwed(ai, city)) return null;
  return wageRefusal(item.id, support, ai);
}

/**
 * `unpaidSoldier` without the town: the refusal for a soldier of this row whose
 * wage the seat's gold cannot pay, or `null`. The gold book asks it once per row
 * and town, after it has read the town's garrison itself.
 */
function wageRefusal(id: UnitTypeId, support: ArmySupport, ai: AiConfig): string | null {
  if (!limitedSoldier(id)) return null;
  const wage = unitUpkeep(id);
  const carried = soldiersCarried(support, wage, ai);
  if (carried >= 1) return null;
  return (
    `the treasury cannot pay its wage of ${wage} gold a turn: at ${round1(support.net)} a turn, ` +
    `${round1(support.queued)} more for the soldiers already queued and ${round1(support.margin)} kept spare, ` +
    `with ${support.treasury} in hand, ` +
    (support.threat === null
      ? 'the disband arm would let a piece go'
      : `the treasury would run out within ${ai.solvency.recruitRunwayTurns} turns, even with ${support.threat}`)
  );
}

/**
 * **The opening book, and it is one row long.**
 *
 * The user's ruling, verbatim (`docs/flags.md`): *"my general build order is
 * scout settler settler worker, that might not be optimal but first build being
 * a scout should be hard-coded."* So it is hard-coded, ahead of the scoring,
 * rather than expressed as a weight big enough to win — a weight that has to win
 * on turn one is a weight that goes on winning on turn forty, and a ruling that
 * says *first* is not a statement about how much a scout is worth.
 *
 * Three clauses, and each closes a way the book could go on firing after the
 * opening: the empire holds **one** town (so it is the first city), that town's
 * queue is **empty** (so nothing has been decided for it yet), and the empire
 * **owns or has queued no ranging piece at all**. The third is what makes it an
 * opening rather than a habit — and it is deliberately not "has this empire
 * built anything", because `unitsBuilt` only counts rows that carry an
 * `escalation` ladder (`realiseItem`) and a scout carries none, so a book asking
 * that question would order a scout, watch the counter stay empty, and order
 * another one for ever.
 *
 * `state.turn` bounds it too, with the same knob the early-scout weight uses: a
 * one-town empire that loses its ranger in the first decade may well want
 * another, and one that loses it in the fifth is not opening any more.
 *
 * `buildError` is still the gate: a roster with no ranging piece in it, or one
 * gated behind a technology, simply falls through to the scored table. The piece
 * is found by its **marker** (`isExplorer` — `ignoresTerrainCost`), never by the
 * name "scout", which is the discipline `src/sim/` keeps.
 */
function openingScout(state: GameState, player: Player, city: City): QueueItem | null {
  if (city.queue.length > 0) return null;
  if (countCities(state, player.id) !== 1) return null;
  if (state.turn >= aiFor(player).military.scoutEarlyTurns) return null;
  for (const id of UNIT_TYPE_IDS) {
    if (!isExplorer(unitDef(id))) continue;
    if (countOwnedAndQueued(state, player.id, id) > 0) return null;
  }
  for (const id of UNIT_TYPE_IDS) {
    if (!isExplorer(unitDef(id))) continue;
    if (!canQueueUnit(state, player, city, id)) continue;
    return { kind: 'unit', id };
  }
  return null;
}

/**
 * The appraisal context this town builds under — **the seat's, unless the town
 * is a puppet** (ruled 2026-09-03, `docs/flags.md`).
 *
 * A puppet's queue is chosen by the seat's own appraisal, leaning toward coin:
 * `aiConfigForPuppet` folds the puppet profile over whatever persona this seat
 * plays, so a warmonger's puppet is still a warmonger's town with a merchant's
 * taste. What the profile *cannot* say is "never a wonder, never a settler,
 * never a unit" — those are feasibility rather than preference and live in
 * `buildCandidates` as filters, which is where a feasibility sentence belongs.
 *
 * The rest of the context is unchanged and deliberately so: the empire's age,
 * its gold pressure and its threat count are facts about the empire, and a
 * puppet is in the empire.
 */
function puppetAwareContext(
  state: GameState,
  player: Player,
  city: City,
  sitting?: BotSitting,
): ValueContext {
  const ctx = seatContext(state, player, sitting);
  if (city.puppet !== true) return ctx;
  return { ...ctx, ai: aiConfigForPuppet(player.persona, player.id) };
}

/**
 * **A candidate that is a step of a live chain, as one printed term** — touch
 * point (b) of `docs/bot-priorities.md`, and `null` for a row no chain owes.
 *
 * The share is `chain.worth ÷ chain.stepsRemaining`, which is the spec's own
 * line: a chain is worth what finishing it is worth, and each of the things that
 * still has to happen carries an equal part of it. Equal rather than weighted
 * because the steps' own payoffs are already inside the worth — weighting the
 * share by them would price the same yield twice.
 *
 * A chain whose remaining worth has turned negative hands its steps a negative
 * term, which is the honest reading and not a bug: the hammers the chain still
 * owes are worth more than what finishing it would pay, so a town has better
 * things to build.
 */
function chainTerm(ctx: ValueContext, kind: 'building' | 'unit', id: string): ValueTerm | null {
  const found = chainStepFor(ctx.chains, kind, id);
  if (found === null) return null;
  const share = chainStepShare(found.chain);
  return {
    label:
      `a step of the ${techDef(found.chain.goal).name} engine — ` +
      `one of ${found.chain.stepsRemaining} thing${found.chain.stepsRemaining === 1 ? '' : 's'} still to happen`,
    value: share,
  };
}

/**
 * The escort's share of the expansion chain, or `null` when nothing is blocked.
 *
 * `chainTerm`'s sibling for the one step no roster row is named by
 * (`ESCORT_STEP`): what the chain wants is *a* soldier walking with the settler,
 * not a particular one, so the match is on the step rather than on the piece.
 */
function escortChainTerm(ctx: ValueContext): ValueTerm | null {
  const chain = ctx.expansion;
  if (chain === null || !chain.escortNeeded) return null;
  const step = chain.steps.find((row) => row.id === ESCORT_STEP);
  if (step === undefined) return null;
  return {
    label:
      `a step of the next town at (${chain.site.tile.col},${chain.site.tile.row}) — ` +
      `nothing of ours would walk a settler to it — ` +
      `one of ${chain.stepsRemaining} thing${chain.stepsRemaining === 1 ? '' : 's'} still to happen`,
    value: expansionStepShare(chain),
  };
}

/**
 * **The settler's whole worth: its share of the expansion chain**, as one term
 * whose parts fold to its own value.
 *
 * Two bugs the slow tier's fold audit caught on 2026-09-05 are closed here, and
 * both were the same mistake — a term carrying somebody *else's* arithmetic:
 *
 *   · **the share is the chain over the steps, so the parts have to say so.**
 *     `chain.terms` fold to `chain.worth`, not to `worth ÷ stepsRemaining`, so a
 *     chain owed by two things printed a term whose expansion did not add up to
 *     it. The division joins the parts, which is exactly what `nest`'s contract
 *     asks of a nested appraisal (`decision.ts`).
 *   · **a chain with nothing left to raise prints no arithmetic at all.** A
 *     settler already walking is no step (batch 4: *"a realised step drops out by
 *     construction"*), so the share is nought — and "one of 0 things still to
 *     happen" beside a hundred and nineteen points of parts was a sentence about
 *     a chain that owes this town nothing. It says that instead, and carries no
 *     parts, because there is no share to expand.
 */
function expansionShareTerm(chain: ExpansionChain): ValueTerm {
  const where = `(${chain.site.tile.col},${chain.site.tile.row})`;
  if (chain.stepsRemaining <= 0) {
    return {
      label: `the next town at ${where} is already under way — nothing left for a town to raise`,
      value: 0,
    };
  }
  return {
    label:
      `a step of the next town at ${where} — ` +
      `one of ${chain.stepsRemaining} thing${chain.stepsRemaining === 1 ? '' : 's'} still to happen`,
    value: expansionStepShare(chain),
    parts:
      chain.stepsRemaining === 1
        ? chain.terms
        : [
            ...chain.terms,
            {
              label: `÷ ${chain.stepsRemaining} things still to happen`,
              value: chain.stepsRemaining,
              op: 'div',
            },
          ],
  };
}

/** One thing a town could start, appraised. See `chooseProduction`. */
interface BuildCandidate {
  item: QueueItem;
  /** Value per turn of build effort, after upkeep. The sort key. */
  score: number;
  /** Gold per turn this would cost the empire for as long as it stands. */
  upkeep: number;
  /** The arithmetic `score` folds from. See `decision.ts`. */
  terms: ValueTerm[];
  /**
   * Why this row may not win the table, when it may not (batch BP1): today only
   * a soldier the seat's gold cannot pay for (`unpaidSoldier`). Set by
   * `productionTable` after the scoring, so the score is still the fold of the
   * terms.
   */
  refused?: string;
}

/**
 * Every legal candidate for this town, priced.
 *
 * **The caps are gone.** Every one of them — settler, worker, trader, and the
 * army gate — was a feasibility sentence standing in for a price nobody had
 * written yet, and batches 4 through 7 wrote the prices: the falloff and the
 * expansion chain for the settler, the ground's own craving for the spade, the
 * route's pay and the wage for the caravan, the surplus charge for the levy.
 * What survives are *rules* (a lone town has nowhere to send a route) and the
 * one honest kind of cap, a bound on compute (`expansion.siteSearchRadius`,
 * `military.scoutCap`'s glut charge — see `docs/history/bot-audit.md`).
 *
 * The levy is the one that moves with the board: `military.armyPerCity` per
 * town, plus `threat.extraArmyPerThreat` per enemy piece standing near one of
 * them (design addendum 1) — and since batch 4 it is a *size*, charged against
 * the surplus rather than refused at a ceiling, so a besieged empire raises what
 * it needs and a quiet one prices the ninth spearman out one piece at a time.
 */
function buildCandidates(
  state: GameState,
  player: Player,
  city: City,
  ctx: ValueContext,
  plan: ImprovementPlan,
  /**
   * **What an uncontrollable town will not raise** (ruled 2026-09-03): no
   * wonders, no settlers, no units at all. Read off the rows' markers rather
   * than off names, and written as a *filter* rather than as a weight for this
   * function's own stated reason — a cap says "this empire does not want one at
   * all", which is a different sentence from "it is worth less here", and
   * scoring cannot express the first.
   *
   * A parameter rather than a reading of `city.puppet` so that the caller can
   * ask the same town the question twice: a puppet the filters leave with
   * nothing to build is a `cityProduction` blocker nobody can answer, and the
   * answer to that is the unfiltered list — the same escape the solvency floor
   * takes, for the same reason.
   */
  puppet: boolean,
): BuildCandidate[] {
  const candidates: BuildCandidate[] = [];
  // **The town as it stands**, taken once and then lent twice: to the baseline
  // every candidate's delta is measured from, and to `push`'s schedule estimate.
  // `turnsToBuild` used to be asked with no quote at all, so every row of the
  // list paid for a whole fresh reading of this town — the centre, the worked
  // hexes, the luxuries, the cards and both meter sweeps — to answer a question
  // whose only moving part is the item at the front of the queue. Same figure,
  // one reading (batch 9).
  const standing = readCity(state, city);
  // **The what-if grid, shared with the chains and both banks** (batch X1d).
  // This arm asked `explainCity` per row per town and the chains now ask the very
  // same pairs — a Library in this town is one question, and it was being folded
  // once here, once by the engine that owes it and once by whichever bank could
  // buy it. `townFolds` is that question asked once for the board's own revision
  // (`townFolds.ts`); the arithmetic is unchanged by construction, because this is
  // the call the grid itself makes.
  const folds = townFolds(state, player);
  const seat = townIndexOf(folds, city);
  const base = seat < 0 ? foldCity(state, city, [], null, standing) : folds.standing(seat);

  for (const id of BUILDING_IDS) {
    if (!canQueueBuilding(state, player, city, id)) continue;
    if (puppet && buildingDef(id).wonder === true) continue;
    if (buildingDef(id).endsTheGame === true && !isOpusTown(state, player, city)) continue;
    const after =
      seat < 0
        ? foldCity(state, city, [id], null, explainCity(state, city, [id], readEmpirePercents(state, player.id), standing))
        : folds.with(seat, id);
    const delta = yieldDelta(after, base);
    const terms: ValueTerm[] = [
      nest('what this town would actually make with it', explainYields(delta, ctx)),
      nest('what its row gives beyond a yield', explainBuildingRow(id, ctx, city)),
    ];
    // **The hammer premium** (batch 6): a row that raises what this town *makes*
    // shortens every engine the town is still raising, and that compression is
    // worth something over and above the hammers' own rate. Priced off this
    // town's chains and this town's production — the one site that knows which
    // town is asking.
    const hammers = hammerTerm(delta.production ?? 0, ctx, city);
    if (hammers !== null) terms.push(hammers);
    // **Touch point (b) of the priority spec**: a row that is a step of a live
    // chain carries that chain's per-step share. This is the university fix's
    // other half — the empire that holds the technology raises the buildings,
    // because the chain that has already been paid for in beakers says what
    // finishing it is worth and the town's own yield delta cannot.
    const step = chainTerm(ctx, 'building', id);
    if (step !== null) terms.push(step);
    // **Touch point (b), said for the win condition** (batch 5): a row that pays
    // a bead or closes the game carries the race's own share, on the boards where
    // the race is live. Early and mid game it is `null` for every row in the
    // list, which is the null half of the acceptance.
    const race = raceTerm(ctx, { kind: 'building', id });
    if (race !== null) terms.push(race);
    // Add the progress this building makes toward seated Commission goals.
    const pull = buildingPullTerm(ctx, id);
    if (pull !== null) terms.push(pull);
    const value = foldTerms(terms);
    push(candidates, state, city, standing, { kind: 'building', id }, value, buildingUpkeepFor(state, player.id, id), ctx, terms);
  }

  for (const id of UNIT_TYPE_IDS) {
    if (puppet) break;
    if (!canQueueUnit(state, player, city, id)) continue;
    const role = unitRoleValue(state, player, city, id, ctx, plan);
    if (role === null) continue;
    push(candidates, state, city, standing, { kind: 'unit', id }, role.value, unitUpkeep(id), ctx, role.terms);
  }

  for (const id of PROJECT_IDS) {
    if (buildError(state, player.id, 'project', id, city) !== null) continue;
    const terms: ValueTerm[] = [nest('what one completion of it pays', explainProjectRow(id, ctx, city))];
    // A race project — an endeavour the world's table is offering — is a step of
    // the bead race exactly as a bead-paying building is, through the same door.
    const race = raceTerm(ctx, { kind: 'project', id });
    if (race !== null) terms.push(race);
    push(candidates, state, city, standing, { kind: 'project', id }, foldTerms(terms), 0, ctx, terms);
  }
  return candidates;
}

/** Prices one candidate and files it, or drops it when it can never finish. */
function push(
  into: BuildCandidate[],
  state: GameState,
  city: City,
  /**
   * The town as it stands, hoisted by the caller — `CityReading`'s documented
   * bargain (`cities.ts`), and the reason the estimate below is one division
   * rather than one empire sweep. A quote is a photograph of one town at one
   * instant and its lifetime is this sweep; the *rate* it feeds still comes out
   * of `foldCity` with the item at the front, which is where a per-category
   * modifier lands.
   */
  standing: CityReading,
  item: QueueItem,
  value: number,
  upkeep: number,
  ctx: ValueContext,
  valueTerms: ValueTerm[],
): void {
  const ai = ctx.ai;
  // `null` is "this town will never finish it" — no production at all — and a
  // candidate that never finishes has no score, not a bad one.
  // **At the position this row would really be paid from** (batch S2). It was
  // asked at index 0 flat, which was the honest reading while a town's basket
  // followed whatever was put in front of it: every candidate really would have
  // inherited the banked hammers. Schema 111 ended that — hammers stay with the
  // row they were spent on — so quoting the front row's basket to every
  // candidate promised each of them a completion that belongs to one of them,
  // and a town three turns into a settler read every cheap piece on the roster
  // as one turn away. The front is asked at the front; everything else is asked
  // behind it, where `turnsToBuild` counts that row's **own** parked bucket.
  const front = city.queue[0];
  const atFront = front !== undefined && front.kind === item.kind && front.id === item.id;
  const turns = turnsToBuild(state, city, item, atFront ? 0 : city.queue.length, standing);
  if (turns === null) return;
  // **One H** (batch 7): `score.maxTurns` is retired into the one plan length (`planTurns`).
  // Both were forty and both meant the same thing — how far ahead this bot will
  // look — one said as a town's patience and the other as an empire's, and an
  // arena sweeping them apart would have been sweeping a horizon against itself.
  const horizon = turnsLeft(ai, state.turn);
  const capped = Math.max(1, Math.min(horizon, turns));
  // **Wonder patience.** See `isPatientRow`: a row there is only one of is
  // amortised over at most `score.patienceTurns`, because dividing a
  // hundred-and-nine-point capstone by thirty-two turns is how the endgame rows
  // came to lose to an eighty-point worker over six, every time, for ever.
  const patient = isPatientRow(item);
  const effort = patient ? Math.min(capped, Math.max(1, ai.score.patienceTurns)) : capped;
  /**
   * **The wait, which this arm never charged** (batch X1d, the user's ruling of
   * 2026-09-09 on `docs/flags.md` item (ggg): *"an ordinary wonder is amortised
   * over its real turns and its payoff discounted at its real delay like every
   * other step"*).
   *
   * The division below is an **amortisation** and was standing in for a
   * discount it is not: `÷ turns` asks *how much of this town's time does this
   * eat*, and every other payoff in this bot is additionally multiplied by
   * `delayTerm` — *how late does it start paying*. A ten-turn row and a
   * one-turn row that pay the same per turn of effort are not the same
   * proposition, and until this batch the queue said they were. That is half of
   * why the capital of the read-off game (seed 1) spent t14–t54 on two wonders:
   * patience shortened the divisor, and nothing anywhere charged the forty turns
   * the town's people spent waiting for the first yield.
   *
   * A **project** is discounted like every other row: since 2026-12-20 it
   * completes and pays on completion, so it has a landing to be late for.
   *
   * `chain.ts`' expansion chain says the raising is charged by this division and
   * discounts only the walk; that stands — the walk is discounted there and the
   * raising is discounted here, each once.
   *
   * **A patient row is patient in both halves.** Patience is one sentence —
   * *read this row's wait as at most `score.patienceTurns`* — and reading it as
   * ten turns in the divisor while discounting it at thirty-two in the multiplier
   * would be the sentence said and then unsaid. So the wait a bead row is
   * discounted at is `effort`, which is the very number the divisor uses.
   */
  const wait = delayTerm(patient ? effort : turns, ctx, 'the town has still to raise it');
  const terms: ValueTerm[] = [
    ...valueTerms,
    wait,
    nest('its standing maintenance', explainUpkeepCost(upkeep, ctx), 'sub'),
    {
      label:
        `÷ ${effort} turn${effort === 1 ? '' : 's'} of build effort` +
        (patient && effort < capped
          ? ` (patience: it pays a bead, so ${capped} turns is read as ${effort})`
          : turns > effort
            ? ` (${turns} turns, capped at the ${horizon}-turn horizon)`
            : ''),
      value: effort,
      op: 'div',
    },
  ];
  into.push({ item, upkeep, score: (value * wait.value - costOfUpkeep(upkeep, ctx)) / effort, terms });
}

/**
 * What a unit of this type is worth to this town, or `null` when the empire does
 * not want another one at all.
 *
 * Dispatched on what the *row* says the piece is for — founds a city, carries
 * charges, trades, fights — never on a type name, which is the discipline
 * `src/sim/` keeps and a reader of the same tables has no business breaking.
 *
 * A **settler** is a town, worth less for every town already held
 * (`expansion.cityValueFalloffByAge`), minus the citizen it costs under The Planted
 * Towns (`explainCitizen`). The falloff is what makes "wide" and "tall" real
 * preferences rather than two settings of a cap.
 *
 * A **worker** is no longer flat: it is worth the entries its own charges would
 * lay on ground the empire's citizens will stand on, walking out of this town,
 * less what the spades already out and queued will lay (`explainWorkerCraving`
 * over the improvement plan, batch BP8), so an empire with unploughed wheat its
 * people work wants workers and one whose worked hexes are covered stops. A **caravan** is still a flat figure multiplied by the gold
 * pressure: a broke empire builds trade, which is the one production decision
 * that answers a deficit directly. A **soldier** in an ungarrisoned town folds
 * `threat.garrisonValue`, which is what an empty town is worth defending.
 */
function unitRoleValue(
  state: GameState,
  player: Player,
  city: City,
  id: UnitTypeId,
  ctx: ValueContext,
  plan: ImprovementPlan,
): { value: number; terms: ValueTerm[] } | null {
  const ai = ctx.ai;
  const def = unitDef(id);

  if (def.foundsCity === true) {
    // **The gate pile is gone, and with batch 7 so is the last of it.**
    // `settlerCityPop` was redundant — `explainCitizen` below charges the citizen
    // the town loses — and `settlerAuthorityFloor` became a *price*: the chain
    // charges the writ founding would over-spend. `settlerCap` was the audit's
    // "loose sanity cap", and batch 7 retires it too, because the two things that
    // were supposed to stop a ninth settler are now both real: the falloff decays
    // what the next town is worth (`explainNextTown`), and since bot batch BP10 a
    // settler is worth something only for a site that no other settler of the
    // seat is for (`settlerTerms`). A cap over the top of that only ever fires
    // when the arithmetic has already said no.
    // **A settler costs a citizen only under The Planted Towns** (batch DT12's rule,
    // read here since batch DT19b). The charge was old: a settler has trained free of
    // citizens for a long time, so a seat holding no such rule pays nothing for it.
    const citizen = cardBehaviorRule(state, player.id, 'trainedSettlerCostsCitizen')
      ? explainCitizen(state, city, ctx)
      : null;
    // **The chain is the settler's value, not an addition to it** — the one place
    // touch point (b) reads differently for a settler than for a building, and
    // deliberately. A library has a worth of its own in the town that raises it
    // (the yields it makes there) *besides* being a step of a chain, so its
    // candidate folds both. A settler makes nothing anywhere: the whole of what
    // it is worth is the town it founds, which is exactly what the chain prices —
    // the town, discounted for the raising and the walk, less the hammers and the
    // meters founding would spend. Folding `explainNextTown` beside it would
    // count the town twice.
    // **Only for a site no other settler of the seat is for** (bot batch BP10).
    // See `settlerTerms`, which the faith purchase folds too.
    const terms: ValueTerm[] = settlerTerms(state, player, city, ctx);
    if (citizen !== null) terms.push(nest('the citizen it costs this town', citizen, 'sub'));
    return { value: foldTerms(terms), terms };
  }

  if (isPlainBuilder(def)) {
    // **Both worker knobs are deleted** (batch 4). `workers.perCity` was a
    // per-town quota about a question the craving already answers with evidence —
    // the ground *this* town has waiting for a spade — and `workers.cap` went
    // with it because the acceptance says it was never deciding anything: with
    // the cap removed entirely, no seat in twenty-two measured games at t75 held
    // more than two spades against a cap of six. A craving that falls to nothing
    // as the ground is finished does not need a ceiling, which is exactly what
    // separates a spade from a scout (`military.scoutCap` stays, and the audit
    // says why). So this branch has no refusal at all: the craving decides.

    // The row itself is handed over, not just its town: what one more spade is
    // worth is what *this* row's charges would buy (`UnitDef.charges`, and the
    // pace it walks at), which is the ruling of 2026-09-09 and the reason the
    // craving stopped being a decay over rank.
    const craving = explainWorkerCraving(plan, state, city, ctx, id);
    return {
      value: craving.total,
      terms: [nest('the ground of this empire that is waiting for a spade', craving)],
    };
  }

  // **There is no caravan row here any more** (batch R1, the ruling of
  // 2026-09-09). A caravan is hired with the route it carries and never queued,
  // so `buildError` refuses the row outright and `unitBuildable` never offers it
  // — an arm here could only ever price a candidate that cannot exist. What a
  // route is worth is unchanged and unmoved (`explainCaravan`): it is read by the
  // chain, which still values the node that opens trade, and by the want book's
  // route row, which is where the decision went.

  // **The opening's scouts, and the glut after them** (ruled 2026-09-04). The
  // first scout is the opening book's (`openingScout`); this is the *weight*
  // that lets a second and a third compete honestly against a warrior or a
  // granary while the map is dark — and the two brakes that stop the twelve to
  // forty rangers a seat the t75 diagnostics found.
  //
  // A ranger is cheap and carries a soldier's strength, so before the brakes it
  // was simply the best rate on the board once the army cap had closed the
  // ordinary combatant branch below: nothing said "enough". Three terms say it
  // now, in the order they fold:
  //
  //   · the **premium**, while the game is younger than
  //     `military.scoutEarlyTurns` and fewer than `military.scoutCap` rangers
  //     are already out;
  //   · the **decay**, which divides the whole value by
  //     `1 + turn × military.scoutDecayPerTurn` — a scout is worth what the
  //     ground it has not seen yet is worth, and that falls every turn whether
  //     or not this empire is under the cap;
  //   · the **glut charge**, once the empire already holds `scoutCap` of them.
  //     It is steep on purpose (`military.scoutGlutPenalty`) — a candidate
  //     merely ranked *behind* a granary comes back the moment the granary is
  //     built, and this one has to stay down — and it is a *printed* charge
  //     rather than a `null` so the spectate page can read why the empire
  //     stopped ranging. Subtracted after the divide, so the decay dilutes the
  //     appetite and never the refusal.
  //
  // Rangers are counted by their **marker** across the whole roster
  // (`countRangers`), not by this type: two rows that both ignore terrain would
  // otherwise each be allowed a capful.
  if (isExplorer(def) && isCombatant(def)) {
    const ranging = countRangers(state, player.id);
    const soldier = explainSoldier(id, ctx);
    const terms: ValueTerm[] = [nest('what this piece is worth as a soldier', soldier)];
    if (state.turn < ai.military.scoutEarlyTurns && ranging < ai.military.scoutCap) {
      terms.push({
        label: `${ranging} ranging already, and it is turn ${state.turn} — the opening wants eyes`,
        value: ai.military.scoutBonus,
      });
    }
    const decay = 1 + state.turn * Math.max(0, ai.military.scoutDecayPerTurn);
    terms.push({
      label: `÷ ${round1(decay)} — turn ${state.turn}, and a lit map has less left to find`,
      value: decay,
      op: 'div',
    });
    if (ranging >= ai.military.scoutCap) {
      terms.push({
        label: `${ranging} already ranging — this empire wants no more than ${ai.military.scoutCap}`,
        value: ai.military.scoutGlutPenalty,
        op: 'sub',
      });
    }
    return { value: foldTerms(terms), terms };
  }

  if (isCombatant(def)) {
    // Ships are a whole system this bot has no opinion about; a landlocked town
    // that queued one would build a hull it can never use.
    if (def.category === 'naval') return null;
    const garrison = garrisonAt(state, player.id, city);
    const empty = garrison < garrisonOwed(ai, city);
    // **The levy, and what the seat has seen of the world** (ruled 2026-09-04).
    // Three lines, and they are three different sentences: the standing army an
    // empire this size keeps, the emergency of a column at the gate
    // (`ctx.threat`), and the appetite that comes of having *charted* the wild —
    // camps in the hills and enemies in sight, read through this seat's own fog
    // (`sightedThreat`).
    //
    // **The reading moved into `campaign.ts` in batch X1** and nothing about it
    // changed: the tech chain has to charge a unit step the hammers of the
    // spears this levy is short, and a chain that computed its own "wanted"
    // would be a bot that aims at a soldier its towns would then decline to
    // build. One reading, two callers, and the leaf is under both.
    const levy = levyReading(ctx);
    const { wanted, held } = levy;
    // **The loose sanity cap** (batch 4, dated 2026-09-05). The hard `held >=
    // wanted` refusal became the craving below, and a soft comparison has no
    // ceiling of its own — a board that talked this empire into forty spears
    // would be a regression nobody could see coming, so twice the levy stands as
    // the bound the old gate used to be. It is feasibility rather than taste
    // (`buildCandidates`' distinction), so it is a refusal rather than a term.
    // The multiple is `military.levyCapMultiple` since E1a; two is the old bound.
    const trade = tradeStanding(state, player, id, ctx, wanted);
    if (!empty && Math.min(held, trade * wanted) >= ai.military.levyCapMultiple * wanted) return null;
    const soldier = explainSoldier(id, ctx);
    // **The wanted army became a value** (batch 4, the wage-aware levy). Three
    // sentences used to end in a gate: the standing army an empire this size
    // keeps, the emergency of a column at the gate, and the appetite that comes
    // of having charted the wild. They still say what they said; what changed is
    // that the answer is a *craving* rather than a door — `explainMixCraving`'s
    // own shape one level up, and symmetric for its reason. An empire with none
    // of its levy pays a soldier its whole worth again; one exactly at the levy
    // pays nothing extra; one over it is charged what the surplus is worth, so
    // the piece has to beat a granary on its own strength and loses.
    //
    // **Where the wage is** — the brief's *"minus a wage price (unitUpkeep ×
    // gold's shadow price)"* — is `push`, one function down, which subtracts
    // `explainUpkeepCost(unitUpkeep(id))` from *every* candidate at gold's live
    // price. It is not repeated here, because a bill charged in two places is a
    // bill this bot would disagree with itself about. What batch 4 changes is
    // that it now decides something: with the hard gate gone, the margin between
    // a soldier and a library is where the wage lands, and a broke empire's coin
    // is dear (the price rides its band) exactly when it can least afford a
    // spear.
    // The charge is the **surplus** rather than the shortfall, which is what
    // makes this a replacement for the gate rather than a new appetite: at an
    // empty levy it is nothing and the piece is worth exactly what it was worth
    // before batch 4; at the levy it charges the soldier's whole worth back, so
    // the piece has to beat a granary on the strength of the emergency alone; and
    // past it the charge keeps growing, so an army nobody needs prices itself out
    // one piece at a time instead of stopping dead at a count.
    // **An army going to war is short by trade, not only by count.** A levy full of
    // old warriors charged every archer and catapult as surplus, so a seat besieged
    // towns with nothing that could hurt the walls (the saved wars of 2026-12-28).
    // The surplus of a trade is read against that trade's share of the levy, when
    // that is smaller than the whole levy's.
    const surplus = Math.min(levy.standing, trade);
    const terms: ValueTerm[] = [
      nest('what this soldier is worth', soldier),
      {
        label:
          `this empire wants ${round1(wanted)} soldier${wanted === 1 ? '' : 's'} and holds ` +
          `${held} — ${round1(surplus * 100)}% of a levy already standing (${levy.note})`,
        // `military.levySurplusSlope` (E1a): how hard a standing levy charges
        // the next piece. One is the old unit slope.
        value: -soldier.total * surplus * ai.military.levySurplusSlope,
      },
      explainMixCraving(state, player, id, ctx),
    ];
    if (empty) {
      terms.push({ label: 'its town is standing empty', value: ai.threat.garrisonValue });
    }
    // **The escort is a step of the expansion chain** (batch 4, the audit's
    // idle-settler finding). A settler that will not walk because there is
    // nothing to walk with is a town this empire is not going to have, and the
    // piece that unblocks it is worth what the chain is worth per remaining
    // step — the same term the settler itself folds, in the same words.
    const escort = escortChainTerm(ctx);
    if (escort !== null) terms.push(escort);
    return { value: foldTerms(terms), terms };
  }

  // A great person is never built (`greatWork` is refused by `buildError`), and
  // an augur or a prophet is bought out of the faith bank — the row names its
  // own currency. Anything else the roster grows is worth deciding about before
  // it is queued, so it is not queued.
  return null;
}

/**
 * Which of the four soldiers' trades this roster row is — melee, ranged,
 * mounted or siege (`military.mix`).
 *
 * Read off the row's **model class**, which is the only field that separates a
 * horseman from a spearman at all: `UnitCategory` answers where a piece may
 * stand and what it stacks with, and by that reading a catapult and a knight are
 * the same thing. That is a deliberate coarseness in the rules — `unitData.ts`
 * says the rules ask `category` and never `modelClass` — and this is not a rule:
 * it is one seat's opinion about what its army is short of, and a bot reading
 * the roster's own statement of what a piece *is* beats a bot keeping a second
 * list of type names, which is the discipline everywhere else in this file.
 *
 * `mountedRanged` is a bow, not a horse: a chariot archer's job on the board is
 * the archer's, and an army that counted it as cavalry would go on craving bows
 * while three of them stood in the line. Everything the four names do not cover
 * — a scout, a hull — never reaches here: the explorer branch and the naval
 * refusal are both above the mix in `unitRoleValue`.
 */
function mixRoleOf(def: ReturnType<typeof unitDef>): MixRole {
  switch (def.modelClass) {
    case 'siege':
      return 'siege';
    case 'mounted':
      return 'mounted';
    case 'ranged':
    case 'mountedRanged':
      return 'ranged';
    default:
      return 'melee';
  }
}

/**
 * The army this empire has **and has queued**, counted by trade.
 *
 * The queue half is `countOwnedAndQueued`'s clause and for its reason exactly:
 * a mix read off the board alone is a mix that is only true once a turn, and
 * five towns would each answer "we have no bowmen" in the same window and each
 * start an archer.
 *
 * Explorers are excluded — a scout is priced by its own branch and is nobody's
 * line of battle — and so are hulls, which this bot never builds. That rule is
 * `isFieldSoldier`, shared with the levy's own count so the two readings inside
 * one fold cannot disagree about who is in the army.
 */
function armyMix(state: GameState, playerId: number): { counts: Record<MixRole, number>; total: number } {
  const counts: Record<MixRole, number> = { melee: 0, ranged: 0, mounted: 0, siege: 0 };
  let total = 0;
  const count = (id: UnitTypeId): void => {
    const def = unitDef(id);
    if (!isFieldSoldier(def)) return;
    counts[mixRoleOf(def)] += 1;
    total += 1;
  };
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    count(unit.type);
  }
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    for (const item of city.queue) {
      if (item.kind === 'unit') count(item.id);
    }
  }
  return { counts, total };
}

/**
 * **The levy craves the trade it lacks** — one term, never a gate (ruled
 * 2026-09-04, and the settle scorer's *"craves kinds it lacks"* pattern one
 * system over).
 *
 * `mixBonus × (target − share)`, and the whole of the design is in the sign:
 * an army with no bowmen at all pays a bowman the ranged target in full, an army
 * that is *entirely* spearmen charges the next spearman everything the other
 * three trades were owed, and an army already sitting on the sheet's own
 * proportions gets a term of about nothing. Symmetric, one knob, no clamp —
 * "crave what is missing" and "stop building the ninth spearman" are one
 * sentence read from two ends.
 *
 * It is a **term** because the ruling says so: *unless it has clear bonuses for
 * a certain type*. It folds beside the piece's own strength, the seat's
 * `weights.military`, the empty-town emergency and the build effort, so an
 * empire whose one good row is a bowman goes on building bowmen and an empire
 * that merely has three of them starts wanting a horse. A gate could not say
 * that; a term can.
 *
 * An empty army is a share of zero everywhere, which pays every trade its whole
 * target and leaves the sheet's own order (melee first) as the tie-break. That
 * is the right opening: the first piece an empire raises is a spearman.
 */
function explainMixCraving(
  state: GameState,
  player: Player,
  id: UnitTypeId,
  ctx: ValueContext,
): ValueTerm {
  const role = mixRoleOf(unitDef(id));
  const { counts, total } = armyMix(state, player.id);
  // **Which mix, by posture** (E1a; the user's (iv), `docs/flags.md` (zzzzz)):
  // the campaign mix while a war is planned or open on the offensive, the
  // defend mix otherwise. The posture is `campaignPosture`'s reading of the
  // board — the same enemy sweep the campaign plan walks — remembered nowhere.
  const campaigning = campaignPosture(state, player, ctx) || ctx.ai.military.aggression > 0;
  const mix = campaigning ? ctx.ai.military.mixCampaign : ctx.ai.military.mixDefend;
  const target = mix[role] ?? 0;
  const share = total === 0 ? 0 : counts[role] / total;
  const craving = campaigning && share < target ? ctx.ai.military.mixCampaignBonus : ctx.ai.military.mixBonus;
  return {
    label:
      `${counts[role]} of ${total} in this army ${total === 1 ? 'is' : 'are'} ${role}, ` +
      `and the ${campaigning ? 'campaign' : 'defend'} mix wants ${round1(target * 100)}% — ` +
      `${round1(target * 100 - share * 100)}% of a ${round1(craving)}-point craving`,
    value: craving * (target - share),
  };
}

/**
 * How much of this soldier's trade the levy already has: the soldiers of that trade
 * over the trade's share of the levy. Read only by a seat on campaign or one that
 * wants a war (`military.aggression`). Any other seat gets `Infinity`, which leaves
 * the count of the whole levy to decide.
 */
function tradeStanding(state: GameState, player: Player, id: UnitTypeId, ctx: ValueContext, wanted: number): number {
  if (!campaignPosture(state, player, ctx) && ctx.ai.military.aggression <= 0) return Infinity;
  const role = mixRoleOf(unitDef(id));
  const share = (ctx.ai.military.mixCampaign[role] ?? 0) * wanted;
  return share <= 0 ? Infinity : armyMix(state, player.id).counts[role] / share;
}

/**
 * **Is this seat on campaign?** — the posture the two mixes are chosen by
 * (`explainMixCraving`), and `campaignPlan`'s own first reading asked without a
 * piece: at war with a real empire the warscore does not say it is losing to
 * (`war.sueFloor`), with a town of theirs to march on (`campaignTarget`). A
 * war a seat is losing is a war it holds its towns through, which is the
 * defend mix's whole point.
 *
 * Memoised on the context: the build arm asks it once per unit row per town,
 * and the sweep behind it walks the roster twice (`armyStrength`) per rival.
 * One reading a sitting, like the levy.
 */
const POSTURE_MEMO = new WeakMap<ValueContext, boolean>();

function campaignPosture(state: GameState, player: Player, ctx: ValueContext): boolean {
  const held = POSTURE_MEMO.get(ctx);
  if (held !== undefined) return held;
  const fresh = campaignEnemy(state, player, ctx.ai) !== null;
  POSTURE_MEMO.set(ctx, fresh);
  return fresh;
}

/**
 * **What one citizen of this town is worth** — the user's ruling, 2026-09-03:
 * *"a citizen should be valued as a science yield too. Weight a citizen based on
 * the next potential tile that can be worked, the science that citizen would
 * produce, alongside a premium (citizens compound over time), so cities with
 * fewer than some X citizens weight citizens more heavily."*
 *
 * Four lines, and each is somebody else's number:
 *
 *   · **the ground it would work.** The best hex this town could assign a
 *     citizen to that nobody is standing on — `assignableTiles` and `yieldScore`
 *     are the simulation's own seating, so the tile named here is the tile the
 *     greedy would actually pick — priced through the town's own context and
 *     weighted like any other yield.
 *   · **the science it makes by existing.** `RULES.cities.sciencePerPop` plus
 *     every `sciencePerPop` line the town's buildings carry, which is the real
 *     per-pop rate `foldCity` bank — never a rate invented here.
 *   · **the premium**, for a town under `growth.smallCityPop`: citizens
 *     compound, so the second citizen of a hamlet is worth more than the ninth
 *     of a metropolis.
 *   · **the contentment it demands** — the one line that is *negative*, and the
 *     missing sign this fold shipped without (`docs/audit/bot-pass-2.md`, Part 2
 *     row 4 and change 5). A citizen is not free: it asks the empire's happiness
 *     meter for its keep, and in an empire whose happiness price is riding the
 *     band's ceiling that keep is the most expensive thing about it. The
 *     magnitude is the **marginal** demand — what `happinessDemand` asks of a
 *     town of `pop + 1` less what it asks of this one, so whatever shape the
 *     curve has is charged where it bites and nowhere else — at the live price
 *     `meterWeight` already carries. The curve is never re-derived here: two
 *     calls to the simulation's own function, subtracted, in `citizenKeepTerm`
 *     (`citizen.ts`).
 *
 * It replaces the flat `weights.citizen`, which was one number for a starving
 * hamlet on tundra and a metropolis beside three wheat fields.
 *
 * **Who charges the keep, and where** (X5b re-wrote this paragraph; X5 shipped
 * with the charge in this fold alone, and the measurement said why that was not
 * enough). This fold has one caller — the settler's arm (`unitRoleValue`, *"the
 * citizen it costs this town"*), which **subtracts** it, so the sign arrives
 * there as *more* expansion: a citizen that costs contentment is a citizen a
 * town gives up more cheaply. That is right, and it is only one of the three
 * places a citizen is weighed. The other two — the focus arm's `growthTerm` and
 * the hex purchase's `tileWants` — still read the **ground** rather than this
 * appraisal, for the reason their docblocks give (this fold asks the town's
 * *live* placement, so its answer moves the moment the focus arm's own command
 * moves the citizens, and an appraisal that changes because it was acted on
 * flips a town back and forth all turn). What they now share with it is the one
 * line that is *not* a fact about placement: `citizenKeepTerm`, asked at the
 * town's current population, which no command of a seat can move. Three arms,
 * one arithmetic for the keep, and the demand still charged once per arm rather
 * than twice in any of them.
 */
export function explainCitizen(state: GameState, city: City, ctx: ValueContext): Appraisal {
  const terms: ValueTerm[] = [];
  const next = nextWorkableTile(state, city);
  if (next !== null) {
    terms.push(
      nest(
        `the ground it would work — (${next.tile.col},${next.tile.row})`,
        explainYields(bagOfTileYield(next.yields), ctx),
      ),
    );
  }
  const perPop = sciencePerPopOf(state, city);
  if (perPop > 0) {
    terms.push(nest('the science it makes by existing', explainYields({ science: perPop }, ctx)));
  }
  // "Small" is this age's band of `growth.smallCityPop` (E1a): a six-citizen
  // town is grown in the first age and a hamlet in the third.
  const smallCityPop = ageBand(ctx.ai.growth.smallCityPop, ctx.age);
  const { smallCityPremium } = ctx.ai.growth;
  if (city.population < smallCityPop) {
    terms.push({
      label: `a small town's premium — ${city.population} citizens, under the ${smallCityPop} this seat calls small`,
      value: smallCityPremium,
    });
  }
  // The keep it asks for, at what a point of contentment is worth to this seat
  // right now. Negative, and it is the whole of the point: every other line here
  // is a gain. Since X5b the line is `citizenKeepTerm`'s (`citizen.ts`) — one
  // arithmetic, folded here, by the focus arm, by the hex purchase and by the
  // expansion chain, so no two arms come to two answers about one citizen.
  const keep = citizenKeepTerm(ctx, city.population);
  if (keep !== null) terms.push(keep);
  return appraise(terms);
}

/**
 * The best hex this town could seat a *new* citizen on, with what it pays.
 *
 * Asked of the simulation's own seating — `assignableTiles` is the candidate
 * list `chooseCitizens` walks and `yieldScore` is the key it sorts by — so the
 * hex named is the hex the greedy would actually take next. Hexes the town is
 * already working are skipped, which is what makes this the *next* one.
 */
function nextWorkableTile(state: GameState, city: City): { tile: Tile; yields: TileYield } | null {
  const worked = new Set(city.workedTiles.map((cell) => `${cell.col},${cell.row}`));
  const ground = tileContextField(state, city.ownerId);
  const sheet = citizenWeightsFor(state, city.ownerId);
  let best: { tile: Tile; yields: TileYield; score: number } | null = null;
  for (const tile of assignableTiles(state, city)) {
    if (worked.has(`${tile.col},${tile.row}`)) continue;
    const yields = foldTile(tile, ground(tile));
    const score = yieldScore(yields, sheet);
    if (best === null || score > best.score) best = { tile, yields, score };
  }
  return best === null ? null : { tile: best.tile, yields: best.yields };
}

/**
 * The science one more citizen makes in this town, at the simulation's own rate.
 *
 * `RULES.cities.sciencePerPop` is the standing rate every citizen pays, and a
 * building's `sciencePerPop` rides on top of it — the same two sources
 * `foldCity` folds. Nothing here invents a rate; a library that changed what a
 * citizen was worth would change it here the same turn it changed it there.
 *
 * The buildings are what the town holds for their effects, a card's grant
 * included (`townBuildings`, Expansionist batch E13), as the town fold reads
 * them.
 */
function sciencePerPopOf(state: GameState, city: City): number {
  let rate = RULES.cities.sciencePerPop;
  for (const id of townBuildings(state, city)) rate += buildingDef(id).sciencePerPop;
  return rate;
}

/**
 * Is this a row the empire should be **patient** about?
 *
 * A row that pays a **glass bead** or **ends the game**, and nothing else. Read
 * off the row's own markers, never against a name, which is the discipline
 * `src/sim/` keeps and a reader of the same tables has no business breaking.
 *
 * The reason it exists: the amortiser divides by `turnsToBuild`, and a capstone
 * takes thirty-two turns where a worker takes six — so a hundred-and-nine-point
 * wonder scored 3.4 against an eighty-point worker's 13.3 and *never started*,
 * however much the vector said a bead was worth. Patience says: for those rows,
 * read the wait as at most `score.patienceTurns`.
 *
 * **And for those rows only, since batch X1d.** It used to catch every
 * `oncePerEmpire` row and every wonder, which is what the user read off one game
 * (seed 1, `docs/flags.md` item (ggg)): the capital raised two wonders between
 * t14 and t54 and reached a Granary at t65 and a Library at t81, because a
 * nineteen-turn wonder was being scored as a ten-turn one against a four-turn
 * Granary. The rule was written for the endgame capstones and it was applying to
 * the whole of the wonder table. **RULED** (the user, 2026-09-09): *"patience
 * only for a row that pays a bead or ends the game; an ordinary wonder is
 * amortised over its real turns and its payoff discounted at its real delay like
 * every other step."* Both halves are in `push`, and the second half is the wait
 * that arm never charged at all — see its own note.
 */
export function isPatientRow(item: QueueItem): boolean {
  if (item.kind !== 'building') return false;
  const def = buildingDef(item.id);
  if (def.endsTheGame === true) return true;
  return (def.onComplete ?? []).some((grant) => grant.grant === 'bead');
}

/**
 * Is this the town that raises the Magnum Opus?
 *
 * The only opinion in the endgame arm, and it is about *where* rather than
 * whether: the empire's busiest town, measured by the production its citizens
 * actually make (`foldCity`), because a twelve-hundred-hammer row started in a
 * hamlet is a row that never finishes. Whether it may be raised at all is
 * `buildError`'s — including once per world. Ties go to founding order, which is
 * `state.cities` order and therefore a fact the replay reproduces.
 *
 * What the row is *worth* is no longer decided here: `weights.bead` and
 * `weights.victory` are what put it at the top of the scored list, which is the
 * point — the endgame race is real to the bot because the vector says a bead is
 * worth two hundred and fifty of anything.
 */
function isOpusTown(state: GameState, player: Player, city: City): boolean {
  let best: City | null = null;
  let most = -1;
  // One meter sweep for the empire rather than one per town — the bargain is
  // `readEmpirePercents`' now, inside `readCity`, and the same figure either way.
  for (const town of state.cities) {
    if (town.ownerId !== player.id) continue;
    const made = foldCity(state, town, [], null, readCity(state, town)).production;
    if (made > most) {
      most = made;
      best = town;
    }
  }
  return best !== null && best.id === city.id;
}

/** `validateQueue`'s building clauses, mirrored so a proposal is never refused. */
function canQueueBuilding(
  state: GameState,
  player: Player,
  city: City,
  id: BuildingId,
): boolean {
  if (city.buildings.includes(id)) return false;
  return buildError(state, player.id, 'building', id, city) === null;
}

/**
 * `validateQueue`'s unit clauses, likewise — **read strictly**.
 *
 * The one place this is deliberately harder on itself than the reducer is
 * obsolescence (user, 2026-09-03). `buildError` excuses a superseded row this
 * town is already building, so that a queue holding one stays editable; a bot
 * asking "what should this town start next" is not editing anything, and a
 * warrior proposed beside a warrior would be the excuse spent on the one thing
 * it was not for. Asked of the same walk the gate asks (`upgradeTargetForType`),
 * so the two cannot drift apart.
 *
 * **`queued` is the copies model's half** (batch R5, and the reason this gained
 * an argument). A unit reserves its strategic copy from the moment it is queued
 * (batch R1, ruling 5), so `buildError` asked plainly counts this town's
 * *standing* queue against the row — and every production command this bot sends
 * is `setCityProduction`, which throws that standing queue away. Asked plainly,
 * a town already building the empire's only horse row would be told it may not
 * build a horse row, which is the one thing it is certainly allowed to do.
 *
 * So the question is put the way the reducer puts it (`validateQueue`): "against
 * the queue I am actually proposing". `queued` is the unit rows already accepted
 * into that proposal, which is empty for a town starting fresh and grows as a
 * multi-row queue is built up. Getting this wrong in the other direction is the
 * worse half — two rows each gated alone on one free copy are both offered, the
 * reducer refuses the second, and it takes **none** of the queue, so the town
 * builds nothing at all and the blocker never clears.
 */
function canQueueUnit(
  state: GameState,
  player: Player,
  city: City,
  id: UnitTypeId,
  queued: readonly UnitTypeId[] = [],
): boolean {
  if (city.population < unitDef(id).minCityPop) return false;
  if (upgradeTargetForType(state, player.id, id) !== null) return false;
  return (
    buildError(state, player.id, 'unit', id, city, {
      replacing: { cityId: city.id, queued },
    }) === null
  );
}

// --- units ------------------------------------------------------------------

/**
 * What one idle piece does.
 *
 * Dispatched on what the *row* says the piece is for — founds a city, carries
 * charges, trades, ranges ahead, fights — never on a type name, which is the
 * discipline `src/sim/` keeps for `settler`, `augur` and `trader` and there is
 * no reason for a reader of the same tables to keep a second list.
 *
 * **Every arm ends in a command.** An idle unit that produced nothing would be a
 * seat that can never end its turn, so the last line of every branch is the one
 * order that always works: a civilian sleeps and a soldier digs in, and exactly
 * one of those two is legal for any piece (`isCivilian` is `!isCombatant`).
 */
function unitCommand(
  state: GameState,
  player: Player,
  unitId: number,
  sitting?: BotSitting,
): BotDecision | null {
  const unit = findUnit(state, unitId);
  if (!unit || unit.ownerId !== player.id) return null;
  const def = unitDef(unit.type);

  const choice = (():
    | UnitChoice
    | null => {
    if (def.foundsCity === true) return settlerCommand(state, player, unit, sitting);
    if (trades(def)) return traderCommand(state, player, unit, sitting);
    if (def.prophesies === true) return prophetCommand(state, player, unit, sitting);
    if (def.proclaims === true) return apostleCommand(state, player, unit, sitting);
    if (def.purges === true) return inquisitorCommand(state, player, unit, sitting);
    if (isPlainBuilder(def)) return workerCommand(state, player, unit, sitting);
    if (isExplorer(def)) return scoutCommand(state, player, unit, sitting);
    if (isCombatant(def)) return raidCommand(state, player, unit) ?? soldierCommand(state, player, unit, sitting);
    if (def.greatWork === true) return greatPersonCommand(state, player, unit, sitting);
    return standDown(state, unit, 'Nothing this bot knows how to do with this piece.');
  })();
  if (choice === null) return null;
  const decision: BotDecision = {
    kind: 'unitOrder',
    command: choice.command,
    subject: choice.subject ?? unitLabel(unit),
    tacticalOrigin: choice.tacticalOrigin,
    summary: choice.summary,
    candidates: choice.candidates,
    focus: choice.focus ?? { col: unit.col, row: unit.row },
  };
  return decision;
}

/**
 * What one arm of the unit branch decided, before it is dressed as a decision.
 *
 * The arms are `null`-returning and chain into one another (a scout with nothing
 * left to chart *is* a soldier), so they answer in a shape that can be handed
 * along; `unitCommand` is the one place a piece's name and hex are attached.
 */
interface UnitChoice {
  subject?: string;
  tacticalOrigin?: { col: number; row: number };
  command: Command;
  summary: string;
  candidates: BotCandidate[];
  focus?: { col: number; row: number };
}

/**
 * Is this row the piece that lays farms and mines — as opposed to the three
 * other things in the roster that also carry charges?
 *
 * Asked of the row's own markers and never of a type name, which is the
 * discipline `src/sim/` keeps for `settler`, `augur`, `trader` and
 * `greatPerson`: a reader of the same tables has no business keeping a second
 * list of what those words mean. A settler spends its charge founding, an augur
 * spends its on a rite, a prophet on a holy site, and a great person on a work
 * — none of them is a `buildImprovement`, and routing one here would be a piece
 * walking to a wheat field it can never plough.
 */
function isPlainBuilder(def: ReturnType<typeof unitDef>): boolean {
  if (def.charges === undefined) return false;
  if (def.foundsCity === true) return false;
  if (def.greatWork === true) return false;
  if (def.prophesies === true) return false;
  // **And the apostle** (batch H12). It carries charges and none of the markers
  // above, so it fell through to the spade's brain and stood in a field it could
  // never dig; its charges are a relic, a mission and a healing.
  if (def.proclaims === true) return false;
  if (def.purges === true) return false;
  return true;
}

/** Does this piece spread a religion or fight one: a prophet, an apostle or an inquisitor? */
function spreadsFaith(def: ReturnType<typeof unitDef>): boolean {
  return def.proclaims === true || def.prophesies === true || def.purges === true;
}

/**
 * Sleep for a civilian, fortify for a soldier. The order that always works.
 *
 * **Except on the water** (`docs/flags.md` (xxxxxx) part 2): a land piece
 * with nothing to do that is standing on the water comes ashore first
 * (`comeAshore`), so the bot never leaves one asleep or dug in at sea. Only a
 * piece with no land it can reach stands down where it is.
 */
function standDown(
  state: GameState,
  unit: Unit,
  why = 'Nothing better to do where it stands.',
): UnitChoice | null {
  const ashore = comeAshore(state, unit, why);
  if (ashore !== null) return ashore;
  const sleep = sleepError(unit);
  if (sleep === null) {
    return {
      command: { type: 'sleepUnit', playerId: unit.ownerId, unitId: unit.id },
      summary: `${why} Sleeps.`,
      candidates: [chosenAt('sleep', 0)],
    };
  }
  const fortify = fortifyError(unit, state);
  if (fortify === null) {
    return {
      command: { type: 'fortify', playerId: unit.ownerId, unitId: unit.id },
      summary: `${why} Digs in.`,
      candidates: [refused('sleep', sleep), chosenAt('fortify', 1)],
    };
  }
  return null;
}

/** How far out from a piece at sea `comeAshore` looks for land it has a route to. */
const ASHORE_RADIUS = 6;
/** How many of those hexes it asks `findPath` about before it gives up. */
const ASHORE_TRIES = 8;

/**
 * **Where a land piece on the water comes ashore**, as a march, or `null`
 * when it is not a land piece on the water or has no land to reach
 * (`docs/flags.md` (xxxxxx) part 2).
 *
 * Two readings, in order:
 *
 *   1. the land hexes it may rest on **this turn**: `reachableTiles`, the
 *      highlight's own list, with the water taken out. A landing ends the
 *      march, so these are the free hexes along the shore beside it. This
 *      seat's own ground first (`stepAsideFor`'s order, for its reason), then
 *      the cheapest, then tile order;
 *   2. failing those, the **nearest** land hex it may rest on and has a route
 *      to (`findPath`), by distance and then tile order, out to
 *      `ASHORE_RADIUS` hexes and for at most `ASHORE_TRIES` searches.
 *
 * A ship is not a land piece. A caravan never reaches here: its route walks
 * it.
 */
function comeAshore(state: GameState, unit: Unit, why: string): UnitChoice | null {
  if (isNaval(unitDef(unit.type))) return null;
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here || !isWaterTerrain(here.terrain)) return null;
  let best: { tile: Tile; cost: number; own: boolean } | null = null;
  for (const reach of reachableTiles(state, unit)) {
    if (reach.swap === true || isWaterTerrain(reach.tile.terrain)) continue;
    const own = tileOwnerPlayerId(state, reach.tile.col, reach.tile.row) === unit.ownerId;
    if (best === null || (own && !best.own) || (own === best.own && reach.cost < best.cost)) {
      best = { tile: reach.tile, cost: reach.cost, own };
    }
  }
  let target: Tile | null = best?.tile ?? null;
  if (target === null) {
    const from = tileHex(here);
    const land = mapRange(state.map, from, ASHORE_RADIUS)
      .filter((tile) => !isWaterTerrain(tile.terrain))
      .sort(
        (a, b) =>
          wrappedDistance(state.map, from, tileHex(a)) - wrappedDistance(state.map, from, tileHex(b)) ||
          tileIndex(state.map, a.col, a.row) - tileIndex(state.map, b.col, b.row),
      );
    let tries = 0;
    for (const tile of land) {
      if (tries >= ASHORE_TRIES) break;
      if (!canStopOn(state, unit, tile)) continue;
      tries += 1;
      if (findPath(state, unit, tile) !== null) {
        target = tile;
        break;
      }
    }
  }
  if (target === null) return null;
  return {
    command: {
      type: 'moveUnit',
      playerId: unit.ownerId,
      unitId: unit.id,
      target: { col: target.col, row: target.row },
    },
    summary: `${why} It is standing on the water, so it comes ashore instead of standing down there.`,
    candidates: [chosenAt('come ashore', 0)],
    focus: { col: target.col, row: target.row },
  };
}

/**
 * A settler founds where it stands when the ground is legal and worth it, else
 * marches to the best site it can reach, else sleeps.
 *
 * The site score is the fold of a **context-less** `explainTileYield` over the
 * hex and its ring — the omniscient reading, which CLAUDE.md allows exactly here
 * (it is mapgen's own start scorer) — plus a bonus for fresh water and for a
 * coast. Context-less is also the honest reading for a *founding*: the tile is
 * nobody's yet, so there is no owner whose technologies would gate it.
 */
function settlerCommand(
  state: GameState,
  player: Player,
  unit: Unit,
  sitting?: BotSitting,
): UnitChoice | null {
  const ai = aiFor(player);
  const ctx = seatContext(state, player, sitting);
  // **Who is walking with it** (bot batch BP11): a soldier of ours on its own
  // hex (`coverOn`), or the soldier the escort plan walks to its hex this turn
  // (`walkWithSettlers` sends it before the wild moves). Asked once and read by
  // the danger reading and by the march.
  const plan = escortPlan(state, player, sitting);
  const job = plan.bySettler.get(unit.id) ?? null;
  const cover = coverOn(state, player, unit);
  const inTown = inOwnTown(state, player, unit.col, unit.row);
  // **Its escort beside the town walks with it too** (bot batch BP12). A
  // settler in its own town has no cover (`coverOn` counts no soldier in a
  // town), so before BP12 it weighed the sites as a settler alone even while
  // its soldier stood on the hex beside the town (`meet`, nought turns). It
  // struck every site with a hostile near it, found nowhere to go and slept,
  // and the soldier waited beside it for nothing. On BP12's trace this was 211
  // of the 1,065 settler-turns spent asleep in a town with nowhere to go (the
  // plan file's section "BP12").
  const beside = inTown && job !== null && job.kind === 'meet' && job.turns === 0 ? job.soldier : null;
  const escorted =
    cover ?? beside ?? (job !== null && job.kind === 'chase' && job.turns <= 1 ? job.soldier : null);
  const here = getTileAt(state.map, unit.col, unit.row);
  const standing =
    here === undefined
      ? null
      : {
          tile: here,
          appraisal: explainSettlement(state, player, ctx, here),
          legal: foundingError(state, unit),
        };
  const foundHere = (why: string): UnitChoice => ({
    command: { type: 'foundCity', playerId: player.id, settlerUnitId: unit.id },
    summary: why,
    candidates: [
      {
        label: `found here (${unit.col},${unit.row})`,
        score: standing?.appraisal.total ?? 0,
        chosen: true,
        terms: standing?.appraisal.terms ?? [],
      },
    ],
  });
  // **The escort is the first garrison** (bot batch BP11). A settler about to
  // found, whose soldier reaches its hex this turn, waits for it, so the new
  // town has a defender from its first turn. `walkWithSettlers` walks the
  // soldier there and `wakeIdleSettler` asks the settler again.
  const foundWithEscort = (why: string): UnitChoice | null =>
    cover === null && escorted !== null
      ? standDown(state, unit, `Waits for ${unitLabel(escorted)}, which reaches its hex this turn, to found with a garrison. ${why}`)
      : foundHere(why);

  // **`siteScoreMin` is deleted** (batch 4 of `docs/bot-priorities.md`). What
  // stood at the top of this arm was a floor in the settle table's *own* units —
  // the audit's finding 3, a second weight table with a second threshold —
  // deciding whether a legal site was worth a town at all. The comparison that
  // answers that question honestly is the build arm's: a settler competes for its
  // town's hammers against every other row, priced through the expansion chain in
  // the one currency, and an empire that raised one has already decided the next
  // town is worth more than the library it went without. Refusing that decision
  // here, in different units, is how three settlers came to stand idle on the
  // audit's board.
  //
  // What is left for this arm is *where*, which is what the settle table is
  // actually for: legal ground under the piece is a **candidate** rather than a
  // floor, `marchToSite` proposes a walk only when something in reach beats it,
  // and founding is what "nowhere better" means.
  const legalHere = standing !== null && standing.legal === null;
  // **A town founded only where it still pays** (the user's ruling of
  // 2026-11-25, `docs/flags.md`, "Deficits of happiness and authority: one
  // slope each"). Below zero each point of a meter takes a share of the
  // empire's yields every turn, so a settler founds only where the town is
  // worth more than that loss (`foundingHoldBack`, `chain.ts`). It is asked of
  // the ground under the settler, or else of the seat's nearest site, since
  // only a hill changes the price between sites. A seat whose meters stay at
  // zero or above is never held back.
  const asked = legalHere ? here! : (ctx.sites[0]?.tile ?? null);
  const holdBack = asked === null ? null : foundingHoldBackAt(state, player, ctx, asked);
  // **A settler in danger does not march** (the user's notes, P3; §13.4 made it
  // one reading shared with the worker). What it does instead is *found where it
  // stands* — a mediocre town is worth more than a settler captured in the open,
  // and it is the one answer that cannot oscillate, because founding is terminal
  // — and where the rules will not let it found, or founding would not pay, it
  // runs for the nearest town of its own like any other civilian.
  const danger = civilianDanger(state, player, unit, escorted);
  if (danger !== null) {
    if (legalHere && holdBack === null) {
      return foundHere(
        `There is ${danger}: founds on ${round1(standing!.appraisal.total)} ground rather than ` +
          'march unescorted.',
      );
    }
    const flight = civilianFlight(state, player, unit, danger);
    if (flight !== null) return flight;
  }
  if (holdBack !== null) return waitToFound(state, player, unit, holdBack, inTown, escorted);
  // **Its escort is on the way** (bot batch BP11): it waits in the town, which
  // is what the departure rule would answer to any march (`leaveTown`), so the
  // sites are not weighed again while it waits. The settler arm was 6.5% of a
  // late turn on seed 7, most of it settlers in their towns weighing sites.
  // Only a soldier within `expansion.escortWaitTurns`: one called from further
  // off (bot batch BP12, `escortCallTurns`) is walked to a settler that could
  // not leave alone, so the settler asks again each turn whether it now can.
  if (inTown && job !== null && job.kind === 'meet' && job.turns > 0 && job.turns <= ai.expansion.escortWaitTurns) {
    return waitInTown(
      state,
      player,
      unit,
      `Waits in ${cityAt(state, unit.col, unit.row)?.name ?? 'its town'} for ${unitLabel(job.soldier)}, ` +
        `${job.turns} turns off, to walk with it.`,
    );
  }
  // **The site each settler of the seat is for** (bot batch BP10,
  // `settlerSites.ts`), read off the live board. A settler walks only to a site
  // no other settler of the seat is marching to, and keeps the site it is
  // marching to while that site is still legal and still its own.
  const claims = siteClaims(state, player.id, ctx.sites, ai.expansion.siteSearchRadius);
  const others = claimsOfOthers(claims, unit.id).filter((claim) => claim.by === 'march');
  const mine = marchClaimOf(claims, unit.id);
  const own = mine === null ? undefined : getTileAt(state.map, mine.col, mine.row);
  if (mine !== null && own !== undefined) {
    // Something hostile near the site, or (bot batch BP11) near the rest of the
    // road it is walking, with nothing of ours walking with it.
    const threat =
      escorted === null
        ? (nearestHostile(state, player, mine.col, mine.row, ai.war.escortRadius) ??
          roadAhead(state, player, unit.path ?? []))
        : null;
    if (threat === null) {
      // A settler still in its town on a march it was given keeps it only when
      // it may leave (bot batch BP11, `leaveTown`).
      if (inTown) return leaveTown(state, player, unit, keepMarch(unit, mine), job);
      if (!legalHere) return keepMarch(unit, mine);
      // On legal ground on the way, the one comparison left is its own site
      // against the ground under it: the march arm's bar, with that site the
      // only candidate. Founding here is terminal, so it cannot loop.
      const onward = marchToSite(state, player, unit, escorted, standing!.appraisal, true, ctx, others, own);
      if (onward !== null) return keepMarch(unit, mine);
      return foundWithEscort(
        `Founds on the ${round1(standing!.appraisal.total)} ground under it: the rest of the walk to ` +
          `(${mine.col},${mine.row}), the site it was marching to, does not beat it.`,
      );
    }
  }
  const march = marchToSite(
    state,
    player,
    unit,
    escorted,
    standing?.appraisal ?? null,
    legalHere,
    ctx,
    others,
  );
  if (march !== null) return setOut(state, player, unit, march, job, inTown, cover, escorted);
  // Nowhere better within reach: found here if the rules allow it — a settler
  // standing around forever is worth less than a mediocre town — else sleep and
  // let the next turn's board be a different question.
  if (legalHere) {
    return foundWithEscort(
      `Nowhere within ${ai.expansion.siteSearchRadius} hexes it can walk to beats the ` +
        `${round1(standing!.appraisal.total)} ground under it. Founds here.`,
    );
  }
  // **The next free site, further off** (bot batch BP10): its own radius holds
  // nothing it can take, so it walks to the nearest site by the seat's towns
  // that no other settler is going to, before it waits.
  const further = marchToFreeSite(state, player, unit, ctx, escorted, others);
  if (further !== null) return setOut(state, player, unit, further, job, inTown, cover, escorted);
  // **Alone in the field with nowhere to walk** (bot batch BP11): every site
  // was struck, or there is none. It goes back to the nearest town of its own
  // and waits there, rather than sleep alone in the field. Not a settler on a
  // march: it keeps walking (a stand-down does not cancel a march), and the
  // danger reading at its own hex still turns it home when a hostile comes
  // near. Sending a marching settler home made it walk out and back on BP11's
  // first long runs, and settlers piled up late.
  if (!inTown && escorted === null && marchEnd(unit) === null) {
    const home = civilianFlight(state, player, unit, 'nowhere it can walk alone in safety and nothing of ours walking with it');
    if (home !== null) return home;
  }
  // A soldier called from further off is on its way (bot batch BP12).
  if (inTown && job !== null && job.kind === 'meet' && job.turns > 0) {
    return waitInTown(
      state,
      player,
      unit,
      `Waits in ${cityAt(state, unit.col, unit.row)?.name ?? 'its town'} for ${unitLabel(job.soldier)}, ` +
        `${job.turns} turns off, to walk with it: nowhere it could go alone.`,
    );
  }
  return standDown(state, unit, 'Nowhere legal to found and nowhere better to walk.');
}

/**
 * `foundingHoldBack` asked of one hex: the founding's own cost lines on both
 * meters (`explainFoundingCost`), so a hill town's discount is counted.
 */
function foundingHoldBackAt(state: GameState, player: Player, ctx: ValueContext, tile: Tile): string | null {
  const lines = explainFoundingCost(state, player.id, tile);
  return foundingHoldBack(state, player, ctx, {
    authority: -foldMeter(foundingCostLines(lines, 'authority')),
    happiness: -foldMeter(foundingCostLines(lines, 'happiness')),
  }, explainSiteOutput(state, ctx, tile));
}

/**
 * **A settler that does not found because it would not pay** (the ruling of
 * 2026-11-25; see `foundingHoldBack`). The game has no order that joins a
 * settler to a town, so it waits: in a town of its own it waits there
 * (`waitInTown`). Alone in the field it goes back to the nearest town of its
 * own (`civilianFlight`), as a settler with nowhere to walk does since bot
 * batch BP11. With a soldier beside it, it stands down where it is. It is asked
 * again each turn (`wakeIdleSettler`), so it founds once the town pays.
 */
function waitToFound(
  state: GameState,
  player: Player,
  unit: Unit,
  why: string,
  inTown: boolean,
  escorted: Unit | null,
): UnitChoice | null {
  const sentence = `Does not found: ${why}.`;
  if (inTown) {
    return waitInTown(
      state,
      player,
      unit,
      `${sentence} Waits in ${cityAt(state, unit.col, unit.row)?.name ?? 'its town'}.`,
    );
  }
  if (escorted === null) {
    const home = civilianFlight(state, player, unit, why);
    if (home !== null) return { ...home, summary: `${sentence} ${home.summary}` };
  }
  return standDown(state, unit, sentence);
}

/**
 * **A settler waits in its town** (bot batch BP11): it sleeps, the one
 * standing order a civilian has, or, when it still holds a march, it is told
 * to stop (`cancelOrder`), because a stand-down does not cancel a march
 * (`reaskTheMarch`).
 */
function waitInTown(state: GameState, player: Player, unit: Unit, why: string): UnitChoice | null {
  if (marchEnd(unit) !== null) {
    return {
      command: { type: 'cancelOrder', playerId: player.id, unitId: unit.id },
      summary: `${why} Stops its march.`,
      candidates: [chosenAt('wait in the town', 0)],
    };
  }
  return standDown(state, unit, why);
}

/**
 * **A new march, read against the road** (bot batch BP11). `march` is a march
 * the settler arm chose; this decides whether the settler sets out on it.
 *
 *   - In one of its own towns, the departure rule decides (`leaveTown`).
 *   - In the field with a soldier walking with it, it sets out.
 *   - In the field alone, it sets out when nothing hostile the seat can see
 *     stands near the road (`roadDanger`), and otherwise goes back to the
 *     nearest town of its own and waits there (`civilianFlight`).
 */
function setOut(
  state: GameState,
  player: Player,
  unit: Unit,
  march: UnitChoice,
  job: EscortJob | null,
  inTown: boolean,
  cover: Unit | null,
  escorted: Unit | null,
): UnitChoice | null {
  if (march.command.type !== 'moveUnit') return march;
  if (inTown) return leaveTown(state, player, unit, march, job);
  const target = march.command.target;
  // **The pair sets out together.** A new march walks the settler now, and its
  // soldier follows it in the same turn with the movement it has left. So the
  // settler goes only when the soldier can reach the hex it will stop on this
  // turn; otherwise it waits a turn, and the two set out with full movement.
  if (cover !== null) {
    const pace = paceOf(state, unit, cover, target);
    if (pace === 'keeps') return march;
    if (pace === 'spent') {
      return standDown(
        state,
        unit,
        `Waits a turn on its hex with ${unitLabel(cover)}, which has too little movement left to keep pace with it.`,
      );
    }
    // The soldier cannot follow it on this road even with full movement (the
    // hex is one it may not stop on, or a rival's ground it may not enter), so
    // waiting changes nothing: the settler goes, and the soldier follows as it
    // can. The march arm chose this site only because no site it asked had a
    // route for both.
    return march;
  }
  // A soldier reaches its hex this turn: the settler waits for it there, so
  // the two set out together on the next turn.
  if (escorted !== null) {
    return standDown(
      state,
      unit,
      `Waits for ${unitLabel(escorted)}, which reaches its hex this turn, to walk with it to (${target.col},${target.row}).`,
    );
  }
  const goal = getTileAt(state.map, target.col, target.row);
  const route = goal === undefined ? null : findPath(state, unit, goal);
  const danger = route === null ? null : roadAhead(state, player, route);
  if (danger === null) return march;
  const home = civilianFlight(
    state,
    player,
    unit,
    `${danger.what} ${danger.distance} hexes from its road to (${target.col},${target.row}) and nothing of ours walking with it`,
  );
  return home ?? march;
}

/**
 * **Can the soldier keep pace with the settler this turn?** (bot batch BP11).
 *
 *   - `keeps`: the soldier can reach, on the movement it has left, the hex the
 *     settler would stop on this turn on its march to `target` (the first rest
 *     of `pathTurnMarks`), or a soldier of ours already stands there, or the
 *     settler would not move this turn at all;
 *   - `spent`: it cannot, and it has spent movement this turn, so the two set
 *     out together on the next turn;
 *   - `cannot`: it cannot even on full movement (the hex is one it may not stop
 *     on, or slower ground for it). Waiting would change nothing, so the
 *     settler goes, and the soldier follows as it can.
 */
function paceOf(
  state: GameState,
  settler: Unit,
  escort: Unit,
  target: { col: number; row: number },
): 'keeps' | 'spent' | 'cannot' {
  const full = unitDef(escort.type).movement;
  const spent = escort.hasAttacked === true || escort.movesLeft < full;
  if (escort.movesLeft <= 0) return 'spent';
  const goal = getTileAt(state.map, target.col, target.row);
  if (!goal) return 'cannot';
  const route = findPath(state, settler, goal);
  if (route === null || route.length === 0) return 'cannot';
  const rest = pathTurnMarks(state, settler, route)[0];
  if (rest === undefined || rest.turn !== 1) return 'keeps';
  const guarded = state.units.some(
    (other) =>
      other.ownerId === settler.ownerId &&
      other.col === rest.col &&
      other.row === rest.row &&
      isCombatant(unitDef(other.type)),
  );
  if (guarded) return 'keeps';
  const stop = getTileAt(state.map, rest.col, rest.row);
  const follow = stop === undefined ? null : findPath(state, escort, stop);
  if (follow !== null && pathTurns(state, escort, follow) <= 1) return 'keeps';
  return spent ? 'spent' : 'cannot';
}

/**
 * **The march to the site this settler is for, kept** (bot batch BP10). The
 * same destination as the standing order, so `reaskTheMarch` sends nothing.
 * Before BP10 a settler asked again on the way chose again from where it then
 * stood, and on BP10's trace a third of the late settlers changed their target
 * three times or more.
 */
function keepMarch(unit: Unit, site: SiteClaim): UnitChoice {
  return {
    command: { type: 'moveUnit', playerId: unit.ownerId, unitId: unit.id, target: { col: site.col, row: site.row } },
    summary:
      `Keeps marching to (${site.col},${site.row}), the site it is for: it is still legal and ` +
      'no other settler of this empire is going there.',
    candidates: [chosenAt(`keep marching to (${site.col},${site.row})`, 0)],
    focus: { col: site.col, row: site.row },
  };
}

/**
 * **The nearest free site beyond the settler's own radius**, as a march, or
 * `null` (bot batch BP10). The sites are the seat's own (`ValueContext.sites`,
 * every legal hex near one of its towns); a site counts when no other settler
 * of the seat is marching within the spacing rule of it, nothing hostile stands
 * near it while the settler walks alone, and a route reaches it. At most
 * `search.pathProbes` routes are asked for, nearest site first.
 */
function marchToFreeSite(
  state: GameState,
  player: Player,
  unit: Unit,
  ctx: ValueContext,
  escorted: Unit | null,
  others: readonly SiteClaim[],
): UnitChoice | null {
  const ai = ctx.ai;
  const here = getTileAt(state.map, unit.col, unit.row);
  if (here === undefined) return null;
  const from = tileHex(here);
  const radius = ai.expansion.siteSearchRadius;
  const ranked = ctx.sites
    .map((site) => ({ tile: site.tile, distance: wrappedDistance(state.map, from, tileHex(site.tile)) }))
    .filter((site) => site.distance > radius)
    .sort(
      (a, b) =>
        a.distance - b.distance ||
        tileIndex(state.map, a.tile.col, a.tile.row) - tileIndex(state.map, b.tile.col, b.tile.row),
    );
  let probes = 0;
  for (const site of ranked) {
    if (probes >= ai.search.pathProbes) break;
    if (!siteIsFree(state, site.tile, others)) continue;
    if (foundingErrorAt(state, player.id, site.tile) !== null) continue;
    if (escorted === null && nearestHostile(state, player, site.tile.col, site.tile.row, ai.war.escortRadius) !== null) {
      continue;
    }
    probes += 1;
    if (findPath(state, unit, site.tile) === null) continue;
    return {
      command: {
        type: 'moveUnit',
        playerId: player.id,
        unitId: unit.id,
        target: { col: site.tile.col, row: site.tile.row },
      },
      summary:
        `Nothing within ${radius} hexes it can take, so it marches ${site.distance} hexes to ` +
        `(${site.tile.col},${site.tile.row}), the nearest site by this empire's towns that no other ` +
        'settler of this empire is going to.',
      candidates: [chosenAt(`march to (${site.tile.col},${site.tile.row})`, 0)],
      focus: { col: site.tile.col, row: site.tile.row },
    };
  }
  return null;
}

/**
 * The best reachable site inside the search radius, as a march order.
 *
 * **An unescorted settler will not walk to a hex something hostile is standing
 * near** (the user's notes, P3). It is a filter on the *destination* rather than
 * a refusal to march at all, and that is the honest reading of the ruling: a
 * settler is almost never killed where it was built, it is killed on the road to
 * the site nobody has taken yet — which is nobody's yet precisely because the
 * wild is camped in it. Struck sites appear in the table with the rules'-style
 * sentence saying what is standing near them, so the choice is readable.
 *
 * A settler with a soldier walking with it takes those sites like any other:
 * since bot batch BP11 that is a soldier on its own hex (`coverOn`), or the one
 * the escort plan walks to its hex this turn (`escortPlan`).
 */
function marchToSite(
  state: GameState,
  player: Player,
  unit: Unit,
  /** The piece walking with it, or `null`. See `coverOn` and `escortPlan`. */
  escorted: Unit | null,
  here: Appraisal | null,
  /**
   * True when the rules would let the piece found where it stands, which makes
   * `here` a **bar** rather than a printed comparison: with `siteScoreMin` gone
   * (batch 4) the only floor a march has left is the ground already under it, and
   * a settler that walked to worse ground than it was standing on would be a
   * settler the old threshold happened to be stopping.
   */
  legalHere: boolean,
  ctx: ValueContext,
  /**
   * The marches of the seat's other settlers (bot batch BP10, `settlerSites.ts`).
   * A hex within the spacing rule of one is a site another settler is for.
   */
  others: readonly SiteClaim[],
  /** The one site to weigh, for a settler that keeps the site it marches to (bot batch BP10). */
  only?: Tile,
): UnitChoice | null {
  const ai = aiFor(player);
  const candidates: { tile: Tile; score: number; distance: number; terms: ValueTerm[] }[] = [];
  const struck: BotCandidate[] = [];
  const spoken: BotCandidate[] = [];
  // **The margin defends the ground under the piece** (principle 1 of the
  // priority spec, and the other half of `siteScoreMin`'s replacement). A
  // settler re-decides every turn against a map that keeps opening, so a bar set
  // at exactly what it is standing on is a bar a newly-lit hex clears by a point
  // — and the piece walks, and walks again, and is killed in the open having
  // founded nothing. `priorities.switchMargin` is the same tenth the beeline
  // defends its plan with: found here unless somewhere in reach is *clearly*
  // better, after the road is priced.
  // **Each site is a whole town there** (`explainSettlement`), the reading that the
  // build arm priced the settler with, so the settler walks to the ground it was
  // raised for unless something better is free. The walk discounts all of it: the
  // town does not exist while the settler is walking.
  // **The margin defends the ground under the piece** (principle 1 of the
  // priority spec, and the other half of `siteScoreMin`'s replacement). A
  // settler re-decides every turn against a map that keeps opening, so a bar set
  // at exactly what it is standing on is a bar a newly-lit hex clears by a point
  // — and the piece walks, and walks again, and is killed in the open having
  // founded nothing. `priorities.switchMargin` is the same tenth the beeline
  // defends its plan with: found here unless somewhere in reach is *clearly*
  // better, after the road is priced.
  // **The ground under the piece, as a fold** — the same term list the row below
  // prints, folded once and read twice. Computing the bar from `here.total`
  // beside the row's own fold was the parallel arithmetic the audit caught one
  // candidate over (2026-09-05): a sum regrouped is a different number, and this
  // bot's rule is that a score IS the fold of its terms.
  const hereTerms: ValueTerm[] = [...(here?.terms ?? [])];
  const hereScore = foldTerms(hereTerms);
  const bar = legalHere ? hereScore * ctx.ai.priorities.switchMargin : -Infinity;
  const stride = Math.max(1, unitDef(unit.type).movement);
  // With no town yet, a turn of walking holds back the whole empire and not one
  // town, so it counts for more.
  const haste = citiesOf(state, player.id).length === 0 ? Math.max(1, ai.expansion.firstTownHaste) : 1;
  const from = tileHex(getTileAt(state.map, unit.col, unit.row) ?? state.map.tiles[0]!);
  for (const tile of only === undefined ? mapRange(state.map, from, ai.expansion.siteSearchRadius) : [only]) {
    if (tile.col === unit.col && tile.row === unit.row) continue;
    if (foundingErrorAt(state, player.id, tile) !== null) continue;
    // **Not a site another settler of the seat is marching to** (bot batch BP10).
    if (!siteIsFree(state, tile, others)) {
      if (spoken.length < ai.search.pathProbes) {
        spoken.push(refused(`(${tile.col},${tile.row})`, 'another settler of this empire is marching to a site beside it'));
      }
      continue;
    }
    const town = explainSettlement(state, player, ctx, tile);
    const distance = wrappedDistance(state.map, from, tileHex(tile));
    // **The road is part of the price** (batch 4, in `siteScoreMin`'s place). A
    // site three turns' walk away has to be *worth* the three turns: the same
    // `delayDiscount` every other promise in this bot is discounted by, in the
    // settle table's own units, against the undiscounted ground already under
    // the piece. Without it the deleted floor left a settler walking to the best
    // hex in eight rings for a point of ground, which is how a capital came to be
    // founded on turn six instead of turn one.
    const walk = delayTerm(
      Math.ceil(distance / stride) * haste,
      ctx,
      haste === 1
        ? 'the settler has still to walk there'
        : `the settler has still to walk there, and with no town yet each turn counts as ${haste}`,
    );
    const scored: ValueTerm[] = [...town.terms, walk];
    // **The score is the fold**, never a second computation beside it
    // (`decision.ts`' first rule). `(townWorth + appraisal.total) × walk` is the
    // same sum regrouped, which is a different floating-point number — the drift
    // the slow tier's fold audit caught on 2026-09-05.
    const score = foldTerms(scored);
    if (score <= bar) continue;
    if (escorted === null) {
      const danger = nearestHostile(state, player, tile.col, tile.row, ai.war.escortRadius);
      if (danger !== null) {
        struck.push(
          refused(
            `(${tile.col},${tile.row}), scoring ${round1(score)}`,
            `${danger.what} stands ${danger.distance} hexes from it and nothing of ours is walking with this settler`,
          ),
        );
        continue;
      }
    }
    candidates.push({ tile, score, distance, terms: scored });
  }
  // Best first, nearest on a tie, then map order — all three are facts about the
  // board rather than about the order a loop happened to visit hexes in.
  candidates.sort((a, b) => b.score - a.score || a.distance - b.distance);
  const probes = candidates.slice(0, ai.search.pathProbes);
  const rows: BotCandidate[] = [
    {
      label: `stay and found here (${unit.col},${unit.row})`,
      score: hereScore,
      chosen: false,
      terms: hereTerms,
    },
    // The sites the escort rule struck out, at most a handful of them so a
    // reader sees the rule bite without reading a hundred rows of it.
    ...struck.slice(0, ai.search.pathProbes),
    // And a handful of the sites another settler of the seat is for.
    ...spoken,
  ];
  // **A site its escort can walk to as well** (bot batch BP11): a settler with a
  // soldier walking with it takes the best site both have a route to. Only when
  // no site asked has one does it take the best it can reach alone, and
  // `setOut` then reads the road.
  let alone: (typeof probes)[number] | null = null;
  const march = (candidate: (typeof probes)[number]): UnitChoice => {
    const label = `(${candidate.tile.col},${candidate.tile.row}), ${candidate.distance} hexes off`;
    rows.push({ label, score: candidate.score, chosen: true, terms: candidate.terms });
    return {
      command: {
        type: 'moveUnit',
        playerId: player.id,
        unitId: unit.id,
        target: { col: candidate.tile.col, row: candidate.tile.row },
      },
      summary:
        `Marches ${candidate.distance} hexes to (${candidate.tile.col},${candidate.tile.row}), which scores ` +
        `${round1(candidate.score)} against ${round1(hereScore)} where it stands. ` +
        `${candidates.length} legal sites in range; the ${ai.search.pathProbes} best were asked for a route.`,
      candidates: rows,
      focus: { col: candidate.tile.col, row: candidate.tile.row },
    };
  };
  for (const candidate of probes) {
    const label = `(${candidate.tile.col},${candidate.tile.row}), ${candidate.distance} hexes off`;
    const route = findPath(state, unit, candidate.tile);
    if (route === null) {
      rows.push(refused(label, 'no route to it'));
      continue;
    }
    // **And not down a road something hostile stands beside** (bot batch BP11),
    // for a settler walking alone: the next stretch of the road, read off what
    // this seat can see (`roadAhead`).
    if (escorted === null) {
      const risk = roadAhead(state, player, route);
      if (risk !== null) {
        rows.push(
          refused(label, `${risk.what} stands ${risk.distance} hexes from its road and nothing of ours is walking with this settler`),
        );
        continue;
      }
    }
    if (escorted !== null && findPath(state, escorted, candidate.tile) === null) {
      rows.push(refused(label, `${unitLabel(escorted)}, walking with it, has no route there`));
      alone ??= candidate;
      continue;
    }
    return march(candidate);
  }
  if (alone !== null) return march(alone);
  return null;
}

/**
 * **What a settler that stands or walks compares**: a town on this hex.
 *
 * The first town is the exception. While a seat has no town, each turn of walking
 * holds back its whole empire and not one town's fields, and `explainTownAt` does
 * not price that. So the first settler ranks the ground by the settle table, whose
 * small differences keep it from walking far for a better hex. With the town
 * reading, seats founded their capital two turns later on average, and one founded
 * on turn 17 (2026-12-28).
 */
function explainSettlement(state: GameState, player: Player, ctx: ValueContext, tile: Tile): Appraisal {
  if (citiesOf(state, player.id).length > 0) {
    return explainTownAt(state, player, ctx, 0, explainSiteOutput(state, ctx, tile));
  }
  return appraise([
    nest('a town, before the ground it would stand on', explainNextTown(state, player, ctx)),
    ...explainSiteValue(state, ctx.realm, ctx, tile).terms,
  ]);
}

/**
 * **The nearest thing that would kill a civilian standing here**, or `null`.
 *
 * "Hostile" is the wild *or* an empire this seat is actually at war with
 * (`atWar`, the simulation's own reading): since P1 a rival's column standing in
 * its own fields at peace can do nothing to a settler at all, and treating one
 * as a threat would be a bot that never expanded toward a neighbour.
 *
 * It answers about a **hex** rather than about a piece, because the settler asks
 * it twice: once about where it is standing, and once about each site it is
 * thinking of walking to. The second is the one that matters — a settler is
 * almost never killed where it was built.
 */
function nearestHostile(
  state: GameState,
  player: Player,
  col: number,
  row: number,
  within: number,
): { what: string; distance: number } | null {
  const here = getTileAt(state.map, col, row);
  if (!here) return null;
  const from = tileHex(here);
  let nearest: { what: string; distance: number } | null = null;
  for (const other of state.units) {
    if (other.ownerId === player.id) continue;
    if (!isCombatant(unitDef(other.type))) continue;
    if (!atWar(state, player.id, other.ownerId)) continue;
    const tile = getTileAt(state.map, other.col, other.row);
    if (!tile) continue;
    const distance = wrappedDistance(state.map, from, tileHex(tile));
    if (distance > within) continue;
    if (nearest !== null && distance >= nearest.distance) continue;
    nearest = {
      what:
        isBarbarian(state, other.ownerId) ? 'a raider' : `a ${seatPeople(state, other.ownerId)} column`,
      distance,
    };
  }
  return nearest;
}

/**
 * **Cover**: the soldier of ours standing on this civilian's own hex, out in
 * the field, or `null` (bot batch BP11; before it, `escortWithin`).
 *
 * It is the wild's own rule read from our side. A raider takes a civilian that
 * has no soldier on its hex (`isUnguarded`, `barbarians.ts`), and a blow on a
 * hex that holds both hits the soldier first, so a soldier on the hex is cover
 * and a soldier one hex away is not. Until BP11 the bot counted any soldier of
 * ours within `war.escortRadius` (4) hexes, outside a town, as cover. At turns
 * 100 to 130 on BP10's three seeds, 35 of the 38 settlers the wild took stood
 * alone with a raider one or two hexes off when their seat ended its turn, and
 * they had marched on.
 *
 * A soldier in one of this empire's towns does not count: a civilian there is
 * in its own town, which the wild never takes, and the soldier is the town's
 * garrison. A hex at sea holds one piece that is not a ship
 * (`hasEscortRoom`), so an embarked civilian has no cover of this kind.
 */
function coverOn(state: GameState, player: Player, unit: Unit): Unit | null {
  if (inOwnTown(state, player, unit.col, unit.row)) return null;
  for (const other of state.units) {
    if (other.id === unit.id || other.ownerId !== player.id) continue;
    if (other.col !== unit.col || other.row !== unit.row) continue;
    if (!isCombatant(unitDef(other.type))) continue;
    return other;
  }
  return null;
}

/**
 * **The cover a civilian's danger reading counts** (bot batch BP11): for a
 * settler, a soldier on its own hex (`coverOn`); for any other civilian, the
 * reading the bot had before BP11, a soldier of ours within `war.escortRadius`
 * hexes that is not standing in one of this empire's towns. See
 * `civilianDanger` for why the worker keeps it.
 */
function civilianCover(state: GameState, player: Player, unit: Unit): Unit | null {
  if (unitDef(unit.type).foundsCity === true) return coverOn(state, player, unit);
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  const from = tileHex(here);
  const within = Math.max(0, aiFor(player).war.escortRadius);
  for (const other of state.units) {
    if (other.ownerId !== player.id) continue;
    if (!isCombatant(unitDef(other.type))) continue;
    const tile = getTileAt(state.map, other.col, other.row);
    if (!tile) continue;
    if (wrappedDistance(state.map, from, tileHex(tile)) > within) continue;
    if (inOwnTown(state, player, other.col, other.row)) continue;
    return other;
  }
  return null;
}

/** True when this hex is the centre of one of this empire's towns. */
function inOwnTown(state: GameState, player: Player, col: number, row: number): boolean {
  return cityAt(state, col, row)?.ownerId === player.id;
}

/** The movement of the row that founds towns, read off the marker. A settler's stride. */
function settlerStride(): number {
  for (const id of UNIT_TYPE_IDS) {
    const def = unitDef(id);
    if (def.foundsCity === true) return Math.max(1, def.movement);
  }
  return 1;
}

/**
 * **The nearest hostile this seat can see within `within` hexes of a road**, or
 * `null` (bot batch BP11). The road is a list of hexes, a route from
 * `findPath` or the rest of a stored march, and its last hex is the site.
 *
 * BP10 found that a settler on a far march asked only whether something
 * hostile stood near its site; 15 of the 38 settlers the wild took were on
 * such a march. This asks of every hex of the road. It reads only what the
 * seat can see (`isVisibleTo`), and it counts the wild and any empire this
 * seat is at war with, as `nearestHostile` does.
 */
function roadDanger(
  state: GameState,
  player: Player,
  road: readonly { col: number; row: number }[],
  within: number,
): { what: string; distance: number } | null {
  if (road.length === 0) return null;
  const hostiles: { hex: ReturnType<typeof tileHex>; what: string }[] = [];
  for (const other of state.units) {
    if (other.ownerId === player.id) continue;
    if (!isCombatant(unitDef(other.type))) continue;
    if (!atWar(state, player.id, other.ownerId)) continue;
    if (!isVisibleTo(state, player.id, other.col, other.row)) continue;
    const tile = getTileAt(state.map, other.col, other.row);
    if (!tile) continue;
    hostiles.push({
      hex: tileHex(tile),
      what: isBarbarian(state, other.ownerId) ? 'a raider' : `a ${seatPeople(state, other.ownerId)} column`,
    });
  }
  if (hostiles.length === 0) return null;
  let nearest: { what: string; distance: number } | null = null;
  for (const cell of road) {
    const tile = getTileAt(state.map, cell.col, cell.row);
    if (!tile) continue;
    const hex = tileHex(tile);
    for (const hostile of hostiles) {
      const distance = wrappedDistance(state.map, hex, hostile.hex);
      if (distance > within) continue;
      if (nearest !== null && distance >= nearest.distance) continue;
      nearest = { what: hostile.what, distance };
    }
  }
  return nearest;
}

/**
 * **The danger on the next stretch of a settler's road** (bot batch BP11):
 * `roadDanger` over the hexes it walks in its next turn (as many hexes as a
 * settler has movement), within `expansion.roadDangerRadius`. The settler is asked again
 * every turn on the way (`reaskTheMarch`), so the stretch after that is read
 * when it is near, and a raider far down the road will have moved by then.
 * Reading the whole road at once kept settlers in their towns: on BP11's first
 * runs, early expansion fell on two seeds of three.
 */
function roadAhead(
  state: GameState,
  player: Player,
  road: readonly { col: number; row: number }[],
): { what: string; distance: number } | null {
  return roadDanger(state, player, road.slice(0, settlerStride()), aiFor(player).expansion.roadDangerRadius);
}

// --- the escort (bot batch BP11) ----------------------------------------------

/**
 * **One settler's escort**, as the plan reads it (bot batch BP11).
 *
 *   - `hold`: the soldier stands on the settler's hex in the field, and stays
 *     with it until it moves or founds;
 *   - `chase`: the settler stands alone in the field, and the soldier walks to
 *     its hex;
 *   - `meet`: the settler waits in one of the seat's towns, and the soldier
 *     walks to, or waits on, a hex beside that town. The settler steps out onto
 *     that hex, and the two walk on together.
 */
interface EscortJob {
  kind: 'hold' | 'chase' | 'meet';
  settler: Unit;
  soldier: Unit;
  /** The hex the soldier stands on or walks to. */
  at: { col: number; row: number };
  /**
   * Turns the soldier needs to get there, counted as `pathTurns` counts them:
   * 1 is "this turn". 0 when it already stands there.
   */
  turns: number;
}

/** Every escort job of one seat, by settler and by soldier. */
export interface EscortPlan {
  jobs: EscortJob[];
  bySettler: Map<number, EscortJob>;
  bySoldier: Map<number, EscortJob>;
  /**
   * The route memo the plan was read with (bot batch BP13, `routeMemo.ts`), so
   * the arms that act on a job ask their route through the same memo. `null`
   * for the empty plan of a seat with no settler.
   */
  routes: RouteMemo | null;
}

/**
 * **Can this soldier be spared to walk with a settler?** (bot batch BP11).
 *
 * A field soldier of the seat (not a scout, not a ship), on land, as fast as a
 * settler so it can keep pace, healthy enough that the rest arm would not keep
 * it (`military.healBelowHealth`; not asked for a chase, because a hurt soldier
 * on a settler's hex is still cover), not holding a town that needs it
 * (`isRedundant`), and not standing at a camp's door, where it is part of the
 * hunt's force (batch BP8).
 *
 * `look` is the same readings taken once for a whole sweep of the seat's
 * pieces (bot batch BP13, `sweepLook`). The answer is the same with it or
 * without it.
 */
function freeEscort(
  state: GameState,
  player: Player,
  ai: AiConfig,
  unit: Unit,
  stride: number,
  /** False for a chase: a hurt soldier beside a settler is still cover. */
  healthy = true,
  look?: SweepLook,
): boolean {
  if (unit.ownerId !== player.id) return false;
  const def = unitDef(unit.type);
  if (!isFieldSoldier(def)) return false;
  if (def.movement < stride) return false;
  const tile = getTileAt(state.map, unit.col, unit.row);
  if (!tile || isWaterTerrain(tile.terrain)) return false;
  if (healthy) {
    const maxHp = unitMaxHp(unit, unitHealthBonus(state, unit.ownerId));
    if (maxHp > 0 && unit.hp / maxHp < ai.military.healBelowHealth) return false;
  }
  if (look === undefined) {
    if (!isRedundant(state, player, unit)) return false;
    const from = tileHex(tile);
    for (const camp of state.camps) {
      const there = getTileAt(state.map, camp.col, camp.row);
      if (there !== undefined && wrappedDistance(state.map, from, tileHex(there)) <= 1) return false;
    }
    return true;
  }
  const at = tileIndex(state.map, tile.col, tile.row);
  const town = look.towns.get(at);
  if (town !== undefined) {
    // `redundantIn`, with the sweep's garrison counts and threat readings.
    if ((look.garrisons.get(at) ?? 0) - 1 < garrisonOwed(aiFor(player), town)) return false;
    if (look.threatened(town)) return false;
  }
  return !look.doors.has(at);
}

/**
 * **Four readings a sweep of the seat's pieces shares** (bot batch BP13): the
 * seat's towns by tile index, the tile indices at a camp's door (the camp and
 * the six hexes round it), the field soldiers standing in each town
 * (`garrisonAt`), and, filled as it is asked, whether each town is threatened
 * (`cityIsThreatened`). Taken once for a sweep in place of a walk of every
 * town, every camp and every piece for each piece; `freeEscort` answers the
 * same with it as without it.
 */
interface SweepLook {
  towns: Map<number, City>;
  doors: Set<number>;
  /** `garrisonAt` for each of the seat's town hexes, by tile index, in one walk of the pieces. */
  garrisons: Map<number, number>;
  /** `cityIsThreatened`, remembered for each town asked. */
  threatened: (city: City) => boolean;
}

/**
 * **What the escort plan keeps between two of its reads in one context** (bot
 * batch BP13), each reading with the inputs it was taken at:
 *
 *   - the settlers' claims (`siteClaims`), which read the seat's settlers
 *     (where each stands, its march's end, whether it sleeps) and the board
 *     the route memo's epoch stands for (every hex's owner, every town);
 *   - whether each town is threatened (`cityIsThreatened`), which reads the
 *     pieces of the other seats (the seat's own count for nothing in
 *     `threatWeights`), so the epoch, and the threat weights.
 */
interface EscortKeep {
  claimsKey: number[];
  claims: SiteClaim[] | null;
  threatKey: string;
  threats: Map<number, boolean>;
}

function escortKeep(): EscortKeep {
  return { claimsKey: [], claims: null, threatKey: '', threats: new Map() };
}

function sweepLook(state: GameState, player: Player, keep?: EscortKeep, epoch?: number): SweepLook {
  const towns = new Map<number, City>();
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    // `isRedundant` reads the first of the seat's towns on a hex; there is one.
    const at = tileIndex(state.map, city.col, city.row);
    if (!towns.has(at)) towns.set(at, city);
  }
  const doors = new Set<number>();
  for (const camp of state.camps) {
    const there = getTileAt(state.map, camp.col, camp.row);
    if (there === undefined) continue;
    for (const tile of mapRange(state.map, tileHex(there), 1)) doors.add(tileIndex(state.map, tile.col, tile.row));
  }
  const garrisons = new Map<number, number>();
  for (const unit of state.units) {
    if (unit.ownerId !== player.id || !isFieldSoldier(unitDef(unit.type))) continue;
    const at = tileIndex(state.map, unit.col, unit.row);
    if (towns.has(at)) garrisons.set(at, (garrisons.get(at) ?? 0) + 1);
  }
  // The kept threat readings answer while the epoch and the weights stand.
  let threats = new Map<number, boolean>();
  let checked = false;
  const threatened = (city: City): boolean => {
    if (!checked) {
      checked = true;
      if (keep !== undefined && epoch !== undefined) {
        const key = `${epoch}|${threatWeights(state, player).join(',')}`;
        if (keep.threatKey !== key) {
          keep.threatKey = key;
          keep.threats = new Map();
        }
        threats = keep.threats;
      }
    }
    let held = threats.get(city.id);
    if (held === undefined) {
      held = cityIsThreatened(state, player, city);
      threats.set(city.id, held);
    }
    return held;
  };
  return { towns, doors, garrisons, threatened };
}

/**
 * **The hexes beside a town where a settler leaving it meets its escort**,
 * nearest to the settler's site first, then in map order: land the settler
 * could stand on, not a town.
 */
function meetingHexes(
  state: GameState,
  settler: Unit,
  toward: Tile,
  /** The settler's movement profile, when the caller has it (bot batch BP13); `canStopOn` builds it otherwise. */
  mover?: MoveProfile,
): Tile[] {
  const centre = getTileAt(state.map, settler.col, settler.row);
  if (!centre) return [];
  const goal = tileHex(toward);
  // Only a hex nearer the site than the town itself, so the pair does not set
  // out by walking back through the town.
  const fromTown = wrappedDistance(state.map, tileHex(centre), goal);
  return mapRange(state.map, tileHex(centre), 1)
    .filter(
      (tile) =>
        (tile.col !== centre.col || tile.row !== centre.row) &&
        wrappedDistance(state.map, tileHex(tile), goal) < fromTown &&
        !isWaterTerrain(tile.terrain) &&
        cityAt(state, tile.col, tile.row) === undefined &&
        canStopOn(state, settler, tile, mover),
    )
    .sort(
      (a, b) =>
        wrappedDistance(state.map, tileHex(a), goal) - wrappedDistance(state.map, tileHex(b), goal) ||
        tileIndex(state.map, a.col, a.row) - tileIndex(state.map, b.col, b.row),
    );
}

/**
 * **The seat's escort plan**: which soldier walks with which settler (bot batch
 * BP11; the user, 2026-11-15: *"the ai should try to escort its settler with
 * military units"*).
 *
 * Read off the board, nothing stored. The settlers are taken in unit order and
 * each takes at most one soldier, so a soldier is in at most one job:
 *
 *   1. **hold**: a settler in the field with a soldier of ours on its hex keeps
 *      that soldier;
 *   2. **chase**: a settler in the field with no soldier on its hex takes the
 *      nearest free soldier (`freeEscort`) that can reach its hex this turn,
 *      or, when the settler is not marching, within
 *      `expansion.escortWaitTurns` turns;
 *   3. **meet**: a settler in one of the seat's towns, with a site to go to
 *      (`siteClaims`), takes a free soldier on a hex beside the town
 *      (`meetingHexes`), else one already marching to such a hex, else the
 *      nearest free soldier with a route to one within
 *      `expansion.escortWaitTurns` turns, or `expansion.escortCallTurns` turns
 *      for a settler already asleep in the town (bot batch BP12). At most
 *      `search.pathProbes` routes are asked for a settler.
 *
 * Before bot batch BP12 a chase or a meet needed every town of the seat held
 * first (`townsAreHeld`). Now each town short of its garrison keeps its nearest
 * free soldiers (`garrisonReserve`), which are the ones the soldier arm sends
 * to fill it, and the rest may walk with a settler.
 *
 * Since bot batch BP13 every route search here goes through `routes`, the
 * context's route memo (`routeMemo.ts`), which gives back a kept answer only
 * while nothing the search reads has moved, and the claims and the threat to
 * each town are kept while their own inputs stand (`keep`). The plan is the
 * same (the digest pins held with this alone); the measured cost is in the
 * plan file's section "BP13".
 */
function readEscortPlan(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  routes: RouteMemo | null = null,
  keep: EscortKeep | null = null,
): EscortPlan {
  const ai = ctx.ai;
  const plan: EscortPlan = { jobs: [], bySettler: new Map(), bySoldier: new Map(), routes };
  const add = (job: EscortJob): void => {
    plan.jobs.push(job);
    plan.bySettler.set(job.settler.id, job);
    plan.bySoldier.set(job.soldier.id, job);
  };
  const lone: Unit[] = [];
  const waiting: Unit[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== player.id || unitDef(unit.type).foundsCity !== true) continue;
    const here = getTileAt(state.map, unit.col, unit.row);
    if (!here) continue;
    if (inOwnTown(state, player, unit.col, unit.row)) {
      waiting.push(unit);
      continue;
    }
    const cover = coverOn(state, player, unit);
    if (cover !== null) {
      if (!plan.bySoldier.has(cover.id)) add({ kind: 'hold', settler: unit, soldier: cover, at: { col: unit.col, row: unit.row }, turns: 0 });
      continue;
    }
    // A hex at sea holds one piece that is not a ship, so nothing can stand
    // with an embarked settler.
    if (isWaterTerrain(here.terrain)) continue;
    lone.push(unit);
  }
  if (lone.length === 0 && waiting.length === 0) return plan;
  const stride = settlerStride();
  const wait = Math.max(0, ai.expansion.escortWaitTurns);
  // **A settler already asleep in its town calls from further** (bot batch
  // BP12). It sleeps there because its own arm found no site it could take
  // alone, or no safe road, or because its escort is on the way. Before BP12 it
  // took only a soldier within `expansion.escortWaitTurns` turns, so a settler
  // whose every site had a hostile near it slept for as long as no soldier
  // happened to stand that near, while the seat held a dozen soldiers it could
  // spare further off. A settler just raised still waits only the short time,
  // and leaves alone when its road is safe.
  const call = Math.max(wait, ai.expansion.escortCallTurns);
  const probes = Math.max(1, ai.search.pathProbes);
  const free: Unit[] = [];
  const hurt = new Set<number>();
  const epoch = routes === null ? undefined : boardEpoch(routes, state);
  const look = sweepLook(state, player, keep ?? undefined, epoch);
  for (const unit of state.units) {
    if (unit.ownerId !== player.id || plan.bySoldier.has(unit.id)) continue;
    // One reading a soldier (bot batch BP12's profile): free at any health, and
    // hurt when the healthy reading would refuse it.
    if (!freeEscort(state, player, ai, unit, stride, false, look)) continue;
    free.push(unit);
    const maxHp = unitMaxHp(unit, unitHealthBonus(state, unit.ownerId));
    if (maxHp > 0 && unit.hp / maxHp < ai.military.healBelowHealth) hurt.add(unit.id);
  }
  // **A town short of its garrison keeps its nearest soldiers** (bot batch
  // BP12). Before BP12 one such town anywhere in the empire stopped every
  // escort (`townsAreHeld`), which kept the soldier arm's order (an empty town
  // is filled before a soldier walks anywhere else). On BP12's trace a town
  // was short in a fifth of the seats' turns, and 437 of the 1,065
  // settler-turns spent asleep in a town with nowhere to go fell in those
  // turns. The soldiers the garrison arm would send are the ones nearest the
  // town (`undefendedCity`), so those are held back for it, as many as it is
  // short, and the rest may walk with a settler.
  for (const soldier of garrisonReserve(state, player, ai, free)) {
    free.splice(free.indexOf(soldier), 1);
  }
  if (free.length === 0) return plan;
  /** The free soldiers not yet in a job, nearest to `from` first, then by id. */
  const nearest = (from: Tile, reach: number, chase: boolean): { unit: Unit; distance: number }[] =>
    free
      .filter((unit) => !plan.bySoldier.has(unit.id) && (chase || !hurt.has(unit.id)))
      .map((unit) => ({
        unit,
        distance: wrappedDistance(state.map, tileHex(from), tileHex(getTileAt(state.map, unit.col, unit.row)!)),
      }))
      .filter((entry) => entry.distance <= reach)
      .sort((a, b) => a.distance - b.distance || a.unit.id - b.unit.id);

  for (const settler of lone) {
    const here = getTileAt(state.map, settler.col, settler.row)!;
    const marching = marchEnd(settler) !== null;
    // A marching settler walks on at the end of the turn, so only a soldier
    // that reaches it this turn keeps up; one that stands still can be waited
    // for.
    const turnsAllowed = marching ? 1 : Math.max(1, wait);
    for (const { unit } of nearest(here, turnsAllowed * stride * ROAD_REACH, true).slice(0, probes)) {
      // A soldier with no movement left reaches nothing this turn (`pathTurns`
      // starts a new turn before its first step), so it is not asked for a
      // route it could not walk in time (bot batch BP12's profile).
      if (turnsAllowed === 1 && unit.movesLeft <= 0) continue;
      const route = memoPath(routes, state, unit, here);
      if (route === null) continue;
      const turns = memoTurns(routes, state, unit, route);
      if (turns > turnsAllowed) continue;
      add({ kind: 'chase', settler, soldier: unit, at: { col: here.col, row: here.row }, turns });
      break;
    }
  }

  if (waiting.length === 0) return plan;
  const radius = ai.expansion.siteSearchRadius;
  // The plan reads a settler's own claim only, so the claims of towns' queues,
  // which come after every settler's and change none of them, are not read
  // (bot batch BP13).
  const claims = keptClaims(state, player, ctx, radius, keep, epoch);
  for (const settler of waiting) {
    const reach = settler.sleeping === true ? call : wait;
    const claim = claims.find((row) => row.unitId === settler.id) ?? null;
    if (claim === null) continue;
    const site = getTileAt(state.map, claim.col, claim.row);
    if (!site) continue;
    const meets = meetingHexes(state, settler, site, moverOf(routes, state, settler));
    if (meets.length === 0) continue;
    const onMeet = (col: number, row: number): boolean => meets.some((tile) => tile.col === col && tile.row === row);
    // A free soldier already beside the town, on the meeting hex nearest the site.
    let job: EscortJob | null = null;
    for (const tile of meets) {
      const standing = free.find(
        (unit) => !plan.bySoldier.has(unit.id) && !hurt.has(unit.id) && unit.col === tile.col && unit.row === tile.row,
      );
      if (standing !== undefined) {
        job = { kind: 'meet', settler, soldier: standing, at: { col: tile.col, row: tile.row }, turns: 0 };
        break;
      }
    }
    // One already marching to such a hex keeps its walk.
    if (job === null && reach > 0) {
      for (const unit of free) {
        if (plan.bySoldier.has(unit.id) || hurt.has(unit.id)) continue;
        const end = marchEnd(unit);
        if (end === null || !onMeet(end.col, end.row)) continue;
        const turns = memoTurns(routes, state, unit, unit.path ?? []);
        if (turns > reach) continue;
        job = { kind: 'meet', settler, soldier: unit, at: { col: end.col, row: end.row }, turns };
        break;
      }
    }
    // Else the nearest with a route to one, within the wait.
    if (job === null && reach > 0) {
      const centre = getTileAt(state.map, settler.col, settler.row)!;
      for (const { unit } of nearest(centre, reach * stride * ROAD_REACH + 1, false).slice(0, probes)) {
        const mover = moverOf(routes, state, unit);
        const goals = meets.filter((tile) => canStopOn(state, unit, tile, mover));
        if (goals.length === 0) continue;
        const route = memoPathToFirst(routes, state, unit, goals);
        if (route === null || route.length === 0) continue;
        const turns = memoTurns(routes, state, unit, route);
        if (turns > reach) continue;
        const end = route[route.length - 1]!;
        job = { kind: 'meet', settler, soldier: unit, at: { col: end.col, row: end.row }, turns };
        break;
      }
    }
    if (job === null) continue;
    // A claim the settler has no route to is not a walk anybody is waiting for.
    // Asked last, only of a settler a soldier could come for, because the route
    // is the dearest question here (bot batch BP12's profile); the answer is the
    // same as asking it first.
    if (claim.by !== 'march' && memoPath(routes, state, settler, site) === null) continue;
    add(job);
  }
  return plan;
}

/**
 * **The settlers' claims for the plan** (`siteClaims`, without the queues), or
 * the kept ones when the settlers and the board's epoch stand where they did
 * (bot batch BP13, `EscortKeep`).
 */
function keptClaims(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  radius: number,
  keep: EscortKeep | null,
  epoch: number | undefined,
): SiteClaim[] {
  if (keep === null || epoch === undefined) return siteClaims(state, player.id, ctx.sites, radius, false);
  const key: number[] = [epoch];
  for (const unit of state.units) {
    if (unit.ownerId !== player.id || unitDef(unit.type).foundsCity !== true) continue;
    const end = marchEnd(unit);
    key.push(unit.id, unit.col, unit.row, end?.col ?? -1, end?.row ?? -1, unit.sleeping === true ? 1 : 0);
  }
  if (keep.claims !== null && sameNumbers(key, keep.claimsKey)) return keep.claims;
  keep.claims = siteClaims(state, player.id, ctx.sites, radius, false);
  keep.claimsKey = key;
  return keep.claims;
}

/**
 * **The soldiers held back for the seat's towns that are short of their
 * garrison** (bot batch BP12), out of `free`. For each such town, towns in
 * unrest first as `undefendedCity` orders them, its nearest soldiers by hexes
 * (then by id), as many as it is short (`garrisonOwed`). A soldier is held back
 * for one town at most. An empty list when every town is held.
 */
function garrisonReserve(state: GameState, player: Player, ai: AiConfig, free: readonly Unit[]): Unit[] {
  // The common case, read once for the revision (`townsAreHeld`).
  if (townsAreHeld(state, player)) return [];
  const short: { city: City; owed: number }[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    const owed = garrisonOwed(ai, city) - garrisonAt(state, player.id, city);
    if (owed > 0) short.push({ city, owed });
  }
  if (short.length === 0) return [];
  short.sort((a, b) => Number(b.city.unrest !== undefined) - Number(a.city.unrest !== undefined));
  const held: Unit[] = [];
  const taken = new Set<number>();
  for (const { city, owed } of short) {
    const centre = getTileAt(state.map, city.col, city.row);
    if (!centre) continue;
    const ranked = free
      .filter((unit) => !taken.has(unit.id))
      .map((unit) => ({
        unit,
        distance: wrappedDistance(state.map, tileHex(centre), tileHex(getTileAt(state.map, unit.col, unit.row)!)),
      }))
      .sort((a, b) => a.distance - b.distance || a.unit.id - b.unit.id);
    for (const { unit } of ranked.slice(0, owed)) {
      taken.add(unit.id);
      held.push(unit);
    }
  }
  return held;
}

/**
 * How many hexes a turn's movement can cover at most, as a multiple of the
 * movement points: a road step costs a third of a point by default
 * (`MoveProfile.roadStep`). Only a pre-filter on which soldiers are asked for
 * a route; the route's own turns decide.
 */
const ROAD_REACH = 3;

/** The seat's escort plan, read once for each revision of the board in a sitting. */
function escortPlan(state: GameState, player: Player, sitting?: BotSitting): EscortPlan {
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  if (own !== null && own.escorts !== null && own.escorts.revision === state.revision) return own.escorts.plan;
  const plan = hasSettler(state, player)
    ? contextEscortPlan(state, player, seatContext(state, player, sitting))
    : { jobs: [], bySettler: new Map<number, EscortJob>(), bySoldier: new Map<number, EscortJob>(), routes: null };
  if (own !== null) own.escorts = { revision: state.revision, plan };
  return plan;
}

/**
 * **The seat's escort plan as plain rows**, for a reader outside the arms (bot
 * batch BP11): the tests and the measurement read it.
 */
export function escortJobs(
  state: GameState,
  playerId: number,
  sitting?: BotSitting,
): { kind: EscortJob['kind']; settlerId: number; soldierId: number; at: { col: number; row: number }; turns: number }[] {
  const player = playerById(state, playerId);
  if (!player) return [];
  return escortPlan(state, player, sitting).jobs.map((job) => ({
    kind: job.kind,
    settlerId: job.settler.id,
    soldierId: job.soldier.id,
    at: { ...job.at },
    turns: job.turns,
  }));
}

/**
 * **What a settler would do now, and why**, as plain fields (bot batch BP12).
 * It is for a reader outside the arms: the measurement reads it at the end of
 * each seat's turn. It asks the settler's own arm (`settlerCommand`) and the
 * escort plan, and sends nothing. A sleeping settler that its arm would keep
 * asleep gets no command in the log, so the log alone cannot say why it waits.
 * The arm is asked about the settler as if it were awake, which is the question
 * `wakeIdleSettler` asks once a turn: a sleeping piece cannot be told to sleep
 * again, so the arm would answer `null` and drop its reason.
 */
export function settlerReading(
  state: GameState,
  playerId: number,
  unitId: number,
  sitting?: BotSitting,
): {
  command: string | null;
  target: { col: number; row: number } | null;
  summary: string;
  job: { kind: EscortJob['kind']; soldierId: number; turns: number } | null;
  coverId: number | null;
} | null {
  const player = playerById(state, playerId);
  const unit = state.units.find((row) => row.id === unitId);
  if (!player || !unit || unit.ownerId !== playerId) return null;
  const { sleeping: _asleep, ...awake } = unit;
  const choice = settlerCommand(state, player, awake as Unit, sitting);
  const job = escortPlan(state, player, sitting).bySettler.get(unit.id) ?? null;
  const command = choice?.command ?? null;
  return {
    command: command?.type ?? null,
    target: command !== null && command.type === 'moveUnit' ? { ...command.target } : null,
    summary: choice?.summary ?? '',
    job: job === null ? null : { kind: job.kind, soldierId: job.soldier.id, turns: job.turns },
    coverId: coverOn(state, player, unit)?.id ?? null,
  };
}

/**
 * **How many soldiers this seat could spare to walk with a settler now**
 * (`freeEscort`, healthy), and whether every town holds its garrison
 * (`townsAreHeld`, which the escort plan asks first). For the measurement (bot
 * batch BP12).
 */
export function escortReading(state: GameState, playerId: number): { spare: number; held: boolean } {
  const player = playerById(state, playerId);
  if (!player) return { spare: 0, held: false };
  const ai = aiFor(player);
  const stride = settlerStride();
  let spare = 0;
  for (const unit of state.units) if (freeEscort(state, player, ai, unit, stride)) spare += 1;
  return { spare, held: townsAreHeld(state, player) };
}

/**
 * **Could the escort plan give this soldier a job?** (bot batch BP13): it
 * stands on a settler's hex of ours outside our towns (`coverOn`, a `hold`),
 * or `freeEscort` lets it go at any health (a `chase` or a `meet`). A soldier
 * this answers false for has no job in any plan, so `escortDuty` does not read
 * one for it.
 */
function mayEscort(state: GameState, player: Player, unit: Unit): boolean {
  if (freeEscort(state, player, aiFor(player), unit, settlerStride(), false)) return true;
  if (inOwnTown(state, player, unit.col, unit.row)) return false;
  for (const other of state.units) {
    if (other.ownerId !== player.id || other.col !== unit.col || other.row !== unit.row) continue;
    if (unitDef(other.type).foundsCity === true) return true;
  }
  return false;
}

/** True when the seat holds a settler. The plan's cheap first question. */
function hasSettler(state: GameState, player: Player): boolean {
  for (const unit of state.units) {
    if (unit.ownerId === player.id && unitDef(unit.type).foundsCity === true) return true;
  }
  return false;
}

/**
 * **What a soldier in the escort plan does**, or `null` when it has no job
 * (bot batch BP11). Asked early in `soldierCommand`, after the two heal arms
 * and before every blow and march, so a soldier walking with a settler is not
 * called away to a camp or a fight and leaves it alone.
 *
 * A soldier where its job wants it holds there (it sleeps, which keeps its
 * movement, and the next order wakes it): on the settler's hex, or on the hex
 * beside the town the settler will step out onto. Anywhere else it marches
 * there. Where the march finds no route the arm answers `null` and the
 * soldier's other arms decide.
 *
 * **A soldier that can be in no job is not asked about the plan** (bot batch
 * BP13). The plan gives a job only to a soldier on a settler's hex in the field
 * (`hold`) or to one `freeEscort` lets go (`chase`, `meet`). Any other soldier
 * gets `null` either way, so its arm skips the plan, which would otherwise be
 * read again at this revision for nothing. On seed 42 at turns 110 to 112 this
 * was a third of the soldiers asked.
 */
function escortDuty(state: GameState, player: Player, unit: Unit, sitting?: BotSitting): UnitChoice | null {
  if (!mayEscort(state, player, unit)) return null;
  const plan = escortPlan(state, player, sitting);
  const job = plan.bySoldier.get(unit.id);
  if (job === undefined) return null;
  const who = unitLabel(job.settler);
  if (unit.col === job.at.col && unit.row === job.at.row) {
    const town = job.kind === 'meet' ? cityAt(state, job.settler.col, job.settler.row) : undefined;
    return standDown(
      state,
      unit,
      job.kind === 'meet'
        ? `Waits beside ${town?.name ?? 'the town'} for ${who}, which will step out onto this hex and walk with it.`
        : `Walks with ${who}: stays on its hex, because the wild takes a settler with no soldier on its own hex.`,
    );
  }
  const goal = getTileAt(state.map, job.at.col, job.at.row);
  if (!goal || memoPath(plan.routes, state, unit, goal) === null) return null;
  const terms: ValueTerm[] = [
    { label: `${job.turns} turns to (${job.at.col},${job.at.row})`, value: job.turns },
    {
      label:
        job.kind === 'meet'
          ? '(the hex beside its town where the settler steps out to walk with it)'
          : '(the settler stands alone, and the wild takes a settler with no soldier on its own hex)',
      value: 0,
    },
  ];
  // An idle soldier can receive this order before the escort housekeeping
  // runs. Remember it there too, so a blocked march is not sent again when
  // another settler takes over the same meeting tile.
  if (sitting?.playerId === player.id) {
    sitting.escortOrders.add(`${unit.id}>${job.at.col},${job.at.row}`);
    sitting.called.add(unit.id);
  }
  return {
    command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: job.at },
    summary:
      job.kind === 'meet'
        ? `Marches to (${job.at.col},${job.at.row}), beside the town where ${who} waits, to walk with it.`
        : `Marches to ${who} at (${job.at.col},${job.at.row}), which stands alone, to walk with it.`,
    candidates: [{ label: `escort ${who}`, score: foldTerms(terms), chosen: true, terms }],
    focus: job.at,
  };
}

/**
 * **The escorts keep up**, or `null` (bot batch BP11). Housekeeping's arm for
 * the pieces the idle-unit blocker does not name: a soldier that sleeps with
 * its settler, or one under a march, and a settler asleep in a town waiting
 * for its escort.
 *
 * A settler walks first: when it marches, its soldier is left on the hex it
 * left, and this arm sends the soldier after it in the same turn (the plan's
 * `chase`), before the wild moves. A settler marching on a stored route walks
 * at the end of the turn, after the wild; its soldier catches up early in the
 * next turn, here or through the blocker. A soldier the plan sends beside a
 * town is marched there. A settler whose escort stands beside its town is
 * asked its own arm (`settlerCommand`), and its answer sent when it is a move:
 * the settler steps out onto the soldier's hex.
 *
 * Each order is sent at most once a turn (`BotSitting.escortOrders`), which
 * keeps the driver's loop finite. A caller with no sitting gets nothing, for
 * `reaskTheMarch`'s reason.
 */
function walkWithSettlers(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  if (own === null) return null;
  const plan = escortPlan(state, player, sitting);
  for (const job of plan.jobs) {
    if (job.kind === 'hold') continue;
    if (job.kind === 'meet' && job.turns === 0) {
      const settler = job.settler;
      if (settler.movesLeft <= 0) continue;
      const key = `${settler.id}>${job.at.col},${job.at.row}`;
      if (own.escortOrders.has(key)) continue;
      own.escortOrders.add(key);
      const choice = settlerCommand(state, player, settler, sitting);
      if (choice === null || choice.command.type !== 'moveUnit') continue;
      return {
        kind: 'unitOrder',
        command: choice.command,
        subject: choice.subject ?? unitLabel(settler),
        tacticalOrigin: choice.tacticalOrigin,
        summary: choice.summary,
        candidates: choice.candidates,
        focus: choice.focus ?? { col: settler.col, row: settler.row },
      };
    }
    const soldier = job.soldier;
    if (soldier.col === job.at.col && soldier.row === job.at.row) continue;
    if (soldier.movesLeft <= 0 || soldier.hasAttacked === true) continue;
    const end = marchEnd(soldier);
    // A soldier already walking to the hex beside the town keeps its march; a
    // chase has to be walked now, before the wild moves.
    if (job.kind === 'meet' && end !== null && end.col === job.at.col && end.row === job.at.row) continue;
    const key = `${soldier.id}>${job.at.col},${job.at.row}`;
    if (own.escortOrders.has(key)) continue;
    own.escortOrders.add(key);
    const choice = escortDuty(state, player, soldier, sitting);
    if (choice === null || choice.command.type !== 'moveUnit') continue;
    // The piece is called for this turn: the two wake arms (`wakeTheCampaign`,
    // `wakeTheHunt`) ask a dug-in piece the soldier's questions and would send
    // this same order again. A march whose first step is blocked leaves the
    // piece as it was, and the driver stops the seat at a repeated order (seed
    // 314, turn 63, on BP11's runs).
    own.called.add(soldier.id);
    return {
      kind: 'unitOrder',
      command: choice.command,
      subject: choice.subject ?? unitLabel(soldier),
      tacticalOrigin: choice.tacticalOrigin,
      summary: choice.summary,
      candidates: choice.candidates,
      focus: choice.focus ?? { col: soldier.col, row: soldier.row },
    };
  }
  return null;
}

// --- worker guards (bot batch BP13) -------------------------------------------

/**
 * **The nearest hostile that can reach a worker**, as the hostile's own march
 * reads it (bot batch BP13; the user, 2026-11-16: *"the bots should have logic
 * to move soldiers to protect workers if they sense a hostile unit"*).
 *
 * `turns` counts as `pathTurns` counts, with the hostile's full allowance: 1
 * means it could walk onto the worker's hex in its next move. A raider of the
 * wild takes a worker by walking onto it, and moves in the resolution, after
 * this seat's turn. `between` is the last hex of its road before the worker,
 * the hex a soldier that cannot reach the worker in time stands on instead.
 */
interface GuardThreat {
  hostile: Unit;
  turns: number;
  between: { col: number; row: number };
}

/**
 * **One soldier guarding one worker** (bot batch BP13):
 *
 *   - `hold`: a soldier of ours already stands on the worker's hex;
 *   - `march`: a free soldier walks onto the worker's hex, arriving before
 *     the hostile can;
 *   - `screen`: no free soldier can reach the worker in time, and one walks
 *     onto the hex between (`GuardThreat.between`).
 */
interface GuardJob {
  kind: 'hold' | 'march' | 'screen';
  worker: Unit;
  soldier: Unit;
  at: { col: number; row: number };
  turns: number;
}

/**
 * **The seat's worker guards for one sitting** (bot batch BP13): each
 * threatened worker with the hex it stood on and its threat, and the jobs.
 * Read once a sitting, at the first ask, off the board as it stands then. The
 * hostiles do not move inside this seat's turn (the wild moves in the
 * resolution, the other seats in their own turns); a hostile this seat kills
 * during the turn keeps its guard until the next sitting, which costs nothing.
 */
export interface GuardPlan {
  threats: Map<number, { col: number; row: number; threat: GuardThreat }>;
  byWorker: Map<number, GuardJob>;
  bySoldier: Map<number, GuardJob>;
}

/**
 * **Is this hostile a danger to a worker of the seat?** A combatant of the wild,
 * or of an empire the seat is at war with, that the seat can see. Under a card
 * that keeps the wild from stealing this seat's civilians (`barbariansPassive`,
 * the rule `barbarianRoles` reads) the wild is not.
 */
function guardHostile(state: GameState, player: Player, other: Unit, passive: boolean): boolean {
  if (other.ownerId === player.id) return false;
  if (!isCombatant(unitDef(other.type))) return false;
  if (!atWar(state, player.id, other.ownerId)) return false;
  if (passive && isBarbarian(state, other.ownerId)) return false;
  return isVisibleTo(state, player.id, other.col, other.row);
}

/**
 * **How many turns this hostile needs to walk onto this hex**, or `null` when
 * it cannot. Its own route to a hex beside the worker (`findPathToFirst`, the
 * nearest first), then the step onto the worker, counted by `pathTurns` with
 * its full allowance. A worker that already has a soldier on its hex is read
 * as if it stood alone, so its guard stays while the danger does.
 */
function hostileReach(
  state: GameState,
  hostile: Unit,
  target: Tile,
): { turns: number; between: { col: number; row: number } } | null {
  const mover = moveProfile(state, hostile);
  if (tileMoveCost(target, mover) === null) return null;
  const from = getTileAt(state.map, hostile.col, hostile.row);
  if (!from) return null;
  const goal = { col: target.col, row: target.row };
  let road: { col: number; row: number }[] = [];
  if (wrappedDistance(state.map, tileHex(from), tileHex(target)) > 1) {
    const doors = mapRange(state.map, tileHex(target), 1)
      .filter((tile) => (tile.col !== target.col || tile.row !== target.row) && canStopOn(state, hostile, tile, mover))
      .sort(
        (a, b) =>
          wrappedDistance(state.map, tileHex(from), tileHex(a)) - wrappedDistance(state.map, tileHex(from), tileHex(b)) ||
          tileIndex(state.map, a.col, a.row) - tileIndex(state.map, b.col, b.row),
      );
    if (doors.length === 0) return null;
    const route = findPathToFirst(state, hostile, doors, mover);
    if (route === null) return null;
    road = route;
  }
  const full = fullMovement(hostile, state);
  const turns = pathTurns(state, hostile, [...road, goal], { left: full, refill: full });
  return { turns, between: road.length > 0 ? road[road.length - 1]! : { col: hostile.col, row: hostile.row } };
}

/**
 * **The worst threat to one worker standing here**, or `null` (bot batch
 * BP13): the visible hostile that could walk onto its hex soonest, within
 * `workers.guardTurns` turns. The hostiles are asked nearest first, at most
 * `search.pathProbes` routes, and only those whose straight distance a march
 * of that many turns could cover at a road's price.
 */
function workerThreat(state: GameState, player: Player, ai: AiConfig, at: Tile): GuardThreat | null {
  const limit = Math.max(0, ai.workers.guardTurns);
  if (limit <= 0) return null;
  const passive = cardBehaviorRule(state, player.id, 'barbariansPassive');
  const here = tileHex(at);
  const near: { unit: Unit; distance: number }[] = [];
  for (const other of state.units) {
    if (!guardHostile(state, player, other, passive)) continue;
    const there = getTileAt(state.map, other.col, other.row);
    if (!there) continue;
    const distance = wrappedDistance(state.map, here, tileHex(there));
    if (distance > limit * fullMovement(other, state) * ROAD_REACH + 1) continue;
    near.push({ unit: other, distance });
  }
  near.sort((a, b) => a.distance - b.distance || a.unit.id - b.unit.id);
  let worst: GuardThreat | null = null;
  for (const { unit } of near.slice(0, Math.max(1, ai.search.pathProbes))) {
    const reach = hostileReach(state, unit, at);
    if (reach === null || reach.turns > limit) continue;
    if (worst === null || reach.turns < worst.turns) worst = { hostile: unit, turns: reach.turns, between: reach.between };
  }
  return worst;
}

/**
 * **Can this soldier be spared to guard a worker?** (bot batch BP13). A field
 * soldier on land, healthy enough that the rest arm would not keep it
 * (`military.healBelowHealth`), not holding a town that needs it
 * (`isRedundant`: not a town's last defender, not in a threatened town), not
 * at a camp's door (part of a hunt's force), and **at home**: standing inside
 * the seat's own borders, and not marching out of them. A piece on a campaign
 * or out at a camp is beyond them, and the workers it would guard work inside
 * them. A settler's escort is left out by the caller.
 */
function freeGuard(state: GameState, player: Player, ai: AiConfig, unit: Unit): boolean {
  if (unit.ownerId !== player.id) return false;
  const def = unitDef(unit.type);
  if (!isFieldSoldier(def)) return false;
  const tile = getTileAt(state.map, unit.col, unit.row);
  if (!tile || isWaterTerrain(tile.terrain)) return false;
  if (tileOwnerPlayerId(state, unit.col, unit.row) !== player.id) return false;
  const end = marchEnd(unit);
  if (end !== null && tileOwnerPlayerId(state, end.col, end.row) !== player.id) return false;
  const maxHp = unitMaxHp(unit, unitHealthBonus(state, unit.ownerId));
  if (maxHp > 0 && unit.hp / maxHp < ai.military.healBelowHealth) return false;
  if (!isRedundant(state, player, unit)) return false;
  const from = tileHex(tile);
  for (const camp of state.camps) {
    const there = getTileAt(state.map, camp.col, camp.row);
    if (there !== undefined && wrappedDistance(state.map, from, tileHex(there)) <= 1) return false;
  }
  return true;
}

/** The seat's guard plan for this sitting: read once, at the first ask. A caller with no sitting reads a fresh one. */
function guardPlan(state: GameState, player: Player, sitting?: BotSitting): GuardPlan {
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  if (own !== null && own.guards !== null) return own.guards;
  const plan = readGuardPlan(state, player, sitting);
  if (own !== null) own.guards = plan;
  return plan;
}

/**
 * **Which soldier guards which worker** (bot batch BP13). Each worker of the
 * seat on land outside its towns is read for a threat (`workerThreat`). The
 * threatened ones are taken soonest threat first, then by id, and each takes
 * one soldier:
 *
 *   1. a soldier of ours already on its hex (`hold`);
 *   2. else the nearest free soldier (`freeGuard`, and not a settler's escort)
 *      whose route onto the worker's hex takes no more turns than the hostile
 *      needs (`march`);
 *   3. else the nearest one that can reach the hex between in that time
 *      (`screen`).
 *
 * At most `search.pathProbes` routes are asked for each, nearest first. A
 * worker with none of the three steps back (`workerCommand`).
 */
function readGuardPlan(state: GameState, player: Player, sitting?: BotSitting): GuardPlan {
  const plan: GuardPlan = { threats: new Map(), byWorker: new Map(), bySoldier: new Map() };
  const ai = aiFor(player);
  if (ai.workers.guardTurns <= 0) return plan;
  const threatened: Unit[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== player.id || !isPlainBuilder(unitDef(unit.type))) continue;
    if (inOwnTown(state, player, unit.col, unit.row) || inWarFields(state, player, unit)) continue;
    const at = getTileAt(state.map, unit.col, unit.row);
    if (!at || isWaterTerrain(at.terrain)) continue;
    const threat = workerThreat(state, player, ai, at);
    if (threat === null) continue;
    plan.threats.set(unit.id, { col: unit.col, row: unit.row, threat });
    threatened.push(unit);
  }
  if (threatened.length === 0) return plan;
  threatened.sort((a, b) => plan.threats.get(a.id)!.threat.turns - plan.threats.get(b.id)!.threat.turns || a.id - b.id);
  const escorts = escortPlan(state, player, sitting).bySoldier;
  const add = (job: GuardJob): void => {
    plan.byWorker.set(job.worker.id, job);
    plan.bySoldier.set(job.soldier.id, job);
  };
  const free = state.units.filter((unit) => !escorts.has(unit.id) && freeGuard(state, player, ai, unit));
  const probes = Math.max(1, ai.search.pathProbes);
  for (const worker of threatened) {
    const { threat } = plan.threats.get(worker.id)!;
    const here = getTileAt(state.map, worker.col, worker.row)!;
    const onHex = state.units.find(
      (other) =>
        other.ownerId === player.id &&
        other.col === worker.col &&
        other.row === worker.row &&
        isCombatant(unitDef(other.type)) &&
        !plan.bySoldier.has(other.id),
    );
    if (onHex !== undefined) {
      add({ kind: 'hold', worker, soldier: onHex, at: { col: here.col, row: here.row }, turns: 0 });
      continue;
    }
    const send = (kind: 'march' | 'screen', goal: Tile): boolean => {
      const ranked = free
        .filter((unit) => !plan.bySoldier.has(unit.id) && unit.movesLeft > 0 && unit.hasAttacked !== true)
        .map((unit) => ({
          unit,
          distance: wrappedDistance(state.map, tileHex(goal), tileHex(getTileAt(state.map, unit.col, unit.row)!)),
        }))
        .filter((entry) => entry.distance <= threat.turns * unitDef(entry.unit.type).movement * ROAD_REACH)
        .sort((a, b) => a.distance - b.distance || a.unit.id - b.unit.id);
      for (const { unit } of ranked.slice(0, probes)) {
        const route = findPath(state, unit, goal);
        if (route === null) continue;
        const turns = pathTurns(state, unit, route);
        if (turns > threat.turns) continue;
        add({ kind, worker, soldier: unit, at: { col: goal.col, row: goal.row }, turns });
        return true;
      }
      return false;
    };
    if (send('march', here)) continue;
    const between = getTileAt(state.map, threat.between.col, threat.between.row);
    if (between !== undefined && (between.col !== here.col || between.row !== here.row)) send('screen', between);
  }
  return plan;
}

/**
 * **What a soldier in the guard plan does**, or `null` when it has no job (bot
 * batch BP13). Asked in `soldierCommand` right after the escort, before every
 * blow and march, so a guard is not called off to a camp or a fight while the
 * danger stands. On its job hex it holds there; anywhere else it marches there.
 */
function guardDuty(state: GameState, player: Player, unit: Unit, sitting?: BotSitting): UnitChoice | null {
  const job = guardPlan(state, player, sitting).bySoldier.get(unit.id);
  if (job === undefined) return null;
  const worker = unitLabel(job.worker);
  const threat = guardPlan(state, player, sitting).threats.get(job.worker.id)?.threat;
  const danger = threat === undefined ? 'a hostile' : dangerWords(state, threat);
  if (unit.col === job.at.col && unit.row === job.at.row) {
    return standDown(
      state,
      unit,
      job.kind === 'screen'
        ? `Guards ${worker} from the hex between it and ${danger}.`
        : `Guards ${worker} against ${danger}: stays on its hex, because the wild takes a worker with no soldier on its own hex.`,
    );
  }
  const goal = getTileAt(state.map, job.at.col, job.at.row);
  if (!goal || findPath(state, unit, goal) === null) return null;
  const terms: ValueTerm[] = [
    { label: `${job.turns} turns to (${job.at.col},${job.at.row})`, value: job.turns },
    { label: `(${danger} could walk onto ${worker})`, value: 0 },
  ];
  return {
    command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: job.at },
    summary:
      job.kind === 'screen'
        ? `Guards ${worker}: marches to (${job.at.col},${job.at.row}), the hex between it and ${danger}.`
        : `Guards ${worker}: marches onto its hex at (${job.at.col},${job.at.row}), because ${danger} could take it.`,
    candidates: [{ label: `guard ${worker}`, score: foldTerms(terms), chosen: true, terms }],
    focus: job.at,
  };
}

/**
 * **The guards go to their workers, and a guard whose danger has passed is
 * let go** (bot batch BP13). Housekeeping's arm for the soldiers the idle-unit
 * blocker does not name: one asleep or dug in, or under a march.
 *
 *   - A guard not on its job hex is sent there, once a turn (`guardOrders`).
 *   - A soldier asleep on the hex of one of the seat's workers outside a town,
 *     where the worker has no threat now and the soldier no escort job, is
 *     asked its own arm once a turn (`roused`); a march or a blow is sent, so
 *     it goes back to its other work.
 */
function guardWorkers(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  if (own === null || aiFor(player).workers.guardTurns <= 0) return null;
  const plan = guardPlan(state, player, sitting);
  for (const job of plan.bySoldier.values()) {
    const soldier = job.soldier;
    if (soldier.col === job.at.col && soldier.row === job.at.row) continue;
    if (soldier.movesLeft <= 0 || soldier.hasAttacked === true) continue;
    const end = marchEnd(soldier);
    if (end !== null && end.col === job.at.col && end.row === job.at.row) continue;
    const key = `${soldier.id}>${job.at.col},${job.at.row}`;
    if (own.guardOrders.has(key)) continue;
    own.guardOrders.add(key);
    // A settler's escort comes first (`soldierCommand` asks the escort first).
    if (escortPlan(state, player, sitting).bySoldier.has(soldier.id)) continue;
    const choice = guardDuty(state, player, soldier, sitting);
    if (choice === null || choice.command.type !== 'moveUnit') continue;
    own.called.add(soldier.id);
    return {
      kind: 'unitOrder',
      command: choice.command,
      subject: choice.subject ?? unitLabel(soldier),
      tacticalOrigin: choice.tacticalOrigin,
      summary: choice.summary,
      candidates: choice.candidates,
      focus: choice.focus ?? { col: soldier.col, row: soldier.row },
    };
  }
  for (const soldier of state.units) {
    if (soldier.ownerId !== player.id || soldier.sleeping !== true || soldier.movesLeft <= 0) continue;
    if (!isFieldSoldier(unitDef(soldier.type)) || own.roused.has(soldier.id)) continue;
    if (plan.bySoldier.has(soldier.id) || inOwnTown(state, player, soldier.col, soldier.row)) continue;
    const worker = state.units.find(
      (other) =>
        other.ownerId === player.id &&
        other.col === soldier.col &&
        other.row === soldier.row &&
        isPlainBuilder(unitDef(other.type)),
    );
    if (worker === undefined || plan.threats.has(worker.id)) continue;
    own.roused.add(soldier.id);
    if (escortPlan(state, player, sitting).bySoldier.has(soldier.id)) continue;
    const choice = soldierCommand(state, player, soldier, sitting);
    if (choice === null || (choice.command.type !== 'moveUnit' && choice.command.type !== 'attack')) continue;
    own.called.add(soldier.id);
    return {
      kind: 'unitOrder',
      command: choice.command,
      subject: choice.subject ?? unitLabel(soldier),
      tacticalOrigin: choice.tacticalOrigin,
      summary: `Leaves its guard on ${unitLabel(worker)}: no hostile can reach it now. ${choice.summary}`,
      candidates: choice.candidates,
      focus: choice.focus ?? { col: soldier.col, row: soldier.row },
    };
  }
  return null;
}

/**
 * **This worker's danger and its guard**, or `null` when no hostile threatens
 * it (bot batch BP13). The guard plan's reading where the worker still stands
 * on the hex the plan read it on; a worker that has walked since is read again
 * at its new hex, with no guard (the plan's soldier was sent to the old one).
 */
function workerGuard(
  state: GameState,
  player: Player,
  unit: Unit,
  sitting?: BotSitting,
): { threat: GuardThreat; job: GuardJob | null } | null {
  const ai = aiFor(player);
  if (ai.workers.guardTurns <= 0) return null;
  if (inOwnTown(state, player, unit.col, unit.row) || inWarFields(state, player, unit)) return null;
  const plan = guardPlan(state, player, sitting);
  const held = plan.threats.get(unit.id);
  if (held !== undefined && held.col === unit.col && held.row === unit.row) {
    return { threat: held.threat, job: plan.byWorker.get(unit.id) ?? null };
  }
  const at = getTileAt(state.map, unit.col, unit.row);
  if (!at || isWaterTerrain(at.terrain)) return null;
  const threat = workerThreat(state, player, ai, at);
  if (threat === null) return null;
  // A soldier of ours on its new hex still guards it.
  const onHex = state.units.find(
    (other) => other.ownerId === player.id && other.col === unit.col && other.row === unit.row && isCombatant(unitDef(other.type)),
  );
  return {
    threat,
    job: onHex === undefined ? null : { kind: 'hold', worker: unit, soldier: onHex, at: { col: unit.col, row: unit.row }, turns: 0 },
  };
}

/**
 * **The threat to a hex a worker would walk to**, or `null` when it is safe
 * (bot batch BP15; `docs/flags.md`, the bullet "BP15").
 *
 * The guard arm's own reading (`workerThreat`): a combatant of the wild or of a
 * rival at war that the seat can see, which could walk onto the hex within
 * `workers.guardTurns` turns by its own route and movement. The hex is safe
 * when no such hostile exists, when a soldier of the seat stands on it, or when
 * a guard of the plan (`guardPlan`, a `hold` or a `march`) is going to it and
 * arrives no later than the hostile. A town of the seat is always safe.
 *
 * The threat is read once a sitting for each hex (`BotSitting.hexThreats`),
 * because the hostiles do not move inside the seat's turn. The guard on the hex
 * is read live, because the seat's own soldiers do.
 */
function threatenedTarget(
  state: GameState,
  player: Player,
  ai: AiConfig,
  tile: Tile,
  sitting?: BotSitting,
): GuardThreat | null {
  if (ai.workers.guardTurns <= 0) return null;
  if (isWaterTerrain(tile.terrain) || inOwnTown(state, player, tile.col, tile.row)) return null;
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  const index = tileIndex(state.map, tile.col, tile.row);
  let threat: GuardThreat | null;
  if (own !== null && own.hexThreats.has(index)) {
    threat = own.hexThreats.get(index) ?? null;
  } else {
    threat = workerThreat(state, player, ai, tile);
    if (own !== null) own.hexThreats.set(index, threat);
  }
  if (threat === null) return null;
  for (const other of state.units) {
    if (other.ownerId !== player.id || other.col !== tile.col || other.row !== tile.row) continue;
    if (isCombatant(unitDef(other.type))) return null;
  }
  // A guard on its way that gets there first. Existence only, so the order the
  // plan's jobs are walked in decides nothing.
  for (const job of guardPlan(state, player, sitting).bySoldier.values()) {
    if (job.kind === 'screen' || job.at.col !== tile.col || job.at.row !== tile.row) continue;
    if (job.turns <= threat.turns) return null;
  }
  return threat;
}

/**
 * **Is this piece standing in the fields of an empire the seat is at war
 * with?** The first clause of `civilianDanger`, read the same way. A worker
 * there is the war's case, not the guards': it walks home (§13.4), and no
 * guard is sent into an enemy's land for it (bot batch BP13).
 */
function inWarFields(state: GameState, player: Player, unit: Unit): boolean {
  const holder = tileOwnerPlayerId(state, unit.col, unit.row);
  return holder !== null && holder !== player.id && atWar(state, player.id, holder);
}

/** "a raider 1 turn off", "a Mali column 2 turns off". */
function dangerWords(state: GameState, threat: GuardThreat): string {
  const who =
    isBarbarian(state, threat.hostile.ownerId)
      ? 'a raider'
      : `a ${seatPeople(state, threat.hostile.ownerId)} column`;
  return `${who} ${threat.turns} turn${threat.turns === 1 ? '' : 's'} off`;
}

/**
 * **Where a worker in danger with no guard coming steps back to**, or `null`
 * (bot batch BP13): a hex it can reach this turn holding a soldier of ours (on
 * land, outside a town, with room for it), or one of the seat's towns, the
 * nearest first. `civilianFlight` walks it toward the nearest town when none
 * is in reach this turn.
 */
function stepBack(state: GameState, player: Player, unit: Unit, why: string): UnitChoice | null {
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  const from = tileHex(here);
  const ai = aiFor(player);
  const shelters: { tile: Tile; distance: number; town: boolean }[] = [];
  const seen = new Set<number>();
  const consider = (col: number, row: number, town: boolean): void => {
    const tile = getTileAt(state.map, col, row);
    if (!tile || (tile.col === unit.col && tile.row === unit.row)) return;
    const index = tileIndex(state.map, tile.col, tile.row);
    if (seen.has(index)) return;
    const distance = wrappedDistance(state.map, from, tileHex(tile));
    if (distance > fullMovement(unit, state) * ROAD_REACH) return;
    seen.add(index);
    shelters.push({ tile, distance, town });
  };
  for (const city of state.cities) if (city.ownerId === player.id) consider(city.col, city.row, true);
  for (const other of state.units) {
    if (other.ownerId !== player.id || other.id === unit.id || !isCombatant(unitDef(other.type))) continue;
    const tile = getTileAt(state.map, other.col, other.row);
    if (!tile || isWaterTerrain(tile.terrain) || inOwnTown(state, player, other.col, other.row)) continue;
    consider(other.col, other.row, false);
  }
  shelters.sort(
    (a, b) =>
      a.distance - b.distance ||
      tileIndex(state.map, a.tile.col, a.tile.row) - tileIndex(state.map, b.tile.col, b.tile.row),
  );
  for (const { tile, distance, town } of shelters.slice(0, Math.max(1, ai.search.pathProbes))) {
    const route = findPath(state, unit, tile);
    if (route === null || pathTurns(state, unit, route) > 1) continue;
    const terms: ValueTerm[] = [
      { label: `${distance} hexes to ${town ? 'a town of ours' : 'a soldier of ours'}`, value: distance },
      { label: `(${why})`, value: 0 },
    ];
    return {
      command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: { col: tile.col, row: tile.row } },
      summary: `Steps back to ${town ? 'its town' : 'a soldier of ours'} at (${tile.col},${tile.row}): ${why}. It goes back to work when the danger has passed.`,
      candidates: [{ label: 'step back', score: foldTerms(terms), chosen: true, terms }],
      focus: { col: tile.col, row: tile.row },
    };
  }
  return null;
}

/**
 * **A settler leaves its town with a soldier when it can** (bot batch BP11),
 * the departure half of the escort. `march` is what the settler arm would do,
 * and this is asked only for a settler in one of its own towns whose answer is
 * a march out.
 *
 *   - Its escort waits beside the town (`meet`, 0 turns): it steps out onto the
 *     soldier's hex, and the two walk on together from there.
 *   - Its escort is on the way, within `expansion.escortWaitTurns` turns: it
 *     waits in the town.
 *   - No soldier can come within `expansion.escortWaitTurns` turns: it leaves
 *     alone when nothing hostile the seat can see stands within
 *     `expansion.roadDangerRadius` of the next stretch of its road
 *     (`roadAhead`), and waits in the town when something does. The user's
 *     word was "try". A soldier called from further off for a settler that
 *     already sleeps in the town (bot batch BP12, `expansion.escortCallTurns`)
 *     changes nothing here: the settler still leaves alone when it can.
 *
 * Waiting is sleep, the one standing order a civilian has. `wakeIdleSettler`
 * asks a sleeping settler again once a turn, and `walkWithSettlers` asks it as
 * soon as its escort stands beside the town. A settler in a town that still
 * holds a march is told to stop (`cancelOrder`), because a stand-down does not
 * cancel a march (`reaskTheMarch`).
 */
function leaveTown(
  state: GameState,
  player: Player,
  unit: Unit,
  march: UnitChoice,
  job: EscortJob | null,
): UnitChoice | null {
  if (march.command.type !== 'moveUnit') return march;
  const town = cityAt(state, unit.col, unit.row);
  const name = town?.name ?? 'its town';
  const target = march.command.target;
  const wait = (why: string): UnitChoice | null => waitInTown(state, player, unit, why);
  // A soldier called from further off (bot batch BP12, `escortCallTurns`) does
  // not hold a settler that can now leave alone on a safe road: the road check
  // below decides, as it does with no soldier at all.
  const called = job !== null && job.kind === 'meet' && job.turns > aiFor(player).expansion.escortWaitTurns;
  if (job !== null && job.kind === 'meet' && !called) {
    if (job.turns === 0 && unit.movesLeft > 0) {
      return {
        command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: job.at },
        summary:
          `Steps out of ${name} onto (${job.at.col},${job.at.row}), where ${unitLabel(job.soldier)} waits ` +
          `to walk with it to (${target.col},${target.row}).`,
        candidates: [chosenAt(`join ${unitLabel(job.soldier)} at (${job.at.col},${job.at.row})`, 0)],
        focus: job.at,
      };
    }
    return wait(
      `Waits in ${name} for ${unitLabel(job.soldier)}, ${job.turns} turns off, to walk with it to ` +
        `(${target.col},${target.row}).`,
    );
  }
  const goal = getTileAt(state.map, target.col, target.row);
  const route = goal === undefined ? null : findPath(state, unit, goal);
  const danger = route === null ? null : roadAhead(state, player, route);
  if (danger === null) {
    return {
      ...march,
      summary:
        (called
          ? `Leaves alone: nothing hostile in sight stands near its road now, and ${unitLabel(job!.soldier)} is ${job!.turns} turns off. `
          : 'No soldier of ours can walk with it, and nothing hostile in sight stands near its road. ') + march.summary,
    };
  }
  return wait(
    `Waits in ${name}: ${danger.what} stands ${danger.distance} hexes from its road to ` +
      `(${target.col},${target.row}), and ` +
      (called ? `${unitLabel(job!.soldier)} is ${job!.turns} turns off.` : 'no soldier of ours can walk with it.'),
  );
}

/**
 * **Why a civilian standing here is in danger**, or `null` — §13.4's one
 * reading, and it has two callers by construction (the worker and the settler)
 * rather than a clause apiece.
 *
 * Two clauses, and they are two different sentences:
 *
 *   · **it is standing in the fields of an empire this seat is at war with.**
 *     Unconditional, with no escort clause of its own: a worker improving a hex
 *     inside your borders after a declaration is the user's own complaint
 *     (2026-09-07, *"a worker in my lands standing on a tile i want to
 *     improve"*), and a spearman four hexes away does not make that a sensible
 *     place to be;
 *   · **something hostile is inside `war.escortRadius` and nothing of ours is
 *     walking with it.** This is the settler's own clause, generalised —
 *     `coverOn` is *"who is with this piece"* and `nearestHostile` is
 *     *"what would kill it"*.
 *
 * **Since bot batch BP11 a settler's cover is a soldier on its own hex**
 * (`coverOn`), or the soldier its escort plan walks to its hex this turn
 * (`cover`, which `settlerCommand` passes; `walkWithSettlers` walks it there
 * before the wild moves). The wild takes a civilian with no soldier on its hex,
 * and a soldier four hexes off was counted as cover before. **A worker keeps
 * the old reading** (`civilianCover`): on BP11's runs the new one made workers
 * run home far more often (a fifth to two fifths fewer improvements started to
 * turn 100 on three seeds) and the wild took as many of them.
 *
 * The hostile reading is the **omniscient** one (`nearestHostile`, not
 * `nearestSightedHostile`), which is this file's creed rather than an oversight:
 * the bot reads the true board everywhere but the levy, and giving the worker a
 * fog-honest danger while the settler kept an omniscient one would be two
 * readings of one question — the exact thing this function exists to prevent.
 */
function civilianDanger(
  state: GameState,
  player: Player,
  unit: Unit,
  cover: Unit | null = civilianCover(state, player, unit),
): string | null {
  const ai = aiFor(player);
  const holder = tileOwnerPlayerId(state, unit.col, unit.row);
  if (holder !== null && holder !== player.id && atWar(state, player.id, holder)) {
    return `the ${seatPeople(state, holder)}' own fields under it, and a war on with them`;
  }
  if (cover !== null) return null;
  const danger = nearestHostile(state, player, unit.col, unit.row, ai.war.escortRadius);
  if (danger === null) return null;
  return `${danger.what} ${danger.distance} hexes off and nothing of ours walking with it`;
}

/**
 * **A civilian at war goes home** (§13.4), or `null` when it is in no danger or
 * has nowhere safer to be.
 *
 * The nearest town of this empire it can actually walk to, which is the one
 * destination that needs no valuation: a town is where a worker mends the hexes
 * it can reach without being captured on the way, and a piece standing in one is
 * behind a garrison. A civilian already standing in one of its own towns is
 * answered `null` — it is home.
 *
 * Nothing here decides whether the piece *would rather* found or dig; the
 * settler asks `civilianDanger` first and founds where it stands when the rules
 * allow it, because a mediocre town is worth more than a settler taken in the
 * open and founding is the one answer that cannot oscillate.
 */
function civilianFlight(
  state: GameState,
  player: Player,
  unit: Unit,
  /**
   * Why it goes home. Defaults to `civilianDanger`'s sentence; the settler
   * passes its own when the danger is on its road (bot batch BP11).
   */
  why: string | null = civilianDanger(state, player, unit),
): UnitChoice | null {
  if (why === null) return null;
  const home = state.cities.some(
    (city) => city.ownerId === player.id && city.col === unit.col && city.row === unit.row,
  );
  if (home) return null;
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  const from = tileHex(here);
  const towns: { city: City; distance: number }[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    towns.push({ city, distance: wrappedDistance(state.map, from, tileHex(tile)) });
  }
  towns.sort((a, b) => a.distance - b.distance || a.city.id - b.city.id);
  const tried: BotCandidate[] = [];
  for (const entry of towns.slice(0, Math.max(1, aiFor(player).search.pathProbes))) {
    const tile = getTileAt(state.map, entry.city.col, entry.city.row)!;
    const label = `run for ${entry.city.name}, ${entry.distance} hexes off`;
    if (findPath(state, unit, tile) === null) {
      tried.push(refused(label, 'no route to it'));
      continue;
    }
    // **The lowest score marches**, as in every other walk in this file: the key
    // is hexes to the nearest town of ours.
    const terms: ValueTerm[] = [
      { label: `${entry.distance} hexes to the nearest town of ours`, value: entry.distance },
      { label: `(${why})`, value: 0 },
    ];
    tried.push({ label, score: foldTerms(terms), chosen: true, terms });
    return {
      command: {
        type: 'moveUnit',
        playerId: player.id,
        unitId: unit.id,
        target: { col: entry.city.col, row: entry.city.row },
      },
      summary: `There is ${why}: runs the ${entry.distance} hexes home to ${entry.city.name}.`,
      candidates: tried,
      focus: { col: entry.city.col, row: entry.city.row },
    };
  }
  return null;
}

/**
 * What a hex is worth as a city site: **the hexes a town founded here would
 * actually work**, each at the best improvement a technology inside the horizon
 * would let a spade lay on it, discounted at the turn the citizen who works it
 * arrives, plus the things a town cares about that no tile yield says — fresh
 * water and **a kind of resource this empire has none of**.
 *
 * **The top N, not the whole ring** (ruled 2026-09-09: *"values where we're
 * overestimating the number of tiles a city could work"*). What stood here summed
 * every hex inside `site.ringRadius` at a per-ring falloff, so a site with
 * eighteen middling hexes outscored one with four rich ones — an empire settling
 * for ground it would never stand on. The honest reading is the town's own:
 *
 *   · the centre is worked for nothing the turn the town is founded, and its
 *     first citizen takes the best hex in the ring, undiscounted;
 *   · each further citizen arrives when the town has banked `growthThreshold` of
 *     its size at the surplus the hexes it is already working leave it
 *     (`foodUpkeep`'s `CITIES.foodPerCitizen` a head — the simulation's own two
 *     constants, no curve of this bot's own), and takes the best hex left;
 *   · a hex no citizen reaches **inside the horizon** counts nothing, and a hex a
 *     late citizen reaches counts what `delayTerm` leaves of it.
 *
 * It is a simple honest reading and is written down as one: a fresh town's
 * surplus is read off the ground alone — no granary, no card, no percentage, and
 * no starvation guard — because the question is *which of two empty hexes to
 * walk to* and the sheet a town will actually keep is a hundred turns of play
 * away. `site.ringFalloff` retires with the sum it weighted.
 *
 * **Re-based on the simulation's own reading** (`docs/flags.md` item (ttttt),
 * 2026-09-15). The board now marks the sites it recommends to the *player*, and
 * two appraisals of one question drift: the day the marker and the settler
 * disagree about a hex, the marker is a lie. So the ring walk, the weighing of a
 * hex and the seams in reach moved down into `src/sim/sites.ts` — with
 * `site.ringRadius` and `site.yieldWeights`, which are now `rules.sites` and
 * therefore one table rather than two — and this function is what the *bot*
 * knows on top of it. That half is **time**, and it is exactly the half a marker
 * on a hex cannot draw: which citizen works which hex and how many turns out,
 * what a spade would add once a node lands, and the discount on both.
 *
 * **The ground as it would be worked, not as it lies** (batch X1e, ruled
 * 2026-09-09: *"a human will take a suboptimal coastal spot over a slightly
 * better inland spot if they suspect fishing boats later"*). Every ring hex is
 * also asked what the best improvement a **reachable** technology would let a
 * town lay on it would add — `reachableGroundOn` (`plan.ts`), which walks the
 * tree once per sitting and answers with the simulation's own gate and the
 * simulation's own yield delta — and that promise is discounted at whichever
 * comes later, the node's landing or the citizen's arrival. So a coast with four
 * fish reads four fishing boats before Sailing is chosen, a plain reads its
 * farm, and a hill reads its mine; a node past the horizon reads nothing, which
 * is the whole of the bound. `site.coastBonus` **retires** with the guess it
 * stood in for: a coast is worth the boats a town would actually put on it, and
 * a coast with nothing in the water is worth the water.
 *
 * The **centre** takes no promise. A town stands on it, and a town's own hex
 * takes no improvement at all — the one clause of the hypothetical that the
 * hypothetical cannot answer, because the town it would refuse for is the town
 * this whole reading is about.
 *
 * **Kind awareness** is the other half, and it is what a settler is really for
 * once an empire has any ground at all: a luxury is a *signature* and a second
 * copy of one pays nothing new (`resourceEffects.ts`), so what makes a site
 * valuable is a kind nobody in this empire holds. Read off the row's `kind` and
 * asked of the empire (`hasResource`), never against a name. That half still
 * walks the **whole** ring — a seam is worth holding whether or not a citizen
 * ever stands on it, since an improvement opens it for the empire.
 *
 * **The seat's own context, not the omniscient reading** (the same ruling): the
 * ground is priced through `yieldContextFor` — hoisted by the caller with `held`
 * — so a reveal-gated seam pays this empire only once it can name it, which is
 * rule 5's ctx clause read where a settler stands. `held` stays a fact about the
 * *empire*, so a seam a rival has revealed and this one cannot name is still a
 * kind it does not hold.
 *
 * `held` is **hoisted by the caller**, `tileOwnerField`'s bargain one system
 * over and for exactly its reason: `hasResource` sweeps the whole map and a
 * settler prices two hundred candidate hexes in one decision. `ground` was
 * hoisted beside it and is gone from every signature it rode: the seat's reading
 * of unowned ground is remembered on the slate now, inside the shared reading,
 * so every caller pays for it once without being handed it.
 */
export function explainSiteValue(
  state: GameState,
  held: ReadonlySet<ResourceId>,
  ctx: ValueContext,
  tile: Tile,
) {
  const ai = ctx.ai;
  // **The shared reading** (`docs/flags.md` item (ttttt), `src/sim/sites.ts`):
  // the ring walk, the weighing of each hex, the water and the seams are one
  // answer now, and the board's marker reads the very same one. What is left in
  // here is the half a marker cannot draw — the empire's clock.
  const site = explainSite(state, ctx.playerId, tile);
  const bonuses: ValueTerm[] = [];
  const ranked: {
    col: number;
    row: number;
    worth: number;
    food: number;
    at: number;
    /** What a spade would add here, and the node that would let it — batch X1e. */
    promises: { worth: number; landing: number; name: string }[];
  }[] = [];
  let centreFood = 0;
  let centreWorth = 0;
  for (const hex of site.ring) {
    if (hex.steps === 0) {
      centreFood = hex.yields.food;
      centreWorth = hex.worth;
      continue;
    }
    // A hex another town has, or will reach first, is not this town's to work.
    if (hex.held !== undefined) continue;
    // The improvements a reachable node would open on this hex, weighted in
    // the site's own currency. Which of them is worth the most depends on when
    // the citizen who works the hex arrives, so the choice is made below and
    // the whole list is carried here.
    const near = getTileAt(state.map, hex.col, hex.row);
    ranked.push({
      col: hex.col,
      row: hex.row,
      worth: hex.worth,
      food: hex.yields.food,
      at: hex.at,
      promises:
        near === undefined
          ? []
          : reachableGroundOn(ctx, near).map((promise) => ({
              worth: siteWorth(promise.delta),
              landing: promise.landing,
              name: improvementDef(promise.improvement).name,
            })),
    });
  }
  // **The whole list of seams, and not the nameable half** (`SiteReading.seams`).
  // A luxury is a signature and a second copy pays nothing new, so what makes a
  // site valuable is a kind nobody in this empire holds — a question about the
  // empire's ground rather than about its books. The board's marker takes the
  // gated half; a settler walking to a hill does not need to have heard of the
  // iron under it.
  for (const seam of site.seams) {
    // The seam's own rolled quantity, off the tile it stands on — a seven-copy
    // iron hill arms seven pieces and a three-copy one arms three, and a settler
    // that could not tell them apart walked past the better half of the map.
    const at = getTileAt(state.map, seam.col, seam.row);
    // The simulation's own count (batch R6): the seam reading walked the map to
    // find this hex, so a hex it cannot find again is off the board and worth
    // nothing. `tileCopies` is asked of a tile, so the nothing is answered here.
    bonuses.push(
      ...newResourceTerms(
        ctx,
        held,
        seam.id,
        `at (${seam.col},${seam.row})`,
        at === undefined ? 0 : tileCopies(at),
      ),
    );
  }
  // Best first, ties by tile index — a fact about the board rather than about the
  // order the range walk happened to visit hexes in (rule 2).
  //
  // **The hex as it lies, and deliberately not as it could be** (batch X1e). The
  // rank is a guess at which hex the *citizen* will take, and a citizen takes the
  // best hex on the board it stands on (`yieldScore`, `assignCitizens`) — not the
  // best hex a spade might one day make. Ranking by the promise put citizens on
  // bare hills the town would never work, which stalled the growth curve that
  // decides how many hexes are counted at all; the promise rides on the hexes the
  // town would actually take, which is where it is paid.
  ranked.sort((a, b) => b.worth - a.worth || a.at - b.at);

  // The centre, worked for nothing from the turn the town stands.
  const worked: ValueTerm[] = [
    { label: `the centre (${tile.col},${tile.row}), worked for nothing`, value: centreWorth },
  ];

  let turn = 0;
  let food = centreFood;
  for (let citizen = 1; citizen <= ranked.length; citizen++) {
    const hex = ranked[citizen - 1]!;
    if (citizen > 1) {
      // What the town banks a turn with `citizen - 1` people on the ground it has
      // taken so far, and what the next one costs to grow (`growthThreshold`).
      const surplus = food - (citizen - 1) * RULES.cities.foodPerCitizen;
      if (surplus <= 0) break;
      turn += growthThreshold(citizen - 1) / surplus;
    }
    const discount = delayTerm(turn, ctx, 'the citizen who works it has to be born');
    // The clock only runs forward, so the first hex past the horizon is the last
    // hex there is: everything below it is worth nothing and prints as nothing.
    if (discount.value <= 0) break;
    food += hex.food;
    // **The spade's half, at whichever comes later** — the node has to land and
    // the citizen has to be born, and the hex pays the improvement only once both
    // have happened. Chosen after the arrival is known rather than at the rank,
    // because a hex worked late may be better served by a row a slower node opens.
    // Nothing is the floor: a row that would *lower* what the hex pays is a row
    // no spade lays, so the promise is never a subtraction.
    let best: { worth: number; landing: number; name: string } | null = null;
    let bestValue = 0;
    for (const row of hex.promises) {
      const value = row.worth * delayDiscount(Math.max(row.landing, turn), ctx);
      if (value > bestValue) {
        best = row;
        bestValue = value;
      }
    }
    const parts: ValueTerm[] = [
      { label: `weighted ${round1(hex.worth)}`, value: hex.worth },
      discount,
    ];
    if (best !== null) {
      parts.push({
        label:
          `+ ${best.name} here, ${round1(Math.max(best.landing, turn))} turns out — ` +
          `weighted ${round1(best.worth)}`,
        value: bestValue,
      });
    }
    worked.push({
      label: `(${hex.col},${hex.row}) — citizen ${citizen}'s hex, ${round1(turn)} turns out`,
      value: hex.worth * discount.value + bestValue,
      parts,
    });
  }

  const terms: ValueTerm[] = [
    {
      label: `the hexes a town here would work inside the horizon (${worked.length} of ${ranked.length + 1})`,
      value: foldTerms(worked),
      parts: worked,
    },
  ];
  if (site.freshWater) terms.push({ label: 'fresh water', value: ai.site.freshWaterBonus });
  terms.push(...bonuses);
  return appraise(terms);
}


/** What a new town on one hex would make a turn, in the bot's own currency. */
const SITE_OUTPUT_MEMO = new WeakMap<ValueContext, Map<number, Appraisal>>();

/**
 * **What a town founded here would make a turn, on average over the horizon**, in
 * the currency that prices a building (step 5 of
 * `docs/plans/bot-decision-forecasts.md`).
 *
 * `explainSiteValue` ranks sites in the settle table's own weights, so its total
 * cannot be added to the worth of a town. This reads the same ground with the same
 * clock (which citizen works which hex, and when it is born) and weighs each hex
 * with the weights of the seat. Each citizen eats, so the food it eats comes off.
 * A hex pays from the turn its citizen is born, and its improvement from the turn
 * that the technology lands, when that is later. The seams a town would hold are
 * priced as a hex for sale prices them (`newResourceTerms`).
 *
 * What the town builds is not here: `townChainShare` counts it.
 */
export function explainSiteOutput(state: GameState, ctx: ValueContext, tile: Tile): Appraisal {
  let memo = SITE_OUTPUT_MEMO.get(ctx);
  if (memo === undefined) {
    memo = new Map();
    SITE_OUTPUT_MEMO.set(ctx, memo);
  }
  const at = tileIndex(state.map, tile.col, tile.row);
  const known = memo.get(at);
  if (known !== undefined) return known;
  const made = readSiteOutput(state, ctx, tile);
  memo.set(at, made);
  return made;
}

function readSiteOutput(state: GameState, ctx: ValueContext, tile: Tile): Appraisal {
  const site = explainSite(state, ctx.playerId, tile);
  const centre = site.centre;
  const meal = explainYields({ food: RULES.cities.foodPerCitizen }, ctx).total;
  const parts: ValueTerm[] = [
    {
      label: `the centre (${tile.col},${tile.row}), worked for nothing`,
      value: centre === null ? 0 : valueOfYields(bagOfTileYield(centre.yields), ctx),
    },
  ];
  const ranked = site.ring.filter((hex) => hex.steps > 0 && hex.held === undefined).sort((a, b) => b.worth - a.worth || a.at - b.at);
  // A town with no fresh water banks less of its surplus (`explainGrowthPercent`).
  const banked = site.freshWater ? 1 : Math.max(0, 1 + RULES.cities.drySettlePercent / 100);
  let turn = 0;
  let food = centre?.yields.food ?? 0;
  for (let citizen = 1; citizen <= ranked.length; citizen++) {
    const hex = ranked[citizen - 1]!;
    if (citizen > 1) {
      const surplus = (food - (citizen - 1) * RULES.cities.foodPerCitizen) * banked;
      if (surplus <= 0) break;
      turn += growthThreshold(citizen - 1) / surplus;
    }
    const share = delayDiscount(turn, ctx);
    if (share <= 0) break;
    food += hex.yields.food;
    let raised = 0;
    let by = '';
    const ground = getTileAt(state.map, hex.col, hex.row);
    for (const promise of ground === undefined ? [] : reachableGroundOn(ctx, ground)) {
      const worth =
        valueOfYields(bagOfTileYield(promise.delta), ctx) * delayDiscount(Math.max(promise.landing, turn), ctx);
      if (worth <= raised) continue;
      raised = worth;
      by = improvementDef(promise.improvement).name;
    }
    parts.push({
      label:
        `(${hex.col},${hex.row}): citizen ${citizen}, born in ${round1(turn)} turns, less the food it eats` +
        (by === '' ? '' : `, with a ${by} worth ${round1(raised)}`),
      value: (valueOfYields(bagOfTileYield(hex.yields), ctx) - meal) * share + raised,
    });
  }
  const terms: ValueTerm[] = [
    { label: `what its ground would make a turn, over the horizon${site.freshWater ? '' : ' (no fresh water, so it grows slower)'}`, value: foldTerms(parts), parts },
  ];
  for (const seam of site.seams) {
    const ground = getTileAt(state.map, seam.col, seam.row);
    if (ground === undefined) continue;
    terms.push(...newResourceTerms(ctx, ctx.realm, seam.id, `at (${seam.col},${seam.row})`, tileCopies(ground)));
  }
  return appraise(terms);
}

/**
 * **A worker reads the plan.**
 *
 * The v1 answered two questions with two fixed lists: *what to lay* was the
 * first row of `ai.workers.improvements` the rules would accept — so a hex that
 * wanted a mine got a farm whenever a farm was legal — and *where to walk* was
 * `nearestWorkableTile`, which sorted by distance alone and sent a spade past a
 * wheat field to reach a nearer patch of tundra.
 *
 * Both are one scored table now (`plan.ts`): every legal pairing of a hex and an
 * improvement, priced by the simulation's own `improvementYieldDelta` through
 * the **owning town's** context, weighted in the one currency, discounted by the
 * walk. The piece walks that table and takes the first row the rules will let it
 * act on — which is the same shape every other arm has, with a real appraisal
 * where the preference order used to be.
 *
 * `improvementError` is still the whole gate for the standing case (charges,
 * movement, the ground, the seam, the technology); the plan's own gate is
 * `improvementErrorAt`, its ground-only half, which is what a search over hexes
 * with no worker on them needs. So a row this arm proposes is a row the reducer
 * takes.
 */
function workerCommand(
  state: GameState,
  player: Player,
  unit: Unit,
  sitting?: BotSitting,
): UnitChoice | null {
  const ai = aiFor(player);
  const ctx = seatContext(state, player, sitting);
  const own = sitting !== undefined && sitting.playerId === player.id ? sitting : null;
  // **A worker that stepped back stays there for the turn** (bot batch BP13c).
  // It is asked again like any worker, and it may still work the hex it stands
  // on, but no march is sent until the next sitting. See `holdAfterStepBack`.
  if (own !== null && own.steppedBack.has(unit.id)) {
    return holdAfterStepBack(state, unit, workerChoice(state, player, unit, ctx, ai, null, sitting));
  }
  // **A worker in danger** (bot batch BP13; the user, 2026-11-16: *"the bots
  // should have logic to move soldiers to protect workers if they sense a
  // hostile unit"*). The soldier comes to the worker, so a worker with a guard
  // keeps working. One a hostile could take in its next move, with no guard
  // coming, steps back to a soldier or a town (`stepBack`), or runs for a town.
  const guarded = workerGuard(state, player, unit, sitting);
  if (guarded !== null && guarded.job === null && guarded.threat.turns <= 1) {
    const why = `${dangerWords(state, guarded.threat)} could take it, and no soldier of ours can come in time`;
    const back = stepBack(state, player, unit, why) ?? civilianFlight(state, player, unit, why);
    // Remembered for the sitting, so a later arm that asks this worker again
    // (the idle-unit blocker once it arrives, `reaskTheMarch` while it walks)
    // does not send it back out (bot batch BP13c).
    if (back !== null && own !== null) own.steppedBack.add(unit.id);
    return back;
  }
  return workerChoice(state, player, unit, ctx, ai, guarded, sitting);
}

/**
 * **A worker that stepped back this turn holds where it is** (bot batch BP13c;
 * `docs/flags.md`, the bullet "BP13c": *"A worker that steps back from a threat
 * stays there for the turn. It is not ordered out again in the same turn."*).
 *
 * The worker's ordinary answer, with any march replaced by a stand-down. A
 * build on the hex it stands on is kept once it has arrived,
 * because it does not move the worker. A stand-down is a sleep: `wakeIdleWorker`
 * asks the worker again at the next sitting, when the threat is read afresh.
 * While the worker still walks to its shelter, every answer is the stand-down,
 * which is not sent (`reaskTheMarch` does not let a stand-down cancel a march),
 * so the step back completes.
 */
function holdAfterStepBack(state: GameState, unit: Unit, choice: UnitChoice | null): UnitChoice | null {
  const walking = unit.path !== undefined && unit.path.length > 0;
  if (!walking && choice !== null && choice.command.type !== 'moveUnit') return choice;
  const why =
    'Stays where it stepped back to until the next turn: a worker that steps back from a threat is not sent out again in the same turn.';
  // A worker already asleep stays asleep. `standDown` has no answer for it, and
  // the sleep below is the answer `wakeIdleWorker` does not send.
  return (
    standDown(state, unit, why) ?? {
      command: { type: 'sleepUnit', playerId: unit.ownerId, unitId: unit.id },
      summary: `${why} Sleeps.`,
      candidates: [chosenAt('sleep', 0)],
    }
  );
}

export interface WorkerAdviceLimits {
  count: number;
  walk: number;
  near: number;
}

export interface WorkerAdvice {
  col: number;
  row: number;
  improvement: ImprovementId;
  action: 'build' | 'repair';
  /** Change to this tile if a citizen works it. The score also includes benefits elsewhere. */
  delta: TileYield;
  distance: number;
  score: number;
}

/** The turns until this worker can do work on a hex, by its real route, or `null` when it has none. */
function turnsToWork(
  state: GameState, player: Player, unit: Unit, tile: Tile, ctx: ValueContext, chartedRoute = false,
): number | null {
  const path = memoPath(heldPlan(player, ctx).routes, state, unit, tile);
  if (!path || (chartedRoute && path.some(step => !isExploredBy(state, player.id, step.col, step.row)))) return null;
  // `pathTurns` counts an arrival this turn as one.
  const { turns, left } = pathArrival(state, unit, path);
  return turns - 1 + (left > 0 ? 0 : 1);
}

/**
 * A worker and the board use the same checks before spending a route search on a target.
 * The answer is a refusal, or the turns until the worker can do the work.
 */
function workerTarget(
  state: GameState, player: Player, unit: Unit, entry: PlanEntry, ctx: ValueContext,
  budget: { used: number }, sitting?: BotSitting, chartedRoute = false,
): string | number {
  const ai = ctx.ai;
  const id = entry.improvement;
  if (unit.col === entry.col && unit.row === entry.row) {
    return (entry.repair ? repairImprovementError(state, unit.id) : improvementError(state, unit.id, id)) ?? 0;
  }
  if (!entry.repair && chargesLeft(unit) < workChargeCost(state, unit, id)) return 'too few worker charges';
  const tile = getTileAt(state.map, entry.col, entry.row);
  if (!tile) return 'no route to it';
  const danger = threatenedTarget(state, player, ai, tile, sitting);
  if (danger !== null) return `${dangerWords(state, danger)} could reach it, and no guard holds it`;
  if (budget.used >= ai.search.pathProbes) return `beyond the ${ai.search.pathProbes} routes this bot will pay to ask about`;
  budget.used++;
  return turnsToWork(state, player, unit, tile, ctx, chartedRoute) ?? 'no route to it';
}

/** All worker selections on an unchanged board have the same prices, guards and threat readings. */
const adviceSittings = new WeakMap<GameState, { revision: number; seats: Map<number, BotSitting> }>();

function adviceSitting(state: GameState, playerId: number): BotSitting {
  let held = adviceSittings.get(state);
  if (!held || held.revision !== state.revision) {
    held = { revision: state.revision, seats: new Map() };
    adviceSittings.set(state, held);
  }
  let sitting = held.seats.get(playerId);
  if (!sitting) {
    sitting = botSitting(playerId);
    held.seats.set(playerId, sitting);
  }
  return sitting;
}

/** Return nearby build or repair targets for a selected worker. The board may request this several times per frame. */
export function workerAdvice(
  state: GameState, playerId: number, unitId: number,
  { count, walk, near }: WorkerAdviceLimits = { count: RULES.ui.workerAdviceCount, walk: RULES.ui.workerAdviceRadius, near: 0 },
): readonly WorkerAdvice[] {
  if (count <= 0 || walk < 0) return [];
  const worker = unitById(state, unitId);
  const player = playerById(state, playerId);
  if (!worker || !player || worker.ownerId !== playerId || worker.hp <= 0 || !buildsImprovements(worker)) return [];
  return slateMemo(state, 'revision', 'workerAdvice', `${unitId}/${count}/${walk}/${near}`, () => withFieldsHeld(() => inDecision(() => {
    const sitting = adviceSitting(state, playerId);
    const guarded = workerGuard(state, player, worker, sitting);
    const immediate = guarded !== null && guarded.threat.turns <= 1;
    if (immediate && guarded.job === null) return [];
    if (civilianDanger(state, player, worker, guarded?.job?.soldier ?? civilianCover(state, player, worker)) !== null) return [];
    const ctx = seatContext(state, player, sitting);
    const plan = nearbyImprovementPlan(state, player, worker, ctx, walk);
    const rows: WorkerAdvice[] = [];
    const budget = { used: 0 };
    // Each target is scored by its real walk, as the bot's own choice is, so the walk is
    // read for every row that could still beat the last one kept.
    for (const row of rankPlanFor(plan, state, worker, ctx)) {
      if (rows.length >= count && walklessScore(row) <= rows[count - 1]!.score) continue;
      const { col, row: y, improvement, repair } = row.entry;
      if (immediate && row.distance !== 0) continue;
      const wait = workerTarget(state, player, worker, row.entry, ctx, budget, sitting, true);
      if (typeof wait === 'string') continue;
      const tile = getTileAt(state.map, col, y)!;
      rows.push({ col, row: y, improvement, action: repair ? 'repair' : 'build',
        delta: explainImprovementPreview(state, player.id, tile, improvement, undefined, repair).delta, distance: row.distance, score: timedWalk(row, worker, wait, ctx).score });
      rows.sort((a, b) => b.score - a.score || a.distance - b.distance);
    }
    return rows.filter((row) => row.score >= rows[0]!.score * near).slice(0, count);
  })));
}

/**
 * The worker's answer after the danger clause: the war's flight, then the
 * improvement plan. `guarded` is the worker's guard reading, or `null` for a
 * worker that stepped back this turn (its danger was read when it stepped).
 *
 * **A worker does not walk into danger** (bot batch BP15; the user, 2026-11-17:
 * *"worker should stay home yes"*). A plan row whose hex a hostile could reach
 * within `workers.guardTurns` turns is refused, unless a guard holds the hex or
 * reaches it first (`threatenedTarget`). The worker takes the best row that is
 * safe, or works the hex it stands on, or sleeps, and `wakeIdleWorker` asks it
 * again next turn. A worker whose march ends on a threatened hex and that has
 * no safe row is told to stop (`cancelOrder`), so its march claim is released
 * for a worker that has a guard. BP13c found 26 of 98 step-backs were a worker
 * that left its town in the morning and stepped back the same turn.
 */
function workerChoice(
  state: GameState,
  player: Player,
  unit: Unit,
  ctx: ValueContext,
  ai: AiConfig,
  guarded: { threat: GuardThreat; job: GuardJob | null } | null,
  sitting?: BotSitting,
): UnitChoice | null {
  // **A worker at war goes home first** (§13.4). Asked before the improvement
  // plan is even built, and for two reasons: a hex it cannot live to finish is
  // worth nothing at all, and the user's own complaint was a worker that went on
  // ploughing inside somebody else's borders after a declaration. A worker whose
  // guard is coming (bot batch BP13) is covered, so only the war clause asks.
  const flight = civilianFlight(
    state,
    player,
    unit,
    civilianDanger(state, player, unit, guarded?.job != null ? guarded.job.soldier : civilianCover(state, player, unit)),
  );
  if (flight !== null) return flight;
  // Built here rather than hoisted for the whole turn because it is only these
  // few pieces that ask: a plan walked for every settler and scout as well would
  // be the map swept a dozen times a turn for nothing.
  const plan = buildImprovementPlan(state, player, ctx);
  const ranked = rankPlanFor(plan, state, unit, ctx);
  // The shortlist is two data numbers rather than a constant: how many entries a
  // town's craving folds, plus how many routes this bot will ever pay for.
  const shortlist = ranked.slice(0, Math.max(1, ai.workers.planTopN + ai.search.pathProbes));

  const tried: BotCandidate[] = [];
  let taken: { command: Command; summary: string; focus?: { col: number; row: number } } | null = null;
  let takenScore = 0;
  const budget = { used: 0 };

  // **The finalists are scored by their real walk** (step 5 of
  // `docs/plans/bot-decision-forecasts.md`). The list is in the order of the
  // straight-line estimate. A row that would not beat the best so far with no walk at
  // all needs no route.
  let best: { row: PlanRow; score: number; wait: number; at: number } | null = null;
  for (const row of shortlist) {
    const label = row.entry.label;
    if (best !== null && walklessScore(row) <= best.score) {
      tried.push({ label, score: row.score, chosen: false, terms: row.terms });
      continue;
    }
    const wait = workerTarget(state, player, unit, row.entry, ctx, budget, sitting);
    if (typeof wait === 'string') {
      tried.push(refused(label, wait));
      continue;
    }
    const { terms, score } = timedWalk(row, unit, wait, ctx);
    if (best === null || score > best.score) best = { row, score, wait, at: tried.length };
    tried.push({ label, score, chosen: false, terms });
  }
  if (best !== null) {
    const { row, score, wait } = best;
    const label = row.entry.label;
    tried[best.at]!.chosen = true;
    takenScore = score;
    const standing = row.entry.col === unit.col && row.entry.row === unit.row;
    if (standing) {
      const improvement = row.entry.improvement;
      taken = row.entry.repair
        ? { command: { type: 'repairImprovement', playerId: player.id, unitId: unit.id }, summary: label }
        : {
            command: { type: 'buildImprovement', playerId: player.id, unitId: unit.id, improvement },
            summary:
              `Lays ${improvementDef(improvement).name} where it stands: the best-scoring hex in reach at ` +
              `${round1(score)} a turn, and it is under its feet.`,
          };
    } else {
      taken = {
        command: {
          type: 'moveUnit',
          playerId: player.id,
          unitId: unit.id,
          target: { col: row.entry.col, row: row.entry.row },
        },
        summary:
          `Walks ${row.distance} hexes to (${row.entry.col},${row.entry.row}) for ${row.entry.label}: ` +
          `${round1(score)} a turn after a wait of ${wait} turns, the best of ${ranked.length} hexes the plan holds.`,
        focus: { col: row.entry.col, row: row.entry.row },
      };
    }
  }

  // **A forest or jungle worth clearing** (2026-12-28), when the timber and the
  // ground under it are worth more than the best row above.
  const chop = chopOrder(state, player, unit, ctx, plan, ranked, takenScore, sitting);
  if (chop !== null) {
    for (const row of tried) row.chosen = false;
    tried.push(chop.candidate);
    taken = chop;
  }

  if (taken !== null) {
    // **A worker whose guard is on the way stays where it is** this turn (bot
    // batch BP13): it works the hex it stands on, and a walk would take it off
    // the hex its soldier is marching to while a hostile could reach it.
    if (guarded !== null && guarded.job !== null && guarded.threat.turns <= 1 && taken.command.type === 'moveUnit') {
      const wait = standDown(
        state,
        unit,
        `Waits for ${unitLabel(guarded.job.soldier)}, which comes to guard it: ` +
          `${dangerWords(state, guarded.threat)} could take it on the road.`,
      );
      if (wait !== null) return wait;
    }
    const choice: UnitChoice = { command: taken.command, summary: taken.summary, candidates: tried };
    if (taken.focus !== undefined) choice.focus = taken.focus;
    return choice;
  }

  // **A march into danger is stopped** (bot batch BP15). A stand-down does not
  // cancel a march (`reaskTheMarch`), so a worker walking to a hex that is now
  // threatened, with no safe row to take instead, is told to stop. The march end
  // was its claim (`spadeClaims`), and stopping releases it, so a worker that has
  // a guard there may take the hex. It is asked again next turn.
  const end = marchEnd(unit);
  const endTile = end === null ? undefined : getTileAt(state.map, end.col, end.row);
  const endDanger = endTile === undefined ? null : threatenedTarget(state, player, ai, endTile, sitting);
  if (endDanger !== null) {
    tried.push(chosenAt('stop the march', tried.length));
    return {
      command: { type: 'cancelOrder', playerId: player.id, unitId: unit.id },
      summary:
        `Stops its march to (${end!.col},${end!.row}): ${dangerWords(state, endDanger)} could reach that hex, ` +
        'and no guard holds it. It is asked again next turn.',
      candidates: tried,
    };
  }

  return standDown(
    state,
    unit,
    'The plan has nothing this piece can reach.',
  );
}

/**
 * **The best hex this worker could clear**, as an order, or `null` when no chop
 * beats `bar`, the score of the best row of the improvement plan.
 *
 * The rows are `rankChops`' (`plan.ts`). The walk is held to the same two rules
 * as a walk to an improvement: no hex a hostile could reach, and no more routes
 * asked than `search.pathProbes`. The score is by the real walk (`timedWalk`).
 */
function chopOrder(
  state: GameState,
  player: Player,
  unit: Unit,
  ctx: ValueContext,
  plan: ImprovementPlan,
  ranked: ReturnType<typeof rankPlanFor>,
  bar: number,
  sitting?: BotSitting,
): { command: Command; summary: string; focus?: { col: number; row: number }; candidate: BotCandidate } | null {
  const elsewhere = (col: number, row: number): number =>
    Math.max(0, ranked.find((one) => one.entry.col !== col || one.entry.row !== row)?.score ?? 0);
  let best: { row: ChopRow; score: number; terms: ValueTerm[] } | null = null;
  let probes = 0;
  for (const row of rankChops(plan, state, player, unit, ctx, elsewhere)) {
    if (walklessScore(row) <= (best?.score ?? bar)) continue;
    let wait: number | null = 0;
    if (row.distance === 0) {
      if (chopError(state, unit.id) !== null) continue;
    } else {
      const tile = getTileAt(state.map, row.col, row.row);
      if (!tile || threatenedTarget(state, player, ctx.ai, tile, sitting) !== null) continue;
      if (probes >= ctx.ai.search.pathProbes) continue;
      probes++;
      wait = turnsToWork(state, player, unit, tile, ctx);
      if (wait === null) continue;
    }
    const timed = timedWalk(row, unit, wait, ctx);
    if (timed.score > (best?.score ?? bar)) best = { row, ...timed };
  }
  if (best === null) return null;
  const { row, score, terms } = best;
  const candidate: BotCandidate = { label: row.label, score, chosen: true, terms };
  if (row.distance === 0) {
    return {
      command: { type: 'chopFeature', playerId: player.id, unitId: unit.id },
      summary: `${row.label}: the timber and the ground under it are worth ${round1(score)} a turn.`,
      candidate,
    };
  }
  return {
    command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: { col: row.col, row: row.row } },
    summary: `Walks ${row.distance} hexes to (${row.col},${row.row}). ${row.label}, worth ${round1(score)} a turn after the walk.`,
    focus: { col: row.col, row: row.row },
    candidate,
  };
}

/**
 * A scout is told to range ahead once and then never thought about again — the
 * resolution re-aims it every turn (`marchExplorers`) until the search comes
 * back empty and the flag is dropped.
 *
 * `exploreTarget` is asked first so the order is only ever given when there is
 * somewhere to go: `setAutoExplore` would be *accepted* on a piece with nothing
 * left to find, and a bot that re-issued it every turn forever would fill the
 * log with orders that do nothing.
 */
function scoutCommand(state: GameState, player: Player, unit: Unit, sitting?: BotSitting): UnitChoice | null {
  if (unit.autoExplore !== true && autoExploreError(unit) === null) {
    const target = exploreTarget(state, unit);
    if (target !== null) {
      return {
        command: { type: 'setAutoExplore', playerId: player.id, unitId: unit.id, on: true },
        summary: 'Sets off to range ahead — the resolution re-aims it every turn until there is nothing left to chart.',
        candidates: [chosenAt('range ahead', 0)],
      };
    }
  }
  // Nothing left to chart: a scout is a soldier with better boots.
  return soldierCommand(state, player, unit, sitting);
}

/**
 * A soldier's questions, in order: **am I too hurt to be doing this**, **am I
 * walking with a settler** (bot batch BP11, `escortDuty`), is there
 * a favourable blow against the wild next door, is there one against a nation
 * this seat is at war with, **am I a bowman standing in the open**, is there a
 * camp to march on, am I standing in a town that wants holding. Failing all of
 * them, it digs in.
 *
 * **A peaceful seat still never attacks a nation**, and it is now belt and
 * braces: the aggressive arms are behind `military.aggression`, and the blow
 * itself is behind `previewCombat`, which refuses a strike on an empire this
 * one is not at war with. So a seat with an appetite and no declaration gets a
 * table full of the rules' own refusals rather than a war.
 *
 * **The three tactics of 2026-09-04 are three scored preferences, and each of
 * them is crude on purpose and says so.** They are placed rather than blended:
 *
 *   · `restAndHeal` goes **first**, because a piece that should be mending is
 *     not a piece that should be choosing between a camp and an escort. It
 *     declines to fire when the blow in front would kill or capture, which is
 *     the exception the ruling names, so the two blow arms below are reached in
 *     exactly the cases that are worth being hurt for.
 *   · the **ranged deferral** is inside `favourableBlow` rather than here,
 *     because it is a fact about one blow against one target and not about the
 *     piece: a spearman holds when a bowman of ours can hit the same hex and
 *     has not shot yet.
 *   · `screenMarch` sits directly **after** the blows and before every march,
 *     because a bowman with an enemy in sight has no business walking off to a
 *     camp — but a shot is always better than a step, so the blows come first.
 */
/** Keep essential jobs while replacing the local attack, retreat and hold branches. */
function tacticalUnitChoice(state: GameState, player: Player, unit: Unit, sitting?: BotSitting): UnitChoice | null | undefined {
  const ai = aiFor(player);
  if (ai.tactics.enabled <= 0 || !isFieldSoldier(unitDef(unit.type))) return undefined;
  // Most soldiers have no nearby engagement. Avoid building job plans for them.
  if (!state.units.some(enemy => atWar(state, player.id, enemy.ownerId) && isVisibleTo(state, player.id, enemy.col, enemy.row) &&
    tacticalDistance(state, unit, enemy) <= ai.tactics.radius) &&
    !state.cities.some(city => atWar(state, player.id, city.ownerId) && isVisibleTo(state, player.id, city.col, city.row) &&
      tacticalDistance(state, unit, city) <= ai.tactics.radius)) return undefined;
  const escorts = escortPlan(state, player, sitting).bySoldier;
  const guards = guardPlan(state, player, sitting).bySoldier;
  if (escorts.has(unit.id) || guards.has(unit.id)) return undefined;
  const ours = state.units.filter(piece => piece.ownerId === player.id);
  const excluded = ours.filter(piece => escorts.has(piece.id) || guards.has(piece.id) || !isFieldSoldier(unitDef(piece.type))).map(piece => piece.id);
  const locked = ours.filter(piece => !isRedundant(state, player, piece) || unrestTownHeldBy(state, player, piece) !== null).map(piece => piece.id);
  // A ready ranged attack can soften a target before the melee unit acts.
  // Reuse that archer's own assessment, rather than searching group sequences.
  let plan: ReturnType<typeof cachedTacticalPlan> = null;
  if (ai.tactics.perUnit > 0 && !isRanged(unitDef(unit.type))) {
    for (const friend of ours) {
      if (excluded.includes(friend.id) || !isRanged(unitDef(friend.type)) || friend.movesLeft <= 0 || friend.hasAttacked ||
          tacticalDistance(state, unit, friend) > ai.tactics.radius) continue;
      const range = attackRange(state, friend);
      if (!state.units.some(enemy => atWar(state, player.id, enemy.ownerId) && isVisibleTo(state, player.id, enemy.col, enemy.row) &&
          tacticalDistance(state, friend, enemy) <= range)) continue;
      const ready = cachedTacticalPlan(state, player.id, friend.id, ai, { excluded, locked });
      if (ready?.action.kind === 'attack') { plan = ready; break; }
    }
  }
  // A piece of an army that is pushing plans for the town the army is pushing on.
  const push = campaignPlan(state, player, unit);
  const siege = push !== null && push.pushing ? push.target.id : undefined;
  plan ??= cachedTacticalPlan(state, player.id, unit.id, ai, { excluded, locked, siege });
  if (plan === null) return undefined;
  const command = plan.action.command;
  if (command === null) return null;
  const actor = state.units.find(piece => piece.id === plan!.action.unitId) ?? unit;
  return {
    command, subject: unitLabel(actor),
    tacticalOrigin: { col: unit.col, row: unit.row },
    summary: ai.tactics.perUnit > 0
      ? 'Ranks nearby positions and attacks, including estimated enemy damage. Executes the first action and checks the actual result.'
      : `Compares attacking, moving and holding with a feasible enemy reply. Plans ${plan.sequence.length} local actions and executes the first.`,
    candidates: plan.candidates, focus: plan.action.to,
  };
}

/**
 * **Burn the enemy improvement this soldier stands on**, or `null`.
 *
 * Until 2026-12-28 no bot ever pillaged. A pillage costs one movement, pays gold
 * and heals the raider, so it is worth doing in two cases:
 *
 *   · the soldier has movement for its own work afterwards;
 *   · the soldier is hurt by at least what the pillage heals. It then pillages with
 *     its last movement, in place of a blow.
 *
 * It is asked before `soldierCommand`, and a soldier with movement left is asked
 * again after the pillage, so the raid never replaces a march or a blow that the
 * movement still allows. A hex with only a road is left alone: the army
 * marches on that road.
 */
function raidCommand(state: GameState, player: Player, unit: Unit): UnitChoice | null {
  const tile = getTileAt(state.map, unit.col, unit.row);
  if (!tile) return null;
  const work = pillageableImprovement(tile);
  if (work === undefined || tileOwnerPlayerId(state, tile.col, tile.row) === null) return null;
  if (pillageError(state, unit.id) !== null) return null;
  const hurt = unitMaxHp(unit, unitHealthBonus(state, unit.ownerId)) - unit.hp;
  const healed = Math.min(hurt, RULES.improvements.pillageHeal);
  if (unit.movesLeft <= 1 && hurt < RULES.improvements.pillageHeal) return null;
  const terms: ValueTerm[] = [
    { label: 'gold from the pillage', value: RULES.improvements.pillageGold },
    { label: 'hit points it restores', value: healed },
  ];
  const name = improvementDef(work).name;
  return {
    command: { type: 'pillage', playerId: player.id, unitId: unit.id },
    summary: `Pillages the ${name} it stands on: gold for us, and a loss for the enemy.`,
    candidates: [{ label: `pillage the ${name}`, score: foldTerms(terms), chosen: true, terms }],
    focus: { col: tile.col, row: tile.row },
  };
}

function soldierCommand(
  state: GameState,
  player: Player,
  unit: Unit,
  sitting?: BotSitting,
): UnitChoice | null {
  const ai = aiFor(player);
  const tactical = tacticalUnitChoice(state, player, unit, sitting);
  if (tactical !== undefined) return tactical;
  const resting = restAndHeal(state, player, unit);
  // A hurt piece already dug in on its own ground is mending: nothing to send,
  // and no arm below may call it out (bot batch BP16).
  if (resting === 'resting') return null;
  if (resting !== null) return resting;
  // **And the other half of it** (2026-09-15): the piece that is too hurt to be
  // swinging and is standing in somebody else's fields walks home rather than
  // pressing. Beside the rest arm rather than below the blows for the rest arm's
  // reason — a piece that should be mending is not a piece that should be
  // choosing between a wall and a camp — and it makes the same exception, so the
  // blow arms below are still reached in exactly the cases worth being hurt for.
  const pullOut = fallBackAndHeal(state, player, unit);
  if (pullOut !== null) {
    return {
      command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: pullOut.at },
      summary: pullOut.summary,
      candidates: pullOut.candidates,
      focus: pullOut.at,
    };
  }
  // **The escort** (bot batch BP11), after the two heal arms and before every
  // blow and march: a soldier walking with a settler stays with it, and one the
  // escort plan sends to a settler walks there. A blow that wins advances the
  // piece off the settler's hex, and a march to a camp leaves the settler
  // alone, which is how the wild took them. See `escortPlan`.
  const escort = escortDuty(state, player, unit, sitting);
  if (escort !== null) return escort;
  // **The guard** (bot batch BP13), right after the escort and for its reason:
  // a soldier sent to a worker in danger is not called away to a camp or a
  // fight while the danger stands. See `guardPlan`.
  const guard = guardDuty(state, player, unit, sitting);
  if (guard !== null) return guard;
  // **The campaign, re-read from the board** (§13.3). Asked here rather than
  // beside the march below because the *blow* needs it too: a piece at the walls
  // of the town its army is pushing on weighs its exchange at the siege appetite
  // rather than at its seat's temperament, and that is a fact about where the
  // piece is standing, which nothing downstream of the blow could tell it.
  const plan = campaignPlan(state, player, unit);
  // Every blow both arms weigh is filed here, so that a piece which ends up
  // digging in can still print what it looked at — a held blow is a decision.
  const strikes: StrikeReview = { candidates: [], deferredToRanged: false };
  const weighed = strikes.candidates;
  // **The garrison of a town in unrest stays in the gate** (batch WC1,
  // `docs/flags.md` (rrrrrr) part 1: *"bots keep a garrison in a captured town
  // until it is pacified"*). Every march below already leaves a piece that is
  // holding its town where it is (`isRedundant`), but a close-quarters kill
  // advances the killer onto the hex it emptied, which would carry the garrison
  // out and leave the town settling slower and raising rebels. So a melee piece
  // holding a town in unrest strikes nothing next door; a bow still shoots,
  // because a bow does not move.
  const holding = unrestTownHeldBy(state, player, unit);
  const stays = holding !== null && !isRanged(unitDef(unit.type));
  if (stays) {
    weighed.push(
      refused(
        'strike next door',
        `it holds ${holding.name}, a town in unrest, and a kill would carry it out of the gate`,
      ),
    );
  }
  // Compare targets together while preserving the different assault thresholds.
  const strike = stays ? null : favourableBlow(state, player, unit, strikes, {
    wild: campAssault(state, player, unit),
    rival: plan !== null && plan.pushing
      ? { appetite: ai.war.siegeExchange, at: plan.target, within: ai.war.siegeWithin }
      : undefined,
  });
  if (strike !== null) {
    return {
      command: { type: 'attack', playerId: player.id, unitId: unit.id, target: strike.at },
      summary: strike.summary,
      candidates: strike.candidates,
      focus: strike.at,
    };
  }
  if (strikes.heldForRisk) {
    const hold = standDown(state, unit, 'Holds because the counterattack risk outweighs the available attack value.');
    if (hold !== null) {
      hold.candidates = [...weighed, {
        label: 'keep position', score: 0, chosen: true,
        terms: [{ label: 'No damage spent on an attack', value: 0 }],
      }];
    }
    // A unit already fortified can have no new order. It must still stop here,
    // rather than follow a campaign march out of the position it chose to keep.
    return hold;
  }
  if (strikes.heldScreen) {
    const hold = standDown(state, unit,
      'Keeps its position in front of a ranged unit that can continue firing at the raider.');
    if (hold !== null) hold.candidates = [...weighed, ...hold.candidates];
    return hold;
  }
  // **The screen**, before every march: a bowman with a hostile in sight looks
  // for a hex with one of our spearmen between it and the trouble.
  const screen = screenMarch(state, player, unit);
  if (screen !== null) {
    return {
      command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: screen.at },
      summary: screen.summary,
      candidates: screen.candidates,
      focus: screen.at,
    };
  }
  const defence = projectionDefence(state, player, unit, aiFor(player));
  if (defence === 'hold') return standDown(state, unit, 'Defend the Projection city until the final turn.');
  if (defence !== null) return {
    command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: defence },
    summary: 'Move into the defence area around the Projection city.',
    candidates: [chosenAt('defend Projection', 0)], focus: defence,
  };
  const camp = campMarch(state, player, unit, sitting);
  if (camp === 'hold') {
    // **At a camp's door** (batch BP8): the piece is part of the force and holds
    // there until the force is whole. Every town is held, so no town needs it.
    const hold = standDown(
      state,
      unit,
      'Holds at the door of a camp: it is part of the force there, and the blow was weighed above.',
    );
    if (hold !== null && weighed.length > 0) hold.candidates = [...weighed, ...hold.candidates];
    return hold;
  }
  if (camp !== null) {
    return {
      command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: camp.at },
      summary: camp.summary,
      candidates: camp.candidates,
      focus: camp.at,
    };
  }
  const home = undefendedCity(state, player, unit);
  if (home !== null) {
    return {
      command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: home.at },
      summary: home.summary,
      candidates: home.candidates,
      focus: home.at,
    };
  }
  // The campaign comes **after** the towns are seen to, which is the whole of
  // the restraint a seat at war still keeps: `campaignMarch` asks the same two
  // guards the camp hunt does, and `campaignPlan` asked them before it read
  // anything at all.
  const push = campaignMarch(state, player, unit, plan);
  if (push !== null) {
    return {
      command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: push.at },
      summary: push.summary,
      candidates: push.candidates,
      focus: push.at,
    };
  }
  // **The held blow prints here.** A piece that stood down having declined a
  // deferred exchange has to say so, or the ranged deferral is exactly the
  // silent refusal a printed charge exists not to be.
  const stand = standDown(
    state,
    unit,
    holding !== null
      ? `Holds ${holding.name}, a town of ours in unrest, until it is pacified: a soldier inside ` +
        'settles it faster and keeps rebels from rising.'
      : strikes.deferredToRanged
        ? 'A bowman of ours can take the same target and has not shot yet, so this piece holds; ' +
          'no camp near a town worth marching on, and every town is held.'
        : 'No favourable blow next door, no camp near a town worth marching on, and every town is held.',
  );
  if (stand !== null && weighed.length > 0) stand.candidates = [...weighed, ...stand.candidates];
  return stand;
}

/**
 * Does this route end on this goal? `findPathToFirst` hands back the route to
 * the first goal of a list that has one, so the goals before that one are the
 * goals a loop of `findPath` would have refused, and the goal the route ends on
 * is the one it would have taken (bot batch BP9, fault 2).
 */
function routeEndsOn(route: readonly { col: number; row: number }[] | null, goal: Tile): boolean {
  if (route === null || route.length === 0) return false;
  const last = route[route.length - 1]!;
  return last.col === goal.col && last.row === goal.row;
}

/** A hex this piece was told to act on, with the reasoning that named it. */
interface UnitTarget {
  at: { col: number; row: number };
  summary: string;
  candidates: BotCandidate[];
}

/**
 * Fortified archers can fire without leaving their defensive positions. They
 * must not depend on a camp march or a war against another nation to act.
 *
 * It takes the sitting so that the escort and guard plans are read once. Without it
 * each archer built both plans again: on a saved board of 437 units, 29 seconds
 * passed before the first order of a turn (2026-12-28).
 */
function fortifiedRangedAttack(state: GameState, player: Player, sitting?: BotSitting): BotDecision | null {
  for (const unit of state.units) {
    if (unit.ownerId !== player.id || unit.fortified === undefined) continue;
    if (!isRanged(unitDef(unit.type)) || unit.movesLeft <= 0 || unit.hasAttacked === true) continue;
    if (aiFor(player).tactics.enabled > 0) {
      // This early interrupt handles nearby shots. Campaign and defense jobs
      // handle repositioning distant units when their normal priority is reached.
      const range = attackRange(state, unit);
      if (!state.units.some(enemy => atWar(state, player.id, enemy.ownerId) && isVisibleTo(state, player.id, enemy.col, enemy.row) &&
        tacticalDistance(state, unit, enemy) <= range) &&
        !state.cities.some(city => atWar(state, player.id, city.ownerId) && isVisibleTo(state, player.id, city.col, city.row) &&
          tacticalDistance(state, unit, city) <= range)) continue;
    }
    const tactical = tacticalUnitChoice(state, player, unit, sitting);
    if (tactical !== undefined) {
      if (tactical !== null) return { kind: 'unitOrder', ...tactical, subject: tactical.subject ?? unitLabel(unit) };
      continue;
    }
    if (restAndHeal(state, player, unit) !== null) continue;
    const review: StrikeReview = { candidates: [], deferredToRanged: false };
    const strike = favourableBlow(state, player, unit, review);
    if (strike === null) continue;
    return {
      kind: 'unitOrder',
      command: { type: 'attack', playerId: player.id, unitId: unit.id, target: strike.at },
      subject: unitLabel(unit),
      summary: `Fires from its defensive position. ${strike.summary}`,
      candidates: strike.candidates,
      focus: strike.at,
    };
  }
  return null;
}

/** Keep considered attacks so a unit that holds can explain the reason. */
interface StrikeReview {
  candidates: BotCandidate[];
  deferredToRanged: boolean;
  heldScreen?: boolean;
  heldForRisk?: boolean;
}

interface AssaultThreshold {
  appetite: number;
  at: { col: number; row: number };
  within: number;
}

/**
 * Compare legal targets through the shared combat calculation's risk bounds.
 * Keep the existing exchange and ranged-first guards. Among accepted attacks,
 * value damage, target removal and survival rather than taking the first one.
 *
 * Finishing a target needs its own value because damage stops at remaining
 * health. Otherwise a full-health target can outrank a nearly defeated unit
 * that could still attack next turn. Certain city captures also receive the
 * existing city preference. No unseen target enters this scan.
 *
 * Map order breaks equal scores. A single scan gives the spectator every
 * candidate and avoids a second search just for city captures.
 */
function favourableBlow(
  state: GameState,
  player: Player,
  unit: Unit,
  review: StrikeReview,
  assaults?: { wild?: AssaultThreshold; rival?: AssaultThreshold },
): UnitTarget | null {
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  const ai = aiFor(player);
  const shoots = isRanged(unitDef(unit.type));
  const tried = review.candidates;
  let best: { target: UnitTarget; row: BotCandidate } | null = null;
  for (const near of mapRange(state.map, tileHex(here), attackRange(state, unit))) {
    if (near.col === unit.col && near.row === unit.row) continue;
    const wild = holdsWild(state, player, near);
    if (!wild && !holdsRival(state, player, near)) continue;
    const ordinary = Math.max(0, Math.min(1, wild ? ai.military.wildAggression : ai.military.aggression));
    const siege = wild ? assaults?.wild : assaults?.rival;
    const siegeHex = siege === undefined ? null : getTileAt(state.map, siege.at.col, siege.at.row);
    const besieging =
      siege !== undefined &&
      siegeHex !== undefined &&
      siegeHex !== null &&
      wrappedDistance(state.map, tileHex(siegeHex), tileHex(near)) <= siege.within;
    const appetite = besieging
      ? Math.max(0, Math.min(1, siege!.appetite))
      : ordinary;
    const label = `strike (${near.col},${near.row})`;
    const preview = previewCombatRisk(state, unit.id, { col: near.col, row: near.row });
    if (!preview.ok) {
      tried.push(refused(label, preview.error ?? 'the rules refuse the blow'));
      continue;
    }
    const kills = preview.defenderHp <= preview.damageToDefender;
    // **What no deferral survives**: a blow that finishes the thing. Kill,
    // capture of a civilian, capture of a town — the preview's own three words,
    // asked here so the heal arm and the ranged deferral share one reading of
    // "this is worth doing whatever else is true".
    const certainCity = preview.capturesCity ||
      (preview.capturesCityOnKill && preview.damageToDefenderMin >= preview.defenderHp);
    const decisive = kills || preview.capturesUnit || preview.capturesCity || preview.plundersUnit;
    // **Ranged before melee** (ruled 2026-09-04). A spearman holds when a bowman
    // of ours can hit the same hex and has not shot yet: the archer's blow costs
    // this empire nothing in return, so spending a melee piece's turn — and its
    // hit points — on a target the bow will take anyway is the exchange nobody
    // should make. It is a *charge on the candidate* rather than a silent skip,
    // for `scoutGlutPenalty`'s reason: a reader of the feed has to see the hold.
    const defer = !shoots && !decisive ? rangedFriendReady(state, player, unit, near) : null;
    const floor = Math.max(0, besieging ? ai.military.siegeStrikeFloor : ai.military.strikeFloor);
    const bar = preview.damageToAttacker * Math.max(floor, 1 - appetite);
    // Damage is already capped by the health actually available. Add the
    // removal value separately so a finishing hit can beat a larger wound.
    const terms: ValueTerm[] = [
      { label: `${preview.damageToDefender} damage dealt (defender on ${preview.defenderHp})`, value: preview.damageToDefender },
      { label: `${preview.damageToAttacker} damage taken`, value: preview.damageToAttacker, op: 'sub' },
    ];
    if (preview.damageToAttackerMax > 0) {
      terms.push({
        label: `Worst counter: ${preview.damageToAttackerMax} damage against ${preview.attackerHp} health`, value: 0,
      });
    }
    if (kills || preview.capturesUnit || preview.plundersUnit || certainCity) {
      terms.push({
        label: certainCity ? 'Certain city capture' : kills ? 'Predicted unit kill' : 'Civilian capture or trade plunder',
        value: ai.military.targetRemovalValue,
      });
    }
    if (certainCity && preview.damageToAttackerMax < preview.attackerHp) {
      terms.push({ label: 'Extra value for a certain city capture', value: ai.military.cityCaptureValue });
      const town = cityAt(state, near.col, near.row);
      if (town) {
        const charge = captureHappinessCost(state, player.id, town, ai);
        if (charge > 0) terms.push({ label: `Yield loss from taking ${town.name} as a puppet`, value: charge, op: 'sub' });
      }
    }
    if (preview.damageToAttackerMax >= preview.attackerHp) {
      terms.push({ label: 'The counter forecast can kill this unit', value: ai.military.counterLossCost, op: 'sub' });
    }
    if (defer !== null) {
      review.deferredToRanged = true;
      terms.push({
        label: `${unitLabel(defer)} can hit it and has not shot yet — the melee piece holds`,
        value: ai.military.rangedDeferral,
        op: 'sub',
      });
    }
    const exchange: BotCandidate = {
      label,
      score: foldTerms(terms),
      chosen: false,
      terms,
    };
    // **The bar the exchange has to clear**, loosened by the seat's appetite and
    // **floored** by `military.strikeFloor` in the field (ruled 2026-09-15):
    // appetite may buy a keener seat, never a losing trade. At a floor of 1 the
    // sentence is the ruling's own — strike when the forecast is favourable, and
    // not otherwise — and everything the appetite still does happens above it.
    //
    // The floor is the **field's** and not the push's: the pieces screening a
    // town are what an army trades down to break, and `war.siegeExchange` is the
    // number that says how far. What a push may not do is walk melee into the
    // walls themselves, which is the clause below rather than this bar.
    // At the walls the floor is `military.siegeStrikeFloor` (E1a) — nought,
    // the old rule, lets the siege appetite be the whole bar.
    // **The blow nobody should make** (the same ruling): a melee piece walking at
    // a town, or at a dug-in piece on ground that pays it, and coming off worse.
    // A bow and a siege engine take no blow back, so they clear this by
    // construction and go first; the swordsman waits for them, or for the walls
    // to come down. Decisive blows are never held — a kill, a capture, a town
    // taken is worth being hurt for, which is the exception every stand-down in
    // this file already makes.
    const hard =
      preview.cityPhase !== undefined || (preview.fortifyBonus > 0 && preview.terrainBonus > 0);
    const heldBack =
      !decisive &&
      hard &&
      !shoots &&
      preview.damageToDefender < preview.damageToAttacker * Math.max(0, ai.military.hardTargetMargin);
    if (heldBack) {
      exchange.rejected = 'The melee exchange is below the defended-target threshold.';
      terms.push({
        label:
          preview.cityPhase !== undefined
            ? `${preview.defenderName} is behind walls and this blow deals ${preview.damageToDefender} for ${preview.damageToAttacker} — the ranged pieces go first`
            : `${preview.defenderName} is dug in on ground that pays it and this blow deals ${preview.damageToDefender} for ${preview.damageToAttacker} — the ranged pieces go first`,
        value: ai.military.rangedDeferral,
        op: 'sub',
      });
      exchange.score = foldTerms(terms);
      tried.push(exchange);
      continue;
    }
    // **A wounded veteran stays out of a fight it is likely to lose** (batch
    // WC3, `docs/flags.md` (rrrrrr) part 3). Asked after the walls clause and
    // before every appetite, so neither the seat's temperament nor the siege
    // appetite can spend a ranked piece. A decisive blow is never held, for the
    // reason every stand-down in this file gives. See `woundedVeteranHolds`.
    const caution = decisive ? null : woundedVeteranHolds(player, unit, preview);
    if (caution !== null) {
      exchange.rejected = caution;
      terms.push({ label: caution, value: ai.military.rangedDeferral, op: 'sub' });
      exchange.score = foldTerms(terms);
      tried.push(exchange);
      continue;
    }
    if (defer !== null) {
      exchange.rejected = 'Waits for an available ranged attack.';
      tried.push(exchange);
      continue;
    }
    const screen = !shoots && !decisive && !besieging && wild && ai.military.screenHoldExchange > 0
      ? rangedUnitBehind(state, player, unit, near)
      : null;
    const screenBar = preview.damageToAttacker * ai.military.screenHoldExchange;
    if (screen !== null && preview.damageToDefender <= screenBar) {
      exchange.rejected = 'Keeps the melee screen in place.';
      review.heldScreen = true;
      terms.push({
        label: `Protects ${unitLabel(screen)}: requires more than ${round1(screenBar)} damage to leave the defensive line`,
        value: Math.max(0, screenBar - preview.damageToAttacker),
        op: 'sub',
      });
      exchange.score = foldTerms(terms);
      tried.push(exchange);
      continue;
    }
    if (decisive || preview.damageToDefender > bar) {
      tried.push(exchange);
      // Preserve deliberate, nonfatal siege trades. The survival penalty can
      // refuse a lethal gamble without changing the ranking of safe targets.
      if ((certainCity || preview.damageToAttackerMax >= preview.attackerHp) && exchange.score < 0) {
        exchange.rejected = 'Holding has a better score.';
        review.heldForRisk = true;
        continue;
      }
      if (best !== null && exchange.score <= best.row.score) continue;
      const target: UnitTarget = {
        at: { col: near.col, row: near.row },
        summary: preview.capturesCity || preview.capturesUnit
          ? `Captures ${preview.defenderName}.`
          : kills
          ? `The midpoint forecast finishes the target: ${preview.damageToDefender} damage against ${preview.defenderHp} health.`
          : besieging
            ? `The force is at the walls: ${preview.damageToDefender} dealt against ${preview.damageToAttacker} ` +
              `taken, and a push asks only for more than ${round1(bar)}.`
            : appetite > 0
              ? `An exchange this seat will take: ${preview.damageToDefender} dealt against ${preview.damageToAttacker} ` +
                `taken, and its appetite of ${round1(appetite)} asks only for more than ${round1(bar)}.`
              : `A favourable exchange: ${preview.damageToDefender} dealt against ${preview.damageToAttacker} taken.`,
        candidates: tried,
      };
      best = { target, row: exchange };
      continue;
    }
    exchange.rejected = `Damage must exceed the attack threshold of ${round1(bar)}.`;
    tried.push(exchange);
  }
  if (best === null) return null;
  best.row.chosen = true;
  return best.target;
}

/**
 * **Why a wounded ranked piece should not take this blow**, as the line the
 * candidate prints, or `null` when the blow is not one it should refuse (batch
 * WC3, `docs/flags.md` (rrrrrr) part 3: *"bots keep damaged veterans out of
 * fights they are likely to lose"*).
 *
 * A light touch, and every clause says how light:
 *
 *   · **ranked**: the piece holds a rank (`rankOf`). An unranked piece is
 *     weighed exactly as before this batch;
 *   · **wounded**: it is below `military.veteranCautionBelow` of its own
 *     maximum health, read off the forecast, which already uses the piece's
 *     own maximum. Nought turns the clause off;
 *   · **likely to lose**: the forecast's worst roll of the counter-blow would
 *     kill it, or the blow deals no more than it takes at the midpoint. That
 *     is the plain "deal more than you take" rule with no appetite, so a
 *     warmonger's temperament and the siege appetite cannot loosen it.
 *
 * The caller never asks it of a decisive blow, so a wounded veteran still
 * finishes a piece it can kill. Nothing here moves a piece away from danger;
 * the rest and withdraw arms do that for every hurt piece alike.
 */
function woundedVeteranHolds(player: Player, unit: Unit, preview: CombatForecast): string | null {
  const rank = rankOf(unit);
  if (rank === null) return null;
  if (preview.attackerMaxHp <= 0) return null;
  const below = aiFor(player).military.veteranCautionBelow;
  if (preview.attackerHp / preview.attackerMaxHp >= below) return null;
  const couldDie = preview.damageToAttackerMax >= preview.attackerHp;
  const losing = preview.damageToDefender <= preview.damageToAttacker;
  if (!couldDie && !losing) return null;
  const who = `a wounded ${rankName(rank)} on ${preview.attackerHp} of ${preview.attackerMaxHp} hit points`;
  return couldDie
    ? `${who} could die to the counter-blow — this seat keeps its veterans out of a fight they could lose`
    : `${who} would deal ${preview.damageToDefender} for ${preview.damageToAttacker} — this seat keeps its veterans out of a fight they are losing`;
}

/**
 * A bowman of this empire that could hit this hex **and has not acted yet**, or
 * `null` — the ranged deferral's whole reading.
 *
 * "Could hit" is asked of `previewCombat`, which is the same plan the reducer
 * resolves: the range, the line of sight, the one-blow-a-turn rule and the war
 * are all already in the answer, so there is no second opinion here about what a
 * bow can reach. "Has not acted" is the two facts a fired shot leaves behind —
 * `hasAttacked`, and an allowance that is gone.
 *
 * Iterates `state.units` in array order, which is log order, so the archer this
 * names is the same archer on every machine.
 */
function rangedFriendReady(
  state: GameState,
  player: Player,
  attacker: Unit,
  target: Tile,
): Unit | null {
  for (const other of state.units) {
    if (other.ownerId !== player.id) continue;
    if (other.id === attacker.id) continue;
    if (!isRanged(unitDef(other.type))) continue;
    if (other.hasAttacked) continue;
    if (other.movesLeft <= 0) continue;
    if (previewCombat(state, other.id, { col: target.col, row: target.row }).ok) return other;
  }
  return null;
}

/**
 * A healthy ranged unit behind this melee unit can keep firing next turn.
 * The simulation's hypothetical preview checks range, sight and combat rules
 * without changing the real unit's spent movement or attack flag.
 */
function rangedUnitBehind(state: GameState, player: Player, screen: Unit, target: Tile): Unit | null {
  const here = getTileAt(state.map, screen.col, screen.row);
  if (here === undefined) return null;
  const from = tileHex(here);
  const threat = tileHex(target);
  const screenDistance = wrappedDistance(state.map, from, threat);
  const healBelow = aiFor(player).military.healBelowHealth;
  for (const other of state.units) {
    if (other.ownerId !== player.id || !isRanged(unitDef(other.type))) continue;
    const at = getTileAt(state.map, other.col, other.row);
    if (at === undefined) continue;
    if (wrappedDistance(state.map, from, tileHex(at)) > 1) continue;
    if (wrappedDistance(state.map, tileHex(at), threat) <= screenDistance) continue;
    if (other.hp / unitMaxHp(other, unitHealthBonus(state, player.id)) < healBelow) continue;
    if (previewCombat(state, other.id, target, { from: other }).ok) return other;
  }
  return null;
}

/**
 * **A hurt piece digs in and mends**, or `null` when it has no business resting
 * (ruled 2026-09-04: *"try to heal units that are weak"*).
 *
 * Three clauses, and the crudeness is in all three:
 *
 *   · **Below `military.healBelowHealth` of its own maximum** — the piece's,
 *     through `unitMaxHp`, so a stamped legion is measured against the ten
 *     points its law gave it rather than against the roster's figure. The
 *     empire's own figure goes in with it (`unitHealthBonus`, batch R2's iron
 *     bonus): without it a bot with iron reads every piece as a larger share of
 *     full than it is and rests one notch later than its dial says.
 *   · **Standing on ground this empire owns.** That is the whole of "in safe
 *     territory" in v1, and the honest deferral is that a piece hurt *deep in a
 *     rival's fields* does not retreat — it goes on fighting, because walking it
 *     home wants an operational plan this bot does not have. Written down rather
 *     than guessed at.
 *   · **Unless the blow in front of it would finish something.** A piece on four
 *     hit points that can kill a raider takes the raider; the exception is the
 *     ruling's own, and `decisiveBlowAt` asks the simulation's forecast for it
 *     rather than estimating.
 *
 * The verb is `fortify`, which is the only thing it could be: a fortified piece
 * spends no movement, and a piece that spent no movement is *rested*, which is
 * exactly what `healUnits` (`turn.ts`) pays the mend to. So "heal" is not a
 * separate order in this game — digging in **is** the heal, and it buys a
 * defence bonus on the way. The known cost of that is the one every stand-down
 * in this file already pays: a fortified piece stops asking for orders until
 * something breaks the trench.
 *
 * **A piece that is already dug in answers `'resting'`** (bot batch BP16, the
 * audit's T4). It is mending already, so the arm has no command to send, but
 * it must still stop the arms below it. Before BP16 this arm answered `null`
 * for it, because `fortifyError` refuses "already fortified". The hunt and the
 * campaign then called the piece out (`wakeTheHunt`, `wakeTheCampaign`), and
 * the fall-back walked it home again (`fallBackAndHeal`): 82 of the 240 orders
 * on seed 999 that flipped back to an earlier target within three turns.
 */
function restAndHeal(state: GameState, player: Player, unit: Unit): UnitChoice | 'resting' | null {
  const ai = aiFor(player);
  const maxHp = unitMaxHp(unit, unitHealthBonus(state, unit.ownerId));
  if (maxHp <= 0) return null;
  const share = unit.hp / maxHp;
  if (share >= ai.military.healBelowHealth) return null;
  if (tileOwnerPlayerId(state, unit.col, unit.row) !== player.id) return null;
  // **Never on the water** (`docs/flags.md` (xxxxxx) part 2): a land piece at
  // sea comes ashore first, through the stand-down arm, and mends there.
  const ground = getTileAt(state.map, unit.col, unit.row);
  if (ground !== undefined && isWaterTerrain(ground.terrain) && !isNaval(unitDef(unit.type))) return null;
  const decisive = decisiveBlowAt(state, player, unit);
  if (decisive !== null) return null;
  if (isFortified(unit)) return 'resting';
  if (fortifyError(unit, state) !== null) return null;
  const terms: ValueTerm[] = [
    {
      label: `${unit.hp} of ${maxHp} hit points, and this seat rests below ${round1(ai.military.healBelowHealth * 100)}%`,
      value: maxHp - unit.hp,
    },
    { label: '(on this empire’s own ground, and a rested piece mends)', value: 0 },
  ];
  return {
    command: { type: 'fortify', playerId: player.id, unitId: unit.id },
    summary:
      `Too hurt to be swinging: ${unit.hp} of ${maxHp} hit points, on ground this empire holds, ` +
      'and no finishing attack is safe from the counterattack. Digs in and mends.',
    candidates: [{ label: 'dig in and mend', score: foldTerms(terms), chosen: true, terms }],
  };
}

/**
 * **A hurt piece in the field walks home**, or `null` (ruled 2026-09-15,
 * `docs/flags.md` (nnnnn): *"a hurt piece falls back to heal rather than
 * presses"*).
 *
 * `restAndHeal`'s other half, and the deferral that arm wrote down when it
 * shipped: *"a piece hurt deep in a rival's fields does not retreat — it goes on
 * fighting, because walking it home wants an operational plan this bot does not
 * have"*. There is an operational plan now — the campaign has a muster and this
 * empire has towns — so the piece that is too hurt to be swinging and is
 * standing on somebody else's ground marches at the nearest town of its own
 * instead of pressing. It mends when it arrives, through the arm above.
 *
 * Three clauses, and two of them are `restAndHeal`'s word for word:
 *
 *   · **below `military.withdrawBelowHealth`** of its own maximum. Lower than
 *     the rest threshold on purpose: a piece pulls out of a fight later than it
 *     declines to start one;
 *   · **not on ground this empire owns** — on its own fields it digs in, which
 *     is the arm above and a better answer, because a fortified piece mends and
 *     holds the ground at the same time;
 *   · **unless the blow in front of it would finish something** — the ruling's
 *     own exception, asked of the simulation's forecast through `decisiveBlowAt`
 *     exactly as the rest arm asks it.
 *
 * The town is named by the road rather than by the crow (`findPath`), and a
 * piece with no road home simply has none of this: it falls through to the arms
 * below and fights where it stands.
 */
function fallBackAndHeal(state: GameState, player: Player, unit: Unit): UnitTarget | null {
  const ai = aiFor(player);
  const maxHp = unitMaxHp(unit, unitHealthBonus(state, unit.ownerId));
  if (maxHp <= 0) return null;
  if (unit.hp / maxHp >= ai.military.withdrawBelowHealth) return null;
  if (tileOwnerPlayerId(state, unit.col, unit.row) === player.id) return null;
  if (decisiveBlowAt(state, player, unit) !== null) return null;
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  const from = tileHex(here);
  const homes: { city: City; distance: number }[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    homes.push({ city, distance: wrappedDistance(state.map, from, tileHex(tile)) });
  }
  homes.sort((a, b) => a.distance - b.distance || a.city.id - b.city.id);
  const tried: BotCandidate[] = [];
  for (const entry of homes.slice(0, Math.max(1, ai.search.pathProbes))) {
    const label = `${entry.city.name}, ${entry.distance} hexes off`;
    // **The town or a hex beside it**, which is `standingsNear`'s whole job: a
    // town with its own garrison already standing in it is a hex the stacking
    // cap will not let a second soldier rest on, and a retreat that could only
    // aim at the middle of a held town would be a retreat that never happens.
    const goals = standingsNear(state, unit, { col: entry.city.col, row: entry.city.row }, 1, false);
    let goal: { col: number; row: number } | null = null;
    for (const tile of goals.slice(0, Math.max(1, ai.search.pathProbes))) {
      if (findPath(state, unit, tile) === null) continue;
      goal = { col: tile.col, row: tile.row };
      break;
    }
    if (goal === null) {
      tried.push(refused(label, 'no road home'));
      continue;
    }
    const terms: ValueTerm[] = [
      {
        label: `${unit.hp} of ${maxHp} hit points, and this seat pulls a piece out below ${round1(ai.military.withdrawBelowHealth * 100)}%`,
        value: maxHp - unit.hp,
      },
      { label: `${entry.distance} hexes back to ${entry.city.name}`, value: entry.distance, op: 'sub' },
    ];
    tried.push({ label, score: foldTerms(terms), chosen: true, terms });
    return {
      at: goal,
      summary:
        `Too hurt to be out here: ${unit.hp} of ${maxHp} hit points on ground this empire does not hold, ` +
        `and no finishing attack is safe from the counterattack. Falls back to ${entry.city.name} to mend.`,
      candidates: tried,
    };
  }
  return null;
}

/**
 * The adjacent hex where this piece's blow would **kill, capture or take a
 * town**, or `null` — the one exception the heal arm makes.
 *
 * `favourableBlow`'s probe with the exchange thrown away: it asks the same
 * combat calculation and requires survival across the counter's roll bounds.
 * A possible finishing hit must not cancel healing if a failed roll can kill
 * this unit. It never chooses; the attack comparison below chooses.
 */
function decisiveBlowAt(
  state: GameState,
  player: Player,
  unit: Unit,
): { col: number; row: number } | null {
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  for (const near of mapRange(state.map, tileHex(here), attackRange(state, unit))) {
    if (near.col === unit.col && near.row === unit.row) continue;
    if (!holdsWild(state, player, near) && !holdsRival(state, player, near)) continue;
    const preview = previewCombatRisk(state, unit.id, { col: near.col, row: near.row });
    if (!preview.ok) continue;
    if (preview.damageToAttackerMax >= preview.attackerHp) continue;
    if (preview.defenderHp <= preview.damageToDefender || preview.capturesUnit || preview.capturesCity) {
      return { col: near.col, row: near.row };
    }
  }
  return null;
}

/**
 * **Screen the archers** (ruled 2026-09-04): the hex a bowman steps to so that a
 * spearman of ours is between it and the trouble, or `null`.
 *
 * Crude v1, and every part of it is stated as crude:
 *
 *   · the candidate hexes are **this hex and its six neighbours** — one step,
 *     no lookahead, no formation, no notion of a line;
 *   · "screened" is **adjacency to a friendly melee piece**, not geometry. A
 *     spearman one hex away on the *far* side scores exactly as well as one in
 *     front, and the only thing that makes the answer come out roughly right is
 *     the second term;
 *   · "between" is bought with `screenExposure` × the hexes to the nearest
 *     sighted hostile, so of two screened hexes the one further from the enemy
 *     wins, which is the cheapest honest reading of *behind*;
 *   · the hostile is the one the **seat can see** (`isVisibleTo`), which is part
 *     one's honesty applied to a piece's own eyes rather than the empire's.
 *
 * The arm fires only for a ranged piece, only when a hostile is sighted inside
 * `military.screenRadius`, and only when this piece is not the thing holding the
 * town it stands in (`isRedundant`, the camp hunt's guard, and for its reason:
 * a bowman that walked out of an undefended capital to hug a spearman has lost
 * the capital). When the best hex is the one it is already standing on, it
 * answers `null` and the ordinary arms decide — this is a *positioning* rule and
 * it has no opinion about what a well-placed bowman should do next.
 */
function screenMarch(state: GameState, player: Player, unit: Unit): UnitTarget | null {
  const ai = aiFor(player);
  if (!isRanged(unitDef(unit.type))) return null;
  if (!isRedundant(state, player, unit)) return null;
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  const from = tileHex(here);
  const hostile = nearestSightedHostile(state, player, from, ai.military.screenRadius);
  if (hostile === null) return null;
  const tried: BotCandidate[] = [];
  let best: { at: { col: number; row: number }; score: number; here: boolean } | null = null;
  for (const tile of mapRange(state.map, from, 1)) {
    const standing = tile.col === unit.col && tile.row === unit.row;
    const label = standing ? `hold (${tile.col},${tile.row})` : `step to (${tile.col},${tile.row})`;
    if (!standing && findPath(state, unit, tile) === null) {
      tried.push(refused(label, 'no route to it'));
      continue;
    }
    const screens = friendlyMeleeAround(state, player, tile);
    const away = wrappedDistance(state.map, tileHex(tile), hostile.hex);
    const terms: ValueTerm[] = [
      {
        label: `${screens} of our melee pieces stand beside it × ${round1(ai.military.screenBonus)}`,
        value: screens * ai.military.screenBonus,
      },
      {
        label: `${away} hexes from ${hostile.what} × ${round1(ai.military.screenExposure)}`,
        value: away * ai.military.screenExposure,
      },
    ];
    const score = foldTerms(terms);
    tried.push({ label, score, chosen: false, terms });
    // Strictly greater, so the hex it is already standing on wins every tie —
    // a bowman that shuffled between two equal hexes for ever would be a seat
    // that never ends its turn.
    if (best === null || score > best.score) {
      best = { at: { col: tile.col, row: tile.row }, score, here: standing };
    }
  }
  if (best === null || best.here) return null;
  for (const row of tried) row.chosen = row.label === `step to (${best.at.col},${best.at.row})`;
  return {
    at: best.at,
    summary:
      `${hostile.what} is ${hostile.distance} hexes off: steps behind our line to (${best.at.col},${best.at.row}), ` +
      'where one of our melee pieces stands between it and the trouble.',
    candidates: tried,
  };
}

/** How many of this empire's melee pieces stand on this hex or next to it. */
function friendlyMeleeAround(state: GameState, player: Player, tile: Tile): number {
  let count = 0;
  const here = tileHex(tile);
  for (const other of state.units) {
    if (other.ownerId !== player.id) continue;
    const def = unitDef(other.type);
    if (!isCombatant(def) || isRanged(def)) continue;
    const at = getTileAt(state.map, other.col, other.row);
    if (!at) continue;
    if (wrappedDistance(state.map, here, tileHex(at)) <= 1) count += 1;
  }
  return count;
}

/**
 * The nearest hostile piece **this seat can see**, with its hex, or `null`.
 *
 * `nearestHostile`'s fog-honest twin: the same `atWar` predicate — the wild
 * always, a nation only while a war is on — filtered through `isVisibleTo`,
 * because the screen is a thing a piece does about trouble it can *see*. It
 * answers with the hex as well as the distance, which is the whole difference:
 * the screen has to know which way "behind" is.
 */
function nearestSightedHostile(
  state: GameState,
  player: Player,
  from: ReturnType<typeof tileHex>,
  within: number,
): { hex: ReturnType<typeof tileHex>; distance: number; what: string } | null {
  let nearest: { hex: ReturnType<typeof tileHex>; distance: number; what: string } | null = null;
  for (const other of state.units) {
    if (other.ownerId === player.id) continue;
    if (!isCombatant(unitDef(other.type))) continue;
    if (!atWar(state, player.id, other.ownerId)) continue;
    if (!isVisibleTo(state, player.id, other.col, other.row)) continue;
    const tile = getTileAt(state.map, other.col, other.row);
    if (!tile) continue;
    const hex = tileHex(tile);
    const distance = wrappedDistance(state.map, from, hex);
    if (distance > within) continue;
    if (nearest !== null && distance >= nearest.distance) continue;
    nearest = {
      hex,
      distance,
      what:
        isBarbarian(state, other.ownerId) ? 'a raider' : `a ${seatPeople(state, other.ownerId)} column`,
    };
  }
  return nearest;
}

/** Does the wild have a piece standing here that this seat could strike? */
function holdsWild(state: GameState, player: Player, tile: Tile): boolean {
  if (foreignHexes(state, player.id)[tileIndex(state.map, tile.col, tile.row)] === 0) return false;
  for (const other of state.units) {
    if (other.ownerId === player.id) continue;
    if (other.col !== tile.col || other.row !== tile.row) continue;
    if (isBarbarian(state, other.ownerId)) return true;
  }
  return false;
}

/**
 * Does **a nation this empire is at war with** have a piece or a town standing
 * here?
 *
 * `holdsWild`'s twin and the one place this bot admits a rival exists as a
 * target. A town counts: `previewCombat` prices a blow against a city's walls
 * exactly as it prices one against a spearman (the three beats are the
 * reducer's), so a seat pushes at a town through the same door it strikes a
 * column through.
 *
 * The wild is excluded here rather than included, so the two predicates
 * partition what stands on a hex instead of overlapping: a raider is
 * `holdsWild`'s business and an enemy's warrior is this one's.
 *
 * **The war is a clause of the predicate** (P3), not of the callers. Before
 * there was a war state a rival was simply "somebody else" and the appetite was
 * the only thing standing between this bot and a blow; now `atWar` answers the
 * question the reducer would answer anyway (`previewCombat` refuses a peacetime
 * strike), so a neighbour at peace never even reaches the table — and neither
 * `favourableBlow` nor `warMarch` needs a clause of its own about it.
 */
function holdsRival(state: GameState, player: Player, tile: Tile): boolean {
  if (foreignHexes(state, player.id)[tileIndex(state.map, tile.col, tile.row)] === 0) return false;
  for (const other of state.units) {
    if (other.ownerId === player.id) continue;
    if (other.col !== tile.col || other.row !== tile.row) continue;
    const owner = playerById(state, other.ownerId);
    if (owner === undefined || isBarbarian(state, owner.id) || owner.eliminated) continue;
    if (atWar(state, player.id, owner.id)) return true;
  }
  for (const city of state.cities) {
    if (city.ownerId === player.id) continue;
    if (city.col !== tile.col || city.row !== tile.row) continue;
    const owner = playerById(state, city.ownerId);
    if (owner === undefined || isBarbarian(state, owner.id) || owner.eliminated) continue;
    if (atWar(state, player.id, owner.id)) return true;
  }
  return false;
}

/**
 * Which hexes hold a piece or a town that is not this seat's, by tile index.
 *
 * `holdsWild` and `holdsRival` walk every piece on the board for each hex beside each
 * soldier, on every ask, and most of those hexes hold nothing. A zero here is an answer
 * for both of them, and anything else goes on to their own loops, so this can only
 * save a walk and cannot change what they find. It reads where pieces and towns stand,
 * and an accepted command moves the revision. No caller writes on the array.
 */
function foreignHexes(state: GameState, playerId: number): Uint8Array {
  return slateMemo(state, 'revision', 'botForeignHexes', String(playerId), () => {
    const marks = new Uint8Array(state.tileOwner.length);
    for (const unit of state.units) {
      if (unit.ownerId !== playerId) marks[tileIndex(state.map, unit.col, unit.row)] = 1;
    }
    for (const city of state.cities) {
      if (city.ownerId !== playerId) marks[tileIndex(state.map, city.col, city.row)] = 1;
    }
    return marks;
  });
}

/**
 * **The campaign this piece is part of**, or `null` — §13.3's operational plan,
 * re-read from the board on every ask and remembered nowhere.
 *
 * What it replaces is the honest v1 that used to stand here: `warMarch` walked
 * each piece alone at the nearest enemy *thing* inside a hunt radius (the
 * `military.huntRadius` knob, retired in E1a as a dial nothing read),
 * which had three faults the user found in one sitting (2026-09-07). A target
 * chosen by where a soldier happens to be standing changes every time the
 * soldier moves, so no two pieces of one army ever agreed on where they were
 * going. A piece that arrived alone beside a wall failed the exchange bar and
 * parked. And a town's own hex is not a legal goal for `findPath` at all
 * (`approachHexes` says why), so the "march on a rival's town" arm could in fact
 * only ever march on a rival's *column*.
 *
 * The plan answers all three with three readings, and every one of them is a
 * function of the board alone:
 *
 *   · **the enemy** — the one whose target town is nearest this empire's ground.
 *     A seat the warscore says is losing to (`war.sueFloor`, §13.2) is skipped:
 *     its soldiers hold their towns through the arms above and the peace arm
 *     sues, which is the ruling's own clause;
 *   · **the target** (`campaignTarget`) — that enemy's town nearest our towns;
 *   · **the muster** (`musterHex`) — the hex `war.musterDistance` short of it,
 *     and how many of ours already stand within `war.musterRadius` of it.
 *
 * The two guards are the camp hunt's, word for word and for its reasons: every
 * town of this empire must be held before anybody goes campaigning, **and** this
 * particular piece must not be the thing holding the town it stands in. A seat
 * that emptied its capital to besiege somebody is how a bot loses a capital, and
 * a war is not permission to be stupid.
 */
interface Campaign {
  enemy: Player;
  target: City;
  muster: { col: number; row: number };
  gathered: number;
  wanted: number;
  pushing: boolean;
}

/**
 * **Whom the campaign is against, and which town** — the plan's first reading,
 * split out (E1a) so the build arm's posture (`campaignPosture`) and the piece's
 * plan read one sweep: the enemy whose target town is nearest this empire's
 * ground, among the real empires this seat is at war with and not losing to.
 */
function campaignEnemy(
  state: GameState,
  player: Player,
  ai: AiConfig,
): { enemy: Player; target: City; distance: number } | null {
  let chosen: { enemy: Player; target: City; distance: number } | null = null;
  // The wild is at war with everybody and is no campaign. An independent town
  // this seat has declared war on is one.
  for (const enemy of state.players) {
    if (enemy.id === player.id || enemy.eliminated || isBarbarian(state, enemy.id)) continue;
    if (!atWar(state, player.id, enemy.id)) continue;
    const found = campaignTarget(state, player, enemy);
    if (found === null) continue;
    // A Projection this army can still reach comes before any other town, and before
    // the floor below: the game is over when it ends.
    const projection = enemy.work?.projection;
    if (projection !== undefined && mustStopProjection(player, enemy) &&
      found.distance <= (projection.endsTurn - state.turn) * ROAD_REACH) {
      return { enemy, target: found.city, distance: found.distance };
    }
    // **A seat that is losing does not campaign** (§13.2): under its own floor
    // it holds its towns with the arms above and sues with `peaceDecision`.
    if (explainWarScore(state, player, enemy, ai).total < ai.war.sueFloor) continue;
    if (chosen === null || found.distance < chosen.distance) {
      chosen = { enemy, target: found.city, distance: found.distance };
    }
  }
  return chosen;
}

function campaignPlan(state: GameState, player: Player, unit: Unit): Campaign | null {
  const ai = aiFor(player);
  // An empty town takes the soldiers sent to hold it (`garrisonRoll`) and no more.
  // The campaign used to stop for every soldier while one town stood empty.
  if (garrisonRoll(state, player).has(unit.id)) return null;
  if (!isRedundant(state, player, unit)) return null;
  // The one part of a plan that is the same for every piece of a seat. Remembered for
  // the revision, for `townsAreHeld`'s reason. No caller writes on the answer.
  const chosen = slateMemo(state, 'revision', 'botCampaignEnemy', String(player.id), () =>
    campaignEnemy(state, player, ai),
  );
  if (chosen === null) return null;
  const muster = musterHex(state, player, chosen.target, unit, ai);
  if (muster === null) return null;
  const wanted = Math.max(1, ai.war.strikeForce);
  const gathered = musteredNear(state, player.id, muster.at, ai.war.musterRadius, chosen.target).length;
  return {
    enemy: chosen.enemy,
    target: chosen.target,
    muster: muster.at,
    gathered,
    wanted,
    // A Projection ends in a few turns, so nobody waits at the muster for the rest.
    pushing: chosen.enemy.work?.projection?.cityId === chosen.target.id ||
      (gathered >= wanted && canStorm(state, player, chosen.target, ai)),
  };
}

/**
 * Where this piece walks for the campaign, or `null` — **`warMarch`'s
 * replacement** (§13.3).
 *
 * Two behaviours and one sentence between them. Under the strike force the army
 * **gathers**: every redundant soldier walks to the muster, which is a hex short
 * of the walls that every piece computes the same answer for. At the strike
 * force it **pushes**: melee and mounted step to a hex beside the town, a
 * shooter or a siege engine to a hex within its own range of it, and
 * `favourableBlow` — reading the siege appetite for those hexes — decides
 * whether to swing when it gets there.
 *
 * `null` in three cases, and each of them means *somebody else decides*: no
 * campaign at all, a piece already standing where the push wants it (the blow
 * arm has already had its say this ask), and a piece already gathered at the
 * muster (it holds, and the arms below stand it down).
 *
 * Every candidate carries the campaign's own sentence, which is what the ruling
 * asked the feed to show: *"the campaign on Lutetia: 5 of 4 mustered —
 * pushing"*.
 */
function campaignMarch(
  state: GameState,
  player: Player,
  unit: Unit,
  plan: Campaign | null,
): UnitTarget | null {
  if (plan === null) return null;
  const ai = aiFor(player);
  const def = unitDef(unit.type);
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  const from = tileHex(here);
  const walls = getTileAt(state.map, plan.target.col, plan.target.row);
  if (!walls) return null;
  const muster = `the campaign on ${plan.target.name}: ${plan.gathered} of ${plan.wanted} mustered`;
  const tried: BotCandidate[] = [];
  // **No two pieces are sent to the same hex.** An army is ordered one piece at
  // a time and a piece with no movement left keeps its order rather than walking
  // it, so without this every soldier in a stack is handed the same destination
  // and all but one of them holds a march that can never finish. See
  // `marchClaims`.
  const claimed = marchClaims(state, player.id, unit.id);
  const unclaimed = (tile: Tile): boolean => !claimed.has(tileIndex(state.map, tile.col, tile.row));

  if (plan.pushing) {
    // Siege units keep their effective range, including research bonuses.
    const reach = isSiegePiece(def) ? Math.max(1, attackRange(state, unit)) : 1;
    if (wrappedDistance(state.map, from, tileHex(walls)) <= reach) return null;
    const goals = approachHexes(state, unit, plan.target, reach)
      .filter(unclaimed)
      .slice(0, Math.max(1, ai.search.pathProbes));
    // One search for the whole list (bot batch BP9, fault 2): the first goal
    // with a route is the one a loop of `findPath` would take, and the goals
    // before it are the ones that loop would have refused. See `routeEndsOn`.
    const route = findPathToFirst(state, unit, goals);
    for (const goal of goals) {
      const distance = wrappedDistance(state.map, from, tileHex(goal));
      const label = `push to (${goal.col},${goal.row})`;
      if (!routeEndsOn(route, goal)) {
        tried.push(refused(label, 'no route to it'));
        continue;
      }
      // **The lowest score marches**, as in the two hunts: the key is hexes to
      // the hex the push wants this piece on.
      const terms: ValueTerm[] = [
        { label: `${distance} hexes to the walls of ${plan.target.name}`, value: distance },
        { label: `(${muster} — pushing)`, value: 0 },
      ];
      tried.push({ label, score: foldTerms(terms), chosen: true, terms });
      return {
        at: { col: goal.col, row: goal.row },
        summary:
          `${muster} — pushing. Steps to (${goal.col},${goal.row}), ` +
          `${wrappedDistance(state.map, tileHex(goal), tileHex(walls))} from the walls.`,
        candidates: tried,
      };
    }
    // **Nothing reachable at the walls**, so the piece falls back to the muster
    // — which is the ruling's *"or the nearest reachable hex toward it"* read
    // the one way that cannot oscillate: the muster is on the road to the town
    // and it is the same hex for every piece of the army.
  }

  const radius = Math.max(0, ai.war.musterRadius);
  const centre = getTileAt(state.map, plan.muster.col, plan.muster.row);
  if (!centre) return null;
  if (wrappedDistance(state.map, from, tileHex(centre)) <= radius) return null;
  const musterGoals = standingsNear(state, unit, plan.muster, radius, false)
    .filter(unclaimed)
    .slice(0, Math.max(1, ai.search.pathProbes));
  const musterRoute = findPathToFirst(state, unit, musterGoals);
  for (const goal of musterGoals) {
    const distance = wrappedDistance(state.map, from, tileHex(goal));
    const label = `muster at (${goal.col},${goal.row})`;
    if (!routeEndsOn(musterRoute, goal)) {
      tried.push(refused(label, 'no route to it'));
      continue;
    }
    const terms: ValueTerm[] = [
      { label: `${distance} hexes to the muster at (${plan.muster.col},${plan.muster.row})`, value: distance },
      { label: `(${muster} — gathering)`, value: 0 },
    ];
    tried.push({ label, score: foldTerms(terms), chosen: true, terms });
    return {
      at: { col: goal.col, row: goal.row },
      summary:
        `${muster} — marching to the muster at (${plan.muster.col},${plan.muster.row}), ` +
        `${distance} hexes off.`,
      candidates: tried,
    };
  }
  return null;
}

/**
 * The hex beside a held camp this piece should walk to (batch BR1): `'here'`
 * when it already stands beside the camp, the reachable free hex beside the
 * camp nearest to it (ties by tile index), or `null` when there is none.
 */
function campDoor(state: GameState, unit: Unit, camp: Tile): Tile | 'here' | null {
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  const from = tileHex(here);
  if (wrappedDistance(state.map, from, tileHex(camp)) === 1) return 'here';
  const doors = mapRange(state.map, tileHex(camp), 1)
    .filter((tile) => !(tile.col === camp.col && tile.row === camp.row) && canStopOn(state, unit, tile))
    .map((tile) => ({
      tile,
      distance: wrappedDistance(state.map, from, tileHex(tile)),
      index: tileIndex(state.map, tile.col, tile.row),
    }))
    .sort((a, b) => a.distance - b.distance || a.index - b.index);
  for (const door of doors) {
    if (findPath(state, unit, door.tile) !== null) return door.tile;
  }
  return null;
}

/**
 * The camp this piece marches on, `'hold'` when it stands at a camp's door and
 * waits for the rest of the force, or `null`.
 *
 * **Which camps are this seat's business** (design addendum 2): a camp within
 * `military.campHuntRadius` of one of its towns (`nearOwnCity`). A camp beside
 * nothing of ours is somebody else's problem. A piece walks at most
 * `camps.marchReach` hexes to join a hunt.
 *
 * **Which camp first** (bot pass 3, batch BP8; `docs/flags.md` (ooooooo) P5:
 * *"camps ranked by what they cost the seat and what clearing pays"*): the camp
 * worth most to this seat (`explainCamp`, `value.ts`: the bounty, the cards
 * that pay on a camp cleared, a step toward an open commission, the raiders it
 * sends at this seat and the site it closes to a settler), times the discount
 * of the walk. Before this batch the hunt ranked camps by their distance to a
 * town alone and read neither what a camp costs nor what clearing it pays.
 *
 * **A force sized to the camp** (the same ruling: *"with a force sized to the
 * camp"*). A lone warrior at the door of a dug-in warrior warden on open
 * ground deals 26 and takes 35, so it never struck, dug in and was never asked
 * again. Now
 * the camp wants a force of `camps.forceMargin` times its guard's strength
 * (`campForce`). A piece joins only a camp whose force is still short, and only
 * when the seat's spare soldiers near the camp can make it whole. A piece at the
 * door holds there until the force is whole; then every piece of it strikes at
 * the assault's exchange (`campAssault`), and a melee kill advances onto the
 * camp and clears it.
 *
 * Marching *onto* a camp is how a camp is cleared: the arrival seam burns it
 * out (`arriveOnTile`). A held camp is marched on to its door (batch BR1,
 * `campDoor`), the free hex beside it nearest to the piece.
 *
 * **It never strips a threatened town.** The empire's towns must all be held
 * before anybody goes hunting (`townsAreHeld`), and this piece must not be the
 * thing holding the town it stands in (`isRedundant`). The page's "only when
 * the seat's towns keep their floor of defenders" is these two guards.
 */
function campMarch(
  state: GameState,
  player: Player,
  unit: Unit,
  sitting?: BotSitting,
): UnitTarget | 'hold' | null {
  if (state.camps.length === 0) return null;
  if (!townsAreHeld(state, player)) return null;
  if (!isRedundant(state, player, unit)) return null;
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  const ai = aiFor(player);
  const from = tileHex(here);
  const reach = Math.max(1, ai.camps.marchReach);
  const stride = Math.max(1, unitDef(unit.type).movement);
  const ranked: {
    camp: { col: number; row: number };
    tile: Tile;
    distance: number;
    toTown: number;
    worth: Appraisal;
    walk: ValueTerm;
    score: number;
    index: number;
  }[] = [];
  let ctx: ValueContext | null = null;
  for (const camp of state.camps) {
    const tile = getTileAt(state.map, camp.col, camp.row);
    if (!tile) continue;
    const distance = wrappedDistance(state.map, from, tileHex(tile));
    if (distance === 0 || distance > reach) continue;
    // The camp has to threaten *something of ours*.
    const near = nearOwnCity(state, player, camp.col, camp.row, ai.military.campHuntRadius);
    if (near === null) continue;
    ctx ??= seatContext(state, player, sitting);
    const worth = explainCamp(ctx, camp);
    const walk = delayTerm(Math.ceil(distance / stride), ctx, 'the piece has to walk there');
    ranked.push({
      camp: { col: camp.col, row: camp.row },
      tile,
      distance,
      toTown: near.distance,
      worth,
      walk,
      score: worth.total * walk.value,
      index: tileIndex(state.map, camp.col, camp.row),
    });
  }
  // Worth most first, then nearest to this piece, then map order: all three
  // facts about the board rather than about the order a loop visited the camps.
  ranked.sort((a, b) => b.score - a.score || a.distance - b.distance || a.index - b.index);
  // **At a camp's door, the piece holds** while that camp's force can still be
  // made whole: it is part of the force, the blow arm above has had its say this
  // turn, and walking off to another camp would leave this one short.
  for (const entry of ranked) {
    if (entry.distance !== 1) continue;
    const force = campForce(state, player, entry.camp, unit);
    if (force.others + force.self + force.spare >= force.wanted) return 'hold';
  }
  const tried: BotCandidate[] = [];
  for (const entry of ranked.slice(0, Math.max(1, ai.search.pathProbes))) {
    const label = `camp at (${entry.camp.col},${entry.camp.row})`;
    const force = campForce(state, player, entry.camp, unit);
    const terms: ValueTerm[] = [
      nest(`what clearing it is worth to this seat, a turn (${entry.toTown} hexes from a town of ours)`, entry.worth),
      entry.walk,
      {
        label:
          `(the force: ${round1(force.others)} strength of ours already there or marching, ` +
          `${round1(force.wanted)} wanted against a guard of ${round1(force.guard)})`,
        value: 0,
      },
    ];
    const score = foldTerms(terms);
    if (entry.distance === 1) {
      tried.push(refused(label, 'it stands at the door, and the force there cannot be made whole'));
      continue;
    }
    if (force.others > 0 && force.others >= force.wanted) {
      tried.push(refused(label, `the force there is whole already: ${round1(force.others)} of ${round1(force.wanted)}`));
      continue;
    }
    if (force.others + force.self + force.spare < force.wanted) {
      tried.push(
        refused(
          label,
          `it wants a force of ${round1(force.wanted)} strength, and this seat can field ` +
            `${round1(force.others + force.self + force.spare)} within ${reach} hexes of it`,
        ),
      );
      continue;
    }
    if (findPath(state, unit, entry.tile) === null) {
      const door = campDoor(state, unit, entry.tile);
      if (door === 'here') {
        tried.push({ label, score, chosen: true, terms });
        return 'hold';
      }
      if (door === null) {
        tried.push(refused(label, 'no route to it'));
        continue;
      }
      tried.push({ label, score, chosen: true, terms });
      return {
        at: { col: door.col, row: door.row },
        summary:
          `Marches on the camp at (${entry.camp.col},${entry.camp.row}), ${entry.toTown} hexes from one of its ` +
          `towns and worth ${round1(entry.worth.total)} a turn to clear, to its door: the camp is held, ` +
          'so its guard must be struck first.',
        candidates: tried,
      };
    }
    tried.push({ label, score, chosen: true, terms });
    return {
      at: entry.camp,
      summary:
        `Marches on the camp at (${entry.camp.col},${entry.camp.row}), ${entry.toTown} hexes from one of its ` +
        `towns and worth ${round1(entry.worth.total)} a turn to clear — every town is held and this piece ` +
        'is not the thing holding one.',
      candidates: tried,
    };
  }
  return null;
}

/**
 * **A camp's force, as this seat would field it** (batch BP8, P5): the
 * strength the camp wants, the strength of ours already bound to it, this
 * piece's own, and the spare strength near it that could still join.
 *
 * Strength is a piece's larger of its melee and ranged strength, times its
 * health (`pieceStrength`), the measure the audit's army strength used.
 *
 *   · **The guard**: the wild's combat pieces within two hexes of the camp, the
 *     strongest of them up to the camp's own guard count (`maxUnitsPerCamp`),
 *     each at the wild's combat bonus. A raider passing by is not the camp's.
 *     The force wanted is the guard times `camps.forceMargin`.
 *   · **Bound to it** (`others`): this seat's field soldiers, other than the
 *     asking piece, within two hexes of the camp or on a march that ends beside
 *     it.
 *   · **Spare**: this seat's other field soldiers within `camps.marchReach` of
 *     the camp that are not standing in one of its towns. Some of them may be
 *     bound to another camp; the count is an upper bound, which is all the
 *     question "can the seat make the force whole" needs.
 */
interface CampForce {
  guard: number;
  wanted: number;
  others: number;
  self: number;
  spare: number;
}

function campForce(
  state: GameState,
  player: Player,
  camp: { col: number; row: number },
  asking: Unit | null,
): CampForce {
  const ai = aiFor(player);
  const force: CampForce = { guard: 0, wanted: 0, others: 0, self: 0, spare: 0 };
  const tile = getTileAt(state.map, camp.col, camp.row);
  if (!tile) return force;
  const centre = tileHex(tile);
  const towns = new Set<number>();
  for (const city of state.cities) {
    if (city.ownerId === player.id) towns.add(tileIndex(state.map, city.col, city.row));
  }
  const guards: number[] = [];
  const reach = Math.max(1, ai.camps.marchReach);
  for (const unit of state.units) {
    const at = getTileAt(state.map, unit.col, unit.row);
    if (!at) continue;
    const distance = wrappedDistance(state.map, centre, tileHex(at));
    if (isBarbarian(state, unit.ownerId)) {
      if (distance <= 2 && isCombatant(unitDef(unit.type))) {
        guards.push(pieceStrength(state, unit, RULES.barbarians.combatBonus));
      }
      continue;
    }
    if (unit.ownerId !== player.id || !isFieldSoldier(unitDef(unit.type))) continue;
    if (distance > reach) continue;
    const strength = pieceStrength(state, unit, 0);
    if (asking !== null && unit.id === asking.id) {
      force.self = strength;
      continue;
    }
    const end = marchEnd(unit);
    const endTile = end === null ? undefined : getTileAt(state.map, end.col, end.row);
    const bound =
      distance <= 2 || (endTile !== undefined && wrappedDistance(state.map, centre, tileHex(endTile)) <= 1);
    if (bound) {
      force.others += strength;
      continue;
    }
    if (towns.has(tileIndex(state.map, unit.col, unit.row))) continue;
    force.spare += strength;
  }
  guards.sort((a, b) => b - a);
  for (const strength of guards.slice(0, Math.max(1, RULES.barbarians.maxUnitsPerCamp))) force.guard += strength;
  force.wanted = force.guard * Math.max(1, ai.camps.forceMargin);
  return force;
}

/**
 * A piece's fighting strength: its larger strength plus a flat bonus, times its
 * health against its own maximum, the empire's figure included (`unitHealthBonus`).
 */
function pieceStrength(state: GameState, unit: Unit, bonus: number): number {
  const def = unitDef(unit.type);
  const base = Math.max(def.combatStrength, def.rangedStrength ?? 0) + bonus;
  const maxHp = unitMaxHp(unit, unitHealthBonus(state, unit.ownerId));
  const health = Math.min(1, Math.max(0, unit.hp / Math.max(1, maxHp)));
  return base * health;
}

/**
 * **The assault's exchange at a camp whose force is whole** (batch BP8, P5),
 * as the siege appetite's argument to `favourableBlow`, or `undefined`.
 *
 * When this piece stands beside a camp and the force of ours bound to it
 * (this piece included) is at least what the camp wants (`campForce`), a blow
 * on the warden or on a guard beside the camp takes `camps.assaultAppetite`:
 * the next piece finishes what this one starts, so a first blow that deals
 * somewhat less than it takes is worth striking. Anywhere else, and at a camp
 * whose force is still short, the seat's own exchange stands.
 */
function campAssault(
  state: GameState,
  player: Player,
  unit: Unit,
): { appetite: number; at: { col: number; row: number }; within: number } | undefined {
  if (state.camps.length === 0) return undefined;
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return undefined;
  const from = tileHex(here);
  for (const camp of state.camps) {
    const tile = getTileAt(state.map, camp.col, camp.row);
    if (!tile || wrappedDistance(state.map, from, tileHex(tile)) > 1) continue;
    const force = campForce(state, player, camp, unit);
    if (force.others + force.self < force.wanted) continue;
    return { appetite: aiFor(player).camps.assaultAppetite, at: { col: camp.col, row: camp.row }, within: 1 };
  }
  return undefined;
}

/**
 * The town in unrest this piece is holding, or `null` (batch WC1).
 *
 * Holding means two things at once: the piece is a field soldier standing on
 * one of this empire's towns that is in unrest, and the town would fall short
 * of what it is owed without it (`garrisonOwed`). A second soldier in a town
 * that already holds its garrison is free to fight. Unlike `isRedundant` this
 * does not ask whether the town is threatened: the question is whether the gate
 * would be left empty, not whether the piece is needed for anything else.
 */
function unrestTownHeldBy(state: GameState, player: Player, unit: Unit): City | null {
  if (!isFieldSoldier(unitDef(unit.type))) return null;
  for (const city of state.cities) {
    if (city.ownerId !== player.id || city.unrest === undefined) continue;
    if (city.col !== unit.col || city.row !== unit.row) continue;
    const without = garrisonAt(state, player.id, city) - 1;
    return without < garrisonOwed(aiFor(player), city) ? city : null;
  }
  return null;
}

/** Does every town of this empire have at least its garrison standing in it? */
function townsAreHeld(state: GameState, player: Player): boolean {
  // Three arms of `soldierCommand` ask this for every soldier they weigh, and one
  // sweep over a seat's army sees one board: batch P2 counted 317 asks a seat's turn,
  // 95% of them on the revision the ask before was on. It reads the towns and where
  // the soldiers stand, and an accepted command moves the revision.
  return slateMemo(state, 'revision', 'botTownsHeld', String(player.id), () => {
    const ai = aiFor(player);
    // One walk of the pieces for every town (bot batch BP13): `garrisonAt` for
    // each town is the count of the seat's field soldiers on its hex.
    const held = new Map<number, number>();
    for (const unit of state.units) {
      if (unit.ownerId !== player.id || !isFieldSoldier(unitDef(unit.type))) continue;
      const at = tileIndex(state.map, unit.col, unit.row);
      held.set(at, (held.get(at) ?? 0) + 1);
    }
    for (const city of state.cities) {
      if (city.ownerId !== player.id) continue;
      if ((held.get(tileIndex(state.map, city.col, city.row)) ?? 0) < garrisonOwed(ai, city)) return false;
    }
    return true;
  });
}

/**
 * **Who goes to hold an empty town**, by unit id: the town each soldier is sent to.
 *
 * A town short of its garrison takes the nearest free soldiers with a route to it,
 * as many as it is short of. Every other soldier keeps its own work. Before this
 * roll, one empty town called back every soldier of the empire: a saved game of
 * 2026-12-28 has 24 of 47 soldiers leaving a war to hold one town.
 *
 * Towns in unrest choose first, because an empty one settles slowly and raises
 * rebels (batch WC1). The answer is a function of the board, and a soldier that
 * has started its walk is nearer than before, so it keeps the job.
 */
function garrisonRoll(state: GameState, player: Player): ReadonlyMap<number, number> {
  return slateMemo(state, 'revision', 'botGarrisonRoll', String(player.id), () => {
    const ai = aiFor(player);
    const roll = new Map<number, number>();
    const short = state.cities
      .filter((city) => city.ownerId === player.id && garrisonAt(state, player.id, city) < garrisonOwed(ai, city))
      .sort((a, b) => Number(b.unrest !== undefined) - Number(a.unrest !== undefined));
    if (short.length === 0) return roll;
    const inTown = new Set(
      state.cities.filter((city) => city.ownerId === player.id && !redundantIn(state, player, city))
        .map((city) => tileIndex(state.map, city.col, city.row)),
    );
    const free = fieldSoldiersOf(state, player.id).filter((unit) => !inTown.has(tileIndex(state.map, unit.col, unit.row)));
    for (const city of short) {
      const tile = getTileAt(state.map, city.col, city.row);
      if (!tile) continue;
      let wanted = garrisonOwed(ai, city) - garrisonAt(state, player.id, city);
      const nearest = free
        .filter((unit) => !roll.has(unit.id))
        .map((unit) => ({ unit, distance: wrappedDistance(state.map, tileHex(tile), tileHex(getTileAt(state.map, unit.col, unit.row)!)) }))
        .sort((a, b) => a.distance - b.distance || a.unit.id - b.unit.id);
      for (const { unit } of nearest.slice(0, Math.max(1, ai.search.pathProbes))) {
        if (wanted <= 0) break;
        if (findPath(state, unit, tile) === null) continue;
        roll.set(unit.id, city.id);
        wanted -= 1;
      }
    }
    return roll;
  });
}

/**
 * The town this piece is sent to hold (`garrisonRoll`), with the walk priced for
 * the feed, or `null` when it is not sent to one.
 */
function undefendedCity(state: GameState, player: Player, unit: Unit): UnitTarget | null {
  const sentTo = garrisonRoll(state, player).get(unit.id);
  const city = sentTo === undefined ? undefined : cityById(state, sentTo);
  const here = getTileAt(state.map, unit.col, unit.row);
  const tile = city === undefined ? undefined : getTileAt(state.map, city.col, city.row);
  if (!city || !here || !tile) return null;
  const distance = wrappedDistance(state.map, tileHex(here), tileHex(tile));
  return {
    at: { col: city.col, row: city.row },
    summary: `${city.name} is standing without a garrison: marches ${distance} hexes to hold it.`,
    candidates: [
      {
        label: `${city.name}, ${distance} hexes off`,
        score: distance,
        chosen: true,
        terms: [{ label: `${distance} hexes away — nearest wins`, value: distance }],
      },
    ],
  };
}

/**
 * **A great person no longer sleeps.**
 *
 * The v1 stood every one of them down with an honest deferral — *"a work is a
 * once-per-game hand, and a bot that spent one on the first legal hex would be
 * worse than one that keeps it"* — and then kept them for ever, which is worse
 * than either. A person who never acts and never plants is renown spent on a
 * piece that stands in a field.
 *
 * So the two verbs are put in one scored table, in the one currency:
 *
 *   · **acting** pays a lump — a scholar's beakers, an engineer's hammers, a
 *     merchant's purse, an artist's culture and calm, a general's aura — and a
 *     lump is converted to a per-turn figure by `score.lumpTurns` so it can be
 *     compared with anything else at all (`explainLump`);
 *   · **planting** pays for ever: the family's work on a hex, priced by the very
 *     same `improvementYieldDelta` the improvement plan prices a farm with
 *     (`rankWorkSites`), discounted by the walk.
 *
 * Both gates are the simulation's — `greatPersonActError` and
 * `greatPersonWorkError` — so a verb this arm proposes is a verb the reducer
 * takes. Crude is allowed here and is written down as crude: the act's figures
 * are read off `RULES.greatPeople` without Leonardo's amplifier (a card the bot
 * cannot ask hypothetically).
 *
 * A work's **second-order gifts** are no longer zero (ruled 2026-09-04). Two of
 * the three are priced, in `workGifts` (`plan.ts`) and off markers rather than
 * names: the seam the work opens under itself, when the empire can be told about
 * it and holds none of that kind — the compendium's "Iron · academy" — and the
 * flat defender line a citadel plants, at `workers.workDefenseValue` a point.
 * The seam is priced at its own yield row, a stand-in like the buried-seam
 * knob in `workers`: a
 * luxury's *signature* is a list only `resourceEffects.ts` may read and cannot be
 * asked hypothetically, so a luxury is still worth more than this bot says. The
 * ring a citadel claims is priced there too, since batch DT19b.
 */
function greatPersonCommand(
  state: GameState,
  player: Player,
  unit: Unit,
  sitting?: BotSitting,
): UnitChoice | null {
  const ai = aiFor(player);
  const ctx = seatContext(state, player, sitting);
  const tried: BotCandidate[] = [];

  // **The family's own verbs, not "act" and "work"** (batch R1, the U4 ruling of
  // 2026-09-09 finishing its last surface): a scholar *Writes a Treatise* or
  // *Founds an Academy*, and the words come from the family's data row through
  // the one reading every other surface takes (`familyVerb`,
  // `greatPeopleData.ts`). The **unmarked** reading rather than
  // `describeFamilyVerb`, because the decision feed prints plain text and does
  // not resolve a keyword ref; a family this piece has no row for — which is no
  // piece the reducer will ever hand this arm — falls back to the plain word.
  const family = familyOf(unit);
  const actWords = family === null ? 'act now' : familyVerb(family, 'act');
  const workWords =
    family === null ? 'plant its work' : familyVerb(familyLayingWork(state, player.id, family), 'work');

  const actRefusal = greatPersonActError(state, player.id, unit.id);
  const act = actRefusal === null ? explainAct(state, player, unit, ctx) : null;
  if (act === null) tried.push(refused(actWords, actRefusal ?? 'this piece has no boon to spend'));

  // **Act first, then lay the work** (Magisterial batch MG17, The Universal
  // Genius). While the rule holds, an act does not spend a person who has a
  // work to lay (`greatPersonActAt`), so the act costs the work nothing. The
  // person acts whenever the act pays anything; the next time it is asked,
  // the act is refused for a person who has acted, and it lays its work as
  // below.
  if (
    act !== null &&
    act.total > 0 &&
    workOf(state, unit) !== null &&
    actsBeforeWork(state, player.id)
  ) {
    tried.push({ label: actWords, score: act.total, chosen: true, terms: act.terms });
    return {
      command: { type: 'greatPersonAct', playerId: player.id, unitId: unit.id },
      summary:
        `${actWords} first — ${round1(act.total)} a turn's worth of one-time boon, ` +
        `and a seated card keeps the piece on the board to ${workWords} after.`,
      candidates: tried,
    };
  }

  const work = workOf(state, unit);
  const sites =
    work === null ? [] : rankWorkSites(state, player, ctx, work, unit, ai.workers.searchRadius);
  const best = sites[0] ?? null;

  // **The act wins a tie**, and deliberately: a lump banked this turn is a lump
  // that cannot be taken off the board, while a work planted on a border hex can
  // be pillaged the turn after.
  if (act !== null && (best === null || act.total >= best.score)) {
    tried.push({ label: actWords, score: act.total, chosen: true, terms: act.terms });
    if (best !== null) tried.push({ label: best.entry.label, score: best.score, chosen: false, terms: best.terms });
    return {
      command: { type: 'greatPersonAct', playerId: player.id, unitId: unit.id },
      summary:
        `${actWords} — ${round1(act.total)} a turn's worth of one-time boon` +
        (best === null ? '.' : `, against ${round1(best.score)} for ${workWords}.`),
      candidates: tried,
    };
  }

  if (act !== null) tried.push({ label: actWords, score: act.total, chosen: false, terms: act.terms });

  let probes = 0;
  for (const site of sites) {
    const standing = site.entry.col === unit.col && site.entry.row === unit.row;
    if (standing) {
      const refusal = greatPersonWorkError(state, player.id, unit.id);
      if (refusal !== null) {
        tried.push(refused(site.entry.label, refusal));
        continue;
      }
      tried.push({ label: site.entry.label, score: site.score, chosen: true, terms: site.terms });
      return {
        command: { type: 'greatPersonWork', playerId: player.id, unitId: unit.id },
        summary:
          `${workWords} where it stands — ${round1(site.score)} a turn on this hex, ` +
          'the best ground in reach.',
        candidates: tried,
      };
    }
    if (probes >= ai.search.pathProbes) {
      tried.push(refused(site.entry.label, `beyond the ${ai.search.pathProbes} routes this bot will pay to ask about`));
      continue;
    }
    probes += 1;
    const tile = getTileAt(state.map, site.entry.col, site.entry.row);
    if (!tile || findPath(state, unit, tile) === null) {
      tried.push(refused(site.entry.label, 'no route to it'));
      continue;
    }
    tried.push({ label: site.entry.label, score: site.score, chosen: true, terms: site.terms });
    return {
      command: {
        type: 'moveUnit',
        playerId: player.id,
        unitId: unit.id,
        target: { col: site.entry.col, row: site.entry.row },
      },
      summary:
        `Walks ${site.distance} hexes to (${site.entry.col},${site.entry.row}) for ` +
        `${workWords} — ${round1(site.score)} a turn after the walk.`,
      candidates: tried,
      focus: { col: site.entry.col, row: site.entry.row },
    };
  }
  return standDown(state, unit, `Neither ${actWords} nor ${workWords} is worth it here.`);
}

/**
 * What spending this person **now** is worth, per turn, in the one currency:
 * `explainActFor` (`value.ts`) asked of the piece's family where it stands.
 * The reading moved to `value.ts` in Magisterial batch MG17, so the card that
 * adds an act (The Universal Genius) and this arm read one figure.
 */
function explainAct(
  state: GameState,
  player: Player,
  unit: Unit,
  ctx: ValueContext,
): Appraisal | null {
  return explainActFor(state, player, ctx, familyOf(unit), { col: unit.col, row: unit.row });
}

/**
 * A prophet's: **found the faith, else deepen it, else raise a second site for
 * a town that has none, else get off the city centre so next turn's stones have
 * somewhere to go.**
 *
 * The founding leads because it is the act that only exists once and pays for
 * the whole system; the rung is next because a belief is a standing rule and a
 * second site is only a tide.
 *
 * **The second site is fourth on purpose** (batch F3, `docs/flags.md` (kkkk)).
 * The verb is the same verb and the gate would say `null` on any hex of this
 * empire's, so an arm that simply asked it first would have every prophet after
 * the founding dumping stones wherever it happened to be standing — the ladder's
 * expensive acts left unspent and the map covered in sites. Two clauses stop
 * that, and neither is a knob: it is tried only *after* the rung the faith could
 * still take, and only on the ground of a town that holds no site
 * (`townWantingSite`), so an empire ends with at most one site a town and each
 * prophet raises at most the one that empties it.
 *
 * The last clause is the one that earns its place. A bought prophet spawns on
 * the town's own hex, and a holy site may not stand where a city stands — so
 * without a step off, every prophet this bot ever bought would sleep for the
 * rest of the game on the square it was born on. The hex it steps to is chosen
 * by the *ground's* half of the improvement rule (`improvementErrorAt` against
 * the work the prophet family plants, read off the table's own inverse rather
 * than by name), so the march is only ever toward somewhere the planting will
 * actually be legal.
 *
 * **The charges are the simulation's arithmetic and never this file's** (the
 * ruling of 2026-09-10, `docs/flags.md` (bbbb)): each act costs what
 * `rules.religion.prophetCosts` says, and a piece too poor for one is refused by
 * that verb's own gate — which is the gate this arm already asks first. So a bot
 * can never issue a verb the reducer would refuse, and it learns *why* in the
 * refusal's own sentence, printed on the feed like every other candidate.
 */
function prophetCommand(state: GameState, player: Player, unit: Unit, sitting?: BotSitting): UnitChoice | null {
  const tried: BotCandidate[] = [];
  // Which act the one verb would perform, asked of the simulation rather than of
  // this file: `plantingCost` is what names the row on a player's sheet too.
  const founds = plantingCost(state, player.id) === 'foundReligion';
  const plant = plantHolySiteError(state, player.id, unit.id);
  if (founds) {
    if (plant === null) {
      tried.push(chosenAt('plant the stones', 0));
      return {
        command: { type: 'plantHolySite', playerId: player.id, unitId: unit.id },
        summary: 'Plants a holy site where it stands, which is what founds the faith.',
        candidates: tried,
      };
    }
    tried.push(refused('plant the stones', plant));
  }
  const belief = gainBeliefError(state, player.id, unit.id);
  if (belief === null) {
    tried.push(chosenAt('deepen the faith', 1));
    return {
      command: { type: 'gainBelief', playerId: player.id, unitId: unit.id },
      summary: 'Deepens the faith with another belief.',
      candidates: tried,
    };
  }
  tried.push(refused('deepen the faith', belief));
  if (!founds) {
    const town = townWantingSite(state, player, unit);
    if (plant === null && town !== null) {
      tried.push(chosenAt('raise a second site', 2));
      return {
        command: { type: 'plantHolySite', playerId: player.id, unitId: unit.id },
        summary: `Raises a second holy site on ${town.name}'s ground, which presses the faith as the first does.`,
        candidates: tried,
      };
    }
    tried.push(
      refused(
        'raise a second site',
        plant ??
          'the town holding this hex already has a holy site, and a second beside it would press nothing new',
      ),
    );
  }
  const step = holySiteStep(state, player, unit);
  if (step !== null) {
    tried.push(chosenAt(`step to (${step.col},${step.row})`, 3));
    return {
      command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: step },
      summary:
        `Steps to (${step.col},${step.row}), where it can raise a holy site on its next order.`,
      candidates: tried,
      focus: step,
    };
  }
  // A prophet with a charge left and nothing to found or deepen opens a mission.
  const mission = missionChoice(state, player, unit, tried, sitting);
  if (mission !== null) return mission;
  return standDown(state, unit, 'Nowhere to plant, nothing to deepen, nowhere legal to step and no town for a mission.');
}

/**
 * The town whose ground this prophet stands on, when that town holds no holy
 * site — the only place this bot will raise a second one.
 *
 * **A town, not a radius**, because a town is the thing a site presses for and
 * the thing a rival takes: one site apiece spreads the stones over the realm at
 * the rate the realm actually grows, and it needs no number of this file's own.
 * The sites are the simulation's own walk of the ground (`holySites`) rather
 * than a list kept here, so a site a rival planted and this empire captured
 * counts the moment the hex changes hands.
 */
function townWantingSite(state: GameState, player: Player, unit: Unit): City | null {
  return townWantingSiteAt(state, player, unit.col, unit.row);
}

/** `townWantingSite`, asked of any hex rather than of where a piece stands. */
function townWantingSiteAt(state: GameState, player: Player, col: number, row: number): City | null {
  const holder = tileOwnerCityId(state, col, row);
  if (holder === null) return null;
  const town = cityById(state, holder);
  if (!town || town.ownerId !== player.id) return null;
  for (const site of holySites(state)) {
    if (tileOwnerCityId(state, site.col, site.row) === town.id) return null;
  }
  return town;
}

/**
 * An apostle's: **leave the relic where it will be kept, else walk to a town
 * that would keep one, else stand quiet.**
 *
 * Batch H12, and it is the piece's first arm of any kind — an apostle used to
 * fall through `isPlainBuilder` into the *worker's* brain (it carries charges and
 * none of the three markers that branch above it), where it stared at a wheat
 * field it may never plough. Of its three charges this bot prices exactly one:
 * `placeRelic`, a shelf paying a standing trickle in a town that has topped out
 * its cathedral (`explainRelic`, `wants.ts`). A mission is chosen by
 * `missionChoice`, and a healing is left unpriced, because hit points are a
 * fraction of a piece.
 *
 * The walk is the settler's shape without the settler's search: the towns are
 * this empire's own, and the gate on each is the simulation's, `placeRelicError`
 * asked of a positional copy of the piece on the town's hex (`relicErrorOn`,
 * bot batch BP9). The refusal is asked again on arrival, which is the same
 * bargain every arm here strikes with the reducer.
 *
 * **Under The Abbeys an apostle raises a further holy site** (Devotion batch
 * DV9; the rule `apostlesPlantHolySites`, read through
 * `apostlesRaiseHolySites`). It plants where `plantHolySiteError` allows it and
 * on the ground of a town that holds no site (`townWantingSite`), the
 * prophet's own two clauses, so an empire still ends with at most one site a
 * town. The relic comes first, because a town that keeps one keeps paying
 * whatever the tide does. An apostle with nothing else to do steps off the
 * town centre toward a legal hex, as a prophet does, when the town it stands in
 * wants a site.
 */
function apostleCommand(state: GameState, player: Player, unit: Unit, sitting?: BotSitting): UnitChoice | null {
  const tried: BotCandidate[] = [];
  const here = placeRelicError(state, player.id, unit.id);
  if (here === null) {
    tried.push(chosenAt('leave the relic', 0));
    return {
      command: { type: 'placeRelic', playerId: player.id, unitId: unit.id },
      summary: 'Leaves its relic in this town, which keeps paying long after the apostle is gone.',
      candidates: tried,
    };
  }
  tried.push(refused('leave the relic', here));
  // **The Abbeys' planting** (Devotion batch DV9). Asked only while the rule
  // holds, so an apostle of an empire without the card reads exactly as before.
  const abbeys = apostlesRaiseHolySites(state, player.id);
  if (abbeys) {
    const plant = plantHolySiteError(state, player.id, unit.id);
    const town = townWantingSite(state, player, unit);
    if (plant === null && town !== null) {
      tried.push(chosenAt('raise a holy site', tried.length));
      return {
        command: { type: 'plantHolySite', playerId: player.id, unitId: unit.id },
        summary: `Raises a holy site on ${town.name}'s ground, which presses the faith as the first does.`,
        candidates: tried,
      };
    }
    tried.push(
      refused(
        'raise a holy site',
        plant ??
          'the town holding this hex already has a holy site, and a second beside it would press nothing new',
      ),
    );
  }
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    if (city.col === unit.col && city.row === unit.row) continue;
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    // The town has to be one a relic could actually be left in: the reducer's own
    // gate, asked of the apostle as though it stood there (bot batch BP9). The
    // walk used to ask only for the *shelf* (`cityWouldKeepRelic`), so an apostle
    // with a charge left walked between two towns that each kept a relic already,
    // for the rest of the game: the prophet's loop of fault 3, one arm over (seed
    // 7, turn 133 on). The gate also refuses a town that keeps one, which is the
    // clause `explainRelic` prices the apostle by.
    if (!cityWouldKeepRelic(state, city)) continue;
    if (relicErrorOn(state, player, unit, tile) !== null) continue;
    if (findPath(state, unit, tile) === null) continue;
    tried.push(chosenAt(`walk to ${city.name}`, tried.length));
    return {
      command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: { col: city.col, row: city.row } },
      summary: `Walks to ${city.name}, to leave a relic.`,
      candidates: tried,
      focus: { col: city.col, row: city.row },
    };
  }
  // A bought apostle spawns on the town centre, where a holy site may not
  // stand, so under The Abbeys it steps to a hex beside it where the stones
  // would be legal, when the town it stands in holds no site and the empire
  // has a religion to raise one for.
  if (
    abbeys &&
    plantingCost(state, player.id) === 'plantHolySite' &&
    townWantingSite(state, player, unit) !== null
  ) {
    const step = holySiteStep(state, player, unit);
    if (step !== null) {
      tried.push(chosenAt(`step to (${step.col},${step.row})`, tried.length));
      return {
        command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: step },
        summary: `Steps to (${step.col},${step.row}), where a holy site would be legal.`,
        candidates: tried,
        focus: step,
      };
    }
  }
  // An apostle with no relic to leave and no holy site to raise opens a mission.
  const mission = missionChoice(state, player, unit, tried, sitting);
  if (mission !== null) return mission;
  return standDown(
    state,
    unit,
    'No town of this empire would keep a relic, no town it can reach would take a mission worth opening, and its healing is unpriced.',
  );
}

/**
 * **The town this preacher opens a mission in**, or `null`
 * (`docs/plans/missions-2026-12-23.md`).
 *
 * The towns are ranked by what a mission there is worth after the walk
 * (`rankMissions`, `missions.ts`), which is the price the want book bought the
 * preacher at. The best few are asked for a way there, best first, because a
 * town across the sea may have none.
 */
function missionChoice(
  state: GameState,
  player: Player,
  unit: Unit,
  tried: BotCandidate[],
  sitting?: BotSitting,
): UnitChoice | null {
  const problem = missionaryProblem(state, player.id, unit.id);
  if (problem !== null) {
    tried.push(refused('open a mission', problem));
    return null;
  }
  const from = getTileAt(state.map, unit.col, unit.row);
  if (!from) return null;
  const ctx = seatContext(state, player, sitting);
  const prospects = missionProspects(state, player, ctx, unit.id);
  const ranked = rankMissions(state, player, ctx, prospects, from, unitDef(unit.type).movement);
  for (const { city, citizens, worth } of ranked.slice(0, MISSION_PATHS_ASKED)) {
    const label = `open a mission in ${city.name}`;
    const error = openMissionError(state, player.id, unit.id, city.id);
    if (error !== null) {
      tried.push(refused(label, error));
      continue;
    }
    tried.push({ label, score: worth.total, chosen: true, terms: worth.terms });
    return {
      command: { type: 'openMission', playerId: player.id, unitId: unit.id, cityId: city.id },
      summary: `Goes to open a mission in ${city.name}, which has ${citizens} citizens still to win.`,
      candidates: tried,
      focus: { col: city.col, row: city.row },
    };
  }
  tried.push(refused('open a mission', 'no town it can reach would gain by one'));
  return null;
}

/**
 * An inquisitor's arm: walk to the town of ours where a purge turns the most
 * citizens from other faiths, and purge there. It speaks where it stands when no
 * town would do better. Before 2026-12-28 the piece fell to the worker's arm and
 * never purged.
 */
function inquisitorCommand(state: GameState, player: Player, unit: Unit, sitting?: BotSitting): UnitChoice | null {
  const tried: BotCandidate[] = [];
  const problem = purgeError(state, player.id, unit.id);
  const here = getTileAt(state.map, unit.col, unit.row);
  if (problem !== null || !here) {
    return standDown(state, unit, `Cannot purge: ${problem ?? 'it is not on the map'}.`);
  }
  const stripped = strippedAt(state, player.id, here);
  for (const { city, stripped: there, worth } of purgeProspects(state, player, seatContext(state, player, sitting))) {
    if (there <= stripped) break;
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile || findPath(state, unit, tile) === null) continue;
    tried.push({ label: `walk to ${city.name}`, score: worth.total, chosen: true, terms: worth.terms });
    return {
      command: { type: 'moveUnit', playerId: player.id, unitId: unit.id, target: { col: city.col, row: city.row } },
      summary: `Walks to ${city.name}, where a purge would turn ${there} citizens from other faiths.`,
      candidates: tried,
      focus: { col: city.col, row: city.row },
    };
  }
  if (stripped > 0) {
    tried.push(chosenAt('purge', 0));
    return {
      command: { type: 'purge', playerId: player.id, unitId: unit.id },
      summary: `Purges here, which turns ${stripped} citizens from other faiths.`,
      candidates: tried,
    };
  }
  return standDown(state, unit, 'No town of this empire holds a citizen a purge would turn.');
}

/**
 * How many of the best towns for a mission are asked for a path before the
 * preacher gives up. A bound on the work of one decision, not a tuned figure: a town
 * with no path is one the sea or a mountain range cuts off, and its
 * neighbours usually are too.
 */
const MISSION_PATHS_ASKED = 4;

/**
 * Has this town a consecrated shelf, the clause `placeRelicError` calls
 * `cityKeepsRelics`? Asked of what the town holds (`townShelf`, Expansionist
 * batch E13), which is what the reducer asks.
 */
function cityWouldKeepRelic(state: GameState, city: City): boolean {
  return Boolean(buildingRelicOffer(state, city)) || cityKeepsRelics(townShelf(state, city));
}

/**
 * **A hex beside the piece where it would raise the stones on its next order**,
 * or `null`.
 *
 * The step exists for a bought prophet, which spawns on its town's centre where
 * no holy site may stand. Until bot batch BP9 it asked only whether the
 * *ground* beside the piece would take a site, so it also stepped a prophet
 * that had nothing to raise at all: a faith founded, no belief left to take,
 * and a town that already holds its site. On the new hex the same three facts
 * held, so the next decision stepped it again, usually straight back, because
 * each hex was the first legal neighbour of the other in `mapRange` order. No
 * score was involved. The end check of bot pass 3 found such a prophet making
 * eight moves a turn on seed 7 from turn 88 on (fault 3).
 *
 * So the step now asks the question the next order will ask. A hex qualifies
 * only when the piece standing there could raise a site and would want to:
 *
 *   · the simulation's own gate, `plantHolySiteError`, asked of a positional
 *     copy of the piece on that hex (charges, a pending belief, the city
 *     centre and the ground, all in the reducer's words);
 *   · and, for a faith already founded, a town holding that hex that has no
 *     site yet (`townWantingSiteAt`), the one-site-a-town clause the planting
 *     itself keeps.
 *
 * A piece with no such hex beside it stands down, and sleeps.
 */
function holySiteStep(
  state: GameState,
  player: Player,
  unit: Unit,
): { col: number; row: number } | null {
  if (HOLY_SITE === null) return null;
  const here = getTileAt(state.map, unit.col, unit.row);
  if (!here) return null;
  const founds = plantingCost(state, player.id) === 'foundReligion';
  for (const tile of mapRange(state.map, tileHex(here), 1)) {
    if (tile.col === unit.col && tile.row === unit.row) continue;
    if (improvementErrorAt(state, player.id, tile, HOLY_SITE) !== null) continue;
    if (!founds && townWantingSiteAt(state, player, tile.col, tile.row) === null) continue;
    if (plantErrorOn(state, player, unit, tile) !== null) continue;
    if (findPath(state, unit, tile) === null) continue;
    return { col: tile.col, row: tile.row };
  }
  return null;
}

/**
 * What `plantHolySiteError` would say with this piece standing on `tile`: the
 * gate asked of a shallow copy of the board with the piece moved there, and
 * nothing else changed. A plain object handed to a pure query, never a piece
 * put on the board (the walker idiom of `musterHex`, `campaign.ts`).
 */
function plantErrorOn(state: GameState, player: Player, unit: Unit, tile: Tile): string | null {
  return plantHolySiteError(boardWithPieceOn(state, unit, tile), player.id, unit.id);
}

/** What `placeRelicError` would say with this apostle standing on `tile`. `plantErrorOn`'s twin. */
function relicErrorOn(state: GameState, player: Player, unit: Unit, tile: Tile): string | null {
  return placeRelicError(boardWithPieceOn(state, unit, tile), player.id, unit.id);
}

/**
 * A shallow copy of the board with one piece moved to `tile`, standing there
 * with a move to act with, as it would on the turn it arrives. The two gates
 * above ask it; nothing is put on the real board.
 */
function boardWithPieceOn(state: GameState, unit: Unit, tile: Tile): GameState {
  const moved: Unit = { ...unit, col: tile.col, row: tile.row, movesLeft: Math.max(unit.movesLeft, 1) };
  return {
    ...state,
    units: state.units.map((piece) => (piece.id === unit.id ? moved : piece)),
  };
}

/**
 * The work a prophet plants, read off the table's own inverse — never by name,
 * which is the discipline `improvements.ts` keeps for the same lookup.
 */
const HOLY_SITE: ImprovementId | null = workForFamily('prophet');

/**
 * An idle caravan is sent on **the best-paying route the rules will take**, else
 * sleeps.
 *
 * The origin is named by the command rather than read off the board (the caravan
 * teleports into its gates), so every ordered pair of a town of this empire's
 * and a town anywhere is a candidate, gated by `startRouteError`.
 *
 * **The mode is named too** (`bestRouteMode`'s walk, `firstRouteMode`; the ruling of 2026-09-03): land
 * wherever a land route is legal, sea otherwise. Naming it rather than leaving
 * it out is what lets the bot reach a partner across a bay at all — the absent
 * field's default is a fact about the *path* and would take the land answer
 * even when the land answer is out of range.
 *
 * **One table, no pass privilege** (ruled 2026-09-04). The v1 walked its own
 * towns first and took the first legal pair, and said out loud that first-legal
 * was the only ordering it had; the user's ruling is that a seat should *"not
 * necessarily opt for international routes, greedily choose the best yields"*,
 * which cuts both ways — a foreign partner is neither preferred nor avoided, and
 * the only thing that decides is what the route pays. So own and foreign towns
 * are enumerated in one sweep of `state.cities` and every legal pair is priced
 * by `explainRoutePay`, which asks the simulation's own fold.
 *
 * Ties keep the pair the sweep met first (strictly-greater replaces), and the
 * sweep is `state.cities` in array order twice over — founding order, a fact
 * about the state — so two identical boards send the caravan the same way.
 * Everything about legality — at peace, met, in range, a path in some mode —
 * remains `startRouteError`'s, asked identically of every pair.
 */
function traderCommand(
  state: GameState,
  player: Player,
  unit: Unit,
  sitting?: BotSitting,
): UnitChoice | null {
  const ctx = seatContext(state, player, sitting);
  const tried: BotCandidate[] = [];
  let best: { from: City; to: City; mode: RouteMode; score: number; at: number } | null = null;

  for (const from of state.cities) {
    if (from.ownerId !== player.id) continue;
    for (const to of state.cities) {
      if (to.id === from.id) continue;
      // A foreign partner is named with its empire, because two seats may hold
      // towns of the same name and "Aldermarch → Aldermarch" is a row nobody
      // reading the feed could place.
      const label =
        to.ownerId === player.id
          ? `${from.name} → ${to.name}`
          : `${from.name} → ${to.name} (${seatName(state, to.ownerId)})`;
      const { mode, landRefusal } = firstRouteMode(state, player.id, unit.id, from.id, to.id);
      if (mode === null) {
        // Land's own sentence — the feed says why the ordinary road was no
        // good rather than reporting the sea to an empire with no coast.
        tried.push(refused(label, landRefusal ?? 'No route a caravan could take.'));
        continue;
      }
      // Priced in the mode it would actually run in (batch R1): a sea leg pays
      // `seaYieldPercent` more, and a table that ranked every pair by the land
      // reading would send the wagon the wrong way.
      const pay = explainRoutePay(state, from, to, ctx, mode);
      const at = tried.length;
      tried.push({ label: `${label} by ${mode}`, score: pay.total, chosen: false, terms: pay.terms });
      if (best === null || pay.total > best.score) best = { from, to, mode, score: pay.total, at };
    }
  }

  if (best === null) {
    return standDown(state, unit, 'No pair of towns will take a route from this empire.');
  }
  tried[best.at]!.chosen = true;
  const abroad = routeIsInternational(best.from, best.to);
  return {
    command: {
      type: 'startRoute',
      playerId: player.id,
      unitId: unit.id,
      fromCityId: best.from.id,
      toCityId: best.to.id,
      mode: best.mode,
    },
    summary:
      `Opens ${best.from.name} → ${best.to.name} by ${best.mode} — worth ${round1(best.score)} a turn, the best of ` +
      `${tried.length} pairs it weighed` +
      (abroad ? ', and it happens to end abroad.' : ', and it happens to stay at home.'),
    candidates: tried,
    focus: { col: best.to.col, row: best.to.row },
  };
}

/**
 * `bestRouteMode`'s answer, plus the land mode's refusal it met on the way.
 *
 * The same walk as `bestRouteMode` (`ROUTE_MODES` in order, the first mode
 * `startRouteError` accepts), written out so the land sentence is kept rather
 * than asked for again: `traderCommand` printed it for every refused pair by
 * calling `startRouteError` a second time, and each call surveys the route with
 * a path search. That repeat was about four per cent of a late bot turn
 * (browser performance audit 2026-10-06, finding 2b). The answers are the same
 * calls' answers, so nothing a bot decides changes.
 */
function firstRouteMode(
  state: GameState,
  playerId: number,
  unitId: number,
  fromCityId: number,
  toCityId: number,
): { mode: RouteMode | null; landRefusal: string | null } {
  let landRefusal: string | null = null;
  for (const mode of ROUTE_MODES) {
    const refusal = startRouteError(state, playerId, unitId, fromCityId, toCityId, mode);
    if (refusal === null) return { mode, landRefusal };
    if (mode === 'land') landRefusal = refusal;
  }
  return { mode: null, landRefusal };
}

// --- small readings ---------------------------------------------------------

function findUnit(state: GameState, unitId: number): Unit | undefined {
  for (const unit of state.units) {
    if (unit.id === unitId) return unit;
  }
  return undefined;
}

function countCities(state: GameState, playerId: number): number {
  let count = 0;
  for (const city of state.cities) {
    if (city.ownerId === playerId) count += 1;
  }
  return count;
}

/**
 * How many field soldiers this empire holds — `isFieldSoldier`'s count, and the
 * predicate itself lives in `campaign.ts` because the declaration asks it too.
 */
function countSoldiers(state: GameState, playerId: number): number {
  return fieldSoldiersOf(state, playerId).length;
}

/**
 * How many **ranging pieces** this empire holds or has queued — the count the
 * scout brake is spelled against.
 *
 * By the marker (`isExplorer`, which is `ignoresTerrainCost`) across the whole
 * roster rather than by one type, for the reason every reading in `src/sim/` is:
 * the day a second pathfinder ships, an empire holding three of the first and
 * three of the second is an empire with six scouts, and a per-type count would
 * cheerfully call that "under the cap" twice over.
 */
function countRangers(state: GameState, playerId: number): number {
  let count = 0;
  for (const id of UNIT_TYPE_IDS) {
    const def = unitDef(id);
    if (!isExplorer(def) || !isCombatant(def)) continue;
    count += countOwnedAndQueued(state, playerId, id);
  }
  return count;
}

/**
 * Every piece of the seat that founds a town, of any row, standing or marching,
 * and every such row in its towns' queues. The settlers whose authority a new
 * settler is priced after (`settlerTerms`).
 */
function foundersOwnedAndQueued(state: GameState, playerId: number): number {
  let count = 0;
  for (const unit of state.units) {
    if (unit.ownerId === playerId && unitDef(unit.type).foundsCity === true) count += 1;
  }
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    for (const item of city.queue) {
      if (item.kind === 'unit' && unitDef(item.id).foundsCity === true) count += 1;
    }
  }
  return count;
}

/**
 * How many of one unit type this empire holds **or has queued**.
 *
 * The queue half is what stops five towns each starting a settler in the same
 * window: a cap read off the board alone is a cap that is only true once a turn.
 */
function countOwnedAndQueued(state: GameState, playerId: number, type: UnitTypeId): number {
  let count = 0;
  for (const unit of state.units) {
    if (unit.ownerId === playerId && unit.type === type) count += 1;
  }
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    for (const item of city.queue) {
      if (item.kind === 'unit' && item.id === type) count += 1;
    }
  }
  return count;
}

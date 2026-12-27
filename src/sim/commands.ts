import type { IndependentNews } from './independentTurns';
import { answerPactAt, answerPactError, noticeError, proposePactAt, proposePactError, setNotice } from './pactVerbs';
import { type PactAsk, type PactEndReport, isPactAsk, pactProposal, pactBetween } from './pacts';
import { technologyOfferError, chooseTechnologyOffer } from './researchOffers';
import { recomputeAllVisibility } from './visibility';
import { greatWorkPurchaseError, purchaseGreatWorkPoints, greatWorkBoonError, chooseGreatWorkBoon, projectionError, beginProjection, greatWorkEventsSince } from './greatWork';
import { type GreatWorkEvent, type WorkElement, type WorkCurrency, isWorkYield } from './greatWorkData';
import { projectDef } from './projectData';
import { ranksHeld } from './ranks';
import { closeMilestoneAge, milestonePickNeeded, pickMilestone, pickMilestoneError } from './wagerMilestones';
import { collectMilestoneAwards } from './wagers';
/**
 * The one entry point that changes the game: `applyCommand(state, command)`.
 *
 * Everything a player (or an AI, or a replay, or the network) can do is a plain
 * JSON object. Nothing outside this module may mutate a `GameState`; if a new
 * rule needs to change the world it becomes a command type here, or a turn
 * phase in `turn.ts` that this reducer invokes.
 *
 * Mutation contract
 * -----------------
 * On success the command mutates `state` **in place** and returns `{ ok: true }`.
 * On failure it returns `{ ok: false, error }` and the state is left *exactly*
 * as it was — every handler validates completely before it writes anything, so
 * a rejected command is unobservable. Callers may rely on that: a failed
 * command is never appended to the log (see `dispatch` in `game.ts`).
 *
 * In-place mutation is deliberate, not laziness. A Civ-sized state is a big
 * object graph and copying it every command would cost more than the whole
 * simulation; undo, replay and "what did the last turn change?" are served by
 * re-running the command log from `newGame`, which is cheap because the log is
 * tiny and generation is deterministic. Structural sharing would buy immutable
 * snapshots at the price of making every rule harder to write.
 *
 * Exhaustiveness
 * --------------
 * The switch ends in a `never`-typed default: adding a member to `Command`
 * without handling it here is a compile error, not a silent no-op. The same
 * branch still returns an error at runtime, because a command can arrive from a
 * save file or a socket and be anything at all.
 *
 * Who is acting
 * -------------
 * Turns are simultaneous: everyone plays inside one shared window, so a command
 * cannot be attributed to "whoever's turn it is". Every command therefore names
 * its author in `playerId`, and every handler checks that author before it
 * checks anything else — the player exists, owns what it is about to move, and
 * has not already ended the turn. A remote peer's command is validated by the
 * same code that validates the local player's, because there is only one code.
 *
 * Contention
 * ----------
 * Two players reaching for the same tile in the same window are resolved by the
 * position of their commands in the log: the first one applied gets the tile and
 * the second is rejected, exactly as if they had been sequential. Log order is
 * the whole of the tie-break, which is what keeps a replay identical to the game
 * it replays.
 *
 * Combat is not an exception to any of this
 * -----------------------------------------
 * An `attack` is a command like every other: it resolves immediately, in log
 * order, and it rolls its dice from `state.rng` as a state mutation. There is no
 * combat phase, no batching of a turn's attacks, and no window in which a
 * declared attack waits for anything. That is the whole model, and the case
 * everybody asks about needs no rule of its own: a unit killed by an earlier
 * command in the same window is gone from `state.units`, so a later command *by*
 * it fails at the id lookup and a later command *against* it finds nothing to
 * attack — both refused cleanly, both leaving the state byte-identical. The
 * validate-fully contract above is what buys that for free.
 */

import { type ArrivalReport, arriveOnTile, isEmptyArrival } from './arrival';
import { type BuildingId, isBuildingId } from './buildingData';
import { isProjectId } from './projectData';
import {
  type CompletionGrantReport,
  type ConsecrationReport,
  type ProjectCompletionReport,
  projectReports,
  type StarvationReport,
  type WonderCompletion,
  assignableTiles,
  citizenFocusError,
  cityAt,
  foundCityAt,
  foundingError,
  payOccasionRiders,
  type TileCurrency,
  purchaseTileAt,
  refreshCityDerived,
  realiseItem,
  settleCardTaken,
  settleProductionWindfall,
  doubledWork,
  takeBlockedBy,
  takeTile,
  takeableTiles,
  tileOwnerPlayerId,
  tilePurchaseError,
  unitProductionCost,
  openWaitingDoctrineOffer,
} from './cities';
import {
  type CombatOutcome,
  type SiegeReport,
  type WallShotReport,
  applyCombat,
  fortifyError,
  fortifyUntilHealedError,
  updateElimination,
} from './combat';
import { discoveryChoiceError, settleDiscovery } from './discoveries';
import { type ExploreEndReport, aimExplorer, autoExploreError } from './explore';
import { type ImprovementId, improvementDef } from './improvementData';
import {
  type PillageReport,
  aRow,
  buildImprovementAt,
  chopCity,
  chopError,
  chopFeatureAt,
  improvementError,
  pillageAt,
  pillageError,
  repairImprovementAt,
  repairImprovementError,
  removeImprovementAt,
  removeImprovementError,
} from './improvements';
import { type DisbandReport, unitUpkeepOf } from './upkeep';
import {
  greatPersonActAt,
  greatPersonActError,
  greatPersonChoiceProblem,
  greatPersonPurchaseError,
  greatPersonWorkAt,
  greatPersonWorkError,
  purchaseGreatPersonOfferAt,
  redrawGreatPersonOffer,
  settleGreatPersonChoice,
} from './greatPeople';
import { type Tile, getTileAt, tileIndex } from './map';
import { beginMission, openMissionError, settleMissionArrival } from './missionErrands';
import { type RerouteReport, advanceAlongPath, rerouteReport, swapPlaces } from './movement';
import { type Cell, canStopOn, findPath, isPassable, planSwap } from './pathfind';
import {
  type HolySitePlanting,
  type PurgeReport,
  beliefChoiceError,
  gainBeliefAt,
  gainBeliefError,
  performRiteAt,
  plantHolySiteAt,
  plantHolySiteError,
  purgeAt,
  purgeError,
  greatRiteAt,
  greatRiteError,
  healAdjacentAt,
  healAdjacentError,
  placeRelicAt,
  placeRelicError,
  renameReligionAt,
  renameReligionError,
  rerollError,
  riteError,
  settleBeliefChoice,
  settleReroll,
} from './religion';
import {
  type PurchaseCurrency,
  type PurchasableItem,
  contributeAt,
  contributeError,
  isRouteItem,
  purchaseError,
  purchaseItemAt,
  type PurchasableProject,
  purchaseProjectAt,
  readPurchasableProject,
  purchaseGate,
  routePrice,
} from './purchase';
import type { RiteId } from './religionData';
import { settleFreshPayouts } from './freshPayouts';
import { planRecruitment, renownThreshold, settleRenownWindfall } from './renown';
import { type CitizenFocus, RULES, isCitizenFocus } from './rulesData';
import {
  type CensusRecord,
  type City,
  type GameState,
  type Player,
  type QueueItem,
  allTurnsEnded,
  bumpPiecesOnly,
  bumpRevision,
  cityById,
  clearTurnEnded,
  createUnit,
  frontKey,
  hasEndedTurn,
  playerById,
  reaimProduction,
  removeUnit,
  buyWithFaith,
  buyWithGold,
  unitById,
  wakeUnit,
  realPlayers,
} from './state';
import { seatPeople } from './leaderData';
import { bumpEconomy, standingYieldRevision } from './slate';
import { lawReadsTrenches } from './statecraft/evaluator';
// The Vizier's Hall's law, read where every other non-yield building fact is
// (`buildingEffects.ts`) so the reducer names no building.
import { cityQueueFloor, queueFloorRefusal } from './buildingEffects';
import {
  adoptGovernmentAt,
  doctrineChoiceError,
  doctrineSkipError,
  forgetTheLaw,
  governmentChoiceError,
  openWaitingOrderOffer,
  orderChoiceError,
  reformAt,
  reformError,
  orderOpensChairs,
  recordScalingOccasion,
  refitSlots,
  settleCountedChairs,
  settleDoctrineChoice,
  settleDoctrineSkip,
  settleOrderChoice,
  orderPassError,
  pruneOrderHand,
  settleOrderPass,
  settleCouncilFit,
  slotOrderAt,
  slotOrderError,
  unslotOrderAt,
  unslotOrderError,
} from './statecraft';
import type { WindfallOccasionFacts } from './statecraft/evaluator';
// Expansionist batch E12: what a town holds, a card's grants included.
import { townShelf } from './statecraft/evaluator';
// The New Exchange: a second copy is not "already built".
import { secondBuildingCopyOpen } from './statecraft/evaluator';
import {
  type LevyUse,
  type OrderId,
  type OrderSlotGrant,
  LEVY_USES,
  doctrineDef,
  orderDef,
} from './statecraftData';
import {
  type ResearchQueueMode,
  buildError,
  pruneExtraBuildingQueues,
  buyResearchAt,
  chooseResearchFor,
  dequeueResearchError,
  dequeueResearchFor,
  opusOpen,
  researchError,
  researchPurchaseError,
} from './tech';
import type { TechAge, TechId } from './techData';
import {
  type RouteEndReport,
  type RouteMode,
  cancelRouteError,
  endRoute,
  endRoutesBannedAbroad,
  routeModeFor,
  routeStartable,
  startRouteAt,
  startRouteError,
} from './trade';
import { type BeadAward, beadMarks, beadsSince } from './beads';
import { dismissCensusAt, dismissCensusError } from './census';
import { type TriumphAward, triumphsAwarded } from './triumphs';
import { runEndOfTurn } from './turn';
import { atWar, warBetween } from './wars';
import {
  type DealExecution,
  type PeaceOutcome,
  type RazeReport,
  type WarDeclaredReport,
  acceptDealAt,
  annexCityAt,
  annexCityError,
  answerDealError,
  declareWarAt,
  declareWarError,
  declinePeaceAt,
  declinePeaceError,
  dropProposal,
  peaceIsSigned,
  proposeDealAt,
  proposeDealError,
  proposePeaceError,
  razeCityAt,
  razeCityError,
  setPeaceOfferAt,
  settlePeacePair,
  withdrawDealError,
  withdrawPeaceError,
} from './diplomacy';
import { type DealEndReport, type DealTerms, type OfferEndReport, proposalById } from './deals';
import type { CampBounty } from './camps';
import type { CommissionReport } from './commissions';
import type { UnrestReport } from './unrest';
import { type GuildReport, dismissSpecialistAt, dismissSpecialistError } from './guilds';
import { levyAt, levyError } from './levies';
import { type SpecialistFamily, isSpecialistFamily } from './greatPeopleData';
import { type UnitTypeId, isCivilian, isCombatant, isUnitTypeId, unitDef } from './unitData';
import { caravanTypeFor } from './routes';
import { hasStackingRoom, sleepError } from './units';
import { foreignSoldierInSight, recomputeMarchSight, recomputeVisibility } from './visibility';

// --- command types ----------------------------------------------------------

/**
 * The part every command shares: who issued it.
 *
 * Not "whose turn it is" — there is no such thing under simultaneous turns —
 * but the authority the command is claiming. In single player the UI stamps its
 * local seat on everything it sends; over a network the server stamps the
 * connection it arrived on. Either way the reducer trusts the field only as far
 * as it validates it.
 */
interface PlayerCommand {
  /** Id of the player acting. Must name a player in `state.players`. */
  playerId: number;
}

/**
 * Ends this player's turn. Every other player may still be acting; when the
 * last outstanding seat ends, the end-of-turn phases resolve, every seat reopens
 * and the turn counter advances.
 */
interface EndTurnCommand extends PlayerCommand {
  type: 'endTurn';
}

/**
 * Orders a unit to `target`, however far away it is.
 *
 * One command covers both a single step and a ten-turn march: the reducer finds
 * the route, walks as much of it as this turn's movement pays for, and parks the
 * remainder on the unit as a standing order that `spendLeftoverMovement` walks
 * at the end of the turn, on whatever that turn had left. A
 * second `moveUnit` for the same unit replaces the first — the player changed
 * their mind, and half of an abandoned route is not a plan.
 *
 * **A unit with no movement left is a legal subject**, and walks none of the
 * route: it records the whole thing as a standing order and sets off next turn.
 * "As much as this turn's movement pays for" is exactly none of it, which is why
 * this needs no clause of its own — see `applyMoveUnit`.
 *
 * `playerId` must own the unit and must not have ended the turn: a seat that has
 * declared itself finished is finished, however much movement its units have
 * left.
 */
export interface MoveUnitCommand extends PlayerCommand {
  type: 'moveUnit';
  unitId: number;
  target: Cell;
}

/**
 * Cancels a unit's standing order, leaving it where it is.
 *
 * The other half of `moveUnit`: an order that spans turns is resumed by
 * `spendLeftoverMovement` without asking again, so there has to be a way to say
 * "stop".
 * It names the unit rather than carrying the route, because the route is
 * whatever the unit is still holding — a command that restated it could disagree
 * with the state it was meant to clear.
 *
 * It is *not* a movement command: nothing on the board moves, and the unit keeps
 * every movement point it has. It is still turn-gated exactly like `moveUnit`,
 * and that is a deliberate choice rather than an inherited one. A stored order is
 * a decision the player made during their turn, and `spendLeftoverMovement` will act on
 * it in the resolution that a finished seat has already handed over to. Letting a
 * seat that has declared itself finished reach back in and revoke that decision
 * would make "I have ended my turn" mean less than it says — and under
 * simultaneous turns it would be a second, quieter turn taken after everyone
 * else's window closed.
 *
 * Refusing on a unit with no stored order is deliberate too: "cancel nothing"
 * has no effect to log, and an accepted no-op would put a command in the log
 * that a replay has to apply and that says nothing about what happened.
 */
interface CancelOrderCommand extends PlayerCommand {
  type: 'cancelOrder';
  unitId: number;
}

/**
 * Puts a new unit on the board. Used by tests and debugging today, and by city
 * production once cities can build; keeping it a command means all three go
 * through the same validation instead of reaching into `state.units`.
 *
 * The two ids are different questions and both are checked. `playerId` is who
 * *asked* — a debug console, a test, or (later) the production system acting for
 * a city's owner; `ownerId` is whose unit the new piece becomes. They usually
 * coincide and are allowed not to, which is why ending the turn does not close
 * this command the way it closes `moveUnit`.
 */
interface SpawnUnitCommand extends PlayerCommand {
  type: 'spawnUnit';
  /** The player the new unit belongs to, which need not be `playerId`. */
  ownerId: number;
  unitType: UnitTypeId;
  at: Cell;
}

/**
 * Spends a settler to plant a city on the tile it is standing on.
 *
 * The unit is *consumed*, not moved — it is the city now — so this is one of the
 * few commands that removes something from the board. It names the unit rather
 * than the tile because the settler is what authorises it: the tile is wherever
 * that unit happens to be, and asking for a tile would invite a UI that let a
 * player found a city across the map.
 *
 * Turn-gated exactly like `moveUnit`: founding a city is an act, and a seat that
 * has declared itself finished has finished acting.
 */
interface FoundCityCommand extends PlayerCommand {
  type: 'foundCity';
  settlerUnitId: number;
}

/**
 * Replaces a city's production queue wholesale.
 *
 * Whole-queue replacement rather than push/remove/reorder commands, for three
 * reasons: the queue is short, the resulting command is a complete statement of
 * intent (so a replay never depends on a queue's prior contents), and one
 * validation path covers every edit the UI can make. The panel builds the array
 * it wants and sends it; the reducer either takes all of it or none.
 *
 * Order is the player's intent and is preserved exactly. Turn-gated like
 * `moveUnit` — a finished seat is finished, and letting it keep re-planning
 * production would be a second, quieter turn.
 */
interface SetCityProductionCommand extends PlayerCommand {
  type: 'setCityProduction';
  cityId: number;
  queue: QueueItem[];
}

/**
 * Pins this city's citizens to a set of tiles, replacing whatever was pinned
 * before.
 *
 * Whole-list replacement for the same three reasons `setCityProduction` is (see
 * above): the list is short, the command is a complete statement of intent, and
 * one validation path covers every edit the panel can make.
 *
 * Every cell must be a tile this city could actually work — its own, workable,
 * inside the work radius — or a hex it may take from another town of the same
 * empire (`takeableTiles`; the user's ruling of 2026-10-17, `docs/flags.md`
 * (aaaaaaa)). A pin on such a hex takes it: the hex becomes this town's and
 * stays so when the pin is lifted. There may be no more cells than the city has
 * citizens. Refusing at the gate is what keeps the panel honest: a pin that
 * could never be honoured would be a dot the player put on the board and the
 * simulation quietly ignored.
 *
 * Turn-gated like `moveUnit`: re-planning who works what is an act, and a seat
 * that has declared itself finished has finished acting.
 */
interface SetLockedTilesCommand extends PlayerCommand {
  type: 'setLockedTiles';
  cityId: number;
  cells: Cell[];
}

/**
 * Points a city's citizens at a yield, and says whether the town may grow.
 *
 * `setLockedTiles`' sibling one grade coarser — a pin says *this hex*, this says
 * *this kind of hex* — and the one verb the focus pane has. Both halves ride one
 * command because they are one arrangement a player edits in one place, and a
 * seat that sent them separately would land two log entries for one click.
 *
 * **An absent field is a half not named**, not a half cleared: `focus` alone
 * leaves the avoid-growth mark as it was, and `avoidGrowth` alone leaves the
 * focus. Clearing is said out loud — `focus: 'default'` for the balanced
 * ordering, `avoidGrowth: false` for a town that may grow again — which is what
 * lets the two controls dispatch independently without either erasing the other.
 *
 * Turn-gated like `setLockedTiles`, and refused for a **puppet**: a town that
 * chooses for itself what to build chooses for itself where its people stand
 * (`citizenFocusError`, which is also what greys the control).
 */
interface SetCitizenFocusCommand extends PlayerCommand {
  type: 'setCitizenFocus';
  cityId: number;
  focus?: CitizenFocus;
  avoidGrowth?: boolean;
}

/**
 * Sends one of a city's guildsmen back to the fields (ledger Entry XLVIII).
 *
 * **The only verb the guild system has**, and it only ever *removes*: there is
 * no way to add a specialist, choose a family, or hold a seat open. That is the
 * ruling — passive, unlimited, ignorable — and this exists for the one case a
 * player can be hurt by it, a town that has grown into famine and needs the hex
 * back.
 *
 * The bar restarts (`City.guildBasket` to zero), which is what stops the verb
 * being a dial: a town that could dismiss and re-form at will would have found a
 * way to choose a family. See `dismissSpecialistAt`.
 *
 * Turn-gated like `setLockedTiles`, and for its reason exactly: deciding where a
 * town's people stand is an act, and a seat that has declared itself finished
 * has finished acting.
 */
interface DismissSpecialistCommand extends PlayerCommand {
  type: 'dismissSpecialist';
  cityId: number;
  family: SpecialistFamily;
}

/**
 * Spends one of a town's citizens on a levy (batch L, `levies.ts`). `use` names
 * what the citizen buys, and the player must hold a card that grants it. The
 * town needs at least two citizens and must not have levied within its waiting
 * period. Refusals come from `levyError`, the same function the city panel
 * greys its menu with.
 */
interface LevyCitizenCommand extends PlayerCommand {
  type: 'levyCitizen';
  cityId: number;
  use: LevyUse;
  /**
   * The rite to say over the realm, for the use `rite` (Human Sacrifice, batch
   * DT19). Required for that use and refused on any other. A log written before
   * the field existed has no `rite` use, so it replays as it did.
   */
  rite?: RiteId;
}

/**
 * Points this player's science at a technology — and at everything that
 * technology needs.
 *
 * Choosing is aiming rather than spending: progress *is* `Player.sciencePool`
 * (see `tech.ts`), so there is nothing to cancel, refund or bank separately, and
 * switching mid-research is legal and lossless. A player who reacts to something
 * another seat did inside the same turn window keeps every beaker they banked.
 *
 * **The target need not be reachable.** Naming a locked node names its
 * unresearched prerequisites too, in `researchExpansion`'s order, and the whole
 * list becomes the plan: the head is what `sciencePool` is aimed at and the rest
 * is `Player.researchQueue`. That is the entire feature — clicking a distant
 * node is one command, not a lesson in the tree.
 *
 * `queue` says what to do with what is already lined up, and its **absent value
 * is `'replace'`**, which is what this command meant before a queue existed: a
 * log written by an older build replays byte-identically, because a target whose
 * prerequisites were met expands to itself and a plan that was one node long is
 * replaced by a plan that is one node long. `'append'` is the shift-click — a
 * second destination rather than a second mind — and adds only what the plan
 * does not already hold.
 *
 * Refused when the command would change nothing: a technology already held, and
 * a plan that comes out identical to the one already standing (re-choosing the
 * current research with an empty queue is the commonest case). An accepted no-op
 * is a log entry a replay has to apply and that says nothing about what happened.
 *
 * Turn-gated like `setCityProduction`: choosing what to learn is an act, and a
 * seat that has declared itself finished has finished acting.
 */
interface ChooseResearchCommand extends PlayerCommand {
  type: 'chooseResearch';
  techId: TechId;
  queue?: ResearchQueueMode;
}

/**
 * Takes a technology out of this player's research plan.
 *
 * `chooseResearch`'s other half, and `cancelOrder` one system over: a plan that
 * spans a dozen turns has to be revisable without being re-drawn from scratch.
 * It names the technology rather than an index for `cancelOrder`'s reason — an
 * index is a statement about a list the player may have been looking at two
 * commands ago, and a name is a statement about what they meant.
 *
 * **Everything that only made sense because of it goes too**, transitively:
 * dropping Bronzeworking drops the Iron Working standing behind it. The
 * alternative is a plan holding rows the completion phase would silently step
 * over, which is a plan that lies about what will be learnt.
 *
 * The named technology may be the current research; the plan is one list and
 * this is one rule over it (see `researchPlan`). Dropping the head simply
 * promotes whatever was behind it, and the pool is not touched — this is a
 * switch, and switching has always been free.
 *
 * Refused when the technology is not in the plan at all, and turn-gated exactly
 * like `chooseResearch`.
 */
interface DequeueResearchCommand extends PlayerCommand {
  type: 'dequeueResearch';
  techId: TechId;
}

/**
 * Pays gold to finish the technology this player is researching, under The
 * Longitude Prize (the `goldBuysResearch` rule, the Commerce Doctrines of
 * 2026-12-16).
 *
 * It names nothing but the player: the node is the one being researched, and
 * the price is `explainResearchPurchase`'s, read again when the command is
 * applied, so a log replays to the same charge. Refused, with the state
 * unchanged, when no card gives the rule, nothing is being researched, or the
 * treasury cannot pay (`researchPurchaseError`). Turn-gated like
 * `chooseResearch`.
 */
interface BuyResearchCommand extends PlayerCommand {
  type: 'buyResearch';
  /** The bank that pays. Absent means gold. Faith needs The Commendams. */
  currency?: 'gold' | 'faith';
}

/**
 * Attacks whatever of somebody else's is standing on `target`.
 *
 * A command of its own rather than an overload of `moveUnit`, and that is the
 * important part of the design. Attacking and moving look similar from a mouse's
 * point of view and are nothing alike underneath: one spends movement and can be
 * half-completed across several turns, the other spends the whole turn, rolls
 * dice, and may end with the actor dead. Folding them together would mean a
 * mis-aimed move order could start a war, a path preview would have to mean two
 * things, and the reducer would have to guess which the player meant. So the UI
 * decides — right-click an enemy is an attack, right-click ground is a move —
 * and the log records which was intended rather than what happened to be there.
 *
 * The tile is named, not the victim. What is actually hit is the targeting rule
 * in `combat.ts` (walls, then the garrison, then capture — civilians last),
 * asked at the moment the command applies — so a defender that died to an
 * earlier command in the same turn window simply is not there, and the attack
 * is refused or lands on whatever remains. The interface asks the same question
 * through `previewCombat` and therefore always aims at the thing that will be
 * hit.
 *
 * Melee or ranged is decided by the *unit*, never by the command: a type with
 * `rangedStrength` shoots and a type without it closes. One command, because
 * from the player's side it is one gesture.
 *
 * Turn-gated like `moveUnit`: fighting is an act, and a seat that has declared
 * itself finished has finished acting.
 */
interface AttackCommand extends PlayerCommand {
  type: 'attack';
  unitId: number;
  target: Cell;
}

/**
 * Digs a unit in where it stands.
 *
 * The cheapest possible order and the most valuable: it costs nothing, it can be
 * given with no movement left, and it pays a flat `combat.fortifyBonus` of
 * defence from the first turn, which does not grow. It breaks the moment the
 * unit moves or attacks (see `breakFortify`), so it is a standing decision
 * rather than a toggle to be micromanaged.
 *
 * It does *not* require movement, unlike founding a city. Fortifying is what a
 * unit that has already marched does with the rest of its turn, and requiring
 * movement would make the order useless in exactly the situation it exists for —
 * a unit that just arrived somewhere it means to hold.
 *
 * Re-fortifying an already-fortified unit is refused, for the reason
 * `chooseResearch` refuses re-choosing: it would change nothing and put a log
 * entry in the save that says nothing. There is no "unfortify" command either —
 * moving is how a unit stands up, and a second verb for it would be a second way
 * to say the same thing.
 *
 * **A dug-in unit wakes** (the rulings of 2026-11-21, `docs/flags.md`). Plain
 * or not, it asks for orders again when a foreign soldier comes into its own
 * sight or when it is attacked, and it stays dug in with its bonus when it
 * does (`Unit.dugIn`). An order given while an enemy is already in sight is
 * the player's answer to that threat: the handler marks it
 * (`Unit.enemyInSight`), so the unit stays quiet until its sight is clear and
 * an enemy next enters it.
 *
 * **`untilHealed: true` is "fortify until healed"**. The unit also wakes when
 * its health is full. A flag on this command rather than a command of its own,
 * because it is the same order with one more end: the same handler, the same
 * clock (`COMMAND_CLOCKS`), and the same arm of `orderedUnitId`. The key is
 * `true` or absent; any other value is refused.
 *
 * A unit that is already dug in may take the flagged order if it is hurt
 * (`fortifyUntilHealedError`), and an awake one may take either order
 * (`fortifyError`). Both keep the trench and its bonus.
 */
interface FortifyCommand extends PlayerCommand {
  type: 'fortify';
  unitId: number;
  untilHealed?: true;
}

/**
 * Tells a civilian to sleep where it stands.
 *
 * `fortify`'s civilian twin, and shaped exactly like it: it names the unit and
 * nothing else, it costs nothing, it can be given with no movement left, and it
 * is refused when it would change nothing. What it buys is not defence but
 * *silence* — a sleeping unit stops blocking End Turn and stops being the piece
 * the camera flies to when the turn opens (`ui/turnBlockers.ts`). See
 * `Unit.sleeping` for the whole of what it means.
 *
 * There is no "wake" command, and that is the design rather than an omission.
 * **Every command that names a sleeping unit wakes it** — see `wakeActorUnit`
 * below — because an order *is* a waking, and a player who has decided to move a
 * sleeping worker should not have to say so twice. The word for waking a piece
 * you have no other use for is `cancelOrder`, which already means "never mind".
 *
 * Turn-gated like `fortify`: a seat that has declared itself finished has
 * finished giving orders, and this is one.
 */
interface SleepUnitCommand extends PlayerCommand {
  type: 'sleepUnit';
  unitId: number;
}

/**
 * Tells a soldier or a scout to seek out unexplored land on its own, or calls
 * it back.
 *
 * A toggle, and an order like `moveUnit`: setting it
 * drops whatever the piece was doing — the path it held, the sleep it was
 * given — and aims it at the nearest hex whose own sight would still show its
 * empire something new (`exploreTarget` in `explore.ts` is the whole rule).
 * The `marchExplorers` phase re-aims the piece every resolution until the
 * search comes back empty, at which point the flag is deleted and
 * `TurnReport.exploreEnded` says so. Any *other* accepted order naming the
 * unit clears the flag (`applyCommand`'s one seam, `sleeping`'s argument
 * exactly), so a piece told to do anything at all is a piece called back —
 * and `cancelOrder` is the plain "never mind".
 *
 * Turn-gated like every other order, and refused for a piece that is neither
 * a combatant nor the explorer (`autoExploreError` — a kind, never a name): a
 * worker ranging ahead is a worker walking into somebody's spear for nothing
 * it can use.
 */
interface SetAutoExploreCommand extends PlayerCommand {
  type: 'setAutoExplore';
  unitId: number;
  on: boolean;
}

/**
 * Spends one of a worker's charges to lay an improvement on the tile it stands
 * on.
 *
 * It names the unit and the improvement, never the tile — the worker is what
 * authorises the work and the tile is wherever that worker happens to be, which
 * is `foundCity`'s argument exactly. A command that carried a target would
 * invite an interface that let a player farm a hex on the other side of the map.
 *
 * **Instant.** There is no progress, no partial state and no "worker is busy"
 * flag: the improvement is on the ground the moment the command is accepted.
 * That is the whole architectural reason the charge model was chosen (design
 * ledger, M7) — under simultaneous turns a half-built farm is a thing two seats
 * can contend over, and this game has no such thing.
 *
 * It spends *all* the unit's remaining movement, unlike `pillage`, which spends
 * one point. Building is the turn's work.
 *
 * Turn-gated like `moveUnit`: building is an act, and a seat that has declared
 * itself finished has finished acting.
 */
interface BuildImprovementCommand extends PlayerCommand {
  type: 'buildImprovement';
  unitId: number;
  improvement: ImprovementId;
}

/**
 * Spends one of a worker's charges to clear the feature it is standing in, and
 * banks the timber in the city that owns the ground.
 *
 * `buildImprovement`'s mirror image and deliberately shaped like it: it names
 * the unit and nothing else, it is instant, it spends all remaining movement,
 * and a worker that empties its charges on it is consumed. What it does *not*
 * name is the feature — the feature is whatever the worker is standing in, for
 * the same reason the tile is wherever the worker is. A command that carried one
 * could disagree with the ground, and the ground is the truth.
 *
 * It is a command of its own rather than a seventh `improvement`, because the
 * two are not the same act: an improvement goes *on* a tile and pays forever, a
 * chop takes something *off* and pays once. Folding them together would have
 * meant an improvement id that names no improvement, and `buildImprovementAt`
 * branching on it.
 *
 * Turn-gated like `moveUnit`: felling a wood is an act, and a seat that has
 * declared itself finished has finished acting.
 */
interface ChopFeatureCommand extends PlayerCommand {
  type: 'chopFeature';
  unitId: number;
}

/**
 * Takes an improvement back off your own ground, for nothing.
 *
 * `ChopFeatureCommand`'s shape exactly — it names the unit and nothing else, it
 * is instant, and it spends all remaining movement — and it names no tile for
 * that command's reason: the hex is wherever the worker is standing, and a
 * command that carried one could disagree with the ground.
 *
 * What it does **not** cost is a charge. A charge buys a thing that stands on
 * the hex afterwards; this leaves nothing behind, and a worker used up undoing
 * its own work would make a mistake twice as expensive as the mistake.
 *
 * A command of its own rather than a mode of `pillage`, and the difference is
 * the whole ruling (`docs/flags.md`, note 12): a raid is a raider's verb on
 * somebody else's land, it is an act of war and it pays salvage; this is a
 * worker's verb on your own, it is housekeeping and it pays nothing. Folding
 * them together would have meant one verb whose rules changed depending on who
 * owned the ground under it.
 *
 * Turn-gated like `moveUnit`: taking a farm up is an act, and a seat that has
 * declared itself finished has finished acting.
 */
interface RemoveImprovementCommand extends PlayerCommand {
  type: 'removeImprovement';
  unitId: number;
}

interface RepairImprovementCommand extends PlayerCommand {
  type: 'repairImprovement';
  unitId: number;
}

/**
 * Tears an improvement out of ground that is not yours, and pockets the salvage.
 *
 * A command of its own rather than a mode of `attack`, for `attack`'s own
 * reason: the two look similar from a mouse's point of view and are nothing
 * alike underneath. An attack rolls dice, may kill the actor and spends the
 * whole turn; a raid is deterministic, costs a single movement point and leaves
 * the column riding on. Folding them together would mean a mis-aimed order
 * burned a farm instead of starting a fight.
 *
 * Like `attack` and `foundCity` it names no tile: the tile is where the unit is.
 * Turn-gated like every other act.
 */
interface PillageCommand extends PlayerCommand {
  type: 'pillage';
  unitId: number;
}

/**
 * Buys one unowned tile for one of this player's cities, with gold.
 *
 * The first gold sink the game has (playable.md item 2). It names the city as
 * well as the hex, and both are load-bearing: the hex is the ground, and the
 * city is who will own and work it — a tile in the overlap of two towns is a
 * different purchase depending on which one is buying, and the price is quoted
 * against the buyer's rings.
 *
 * Instant and complete, like `buildImprovement`: there is no part-paid tile. The
 * whole of the rule is `tilePurchaseError` (`cities.ts`), which the overlay also
 * greys its tags with — so a tag a player can click is a command this accepts,
 * and the sentence they read on a refusal is this reducer's own.
 *
 * Turn-gated like every other act. A seat that has declared itself finished has
 * finished spending.
 */
interface PurchaseTileCommand extends PlayerCommand {
  type: 'purchaseTile';
  cityId: number;
  col: number;
  row: number;
  /** The bank that pays. Absent is gold; faith needs The Temenos. */
  currency?: TileCurrency;
}

/**
 * Takes one of the three boons a claimed ruin or village is offering.
 *
 * **The first draft pick this game has** (design ledger, Entry XV — offers from
 * `state.rng`, the pick as a command), and the shape Statecraft inherits rather
 * than re-inventing. Three things about it are the doctrine rather than this
 * feature:
 *
 * It names an **index, never an id**. An index can only ever refer to something
 * the player was actually dealt, so a client cannot ask for a card it was not
 * offered — the reducer does not have to re-derive the legal set to find out, it
 * simply looks at the offer it stored. An id would make every pick a question
 * about the whole pool.
 *
 * There is **no reroll and no decline** on a *discovery*. The offer is the
 * decision; a pick that could be refused would be an offer that can sit in the
 * state forever, and the End Turn blocker exists precisely to stop that. The
 * shape Entry XV predicted arrived on the Statecraft draft instead — the dice of
 * the Magister went and `rerollOffer` buys a second hand for faith — and it is a
 * command of its own, which was the point: a reroll is a thing you spend
 * something on, never a mode of a pick.
 *
 * Turn-gated like every other act: choosing what the ruins gave you is an act,
 * and a seat that has declared itself finished has finished acting. That is not
 * a trap — the blocker will not let a seat end its turn while an offer is
 * outstanding, so the only way to reach the gate is to answer the prompt and
 * then hand the turn over anyway.
 */
interface ChooseDiscoveryCommand extends PlayerCommand {
  type: 'chooseDiscovery';
  /** Which of the offered options, by position in `Player.pendingDiscovery`. */
  optionIndex: number;
}


/**
 * Takes one of the cards a Statecraft draft is offering.
 *
 * `chooseDiscovery`'s shape at the scale Entry XV designed it for, and the same
 * three claims hold: the offer was **drawn once** from `state.rng` when the
 * meter filled and stored on the player, the pick names an **index rather than
 * an id** (an index can only ever name something the player was dealt), and both
 * halves are in the log — so a replay deals the same hand and takes the same
 * card.
 *
 * Every option is a **new card**. There was a fourth face until 2026-09-04 —
 * an upgrade that deepened something already held — and it went with the
 * levelling ruling; the other answer to a hand is now `reform`, a
 * command of its own.
 *
 * The card lands in the **collection**, never in a slot. Slotting is
 * `slotOrder`, because it is its own decision and it costs a seal.
 *
 * Turn-gated like every other act, and not a trap for the same reason
 * `chooseDiscovery` is not: the End Turn blocker will not let a seat hand over
 * while a draft is outstanding.
 */
interface ChooseOrderCommand extends PlayerCommand {
  type: 'chooseOrder';
  /** Which option, by position in `OrderOffer.options`. */
  optionIndex: number;
}

/** Choose a wager track for the current age. Each mark reached on it pays a
 * bead. The age identifies the offer so a delayed command cannot answer a
 * newer one. */
interface ChooseWagerCommand extends PlayerCommand {
  type: 'chooseWager';
  age: number;
  /** Position in the current milestone offer. */
  index: number;
}

/**
 * **Closes the book on the census** — the one command in the game that decides
 * nothing (batch C1, `docs/wager.md` §10).
 *
 * The census sheet is an End Turn blocker like a draft, but it is *dismissed*
 * rather than chosen: the world has already been measured, the ranking is
 * already written, the leader's Triumph is already banked. What this says is
 * only that this seat has read it — and it is a **command**, in the log, rather
 * than a flag in one client's memory, for `sleepUnit`'s reason exactly: a
 * replay must reach the same board, a save must come back with the sheet down,
 * and a bot answers the same blocker through the same door a player does.
 *
 * It names nothing because there is nothing to name: there is one census on the
 * table (they do not stack — see `censusBlocker`), and this closes it. It writes
 * an **absolute turn** to `Player.censusSeen`, so the next census raises the
 * sheet again with nothing to clear in between.
 *
 * Turn-gated like every other act, and not a trap for `chooseWager`'s reason:
 * the End Turn blocker will not let a seat hand over without reading it.
 */
interface DismissCensusCommand extends PlayerCommand {
  type: 'dismissCensus';
}

/**
 * **Reforms** (the user, 2026-12-23, `docs/plans/draft-reform-2026-12-23.md`):
 * gives up the Order hand, offers the next tier's governments, and moves the
 * seat's drafts to that tier and its price. `reformError` holds the rule.
 */
interface ReformCommand extends PlayerCommand {
  type: 'reform';
}

/**
 * **Deals the draft again, for faith** — the Magister's dice replaced by the
 * currency that had nothing to buy (ruled 2026-09-06, `docs/history/fewer-things.md` §1:
 * *"the dice go entirely; faith rerolls a draft"*).
 *
 * It names nothing: there is one hand on the
 * table and the whole of it goes back in the bag. Which hand that is, is the
 * state's answer rather than the command's (`rerollKindFor`), and there are four
 * of them — an Order draft, a **Doctrine** draft, a **great-person** draft
 * (schema 85, ruled 2026-09-07: item q) and a belief hand. The first three cost
 * faith on one lifetime ladder and the last has a ladder of its own whose first
 * asking is free, so the precedence is the interface's own reading order
 * (`firstBlocker`) and the free hand is behind every paid one: a button that
 * quietly redealt the free hand would be doing something other than what its own
 * price says.
 *
 * **The hand is spent and a new one is drawn in its place**, inside this
 * command, so the drawn-once doctrine holds: the deal is a function of the log
 * and never of when somebody looked at a screen.
 *
 * The price rises with every reroll this empire has taken
 * (`PlayerStatecraft.rerollsTaken`, raised by all three paid kinds) and with the
 * age, and doubles for the two heavy hands (`RerollConfig.heavyMultiple` — a
 * Doctrine is kept for good and a name is drawn from a roster the world shares).
 * The button prints the *next* price before the click, which is the whole of
 * "used sparingly".
 *
 * Turn-gated like every other act, and not a trap for `chooseOrder`'s reason:
 * the End Turn blocker will not let a seat hand over with a draft outstanding.
 */
interface RerollOfferCommand extends PlayerCommand {
  type: 'rerollOffer';
  /**
   * **Which bank pays** — absent means faith, which is what every redraw before
   * The Brokers' Redraw meant (batch C3), so a save recorded before the field
   * existed replays byte-identically.
   *
   * `PurchaseItemCommand.currency` is the precedent and this is the same idea:
   * the *bank* is the caller's decision and the price is the rules'. Gold is
   * refused unless a card opened it, and it is charged the faith ladder's figure
   * times `statecraft.redraw.goldMultiple` — see `rerollError`.
   */
  currency?: 'faith' | 'gold';
}

/**
 * Puts an Order the empire holds into one of its government's slots, and
 * **seals** it there.
 *
 * The seal is an *entry* lock (Entry XV): it starts when the card goes in, so a
 * posture change is anticipated rather than reactive — which is what
 * simultaneous turns need, since a swap made after seeing what another seat did
 * this window would be a decision taken with information the design does not
 * want it taken with. Length is the empire's own (`sealTurnsFor`), so The Loose
 * Rein is felt at the moment it matters.
 *
 * It names the card **and** the slot, and both are load-bearing: a card may fit
 * several slots (a wildcard takes anything), and which one it goes in decides
 * what is left for everything else. There is deliberately no swap — an occupied
 * slot is usually a sealed slot, and a verb that emptied one silently would be
 * the one thing entry-locking exists to prevent.
 *
 * Turn-gated like every other act. A seat that has declared itself finished has
 * finished rewriting its law.
 */
export interface SlotOrderCommand extends PlayerCommand {
  type: 'slotOrder';
  cardId: OrderId;
  slotIndex: number;
}

/**
 * Takes an Order back out of a slot. The card returns to the collection — it is
 * never lost.
 *
 * Free once the seal has expired (Entry XV): no cost, no cooldown, no second
 * seal on the way out, because the friction the design wants is on *committing*
 * rather than on retreating. Refused while the seal stands, with the sentence
 * that says how many turns are left.
 *
 * It names the slot rather than the card, which is `cancelOrder`'s argument: the
 * slot is what is being emptied, and a command that named the card could
 * disagree with the state it was meant to clear.
 *
 * Taking out the card that lets every card fit every chair (The Mixed
 * Constitution, Magisterial batch MG12) re-seats the rest of the council at
 * once by the plain rule (`settleCouncilFit`).
 */
export interface UnslotOrderCommand extends PlayerCommand {
  type: 'unslotOrder';
  slotIndex: number;
}

/**
 * Adopts one of the three governments a tier offered. **The chapter break.**
 *
 * The offer is a fixed triple and it is **banked** (Entry XV: adoption is
 * bankable), so this command may be sent turns after the tier that opened it —
 * which is exactly why a banked government does not block End Turn. Taking it
 * does three things in one breath, because they are one decision: the chairs
 * change, **the seated cards are re-seated in the new chairs as far as they
 * fit, with every seal lifted** (batch C2: a card whose chair still exists and
 * still fits it keeps that chair, and a card that fits no chair left goes back
 * to the collection), and a Doctrine offer opens (batch C3: Doctrines of the
 * government's tier from the seat's decks, when any are left to offer), drawn
 * at this instant from `state.rng`.
 *
 * A choice index, never an id, for `chooseOrder`'s reason. There is no way back:
 * Entry XV settles the open question at "a government pick cannot be revisited
 * within a tier".
 */
interface AdoptGovernmentCommand extends PlayerCommand {
  type: 'adoptGovernment';
  /** Which of the tier's three, by position. */
  choiceIndex: number;
}

/**
 * Takes one of the Doctrines an adoption offered (batch C3: Doctrines of the
 * government's tier, from the seat's decks).
 *
 * Permanent, slotless, one per adoption at most (Entry XV.b). It is a
 * separate command from `adoptGovernment` rather than a second field on it,
 * because it is a separate decision made after seeing what the adoption dealt,
 * and folding them together would mean choosing a government blind to the
 * Doctrines it opens or choosing a Doctrine before the government is real.
 *
 * `chooseOrder`'s shape otherwise, refusal for refusal.
 */
interface ChooseDoctrineCommand extends PlayerCommand {
  type: 'chooseDoctrine';
  optionIndex: number;
}

/**
 * **Passes on the Doctrine offer** an adoption opened (batch C3: *"the player
 * takes one or passes"*). The offer is spent for nothing — no refund,
 * no bead — and the Doctrines on it stay unheld.
 */
interface SkipDoctrineOfferCommand extends PlayerCommand {
  type: 'skipDoctrineOffer';
}

/**
 * **Leaves the rest of an Order hand** after the first of two cards (The Estates
 * General). It costs nothing and gives nothing.
 */
interface PassOrderHandCommand extends PlayerCommand {
  type: 'passOrderHand';
}

/**
 * Buys a thing outright, out of a named bank, in one of this player's cities.
 *
 * **One transaction, two banks** (ledger Entry XXIX; Entry XXVIII is the augur
 * it grew out of). The religion pass wrote this command currency-agnostic in
 * shape and faith-funded in fact, on the argument that the M9 gold purchases
 * were the same transaction. They are, and this is it: the `unitType` widened
 * to an `item`, because gold buys buildings as well, and nothing else about the
 * shape changed.
 *
 * The **city** and the **item** are both load-bearing: the city is where the
 * thing lands, and the bank is checked against the roster row rather than
 * trusted — a client asking to buy an augur with gold is asking for something
 * the table does not sell, and `purchaseError` tells it which bank the thing is
 * priced in. The price is deliberately *not* in the command: it is
 * `explainPurchaseCost`'s, asked at the moment this applies, so a client cannot
 * name a figure the reducer then has to second-guess.
 *
 * Instant and complete, like `purchaseTile`: there is no part-paid granary, and
 * a bought piece can act on the turn it was bought, exactly as a chopped-for
 * warrior can.
 *
 * Turn-gated like every other act. A seat that has declared itself finished has
 * finished spending.
 */
interface PurchaseItemCommand extends PlayerCommand {
  type: 'purchaseItem';
  cityId: number;
  /** A unit or a building, or a city project a card sells (The Choregia's Festival). */
  item: PurchasableItem | PurchasableProject;
  /**
   * Which bank pays. Refused when it is not the one the row is priced in.
   * Culture is a bank since Magisterial batch MG11, and `purchaseError` opens
   * it only for the wonder at the front of the queue, under Magnificence.
   */
  currency: PurchaseCurrency;
}

/**
 * Pours gold or faith into a city's basket — the Cathedral's verb (design ledger
 * Entry LV).
 *
 * `purchaseItem`'s narrow cousin, and the differences are the design. A purchase
 * charges the **full** cost and delivers the thing outright; a contribution
 * charges only what the row still wants, banks it as hammers, and lets the
 * ordinary completion routine decide whether that finished anything. It is
 * therefore a deliberate, *declared* exception to Entry XXIX's "the full cost,
 * never the remainder": the exception is confined to rows carrying
 * `BuildingDef.acceptsContributions`, which today is the cathedral alone and
 * tomorrow the Magnum Opus — the whole point being that the Opus's
 * pillar-funding is rehearsed one age early on a building every player raises.
 *
 * The **city** and the **bank** are all it says. Which row is being paid for is
 * not in the command and must not be: a city has one basket and it pays for
 * `queue[0]`, so naming the row would be naming something the reducer would then
 * have to second-guess against the queue as it stands at this point in the log.
 * The *amount* is not in it either, for `purchaseItem`'s reason —
 * `explainContribution` decides it at the moment this applies, capped at what
 * the row still needs, so a client cannot name a figure that overshoots.
 *
 * Turn-gated like every other act. A seat that has declared itself finished has
 * finished spending.
 */
interface ContributeCommand extends PlayerCommand {
  type: 'contribute';
  cityId: number;
  /** Which bank pays. Both are legal; the rate differs. */
  currency: PurchaseCurrency;
}

/** Choose a belief by offer index so the command cannot name an undealt belief. */
interface ChooseBeliefCommand extends PlayerCommand {
  type: 'chooseBelief';
  optionIndex: number;
}

/**
 * **A city performs a rite** (ruled 2026-09-06, `docs/history/fewer-things.md` §3).
 *
 * It named a piece until this pass — an augur, walked to a town and spent — and
 * the errand was the whole complaint. It names a **town** now: no unit, no
 * target hex, no aiming. The town must hold the door (a Chapel), the empire must
 * have been taught the rite, the town must not already be keeping one, and the
 * faith bank must cover the age's price. All four are `riteError`'s, which is
 * what the city panel greys its rows with.
 *
 * The whole payout is the **season**: ten turns of ordinary card effects stamped
 * on the town as absolute-expiry `TimedEffect`s. There is no instant half any
 * more, so nothing settles into a bucket and no windfall is announced.
 *
 * Turn-gated like every other act.
 */
interface PerformRiteCommand extends PlayerCommand {
  type: 'performRite';
  cityId: number;
  rite: RiteId;
  /** Manual swaps name the exact rites the player saw about to end. */
  replace?: readonly RiteId[];
}

/**
 * **The great rite** (the user's ruling of 2026-11-26, `docs/flags.md`, "Rite
 * prices"): one rite the empire knows, started in every town it owns at once,
 * for half a rite's price for each town (`explainGreatRiteCost`). It needs a
 * holy city and no prophet, and it replaces what each town keeps
 * (`ritesDisplacedBy`); `greatRiteError` is the gate.
 *
 * It took the place of the prophet's `empireRite` act, which is gone with its
 * command. Turn-gated like every other verb.
 */
interface GreatRiteCommand extends PlayerCommand {
  type: 'greatRite';
  rite: RiteId;
}

/**
 * Spends **one** of an apostle's charges on mending every friendly piece on its
 * hex and the six touching it.
 *
 * It names the piece and nothing else, because the hex the
 * apostle stands on is where it happens and the ring is the rule.
 *
 * Turn-gated like every other act.
 */
interface HealAdjacentCommand extends PlayerCommand {
  type: 'healAdjacent';
  unitId: number;
}

/**
 * Spends **one** of an apostle's charges on leaving a **relic** in the town it
 * stands in.
 *
 * `foundCity`'s shape: it names the piece, and the hex it stands on is where the
 * relic goes. The town must be yours and must have topped out the shelf a relic
 * is kept in, and it may keep only one — `placeRelicError`.
 *
 * What arrives is an ordinary **building** row on the town (`BuildingDef.placed`
 * — never built, never bought), so what it pays is read by the fold that reads a
 * granary's and follows the stones when the town changes hands.
 *
 * Turn-gated like every other act.
 */
interface PlaceRelicCommand extends PlayerCommand {
  type: 'placeRelic';
  unitId: number;
  host?: 'cathedral' | 'belief';
}

/**
 * Sends an apostle or a prophet to open a mission in a town
 * (`docs/plans/missions-2026-12-23.md`). The unit walks there by itself, over
 * as many turns as it needs, and places the mission when it stands beside the
 * town. The mission's price in charges is taken then.
 *
 * Turn-gated like every other act.
 */
interface OpenMissionCommand extends PlayerCommand {
  type: 'openMission';
  unitId: number;
  cityId: number;
}

/**
 * Spends the prophet on **raising a holy site** — which founds the religion when
 * the empire has none, and extends the tide of the one it has when it does.
 *
 * `foundCity`'s shape: it names the piece and nothing else, because the piece is
 * what authorises it and the hex it stands on is where the stones go. **One
 * verb, two acts** (batch F3): which one is a fact about the empire rather than
 * about the command, so a client sends the same JSON either way and the sheet's
 * row reads its name off `plantingCost`. An empire with no faith that also
 * cannot found one (no gods, or the world already holds every religion it will)
 * is refused here, at the ground, rather than discovering it in a screen
 * somewhere else.
 *
 * **Founding** opens two belief drafts, each answered by `chooseBelief` — Entry
 * XV's shape for the fourth time, both halves in the log, and a pick that names
 * an index rather than an id. The second hand is *drawn when the first is
 * answered* (`PlayerPantheon.owed`) rather than dealt alongside it, because both
 * come out of the same bag and two simultaneous hands could offer the same
 * belief twice. **A later planting opens none**: the drafts are what founding a
 * faith is worth, and the stones are what a later prophet buys.
 *
 * Turn-gated like every other act.
 */
interface PlantHolySiteCommand extends PlayerCommand {
  type: 'plantHolySite';
  unitId: number;
}

/**
 * Spends the prophet on **one more belief** for its religion.
 *
 * `consecrate`'s shape one shelf over: it names the piece, it opens an offer,
 * and the offer blocks End Turn until it is answered. Which bag it draws from is
 * the *ladder's* answer and never the command's (`nextBeliefPool`) — the
 * follower house until it is full, the enhancer house after that, and Theology
 * still gates the second. That is why this is one verb where there were two: an
 * `enhanceReligion` that a player had to know to press was a verb that answered
 * a question the rules already knew.
 *
 * Turn-gated like every other act.
 */
interface GainBeliefCommand extends PlayerCommand {
  type: 'gainBelief';
  unitId: number;
}

/**
 * Spends the inquisitor on the **Purge** — every rival faith's banked pressure
 * stripped off every town within reach, and the congregations the deficit
 * reaches turned back to following nothing.
 *
 * It names the piece and nothing else,
 * because the hex the inquisitor stands on is where it happens. The faith it
 * spares is its empire's own (`servedReligion`) and is never named by the
 * command — an inquisitor does not choose a side.
 *
 * Turn-gated like every other act.
 */
interface PurgeCommand extends PlayerCommand {
  type: 'purge';
  unitId: number;
}

/**
 * Renames this empire's religion. **Pure prose, and the only such command.**
 *
 * The name is generated at founding so a religion has one at all; this is the
 * courtesy that lets a player disagree with the dice. It names no piece, spends
 * nothing, and changes no rule — which is why it is not turn-gated the way an
 * act is, and why `orderedUnitId` returns nothing for it.
 */
interface RenameReligionCommand extends PlayerCommand {
  type: 'renameReligion';
  name: string;
}

/** A choice names an index in the current offer. A taken name triggers a new draw. */
interface ChooseGreatPersonCommand extends PlayerCommand {
  type: 'chooseGreatPerson';
  optionIndex: number;
}

/**
 * Buys the **recruitment** a filled renown bucket would have opened — The
 * Commonwealth's gold, The Magisterium's faith — or the **draft** itself, which
 * is The Academy's scholars.
 *
 * It is emphatically not `purchaseItem`. A great person is *called* rather than
 * built or bought (CLAUDE.md; `buildError` and `purchaseError` both still refuse
 * `UnitDef.greatWork`), so what changes hands here is a moment on the ladder or
 * a hand of names, never a piece: the bank is charged and the offer opens by the
 * same code an end-of-turn trickle opens one by — one draft path, one place a
 * name is taken, and `chooseGreatPerson` still answers it.
 *
 * `buys` names one of the three purchases (`OfferPurchaseId`, `greatPeople.ts`)
 * rather than a currency, because the third is not one: the register there says
 * which bank each charges, what it costs, whose names it deals and whether it
 * moves the ladder. It carries no `cityId` for the reason it carries no unit — a
 * recruitment belongs to the empire and lands in its capital the way every other
 * one does. Each purchase is gated by its own `rule` clause, so an empire under
 * any other law is refused with a sentence.
 *
 * Turn-gated like every other act.
 */
interface PurchaseGreatPersonOfferCommand extends PlayerCommand {
  type: 'purchaseGreatPersonOffer';
  buys: 'gold' | 'faith' | 'scholarDraft';
  /**
   * The bank that pays for the `gold` recruitment. Absent means the purchase's
   * own bank. Faith needs The Commendams.
   */
  currency?: 'gold' | 'faith';
}

/**
 * Spends a great person on its family's boon — the burst.
 *
 * `consecrate`'s shape: it names the piece and nothing else, because the piece
 * is what authorises it and its *family* is what decides what happens. And it
 * consumes the whole person, which is the decision the recruit put to the
 * player: the burst now, or the ground forever.
 *
 * Every payout lands through the seam its bucket already has (Entry XVIII), so a
 * scholar's beakers can finish a technology and an engineer's hammers a granary
 * before this returns.
 *
 * Turn-gated like every other act.
 */
interface GreatPersonActCommand extends PlayerCommand {
  type: 'greatPersonAct';
  unitId: number;
}

/**
 * Spends a great person on its family's work — the ground.
 *
 * `buildImprovement` without the improvement: *which* work is the family's, read
 * off the roster, so a client cannot ask a merchant to plant an academy. The
 * ground is held to exactly the rules a worker's farm is held to
 * (`improvementErrorAt`), and the piece is consumed whole rather than charged.
 *
 * Turn-gated like every other act.
 */
interface GreatPersonWorkCommand extends PlayerCommand {
  type: 'greatPersonWork';
  unitId: number;
}

/**
 * Opens a trade route between two of your own cities, and puts one of your
 * caravans on it.
 *
 * The trader is **not** consumed: it walks the route for as long as the route
 * runs, laying road under its feet on every hex it rests on (a **land** route;
 * a sea route lays none — see `mode`), and shuttles back
 * and forth between the two towns until the route ends. That is the design
 * decision the doc left open (Civ V consumes the caravan on arrival) and it is
 * made this way because it is what makes the piece worth defending — a caravan
 * on the road is a thing an enemy can ride down, which is the user's ruling.
 *
 * It names **both cities and never a path**: the route is a fact about two
 * towns, and the walk is the pipeline's business exactly as `moveUnit` names a
 * target and never a route. **Where the trader is standing is not asked** — the
 * user's ruling of 2026-08-28 ("I want to remove all micromanagement of units"):
 * the piece teleports into the origin's gates and sets out from there, so a
 * caravan idling in a field is one click from useful again. See `trade.ts`'s
 * module docblock for why that trade is the right one.
 *
 * Everything is validated by `startRouteError` before a field is written, so a
 * refusal leaves the state byte-identical like every other handler. Turn-gated
 * like every other order.
 */
interface StartRouteCommand extends PlayerCommand {
  type: 'startRoute';
  unitId: number;
  /** The origin. Must be a city of `playerId`'s; the caravan appears in it. */
  fromCityId: number;
  /** The partner. Must be another city of `playerId`'s. */
  toCityId: number;
  /**
   * **Which way the caravan goes** — by land, wearing a road, or by sea, laying
   * none (the user's ruling, 2026-09-03; `trade.ts`'s last docblock section).
   *
   * Optional because it is a *choice*, and a choice only exists where both are
   * possible: the interface offers two buttons when `routeModesAvailable` says
   * two, one when it says one, and names the mode either way. An **absent**
   * field resolves through `surveyRoute`'s documented default — **land where a
   * land path exists, else sea** — which is what an old log, a hand-written
   * command and a bot that names nothing all get.
   *
   * Validated like everything else: a mode with no path of that mode is a
   * refusal, and a refused command leaves the state byte-identical.
   */
  mode?: RouteMode;
}

/**
 * **Hires a route** — the coin, the caravan and the route, in one command
 * (schema 100; the user's ruling of 2026-09-09, `docs/flags.md` item (iii):
 * *"Instead of building traders, lets have trade routes be purchasable with
 * gold directly in the interface of the trade screen … having traders be gated
 * by gold does make the decision making more interesting."*).
 *
 * It names **no unit**, and that is the whole difference from `startRoute`:
 * there is no wagon yet. The treasury pays `routePrice`, a caravan is minted in
 * the origin's gates, and the route is written on it — so the piece and the
 * route are born in one act and a slot can never be spent on an empty wagon.
 *
 * **`startRoute` stays**, and is not deprecated by this. A caravan already
 * standing is a real thing: it is what a cancelled route, a war or a lost town
 * leaves idle, and it is what the bot re-sends through the teleport rather than
 * paying twice for. The two
 * verbs answer two different questions — *hire one* and *send this one* — and
 * they share every rule that is about the pair of towns.
 *
 * **The gate is `routeStartable` plus the purse**, and neither half is
 * re-implemented here: the pair, the slot, the range, the mode, the blockade
 * and the war are `trade.ts`'s five clauses asked exactly as `startRoute` asks
 * them, and the coin is `purchaseError`'s money clause said in the words every
 * other refused purchase is refused in. Everything is validated before a field
 * is written, so a refusal leaves the state byte-identical. Turn-gated like
 * every other order.
 */
interface BuyRouteCommand extends PlayerCommand {
  type: 'buyRoute';
  /** The origin. Must be a city of `playerId`'s; the caravan is minted in it. */
  fromCityId: number;
  /** The partner — another town of this empire's, or a foreign one at peace. */
  toCityId: number;
  /**
   * Which way the caravan goes, exactly as `StartRouteCommand.mode` means it —
   * optional for the same reason, and resolved by the same documented default
   * (land where a land path exists, else sea).
   */
  mode?: RouteMode;
  /** The bank that pays. Absent means gold. Faith needs The Commendams. */
  currency?: 'gold' | 'faith';
}

/**
 * Ends a caravan's route now.
 *
 * `cancelOrder` for a route rather than for a march, and deliberately a separate
 * verb: cancelling the *order* stops the walk and leaves the route running,
 * while this ends the route and leaves the piece exactly where it is — still
 * holding whatever waypoints it had, so it walks them and then stands idle. Two
 * different things a player might mean, and one verb for each.
 *
 * The slot is freed the instant this returns, which is the reason a player
 * reaches for it: a caravan tied to a partner that has stopped being worth it is
 * a market's worth of capacity standing idle. The idle cart is what the next
 * Send uses before it hires.
 *
 * **Refused until the caravan has reached its destination once** (batch TR2,
 * the user's ruling of 2026-11-10: *"routes can only be cancelled after they've
 * completed one trip to the destination city"*). `cancelRouteError`
 * (`trade.ts`) is the whole rule, and the Trade screen greys its Cancel with the
 * same sentence.
 */
interface CancelRouteCommand extends PlayerCommand {
  type: 'cancelRoute';
  unitId: number;
}

/**
 * Lets a unit go: it leaves the board, for good.
 *
 * The user's ruling of 2026-08-29 — "we need a way to delete units too". An
 * empire pays maintenance every turn for the army it keeps (`upkeep.ts`), and
 * until now the only way to stop paying for a warrior nobody needs was to walk
 * it into somebody. The creditors already take a piece off a seat deep enough
 * in arrears; this is the same act done *on purpose*, before the arrears.
 *
 * **No movement requirement**, and that is the deliberate half: a piece may be
 * let go at any point in a turn, spent or fresh, because giving up a unit is
 * not work it does — it is a decision about the payroll. It is otherwise the
 * plainest order in the game: it names a piece, the piece must be yours, and
 * the seat must still be acting.
 *
 * `disbandError` is the whole rule and this handler delegates to it, so the
 * greyed row on the unit sheet and the reducer's refusal are one sentence.
 * The one thing a player must not be able to do here is dissolve a caravan out
 * from under a live route — the route is `Unit.trade` and ending it is the
 * Trade screen's own verb (`cancelRoute`), which is what the refusal says.
 *
 * Turn-gated like every other order.
 */
interface DisbandUnitCommand extends PlayerCommand {
  type: 'disbandUnit';
  unitId: number;
}

/**
 * Declares war on another empire (`docs/war-diplomacy.md`, section 2).
 *
 * An ordinary command in every respect — validated in full, logged, replayed —
 * and free: there is no authority price, no happiness toll and no casus belli
 * in v1. What it changes is a *legality*: from the moment the row is written,
 * blows, raids and border crossings between the two are legal, and the trade
 * running between them stops.
 *
 * **A surprise war is legal**, and it needs no rule of its own: this command
 * and the attacks that follow it are separate entries in the same turn's log,
 * resolved in log order like everything else, so declaring and striking in one
 * window is simply two commands (the user's ruling, section 2).
 *
 * Turn-gated like every other order: a seat that has ended its turn is not
 * acting, and a declaration is an act.
 */
interface DeclareWarCommand extends PlayerCommand {
  type: 'declareWar';
  /** The empire to declare on. Never yourself, never the wild. */
  targetId: number;
}

/**
 * Puts a standing white-peace offer on a war (`docs/war-diplomacy.md`,
 * section 4; 9b's "empty proposal = white peace").
 *
 * A first offer resolves nothing: the flag stands until it is withdrawn,
 * refused (`declinePeace`) or answered. **The second signature ends the war
 * inside this command** (§12's ruling, 2026-09-07) — the pair settles through
 * `settlePeacePair` and the outcome comes back on `CommandResult.peaces`, so a
 * seat that signed is at peace now rather than at the turn's end. The
 * end-of-turn sweep stays for a pair whose flags met without a command between
 * them; see `diplomacy.ts` for the whole of that shape.
 *
 * **The terms are optional** (schema 57). With neither `give` nor `take` this
 * is the P1 command byte for byte, and it means *sign whatever paper is on the
 * table* — which, with nothing on it, is the white peace it always was. With
 * terms it is a new paper: coin, tribute, lent seams, a right of way and
 * **towns**, which change hands in a peace and nowhere else (the ruling, 9b).
 * Writing a paper voids the signatures on the last one, so a counter-offer is
 * this same command (see `setPeaceOffer` in `wars.ts`).
 */
interface ProposePeaceCommand extends PlayerCommand {
  type: 'proposePeace';
  targetId: number;
  /** What this empire hands over. Absent means "sign what is on the table". */
  give?: DealTerms;
  /** What this empire asks for. Absent with `give` present means "nothing". */
  take?: DealTerms;
}

/** Takes a standing peace offer back off the table. `proposePeace`'s mirror. */
interface WithdrawPeaceCommand extends PlayerCommand {
  type: 'withdrawPeace';
  targetId: number;
}

/**
 * **Sends the other empire's envoy home**: the seat that was asked clears their
 * standing offer and the paper it rode in on (§12's ruling, 2026-09-07).
 *
 * `withdrawPeace`'s mirror across the table, and the answer a peace offer never
 * had: before this a paper put up stood for ever, so "no" was something a
 * player could only express by never pressing anything. Nothing else changes —
 * the war goes on, this seat's own flag (if it has one up) stays where it is,
 * and either empire may sue again next turn.
 */
interface DeclinePeaceCommand extends PlayerCommand {
  type: 'declinePeace';
  targetId: number;
}

/**
 * Puts a bargain to another empire (`docs/war-diplomacy.md`, section 7).
 *
 * It moves nothing. A proposal is a standing, revocable paper — `acceptDeal`
 * is what executes it, and it is the other seat's command, so nothing about a
 * bargain happens without both empires having issued one. Terms are named from
 * the **proposer's** side: `give` is what they hand over, `take` what they ask
 * for.
 *
 * Towns are refused here in plain words: a city changes hands in a peace deal
 * and nowhere else (the ruling, 9b), and so is a bargain with an empire this
 * seat is at war with — terms belong on the peace paper while there is a war on.
 *
 * Turn-gated like every other order.
 */
interface ProposeDealCommand extends PlayerCommand {
  type: 'proposeDeal';
  targetId: number;
  give: DealTerms;
  take: DealTerms;
}

/**
 * Signs a bargain put to this empire, executing it **immediately** and in
 * command order — the deterministic half, and the reason acceptance is a
 * command rather than a phase: two seats accepting in the same window resolve
 * in the order their commands were logged, like every other contention.
 *
 * Both halves are re-validated from scratch (`answerDealError`), because the
 * coin may have been spent and the mine may have been pillaged since the paper
 * was written. The deal's twenty turns start the turn it is signed.
 */
interface AcceptDealCommand extends PlayerCommand {
  type: 'acceptDeal';
  dealId: number;
}

/** Refuses a bargain put to this empire. Always legal for the seat that was asked. */
interface DeclineDealCommand extends PlayerCommand {
  type: 'declineDeal';
  dealId: number;
}

/** Takes back a bargain this empire put to another. `proposeDeal`'s mirror. */
interface WithdrawDealCommand extends PlayerCommand {
  type: 'withdrawDeal';
  dealId: number;
}

/**
 * Asks another empire for a friendship, or a friend for an alliance
 * (`pactVerbs.ts`). If the other side has asked for the same, both agree at once.
 */
interface ProposePactCommand extends PlayerCommand {
  type: 'proposePact';
  targetId: number;
  ask: PactAsk;
}

/** Answers what another empire asked for. `targetId` is the empire that asked. */
interface AnswerPactCommand extends PlayerCommand {
  type: 'answerPact';
  targetId: number;
  accept: boolean;
}

/** Gives notice on a friendship, or takes the notice back. */
interface NoticePactCommand extends PlayerCommand {
  type: 'noticePact';
  targetId: number;
  notice: boolean;
}

/**
 * Takes a puppet into the empire proper — full authority, full contentment,
 * and a queue its owner may set (`docs/war-diplomacy.md`, 9b).
 *
 * **Anytime and irreversible**: there is no window, no cost and no verb that
 * turns it back. A captured town starts as a puppet (`captureCity`), and this
 * is the one decision a captor is offered about it.
 */
interface AnnexCityCommand extends PlayerCommand {
  type: 'annexCity';
  cityId: number;
}

/**
 * Pulls a town down. Immediate, and there is no window in which it is offered:
 * a captor may raze anything they hold except a seat of government
 * (`razeCityError` names the rule).
 *
 * The site keeps whatever was built on the ground around it — nothing
 * regenerates a tile mid-game — and the hexes go back to nobody's. See
 * `razeCityAt` for the whole of what it takes with it.
 */
interface RazeCityCommand extends PlayerCommand {
  type: 'razeCity';
  cityId: number;
}

/** Every legal mutation of the game, as serializable data. */
export type GreatWorkCommand =
  | { type: 'chooseTechnologyOffer'; playerId: number; optionIndex: number }
  | { type: 'buyGreatWorkPoints'; playerId: number; cityId: number; points: number; currency: WorkCurrency }
  | { type: 'chooseGreatWorkBoon'; playerId: number; element: WorkElement }
  | { type: 'beginProjection'; playerId: number; cityId: number };

export type Command =
  | GreatWorkCommand
  | EndTurnCommand
  | MoveUnitCommand
  | CancelOrderCommand
  | SpawnUnitCommand
  | FoundCityCommand
  | SetCityProductionCommand
  | SetLockedTilesCommand
  | SetCitizenFocusCommand
  | DismissSpecialistCommand
  | LevyCitizenCommand
  | ChooseResearchCommand
  | BuyResearchCommand
  | DequeueResearchCommand
  | AttackCommand
  | FortifyCommand
  | SleepUnitCommand
  | SetAutoExploreCommand
  | BuildImprovementCommand
  | ChopFeatureCommand
  | RepairImprovementCommand
  | RemoveImprovementCommand
  | PillageCommand
  | PurchaseTileCommand
  | ChooseDiscoveryCommand
  | ChooseOrderCommand
  | ChooseWagerCommand
  | DismissCensusCommand
  | ReformCommand
  | RerollOfferCommand
  | SlotOrderCommand
  | UnslotOrderCommand
  | AdoptGovernmentCommand
  | ChooseDoctrineCommand
  | SkipDoctrineOfferCommand
  | PassOrderHandCommand
  | PurchaseItemCommand
  | ContributeCommand
  | ChooseBeliefCommand
  | PerformRiteCommand
  | PlantHolySiteCommand
  | GainBeliefCommand
  | PurgeCommand
  | GreatRiteCommand
  | HealAdjacentCommand
  | PlaceRelicCommand
  | OpenMissionCommand
  | RenameReligionCommand
  | ChooseGreatPersonCommand
  | PurchaseGreatPersonOfferCommand
  | GreatPersonActCommand
  | GreatPersonWorkCommand
  | StartRouteCommand
  | BuyRouteCommand
  | CancelRouteCommand
  | DisbandUnitCommand
  | DeclareWarCommand
  | ProposePeaceCommand
  | WithdrawPeaceCommand
  | DeclinePeaceCommand
  | AnnexCityCommand
  | RazeCityCommand
  | ProposeDealCommand
  | ProposePactCommand
  | AnswerPactCommand
  | NoticePactCommand
  | AcceptDealCommand
  | DeclineDealCommand
  | WithdrawDealCommand;

/** Convenience alias for the discriminant. */
type CommandType = Command['type'];

/**
 * What a command did, from the reducer's side.
 *
 * `arrivals` is the one thing a successful command reports beyond "it worked",
 * and it is present only when there is something to report — a ruin claimed, a
 * camp burnt out (see `arrival.ts`). Two commands can produce one: `moveUnit`,
 * whose march may cross several such hexes, and `attack`, whose melee winner may
 * advance onto one.
 *
 * It is here rather than derived by the interface because it is a *difference*
 * that stops existing the instant the command returns — the camp is gone, its
 * bounty is already in the treasury, and asking the board afterwards which town
 * received the provisions would be a second implementation of `nearestOwnedCity`
 * standing beside the one that actually paid. That is the same argument
 * `onDamage` and `researchSince` make in `controls.ts`, answered one layer lower
 * because this is the layer that knows.
 *
 * Absent on every other command and on every ordinary march, so a caller that
 * has never heard of it — a test asserting `{ ok: true }`, a replay, a network
 * peer — is unaffected.
 */
export type CommandResult =
  | {
      ok: true;
      greatWorkEvents?: GreatWorkEvent[];
      arrivals?: ArrivalReport[];
      combats?: CombatOutcome[];
      wonders?: WonderCompletion[];
      triumphs?: TriumphAward[];
      grants?: CompletionGrantReport[];
      consecrations?: ConsecrationReport[];
      /** City projects finished by this command, with what each paid (2026-12-20). */
      projects?: ProjectCompletionReport[];
      routesEnded?: RouteEndReport[];
      exploreEnded?: ExploreEndReport[];
      sieges?: SiegeReport[];
      /** The shots from towns' walls while the turn ended (The Wall Guns). */
      wallShots?: WallShotReport[];
      /** The independent towns that joined an empire or sent an extra envoy while the turn ended. */
      independentNews?: IndependentNews[];
      pillages?: PillageReport[];
      disbanded?: DisbandReport[];
      starved?: StarvationReport[];
      guilds?: GuildReport[];
      /** Explains why the player needs to choose again, even when the roster has run out. */
      greatPersonOfferRefreshed?: string;
      purged?: PurgeReport;
      planted?: HolySitePlanting;
      campBounties?: { ownerId: number; col: number; row: number; bounty: CampBounty }[];
      beads?: BeadAward[];
      beadAgeOpened?: TechAge;
      /**
       * **The age dealt its wagers**, said once, on the resolution that dealt
       * them (`docs/wager.md` §2, batch G2).
       *
       * `beadAgeOpened`'s twin one system over and here for its argument
       * exactly: a deal happens on one turn and leaves nothing on the board
       * saying *when* — `state.wagers` simply has the row afterwards. It is what
       * raises the deal sheet, so an interface that had to diff its own copy of
       * last turn's list would raise a sheet a decade late on a reload.
       */
      wagerDealt?: number;
      /**
       * **Marches that went round a blocked hex** (`docs/flags.md` (xxxxxx)
       * part 3): a `moveUnit`'s own, or every standing order the resolution
       * walked. Each carries the cells the piece entered, so the board can
       * slide it along the road it took rather than the route it was shown.
       */
      reroutes?: RerouteReport[];
      /**
       * Every wager kept during the resolution, in sweep order.
       *
       * `beads`' kind of news and a list for the same reason a wager is a bar
       * rather than a race: any number of seats may clear any of the three on
       * one turn. The Abacus flips on these the way it flips on a bead.
       */
      wagerClaims?: { playerId: number; wager: string; index: number; beads: number }[];
      /**
       * **The census was taken**, said once, on the resolution that took it
       * (`docs/wager.md` §10, batch C1).
       *
       * `wagerDealt`'s twin and here for its argument exactly: a census happens
       * on one turn and leaves nothing on the board saying *when* — a moment
       * later `state.census.taken` simply has the row. It is what raises the
       * sheet, so an interface that diffed its own copy of the list would put a
       * decade-old census up on a reload.
       *
       * The **record** rather than a flag, because the sheet prints the ranking
       * as the clerks found it and the board has moved by the time anybody
       * reads it.
       */
      censusTaken?: CensusRecord;
      /**
       * **The Magnum Opus is open to the world**, said once, on the command that
       * opened it (design ledger Entry LVIII).
       *
       * `beadAgeOpened`'s sibling and here for exactly its argument. The reading
       * is *derived* — any real seat holding the closing technology (`opusOpen`,
       * `tech.ts`) — and deliberately not a flag on the state, so nothing on the
       * board says the answer changed *this* command rather than eight turns
       * ago. Without this an interface wanting to announce the finish line would
       * keep its own copy of last turn's answer and diff it, which is a second
       * clock and how a reload comes to announce something a decade old.
       *
       * Written in `applyCommand`, the one funnel every command passes through,
       * for the bead diff's reason: the technology may land in the research
       * phase of an `endTurn`, or mid-command through a windfall that finished
       * it, and a handler that forgot would be a finish line nobody was told
       * about.
       */
      opusOpened?: boolean;
      /**
       * A war opening, from `declareWar` alone (`WarDeclaredReport`).
       *
       * `wonders`' kind of news: **not filtered by seat**, because a
       * declaration is public and everybody hears it (`docs/war-diplomacy.md`,
       * section 1). It is a *difference* like every other field on this shape —
       * by the time this returns there is simply a row in `state.wars`, and
       * nothing on the board says it was written this command rather than nine
       * turns ago.
       */
      warDeclared?: WarDeclaredReport;
      /**
       * Every war that ended, and the armies each peace sent home
       * (`PeaceOutcome`). Two commands produce it: **`proposePeace`**, when the
       * signature it puts up is the second one and the pair settles inside the
       * command (§12's ruling), and `endTurn`, whose sweep still closes a pair
       * whose flags met without a command between them.
       *
       * `warDeclared`'s sibling and public for its reason exactly.
       */
      peaces?: PeaceOutcome[];
      /**
       * A town pulled down, from `razeCity` alone (`RazeReport`).
       *
       * One act on one board, so not a list —
       * and `arrivals`' argument in a fourth currency: by the time this returns
       * the city is not in `state.cities`, its ground is unclaimed, and no diff
       * of two boards can say what stood there.
       */
      razed?: RazeReport;
      /**
       * A bargain that was signed and what it moved (`DealExecution`), from
       * `acceptDeal` alone.
       *
       * `arrivals`' argument once more: the coin is spent, the towns have
       * changed hands and the row is open by the time this returns, and no diff
       * of two boards could say which paper did it.
       */
      dealSigned?: DealExecution;
      /**
       * Bargains that stopped standing (`DealEndReport`). Two commands produce
       * it: `declareWar`, which cancels every deal between the pair, and
       * `endTurn`, whose broom sweeps the ones that have run out.
       */
      dealsEnded?: DealEndReport[];
      /** Every friendship that ended with this turn. */
      pactsEnded?: PactEndReport[];
      /** The friendship or the alliance this command agreed. */
      pactAgreed?: { a: number; b: number; ask: PactAsk };
      /** Notice given on a friendship, or taken back, and the last turn of the term. */
      pactNotice?: { by: number; to: number; notice: boolean; untilTurn: number };
      /**
       * Offers that ended unanswered during an `endTurn` resolution
       * (`OfferEndReport`, `rules.war.offerTurns`). Each counts as a refusal.
       */
      offersEnded?: OfferEndReport[];
      /**
       * Commissions fulfilled during an `endTurn` resolution, with what each
       * paid (`CommissionReport`, batch C). Private: the interface shows a
       * seat only its own.
       */
      commissions?: CommissionReport[];
      /**
       * Towns pacified and rebels raised during an `endTurn` resolution
       * (`UnrestReport`, batch WC1). `commissions`' kind of news: the
       * interface tells each seat about its own towns only.
       */
      unrest?: UnrestReport[];
    }
  | { ok: false; error: string };

/**
 * Builds a success, writing each optional field **only when it has something in
 * it** — so the overwhelmingly common result is byte-identical to the
 * `{ ok: true }` this used to be, and a caller that has never heard of either
 * field is unaffected.
 *
 * `combats` is `arrivals`' sibling and joined this signature for the same
 * argument (see the docblock above): a blow struck **inside a resolution** is a
 * difference that stops existing the instant the command returns — by then the
 * raider has been paid, the worker has changed hands, and the board cannot be
 * asked who hit whom. Two commands produce it: `endTurn`, whenever the wild
 * struck during the resolution, and `attack`, whose own blow rides along for
 * the one figure the attacker cannot otherwise see — a plundered caravan's
 * `CombatOutcome.plundered` (see `applyAttack`). The interface filters the list
 * by the seat at the keyboard; the reducer has no opinion about who is
 * watching.
 *
 * `wonders` is the third, from the same command and for the same reason, with
 * one difference the interface leans on: it is **not** filtered by seat. A
 * wonder finishing is news to everybody, including — especially — the empires
 * that were building it and have just been handed their hammers back as gold.
 *
 * `grants` is the fifth and the narrowest: what a finished building *handed
 * over* — the Statue of Zeus' free sword, the Great Library's technology, the
 * Theatre of Dionysus' Doctrine draft (`CompletionGrantReport`). News to its
 * owner alone, and a difference like every other field here: by the time this
 * returns the piece is on the board, the node is in the list and the offer is on
 * the seat, so nothing downstream could re-derive which building did it.
 *
 * `routesEnded` is the sixth: every route `marchTraders` ended during the
 * resolution (`TurnReport.routesEnded`), and the routes a declaration, a razing
 * or an adopted ban ended inside a command. News for the same reason a wonder
 * is — by the time this returns the caravan's `Unit.trade` has already been
 * deleted, and no diff of two boards can say which routes ended or why.
 *
 * `sieges` is the seventh, also from `endTurn` alone: every town the heal phase
 * found cut off, and what the siege cost it (`SiegeReport`). A siege is derived
 * from where the armies stand and never stored, so this is the only place the
 * interface can learn that Uruk is starving rather than merely wounded.
 *
 * `pillages` is the eighth and the first that is news to **two** seats at once
 * (2026-08-28, the wild's raiding pass). Two commands produce it: `pillage`,
 * carrying the raider's own figures — which the announcement could not otherwise
 * get right, because a rider is part of the printed number and
 * `RULES.improvements.pillageGold` is only the base — and `endTurn`, carrying
 * every farm the wild burnt during the resolution. A `PillageReport` names both
 * the raider and the empire whose ground it was, so the interface can tell
 * "your column burnt a farm" from "somebody burnt yours" without a second field.
 *
 * `disbanded` is the ninth, from `endTurn` alone: every piece the creditors took
 * off an empire deep enough in arrears (`DisbandReport`, the maintenance ruling
 * of 2026-08-28). A difference like every other field here — by the time this
 * returns the unit is simply not in `state.units`, and nothing distinguishes a
 * warrior sold for debt from a warrior killed — and the one entry in the list
 * that names something the player neither chose nor had done to them by another
 * seat, which is exactly why it has to be said out loud.
 *
 * `starved` is the tenth, from `endTurn` alone: every city whose basket lost
 * food during the resolution, and what became of it (`StarvationReport`, the
 * user's ruling of 2026-08-29). `disbanded`'s sibling and a difference for the
 * identical reason — by the time this returns the basket has already moved and
 * a citizen has already been taken if the deficit reached the floor, so no diff
 * of two boards can say whether a town lost food this turn or spent a healthy
 * surplus on nothing.
 *
 * `guilds` is the eleventh, from `endTurn` alone: every city where a citizen
 * left the fields for a trade during the resolution (`GuildReport`, ledger Entry
 * XLVIII). `starved`'s sibling and a difference for its reason — by the time
 * this returns the assignment has already been rewritten around the new
 * guildsman, and nothing on the board says why a town works one hex fewer than
 * it did. The interface announces a city's **first** guild and nothing after,
 * which is a property of the report rather than a flag: the first is the one
 * whose `count` is one.
 *
 * `campBounties` is the thirteenth, from `endTurn` alone (`TurnReport.campBounties`,
 * 2026-08-29): every camp a **standing order** burnt out during the resolution,
 * which `spendLeftoverMovement` cannot report any other way
 * — it is a phase, with no `CommandResult` of its own to write into. A camp
 * a fresh `moveUnit` clears is still `arrivals`' own field; this is only the
 * gap a phase leaves.
 *
 * `exploreEnded` is the fourteenth, from `endTurn` alone
 * (`TurnReport.exploreEnded`, 2026-08-30): every piece whose auto-explore ran
 * out of world during the resolution. `routesEnded`'s argument one verb over —
 * by the time this returns the flag is simply gone from the unit, and no diff
 * of two boards can say the search came back empty rather than never having
 * run.
 *
 * `purged` is the fifteenth, from `purge` alone
 * (Entry LVIII): what an inquisitor stripped off the towns around it. Set beside
 * the helper because it is one act on one board, not
 * a list of them — and carried out for `arrivals`' reason: by the time this
 * returns the banks are empty and the congregations are smaller, and no diff of
 * two boards could tell an inquisitor's work from a rival's bad turn.
 *
 * `planted` is the sixteenth, from `plantHolySite` alone (batch F3), and it is
 * set beside the helper because it is one act on one board. It is
 * carried out because the act now has **two outcomes** and only one of them is
 * visible afterwards: a founding leaves a new religion for the world's watcher
 * to announce, and a later planting leaves a hex with stones on it and nothing
 * that says a prophet was spent raising them. `HolySitePlanting.founded` is the
 * field that tells the two apart, and every surface reading this asks it.
 */
function ok(
  arrivals?: readonly ArrivalReport[],
  combats?: readonly CombatOutcome[],
  wonders?: readonly WonderCompletion[],
  triumphs?: readonly TriumphAward[],
  grants?: readonly CompletionGrantReport[],
  routesEnded?: readonly RouteEndReport[],
  sieges?: readonly SiegeReport[],
  pillages?: readonly PillageReport[],
  disbanded?: readonly DisbandReport[],
  starved?: readonly StarvationReport[],
  guilds?: readonly GuildReport[],
  campBounties?: readonly { ownerId: number; col: number; row: number; bounty: CampBounty }[],
  exploreEnded?: readonly ExploreEndReport[],
): CommandResult {
  const result: CommandResult = { ok: true };
  if (arrivals !== undefined && arrivals.length > 0) result.arrivals = [...arrivals];
  if (combats !== undefined && combats.length > 0) result.combats = [...combats];
  if (wonders !== undefined && wonders.length > 0) result.wonders = [...wonders];
  if (triumphs !== undefined && triumphs.length > 0) result.triumphs = [...triumphs];
  if (grants !== undefined && grants.length > 0) result.grants = [...grants];
  if (routesEnded !== undefined && routesEnded.length > 0) result.routesEnded = [...routesEnded];
  if (sieges !== undefined && sieges.length > 0) result.sieges = [...sieges];
  if (pillages !== undefined && pillages.length > 0) result.pillages = [...pillages];
  if (disbanded !== undefined && disbanded.length > 0) result.disbanded = [...disbanded];
  if (starved !== undefined && starved.length > 0) result.starved = [...starved];
  if (guilds !== undefined && guilds.length > 0) result.guilds = [...guilds];
  if (campBounties !== undefined && campBounties.length > 0) result.campBounties = [...campBounties];
  if (exploreEnded !== undefined && exploreEnded.length > 0) result.exploreEnded = [...exploreEnded];
  return result;
}

function fail(error: string): CommandResult {
  return { ok: false, error };
}

/**
 * Reads the discriminant defensively: `command` is typed, but at runtime it may
 * have come from a save file or the network, so it may be anything.
 */
function readCommandType(command: Command): string | undefined {
  const value: unknown = command;
  if (typeof value !== 'object' || value === null) return undefined;
  const type = (value as { type?: unknown }).type;
  return typeof type === 'string' ? type : undefined;
}

/**
 * The `default` branch of the reducer.
 *
 * `kind` is typed `never`, so the moment a member of `Command` has no `case`
 * this call stops compiling. It still produces a runtime error too, because the
 * command may have arrived from a save file or a socket and be anything at all
 * — hence the separately-read `type` string for the message.
 */
function unhandledCommand(_kind: never, type: string): CommandResult {
  return fail(`Unknown command type "${type}"`);
}

// --- handlers ---------------------------------------------------------------

/**
 * The player a command claims to come from, or an error naming what is wrong.
 *
 * Every handler starts here, before it looks at anything the command is *about*.
 * The `turnEnded` length check belongs with it rather than in `endTurn` alone:
 * the flags are the turn, and a state whose flags do not line up with its
 * players is one no handler should be reasoning about.
 */
function resolveActor(state: GameState, playerId: unknown): Player | string {
  if (state.turnEnded.length !== state.players.length) {
    return (
      `Corrupt turnEnded: ${state.turnEnded.length} flag(s) for ` +
      `${state.players.length} player(s)`
    );
  }
  if (typeof playerId !== 'number' || !Number.isInteger(playerId)) {
    return `Command needs an integer playerId, got ${String(playerId)}`;
  }
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  return player;
}

/**
 * Marks one seat finished, and resolves the turn when it was the last one.
 *
 * Under simultaneous turns this is the only thing that moves the world: the
 * end-of-turn phases run *before* the counter advances, so a phase still sees
 * the turn that is ending, and every seat is reopened in the same breath so the
 * next window starts with nobody finished.
 */
function applyEndTurn(state: GameState, command: EndTurnCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has already ended turn ${state.turn}`);
  }

  if (milestonePickNeeded(state, actor.id)) return fail('Choose a wager and a mark before ending the turn.');
  state.turnEnded[actor.id] = true;
  if (!allTurnsEnded(state)) return ok();

  // The resolution reports what it did — every blow the wild landed, every
  // wonder somebody finished, and every Triumph anybody earned. See
  // `TurnReport`: by the time this returns the raider has been paid, the board
  // cannot be asked who hit whom, a city beaten to a wonder has already had its
  // basket turned into gold, and the renown a triumph paid may already have
  // dealt somebody a great person.
  // An empire that never founded a city can lose its last unit here, to a debt
  // or to a raider, with no fight to notice it. Only a seat that held something
  // before the resolution is asked about.
  const holds = (id: number): boolean =>
    state.units.some((unit) => unit.ownerId === id) || state.cities.some((city) => city.ownerId === id);
  const holders = realPlayers(state).filter((player) => !player.eliminated && holds(player.id));
  const report = runEndOfTurn(state);
  if (holders.some((player) => !holds(player.id))) updateElimination(state);
  clearTurnEnded(state);
  state.turn += 1;
  // **The clock is a field the readings fold** (batch M3, `slate.ts`): a deal
  // lapses by comparison against `state.turn` and so does every rite and every
  // seal, so what an empire holds and what its towns are content about can both
  // change on this line with nothing else on the board different. Announced here
  // rather than left to the command's own bump below, on the register's one
  // rule: a write announces itself where it happens.
  bumpEconomy(state);
  const result = ok(
    undefined,
    report.combats,
    report.wonders,
    report.triumphs,
    report.grants,
    report.routesEnded,
    report.sieges,
    report.pillages,
    report.disbanded,
    report.starved,
    report.guilds,
    report.campBounties,
    report.exploreEnded,
  );
  // The resolution's beads, **with the boon lines the settlements produced** —
  // set beside the helper rather than passed through it for `purged`'s
  // reason (a fourteenth positional argument on every other caller is a worse
  // price than the two lines it saves), and set *before* `applyCommand`'s own
  // diff runs, which is what stops the same bead being announced twice.
  if (result.ok && report.beads.length > 0) result.beads = [...report.beads];
  // Every cathedral dedicated during the resolution. Set beside the helper
  // rather than passed through it, for `beads`' stated reason exactly: a
  // fifteenth positional argument on every other caller is a worse price than
  // the two lines it saves.
  if (result.ok && report.consecrations.length > 0) {
    result.consecrations = [...report.consecrations];
  }
  // Every city project finished during the resolution, with what it paid —
  // `consecrations`' reason exactly.
  if (result.ok && report.projects.length > 0) result.projects = [...report.projects];
  if (result.ok && report.wallShots.length > 0) result.wallShots = [...report.wallShots];
  if (result.ok && report.independentNews.length > 0) result.independentNews = [...report.independentNews];
  // And the age, on the one turn in a game that opens one: a fact about the
  // *transition*, which is what every field on this shape is.
  if (result.ok && report.beadAgeOpened !== undefined) {
    result.beadAgeOpened = report.beadAgeOpened;
  }
  // The age's own table, on the one turn in a game that deals one, and every
  // bar kept on the way through — both for `beadAgeOpened`'s reason: a moment
  // later there is nothing on the board that says either happened *now*.
  if (result.ok && report.wagerDealt !== undefined) result.wagerDealt = report.wagerDealt;
  if (result.ok && report.wagerClaims !== undefined) {
    result.wagerClaims = [...report.wagerClaims];
  }
  // And the census, on the dozen turns in a game that take one — `wagerDealt`'s
  // reason exactly: a moment later there is nothing on the board that says it
  // happened *now*.
  if (result.ok && report.censusTaken !== undefined) result.censusTaken = report.censusTaken;
  // Every war the resolution ended, with the columns each peace walked home.
  // Set beside the helper for `beads`' stated reason exactly.
  if (result.ok && report.peaces.length > 0) result.peaces = [...report.peaces];
  // The bargains the broom swept out — `peaces`' sibling, and reported for its
  // reason: a moment later there is simply no row to ask.
  if (result.ok && report.dealsEnded.length > 0) result.dealsEnded = [...report.dealsEnded];
  if (result.ok && report.pactsEnded.length > 0) result.pactsEnded = [...report.pactsEnded];
  // The offers that ended unanswered, for the same reason: a moment later
  // there is no offer left to ask about.
  if (result.ok && report.offersEnded.length > 0) result.offersEnded = [...report.offersEnded];
  // The commissions the resolution fulfilled — `peaces`' reason again.
  if (result.ok && report.commissions.length > 0) result.commissions = [...report.commissions];
  // The towns that settled and the rebels that rose (batch WC1) — `peaces`'
  // reason once more: a moment later a pacified town has no record and a rebel
  // is one more barbarian.
  if (result.ok && report.unrest.length > 0) result.unrest = [...report.unrest];
  // The standing orders that went round a blocked hex (flags item (xxxxxx)
  // part 3), so the interface slides each piece along the cells it walked.
  if (result.ok && report.reroutes.length > 0) result.reroutes = [...report.reroutes];
  return result;
}

/** Reads an offset cell defensively; commands may arrive from a save or a socket. */
function readCell(value: unknown): Cell | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { col, row } = value as { col?: unknown; row?: unknown };
  if (!Number.isInteger(col) || !Number.isInteger(row)) return undefined;
  return { col: col as number, row: row as number };
}

/**
 * Moves a unit as far towards `target` as this turn allows, storing the rest of
 * the route as a standing order.
 *
 * Everything is checked before anything is written: an illegal order leaves the
 * unit — position, movement, standing order — exactly as it was. Note that the
 * *target* is checked with `canStopOn` rather than merely being passable, so an
 * order that could only ever end on top of a friendly unit is refused up front
 * rather than half-walked.
 *
 * The tile checks read the board as it stands *at this point in the log*, which
 * is what makes contention between simultaneous players fall out for free: the
 * loser of a race for a tile finds it occupied and is refused.
 */
function applyMoveUnit(state: GameState, command: MoveUnitCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot move`);
  }

  const target = readCell(command.target);
  if (!target) return fail('moveUnit needs an integer target { col, row }');

  const unit = unitById(state, command.unitId);
  if (!unit) return fail(`No unit with id ${String(command.unitId)}`);
  if (unit.ownerId !== actor.id) {
    return fail(`Unit ${unit.id} does not belong to player ${actor.id}`);
  }
  // **No movement left is not a refusal** (playtest batch two). A spent unit
  // given a march records the route and walks none of it: `advanceAlongPath`
  // takes no step it cannot pay for, so an allowance of zero stores the whole
  // path and moves nothing, and `spendLeftoverMovement` sets off at the end of
  // the *next* turn, on that turn's own points. That is what
  // a player means by ordering a unit that has already moved — "go there,
  // starting when you can" — and refusing it made the last click of a unit's
  // turn the one click that did nothing. Every other gate below still applies,
  // so an order that could never be walked is still refused rather than parked.

  // `getTileAt` wraps the column, so an un-wrapped target from the UI resolves
  // to the tile the player actually clicked.
  const tile = getTileAt(state.map, target.col, target.row);
  if (!tile) return fail('That tile is off the map');
  if (tile.col === unit.col && tile.row === unit.row) {
    return fail('This unit is already on that tile');
  }
  if (!canStopOn(state, unit, tile)) {
    /**
     * **Two of this seat's soldiers trade places** (`docs/flags.md` (ooooo),
     * rule 3), and it is this command rather than one of its own: the gesture a
     * player makes is "go there", the hex is the whole of the order, and a
     * second verb would be a second way for the board's highlight and the
     * reducer to disagree about one click. It also keeps the log shape
     * untouched — a `moveUnit` onto a friend's hex was refused by every version
     * of these rules there has ever been, so no saved log can contain one and
     * nothing about replaying an older game changes.
     *
     * Asked **first** among the refusals, because the hex holds one of this
     * empire's own pieces and every sentence below is about somebody else's
     * ground. `planSwap` validates the whole exchange — both routes, both
     * purses, both landings — before `swapPlaces` moves anything, so a swap
     * that will not fit leaves the state byte-identical like any other refusal.
     */
    const plan = planSwap(state, unit, tile);
    if (plan !== null) {
      const { arrivals, pillages } = swapPlaces(state, unit, plan);
      // **Both pieces were given an order, and only one of them is named.**
      // `applyCommand`'s one waking seam reads `orderedUnitId`, which is the
      // mover; the sitter walked, so it is awake too, and saying so here is the
      // narrowest honest place — the alternative is a command shape that names
      // two pieces for the sake of one flag.
      wakeUnit(plan.sitter);
      delete plan.sitter.autoExplore;
      recomputeMarchSight(state, actor.id);
      const swapped = ok(arrivals.length > 0 ? arrivals : undefined);
      if (swapped.ok && pillages.length > 0) swapped.pillages = pillages;
      return swapped;
    }
    /**
     * **A trade that will not fit gets its own sentence**, for the foreign
     * city's reason one clause down: "cannot stop on (12, 7)" reads like a
     * pathing failure, and the rule a player is meant to learn here is that both
     * pieces pay for the walk. Asked of the hex rather than of the plan, since
     * the plan is exactly what came back empty.
     */
    const sitter = state.units.find(
      (piece) =>
        piece.id !== unit.id &&
        piece.ownerId === unit.ownerId &&
        piece.col === tile.col &&
        piece.row === tile.row &&
        isCombatant(unitDef(piece.type)),
    );
    if (sitter !== undefined && isCombatant(unitDef(unit.type))) {
      return fail(
        `Your ${unitDef(sitter.type).name} there has not the movement to trade places`,
      );
    }
    // A foreign city gets its own sentence rather than the coordinate-shaped
    // default: `canTransit`'s refusal here is a design choice (2026-08-28 —
    // capture, not a march, is how a town changes hands) and a player who
    // clicked a city should be told that, not handed a coordinate that reads
    // like a pathing failure.
    const blockedBy = cityAt(state, tile.col, tile.row);
    if (blockedBy !== undefined && blockedBy.ownerId !== unit.ownerId) {
      return fail(`${blockedBy.name} is another empire's city — take it by force`);
    }
    /**
     * **A closed border gets its own sentence too**, for the foreign city's
     * reason exactly (the war ruling, section 3): the refusal is a *rule* a
     * player is meant to learn, and a coordinate reads like a pathing failure.
     *
     * Asked only when the hex is somebody else's and the mover is one the rule
     * binds, so the sentence is never printed about ground the piece was
     * refused for some other reason — the ordinary default still covers water,
     * mountains, a full stack and a foreign unit standing there.
     */
    const holder = tileOwnerPlayerId(state, tile.col, tile.row);
    if (
      holder !== null &&
      holder !== unit.ownerId &&
      !isCivilian(unitDef(unit.type)) &&
      !atWar(state, unit.ownerId, holder)
    ) {
      // The seat's people, never its palette colour (2026-11-18).
      const them = seatPeople(state, holder);
      return fail(`You are not at war with the ${them} — their land is closed to your armies`);
    }
    return fail('This unit cannot stop on that tile');
  }

  // The route is found over the *true* map, not over what this seat has charted.
  // That is the Civ rule and it is deliberate (see `visibility.ts`): fog is a
  // mask the interface reads, not a second blinded copy of the world, so a
  // player may order a march into Terra Incognita and find out what is there by
  // walking into it.
  const path = findPath(state, unit, tile);
  if (!path) return fail('No path to that tile');

  const from = { col: unit.col, row: unit.row };
  const walk = advanceAlongPath(state, unit, path, undefined, true);
  // The unit moved, so what its owner can see moved with it. One recompute per
  // order rather than one per step: `advanceAlongPath` may walk five tiles, and
  // only where it stopped decides what is lit.
  recomputeMarchSight(state, actor.id);
  // What the march crossed, if it crossed anything — see `CommandResult`.
  const result = ok(walk.arrivals);
  if (result.ok && walk.pillages.length > 0) result.pillages = walk.pillages;
  // And the cells it walked, when it went round a blocked hex (flags item
  // (xxxxxx) part 3): the route the interface previewed is not the one walked.
  const reroute = rerouteReport(unit, from, walk);
  if (result.ok && reroute !== null) result.reroutes = [reroute];
  return result;
}

/**
 * Drops a unit's standing order. Nothing else about the unit changes.
 *
 * Fully validated before the single mutation, like every other handler: a
 * refusal leaves the unit's `path` — and everything else — byte-identical. The
 * key is *deleted* rather than emptied, which is `movement.ts`'s convention for
 * an idle unit (see its docblock): a unit that never had an order and a unit
 * whose order was cancelled must serialise the same way, or two states that are
 * the same game would not compare equal.
 */
function applyCancelOrder(state: GameState, command: CancelOrderCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot cancel orders`);
  }

  const unit = unitById(state, command.unitId);
  if (!unit) return fail(`No unit with id ${String(command.unitId)}`);
  if (unit.ownerId !== actor.id) {
    return fail(`Unit ${unit.id} does not belong to player ${actor.id}`);
  }
  // `length === 0` is only reachable from a hand-edited save; either way there
  // is no order to cancel.
  const marching = unit.path !== undefined && unit.path.length > 0;
  // Sleep is a standing order too — the cheapest one there is (`Unit.sleeping`)
  // — and this is the verb that means "never mind". Waking is not a command of
  // its own for the reason `SleepUnitCommand` gives, so it is this one's second
  // subject rather than a fifteenth entry in the union. The flag itself is
  // cleared by `applyCommand`, which wakes the unit *any* accepted order names;
  // all this handler owes is agreeing there was something to cancel.
  // Auto-explore is the third subject (2026-08-30), for sleep's reason: it is
  // a standing order with no wake verb of its own, and "never mind" is this
  // command. The flag itself is cleared by `applyCommand`'s one seam.
  if (!marching && unit.sleeping !== true && unit.autoExplore !== true && unit.missionTo === undefined) {
    return fail(`Unit ${unit.id} has no standing order`);
  }

  if (marching) delete unit.path;
  return ok();
}

/**
 * Places a new unit, if the terrain allows it and the stack has room.
 *
 * Both ids are validated: `playerId` (who asked) and `ownerId` (whose unit it
 * becomes). See `SpawnUnitCommand` for why they are allowed to differ.
 */
function applySpawnUnit(state: GameState, command: SpawnUnitCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);

  const at = readCell(command.at);
  if (!at) return fail('spawnUnit needs an integer position { col, row }');
  if (!isUnitTypeId(command.unitType)) {
    return fail(`Unknown unit type "${String(command.unitType)}"`);
  }
  if (!playerById(state, command.ownerId)) {
    return fail(`No owner with id ${String(command.ownerId)}`);
  }

  const tile = getTileAt(state.map, at.col, at.row);
  if (!tile) return fail('That tile is off the map');
  if (!isPassable(tile)) return fail('This tile is impassable');

  const { category } = unitDef(command.unitType);
  if (!hasStackingRoom(state, tile.col, tile.row, category)) {
    return fail(
      'This tile already holds ' +
        `${RULES.stacking.perCategoryPerTile} ${category} unit(s)`,
    );
  }

  createUnit(state, command.ownerId, command.unitType, tile.col, tile.row);
  return ok();
}

/**
 * Spends a settler to found a city where it stands.
 *
 * Everything is checked before anything is written, and the checks run in the
 * order a player would think of them: is this my unit, can it still act, can a
 * city stand *here*, and is here far enough from everybody else's cities.
 *
 * `movesLeft > 0` is required for the same reason a move is: founding is this
 * unit's action for the turn, and a settler that has already marched its full
 * allowance has spent it. The spacing rule counts *every* city, not just the
 * player's own — two empires cannot interleave their capitals.
 */
function applyFoundCity(state: GameState, command: FoundCityCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot found a city`);
  }

  const unit = unitById(state, command.settlerUnitId);
  if (!unit) return fail(`No unit with id ${String(command.settlerUnitId)}`);
  if (unit.ownerId !== actor.id) {
    return fail(`Unit ${unit.id} does not belong to player ${actor.id}`);
  }
  // Everything about the *ground* — the unit's type and health, the terrain,
  // the territory and the spacing — is one shared rule, so that the UI's
  // "Found City" button can be enabled by exactly what this will accept.
  const problem = foundingError(state, unit);
  if (problem) return fail(problem);

  const tile = getTileAt(state.map, unit.col, unit.row)!;
  // Validation is done: the settler becomes the city.
  removeUnit(state, unit.id);
  foundCityAt(state, actor.id, tile);
  return ok();
}

/**
 * Reads one queue item defensively. Commands arrive from saves and sockets, so
 * neither the shape nor the ids can be trusted.
 */
function readQueueItem(value: unknown): QueueItem | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { kind, id } = value as { kind?: unknown; id?: unknown };
  if (kind === 'unit' && isUnitTypeId(id)) return { kind, id };
  if (kind === 'building' && isBuildingId(id)) return { kind, id };
  if (kind === 'project' && isProjectId(id)) {
    const workYield = (value as { workYield?: unknown }).workYield;
    if (workYield !== undefined && (projectDef(id).greatWork !== true || !isWorkYield(workYield))) return undefined;
    return { kind, id, ...(workYield === undefined ? {} : { workYield }) };
  }
  return undefined;
}

/**
 * Validates a whole queue against a city, returning the sanitised items or an
 * error message.
 *
 * The rules a queue must satisfy, and why each is checked *here* rather than
 * being tolerated and skipped later:
 *
 *   - every id is real. A typo in a queue silently blocking production for a
 *     hundred turns is the worst possible failure mode.
 *   - a building is built once. Already in `city.buildings`, or twice in this
 *     queue, is a mistake the player cannot see the consequences of.
 *   - a **project** is likewise queued once, as a building is (the city
 *     projects of 2026-12-20: "a town builds a project like a building"). A
 *     town may queue it again once it has completed and left the queue. The
 *     Great Work project is a mode a town is in, and a second row of it could
 *     never be reached.
 *   - a unit's `minCityPop` is met *now*. A settler queued in a size-1 city is
 *     almost always a misclick. (If the city later shrinks below it, production
 *     holds instead — see `advanceProduction`. Refusing at the gate and holding
 *     afterwards are the same rule read at the two moments it can be read.)
 *   - the owner has the technology, and controls the strategic resource. Both
 *     asked through `buildError` (`tech.ts`), which is what the city panel
 *     disables its buttons with — so an offered button and an accepted queue are
 *     one rule, and the sentence the player reads on a refusal is the reducer's
 *     own. Techs are only ever gained, but a resource can be *lost* with the
 *     city that held it, so an item that passed this check can become illegal
 *     while it sits in the queue; `advanceProduction` holds it in that case
 *     rather than dropping it, exactly as it does for `minCityPop`.
 */
function validateQueue(state: GameState, city: City, raw: unknown): QueueItem[] | string {
  if (!Array.isArray(raw)) return 'setCityProduction needs a queue array';

  const items: QueueItem[] = [];
  const seenBuildings = new Set<string>();
  const seenProjects = new Set<string>();
  /**
   * **The unit rows accepted so far, for the copies model** (batch R1, ruling 5
   * — "reserve on queueing").
   *
   * A queued unit holds its strategic copy from the moment it is queued, so this
   * queue's own rows have to be counted as it is walked or four horsemen sent in
   * one command would each see the other three as not yet existing and all four
   * would be accepted on three copies. And the town's *standing* queue has to be
   * left out at the same time, because it is the thing being replaced — counting
   * it would refuse a player re-sending the very queue they already have.
   *
   * Both halves are one object handed to the gate. It is the copies model's
   * version of the `city` argument two clauses up, which excuses a wonder this
   * town is already building for exactly the same reason.
   */
  const queued: UnitTypeId[] = [];
  // The building rows accepted so far, for the same reason one table over
  // (Scientific batch S8, The Second Seat): the extra copies of the great
  // houses are counted with this queue in place of the standing one.
  const buildings: BuildingId[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = readQueueItem(raw[i]);
    if (!item) return `Queue item ${i} is not a known unit, building or project`;

    // The city is handed over so the wonder clause can tell "this town is
    // already building it" (fine — it is what is being re-sent) from "another of
    // my towns is" (a second copy that could never complete). See `buildError`.
    const blocked = buildError(state, city.ownerId, item.kind, item.id, city, {
      replacing: { cityId: city.id, queued, buildings },
    });
    if (blocked !== null) return blocked;
    if (item.kind === 'unit') queued.push(item.id);
    if (item.kind === 'building') buildings.push(item.id);

    if (item.kind === 'building') {
      // A second copy under The New Exchange is not "already built".
      if (city.buildings.includes(item.id) && !secondBuildingCopyOpen(state, city, item.id)) {
        return `${city.name} has already built ${item.id}`;
      }
      if (seenBuildings.has(item.id)) return `${item.id} appears twice in the queue`;
      seenBuildings.add(item.id);
    } else if (item.kind === 'project') {
      if (seenProjects.has(item.id)) return `${item.id} appears twice in the queue`;
      seenProjects.add(item.id);
    } else {
      const def = unitDef(item.id);
      if (city.population < def.minCityPop) {
        return (
          `${city.name} needs population ${def.minCityPop} to build a ` +
          `${def.name} (it has ${city.population})`
        );
      }
    }
    items.push(item);
  }
  return items;
}

/** Replaces a city's production queue. See `SetCityProductionCommand`. */
function applySetCityProduction(
  state: GameState,
  command: SetCityProductionCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot set production`);
  }

  const city = cityById(state, command.cityId);
  if (!city) return fail(`No city with id ${String(command.cityId)}`);
  if (city.ownerId !== actor.id) {
    return fail(`City ${city.id} does not belong to player ${actor.id}`);
  }

  const queue = validateQueue(state, city, command.queue);
  if (typeof queue === 'string') return fail(queue);

  // The **queue floor** — The Vizier's Hall's law, and the last refusal because
  // it is the only one about the queue as a whole rather than about a row in it.
  // Asked of the queue that would stand, so a town under the floor is a town
  // that cannot be *left* under it; a queue already short of it (the Hall was
  // captured, or finished while one row stood) may still be edited upward.
  // The office is what the town holds (`townShelf`, Expansionist batch E12).
  const floor = cityQueueFloor(townShelf(state, city));
  if (queue.length < floor && queue.length < city.queue.length) {
    return fail(queueFloorRefusal(city, floor));
  }

  // Read before the queue moves: the row the basket is aimed at. See
  // `reaimProduction` — this is a **switch**, so what is banked stays with the
  // row it was spent on and the new front starts from its own bucket.
  const before = frontKey(city);
  // Copy: the command (and the log entry it becomes) must not be aliased into
  // the state, or a caller reusing its array would rewrite history.
  city.queue = queue.map((item): QueueItem => {
    if (item.kind === 'unit') return { kind: 'unit', id: item.id };
    if (item.kind === 'project') return { ...item };
    return { kind: 'building', id: item.id };
  });
  reaimProduction(city, before, true);
  return ok();
}

/**
 * Validates a whole pin list against a city, returning the sanitised cells and
 * the hexes the pins take, or an error message.
 *
 * Legality is asked of `assignableTiles` — the very function the assignment
 * runs on — and of `takeableTiles`, the one list of hexes a pin may take from
 * another town of the empire (`docs/flags.md` (aaaaaaa)), rather than
 * re-derived here from ownership, terrain and distance. One rule, one
 * implementation: a tile the panel can pin is exactly a tile a citizen can be
 * sent to, or one the pin takes first, and the lists cannot drift apart.
 */
function validateLockedCells(
  state: GameState,
  city: City,
  raw: unknown,
): { cells: Cell[]; takes: Tile[] } | string {
  if (!Array.isArray(raw)) return 'setLockedTiles needs a cells array';
  if (raw.length > city.population) {
    return (
      `${city.name} has ${city.population} citizen(s) and cannot pin ` +
      `${raw.length} tile(s)`
    );
  }

  const legal = new Set<number>();
  for (const tile of assignableTiles(state, city)) {
    legal.add(tileIndex(state.map, tile.col, tile.row));
  }
  const takeable = new Set<number>();
  for (const { tile } of takeableTiles(state, city)) {
    takeable.add(tileIndex(state.map, tile.col, tile.row));
  }

  const cells: Cell[] = [];
  const takes: Tile[] = [];
  // The works the takes so far bring, so a second take cannot add a second
  // Keep (reading 1, asked through `doubledWork`).
  const gained: ImprovementId[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < raw.length; i++) {
    const cell = readCell(raw[i]);
    if (!cell) return `Locked tile ${i} is not an integer { col, row }`;
    // `getTileAt` wraps the column, so a cell that came from the UI un-wrapped
    // is canonicalised here rather than failing a lookup later.
    const tile = getTileAt(state.map, cell.col, cell.row);
    if (!tile) return 'That tile is off the map';
    const index = tileIndex(state.map, tile.col, tile.row);
    if (!legal.has(index) && !takeable.has(index)) {
      // The one refusal a player can act on gets its own words: the hex holds
      // a work this town may hold once, and it holds one already (reading 1).
      const blocked = takeBlockedBy(state, city, tile);
      if (blocked !== null) return `${city.name} already has ${aRow(improvementDef(blocked))}`;
      return `${city.name} cannot work this tile`;
    }
    if (seen.has(index)) {
      return 'This tile is pinned twice';
    }
    seen.add(index);
    cells.push({ col: tile.col, row: tile.row });
    if (takeable.has(index)) {
      const doubled = doubledWork(state, city, tile, gained);
      if (doubled !== null) return `${city.name} already has ${aRow(improvementDef(doubled))}`;
      if (tile.improvement !== undefined) gained.push(tile.improvement);
      takes.push(tile);
    }
  }
  return { cells, takes };
}

/**
 * Replaces a city's pinned tiles, then re-assigns its citizens on the spot.
 *
 * The immediate re-assignment is deliberate, and it is the *first* entry in the
 * mid-turn register (see `refreshCityDerived` in `cities.ts`, which is now the
 * one implementation of it): pinning a tile is a *direct* manipulation of who
 * works what, and a panel that showed the old dots until the end of the turn
 * would be showing the player that their click did nothing. It is safe because
 * assignment is idempotent and derived — `collectYields` recomputes it from
 * scratch anyway and reaches the same answer.
 *
 * **A pin may take a hex** from another town of the empire (the user's ruling
 * of 2026-10-17, `docs/flags.md` (aaaaaaa)). Everything is checked before
 * anything is written. Then each hex taken moves to this town (`takeTile`),
 * the town that lost it drops its pin there (reading 2), and every town that
 * lost a hex is re-seated before this one, so no hex is ever counted as worked
 * by two towns at once.
 */
function applySetLockedTiles(
  state: GameState,
  command: SetLockedTilesCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot assign citizens`);
  }

  const city = cityById(state, command.cityId);
  if (!city) return fail(`No city with id ${String(command.cityId)}`);
  if (city.ownerId !== actor.id) {
    return fail(`City ${city.id} does not belong to player ${actor.id}`);
  }

  const checked = validateLockedCells(state, city, command.cells);
  if (typeof checked === 'string') return fail(checked);

  // The takes first, in pin order, so the towns that lose a hex are known.
  const losers: City[] = [];
  for (const tile of checked.takes) {
    const from = takeTile(state, city, tile);
    if (from !== null && !losers.includes(from)) losers.push(from);
  }
  // Copy, for the same reason the queue is copied: the command becomes a log
  // entry, and a caller that reused its array would be rewriting history.
  city.lockedTiles = checked.cells.map((cell) => ({ col: cell.col, row: cell.row }));
  for (const loser of losers) refreshCityDerived(state, loser);
  refreshCityDerived(state, city);
  return ok();
}

/**
 * Writes a town's focus and its avoid-growth mark, then re-seats its citizens on
 * the spot.
 *
 * **Register entry 21** — see `refreshCityDerived` in `cities.ts`. The immediate
 * re-assignment is `applySetLockedTiles`' own reason: this is a direct
 * manipulation of who works what, and a pane showing the old dots until the turn
 * ended would be showing a player that their click did nothing.
 *
 * Everything the *gate* refuses is asked of `citizenFocusError`, the one function
 * the panel greys its control with (`dismissSpecialist`'s bargain). What is
 * checked here and not there is what a *command* has to check and a control never
 * does: that the words carried are words the game knows, because a command may
 * have arrived from a save file or a socket carrying anything at all.
 *
 * Presence is the state on both fields, so `'default'` and `false` **delete**
 * rather than writing a value — a town told to go back to the balanced ordering
 * must serialise exactly like a town nobody ever told anything.
 */
function applySetCitizenFocus(
  state: GameState,
  command: SetCitizenFocusCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);

  const city = cityById(state, command.cityId);
  if (!city) return fail(`No city with id ${String(command.cityId)}`);

  const focus: unknown = command.focus;
  if (focus !== undefined && !isCitizenFocus(focus)) {
    return fail(`"${String(focus)}" is not a citizen focus`);
  }
  const avoid: unknown = command.avoidGrowth;
  if (avoid !== undefined && typeof avoid !== 'boolean') {
    return fail('setCitizenFocus needs avoidGrowth to be true or false');
  }

  const blocker = citizenFocusError(state, actor.id, city);
  if (blocker !== null) return fail(blocker);

  if (focus !== undefined) {
    if (focus === 'default') delete city.focus;
    else city.focus = focus;
  }
  if (avoid !== undefined) {
    if (avoid) city.avoidGrowth = true;
    else delete city.avoidGrowth;
  }
  refreshCityDerived(state, city, 'citizenFocus');
  return ok();
}

/**
 * Sends one guildsman back to the fields. See `DismissSpecialistCommand`.
 *
 * Everything the *gate* refuses is asked of `dismissSpecialistError`, the one
 * function the panel greys its control with, so a Dismiss button is disabled
 * exactly when this would refuse and the sentence a player reads on the hover is
 * the sentence the reducer would have returned. What is checked here and not
 * there is what a *command* has to check and a button never does: that the
 * family named is one the game knows, because a command may have arrived from a
 * save file or a socket carrying anything at all.
 */
function applyDismissSpecialist(
  state: GameState,
  command: DismissSpecialistCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);

  const city = cityById(state, command.cityId);
  if (!city) return fail(`No city with id ${String(command.cityId)}`);
  const family: unknown = command.family;
  if (!isSpecialistFamily(family)) {
    return fail(`"${String(family)}" is not a specialist family`);
  }

  const blocker = dismissSpecialistError(state, actor.id, city, family);
  if (blocker !== null) return fail(blocker);

  dismissSpecialistAt(state, city, family);
  return ok();
}

/**
 * Spends one citizen on a levy. See `LevyCitizenCommand`.
 *
 * Validated in full before anything moves: the use must be a word the game
 * knows (a command may come from a save or a socket), and everything else,
 * the named rite included, is `levyError`. Only then does `levyAt` mutate.
 */
function applyLevyCitizen(state: GameState, command: LevyCitizenCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);

  const city = cityById(state, command.cityId);
  if (!city) return fail(`No city with id ${String(command.cityId)}`);
  const use: unknown = command.use;
  if (!LEVY_USES.includes(use as LevyUse)) {
    return fail(`"${String(use)}" is not something a levy can buy`);
  }

  const blocker = levyError(state, actor.id, city, use as LevyUse, command.rite);
  if (blocker !== null) return fail(blocker);

  const mark = actor.triumphs.length;
  const done = levyAt(state, city, use as LevyUse, command.rite);
  // A rite's `rite` occasion is paid in every town it reaches, so a rider may
  // finish a wonder or win a triumph here. Both go out as `applyGreatRite`'s do.
  return ok(undefined, undefined, done.wonders, triumphsAwarded(actor, mark));
}

/**
 * Reads the queue mode off a command defensively, `undefined` for a value that
 * is not one — the reducer trusts a field from a save or a socket only as far as
 * it validates it. An **absent** mode is `'replace'`, which is what every
 * command written before the queue existed meant.
 */
function readQueueMode(value: unknown): ResearchQueueMode | undefined {
  if (value === undefined || value === 'replace') return 'replace';
  return value === 'append' ? 'append' : undefined;
}

/**
 * Aims this player's science at a technology, queueing what it needs. See
 * `ChooseResearchCommand`.
 *
 * Three questions, asked in the order a player would think of them: may this
 * seat still act, is that a mode this build knows, and is that a plan they could
 * install. The last is delegated whole to `researchError` — the same function
 * the tech screen enables its nodes with — so a node the interface offers is a
 * node this accepts.
 *
 * The mutation is `writeResearchPlan`, through `chooseResearchFor`, and it is
 * still not a *spend*: the pool is the progress, and it stays exactly where it
 * was however far the plan moves.
 */
function applyChooseResearch(
  state: GameState,
  command: ChooseResearchCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot choose research`);
  }

  const mode = readQueueMode(command.queue);
  if (mode === undefined) {
    return fail(`chooseResearch queue must be "replace" or "append"`);
  }

  const problem = researchError(state, actor.id, command.techId, mode);
  if (problem) return fail(problem);

  chooseResearchFor(state, actor.id, command.techId, mode);
  return ok();
}

/**
 * Drops a technology — and its dependants — out of this player's plan. See
 * `DequeueResearchCommand`.
 *
 * `applyChooseResearch`'s mirror, down to the split: the seat question belongs
 * to the reducer and the plan question is delegated whole to
 * `dequeueResearchError`, so the button the tech screen greys out and the
 * refusal the reducer makes are the same sentence.
 */
function applyDequeueResearch(
  state: GameState,
  command: DequeueResearchCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot choose research`);
  }

  const problem = dequeueResearchError(state, actor.id, command.techId);
  if (problem) return fail(problem);

  dequeueResearchFor(state, actor.id, command.techId);
  return ok();
}

/**
 * Finishes this player's current research with gold. See
 * `BuyResearchCommand`. The gate is `researchPurchaseError`, which only reads,
 * so a refusal leaves the state byte-identical; the star chart greys its
 * button with the same sentence.
 */
function applyBuyResearch(state: GameState, command: BuyResearchCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot buy research`);
  }

  const problem = researchPurchaseError(state, actor.id, command.currency);
  if (problem) return fail(problem);

  buyResearchAt(state, actor, command.currency);
  return ok();
}

/**
 * Resolves one attack. See `AttackCommand`, and `combat.ts` for the rules.
 *
 * Three questions belong to the reducer and are asked here — is this a real
 * seat, may it still act, and is that its unit — and every question about the
 * *fight* is delegated whole to `applyCombat`, which validates completely before
 * it writes a single field. That split is what makes the "one evaluator" promise
 * hold at the command boundary too: the interface's forecast comes from
 * `previewCombat`, which is the same computation this resolves, so a forecast
 * the player was shown is a fight the reducer will accept.
 */
function applyAttack(state: GameState, command: AttackCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot attack`);
  }

  const target = readCell(command.target);
  if (!target) return fail('attack needs an integer target { col, row }');

  const unit = unitById(state, command.unitId);
  if (!unit) return fail(`No unit with id ${String(command.unitId)}`);
  if (unit.ownerId !== actor.id) {
    return fail(`Unit ${unit.id} does not belong to player ${actor.id}`);
  }

  const result = applyCombat(state, unit.id, target);
  if (!result.ok) return fail(result.error);
  // A melee winner that advanced may have stormed a camp or ridden into a ruin.
  const arrival = result.outcome.arrival;
  // The blow itself is still not reported on `combats` for the ordinary case:
  // an attacker knows it attacked, and the interface narrates its own blow from
  // the forecast it already showed (`reportCombatNotice`). That channel is for
  // news the actor could not otherwise have — a camp's bounty already banked, a
  // raid that happened inside a resolution — and reporting an ordinary blow
  // here would put a field on the overwhelmingly common result for nobody's
  // benefit, which is the promise `CommandResult` makes above.
  //
  // A plundered caravan is the one figure that channel cannot supply: the
  // bounty (`CombatOutcome.plundered`) is composed *inside* `applyCombat`, off
  // the board by the time this returns, and no forecast the interface showed
  // beforehand could have printed a number nobody had rolled yet. So the
  // outcome rides `combats` exactly when there was something plundered — an
  // ordinary kill's result is unchanged, and `reportRaids` (`controls.ts`)
  // still ignores it, because that reader only narrates blows against the
  // *local* seat and an attacker is never its own defender.
  const combats = result.outcome.plundered === null ? undefined : [result.outcome];
  const done = ok(arrival === null ? undefined : [arrival], combats);
  // The hex the winner pillaged as it advanced (The Akinji).
  if (done.ok && result.outcome.pillage !== undefined) done.pillages = [result.outcome.pillage];
  return done;
}

/**
 * Digs a unit in. See `FortifyCommand`.
 *
 * The seat's questions here, the unit's delegated to `fortifyError` — the same
 * function the unit sheet enables its Fortify button with, so a live button and
 * an accepted command are one rule. With `untilHealed: true` the unit's
 * questions are `fortifyUntilHealedError`'s, which the sheet's "Fortify until
 * healed" button asks. The mutation is the trench and the order's end.
 */
function applyFortify(state: GameState, command: FortifyCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot fortify`);
  }

  // `true` or absent, and nothing else: a log entry must say one thing.
  const flag: unknown = (command as { untilHealed?: unknown }).untilHealed;
  if (flag !== undefined && flag !== true) {
    return fail('untilHealed must be true or absent');
  }
  const untilHealed = flag === true;

  const unit = unitById(state, command.unitId);
  if (!unit) return fail(`No unit with id ${String(command.unitId)}`);
  if (unit.ownerId !== actor.id) {
    return fail(`Unit ${unit.id} does not belong to player ${actor.id}`);
  }
  const problem = untilHealed ? fortifyUntilHealedError(unit, state) : fortifyError(unit, state);
  if (problem) return fail(problem);

  // The bonus is flat from this turn on (`fortifyBonus`). A unit already dug
  // in stays dug in, so an awake unit told to fortify again, or a fortified one
  // told to wait until healed, keeps its bonus.
  unit.fortified = true;
  // What the unit does about orders (`Unit.dugIn`). Written here and nowhere
  // else in a command: `applyCommand`'s seam clears it for every other order,
  // and leaves it alone for this one. A plain fortify makes the unit quiet.
  if (untilHealed) unit.dugIn = 'untilHealed';
  else delete unit.dugIn;
  // An enemy in sight as the order is given is the threat the player is
  // answering, so it raises no alert of its own (`Unit.enemyInSight`). The
  // unit wakes for an enemy again once its sight has been clear.
  if (foreignSoldierInSight(state, unit)) unit.enemyInSight = true;
  else delete unit.enemyInSight;
  // A fortified unit is a line of the cards' counts and hex tests (Dominion
  // batch D7, `slate.ts`), so the write announces if this seat's law reads one.
  if (lawReadsTrenches(state, unit.ownerId)) bumpEconomy(state);
  return ok();
}

/**
 * Puts a civilian to sleep. See `SleepUnitCommand`.
 *
 * `applyFortify` line for line, and deliberately so: the seat's questions here,
 * the unit's delegated whole to `sleepError` — the same function the unit sheet
 * enables its Sleep button with, so a live button and an accepted command are
 * one rule — and the mutation is a single field.
 */
function applySleepUnit(state: GameState, command: SleepUnitCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot give orders`);
  }

  const unit = unitById(state, command.unitId);
  if (!unit) return fail(`No unit with id ${String(command.unitId)}`);
  if (unit.ownerId !== actor.id) {
    return fail(`Unit ${unit.id} does not belong to player ${actor.id}`);
  }
  const problem = sleepError(unit);
  if (problem) return fail(problem);

  unit.sleeping = true;
  return ok();
}

/**
 * Sets or clears a unit's auto-explore. See `SetAutoExploreCommand`.
 *
 * The seat's questions here, the *eligibility*
 * delegated whole to `autoExploreError` — the same function the unit sheet
 * greys its button with, so a live button and an accepted command are one rule
 * — and a value that would change nothing refused, which keeps the log free of
 * commands that say nothing.
 *
 * Turning it on aims the piece at once (`aimExplorer`) — the `startRoute`
 * precedent: the path is written here and the pipeline walks it,
 * `spendLeftoverMovement` on this very turn, so the piece moves the turn it
 * was told to range ahead rather than the one after. An aim that finds nothing
 * deliberately leaves the flag standing: the `marchExplorers` phase is the one
 * place an empty search ends the order, with the report that lets the
 * interface say so.
 */
function applySetAutoExplore(state: GameState, command: SetAutoExploreCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot change orders`);
  }
  if (typeof command.on !== 'boolean') return fail('setAutoExplore needs a boolean "on"');

  const unit = unitById(state, command.unitId);
  if (!unit) return fail(`No unit with id ${String(command.unitId)}`);
  if (unit.ownerId !== actor.id) {
    return fail(`Unit ${unit.id} does not belong to player ${actor.id}`);
  }
  const problem = autoExploreError(unit);
  if (problem) return fail(problem);
  if ((unit.autoExplore === true) === command.on) {
    return fail(`Unit ${unit.id} is ${command.on ? 'already' : 'not'} exploring`);
  }

  if (!command.on) {
    // The one seam excuses this verb from the clearing, so the off half is the
    // handler's own line.
    delete unit.autoExplore;
    return ok();
  }
  // Whatever it was walking toward, the search decides now. The sleep flag is
  // `orderedUnitId`'s business, like every other order's.
  delete unit.path;
  unit.autoExplore = true;
  aimExplorer(state, unit);
  return ok();
}

/**
 * Lays an improvement. See `BuildImprovementCommand`, and `improvements.ts` for
 * the rules.
 *
 * The same three questions every handler asks first — is this a real seat, may
 * it still act, is that its unit — and every question about the *work* delegated
 * whole to `improvementError`, which is what the unit sheet builds its list of
 * offered improvements from. So a row the panel shows is a command this accepts.
 *
 * **The improvement pays this instant**: `buildImprovementAt` refreshes the
 * owning city's derived state itself (`refreshTileDerived` → the register in
 * `refreshCityDerived`), so the panel and the top bar carry the new food before
 * the turn ends rather than after it. It is done down in the mechanism rather
 * than here for the reason the chop's completion is done *here* — a windfall is
 * a decision about a queue and belongs to the reducer, while "the ground is
 * worth something else now" is a fact about the mutation itself.
 */
function applyBuildImprovement(
  state: GameState,
  command: BuildImprovementCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot build`);
  }

  const unit = unitById(state, command.unitId);
  if (!unit) return fail(`No unit with id ${String(command.unitId)}`);
  if (unit.ownerId !== actor.id) {
    return fail(`Unit ${unit.id} does not belong to player ${actor.id}`);
  }

  const problem = improvementError(state, unit.id, command.improvement);
  if (problem) return fail(problem);

  // Validation is done — `improvementError` has already established that the
  // unit is on the map and that the improvement id is real.
  const tile = getTileAt(state.map, unit.col, unit.row)!;
  buildImprovementAt(state, unit, tile, command.improvement);
  return ok();
}

/**
 * Fells a wood. See `ChopFeatureCommand`, and `improvements.ts` for the rules.
 *
 * `applyBuildImprovement`'s twin, question for question: is this a real seat,
 * may it still act, is that its unit — and everything about the *work* delegated
 * whole to `chopError`, which is what the worker sheet greys its Chop row with.
 * So an offered row is a command this accepts, and the sentence a player reads
 * on a refusal is this reducer's own.
 *
 * **The timber settles the basket it lands in** (design ledger, Entry XVIII).
 * `chopFeatureAt` banks the lump, and if that lump covers the front of the
 * owning city's queue the item completes *this instant* rather than waiting for
 * a phase the player has to end their turn to reach — the moment of the gift is
 * the moment of the payoff. It goes through `settleProductionWindfall`, which is
 * `advanceProduction`'s own completion routine plus the re-assignment a mid-turn
 * mutation owes the open panel, so a chopped-for granary is finished by exactly
 * the code an end-of-turn granary is finished by.
 *
 * Nothing is forced on the player afterwards. A city left with an empty queue is
 * the End Turn blocker's business, exactly as a newly founded city is, and the
 * interface announces the completion rather than opening a screen over it
 * (Entry XVIII.4).
 */
function applyChopFeature(state: GameState, command: ChopFeatureCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot clear features`);
  }

  const unit = unitById(state, command.unitId);
  if (!unit) return fail(`No unit with id ${String(command.unitId)}`);
  if (unit.ownerId !== actor.id) {
    return fail(`Unit ${unit.id} does not belong to player ${actor.id}`);
  }

  const problem = chopError(state, unit.id);
  if (problem) return fail(problem);

  // Validation is done — `chopError` has already established that the unit is on
  // the map and that what it is standing in can be cleared.
  const tile = getTileAt(state.map, unit.col, unit.row)!;
  // Read before the chop, because it is the *ground's* owner that banks the
  // timber and the chop is about to change what stands on that ground. Same
  // lookup the mechanism and the preview use, so all three name one city.
  const paid = chopCity(state, tile);
  chopFeatureAt(state, unit, tile);
  const done = paid ? settleProductionWindfall(state, paid) : [];
  // Timber can finish a **wonder**, and a wonder finishing is news to the whole
  // world (`CommandResult.wonders`) — including to the empires whose baskets it
  // has just turned into gold. Reported here rather than only from `endTurn`
  // because a windfall completion is a completion: the claim is made and the
  // refunds are paid by the same routine either way, and a channel that only
  // carried the end-of-turn half would be a silence nobody could explain.
  // The timber can finish several rows (the ruling of 2026-11-23), and every
  // one of them is reported, in the order they completed.
  const result = ok(
    undefined,
    undefined,
    done.flatMap((completed) => (completed.wonder ? [completed.wonder] : [])),
    undefined,
    done.flatMap((completed) => completed.grants ?? []),
  );
  // A city project the timber finished, with what it paid (2026-12-20).
  const projects = done.flatMap((completed) => (completed.project ? projectReports(completed.project) : []));
  if (result.ok && projects.length > 0) result.projects = projects;
  return result;
}

/** Both actions use an owned worker on its tile and spend its remaining movement. */
function applyWorkerMaintenance(
  state: GameState,
  command: RemoveImprovementCommand | RepairImprovementCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    const action = command.type === 'repairImprovement' ? 'repair' : 'remove';
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot ${action} improvements`);
  }

  const unit = unitById(state, command.unitId);
  if (!unit) return fail(`No unit with id ${String(command.unitId)}`);
  if (unit.ownerId !== actor.id) {
    return fail(`Unit ${unit.id} does not belong to player ${actor.id}`);
  }

  const repair = command.type === 'repairImprovement';
  const problem = repair ? repairImprovementError(state, unit.id) : removeImprovementError(state, unit.id);
  if (problem) return fail(problem);

  const tile = getTileAt(state.map, unit.col, unit.row)!;
  if (repair) repairImprovementAt(state, unit, tile);
  else removeImprovementAt(state, unit, tile);
  return ok();
}

/**
 * Burns somebody else's works. See `PillageCommand`.
 *
 * The seat's questions here, the raid's delegated to `pillageError` — the same
 * split `applyFortify` makes, and the same guarantee.
 *
 * `pillageAt` refreshes the *victim's* city on the spot, exactly as
 * `buildImprovementAt` refreshes the builder's: the ground stops paying the
 * moment the farm burns, and the panel that has to be told is the one that owns
 * it. See `refreshCityDerived`.
 */
function applyPillage(state: GameState, command: PillageCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot pillage`);
  }

  const unit = unitById(state, command.unitId);
  if (!unit) return fail(`No unit with id ${String(command.unitId)}`);
  if (unit.ownerId !== actor.id) {
    return fail(`Unit ${unit.id} does not belong to player ${actor.id}`);
  }

  const problem = pillageError(state, unit.id);
  if (problem) return fail(problem);

  const tile = getTileAt(state.map, unit.col, unit.row)!;
  // The raid's own figures ride back out (`PillageReport`). The interface cannot
  // derive them: a rider is part of the printed number, so
  // `RULES.improvements.pillageGold` is the base and never the answer, and the
  // heal is what the bar *actually* moved by rather than what was offered.
  return ok(undefined, undefined, undefined, undefined, undefined, undefined, undefined, [
    pillageAt(state, unit, tile),
  ]);
}

/**
 * Buys ground. See `PurchaseTileCommand`, and `cities.ts` for the rules.
 *
 * The seat's three questions here, everything about the *sale* delegated whole
 * to `tilePurchaseError` — `applyBuildImprovement`'s split, and the same
 * guarantee: a refusal leaves the state byte-identical, because not one line
 * below the validation runs until every question has been answered.
 */
function applyPurchaseTile(state: GameState, command: PurchaseTileCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot buy land`);
  }

  const cell: Cell = { col: command.col, row: command.row };
  // A client may send anything, so an unknown bank is refused by name.
  const currency = command.currency ?? 'gold';
  if (currency !== 'gold' && currency !== 'faith') {
    return fail(`Hexes cannot be bought with ${String(currency)}`);
  }
  const problem = tilePurchaseError(state, actor.id, command.cityId, cell, currency);
  if (problem) return fail(problem);

  // Validation is done — `tilePurchaseError` has already established that the
  // city is this player's and that the tile is real, land and free.
  const city = cityById(state, command.cityId)!;
  const tile = getTileAt(state.map, cell.col, cell.row)!;
  purchaseTileAt(state, city, tile, currency);
  return ok();
}

/**
 * Takes a boon. See `ChooseDiscoveryCommand`, and `discoveries.ts` for the rules.
 *
 * The seat's two questions here, everything about the *offer* delegated whole to
 * `discoveryChoiceError` — `applyFortify`'s split, and the same guarantee: a
 * refusal leaves the state byte-identical, because not one line below the
 * validation runs until every question has been answered.
 *
 * `settleDiscovery` then pays it through the bucket's own windfall routine
 * (Entry XVIII), which is the same code the end-of-turn phase completes a
 * granary, a citizen or a technology with. Nothing about a boon is settled here.
 */
function applyChooseDiscovery(
  state: GameState,
  command: ChooseDiscoveryCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot choose a discovery`);
  }

  const problem = discoveryChoiceError(state, actor.id, command.optionIndex);
  if (problem) return fail(problem);

  settleDiscovery(state, actor, command.optionIndex);
  return ok();
}


/**
 * Takes a card. See `ChooseOrderCommand`, and `statecraft.ts` for the rules.
 *
 * The seat's two questions here, everything about the *offer* delegated whole to
 * `orderChoiceError` — `applyChooseDiscovery`'s split, and the same guarantee:
 * a refusal leaves the state byte-identical, because not one line below the
 * validation runs until every question has been answered.
 */
function applyChooseOrder(state: GameState, command: ChooseOrderCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot choose an Order`);
  }

  const problem = orderChoiceError(state, actor.id, command.optionIndex);
  if (problem) return fail(problem);

  // **The culture the hand cost** (Magisterial batch MG5, The Accessions
  // Register; the triage's reading 11), read before the pick removes the
  // hand. Absent on a free hand.
  const price = actor.statecraft.pendingOrder?.price;
  const taken = settleOrderChoice(state, actor, command.optionIndex);
  // **The card is settled as a pick** (Magisterial batch MG14): what drafting
  // it hands over, the law dropped for a charter, and the draft moment last,
  // with the hand's price. `settleCardTaken` (`cities.ts`) is the one tail,
  // which The Cabinet of Curiosities' card goes through too.
  if (taken) settleCardTaken(state, actor, taken, price);
  // The Estates General keeps the hand open for a second card. No other hand
  // opens until it closes.
  pruneOrderHand(actor);
  openWaitingOrderOffer(state, actor);
  return ok();
}

/** Leaves the rest of a half-taken hand. See `PassOrderHandCommand`. */
function applyPassOrderHand(state: GameState, command: PassOrderHandCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot leave an Order hand`);
  }
  const problem = orderPassError(state, actor.id);
  if (problem) return fail(problem);
  settleOrderPass(actor);
  openWaitingOrderOffer(state, actor);
  return ok();
}

/** Validate every choice before spending a bank or recording progress. */
function applyGreatWorkCommand(state: GameState, command: GreatWorkCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (actor.barbarian || actor.eliminated) return fail('This player cannot advance the Great Work.');
  if (hasEndedTurn(state, actor.id)) return fail('You have already ended this turn.');
  if (state.winnerId !== null) return fail('This game has ended.');
  if (command.type === 'chooseTechnologyOffer') {
    const blocked = technologyOfferError(actor, command.optionIndex);
    if (blocked) return fail(blocked);
    chooseTechnologyOffer(state, actor, command.optionIndex);
  } else if (command.type === 'buyGreatWorkPoints') {
    const blocked = greatWorkPurchaseError(state, actor.id, command.cityId, command.points, command.currency);
    if (blocked) return fail(blocked);
    purchaseGreatWorkPoints(state, actor, command.points, command.currency);
  } else if (command.type === 'chooseGreatWorkBoon') {
    const blocked = greatWorkBoonError(state, actor.id, command.element);
    if (blocked) return fail(blocked);
    chooseGreatWorkBoon(state, actor, command.element);
  } else {
    const blocked = projectionError(state, actor.id, command.cityId);
    if (blocked) return fail(blocked);
    beginProjection(state, actor, command.cityId);
  }
  return ok();
}

function applyChooseWager(state: GameState, command: ChooseWagerCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot stake a wager`);
  }

  const error = pickMilestoneError(state, actor.id, command.index, command.age);
  if (error) return fail(error);
  pickMilestone(state, actor.id, command.index);
  return ok();
}

/**
 * Closes the book on the census. See `DismissCensusCommand`.
 *
 * `applyChooseWager`'s twin down to the shape: the seat's two questions here,
 * everything about the *census* delegated whole to `dismissCensusError`, and
 * not one line below the validation runs until both have been answered — so a
 * second dismissal leaves the state byte-identical, exactly as a second stake
 * does.
 */
function applyDismissCensus(state: GameState, command: DismissCensusCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot close the census`);
  }

  const problem = dismissCensusError(state, actor.id);
  if (problem) return fail(problem);

  dismissCensusAt(state, actor.id);
  return ok();
}

/**
 * Reforms. See `ReformCommand`. The seat's two questions are asked here and the
 * rule is `reformError`'s, so a refused Reform leaves the state byte-identical.
 */
function applyReform(state: GameState, command: ReformCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot upgrade its decks`);
  }

  const problem = reformError(state, actor.id);
  if (problem) return fail(problem);

  reformAt(state, actor);
  openWaitingOrderOffer(state, actor);
  return ok();
}

/**
 * Deals the hand again for faith. See `RerollOfferCommand`.
 *
 * `applyChooseOrder`'s twin down to the shape: the seat's two questions here,
 * everything about the *offer and the price* delegated whole to `rerollError`
 * (`religion.ts`), and not one line below the validation runs until both have
 * been answered — so a refused reroll leaves the state byte-identical, generator
 * included, exactly as a refused pick does.
 */
function applyRerollOffer(state: GameState, command: RerollOfferCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot reroll a draft`);
  }

  // The bank the command named, defaulted to the one every redraw used before
  // it was a parameter — see the field. `rerollError` is still the whole of the
  // rule, this one included, so a refused bank leaves the state byte-identical
  // exactly as a refused price does.
  const problem = rerollError(state, actor.id, command.currency ?? 'faith');
  if (problem) return fail(problem);

  settleReroll(state, actor, command.currency === 'gold' ? 'gold' : 'faith');
  return ok();
}

/**
 * Slots a card and seals it. See `SlotOrderCommand`.
 *
 * `slotOrderError` is the whole of the rule and the Statecraft screen greys its
 * slots with it, so a slot a player can drop a card on is a command this
 * accepts, and the sentence they read on a refusal is this reducer's own.
 */
function applySlotOrder(state: GameState, command: SlotOrderCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot slot an Order`);
  }

  const problem = slotOrderError(state, actor.id, command.cardId, command.slotIndex);
  if (problem) return fail(problem);

  const previous = actor.statecraft.slots[command.slotIndex]?.card;
  const outcome = slotOrderAt(state, actor, command.cardId, command.slotIndex);
  // **The law just changed and is read again below** (`forgetTheLaw`'s
  // register): a slotted Order is a source of `liveEffects`, and the grant's
  // settlement reads the law — `settleRenownWindfall` asks `hasAbility`, which
  // asks the cards since B1. A slate warmed before this command by any reader
  // (the bot's appraisal, a hover) would answer for the deck as it was.
  forgetTheLaw(state);
  if (previous && previous !== command.cardId && orderDef(previous).effects.some(
    effect => effect.kind === 'rule' && effect.rule === 'buildsEverywhere' && effect.empireBuilding,
  )) pruneExtraBuildingQueues(state, actor.id);
  if (orderOpensChairs(previous) || orderOpensChairs(command.cardId)) refitSlots(state, actor, 'reseat');
  recordScalingOccasion(state, actor.id, 'orderSeated', 1, { order: command.cardId });
  bumpEconomy(state);
  payMomentGrants(state, actor, outcome.granted);
  return ok();
}

/**
 * **A card's moment-grants, settled here and nowhere else** — The Laureate's
 * once-per-game gift on first slotting, and The Muses' Call's on adoption.
 *
 * The *claim* belongs to the verb that takes the card (`slotOrderAt` is the one
 * place a card enters a slot; `settleDoctrineChoice` is the one place a Doctrine
 * is taken) and the *settlement* is the reducer's, because "gain a great person"
 * is a renown windfall and `renown.ts` reads `statecraft.ts`: the arrow points
 * one way, so the module above both is what turns a claim into an offer. Poured
 * through `settleRenownWindfall`, the bucket's own Entry XVIII seam, so the
 * draft opens exactly as a Triumph opens one — including the rule that an empire
 * already holding an offer banks rather than blocks.
 *
 * One routine for both because it is one grant vocabulary (`OrderSlotGrant`),
 * and two copies of this loop is exactly how a second kind of grant would come
 * to be paid at one moment and not at the other.
 */
function payMomentGrants(
  state: GameState,
  actor: Player,
  granted: readonly OrderSlotGrant[],
): void {
  for (const grant of granted) {
    if (grant.grant !== 'greatPerson') continue;
    // Exactly what the ladder still wants, and never more: the gift is *a great
    // person*, not a lump of renown, so an empire two renown short of the next
    // rung is handed two and an empire that has just recruited is handed the
    // whole rung. The overflow it was already carrying is untouched, which is
    // what keeps the ladder's arithmetic the ladder's.
    const plan = planRecruitment(state, actor);
    const owed = plan === null ? renownThreshold(state, actor) - actor.renownPool : 0;
    settleRenownWindfall(state, actor, [{ family: null, amount: Math.max(0, owed) }]);
  }
}

/** Empties a slot. See `UnslotOrderCommand`. `applySlotOrder`'s mirror. */
function applyUnslotOrder(state: GameState, command: UnslotOrderCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot unslot an Order`);
  }

  const problem = unslotOrderError(state, actor.id, command.slotIndex);
  if (problem) return fail(problem);

  const previous = actor.statecraft.slots[command.slotIndex]?.card;
  unslotOrderAt(actor, command.slotIndex);
  // `slotOrderAt`'s announcement, made here because `unslotOrderAt` is a fact
  // about a player alone and takes no state (batch M3, `slate.ts`).
  bumpEconomy(state);
  // **If the card taken out was the one that let every card fit every chair**
  // (Magisterial batch MG12, The Mixed Constitution; the triage's reading 24),
  // the council is re-seated at once by the plain rule. Made here for the
  // reason above: `unslotOrderAt` takes no state, and the fit is read from it.
  const returned = settleCouncilFit(state, actor);
  if (orderOpensChairs(previous) || returned.some(orderOpensChairs)) refitSlots(state, actor, 'reseat');
  return ok();
}

/**
 * Adopts a government. See `AdoptGovernmentCommand`.
 *
 * The three things adoption does — the chairs, the re-seating, the Doctrine
 * draw — are all `adoptGovernmentAt`'s, because they are one decision and a
 * reducer that did any of them itself would be a second implementation of the
 * chapter break. This handler owns only the seat's questions.
 */
function applyAdoptGovernment(
  state: GameState,
  command: AdoptGovernmentCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot adopt a government`);
  }

  const problem = governmentChoiceError(state, actor.id, command.choiceIndex);
  if (problem) return fail(problem);

  adoptGovernmentAt(state, actor, command.choiceIndex);
  // A government is the first source of `liveEffects`; nothing reads the law
  // again inside this command today, and the drop costs nothing — it is here
  // so the seam is in `forgetTheLaw`'s register the day something does.
  forgetTheLaw(state);
  return ok();
}

/**
 * Passes on the Doctrine offer. See `SkipDoctrineOfferCommand`.
 * `applyChooseOrder`'s twin down to the shape: the seat's two questions
 * here, everything about the *offer* delegated whole to `doctrineSkipError`,
 * and nothing below the validation runs until both are answered, so a refused
 * pass leaves the state byte-identical.
 */
function applySkipDoctrineOffer(state: GameState, command: SkipDoctrineOfferCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot pass on a Doctrine offer`);
  }

  const problem = doctrineSkipError(state, actor.id);
  if (problem) return fail(problem);

  settleDoctrineSkip(actor);
  openWaitingDoctrineOffer(state, actor);
  openWaitingOrderOffer(state, actor);
  return ok();
}

/** Takes a Doctrine. See `ChooseDoctrineCommand`. `applyChooseOrder`'s twin. */
function applyChooseDoctrine(
  state: GameState,
  command: ChooseDoctrineCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot choose a Doctrine`);
  }

  const problem = doctrineChoiceError(state, actor.id, command.optionIndex);
  if (problem) return fail(problem);

  const taken = settleDoctrineChoice(actor, command.optionIndex, state.turn);
  // A Doctrine is the second source of `liveEffects` and the meters fold that
  // walk. Announced here for `applyUnslotOrder`'s reason: the settlement is a
  // fact about a player and takes no state (batch M3, `slate.ts`).
  bumpEconomy(state);
  // **The law just changed and is read again below** (`forgetTheLaw`'s
  // register): a Doctrine is a source of `liveEffects`, and The Muses' Call's
  // own grant is the case that found this — its `grantsAbility` opens the
  // great-person gate that `settleRenownWindfall` asks about a line later, and
  // a slate warmed before the command answered for the empire without it. The
  // live game and its replay warmed the slate at different moments, and the
  // two boards parted (a great person called in one and not the other).
  forgetTheLaw(state);
  // **A Doctrine that opens a chair opens it now** (batch DT9, The Council of Ten,
  // The Arthashastra). After the law is forgotten, because the count reads it. A
  // resize and not a re-seating, so no card moves. `refitSlots` announces itself.
  refitSlots(state, actor);
  openWaitingDoctrineOffer(state, actor);
  openWaitingOrderOffer(state, actor);
  // **A Doctrine that bans routes abroad ends them now** (batch TR2, the reading
  // taken on The Sea Ban and The Inward Roads, `docs/flags.md` (ggggggg)). A
  // route has no term to run out, so a route already abroad would otherwise run
  // for ever. After the law is forgotten, because the ban is read from it. The
  // carts stay where they stand, idle, and the owner hears why on `routesEnded`.
  const banned = endRoutesBannedAbroad(state, actor.id);
  // The Muses' Call's own line — see `DoctrineDef.onAdopt`, and `payMomentGrants`
  // for why the settlement is the reducer's. A Doctrine is adopted once and
  // never unadopted, so the moment needs no once-flag: `applySlotOrder`'s half
  // keeps one because a slot may be emptied and filled again.
  if (taken !== null) payMomentGrants(state, actor, doctrineDef(taken.id).onAdopt ?? []);
  return ok(undefined, undefined, undefined, undefined, undefined, banned);
}

/**
 * Buys a unit or a building. See `PurchaseItemCommand`, and `purchase.ts` for
 * the rules.
 *
 * The seat's two questions here, everything about the *sale* delegated whole to
 * `purchaseError` — `applyPurchaseTile`'s split, and the same guarantee: a
 * refusal leaves the state byte-identical, because not one line below the
 * validation runs until every question has been answered.
 */
function applyPurchaseItem(state: GameState, command: PurchaseItemCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot buy anything`);
  }

  // **A route is not a thing this verb can name** (batch R1). The treasury does
  // price one — `purchaseError` answers for the route subject, because
  // `buyRoute` is held to that very clause — but this command carries a town and
  // an item and no *pair* at all, so a route arriving here is a malformed
  // command rather than an unaffordable one. Refused by shape, before the gate,
  // and the sentence sends the client to the verb that takes it.
  if (isRouteItem(command.item)) {
    return fail('A trade route is hired on the trade sheet, not bought here');
  }

  const gate = purchaseGate(state, actor.id, command.cityId, command.item, command.currency);
  if (gate.refusal !== null) return fail(gate.refusal);
  const city = cityById(state, command.cityId)!;
  // A city project is delivered as a finished one, so its report leaves by the
  // same field (The Choregia's Festival).
  const project = readPurchasableProject(command.item);
  if (project !== null) {
    const done = ok();
    if (done.ok) done.projects = projectReports(purchaseProjectAt(state, actor, city, project.id, command.currency));
    return done;
  }
  // Routes have their own command. Every other accepted purchase has a delivery.
  const born = purchaseItemAt(state, actor, city, gate.delivery!, command.currency);
  // **A bought wonder is news to the whole world** (tidy batch Z1), as a
  // finished one and a chopped one are (`applyChopFeature`). The claim and the
  // refunds come from `realiseItem`, the same routine either way, so the
  // report leaves by the same field: the buyer is told, and every rival whose
  // basket was just turned into gold is told of the refund. Gold, faith and
  // culture all reach it. What the wonder hands over (`grants`) goes with it.
  const result = ok(
    born.arrival ? [born.arrival] : undefined,
    undefined,
    born.wonder ? [born.wonder] : undefined,
    undefined,
    born.grants,
  );
  // A bought cathedral is dedicated the instant it is delivered, by the same
  // line in `realiseItem` that dedicates a built one — so the news leaves by the
  // same field.
  if (result.ok && born.consecration) result.consecrations = [born.consecration];
  return result;
}

/**
 * Pours a bank into a city's basket. See `ContributeCommand`, and `purchase.ts`
 * for the rules.
 *
 * `applyPurchaseItem`'s shape exactly: the seat's two questions here, everything
 * about the transaction delegated whole to `contributeError`, and the same
 * guarantee — a refusal leaves the state byte-identical, because not one line
 * below the validation runs until every question has been answered.
 *
 * The completion is `settleProductionWindfall`'s (inside `contributeAt`), so a
 * cathedral finished by a contribution is finished by the same routine that
 * finishes one at the end of a turn — and its **dedication** rides out on the
 * result the way a wonder's completion does.
 */
function applyContribute(state: GameState, command: ContributeCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot contribute`);
  }

  const problem = contributeError(state, actor.id, command.cityId, command.currency);
  if (problem) return fail(problem);

  const city = cityById(state, command.cityId)!;
  const done = contributeAt(state, actor, city, command.currency as PurchaseCurrency);
  // A contribution can finish more than one row (the ruling of 2026-11-23):
  // every wonder, grant and dedication among them rides out on the result.
  const result = ok(
    undefined,
    undefined,
    done.flatMap((completed) => (completed.wonder ? [completed.wonder] : [])),
    undefined,
    done.flatMap((completed) => completed.grants ?? []),
  );
  const consecrations = done.flatMap((completed) => (completed.consecration ? [completed.consecration] : []));
  if (result.ok && consecrations.length > 0) result.consecrations = consecrations;
  const projects = done.flatMap((completed) => (completed.project ? projectReports(completed.project) : []));
  if (result.ok && projects.length > 0) result.projects = projects;
  return result;
}

/** Takes a god. See `ChooseBeliefCommand`. `applyChooseOrder`'s twin. */
function applyChooseBelief(state: GameState, command: ChooseBeliefCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot name a god`);
  }

  const problem = beliefChoiceError(state, actor.id, command.optionIndex);
  if (problem) return fail(problem);

  settleBeliefChoice(state, actor, command.optionIndex);
  return ok();
}

/**
 * Performs a rite. See `PerformRiteCommand`, and `religion.ts` for the rules.
 *
 * `applyBuildImprovement` question for question — is this a real seat, may it
 * still act, and then everything about the *work* delegated whole to
 * `riteError`, which is what the augur's sheet greys its rite rows with.
 *
 * **The payout settles here and now** (Entry XVIII), through
 * `performRiteAt`, which reaches each bucket's own `settle…Windfall`: a Rite of
 * the Harvest's citizen is placed before this returns, an Omen Reading's beakers
 * can complete a technology, and the town's derived state is refreshed by the
 * one helper every mid-turn mutation goes through.
 *
 * **A redraw's payout is an offer**, and it goes out the way a Consecrate's
 * always has — on `player.pantheon.pending`, where the End Turn blocker and the
 * offer card both already look — rather than through a field of this result. A
 * twelfth `CommandResult` field for a thing already sitting on the state would
 * be a second answer to "is a decision owed", and the first thing a second
 * answer does is disagree.
 */
function applyPerformRite(state: GameState, command: PerformRiteCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot perform rites`);
  }

  const problem = riteError(state, actor.id, command.cityId, command.rite, command.replace);
  if (problem) return fail(problem);

  const city = state.cities.find((row) => row.id === command.cityId)!;
  const mark = actor.triumphs.length;
  const done = performRiteAt(state, actor, city, command.rite, command.replace);
  // A rider's hammers may finish a wonder, and a wonder is news to every seat —
  // the gap the wonders framework left and named. Its triumphs ride out the
  // same way every other command's do, as a diff of this seat's own list.
  return ok(undefined, undefined, done.wonders, triumphsAwarded(actor, mark));
}

/**
 * Plants a holy site — founding the religion where there is none, raising a
 * further set of stones where one already stands. See `PlantHolySiteCommand`,
 * and `religion.ts` for the rules.
 *
 * `applyBuildImprovement`'s shape question for question — is this a real seat,
 * may it still act, and then everything about the *act* delegated whole to
 * `plantHolySiteError`, which is what the prophet's sheet greys the row with.
 * **Which of the two acts it is, this reducer never asks**: `plantingCost`
 * decides it inside the mechanism, so the command stays one verb naming one
 * piece and the price follows the board. The name a founding generates is drawn
 * from `state.rng` in there too, so an AI that plants one gets a named faith
 * without the reducer knowing how names are made.
 */
function applyPlantHolySite(state: GameState, command: PlantHolySiteCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot plant a holy site`);
  }

  const problem = plantHolySiteError(state, actor.id, command.unitId);
  if (problem) return fail(problem);

  const unit = unitById(state, command.unitId)!;
  const tile = getTileAt(state.map, unit.col, unit.row)!;
  const done = plantHolySiteAt(state, actor, unit, tile);
  const result = ok();
  // Carried out rather than derived, `purged`'s argument: a planting that
  // founded nothing leaves stones on a hex and no other trace, so the interface
  // would have to diff its own copy of the board to notice the act happened.
  if (result.ok) result.planted = done;
  return result;
}

/** Draws one more belief for this religion. See `GainBeliefCommand`. */
function applyGainBelief(state: GameState, command: GainBeliefCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot draw a belief`);
  }

  const problem = gainBeliefError(state, actor.id, command.unitId);
  if (problem) return fail(problem);

  gainBeliefAt(state, actor, unitById(state, command.unitId)!);
  return ok();
}

/** Strips every rival faith off the towns around an inquisitor. See `PurgeCommand`. */
function applyPurge(state: GameState, command: PurgeCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot purge`);
  }

  const problem = purgeError(state, actor.id, command.unitId);
  if (problem) return fail(problem);

  // **The strip happens inside the command**, 
  // what it took away is a difference that stops existing the moment this
  // returns, so it is carried out rather than re-derived. Always present on a
  // success, even when every town in range held nothing.
  const done = purgeAt(state, actor, unitById(state, command.unitId)!);
  const result = ok();
  if (result.ok) result.purged = done;
  return result;
}

/** Starts one rite in every town of the realm. See `GreatRiteCommand`. */
function applyGreatRite(state: GameState, command: GreatRiteCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot perform rites`);
  }

  const problem = greatRiteError(state, actor.id, command.rite);
  if (problem) return fail(problem);

  const mark = actor.triumphs.length;
  const done = greatRiteAt(state, actor, command.rite as RiteId);
  // Since Devotion batch DV4 the `rite` occasion is paid in every town the
  // rite reaches, so a rider may finish a wonder or win a triumph here too.
  // Both go out as `applyPerformRite`'s do.
  return ok(undefined, undefined, done.wonders, triumphsAwarded(actor, mark));
}

/** Mends every friendly piece beside the apostle. See `HealAdjacentCommand`. */
function applyHealAdjacent(state: GameState, command: HealAdjacentCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot lay on hands`);
  }

  const problem = healAdjacentError(state, actor.id, command.unitId);
  if (problem) return fail(problem);

  healAdjacentAt(state, actor, unitById(state, command.unitId)!);
  return ok();
}

/**
 * Leaves a relic in the town the apostle stands in. See `PlaceRelicCommand`.
 *
 * The shelf lands through `placeRelicAt`, which writes `City.buildings` and
 * re-seats the town through the one helper every mid-turn yield mutation goes
 * through — so a relic pays into the panel this instant, exactly as a holy
 * site's faith does.
 */
function applyPlaceRelic(state: GameState, command: PlaceRelicCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot place a relic`);
  }

  const problem = placeRelicError(state, actor.id, command.unitId, command.host);
  if (problem) return fail(problem);

  placeRelicAt(state, actor, unitById(state, command.unitId)!, command.host);
  return ok();
}

/** Sends a preacher to open a mission, and walks its first leg. See `OpenMissionCommand`. */
function applyOpenMission(state: GameState, command: OpenMissionCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot open a mission`);
  }

  const problem = openMissionError(state, actor.id, command.unitId, command.cityId);
  if (problem) return fail(problem);

  const unit = unitById(state, command.unitId)!;
  const route = beginMission(state, unit, cityById(state, command.cityId)!);
  const walk = advanceAlongPath(state, unit, route);
  settleMissionArrival(state, unit);
  recomputeMarchSight(state, actor.id);
  return ok(walk.arrivals.length > 0 ? walk.arrivals : undefined);
}

/**
 * Renames this empire's religion. See `RenameReligionCommand`.
 *
 * The one command in the game whose whole effect is a string. It is still
 * turn-gated, for the reason every other command is: a seat that has ended its
 * turn is not acting, and a name that changed between a resolution's start and
 * its end would be a name two clients disagreed about.
 */
function applyRenameReligion(state: GameState, command: RenameReligionCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot rename a religion`);
  }

  const problem = renameReligionError(state, actor.id, command.name);
  if (problem) return fail(problem);

  renameReligionAt(state, actor.id, command.name);
  return ok();
}

/** A redraw consumes randomness, so dispatch must record it for the save to replay. */
function applyChooseGreatPerson(
  state: GameState,
  command: ChooseGreatPersonCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot call anybody`);
  }

  const problem = greatPersonChoiceProblem(state, actor.id, command.optionIndex);
  if (problem?.kind === 'invalid') return fail(problem.reason);
  if (problem?.kind === 'taken') {
    redrawGreatPersonOffer(state, actor);
    return { ok: true, greatPersonOfferRefreshed: problem.reason };
  }

  settleGreatPersonChoice(state, actor, command.optionIndex);
  return ok();
}

/**
 * Buys the recruitment, or the draft. See `PurchaseGreatPersonOfferCommand`.
 *
 * The purchase rule is
 * `greatPersonPurchaseError`'s — which is also what the interface greys the
 * button with — and a refusal leaves the state byte-identical, because that gate
 * only ever *reads* the roster. The narrowed draft deals its hand inside the
 * mechanism, on the far side of the gate, so a refused purchase still spends no
 * roll of `state.rng`.
 */
function applyPurchaseGreatPersonOffer(
  state: GameState,
  command: PurchaseGreatPersonOfferCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot call anybody`);
  }

  const problem = greatPersonPurchaseError(state, actor.id, command.buys, command.currency);
  if (problem) return fail(problem);

  purchaseGreatPersonOfferAt(state, actor, command.buys, command.currency);
  return ok();
}

/**
 * Spends a great person on its family's boon. See `GreatPersonActCommand`.
 *
 * `applyPerformRite`'s shape: the seat's questions here, the whole of the act's
 * rule delegated to `greatPersonActError`, which is also what the unit panel
 * greys its Act row with — so an offered button is a command this accepts.
 *
 * **The payout settles here and now** (Entry XVIII), through `greatPersonActAt`,
 * which reaches each bucket's own `settle…Windfall`. What comes back is the
 * *triumphs* those settlements earned along the way — a technology that opened
 * an era, a wonder a hurry finished — read as a diff of this seat's own
 * append-only list (`triumphsAwarded`), which is why this handler needs no sink
 * and the mechanism needed no parameter.
 */
function applyGreatPersonAct(
  state: GameState,
  command: GreatPersonActCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot spend a great person`);
  }

  const problem = greatPersonActError(state, actor.id, command.unitId);
  if (problem) return fail(problem);

  const mark = actor.triumphs.length;
  greatPersonActAt(state, actor, unitById(state, command.unitId)!);
  return ok(undefined, undefined, undefined, triumphsAwarded(actor, mark));
}

/**
 * Plants a great person's work. See `GreatPersonWorkCommand`.
 *
 * `applyBuildImprovement`'s twin, question for question, with the improvement
 * read off the roster rather than off the command — the ground's half is
 * `improvementErrorAt`'s, the same function a worker's farm is held to.
 */
function applyGreatPersonWork(
  state: GameState,
  command: GreatPersonWorkCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot plant a work`);
  }

  const problem = greatPersonWorkError(state, actor.id, command.unitId);
  if (problem) return fail(problem);

  // Validation is done — `greatPersonWorkError` has established that the unit is
  // this player's, that it is a great person, and that it is on the map.
  const unit = unitById(state, command.unitId)!;
  const tile = getTileAt(state.map, unit.col, unit.row)!;
  greatPersonWorkAt(state, actor, unit, tile);
  return ok();
}

// --- reducer ----------------------------------------------------------------

/**
 * Opens a trade route. See `StartRouteCommand`, and `trade.ts` for the rules.
 *
 * The seat's two questions here, everything about the *route* delegated whole to
 * `startRouteError` — `applyBuildImprovement`'s split, and the same guarantee: a
 * refusal leaves the state byte-identical, because not one line below the
 * validation runs until every question has been answered.
 *
 * Then the **teleport**, which is a third way a unit's position changes and so
 * owes `arriveOnTile` everything a march owes it (CLAUDE.md's rule, and the one
 * reason this is not four lines inside `startRouteAt`: `arrival.ts` imports
 * `trade.ts`, never the other way round). Written in `advanceAlongPath`'s own
 * order and for its reasons — the position, then the standing order dropped,
 * then the seam, then one recompute of what the empire can see. On a city centre
 * the seam finds nothing to claim and lays no road: `layRoadUnder` asks for a
 * caravan *carrying a route*, and this one is still unladen, which is why the
 * route is written **after** the arrival and not before. That is the same answer
 * the shuttle gives — a caravan's own origin hex is never paved, because a road
 * is worn by arriving somewhere and it started there.
 *
 * The caravan does not march here. `startRouteAt` sets the path and the pipeline
 * walks it — `spendLeftoverMovement`, at the end of this turn and of every turn
 * after it — which is what keeps one implementation of a walk instead of two, and
 * what makes the road a caravan lays a thing `arriveOnTile` writes on every step
 * of every leg rather than a thing this command writes once.
 */
function applyStartRoute(state: GameState, command: StartRouteCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot start a route`);
  }

  const problem = startRouteError(
    state,
    actor.id,
    command.unitId,
    command.fromCityId,
    command.toCityId,
    command.mode,
  );
  if (problem) return fail(problem);

  // Validation is done — `startRouteError` has established that the unit is this
  // player's idle trader, that both cities are this player's, and that the
  // origin's gates have room for the piece.
  const unit = unitById(state, command.unitId)!;
  const from = cityById(state, command.fromCityId)!;
  const to = cityById(state, command.toCityId)!;
  // Which way it goes, settled once and read *before* the piece is moved: the
  // survey behind it is a fact about the two towns, and the teleport below is
  // the one thing that changes the board between the gate and the write.
  const mode: RouteMode = routeModeFor(
    state,
    actor.id,
    command.fromCityId,
    command.toCityId,
    command.mode,
  );

  const gates = getTileAt(state.map, from.col, from.row)!;
  unit.col = gates.col;
  unit.row = gates.row;
  // The teleport to the origin is a piece moving like any other — see
  // `createUnit` (batch M3, `slate.ts`).
  bumpEconomy(state);
  // Whatever it was walking toward, it is not there any more. The sleep flag is
  // `orderedUnitId`'s business, like every other order's.
  delete unit.path;
  const arrival = arriveOnTile(state, unit, gates);
  // The piece moved, so what its owner can see moved with it — one recompute per
  // order, exactly as `applyMoveUnit` does it.
  recomputeVisibility(state, actor.id);

  startRouteAt(state, unit, from, to, mode);
  return ok(isEmptyArrival(arrival) ? undefined : [arrival]);
}

/**
 * Hires a trade route. See `BuyRouteCommand`, and `trade.ts` for the rules.
 *
 * `applyStartRoute` with the wagon **bought instead of found**, and written to
 * read as that one does line for line, because it is the same act with one
 * question answered differently: where the caravan came from.
 *
 * Four questions and then five writes, and nothing below the questions runs
 * until every one is answered — a refusal leaves the state byte-identical like
 * every other handler:
 *
 *   1. the seat is acting (`resolveActor`, `hasEndedTurn`);
 *   2. the **pair** — `routeStartable`, the whole of what `startRoute` asks
 *      about two towns, asked here identically: the origin is yours, the
 *      partner is another town at peace and met, there is a free slot, no
 *      caravan already runs this way, a path exists in the mode asked for, and
 *      the partner is in range. Nothing is re-implemented; what
 *      `startRouteError` adds on top of it is about a *piece*, and there is no
 *      piece yet;
 *   3. the **purse** — `purchaseError`, which is one clause for a route (see
 *      its own docblock) and is asked through the gate every other purchase in
 *      the game goes through, so a greyed row on the Trade screen and a refused
 *      command carry one sentence;
 *   4. the world has a caravan row at all, which `routeStartable` has already
 *      said in its own words — the lookup here is the reducer refusing to write
 *      a piece it cannot name.
 *
 * Then: the coin, the piece, the seam, the sight, the route. The **teleport is
 * a mint** rather than a move, and it still owes `arriveOnTile` everything a
 * march owes it (CLAUDE.md's rule): a caravan minted in its own town's gates
 * claims the ruins under it and burns nothing, and the seam is where any of
 * that would ever be decided. The route is written **after** the arrival, for
 * `applyStartRoute`'s stated reason exactly — `layRoadUnder` asks for a caravan
 * *carrying* a route, and a caravan's own origin hex is never paved.
 *
 * The caravan does not march here either: `startRouteAt` sets the path and the
 * pipeline walks it.
 */
function applyBuyRoute(state: GameState, command: BuyRouteCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot hire a route`);
  }

  const problem = routeStartable(
    state,
    actor.id,
    command.fromCityId,
    command.toCityId,
    command.mode,
  );
  if (problem) return fail(problem);

  // An older log names no bank, and gold paid then.
  const currency = command.currency ?? 'gold';
  // **The purse, in the words every other purchase is refused in.** The town it
  // is asked of is the origin, which `routeStartable` has just established is
  // this seat's; nothing about the *town* is being asked, only about the
  // treasury behind it.
  const unaffordable = purchaseError(
    state,
    actor.id,
    command.fromCityId,
    { kind: 'route' },
    currency,
  );
  if (unaffordable) return fail(unaffordable);

  const type = caravanTypeFor(state, actor.id);
  if (type === null) return fail('This world has no caravans');

  const from = cityById(state, command.fromCityId)!;
  const to = cityById(state, command.toCityId)!;
  // Which way it goes, settled once and read *before* the piece exists: the
  // survey behind it is a fact about the two towns.
  const mode: RouteMode = routeModeFor(
    state,
    actor.id,
    command.fromCityId,
    command.toCityId,
    command.mode,
  );

  // The price is asked once and charged once — the fold of the very lines the
  // screen printed (`explainRoutePrice`), so the figure on the button is the
  // figure the treasury loses. It names the origin, as the purse's check above
  // does, or a rider on the road would pass the check and never be charged.
  const price = routePrice(state, actor.id, command.fromCityId, currency);
  // **The almoner's ledger** — the coin itself, exactly as `purchaseItemAt`
  // records it, because this is coin leaving the treasury for a thing and a
  // card that counts spending has no business asking which verb spent it. Both
  // holders, side by side: `spendGold` raises the *player's* record (which a
  // legacy reads from outside any chair) and announces the banks to the meters
  // (batch M3, `slate.ts`); the tally is the same moment written into whichever
  // slotted Order is watching for it. A piece appearing on the board is
  // `createUnit`'s own announcement. A hire is a purchase with gold, so it goes
  // through `buyWithGold`, which writes that moment too (batch R1).
  // Faith goes through its own seam, and writes no record of gold.
  if (currency === 'faith') {
    buyWithFaith(state, actor, price);
  } else {
    buyWithGold(state, actor, price);
    recordScalingOccasion(state, actor.id, 'goldSpent', price);
  }

  const gates = getTileAt(state.map, from.col, from.row)!;
  const born = realiseItem(state, from, { kind: 'unit', id: type, tile: gates }, { bought: currency });
  const unit = unitById(state, born.unitId!)!;
  const arrival = arriveOnTile(state, unit, gates);
  // The piece is new, so what its owner can see changed with it — one recompute
  // per order, exactly as `applyStartRoute` does it.
  recomputeVisibility(state, actor.id);

  startRouteAt(state, unit, from, to, mode);
  payOccasionRiders(state, actor, 'purchase', from, {
    ...(currency === 'faith' ? { faith: price } : { gold: price }),
    townId: from.id,
    actor: type,
  });
  return ok(isEmptyArrival(arrival) ? undefined : [arrival]);
}

/**
 * Ends a caravan's route. See `CancelRouteCommand`.
 *
 * Fully validated before the single mutation, like every other handler:
 * `cancelRouteError` is the whole rule, including the batch TR2 clause that the
 * caravan must have reached its destination once. The piece keeps its waypoints
 * on purpose — see the type's docblock; this is a verb about the *route*, and
 * `cancelOrder` is the verb about the march.
 */
function applyCancelRoute(state: GameState, command: CancelRouteCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot cancel orders`);
  }

  const problem = cancelRouteError(state, actor.id, command.unitId);
  if (problem) return fail(problem);

  endRoute(state, unitById(state, command.unitId)!);
  return ok();
}

/**
 * Declares war.
 *
 * `declareWarError` is the whole rule, so the greyed button on the Diplomacy
 * screen and this refusal are one sentence. What lands beyond the row is the
 * trade between the two: `declareWarAt` drops every route spanning the pair and
 * reports them through `routesEnded`, the same field a route the march ends
 * comes home on — a route ended by a phase and a route ended by a declaration
 * are the same kind of news, and neither has a verb of the owner's behind it.
 *
 * **Nobody is expelled**, which is the ruling: a declaration opens the borders
 * (see `declareWarAt`). The peace closes them again and sends the columns home.
 */
function applyDeclareWar(state: GameState, command: DeclareWarCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot declare war`);
  }
  const targetId = command.targetId;
  if (typeof targetId !== 'number' || !Number.isInteger(targetId)) {
    return fail(`declareWar needs an integer targetId, got ${String(targetId)}`);
  }
  const refusal = declareWarError(state, actor.id, targetId);
  if (refusal !== null) return fail(refusal);

  const outcome = declareWarAt(state, actor.id, targetId);
  const result = ok(undefined, undefined, undefined, undefined, undefined, outcome.routesEnded);
  if (result.ok) {
    result.warDeclared = outcome.report;
    // The bargains between the two went with the caravans (the ruling, 9b), on
    // the same field an expiry comes home on: a deal ended by a declaration and
    // a deal ended by its own clock are the same kind of news.
    if (outcome.dealsEnded.length > 0) result.dealsEnded = outcome.dealsEnded;
  }
  return result;
}

/**
 * Puts a bargain to another empire. `proposeDealError` is the whole rule, so
 * the greyed row on the Diplomacy screen and this refusal are one sentence.
 *
 * It moves nothing — see `ProposeDealCommand`.
 */
function applyProposeDeal(state: GameState, command: ProposeDealCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot talk terms`);
  }
  const targetId = command.targetId;
  if (typeof targetId !== 'number' || !Number.isInteger(targetId)) {
    return fail(`proposeDeal needs an integer targetId, got ${String(targetId)}`);
  }
  const give = readTerms(command.give);
  const take = readTerms(command.take);
  if (give === null || take === null) return fail('A bargain needs two sides, each an object');
  const refusal = proposeDealError(state, actor.id, targetId, give, take);
  if (refusal !== null) return fail(refusal);
  proposeDealAt(state, actor.id, targetId, give, take);
  return ok();
}

/** The three verbs of friendship and alliances. Each gate is in `pactVerbs.ts`. */
function applyPact(
  state: GameState,
  command: ProposePactCommand | AnswerPactCommand | NoticePactCommand,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot talk terms`);
  }
  const { targetId } = command;
  if (typeof targetId !== 'number' || !Number.isInteger(targetId)) {
    return fail(`${command.type} needs an integer targetId, got ${String(targetId)}`);
  }
  if (command.type === 'proposePact') {
    if (!isPactAsk(command.ask)) return fail(`There is no pact called ${String(command.ask)}`);
    const refusal = proposePactError(state, actor.id, targetId, command.ask);
    if (refusal !== null) return fail(refusal);
    const agreed = proposePactAt(state, actor.id, targetId, command.ask);
    const result = ok();
    if (result.ok && agreed) result.pactAgreed = { a: actor.id, b: targetId, ask: command.ask };
    return result;
  }
  if (command.type === 'answerPact') {
    const accept = command.accept === true;
    const refusal = answerPactError(state, actor.id, targetId, accept);
    if (refusal !== null) return fail(refusal);
    const { ask } = pactProposal(state, targetId, actor.id)!;
    answerPactAt(state, actor.id, targetId, accept);
    const result = ok();
    if (result.ok && accept) result.pactAgreed = { a: targetId, b: actor.id, ask };
    return result;
  }
  const notice = command.notice === true;
  const refusal = noticeError(state, actor.id, targetId, notice);
  if (refusal !== null) return fail(refusal);
  setNotice(state, actor.id, targetId, notice);
  const result = ok();
  const { untilTurn } = pactBetween(state, actor.id, targetId)!;
  if (result.ok) result.pactNotice = { by: actor.id, to: targetId, notice, untilTurn };
  return result;
}

/**
 * Signs, refuses or takes back a bargain — one handler for three verbs, because
 * all three name a paper by id and differ only in which gate is asked and what
 * happens after it.
 *
 * A signature is the only one that moves anything, and it moves everything at
 * once: `acceptDealAt` executes both halves, opens the row for whatever is left
 * standing and drops the paper. The other two only drop the paper.
 */
function applyAnswerDeal(
  state: GameState,
  command: AcceptDealCommand | DeclineDealCommand | WithdrawDealCommand,
  verb: 'accept' | 'decline' | 'withdraw',
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot talk terms`);
  }
  const dealId = command.dealId;
  if (typeof dealId !== 'number' || !Number.isInteger(dealId)) {
    return fail(`${command.type} needs an integer dealId, got ${String(dealId)}`);
  }
  const refusal =
    verb === 'withdraw'
      ? withdrawDealError(state, actor.id, dealId)
      : answerDealError(state, actor.id, dealId, verb === 'accept');
  if (refusal !== null) return fail(refusal);
  const row = proposalById(state, dealId)!;
  if (verb !== 'accept') {
    dropProposal(state, dealId);
    return ok();
  }
  const execution = acceptDealAt(state, row);
  const result = ok();
  if (result.ok) result.dealSigned = execution;
  return result;
}

/**
 * One half of a bargain off the wire, or `null` when it is not an object.
 *
 * A command is plain JSON and may arrive from a save or a socket, so the two
 * halves are guarded here before either gate reads them; everything *inside*
 * them is `dealSideError`'s business, which is where each term's rule lives.
 * Absent is `{}` — a side that gives nothing — so a proposal naming one
 * direction only is the ordinary shape rather than a special case.
 */
function readTerms(value: unknown): DealTerms | null {
  if (value === undefined) return {};
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const terms = value as Record<string, unknown>;
  // The two lists are checked for *shape* here and for contents in
  // `dealSideError`, and the split is the one that matters: a refusal must
  // still be a refusal, and a `for…of` over a number would throw rather than
  // return, which is the one thing hard rule 1 cannot survive.
  for (const key of ['luxuries', 'strategics', 'cities']) {
    if (terms[key] !== undefined && !Array.isArray(terms[key])) return null;
  }
  return value as DealTerms;
}

/**
 * Puts a standing peace offer on the table, or takes one back — and closes the
 * war when the offer it just wrote is the **second signature** on it.
 *
 * One handler for two verbs, because they are one write with a sign
 * (`setPeaceOffer` in `wars.ts`) and the only difference between them is which
 * gate is asked.
 *
 * The close is asked **after** the write and off the register rather than off
 * the command (§12's ruling): what ends a war is that both flags stand on one
 * paper, which is a question about the row (`peaceIsSigned`) and not about who
 * spoke. A withdrawal can never make it true, so the reading costs nothing on
 * that arm and is not special-cased away.
 */
function applyPeaceOffer(
  state: GameState,
  command: ProposePeaceCommand | WithdrawPeaceCommand,
  standing: boolean,
): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot talk terms`);
  }
  const targetId = command.targetId;
  if (typeof targetId !== 'number' || !Number.isInteger(targetId)) {
    return fail(`${command.type} needs an integer targetId, got ${String(targetId)}`);
  }
  // The paper, when there is one. `undefined` means "sign what is on the
  // table", which is the P1 command and still the common one; a command naming
  // one direction only is the ordinary shape (`readTerms`).
  let offered: { give: DealTerms; take: DealTerms } | undefined;
  if (standing && command.type === 'proposePeace') {
    if (command.give !== undefined || command.take !== undefined) {
      const give = readTerms(command.give);
      const take = readTerms(command.take);
      if (give === null || take === null) return fail('A bargain needs two sides, each an object');
      offered = { give, take };
    }
  }
  const refusal = standing
    ? proposePeaceError(state, actor.id, targetId, offered)
    : withdrawPeaceError(state, actor.id, targetId);
  if (refusal !== null) return fail(refusal);

  setPeaceOfferAt(state, actor.id, targetId, standing, offered);
  const war = warBetween(state, actor.id, targetId);
  if (war === undefined || !peaceIsSigned(war)) return ok();
  const outcome = settlePeacePair(state, war);
  const result = ok();
  if (result.ok) result.peaces = [outcome];
  return result;
}

/**
 * Sends the other empire's envoy home. `declinePeaceError` is the whole rule.
 *
 * It reports nothing: what changed is that a paper is off the table, and the
 * screen that asked for this reads the war row it is drawing anyway. A
 * `CommandResult` field would be a second copy of a fact the state carries.
 */
function applyDeclinePeace(state: GameState, command: DeclinePeaceCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot talk terms`);
  }
  const targetId = command.targetId;
  if (typeof targetId !== 'number' || !Number.isInteger(targetId)) {
    return fail(`declinePeace needs an integer targetId, got ${String(targetId)}`);
  }
  const refusal = declinePeaceError(state, actor.id, targetId);
  if (refusal !== null) return fail(refusal);
  declinePeaceAt(state, actor.id, targetId);
  return ok();
}

/** Takes a puppet into the empire. `annexCityError` is the whole rule. */
function applyAnnexCity(state: GameState, command: AnnexCityCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot annex`);
  }
  const refusal = annexCityError(state, actor.id, command.cityId);
  if (refusal !== null) return fail(refusal);
  annexCityAt(state, cityById(state, command.cityId)!);
  return ok();
}

/**
 * Pulls a town down. `razeCityError` is the whole rule.
 *
 * The caravans whose route had an end here come home on `routesEnded`, for
 * `applyDeclareWar`'s reason exactly; the town itself is reported on `razed`,
 * because by the time this returns there is nothing on the board to ask.
 */
function applyRazeCity(state: GameState, command: RazeCityCommand): CommandResult {
  const actor = resolveActor(state, command.playerId);
  if (typeof actor === 'string') return fail(actor);
  if (hasEndedTurn(state, actor.id)) {
    return fail(`Player ${actor.id} has ended turn ${state.turn} and cannot raze`);
  }
  const refusal = razeCityError(state, actor.id, command.cityId);
  if (refusal !== null) return fail(refusal);
  const outcome = razeCityAt(state, cityById(state, command.cityId)!);
  const result = ok(undefined, undefined, undefined, undefined, undefined, outcome.routesEnded);
  if (result.ok) result.razed = outcome.report;
  return result;
}

/**
 * Why this seat cannot let that piece go, or `null` when it can.
 *
 * **The** gate: `applyDisbandUnit` refuses with this sentence and the unit
 * sheet greys its Disband row with it, so an offered button is a command the
 * reducer takes — `chopError`'s bargain, and every other blocker's in this
 * codebase.
 *
 * It answers the seat's questions as well as the piece's, unlike `sleepError`,
 * because there is no *verb* rule left once those are asked: a unit may be let
 * go spent, fortified, asleep, wounded or fresh. Four clauses in precedence:
 *
 *   · a real seat, still acting — the two every handler asks first;
 *   · **the wild never disbands.** It has no treasury to save and no screen to
 *     say so on, which is `seatPays`' own reading of the same seat one module
 *     over. A barbarian army thins because somebody killed it;
 *   · the piece exists and is yours;
 *   · **it is not carrying a route.** `Unit.trade` is the route (there is no
 *     route register), so dissolving a routed caravan would silently take a
 *     partner's yields off two cities. Ending the route is its own verb and
 *     lives on its own screen, which is what the sentence says.
 */
export function disbandError(
  state: GameState,
  playerId: number,
  unitId: number,
): string | null {
  const actor = resolveActor(state, playerId);
  if (typeof actor === 'string') return actor;
  if (actor.barbarian === true) return 'The wild does not disband its own';
  if (hasEndedTurn(state, actor.id)) {
    return `Player ${actor.id} has ended turn ${state.turn} and cannot give orders`;
  }

  const unit = unitById(state, unitId);
  if (!unit) return `No unit with id ${String(unitId)}`;
  if (unit.ownerId !== actor.id) {
    return `Unit ${unit.id} does not belong to player ${actor.id}`;
  }
  if (unit.trade !== undefined) return 'End its route from the Trade screen first';
  return null;
}

/**
 * Lets a unit go. See `DisbandUnitCommand`.
 *
 * Fully validated by `disbandError` before the single mutation, and the
 * mutation is `removeUnit` (`state.ts`) rather than a splice of `state.units`:
 * a piece leaves the board in exactly one place, and that place is also what
 * recomputes the owner's sight now that the piece is not standing there any
 * more.
 *
 * It reports through `CommandResult.disbanded`, the field the creditors' sweep
 * already fills, with the same `DisbandReport` — one shape for "this piece left
 * the payroll" whichever end of the treasury it left from. Nothing about upkeep
 * is written anywhere: next turn's bill is a fold of what is on the board
 * (`explainEmpireGold`), so a piece that is gone simply stops appearing in it.
 */
function applyDisbandUnit(state: GameState, command: DisbandUnitCommand): CommandResult {
  const problem = disbandError(state, command.playerId, command.unitId);
  if (problem !== null) return fail(problem);

  // Not null: `disbandError` has just found it. Read *before* the removal —
  // by the time this returns there is nothing left to ask what it cost.
  const unit = unitById(state, command.unitId)!;
  const report: DisbandReport = {
    unitId: unit.id,
    ownerId: unit.ownerId,
    type: unit.type,
    upkeep: unitUpkeepOf(unit),
  };
  // **The disband moment** (Dominion batch D7: The Legions' Labour, and
  // Expansionist's Veteran Colonies after it). Its facts are read before the
  // unit goes: the town of this empire the unit stood in, and what the unit
  // costs this empire to build now. A unit raised for free carries no cost,
  // so a rider scaled by it pays nothing (The Legions' Labour); a unit a levy
  // raised was not free. Veteran Colonies' citizen does not read the cost, so
  // a free unit that retires in a town still gives one.
  const at = { col: unit.col, row: unit.row };
  const town = cityAt(state, unit.col, unit.row);
  const facts: WindfallOccasionFacts = { actor: unit.type, ranks: ranksHeld(unit) };
  if (town !== undefined && town.ownerId === unit.ownerId) facts.townId = town.id;
  if (unit.freeUpkeep !== true) facts.unitCost = unitProductionCost(state, unit.ownerId, unit.type);
  removeUnit(state, unit.id);
  const owner = playerById(state, report.ownerId);
  if (owner) payOccasionRiders(state, owner, 'disband', at, facts);

  const result = ok();
  // Set beside the helper rather than passed through it, `purged`'s reason:
  // eight positional `undefined`s at one call site is a worse price than a line.
  if (result.ok) result.disbanded = [report];
  return result;
}

/**
 * The unit a command is an order **to**, when it is an order to one.
 *
 * The whole of "an order is a waking" (see `Unit.sleeping` and
 * `SleepUnitCommand`). Written here, once, rather than as a `wakeUnit` line in
 * each of the eight handlers that names a unit, for `createUnit`'s reason
 * exactly: there is one place a command reaches a piece, so there is one place
 * that can forget — and the failure mode of the forgotten version is a worker
 * that walks across the map still marked asleep, which nothing would complain
 * about until End Turn quietly stopped mentioning it.
 *
 * The two `undefined` arms are the interesting ones. **`sleepUnit`** names a
 * unit and is emphatically not a waking; it is the one command excused, and
 * that is the entire reason this is a reader rather than "does the command have
 * a `unitId`". **`spawnUnit`** names a *type*, not a piece — the unit it is
 * about does not exist yet.
 *
 * Aliased-discriminant idiom, like the reducer's own switch below, so the day a
 * command is added this stops compiling until somebody has decided whether it
 * wakes a sleeper.
 */
function orderedUnitId(command: Command): number | undefined {
  const kind = command.type;
  switch (kind) {
    case 'moveUnit':
    case 'cancelOrder':
    case 'attack':
    case 'fortify':
    case 'buildImprovement':
    case 'chopFeature':
    // A worker told to take a farm up is a piece given an order, exactly as one
    // told to lay it down is — the act spends its whole turn either way.
    case 'repairImprovement':
    case 'removeImprovement':
    case 'pillage':
    // Commands wake the prophet even when they spend it.
    case 'plantHolySite':
    case 'gainBelief':
    // An apostle told to lay on hands or to leave a relic is a piece given an
    // order, and both spend a charge of it.
    case 'healAdjacent':
    case 'placeRelic':
    // A preacher sent to open a mission is a piece given an order too.
    case 'openMission':
    // An inquisitor told to purge is a piece given an order, like every other.
    case 'purge':
    // A great person told to act or to plant is a piece given an order, so it
    // wakes like anybody else — even though both verbs spend it.
    case 'greatPersonAct':
    case 'greatPersonWork':
    // A caravan told to set out or to stop is a piece given an order, so it
    // wakes like anybody else.
    case 'startRoute':
    case 'cancelRoute':
    // Telling a piece to range ahead — or calling it back — is an order to it,
    // so it wakes like anybody else. It is deliberately *not* in the excused
    // arm below: only the auto-explore *clearing* in `applyCommand` excuses
    // this verb, because a command must not erase its own work.
    case 'setAutoExplore':
    // Letting a piece go is an order to it, and the last one it will ever be
    // given. It names the unit like its neighbours here rather than joining the
    // excused arm below: `applyCommand` already looks the piece up and finds
    // nothing (`removeUnit` ran), which is the settler-that-founded case
    // exactly — the order spent the piece.
    case 'disbandUnit':
      return command.unitId;
    case 'foundCity':
      return command.settlerUnitId;
    case 'sleepUnit':
    case 'spawnUnit':
    case 'endTurn':
    case 'setCityProduction':
    case 'setLockedTiles':
    // Pointing a town's people at a yield names a *city*, exactly as pinning one
    // of them to a hex does. There is no piece on the board to wake.
    case 'setCitizenFocus':
    // Sending a guildsman back to the fields names a *city* and a trade. There
    // is no piece on the board to wake — a specialist is a citizen, and this
    // game has never drawn one.
    case 'dismissSpecialist':
    // A levy names a town and what its citizen buys. The piece it may raise
    // does not exist yet, so there is nothing to wake.
    case 'levyCitizen':
    case 'chooseResearch':
    // Research is about the empire's schedule, not about a piece: neither
    // aiming the beakers nor dropping a node off the plan is an order to
    // anything standing on the board.
    case 'dequeueResearch':
    // Buying the rest of a technology (The Longitude Prize) is the same.
    case 'buyResearch':
    case 'purchaseTile':
    case 'chooseDiscovery':
    // The Statecraft verbs name no piece at all: they are about the
    // empire's law, and a card is not an order to a warrior. Rerolling a hand
    // is the same kind of act one currency over.
    case 'chooseOrder':
    // Staking a wager names a card on the world's table, not a piece.
    case 'chooseTechnologyOffer':
    case 'buyGreatWorkPoints':
    case 'chooseGreatWorkBoon':
    case 'beginProjection':
    case 'chooseWager':
    // Closing the book on the census names a page. There is nothing standing on
    // the board to wake, and reading is not an order.
    case 'dismissCensus':
    case 'reform':
    case 'rerollOffer':
    case 'slotOrder':
    case 'unslotOrder':
    case 'adoptGovernment':
    case 'chooseDoctrine':
    // Passing on a Doctrine offer is about the empire's law, exactly as a
    // pick is: nothing on the board wakes.
    case 'skipDoctrineOffer':
    case 'passOrderHand':
    // Buying a piece names a *type*, and taking a god names an offer; neither is
    // an order to anything standing on the board.
    case 'purchaseItem':
    // Pouring a bank into a basket names a city. There is nothing standing on
    // the board to wake.
    case 'contribute':
    // **A rite names a town** since it became a city verb (2026-09-06). There is
    // no piece to wake, which is the whole of what the ruling changed.
    case 'performRite':
    // The great rite names a rite and no piece (2026-11-26): it needs no prophet.
    case 'greatRite':
    case 'chooseBelief':
    // Naming a faith is prose about the empire, not an order to a piece.
    case 'renameReligion':
    // Calling a name answers an offer; the piece it mints does not exist yet.
    case 'chooseGreatPerson':
    // Buying the recruitment names a bank. There is no piece to wake — the
    // offer it opens does not name anybody yet.
    case 'purchaseGreatPersonOffer':
    // The six diplomacy verbs name an *empire* or a *town*, never a piece: a
    // declaration is not an order to a warrior, and neither is a peace offer,
    // the refusal of one, an annexation or a razing. Nothing on the board wakes.
    case 'declareWar':
    case 'proposePeace':
    case 'withdrawPeace':
    case 'declinePeace':
    case 'annexCity':
    case 'razeCity':
    // **Hiring a route names no piece either** — the caravan does not exist
    // until the handler mints it, and a piece born this turn is awake by
    // construction. It is the one trade verb that is not an order to a wagon.
    case 'buyRoute':
    // And neither is a bargain: the four deal verbs name an *empire* or a
    // paper, and a treaty is not an order to a warrior.
    case 'proposeDeal':
    case 'acceptDeal':
    case 'declineDeal':
    case 'withdrawDeal':
    case 'proposePact':
    case 'answerPact':
    case 'noticePact':
      return undefined;
    default: {
      const unhandled: never = kind;
      void unhandled;
      return undefined;
    }
  }
}

// --- the two clocks ---------------------------------------------------------

/**
 * Which of the slate's two clocks a command kind moves (batch M2, `slate.ts`).
 *
 *   · **`economy`** — the command could change what the empire-wide walks read:
 *     the holdings, the meters, the percentages they produce. Both clocks move.
 *   · **`movement`** — the command touches only pieces' positions and orders.
 *     The revision moves; the economy clock stands still, and the empire's
 *     happiness walk taken before it is still the answer after it.
 */
type CommandClock = 'economy' | 'movement' | 'receipt';

/**
 * **The register of record: every command kind, on one clock or the other.**
 *
 * A `Record<CommandType, …>` rather than two lists, so a kind in neither fails
 * the *typecheck* the day it is added — the same bargain `runCommand`'s
 * exhaustive switch makes one screen down. `test/sim/readings.test.ts` reads
 * this table out of the source beside the switch's own cases, so a kind that
 * dispatches and is not registered fails there too.
 *
 * Movement commands report economic changes where they happen. A receipt only
 * records that a player read a report. Both advance the general revision.
 * Other commands expire economic readings by default.
 *
 * What makes the five safe is that each write they make which a tenant of the
 * economy clock can see announces itself where it happens. Those tenants include a
 * town's whole list (`readings.ts`), which can see a garrison and a hull in the
 * harbour mouth. `stepIsSeen` (`movement.ts`) decides this for a step,
 * `recomputeMarchSight` for what the step reveals, `advanceAlongPath` for a road,
 * and `applyFortify` for a trench.
 *
 * `moveUnit` is the one row whose honest answer is not a property of its kind:
 * see `economyMoved`.
 */
export const COMMAND_CLOCKS: Record<CommandType, CommandClock> = {
  endTurn: 'economy',
  moveUnit: 'movement',
  cancelOrder: 'movement',
  spawnUnit: 'economy',
  foundCity: 'economy',
  setCityProduction: 'economy',
  setLockedTiles: 'economy',
  setCitizenFocus: 'economy',
  dismissSpecialist: 'economy',
  levyCitizen: 'economy',
  chooseResearch: 'economy',
  dequeueResearch: 'economy',
  buyResearch: 'economy',
  attack: 'economy',
  fortify: 'movement',
  sleepUnit: 'movement',
  setAutoExplore: 'movement',
  buildImprovement: 'economy',
  chopFeature: 'economy',
  repairImprovement: 'economy',
  removeImprovement: 'economy',
  pillage: 'economy',
  purchaseTile: 'economy',
  chooseDiscovery: 'economy',
  chooseOrder: 'economy',
  chooseWager: 'economy',
  chooseTechnologyOffer: 'economy',
  buyGreatWorkPoints: 'economy',
  chooseGreatWorkBoon: 'economy',
  beginProjection: 'economy',
  dismissCensus: 'receipt',
  reform: 'economy',
  rerollOffer: 'economy',
  slotOrder: 'economy',
  unslotOrder: 'economy',
  adoptGovernment: 'economy',
  chooseDoctrine: 'economy',
  skipDoctrineOffer: 'economy',
  passOrderHand: 'economy',
  purchaseItem: 'economy',
  contribute: 'economy',
  chooseBelief: 'economy',
  performRite: 'economy',
  plantHolySite: 'economy',
  gainBelief: 'economy',
  purge: 'economy',
  greatRite: 'economy',
  healAdjacent: 'economy',
  placeRelic: 'economy',
  openMission: 'economy',
  renameReligion: 'economy',
  chooseGreatPerson: 'economy',
  purchaseGreatPersonOffer: 'economy',
  greatPersonAct: 'economy',
  greatPersonWork: 'economy',
  startRoute: 'economy',
  buyRoute: 'economy',
  cancelRoute: 'economy',
  disbandUnit: 'economy',
  declareWar: 'economy',
  proposePeace: 'economy',
  withdrawPeace: 'economy',
  declinePeace: 'economy',
  annexCity: 'economy',
  razeCity: 'economy',
  proposeDeal: 'economy',
  acceptDeal: 'economy',
  declineDeal: 'economy',
  withdrawDeal: 'economy',
  proposePact: 'economy',
  answerPact: 'economy',
  noticePact: 'economy',
};

/**
 * **Did this command move the economy, or only the pieces?** Asked of the
 * *result*, after the handler, so the one kind whose answer is not a property of
 * its kind is answered exactly rather than by category.
 *
 * That kind is `moveUnit`. A march ends in `arriveOnTile` (`arrival.ts`) on
 * every step, and arriving is how a ruin is claimed, a camp burnt out, a
 * civilian taken and a laden caravan plundered — each of which pays somebody,
 * and every one of which the march reports in `CommandResult.arrivals`. A plain
 * step over ordinary ground reports nothing, and there are hundreds of those for
 * every one of the others.
 *
 * So the rule is the report: **a movement command whose result says anything at
 * all beyond "it worked" is an economy command.** Every key on the shape is a
 * difference the board can no longer be asked about — a bead earned, a triumph
 * awarded, a camp's bounty banked — which is the same reason `CommandResult`
 * carries them in the first place, and reading the whole shape rather than
 * `arrivals` alone means a field added later needs no second thought here.
 *
 * The one key that does not count is `reroutes`. It tells the interface which cells
 * a march walked when it went round a blocked hex, and pays nobody. The steps of
 * that walk answer for themselves through `stepIsSeen`. About one bot march in five
 * reports one.
 *
 * The two writes the report cannot carry used to raise a flag this function
 * read (`noteEconomyWrite`, batch M2): the legacy revoked when a soldier walks
 * into a rival's capital, and the road worn under a laden caravan. Since batch
 * M3 they do the plainer thing and **move the clock where they happen** —
 * `revokeLegacies` announces its own write, and a road is not a field any
 * economy tenant folds — so the flag is gone and this is the report's rule
 * alone. Announcing early is the same coverage as announcing late and strictly
 * better: the readings taken *after* the write in the same command see it too.
 *
 * **And the five movement rows are a floor rather than a promise** (batch M3).
 * A step that a reading can see announces itself where the piece moves
 * (`stepIsSeen`, `movement.ts`, batch P1), and so does a fortification that its
 * owner's law can read. A plain step, a sleep, an auto-explore and a cancellation
 * move nothing a reading folds, and those are what the narrow door is for.
 */
function economyMoved(command: Command, result: CommandResult): boolean {
  if (COMMAND_CLOCKS[command.type] === 'economy') return true;
  return Object.keys(result).some((key) => key !== 'ok' && key !== 'reroutes');
}

/**
 * Applies one command. The only function in the simulation that mutates state.
 * See the module docblock for the success/failure contract.
 *
 * Two steps rather than one, and the second is a single rule: an accepted order
 * wakes the piece it was given to (`orderedUnitId`). It runs **after** the
 * handler and **only on success**, which is what keeps the byte-identical
 * promise — a refused order does not wake anybody, because a refused order was
 * never given.
 */
export function applyCommand(state: GameState, command: Command): CommandResult {
  // **The world is no longer suspended while it moves** (batch M3, `slate.ts`).
  // M1 wrapped this whole function in a write *window*, because the revision at
  // the foot is raised after the handler and everything before it was therefore
  // a world halfway moved — so the slate remembered nothing inside a command.
  // M3 moves the announcement to the mutation instead: every write that changes
  // what a tenant folds calls `bumpEconomy` on the line it happens, and the
  // register (`test/sim/slateRegister.test.ts`) is what holds that true. The
  // wrapper went with the window, and this is the handler again.
  // **The bead diff, taken once, here** (design ledger Entry VI). `Player.beads`
  // is append-only and turn-stamped, so a mark taken before the handler and a
  // slice taken after it is exactly what this command earned, at whatever depth
  // it earned it — a city founded eight deep in `foundCityAt`, a wonder claimed
  // inside `realiseItem`, a faith founded by a prophet. Taken in *this* function
  // rather than in each handler because that is the one place every command
  // passes through, and a handler that forgot would be a bead nobody was told
  // about. `endTurn` sets the field itself first, with the boon lines the phase
  // produced; the merge below leaves those alone.
  const milestoneRevision = state.wagerBook?.setup.mode === 'calibrated' ? standingYieldRevision(state) : undefined;
  const marks = beadMarks(state);
  const workMark = state.greatWorkEvents?.length ?? 0;
  // **Was the finish line open before this command?** The same before-and-after
  // the bead marks take, one scalar over, and taken here for that field's reason
  // exactly — the closing technology can land in a resolution's research phase
  // or mid-command through a windfall, and `opusOpen` is derived, so a diff is
  // the only honest way to say "this is the moment". See `CommandResult
  // .opusOpened`.
  const opusWasOpen = opusOpen(state);
  const result = runCommand(state, command);
  if (!result.ok) return result;
  // Any bar a card filled and its trigger did not check (`freshPayouts.ts`).
  // Before the diffs below, so what it completes is reported with the command.
  settleFreshPayouts(state);
  // The chairs a card opens for each alliance or wonder (The Heqin).
  settleCountedChairs(state);
  const workEvents = greatWorkEventsSince(state, workMark);
  if (workEvents.length > 0) {
    result.greatWorkEvents = workEvents;
    if (workEvents.some(event => event.kind !== 'stageComplete')) recomputeAllVisibility(state);
  }
  const workOpened = !opusWasOpen && opusOpen(state);
  if (workOpened) { result.opusOpened = true; result.beadAgeOpened = 5; }
  const already = new Set((result.beads ?? []).map((award) => `${award.playerId}:${award.id}`));
  for (const award of beadsSince(state, marks)) {
    if (already.has(`${award.playerId}:${award.id}`)) continue;
    (result.beads ??= []).push(award);
  }
  const ordered = orderedUnitId(command);
  if (ordered !== undefined) {
    const unit = unitById(state, ordered);
    // Absent when the order spent the piece — a settler that founded a city.
    if (unit) {
      wakeUnit(unit);
      // An order is a waking, and a change of plan too: any accepted order
      // naming an auto-exploring unit calls it back to the colours, here in
      // the one seam rather than as a line in each handler — `sleeping`'s
      // argument exactly. The one excused verb is the flag's own: a
      // `setAutoExplore` that erased what it just wrote would be a switch
      // that cannot be turned on.
      if (command.type !== 'setAutoExplore') delete unit.autoExplore;
      // A preacher's errand (`Unit.missionTo`) ends the same way.
      if (command.type !== 'openMission') delete unit.missionTo;
      // A dug-in unit's state (`Unit.dugIn`) ends the same way: any other
      // accepted order that names the unit clears it, so an awake unit given
      // an order stops asking and one waiting to heal stops waiting. The one
      // excused verb is `fortify`, which writes the key itself, for
      // `setAutoExplore`'s reason: a command must not erase its own work.
      if (command.type !== 'fortify') delete unit.dugIn;
    }
  }
  // **The world moved** (batch E2). Last, after every mutation this command
  // made and before the result leaves, so that anything reading the board after
  // this call reads a counter that has already changed — and *only* on the
  // accepted path, because a rejected command leaves the state byte-identical
  // and a counter that moved would be a byte that moved with it. Every derived
  // reading in the game is remembered under this integer; see
  // `GameState.revision` and `bumpRevision`.
  //
  // **How much of it moved** is the second half of the sentence (batch M2):
  // `bumpRevision` moves the economy clock beside the revision, and the narrow
  // door says only the pieces did. This is the one caller allowed to take it,
  // because this is the one place that holds both the command and its result —
  // see `economyMoved` and `COMMAND_CLOCKS`.
  if (economyMoved(command, result)) {
    // A focus order changes only the assignment and growth instructions.
    // If it gains another write, use the default revision until that write is classified.
    bumpRevision(state, command.type === 'setCitizenFocus' ? 'citizenFocus' : undefined);
  } else bumpPiecesOnly(state);
  // Ordinary movement cannot change a wager reading. Movement that changes
  // income or claims a reward already expires the standing yield readings.
  if (milestoneRevision !== undefined && milestoneRevision !== standingYieldRevision(state)) {
    const awards: BeadAward[] = [];
    collectMilestoneAwards(state, awards);
    if (awards.length) (result.beads ??= []).push(...awards);
  }
  // A mid-turn draft or research reward can open Age V before the next resolution.
  // Close the old wager after its final payment, before any later command can add income.
  if (state.wagerBook && (state.winnerId !== null || workOpened)) closeMilestoneAge(state);
  return result;
}

/** The switch itself. See `applyCommand`, which is what callers use. */
function runCommand(state: GameState, command: Command): CommandResult {
  const type = readCommandType(command);
  if (type === undefined) return fail('Command is not an object with a string "type"');

  // Switching on an aliased discriminant still narrows `command` inside each
  // case, and — unlike switching on `command.type` — it leaves `kind` (not
  // `command`) as the `never` the exhaustiveness check needs in `default`.
  const kind = command.type;
  switch (kind) {
    case 'endTurn':
      return applyEndTurn(state, command);
    case 'moveUnit':
      return applyMoveUnit(state, command);
    case 'cancelOrder':
      return applyCancelOrder(state, command);
    case 'spawnUnit':
      return applySpawnUnit(state, command);
    case 'foundCity':
      return applyFoundCity(state, command);
    case 'setCityProduction':
      return applySetCityProduction(state, command);
    case 'setLockedTiles':
      return applySetLockedTiles(state, command);
    case 'setCitizenFocus':
      return applySetCitizenFocus(state, command);
    case 'dismissSpecialist':
      return applyDismissSpecialist(state, command);
    case 'levyCitizen':
      return applyLevyCitizen(state, command);
    case 'chooseResearch':
      return applyChooseResearch(state, command);
    case 'dequeueResearch':
      return applyDequeueResearch(state, command);
    case 'buyResearch':
      return applyBuyResearch(state, command);
    case 'attack':
      return applyAttack(state, command);
    case 'fortify':
      return applyFortify(state, command);
    case 'sleepUnit':
      return applySleepUnit(state, command);
    case 'setAutoExplore':
      return applySetAutoExplore(state, command);
    case 'buildImprovement':
      return applyBuildImprovement(state, command);
    case 'chopFeature':
      return applyChopFeature(state, command);
    case 'repairImprovement':
    case 'removeImprovement':
      return applyWorkerMaintenance(state, command);
    case 'pillage':
      return applyPillage(state, command);
    case 'purchaseTile':
      return applyPurchaseTile(state, command);
    case 'chooseDiscovery':
      return applyChooseDiscovery(state, command);
    case 'chooseOrder':
      return applyChooseOrder(state, command);
    case 'chooseTechnologyOffer':
    case 'buyGreatWorkPoints':
    case 'chooseGreatWorkBoon':
    case 'beginProjection':
      return applyGreatWorkCommand(state, command);
    case 'chooseWager':
      return applyChooseWager(state, command);
    case 'dismissCensus':
      return applyDismissCensus(state, command);
    case 'reform':
      return applyReform(state, command);
    case 'rerollOffer':
      return applyRerollOffer(state, command);
    case 'slotOrder':
      return applySlotOrder(state, command);
    case 'unslotOrder':
      return applyUnslotOrder(state, command);
    case 'adoptGovernment':
      return applyAdoptGovernment(state, command);
    case 'chooseDoctrine':
      return applyChooseDoctrine(state, command);
    case 'skipDoctrineOffer':
      return applySkipDoctrineOffer(state, command);
    case 'passOrderHand':
      return applyPassOrderHand(state, command);
    case 'purchaseItem':
      return applyPurchaseItem(state, command);
    case 'contribute':
      return applyContribute(state, command);
    case 'chooseBelief':
      return applyChooseBelief(state, command);
    case 'performRite':
      return applyPerformRite(state, command);
    case 'plantHolySite':
      return applyPlantHolySite(state, command);
    case 'gainBelief':
      return applyGainBelief(state, command);
    case 'purge':
      return applyPurge(state, command);
    case 'greatRite':
      return applyGreatRite(state, command);
    case 'healAdjacent':
      return applyHealAdjacent(state, command);
    case 'placeRelic':
      return applyPlaceRelic(state, command);
    case 'openMission':
      return applyOpenMission(state, command);
    case 'renameReligion':
      return applyRenameReligion(state, command);
    case 'chooseGreatPerson':
      return applyChooseGreatPerson(state, command);
    case 'purchaseGreatPersonOffer':
      return applyPurchaseGreatPersonOffer(state, command);
    case 'greatPersonAct':
      return applyGreatPersonAct(state, command);
    case 'greatPersonWork':
      return applyGreatPersonWork(state, command);
    case 'startRoute':
      return applyStartRoute(state, command);
    case 'buyRoute':
      return applyBuyRoute(state, command);
    case 'cancelRoute':
      return applyCancelRoute(state, command);
    case 'disbandUnit':
      return applyDisbandUnit(state, command);
    case 'declareWar':
      return applyDeclareWar(state, command);
    case 'proposePeace':
      return applyPeaceOffer(state, command, true);
    case 'withdrawPeace':
      return applyPeaceOffer(state, command, false);
    case 'declinePeace':
      return applyDeclinePeace(state, command);
    case 'annexCity':
      return applyAnnexCity(state, command);
    case 'razeCity':
      return applyRazeCity(state, command);
    case 'proposePact':
    case 'answerPact':
    case 'noticePact':
      return applyPact(state, command);
    case 'proposeDeal':
      return applyProposeDeal(state, command);
    case 'acceptDeal':
      return applyAnswerDeal(state, command, 'accept');
    case 'declineDeal':
      return applyAnswerDeal(state, command, 'decline');
    case 'withdrawDeal':
      return applyAnswerDeal(state, command, 'withdraw');
    default:
      return unhandledCommand(kind, type);
  }
}

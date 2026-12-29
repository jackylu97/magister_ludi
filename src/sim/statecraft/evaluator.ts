import { envoyEffects, envoysIn, independentAt, patronages } from '../independents';
import { missionIsOpen, missionsOf } from '../missions';
import { alliancesHeld, areAllies, pactsOf, partnerOf } from '../pacts';
import { isIndependentId, independentDef } from '../independentData';
import { addGreatWorkPoints } from '../greatWorkLedger';
import { greatWorkOpen } from '../greatWorkGate';
import { type ProjectId, isProjectId, projectDef } from '../projectData';
import { isWorkBoonId, WORK_BOONS } from '../greatWorkData';
import { wagerIncome } from '../wagerMilestoneData';
/**
 * **The evaluator** — the one switch on `CardEffect.kind`, and every reader
 * that filters its walk.
 *
 * `liveEffects` is the walk: the eleven sources a seat's law comes out of, folded
 * once and remembered on the board's two clocks (`liveReading`). Every reader below
 * filters it and returns a **labelled list**; every consumer folds that list
 * into a breakdown it already had — rule 5 read at the scale of a card. Nothing
 * outside this file switches on `effect.kind`, which is the claim CLAUDE.md
 * makes about `statecraft.ts` and now makes about this file.
 *
 * Split out of `statecraft.ts` in batch E3b (`docs/flags.md` item pp,
 * `docs/audit/evaluations.md` §4b step 9: *files by layer, not by topic*). The
 * words moved to `describers.ts`, the ladder and its offers to `draft.ts`, and
 * `../statecraft.ts` is now an index that re-exports all three — so every
 * `from '../statecraft'` in the tree still resolves and not one line of the
 * evaluation moved. The parity fixtures are the gate.
 */

import { improvementFields, tileHasFreshWater } from '../improvementFields';
import { atWar } from '../wars';
import {
  bestOfClassFor,
  capitalCityOf,
  cityAt,
  cityResources,
  markHexesBeside,
  markTownLand,
  claimUnownedBeside,
  cityTile,
  controlledResources,
  settleCardTaken,
  countedLuxuries,
  countedLuxuryCopies,
  isCoastalCity,
  nearestOwnedCity,
  ownedTiles,
  openedResource,
  tileContextAt,
  queueItemCost,
  realiseItem,
  refreshCityDerived,
  resourceCopies,
  settleGrowthWindfall,
  settlePopulationWindfall,
  settleProductionWindfall,
  settleRanksEarned,
  spawnTileFor,
  tileOwnerCityId,
  tileOwnerPlayerId,
} from '../cities';
// `explainBuildingYield` is the one reading of a building's row, and a
// building's package starts from it (batch R2b, `explainBuildingPackage`).
import { explainBuildingYield, explainCity, foldCity, queueCategory } from '../yields/town';
import { foldEmpireOutput, foldEmpireRates } from '../yields/empire';
// War Feeds Itself reads the harvest here. The tile yield calculation also reads card effects.
import { cityContext, foldTile, yieldContextFor } from '../yields/hex';
import { signedPlain as signed } from '../yieldFormat';
import {
  ANY_EMPIRE_BUILDING,
  type BuildingCategory,
  type BuildingId,
  type ProductionCategory,
  buildingCategories,
  buildingDef,
  buildingRowSupplies,
  grantsABead,
  isBuildingId,
  isBuildingOfCategory,
  isEmpireBuilding,
  isFortification,
  isPublicWork,
  isWonder,
} from '../buildingData';
import {
  type Family,
  FAMILIES,
  type GreatPersonId,
  greatPersonDef,
  isGreatPersonId,
} from '../greatPeopleData';
import {
  type ImprovementId,
  improvementCountsAs,
  improvementDef,
  isGreatPersonWork,
  isTendedWork,
  isUniqueImprovement,
  workForFamily,
} from '../improvementData';

import { HEX_DIRECTIONS } from '../hex';
import {
  type Tile,
  getTile,
  getTileAt,
  improvementAge,
  mapRange,
  neighborTiles,
  offsetToAxial,
  tileHex,
  tileIndex,
  wrappedDistance,
} from '../map';
import { authorityOf, happinessOf } from '../meters';
import { type ModifierStage, applyStages, foldStageSums } from '../yields/stages';
import {
  beliefPoolOf,
  type BeliefId,
  RELIGION,
  type ReligionBeliefPool,
  beliefDef,
  consecrationDef,
  isBeliefId,
  isConsecrationId,
  isRiteId,
  riteDef,
} from '../religionData';
// **A function-level edge back to `religion.ts`**, the documented kind (see this
// module's own docblock and `test/mapgen/moduleCycles.test.ts`): `cityRite` is
// the one reading of "what is this town keeping", it is called from inside
// `cityScopeAdmits` and nowhere at load time, and the alternative — a second
// walk of `City.timed` here — would be two answers to one question, which is
// exactly what the one-evaluator rule exists to prevent.
import { type ChargeVerbName, cityRite, explainPressure } from '../religion';
// The same edge, one system over: `settleRenownWindfall` is the one place renown
// is added, called from inside `payWindfallGrants` and never at load time.
import { explainRenown, renownPerTurn, settleRenownWindfall } from '../renown';
// Scientific batch S8: a rider's great person is dealt by the routine a
// commission's uses. A function-level edge, as `renown.ts`' is.
import { grantGreatPersonOffer, grantOrQueueGreatPersonOffer } from '../greatPeople';
import {
  type CityYieldKey,
  type ResourceId,
  type ResourceKind,
  RESOURCE_IDS,
  resourceDef,
  resourceIsVisibleTo,
  resourceYield,
} from '../resourceData';
import { type Rng, nextFloat } from '../rng';
import { economyStamp, slateMemo, slateShadow } from '../slate';
import { logCardNews, logCardPayout } from '../cardPayouts';
// Commerce batch T5, feature D: the deal register is a leaf
// (`deals.ts`), so its two readings come straight from it with no cycle.
import { activeDealCount, dealPartnerSeats, lentCopyCount } from '../deals';
// A leaf, exactly as `roads.ts` beside it is, and it became one so this line
// could exist: `routeEndsHere` asks how many trade routes meet a town,
// `routeYields.ts` imports this file for the lines a card puts on a caravan,
// and a question two hubs ask lives below both of them (`routes.ts`).
import {
  type RouteMode,
  cityHoldsPost,
  connectedCityIds,
  cityPostPays,
  countRoutesAt,
  foreignPostCities,
  routeCities,
  routeIsInternational,
  routeIsLive,
  routeWalk,
} from '../routes';
import {
  type City,
  type GameState,
  type Player,
  type PurchaseCurrency,
  type QueueItem,
  type Religion,
  type ReligionId,
  type TimedEffect,
  type Unit,
  bankTowardTech,
  buildingAge,
  buildingBank,
  cityById,
  cityReligion,
  citiesOf,
  isIndependentSeat,
  countFirsts,
  firstKeyTail,
  followerCount,
  playerById,
  realPlayers,
  slottedOrderCount,
  tileOwnerField,
  wondersHeldBy,
} from '../state';
import {
  type ActionRuleId,
  type AmplifierTarget,
  type CardPressureEffect,
  type PressureRuleId,
  type PressureSourceKind,
  type BehaviorRuleId,
  type CardBuildingYieldPercentEffect,
  type CardPeriodicEffect,
  type CardDefBase,
  type CardEffect,
  type CardFlagRuleId,
  type CardCityStatEffect,
  type CardCombatLineEffect,
  type CardHappinessEffect,
  type CardId,
  type CardLevyEffect,
  type LevyUse,
  type CardPaysEffect,
  type CardYieldBag,
  type GrantCount,
  type CardRenownEffect,
  type PayBasis,
  type CardRule,
  type CityRuleId,
  type CardSurplusToProductionEffect,
  type CardUpkeepRebateEffect,
  type CityScope,
  type ForeignGroup,
  type CombatCondition,
  type CombatScale,
  type CardWindfallRiderEffect,
  type RiderBuildingTest,
  type CountKind,
  type DeckId,
  type DoctrineId,
  type EmpireCondition,
  type MetaRuleId,
  type FirstKind,
  type OccasionMeasure,
  type MeterRuleId,
  type OfferRuleId,
  type OnDraftWindfall,
  type OrderId,
  type OrderRarity,
  type RateSource,
  type ChairType,
  type TileCondition,
  type UnitFilter,
  type WindfallGrantSpec,
  type WindfallOccasion,
  STATECRAFT,
  cardDef,
  countedTypeOf,
  doctrineDef,
  governmentDef,
  governmentsAtTier,
  isCharter,
  isDoctrineId,
  isGovernmentId,
  isOrderId,
  charterImprovements,
  orderDef,
  scalerShape,
  type RenownShareRows,
} from '../statecraftData';
import { type TerrainId, TILE_YIELD_KEYS, isWaterTerrain } from '../terrainData';
import { anyBeadDef, isBeadCardId } from '../beadData';
// Resource effects also read card effects. Both modules call each other only inside functions.
import { unitHealthBonus } from '../resourceEffects';
// A luxury's lines on one building, for the building's package (batch R2b).
// The same function-level edge as the line above.
import { resourceLinesOnBuilding } from '../resourceEffects';
// The figure's own table, a leaf, so the twelfth source of the law costs this
// module no edge it did not already have. See `buildLiveEffects`.
import {
  isLeaderAbilityId,
  isLeaderId,
  leaderAbilityDef,
  leaderAbilityEffects,
  leaderDef,
} from '../leaderData';

// Copying the Enemy reads a technology's cost. Research also reads card effects.
// Both modules defer these calls until a game is running.
import { completeCurrentResearch, grantCapturedTechnology, explainTechCost, foldTechCost, techChainOf } from '../tech';
// Feature B's readings (Scientific batch S3). A leaf, so no cycle.
import { aheadOfMet, knowsFewerTechs, ordinaryTechGap, techGap, techLead, unitAheadOfMet } from '../rivals';
// The Sum of Knowledge's count (Scientific batch S6): the same reading.
import { techsKnownCount } from '../rivals';
// The Upstarts' mirror of `knowsFewerTechs` (Dominion batch D15), and The
// Directorate of Arms' walk over the empires met (batch DT6).
import { knowsMoreTechs, metRivals } from '../rivals';
// Circumvallation (Dominion batch D14): who can lay a siege, as `siegeField`
// asks it.
import { techsGrant } from '../techData';
import {
  type TechAge,
  type TechId,
  BUILDING_UNLOCK_TECH,
  buildingTechAge,
  buildingMatchesAge,
  UNIT_UNLOCK_TECH,
  eraNumeral,
  highestAge,
  isCharterTech,
  isTechId,
  techDef,
} from '../techData';
import {
  type ModelClass,
  type UnitStamp,
  type UnitTypeId,
  UNIT_TYPE_IDS,
  isCombatant,
  isExplorer,
  isFieldSoldier,
  isInUnitLine,
  isUnitTypeId,
  unitDef,
  unitMaxHp,
} from '../unitData';
import { isExploredBy, isVisibleTo } from '../visibility';
import { hasFreshWater, isCoastal } from '../water';
import type { HexMarkId } from '../rulesData';
// Ranks (Dominion batch D1): a leaf over the rule book, the unit table and the
// state, so the edge is one way.
import {
  type RankId,
  grantExperience,
  holdsRank,
  nextRankOf,
  raiseToRank,
  rankName,
  rankThreshold,
  ranksHeld,
} from '../ranks';
import {
  type PlayerStatecraft,
  addToCollection,
  drawFormerOwnerCard,
  freeDraftCanOpen,
  grantOrderDrafts,
  openFreeDraft,
  isSlotted,
  settleCultureWindfall,
  tallyOf,
} from './draft';
// The council's chairs (`council.ts`). That file imports this one back, and
// these names are used only inside functions.
import { chairIndicesAtPosition, slotTypesOf } from './council';
import { indefinite, tileConditionWords } from './describers';
import { statecraftOf } from './draft';
import { bumpEconomy } from '../slate';

const METER = STATECRAFT.meter;
const RESOURCE_KINDS: readonly ResourceKind[] = ['bonus', 'strategic', 'luxury'];

// --- what is live -----------------------------------------------------------

/** One effect, and the card it came from. The unit of the whole evaluator. */
export interface LiveCardEffect {
  /** A condition on the empire controls this clause. */
  conditional?: true;
  /** Display label — "Order · Silk Roads", "Doctrine · River Kings". */
  source: string;
  card: CardId;
  effect: CardEffect;
  /**
   * Set only on the **founder's share** of a religion: what the faith pays
   * whoever holds its holy city (`RELIGION.founderTrickle`, `liveEffects`'
   * seventh source). It names that religion, and it is the share's source.
   *
   * The share is not any card's clause, so `card` on such an entry is only
   * there because every entry must carry one; it holds one of the religion's
   * beliefs, which keeps the line in the religion's class for every reader
   * that classes by card. A reader that splits the religion by source asks
   * this field first, so the share is never credited to that belief.
   */
  founderShare?: ReligionId;
}

/** How each class of card names itself on a breakdown line. One table, one voice. */
const CLASS_WORD = {
  patron: 'Patron',
  government: 'Government',
  doctrine: 'Doctrine',
  order: 'Order',
  belief: 'Belief',
  rite: 'Rite',
  wonder: 'Wonder',
  building: 'Building',
  legacy: 'Legacy',
  religion: 'Religion',
  bead: 'Bead',
  tech: 'Technology',
  /**
   * The Cathedral's patron (Entry LV). It is prefixed with the building's own
   * name on the line — "Cathedral · The Choir Loft" — because a player reading a
   * ledger has to know *which* stones are paying, and "Consecration · The Choir
   * Loft" names the ceremony rather than the thing.
   */
  consecration: 'Cathedral',
  /**
   * **The figure** (batch L2a) — one word for both halves of a leader, its bonus
   * and every card of its deck it has taken. One word rather than two because a
   * player reading the Ledger wants to know *which of my things is paying this*,
   * and "my leader" is that answer for both: the difference between a line the
   * seat has held since it sat down and a line it drafted in Æra II is a fact
   * about the deck, and the deck is the Compendium's shelf, not the ledger's
   * column.
   */
  leader: 'Leader',
  /**
   * A finished city project's ten-turn effect (the user's rulings of
   * 2026-12-20): "Project · The Fair (6 turns left)".
   */
  project: 'Project',
} as const;

/**
 * Any card by id, whichever of the **five** classes it is.
 *
 * `cardDef` (`statecraftData.ts`) answers for Statecraft's own three; this one
 * also answers for a pantheon belief and an augur's rite, which are written in
 * this vocabulary and read by this evaluator (ledger Entry XXVIII). It lives
 * here rather than down in the data module for one reason and it is worth
 * stating: the import between `statecraftData.ts` and `religionData.ts` is
 * **type-only in both directions**, which is what keeps a type cycle from
 * becoming a runtime one, and a lookup is a value.
 *
 * A raw id nothing knows is a hand-edited save, and it gets a card-shaped
 * nothing rather than a throw — a breakdown line is not the place to take a
 * whole frame down.
 *
 * **The cascade is walked once per id, ever** (batch 10 of
 * `docs/bot-priorities.md`). Every arm below is a question about the *tables*,
 * which are frozen at module load, so the answer for an id cannot change inside
 * a game — and the cascade was measured at a ninth of a late turn on its own,
 * because four of the ten arms are `hasOwnProperty` probes into four different
 * data tables and the evaluator asks them once per effect it pushes. The first
 * ask walks the arms and the rest read `CARD_DEFS`. Nothing else changes: the
 * arms are in the same order, so an id in two id spaces resolves to the same
 * class it always did.
 *
 * The one thing this asks of a caller: **the answer is shared, so do not write
 * to it.** Four of the arms used to hand back a freshly built object (a bead, a
 * great person, a technology, a building adapted into the card shape); they now
 * hand back the same one every time, and every reader in the game treats a card
 * def as the row it came from — read-only — which is why the adaptation is worth
 * doing once instead of per line.
 */
const CARD_DEFS = new Map<CardId, CardDefBase>();

export function anyCardDef(id: CardId): CardDefBase {
  const known = CARD_DEFS.get(id);
  if (known !== undefined) return known;
  const def = readCardDef(id);
  CARD_DEFS.set(id, def);
  return def;
}

/** `anyCardDef`'s cascade, walked once per id. See the docblock above. */
function readCardDef(id: CardId): CardDefBase {
  if (isWorkBoonId(id)) return WORK_BOONS[id];
  if (isBeliefId(id)) return beliefDef(id);
  if (isRiteId(id)) return riteDef(id);
  // The **tenth** class (Entry LV): a cathedral's patron. It is already a
  // `CardDefBase` on its row, so there is nothing to adapt — the arm exists so
  // that a breakdown line carrying a consecration id resolves to a name and a
  // `describeCard` like every other line, which is the whole reason `CardId` is
  // one id space.
  if (isConsecrationId(id)) return consecrationDef(id);
  if (isOrderId(id) || isDoctrineId(id) || isGovernmentId(id)) return cardDef(id);
  // The **twelfth and thirteenth** classes (batch L2a, re-aimed in L6a): one of
  // a figure's two abilities, and the figure itself. Both are already written in
  // this vocabulary on their own rows, so the adaptation is `leaderData.ts`'s —
  // one lookup, one label, one `describeCard` — and the arms exist so that a
  // breakdown line carrying either resolves to a name like every other line.
  // Asked before the building arm because the id spaces are disjoint and the
  // cheaper guard should not have to prove it.
  if (isIndependentId(id)) return { ...independentDef(id), flavor: '' };
  if (isLeaderAbilityId(id)) return leaderAbilityDef(id);
  if (isLeaderId(id)) {
    const def = leaderDef(id);
    return { name: def.name, flavor: '', text: '', effects: leaderAbilityEffects(id) };
  }
  if (isBeadCardId(id)) {
    return { name: anyBeadDef(id).def.name, flavor: '', effects: [] };
  }
  if (isGreatPersonId(id)) {
    const def = greatPersonDef(id);
    return { name: def.name, flavor: def.epigram, effects: def.legacy, deferred: def.deferred };
  }
  // The **ninth** class (the tree pass of 2026-08-30): a technology's row may
  // carry effects in this vocabulary, and it is adapted here for the great
  // person's reason exactly — one lookup, one label, one `describeCard`, rather
  // than a parallel evaluator for a fifth table. Asked before the building arm
  // because the id spaces are disjoint and the cheaper guard should not have to
  // prove it. A node with no effects answers a card-shaped nothing, which is
  // what every ordinary technology is worth to this evaluator.
  if (isTechId(id)) {
    const def = techDef(id);
    return {
      name: def.name,
      flavor: def.flavor ?? '',
      effects: def.effects ?? [],
      deferred: def.deferred,
      note: def.note,
    };
  }
  // The **fourteenth** class (the city projects of 2026-12-20): a finished
  // project's ten-turn effect hangs on its town as `City.timed` entries that
  // name the project, so a breakdown line carrying a project id resolves to its
  // name and its effects like every other line. Asked before the building arm
  // because the id spaces are disjoint and the cheaper guard should not have to
  // prove it.
  if (isProjectId(id)) {
    const def = projectDef(id);
    return { name: def.name, flavor: '', effects: def.effects ?? [], note: def.note };
  }
  // The sixth class, and the one whose table is not a card table at all: a
  // wonder's effects sit on its **building** row (`BuildingDef.effects`), so the
  // row is adapted into the card shape here rather than copied into a second
  // table that could disagree with it. An ordinary building has no effects and
  // answers an empty card, which is exactly what it is worth to this evaluator.
  if (isBuildingId(id)) {
    const def = buildingDef(id);
    // `deferred` and `note` come across with the effects, because they are the
    // same convention: a wonder whose ratified text needs a shape the vocabulary
    // lacks says so on its row exactly as a great person or an Order does, and
    // `describeCard` prints all three the same way for all seven classes.
    return {
      name: def.name,
      flavor: '',
      effects: def.effects ?? [],
      deferred: def.deferred,
      note: def.note,
    };
  }
  return { name: String(id), flavor: '', effects: [] };
}

/**
 * The recursion cut for `conditionRule`. See the module docblock: while an
 * empire condition is being evaluated, gated effects contribute nothing, so a
 * condition that asks about a meter cannot ask about itself.
 */
let conditionDepth = 0;

/**
 * Is an empire condition being asked right now? The law reads differently while one
 * is, so a memo outside this file that folds the law keeps the two answers apart, as
 * `liveReading`'s key does.
 */
export function lawIsCut(): boolean {
  return conditionDepth > 0;
}

/**
 * The recursion cut for `CountKind`'s `empireYield`, and `conditionDepth`'s idiom
 * one question over: while this empire's books are being folded, a count that
 * asks what the books say answers nothing.
 *
 * `foldEmpireRates` prices every town, a town's price folds its cards, and a
 * card written on the empire's own science would otherwise ask for the answer it
 * is helping to compute. The cut is stated on the count and pinned by a fixture.
 */
let rateDepth = 0;

/**
 * The cut for a share of what another empire makes (`foreignShares`). While one
 * empire's output is read for another, no such share pays, so two allies who both
 * hold The Congress of Princes each read the other's output before its own share.
 */
let foreignDepth = 0;

/**
 * How many readers at rest are asking right now (bot batch BP9, fault 1). See
 * `readingAtRest`.
 */
let restDepth = 0;
type BuildingOutput = ReturnType<typeof foldBuildingPackage>;
let supplyDuringRead: WeakMap<GameState, WeakMap<City, Map<BuildingId, BuildingOutput>>> | undefined;
let cityEffectsDuringRead: WeakMap<GameState, WeakMap<City, LiveReading>> | undefined;

/**
 * **Run `read` as a reader at rest**: one that asks while no command and no phase
 * is part of the way through a write. `readings.ts` wraps its town and empire
 * readings in this, and the bot wraps each of its decisions.
 *
 * It exists for the `empireYield` count. Money at Work and Bills of Exchange pay
 * in every town by the empire's gold a turn, so without a memo one reading of an
 * empire of N towns folds the empire N times, which is N × N town readings. In a
 * game where a seat held one of these cards, the end check of bot pass 3 found
 * 70% of a late turn in that fold (seed 7, turns 141 to 146).
 *
 * The count's fold cannot be remembered for every caller. `windfallPayout`,
 * `collectYields` and `refreshCityDerived` ask from inside a write, and some
 * writes there do not move the economy clock (`City.queue`, the baskets; see
 * `slate.ts`, batch P1). A reader at rest has no such gap, so inside this scope
 * the count reads the fold through `restingCutRates`, remembered on the economy
 * clock. Outside it, the count folds fresh, as before. The figure is the same
 * either way.
 *
 * The scope says nothing about the state. It only tells the count that the
 * economy clock covers every write since the last ask.
 */
export function readingAtRest<T>(read: () => T): T {
  restDepth += 1;
  try {
    return read();
  } finally {
    restDepth -= 1;
    if (restDepth === 0) {
      supplyDuringRead = undefined;
      cityEffectsDuringRead = undefined;
    }
  }
}

/**
 * **The `empireYield` count's fold of one empire, for a reader at rest**: the
 * books under the count's own cut, remembered on the economy clock (see
 * `readingAtRest`). Asked only with `rateDepth` raised, so every count inside the
 * fold answers nothing, as it does in the fresh fold.
 *
 * The key holds every other cut that changes what the fold answers. A count asked
 * while a condition, the authority meter, a building's package or a town's held
 * buildings is being read sees a shorter law or a shorter package, so each of the
 * four is a separate entry and two answers are never mixed (the idiom of
 * `liveReading`'s key).
 */
function restingCutRates(state: GameState, playerId: number): EmpireRates {
  const cuts =
    `${conditionDepth > 0 ? 1 : 0}${meterDepth > 0 ? 1 : 0}` +
    `${suppliesDepth > 0 ? 1 : 0}${heldDepth > 0 ? 1 : 0}`;
  return slateMemo(state, 'economy', 'cutRates', `${playerId}:${cuts}`, () =>
    foldEmpireRates(state, playerId),
  );
}

/**
 * The recursion cut for `CountKind`'s `authoritySurplus` — `rateDepth`'s idiom
 * one meter over.
 *
 * `explainAuthority` folds the cards that legislate capacity, and a card written
 * on the writ it is itself widening would otherwise ask for the answer it is
 * helping to compute. While the meter is being folded, the count answers nothing.
 * The cut is stated on the count and pinned by a fixture.
 */
let meterDepth = 0;

/** Which line of the empire's books each voice is read off. `empireYield`'s. */
const RATE_OF_VOICE: Record<CityYieldKey, keyof EmpireRates> = {
  food: 'foodPerTurn',
  production: 'productionPerTurn',
  gold: 'goldPerTurn',
  science: 'sciencePerTurn',
  culture: 'culturePerTurn',
  faith: 'faithPerTurn',
};

/** The voice each rate of the whole empire is of, for `fromOthers`. */
const VOICE_OF_RATE: Partial<Record<RateSource, CityYieldKey>> = {
  faithPerTurn: 'faith',
  culturePerTurn: 'culture',
  goldPerTurn: 'gold',
  sciencePerTurn: 'science',
};

/**
 * What `liveEffects` last answered for one seat.
 *
 * Nothing here describes *when* the answer stops being true — that is the
 * board's business now, and `LiveSlate` below carries it for every seat at once.
 */
interface LiveReading {
  list: LiveCardEffect[];
  /** `effectsOfKind`'s narrowings of `list`, cut on first ask. */
  byKind: Map<string, readonly LiveCardEffect[]>;
}

/**
 * One board's remembered law, thrown away whole the moment **either clock**
 * moves.
 *
 * Keyed `playerId * 2 + cut`, because there are two readings of one seat and
 * they differ: at `conditionDepth > 0` every gated clause contributes nothing
 * (the module docblock's cut), so an empire being *asked about* has a shorter
 * law than the same empire being paid. Two slots, never mixed.
 *
 * **Two stamps, and the second one is batch R1's whole fix.** The revision is
 * raised by `applyCommand` *after* the handler and by the phase loop *after* the
 * phase, so inside a handler the counter still names the world as it was on the
 * way in. A handler that changes the law and then reads it in the same call
 * therefore reads whatever was remembered under that stamp — which is nothing at
 * all if nobody asked before the command, and the pre-command law if somebody
 * did. That is a reading that depends on **who was watching**, and a live game
 * (where the bot's appraisal warms the memo every turn) and a replay of its own
 * log (where nothing asks) parted over it: `settleBeliefChoice` re-seats a
 * town's citizens off the law it just changed, and the two boards seated them
 * differently. See `forgetTheLaw` for the seams that were being patched by hand.
 *
 * The economy stamp (`slate.ts`, "The two clocks") is the counter batch M3 moved
 * **to the mutation**: every write that changes what an empire-wide walk folds
 * announces itself on the line it happens, and `test/sim/slateRegister.test.ts`
 * fails the day one forgets. The list of fields that register governs is, field
 * for field, the eleven sources of this walk — because the walk it was derived
 * from is `meterEffects`, and `meterEffects` folds this one. So keying the law on
 * it is not a new promise: it is this memo finally subscribing to the promise the
 * simulation already keeps, and every future seam that changes the law inherits
 * it without a register of its own.
 *
 * The revision stays beside it and is not redundant. The economy clock is the
 * *coarser* of the two at command granularity — `bumpPiecesOnly` moves the
 * revision alone — so dropping it would be a weakening. Either counter moving
 * throws the law away, which is strictly more conservative than what stood here
 * before.
 */
interface LiveSlate {
  revision: number;
  economy: number;
  bySeat: Map<number, LiveReading>;
}

/**
 * The memo, and the reason it is a `WeakMap` on the state rather than a field of
 * it: **`snapshotState` is `JSON.stringify(state)`**, so anything hung on
 * `GameState` is in every save hash and every replay comparison in the suite. A
 * cache that changed a snapshot would not be a cache, it would be a rule. It is
 * `readings.ts`' bargain, one file over, and now its key as well.
 *
 * A restored state is a different object and starts with nothing remembered,
 * which is right: a memo that survived `restoreState` would be a memo of another
 * game.
 */
const LIVE_MEMO = new WeakMap<GameState, LiveSlate>();

/**
 * The remembered walk for one seat — **the** entry point, and the only thing in
 * the file that calls `buildLiveEffects`.
 *
 * Batch 10 of `docs/bot-priorities.md` measured 115,000–179,000 walks a turn at
 * t95 for at most two distinct answers per instant, which is what a memo is for.
 *
 * **Why there used to be a print.** Until batch E3a this memo was trusted on two
 * conditions checked per ask: `livePrint` read every input the walk reads —
 * turn, government, doctrines, slots, beliefs, one-of-a-kind buildings,
 * legacies, timed effects, beads, technologies, held religions — again as
 * values, position by position; and `gatesAgree` re-asked every empire condition
 * the build had consulted, because a gate reads a meter and a meter reads the
 * board, so no print of the walk's own inputs could stand in for one. The reason
 * was stated in its own docblock: *nothing in the simulation announces a
 * mutation*, and a counter somebody forgot to bump is a wrong yield rather than
 * a slow one. It was a fifth of what the evaluator cost (`docs/bot-priorities.md`
 * §batch 10), and it was O(everything the seat holds) on every one of the 54
 * `effectsOfKind` sites' asks (`docs/audit/evaluations.md` §3c).
 *
 * **Why it is gone.** Batch E2 gave the simulation the announcement it lacked:
 * `GameState.revision`, raised by `applyCommand` after every accepted command
 * and once by `runEndOfTurn` after each phase — the two ways the world moves at
 * all. So the key is `(state identity, the clocks, seat)`, the same handful of
 * integers and one object every other memo in the game uses (`readings.ts`,
 * `cardImpactSheet`, the Reliquary), and the gates come free: a meter that moved
 * moved because the board moved, and a board that moved raised a counter.
 *
 * **Which counters, and batch R1's correction.** The revision alone was not
 * enough, and the reason is the sentence below with its exception taken
 * seriously: the revision is raised *after* a handler and *after* a phase, so
 * a handler that changes the law and reads it again — `settleBeliefChoice`
 * re-seating a town off the god it has just pushed — is asking *inside* the
 * window, where the counter has not moved and whatever a reader left behind is
 * what it gets. The economy stamp is keyed beside it now (`LiveSlate`,
 * `slate.ts`), because that is the counter batch M3 moved to the mutation.
 *
 * **The contract, stated once and stated here.** *A reading is taken at rest;
 * whoever moves the state moves the revision.* Inside a command handler or
 * inside a phase the world is halfway moved and nothing here is asked from in
 * there. A caller that mutates the state by hand — a bench, a fixture — is a
 * writer, and calls `bumpRevision` the way a command does; `test/sim/benches.test.ts`
 * is the lint that says so, and the twenty-seven files E2 measured are why it
 * exists.
 */
function liveReading(state: GameState, playerId: number): LiveReading {
  // **Both stamps, and either one moving is the whole slate** (batch R1; the
  // argument is on `LiveSlate`). The revision answers for a reader at rest; the
  // economy stamp answers for a writer mid-handler, which is where the law can
  // change under an ask that is about to be made three lines later.
  const economy = economyStamp(state);
  let slate = LIVE_MEMO.get(state);
  if (slate === undefined || slate.revision !== state.revision || slate.economy !== economy) {
    slate = { revision: state.revision, economy, bySeat: new Map<number, LiveReading>() };
    LIVE_MEMO.set(state, slate);
  }
  const key = playerId * 2 + (conditionDepth > 0 ? 1 : 0);
  const held = slate.bySeat.get(key);
  if (held !== undefined) {
    if (slateShadow()) shadowCheckLaw(state, playerId, held);
    return held;
  }
  const fresh: LiveReading = { list: buildLiveEffects(state, playerId), byKind: new Map() };
  slate.bySeat.set(key, fresh);
  return fresh;
}

/**
 * **The hit, disbelieved** — the slate's `shadowCheck` for the law, and the
 * proof batch R1's fix leans on.
 *
 * The fix is only as good as the claim underneath it: *every write that changes
 * this walk announces itself on the line it happens*. That claim is not new —
 * it is batch M3's, and `test/sim/slateRegister.test.ts` reads the sources for
 * it — but until R1 the law was not a subscriber, so no shadow run had ever
 * tested it. It is one now, on exactly the slate's terms: switched by the same
 * `setSlateShadow`, off by default, never in data, and paid for only by the
 * proof run (`test/slateShadow.ts`).
 *
 * **One rebuild at most, and the flag is why.** `buildLiveEffects` evaluates the
 * gated clauses, and a gate asks the law again at `conditionDepth > 0`; without
 * a guard every one of those asks would disbelieve itself in turn and the check
 * would cost the walk raised to the depth of the deepest condition. The
 * outermost ask is the only one that recomputes.
 */
let lawShadowing = false;

function shadowCheckLaw(state: GameState, playerId: number, held: LiveReading): void {
  if (lawShadowing) return;
  lawShadowing = true;
  let now: string;
  try {
    now = JSON.stringify(buildLiveEffects(state, playerId));
  } finally {
    lawShadowing = false;
  }
  const remembered = JSON.stringify(held.list);
  if (remembered === now) return;
  throw new Error(
    `law shadow: seat ${playerId}'s law is stale at turn ${state.turn}` +
      `\n  remembered: ${remembered.slice(0, 400)}` +
      `\n  fresh:      ${now.slice(0, 400)}`,
  );
}

/**
 * **Throws this board's remembered law away, inside one beat of the world.**
 *
 * The counter is the announcement a *reader at rest* subscribes to, and the
 * whole of `liveReading`'s contract is stated over there: a command bumps it
 * once when it is finished, a phase once when it is done, and nothing else is
 * asked in between. This is the register of the places where that is not true —
 * where the simulation changes the law it is about to read in the same call —
 * and there are four:
 *
 *   · **`realiseItem` (`cities.ts`) putting a building in a town.** The stones
 *     go up *before* the row's completion grants are asked for, deliberately
 *     (see its own comment: a wonder hands over what it hands over because it
 *     now stands), and a wonder is the fifth source of this walk — so Stonehenge
 *     opening a place in the pantheon is the law reading a building raised three
 *     lines above it.
 *   · **`applyChooseDoctrine`, `applySlotOrder`, `applyAdoptGovernment`
 *     (`commands.ts`)** — a Doctrine taken, an Order slotted, a government
 *     adopted, each a source of this walk, each followed in the same command by
 *     a grant whose settlement reads it (`payMomentGrants` →
 *     `settleRenownWindfall` → `hasAbility`, which asks the cards since batch
 *     B1). Found by the replay test: a slate warmed before the command — by the
 *     bot's appraisal in the live game and by nobody in the replay — answered
 *     for the law as it was, and the two boards parted.
 *
 * It drops the slate rather than raising `GameState.revision` for one reason and
 * it is not taste: the revision is a **serialised field**, in every save hash
 * and every replay comparison in the suite, so a bump here would move the
 * canonical print of every board that ever finished a building. A cache-drop
 * moves nothing at all — which is what a cache is allowed to do.
 *
 *   · **`adoptGovernmentAt` (`draft.ts`)** — since The King's Friends (batch
 *     L3a) the chair count reads the law between the government changing and
 *     the chairs being rebuilt, so the slate warmed there must not outlive the
 *     rebuild.
 *
 * **Batch R1 took the register's job away from it, and the register stays.**
 * Every seam above was a hand-kept patch for one hole: the memo was keyed on
 * `GameState.revision`, which is raised *after* a handler and *after* a phase,
 * so a handler that changed the law and read it again was reading whatever a
 * reader at rest had happened to leave behind. The list was found incomplete
 * twice — three seams by the replay test, then `settleBeliefChoice` by it again
 * (batch R1), which re-seats a town off the god it has just pushed. The law is
 * keyed on the **economy stamp** now as well (see `LiveSlate`), so every write
 * that changes it announces on the line it happens and a new seam inherits the
 * drop without joining anything.
 *
 * These calls are therefore belt and braces rather than the mechanism, and they
 * stay for two reasons: each is correct, each costs one `WeakMap.delete`, and a
 * seam that says out loud "the law I am about to read is the one I just changed"
 * is a sentence the next reader is better off for. A new seam of that kind is
 * welcome here and no longer *owed* here.
 */
export function forgetTheLaw(state: GameState): void {
  LIVE_MEMO.delete(state);
}

/**
 * Collect effects in a fixed order: government, Doctrines, seated Orders,
 * off-chair Orders allowed by a rule, pantheon, buildings, legacies, timed
 * effects, technologies, religion and leaders. Each source uses the same
 * effect vocabulary. The result is cached by state revision and economy clock.
 */
export function liveEffects(state: GameState, playerId: number): readonly LiveCardEffect[] {
  return liveReading(state, playerId).list;
}

/**
 * **Boards on which a seat's own government law is set aside, for a reading
 * only** (the Council screen's figures, stage 2,
 * `docs/plans/ui-critique-2026-10-16.md`, "After the Council screen landed").
 *
 * The card stamp (`cardImpact.ts`) measures a card as the difference between
 * the board with it and the board without it. A government in force has no
 * "without" a command can reach: a seat always holds one. So the stamp builds
 * a ghost board, marks it here, and the walk below leaves that seat's law out
 * of the ghost. Nothing else changes on the ghost: the chairs, the tier and
 * the Doctrines that read the tier stay as they are.
 *
 * A `WeakMap` on the board object, as every memo here is. A ghost is a fresh
 * object that no command and no turn ever sees, so a real board is never in
 * it and no outcome can turn on it.
 */
const LAW_SET_ASIDE = new WeakMap<GameState, ReadonlySet<number>>();

/** Marks a ghost board so the walk reads `playerId`'s seat without its government law. */
export function setLawAside(board: GameState, playerId: number): void {
  const seats = new Set(LAW_SET_ASIDE.get(board) ?? []);
  seats.add(playerId);
  LAW_SET_ASIDE.set(board, seats);
}

function lawSetAside(state: GameState, playerId: number): boolean {
  return LAW_SET_ASIDE.get(state)?.has(playerId) === true;
}

/**
 * The walk itself, once. Everything above this line is the memo's bookkeeping;
 * everything below it is the eleven sources, in the order the docblock names them.
 *
 * It keeps no notebook. Until batch E3a it threaded an `asked` record of every
 * empire condition it consulted out to `liveReading`, which re-asked exactly
 * those before trusting a remembered list; the revision answers that question
 * now, because a gate reads a meter, a meter reads the board, and a board that
 * moved raised the counter.
 */
function buildLiveEffects(state: GameState, playerId: number): LiveCardEffect[] {
  const sc = statecraftOf(state, playerId);
  if (!sc) return [];
  const list: LiveCardEffect[] = [];

  const push = (card: CardId, word: string, effects: readonly CardEffect[]): void => {
    pushEffects(state, playerId, list, card, word, effects, push);
  };

  // A ghost board may set the law aside, for the card stamp's reading of the
  // government in force (`setLawAside`). Never true on a board a command sees.
  if (!lawSetAside(state, playerId)) push(sc.government, CLASS_WORD.government, governmentDef(sc.government).effects);
  // **The Union of Lublin** (batch DT9): the other governments of this tier, each
  // under its own name, with no chairs of their own. See `tierUnionAsker`.
  const union = tierUnionAsker(sc);
  if (union !== null) {
    for (const id of governmentsAtTier(governmentDef(sc.government).tier)) {
      if (id === sc.government) continue;
      const def = governmentDef(id);
      const label = `${CLASS_WORD.government} \u00b7 ${def.name} \u00b7 ${doctrineDef(union).name}`;
      readAgain(state, playerId, list, id, label, def.effects, GOVERNMENT_READ_NOT_AT_ALL);
    }
  }
  for (const id of sc.doctrines) {
    if (!isDoctrineId(id)) continue;
    push(id, CLASS_WORD.doctrine, doctrineDef(id).effects);
  }
  for (const slot of sc.slots) {
    if (!slot || !isOrderId(slot.card)) continue;
    // **The row, and nothing but the row** (the levelling ruling of 2026-09-04).
    // There is no expansion point any more: a slotted Order's face is what its
    // data row prints, in this empire and in every other. What used to stand
    // here — the printed effects plus one copy of an authored increment per
    // level — is gone with the ladder, and so is the only line in the whole
    // evaluator that knew a holding could differ from a card.
    push(slot.card, CLASS_WORD.order, orderDef(slot.card).effects);
  }
  // **The chair that counts twice** (batch DT9, The Arthashastra): the card in it
  // is read again, right after the seated Orders. Only the rows walked so far are
  // asked, because the reading adds to the list. See `CardSlotPositionEffect.whole`.
  const walked = list.length;
  const holder = playerById(state, playerId)!;
  for (let at = 0; at < walked; at++) {
    const entry = list[at]!;
    if (entry.effect.kind !== 'slotPosition' || entry.effect.whole !== true) continue;
    for (const index of chairIndicesAtPosition(holder, entry.effect.position, entry.effect.slot)) {
      const seated = sc.slots[index]?.card;
      if (!isOrderId(seated) || seated === entry.card) continue;
      const label = `${CLASS_WORD.order} \u00b7 ${orderDef(seated).name} \u00b7 ${anyCardDef(entry.card).name}`;
      for (let reading = 1; reading < Math.floor(entry.effect.factor); reading++) {
        readAgain(state, playerId, list, seated, label, orderDef(seated).effects, CHAIR_READS_ONCE);
      }
    }
  }
  // **The Orders off their chairs** (batch DT11, Scutage): a labelled copy of each
  // line a card off its chair pays, so every reader of `pays` works unchanged and
  // the fold still prints each line. The rule is asked of the list built so far,
  // because `cardBehaviorRule` would ask this walk again. The Doctrines come first,
  // so the list holds the row. A chair's card is read above and not here, and a
  // charter never pays.
  const offTheChair = collectionShareIn(list);
  if (offTheChair > 0) {
    for (const id of sc.orders) {
      if (!isOrderId(id) || isCharter(id) || isSlotted(sc, id)) continue;
      const label = `${OFF_THE_CHAIR_WORD} \u00b7 ${orderDef(id).name}`;
      readAgain(state, playerId, list, id, label, offTheChairRows(orderDef(id).effects, offTheChair));
    }
  }
  // **The fourth source** (ledger Entry XXVIII), and the whole of what religion
  // adds to this walk: a pantheon belief is a card of this vocabulary, held
  // permanently and empire-wide, and it joins the list rather than forking the
  // evaluator. Last, after the law, because that is the order they were built
  // in and an order that reshuffled itself would reorder every ledger.
  //
  // **The Serapeum** (batch DT9): each god is read as many times as the rule says,
  // off the effects already walked, as a legacy is below.
  const pantheon = playerById(state, playerId)?.pantheon;
  const godReadings = metaReadings(list, 'godsCountTwice');
  // The Holy See: the yields of each god again, and of each enhancer belief
  // below. The follower beliefs are read again in `followerBeliefEffects`.
  const beliefReadings = metaReadings(list, 'beliefYieldsCountTwice');
  for (const id of pantheon?.beliefs ?? []) {
    if (!isBeliefId(id)) continue;
    const def = beliefDef(id);
    push(id, CLASS_WORD.belief, def.effects);
    if (beliefReadings !== null) readBeliefAgain(state, playerId, list, id, beliefReadings, def.effects);
    if (godReadings === null) continue;
    const label = `${CLASS_WORD.belief} \u00b7 ${def.name} \u00b7 ${anyCardDef(godReadings.card).name}`;
    for (let reading = 1; reading < godReadings.times; reading++) {
      readAgain(state, playerId, list, id, label, def.effects, GOD_READS_ONCE);
    }
  }
  // **The fifth source** (the wonders framework, 2026-08-27): the wonders
  // standing in this empire's cities. Last, after the law and the gods, for the
  // reason the beliefs are last — the order they were built in, so no ledger
  // reshuffles itself.
  //
  // Asked of the **board** rather than of `state.wonders`, and that is the whole
  // of how a captured wonder changes sides: the claim register records who first
  // raised it and never moves, while the effects follow the city's `buildings`
  // list, so a conqueror inherits the walls, the granary and the Oracle together
  // — the same reading `City.timed` takes of a rite performed on a place.
  //
  // **A great house is read from here too** (Entry LVIII, the endgame): a
  // `BuildingDef.empireBuilding` row — the Magnum Opus, the three great works of
  // the Observatory, the Caravanserai — is the realm's exactly as a wonder is
  // the world's, so reading it from the empire's walk counts it once and its
  // clauses may say "every soldier you have" without being a granary's effect
  // counted once per granary. That is the whole of `cityBuildingEffects`'
  // argument, answered at one scale out; the two walks skip each other's rows,
  // so nothing is read twice.
  //
  // **Once per row, not once per copy** (batch C7). A realm used to hold at most
  // one of these by construction, so walking the towns and pushing whatever each
  // held could not double anything. Caravanserai Cities ends that: the card
  // lifts the one-to-a-realm limit and leaves the class alone, so a seat may
  // hold several yards and every one of them is still the realm's. Pushing the
  // row per copy would pay its clauses per copy — the Caravanserai's own grain
  // and hammers on every caravan, multiplied by how many yards stood anywhere —
  // which is precisely the silent multiplication the empire/town division exists
  // to prevent. The seen set is the fix, and it is the right fix even for the
  // rows that cannot repeat: it makes the walk say what it means.
  //
  // The guard is the empty register **or** a table that has any such row in it:
  // the walk is several per city per turn, and in a game where nobody has
  // finished anything one of a kind there is nothing here to sweep for.
  if (state.wonders.length > 0 || ONE_OF_A_KIND) {
    const seen = new Set<BuildingId>();
    for (const city of state.cities) {
      if (city.ownerId !== playerId) continue;
      for (const id of city.buildings) {
        if (seen.has(id)) continue;
        seen.add(id);
        const effects = buildingDef(id).effects;
        if (!effects?.length) continue;
        // A chair belongs to the holder's council even when an ordinary building opens it.
        const realm = oneOfAKind(id) ? effects : effects.filter((effect) => effect.kind === 'slotRider');
        if (realm.length) push(id, isWonder(id) ? CLASS_WORD.wonder : CLASS_WORD.building, realm);
      }
    }
  }
  // **The sixth source** (`docs/great-people.md`): the legacies of every great
  // person this empire has spent — *they served you; their legacy remains*.
  // Last, after the law, the gods and the stones, for the reason each of those
  // is last in turn: it is the order they were acquired in, so no ledger
  // reshuffles itself.
  //
  // Read off `Player.legacies` and nowhere else. A person is on the board and
  // spent, or it is a line here — and, since the 2026-08-28 ruling, a **revoked**
  // record is a third state that contributes nothing. That is *one filter*, on
  // this line, and it is the whole of the revocation mechanism on the reading
  // side: the record stays in spend order, history is never spliced, and
  // Hypatia's "lost the first turn your happiness goes negative" is a rule with
  // a place rather than a sentence struck through on a card.
  //
  // **The Immortals** (Magisterial batch MG8, the triage's reading 22): each
  // live legacy is read as many times as the law says (`legaciesCountTwice`),
  // as if the person had been spent that many times. See `metaReadings`.
  const reread = metaReadings(list, 'legaciesCountTwice');
  for (const held of playerById(state, playerId)?.legacies ?? []) {
    if (held.revoked === true) continue;
    if (!isGreatPersonId(held.id)) continue;
    const def = greatPersonDef(held.id);
    push(held.id, CLASS_WORD.legacy, def.legacy);
    if (reread === null) continue;
    // A later reading is labelled with the card that asks for it ("Legacy ·
    // Hypatia · The Immortals"), so a ledger shows why the line is there
    // twice. A clause nested in a condition keeps the same label.
    const label = `${CLASS_WORD.legacy} · ${def.name} · ${anyCardDef(reread.card).name}`;
    for (let reading = 1; reading < reread.times; reading++) {
      readAgain(state, playerId, list, held.id, label, def.legacy);
    }
  }
  // **The thirteenth source** (Expansionist batch E5): what a fulfilled commission
  // hands over for the rest of the game (`CommissionReward.lasting`, The
  // Heartland). Read off `PlayerStatecraft.commissionsFulfilled`, in the order
  // the goals were met, so no ledger reshuffles itself and nothing more is
  // written for it. A lasting effect about one town is scoped `markedBy`.
  for (const id of sc.orders) {
    for (const grant of orderDef(id).onDraft ?? []) {
      if (grant.grant === 'effects' && grant.turns === undefined) push(id, CLASS_WORD.order, grant.effects);
    }
  }
  // The Twice-Told Charter (small set): each lasting reward is read as many
  // times as the law says, by the mechanism The Immortals uses for legacies.
  const commissionsAgain = metaReadings(list, 'commissionsCountTwice');
  for (const met of sc.commissionsFulfilled ?? []) {
    if (!isOrderId(met.card)) continue;
    for (const reward of orderDef(met.card).commission?.reward ?? []) {
      if (reward.lasting === undefined) continue;
      push(met.card, CLASS_WORD.order, reward.lasting);
      if (commissionsAgain === null) continue;
      const label = `${CLASS_WORD.order} · ${orderDef(met.card).name} · ${anyCardDef(commissionsAgain.card).name}`;
      for (let reading = 1; reading < commissionsAgain.times; reading++) {
        readAgain(state, playerId, list, met.card, label, reward.lasting);
      }
    }
  }
  // **The eighth source**: what the empire itself is carrying that runs out —
  // Crassus' bill. `City.timed` and `Unit.timed`'s third holder, read through
  // the same `timedLive` walk, so an effect hung on a realm is an ordinary card
  // effect in every ledger it reaches. It is *here* rather than in
  // `liveCityEffects` because its subject is the realm: a town's rites are a
  // fact about a town and this is a fact about everybody.
  const seat = playerById(state, playerId);
  if (seat?.timed !== undefined) list.push(...timedLive(state, playerId, seat));
  // **The tenth source** (the tree pass of 2026-08-30): *the technologies you
  // hold*. A node's gift is sometimes a rule rather than a thing — the fallen
  // become verse, a seized town costs one authority less, settlers come
  // cheaper — and a technology is the most permanent card in the game: never
  // drafted, never slotted, never lost — and, like every card since 2026-09-04,
  // exactly what its row says.
  //
  // Walked in `techsResearched` order, which is the order they were learnt, so
  // no ledger reshuffles itself. The overwhelming majority of rows carry
  // nothing, and the `effects` guard is what keeps this a cheap walk in a game
  // where an empire ends holding fifty of them.
  for (const id of playerById(state, playerId)?.techsResearched ?? []) {
    if (!isTechId(id)) continue;
    const def = techDef(id);
    const effects = def.effects;
    if (effects !== undefined && effects.length > 0) {
      const count = def.repeatCostMultiplier === undefined ? 1 : playerById(state, playerId)?.researchRepeats?.[id] ?? 0;
      for (let repeat = 0; repeat < count; repeat++) push(id, CLASS_WORD.tech, effects);
    }
    // **The line traits** (Scientific batch S1): read with the technology,
    // after its own effects, one trait at a time in row order. Each line is
    // labelled "<technology> · <trait>" ("Mechanics · Onager", reading 23), so
    // the forecast and the unit card name the trait. The label is fixed here
    // and kept for any clause nested inside a trait's effects.
    for (const trait of def.traits ?? []) {
      const source = `${def.name} · ${trait.name}`;
      const pushTrait = (card: CardId, _word: string, nested: readonly CardEffect[]): void => {
        pushEffects(state, playerId, list, card, source, nested, pushTrait, source);
      };
      pushTrait(id, source, trait.effects);
    }
  }
  // **The seventh source** (`docs/religion-v2.md`, corrected by the user's
  // ruling of 2026-08-28): every religion whose **holy city this empire holds**.
  // Two things arrive together and they are two readings of one fact — that a
  // faith's seat is yours:
  //
  //   · its **enhancer** beliefs, pushed plainly, because they are ordinary
  //     cards of this vocabulary held by whoever holds the stones;
  //   · the **founder's trickle**, the standing payment for the followers it has
  //     in the world, written as data (`religion.json`) rather than as a rule so
  //     that doubling it is a card and not a branch.
  //
  // What is deliberately **not** here any more is the follower half. A follower
  // belief is city-local: it applies in every town that follows, to whoever owns
  // that town, and it reaches those towns through `liveCityEffects`. The fold
  // that used to sum it to the founder is gone rather than reworded, because a
  // fold and a city source would have been two answers to one question.
  //
  // Usually one religion, and a loop rather than a lookup because a conqueror
  // who takes a rival's holy city holds two — his own and the one he seized.
  // Walked in `state.religions` order, which is founding order, so no ledger
  // reshuffles itself.
  //
  // Last, after the law, the gods, the stones and the dead, for the reason each
  // of those is last in turn: it is the order they were acquired in.
  for (const mine of heldReligions(state, playerId)) {
    const word = `${CLASS_WORD.religion} · ${mine.name}`;
    for (const id of mine.enhancer) {
      if (!isBeliefId(id)) continue;
      push(id, CLASS_WORD.belief, beliefDef(id).effects);
      if (beliefReadings !== null) readBeliefAgain(state, playerId, list, id, beliefReadings, beliefDef(id).effects);
    }
    // The trickle's rows are pushed as the data prints them. Apostles doubled
    // them with an amplifier until batch B1; no card amplifies them now.
    for (const effect of RELIGION.founderTrickle) {
      list.push({
        source: word,
        card: mine.enhancer[0] ?? mine.follower[0] ?? sc.government,
        effect,
        // The share's own source. See `LiveCardEffect.founderShare` for why
        // `card` above is not it.
        founderShare: mine.id,
      });
    }
  }
  // **The twelfth source** (batch L2a, `docs/flags.md` (dddd); the second cut,
  // L6a): *the figure this seat plays* — **both of its abilities**, in the
  // sheet's own order, live from the turn the seat sat down.
  //
  // Pushed as ordinary cards under the ability's own id, which is the whole
  // argument for writing a leader in this vocabulary at all: a figure's line is
  // folded, described, appraised and printed by exactly the machinery that folds
  // a doctrine's, and a fourteenth leader is a JSON row. What is deliberately
  // *not* here is the pair of uniques: a unique is a gate `isUnlocked` asks of
  // the figure and then of the tree (`leaderOpensUnit`), never an `unlocksUnit`
  // effect in the ledger — an effect would say the technology had already come.
  //
  // **Last**, after the law, the gods, the stones, the dead, the bill, the beads
  // and the tree, for the reason each of those is last in turn: it is the order
  // they were acquired in, so no ledger reshuffles itself. A figure is a seat's
  // oldest possession of all and is nevertheless at the foot of the walk, which
  // is the one place this reading and that rule disagree — a figure is a *frame*
  // around the ledger rather than a rung of it, and a reader looking for "and
  // what does my leader do" finds the answer in one block at the end.
  //
  // The wild plays no figure, which falls out of the field being absent rather
  // than out of a clause about raiders.
  const figure = playerById(state, playerId);
  const leader = figure?.leader;
  if (figure && leader !== undefined) {
    const sheet = leaderDef(leader);
    for (const ability of sheet.abilities) {
      push(ability.id, CLASS_WORD.leader, ability.effects);
    }
    // **And whatever the unique's own row says** (batch L6a, `UnitDef.effects`).
    // A piece is a piece on a board and a rule is an empire's, so a row whose
    // text reads *pillaging pays double* has nowhere else to put it; the effects
    // ride the law of the one figure that may ever field the piece, each scoped
    // to the row's own class in its own data. Under the figure's own id, because
    // that is the name a breakdown line should carry: it is the leader that
    // brought the piece.
    push(leader, CLASS_WORD.leader, unitDef(sheet.unit).effects ?? []);
  }
  // **The independent towns** (`independents.ts`): what this seat's envoys pay,
  // then the bonus of each town it is patron of.
  if (state.independents !== undefined) {
    // The Proxenoi is read off the list built so far, because asking for the
    // empire's rules here would build this list again.
    const setAside = EFFECTS_SET_ASIDE.get(state)?.get(playerId);
    const holds = (rule: CardFlagRuleId): boolean => list.some(
      (entry) =>
        entry.effect.kind === 'rule' &&
        entry.effect.rule === rule &&
        setAside?.(entry) !== true,
    );
    // Both rules are asked before anything is pushed below.
    const twice = holds('firstEnvoyCountsTwice');
    const allied = holds('alliesPatronBonuses');
    list.push(...envoyEffects(state, playerId, twice));
    for (const town of patronages(state, playerId)) {
      push(town.row, CLASS_WORD.patron, independentDef(town.row).effects);
    }
    // The Concert of Europe: the towns of each ally. `patronages` reads the
    // stored patron and not the ally's cards, so two allies who both hold the
    // rule never read each other. A town has one patron, so none is paid twice.
    if (allied) {
      for (const pact of pactsOf(state, playerId)) {
        if (pact.alliance === undefined) continue;
        for (const town of patronages(state, partnerOf(pact, playerId))) {
          push(town.row, CLASS_WORD.patron, independentDef(town.row).effects);
        }
      }
    }
  }
  // A ghost board may set some entries aside, for the In play screen's
  // readings (`setEffectsAside`). Never set on a board a command sees.
  const aside = EFFECTS_SET_ASIDE.get(state)?.get(playerId);
  return aside === undefined ? list : list.filter((entry) => !aside(entry));
}

/**
 * **Boards on which some of a seat's effects are set aside, for a reading
 * only** (the In play screen, stage 3 of the Council and In play board,
 * `docs/plans/ui-critique-2026-10-16.md`).
 *
 * The card stamp (`cardImpact.ts`) measures a piece as the difference between
 * the board with it and the board without it. Some pieces have no "without"
 * that a copy of the state can show: a leader always plays both abilities, a
 * malice holds its chair, a bead's cap and a fulfilled commission's lasting
 * reward are read off records that other rules also count, and the founder's
 * share follows the holy city. So the stamp builds a ghost board, marks it here
 * with a test over the walk's entries, and the walk leaves those entries out
 * of the ghost's list.
 *
 * The test runs on the finished list. So it is right for a source that no
 * other source reads back (every source above that it is used for), and it
 * would not undo a rule that changes how other sources are read, such as a
 * card that reads the gods twice. The In play readings never set such a card
 * aside.
 *
 * A `WeakMap` on the board object, as `LAW_SET_ASIDE` is. A ghost is a fresh
 * object that no command and no turn ever sees, so a real board is never in it
 * and no outcome can turn on it. Set it before the board is first read.
 */
const EFFECTS_SET_ASIDE = new WeakMap<GameState, Map<number, (entry: LiveCardEffect) => boolean>>();

/** Marks a ghost board so the walk reads `playerId`'s seat without the entries `aside` names. */
export function setEffectsAside(board: GameState, playerId: number, aside: (entry: LiveCardEffect) => boolean): void {
  const seats = new Map(EFFECTS_SET_ASIDE.get(board) ?? []);
  const before = seats.get(playerId);
  seats.set(playerId, before === undefined ? aside : (entry) => before(entry) || aside(entry));
  EFFECTS_SET_ASIDE.set(board, seats);
}

/**
 * Who a religion pays — **the owner of its holy city**, derived from the board
 * every time it is asked (user's ruling, 2026-08-28).
 *
 * The holy city is the town whose territory holds the hex the religion's *first*
 * holy site went up on (`Religion.holySite`). So the founder's trickle and the
 * enhancer beliefs follow the stones exactly as a wonder's effects follow the
 * city that holds it: **take a rival's holy city and you take what his faith
 * pays**, with no bookkeeping and nothing to transfer. `Religion.founderId` is
 * the history of who first raised it and never moves.
 *
 * Three ways the derivation falls back to `founderId`, and they are one rule
 * rather than three cases — *if there are no stones standing on owned ground,
 * the historical founder is paid*: the religion predates schema 29 and recorded
 * no hex, the site was **pillaged** (or chopped, or otherwise removed), or the
 * ground it stands on belongs to nobody (the holy city was razed and the borders
 * went with it). None of the three leaves a faith paying nobody, which would be
 * a trickle silently switched off.
 *
 * Derived and never stored, for `cityReligion`'s reason and `barbarianRoles`':
 * a stored payee is a second answer, and the first thing it does is disagree
 * with the map the turn a city changes hands.
 */
export function religionFounder(state: GameState, religion: Religion): number {
  const seat = religion.holySite;
  if (seat === undefined) return religion.founderId;
  const tile = getTileAt(state.map, seat.col, seat.row);
  if (!tile || tile.improvement !== HOLY_SITE) return religion.founderId;
  const owner = tileOwnerPlayerId(state, seat.col, seat.row);
  return owner === null ? religion.founderId : owner;
}

/**
 * The improvement a prophet plants, read off the improvement table's own
 * inverse rather than spelled here — `religion.ts` keeps the same constant by
 * the same call, and nothing in the simulation compares against `"holySite"`.
 */
const HOLY_SITE: ImprovementId = workForFamily('prophet') ?? 'holySite';

/**
 * The religions **this empire is paid by**: the ones whose holy city it holds.
 *
 * `foundedReligion`'s replacement everywhere the question is "what does my faith
 * pay me", and deliberately *not* its replacement where the question is "have I
 * founded one" — that is still a fact about history and still asks
 * `foundedReligion` (the gate on founding twice, the prophet's verbs).
 *
 * A list because a conqueror may hold two. Founding order, which `state.religions`
 * carries.
 */
export function heldReligions(state: GameState, playerId: number): Religion[] {
  const out: Religion[] = [];
  for (const religion of state.religions) {
    if (religionFounder(state, religion) === playerId) out.push(religion);
  }
  return out;
}

/**
 * Is this town the holy city of a religion this empire is paid by? The holy
 * city is the town whose ground holds the religion's first holy site, the same
 * reading `religionFounder` takes. The `holyCity` scope's one reading.
 */
export function isHolyCityOf(state: GameState, city: City, playerId: number): boolean {
  if (city.ownerId !== playerId) return false;
  for (const religion of heldReligions(state, playerId)) {
    const seat = religion.holySite;
    if (seat === undefined) continue;
    if (tileOwnerCityId(state, seat.col, seat.row) === city.id) return true;
  }
  return false;
}

/**
 * The words that end a founder's share line in place of a multiplier: what was
 * counted, in a player's terms ("founder's share from 3 foreign cities").
 *
 * The share counts the foreign cities that follow the faith
 * (`RELIGION.founderTrickle`, `followingForeign`). A share that ever counted
 * something else keeps its multiplier rather than name the wrong thing.
 */
function founderShareWords(effect: CardPaysEffect, counted: number, times: number): string {
  if (effect.count !== 'followingForeign') return `founder's share ×${times}`;
  return `founder's share from ${counted} foreign ${counted === 1 ? 'city' : 'cities'}`;
}

/**
 * What one religion's **follower** beliefs put into one town, as ordinary
 * city-scoped effects.
 *
 * The user's ruling of 2026-08-28 in one function, and it is Civ V's split said
 * plainly: a follower belief applies **city-locally**, in every city that
 * follows the faith, to whoever owns that city. A rival's faith in your town is
 * a bonus you did not choose, not a wound — which is what removes every reason
 * for religious war.
 *
 * There is no fold here and there is deliberately nothing clever. The belief's
 * clauses are pushed **as written**, through the same `pushEffects` walk every
 * other card takes, into the live list of the town in hand; every reader that
 * goes through `liveCityEffects` then reads them exactly as it reads a
 * Doctrine's or a wonder's. The fold this replaced (`followerBeliefLines`, which
 * turned "in every city that follows" into one empire-scale line for the
 * founder) is **deleted rather than reworded**: two ways of reading one belief
 * would have been two answers, and the first thing they would have done is
 * disagree the turn a following city changed hands.
 *
 * Which religion's beliefs is `cityReligion(city)` — the strict majority of the
 * citizens, derived — so a town that turns this turn pays its new faith's
 * beliefs this turn (`spreadReligion` sits before `collectYields` for exactly
 * that).
 *
 * The label carries the religion's name, so a city panel reading
 * "Religion · the Grain Cult · Feast Days" says whose faith is paying and what
 * for, even when the faith is somebody else's.
 */
export function followerBeliefEffects(state: GameState, city: City): LiveCardEffect[] {
  const followed = cityReligion(city);
  if (followed === null) return [];
  const religion = state.religions[followed];
  if (!religion) return [];
  const list: LiveCardEffect[] = [];
  const word = `${CLASS_WORD.religion} \u00b7 ${religion.name}`;
  const push = (card: CardId, label: string, effects: readonly CardEffect[]): void => {
    pushEffects(state, city.ownerId, list, card, label, effects, push);
  };
  // The Holy See pays an empire for its own beliefs, so the town's owner must
  // be the empire that holds this religion.
  const again = religionFounder(state, religion) === city.ownerId
    ? metaReadings(liveEffects(state, city.ownerId), 'beliefYieldsCountTwice')
    : null;
  for (const id of religion.follower) {
    if (!isBeliefId(id)) continue;
    push(id, word, beliefDef(id).effects);
    if (again !== null) readBeliefAgain(state, city.ownerId, list, id, again, beliefDef(id).effects);
  }
  return list;
}


/**
 * The recursion-safe walk one card's effects take into a live list.
 *
 * Extracted out of `liveEffects` so the **timed** sources can take exactly the
 * same walk — the `conditionRule` flattening, the label, the cut — instead of a
 * second one that could disagree about any of the three. `recur` is the caller's
 * own push, so a nested clause carries the parent's word.
 *
 * One walk for all three callers, and since batch E3a there is nothing else to
 * say: the notebook of gates it used to keep for `liveReading`'s benefit went
 * with the print it served.
 */
function pushEffects(
  state: GameState,
  playerId: number,
  list: LiveCardEffect[],
  card: CardId,
  word: string,
  effects: readonly CardEffect[],
  recur: (card: CardId, word: string, effects: readonly CardEffect[]) => void,
  /**
   * The whole label, when the caller names it. A line trait (Scientific batch
   * S1) is labelled "<technology> · <trait>", which is not the class word and
   * the card's name that every other source uses.
   */
  label?: string,
): void {
  // One line for the whole card, built once: every effect of one card carries
  // the identical label, and this used to be a template and an `anyCardDef` per
  // effect — a ninth of a late turn between them (batch 10).
  let source: string | undefined = label;
  for (const effect of effects) {
    if (effect.kind === 'conditionRule') {
      // The cut. Inside a condition's own evaluation every gate is closed, so
      // a meter that counts cards cannot count a card that asks about it.
      if (conditionDepth > 0) continue;
      if (!askCondition(state, playerId, effect.when)) continue;
      const first = list.length;
      recur(card, word, effect.then);
      for (let at = first; at < list.length; at++) list[at]!.conditional = true;
      continue;
    }
    source ??= `${word} · ${anyCardDef(card).name}`;
    list.push({ source, card, effect });
  }
}

/** The label's first word on a line an Order pays off its chair. */
const OFF_THE_CHAIR_WORD = 'Order off its chair';

/**
 * The part of its yields an Order off its chair pays, as a fraction, or nought
 * when no `collectionPays` row is in this list. The largest row counts, as
 * `metaReadings` reads its rule. So a second reading of a row raises nothing.
 */
function collectionShareIn(list: readonly LiveCardEffect[]): number {
  let percent = 0;
  for (const { effect } of list) {
    if (effect.kind === 'rule' && effect.rule === 'collectionPays') {
      percent = Math.max(percent, effect.percent ?? 0);
    }
  }
  return percent / 100;
}

/**
 * **The part of its yields an Order off its chair pays this empire**: a fraction,
 * or nought with no `collectionPays` row in its law. The bots read this, so they
 * read what the walk pays.
 */
export function cardCollectionShare(state: GameState, playerId: number): number {
  return collectionShareIn(liveEffects(state, playerId));
}

/**
 * **What a card's rows pay off its chair, at this share** (batch DT11, Scutage;
 * the triage's reading 26). A copy of each row that pays, its figures scaled. A
 * condition stays around the rows inside it that pay, and goes if none does.
 *
 * The walk and the bots share this reading, so a bot prices what the walk pays.
 */
export function offTheChairRows(effects: readonly CardEffect[], share: number): CardEffect[] {
  const rows: CardEffect[] = [];
  for (const effect of effects) {
    if (effect.kind === 'conditionRule') {
      const then = offTheChairRows(effect.then, share);
      if (then.length > 0) rows.push({ ...effect, then });
    } else if (effect.kind === 'pays') {
      const copy = offTheChairLine(effect, share);
      if (copy !== null) rows.push(copy);
    }
  }
  return rows;
}

/**
 * One `pays` row off its chair, or `null` for a row that pays nothing there.
 *
 * Only a flat or counted line that pays one of the six voices. A share of any kind
 * is left out, because it pays on what something else already pays, and so is a
 * meter, because the rule names yields. A row that pays another empire (`payee`)
 * is left out too, because that is no yield of the holder's.
 *
 * **A cost is not a yield**, so a figure below nought stays behind. Otherwise a
 * card such as Financed Industry, whose gain is a share and whose price is a flat
 * loss of food, would charge every town from the bench, and the seat would have no
 * way to be rid of it.
 */
function offTheChairLine(effect: CardPaysEffect, share: number): CardPaysEffect | null {
  const basis = effect.basis ?? 'flat';
  if (basis !== 'flat' && basis !== 'count') return null;
  if (
    effect.percent !== undefined ||
    effect.basePercent !== undefined ||
    effect.wholePercent !== undefined ||
    effect.share !== undefined ||
    effect.stage !== undefined ||
    effect.payee !== undefined
  ) {
    return null;
  }
  if (effect.to !== undefined && !VOICES.includes(effect.to as CityYieldKey)) return null;
  const copy: CardPaysEffect = { ...effect };
  let pays = false;
  for (const voice of VOICES) {
    const figure = effect[voice];
    if (figure === undefined) continue;
    if (figure > 0) {
      copy[voice] = figure * share;
      pays = true;
    } else {
      delete copy[voice];
    }
  }
  if (effect.to !== undefined) {
    const amount = effect.amount ?? 0;
    if (amount <= 0) return null;
    copy.amount = amount * share;
    pays = true;
  }
  return pays ? copy : null;
}

/**
 * **How many times a source is read, and which card asks** (Magisterial batch
 * MG8, The Immortals; batch DT9, The Serapeum), or `null` when the law reads it
 * once.
 *
 * The answer is the largest value of this rule among the effects already walked,
 * and the first card that holds that value. It reads the list the walk has built
 * so far, as the founder's trickle reads its amplifier: a question asked of
 * `liveEffects` from inside its own walk would never end. So a rule here is seen
 * only on a source walked before the one it reads, and each rule's docblock on
 * `MetaRuleId` says which those are. A clause gated by a condition is in the list
 * only when its condition holds, as everywhere else.
 */
function metaReadings(
  list: readonly LiveCardEffect[],
  rule: MetaRuleId,
  /** Whether a row's `scope` holds here. A caller with no town leaves it out, and then every row counts. */
  holdsHere?: (scope: CityScope) => boolean,
): { times: number; card: CardId } | null {
  let best: { times: number; card: CardId } | null = null;
  for (const entry of list) {
    if (entry.effect.kind !== 'metaRule' || entry.effect.rule !== rule) continue;
    if (entry.effect.scope !== undefined && holdsHere?.(entry.effect.scope) === false) continue;
    const times = Math.floor(entry.effect.value);
    if (times <= 1) continue;
    if (best === null || times > best.times) best = { times, card: entry.card };
  }
  return best;
}

/**
 * The Doctrine that asks for the other governments of this tier, or `null`.
 *
 * Asked of `PlayerStatecraft.doctrines` directly, because the governments are
 * walked before the Doctrines, so `metaReadings` could not see the row yet. So
 * only a Doctrine's top-level row can hold `governmentsOfTier`.
 */
function tierUnionAsker(sc: PlayerStatecraft): DoctrineId | null {
  for (const id of sc.doctrines) {
    if (!isDoctrineId(id)) continue;
    for (const effect of doctrineDef(id).effects) {
      if (effect.kind === 'metaRule' && effect.rule === 'governmentsOfTier') return id;
    }
  }
  return null;
}

/**
 * Pushes a card's effects again under one whole label, as `pushEffects` would.
 *
 * The one way a source is read a second time, so a clause in a condition keeps the
 * label and obeys `leftOut` the same as a clause outside one. `leftOut` names the
 * kinds this reading skips, at every depth.
 */
function readAgain(
  state: GameState,
  playerId: number,
  list: LiveCardEffect[],
  card: CardId,
  label: string,
  effects: readonly CardEffect[],
  leftOut: readonly CardEffect['kind'][] = [],
): void {
  const again = (held: CardId, _word: string, nested: readonly CardEffect[]): void => {
    const kept = nested.filter((effect) => !leftOut.includes(effect.kind));
    pushEffects(state, playerId, list, held, label, kept, again, label);
  };
  again(card, label, effects);
}

/**
 * What the chair that counts twice does not read again (the triage's reading 4).
 * A chair count must not depend on the card in the chair, and an engine must not
 * read an engine. The `whole` row's own arithmetic is here too, so a card cannot
 * ask for itself.
 */
export const CHAIR_READS_ONCE: readonly CardEffect['kind'][] = ['slotRider', 'slotPosition', 'metaRule'];

/**
 * What The Serapeum does not read again: it doubles a god's effects and not its
 * offers. (`periodicOffer` was here too, until batch B1 removed the shape.)
 */
export const GOD_READS_ONCE: readonly CardEffect['kind'][] = ['offerRider'];

/** What The Union of Lublin leaves out of another government: it gives no chairs. */
export const GOVERNMENT_READ_NOT_AT_ALL: readonly CardEffect['kind'][] = ['slotRider'];

/**
 * One empire condition, asked under the cut.
 *
 * **The** place `conditionDepth` is raised, so the memo's re-ask and the walk's
 * first ask are the same question asked the same way — a second `try/finally`
 * somewhere else is a second reading of the module docblock's one rule.
 */
function askCondition(state: GameState, playerId: number, when: EmpireCondition): boolean {
  conditionDepth += 1;
  try {
    return empireConditionHolds(state, playerId, when);
  } finally {
    conditionDepth -= 1;
  }
}

/**
 * Is this timed effect still running? **The** reading, and it is a comparison.
 *
 * See `TimedEffect` (`state.ts`): an expiry is an absolute turn and nothing ever
 * ticks anything. Everything that shows or folds a rite asks this, so a swept
 * list and an unswept one are the same game.
 */
export function timedEffectIsLive(state: GameState, timed: TimedEffect, playerId?: number): boolean {
  // The expiry sweep supplies no player. Keep the entry until its original expiry if the town changes hands.
  if (playerId !== undefined && timed.beneficiaryId !== undefined && timed.beneficiaryId !== playerId) return false;
  if (state.turn >= timed.expiresTurn) return false;
  if (!timed.riteSources) return true;
  return timed.riteSources.some(({ cityId, started }) => cityById(state, cityId)?.timed?.some(entry =>
    entry.card === timed.card && entry.startedTurn === started && entry.expiresTurn > state.turn));

}

/** How many turns a rite has left, for the label. Never negative. */
export function timedTurnsLeft(state: GameState, timed: TimedEffect): number {
  return Math.max(0, timed.expiresTurn - state.turn);
}

/**
 * The class word and the name of the card that hung a timed effect: "Rite ·
 * Omen Reading", "Order · Mercenary Contracts", "Legacy · Archimedes",
 * "Project · The Fair". Read by
 * `timedLive` and by the upkeep waiver's line (`cardUpkeepWaiverLines`), so a
 * timed effect is named the same way everywhere.
 */
function timedSourceWords(card: CardId): string {
  const kind = isGreatPersonId(card)
    ? CLASS_WORD.legacy
    : isOrderId(card)
      ? CLASS_WORD.order
      : isProjectId(card)
        ? CLASS_WORD.project
        : CLASS_WORD.rite;
  return `${kind} · ${anyCardDef(card).name}`;
}

/**
 * The live effects a holder's own rites contribute, labelled with what they are
 * and how long they have left.
 *
 * `playerId` is whose empire the conditions are asked of — the *holder's owner*,
 * not the augur who performed the rite: a captured city's Omen Reading pays its
 * new owner (see `City.timed`).
 */
function timedLive(
  state: GameState,
  playerId: number,
  holder: { timed?: TimedEffect[] },
): LiveCardEffect[] {
  const timed = holder.timed;
  if (!timed || timed.length === 0) return [];
  const list: LiveCardEffect[] = [];
  for (const entry of timed) {
    if (!timedEffectIsLive(state, entry, playerId)) continue;
    // Which *kind* of blessing this is, asked of the id: an augur's rite and a
    // great person's parting gift both hang on a town or a piece by exactly the
    // same mechanism, and the only thing that differs is what to call it. One
    // question, in the one place the label is written.
    // A levy's aftermath (Seasonal Levies) is hung by an Order, and says so.
    // "1 turn left", "6 turns left": the one wording every surface uses.
    const left = timedTurnsLeft(state, entry);
    const word = `${timedSourceWords(entry.card)} (${left} ${left === 1 ? 'turn' : 'turns'} left)`;
    // The label is already whole, so the walk is handed a word that produces it:
    // `pushEffects` writes `word · name`, and a rite's name is in the word.
    const push = (card: CardId, _word: string, effects: readonly CardEffect[]): void => {
      for (const nested of effects) {
        if (nested.kind === 'conditionRule') {
          pushEffects(state, playerId, list, card, _word, [nested], push);
          continue;
        }
        list.push({ source: word, card, effect: nested });
      }
    };
    push(entry.card, word, [entry.effect]);
  }
  return list;
}

/**
 * Every effect reaching **this city**: its empire's cards (which since the
 * wonders framework include the wonders standing anywhere in the empire — see
 * `liveEffects`, whose fifth source they are), then its own live rites.
 *
 * A wonder's *city-scoped* clause needs nothing special here: it says
 * `{ test: 'hasBuilding', building: <itself> }` and `cityScopeAdmits` answers
 * it off the town's own `buildings` list, which is true in exactly one city.
 *
 * The seam Entry XXVIII opens, and it is deliberately one function rather than a
 * flag on `liveEffects`: an empire's law is the same in every town and a rite is
 * not, so a reader that has a city in hand asks this and a reader that has only
 * a player asks `liveEffects`. Every city-scoped reader below was moved onto it
 * in one pass, which is what makes "a timed percentage is an ordinary
 * percentage" true rather than aspirational.
 */
export function liveCityEffects(state: GameState, city: City): LiveCardEffect[] {
  return [...liveEffects(state, city.ownerId), ...cityLocalEffects(state, city)];
}

/**
 * The cards that reach **this town and not its empire**: the buildings standing
 * in it, the rites hanging on it, and the follower beliefs of the faith it
 * follows.
 *
 * Split out of `liveCityEffects` so that a reader which sweeps the realm's towns
 * *itself* — `cardHappiness` is the one — can add the town-local half without
 * counting the empire's law once per city. The two halves are exactly
 * complementary: `liveEffects(owner) ++ cityLocalEffects(city)` is
 * `liveCityEffects(city)`, with no member in both.
 */
function cityLocalEffects(state: GameState, city: City): readonly LiveCardEffect[] {
  return cityLocalReading(state, city)?.list ?? buildCityLocalEffects(state, city);
}

/**
 * A decision asks many kinds of effects from the same city. Reuse its local
 * list only inside that read. Recursive readings can see different effects,
 * so they build fresh. Commands and phases also keep their fresh readings.
 */
function cityLocalReading(state: GameState, city: City): LiveReading | undefined {
  if (restDepth === 0 || conditionDepth || rateDepth || meterDepth || suppliesDepth || heldDepth) {
    return undefined;
  }
  const states = cityEffectsDuringRead ??= new WeakMap();
  let towns = states.get(state);
  if (!towns) {
    towns = new WeakMap();
    states.set(state, towns);
  }
  let reading = towns.get(city);
  if (!reading) {
    reading = { list: buildCityLocalEffects(state, city), byKind: new Map() };
    towns.set(city, reading);
  } else if (slateShadow() && JSON.stringify(reading.list) !== JSON.stringify(buildCityLocalEffects(state, city))) {
    throw new Error(`stale city effects during a read: city ${city.id}, turn ${state.turn}`);
  }
  return reading;
}

function buildCityLocalEffects(state: GameState, city: City): LiveCardEffect[] {
  // The Jubilee Year (small set): each effect of a rite the town keeps is read
  // as many times as the law says. Other timed effects on the town are not.
  const timed = timedLive(state, city.ownerId, city);
  const ritesAgain = timed.some((entry) => isRiteId(entry.card))
    ? metaReadings(liveEffects(state, city.ownerId), 'ritesCountTwice', (scope) => cityScopeAdmits(state, city, scope))
    : null;
  const again: LiveCardEffect[] = [];
  if (ritesAgain !== null) {
    for (let reading = 1; reading < ritesAgain.times; reading++) {
      for (const entry of timed) if (isRiteId(entry.card)) again.push(entry);
    }
  }
  return [
    ...cityBuildingEffects(state, city),
    ...timed,
    ...again,
    ...keptFestivalEffects(state, city),
    ...followerBeliefEffects(state, city),
    ...consecrationEffects(state, city),
    ...relicEffects(state, city),
  ];
}

/** What the relics on this town's buildings pay, read again under The Holy See when the belief is the owner's. */
function relicEffects(state: GameState, city: City): LiveCardEffect[] {
  const list: LiveCardEffect[] = [];
  for (const relic of city.buildingRelics ?? []) {
    const effect: CardEffect = {
      kind: 'pays', where: 'city', scope: { test: 'hasBuilding', building: relic.building },
      science: relic.science * relic.count, culture: relic.culture * relic.count,
    };
    list.push({ card: relic.card, source: relic.source, effect });
    if (!isBeliefId(relic.card) || !ownBeliefsOf(state, city.ownerId).includes(relic.card)) continue;
    const again = metaReadings(liveEffects(state, city.ownerId), 'beliefYieldsCountTwice');
    if (again !== null) readBeliefAgain(state, city.ownerId, list, relic.card, again, [effect]);
  }
  return list;
}

/**
 * **Every belief of this empire**: its gods, then the follower and enhancer
 * beliefs of each religion it holds the holy city of. A follower belief of
 * another empire's religion pays a town of this empire too, but is not its own.
 */
export function ownBeliefsOf(state: GameState, playerId: number): BeliefId[] {
  const own: BeliefId[] = [];
  for (const id of playerById(state, playerId)?.pantheon?.beliefs ?? []) if (isBeliefId(id)) own.push(id);
  for (const religion of heldReligions(state, playerId)) {
    for (const id of [...religion.follower, ...religion.enhancer]) if (isBeliefId(id)) own.push(id);
  }
  return own;
}

/**
 * **The clauses of a belief that pay a yield**, at every depth: what The Holy
 * See reads again. A flat or counted payment in one of the six yields, a
 * percentage on a town's yields or production, and a grant of a yield. A
 * payment in happiness or authority is not a yield.
 */
export function yieldClausesOf(effects: readonly CardEffect[]): CardEffect[] {
  const kept: CardEffect[] = [];
  for (const effect of effects) {
    switch (effect.kind) {
      case 'conditionRule': {
        const then = yieldClausesOf(effect.then);
        if (then.length > 0) kept.push({ ...effect, then });
        break;
      }
      case 'pays':
        if (effect.to !== 'happiness' && effect.to !== 'authority') kept.push(effect);
        break;
      case 'percentYields':
      case 'productionBonus':
        kept.push(effect);
        break;
      case 'windfallRider':
        if (effect.grant !== undefined && 'yield' in effect.grant) kept.push(effect);
        break;
      default:
        break;
    }
  }
  return kept;
}

/**
 * Pushes the yields of one belief again for The Holy See. The entries carry the
 * card that asks for the reading and not the belief, so the ledgers credit it
 * and no amplifier of beliefs raises the second reading.
 */
function readBeliefAgain(
  state: GameState,
  playerId: number,
  list: LiveCardEffect[],
  belief: BeliefId,
  reread: { times: number; card: CardId },
  effects: readonly CardEffect[],
): void {
  const yields = yieldClausesOf(effects);
  if (yields.length === 0) return;
  const label = `${CLASS_WORD.doctrine} · ${anyCardDef(reread.card).name} · ${beliefDef(belief).name}`;
  for (let reading = 1; reading < reread.times; reading++) {
    readAgain(state, playerId, list, reread.card, label, yields);
  }
}

/**
 * **Does this card only read beliefs again?** The Holy See's lines carry its
 * own id (`readBeliefAgain`), but they are a belief's yields. An amplifier of
 * the Doctrines asks this, so it does not raise them.
 */
function readsBeliefsAgain(card: CardId): boolean {
  return isDoctrineId(card) &&
    doctrineDef(card).effects.some((effect) => effect.kind === 'metaRule' && effect.rule === 'beliefYieldsCountTwice');
}

/**
 * What this town's **cathedral patron** contributes (design ledger Entry LV).
 *
 * The fourth city-local source, and the simplest one in the file: one card, held
 * permanently by one town, read off `City.consecration` — presence is the state,
 * so a town with no cathedral answers the empty list and pays for nothing.
 *
 * It is a source of `liveCityEffects` and **never of `liveEffects`**, for
 * `cityBuildingEffects`' reason exactly and one step stronger: a consecration is
 * a fact about *these stones*, so a second cathedral in a second town is a
 * second, independently rolled patron, and a dedication read from the empire's
 * end would pay every town for one town's saint. Because it is read off the
 * city, what it pays **follows the stones** — a captured cathedral pays its
 * captor from the turn the town changes hands, with no bookkeeping at all.
 *
 * Last of the four, after the buildings, the rites and the follower beliefs, for
 * the reason every source in this file is last in turn: it is the order they
 * were built in, so no ledger reshuffles itself.
 */
function consecrationEffects(state: GameState, city: City): LiveCardEffect[] {
  const id = city.consecration;
  if (id === undefined || !isConsecrationId(id)) return [];
  const def = consecrationDef(id);
  if (def.effects.length === 0) return [];
  const list: LiveCardEffect[] = [];
  const push = (card: CardId, label: string, effects: readonly CardEffect[]): void => {
    pushEffects(state, city.ownerId, list, card, label, effects, push);
  };
  // The bare class word, because `pushEffects` appends the card's own name — so
  // the line reads "Cathedral \u00b7 The Choir Loft". A religion's word carries the
  // faith's name as well because a belief's line has to say *which* faith; a
  // cathedral has only one thing to say.
  push(id, CLASS_WORD.consecration, def.effects);
  return list;
}

/**
 * Is exactly one of these standing anywhere it could matter — one per world (a
 * wonder) or one per realm (a capstone)?
 *
 * **The** line dividing `liveEffects`' fifth source from `cityBuildingEffects`,
 * asked by both so the division has one definition. A row that answers yes is
 * the empire's and its clauses may speak of the whole realm; a row that answers
 * no stands in every town that built one and belongs to the town's own walk.
 */
export function oneOfAKind(id: BuildingId): boolean {
  return isWonder(id) || isEmpireBuilding(id);
}

/** Does the table hold any one-of-a-kind row at all? `liveEffects`' cheap guard. */
const ONE_OF_A_KIND = ANY_EMPIRE_BUILDING;

/**
 * The effects the **ordinary buildings standing in this town** contribute.
 *
 * `BuildingDef.effects` promised this in so many words — "the day an ordinary
 * building wants a card effect it fills this in, and the evaluator will not
 * notice the difference" — and until the aqueduct wanted one (user, 2026-08-27:
 * "+15% surplus growth in city") the only reader was `liveEffects`' wonder
 * source, which is gated on `isWonder`. So the promise was half true: a row
 * could carry effects and nothing would read them.
 *
 * It is a source of `liveCityEffects` and **never of `liveEffects`**, and that
 * is the whole of the rule. A wonder is one per world and its clauses are
 * written to say which towns they reach (`{ test: 'hasBuilding' }` for "the one
 * it stands in"), so it belongs to the empire's walk; an ordinary building
 * stands in every town that built one, and a granary's effect landing on the
 * empire would be the same effect counted once per granary. The scope *is* the
 * building — `BuildingDef.cityStat`'s exact bargain one field over — so no row
 * here needs one. The War Hall's stamp carries one anyway (M2: the
 * Terracotta Army's shape, the ruling's own words), and it is harmless — the
 * scope names the town the walk is already standing in.
 *
 * Wonders are skipped rather than repeated: they arrive through `liveEffects`
 * already, and a wonder read from both ends would pay twice in its own city.
 * **So is a capstone** (`BuildingDef.oncePerEmpire`), for the identical reason
 * one scale in: a row an empire holds exactly one of is read by the empire's
 * walk, and reading it from both ends would pay it twice in the town it stands
 * in. `oneOfAKind` is the one predicate both walks ask, so the two can never
 * disagree about which rows they are dividing between them.
 *
 * The town's buildings are `townBuildings` (Expansionist batch E12): a building
 * a card says the town holds pays its own effects here as a built one does, so
 * The Cura Aquarum's Aqueduct adds its growth in every joined town.
 */
function cityBuildingEffects(state: GameState, city: City): LiveCardEffect[] {
  const list: LiveCardEffect[] = [];
  const push = (card: CardId, word: string, effects: readonly CardEffect[]): void => {
    pushEffects(state, city.ownerId, list, card, word, effects, push);
  };
  for (const id of townBuildings(state, city)) {
    if (oneOfAKind(id)) continue;
    const effects = buildingDef(id).effects;
    if (effects === undefined || effects.length === 0) continue;
    push(id, CLASS_WORD.building, effects);
  }
  return list;
}

/** Every effect reaching **this unit**: its empire's cards, then its own rites. */
export function liveUnitEffects(state: GameState, unit: Unit): LiveCardEffect[] {
  return [...liveEffects(state, unit.ownerId), ...timedLive(state, unit.ownerId, unit)];
}

/**
 * One live entry narrowed to one kind: `LiveCardEffect` with its `effect` typed.
 * `founderShare` rides along when the entry has one, so a reader of the
 * narrowed list can still tell the founder's share from a belief's clause.
 */
type LiveOfKind<K extends CardEffect['kind']> = {
  conditional?: true;
  source: string;
  card: CardId;
  effect: Extract<CardEffect, { kind: K }>;
  founderShare?: ReligionId;
};

/** One live list narrowed to one kind. The shape every reader below is built on. */
function pickKind<K extends CardEffect['kind']>(
  live: readonly LiveCardEffect[],
  kind: K,
): LiveOfKind<K>[] {
  const list: LiveOfKind<K>[] = [];
  for (const entry of live) {
    if (entry.effect.kind !== kind) continue;
    const picked: LiveOfKind<K> = {
      source: entry.source,
      card: entry.card,
      effect: entry.effect as Extract<CardEffect, { kind: K }>,
    };
    if (entry.conditional) picked.conditional = true;
    if (entry.founderShare !== undefined) picked.founderShare = entry.founderShare;
    list.push(picked);
  }
  return list;
}

/**
 * Every live effect of one kind for an **empire**.
 *
 * The narrowing is cut once per (state, seat, kind) and kept beside the walk it
 * came from (`LiveReading.byKind`), which is the other half of batch 10's
 * measurement: with the walk remembered, *filtering* it was what a late turn was
 * spending its time on — twenty-eight kinds asked of the same hundred lines,
 * several times per town per turn. The remembered narrowing dies with the walk
 * it belongs to, so it cannot outlive its own inputs.
 *
 * `readonly` for `liveEffects`' reason: the answer is shared with every other
 * reader of the same kind, and every one of them folds it into a list of its
 * own.
 */
export function effectsOfKind<K extends CardEffect['kind']>(
  state: GameState,
  playerId: number,
  kind: K,
): readonly LiveOfKind<K>[] {
  const reading = liveReading(state, playerId);
  const known = reading.byKind.get(kind);
  if (known !== undefined) {
    return known as unknown as readonly LiveOfKind<K>[];
  }
  const cut = pickKind(reading.list, kind);
  reading.byKind.set(kind, cut);
  return cut;
}

/** City effects follow empire effects. Every town can reuse the empire list for this kind. */
function cityEffectsOfKind<K extends CardEffect['kind']>(
  state: GameState,
  city: City,
  kind: K,
): readonly LiveOfKind<K>[] {
  const empire = effectsOfKind(state, city.ownerId, kind);
  const reading = cityLocalReading(state, city);
  let local = reading?.byKind.get(kind) as readonly LiveOfKind<K>[] | undefined;
  if (local === undefined) {
    local = pickKind(reading?.list ?? buildCityLocalEffects(state, city), kind);
    reading?.byKind.set(kind, local);
  }
  return local.length === 0 ? empire : [...empire, ...local];
}

// --- conditions -------------------------------------------------------------

/** How many cities this player holds. Walks `state.cities`, which is founding order. */
function cityCount(state: GameState, playerId: number): number {
  return citiesOf(state, playerId).length;
}

/**
 * How many of this empire's towns a scope admits — `cityCount` narrowed.
 *
 * The one reading behind a *scoped* per-city figure (`CardAuthorityEffect.scope`
 * today), and it is `cityCount` with the one predicate every scoped clause in
 * this file already goes through rather than a second walk with a second idea of
 * what "joined by road" means. An absent scope is the whole roster, which is
 * what every unscoped row has always counted.
 */
function scopedCityCount(state: GameState, playerId: number, scope?: CityScope): number {
  if (!scope) return cityCount(state, playerId);
  let count = 0;
  for (const city of citiesOf(state, playerId)) {
    if (cityScopeAdmits(state, city, scope, playerId)) count += 1;
  }
  return count;
}

/**
 * Does this empire condition hold? See the module docblock for the recursion
 * cut that makes the two meter arms terminate.
 */
function empireConditionHolds(
  state: GameState,
  playerId: number,
  when: EmpireCondition,
): boolean {
  const test = when.test;
  switch (test) {
    case 'cityCountAtMost':
      return cityCount(state, playerId) <= when.value;
    case 'cityCountAtLeast':
      return cityCount(state, playerId) >= when.value;
    case 'authorityNegative':
      // Imported lazily through the function-level cycle documented at the top.
      return authorityReading(state, playerId) < 0;
    case 'authorityPositive':
      // The mirror, under the same recursion cut: an empire at exactly zero
      // satisfies neither arm, which is what "positive" and "negative" mean.
      return authorityReading(state, playerId) > 0;
    case 'happinessNegative':
      return happinessReading(state, playerId) < 0;
    case 'happinessNonnegative':
      return happinessReading(state, playerId) >= 0;
    case 'atWar':
      // **The register itself**, and nothing derived from it. `atWar` answers
      // *true* against the wild without looking (it has nothing to sign), so a
      // sweep of the seats asking that question would have opened The Arsenal
      // Law's forges on turn one and never closed them. A war is one row per
      // unordered pair, so "am I at war" is "does a row name me".
      //
      // `withEmpire` leaves out a war with an independent town (Tlaxcala).
      return state.wars.some(
        (war) =>
          (war.a === playerId || war.b === playerId) &&
          (when.withEmpire !== true || !isIndependentSeat(state, war.a === playerId ? war.b : war.a)),
      );
    case 'atPeace':
      // The exact complement, off the same register and therefore with the same
      // honesty: the wild has nothing to sign and is never in it, so a realm
      // that has burnt a hundred camps and declared on nobody is at peace here.
      return !state.wars.some((war) => war.a === playerId || war.b === playerId);
    case 'keepingRite': {
      // Through `cityRite`, the one reading of "what is this town keeping" —
      // the same predicate `CityScope`'s own `keepingRite` arm goes through, so
      // the gate and the scope cannot disagree about whether a fire is lit. A
      // comparison against `City.timed`'s absolute stamps, so the condition
      // closes on the turn the last rite's expiry passes and nothing ticks.
      for (const city of state.cities) {
        if (city.ownerId !== playerId) continue;
        if (cityRite(state, city) !== null) return true;
      }
      return false;
    }
    case 'atWarWithOpusBuilder':
      // The war register, narrowed to the rivals with a town raising the Opus.
      for (const war of state.wars) {
        if (war.a !== playerId && war.b !== playerId) continue;
        const rival = war.a === playerId ? war.b : war.a;
        if (opusCityOf(state, rival) !== null) return true;
      }
      return false;
    case 'rivalHoldsMoreTowns': {
      // Only the empires this one has met (the triage's reading 11), read from
      // the register `recordMeetings` writes, so the card says nothing about an
      // empire the player has not met. The wild is never in that register.
      const seat = playerById(state, playerId);
      if (!seat) return false;
      const own = cityCount(state, playerId);
      return seat.metSeats.some((other) => cityCount(state, other) > own);
    }
    case 'noMetEmpireAhead':
      // Batch DT6, The Directorate of Arms. The one reading, shared with the bots.
      return noMetEmpireAhead(state, playerId);
    case 'knowsUniqueTech':
      // Batch R3, The Kept Secret. The one reading, shared with the bots.
      return knowsUniqueTech(state, playerId);
    case 'technologyThisTurn':
      // The War Academies. An absolute turn, so the gate shuts when the turn
      // passes and nothing has to clear it.
      return playerById(state, playerId)?.technologyTurn === state.turn;
    default: {
      const unhandled: never = test;
      void unhandled;
      return false;
    }
  }
}

/**
 * **Does no empire this one has met know more technologies?** The reading behind
 * `EmpireCondition`'s `noMetEmpireAhead` (batch DT6, The Directorate of Arms), and
 * the one the bots ask too. It holds on a tie and while the seat has met nobody.
 */
export function noMetEmpireAhead(state: GameState, playerId: number): boolean {
  return !metRivals(state, playerId).some((rival) => knowsMoreTechs(state, playerId, rival.id));
}

/**
 * **Does this empire know a technology that no other empire knows?** The
 * reading behind `EmpireCondition`'s `knowsUniqueTech` (batch R3, The Kept
 * Secret), and the one the bots ask too, so the two cannot disagree.
 *
 * Every other real player counts (`realPlayers`), met or not: the user's
 * words are "no other empire has researched", which is a fact about the
 * world and not about whom the seat has met. Charter technologies are left
 * out, as `columnReached` leaves them out, because no rival can research
 * one. Walks the seat's own array, so no answer depends on a set's order.
 */
export function knowsUniqueTech(state: GameState, playerId: number): boolean {
  const seat = playerById(state, playerId);
  if (!seat) return false;
  const others = realPlayers(state).filter((player) => player.id !== playerId);
  for (const id of seat.techsResearched) {
    if (!isTechId(id) || isCharterTech(id)) continue;
    if (others.some((other) => other.techsResearched.includes(id))) continue;
    return true;
  }
  return false;
}

// --- why a card pays nothing now ---------------------------------------------

/**
 * **The gate that keeps a card from paying now** (batch SS10, part 2). The
 * orders screen prints "+0 now" on a card that pays yields but pays nothing
 * this turn, and under it the reason. This is the reason as data; the words
 * are `idleReasonWords` in `describers.ts`.
 *
 *   - `condition`: a `conditionRule`'s empire condition does not hold;
 *   - `noTown`: a clause paid in towns names a kind of town the empire has none of;
 *   - `noRoute`: a clause paid on trade routes, and the empire has no route of
 *     that crossing;
 *   - `noRouteEnd`: it has routes, but none starts, ends or touches the kind of
 *     town the clause names.
 */
export type CardIdleReason =
  | { kind: 'condition'; when: EmpireCondition }
  | { kind: 'noTown'; scope: CityScope }
  | { kind: 'noRoute'; crossing?: 'domestic' | 'international' }
  | { kind: 'noRouteEnd'; end: 'origin' | 'destination' | 'eitherEnd'; scope: CityScope };

/** True when one of these effects, or one inside a condition, pays a yield or a meter. */
function effectsPay(effects: readonly CardEffect[]): boolean {
  for (const effect of effects) {
    if (effect.kind === 'pays') return true;
    if (effect.kind === 'conditionRule' && effectsPay(effect.then)) return true;
  }
  return false;
}

/**
 * **Does this card pay yields or meters at all?** True when it carries a
 * `pays` clause, open or behind a condition. The orders screen asks it of a
 * card whose reading is empty: such a card pays nothing *now* ("+0 now"),
 * while a card with no `pays` clause is a rule that is simply in force.
 */
export function cardCanPay(id: CardId): boolean {
  return effectsPay(anyCardDef(id).effects);
}

/** The live routes of one empire, as their two ends, for one crossing or both. */
function routeEndsOf(
  state: GameState,
  playerId: number,
  crossing: 'domestic' | 'international' | undefined,
): { from: City; to: City }[] {
  const ends: { from: City; to: City }[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId || unit.trade === undefined) continue;
    const pair = routeCities(state, unit);
    if (pair === null) continue;
    if (crossing !== undefined && routeIsInternational(pair.from, pair.to) !== (crossing === 'international')) continue;
    ends.push(pair);
  }
  return ends;
}

/**
 * The closed gate of one `pays` clause, or null when it has none that can be
 * named. Only two shapes have one: a clause paid in a named kind of town, and
 * a clause paid on trade routes.
 */
function paysGate(state: GameState, playerId: number, effect: CardPaysEffect): CardIdleReason | null {
  if (effect.where === 'city' && effect.scope !== undefined) {
    return countCitiesAdmitted(state, playerId, effect.scope) === 0 ? { kind: 'noTown', scope: effect.scope } : null;
  }
  if (effect.where !== 'route') return null;
  const ends = routeEndsOf(state, playerId, effect.crossing);
  if (ends.length === 0) return effect.crossing === undefined ? { kind: 'noRoute' } : { kind: 'noRoute', crossing: effect.crossing };
  for (const end of ['origin', 'destination', 'eitherEnd'] as const) {
    const scope = effect[end];
    if (scope === undefined) continue;
    const met = ends.some(({ from, to }) => {
      const atFrom = cityScopeAdmits(state, from, scope, playerId);
      const atTo = cityScopeAdmits(state, to, scope, playerId);
      return end === 'origin' ? atFrom : end === 'destination' ? atTo : atFrom || atTo;
    });
    if (!met) return { kind: 'noRouteEnd', end, scope };
  }
  return null;
}

/** Collects the closed gate of every paying clause, and counts the ones with none. */
function closedGates(
  state: GameState,
  playerId: number,
  effects: readonly CardEffect[],
  out: { reasons: CardIdleReason[]; unexplained: number },
): void {
  for (const effect of effects) {
    if (effect.kind === 'conditionRule') {
      if (!effectsPay(effect.then)) continue;
      if (!askCondition(state, playerId, effect.when)) {
        out.reasons.push({ kind: 'condition', when: effect.when });
        continue;
      }
      closedGates(state, playerId, effect.then, out);
      continue;
    }
    if (effect.kind !== 'pays') continue;
    const reason = paysGate(state, playerId, effect);
    if (reason === null) out.unexplained += 1;
    else out.reasons.push(reason);
  }
}

/**
 * **Why this card pays nothing now**, for a card the caller already knows pays
 * nothing this turn. The first closed gate, in the card's own clause order.
 *
 * Null when the card pays nothing at all (a rule), and null when one of its
 * paying clauses is open, or closed for a reason no shape here can name. A
 * card that pays nothing although a clause is open is not explained by a gate,
 * so naming another clause's gate would be a guess.
 */
export function cardIdleReason(state: GameState, playerId: number, id: CardId): CardIdleReason | null {
  const out: { reasons: CardIdleReason[]; unexplained: number } = { reasons: [], unexplained: 0 };
  closedGates(state, playerId, anyCardDef(id).effects, out);
  if (out.unexplained > 0) return null;
  return out.reasons[0] ?? null;
}

/**
 * Does this town have the Magnum Opus at the front of its queue? Found by the
 * row's marker (`BuildingDef.endsTheGame`), never by name. The one reading
 * behind `CityScope`'s `raisingOpus`, `EmpireCondition`'s
 * `atWarWithOpusBuilder`, `CombatCondition`'s `vsOpusBuilder` and a grant's
 * `toOpus`.
 */
export function isRaisingOpus(city: City): boolean {
  const front = city.queue[0];
  if (front === undefined || front.kind !== 'building' || !isBuildingId(front.id)) return false;
  return buildingDef(front.id).endsTheGame === true;
}

/**
 * Does this town have a world wonder or the Magnum Opus at the front of its
 * queue? Read off the rows' markers (`BuildingDef.wonder`,
 * `BuildingDef.endsTheGame`), never their names. The reading behind the
 * `wonderProduction` tally (Magisterial batch MG4, Commission: The Wonder of
 * the Age), which `collectYields` asks as it banks a town's production, and
 * behind The Hired Garrison's lifted limit in `purchaseError` (`purchase.ts`,
 * which kept a private copy of it until Magisterial batch MG11).
 */
export function isRaisingWonderOrOpus(city: City): boolean {
  return isWonderOrOpusRow(city.queue[0]);
}

/** Is this queue row a world wonder or a Magnum Opus? */
export function isWonderOrOpusRow(front: QueueItem | undefined): boolean {
  if (front === undefined || front.kind !== 'building' || !isBuildingId(front.id)) return false;
  const def = buildingDef(front.id);
  return def.wonder === true || def.endsTheGame === true;
}

/**
 * **A fortified military unit** (Dominion batch D7): dug in, and of the land
 * military category, which is what the filter `{ category: 'military' }` says
 * and what the Dominion cards call "military units". Ships are left out, as
 * the triage's reading 10 leaves them out. The hex test `fortifiedUnit` and the
 * `fortifiedUnits` count both ask this.
 */
export function isFortifiedSoldier(unit: Unit): boolean {
  return unit.fortified !== undefined && unitDef(unit.type).category === 'military';
}

/** The names a row uses when it reads whether a piece is dug in. See `lawReadsTrenches`. */
const READS_A_TRENCH = /"(?:fortifiedUnits|fortifiedUnit|garrisonWatch)"/;

/** Whether one row names one of them. Rows are static data, so this is asked once a row. */
const TRENCH_ROWS = new WeakMap<CardEffect, boolean>();

function rowReadsTrench(effect: CardEffect): boolean {
  let held = TRENCH_ROWS.get(effect);
  if (held === undefined) {
    held = READS_A_TRENCH.test(JSON.stringify(effect));
    TRENCH_ROWS.set(effect, held);
  }
  return held;
}

/**
 * **Can this empire's law tell whether one of its pieces is dug in?** Only the
 * `fortifiedUnits` and `garrisonWatch` counts and the `fortifiedUnit` hex test read
 * `Unit.fortified` under a town's list, and each reads the pieces of the seat
 * whose law holds the row. So a piece that fortifies, or leaves its trench, changes
 * no reading unless its own owner holds such a row (`applyFortify`, `stepIsSeen`).
 * Most seats do not, and a bot fortifies a dozen times a turn.
 *
 * Remembered on the economy clock, because a law that changes announces. It looks
 * for the name anywhere in a row, so a row that nests the test deep inside it still
 * counts. The town-local rows join the empire's, since a rite or a belief may carry
 * one. `test/sim/stepSeen.test.ts` holds the data to two things this relies on: no
 * `conditionRule` gate reads a trench, since a closed gate is not in this list, and
 * no such row is paid on a route.
 */
export function lawReadsTrenches(state: GameState, playerId: number): boolean {
  return slateMemo(state, 'economy', 'lawReadsTrenches', String(playerId), () => {
    if (liveEffects(state, playerId).some(({ effect }) => rowReadsTrench(effect))) return true;
    return citiesOf(state, playerId).some((town) =>
      cityLocalEffects(state, town).some(({ effect }) => rowReadsTrench(effect)),
    );
  });
}

/**
 * **Does a fortified military unit of this empire stand on a hex?** The answer
 * `TileCondition`'s `fortifiedUnit` asks for, as a closure (Dominion batch D7).
 * The units are walked once, the first time it is asked, and the hexes are kept
 * for the life of the closure. A set read only for membership, so its order
 * decides nothing.
 */
function fortifiedHexTest(state: GameState, playerId: number): (tile: Tile) => boolean {
  let hexes: Set<number> | undefined;
  return (tile) => {
    if (hexes === undefined) {
      hexes = new Set<number>();
      for (const unit of state.units) {
        if (unit.ownerId !== playerId || !isFortifiedSoldier(unit)) continue;
        hexes.add(tileIndex(state.map, unit.col, unit.row));
      }
    }
    return hexes.has(tileIndex(state.map, tile.col, tile.row));
  };
}

/**
 * **The front of the town's queue is a row of this category** (Dominion batch
 * D7), and, for a unit, a unit the filter admits. Front of the queue only, as
 * `isRaisingOpus` reads it, because that is the row the town's hammers pay for.
 */
function isProducing(city: City, category: ProductionCategory, filter?: UnitFilter): boolean {
  const front = city.queue[0];
  if (front === undefined || queueCategory(front) !== category) return false;
  if (filter === undefined) return true;
  return front.kind === 'unit' && isUnitTypeId(front.id) && unitMatches(front.id, filter);
}

/** The thing a `producing` scope names, in a short label: "a military unit", "a wonder". */
function producingWords(scope: Extract<CityScope, { test: 'producing' }>): string {
  if (scope.category === 'wonder') return 'a wonder';
  if (scope.category === 'building') return 'a building';
  if (scope.class?.category === 'military') return 'a military unit';
  return 'a unit';
}

/**
 * This empire's town raising the Magnum Opus, or `null`. The first in
 * founding order (`citiesOf`), so a replay finds the same one.
 */
export function opusCityOf(state: GameState, playerId: number): City | null {
  for (const city of citiesOf(state, playerId)) {
    if (isRaisingOpus(city)) return city;
  }
  return null;
}

/**
 * The two meter readings.
 *
 * Named wrappers rather than bare calls so that the *one* place this module
 * reaches into `meters.ts` is greppable — that edge is the function-level half
 * of the cycle the docblock describes, and the recursion cut above is what makes
 * it safe to take.
 */
function authorityReading(state: GameState, playerId: number): number {
  return authorityOf(state, playerId);
}

/**
 * For a reader at rest the sum is kept on the economy clock, which is the clock
 * the lists under it use. Without that, one late decision added up the same
 * empire's happiness thousands of times (a third of a turn at turn 119). A
 * reading taken while an effect or a source is left out has its own entry, as
 * `restingCutRates` does. A reader inside a command or a phase gets a fresh sum.
 */
function happinessReading(state: GameState, playerId: number): number {
  if (restDepth === 0) return happinessOf(state, playerId);
  const cuts = [conditionDepth, meterDepth, rateDepth, foreignDepth, suppliesDepth, heldDepth, counterDepth, stapleDepth]
    .map((depth) => (depth > 0 ? '1' : '0'))
    .join('');
  return slateMemo(state, 'economy', 'happinessSum', `${playerId}:${cuts}`, () => happinessOf(state, playerId));
}

// --- city scopes ------------------------------------------------------------

/**
 * Is a mountain within `radius` hexes of this town? One hex by default — the
 * town's own and the ring of six.
 *
 * The default keeps the ring walk it has always taken, and a named radius takes
 * `isFrontierCity`'s walk instead (`wrappedDistance` over the board, so the seam
 * of a wrapping map is not a wall). Two paths rather than one because the ring
 * of six is what almost every caller asks for and a map sweep for it would be
 * thirty-seven tiles of arithmetic per city per refresh to answer a question six
 * lookups answer.
 */
function isMountainAdjacent(state: GameState, city: City, radius = 1): boolean {
  const tile = getTileAt(state.map, city.col, city.row);
  if (!tile) return false;
  if (tile.terrain === 'mountain') return true;
  if (radius <= 1) {
    for (const neighbour of neighborTiles(state.map, tileHex(tile))) {
      if (neighbour.terrain === 'mountain') return true;
    }
    return false;
  }
  const eye = tileHex(tile);
  for (const other of state.map.tiles) {
    if (other.terrain !== 'mountain') continue;
    if (wrappedDistance(state.map, eye, tileHex(other)) <= radius) return true;
  }
  return false;
}

/**
 * Does a hex touching this town's own — or its own — carry this improvement?
 *
 * `isMountainAdjacent`'s reach exactly, asked of the works rather than of the
 * ground: the ring of six plus the centre, because a town founded *on* a shrine
 * is not further from it than its neighbour is. See the scope's docblock for why
 * it is the ring and not the work radius.
 */
function hasAdjacentImprovement(state: GameState, city: City, improvement: ImprovementId): boolean {
  const tile = getTileAt(state.map, city.col, city.row);
  if (!tile) return false;
  if (tile.improvement === improvement) return true;
  for (const neighbour of neighborTiles(state.map, tileHex(tile))) {
    if (neighbour.improvement === improvement) return true;
  }
  return false;
}

/**
 * Is this town's own hex, or one of the six touching it, this terrain?
 *
 * `hasAdjacentImprovement`'s reach asked of the ground rather than of what has
 * been built on it, and `isMountainAdjacent`'s ring of six with the terrain
 * named by the row instead of baked in — the mountain reading keeps its own
 * function because its rows spell a radius and this one never will. The centre
 * counts, for the reason it counts in every member of the family: a town founded
 * *in* the sand is not further from the desert than its neighbour is.
 */
function isTerrainBeside(state: GameState, city: City, terrain: TerrainId): boolean {
  const tile = getTileAt(state.map, city.col, city.row);
  if (!tile) return false;
  if (tile.terrain === terrain) return true;
  for (const neighbour of neighborTiles(state.map, tileHex(tile))) {
    if (neighbour.terrain === terrain) return true;
  }
  return false;
}

/**
 * Does a great person's work stand on this town's hex or on one of the six
 * touching it? `hasAdjacentImprovement` asked of the *family*.
 *
 * The marker is `ImprovementDef.greatPerson` (presence is the marker), which is
 * exactly what `TileCondition`'s `greatWork` reads one scale down — so the two
 * questions about the same five improvements have one answer, and a sixth work
 * added the day a great admiral lands joins both without either being touched.
 */
function hasAdjacentGreatWork(state: GameState, city: City): boolean {
  const tile = getTileAt(state.map, city.col, city.row);
  if (!tile) return false;
  if (tile.improvement !== undefined && isGreatPersonWork(tile.improvement)) return true;
  for (const neighbour of neighborTiles(state.map, tileHex(tile))) {
    if (neighbour.improvement !== undefined && isGreatPersonWork(neighbour.improvement)) {
      return true;
    }
  }
  return false;
}

/**
 * **Does this building supply this voice in this town?** The one reading of
 * "a building that supplies a yield" (batch R2b,
 * `docs/plans/devotion-review-2026-10-28.md`). Since batch R2d every reader
 * that asks whether a building pays a voice asks this, and none keeps a
 * row-only copy:
 *
 *   · the `hasBuildingYielding` scope and the `buildingsSupplying` count;
 *   · the `pays` selector of a building share (`buildingMatchesYieldPercent`);
 *   · al-Khwārizmī's faith purchase of the buildings that supply science
 *     (`faithBankOpen`, `purchase.ts`).
 *
 * A building supplies a voice when either is true:
 *
 *   · **it belongs to that voice's category.** Six of the seven
 *     `BuildingCategory` words are yields, so every faith building supplies
 *     faith and every science building supplies science, whatever its row pays
 *     today. `military` names no voice and supplies nothing by itself;
 *   · **its package pays the voice**: more than nothing, summed over the row,
 *     the building's own lines and every line a card or a luxury puts on it in
 *     this town, with each line's scope asked now (`explainBuildingPackage`).
 *     So a Temple that a card makes pay science supplies science while the
 *     card's condition holds, and stops when it does not. A building the town
 *     does not hold has only its row in its package, so the purchase asks the
 *     category and the row.
 *
 * **The depth guard.** Reading a package can ask this function again: a
 * line's scope may be `hasBuildingYielding`, a share's selector may be `pays`,
 * and a building's own counted line may count `buildingsSupplying` (the
 * Cathedral School counts the buildings in its town that supply faith, itself
 * included). The second question is answered from the category and the row
 * alone (`buildingRowSupplies`) and never reads a package, so the reading
 * always ends. A package never reads a building share, because step 9 takes
 * the shares over the package and not the other way round.
 */
let suppliesDepth = 0;

export function buildingSupplies(
  state: GameState,
  city: City,
  id: BuildingId,
  voice: CityYieldKey,
): boolean {
  return buildingSuppliesFrom(state, city, id, voice);
}

function buildingSuppliesFrom(
  state: GameState,
  city: City,
  id: BuildingId,
  voice: CityYieldKey,
  readPayments?: BuildingPaymentReader,
): boolean {
  if (countsAsCategory(state, city, id, voice)) return true;
  if (suppliesDepth > 0) return buildingRowSupplies(id, voice);
  suppliesDepth += 1;
  try {
    // Several cards can ask about the same building during one HUD update.
    // A recursive or conditional reading sees a different set of effects.
    if (restDepth === 0 || conditionDepth || rateDepth || meterDepth || heldDepth) {
      return foldBuildingPackage(buildingPackage(state, city, id, readPayments))[voice] > 0;
    }
    const states = supplyDuringRead ??= new WeakMap();
    let towns = states.get(state);
    if (!towns) {
      towns = new WeakMap();
      states.set(state, towns);
    }
    let buildings = towns.get(city);
    if (!buildings) {
      buildings = new Map();
      towns.set(city, buildings);
    }
    let totals = buildings.get(id);
    if (!totals) {
      totals = foldBuildingPackage(buildingPackage(state, city, id, readPayments));
      buildings.set(id, totals);
    }
    return totals[voice] > 0;
  } finally {
    suppliesDepth -= 1;
  }
}

/**
 * **THE** question "can this town drink" — the board's answer, or a card's.
 *
 * The one predicate `cityScopeAdmits`' `freshwater` and `notFreshwater` arms go
 * through, and the only reader of the `freshwater` rule (Cistern Works). It is a
 * predicate rather than two copies of `cityTile(...).freshwater` precisely so
 * that a card declaring the fact cannot be true for one arm and false for its
 * mirror — a River Kings penalty that still bit a town the aqueducts had already
 * watered would be the two halves of one sentence disagreeing.
 *
 * It answers about a **town** and nothing wider: a hex's own fresh water is
 * `TileCondition`'s `freshwater` and the renewal's `requiresFreshwater`, and a
 * cistern in the town square does not water the third ring.
 *
 * Exported since the dry-settle ruling (2026-09-03), whose whole point is that
 * the growth channel asks *this* question and not a copy of it: a town the
 * Cistern Works have watered must stop paying the penalty on the same turn it
 * stops being a `notFreshwater` city, or the two halves of one sentence
 * disagree. What an **aqueduct** does is a different question with a different
 * reading (`cityIsWatered`, `buildingEffects.ts`) — it feeds the people, not the
 * fields, and deliberately does not answer this.
 */
export function cityHasFreshwater(state: GameState, city: City): boolean {
  if (tileHasFreshWater(state, cityTile(state.map, city))) return true;
  return cardCityRule(state, city.ownerId, 'freshwater');
}

/** Does this empire hold a card declaring this fact about its cities? */
function cardCityRule(state: GameState, playerId: number, rule: CityRuleId): boolean {
  return cardRuleHolds(state, playerId, rule);
}

/** Default reach of the `frontier` scope, in hexes. */
const FRONTIER_RADIUS = 3;

/**
 * Is another civilization's ground within `radius` of this town?
 *
 * Asked of `tileOwner`, which is the board's own answer, and it counts *any*
 * other seat including the wild's — the wild owns no ground, so in practice this
 * is "a rival's border is close". A sweep of the disc rather than of the map,
 * because a frontier is a local fact and the disc is 37 tiles at radius 3.
 */
function isFrontierCity(state: GameState, city: City, radius: number): boolean {
  const centre = getTileAt(state.map, city.col, city.row);
  if (!centre) return false;
  const eye = tileHex(centre);
  for (const tile of state.map.tiles) {
    const owner = tileOwnerPlayerId(state, tile.col, tile.row);
    if (owner === null || owner === city.ownerId) continue;
    if (wrappedDistance(state.map, eye, tileHex(tile)) <= radius) return true;
  }
  return false;
}

/**
 * **Is this building of this kind, for its owner's cards?** The row's own kinds
 * (`isBuildingOfCategory`), and under The Canons of the Holy Sepulchre
 * (`faithBoughtCountAsFaith`) a building bought with faith is a faith building
 * too. A wonder is not. A building that is a faith building already is one still,
 * so nothing counts twice.
 *
 * Every card question about a building that stands in a town asks this. A rule
 * about a building nobody has bought yet (a price, a production bonus) asks the
 * row alone. The bank is read first, because most buildings were never bought.
 */
export function countsAsCategory(
  state: GameState,
  city: City,
  id: BuildingId,
  category: BuildingCategory | CityYieldKey,
): boolean {
  if (isBuildingOfCategory(id, category)) return true;
  return (
    category === 'faith' &&
    buildingBank(city, id) === 'faith' &&
    !isWonder(id) &&
    cardBehaviorRule(state, city.ownerId, 'faithBoughtCountAsFaith')
  );
}

/**
 * **How many buildings of one shelf this town has raised.**
 *
 * One walk, two readers: `CountKind`'s `buildingsOfCategory` with
 * `within: 'city'` pays per house, and `CityScope`'s `buildingsOfCategory`
 * admits the town for having enough of them. They are the same question asked
 * for two purposes, and a second loop is exactly how a card that counts a
 * town's culture houses and a card that asks whether it keeps two would start
 * disagreeing about what a culture house is. The shelf is
 * `BuildingDef.category`, the one word every row declares.
 */
function buildingsOfCategoryIn(state: GameState, city: City, category: BuildingCategory, excludeWonders = false): number {
  let here = 0;
  // What the town holds (`townBuildings`, Expansionist batch E12), so a
  // building a card grants counts on its shelf.
  for (const id of townBuildings(state, city)) {
    if ((!excludeWonders || !isWonder(id)) && countsAsCategory(state, city, id, category)) here += 1;
  }
  return here + countsAsBuildings(state, city, category, here, excludeWonders);
}

/**
 * How many more buildings of a category a town counts for its owner's cards,
 * under the "counts as" and "counts twice" rules of the small playtest set.
 * Asked by the category count above and by the `buildingsSupplying` count, so
 * the two agree. `plain` is the count before these rules.
 *
 * - `faithAndGoldBuildingsPair`: a faith building counts as a gold building,
 *   and a gold building as a faith building.
 * - `publicWorksCountAsScience` and `militaryBuildingsCountAsScience`: each
 *   such building that is not a science building counts as one.
 * - `routesCountAsGoldBuildings` (The Colleganza): each running route that
 *   leaves the town counts as a gold building. It is added before the
 *   doubling, so under The Arte di Calimala a route counts twice as well. The
 *   purchase rules do not see it (`atTheCounter`).
 * - `goldBuildingsCountTwice`: the gold count is doubled, after the pairing, in
 *   the towns the rule's `scope` admits (The Arte di Calimala's four largest).
 * - `capitalCultureBuildingsCountTwice` (The New Rome): the culture count is
 *   doubled in the capital.
 *
 * `excludeWonders` leaves the wonders out of these extras too, for a count that
 * leaves them out.
 */
function countsAsBuildings(state: GameState, city: City, category: BuildingCategory | CityYieldKey, plain: number, excludeWonders = false): number {
  if (category === 'culture') return plain > 0 && cultureCountsTwiceIn(state, city) ? plain : 0;
  if (category !== 'gold' && category !== 'faith' && category !== 'science') return 0;
  const owner = city.ownerId;
  // A building that is already of the asked kind is in the plain count, so a
  // row of two kinds (the Gymnasium is science and military) is not counted a
  // second time here.
  const ofCategory = (wanted: BuildingCategory): number =>
    townBuildings(state, city).filter((id) => (!excludeWonders || !isWonder(id)) && countsAsCategory(state, city, id, wanted) && !countsAsCategory(state, city, id, category)).length;
  let extra = 0;
  if (category === 'science') {
    if (cardBehaviorRule(state, owner, 'publicWorksCountAsScience')) {
      extra += townBuildings(state, city).filter((id) => (!excludeWonders || !isWonder(id)) && isPublicWork(id) && !isBuildingOfCategory(id, 'science')).length;
    }
    if (cardBehaviorRule(state, owner, 'militaryBuildingsCountAsScience')) extra += ofCategory('military');
    return extra;
  }
  if (cardBehaviorRule(state, owner, 'faithAndGoldBuildingsPair')) extra += ofCategory(category === 'gold' ? 'faith' : 'gold');
  if (category === 'gold' && counterDepth === 0 && cardBehaviorRule(state, owner, 'routesCountAsGoldBuildings')) {
    extra += countRoutesAt(state, city, 'departing');
  }
  if (category === 'gold' && cardCityRuleAt(state, city, 'goldBuildingsCountTwice')) extra += plain + extra;
  return extra;
}

/** **Does each culture building of this town count twice for its owner's cards?** The New Rome, in a capital. */
function cultureCountsTwiceIn(state: GameState, city: City): boolean {
  return (
    cardBehaviorRule(state, city.ownerId, 'capitalCultureBuildingsCountTwice') &&
    cardCapitalIds(state, city.ownerId).includes(city.id)
  );
}

/**
 * **How many of this named building a town counts for its owner's cards**: one
 * if the town holds it, or two for a culture building in the capital under The
 * New Rome. The `buildingsOfKind` count's reading.
 */
function heldKindCount(state: GameState, city: City, id: BuildingId): number {
  if (!townHoldsBuilding(state, city, id)) return 0;
  return isBuildingOfCategory(id, 'culture') && cultureCountsTwiceIn(state, city) ? 2 : 1;
}

/**
 * **How deep the purchase rules are in a scope question.** Above zero while
 * `atTheCounter` runs, and `countsAsBuildings` then leaves out the routes The
 * Colleganza counts as gold buildings. The card gives no purchase rights (the
 * build list of 2026-12-16), so The Flying Money's discount and its shut
 * treasuries read the town's real buildings. A counter rather than a flag,
 * as `conditionDepth` is, so a nested question cannot clear it early.
 */
let counterDepth = 0;

/** `cityScopeAdmits`, asked for a purchase rule. See `counterDepth`. */
function atTheCounter(state: GameState, city: City, scope: CityScope): boolean {
  counterDepth += 1;
  try {
    return cityScopeAdmits(state, city, scope);
  } finally {
    counterDepth -= 1;
  }
}

/**
 * **How many of this town's worked hexes satisfy that condition.**
 *
 * The one reading behind `CityScope`'s two working scopes, and it is
 * `workedUnimprovedTiles`' loop with the condition handed in rather than spelled
 * out: `City.workedTiles` is the assignment itself, so the answer moves the turn
 * a governor moves a citizen, and `tileConditionHolds` is what decides whether
 * the hex counts — so "working a quarry" means here exactly what "+1⚒ on every
 * quarry hex" means one ledger down, `improvementCountsAs` and all.
 *
 * The ring is deliberately **not** handed in: a `beside` asked of a worked hex
 * would need this town's map walk on every citizen of every town every refresh,
 * and no card asks it. A condition that wants the neighbours answers no here,
 * which is that member's own stated bargain.
 */
function worksHolding(state: GameState, city: City, on: TileCondition): number {
  let total = on.test === 'greatWork' ? ghostWorksInTown(state, city) : 0;
  // The board's own answers for the tests a tile cannot answer alone
  // (Expansionist batch E3; Dominion batch D7), taken once for the walk.
  const ground = groundFactsFor(state, city.ownerId);
  for (const cell of city.workedTiles) {
    const tile = getTileAt(state.map, cell.col, cell.row);
    // The clock is handed in because this caller has one — `standingSince` is
    // the one condition that needs it, and a walk that had no state would answer
    // no there rather than lie.
    if (tile && tileConditionHolds(tile, on, undefined, undefined, state.turn, ground)) total += 1;
  }
  return total;
}

/**
 * **The town The Two Capitals would add** (batch DT17): this empire's largest town
 * besides its capital, by citizens. On a tie the first in `state.cities` order
 * wins, which is the older town. `undefined` for a seat with fewer than two towns.
 *
 * It does not ask whether the seat holds the rule, so a bot can price the card
 * before it holds it. A puppet and a captured town count, because the card says
 * "town" and names no exception.
 */
export function secondCapitalCity(state: GameState, playerId: number): City | undefined {
  const capital = capitalCityOf(state, playerId);
  if (capital === undefined) return undefined;
  let second: City | undefined;
  for (const city of state.cities) {
    if (city.ownerId !== playerId || city.id === capital.id) continue;
    // Strictly larger, so the earlier town keeps a tie.
    if (second === undefined || city.population > second.population) second = city;
  }
  return second;
}

/**
 * **Is this town one of its owner's `most` largest?** (`amongLargest`.) By real
 * citizens, and on a tie the first in `state.cities` order wins, which is the
 * older town, as in `secondCapitalCity`. It counts the towns ahead of this one
 * and keeps no memo, because one ask is one short walk.
 */
function amongLargestTowns(state: GameState, city: City, most: number): boolean {
  let ahead = 0;
  let passed = false;
  for (const other of state.cities) {
    if (other.id === city.id) {
      passed = true;
      continue;
    }
    if (other.ownerId !== city.ownerId) continue;
    if (other.population > city.population || (!passed && other.population === city.population)) ahead += 1;
  }
  return ahead < most;
}

/**
 * **Which towns count as this empire's capital for its Orders, Doctrines and beliefs** (batch
 * DT17, The Two Capitals; the triage's reading 33). The true capital, then the second
 * town while the `secondCapital` rule holds. Empty for a seat with no town.
 *
 * It is derived on every ask and stores nothing, so it cannot go stale: when
 * another town overtakes the second, the next fold pays the new one. It keeps no
 * memo, because one ask costs two short walks of `state.cities`.
 *
 * The rule is asked through the law. A scope asked while a condition is being
 * evaluated reads the law under `conditionDepth`, and that walk asks no condition,
 * so the two cannot recurse.
 *
 * **Only an Order, a Doctrine or a belief reaches the second town, and the row says
 * so.** Beliefs joined on 2026-12-25 (the user, for The League of Cities). The
 * scope evaluator has no idea which card a scope came from, and a scope is asked
 * from dozens of places. So the words in the data decide. `capital`, `notCapital`
 * and `where: 'capital'` mean this list, and only those three may write
 * them plainly. Every other row (a wonder, a building's site, a government, a leader,
 * a legacy, a luxury) uses `trueCapital` or `notTrueCapital` instead.
 * The data test rejects the plain forms everywhere else.
 *
 * **What reads this:**
 *   - the `capital` and `notCapital` scope tests (`cityScopeAdmits`);
 *   - both `where: 'capital'` checks (`explainCardCityYields`,
 *     `explainBuildingPackage`);
 *   - the `capitalPopulation` count, unless the row names `trueCapital`.
 *
 * **What keeps to the true capital (`capitalCityOf`):**
 *   - the `trueCapital` and `notTrueCapital` scopes;
 *   - the `capitalTerritory` combat condition and the `capitalGreatWorks` scale, which
 *     no Order or Doctrine reads today (the same test pins this);
 *   - a one-time `toCapital` grant, because one grant has one place to land;
 *   - a `periodicMuster`;
 *   - the `notConnected` scope, because only the true capital is always connected;
 *   - the palace, `explainAuthority`'s ladder and every reader outside the cards.
 */
export function cardCapitalIds(state: GameState, playerId: number): number[] {
  const capital = capitalCityOf(state, playerId);
  if (capital === undefined) return [];
  if (!cardBehaviorRule(state, playerId, 'secondCapital')) return [capital.id];
  const second = secondCapitalCity(state, playerId);
  return second === undefined ? [capital.id] : [capital.id, second.id];
}

/**
 * Does a scoped effect land in this city? Absent scope means every city.
 *
 * `scopeAdmits` in `resourceEffects.ts` widened from two words to a shape — one
 * evaluator for every scope a card can name, so a new scope is one arm here and
 * nothing in the card that wanted it.
 */
export function cityScopeAdmits(
  state: GameState,
  city: City,
  scope?: CityScope,
  viewerId?: number,
): boolean {
  if (!scope) return true;
  const test = scope.test;
  switch (test) {
    case 'coastal':
      return isCoastalCity(state, city);
    case 'freshwater':
      // Through the one predicate, so a card that declares the fact (Cistern
      // Works) and the river that supplies it are one answer. See it.
      return cityHasFreshwater(state, city);
    case 'notFreshwater':
      return !cityHasFreshwater(state, city);
    case 'riverside':
      // The centre's own hex and the **mask itself**, never the derived
      // `freshwater` beside it: a river is an edge, a lake is not, and a card in
      // the law may declare the drinking and may not dig a river. See the scope.
      return cityTile(state.map, city).riverEdges !== 0;
    case 'mountainAdjacent':
      return isMountainAdjacent(state, city, scope.radius);
    case 'adjacentImprovement':
      return hasAdjacentImprovement(state, city, scope.improvement);
    case 'adjacentGreatWork':
      // The same ring of six and the same hex, asked of the improvement table's
      // own marker rather than of a name — so a sixth work joins for free.
      return hasAdjacentGreatWork(state, city);
    case 'onResourceKind': {
      // The centre's own hex, exactly as `onTerrain` is: where the settler
      // stopped, not what the borders later took in.
      const seat = cityTile(state.map, city);
      if (seat.resource === undefined) return false;
      return resourceDef(seat.resource).kind === scope.kind;
    }
    case 'queueHolds': {
      // The **front row**, because a city has one basket and it pays for
      // `queue[0]`: a wonder standing second is a plan rather than a building
      // site. Sorted through `queueCategory`, the one place a row is told what
      // it is, exactly as `EmpireCondition`'s arm does it one scale out.
      const front = city.queue[0];
      if (front === undefined || queueCategory(front) !== scope.category) return false;
      // And the narrowing to one row (Devotion batch DV3, The Rising Nave's
      // Cathedral and Magnum Opus), as the empire condition reads it.
      if (scope.building !== undefined && front.id !== scope.building) return false;
      return true;
    }
    case 'queueDepth':
      // The rows themselves, and nothing about them. `queueHolds` above asks
      // what is at the front and this asks how long the list is — the Vizier's
      // works list, which is worth something because it is planned and not
      // because of what is on it.
      return city.queue.length >= scope.atLeast;
    case 'frontier':
      return isFrontierCity(state, city, scope.radius ?? FRONTIER_RADIUS);
    case 'captured':
      return city.captured;
    case 'notCaptured':
      // The Universal Monarchy's founded towns (Dominion batch D4).
      return !city.captured;
    case 'foundedSince':
      // The Universal Monarchy's "from now on" (batch DT1). Two absolute turns
      // compared, so nothing ticks.
      return city.foundedTurn >= doctrineTakenTurn(state, city.ownerId, scope.doctrine);
    case 'puppet':
      // **Presence is the state** (`City.puppet`), so the question is asked of
      // the key and never of `captured`: a conquest the captor annexed is a
      // province and owes no tribute, and it is `captured` forever.
      return city.puppet === true;
    case 'rivalCapital':
      // The Captured Marvel's institution (Dominion batch D11): the town was
      // founded as another empire's capital. The holder's own first town never
      // admits, even taken back.
      return city.originalCapitalOf !== undefined && city.originalCapitalOf !== city.ownerId;
    case 'capital':
      return cardCapitalIds(state, city.ownerId).includes(city.id);
    case 'trueCapital':
      // The Two Capitals speaks for Orders and Doctrines only (batch DT17). See
      // `cardCapitalIds`.
      return capitalCityOf(state, city.ownerId)?.id === city.id;
    case 'notTrueCapital':
      return capitalCityOf(state, city.ownerId)?.id !== city.id;
    case 'notCapital':
      // The negation asked of the same answer, rather than of a second lookup:
      // a realm with no capital at all (none founded yet) has no city standing
      // here to ask about either, so the two arms cannot disagree.
      return !cardCapitalIds(state, city.ownerId).includes(city.id);
    case 'onHills':
      // The centre's own hex, exactly as `onTerrain` is. Hills are an overlay
      // and never a terrain — see the scope.
      return cityTile(state.map, city).hills;
    case 'populationAtLeast':
      // The size the cards read (The Lustrum), unless the row asks the real one.
      return (scope.trueSize === true ? city.population : cardTownSize(state, city)) >= scope.value;
    case 'populationAtMost':
      // Inclusive, exactly as its mirror is: "size 4 or less" reaches a town of
      // four, which is what the printed words say.
      return (scope.trueSize === true ? city.population : cardTownSize(state, city)) <= scope.value;
    case 'amongLargest':
      return amongLargestTowns(state, city, scope.most);
    case 'holding': {
      // Asked across all three kinds, because a card may name a bonus resource
      // and a luxury in one breath (Quarrymen's Guild: stone or marble).
      for (const kind of RESOURCE_KINDS) {
        const held = cityResources(state, city, kind);
        if (scope.resources.some((id) => held.includes(id))) return true;
      }
      return false;
    }
    case 'holdingCategory': {
      const held = cityResources(state, city, scope.category as ResourceKind);
      return held.length > 0;
    }
    case 'hasBuilding': {
      // What the town holds (`townHoldsBuilding`, Expansionist batch E12), so
      // a town The Cura Aquarum gives an Aqueduct is a town with an Aqueduct
      // to every card that asks.
      if (!townHoldsBuilding(state, city, scope.building)) return false;
      if (scope.standingTurns === undefined) return true;
      // **The stamp, through the one reading** (`buildingAge`, `state.ts`): an
      // absolute turn subtracted from this one, so nothing ticks. A row on the
      // shelf with no stamp cannot be shown to be old enough and admits nothing.
      // A building a card grants was never raised, so it has no stamp either.
      const age = buildingAge(state, city, scope.building);
      return age !== undefined && age >= scope.standingTurns;
    }
    case 'keepingRite':
      // Through `cityRite`, the one reading of what a town is keeping — itself
      // a comparison against `City.timed`'s absolute stamps, so the lamp goes
      // out on the turn the rite's own expiry passes and nothing ticks.
      return cityRite(state, city) !== null;
    case 'notKeepingRite':
      // The mirror through the same reading, `notCapital`'s construction: two
      // halves of one card asked of one answer cannot both be true of one town.
      return cityRite(state, city) === null;
    case 'buildingsOfCategory':
      // The shelf counted through the one walk `CountKind`'s own
      // `buildingsOfCategory` takes, so a card paid *per* culture house and a
      // card admitted *for having* two of them count the same houses.
      return buildingsOfCategoryIn(state, city, scope.category) >= scope.atLeast;
    case 'workingImprovement': {
      // **The assignment, not the borders** — `City.workedTiles`, so the line
      // moves the turn a governor moves a citizen. Asked through the hex's own
      // predicate, so a variant row that `countsAs` a quarry is a quarry here.
      //
      // The work's age, where the row names one (Scientific batch S5, The Long
      // Inheritance), is `workingGreatWork`'s composite below: `all` of "is one
      // of these works" and "has stood this long".
      const works: TileCondition = { test: 'anyImprovement', improvements: scope.improvements };
      const on: TileCondition =
        scope.standingTurns === undefined
          ? works
          : { test: 'all', of: [works, { test: 'standingSince', turns: scope.standingTurns }] };
      return worksHolding(state, city, on) >= (scope.atLeast ?? 1);
    }
    case 'workingTiles':
      // `workingImprovement` with any hex condition: the same walk of the
      // worked hexes, asked through the hex's own predicate.
      return worksHolding(state, city, scope.on) >= (scope.atLeast ?? 1);
    case 'workingGreatWork': {
      // The family rather than the rows, off the improvement table's own marker
      // — so the sixth work joins for free. See the scope.
      //
      // **And its age, where the row names one**, said as the composite the hex
      // vocabulary already has rather than as a second walk: a work old enough
      // is `all` of "is a master's work" and "has stood this long", which is how
      // every other narrowing on a hex composes.
      const on: TileCondition =
        scope.standingTurns === undefined
          ? { test: 'greatWork' }
          : {
              test: 'all',
              of: [{ test: 'greatWork' }, { test: 'standingSince', turns: scope.standingTurns }],
            };
      return worksHolding(state, city, on) >= (scope.atLeast ?? 1);
    }
    case 'hasWonder':
      // The class the data declares (`isWonder`), the same declaration
      // `CountKind`'s `wonders` counts — so a card that counts a town's marvels
      // and a card that admits it for holding one read one shelf. A boolean, so
      // three marvels admit it once. `age` keeps the wonders of one age, by the
      // technology that opens each (The Registan), and a work has no age.
      if (scope.age !== undefined) {
        return city.buildings.some((id) => isWonder(id) && buildingTechAge(id) === scope.age);
      }
      return (
        city.buildings.some((id) => isWonder(id)) ||
        // The Peregrini: a great person's work in the town's borders is a wonder for the cards.
        (cardActionRule(state, city.ownerId, 'worksAreWonders') && realWorksHeld(state, city.ownerId, city) > 0)
      );
    case 'hasEmpireBuilding': {
      // The marker and **not** `oneOfAKind`, which is that marker *or* a wonder:
      // the Opus declares itself an empire building and a marvel does not, and a
      // card that said "an empire building" and quietly admitted every town with
      // a Pyramid in it would be paying for a class nobody chose. `hasWonder` is
      // the other class and asks the other declaration. A boolean, so a town
      // holding a Forum and a Bourse is admitted once.
      return city.buildings.some(isEmpireBuilding);
    }
    case 'hasBuildingYielding':
      // A building in the town that supplies the voice (`buildingSupplies`:
      // its category, or its package). `wonder: true` is Hero of Alexandria's
      // half. Over what the town holds (`townBuildings`, Expansionist batch E12).
      return townBuildings(state, city).some(
        (id) =>
          (scope.wonder !== true || isWonder(id)) &&
          buildingSupplies(state, city, id, scope.yields),
      );
    case 'onTerrain':
      // The centre's own hex and nothing wider. See the scope's docblock.
      return cityTile(state.map, city).terrain === scope.terrain;
    case 'terrainBeside':
      // The centre and the ring of six — `hasAdjacentImprovement`'s reach asked
      // of the ground, and never a border: what a town is *at the edge of* is
      // fixed the day the settler stops, where `terrainInBorders` moves with
      // culture. Petra's desert.
      return isTerrainBeside(state, city, scope.terrain);
    case 'terrainInBorders': {
      // What the *borders* have taken in, which is a different question from
      // what the centre stands on and from what touches it. `ownedTiles` is the
      // board's own answer, so a hex that changes hands changes this with it.
      //
      // `atLeast` (Expansionist batch E9, The Mountain Schools; the triage's
      // reading 15): so many such hexes, worked or not. Absent, one.
      const wanted = Math.max(1, scope.atLeast ?? 1);
      let found = 0;
      for (const tile of ownedTiles(state, city)) {
        if (tile.terrain !== scope.terrain) continue;
        found += 1;
        if (found >= wanted) return true;
      }
      return false;
    }
    case 'hasImprovement': {
      // `terrainInBorders` asked of what has been *built* rather than of the
      // ground, over the same sweep and for its reason: the quarry three hexes
      // out is this town's quarry, and the one over the border is not.
      //
      // Asked through `workIsRow`, the one reading the tile test `improvement`
      // also asks (Scientific batch S5), so a variant row counts as its base
      // and a work that stands in for an Academy under The Studium Generale
      // counts as one here too.
      const standsIn = worksStandInFor(state, city.ownerId);
      return ownedTiles(state, city).some((tile) => workIsRow(tile, scope.improvement, standsIn));
    }
    case 'garrisoned':
      // Through the one sweep that answers "who is standing in this town"
      // (`garrisonOf`, which `CountKind`'s `garrison` counts), so a card that
      // asks whether there is a garrison and a card that counts one cannot
      // disagree. Boolean, so three spearmen admit it once.
      return garrisonOf(state, city).length > 0;
    case 'garrisonRank':
      // The Fabricae (Dominion batch D2): the same sweep, and one of the units
      // in it holds the rank. An Elite holds Veteran too.
      return garrisonOf(state, city).some((unit) => holdsRank(unit, scope.rank));
    case 'celebrating':
      return townCelebrates(state, city, scope.project);
    case 'patronTown':
      return viewerId !== undefined && independentAt(state, city.id)?.patron === viewerId;
    case 'independentTown':
      return independentAt(state, city.id) !== undefined;
    case 'generalPresent':
      // The Bakufu (Dominion batch D4): a great general on the town's own hex.
      return generalPresent(state, city);
    case 'connected': {
      // The capital is always a connected town (the user's ruling of
      // 2026-12-19). The gold ledger's list leaves it out, because the capital
      // pays no connection gold, so it is asked first here.
      if (capitalCityOf(state, city.ownerId)?.id === city.id) return true;
      // The other towns: those that hold their owner's established trading post,
      // the list the gold ledger pays by (`connectedCities`, `routes.ts`).
      if (connectedCityIds(state, city.ownerId).includes(city.id)) return true;
      // The Pilgrim Roads (small set): a town that follows its owner's religion
      // counts as connected, for cards only.
      if (!cardBehaviorRule(state, city.ownerId, 'faithfulTownsCountAsConnected')) return false;
      return cityScopeAdmits(state, city, { test: 'ownersFaith', keeps: true });
    }
    case 'publicWorksAtLeast':
      return publicWorksInTown(state, city) >= scope.atLeast;
    case 'nearCapital': {
      // Empire Without End: the capital is not admitted; the reach lengthens
      // the range (`townsInRange`, the one reading of a range of towns).
      const capital = capitalCityOf(state, city.ownerId);
      if (capital === undefined || capital.id === city.id) return false;
      return townsInRange(state, city.ownerId, capital, scope.range).some((town) => town.id === city.id);
    }
    case 'notConnected':
      // All Roads Lead to Rome (batch DT6). The capital is a connected town and
      // is never charged (reading 7), so it does not admit. The trading posts
      // only: The Pilgrim Roads does not reach this scope.
      return (
        capitalCityOf(state, city.ownerId)?.id !== city.id &&
        !connectedCityIds(state, city.ownerId).includes(city.id)
      );
    case 'newest': {
      // **Founding order**, which is `state.cities`' own order and the order
      // every other sweep in the simulation walks: the last entry this empire
      // owns is the newest town it holds. Asked of the town's *owner* rather
      // than of a viewer, exactly as `capital` is — a scope is a question about
      // whose realm this town belongs to, and a card read of somebody else's
      // city means that empire's newest.
      let newest: number | null = null;
      for (const town of state.cities) {
        if (town.ownerId === city.ownerId) newest = town.id;
      }
      return newest !== null && newest === city.id;
    }
    case 'follows': {
      // **"This town follows the religion this belief belongs to."** Since the
      // 2026-08-28 ruling a follower belief only ever reaches a town through
      // `followerBeliefEffects`, which pushes it into the live list of a city
      // that already follows the faith — so the subject the scope used to need a
      // `viewerId` for is the town in hand, and the clause is true by
      // construction there. Read of any other card it asks the only question
      // left with no religion named: does this place keep a faith at all.
      //
      // **Unless a reader names itself.** Cuius Regio is the first card whose
      // own text says *your* religion, and a viewer is how it says so: the town
      // must keep one of the faiths this empire is paid by (`heldReligions` —
      // the holy city's, so a conquered shrine moves the sentence with it).
      // Optional rather than required, because the follower pool has a town in
      // hand and no reader at all; absent is the wider reading above.
      if (viewerId === undefined) return cityReligion(city) !== null;
      const kept = cityReligion(city);
      if (kept === null) return false;
      return heldReligions(state, viewerId).some((religion) => religion.id === kept);
    }
    case 'all': {
      // Recursion into the same evaluator, which is the whole reason the
      // composite is a scope rather than a second field on every effect. The
      // viewer travels with it: a conjunction of "follows me" and "on the coast"
      // must mean the same "me" in both halves.
      for (const inner of scope.of) {
        if (!cityScopeAdmits(state, city, inner, viewerId)) return false;
      }
      return true;
    }
    case 'any': {
      // `all` inverted, and the viewer travels with it for that composite's
      // reason exactly. An empty list admits nothing — "any of none" — which is
      // the honest reading and the one that makes a mistyped row silent rather
      // than universal.
      for (const inner of scope.of) {
        if (cityScopeAdmits(state, city, inner, viewerId)) return true;
      }
      return false;
    }
    case 'routeEndsHere': {
      // **One walk in the leaf, and a comparison here.** `countRoutesAt`
      // (`routes.ts`) is the only place trade routes are counted at a town, so
      // the predicate this scope started as and the tally it is now cannot
      // drift apart — and neither can it drift from `CountKind`'s
      // `foreignTradeRoutes` narrowed to a town, which asks the same function
      // the other way round.
      //
      // A row naming neither threshold is the yes-or-no every card written
      // before batch C5 meant: one or more. `atMost` is the negation (The
      // League of Cities' towns that send nothing out) and is asked as well as
      // `atLeast`, not instead of it, so a row carrying both means the band.
      //
      // **And what the far end must be**, where the row says so (batch C8). The
      // scope goes down as a predicate rather than as data, because `routes.ts`
      // is a leaf and cannot import the evaluator that answers a scope. A far-end
      // scope that asked a route question of its own would walk the board once
      // per route per town, so it is refused here instead — no row writes one,
      // and refusing is cheaper to reason about than a depth counter.
      const farEnd = scope.farEnd;
      const admits =
        farEnd === undefined
          ? undefined
          : (other: City): boolean =>
              farEnd.test === 'routeEndsHere'
                ? false
                : cityScopeAdmits(state, other, farEnd, viewerId);
      const found = countRoutesAt(
        state,
        city,
        scope.direction ?? 'arriving',
        scope.crossing,
        admits,
      );
      if (found < (scope.atLeast ?? (scope.atMost === undefined ? 1 : 0))) return false;
      return scope.atMost === undefined || found <= scope.atMost;
    }
    case 'holdsPost':
      // **Whose house** is the empire reading the card — the same `viewerId` a
      // follower belief is admitted by, and the reason the parameter exists. A
      // caller that does not name one is asking about the town's own owner,
      // which is the only honest default: a scope with nobody behind it cannot
      // mean "mine".
      //
      // `cityPostPays` rather than `cityHoldsPost`, so war and a blockade
      // suspend every line written on the scope at once. See the scope.
      return cityPostPays(state, city, viewerId ?? city.ownerId);
    case 'allyTown':
      // The Paper Road: an ally of the empire that reads the card. With no
      // viewer there is no ally to ask about.
      return viewerId !== undefined && areAllies(state, viewerId, city.ownerId);
    case 'markedBy':
      // The Heartland (Expansionist batch E5): the card's mark, set by the
      // empire that holds the town now. See the scope.
      return (city.markedBy ?? []).some((mark) => mark.card === scope.card && mark.owner === city.ownerId);
    case 'projectionCity':
      return state.players[city.ownerId]?.work?.projection?.cityId === city.id;
    case 'raisingOpus':
      return isRaisingOpus(city);
    case 'producing':
      return isProducing(city, scope.category, scope.class);
    case 'avoidsGrowth':
      // The Breadbasket (Expansionist batch E6): the owner's own instruction,
      // and nothing else. See the scope.
      return city.avoidGrowth === true;
    case 'ownerAtWar':
      // The register itself, as `EmpireCondition`'s `atWar` reads it: the wild
      // is never in it, so a war on barbarians does not count. See the scope.
      return state.wars.some((war) => war.a === city.ownerId || war.b === city.ownerId);
    case 'holyCity':
      return isHolyCityOf(state, city, viewerId ?? city.ownerId);
    case 'ownersFaith': {
      // A seat without a holy city uses the majority religion of its capital.
      const kept = cityReligion(city);
      const held = heldReligions(state, city.ownerId);
      const capital = held.length === 0 ? capitalCityOf(state, city.ownerId) : undefined;
      const follows = kept !== null && (capital ? cityReligion(capital) === kept : held.some((religion) => religion.id === kept));
      return follows === scope.keeps;
    }
    default: {
      const unhandled: never = test;
      void unhandled;
      return true;
    }
  }
}

/** What a scope says about where a line landed, for the label. */
/** A hex condition in a word or two, for `scopeNote`'s short labels. */
function shortTileNote(on: TileCondition): string {
  switch (on.test) {
    case 'tended':
      return 'tended';
    case 'improved':
      return 'improved';
    case 'unimproved':
      return 'wild';
    case 'any':
      return on.of.map(shortTileNote).join(' or ');
    case 'all':
      return on.of.map(shortTileNote).join(' ');
    default:
      return on.test;
  }
}

function scopeNote(scope?: CityScope): string | null {
  if (!scope) return null;
  const test = scope.test;
  switch (test) {
    case 'connected':
      return 'connected';
    case 'notConnected':
      return 'not connected';
    case 'coastal':
      return 'coastal city';
    case 'freshwater':
      return 'fresh water';
    case 'notFreshwater':
      return 'no fresh water';
    case 'riverside':
      return 'on a river';
    case 'mountainAdjacent':
      return scope.radius !== undefined && scope.radius > 1
        ? `mountain within ${scope.radius}`
        : 'mountain hold';
    case 'adjacentImprovement':
      return `beside a ${improvementDef(scope.improvement).name.toLowerCase()}`;
    case 'adjacentGreatWork':
      return "beside a great person's work";
    case 'onResourceKind':
      return `settled on ${scope.kind}`;
    case 'queueHolds': {
      // One named row (Devotion batch DV3): "building a Cathedral", "building
      // the Magnum Opus". A name that starts with "The" keeps its own article.
      if (scope.building !== undefined) {
        const name = buildingDef(scope.building).name;
        if (/^The /.test(name)) return `building ${name.replace(/^The /, 'the ')}`;
        return `building ${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;
      }
      return `building a ${scope.category}`;
    }
    case 'queueDepth':
      return `${scope.atLeast} things queued`;
    case 'frontier':
      return 'near a rival';
    case 'captured':
      return 'captured city';
    case 'notCaptured':
      return 'founded city';
    case 'foundedSince':
      return 'founded since';
    case 'puppet':
      return 'puppet';
    case 'rivalCapital':
      return "founded as a rival's capital";
    case 'capital':
    case 'trueCapital':
      return 'capital';
    case 'notCapital':
    case 'notTrueCapital':
      return 'not the capital';
    case 'onHills':
      return 'hill city';
    case 'populationAtLeast':
      return `size ${scope.value}+`;
    case 'populationAtMost':
      return `size ${scope.value} or less`;
    case 'amongLargest':
      return `one of the ${scope.most} largest`;
    case 'holding':
      return scope.resources.map((id) => resourceDef(id).name).join('/');
    case 'holdingCategory':
      return `${scope.category} seam`;
    case 'hasBuilding':
      // The term joins the label where the row names one, so a hover on The Long
      // Study's culture says which library it was paid for — a label that read
      // "library" for a clause only the old ones satisfy is the hover lying.
      return scope.standingTurns === undefined
        ? buildingDef(scope.building).name.toLowerCase()
        : `${buildingDef(scope.building).name.toLowerCase()}, ${scope.standingTurns}+ turns`;
    case 'keepingRite':
      return 'keeping a rite';
    case 'notKeepingRite':
      return 'keeping no rite';
    case 'buildingsOfCategory':
      return `${scope.atLeast}+ ${scope.category} buildings`;
    case 'workingImprovement': {
      const named = scope.improvements
        .map((id) => improvementDef(id).name.toLowerCase())
        .join('/');
      const works =
        scope.atLeast !== undefined && scope.atLeast > 1
          ? `working ${scope.atLeast} ${named}`
          : `working a ${named}`;
      return scope.standingTurns === undefined ? works : `${works}, ${scope.standingTurns}+ turns`;
    }
    case 'workingTiles':
      return `working ${scope.atLeast ?? 1}+ ${shortTileNote(scope.on)} hexes`;
    case 'workingGreatWork': {
      const works =
        scope.atLeast !== undefined && scope.atLeast > 1
          ? `working ${scope.atLeast} great works`
          : "working a great person's work";
      return scope.standingTurns === undefined
        ? works
        : `${works}, ${scope.standingTurns}+ turns`;
    }
    case 'hasWonder':
      return scope.age === undefined ? 'holds a wonder' : `holds a wonder of Æra ${eraNumeral(scope.age)}`;
    case 'hasEmpireBuilding':
      return 'holds an empire building';
    case 'hasBuildingYielding':
      // "Supplies", the game's one word for this test (batch R2d).
      return scope.wonder === true
        ? `holds a wonder that supplies ${scope.yields}`
        : `holds a building that supplies ${scope.yields}`;
    case 'onTerrain':
      return `${scope.terrain} city`;
    case 'terrainBeside':
      return `on or beside ${scope.terrain}`;
    case 'terrainInBorders':
      return (scope.atLeast ?? 1) > 1
        ? `${scope.atLeast}+ ${scope.terrain} hexes in its borders`
        : `${scope.terrain} in its borders`;
    case 'hasImprovement':
      return `${improvementDef(scope.improvement).name.toLowerCase()} in its borders`;
    case 'garrisoned':
      return 'a unit stationed there';
    case 'garrisonRank':
      return `${indefinite(rankName(scope.rank))} ${rankName(scope.rank)} or better stationed there`;
    case 'celebrating':
      return scope.project === undefined ? 'celebrating' : `celebrating ${projectDef(scope.project).name}`;
    case 'patronTown':
      return 'an independent town you are the patron of';
    case 'independentTown':
      return 'an independent town';
    case 'generalPresent':
      return 'a great general stationed there';
    case 'newest':
      return 'newest city';
    case 'follows':
      return 'follows this faith';
    case 'routeEndsHere': {
      // The hover's short form: whose route, how many, and which way it runs.
      // "Trade route" in full because "route" on its own has been read as a
      // paved road more than once.
      const whose =
        scope.crossing === undefined
          ? 'trade route'
          : `${scope.crossing === 'international' ? 'foreign' : 'domestic'} trade route`;
      const way = scope.direction === 'departing' ? 'leaves here' : 'ends here';
      // What the far end must be, where the row says so — appended rather than
      // folded into `whose`, so the reader sees the town they came from named
      // after the road that brought them.
      const farNote = scopeNote(scope.farEnd);
      const far = farNote === null ? '' : ` from a city with ${farNote}`;
      if (scope.atMost !== undefined && scope.atLeast === undefined) {
        return scope.atMost === 0
          ? `no ${whose} ${way}${far}`
          : `at most ${scope.atMost} ${whose}s ${way}${far}`;
      }
      const least = scope.atLeast ?? 1;
      return least > 1 ? `${least}+ ${whose}s ${way}${far}` : `a ${whose} ${way}${far}`;
    }
    case 'holdsPost':
      return 'your trading post stands here';
    case 'allyTown':
      return 'an ally';
    case 'markedBy':
      return 'marked';
    case 'holyCity':
      return 'holy city';
    case 'all':
      return scope.of.map((inner) => scopeNote(inner)).filter((note) => note !== null).join(' + ');
    case 'any':
      // The composite's own word, so a label reads "pasture or camp" where the
      // conjunction reads "pasture + camp".
      return scope.of.map((inner) => scopeNote(inner)).filter((note) => note !== null).join(' or ');
    case 'projectionCity':
      return 'holding Projection';
    case 'raisingOpus':
      return 'raising the Magnum Opus';
    case 'producing':
      return `building ${producingWords(scope)}`;
    case 'avoidsGrowth':
      return 'told to stop growing';
    case 'ownerAtWar':
      return 'owner at war';
    case 'ownersFaith':
      // "Devout", the card word the describers print for this scope.
      return scope.keeps ? 'devout' : 'does not follow your religion';
    case 'nearCapital':
      return 'near your capital';
    case 'publicWorksAtLeast':
      return `${scope.atLeast}+ public works`;
    default: {
      const unhandled: never = test;
      void unhandled;
      return null;
    }
  }
}

/**
 * A label that says which line of a card this is. `resourceEffects`' `label`.
 *
 * A scope note that only repeats the source's own name is left off (batch
 * UX7): a building's clause scoped to the town holding that very building
 * (`hasBuilding` naming itself) read "Building · Forum · forum" in the city
 * screen's yield lists. A note that says something the source does not, as
 * The Long Study's "library" does, is kept. A label only: no figure depends on
 * it.
 */
function label(source: string, note: string | null): string {
  if (note === null) return source;
  const own = source.split(' · ').pop()?.toLowerCase();
  return own === note ? source : `${source} · ${note}`;
}

// --- counts and rates -------------------------------------------------------

/**
 * **The hexes inside this empire's borders that pass a tile test**, in one
 * town or in all of them: the `tilesInBorders` count's walk (Ore Caravans'
 * mines, The Republic of Letters' Academies). Exported for the commission
 * figure that counts Academies (`academyHexes`, Scientific batch S8), so the
 * figure and the card count cannot disagree.
 *
 * Ownership and not labour: `ownedTiles` is the town walk, so a seam nobody is
 * standing on still counts. The board's own answers for the tests a tile
 * cannot answer alone (Expansionist batch E3; Dominion batch D7) are taken
 * once for the walk.
 */
export function countTilesInBorders(
  state: GameState,
  playerId: number,
  rule: TileCondition,
  city?: City,
): number {
  const ground = groundFactsFor(state, playerId);
  const walk = (town: City): number => {
    let here = admitsGhostWork(rule) ? ghostWorksInTown(state, town) : 0;
    for (const tile of ownedTiles(state, town)) {
      if (tileConditionHolds(tile, rule, undefined, undefined, state.turn, ground)) here += 1;
    }
    return here;
  };
  if (city !== undefined) return walk(city);
  let total = 0;
  for (const town of citiesOf(state, playerId)) total += walk(town);
  return total;
}

/**
 * **This empire's towns that a scope admits**: the `citiesAdmitted` count's
 * walk (Expansionist batch E2). Founding order, through the one town walk, and
 * the ordinary scope question asked of each town.
 *
 * Exported for the commission figure of the same name (Commerce batch T4,
 * Commission: The Great Fair), so the figure and a card that counts the same
 * towns cannot disagree.
 */
export function countCitiesAdmitted(state: GameState, playerId: number, scope: CityScope): number {
  let total = 0;
  for (const town of citiesOf(state, playerId)) {
    if (cityScopeAdmits(state, town, scope, playerId)) total += 1;
  }
  return total;
}

/**
 * **The other empires this empire's trade routes reach**, each once, as seat
 * ids in the order the routes are first met in `state.units`: the
 * `tradePartnerEmpires` count's walk.
 *
 * `foreignTradeRoutes`' sweep with the *partner* remembered instead of
 * tallied: three routes to one neighbour are one empire reached. A route
 * whose term has run out does not count, and the far end is resolved fresh
 * every turn, so a partner town that changes hands moves the count with it.
 * An array, walked and searched, because this is an outcome and nothing in
 * this game iterates a keyed collection for one.
 *
 * Exported for the commission figure of the same name and for The World's
 * Fair's reward (Commerce batch T4), which reads the partners again to write
 * a post in each one's capital.
 */
// Route-only counts remain distinct from cards that accept either kind of trade.
export function tradePartnerSeats(state: GameState, playerId: number): number[] {
  const seats: number[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const route = unit.trade;
    if (route === undefined) continue;
    const partner = state.cities.find((entry) => entry.id === route.to);
    if (partner === undefined || partner.ownerId === playerId) continue;
    if (!seats.includes(partner.ownerId)) seats.push(partner.ownerId);
  }
  return seats;
}

/** Count each other empire once, whether reached by a route, a deal or both. */
export function tradingPartnerSeats(state: GameState, playerId: number): number[] {
  const seats = dealPartnerSeats(state, playerId);
  for (const id of tradePartnerSeats(state, playerId)) {
    if (!seats.includes(id)) seats.push(id);
  }
  return seats;
}

/**
 * **Every Order this empire holds, seated or not**: the `ordersHeld` count's
 * walk (Magisterial batch MG4; the triage's reading 7). The collection
 * (`PlayerStatecraft.orders`) holds every boon, charter and commission the
 * seat has taken, fulfilled ones included, and nothing else: Doctrines and
 * malices are kept apart from it.
 *
 * Exported for the commission figure of the same name (Commission: The Roll
 * of the Senate), so the goal and The Universal Library cannot disagree.
 */
export function ordersHeldCount(state: GameState, playerId: number): number {
  return playerById(state, playerId)?.statecraft.orders.length ?? 0;
}

/**
 * **The different decks among this empire's Orders**: the `decksHeld`
 * count's walk (Magisterial batch MG4; the triage's reading 8).
 *
 * Each Order adds every deck its row names, so a card two decks share counts
 * for both. The cards that name no deck are counted together as one more
 * deck. With `seatedOnly` only the Orders in chairs are read (Travelling
 * Players); otherwise every Order in the collection is (The Polymath's Study).
 * The decks are kept in an array, walked and searched, because this is an
 * outcome and nothing in this game iterates a keyed collection for one.
 */
export function decksHeldCount(state: GameState, playerId: number, seatedOnly: boolean): number {
  const sc = playerById(state, playerId)?.statecraft;
  if (!sc) return 0;
  const cards: OrderId[] = [];
  if (seatedOnly) {
    for (const slotted of sc.slots) {
      if (slotted !== null && isOrderId(slotted.card)) cards.push(slotted.card);
    }
  } else {
    cards.push(...sc.orders);
  }
  const decks: DeckId[] = [];
  let deckless = false;
  for (const id of cards) {
    const own = orderDef(id).decks;
    if (own.length === 0) deckless = true;
    for (const deck of own) {
      if (!decks.includes(deck)) decks.push(deck);
    }
  }
  return decks.length + (deckless ? 1 : 0);
}

/** Keep physical holdings distinct from the luxury count a card can amplify. */
export function cardLuxuryCount(state: GameState, playerId: number, city?: City): number {
  const kinds = city ? cityResources(state, city, 'luxury') : countedLuxuries(state, playerId);
  const percent = cardAmplifier(state, playerId, 'luxuryCounts');
  const flat = cardAmplifierFlat(state, playerId, 'luxuryCounts');
  if (percent === 0 && flat === 0) return kinds.length;
  const copies = city
    ? ownedTiles(state, city).reduce((sum, tile) => {
      const id = openedResource(state, tile, playerId)?.id;
      return sum + Number(id !== undefined && kinds.includes(id));
    }, 0)
    : kinds.reduce((sum, id) => sum + countedLuxuryCopies(state, playerId, id), 0);
  return Math.max(0, kinds.length + Math.max(0, copies - kinds.length) * percent / 100 + flat);
}

/**
 * What a `pays` count counts, in one place.
 *
 * `city` is present for the city-scoped counts and ignored by the rest; a
 * city-scoped count asked with no city answers 0, which is the honest answer for
 * an empire-scale reader that has no town in hand.
 *
 * `card` is **whose** count this is, and it is here for exactly one member:
 * `tally` is the only question in the union whose answer belongs to the card
 * asking it rather than to the board, so the walk that already carries the card
 * for the label hands it in rather than every arm re-deriving it. Every other
 * arm ignores it.
 *
 * **Exported for one outside reader** (2026-09-04, the potential weight): the
 * bot's appraisal (`src/ai/value.ts`) prices a counted card by what the empire
 * *actually* counts today rather than by a nominal stand-in, and it asks this
 * rather than re-deriving forty arms of its own. That is a *reading* and not a
 * second evaluator — nothing outside this module switches on a `CountKind`, and
 * nothing outside it may — which is the same licence `explainCardCityYields` and the
 * rest of the exported folds already carry.
 */
export function countOf(
  state: GameState,
  playerId: number,
  card: CardId,
  effect: CardPaysEffect,
  city?: City,
): number {
  const count = rawCountOf(state, playerId, card, effect, city);
  return effect.countAbove === undefined ? count : Math.max(0, count - effect.countAbove);
}

/** Keep the count threshold common to local, regional and empire counts. */
function rawCountOf(
  state: GameState,
  playerId: number,
  card: CardId,
  effect: CardPaysEffect,
  city?: City,
): number {
  const count = effect.count;
  // **A row that names no count counts nothing.** `count` is one field of the
  // one `pays` shape (batch E5) and only `basis: 'count'` fills it, so a caller
  // handing over a flat row gets the honest answer rather than a throw — the
  // same silence a `tally` naming no occasion keeps.
  if (count === undefined) return 0;
  switch (count) {
    case 'uniqueLuxuries':
      return effect.within === 'city'
        ? (city ? cardLuxuryCount(state, playerId, city) : 0)
        : cardLuxuryCount(state, playerId);
    case 'luxuryCopies': {
      // `countedLuxuryCopies` is `resourceCopies` plus The Commenda's share of
      // each lent copy, rounded down (Commerce batch T5, reading 2).
      let total = 0;
      for (const id of countedLuxuries(state, playerId)) {
        total += countedLuxuryCopies(state, playerId, id);
      }
      return total;
    }
    case 'duplicateLuxuries': {
      // The **kinds** there is more than one seam of — Village Fairs. The same
      // sweep `luxuryCopies` takes, counting names instead of copies, which is
      // why it is a member here rather than a second traversal somewhere else.
      let total = 0;
      for (const id of countedLuxuries(state, playerId)) {
        if (countedLuxuryCopies(state, playerId, id) >= 2) total += 1;
      }
      return total;
    }
    case 'extraLuxuryCopies': {
      // The Damask Looms: the copies after the first of each kind.
      let total = 0;
      for (const id of countedLuxuries(state, playerId)) {
        total += Math.max(0, countedLuxuryCopies(state, playerId, id) - 1);
      }
      return total;
    }
    case 'mostHeldLuxuryCopies': {
      // The Plantation Isles. Two luxuries held in equal numbers give one answer.
      let most = 0;
      for (const id of countedLuxuries(state, playerId)) {
        most = Math.max(most, countedLuxuryCopies(state, playerId, id));
      }
      return most;
    }
    case 'projectsHeld':
      return effect.project === undefined ? 0 : (playerById(state, playerId)?.projectsHeld?.[effect.project] ?? 0);
    case 'improvedBonusResources': {
      // **"In this city" is a different sweep of the same question** (the Temple
      // of Artemis). At empire scale the count is of *copies* — two improved
      // wheat fields are two — because that is what the ratified table means by
      // "improved bonus resources" across a realm. At town scale it is asked of
      // the town's own holdings (`cityResources`), which is the uniqueness
      // reading every city-scale resource question already takes
      // (`resourceEffects.ts`): two wheat fields in one city are one holding,
      // and the sweep is over that city's tiles rather than the whole map.
      return improvedResources(state, playerId, 'bonus', effect, city);
    }
    case 'improvedStrategicResources':
      // The same sweep with the other kind. See `improvedResources`.
      return improvedResources(state, playerId, 'strategic', effect, city);
    case 'cities':
      return cityCount(state, playerId);
    case 'population': {
      // **"In a city" is the same question of narrower ground** (the Republic's
      // culture per five citizens). `within: 'city'` is the modifier on the
      // count that `improvedBonusResources` already carries, and it means here
      // exactly what it means there: the sweep is over one town rather than the
      // realm, so a card written on it pays each town for its own citizens
      // instead of paying every town for the empire's.
      //
      // **`admits` narrows the towns** (Commerce batch T3, The Champagne
      // Fairs): only the citizens of the towns the scope admits count, asked
      // through the ordinary scope question. A row with no scope counts every
      // town, which is what every row written before it meant.
      // Each town's size as the cards read it (`cardTownSize`, The Lustrum).
      const admits = effect.admits;
      if (effect.within === 'city') {
        if (city === undefined) return 0;
        if (admits !== undefined && !cityScopeAdmits(state, city, admits, playerId)) return 0;
        return cardTownSize(state, city);
      }
      let total = 0;
      for (const town of state.cities) {
        if (town.ownerId !== playerId) continue;
        if (admits !== undefined && !cityScopeAdmits(state, town, admits, playerId)) continue;
        total += cardTownSize(state, town);
      }
      return total;
    }
    case 'capitalPopulation': {
      // A row outside the Orders and Doctrines names the true capital (batch DT17).
      const trueCapital = capitalCityOf(state, playerId);
      if (effect.scope?.test === 'trueCapital') return trueCapital === undefined ? 0 : cardTownSize(state, trueCapital);
      // A `where: 'capital'` line is paid in each capital for that town's own
      // citizens. Any other row asks about the empire, so under The Two Capitals it
      // counts the citizens of both.
      const capitals = cardCapitalIds(state, playerId);
      if (effect.where === 'capital' && city !== undefined && capitals.includes(city.id)) {
        return cardTownSize(state, city);
      }
      let total = 0;
      for (const id of capitals) {
        const capital = cityById(state, id);
        if (capital !== undefined) total += cardTownSize(state, capital);
      }
      return total;
    }
    case 'puppetPopulation': {
      // `population`'s sweep with the one clause that makes it a tribute: the
      // towns that chose nothing for themselves. `within: 'city'` is
      // deliberately not read — see the count's docblock; a puppet spends
      // nothing, so the coin is the realm's or it is nowhere.
      let total = 0;
      for (const town of state.cities) {
        if (town.ownerId !== playerId) continue;
        if (town.puppet !== true) continue;
        total += town.population;
      }
      return total;
    }
    case 'garrison': {
      // **Narrowed by the row's own filter**, since Martial Law (the orders
      // pass, `docs/flags.md` (xxx) mark 4): "a military unit standing in one of
      // your cities" is `{ category: 'military', explores: false }` — a field
      // soldier, which is `isFieldSoldier`'s reading said in the vocabulary the
      // simulation already has, rather than a second predicate that would drift
      // from the campaign's. `class` is the field `unitsInField` already takes,
      // so a row narrows a garrison the way it narrows an army. Absent counts
      // every combatant, which is what The Long Watch meant before it was cut.
      if (!city) return 0;
      const watch = garrisonOf(state, city);
      let total = 0;
      for (const unit of watch) {
        if (effect.class !== undefined && !unitMatches(unit.type, effect.class)) continue;
        total += 1;
        if ((isOrderId(card) || isDoctrineId(card) || isGovernmentId(card)) &&
            cardBehaviorRuleFor(state, unit, 'doubleGarrisonBonus')) total += 1;
      }
      return total;
    }
    case 'fortifiedUnits': {
      // Dominion batch D7, The Fortress Empire: this empire's fortified
      // military units on hexes its towns own, or on hexes this town owns with
      // `within: 'city'`. A unit standing outside the borders is not counted.
      if (effect.within === 'city' && !city) return 0;
      let total = 0;
      for (const unit of state.units) {
        if (unit.ownerId !== playerId || !isFortifiedSoldier(unit)) continue;
        const owner = state.tileOwner[tileIndex(state.map, unit.col, unit.row)];
        if (owner === null || owner === undefined) continue;
        if (effect.within === 'city') {
          if (owner === city!.id) total += 1;
        } else if (cityById(state, owner)?.ownerId === playerId) {
          total += 1;
        }
      }
      return total;
    }
    case 'garrisonWatch': {
      if (!city) return 0;
      // Each fortified unit in the garrison is worth 1. An unfortified garrison
      // is not a watch and pays nothing. A unit was worth 1 more for each turn
      // it had been dug in until fortification became flat (2026-11-23).
      let total = 0;
      for (const unit of garrisonOf(state, city)) {
        if (unit.fortified === undefined) continue;
        total += 1;
      }
      return total;
    }
    case 'workedHills': {
      if (!city) return 0;
      let total = 0;
      for (const cell of city.workedTiles) {
        const tile = getTileAt(state.map, cell.col, cell.row);
        if (tile?.hills) total += 1;
      }
      return total;
    }
    case 'bankedFaith':
      return Math.max(0, Math.floor(playerById(state, playerId)?.faithPool ?? 0));
    case 'bankedGold':
      // The Gold Florin (small set): the treasury counts as twice its size.
      return Math.max(0, Math.floor(playerById(state, playerId)?.gold ?? 0)) *
        (cardBehaviorRule(state, playerId, 'treasuryCountsTwice') ? 2 : 1);
    case 'visibleCamps': {
      let total = 0;
      for (const camp of state.camps) {
        if (isVisibleTo(state, playerId, camp.col, camp.row)) total += 1;
      }
      return total;
    }
    case 'buildingsOfKind': {
      // A named building, counted once per town that has raised it — the Circus
      // Maximus' barracks and Notre-Dame's temples. A row with no `building` is
      // a data error rather than "count everything": it would silently pay per
      // *city*, which is a count that already exists.
      //
      // A town counts when it holds the building (`townHoldsBuilding`,
      // Expansionist batch E12), so a town a card gives an Aqueduct counts for
      // a card that counts Aqueducts.
      const wanted = effect.building;
      if (wanted === undefined) return 0;
      if (effect.within === 'city') return city ? heldKindCount(state, city, wanted) : 0;
      let total = 0;
      for (const town of state.cities) {
        if (town.ownerId !== playerId) continue;
        total += heldKindCount(state, town, wanted);
      }
      return total;
    }
    case 'buildingsSupplying': {
      // **The buildings that supply one voice** (batch R2b): each building whose
      // category is the voice or whose package pays it (`buildingSupplies`). In
      // the town with `within: 'city'`, and across the realm without it. A row
      // that names no voice counts nothing, `empireYield`'s rule. Over what each
      // town holds (`townBuildings`, Expansionist batch E12).
      const voice = effect.voice;
      if (voice === undefined) return 0;
      const here = (town: City): number => {
        // Every building in this count uses the same town and card conditions.
        // Resolve them inside the supply depth guard, once for this town.
        const readPayments = buildingPaymentReader(() => cityEffectsOfKind(state, town, 'pays'));
        let found = 0;
        for (const id of townBuildings(state, town)) {
          if (buildingSuppliesFrom(state, town, id, voice, readPayments)) found += 1;
        }
        return found + countsAsBuildings(state, town, voice, found);
      };
      if (effect.within === 'city') return city ? here(city) : 0;
      let total = 0;
      for (const town of citiesOf(state, playerId)) total += here(town);
      return total;
    }
    case 'buildingsInCity':
      // What the town holds (`townBuildings`, Expansionist batch E12).
      return city ? townBuildings(state, city).length : 0;
    case 'workedTilesInCity':
      if (!city) return 0;
      return effect.tile ? worksHolding(state, city, effect.tile) : city.workedTiles.length;
    case 'workedUnimprovedTiles': {
      // `workedHills`' loop with the other question asked of the hex, and the
      // question is asked through `tileConditionHolds` so the count and the 🌿
      // ladder's tile lines cannot disagree about what "unimproved" means.
      if (!city) return 0;
      // The town's owner's facts, as `worksHolding` reads them, so Arcadia's
      // tended land stops counting as unimproved here too (batch DT12).
      const ground = groundFactsFor(state, city.ownerId);
      let total = 0;
      for (const cell of city.workedTiles) {
        const tile = getTileAt(state.map, cell.col, cell.row);
        if (tile && tileConditionHolds(tile, { test: 'unimproved' }, undefined, undefined, state.turn, ground)) {
          total += 1;
        }
      }
      return total;
    }
    case 'worksAndWondersHeld': {
      const town = effect.within === 'city' ? city : undefined;
      if (effect.within === 'city' && !town) return 0;
      const works = countTilesInBorders(state, playerId, { test: 'greatWork' }, town);
      if (cardActionRule(state, playerId, 'wondersAreWorks')) return works;
      return works + (town ? town.buildings.filter(isWonder).length : wondersHeldBy(state, playerId));
    }
    case 'wonders': {
      // **Narrowed to the town, where the row says so** (`within: 'city'`, batch
      // L3c): the Valley of Kings is paid for the great houses standing in *its
      // own* valley, which is `buildingsOfCategory`'s narrowing asked of the one
      // class the data already declares. `isWonder` is that class's one reading,
      // so the shelf a town is paid for and the shelf `wondersHeldBy` sweeps
      // cannot disagree.
      // A building and a great person are not cards, so The Peregrini does not
      // change what they count (the Pyramids count wonders alone).
      const plainly = isBuildingId(card) || isGreatPersonId(card);
      if (effect.within === 'city') {
        if (!city) return 0;
        return plainly ? city.buildings.filter(isWonder).length : wondersForCards(state, playerId, city);
      }
      // `wondersHeldBy` (`state.ts`) since batch H6 — `beadCount` asked the same
      // three loops for a feat and a count that disagreed with itself between a
      // card and a bead is drift nothing would have caught. A wonder is one per
      // world, so the empire's own towns are the whole of the question, and a
      // captured wonder joins this count the turn the town changes hands (what a
      // wonder pays follows the stones).
      return plainly ? wondersHeldBy(state, playerId) : wondersForCards(state, playerId);
    }
    case 'revealedTiles': {
      // The seat's own monotone grid, counted whole. Anything above `HIDDEN`
      // has been walked past once, which is what "revealed" means everywhere
      // else in the game — the level is read as a number here rather than
      // through `isExploredBy` because the address is the index a sweep already
      // holds and there are four thousand of them.
      return revealedTileCount(state, playerId);
    }
    case 'roadHexes': {
      // The **builder's** mark, read off the one field a road is written on
      // (`Tile.road`, written by `layRoad` and by nothing else). An index sweep
      // for `revealedTiles`' reason: four thousand field reads, no addresses.
      // A decreed hex (`roadFree`) counts — only the maintenance ledger cares
      // who is billed, and The Long Roads is paid for the road, not the bill.
      let total = 0;
      for (const tile of state.map.tiles) {
        if (tile.road === playerId) total += 1;
      }
      return total;
    }
    case 'sightedCities': {
      // **Foreign** towns only: a seat's own cities are in its sightings too,
      // and a card that counted them would be paying twice for founding.
      let total = 0;
      for (const sighting of state.citySightings[playerId] ?? []) {
        if (sighting.ownerId !== playerId) total += 1;
      }
      return total;
    }
    case 'agesReached':
      return ownerAgeOf(state, playerId);
    case 'agesClosed':
      // The eras *behind* this empire. `highestAge` is 1-based and an empire in
      // the first age has closed nothing, so the floor at zero is the meaning
      // rather than a guard.
      return Math.max(0, highestAge(playerById(state, playerId)?.techsResearched ?? []) - 1);
    case 'otherEmpiresGreatPeopleCalled':
      return realPlayers(state).reduce((sum, seat) =>
        sum + (seat.id === playerId ? 0 : seat.greatPeopleRecruited), 0);
    case 'greatPeopleCalled':
      // The ledger kept where a person is *picked* (`Player.greatPeopleRecruited`),
      // never a walk of the pieces still standing: a house that learnt from the
      // scholar goes on learning after her academy is planted. See the count.
      return playerById(state, playerId)?.greatPeopleRecruited ?? 0;
    case 'charterTechsKnown':
      return charterTechsKnown(state, playerId);
    case 'techsKnown': {
      // Scientific batch S6, The Sum of Knowledge. The count The Edge of the
      // Sword compares, charter technologies included (reading 17).
      const player = playerById(state, playerId);
      return player ? techsKnownCount(player) : 0;
    }
    case 'chartersDrafted':
      return heldCharterCount(state, playerId);
    case 'unitsInField': {
      let total = 0;
      for (const unit of state.units) {
        if (unit.ownerId !== playerId) continue;
        if (!unitMatches(unit.type, effect.class)) continue;
        total += 1;
      }
      return total;
    }
    case 'buildingsOfCategory': {
      // `buildingsOfKind`'s sweep with the wider question — what a row is *for*
      // rather than which row it is. A line with no `category` is a data error
      // for that count's stated reason: it would silently pay per city.
      const wanted = effect.category;
      if (wanted === undefined) return 0;
      if (effect.within === 'city') {
        // Through the one walk, which `CityScope`'s own `buildingsOfCategory`
        // also asks — see `buildingsOfCategoryIn`.
        if (!city) return 0;
        return buildingsOfCategoryIn(state, city, wanted, effect.excludeWonders);
      }
      let total = 0;
      for (const town of state.cities) {
        if (town.ownerId !== playerId) continue;
        total += buildingsOfCategoryIn(state, town, wanted, effect.excludeWonders);
      }
      return total;
    }
    case 'buildingsBoughtWithFaith':
      return playerById(state, playerId)?.buildingsBoughtWithFaith ?? 0;
    case 'buildingsBoughtWithGold':
      return playerById(state, playerId)?.buildingsBoughtWithGold ?? 0;
    case 'buildingsBought': {
      const player = playerById(state, playerId);
      return (player?.buildingsBoughtWithGold ?? 0) + (player?.buildingsBoughtWithFaith ?? 0);
    }
    case 'purchasedBuildings': {
      // **Provenance, not purpose** (batch C8). `City.buildingBanks` holds an
      // entry for every roof a till rang up and nothing for any other, so the
      // count is the size of that record — walked over the town's shelf, which
      // is the order every sweep takes, rather than over the object's keys.
      // `bank` narrows to one bank and `category` to one shelf (The Waqf's
      // gold-bought faith houses, Bought and Paid For's gold-bought roofs);
      // absent, either bank and every shelf count, The Endowment's reading.
      const here = (town: City): number => {
        let found = 0;
        for (const id of town.buildings) {
          const bank = buildingBank(town, id);
          if (bank === undefined) continue;
          if (effect.bank !== undefined && bank !== effect.bank) continue;
          if (effect.category !== undefined && !countsAsCategory(state, town, id, effect.category)) continue;
          found += 1;
        }
        return found;
      };
      if (effect.within === 'city') return city ? here(city) : 0;
      let total = 0;
      for (const town of state.cities) {
        if (town.ownerId !== playerId) continue;
        total += here(town);
      }
      return total;
    }
    case 'buildingsOfCategories': {
      // `buildingsOfCategory` with a list rather than a word — al-Ma'mun's
      // faith *and* science houses. An empty or absent list counts nothing, for
      // that count's stated reason: a question that never said which buildings
      // must not quietly answer "all of them". Over what each town holds
      // (`townBuildings`, Expansionist batch E12).
      const wanted = effect.categories;
      if (wanted === undefined || wanted.length === 0) return 0;
      if (effect.within === 'city') {
        if (!city) return 0;
        let here = 0;
        for (const id of townBuildings(state, city)) {
          if (wanted.some((kind) => countsAsCategory(state, city, id, kind))) here += 1;
        }
        return here;
      }
      let total = 0;
      for (const town of state.cities) {
        if (town.ownerId !== playerId) continue;
        for (const id of townBuildings(state, town)) {
          if (wanted.some((kind) => countsAsCategory(state, town, id, kind))) total += 1;
        }
      }
      return total;
    }
    case 'empireYield': {
      // **The books, not the board** — and the one count that could feed itself,
      // cut the way `conditionRule` is cut. `foldEmpireRates` folds every town,
      // which folds the cards, which reaches this arm; while that fold is running
      // this count answers nothing, so a card written on the empire's gold cannot
      // be paid for the gold it is itself paying. See `CountKind`'s `empireYield`.
      const voice = effect.voice;
      if (voice === undefined) return 0;
      if (rateDepth > 0) return 0;
      // **One town's own books** (`within: 'city'`, the ruling of 2026-12-03 on
      // Money at Work): what the town the line is paid in makes in this voice,
      // read through the same fold the empire's books sum (`foldCity`, with the
      // town's front row, as `foldEmpireRates` asks it). The same cut holds, so
      // the town's fold inside this one reads this count as nought. A line with
      // no town counts nothing.
      if (effect.within === 'city') {
        if (!city) return 0;
        rateDepth += 1;
        try {
          return Math.max(0, Math.floor(foldCity(state, city, [], city.queue[0])[voice] ?? 0));
        } finally {
          rateDepth -= 1;
        }
      }
      rateDepth += 1;
      try {
        // At rest the fold is remembered on the economy clock, so one reading of
        // an empire folds it once and not once a town (`readingAtRest`).
        const rates = restDepth > 0 ? restingCutRates(state, playerId) : foldEmpireRates(state, playerId);
        return Math.max(0, Math.floor(rates[RATE_OF_VOICE[voice]] ?? 0));
      } finally {
        rateDepth -= 1;
      }
    }
    case 'rerollsWhileSlotted': {
      // Count Order draft rerolls during this seating. Removing and reseating
      // the Order starts a new count.
      const sc = statecraftOf(state, playerId);
      if (!sc) return 0;
      let total = 0;
      for (const held of sc.slots) {
        if (held?.card !== card) continue;
        total += held.rerollsSeen ?? 0;
      }
      return total;
    }
    case 'defensiveBuildings': {
      if (!city) return 0;
      // A fortification is read off what a building *does* to its town — the
      // strength a besieger has to beat (`cityStat.defense`) or the bar it has
      // to empty (`cityHp`) — so a watchtower added to the table joins The Long
      // Watch for free and no list of names is kept anywhere. One reading,
      // `isFortification`. Over what the town holds (`townBuildings`,
      // Expansionist batch E12).
      let total = 0;
      for (const id of townBuildings(state, city)) {
        if (isFortification(id) || (effect.category !== undefined && countsAsCategory(state, city, id, effect.category))) total += 1;
      }
      return total;
    }
    case 'mannedDefences': {
      if (!city) return 0;
      let walls = 0;
      for (const id of townBuildings(state, city)) if (isFortification(id)) walls += 1;
      return walls * garrisonOf(state, city).length;
    }
    case 'discoveredCamps': {
      // `visibleCamps`' sibling on the monotone grid: a camp on ground this seat
      // has walked past counts until somebody burns it out. See the union.
      let total = 0;
      for (const camp of state.camps) {
        if (isExploredBy(state, playerId, camp.col, camp.row)) total += 1;
      }
      return total;
    }
    case 'tradeRoutes': {
      // Routes this seat is running, counted off the board rather than asked of
      // `trade.ts` — which reads *this* module for its slot fold, so the arrow
      // only points one way. A route has no term (batch TR2), so every caravan
      // carrying one counts.
      let total = 0;
      for (const unit of state.units) {
        if (unit.ownerId !== playerId) continue;
        if (unit.trade === undefined) continue;
        total += 1;
      }
      return total;
    }
    case 'worldWonders':
      // The claim register, which is the one place a wonder is written down and
      // never moves — so this is exactly "how many marvels exist".
      return state.wonders.length;
    case 'allPostCities':
      return state.cities.filter(town => cityPostPays(state, town, playerId)).length;
    case 'postCities':
      // The one walk over the towns (`routes.ts`), asked through the same
      // `cityPostPays` the `holdsPost` scope asks — so the houses this card
      // counts and the houses it pays are the same houses. Foreign by
      // construction; see the count.
      return foreignPostCities(state, playerId);
    case 'allPostCitizens':
    case 'postCitizens': {
      // Commerce batch T3, The Foreign Factor: the towns `postCities` counts,
      // asked through the same `cityPostPays`, with each town's citizens
      // divided by `perTown` and rounded down town by town (the triage's
      // reading 14). `state.cities` order, as `foreignPostCities` walks.
      const each = effect.perTown === undefined || effect.perTown < 1 ? 1 : Math.floor(effect.perTown);
      let total = 0;
      for (const town of state.cities) {
        if (count === 'postCitizens' && town.ownerId === playerId) continue;
        if (!cityPostPays(state, town, playerId)) continue;
        total += Math.floor(town.population / each);
      }
      return total;
    }
    case 'worldTradeRoutes': {
      // Commerce batch T3, The Lingua Franca: every live route in the world,
      // whoever sent it, through the one test of an active route
      // (`routeIsLive`). A route is the caravan that carries it, so each counts
      // once (the triage's reading 15).
      let total = 0;
      for (const unit of state.units) {
        if (unit.trade === undefined) continue;
        if (routeIsLive(state, unit)) total += 1;
      }
      return total;
    }
    case 'foreignTradeRoutes': {
      // **Narrowed to one town** (batch C5, The Cosmopolitan Court): the foreign
      // routes setting out from it, through the same `countRoutesAt` the scope
      // `routeEndsHere` asks — so a card that admits a town for sending routes
      // abroad and a card that pays it per route cannot disagree about how many
      // there are. Departing is the only reading a town scale can have here; see
      // the count.
      if (effect.within === 'city') {
        return city ? countRoutesAt(state, city, 'departing', 'international') : 0;
      }
      // `tradeRoutes` and one more question of the same caravan, asked of the
      // board for that count's reason exactly. The far end is resolved fresh
      // every turn, so a partner that changes hands changes the count with it —
      // which is the same "what a wonder pays follows the stones" reading one
      // system over.
      let total = 0;
      for (const unit of state.units) {
        if (unit.ownerId !== playerId) continue;
        const route = unit.trade;
        if (route === undefined) continue;
        const partner = state.cities.find((city) => city.id === route.to);
        if (partner === undefined || partner.ownerId === playerId) continue;
        total += 1;
      }
      return total;
    }
    case 'tradePartnerEmpires':
      // The walk is its own function since Commerce batch T4, so The World's
      // Fair's goal and reward read the same partners (`tradePartnerSeats`).
      return tradePartnerSeats(state, playerId).length;
    case 'copiesLent':
      // Commerce batch T5, feature D (Export Guilds): one for each kind each
      // live deal row names on this empire's side (the triage's reading 21).
      return lentCopyCount(state, playerId);
    case 'activeDealAges':
      return activeDealCount(state, playerId) * ownerAgeOf(state, playerId);
    case 'dealPartners':
      return tradingPartnerSeats(state, playerId).length;
    case 'happinessSurplus':
    case 'authoritySurplus': {
      // **The meter's own fold**, so the sheet and the helpings agree by
      // construction — and the cut, because a row paying `to: 'authority'` off
      // this count would ask the writ for the figure it is helping to compute.
      // `rateDepth`'s idiom one meter over; see the count.
      if (meterDepth > 0) return 0;
      meterDepth += 1;
      try {
        return Math.max(0, count === 'happinessSurplus' ? happinessReading(state, playerId) : authorityReading(state, playerId));
      } finally {
        meterDepth -= 1;
      }
    }
    case 'goldSpent':
      // The almoner's ledger, read off the record rather than off the treasury:
      // coin that has gone leaves nothing on the board to sweep. See
      // `Player.goldSpent` for the seams that raise it.
      return Math.max(0, playerById(state, playerId)?.goldSpent ?? 0);
    case 'destinationCitizens':
    case 'routeGarrisons':
    case 'routeLength':
      // **Answered only where a road is in hand.** The caravan's own fold asks
      // this count with the two towns resolved (`routeYields.ts`); every other
      // reader has no road to measure and gets the honest nought, exactly as a
      // city-scoped count answers nought to a caller with no town.
      return 0;
    case 'internalTradeRoutes': {
      // `foreignTradeRoutes`' mirror over the same sweep of the same board — the
      // partner resolved fresh every turn, so a town that changes hands moves
      // from one count to the other with it.
      let total = 0;
      for (const unit of state.units) {
        if (unit.ownerId !== playerId) continue;
        const route = unit.trade;
        if (route === undefined) continue;
        const partner = state.cities.find((entry) => entry.id === route.to);
        if (partner === undefined || partner.ownerId !== playerId) continue;
        total += 1;
      }
      return total;
    }
    case 'slottedOrders':
      // The council: one helping per Order sitting in a chair. `slots` is the
      // chairs, which is the same table `perSlottedOrder` reads for its
      // multiplier — and the same table `beadCount` counted for itself until
      // batch H6 gave the two one `slottedOrderCount` (`state.ts`). It counted
      // *levels* until the levelling ruling of 2026-09-04 emptied the word of
      // meaning; a card is one card now.
      return slottedOrderCount(state, playerId);
    case 'unslottedOrders': {
      // The shelf: cards held and not sitting in a chair — an archive is a
      // shelf of decisions.
      const sc = playerById(state, playerId)?.statecraft;
      if (!sc) return 0;
      let total = 0;
      for (const id of sc.orders) {
        if (orderDef(id).commission !== undefined) continue;
        if (sc.slots.some((slotted) => slotted !== null && slotted.card === id)) continue;
        total += 1;
      }
      return total;
    }
    case 'slottedOrdersOfSlot':
      // The deck-readers' count. **The card's own type, never the chair's**
      // (an unsorted card excepted, which counts as its chair's type): a
      // Military card in a Wildcard chair is still a Military Order to
      // Imperium. Through `slottedOrdersOfFlavour`, the one reading, so the
      // Order screen and the combat preview cannot disagree about what a
      // council is made of.
      return slottedOrdersOfFlavour(state, playerId, effect.slot, effect.byChair);
    case 'clearedCamps':
      // The one count answered off a **record** rather than off the board: a
      // camp that has been burnt out leaves nothing to sweep, which is exactly
      // what clearing one means. Written at the single seam that clears one.
      return Math.max(0, Math.floor(playerById(state, playerId)?.campsCleared ?? 0));
    case 'ranksEarned':
      // `clearedCamps`' twin: a record, because a rank leaves the board with
      // the unit that held it. Written in one place, `settleRanksEarned`.
      return Math.max(0, Math.floor(playerById(state, playerId)?.ranksEarned ?? 0));
    case 'hexesPillaged':
      // The same kind of record: a burnt farm leaves nothing to count. Written
      // in one place, `pillageAt` (`improvements.ts`).
      return Math.max(0, Math.floor(playerById(state, playerId)?.hexesPillaged ?? 0));
    case 'citizensLevied':
      // The same kind of record again (Expansionist batch E1): a citizen spent
      // on a levy leaves nothing to count. Written in one place, `recordLevy`.
      return Math.max(0, Math.floor(playerById(state, playerId)?.citizensLevied ?? 0));
    case 'tally': {
      // **What this card has watched happen** — the growing cards' counter, and
      // the one member of the union that is not a question about the board at
      // all (see `CountKind`'s `tally`). Read off the empire's own books, for
      // *this* card: two growing cards watching one moment each keep their own
      // count, which is what makes the counter a fact about the holding.
      //
      // Raw, and divided by the row's own `per` in `helpings` where the line is
      // printed, so the remainder is kept rather than rounded away — the whole
      // point of storing the coin rather than the helpings.
      if (!isOrderId(card)) return 0;
      const sc = statecraftOf(state, playerId);
      return sc ? tallyOf(sc, card) : 0;
    }
    case 'followersHere': {
      // **The town's own congregation**, and the one count in the union that is
      // about a city's faith rather than about a founder's. `cityReligion` is
      // derived from the citizens, so this and the banner cannot disagree; a
      // town below a majority follows nothing and counts nothing, which is what
      // "the old gods" means everywhere else in this file.
      if (!city) return 0;
      const followed = cityReligion(city);
      if (followed === null) return 0;
      return followerCount(city, followed);
    }
    case 'followingCities':
    case 'followingForeign':
    case 'followingPop':
    case 'followingForeignPop':
    case 'followingEmpires':
    case 'followingWithBuilding':
    case 'followingCitiesWithWonder':
    case 'followingBuildingsOfCategory':
      // **The tide, counted, in one sweep** (`docs/religion-v2.md`). Eight
      // readings of one question — which cities in the *world* follow the
      // religion this empire founded — so they share a body rather than
      // repeating the walk eight times with one line different. An empire that
      // has founded nothing counts nothing, which is the honest answer and not
      // a guard.
      return followingCount(state, playerId, count, effect);
    case 'capturedCities': {
      // What the realm **holds now**, seized rather than founded. `City.captured`
      // is sticky and says *whether ever*, so a town raised from nothing never
      // joins and a town retaken always has; what makes the count fall is losing
      // one, which is the only reading "each captured city you hold" has.
      let total = 0;
      for (const town of state.cities) {
        if (town.ownerId === playerId && town.captured) total += 1;
      }
      return total;
    }
    case 'empireBuildings': {
      // The realm's single great houses, off the towns' own `buildings` lists —
      // so pay follows the stones exactly as a wonder's does. The **marker** and
      // not `oneOfAKind`: a marvel is the other class, and `wonders` counts it.
      // Narrowed to one town by `within: 'city'`, that count's own narrowing.
      const walk = (town: City): number => {
        let here = 0;
        for (const id of town.buildings) {
          if (isEmpireBuilding(id)) here += 1;
        }
        return here;
      };
      if (effect.within === 'city') return city ? walk(city) : 0;
      let total = 0;
      for (const town of state.cities) {
        if (town.ownerId === playerId) total += walk(town);
      }
      return total;
    }
    case 'tilesInBorders': {
      // **The ground, counted** — Ore Caravans' mines and The Customs Houses'
      // works. The condition is the row's own, asked through the one predicate
      // every tile question in the game goes through, so a card that *pays* a
      // mine and a card that *counts* one cannot disagree about what a mine is.
      //
      // Ownership and not labour: `ownedTiles` is the town walk, so a seam
      // nobody is standing on still counts. See the count's docblock.
      const rule = effect.tile;
      if (rule === undefined) return 0;
      if (effect.within === 'city') return city ? countTilesInBorders(state, playerId, rule, city) : 0;
      return countTilesInBorders(state, playerId, rule);
    }
    case 'monopolyLuxuries': {
      // A kind this empire holds, and not one copy held by any other real
      // empire — The Monopoly. `countedLuxuries` is the kinds this empire holds
      // (deals included, and The Commenda's share of the copies it lends,
      // Commerce batch T5). `resourceCopies` is the net figure, so a copy lent
      // away leaves the lender and counts for whoever received it: a copy lent
      // to another empire breaks the monopoly. Batch DS4 dropped the old
      // condition of three or more copies, because the card's new text has none.
      let total = 0;
      const others = realPlayers(state).filter((seat) => seat.id !== playerId);
      for (const id of countedLuxuries(state, playerId)) {
        if (others.some((seat) => resourceCopies(state, seat.id, id) > 0)) continue;
        total += 1;
      }
      return total;
    }
    case 'empiresMet': {
      // The permanent register and nothing derived — see the count. The wild is
      // never written into it and is refused again here, so a seat that has
      // only ever met raiders counts nobody.
      const seat = playerById(state, playerId);
      if (!seat) return 0;
      let met = 0;
      for (const id of seat.metSeats) {
        if (id === playerId) continue;
        const other = playerById(state, id);
        if (!other || other.barbarian === true) continue;
        met += 1;
      }
      return met;
    }
    case 'uniqueStrategicResources':
      // `uniqueLuxuries`' sweep with the other `ResourceKind`, which is
      // `improvedStrategicResources`' bargain read the other way round: that one
      // counts seams and this counts kinds. `controlledResources` is the one
      // reading of "can this realm draw on it", so the reveal gate is inside the
      // sweep rather than beside it.
      return controlledResources(state, playerId, 'strategic').length;
    case 'distinctWorkedFeatures': {
      // `workedUnimprovedTiles`' loop with the *kinds* kept instead of the hexes
      // counted. A hex with no feature counts nothing at all — wild ground is
      // the feature, and open plain is its absence rather than a kind of it.
      //
      // **An array, searched, never a `Set`**: this is an outcome, and nothing
      // in this game iterates a keyed collection for one.
      if (!city) return 0;
      const kinds: string[] = [];
      for (const cell of city.workedTiles) {
        const tile = getTileAt(state.map, cell.col, cell.row);
        const feature = tile?.feature;
        // **`'none'` is bare ground, not a kind of it** — the table's own empty
        // value (`FeatureId`), which is why this reads the word rather than the
        // field's presence: open plain is the absence of wild ground, and a card
        // paid for "every different kind" would otherwise be paid once for
        // having nothing.
        if (feature === undefined || feature === 'none') continue;
        if (!kinds.includes(feature)) kinds.push(feature);
      }
      return kinds.length;
    }
    case 'distinctWorkedGreatWorks': {
      // The twin one layer of the ground up, and the marker is the improvement
      // table's own (`greatPerson`, presence is the marker) asked through
      // `tileConditionHolds` — the same reading `workingGreatWork` admits a town
      // on — so a card that pays per kind and a card that admits a town for
      // working any cannot disagree about what a master's ground is.
      if (!city) return 0;
      const kinds: ImprovementId[] = [];
      for (const cell of city.workedTiles) {
        const tile = getTileAt(state.map, cell.col, cell.row);
        if (!tile || !tileConditionHolds(tile, { test: 'greatWork' })) continue;
        const improvement = tile.improvement;
        if (improvement === undefined || kinds.includes(improvement)) continue;
        kinds.push(improvement);
      }
      return kinds.length;
    }
    case 'distinctBuildingCategories': {
      // `buildingsInCity` counting shelves instead of roofs — wonders and empire
      // buildings included, for that count's stated reason: a marvel is a
      // building, and the court is paid for what the town has raised. Over
      // what the town holds (`townBuildings`, Expansionist batch E12).
      if (!city) return 0;
      const shelves: BuildingCategory[] = [];
      for (const id of townBuildings(state, city)) {
        // A row of two kinds stands on both shelves.
        for (const shelf of buildingCategories(id)) {
          if (!shelves.includes(shelf)) shelves.push(shelf);
        }
      }
      return shelves.length;
    }
    case 'legacyFamilies': {
      // **Held, not earned** — the one place this count parts company with
      // `greatPeopleEarned`, which counts a revoked record because "earned this
      // game" is what its line says. The Living Canon is paid for the legacies
      // that still pay it, so a revoked mark leaves the count that turn.
      const player = playerById(state, playerId);
      if (!player) return 0;
      const families: Family[] = [];
      for (const held of player.legacies) {
        if (held.revoked === true) continue;
        const family = greatPersonDef(held.id).family;
        if (!families.includes(family)) families.push(family);
      }
      return families.length;
    }
    case 'firstBuildingsInCity':
      // **Off the world's ledger, never off the board** — The Chronicle of
      // Works. The whole reason the record exists: "a culture building you
      // complete *for the first time* in a city" is a fact about what has
      // already happened, and a town that raised a Monument and lost it to a
      // conqueror still built it. Narrowed to one shelf by the row's own
      // `category`, exactly as `buildingsOfCategory` is; a row naming none
      // counts every first roof every town of this empire has raised.
      //
      // The **row** is read out of the key and the shelf off the row, rather
      // than the shelf being stored: the ledger is per building type per town
      // (the design doc's *"counts each culture building type once per city"*),
      // and a second key holding what `buildingDef` already says would be a
      // second answer to drift from.
      return countFirsts(state, playerId, 'buildingInCity', (key) => {
        if (effect.category === undefined) return true;
        const row = firstKeyTail(key);
        return isBuildingId(row) && isBuildingOfCategory(row, effect.category);
      });
    case 'firstConversions':
      // Its sibling off the same ledger. *Foreign* is decided where the record
      // is written and never re-derived here, so a town converted while it was
      // somebody else's and taken a decade later is still a verse the hymnal
      // wrote first.
      return countFirsts(state, playerId, 'conversion');
    case 'citiesKeepingRite': {
      let total = 0;
      for (const town of state.cities) {
        if (town.ownerId !== playerId) continue;
        if (cityRite(state, town) !== null) total += 1;
      }
      return total;
    }
    case 'guildsmen': {
      // Scientific batch S2, The Scholars' Guild: the citizens in the trades,
      // narrowed to one trade by the row's `family`, and to the town the line
      // is paid in by `within: 'city'`.
      if (effect.within === 'city') return city ? guildsmenIn(city, effect.family) : 0;
      let total = 0;
      for (const town of state.cities) {
        if (town.ownerId === playerId) total += guildsmenIn(town, effect.family);
      }
      return total;
    }
    case 'techLead':
      // Scientific batch S3, The Secret Arts. See `techLead` (`rivals.ts`).
      return techLead(state, playerId).length;
    case 'techGap':
      // Scientific batch S3. Every met empire together here; a trade route
      // asks it of the empire at the far end (`cardRouteYieldLines`).
      return techGap(state, playerId).length;
    case 'beliefsHeld':
      return beliefsHeldBy(state, playerId);
    case 'turnsSinceFounded': {
      let longest = 0;
      for (const religion of heldReligions(state, playerId)) {
        longest = Math.max(longest, state.turn - religion.foundedTurn);
      }
      return longest;
    }
    case 'faithSpent':
      // Devotion batch DV3, The Book of Life: read off the record, as
      // `goldSpent` is. See `Player.faithSpent` for the seven places that raise
      // it.
      return Math.max(0, playerById(state, playerId)?.faithSpent ?? 0);
    case 'frontRowTenths': {
      // Devotion batch DV3, the shared The Rising Nave (the triage's reading
      // 18): the hammers in the basket against the front row's cost, in whole
      // tenths, at most ten. The cost is `queueItemCost`, the one price the
      // basket is charged, so this and the progress bar cannot disagree. A
      // project never finishes, so it has no progress to count.
      if (city === undefined) return 0;
      const front = city.queue[0];
      if (front === undefined || front.kind === 'project') return 0;
      const cost = queueItemCost(state, city.ownerId, front);
      if (cost === null || cost <= 0) return 0;
      return Math.min(10, Math.floor((Math.max(0, city.hammerBasket) * 10) / cost));
    }
    // Magisterial batch MG4: the collection. The Universal Library counts every
    // Order held (reading 7); The Polymath's Study counts the decks among them,
    // and Travelling Players only those among the seated cards (reading 8).
    case 'ordersHeld':
      return ordersHeldCount(state, playerId);
    case 'decksHeld':
      return decksHeldCount(state, playerId, effect.seated === true);
    // Magisterial batch MG7, The Pandects (reading 20): every Doctrine held,
    // of any deck. A Doctrine is held for the whole game.
    case 'doctrinesHeld':
      return playerById(state, playerId)?.statecraft.doctrines.length ?? 0;
    // Dominion batch D4: three lifetime records. A fallen unit or a taken town
    // leaves nothing on the board to count, so each is a counter on the player.
    case 'enemiesKilled':
      return Math.max(0, Math.floor(playerById(state, playerId)?.enemiesKilled ?? 0));
    case 'unitsLost':
      return Math.max(0, Math.floor(playerById(state, playerId)?.unitsLost ?? 0));
    case 'citiesCaptured':
      return Math.max(0, Math.floor(playerById(state, playerId)?.citiesCaptured ?? 0));
    case 'greatPeopleGained': {
      // Dominion batch D5, The Mural Crown: great people gained, narrowed to
      // one family when the row names one. The same kind of record as the three
      // above: a spent great person leaves nothing on the board.
      const player = playerById(state, playerId);
      if (!player) return 0;
      if (effect.family === undefined) return Math.max(0, Math.floor(player.greatPeopleRecruited));
      return Math.max(0, Math.floor(player.greatPeopleByFamily?.[effect.family] ?? 0));
    }
    // Dominion batch D11, The Res Gestae: the commissions this empire has met,
    // of every deck, read off the record `runCommissions` writes.
    case 'commissionsMet':
      return playerById(state, playerId)?.statecraft.commissionsFulfilled?.length ?? 0;
    // Expansionist batch E2, The Book of Settlements: the towns this empire has
    // founded, its first included. A record, for `citiesCaptured`' reason: a
    // town lost or razed leaves nothing on the board to say who founded it.
    case 'citiesFounded': {
      const founded = Math.max(0, Math.floor(playerById(state, playerId)?.citiesFounded ?? 0));
      // The Resettlement (small set): a captured town the seat holds counts as founded.
      if (!cardBehaviorRule(state, playerId, 'capturedCountAsFounded')) return founded;
      return founded + state.cities.filter((town) => town.ownerId === playerId && town.captured).length;
    }
    case 'citiesAdmitted': {
      // Expansionist batch E2: the towns a scope admits (The Land's Great Work,
      // The Great Aqueducts, The Imperial Highways). Founding order, through
      // the one town walk, and the ordinary scope question asked of each town.
      // A row with no scope counts nothing, the reading of a missing argument.
      // The walk is its own function since Commerce batch T4, so The Great
      // Fair's goal counts the same towns (`countCitiesAdmitted`).
      const test = effect.admits;
      if (test === undefined) return 0;
      return countCitiesAdmitted(state, playerId, test);
    }
    case 'publicWorks': {
      if (effect.within === 'city') return city ? publicWorksInTown(state, city) : 0;
      // `admits` narrows the towns counted (The Royal Road: the capital's).
      const admits = effect.admits;
      let total = 0;
      for (const town of citiesOf(state, playerId)) {
        if (admits !== undefined && !cityScopeAdmits(state, town, admits, playerId)) continue;
        total += publicWorksInTown(state, town);
      }
      return total;
    }
    case 'townsInRange': {
      // The Daughter Towns. `admits` narrows them (The Burghal Hidage: the
      // garrisoned ones).
      if (!city) return 0;
      const admits = effect.admits;
      const near = townsInRange(state, playerId, city, effect.range ?? 0);
      const counted = admits === undefined ? near : near.filter((town) => cityScopeAdmits(state, town, admits, playerId));
      return counted.length;
    }
    case 'garrisonRanks': {
      if (!city) return 0;
      const counts = isOrderId(card) || isDoctrineId(card) || isGovernmentId(card);
      return garrisonSum(state, city, (unit) =>
        ranksHeld(unit) * (counts && cardBehaviorRuleFor(state, unit, 'doubleGarrisonBonus') ? 2 : 1));
    }
    case 'garrisonStrength': {
      // The Legion Workshops: each unit's part is rounded down before the sum.
      if (!city) return 0;
      const share = Math.max(1, effect.strengthShare ?? 1);
      const counts = isOrderId(card) || isDoctrineId(card) || isGovernmentId(card);
      return garrisonSum(state, city, (unit) =>
        Math.floor(unitDef(unit.type).combatStrength / share) *
          (counts && cardBehaviorRuleFor(state, unit, 'doubleGarrisonBonus') ? 2 : 1));
    }
    case 'alliances':
      return alliancesHeld(state, playerId);
    case 'questsCompleted':
      return Math.max(0, playerById(state, playerId)?.questsCompleted ?? 0);
    case 'envoys': {
      let total = 0;
      for (const town of state.independents ?? []) total += envoysIn(state, town, playerId);
      return total;
    }
    case 'friends':
      return pactsOf(state, playerId).length;
    case 'patronTowns':
      return patronages(state, playerId).length;
    case 'missionsAbroad': {
      const towns: number[] = [];
      for (const { city: town, mission } of missionsOf(state, playerId)) {
        if (town.ownerId === playerId || !missionIsOpen(state, mission) || towns.includes(town.id)) continue;
        towns.push(town.id);
      }
      return towns.length;
    }
    case 'pressureFelt':
      return city ? pressureFelt(state, city, playerId) : 0;
    case 'buildingsInRange': {
      // The Ever-Normal Granaries: one for each other town in range that holds
      // the building, as `buildingsOfKind` counts one for each town.
      const wanted = effect.building;
      if (!city || wanted === undefined) return 0;
      let total = 0;
      for (const town of townsInRange(state, playerId, city, effect.range ?? 0)) {
        if (townHoldsBuilding(state, town, wanted)) total += 1;
      }
      return total;
    }
    case 'publicWorkKindsInRange': {
      // The Travelling Masons: the kinds in this town and in the other towns
      // in range, each kind once. An array, searched, because this is an
      // outcome and nothing here iterates a keyed collection for one.
      if (!city) return 0;
      const kinds: string[] = [];
      for (const town of [city, ...townsInRange(state, playerId, city, effect.range ?? 0)]) {
        for (const kind of publicWorkKindsInTown(state, town)) {
          if (!kinds.includes(kind)) kinds.push(kind);
        }
      }
      return kinds.length;
    }
    case 'distinctWorkedImprovements': {
      // The Three-Field System: `distinctWorkedFeatures`' walk, with the work on
      // each hex kept instead of its feature.
      if (!city) return 0;
      const kinds: string[] = [];
      for (const cell of city.workedTiles) {
        const work = getTileAt(state.map, cell.col, cell.row)?.improvement;
        if (work === undefined || kinds.includes(work)) continue;
        kinds.push(work);
      }
      return kinds.length;
    }
    case 'hexesFromCapital': {
      // The Planted Towns: centre to centre, on the wrapped board.
      if (!city) return 0;
      const capital = capitalCityOf(state, playerId);
      if (capital === undefined || capital.id === city.id) return 0;
      return wrappedDistance(state.map, offsetToAxial(city.col, city.row), offsetToAxial(capital.col, capital.row));
    }
    case 'censusesLed': {
      // Doctrine batch DT13, The Censors: read from the census's own record, so
      // nothing is stored beside it. A census taken while the seat held the
      // Doctrine counts: the phases run before the turn advances, so a census in
      // the resolution of the turn the Doctrine was taken carries that turn, and
      // the census before it carries an earlier one.
      if (effect.within === 'city' && !city) return 0;
      const since =
        effect.sinceDoctrine === undefined ? 0 : doctrineTakenTurn(state, playerId, effect.sinceDoctrine);
      let led = 0;
      for (const record of state.census?.taken ?? []) {
        if (record.leaderId === playerId && record.turn >= since) led += 1;
      }
      return led;
    }
    default: {
      const unhandled: never = count;
      void unhandled;
      return 0;
    }
  }
}

/**
 * The eight `following…` counts, over one sweep of `state.cities`.
 *
 * `cityReligion` is derived from the citizens, so this cannot disagree with the
 * banner a town flies; `state.cities` is founding order, which is what makes the
 * count an outcome the state's own order decides. **Empires** are counted
 * through a list rather than a `Set`, for the determinism rule — nothing in this
 * game iterates a `Set` — even though a count is order-blind, because the shape
 * of the loop is what the next person copies.
 *
 * "The religion this empire founded" became **the religions whose holy city this
 * empire holds** with the 2026-08-28 ruling, because these counts exist to size
 * the founder's trickle and the trickle follows the stones. A conqueror holding
 * two seats counts both tides; a founder who has lost his holy city counts
 * neither, which is the whole of what losing it costs.
 */
function followingCount(
  state: GameState,
  playerId: number,
  count: CountKind,
  effect: CardPaysEffect,
): number {
  const held = heldReligions(state, playerId);
  if (held.length === 0) return 0;
  const follows = (city: City): boolean => {
    const followed = cityReligion(city);
    return followed !== null && held.some((religion) => religion.id === followed);
  };
  let cities = 0;
  let foreign = 0;
  let population = 0;
  let foreignPopulation = 0;
  let withBuilding = 0;
  let withWonder = 0;
  let shelved = 0;
  const empires: number[] = [];
  for (const city of state.cities) {
    if (!follows(city)) continue;
    cities += 1;
    population += city.population;
    if (city.ownerId !== playerId) {
      foreign += 1;
      // **The congregation beyond your own borders**, counted in people rather
      // than in towns — Pilgrims'. The same clause as the line above, because it
      // is the same question asked at the other scale.
      foreignPopulation += city.population;
    }
    // What the town holds (`townHoldsBuilding`, Expansionist batch E12), for
    // its owner's law.
    if (effect.building !== undefined && townHoldsBuilding(state, city, effect.building)) {
      withBuilding += 1;
    }
    // **The town, once, however many marvels stand in it** — the count is of
    // cities that hold one, so the walk stops at the first. Off the town's own
    // shelf rather than off `state.wonders`, which is what makes a captured
    // marvel change this count with the flag over it.
    if (city.buildings.some((id) => isWonder(id))) withWonder += 1;
    // **The buildings, not the towns**: every roof of the named shelf in every
    // following city. A line naming no category counts nothing, which is the
    // count's own stated answer for a question that never said which.
    if (effect.category !== undefined) {
      for (const id of townBuildings(state, city)) {
        // Another empire's town answers for its row alone: The Canons of the Holy
        // Sepulchre is a law about the buildings its own holder buys.
        const counts = city.ownerId === playerId
          ? countsAsCategory(state, city, id, effect.category)
          : isBuildingOfCategory(id, effect.category);
        if (counts) shelved += 1;
      }
    }
    if (!empires.includes(city.ownerId)) empires.push(city.ownerId);
  }
  if (count === 'followingForeign') return foreign;
  if (count === 'followingPop') return population;
  if (count === 'followingForeignPop') return foreignPopulation;
  if (count === 'followingEmpires') return empires.length;
  if (count === 'followingWithBuilding') return effect.building === undefined ? 0 : withBuilding;
  if (count === 'followingCitiesWithWonder') return withWonder;
  if (count === 'followingBuildingsOfCategory') return shelved;
  return cities;
}

/**
 * Improved seams of one kind, at whichever scale the line asks for.
 *
 * The body `improvedBonusResources` always had, lifted the day a second kind
 * wanted it (Shen Kuo's strategics), because the *reading* is the subtle part
 * and two copies of it would drift: at empire scale the count is of **copies**
 * — two improved wheat fields are two — and at town scale it is of **holdings**,
 * which is the uniqueness reading every city-scale resource question already
 * takes (`resourceEffects.ts`). One helper, so a card that names bonus seams and
 * one that names strategic seams can never disagree about what "improved" means.
 */
function improvedResources(
  state: GameState,
  playerId: number,
  kind: ResourceKind,
  effect: CardPaysEffect,
  city?: City,
): number {
  if (effect.within === 'city') {
    return city ? cityResources(state, city, kind).length : 0;
  }
  let total = 0;
  for (const id of controlledResources(state, playerId, kind)) {
    total += resourceCopies(state, playerId, id);
  }
  return total;
}

/**
 * **Does this town hold the ten-turn effect of a city project?** The
 * `celebrating` scope. The entries on `City.timed` name the project that hung
 * them and carry an absolute end turn, so a finished project and one a great
 * person's act held read the same.
 */
export function townCelebrates(state: GameState, city: City, project?: ProjectId): boolean {
  return (
    holdsTimedProject(state, city, project) ||
    ((project === undefined || project === 'festival') && keepsFestival(state, city))
  );
}

/** Does a timed entry on this town name this project, or any project? */
function holdsTimedProject(state: GameState, city: City, project?: ProjectId): boolean {
  return (city.timed ?? []).some(
    (entry) =>
      isProjectId(entry.card) &&
      (project === undefined || entry.card === project) &&
      state.turn < entry.expiresTurn,
  );
}

/**
 * **Does this town always celebrate a Festival?** The Joyous Entries
 * (`worksKeepFestival`): its owner holds the rule and a citizen of the town works
 * a great person's work. Derived on each ask, so it stops when no citizen works
 * the hex. The rule is asked first, so a town without the card pays one lookup.
 */
export function keepsFestival(state: GameState, city: City): boolean {
  return (
    cardBehaviorRule(state, city.ownerId, 'worksKeepFestival') &&
    cityScopeAdmits(state, city, { test: 'workingGreatWork' })
  );
}

/**
 * The Festival's effect, for a town that keeps one without a project
 * (`keepsFestival`). Empty while the town also holds a Festival from a project or
 * a great artist's act, because the same project does not stack in one town.
 */
function keptFestivalEffects(state: GameState, city: City): LiveCardEffect[] {
  if (!keepsFestival(state, city) || holdsTimedProject(state, city, 'festival')) return [];
  const source = `${timedSourceWords('festival')} (${cardHoldingRule(state, city.ownerId, 'worksKeepFestival')})`;
  return (projectDef('festival').effects ?? []).map((effect) => ({ source, card: 'festival', effect }));
}

/**
 * **A figure of each unit in this town, added up**: its ranks for The
 * Soldier-Scholars, and any other figure a later card asks of a garrison. One
 * walk over the one garrison sweep.
 */
export function garrisonSum(state: GameState, city: City, figure: (unit: Unit) => number): number {
  let total = 0;
  for (const unit of garrisonOf(state, city)) total += figure(unit);
  return total;
}

/**
 * **The pressure this town feels this turn from the religions this empire
 * holds** (Pentecost): the lines the tide itself banks (`explainPressure`),
 * folded for those religions. Remembered on the economy clock, because the walk
 * asks for every holy site and road and a town's yields are read often.
 */
function pressureFelt(state: GameState, city: City, playerId: number): number {
  return slateMemo(state, 'economy', 'pressureFelt', `${city.id}:${city.ownerId}:${playerId}`, () => {
    const held = heldReligions(state, playerId);
    if (held.length === 0) return 0;
    let total = 0;
    for (const line of explainPressure(state, city)) {
      if (held.some((religion) => religion.id === line.religion)) total += line.amount;
    }
    return Math.max(0, total);
  });
}

/** The combat units standing in a city, in `state.units` order. */
/**
 * Does a great general of this town's owner stand on the town's own hex? The
 * `generalPresent` scope (The Bakufu, Dominion batch D4). It reads a unit the
 * way the general's combat aura does (`generalAuraLines` in `combat.ts`): by
 * the row's `greatWork` marker and the person's family, never by a type name.
 */
function generalPresent(state: GameState, city: City): boolean {
  for (const unit of state.units) {
    if (unit.ownerId !== city.ownerId) continue;
    if (unit.col !== city.col || unit.row !== city.row) continue;
    if (unitDef(unit.type).greatWork !== true) continue;
    const person = unit.person;
    if (person === undefined || !isGreatPersonId(person)) continue;
    if (greatPersonDef(person).family === 'general') return true;
  }
  return false;
}

/**
 * Who stands in this town, for the scopes and counts that ask about a garrison.
 *
 * Remembered on the economy clock, because these are asked for each route line and
 * each hex row and each ask walked every piece on the board. A soldier stepping on
 * or off a town's hex announces (`stepIsSeen`, clause 2), and so do a piece created,
 * removed or taken. The key holds the owner because a what-if may hand in a copy of
 * a town under a new owner. No caller may change the list; the return type says so.
 */
function garrisonOf(state: GameState, city: City): readonly Unit[] {
  // The Akritai's list has a bucket of its own: `bumpCityGate` carries the plain
  // one over a step, and a step beside a town can change this one.
  if (cardBehaviorRule(state, city.ownerId, 'garrisonFromBeside')) {
    return slateMemo(state, 'economy', 'garrisonBeside', `${city.id}:${city.ownerId}`, () =>
      state.units.filter(
        (unit) =>
          unit.ownerId === city.ownerId &&
          isCombatant(unitDef(unit.type)) &&
          townBesideUnit(state, unit)?.id === city.id,
      ),
    );
  }
  return slateMemo(state, 'economy', 'garrison', `${city.id}:${city.ownerId}`, () => {
    const list: Unit[] = [];
    for (const unit of state.units) {
      if (unit.ownerId !== city.ownerId) continue;
      if (unit.col !== city.col || unit.row !== city.row) continue;
      if (!isCombatant(unitDef(unit.type))) continue;
      list.push(unit);
    }
    return list;
  });
}

/**
 * **The town of its owner this unit stands in or beside**: the nearest within one
 * hex, the first in founding order on a tie, or `undefined` (The Akritai). One
 * town for each unit, so no unit is in two garrisons.
 */
export function townBesideUnit(state: GameState, unit: { ownerId: number; col: number; row: number }): City | undefined {
  const here = offsetToAxial(unit.col, unit.row);
  let beside: City | undefined;
  for (const town of state.cities) {
    if (town.ownerId !== unit.ownerId) continue;
    const distance = wrappedDistance(state.map, here, offsetToAxial(town.col, town.row));
    if (distance === 0) return town;
    if (distance === 1) beside ??= town;
  }
  return beside;
}

/**
 * What a `pays` rate reads.
 *
 * The three `…PerTurn` sources are handed in by `collectYields`, which has just
 * computed them — asking the yields again here would be a second sweep of every
 * city and a second answer. The two meter sources are read live, and only their
 * **positive** part counts: "per point of positive happiness" is what the cards
 * say, and a conversion that paid a malus would be a card that rewards misery.
 */
export interface EmpireRates {
  faithPerTurn?: number;
  culturePerTurn?: number;
  goldPerTurn?: number;
  /** What the **capital** banked in faith this turn. Theocracy's tithe. */
  capitalFaithPerTurn?: number;
  /**
   * What the towns that **keep this empire's faith** banked in faith this turn.
   * Cuius Regio's, read off the same sweep for `capitalFaithPerTurn`'s reason.
   */
  followingFaithPerTurn?: number;
  /** The empire's science per turn, used by scholars and by The Learned Embassy. */
  sciencePerTurn?: number;
  /**
   * What the empire's towns made in **food** and in **hammers** this turn — the
   * two voices that have no empire bank at all (`collectYields` has nowhere to
   * put them) and are therefore read rather than banked.
   *
   * `sciencePerTurn`'s siblings and here for its stated reason: no `RateSource`
   * names either, because a `pays` rate is quoted out of what an empire
   * *banked* and these are not banked anywhere. What wanted them is
   * `CountKind`'s `empireYield` — Horology's "science equal to your empire-wide
   * production" — which asks the books rather than sweeping the towns a second
   * time, so a periodic boon and a city's own sheet cannot disagree about what a
   * turn is worth.
   */
  productionPerTurn?: number;
  foodPerTurn?: number;
}

/**
 * What one turn of a voice is worth to this empire, as the exact figure.
 *
 * **Unfloored since batch X.** It used to floor every rate, on the reading that
 * a rate is a *count* of helpings; it is both — `helpings` divides it and floors
 * the quotient itself (so a count is unchanged), while a `fromRate` grant
 * multiplies it and used to throw away everything under a whole point. A fifth
 * of a turn's culture in an empire making four is 0.8, and 0.8 is what The
 * Natural Philosophers now pays.
 *
 * The two meters keep their own reading below: they are not yields.
 */
function rateOf(
  state: GameState,
  playerId: number,
  from: RateSource,
  rates: EmpireRates,
): number {
  switch (from) {
    case 'faithPerTurn':
      return Math.max(0, rates.faithPerTurn ?? 0);
    case 'capitalFaithPerTurn':
      return Math.max(0, rates.capitalFaithPerTurn ?? 0);
    case 'followingFaithPerTurn':
      return Math.max(0, rates.followingFaithPerTurn ?? 0);
    case 'culturePerTurn':
      return Math.max(0, rates.culturePerTurn ?? 0);
    case 'goldPerTurn':
      return Math.max(0, rates.goldPerTurn ?? 0);
    case 'renownPerTurn':
      return renownPerTurn(state, playerId);
    case 'sciencePerTurn':
      return Math.max(0, rates.sciencePerTurn ?? 0);
    case 'happiness':
      return Math.max(0, happinessReading(state, playerId));
    case 'authority':
      return Math.max(0, authorityReading(state, playerId));
    default: {
      const unhandled: never = from;
      void unhandled;
      return 0;
    }
  }
}

/**
 * The counts that are asked **of a town** rather than of an empire.
 *
 * The register for the one reader that has to know the difference
 * (`cardHappiness`, which sums a city count across the realm). `countOf` answers
 * 0 for a city count with no city, so this is about *which question* rather than
 * about a guard — and it is a list rather than a chain of `||` so that a count
 * added to the union is added here beside it.
 */
export const CITY_SCOPED_COUNTS: readonly CountKind[] = [
  'garrison',
  'garrisonWatch',
  'workedHills',
  'buildingsInCity',
  'workedTilesInCity',
  'workedUnimprovedTiles',
  'defensiveBuildings',
  'mannedDefences',
  // The three distinct-kind counts asked of a town's own ground and its own
  // roofs (D2b). Each is `workedTilesInCity`'s or `buildingsInCity`' walk with
  // the kinds kept, so each can only ever be answered by a caller holding a
  // town — the register's whole subject.
  'distinctWorkedFeatures',
  'distinctWorkedGreatWorks',
  'distinctBuildingCategories',
  // Devotion batch DV3: how far a town's current build has come. Only a town
  // has a queue.
  'frontRowTenths',
  // The Expansionist build of 2026-12-18: each is measured from one town (the
  // towns around it, the works it works, its distance from the capital).
  // The deck rework of 2026-12-24.
  'garrisonRanks',
  'garrisonStrength',
  'pressureFelt',
  'townsInRange',
  'buildingsInRange',
  'publicWorkKindsInRange',
  'distinctWorkedImprovements',
  'hexesFromCapital',
];

/**
 * Is *this line* asked of a town rather than of a realm?
 *
 * The register above says which counts can only ever be asked of a town;
 * `within: 'city'` is a **line** narrowing a count that could be asked either
 * way (the Temple of Artemis' bonus resources), so the question is about the
 * effect and not only about the `CountKind`. One predicate, so a reader that
 * sums across the empire's towns and one that is handed a single town agree
 * about which is which.
 */
export function isCityScopedCount(effect: CardPaysEffect): boolean {
  if (effect.within === 'city') return true;
  return effect.count !== undefined && CITY_SCOPED_COUNTS.includes(effect.count);
}

/**
 * A `pays` row's basis, with the default spelt — batch E5's one reading of an
 * absent field.
 *
 * `'flat'` is the default because the four flat kinds are most of the table and
 * a row saying nothing is saying "the bag above" (`CardPaysEffect`). Read
 * wherever an arm asks "is this mine", so the default lives in one place rather
 * than in eleven `?? 'flat'`s that could drift apart.
 */
function basisOf(effect: CardPaysEffect): PayBasis {
  return effect.basis ?? 'flat';
}

/**
 * Does this row's helping pay one of the **six voices**, as a flat figure?
 *
 * The one question the count, mirror, share and rate bases all have to ask
 * before they touch `to`: a helping may pay a meter (`happiness`, `authority`)
 * or a percentage (`stage`), and neither of those belongs in a yield fold. Said
 * once, so the town's arm and the empire's cannot draw the line differently —
 * which is exactly what `pays.to !== 'yield'` did for them before E5.
 */
function paysAVoice(effect: CardPaysEffect): boolean {
  if (effect.stage !== undefined) return false;
  const to = effect.to;
  return to !== undefined && to !== 'happiness' && to !== 'authority';
}

/**
 * How many helpings a count (or a rate) buys, capped where the design caps it.
 *
 * Exported since D2b for the one reader outside this file — `cardRouteSlots`
 * (`draft.ts`), whose counted rider opens a road per helping — rather than
 * copied there: a second floor-and-cap is exactly the drift two surfaces naming
 * one count are supposed to be safe from.
 */
export function helpings(total: number, per: number | undefined, max: number | undefined): number {
  const step = per === undefined || per <= 0 ? 1 : per;
  let count = Math.floor(total / step);
  if (max !== undefined) count = Math.min(count, max);
  return Math.max(0, count);
}

/** One voice of a Scaler's current value: what the card gives in it now. */
export interface ScalerFigure {
  /** The voice or meter the part gains (`CardPaysEffect.to`). */
  voice: string;
  value: number;
}

/**
 * **A Scaler's current value**, one figure for each voice it gains (batch DS8).
 * The card face prints it, so a player sees what the card has grown to.
 *
 * Each part is its starting value plus one gain for each helping its count buys,
 * by the same `helpings` the `tally` count is folded by. `count` is the card's
 * own tally (`tallyOf`). Nought gives the starting value, which is what an
 * offered card or a Compendium page shows. The figure is the card's own value:
 * it leaves out a chair that counts twice and a government that raises it,
 * which the stamp and the ledger read.
 */
export function scalerFigures(id: OrderId, count: number): ScalerFigure[] {
  return scalerShape(orderDef(id).effects).parts.map((part) => ({
    voice: part.line.to ?? '',
    value: part.start + (part.line.amount ?? 0) * helpings(count, part.line.per, part.line.max),
  }));
}

// --- flat yields ------------------------------------------------------------

/** One line of what a card pays, in all six voices. `ResourceYieldLine`'s twin. */
export interface CardYieldLine {
  card: CardId;
  source: string;
  food: number;
  production: number;
  gold: number;
  science: number;
  culture: number;
  faith: number;
  /**
   * The religion whose **founder's share** this line is, copied from the live
   * entry (`LiveCardEffect.founderShare`). Absent on every other line. When
   * set, this is the line's source and `card` is not.
   */
  founderShare?: ReligionId;
}

function emptyLine(card: CardId, source: string): CardYieldLine {
  return { card, source, food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
}

export const VOICES: readonly CityYieldKey[] = [
  'food',
  'production',
  'gold',
  'science',
  'culture',
  'faith',
];

/** True when a line pays nothing at all. Such lines are never in a list. */
function paysSomething(line: CardYieldLine): boolean {
  return VOICES.some((key) => line[key] !== 0);
}

/**
 * **The great-person works in this empire's borders**, in one town or in all of
 * them, and only the ones that stand on a hex. A wonder that counts as a work
 * (`wondersAreWorks`) is not one, so it is never counted a second time as a
 * wonder.
 */
function realWorksHeld(state: GameState, playerId: number, city?: City): number {
  let works = countTilesInBorders(state, playerId, { test: 'greatWork' }, city);
  for (const town of city === undefined ? citiesOf(state, playerId) : [city]) works -= ghostWorksInTown(state, town);
  return works;
}

/**
 * **The wonders this empire holds, as its cards count them**: in one town, or in
 * all of them. Under The Peregrini (`worksAreWonders`) each great-person work in
 * its borders counts as one too. Score and the census read `wondersHeldBy`, which
 * counts wonders alone.
 */
export function wondersForCards(state: GameState, playerId: number, city?: City): number {
  const wonders = city === undefined ? wondersHeldBy(state, playerId) : city.buildings.filter(isWonder).length;
  if (!cardActionRule(state, playerId, 'worksAreWonders')) return wonders;
  return wonders + realWorksHeld(state, playerId, city);
}

export function ghostWorksInTown(state: GameState, city: City): number {
  const wonders = city.buildings.filter(isWonder).length;
  return wonders && cardActionRule(state, city.ownerId, 'wondersAreWorks') ? wonders : 0;
}

/** An amplifier combines its tile condition with the condition on the Order it reads.
 * A ghost work satisfies a work condition, including inside those combinations. */
function admitsGhostWork(on: TileCondition): boolean {
  if (on.test === 'all') return on.of.length > 0 && on.of.every(admitsGhostWork);
  if (on.test === 'any') return on.of.some(admitsGhostWork);
  return on.test === 'greatWork';
}

/** A wonder has no hex or base yield. Only card lines for a work can pay on it. */
export function wonderWorkYieldLines(state: GameState, city: City): CardYieldLine[] {
  const wonders = city.buildings.filter(isWonder);
  if (wonders.length === 0) return [];
  const lines = [...cardTileLines(state, city.ownerId), ...scopedCardTileLines(state, city)].filter(
    line => admitsGhostWork(line.on) && !line.ownYieldOnly && !line.perAdjacentMountain && !line.perNeighbour,
  );
  const flat = lines.filter(line => line.card !== undefined && VOICES.some(voice => line[voice] !== 0));
  if (flat.length === 0) return [];
  const base = Object.fromEntries(VOICES.map(voice => [voice, flat.reduce((sum, line) => sum + line[voice], 0)])) as Record<CityYieldKey, number>;
  const result: CardYieldLine[] = [];
  for (const wonder of wonders) {
    const name = buildingDef(wonder).name;
    for (const row of flat) {
      const line = emptyLine(row.card!, `${row.source} · ${name}`);
      for (const voice of VOICES) line[voice] = row[voice];
      result.push(line);
    }
    // A wonder has no improvement yield for `percent` to multiply.
    // Only whole-hex shares reach its card bonuses, including amplifier lines.
    for (const row of lines) {
      const percent = row.wholePercent ?? 0;
      if (percent === 0 || row.card === undefined) continue;
      const line = emptyLine(row.card, `${row.source} · ${name}`);
      for (const voice of VOICES) line[voice] = base[voice] * percent / 100;
      result.push(line);
    }
  }
  return result;
}

/**
 * Every flat yield this empire's cards pay **this city**: the town `pays`
 * shapes a scope admits, then every city-scoped `pays` count payout.
 *
 * Folded into `foldCity` exactly as `cityResourceYields` is, and printed line
 * by line by the city panel — one list, one fold, rule 5.
 */
export function explainCardCityYields(state: GameState, city: City): CardYieldLine[] {
  const owner = city.ownerId;
  const list: CardYieldLine[] = [];
  for (const { card, yields } of city.captureGrants ?? []) {
    list.push({ ...emptyLine(card, anyCardDef(card).name), ...yields });
  }
  const targeted = targetedYieldRises<CardYieldLine>(state, owner, scaleYieldLine, city);

  for (const { source, card, effect } of cityEffectsOfKind(state, city, 'pays')) {
    if (effect.where !== 'city' || basisOf(effect) !== 'flat') continue;
    // **A row that pays somebody else is not read here.** `payee` is the batch
    // D2e exception and it is read in exactly one place (`foreignPostLines`
    // below, and the route fold for the route half) — so this pass, which is
    // "what my own law pays my own town", stays the common case it always was.
    if (effect.payee !== undefined) continue;
    if (!cityScopeAdmits(state, city, effect.scope)) continue;
    const line = emptyLine(card, label(source, scopeNote(effect.scope)));
    for (const key of VOICES) line[key] = (effect[key] ?? 0);
    if (paysSomething(line)) list.push(targeted.record(effect, line));
  }

  for (const { source, card, effect } of cityEffectsOfKind(state, city, 'pays')) {
    if (effect.basis !== 'count' || !paysAVoice(effect)) continue;
    if (effect.where === 'empire') continue;
    if (effect.payee !== undefined) continue;
    // **`capital` is a city line that lands in one town**, and it is read here
    // rather than in the empire fold because that is the only place a voice the
    // empire has no bank for can be paid at all: `collectYields` banks an empire
    // line as gold, science, culture or faith and drops food and production on
    // the floor, having no basket to put them in. The Guild Charter's hammers
    // are the first row to want one, so the seat of government is where they
    // land — one town, counted once, exactly as the card's own words say. Under The
    // Two Capitals (batch DT17) an Order's or a Doctrine's row lands in each of two.
    if (effect.where === 'capital' && !cardCapitalIds(state, owner).includes(city.id)) continue;
    // **Which towns admit it**, exactly as the flat arm above asks. It was
    // unasked here until batch O2 wrote the first counted row with a scope on it
    // (The Grain Fleet's coin per three citizens *in a coastal city*, and The
    // Entrepôt's per five *where a foreign road ends*) — the field was on the
    // shape and this arm was quietly paying every town. A silence rather than a
    // decision, and it is closed the way the flat line already said it.
    if (!cityScopeAdmits(state, city, effect.scope, owner)) continue;
    const times = helpings(countOf(state, owner, card, effect, city), effect.per, effect.max);
    if (times === 0) continue;
    const line = emptyLine(card, label(source, `×${times}`));
    line[effect.to as CityYieldKey] = (effect.amount ?? 0) * times;
    if (paysSomething(line)) list.push(targeted.record(effect, line));
  }

  // One voice paid again as another, off the buildings of one category — The
  // Curia's science out of its shrines. A **flat** line like the two above it, so
  // it lands before Entry XVII's percentages: a mirrored beaker is worth what a
  // library's beaker is worth, and staging it twice would be paying a science
  // bonus on faith. The sum is the buildings' own figures and never the town's
  // total — see `CardPaysEffect`. Over what the town holds (`townBuildings`,
  // Expansionist batch E12).
  for (const { source, card, effect } of cityEffectsOfKind(state, city, 'pays')) {
    if (effect.basis !== 'mirror' || effect.from === undefined || !paysAVoice(effect)) continue;
    if (!cityScopeAdmits(state, city, effect.scope)) continue;
    let mirrored = 0;
    for (const id of townBuildings(state, city)) {
      if (effect.category === undefined || !countsAsCategory(state, city, id, effect.category)) continue;
      mirrored += buildingDef(id)[effect.from] ?? 0;
    }
    if (mirrored === 0) continue;
    const line = emptyLine(card, label(source, `${effect.from} → ${effect.to}`));
    line[effect.to as CityYieldKey] = mirrored;
    if (paysSomething(line)) list.push(targeted.record(effect, line));
  }

  // The Casa de Contratación: the capital also gains the yields of the best
  // improved hex of each luxury. Flat lines like the three passes above.
  for (const line of capitalLuxuryHexLines(state, city)) list.push(line);

  // The Limitanei: a garrisoned town gains its best worked hex once more.
  for (const line of garrisonBestHexLine(state, city)) list.push(line);

  // The Same Track: what the public works of the towns around pay this town
  // again. Flat lines like the passes above.
  for (const line of sharedWorkLines(state, city)) list.push(line);

  // **The rises a tier-26 government gives the seated cards** (batch G1), taken
  // here, before a foreign empire's grant joins the list: a foreign card is not
  // seated in this town's owner's council, even when the owner holds a card of
  // the same name. Pushed last, after the engines, so no engine reads them.
  const raised = cardTypeRaiseLines(state, owner, list);

  // **What another empire's law pays this town** — the bilateral grant, batch
  // D2e. Before the deck reading below it on purpose: those engines are *this*
  // empire's laws raising *this* empire's card lines, and a grant from abroad is
  // neither. See `foreignPostLines`.
  for (const line of foreignPostLines(state, city)) list.push(line);

  // **The deck reading itself**, last and off a snapshot of everything above it.
  // See `deckModifierLines`: the engines are computed from the fold *as it stood
  // before any engine spoke*, so two of them cannot amplify each other and their
  // order cannot change what either pays.
  for (const line of deckModifierLines(state, owner, list, city)) list.push(line);
  for (const line of raised) list.push(line);
  list.push(...targeted.rises);
  if (ghostWorksInTown(state, city)) list.push(...wonderWorkYieldLines(state, city));

  return list;
}

/**
 * **What The Casa de Contratación pays a capital** (the
 * `capitalTakesBestLuxuryHexes` rule, the Commerce Doctrines of 2026-12-16):
 * one line for each luxury the empire holds on an improved hex in its
 * borders, with the yields of its best such hex. Empty in any other town.
 *
 * - **The best hex** is the one whose yields add up to the most, read as the
 *   town that owns it reads it (`tileContextAt`), so every card and work on the
 *   hex is in the figure. On a tie the first hex in map order wins.
 * - **The hex still pays its own town** when a citizen works it. The capital
 *   gains a copy.
 * - **The capital** is each town `cardCapitalIds` names, as for every other
 *   row a Doctrine pays a capital.
 * - The luxuries are in the resource table's order, so the list reads the same
 *   each time.
 */
function capitalLuxuryHexLines(state: GameState, city: City): CardYieldLine[] {
  const owner = city.ownerId;
  let holder: { source: string; card: CardId } | undefined;
  for (const { source, card, effect } of effectsOfKind(state, owner, 'rule')) {
    if (effect.rule !== 'capitalTakesBestLuxuryHexes') continue;
    holder = { source, card };
    break;
  }
  if (holder === undefined || !cardCapitalIds(state, owner).includes(city.id)) return [];
  const ground = groundFactsFor(state, owner);
  const owners = tileOwnerField(state);
  const best = new Map<ResourceId, { sum: number; yields: Record<CityYieldKey, number> }>();
  const tiles = state.map.tiles;
  for (let index = 0; index < tiles.length; index++) {
    if (owners.at(index) !== owner) continue;
    const tile = tiles[index]!;
    const resource = tile.resource;
    if (resource === undefined || tile.improvement === undefined) continue;
    if (!tileConditionHolds(tile, IMPROVED_LUXURY, undefined, undefined, state.turn, ground)) continue;
    const folded = foldTile(tile, tileContextAt(state, owner, tile));
    const yields = { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
    let sum = 0;
    for (const voice of VOICES) {
      yields[voice] = folded[voice] ?? 0;
      sum += yields[voice];
    }
    const held = best.get(resource);
    if (held === undefined || sum > held.sum) best.set(resource, { sum, yields });
  }
  const lines: CardYieldLine[] = [];
  for (const id of RESOURCE_IDS) {
    const found = best.get(id);
    if (found === undefined) continue;
    const line = emptyLine(holder.card, `${holder.source} · ${resourceDef(id).name}`);
    for (const voice of VOICES) line[voice] = found.yields[voice];
    if (paysSomething(line)) lines.push(line);
  }
  return lines;
}

/**
 * **What The Limitanei pays a garrisoned town** (the `garrisonedBestHexTwice`
 * rule): one line with the yields of its best worked hex, or none.
 *
 * - **The best hex** is the worked hex whose yields add up to the most, read with
 *   the town's own context as the town fold reads it. On a tie the first hex in
 *   map order wins. The town centre is not a worked hex.
 * - A town with no unit in it, or with no citizen on a hex, gains nothing.
 */
function garrisonBestHexLine(state: GameState, city: City): CardYieldLine[] {
  for (const { source, card, effect } of effectsOfKind(state, city.ownerId, 'rule')) {
    if (effect.rule !== 'garrisonedBestHexTwice') continue;
    if (!cityScopeAdmits(state, city, { test: 'garrisoned' })) return [];
    const ctx = cityContext(state, city);
    let best: { sum: number; index: number; line: CardYieldLine } | undefined;
    for (const cell of city.workedTiles) {
      const tile = getTileAt(state.map, cell.col, cell.row);
      if (tile === undefined) continue;
      const folded = foldTile(tile, ctx);
      const line = emptyLine(card, `${source} · best hex`);
      let sum = 0;
      for (const voice of VOICES) {
        line[voice] = folded[voice] ?? 0;
        sum += line[voice];
      }
      const index = tileIndex(state.map, tile.col, tile.row);
      if (best === undefined || sum > best.sum || (sum === best.sum && index < best.index)) best = { sum, index, line };
    }
    return best !== undefined && paysSomething(best.line) ? [best.line] : [];
  }
  return [];
}

/**
 * **What The Same Track pays a connected town** (the
 * `publicWorksPayConnectedNeighbours` rule, the Expansionist build of
 * 2026-12-18): one line for each other town of the empire within the rule's
 * range, holding the yields its public work buildings pay by their own rows.
 *
 * - **The town that receives must be connected**; the town that gives need
 *   not be (the build list's note). The capital is a connected town (the
 *   ruling of 2026-12-19), so it receives from the other towns in range. A
 *   town never pays itself (`townsInRange` leaves it out).
 * - **A building's own row only** (`explainBuildingYield`), never what a card
 *   adds to it. A building a card says the giver holds pays as a built one does
 *   (`townBuildings`). A mill pond is a hex and not a building, so it pays
 *   nothing here.
 * - Towns in founding order, buildings in the giver's own order, so the list
 *   reads the same each time.
 */
function sharedWorkLines(state: GameState, city: City): CardYieldLine[] {
  const rule = cardRangedRule(state, city.ownerId, 'publicWorksPayConnectedNeighbours');
  if (rule === null || !cityScopeAdmits(state, city, { test: 'connected' })) return [];
  const lines: CardYieldLine[] = [];
  for (const giver of townsInRange(state, city.ownerId, city, rule.range)) {
    const line = emptyLine(rule.card, `${rule.source} · ${giver.name}`);
    for (const id of townBuildings(state, giver)) {
      if (!isPublicWork(id)) continue;
      for (const row of explainBuildingYield(id)) {
        for (const voice of VOICES) line[voice] += row[voice];
      }
    }
    if (paysSomething(line)) lines.push(line);
  }
  return lines;
}

/**
 * **What foreign empires' laws pay this town for the houses they keep in it** —
 * The Foreign Factor's coin to its host (batch D2e, the bilateral grant).
 *
 * The first thing in the game where player A's card puts a yield in player B's
 * books, so three things are worth stating plainly.
 *
 * **It lands in the payee's own explanation.** The list this returns is part of
 * `explainCardCityYields`, which is `explainCity` step 3 — so the coin appears
 * on the host's own city sheet, with the foreign card's name on it, and the
 * host's total is still the fold of the host's list. That is rule 5, and it is
 * the reason this is a list here rather than a transfer somewhere else.
 *
 * **The town's own record is the index.** `City.posts` already says which
 * empires keep a house here, so the walk is over that short list and not over
 * every seat in the game: a town no foreign trader has settled in reads one
 * absent key and stops. Nothing has to be hoisted and no sweep has to be
 * ordered.
 *
 * **The order is stated.** `City.posts` is an array appended in the order the
 * presences began, and each payer's rows come out of `effectsOfKind`, which is
 * an array too. Two empires paying each other cannot race: every city is priced
 * before any bank is credited (`collectYields`), and neither empire's fold
 * reads the other's totals.
 *
 * Own-empire records are skipped. A card that wants to pay your own provinces
 * for holding your own house says so with the `holdsPost` scope and no `payee`,
 * and is paid by the ordinary pass above — see `CardPaysEffect.payee`.
 */
function foreignPostLines(state: GameState, city: City): CardYieldLine[] {
  const posts = city.posts;
  if (posts === undefined || posts.length === 0) return [];
  const list: CardYieldLine[] = [];
  for (const post of posts) {
    if (post.by === city.ownerId) continue;
    // The suspensions come with the reading, so a war or a blockade silences
    // every foreign grant at once rather than each card carrying the clause.
    if (!cityPostPays(state, city, post.by)) continue;
    const payer = state.players[post.by];
    if (payer === undefined) continue;
    for (const { source, card, effect } of effectsOfKind(state, post.by, 'pays')) {
      if (effect.where !== 'city' || effect.payee !== 'host') continue;
      if (basisOf(effect) !== 'flat') continue;
      // Any further narrowing is asked with the **payer** as the viewer, which
      // is what makes "your" mean the payer's in a scope on somebody else's
      // town.
      if (!cityScopeAdmits(state, city, effect.scope, post.by)) continue;
      const line = emptyLine(card, `${source} · ${payer.name}`);
      for (const key of VOICES) line[key] = (effect[key] ?? 0);
      if (paysSomething(line)) list.push(line);
    }
  }
  return list;
}

type YieldAmplifier = Extract<CardEffect, { kind: 'cardYieldAmplifier' }>;

/** Check that the line requires a matching test, including in a compound scope. */
function scopeRequires(scope: CityScope | undefined, test: (part: CityScope) => boolean): boolean {
  if (scope === undefined) return false;
  if (scope.test === 'all') return scope.of.some((part) => scopeRequires(part, test));
  if (scope.test === 'any') return scope.of.length > 0 && scope.of.every((part) => scopeRequires(part, test));
  return test(scope);
}

/** A purchase can also trigger a payment for spending faith, gaining a building or claiming a hex. */
function isPurchaseOccasion(occasion: WindfallOccasion, purchase = false): boolean {
  return occasion === 'purchase' || occasion === 'tilePurchase' ||
    (purchase && (occasion === 'faithSpent' || occasion === 'buildingCompletion' || occasion === 'hexClaimed'));
}

/** Keep the rules for which lines these amplifiers reach in one place for the bot and the folds. */
export function yieldAmplifierReads(amplifier: YieldAmplifier, card: CardId, effect: CardEffect): boolean {
  if (amplifier.reads === 'purchaseOrders') {
    if (!isOrderId(card)) return false;
    if (effect.kind === 'windfallRider') return isPurchaseOccasion(effect.occasion, true);
    if (effect.kind !== 'pays') return false;
    return orderDef(card).effects.some(row => row.kind === 'pays' && row.count === 'tally' &&
      (row.tally === 'goldPurchase' || row.tally === 'faithPurchase' || row.alsoTallies?.includes('faithPurchase')));
  }
  if (amplifier.reads === 'buildingOrders') {
    if (!isOrderId(card)) return false;
    if (effect.kind === 'pays') {
      if (effect.payee !== undefined || effect.where === 'empire' || effect.where === 'route') return false;
      if (effect.basis === 'count' && effect.stage === undefined && effect.to !== undefined && !paysAVoice(effect)) return false;
      if (effect.basis === 'mirror') return true;
      if (effect.basis === 'count' && effect.within === 'city' &&
          (effect.count === 'buildingsOfKind' || effect.count === 'buildingsOfCategory' ||
           effect.count === 'buildingsOfCategories' || effect.count === 'buildingsSupplying' ||
           effect.count === 'publicWorks')) return true;
    } else if (effect.kind !== 'percentYields' && effect.kind !== 'productionBonus' && effect.kind !== 'greatWorkBonus') {
      return false;
    }
    return scopeRequires(effect.scope, (part) => part.test === 'hasBuilding' ||
      part.test === 'buildingsOfCategory' || part.test === 'hasEmpireBuilding' || part.test === 'hasBuildingYielding');
  }
  if (amplifier.reads === 'townCards') {
    // The flat yields a card pays to a town itself: its flat, counted and
    // mirrored lines. A share of another yield is a percentage, and a count
    // with a `stage` is one too (`paysAVoice`).
    if ((!isOrderId(card) && !isDoctrineId(card)) || readsBeliefsAgain(card)) return false;
    if (effect.kind !== 'pays' || effect.payee !== undefined) return false;
    if (effect.where !== 'city' && effect.where !== 'capital') return false;
    const basis = basisOf(effect);
    return basis === 'flat' || ((basis === 'count' || basis === 'mirror') && paysAVoice(effect));
  }
  if (amplifier.reads !== 'capitalCards' || (!isOrderId(card) && !isDoctrineId(card))) return false;
  switch (effect.kind) {
    case 'pays':
      if (effect.payee !== undefined || effect.where === 'empire' || effect.where === 'route') return false;
      if (effect.where === 'capital') return true;
      break;
    case 'happiness':
    case 'authority':
      if (effect.per !== 'city') return false;
      break;
    case 'renown':
      if (effect.per !== 'city' && effect.within !== 'city') return false;
      break;
    case 'cityRenownPercent':
      if (effect.where === 'empire') return false;
      break;
    case 'productionBonus':
    case 'greatWorkBonus':
    case 'percentYields':
      break;
    default:
      return false;
  }
  return scopeRequires(effect.scope, (part) => part.test === 'capital' || part.test === 'trueCapital');
}

const NO_TARGETED_YIELD_RISES = {
  rises: [],
  record<T>(_effect: CardEffect, line: T): T {
    return line;
  },
};

/**
 * Collect rises as the reader resolves each original effect. Append them after
 * all the original lines so another amplifier cannot use a rise as its base.
 */
function targetedYieldRises<T extends { card?: CardId; source: string }>(
  state: GameState,
  playerId: number,
  scale: (line: T, amplifier: YieldAmplifier) => T | undefined,
  /** The town the lines pay. An amplifier with a `scope` (The Municipal Charters) raises nothing without one. */
  city?: City,
) {
  const rows = effectsOfKind(state, playerId, 'cardYieldAmplifier').filter(({ effect }) =>
    effect.scope === undefined || (city !== undefined && cityScopeAdmits(state, city, effect.scope)));
  if (rows.length === 0) return NO_TARGETED_YIELD_RISES;
  const rises: T[] = [];
  return {
    rises,
    record(effect: CardEffect, line: T): T {
      if (line.card === undefined) return line;
      for (const row of rows) {
        if (row.card === line.card || (row.effect.percent ?? 0) <= 0) continue;
        if (!yieldAmplifierReads(row.effect, line.card, effect)) continue;
        const extra = scale(line, row.effect);
        if (extra !== undefined) {
          rises.push({ ...extra, card: row.card, source: label(row.source, anyCardDef(line.card).name) });
        }
      }
      return line;
    },
  };
}

function yieldAmplifierShare(amount: number, amplifier: YieldAmplifier): number {
  return (Math.max(0, amount) * (amplifier.percent ?? 0)) / 100;
}

function scaledYields<T extends Pick<CardYieldLine, CityYieldKey>>(line: T, amplifier: YieldAmplifier): T {
  const extra = { ...line };
  for (const voice of VOICES) {
    extra[voice] = amplifier.yield === 'all' || amplifier.yield === voice ? yieldAmplifierShare(line[voice], amplifier) : 0;
  }
  return extra;
}

function scaleYieldLine<T extends Pick<CardYieldLine, CityYieldKey>>(line: T, amplifier: YieldAmplifier): T | undefined {
  const extra = scaledYields(line, amplifier);
  return VOICES.some((voice) => extra[voice] !== 0) ? extra : undefined;
}

function scaleYieldPercent<T extends { percent: number; yield?: CityYieldKey }>(line: T, amplifier: YieldAmplifier): T | undefined {
  if (amplifier.yield !== 'all' && amplifier.yield !== (line.yield ?? 'production')) return undefined;
  const percent = yieldAmplifierShare(line.percent, amplifier);
  return percent === 0 ? undefined : { ...line, percent };
}

function scaleMeterAmount<T extends { amount: number }>(line: T, amplifier: YieldAmplifier): T | undefined {
  const amount = yieldAmplifierShare(line.amount, amplifier);
  return amount === 0 ? undefined : { ...line, amount };
}

/**
 * **What the deck's engines add to a fold of card lines** — the additive
 * amplifier by voice (`cardYieldAmplifier`) and the position reader
 * (`slotPosition`), as their own labelled lines.
 *
 * One function over both folds, so "your Orders that give food give an
 * additional food" means the same thing to a town's sheet and to the empire's
 * books, and a third caller (the ground, `cardTileLines`) reads the same rules
 * through `tileAmplifierLines`.
 *
 * Three disciplines, all of them stated on the shapes and pinned by fixtures:
 *
 *   · **`base` is a snapshot.** Every engine reads the list as it stood before
 *     any engine spoke, so two amplifiers never compound and their order in the
 *     walk cannot change what either pays — `cardYieldConversions`' rule, one
 *     list over;
 *   · **the Orders' lines only, never its own.** The ruled sentence is *your
 *     Orders*; a government's signature, a wonder and a technology are not things
 *     a player arranged in a chair, and a card that read its own line would be an
 *     engine feeding itself;
 *   · **per line instance.** The flat is paid once per amplified line, which is
 *     what makes the additive form stack with a card that already dresses forty
 *     hexes — the user's stated reason for additive being the default.
 *
 * `city` is the town the fold belongs to, or absent for the empire's books; an
 * amplifier naming a `scope` is a fact about a town's ledger and pays nothing at
 * all in the empire fold, which is the honest reading rather than a guess about
 * where an empire line "is".
 */
function deckModifierLines(
  state: GameState,
  playerId: number,
  base: readonly CardYieldLine[],
  city?: City,
): CardYieldLine[] {
  const out: CardYieldLine[] = [];
  const live = city
    ? cityEffectsOfKind(state, city, 'cardYieldAmplifier')
    : effectsOfKind(state, playerId, 'cardYieldAmplifier');
  for (const { source, card, effect } of live) {
    if (effect.scope !== undefined && (!city || !cityScopeAdmits(state, city, effect.scope))) {
      continue;
    }
    // An amplifier with a tile test raises hex lines only (The Age of
    // Improvement, Expansionist batch E3), so it says nothing to a ledger.
    if (effect.on !== undefined || effect.reads === 'buildingOrders' || effect.reads === 'capitalCards' || effect.reads === 'townCards') continue;
    const line = emptyLine(card, source);
    let instances = 0;
    // **Whose lines** (`CardYieldAmplifierEffect.reads`): the Orders', or the
    // follower beliefs' (The Doctors of the Church) — and those only reach a
    // town's fold, so the empire's books are never read for them.
    const readsBeliefs = effect.reads === 'followerBeliefs';
    if (readsBeliefs && !city) continue;
    for (const paid of base) {
      if (paid.card === card) continue;
      if (readsBeliefs ? beliefPoolOf(paid.card as never) !== 'follower' : !isOrderId(paid.card)) {
        continue;
      }
      if (effect.reads === 'purchaseOrders' &&
          !orderDef(paid.card as OrderId).effects.some(row => row.kind === 'pays' && yieldAmplifierReads(effect, paid.card, row))) continue;
      let touched = false;
      for (const voice of VOICES) {
        if (effect.yield !== 'all' && effect.yield !== voice) continue;
        if (paid[voice] <= 0) continue;
        touched = true;
        line[voice] += (effect.amount ?? 0) + (paid[voice] * (effect.percent ?? 0)) / 100;
      }
      if (touched) instances += 1;
    }
    if (instances === 0 || !paysSomething(line)) continue;
    out.push({
      ...line,
      source: label(
        label(source, scopeNote(effect.scope)),
        `${instances} line${instances === 1 ? '' : 's'}`,
      ),
    });
  }

  const holder = playerById(state, playerId);
  const positions = city
    ? cityEffectsOfKind(state, city, 'slotPosition')
    : effectsOfKind(state, playerId, 'slotPosition');
  for (const { source, card, effect } of positions) {
    if (!holder) continue;
    // A `whole` row is the walk's, which has read the card again already. Read
    // here as well, its flat lines would pay a third time.
    if (effect.whole === true) continue;
    for (const index of chairIndicesAtPosition(holder, effect.position, effect.slot)) {
      const seated = holder.statecraft.slots[index]?.card;
      // A chair that is empty, does not exist, or holds this very card pays
      // nothing: an engine that read its own line would be an engine feeding
      // itself, exactly as an amplifier that read its own would.
      if (!isOrderId(seated) || seated === card) continue;
      const extra = (effect.factor - 1) / chairReadingsAt(state, playerId, index);
      if (extra === 0) continue;
      const line = emptyLine(card, label(source, orderDef(seated).name));
      for (const paid of base) {
        if (paid.card !== seated) continue;
        for (const voice of VOICES) {
          if (paid[voice] === 0) continue;
          line[voice] += paid[voice] * extra;
        }
      }
      if (paysSomething(line)) out.push(line);
    }
  }
  return out;
}

// --- the card-type amplifier (batch G1) -------------------------------------

/**
 * **The rise a `cardTypeAmplifier` row gives one seated card**: the row's card
 * and label, for the line the rise prints, and the percentage of every row that
 * names the card's type, added together.
 */
export interface CardTypeRaise {
  card: CardId;
  source: string;
  percent: number;
}

/**
 * **The effect kinds whose numbers the card-type amplifier raises** (batch G1).
 * The readers named on `CardTypeAmplifierEffect` cover these kinds and no
 * others, and the bots price the rise over the same list
 * (`cardTypeAmplifierWorth`, `src/ai/value.ts`).
 *
 *   · `pays`: the town lines (flat, counted, the capital's, a mirror and a share
 *     of the town's own yield), the empire lines, the hex lines, the trade route
 *     lines and a route's shares. A hex line paid once for each neighbour or
 *     peak, a hex's share of its own yield, and a route line counted by the
 *     road's length are not raised: the hex fold and the route fold resolve
 *     those figures, and this reading does not see them;
 *   · `percentYields` and `productionBonus`: the town's percentages;
 *   · `combatLine`: strength in a fight;
 *   · `cityStat`: a town's defence, and not its sight;
 *   · `windfallRider`: the yield and the renown a one-time reward grants, and
 *     the percentage it adds to the occasion's own figure. A grant paid once
 *     for each citizen of a town is not raised, for the hex line's reason;
 *   · `periodic`: the boon's own figure, as a grant of its own;
 *   · since batch R1 (the user's ruling of 2026-11-11), `happiness`,
 *     `authority` and `renown`: the meter lines and the renown trickle, and a
 *     `pays` count paid to happiness or authority (`cardHappiness`,
 *     `cardBuildingHappiness`, `cardAuthority`, `cardRenownLines`);
 *     `cityRenownPercent`: a share of renown, in a town or over the empire.
 */
export const CARD_TYPE_RAISED_KINDS: readonly CardEffect['kind'][] = [
  'pays',
  'percentYields',
  'productionBonus',
  'greatWorkBonus',
  'combatLine',
  'cityStat',
  'windfallRider',
  'periodic',
  'happiness',
  'authority',
  'renown',
  'cityRenownPercent',
];

const NO_RAISES: ReadonlyMap<CardId, CardTypeRaise> = new Map();

/** A shared Order names two decks, regardless of which chair it occupies. */
export function cardTypeAmplifierMatches(
  effect: Extract<CardEffect, { kind: 'cardTypeAmplifier' }>,
  card: OrderId,
  chair: ChairType,
): boolean {
  return effect.shared === true ? orderDef(card).decks.length === 2 : countedTypeOf(card, chair) === effect.type;
}

/**
 * Find the combined rise for each seated Order. Sum matching percentages
 * before rounding, so a type bonus and a shared Order bonus apply together.
 */
export function cardTypeRaises(state: GameState, playerId: number, standingOnly = false): ReadonlyMap<CardId, CardTypeRaise> {
  const rows = effectsOfKind(state, playerId, 'cardTypeAmplifier');
  if (rows.length === 0) return NO_RAISES;
  const sc = statecraftOf(state, playerId);
  if (!sc) return NO_RAISES;
  const layout = slotTypesOf(sc);
  const out = new Map<CardId, CardTypeRaise>();
  sc.slots.forEach((slot, index) => {
    if (slot === null || !isOrderId(slot.card)) return;
    for (const { source, card, effect, conditional } of rows) {
      if (standingOnly && conditional) continue;
      if (!(effect.percent > 0) || card === slot.card) continue;
      if (!cardTypeAmplifierMatches(effect, slot.card, layout[index] ?? 'wildcard')) continue;
      const held = out.get(slot.card);
      if (held === undefined) {
        out.set(slot.card, { card, source, percent: effect.percent });
      } else {
        held.percent += effect.percent;
        if (held.source !== source) held.source += ` + ${source}`;
      }
    }
  });
  return out;
}

/**
 * **How much one number grows under a card-type amplifier**: `percent` of it,
 * rounded to the nearest whole number, and at least one where the number is one
 * or more (the spec's rule, batch G1). A number below one gains only what
 * rounding gives it, and a cost (below nought) gains nothing.
 *
 * Worked example at 30%: 4 gains 1 (1.2 rounds to 1), 5 gains 2 (1.5 rounds up),
 * 10 gains 3, and 1 gains 1 (0.3 rounds to nought, so the floor of one applies).
 */
export function cardTypeRaise(base: number, percent: number): number {
  if (!(base > 0) || !(percent > 0)) return 0;
  const raised = Math.round((base * percent) / 100);
  return base >= 1 ? Math.max(1, raised) : raised;
}

/** The label of a rise: the amplifier's own label, then the card it raised. */
function raiseLabel(raise: CardTypeRaise, card: CardId): string {
  return label(raise.source, anyCardDef(card).name);
}

/**
 * **The rises on a fold of card yield lines** (batch G1): one line for each
 * raised card, in the order its lines first appear, holding the rise of each of
 * its lines added together. The rise is taken line by line and voice by voice,
 * so a card that prints two lines in one town gains on each of them.
 *
 * `base` is the fold before the deck's engines spoke (`deckModifierLines`), so
 * an engine's line is never raised and this reading never raises itself. Each
 * caller pushes the answer after the engines' lines.
 */
function cardTypeRaiseLines(
  state: GameState,
  playerId: number,
  base: readonly CardYieldLine[],
): CardYieldLine[] {
  const raises = cardTypeRaises(state, playerId);
  if (raises.size === 0) return [];
  const out: CardYieldLine[] = [];
  const byCard = new Map<CardId, CardYieldLine>();
  for (const paid of base) {
    const raise = raises.get(paid.card);
    if (raise === undefined) continue;
    let line = byCard.get(paid.card);
    for (const voice of VOICES) {
      const extra = cardTypeRaise(paid[voice], raise.percent);
      if (extra === 0) continue;
      if (line === undefined) {
        line = emptyLine(raise.card, raiseLabel(raise, paid.card));
        byCard.set(paid.card, line);
        out.push(line);
      }
      line[voice] += extra;
    }
  }
  return out;
}

/**
 * **The rises on a list of hex lines** (batch G1): one line for each raised
 * card's hex line, on the same condition, holding the rise of each flat voice
 * it pays. A line paid once for each neighbour or peak beside the hex is
 * skipped, and so is the share a line takes of the hex's own yield. The hex
 * fold resolves those figures, and a rise taken of one helping would not be the
 * rise of what the line pays (see `CARD_TYPE_RAISED_KINDS`).
 */
function cardTypeRaiseTileLines(
  state: GameState,
  playerId: number,
  found: readonly { card?: CardId; effect: CardPaysEffect & { on: TileCondition } }[],
): CardTileLine[] {
  const raises = cardTypeRaises(state, playerId);
  if (raises.size === 0) return [];
  const out: CardTileLine[] = [];
  for (const { card, effect } of found) {
    if (card === undefined) continue;
    const raise = raises.get(card);
    if (raise === undefined) continue;
    if (effect.perAdjacentMountain === true || effect.perNeighbour !== undefined) continue;
    const line: CardTileLine = {
      source: raiseLabel(raise, card),
      card: raise.card,
      on: effect.on,
      food: cardTypeRaise(effect.food ?? 0, raise.percent),
      production: cardTypeRaise(effect.production ?? 0, raise.percent),
      gold: cardTypeRaise(effect.gold ?? 0, raise.percent),
      science: cardTypeRaise(effect.science ?? 0, raise.percent),
      culture: cardTypeRaise(effect.culture ?? 0, raise.percent),
      faith: cardTypeRaise(effect.faith ?? 0, raise.percent),
    };
    if (VOICES.some((voice) => line[voice] !== 0)) out.push(line);
  }
  return out;
}

/**
 * **The rises on a list of happiness, authority or renown lines** (batch R1;
 * the user's ruling of 2026-11-11, `docs/flags.md` item (jjjjjjj): the 30%
 * also covers the happiness, authority and renown a seated card of the type
 * gives). For each line a raised card printed, one line of its own holding the
 * rise, in the order of the list, so the meter's total is still the fold of
 * its list. `make` builds the rise line from the line it raises.
 *
 * The rise is `cardTypeRaise`'s, so a negative line gains nothing. The figure
 * read is `figure(line)`: the amount for a meter or renown line, and the
 * percentage for a renown share.
 */
function cardTypeRaiseOn<T extends { card: CardId }>(
  state: GameState,
  playerId: number,
  base: readonly T[],
  figure: (line: T) => number,
  make: (line: T, raise: CardTypeRaise, extra: number) => T,
): T[] {
  const raises = cardTypeRaises(state, playerId);
  if (raises.size === 0) return [];
  const out: T[] = [];
  for (const line of base) {
    const raise = raises.get(line.card);
    if (raise === undefined) continue;
    const extra = cardTypeRaise(figure(line), raise.percent);
    if (extra !== 0) out.push(make(line, raise, extra));
  }
  return out;
}

/** The rise of a meter line: its own line, named for the amplifier and the card. */
function cardTypeRaiseMeterLines(state: GameState, playerId: number, base: readonly CardMeterLine[]): CardMeterLine[] {
  return cardTypeRaiseOn(
    state,
    playerId,
    base,
    (line) => line.amount,
    (line, raise, extra) => ({ card: raise.card, source: raiseLabel(raise, line.card), amount: extra }),
  );
}

/**
 * Every flat yield this empire's cards pay **the empire**, once: empire `pays`,
 * the empire-scoped `pays` count payouts, and every `pays` rate.
 *
 * Banked once per player by `collectYields` after every city has collected,
 * which is the whole difference between an empire line and a per-city one.
 * `rates` carries the turn's totals the phase has just computed — see
 * `EmpireRates` for why they are handed in rather than asked for again.
 *
 * **It may be handed a thunk instead** (batch H18), and that is the whole of
 * what `foldEmpireRates`'s docblock always promised: a rate reading prices
 * every town in the empire, and only the `pays` rate arm below reads one.
 * A caller with the turn's totals already in hand passes them; a caller that
 * would have to *take* the reading passes the taking, and an empire holding no
 * such card never pays for it. Resolved at most once, so two conversions read
 * one set of books exactly as they did when the reading was taken up front.
 */
export function explainCardEmpireYields(
  state: GameState,
  playerId: number,
  rates: EmpireRates | (() => EmpireRates) = {},
): CardYieldLine[] {
  const list: CardYieldLine[] = [];
  let taken: EmpireRates | undefined = typeof rates === 'function' ? undefined : rates;
  const reading = (): EmpireRates =>
    (taken ??= typeof rates === 'function' ? rates() : rates);
  const outputs: ForeignOutputs = new Map();

  for (const { source, card, effect } of effectsOfKind(state, playerId, 'pays')) {
    if (effect.where !== 'empire' || basisOf(effect) !== 'flat') continue;
    const line = emptyLine(card, source);
    for (const key of VOICES) line[key] = (effect[key] ?? 0);
    if (paysSomething(line)) list.push(line);
  }

  for (const { source, card, effect, founderShare } of effectsOfKind(state, playerId, 'pays')) {
    if (effect.basis !== 'count' || !paysAVoice(effect)) continue;
    // `capital` is a **city** line (see `explainCardCityYields`), so it leaves here with
    // `city`: an empire fold that also paid it would pay it twice.
    if (effect.where === 'city' || effect.where === 'capital') continue;
    const counted = countOf(state, playerId, card, effect);
    const times = helpings(counted, effect.per, effect.max);
    if (times === 0) continue;
    // **The founder's share says what it is** (batch UX8b). Every other count
    // line ends in its multiplier ("×3"); the share ends in words, because the
    // count behind it is the one thing a player can check on the board: how
    // many foreign towns follow the faith.
    const line = emptyLine(
      card,
      founderShare === undefined
        ? label(source, `×${times}`)
        : label(source, founderShareWords(effect, counted, times)),
    );
    if (founderShare !== undefined) line.founderShare = founderShare;
    line[effect.to as CityYieldKey] = (effect.amount ?? 0) * times;
    if (paysSomething(line)) list.push(line);
  }

  for (const { source, card, effect } of effectsOfKind(state, playerId, 'pays')) {
    if (effect.basis !== 'rate' || effect.fromRate === undefined || !paysAVoice(effect)) continue;
    // **A share of what other empires make** (Canossa): one line for each of
    // them, rounded down. The rate names the voice.
    if (effect.fromOthers !== undefined) {
      const voice = VOICE_OF_RATE[effect.fromRate];
      if (voice === undefined) continue;
      for (const share of foreignShares(state, playerId, effect.fromOthers, voice, effect.percent ?? 0, outputs)) {
        const line = emptyLine(card, label(source, share.name));
        line[effect.to as CityYieldKey] = share.amount;
        list.push(line);
      }
      continue;
    }
    const rate = rateOf(state, playerId, effect.fromRate, reading());
    const percent = effect.percent;
    const times = percent === undefined ? helpings(rate, effect.per, undefined) : rate;
    if (times === 0) continue;
    const line = emptyLine(card, label(source, percent === undefined ? `×${times}` : `${percent}%`));
    line[effect.to as CityYieldKey] = percent === undefined
      ? times * (effect.amount ?? 0)
      : times * percent / 100;
    if (paysSomething(line)) list.push(line);
  }

  // The deck's engines over the empire's own lines, off a snapshot of everything
  // above. See `deckModifierLines`; a scoped amplifier pays nothing here, an
  // empire line having no town to be scoped to. The rises of a tier-26
  // government (batch G1) read the same snapshot and land after the engines.
  const raised = cardTypeRaiseLines(state, playerId, list);
  for (const line of deckModifierLines(state, playerId, list)) list.push(line);
  for (const line of raised) list.push(line);

  // **The Apostolic Camera** (batch DT15). After the engines, because they read the
  // Orders' lines and this is a Doctrine's. The line is filed under the row that
  // holds the rule, so the Ledger shows it under that card. A flag rule holds once,
  // so the walk stops at the first row.
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'followerBeliefsPayAbroad') continue;
    for (const line of explainFollowerLinesAbroad(state, playerId)) {
      list.push({ ...line, card, source: label(source, line.source) });
    }
    break;
  }

  return list;
}

/**
 * The voices an empire line can bank. `collectYields` has no empire basket for food
 * or production, so a foreign town's food or hammers could never reach the holder.
 */
export const VOICES_AN_EMPIRE_BANKS: readonly CityYieldKey[] = ['gold', 'science', 'culture', 'faith'];

/**
 * Is this follower belief row one that The Apostolic Camera pays abroad? It must be a
 * town `pays` row with no payee, so the town's owner is the one it pays. The bots ask
 * the same test to price the card (`followerLinesInOneTown`, `value.ts`).
 */
export function isLineAbroadRow(effect: CardEffect): effect is Extract<CardEffect, { kind: 'pays' }> {
  return effect.kind === 'pays' && effect.where === 'city' && effect.payee === undefined;
}

/**
 * **What this seat's follower beliefs pay in foreign towns** (batch DT15, S18, reading
 * 36): one line for each belief and town, for every town it does not own whose
 * `cityReligion` is one of `heldReligions`. Each line's `card` is the belief, and its
 * label is the belief and the town.
 *
 * It holds the town lines only, flat and counted, read as `explainCardCityYields`
 * reads them for the town's owner, so the two cannot disagree about what a belief pays
 * there. A hex line, a percentage, a meter and a combat line are left out, as The
 * Doctors of the Church leaves them out.
 *
 * Food and production are left off the line, so Holy Water pays its faith alone. See
 * `VOICES_AN_EMPIRE_BANKS`. A line carrying them would print a yield that never banks.
 *
 * It asks for no rule. `explainCardEmpireYields` asks that, and the bots read this list
 * to price the card before the seat holds it.
 */
export function explainFollowerLinesAbroad(state: GameState, playerId: number): CardYieldLine[] {
  const held = heldReligions(state, playerId);
  if (held.length === 0) return [];
  const list: CardYieldLine[] = [];
  for (const town of state.cities) {
    if (town.ownerId === playerId) continue;
    const kept = cityReligion(town);
    if (kept === null || !held.some((religion) => religion.id === kept)) continue;
    const lines: CardYieldLine[] = [];
    for (const { card, effect } of followerBeliefEffects(state, town)) {
      if (!isLineAbroadRow(effect)) continue;
      const paid: Partial<Record<CityYieldKey, number>> = {};
      if (basisOf(effect) === 'flat') {
        if (!cityScopeAdmits(state, town, effect.scope)) continue;
        for (const key of VOICES) paid[key] = effect[key] ?? 0;
      } else if (effect.basis === 'count' && paysAVoice(effect)) {
        if (!cityScopeAdmits(state, town, effect.scope, town.ownerId)) continue;
        const counted = countOf(state, town.ownerId, card, effect, town);
        paid[effect.to as CityYieldKey] = (effect.amount ?? 0) * helpings(counted, effect.per, effect.max);
      } else {
        continue;
      }
      // One line for a belief, even if it has two rows.
      let line = lines.find((entry) => entry.card === card);
      const fresh = line === undefined;
      line ??= emptyLine(card, `${anyCardDef(card).name} \u00b7 ${town.name}`);
      for (const key of VOICES_AN_EMPIRE_BANKS) line[key] += paid[key] ?? 0;
      if (fresh && paysSomething(line)) lines.push(line);
    }
    list.push(...lines);
  }
  return list;
}

/**
 * A share of what this town already makes, paid again as another voice —
 * Thalassocracy's tenth of the harvest, minted.
 *
 * Its own function rather than a fourth loop inside `explainCardCityYields` because it
 * is the one card line that **reads the fold it joins**: the flats have to be
 * complete before a share of them can be taken, so it is asked at the end of
 * `explainCity` with that town's own total handed in. Handed in, never taken —
 * asking `foldCity` from here would call `explainCity`, which calls this, which
 * would ask again.
 *
 * See `CardPaysEffect` for why the flats are the honest reading of
 * "their food yield". The share is floored **per city** and per line: two
 * conversions on one town pay for two shares rather than rounding into a free
 * point, which is `explainCityBuildings`' per-entry floor read one table over.
 * Every line is computed off the **same** handed-in fold, so two conversions
 * never read each other and their order cannot change what either pays. A voice
 * standing at less than nothing pays nothing — a town in arrears is not a mint,
 * and a conversion that charged for a shortfall would be a second rule.
 */
export function cardYieldConversions(
  state: GameState,
  city: City,
  flats: Readonly<Record<CityYieldKey, number>>,
): CardYieldLine[] {
  const list: CardYieldLine[] = [];
  const targeted = targetedYieldRises<CardYieldLine>(state, city.ownerId, scaleYieldLine);
  const outputs: ForeignOutputs = new Map();
  for (const { source, card, effect } of cityEffectsOfKind(state, city, 'pays')) {
    if (effect.basis !== 'share' || effect.from === undefined || !paysAVoice(effect)) continue;
    // A hex's share of its own fold is a line of the hex (`tileLinesFrom`).
    if (effect.where !== 'city') continue;
    if (!cityScopeAdmits(state, city, effect.scope)) continue;
    // **A share of what other empires make** (The Congress of Princes): one line
    // for each of them, rounded down.
    if (effect.fromOthers !== undefined) {
      for (const share of foreignShares(state, city.ownerId, effect.fromOthers, effect.from, effect.percent ?? 0, outputs)) {
        const line = emptyLine(card, label(source, share.name));
        line[effect.to as CityYieldKey] = share.amount;
        list.push(targeted.record(effect, line));
      }
      continue;
    }
    // A share has no cap. The Learned Patron's cap per town was the only one,
    // and batch DS7 removed it (see `CardPaysEffect.max`).
    let base = effect.on === undefined ? flats[effect.from] : workedHexesPay(state, city, effect.on, effect.from);
    if (effect.fromEmpire) {
      if (rateDepth > 0) continue;
      rateDepth += 1;
      try {
        const rates = restDepth > 0 ? restingCutRates(state, city.ownerId) : foldEmpireRates(state, city.ownerId);
        base = rates[RATE_OF_VOICE[effect.from]] ?? 0;
      } finally {
        rateDepth -= 1;
      }
    }
    const paid = (Math.max(0, base) * (effect.percent ?? 0)) / 100;
    if (paid === 0) continue;
    const line = emptyLine(card, label(source, `${effect.from} → ${effect.to}`));
    line[effect.to as CityYieldKey] = paid;
    if (paysSomething(line)) list.push(targeted.record(effect, line));
  }
  // **The rises of a tier-26 government** (batch G1), taken of what each share
  // pays this town, as the town fold takes them of its other card lines.
  for (const line of cardTypeRaiseLines(state, city.ownerId, list)) list.push(line);
  list.push(...targeted.rises);
  return list;
}

/**
 * **What this town's worked hexes of one kind pay in one yield** (The Deep Caves:
 * the science of its Academies). Each hex is read with the town's own context, as
 * the town fold reads it, so card bonuses on the hex count.
 */
function workedHexesPay(state: GameState, city: City, on: TileCondition, from: CityYieldKey): number {
  const ground = groundFactsFor(state, city.ownerId);
  const ctx = cityContext(state, city);
  let sum = 0;
  for (const cell of city.workedTiles) {
    const tile = getTileAt(state.map, cell.col, cell.row);
    if (tile === undefined || !tileConditionHolds(tile, on, undefined, undefined, state.turn, ground)) continue;
    sum += foldTile(tile, ctx)[from] ?? 0;
  }
  return sum;
}

/** Each other empire's output, kept for one list, so two voices read it once. */
type ForeignOutputs = Map<number, Readonly<Record<CityYieldKey, number>>>;

/**
 * **A share of one voice that other empires make in a turn**: one entry for each
 * empire of the group, rounded down, in a fixed order. An empire that makes too
 * little for one whole point gives no entry. See `CardPaysEffect.fromOthers`.
 *
 * Two cuts keep the reading finite. While another empire's output is being read
 * (`foreignDepth`) no such share pays. While this empire's own books are being
 * read for a count (`rateDepth`) it does not pay either, as a share of the
 * empire's own output does not (`fromEmpire`).
 */
function foreignShares(
  state: GameState,
  holderId: number,
  group: ForeignGroup,
  voice: CityYieldKey,
  percent: number,
  outputs: ForeignOutputs,
): { playerId: number; name: string; amount: number }[] {
  if (foreignDepth > 0 || rateDepth > 0) return [];
  const list: { playerId: number; name: string; amount: number }[] = [];
  for (const other of foreignGroup(state, holderId, group)) {
    let made = outputs.get(other.id);
    if (made === undefined) {
      made = foreignOutput(state, other.id);
      outputs.set(other.id, made);
    }
    const amount = Math.floor((Math.max(0, made[voice]) * percent) / 100);
    if (amount > 0) list.push({ playerId: other.id, name: other.name, amount });
  }
  return list;
}

/** The empires a `fromOthers` share is taken of, in the order of the seats. */
export function foreignGroup(state: GameState, holderId: number, group: ForeignGroup): Player[] {
  return realPlayers(state).filter(
    (other) =>
      other.id !== holderId &&
      !other.eliminated &&
      (group === 'allies' ? areAllies(state, holderId, other.id) : capitalFollows(state, holderId, other.id)),
  );
}

/**
 * **What another empire makes in a turn**, with no share of any third empire in it.
 * The other cuts are set aside for the read, because they belong to the question
 * that is being asked about the holder. A reader at rest keeps the answer on the
 * economy clock.
 */
function foreignOutput(state: GameState, playerId: number): Readonly<Record<CityYieldKey, number>> {
  const read = (): Readonly<Record<CityYieldKey, number>> => {
    const held = [conditionDepth, meterDepth, suppliesDepth, heldDepth, counterDepth, stapleDepth] as const;
    conditionDepth = meterDepth = suppliesDepth = heldDepth = counterDepth = stapleDepth = 0;
    foreignDepth += 1;
    try {
      return foldEmpireOutput(state, playerId);
    } finally {
      foreignDepth -= 1;
      [conditionDepth, meterDepth, suppliesDepth, heldDepth, counterDepth, stapleDepth] = held;
    }
  };
  return restDepth > 0 ? slateMemo(state, 'economy', 'foreignOutput', String(playerId), read) : read();
}

/**
 * One share a card puts on **a class of buildings' own yields**, as the fold in
 * `cities.ts` needs to read it — the "faith buildings +50%" engine and the
 * doublers (`CardBuildingYieldPercentEffect`).
 *
 * `CardPercentLine`'s shape one ledger down, and the split is the same bargain
 * `TileLine` strikes with the tile chain: this module is the only one that knows
 * what a `CardEffect` looks like, and `cities.ts` is the only one that knows what
 * a building pays. So the card table hands over the *shares* and the building
 * fold applies them to the entries it already has in hand — no second reading of
 * `BuildingDef.yields` comes into existence, and `cities.ts` still switches on no
 * `kind`.
 *
 * `matches` is the selector, answered here so the caller never has to know what
 * `category` and `pays` mean together: see the shape for why a *faith building*
 * is read as "a row that pays faith" rather than off the seven-word category.
 */
export interface CardBuildingPercentLine {
  card: CardId;
  source: string;
  /** The share, in whole percent. */
  percent: number;
  /** Taken over the building's total including the ordinary shares. */
  appliedLast: boolean;
  /** Does this share reach that building? `category` and `pays`, folded. */
  matches: (id: BuildingId) => boolean;
  /** Which of the building's voices it raises. Absent means every one. */
  yield?: CityYieldKey | 'all';
}

/**
 * Every `buildingYieldPercent` this empire's cards put on **this town's**
 * shelves, in walk order — the ordinary shares first, then the ones taken last,
 * which is the order `cities.ts` applies them in.
 *
 * A city reading, because the scope is a question about a town and because a
 * building stands in one: the Synod raises the faith houses of every city and the
 * Heroic Epic's kin raise one, and both are this one list asked per town.
 */
export function cardBuildingPercents(state: GameState, city: City): CardBuildingPercentLine[] {
  const ordinary: CardBuildingPercentLine[] = [];
  const last: CardBuildingPercentLine[] = [];
  for (const { source, card, effect } of cityEffectsOfKind(state, city, 'buildingYieldPercent')) {
    if (!cityScopeAdmits(state, city, effect.scope)) continue;
    if (effect.percent === 0) continue;
    // The answer kept per building for this list's life: a `pays` selector
    // reads the building's package (batch R2d), and step 9 asks each share
    // about each building more than once. Only `get` and `set` are used, so
    // the map's order never reaches an outcome.
    const answers = new Map<BuildingId, boolean>();
    const line: CardBuildingPercentLine = {
      card,
      source: label(source, scopeNote(effect.scope)),
      percent: effect.percent,
      appliedLast: effect.appliedLast === true,
      yield: effect.yield,
      matches: (id) => {
        let known = answers.get(id);
        if (known === undefined) {
          known = buildingMatchesYieldPercent(state, city, id, effect);
          answers.set(id, known);
        }
        return known;
      },
    };
    (line.appliedLast ? last : ordinary).push(line);
  }
  return [...ordinary, ...last];
}

/**
 * Which buildings a `buildingYieldPercent` reaches in this town: the four
 * selectors, folded.
 *
 * `category` is what a row is *for* (`BuildingDef.category`). `pays` is the
 * voice the building **supplies** in this town (`buildingSupplies`): its
 * category is that voice, or its package pays it. So "your buildings that
 * supply faith" reaches every faith building and any building a card makes pay
 * faith (batch R2d; before it, the row alone answered). `building` names one
 * row and `wonder` names the marvels, the two the great-person pass added: see
 * the shape for why each earns a field rather than being said with a category.
 *
 * **Every selector a row names must hold**: one `&&` chain and no precedence,
 * so "the temples" and "the wonders that supply culture" are the same rule read
 * with different fields filled in. Naming none reaches every building the town
 * has raised, which is the honest reading of a card that named no class rather
 * than a guard.
 *
 * The cheap selectors go first, so the package is read only for a building
 * the other selectors admit.
 */
export function buildingMatchesYieldPercent(
  state: GameState,
  city: City,
  id: BuildingId,
  effect: CardBuildingYieldPercentEffect,
): boolean {
  if (effect.building !== undefined && effect.building !== id) return false;
  // The class the data declares, never a name and never an eighth category —
  // `CountKind`'s `wonders` asked of one row. Absent reaches the marvels too.
  if (effect.wonder === true && !isWonder(id)) return false;
  if (effect.publicWork && !isPublicWork(id)) return false;
  if (effect.buildingFilter === 'charterUnlocked' && !charterOpensBuilding(state, city.ownerId, id)) return false;
  if (effect.category !== undefined && !countsAsCategory(state, city, id, effect.category)) return false;
  return effect.pays === undefined || buildingSupplies(state, city, id, effect.pays);
}

/**
 * **Does any test in this town scope pass `leaf`?** The scope itself, or a part of an
 * `all` or an `any`, at any depth. It is the one walk for the questions "does this
 * scope name X" (batch K2), which the bots ask too. `leaf` is asked only of the tests
 * that are not an `all` or an `any`.
 *
 * The two walks below go into `all` only, so they do not use it.
 */
export function scopeAsks(scope: CityScope | undefined, leaf: (test: CityScope) => boolean): boolean {
  if (scope === undefined) return false;
  if (scope.test === 'all' || scope.test === 'any') return scope.of.some((part) => scopeAsks(part, leaf));
  return leaf(scope);
}

/**
 * **Does any test in this hex test pass `leaf`?** `scopeAsks` for a `TileCondition`:
 * the test itself, or a part of an `all` or an `any`, at any depth. A `beside` is a
 * leaf, because it asks about the ring and not about this hex, so `leaf` decides
 * whether to look inside it.
 */
export function tileConditionAsks(
  on: TileCondition | undefined,
  leaf: (test: TileCondition) => boolean,
): boolean {
  if (on === undefined) return false;
  if (on.test === 'all' || on.test === 'any') return on.of.some((part) => tileConditionAsks(part, leaf));
  return leaf(on);
}

/** Does this scope name **this** building — `hasBuilding` on it, alone or inside an `all`? */
function scopeNamesBuilding(scope: CityScope | undefined, id: BuildingId): boolean {
  if (scope === undefined) return false;
  if (scope.test === 'hasBuilding') return scope.building === id;
  if (scope.test === 'all') return scope.of.some((inner) => scopeNamesBuilding(inner, id));
  return false;
}

/**
 * Does this scope name **any** building — `hasBuilding`, alone or inside an
 * `all`? A line whose scope names a building is on that building; a building's
 * own line that names none is on the building that carries it.
 */
function scopeNamesABuilding(scope: CityScope | undefined): boolean {
  if (scope === undefined) return false;
  if (scope.test === 'hasBuilding') return true;
  if (scope.test === 'all') return scope.of.some(scopeNamesABuilding);
  return false;
}

/**
 * One line of a building's **package** (batch R2b): what its row pays, or what
 * one card or one luxury puts on it in this town. Exactly one of `building`,
 * `card` and `resource` is set, and it says which.
 */
export interface BuildingPackageLine {
  /** Display label: "Temple", "Order · The Choir", "Jade · faith buildings". */
  source: string;
  /** The building whose row this is. Set on the row's own line. */
  building?: BuildingId;
  /** The card that wrote the line. */
  card?: CardId;
  /** The luxury whose signature put the line on the building. */
  resource?: ResourceId;
  food: number;
  production: number;
  gold: number;
  science: number;
  culture: number;
  faith: number;
}

/**
 * **A building's package** (batch R2b, `docs/plans/devotion-review-2026-10-28.md`):
 * what one building in this town pays, as a labelled list. The user,
 * 2026-10-28: *"yields from effects should be 'packaged' with the building
 * itself … a card that says 'double the yields on temples' paired with a card
 * that says '+2 science on temples' should supply +4 science."*
 *
 * The list, in order:
 *
 *   1. **the row** (`explainBuildingYield`): its flat yields, with the
 *      per-citizen science taken at the town's size;
 *   2. **the card lines on it** (`cardLinesOnBuilding`): a flat town line whose
 *      scope names it, a town line counted by its kind, its category or the
 *      public-work marker inside the town (the marker since batch R3), and the
 *      building's own lines, flat or counted (batch R2d);
 *   3. **the luxury lines on it** (`resourceLinesOnBuilding`): one helping of
 *      each `buildingCategoryYields` line that names its category, or the
 *      wonders.
 *
 * A building the town does not hold carries its row and nothing else: no card
 * line can be on it, and the luxuries pay only for what stands. That is the
 * reading the build list's preview asks for a building not yet raised.
 *
 * **Never a second payment.** Each card line still banks once, as the card's
 * own line in step 3 of `docs/yields.md`, and each luxury line in step 4. The
 * package is the building's view of those lines. Its readers: the building
 * shares of step 9 (`explainCardBuildingYields`, `yields/town.ts`), which are
 * taken over it; the bots' price of a share (`src/ai/value.ts`); and
 * `buildingSupplies`, with every reader of that (see its docblock).
 */
export function explainBuildingPackage(
  state: GameState,
  city: City,
  id: BuildingId,
): BuildingPackageLine[] {
  return buildingPackage(state, city, id);
}

function buildingPackage(
  state: GameState,
  city: City,
  id: BuildingId,
  readPayments?: BuildingPaymentReader,
): BuildingPackageLine[] {
  const list: BuildingPackageLine[] = [];
  for (const row of explainBuildingYield(id)) {
    list.push({
      source: row.source,
      building: id,
      food: row.food,
      production: row.production,
      gold: row.gold,
      // Exact, as step 8 of the town fold takes it.
      science: row.science + city.population * row.sciencePerPop,
      culture: row.culture,
      faith: row.faith,
    });
  }
  if (!townHoldsBuilding(state, city, id)) return list;
  for (const line of cardLinesOnBuilding(state, city, id, readPayments)) list.push(line);
  for (const line of resourceLinesOnBuilding(state, city, id)) {
    list.push({
      source: line.source,
      resource: line.resource,
      food: line.food,
      production: line.production,
      gold: line.gold,
      science: line.science,
      culture: line.culture,
      faith: line.faith,
    });
  }
  return list;
}

/** The one sum of a building's package. See `explainBuildingPackage`. */
export function foldBuildingPackage(
  lines: readonly BuildingPackageLine[],
): Record<CityYieldKey, number> {
  const total: Record<CityYieldKey, number> = {
    food: 0,
    production: 0,
    gold: 0,
    science: 0,
    culture: 0,
    faith: 0,
  };
  for (const line of lines) {
    for (const key of VOICES) total[key] += line[key];
  }
  return total;
}

type BuildingPaymentReader = (id: BuildingId) => readonly LiveOfKind<'pays'>[];
interface IndexedBuildingPayment {
  position: number;
  row: LiveOfKind<'pays'>;
}

/**
 * A supply count asks about every building in a city. Classify its effects
 * once, inside the caller's recursion guard, then visit only possible matches.
 * The index lasts for this count alone. Scope conditions, resource access and
 * yield amounts still use the current state in cardLinesOnBuilding.
 */
function buildingPaymentReader(read: () => readonly LiveOfKind<'pays'>[]): BuildingPaymentReader {
  let prepared: ReturnType<typeof indexBuildingPayments> | undefined;
  return (id) => {
    prepared ??= indexBuildingPayments(read());
    const index = prepared;
    const rows = [
      ...(index.named.get(id) ?? []),
      // A row of two kinds is reached by the lines that name either kind.
      ...buildingCategories(id).flatMap((kind) => index.categories.get(kind) ?? []),
      ...(isPublicWork(id) ? index.publicWorks : []),
      ...index.suppliers,
    ];
    // The original effect order also determines the order of amplifier lines.
    rows.sort((a, b) => a.position - b.position);
    return rows.map(entry => entry.row);
  };
}

function indexBuildingPayments(payments: readonly LiveOfKind<'pays'>[]) {
  const named = new Map<BuildingId, IndexedBuildingPayment[]>();
  const categories = new Map<BuildingCategory, IndexedBuildingPayment[]>();
  const publicWorks: IndexedBuildingPayment[] = [];
  const suppliers: IndexedBuildingPayment[] = [];
  const add = <K>(map: Map<K, IndexedBuildingPayment[]>, key: K, entry: IndexedBuildingPayment): void => {
    const held = map.get(key);
    if (held) held.push(entry);
    else map.set(key, [entry]);
  };
  for (let position = 0; position < payments.length; position++) {
    const row = payments[position]!;
    const { card, effect } = row;
    if (isRiteId(card) || effect.payee !== undefined) continue;
    const basis = basisOf(effect);
    if (basis !== 'flat' && basis !== 'count') continue;
    if (effect.where !== 'city' && !(basis === 'count' && effect.where === 'capital')) continue;
    if (basis === 'count' && !paysAVoice(effect)) continue;
    const entry = { position, row };
    if (basis === 'count' && effect.within === 'city') {
      if (effect.count === 'buildingsOfKind') {
        if (effect.building !== undefined) add(named, effect.building, entry);
        continue;
      }
      if (effect.count === 'buildingsOfCategory') {
        if (effect.category !== undefined) add(categories, effect.category, entry);
        continue;
      }
      if (effect.count === 'publicWorks') {
        publicWorks.push(entry);
        continue;
      }
      if (effect.count === 'buildingsSupplying' && effect.onCountedBuilding === true) {
        if (effect.voice !== undefined) suppliers.push(entry);
        continue;
      }
    }
    const names: BuildingId[] = [];
    const visit = (scope: CityScope | undefined): void => {
      if (scope?.test === 'hasBuilding' && !names.includes(scope.building)) names.push(scope.building);
      else if (scope?.test === 'all') scope.of.forEach(visit);
    };
    visit(effect.scope);
    if (names.length > 0) {
      for (const id of names) {
        if (basis === 'flat' || effect.onNamedBuilding || card === id) add(named, id, entry);
      }
    } else if (isBuildingId(card)) {
      add(named, card, entry);
    }
  }
  return { named, categories, publicWorks, suppliers };
}

/**
 * **The card lines on one building in this town**, the second part of its
 * package (`explainBuildingPackage`). The town holds the building; the caller
 * has asked.
 *
 * Every live source but the rites counts (the user, 2026-10-28: anything that
 * is the effect of a card the player holds, and later the technologies and
 * the leader's abilities too). A rite is a city's verb and not a card, so its
 * lines pay the town and are on no building. A timed effect follows the card
 * that hung it, which is the entry's `card`: a rite's id is left out, and a
 * great person's parting gift or an Order's aftermath is kept.
 *
 * Which lines are **on** the building, each asked through the scope it carries
 * (`cityScopeAdmits`, so a condition that fails today puts nothing on it):
 *
 *   · a flat town line whose scope names the building (`hasBuilding`, alone or
 *     inside an `all`): the whole line. A follower belief's science on a
 *     temple, The Choir's culture. This is the reading the share used before
 *     batch R2b (the user, 2026-09-07: the Synod "should count my religion
 *     bonuses on my temples");
 *   · the building's own flat town line that names no building: the whole
 *     line. A line that names another building is on that one, so no line is
 *     on two buildings because of who wrote it;
 *   · a town line counted by the building's **kind** (`buildingsOfKind`), its
 *     **category** (`buildingsOfCategory`) or, since batch R3, its
 *     **public-work marker** (`publicWorks`, The Curators of Works) inside the
 *     town (`within: 'city'`): one share of what the line pays the town, for
 *     each building it counted. At one helping a building, which every row
 *     writes today, the share is one helping. A marker names its buildings as
 *     a kind or a category does, so the rule is the same;
 *   · the building's **own counted line** (batch R2d), whatever it counts:
 *     the whole of what the line pays this town. The Cathedral School's
 *     science per building that supplies faith, the Bazaar's gold per luxury,
 *     the Mausoleum's gold per building. A counted line by kind, by category
 *     or by the marker inside the town keeps the home above, so no line has
 *     two homes. Its scope names no building but the one that carries it
 *     (`devotionReview.test.ts` walks every row).
 *
 * Not on any building, and still facts about the town: a line under an `any`
 * scope, another card's line counted across the empire or counting anything
 * else, a mirror, a share, and a line paid to another empire's town (`payee`).
 *
 * **A count inside a package.** An own counted line asks `countOf` here, and
 * the `buildingsSupplying` count asks `buildingSupplies` of every building in
 * the town, the carrier included. `buildingSupplies`' depth guard answers that
 * second question from the category and the row, so the Cathedral School's
 * count never asks for its own count again.
 */
function cardLinesOnBuilding(
  state: GameState,
  city: City,
  id: BuildingId,
  readPayments?: BuildingPaymentReader,
): BuildingPackageLine[] {
  const owner = city.ownerId;
  const list: BuildingPackageLine[] = [];
  const targeted = targetedYieldRises<BuildingPackageLine>(state, owner, scaleYieldLine, city);
  const payments = readPayments ? readPayments(id) : cityEffectsOfKind(state, city, 'pays');
  for (const { source, card, effect } of payments) {
    if (isRiteId(card)) continue;
    if (effect.payee !== undefined) continue;
    const basis = basisOf(effect);
    if (basis === 'flat') {
      if (effect.where !== 'city') continue;
      const onIt = scopeNamesABuilding(effect.scope)
        ? scopeNamesBuilding(effect.scope, id)
        : card === id;
      if (!onIt) continue;
      if (!cityScopeAdmits(state, city, effect.scope)) continue;
      const line = emptyPackageLine(label(source, scopeNote(effect.scope)), card);
      for (const key of VOICES) line[key] = effect[key] ?? 0;
      if (VOICES.some((key) => line[key] !== 0)) list.push(targeted.record(effect, line));
      continue;
    }
    if (basis !== 'count' || !paysAVoice(effect)) continue;
    // A line counted by kind, by category or by the public-work marker inside
    // the town is on the buildings it counts, one helping each. Every other
    // counted line is on the building that carries it, whole, and on nothing
    // else.
    const byShelf =
      effect.within === 'city' &&
      (effect.count === 'buildingsOfKind' ||
        effect.count === 'buildingsOfCategory' ||
        effect.count === 'publicWorks' ||
        (effect.count === 'buildingsSupplying' && effect.onCountedBuilding === true));
    if (byShelf) {
      const counted =
        (effect.count === 'buildingsOfKind' && effect.building === id) ||
        (effect.count === 'buildingsOfCategory' && effect.category !== undefined && countsAsCategory(state, city, id, effect.category)) ||
        (effect.count === 'publicWorks' && isPublicWork(id)) ||
        (effect.count === 'buildingsSupplying' && effect.voice !== undefined &&
          buildingSuppliesFrom(state, city, id, effect.voice, readPayments));
      if (!counted) continue;
    } else {
      if (card !== id && !(effect.onNamedBuilding && scopeNamesBuilding(effect.scope, id))) continue;
      if (scopeNamesABuilding(effect.scope) && !scopeNamesBuilding(effect.scope, id)) continue;
    }
    // Where the town fold pays a counted line: every town, or the capital.
    if (effect.where !== 'city' && effect.where !== 'capital') continue;
    if (effect.where === 'capital' && !cardCapitalIds(state, owner).includes(city.id)) continue;
    if (!cityScopeAdmits(state, city, effect.scope, owner)) continue;
    const many = countOf(state, owner, card, effect, city);
    const times = helpings(many, effect.per, effect.max);
    if (many === 0 || times === 0) continue;
    const line = emptyPackageLine(label(source, scopeNote(effect.scope)), card);
    // One helping a building counted by its shelf; the whole line on its own
    // building, as the town fold pays it (`explainCardCityYields`).
    const whole = (effect.amount ?? 0) * times;
    line[effect.to as CityYieldKey] = byShelf ? whole / many : whole;
    if (VOICES.some((key) => line[key] !== 0)) list.push(targeted.record(effect, line));
  }
  list.push(...targeted.rises);
  return list;
}

function emptyPackageLine(source: string, card: CardId): BuildingPackageLine {
  return { source, card, food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
}

/** The fold of any list of card-yield lines. The only sum of them. */
export function foldCardYields(list: readonly CardYieldLine[]): Record<CityYieldKey, number> {
  const total: Record<CityYieldKey, number> = {
    food: 0,
    production: 0,
    gold: 0,
    science: 0,
    culture: 0,
    faith: 0,
  };
  for (const line of list) {
    for (const key of VOICES) total[key] += line[key];
  }
  return total;
}

// --- tile yields ------------------------------------------------------------

/**
 * One source's line on a **hex**, as `explainTileYield` needs to read it.
 *
 * THE shape that crosses into the tile chain, and it is carried on
 * `TileYieldContext` rather than looked up there for that chain's stated reason:
 * `explainTileYield` knows about a tile and a context and nothing else — no
 * `GameState`, no player, no card table. So the context carries the *answer*
 * ("this empire pays +1 food on a hex with a resource on it") and the tile chain
 * only has to ask whether the hex qualifies.
 *
 * Three producers now write one of these and they are deliberately the same
 * shape (Entry XXVII): a card's hex `pays` (`cardTileLines`, below), a
 * building's `tileYields` (`buildingTileLines`, `buildingEffects.ts`) and a
 * luxury's `improvementYields` (`resourceTileLines`, `resourceEffects.ts`). The
 * tile chain folds one list and has no idea which of the three a line came from,
 * which is exactly what makes a fourth producer a data row.
 */
export interface TileLine {
  ownYieldOnly?: true;
  resource?: ResourceId;
  source: string;
  on: TileCondition;
  /**
   * The card that wrote this line, for the producers that have one — every
   * hex `pays` clause reaching the ground through `tileLinesFrom`, and the
   * amplifier's helping beside it. A resource's line and a granary's water line
   * carry none: they are the seam's and the stones', not a card's.
   *
   * Carried for the Ledger, and the reason is the same one `CityYieldPercent`
   * grew a `card` for on the same day (`docs/flags.md`, ruling jj, and the
   * user's follow-up: *"the age 3 and onwards orders are not being counted in
   * the display total"*). The later Order pools lean on hex `pays` where the
   * early ones lean on town `pays`, and a card's food on a hex lands in the
   * hex's own breakdown — so the whole of a late deck was being credited to
   * **the land**. A line that cannot name its card cannot be credited to it.
   */
  card?: CardId;
  /**
   * A percentage on **what the hex's improvement already pays**, where the six
   * voices below are a flat addition. See `CardPaysEffect.percent`, which
   * carries the whole argument; absent on every producer but a card, because a
   * granary's water line and a luxury's signature both pay flats.
   *
   * Read in `explainTileYield` (`cities.ts`) as one more labelled line of the
   * breakdown, computed off the improvement's own entries, so the list still
   * folds to the total.
   */
  percent?: number;
  /**
   * A percentage on **what the hex's own ground already pays** — its terrain,
   * the hill or canopy over it, and the seam in it — where `percent` above
   * reaches the works. See `CardPaysEffect.basePercent`, which carries the
   * whole argument; absent on every producer but a card, for `percent`'s reason.
   *
   * Read in `explainTileYield` (`cities.ts`) as one more labelled line of the
   * breakdown, computed off the entries that came before the works.
   */
  basePercent?: number;
  /**
   * **A share of one voice of the hex, paid again as another** (The Book of
   * Ingenious Devices: the hex pair of the `share` basis). Read in
   * `explainTileYield` (`yields/hex.ts`) after every other line of the hex, and
   * rounded down for each hex. The voice it reads stays.
   */
  convert?: { from: CityYieldKey; to: CityYieldKey; percent: number };
  /**
   * A percentage on **everything the hex pays**, taken last (Dominion batch
   * D8, The Strategoi's doubled citadels). See `CardPaysEffect.wholePercent`.
   * Read in `explainTileYield` (`yields/hex.ts`) as the hex's last line.
   */
  wholePercent?: number;
  /**
   * This line's whole share is taken over the other whole shares (batch DT19c). See
   * `CardPaysEffect.appliedLast`. Absent on every line that carries no whole share.
   */
  appliedLast?: true;
  /**
   * **Paid once for every mountain standing beside the hex** — Pachacuti's
   * farms (`CardPaysEffect.perAdjacentMountain`), carried through rather than
   * resolved, because the thing counted is a fact about *the hex*, and this module has a tile only where a line is being
   * pushed, which is in `explainTileYield`.
   *
   * A multiplier on this line's own bag, so the breakdown still reads as one
   * labelled entry and still folds to the total. Absent on every producer but a
   * card, and on all but one of those.
   */
  perAdjacentMountain?: true;
  /**
   * **Paid once for every neighbouring hex that satisfies this** — The Woodland
   * Edge's works beside a wood (`CardPaysEffect.perNeighbour`). Carried through
   * rather than resolved, exactly as `perAdjacentMountain` is and for its
   * reason: this module holds a tile only where a line is being pushed, and the
   * ring lives with the caller that has the board.
   *
   * Where the older field reads a baked mark, this one walks the six — and can,
   * because woods are felled and roads are paved while peaks never move. A
   * multiplier on this line's own bag, so the breakdown still reads as one
   * labelled entry and still folds to the total.
   */
  perNeighbour?: TileCondition;
  /** The most neighbours that ever pay — The Woodland Edge's two. */
  perStandingTurns?: number;
  perNeighbourMax?: number;
  /**
   * **How many answering neighbours buy one helping** — Mining Districts' two
   * (`CardPaysEffect.per` read at the ring, batch C2). Absent is one apiece.
   *
   * The division floors and happens before the cap, which is the order the
   * counted `pays` basis already uses: a divisor says how much of the thing
   * makes a helping, and a ceiling says how many helpings ever pay.
   */
  perNeighbourPer?: number;
  food: number;
  production: number;
  gold: number;
  science: number;
  culture: number;
  faith: number;
}

/** The name this shape had when Statecraft was its only producer. */
export type CardTileLine = TileLine;

/**
 * Does this hex satisfy a tile condition? One evaluator, like every other.
 *
 * `paid` is **what the hex has been reckoned to pay so far**, handed in by the
 * one caller that has a breakdown in hand (`explainTileYield`) and read by the
 * one condition that asks about worth rather than about substance
 * (`TileCondition`'s `yields`). Every other caller — a building's `tileYields`,
 * a luxury's `improvementYields` — passes nothing and that condition answers no,
 * which is the honest reading rather than an omission: a granary cannot ask what
 * a hex is worth, because what a hex is worth is partly the granary.
 *
 * It is a **thunk rather than a reading**, and that is a performance decision
 * with teeth: this predicate is asked millions of times a turn, the fold behind
 * the answer is a walk of the hex's whole breakdown, and almost no game holds a
 * card that asks. So the caller hands in *how to get it* and the one arm that
 * wants it is the only thing that ever calls.
 *
 * `beside` is **the six hexes touching this one**, handed in the same way and
 * for the same bargain (D2a, `TileCondition`'s `beside`): a tile carries no map,
 * and roads, woods and works move — so a caller that has the board supplies the
 * ring lazily and a caller that has only a tile answers no. The thunk is *not*
 * passed down into the neighbour's own evaluation, which is what keeps the reach
 * exactly one hex, and neither is `paid`: a neighbour's worth is not this hex's.
 */
export function tileConditionHolds(
  tile: Tile,
  on: TileCondition,
  paid?: () => Partial<Record<CityYieldKey, number>>,
  beside?: () => readonly Tile[],
  turn?: number,
  /**
   * **What the board says about this hex that the tile alone cannot**
   * (Expansionist batch E3; Dominion batch D7): the empire asking, its farm
   * water, which town centres hold a wonder, and where its fortified military
   * units stand. See `GroundFacts`. Absent, the tests that need it answer from
   * the tile alone or answer no, and the farm water adds nothing.
   */
  ground?: GroundFacts,
): boolean {
  const test = on.test;
  switch (test) {
    case 'hasResource':
      // **The sight gate** (Dominion batch D12, the triage's reading 21): the
      // three resource tests answer only for a resource the asking empire can
      // see, so a card never pays on a seam its owner has no word for. That is
      // the rule the hex fold already keeps for the resource's own yield
      // (`resourceIsVisibleTo` in `yields/hex.ts`). A caller with no ground
      // facts answers from the tile alone, which is the omniscient reading.
      return tile.resource !== undefined && resourceSeen(tile.resource, ground);
    case 'boughtWithFaith':
      return tile.boughtWithFaith === true;
    case 'hills':
      return tile.hills;
    case 'feature':
      return tile.feature === on.feature;
    case 'anyFeature':
      // The `or` the composite does not have, said as a list — `resource`'s
      // reading one field over, asked of `Tile.feature`.
      return on.features.includes(tile.feature);
    case 'improved':
      // A tended work is not an improvement for the cards: tended land counts
      // as wild (`ImprovementDef.tended`), so it answers `unimproved` instead.
      // Arcadia (batch DT12) turns that round for the empire asking.
      return (
        tile.improvement !== undefined &&
        (!isTendedWork(tile.improvement) || ground?.tendedImproved === true)
      );
    case 'unimproved':
      // `improved`'s mirror, asked of the same field: **presence is the state**,
      // so ground whose works were pillaged away is unimproved again — which is
      // the reading the 🌿 ladder's cards want. Tended land is wild too, except
      // under Arcadia (batch DT12), where it answers `improved` instead.
      return (
        tile.improvement === undefined ||
        (isTendedWork(tile.improvement) && ground?.tendedImproved !== true)
      );
    case 'uniqueImprovement':
      return tile.improvement !== undefined && isUniqueImprovement(tile.improvement);
    case 'tended': {
      const work = tile.improvement;
      if (work === undefined) return false;
      if (isTendedWork(work)) return true;
      // The Two Harvests (Expansionist batch E9, the triage's reading 14): the
      // asking empire's law makes these works count as tended too. `improved`
      // and `unimproved` do not change, so "improved or tended" counts such a
      // hex once and it is never wild.
      return ground?.tendedFields?.some((row) => improvementCountsAs(work, row)) === true;
    }
    case 'any': {
      for (const inner of on.of) {
        if (tileConditionHolds(tile, inner, paid, beside, turn, ground)) return true;
      }
      return false;
    }
    case 'water':
      return isWaterTerrain(tile.terrain);
    case 'river':
      // A river along any of the six edges (Expansionist batch E3; The Gift of
      // the River asks it). The map's own mask, set on both hexes of an edge.
      return tile.riverEdges !== 0;
    case 'wonderTown':
      // The Landscape Garden (Expansionist batch E3): the board's answer, or no.
      return ground?.wonderCentre?.(tile) === true;
    case 'ownCapital':
      return ground?.capital?.col === tile.col && ground.capital.row === tile.row;
    case 'townCentre':
      // The Highland Clans (batch DT6): the board's answer, or no.
      return ground?.townCentre?.(tile, on.building) === true;
    case 'improvement':
      // **Through `improvementCountsAs`, never by comparing the two ids**
      // (batch L8). A card written about a farm is true of a row that *is* a
      // farm — the Terraces are Pachacuti's, and his own gold of the peaks, the
      // Nile's gift, the Dikes and the Tetzcotzinco all ask this one clause —
      // so a variant row joins the vocabulary by carrying `countsAs` and
      // nothing here learns its name.
      //
      // And through the empire's own law (Scientific batch S5, The Studium
      // Generale): a work beside one of its Academies counts as an Academy.
      // `workIsRow` is the one reading of both.
      return workIsRow(tile, on.improvement, ground?.standsIn);
    case 'anyImprovement':
      // The `or` the composite does not have, said as a list — `anyFeature`'s
      // reading one field over, asked of `Tile.improvement` through the same
      // predicate the singular clause asks. Bare ground is absent from the
      // field and matches nothing, which is `unimproved`'s reading of the same
      // absence from the other side.
      return on.improvements.some((wanted) => workIsRow(tile, wanted, ground?.standsIn));
    case 'greatWork':
      // Asked of the improvement table's own marker (`greatPerson`, presence is
      // the marker), never of a list of five names — so the sixth work joins
      // The Commonwealth with nothing here touched.
      return tile.improvement !== undefined && isGreatPersonWork(tile.improvement);
    case 'terrain':
      return tile.terrain === on.terrain;
    case 'resourceKind': {
      const id = tile.resource;
      if (id === undefined) return false;
      // The sight gate (Dominion batch D12). See `hasResource` above.
      if (!resourceSeen(id, ground)) return false;
      const def = resourceDef(id);
      if (def.kind !== on.kind) return false;
      // "a bonus resource **that provides food**" — asked of the resource's own
      // row rather than spelled into the belief, so retuning wheat retunes the
      // goddess with it.
      if (on.yields === undefined) return true;
      return resourceYield(id)[on.yields] > 0;
    }
    case 'resource':
      // The sight gate (Dominion batch D12). See `hasResource` above.
      return (
        tile.resource !== undefined &&
        on.resources.includes(tile.resource) &&
        resourceSeen(tile.resource, ground)
      );
    case 'freshwater':
      // The map's water, or a farm `farmWaterOf` waters (a Qanat beside it, or
      // The Water Courts' chain, Expansionist batch E3): "counts as having
      // fresh water" is read here, in the one tile test every card asks.
      return tile.freshwater || ground?.watered?.(tile) === true;
    case 'adjacentMountain':
      // Off the ground's own baked answer (`Tile.mountainsBeside`), never off a
      // walk of the neighbours: this predicate has a tile and no map, which is
      // exactly why the mark exists. The mark is a **count** since batch L3c
      // (Pachacuti's farms are paid once per peak) and presence is still the
      // question asked here. Absence is nought, `resource`'s reading.
      return (tile.mountainsBeside ?? 0) > 0;
    case 'yields': {
      if (paid === undefined) return false;
      const amount = paid()[on.yield] ?? 0;
      return on.atLeast === undefined ? amount > 0 : amount >= on.atLeast;
    }
    case 'road':
      // The one field a road is ever written on, asked of its presence and never
      // of its builder: this predicate holds a tile and no empire. See the
      // condition.
      return tile.road !== undefined;
    case 'standingSince': {
      // **The clock the caller handed in**, or no clock and therefore no — the
      // bargain `yields` and `beside` strike, read on a date. The age itself is
      // `improvementAge`'s one subtraction off an absolute stamp, so nothing
      // ticks and bare ground answers no rather than nought.
      if (turn === undefined) return false;
      const age = improvementAge(tile, turn);
      // The Georgics (batch DT12, the triage's reading 42): the asking
      // empire's works count as older, by a factor on their real age. A caller
      // with no ground facts reads the stamp alone; the callers that hand none
      // in are listed on `GroundFacts.workAgeFactor`.
      return age !== undefined && age * (ground?.workAgeFactor ?? 1) >= on.turns;
    }
    case 'beside':
      // **The ring the caller handed in**, or no ring and therefore no. Neither
      // the ring nor the breakdown travels into the inner question, which is
      // what keeps the reach one hex and a neighbour's worth its own. The
      // **clock does** travel, unlike the other two: a date is a fact about the
      // world rather than about this hex, so a neighbour asked how old its
      // stones are is asked against the same turn.
      //
      // The board's facts travel too (Expansionist batch E3; Dominion batch
      // D7), for the clock's reason: whether a town centre holds a wonder, a
      // farm is watered or a fortified unit stands on a hex is a fact about that
      // hex and not about the one asking.
      return (
        beside !== undefined &&
        beside().filter((next) => tileConditionHolds(next, on.of, undefined, undefined, turn, ground)).length >= (on.atLeast ?? 1)
      );
    case 'all': {
      for (const inner of on.of) {
        if (!tileConditionHolds(tile, inner, paid, beside, turn, ground)) return false;
      }
      return true;
    }
    case 'fortifiedUnit':
      // The Farming Garrisons and The Castra (Dominion batch D7): the board's
      // answer, or no.
      return ground?.fortified?.(tile) === true;
    case 'workLine':
      // The Processional Way (Magisterial batch MG15): the hex's own work
      // first, which is cheap, then the board's answer, or no. The lines are
      // found once for the board (`workLinesOf`), never per hex.
      return (
        tile.improvement !== undefined &&
        isGreatPersonWork(tile.improvement) &&
        (ground?.workLine?.(tile) ?? 0) >= on.length
      );
    default: {
      const unhandled: never = test;
      void unhandled;
      return false;
    }
  }
}

/**
 * **Can the asking empire see this resource?** (Dominion batch D12, the sight
 * gate.) Asked of the technologies the ground facts carry
 * (`GroundFacts.techs`). With no ground facts, or none that name the
 * technologies, the answer is yes: a context-less question is the omniscient
 * reading, as `explainTileYield(tile)` with no context is.
 */
function resourceSeen(id: ResourceId, ground: GroundFacts | undefined): boolean {
  return ground?.techs === undefined || resourceIsVisibleTo(id, ground.techs);
}

/**
 * **What a hex question may ask beyond the tile itself** (Expansionist batch
 * E3; Dominion batch D7). Facts a tile cannot answer alone, built by the
 * caller that holds the board (`groundFactsFor`) and handed to
 * `tileConditionHolds`:
 *
 *   · `player`, the empire asking;
 *   · `watered`, this empire's farm water (`farmWaterOf`): a farm that counts
 *     as having fresh water by a Qanat beside it or by its law (The Water
 *     Courts). Absent when nothing passes water, which is almost every empire;
 *   · `wonderCentre`, true on the centre hex of a town holding a world wonder,
 *     for `wonderTown` (The Landscape Garden);
 *   · `townCentre`, true on the centre hex of any town, for `townCentre` (batch
 *     DT6, The Highland Clans);
 *   · `fortified`, true on a hex where a fortified military unit of the
 *     empire stands, for `fortifiedUnit` (Dominion batch D7: The Farming
 *     Garrisons, The Castra);
 *   · `copiedHexes`, the ring a work that copies its neighbours pays for
 *     (Expansionist batch E4, The Keeps);
 *   · `techs`, the technologies the empire knows, for the sight gate on the
 *     three resource tests (Dominion batch D12);
 *   · `standsIn`, which works count as another row by the empire's law, for
 *     the tile tests `improvement` and `anyImprovement` (Scientific batch S5,
 *     The Studium Generale);
 *   · `workAgeFactor`, what the empire's law multiplies a work's age by, for
 *     `standingSince` (batch DT12, The Georgics);
 *   · `tendedImproved`, whether the empire's tended works count as improved,
 *     for `improved` and `unimproved` (batch DT12, Arcadia);
 *   · `tendedFields`, the works the empire's law counts as tended, for
 *     `tended` (Expansionist batch E9, The Two Harvests);
 *   · `workLine`, the longest straight line of great-person works a hex's
 *     work stands on inside the empire's borders, for `workLine`
 *     (Magisterial batch MG15, The Processional Way);
 *   · `haciendas`, the card and the hexes an improved luxury hex may copy, for
 *     the `luxuryHexesCopyBestNeighbour` rule (The Haciendas, the Commerce
 *     Doctrines of 2026-12-16). Absent for an empire without the rule;
 *   · `mountainWork`, the card and the row whose yields a mountain pays, for
 *     the `mountainsAreManufactories` rule (The High Towns).
 *
 * The yield context carries one (`TileYieldContext.ground`), so the hex fold,
 * the hover card and the lens all ask the same facts.
 */
export interface GroundFacts {
  /**
   * The Haciendas: the card that pays the copy, and the hexes an improved
   * luxury hex may copy (`haciendaHexes`). The hex fold copies the best of
   * them with this fact taken out, so a copy never copies a copy.
   */
  haciendas?: { source: string; card: CardId; candidates: (tile: Tile) => readonly Tile[] };
  /**
   * The High Towns: the card, and the row whose yields a mountain pays. The hex
   * fold adds the row's yield and its renewals under the card's name.
   */
  mountainWork?: { source: string; card: CardId; improvement: ImprovementId };
  player?: number;
  watered?: (tile: Tile) => boolean;
  wonderCentre?: (tile: Tile) => boolean;
  townCentre?: (tile: Tile, building?: BuildingId) => boolean;
  capital?: { col: number; row: number };
  /**
   * **The hexes a work that copies its neighbours pays for** (Expansionist
   * batch E4, The Keeps): the six hexes beside this one that lie inside the
   * asking empire's borders, in the ring's own order, never a town centre and
   * never another work that copies (the triage's reading 31). The hex fold sums
   * what each one pays (`explainTileYield`, `yields/hex.ts`).
   */
  copiedHexes?: (tile: Tile) => readonly Tile[];
  /**
   * **Whether a fortified military unit of the asking empire stands on a
   * hex** (Dominion batch D7, `fortifiedUnit`). Built by `fortifiedHexTest`,
   * which walks the units once, the first time it is asked.
   */
  fortified?: (tile: Tile) => boolean;
  /**
   * **The technologies the asking empire knows** (Dominion batch D12, the
   * sight gate). `hasResource`, `resourceKind` and `resource` answer only for
   * a resource these reveal (`resourceIsVisibleTo`), so a hex line, a count of
   * hexes in borders and a scope over worked hexes never pay on a resource
   * the empire cannot see (the triage's reading 21). Absent, the tests read
   * the tile alone.
   */
  techs?: readonly TechId[];
  /**
   * **Whether this hex's work counts as that row by the asking empire's law**
   * (Scientific batch S5, The Studium Generale; the triage's reading 33).
   * Built by `worksStandInFor`, and absent when no card of the empire makes
   * one work count as another, which is almost every empire. `workIsRow` is
   * the one reader.
   */
  standsIn?: WorkStandIn;
  /** Equivalent works share one final doubling instead of multiplying it twice. */
  exclusiveWholeWorks?: readonly ImprovementId[];
  /**
   * **What the asking empire's law multiplies a work's real age by** (batch DT12,
   * The Georgics; the triage's reading 42). Built by `cardWorkAgeFactor`, and
   * absent when the law multiplies nothing. Read in `standingSince`, the one
   * place a work's age is compared, as `age * factor`. A work with no stamp
   * stays not shown to be old, and the stamp itself does not change.
   *
   * **The callers that hand in no ground facts**, and so read a work's age
   * off its stamp alone. None of them asks `standingSince`, and
   * `test/sim/decks/expansionistThemeLand.test.ts` pins the list:
   *
   *   · `markOnHex` (`cities.ts`), the hex fold's mark lines
   *     (`explainTileYield`, `yields/hex.ts`) and the bot's price of a `mark`
   *     grant (`src/ai/value.ts`): each asks a hex mark's own `while`, and no
   *     mark's `while` asks a work's age. A mark's condition is a fact about the
   *     hex and not a card's question, so Arcadia does not reach it either;
   *   · the count `distinctWorkedGreatWorks` in this module: it asks one fixed
   *     test, `greatWork`.
   *
   * The bot's price of a hex line (`src/ai/value.ts`) hands in the ground
   * facts and no clock, so `standingSince` answers no there whatever the
   * factor. That is the bot's own reading.
   *
   * Commission: Break the Sod once added turns to a work's age here
   * (`workAgeBonus`). Batch DS3 gave the card a farm yield, and the field went
   * with the old reward.
   */
  workAgeFactor?: number;
  /**
   * **The asking empire's tended works count as improved** (batch DT12, Arcadia).
   * Built from the `tendedCountsImproved` rule, and absent without it. `improved`
   * then says yes to a tended work and `unimproved` says no. `tended` does not
   * change.
   */
  tendedImproved?: true;
  /**
   * **The works the asking empire's law counts as tended** (Expansionist
   * batch E9, The Two Harvests: farms, mines and lumber mills; the triage's
   * reading 14). Built by `cardFieldsTended`, and absent when the law names
   * none. Read by the tile test `tended` through `improvementCountsAs`, so a
   * variant of a named row counts. `improved` and `unimproved` do not read
   * it. The callers above that hand in no ground facts ask no `tended` that
   * could change: a mark's `while` that asks `tended` also admits `improved`,
   * which every named work already is.
   */
  tendedFields?: readonly ImprovementId[];
  /**
   * **The longest straight line of great-person works this hex's work
   * stands on** (Magisterial batch MG15, The Processional Way; the triage's
   * reading 39), or nought when the hex carries no work in the asking
   * empire's borders. A lone work answers one. Read only by the tile test
   * `workLine`.
   *
   * The lines are found by `workLinesOf`: one walk of the map for each
   * empire, remembered on the economy clock, which a work built or torn up
   * and a border moved both move. So the hex fold asks a lookup, never a
   * walk, and a board where no card asks pays nothing.
   */
  workLine?: (tile: Tile) => number;
}

/**
 * **Does this hex's work count as `wanted` by an empire's law?** (Scientific
 * batch S5, The Studium Generale.) The answer `worksStandInFor` builds. It is
 * asked only of a hex whose work is not already the row or a variant of it.
 */
type WorkStandIn = (tile: Tile, wanted: ImprovementId) => boolean;

/**
 * **Is this hex's work the row a card names?** The one reading behind the tile
 * tests `improvement` and `anyImprovement` and the town scope `hasImprovement`
 * (Scientific batch S5).
 *
 * Two answers, either of which is enough:
 *
 *   - the work is the row, or a variant of it (`improvementCountsAs`, batch
 *     L8);
 *   - the empire's law makes the work count as the row (`standsIn`, The
 *     Studium Generale's great-person works beside an Academy, and The High
 *     Towns' mountains, which count as manufactories).
 *
 * Any other bare ground is never a row.
 */
function workIsRow(tile: Tile, wanted: ImprovementId, standsIn?: WorkStandIn): boolean {
  const here = tile.improvement;
  if (here === undefined) return standsIn !== undefined && standsIn(tile, wanted);
  if (improvementCountsAs(here, wanted)) return true;
  return standsIn !== undefined && standsIn(tile, wanted);
}

/**
 * **The rows this empire's law lets a work stand in for** (Scientific batch
 * S5, The Studium Generale): the `improvement` of each `worksCountAs` rule
 * among its live effects, in walk order, each once.
 */
function cardWorksCountAs(state: GameState, playerId: number): ImprovementId[] {
  const rows: ImprovementId[] = [];
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'worksCountAs' || effect.improvement === undefined) continue;
    if (!rows.includes(effect.improvement)) rows.push(effect.improvement);
  }
  return rows;
}

/**
 * **This empire's stand-in reading** (Scientific batch S5, The Studium
 * Generale; the triage's reading 33), or `undefined` when its law makes no
 * work count as another row.
 *
 * A hex counts as a named row R when three things hold:
 *
 *   - a rule names R (`cardWorksCountAs`), and R is the row asked about or a
 *     variant of it;
 *   - the hex holds a great person's work (`isGreatPersonWork`);
 *   - one of the six hexes beside it holds R, inside this empire's borders.
 *
 * The neighbour must be R itself, not a work that stands in for R, so the
 * reach is one hex and never a chain. The answer is a fact about the board
 * and the law, so the hex fold, the counts and the town scopes all read it the
 * same way.
 */
function worksStandInFor(state: GameState, playerId: number): WorkStandIn | undefined {
  const rows = cardWorksCountAs(state, playerId);
  const paired = cardBehaviorRule(state, playerId, 'holySitesCountAsAcademies');
  const mountains = cardBehaviorRule(state, playerId, 'mountainsAreManufactories');
  if (rows.length === 0 && !paired && !mountains) return undefined;
  return (tile, wanted) => {
    const here = tile.improvement;
    // The High Towns: a mountain inside this empire's borders is a manufactory.
    if (mountains && tile.terrain === 'mountain' && improvementCountsAs(MOUNTAIN_WORK, wanted) &&
        tileOwnerPlayerId(state, tile.col, tile.row) === playerId) return true;
    if (here === undefined || !isGreatPersonWork(here)) return false;
    if (paired && ((here === 'holySite' && wanted === 'academy') || (here === 'academy' && wanted === 'holySite'))) return true;
    for (const row of rows) {
      if (!improvementCountsAs(row, wanted)) continue;
      const beside = neighborTiles(state.map, tileHex(tile)).some(
        (next) =>
          next.improvement !== undefined &&
          improvementCountsAs(next.improvement, row) &&
          tileOwnerPlayerId(state, next.col, next.row) === playerId,
      );
      if (beside) return true;
    }
    return false;
  };
}

/** The row a mountain counts as under `mountainsAreManufactories` (The High Towns). */
const MOUNTAIN_WORK: ImprovementId = 'manufactory';

/** The ground facts for one empire's questions. See `GroundFacts`. */
export function groundFactsFor(state: GameState, playerId: number): GroundFacts {
  const water = farmWaterOf(state, playerId);
  const facts: GroundFacts = {
    player: playerId,
    // Dominion batch D12: the sight gate on the three resource tests. The
    // same list the hex fold reads (`TileYieldContext.techs`), so a card line
    // and the resource's own yield appear on the same turn.
    techs: playerById(state, playerId)?.techsResearched ?? [],
    // Dominion batch D7: the hexes where this empire's fortified military
    // units stand, walked once, the first time a card line asks.
    fortified: fortifiedHexTest(state, playerId),
    // Asked only by `wonderTown`, through `beside`, so a town walk per call is
    // cheap enough: the hexes a garden card asks about are few.
    wonderCentre: (tile) => {
      const town = cityAt(state, tile.col, tile.row);
      return town !== undefined && town.buildings.some((id) => isWonder(id));
    },
    // Asked only by The Highland Clans, through `beside`, for hill hexes. Any
    // seat's town counts, because the card says "a town".
    townCentre: (tile, building) => {
      const town = cityAt(state, tile.col, tile.row);
      return !!town && (building === undefined || (town.ownerId === playerId && townHoldsBuilding(state, town, building)));
    },
    capital: capitalCityOf(state, playerId),
    // Asked only of a hex whose work copies its neighbours (The Keeps), and a
    // town holds one Keep at most, so a ring walk per call is cheap.
    copiedHexes: (tile) =>
      neighborTiles(state.map, tileHex(tile)).filter(
        (next) =>
          tileOwnerPlayerId(state, next.col, next.row) === playerId &&
          cityAt(state, next.col, next.row) === undefined &&
          (next.improvement === undefined || improvementDef(next.improvement).copiesNeighbours !== true),
      ),
  };
  const freshWater = improvementFields(state).freshWater;
  if (water || freshWater) {
    facts.watered = tile => freshWater?.[tileIndex(state.map, tile.col, tile.row)] === true || water?.watered(tile) === true;
  }
  // Scientific batch S5, The Studium Generale: absent for an empire whose law
  // makes no work count as another row.
  const standsIn = worksStandInFor(state, playerId);
  if (standsIn !== undefined) facts.standsIn = standsIn;
  if (cardBehaviorRule(state, playerId, 'holySitesCountAsAcademies')) {
    facts.exclusiveWholeWorks = ['academy', 'holySite'];
  }
  // Batch DT12: The Georgics' multiplied age and Arcadia's tended land, and
  // Expansionist batch E9: The Two Harvests' tended fields. Each is absent
  // for an empire whose law says nothing.
  const factor = cardWorkAgeFactor(state, playerId);
  if (factor !== 1) facts.workAgeFactor = factor;
  if (cardBehaviorRule(state, playerId, 'tendedCountsImproved')) facts.tendedImproved = true;
  const fields = cardFieldsTended(state, playerId);
  if (fields.length > 0) facts.tendedFields = fields;
  // Magisterial batch MG15, The Processional Way: the works on a line. A
  // closure, so the map is walked only when a card asks, and then once for
  // the board (`workLinesOf`).
  facts.workLine = (tile) => workLineAt(state, playerId, tile);
  // The Haciendas (the Commerce Doctrines of 2026-12-16).
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'luxuryHexesCopyBestNeighbour') continue;
    facts.haciendas = { source, card, candidates: (tile) => haciendaHexes(state, playerId, tile, facts) };
    break;
  }
  // The High Towns (2026-12-27).
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'mountainsAreManufactories') continue;
    facts.mountainWork = { source, card, improvement: MOUNTAIN_WORK };
    break;
  }
  return facts;
}

/**
 * **The hexes an improved luxury hex may copy under The Haciendas**: the
 * hexes beside it inside this empire's borders, less a town's centre and a
 * work that copies its own neighbours (The Keeps' Keep), so no two copies
 * read each other. Empty unless the hex is an improved luxury hex this empire
 * can name (`IMPROVED_LUXURY`, the test The Laurion Leases uses). The hex
 * fold picks the best of them.
 */
function haciendaHexes(state: GameState, playerId: number, tile: Tile, ground: GroundFacts): readonly Tile[] {
  if (!tileConditionHolds(tile, IMPROVED_LUXURY, undefined, undefined, state.turn, ground)) return [];
  return neighborTiles(state.map, tileHex(tile)).filter(
    (next) =>
      tileOwnerPlayerId(state, next.col, next.row) === playerId &&
      cityAt(state, next.col, next.row) === undefined &&
      (next.improvement === undefined || improvementDef(next.improvement).copiesNeighbours !== true),
  );
}

/**
 * **The straight lines of great-person works in one empire's borders**
 * (Magisterial batch MG15, The Processional Way; the triage's reading 39).
 * `workLinesOf`'s remembered answer: `hexes` holds the tile index of every
 * great-person work inside the empire's borders, ascending, and `lengths`
 * holds, at the same place, the longest line that work stands on.
 */
interface WorkLines {
  hexes: number[];
  lengths: number[];
}

/**
 * The three hex axes, each named by one of its two directions in
 * `HEX_DIRECTIONS`: east, south-east and south-west. The other three
 * directions run the same axes backwards.
 */
const LINE_AXES: readonly number[] = [0, 1, 2];

/**
 * **The longest straight line of works this hex's work stands on**, for
 * one empire, or nought. See `GroundFacts.workLine`.
 */
export function workLineAt(state: GameState, playerId: number, tile: Tile): number {
  const lines = workLinesOf(state, playerId);
  const at = lines.hexes.indexOf(tileIndex(state.map, tile.col, tile.row));
  return at === -1 ? 0 : lines.lengths[at]!;
}

/**
 * **Finds every straight line of great-person works in one empire's
 * borders** (Magisterial batch MG15, The Processional Way; the triage's
 * reading 39).
 *
 * A work counts when its hex holds a great-person work (`isGreatPersonWork`,
 * the `greatWork` test's reading, so a Holy Site counts) and the empire owns
 * the hex (`tileOwnerField`, the sweep reading). A line is a run of such
 * works on hexes next to each other along one of the three axes, so a gap
 * or a hex outside the borders ends it.
 *
 * Deterministic: the works are walked in tile index order, the axes in a
 * fixed order, and a run is walked from its first hex (the one whose hex
 * behind it holds no counted work), so each run is counted once. The walk
 * follows the map's east-west wrap. A run that went all the way round the
 * world would have no first hex and is not counted; no empire's borders are
 * that wide.
 *
 * One walk of the map, remembered on the economy clock (`slateMemo`): a
 * work built or torn up and a border moved all move that clock
 * (`test/sim/slateRegister.test.ts`). The answer is two plain arrays, so
 * nothing depends on the order a `Map` or a `Set` iterates.
 */
export function workLinesOf(state: GameState, playerId: number): WorkLines {
  return slateMemo(state, 'ground', 'workLines', String(playerId), () => {
    const { map } = state;
    const owners = tileOwnerField(state);
    const counted = new Uint8Array(map.tiles.length);
    const hexes: number[] = [];
    for (let index = 0; index < map.tiles.length; index++) {
      const work = map.tiles[index]!.improvement;
      if (work === undefined || !isGreatPersonWork(work) || owners.at(index) !== playerId) continue;
      counted[index] = 1;
      hexes.push(index);
    }
    const lengths = hexes.map(() => 1);
    if (hexes.length < 2) return { hexes, lengths };
    /** The tile index one step along a direction, or -1 past a pole. */
    const step = (index: number, direction: number): number => {
      const tile = map.tiles[index]!;
      const d = HEX_DIRECTIONS[direction]!;
      const h = tileHex(tile);
      const next = getTile(map, { q: h.q + d.q, r: h.r + d.r });
      return next === undefined ? -1 : tileIndex(map, next.col, next.row);
    };
    for (const axis of LINE_AXES) {
      const back = axis + 3;
      for (const start of hexes) {
        const behind = step(start, back);
        if (behind !== -1 && counted[behind] === 1) continue;
        // Walk the run forward from its first hex. It cannot be longer than
        // the works there are, which also stops a walk that wrapped round.
        const run: number[] = [start];
        let here = step(start, axis);
        while (here !== -1 && counted[here] === 1 && run.length < hexes.length) {
          run.push(here);
          here = step(here, axis);
        }
        if (run.length < 2) continue;
        for (const index of run) {
          const at = hexes.indexOf(index);
          if (lengths[at]! < run.length) lengths[at] = run.length;
        }
      }
    }
    return { hexes, lengths };
  });
}

/**
 * **What this empire's law multiplies a work's real age by** (batch DT12, The
 * Georgics), or one. The largest live `factor`, so a row read twice does not
 * square it. See `GroundFacts.workAgeFactor`.
 */
export function cardWorkAgeFactor(state: GameState, playerId: number): number {
  let factor = 1;
  for (const { effect } of effectsOfKind(state, playerId, 'workAge')) {
    if (effect.factor !== undefined && effect.factor > factor) factor = effect.factor;
  }
  return factor;
}

/**
 * **The works this empire's law counts as tended** (Expansionist batch E9,
 * The Two Harvests): the `improvements` of each `fieldsTended` rule among its
 * live effects, in walk order, each once. See `GroundFacts.tendedFields`.
 */
function cardFieldsTended(state: GameState, playerId: number): ImprovementId[] {
  const rows: ImprovementId[] = [];
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'fieldsTended') continue;
    for (const row of effect.improvements ?? []) {
      if (!rows.includes(row)) rows.push(row);
    }
  }
  return rows;
}

/**
 * **Which of this empire's farms its law waters**, and where a farm built
 * would be watered (Expansionist batch E3). See `farmWaterOf`.
 */
export interface FarmWater {
  /** True when this farm counts as having fresh water by the empire's law. */
  watered(tile: Tile): boolean;
  /**
   * True when a farm built on this hex would count as having fresh water: the
   * placement question (`improvementGroundError`), asked of a hex that holds
   * no farm yet.
   */
  wouldWater(tile: Tile): boolean;
}

/**
 * **This empire's farm water**, or `null` when nothing passes it water
 * (Expansionist batch E3; the triage's reading 22). One behaviour rule,
 * `farmChainsWater` (The Water Courts): the water starts at this empire's
 * farms on fresh water and passes along every unbroken chain of its farms.
 * The Watercourses had a second rule here, a one-step relay from a river farm
 * (`riverFarmsWater`), until batch DS3 removed it with that card's relay.
 *
 * "This empire's farm" is a hex inside its borders that holds a farm
 * (`improvementCountsAs`, so a row that counts as a farm counts). Every
 * fresh-water question about a farm reads the answer: the Irrigation renewal
 * in the hex fold, the farm's placement on dry ground, and the cards' own
 * `freshwater` test. A town's fresh water (`cityHasFreshwater`) and a fight's
 * (`CombatCondition` `freshwater`) still read the map, because neither is a
 * question about a farm.
 *
 * **A work that waters the hexes beside it** is a second source, and it needs
 * no card (Scientific batch S5, the Qanat; the triage's reading 30): each such
 * work inside this empire's borders (`ImprovementDef.watersBeside`) waters
 * this empire's farms on the six hexes around it, and a farm built there would
 * be watered. A farm it waters counts as a farm on fresh water, so The Water
 * Courts' chain may start from it.
 *
 * One walk of the map and one spread, remembered on the economy clock: a farm
 * built or torn up, a border moved and a card seated all move that clock
 * (`test/sim/slateRegister.test.ts`). The remembered answer is two sorted lists
 * of tile indices, so nothing depends on the order a `Map` iterates.
 */
export function farmWaterOf(state: GameState, playerId: number): FarmWater | null {
  const chain = cardBehaviorRule(state, playerId, 'farmChainsWater');
  const wells = wateringWorksOf(state, playerId);
  if (!chain && wells.length === 0) return null;
  const field = slateMemo(state, 'economy', 'farmWater', String(playerId), () =>
    farmWaterField(state, playerId, chain, wells),
  );
  const { map } = state;
  return {
    watered: (tile) => field.watered.includes(tileIndex(map, tile.col, tile.row)),
    wouldWater: (tile) => field.near.includes(tileIndex(map, tile.col, tile.row)),
  };
}

/** `farmWaterOf`'s remembered answer: tile indices, ascending. */
interface FarmWaterField {
  /** This empire's farms that count as having fresh water by its law. */
  watered: number[];
  /** Hexes where a farm built would count as having fresh water. */
  near: number[];
}

/**
 * **The hexes of every work on the map that waters the hexes beside it**
 * (Scientific batch S5, the Qanat), as tile indices in map order. One walk of
 * the map for the whole world, remembered on the economy clock, which a work
 * built or pillaged moves. Asked by every empire's farm water, so a game with
 * no such work pays one walk a clock tick and nothing per empire.
 */
/** The watering works inside this empire's borders, in map order. See `wateringWorks`. */
function wateringWorksOf(state: GameState, playerId: number): readonly number[] {
  const all = improvementFields(state).watering;
  if (all.length === 0) return all;
  const owner = tileOwnerField(state);
  return all.filter((index) => owner.at(index) === playerId);
}

function farmWaterField(
  state: GameState,
  playerId: number,
  chain: boolean,
  wells: readonly number[],
): FarmWaterField {
  const { map } = state;
  const tiles = map.tiles;
  const owner = tileOwnerField(state);
  const isFarm = (index: number): boolean => {
    const tile = tiles[index]!;
    return (
      tile.improvement !== undefined &&
      improvementCountsAs(tile.improvement, 'farm') &&
      owner.at(index) === playerId
    );
  };
  const neighbourIndices = (index: number): number[] => {
    const tile = tiles[index]!;
    return neighborTiles(map, tileHex(tile)).map((next) => tileIndex(map, next.col, next.row));
  };
  const watered = new Uint8Array(tiles.length);
  const near = new Uint8Array(tiles.length);
  // The Qanat (Scientific batch S5; the triage's reading 30): each of this
  // empire's watering works waters the farms on the six hexes around it. No
  // card is needed, and the water goes no further by itself.
  const welled = new Uint8Array(tiles.length);
  for (const index of wells) {
    for (const next of neighbourIndices(index)) {
      near[next] = 1;
      if (!isFarm(next)) continue;
      watered[next] = 1;
      welled[next] = 1;
    }
  }
  // The Water Courts: every farm joined to a farm on fresh water by a chain of
  // farms. A spread over the farms, in index order; the result is a set of
  // hexes, so the order of the walk decides nothing.
  if (chain) {
    const wet = new Uint8Array(tiles.length);
    const queue: number[] = [];
    for (let index = 0; index < tiles.length; index++) {
      // A farm a Qanat waters counts as a farm on fresh water, so the chain
      // may start from it (Scientific batch S5).
      if ((!hasFreshWater(tiles[index]!) && welled[index] !== 1) || !isFarm(index)) continue;
      wet[index] = 1;
      queue.push(index);
    }
    for (let head = 0; head < queue.length; head++) {
      for (const next of neighbourIndices(queue[head]!)) {
        near[next] = 1;
        if (wet[next] === 1 || !isFarm(next)) continue;
        wet[next] = 1;
        watered[next] = 1;
        queue.push(next);
      }
    }
  }
  const field: FarmWaterField = { watered: [], near: [] };
  for (let index = 0; index < tiles.length; index++) {
    if (watered[index] === 1) field.watered.push(index);
    if (near[index] === 1) field.near.push(index);
  }
  return field;
}

/**
 * Does this condition **read the fold** — ask what the hex already pays —
 * rather than the ground alone? `explainTileYield` lands the lines that do not
 * ask first and the lines that do second, so a belief's faith on a desert hex
 * is there to be read by an Order that pays on faith (the user, 2026-09-07).
 * The one reader is `yields`; `all` asks its parts. A `beside` asks the *ring*
 * and never this hex's fold — the breakdown does not travel into a neighbour's
 * question — so it lands in the first pass whatever it holds.
 */
export function tileConditionReadsFold(on: TileCondition | undefined): boolean {
  return tileConditionAsks(on, (part) => part.test === 'yields');
}

/** A stated threshold reads all other additive hex lines before checking the amount. */
export function tileConditionReadsThreshold(on: TileCondition | undefined): boolean {
  return tileConditionAsks(on, (part) => part.test === 'yields' && part.atLeast !== undefined);
}

/**
 * Every hex `pays` line this empire's cards put on the ground, for the context
 * a tile evaluation carries.
 *
 * Computed once per context rather than once per tile: `yieldContextFor` builds
 * it, and a city sweeping twenty hexes asks the card table once.
 */
export function cardTileLines(state: GameState, playerId: number): CardTileLine[] {
  // **Unscoped lines only.** A `scope` is a question about the *owning city*,
  // and this pass has no city in hand — the same reason a granary's water line
  // cannot be resolved here (`TileYieldContext.lines`). The scoped ones are
  // added by `scopedCardTileLines` from `cityContext`, which does. So are the
  // counted ones, which `hexRows` leaves out for the same reason.
  const rows = pickKind(liveEffects(state, playerId), 'pays');
  const found = [
    ...hexRows(rows).filter(({ effect }) => effect.scope === undefined),
    ...countedHexRows(state, playerId, undefined, rows, []),
  ];
  const lines = tileLinesFrom(found);
  // The additive amplifier reaching the **ground** — the user's own reason for
  // additive being the default ("so it stacks with '+1 food on each resource
  // hex' hex by hex"). See `tileAmplifierLines`.
  for (const line of tileAmplifierLines(state, playerId, found)) lines.push(line);
  // The rises of a tier-26 government on the seated cards' hex lines (batch G1).
  for (const line of cardTypeRaiseTileLines(state, playerId, found)) lines.push(line);
  return lines;
}

/**
 * **The amplifier's helping on every hex an Order already dresses** — one more
 * line of the same shape, on the same condition, so the tile chain folds it with
 * everything else and has no idea an engine spoke.
 *
 * This is the clause that makes the additive form worth writing: *"your Orders
 * that give food give an additional food"* against a card paying +1🌾 on every
 * resource hex is +1🌾 on every resource hex again, hex by hex, and no
 * multiplication anywhere could have said that.
 *
 * Two cuts, both deliberate and both stated on `CardYieldAmplifierEffect`:
 *
 *   · **an amplifier naming a `scope` reaches no ground at all.** A scope is a
 *     question about a town and this pass has none in hand — a granary's water
 *     line cannot be resolved here for exactly the same reason;
 *   · **the scoped tile lines are not amplified either** (`scopedCardTileLines`).
 *     They already name which town they landed in, and a second scope question on
 *     one fold would be two answers to one question. The one exception is an
 *     `allCards` amplifier (The Age of Improvement). It has no scope of its own,
 *     and `scopedCardTileLines` calls this with `scoped` set, so a scoped line
 *     on an improved hex is doubled in the town it landed in.
 *
 * The percentage variant is taken off the line's own printed figure and floored
 * per voice, exactly as it is in the ledger folds.
 *
 * **A share keeps the dressed line's multipliers** (Magisterial batch MG10, The
 * Divine Proportion; the triage's reading 26). A line paid once for each
 * answering neighbour (The Siting Masters, Mining Districts) or each peak
 * beside the hex is raised by a share of what it pays on that hex, so the
 * helping is counted the same way and keeps the same cap (`hexMultipliers`).
 * A flat helping (`amount`, The Privy Council) is still paid once for each
 * line on each hex. A row that carries both is pushed as two lines with one
 * label, which the hex fold merges into one entry.
 */
/**
 * Whether a tile amplifier raises a hex line that this card put on the ground.
 *
 * An Order's line always qualifies. A work multiplier (The Divine Proportion)
 * also raises a great person's legacy on the work. An `allCards` amplifier (The
 * Age of Improvement) also raises Doctrines, wonders and every legacy, because
 * the user ruled that "cards" includes them. A government, a belief, a
 * technology and a plain building are still out: the user named only these.
 */
function tileAmplifierReaches(effect: YieldAmplifier, card: CardId): boolean {
  if (isOrderId(card)) return true;
  if (effect.on?.test === 'greatWork' && isGreatPersonId(card)) return true;
  if (effect.reads !== 'allCards' || readsBeliefsAgain(card)) return false;
  return isDoctrineId(card) || isGreatPersonId(card) || (isBuildingId(card) && isWonder(card));
}

function tileAmplifierLines(
  state: GameState,
  playerId: number,
  found: readonly {
    source: string;
    card: CardId;
    effect: CardPaysEffect & { on: TileCondition };
  }[],
  scoped = false,
): CardTileLine[] {
  const out: CardTileLine[] = [];
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'cardYieldAmplifier')) {
    if (effect.scope !== undefined) continue;
    // The other readers (follower beliefs, buildings, the capital, purchases)
    // reach town lines only. `allCards` reaches hexes only.
    if (effect.reads !== undefined && effect.reads !== 'allCards') continue;
    // A scoped hex line is raised only by an amplifier that reaches every
    // card. The Age of Improvement must double the Hanging Gardens' farms and
    // a scoped Order's mines too. The older amplifiers keep their old reach.
    if (scoped && effect.reads !== 'allCards') continue;
    for (const dressed of found) {
      if (dressed.card === card) continue;
      if (!tileAmplifierReaches(effect, dressed.card)) continue;
      // **Only where the amplifier's own tile test holds too** (The Age of
      // Improvement's improved hexes, Expansionist batch E3): the helping lands
      // on the hexes both tests admit.
      const on: TileCondition =
        effect.on === undefined ? dressed.effect.on : { test: 'all', of: [dressed.effect.on, effect.on] };
      const line: CardTileLine = {
        source: label(source, tileConditionWords(on)),
        // **The amplifier's own card, not the card it read.** The helping is
        // the engine's doing — it is what the engine is for — and a Ledger that
        // credited it to the dressed Order would be crediting the same slice
        // twice over on the day the two sit in different classes.
        card,
        on,
        food: 0,
        production: 0,
        gold: 0,
        science: 0,
        culture: 0,
        faith: 0,
      };
      // The flat helping, once for each line on each hex, and the share, which
      // is counted as the dressed line is counted (see the docblock). Both are
      // copies of the one literal, so both carry its card.
      const flat: CardTileLine = { ...line };
      const share = hexMultipliers({ ...line }, dressed.effect);
      let touched = false;
      for (const voice of VOICES) {
        if (effect.yield !== 'all' && effect.yield !== voice) continue;
        const paid = dressed.effect[voice] ?? 0;
        if (paid <= 0) continue;
        touched = true;
        flat[voice] += effect.amount ?? 0;
        share[voice] += (paid * (effect.percent ?? 0)) / 100;
      }
      if (!touched) continue;
      for (const helping of [flat, share]) {
        if (VOICES.some((voice) => helping[voice] !== 0)) out.push(helping);
      }
    }
  }
  return out;
}

/**
 * The hex `pays` lines this empire's cards put on **one town's** ground — the
 * lines whose `scope` names which cities they land in.
 *
 * `timedCityTileLines`' sibling, and it joins `cityContext` for the same reason:
 * "the ground of the city that holds the Hanging Gardens" is a fact about one
 * town, and only a caller holding that town can resolve it. Petra's desert and
 * the Gardens' irrigated farms are both written `hasBuilding` on the wonder's
 * own row, so the answer follows the stones when a town changes hands.
 *
 * The rows counted by the town (`countedHexRows`) land here for the same reason.
 * `hypothetical` is what a build preview would add to this town. Only the count
 * reads it, because a public work not yet built can raise The Hydraulic Empire's
 * line, and a scope's answer stays the town's own as it stands.
 */
export function scopedCardTileLines(
  state: GameState,
  city: City,
  hypothetical: readonly BuildingId[] = [],
): CardTileLine[] {
  const rows = pickKind(liveEffects(state, city.ownerId), 'pays');
  const found = [
    ...hexRows(rows)
      .filter(
        ({ effect }) =>
          effect.scope !== undefined && cityScopeAdmits(state, city, effect.scope),
      )
      // Labelled with where it landed, exactly as a scoped town `pays` line is.
      .map((entry) => ({ ...entry, source: label(entry.source, scopeNote(entry.effect.scope)) })),
    ...countedHexRows(state, city.ownerId, city, rows, hypothetical),
    ...buildingBonusHexRows(state, city, rows),
  ];
  // The rises of a tier-26 government (batch G1). A counted row reaches them as
  // the flat row this town pays, so the rise is taken of what the town counts.
  const targeted = targetedYieldRises<CardTileLine>(state, city.ownerId, scaleTileYieldLine);
  const lines = tileLinesFrom(found, targeted.record);
  return [
    ...lines,
    ...tileAmplifierLines(state, city.ownerId, found, true),
    ...cardTypeRaiseTileLines(state, city.ownerId, found),
    ...targeted.rises,
  ];
}

/** The hexes The Laurion Leases dresses: improved, and carrying a luxury. */
const IMPROVED_LUXURY: TileCondition = {
  test: 'all',
  of: [{ test: 'improved' }, { test: 'resourceKind', kind: 'luxury' }],
};

/**
 * **The bonuses an improved luxury hex takes from the town's cards**, under
 * the `luxuryHexesTakeBuildingBonuses` rule (The Laurion Leases, the Commerce
 * Doctrines of 2026-12-16). Each is a hex row of the bonus's own bag, on the
 * improved luxury hexes of this town, so it lands at step 2 as one more card
 * line and the breakdown names it.
 *
 * A bonus is one of two kinds of `pays` row on a town:
 *
 *   · a flat helping for each gold building or each Market the town holds
 *     (`count` `buildingsOfCategory` with `category: 'gold'`, or
 *     `buildingsOfKind` naming the Market, `within: 'city'`, one building to a
 *     helping, no percentage): Commercial Education, The Livery Halls, The
 *     Cloth Towns. The row's own scope still asks about the town, so The
 *     Cloth Towns pays only in a town of ten or more citizens;
 *   · a flat bag on a town whose only scope is "holds a Market": the reward of
 *     The Hanse Towns. That scope is what makes it a bonus to the Market, so
 *     the hex does not ask it.
 *
 * A card that counts gold buildings for some other purpose (a percentage, a
 * helping for every two, a renown line, an empire line) gives no bonus to
 * one building and is left out. The line is the Doctrine's, labelled with
 * the card whose bonus it copies.
 */
function buildingBonusHexRows(
  state: GameState,
  city: City,
  rows: readonly { source: string; card: CardId; effect: CardPaysEffect }[],
): { source: string; card: CardId; effect: CardPaysEffect & { on: TileCondition } }[] {
  let holder: { source: string; card: CardId } | undefined;
  for (const { source, card, effect } of effectsOfKind(state, city.ownerId, 'rule')) {
    if (effect.rule !== 'luxuryHexesTakeBuildingBonuses') continue;
    holder = { source, card };
    break;
  }
  if (holder === undefined) return [];
  const out: { source: string; card: CardId; effect: CardPaysEffect & { on: TileCondition } }[] = [];
  for (const { card, effect } of rows) {
    const bag = buildingBonusBag(state, city, effect);
    if (bag === null) continue;
    out.push({
      source: `${holder.source} · ${anyCardDef(card).name}`,
      card: holder.card,
      effect: { kind: 'pays', where: 'hex', on: IMPROVED_LUXURY, ...bag },
    });
  }
  return out;
}

/**
 * The bag one card row gives each gold building or Market of this town, or
 * `null` when the row is not such a bonus or its conditions shut the town.
 * See `buildingBonusHexRows`.
 */
function buildingBonusBag(state: GameState, city: City, effect: CardPaysEffect): CardYieldBag | null {
  if (effect.where !== 'city' || effect.payTo !== undefined) return null;
  const basis = basisOf(effect);
  if (basis === 'count') {
    const perBuilding =
      (effect.count === 'buildingsOfCategory' && effect.category === 'gold') ||
      (effect.count === 'buildingsOfKind' && effect.building === 'market');
    if (!perBuilding || effect.within !== 'city' || effect.stage !== undefined) return null;
    if (effect.per !== undefined && effect.per > 1) return null;
    const to = effect.to;
    const amount = effect.amount ?? 0;
    if (to === undefined || amount === 0 || !VOICES.includes(to as CityYieldKey)) return null;
    if (effect.scope !== undefined && !cityScopeAdmits(state, city, effect.scope)) return null;
    return { [to]: amount };
  }
  if (basis !== 'flat') return null;
  const scope = effect.scope;
  if (scope === undefined || scope.test !== 'hasBuilding' || scope.building !== 'market') return null;
  if (scope.standingTurns !== undefined) return null;
  const bag: CardYieldBag = {};
  let any = false;
  for (const voice of VOICES) {
    const figure = effect[voice];
    if (figure === undefined || figure === 0) continue;
    bag[voice] = figure;
    any = true;
  }
  return any ? bag : null;
}

function scaleTileYieldLine(line: CardTileLine, amplifier: YieldAmplifier): CardTileLine | undefined {
  const extra = scaledYields(line, amplifier);
  for (const key of ['percent', 'basePercent', 'wholePercent'] as const) {
    if (line[key] !== undefined) extra[key] = yieldAmplifierShare(line[key], amplifier);
  }
  const convert = line.convert;
  if (convert !== undefined) {
    const raised = amplifier.yield === 'all' || amplifier.yield === convert.to;
    if (raised) extra.convert = { ...convert, percent: yieldAmplifierShare(convert.percent, amplifier) };
    else delete extra.convert;
  }
  return VOICES.some((voice) => extra[voice] !== 0) || extra.percent || extra.basePercent || extra.wholePercent || extra.convert
    ? extra
    : undefined;
}

/**
 * **The hex rows counted by the town working the hex** (batch DT13, the pair
 * hex/count: The Hydraulic Empire's public works, The Builder Kings' wonders).
 *
 * Each becomes a flat row for this one town: `countOf`'s helpings multiply the
 * bag, as a road's length multiplies a road's. So the rest of the hex chain
 * reads an ordinary line, and two towns of one empire pay the same hex row
 * differently. Nought helpings make no line. The label says the count, as a
 * counted town line's does.
 */
function countedHexRows(
  state: GameState,
  playerId: number,
  city: City | undefined,
  rows: readonly { source: string; card: CardId; effect: CardPaysEffect }[],
  hypothetical: readonly BuildingId[],
): { source: string; card: CardId; effect: CardPaysEffect & { on: TileCondition } }[] {
  const counted = !city || hypothetical.length === 0 ? city : { ...city, buildings: [...city.buildings, ...hypothetical] };
  const out: { source: string; card: CardId; effect: CardPaysEffect & { on: TileCondition } }[] = [];
  for (const { source, card, effect } of rows) {
    if (effect.where !== 'hex' || effect.on === undefined || basisOf(effect) !== 'count') continue;
    const needsCity = effect.within !== 'empire' || effect.scope !== undefined;
    if (needsCity !== (city !== undefined)) continue;
    if (city && !cityScopeAdmits(state, city, effect.scope)) continue;
    const times = helpings(countOf(state, playerId, card, effect, counted), effect.per, effect.max);
    if (times === 0) continue;
    const paid: CardPaysEffect & { on: TileCondition } = { ...effect, on: effect.on };
    for (const voice of VOICES) {
      const each = effect[voice];
      if (each !== undefined) paid[voice] = each * times;
    }
    out.push({ source: label(label(source, scopeNote(effect.scope)), `×${times}`), card, effect: paid });
  }
  return out;
}

/**
 * Whether this seat holds a live hex `pays` row that the town working the hex
 * counts (`countedHexRows`). That is the one way a card makes a town's ground
 * read the buildings a preview adds. `candidateReachesGround` (`yields/hex.ts`)
 * asks it, and treats a yes as "the candidate may change the ground".
 *
 * Asked once for each building the bot weighs in each town, so the answer is
 * kept against the live list it was read from (`COUNTS_TOWN_GROUND`).
 */
export function cardCountsTownGround(state: GameState, playerId: number): boolean {
  const live = liveEffects(state, playerId);
  const held = COUNTS_TOWN_GROUND.get(live);
  if (held !== undefined) return held;
  let found = false;
  for (const { effect } of pickKind(live, 'pays')) {
    if (effect.where === 'hex' && effect.on !== undefined && basisOf(effect) === 'count') {
      found = true;
      break;
    }
  }
  COUNTS_TOWN_GROUND.set(live, found);
  return found;
}

/**
 * `cardCountsTownGround`'s answers, keyed on the live list itself. `liveEffects`
 * builds a new list whenever the law changes and never writes to one it has
 * handed out, so an answer lives exactly as long as the list it was read from.
 * That is `TILE_LINE_PLANS`' bargain (`yields/hex.ts`).
 */
const COUNTS_TOWN_GROUND = new WeakMap<readonly LiveCardEffect[], boolean>();

/**
 * The hex `pays` lines **this city's own rites** put on its ground — the fifth
 * producer of a `TileLine` (Entry XXVIII).
 *
 * A city's, not an empire's, and that is what makes Rite of Plenty say what it
 * says: "*that city's* worked resource tiles gain +1 gold". `cityContext`
 * (`cities.ts`) appends these beside the granary's, which is the one other
 * producer scoped to a single town — same seam, same argument, and the tile
 * chain still cannot tell any of the five apart.
 */
export function timedCityTileLines(state: GameState, city: City): CardTileLine[] {
  return tileLinesFrom(hexRows(pickKind(timedLive(state, city.ownerId, city), 'pays')));
}

/**
 * The hex `pays` lines the **faith this town follows** puts on its ground — the
 * sixth producer of a `TileLine` (the 2026-08-28 ruling).
 *
 * Harvest Blessing's whole home: *+1 food on every farm worked by a city that
 * follows*. It is a fact about **one town**, exactly as a rite's is, so it joins
 * `cityContext` beside `timedCityTileLines` rather than `yieldContextFor` — a
 * pass with only a player in hand does not know which of his towns keep which
 * faith, and one that does would still be answering for the wrong ones.
 *
 * A scope is asked here rather than assumed, because a follower row may narrow
 * further than "follows" (a farm in a *freshwater* following town); `follows`
 * itself is true by construction on a city these effects reached at all.
 */
export function followerCardTileLines(state: GameState, city: City): CardTileLine[] {
  return tileLinesFrom(
    hexRows(pickKind(followerBeliefEffects(state, city), 'pays'))
      .filter(({ effect }) => cityScopeAdmits(state, city, effect.scope))
      .map((entry) => ({ ...entry, source: label(entry.source, scopeNote(entry.effect.scope)) })),
  );
}

/**
 * The hex `pays` lines a town's **consecration** puts on its own ground — the
 * seventh producer of a `TileLine` (Entry LV's table, the Old Ways' chapel).
 *
 * `timedCityTileLines`' and `followerCardTileLines`' third sibling, and it joins
 * `cityContext` beside them for their reason exactly: a consecration is a fact
 * about **one cathedral in one town** (`City.consecration`, presence is the
 * state), so only a caller holding that town can resolve it, and an empire-wide
 * pass would pay every city for one chapel.
 *
 * It exists because the Green Cathedral is the first consecration whose gift is
 * on the *ground* rather than in the ledger: every row before it pays through
 * town `pays` and `productionBonus`, which `liveCityEffects` already reaches, so
 * a hex `pays` written on a consecration would have been read by nobody at all.
 * A dead clause is exactly what this file's register test exists to refuse.
 */
export function consecrationCardTileLines(state: GameState, city: City): CardTileLine[] {
  return tileLinesFrom(
    hexRows(pickKind(consecrationEffects(state, city), 'pays'))
      .filter(({ effect }) => cityScopeAdmits(state, city, effect.scope))
      .map((entry) => ({ ...entry, source: label(entry.source, scopeNote(entry.effect.scope)) })),
  );
}

/**
 * The rows of a `pays` list that speak about **the ground** — `where: 'hex'`.
 *
 * One filter, said once, because the seven producers of a `TileLine` all ask it
 * (batch E5: before the merge the question was a `kind` and `pickKind` answered
 * it). A row that names no condition reaches no hex at all and is dropped here
 * rather than defaulting to "every one" — the honest reading of a card that
 * never said which ground, and the same silence a `tally` with no occasion keeps.
 *
 * A row counted by its town is left out (batch DT13). Its figure needs the town
 * in hand, and `countedHexRows` is its one reader, so no producer pays it as if
 * its one helping were the whole line.
 */
function hexRows<T extends { effect: CardPaysEffect }>(
  found: readonly T[],
): (T & { effect: CardPaysEffect & { on: TileCondition } })[] {
  return found.filter(
    (entry): entry is T & { effect: CardPaysEffect & { on: TileCondition } } =>
      entry.effect.where === 'hex' && entry.effect.on !== undefined && basisOf(entry.effect) !== 'count',
  );
}

/**
 * **The multipliers a hex `pays` row puts on its line**: once for each peak
 * beside the hex (`perAdjacentMountain`), or once for each neighbour that
 * passes a test (`perNeighbour`, with its cap and divisor). Carried, never
 * resolved: the hex fold counts them (`explainTileYield`, `yields/hex.ts`).
 *
 * One helper, read by the two places that build a card's hex line: the row's
 * own line (`tileLinesFrom`) and an amplifier's share of it
 * (`tileAmplifierLines`, Magisterial batch MG10). So a share of a line paid
 * per neighbour is paid per neighbour too. Returns the line it was given.
 */
function hexMultipliers(line: CardTileLine, effect: CardPaysEffect): CardTileLine {
  if (effect.ownYieldOnly) line.ownYieldOnly = true;
  // Carried, never resolved — see `TileLine.perAdjacentMountain`. Written only
  // when the row says so, so every line the game has ever held serialises and
  // compares exactly as it did before Pachacuti sat down.
  if (effect.perAdjacentMountain === true) line.perAdjacentMountain = true;
  // The ring's own multiplier, carried the same way and written only when the
  // row says so, so every line the game has ever held still serialises and
  // compares exactly as it did.
  if (effect.perStandingTurns !== undefined) line.perStandingTurns = effect.perStandingTurns;
  if (effect.perNeighbour !== undefined) {
    line.perNeighbour = effect.perNeighbour;
    if (effect.max !== undefined) line.perNeighbourMax = effect.max;
    // The divisor, written only above one — `per: 1` is what every row
    // written before this field meant, and a line carrying it would compare
    // differently for saying the same thing.
    if (effect.per !== undefined && effect.per > 1) line.perNeighbourPer = effect.per;
  }
  return line;
}

/** One list of hex `pays` effects turned into lines. The only such conversion. */
function tileLinesFrom(
  found: readonly {
    source: string;
    card?: CardId;
    effect: CardPaysEffect & { on: TileCondition };
  }[],
  record?: (effect: CardPaysEffect, line: CardTileLine) => CardTileLine,
): CardTileLine[] {
  const list: CardTileLine[] = [];
  for (const { source, card, effect } of found) {
    const line: CardTileLine = {
      source,
      card,
      on: effect.on,
      food: (effect.food ?? 0),
      production: (effect.production ?? 0),
      gold: (effect.gold ?? 0),
      science: (effect.science ?? 0),
      culture: (effect.culture ?? 0),
      faith: (effect.faith ?? 0),
    };
    if (basisOf(effect) === 'share') {
      // The row's percentage is of the voice in `from`, not of the works.
      if (effect.from !== undefined && paysAVoice(effect) && effect.percent) {
        line.convert = { from: effect.from, to: effect.to as CityYieldKey, percent: effect.percent };
      }
    } else if (effect.percent !== undefined && effect.percent !== 0) {
      line.percent = effect.percent;
    }
    if (effect.basePercent !== undefined && effect.basePercent !== 0) {
      line.basePercent = effect.basePercent;
    }
    // Dominion batch D8: a share of the whole hex, written only when the row
    // says so, as the other two shares are.
    if (effect.wholePercent !== undefined && effect.wholePercent !== 0) {
      line.wholePercent = effect.wholePercent;
      if (effect.appliedLast === true) line.appliedLast = true;
    }
    hexMultipliers(line, effect);
    if (
      VOICES.some((key) => line[key] !== 0) ||
      line.percent !== undefined ||
      line.basePercent !== undefined ||
      line.wholePercent !== undefined ||
      line.convert !== undefined
    ) {
      list.push(record === undefined ? line : record(effect, line));
    }
  }
  return list;
}

// --- percentages ------------------------------------------------------------

/** One percentage a card puts on a yield, and which of the two stages it joins. */
export interface CardPercentLine {
  card: CardId;
  source: string;
  yield: CityYieldKey;
  percent: number;
  stage: ModifierStage;
}

/** One percentage a card takes of the empire's own income. See `cardEmpireIncomeShares`. */
interface CardIncomeShare {
  card: CardId;
  source: string;
  yield: CityYieldKey;
  percent: number;
}

/**
 * The percentages this empire's law takes of **its own income**, as against a town's:
 * the `percentYields` rows marked `empireIncome` (batch DT19c, The Contented City).
 * `explainEmpireIncomeShares` (`yields/empire.ts`) turns each into a labelled line.
 * The row's town half is read by `explainCardPercentYields`, as any row's is. It joins
 * no stage, because the empire's stage is the meters' (`stageEmpireFold`).
 */
export function cardEmpireIncomeShares(state: GameState, playerId: number): CardIncomeShare[] {
  const shares: CardIncomeShare[] = [];
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'percentYields')) {
    if (effect.empireIncome !== true || effect.percent === 0) continue;
    // The empire's income has no voice it makes most of: a town does.
    if (effect.yield === 'largest') continue;
    const keys = effect.yield === 'all' ? VOICES : [effect.yield];
    for (const key of keys) shares.push({ card, source, yield: key, percent: effect.percent });
  }
  return shares;
}

/**
 * Every percentage this empire's cards put on **this city's** yields — the
 * `percentYields` shapes a scope admits, plus every `pays` count that pays in
 * percentage points.
 *
 * These join the meters' and the luxuries' in `cityYieldPercents` (`cities.ts`),
 * which sums them **per stage** and applies the two sums once (Entry XVII).
 * Additive inside a stage, never multiplied afterwards: a card that is the
 * fourth source of a percentage on gold is a fourth line in one of two sums.
 *
 * `yield: 'all'` expands here rather than in the data, so The Hermit Crown is
 * one row and reads as six labelled lines — which is what a player folding the
 * panel's arithmetic in their head needs to see.
 */
export function explainCardPercentYields(state: GameState, city: City): CardPercentLine[] {
  const owner = city.ownerId;
  const list: CardPercentLine[] = [];
  const targeted = targetedYieldRises<CardPercentLine>(state, owner, scaleYieldPercent);

  for (const { source, card, effect } of cityEffectsOfKind(state, city, 'percentYields')) {
    if (!cityScopeAdmits(state, city, effect.scope)) continue;
    const percent = effect.percent;
    if (percent === 0) continue;
    const stage: ModifierStage = effect.stage ?? 'city';
    const note = scopeNote(effect.scope);
    // The Staple Towns: the voice the town makes most of, read with no
    // `'largest'` row in the list (`stapleVoice`). While that reading runs, such
    // rows are left out, which is what ends the recursion.
    let keys: readonly CityYieldKey[];
    if (effect.yield === 'largest') {
      if (stapleDepth > 0) continue;
      const voice = stapleVoice(state, city);
      if (voice === null) continue;
      keys = [voice];
    } else {
      keys = effect.yield === 'all' ? VOICES : [effect.yield];
    }
    for (const key of keys) {
      list.push(targeted.record(effect, { card, source: label(source, note), yield: key, percent, stage }));
    }
  }

  for (const { source, card, effect } of cityEffectsOfKind(state, city, 'pays')) {
    // `stage` is the discriminant between a count's two payout forms — present
    // iff the helping pays a percentage (`CardPaysEffect`).
    if (effect.basis !== 'count' || effect.stage === undefined || effect.to === undefined) continue;
    // The scope, asked here for the flat count's reason exactly — the field is on
    // the shape and a percentage arm that ignored it would pay every town for a
    // clause written about one kind of them.
    if (!cityScopeAdmits(state, city, effect.scope, owner)) continue;
    if (effect.where === 'capital' && !cardCapitalIds(state, owner).includes(city.id)) continue;
    const times = helpings(countOf(state, owner, card, effect, city), effect.per, effect.max);
    if (times === 0) continue;
    const percent = (effect.percent ?? 0) * times;
    if (percent === 0) continue;
    list.push(targeted.record(effect, {
      card,
      source: label(source, `×${times}`),
      yield: effect.to as CityYieldKey,
      percent,
      stage: effect.stage,
    }));
  }

  // **The rises of a tier-26 government** (batch G1): one more line beside each
  // percentage a seated card of the type puts on this town, in the same voice
  // and at the same stage, so the stage still sums its lines once.
  const raises = cardTypeRaises(state, owner);
  if (raises.size > 0) {
    const walked = list.length;
    for (let at = 0; at < walked; at++) {
      const line = list[at]!;
      const raise = raises.get(line.card);
      if (raise === undefined) continue;
      const extra = cardTypeRaise(line.percent, raise.percent);
      if (extra === 0) continue;
      list.push({ card: raise.card, source: raiseLabel(raise, line.card), yield: line.yield, percent: extra, stage: line.stage });
    }
  }

  list.push(...targeted.rises);
  return list;
}

/**
 * **How deep the staple reading is** (The Staple Towns). Above zero while
 * `stapleVoice` reads a town, and `explainCardPercentYields` then leaves out
 * every `'largest'` row. A counter rather than a flag, as `conditionDepth` is.
 */
let stapleDepth = 0;

/**
 * **The voice this town makes most of**, for a `percentYields` row whose
 * `yield` is `'largest'` (The Staple Towns), or `null` when it makes nothing.
 *
 * Read before the row's own percentage, as the card says: the town's flats
 * (`explainCity`) with every other percentage applied, both stages, and no
 * build in view, so production carries no bonus toward one item. On a tie
 * the first voice in `VOICES` order wins, so the answer is the same each time.
 */
export function stapleVoice(state: GameState, city: City): CityYieldKey | null {
  stapleDepth += 1;
  try {
    const reading = explainCity(state, city);
    let best: CityYieldKey | null = null;
    let most = 0;
    for (const voice of VOICES) {
      const made = applyStages(reading.flats[voice], foldStageSums(reading.percents, voice));
      if (made > most) {
        most = made;
        best = voice;
      }
    }
    return best;
  } finally {
    stapleDepth -= 1;
  }
}

/**
 * The card that moves a voice at step 14, and its label: the food surplus into
 * production (`surplusMoverFor`), or the production into culture
 * (`productionMoverFor`, Devotion batch DV4).
 */
export interface SurplusMover {
  card: CardId;
  source: string;
}

/**
 * **Which card moves this town's food surplus into production** while it
 * builds `toward` (Dominion batch D7, The Laws of Lord Shang), or `null`.
 *
 * The first row of the empire's law, in the order the law is read, whose
 * category and filter admit the row being built and whose scope admits the
 * town. A row with no category admits anything the town builds, and no row
 * at all. Only the empire's law is read (`effectsOfKind`), not a town's own
 * buildings or rites: this is asked on every fold of every town, and no
 * building or rite carries the shape.
 */
export function surplusMoverFor(
  state: GameState,
  city: City,
  toward?: QueueItem | null,
): SurplusMover | null {
  for (const { source, card, effect } of effectsOfKind(state, city.ownerId, 'surplusToProduction')) {
    if (!surplusRowReaches(state, city, effect, toward)) continue;
    return { card, source: label(source, scopeNote(effect.scope)) };
  }
  return null;
}

/**
 * **Which card also pays this town production for its food surplus**, and the
 * share (The Free Imperial Cities, `foodSurplusAlsoBuilds`), or `null`. The first
 * row whose scope admits the town. Read by `explainSurplusBuilt`
 * (`yields/town.ts`) on every fold of every town, so only the empire's law is
 * asked, as `surplusMoverFor` asks it.
 */
export function surplusBuilderFor(state: GameState, city: City): (SurplusMover & { percent: number }) | null {
  for (const { source, card, effect } of effectsOfKind(state, city.ownerId, 'rule')) {
    if (effect.rule !== 'foodSurplusAlsoBuilds' || effect.percent === undefined) continue;
    if (!cityScopeAdmits(state, city, effect.scope)) continue;
    return { card, source, percent: effect.percent };
  }
  return null;
}

/**
 * **The share of its production this town also puts toward the second row of its
 * queue**, in percent (The Bâtiments du Roi, `capitalBuildsSecond`), and nought
 * for a town that is not a capital or an empire without the rule.
 */
export function secondRowShare(state: GameState, city: City): number {
  for (const { effect } of effectsOfKind(state, city.ownerId, 'rule')) {
    if (effect.rule !== 'capitalBuildsSecond') continue;
    return cardCapitalIds(state, city.ownerId).includes(city.id) ? (effect.percent ?? 0) : 0;
  }
  return 0;
}

/**
 * Does one `surplusToProduction` row reach this town while it builds `toward`?
 * Its category and filter are asked of the row being built, and its scope of
 * the town. The one test, shared by `surplusMoverFor` and the bot's price.
 */
export function surplusRowReaches(
  state: GameState,
  city: City,
  effect: CardSurplusToProductionEffect,
  toward?: QueueItem | null,
): boolean {
  if (effect.category !== undefined) {
    if (!toward || queueCategory(toward) !== effect.category) return false;
    if (effect.class !== undefined) {
      if (toward.kind !== 'unit' || !isUnitTypeId(toward.id)) return false;
      if (!unitMatches(toward.id, effect.class)) return false;
    }
  }
  return cityScopeAdmits(state, city, effect.scope);
}

/**
 * **Which row moves this town's production into culture** (Devotion batch
 * DV4, the Rite of the Sabbath; the triage's reading 20), and its label, or
 * `null`. The second line of step 14 of `docs/yields.md`
 * (`explainProductionMoved`, `yields/town.ts`) asks it.
 *
 * The first row whose scope admits the town wins, and the rows are read in
 * two parts: the empire's law, then the rites the town keeps. A rite carries
 * the shape, so the empire's law alone would miss it. The town's buildings,
 * follower beliefs and consecration are not read, because no row of theirs
 * carries the shape and this is asked on every fold of every town
 * (`surplusMoverFor` makes the same cut for the same reason). A town with no
 * rite pays only for the empire's walk, which is remembered.
 */
export function productionMoverFor(state: GameState, city: City): SurplusMover | null {
  const law = effectsOfKind(state, city.ownerId, 'productionToCulture');
  const rites =
    city.timed === undefined || city.timed.length === 0
      ? []
      : pickKind(timedLive(state, city.ownerId, city), 'productionToCulture');
  for (const rows of [law, rites]) {
    for (const { source, card, effect } of rows) {
      if (!cityScopeAdmits(state, city, effect.scope)) continue;
      return { card, source: label(source, scopeNote(effect.scope)) };
    }
  }
  return null;
}

/** One percentage a card puts behind a category of build. */
export interface CardProductionLine {
  card: CardId;
  source: string;
  percent: number;
  /**
   * The stage the percentage joins (Entry XVII): the city stage, as every
   * building's does, unless the row says `stage: 'empire'` (Dominion batch D7,
   * The Marian Reforms' half speed).
   */
  stage: ModifierStage;
}

// Production and card appraisal share the same building filters.
export function buildingProductionBonusMatches(
  state: GameState,
  city: City,
  effect: Extract<CardEffect, { kind: 'productionBonus' }>,
  building: BuildingId | undefined,
  project?: ProjectId,
): boolean {
  if (effect.category === 'project') return effect.project !== undefined && effect.project === project;
  if (effect.building !== undefined && effect.building !== building) return false;
  if (building === undefined) {
    return effect.buildingCategory === undefined &&
      effect.empireBuilding === undefined && effect.publicWork !== true &&
      effect.buildingFilter === undefined && effect.supplies === undefined;
  }
  if (effect.supplies !== undefined && !buildingSupplies(state, city, building, effect.supplies)) return false;
  if (effect.buildingCategory !== undefined && !isBuildingOfCategory(building, effect.buildingCategory)) {
    return false;
  }
  if (effect.empireBuilding !== undefined && isEmpireBuilding(building) !== effect.empireBuilding) {
    return false;
  }
  if (effect.publicWork === true && !isPublicWork(building)) return false;
  if (effect.buildingFilter === 'earlierAges' || effect.buildingFilter === 'newestAge') {
    return buildingMatchesAge(building, ownerAgeOf(state, city.ownerId), effect.buildingFilter);
  }
  if (effect.buildingFilter === 'defensive') return isFortification(building);
  if (effect.buildingFilter === 'charterUnlocked') return charterOpensBuilding(state, city.ownerId, building);
  if (effect.buildingFilter === 'capitalHas') {
    const capital = capitalCityOf(state, city.ownerId);
    return capital !== undefined && capital.id !== city.id && townHoldsBuilding(state, capital, building);
  }
  return true;
}

/**
 * **Does this production bonus reach this row, raised in this town?** Every test a
 * bonus can carry, asked once for the town's own production and once by the bot,
 * which prices a bonus on the rows it plans to build (`buildPlan.ts`).
 */
export function productionBonusReaches(
  state: GameState,
  city: City,
  effect: Extract<CardEffect, { kind: 'productionBonus' }>,
  category: ProductionCategory | 'project',
  unitType?: UnitTypeId,
  building?: BuildingId,
  project?: ProjectId,
): boolean {
  if (effect.category !== category) return false;
  if (!buildingProductionBonusMatches(state, city, effect, building, project)) return false;
  // The Academy of Gondishapur (batch DT3): not the rows that grant a bead.
  // See `CardProductionBonusEffect.skipsBeadRows`.
  if (effect.skipsBeadRows === true && building !== undefined && grantsABead(building)) return false;
  // The Great Designs (Scientific batch S3): only while no empire this one
  // has met knows the technology that names the row in its unlocks. A row no
  // technology opens never matches (the triage's reading 46).
  if (effect.aheadOfMet === true) {
    const gate =
      building !== undefined
        ? BUILDING_UNLOCK_TECH.get(building)
        : unitType !== undefined
          ? UNIT_UNLOCK_TECH.get(unitType)
          : undefined;
    if (gate === undefined || !aheadOfMet(state, city.ownerId, gate)) return false;
  }
  // *Where* the hammers land, where `modelClass` is *what* they land on. The
  // town is already in hand — a production modifier is asked of one city's
  // queue — so the scope is the ordinary one and needs no second reading.
  if (!cityScopeAdmits(state, city, effect.scope)) return false;
  if (effect.modelClass !== undefined) {
    if (unitType === undefined) return false;
    if (unitDef(unitType).modelClass !== effect.modelClass) return false;
  }
  // The ordinary filter, beside the silhouette shorthand and never instead of
  // it — a row carrying both must satisfy both. "Ships" is three model classes
  // and one filter, which is the whole reason the field exists. The owner's
  // age travels with it for The Armoury Patterns' "newest age you know"
  // (Scientific batch S9).
  if (effect.class !== undefined) {
    if (unitType === undefined) return false;
    const age = effect.class.newestAge === true ? ownerAgeOf(state, city.ownerId) : undefined;
    if (!unitMatches(unitType, effect.class, age)) return false;
  }
  return true;
}

/**
 * The hammers this empire's cards put behind `category` — and behind *this
 * unit*, when the row narrows to one silhouette.
 *
 * The card half of `productionModifiers` (`cities.ts`), which folds these
 * together with the buildings' and the luxuries' into one `{ source, percent }`
 * list. There is no Conscription case anywhere in the simulation.
 */
export function cardProduction(
  state: GameState,
  city: City,
  category: ProductionCategory | 'project',
  unitType?: UnitTypeId,
  building?: BuildingId,
  project?: ProjectId,
): CardProductionLine[] {
  const list: CardProductionLine[] = [];
  const targeted = targetedYieldRises<CardProductionLine>(state, city.ownerId, scaleYieldPercent);
  for (const { source, card, effect } of cityEffectsOfKind(state, city, 'productionBonus')) {
    if (!productionBonusReaches(state, city, effect, category, unitType, building, project)) continue;
    const percent = effect.percent;
    if (percent === 0) continue;
    // **A share per helping**, where the row counts (The Great Consecration's
    // congregation). One labelled line whose figure is the product, never a
    // second multiplication after Entry XVII's — which is what this function
    // returning a *list* has always guaranteed. `countOf` is the one counting
    // question, and `helpings` the one divisor and ceiling, so a counted bonus
    // and a counted coin round the same way.
    if (effect.count !== undefined) {
      const times = helpings(
        countOf(state, city.ownerId, card, {
          kind: 'pays',
          where: 'empire',
          basis: 'count',
          to: 'authority',
          amount: 0,
          count: effect.count,
          // The towns a `citiesAdmitted` count counts (Expansionist batch E2).
          // Every other count ignores it.
          admits: effect.admits,
          // The hexes a `tilesInBorders` count counts (batch DT6, The Gobelins).
          tile: effect.tile,
          ...(effect.countCategory === undefined ? {} : { category: effect.countCategory, within: 'city' }),
        }, city),
        effect.per,
        effect.max,
      );
      if (times === 0) continue;
      list.push(targeted.record(effect, {
        card,
        source: label(source, `×${times}`),
        percent: percent * times,
        stage: effect.stage ?? 'city',
      }));
      continue;
    }
    list.push(targeted.record(effect, { card, source, percent, stage: effect.stage ?? 'city' }));
  }
  // **The rises of a tier-26 government** (batch G1): one more line beside each
  // bonus a seated card of the type puts behind this build, at the same stage.
  const raises = cardTypeRaises(state, city.ownerId);
  if (raises.size > 0) {
    const walked = list.length;
    for (let at = 0; at < walked; at++) {
      const line = list[at]!;
      const raise = raises.get(line.card);
      if (raise === undefined) continue;
      const extra = cardTypeRaise(line.percent, raise.percent);
      if (extra === 0) continue;
      list.push({ card: raise.card, source: raiseLabel(raise, line.card), percent: extra, stage: line.stage });
    }
  }
  list.push(...targeted.rises);
  return list;
}

/** One card's flat rebate on this empire's payroll. See `cardUpkeepRebateLines`. */
export interface CardUpkeepLine {
  card: CardId;
  source: string;
  /** Gold this card takes off the army's bill this turn. Always positive. */
  gold: number;
}

/**
 * What this empire's cards take off its payroll **piece by piece** — The
 * Quartermasters' shilling a soldier, The Wintering Grounds' whole bill for an
 * army in the field.
 *
 * `cardRulePercent(…, 'unitUpkeep')`'s sibling and never its replacement: that
 * one is a share of the total and this one is a figure per soldier, which is the
 * only way to say "a knight costs one less" without saying something different
 * about a warrior. One line per card, so two rebates read as two reasons —
 * `explainUnitUpkeepRebate` (`upkeep.ts`) folds both lists into the ledger's
 * give-back lines and clamps the pair to the payroll.
 *
 * `costOf` is handed in rather than imported, and that is the whole reason this
 * function lives here at all: `upkeep.ts` reads *this* module, so the arrow
 * points one way and a `unitUpkeepOf` import here would close a cycle. What this
 * side owns is the card reading — which pieces a filter reaches, and whether the
 * hex one is standing on is home — and what the caller owns is the price.
 */
export function cardUpkeepRebateLines(
  state: GameState,
  playerId: number,
  costOf: (unit: Unit) => number,
): CardUpkeepLine[] {
  const list: CardUpkeepLine[] = [];
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'upkeepRebate')) {
    if (effect.buildingAgeAtMost !== undefined) continue;
    // `free` is not a figure and is deliberately not scaled: a deeper Wintering
    // Grounds cannot make an army more free than free. A flat rebate scales like
    // every other number in the vocabulary.
    const off = effect.free === true ? null : (effect.amount ?? 0);
    if (off !== null && off <= 0) continue;
    let gold = 0;
    for (const unit of state.units) {
      const helpings = rebateReaches(state, playerId, effect, unit);
      if (helpings === 0) continue;
      const cost = costOf(unit);
      if (cost <= 0) continue;
      gold += off === null ? cost : Math.min(off * helpings, cost);
    }
    if (gold <= 0) continue;
    list.push({ card, source, gold });
  }
  return list;
}

/** The bot uses the same age filter to price a waiver before seating it. */
export function buildingUpkeepRebateMatches(building: BuildingId, maxAge: TechAge): boolean {
  const age = buildingTechAge(building);
  return age !== undefined && age <= maxAge;
}

export function buildingUpkeepWaived(state: GameState, playerId: number, building: BuildingId): boolean {
  return effectsOfKind(state, playerId, 'upkeepRebate').some(({ effect }) =>
    effect.buildingAgeAtMost !== undefined && buildingUpkeepRebateMatches(building, effect.buildingAgeAtMost),
  );
}

/** Each building's first applicable waiver gets credit, up to the price of that building. */
export function cardBuildingUpkeepRebateLines(
  state: GameState,
  playerId: number,
  bills: readonly { building: BuildingId; gold: number }[],
): CardUpkeepLine[] {
  if (bills.length === 0) return [];
  const rows = effectsOfKind(state, playerId, 'upkeepRebate');
  if (!rows.some(({ effect }) => effect.buildingAgeAtMost !== undefined)) return [];
  const covered = new Set<number>();
  const lines: CardUpkeepLine[] = [];
  for (const { card, source, effect } of rows) {
    const maxAge = effect.buildingAgeAtMost;
    if (maxAge === undefined) continue;
    let gold = 0;
    for (const [index, bill] of bills.entries()) {
      if (covered.has(index) || !buildingUpkeepRebateMatches(bill.building, maxAge)) continue;
      covered.add(index);
      gold += bill.gold;
    }
    if (gold > 0) lines.push({ card, source, gold });
  }
  return lines;
}

/**
 * **Whether one rebate row reaches one piece**, as the number of helpings it
 * takes off (nought: it does not reach it). Split out of
 * `cardUpkeepRebateLines` in Dominion batch D8 so the surcharge's waiver
 * (`freeByLaw`) asks the same question.
 */
function rebateReaches(
  state: GameState,
  playerId: number,
  effect: CardUpkeepRebateEffect,
  unit: Unit,
): number {
  if (effect.buildingAgeAtMost !== undefined) return 0;
  if (unit.ownerId !== playerId) return 0;
  if (!unitMatches(unit.type, effect.class)) return 0;
  // The Swiss Contracts: only a unit this empire bought.
  if (effect.bought === true && unit.bought !== true) return 0;
  // The Soldiers' Purse (Dominion batch D2): the coin comes off once for
  // each rank the piece holds, and a piece with no rank is skipped.
  const helpings = effect.perRank === true ? ranksHeld(unit) : 1;
  if (helpings === 0) return 0;
  // Centurions (batch DT1): only the pieces holding the rank.
  if (effect.rank !== undefined && !holdsRank(unit, effect.rank)) return 0;
  if (effect.where === 'ownTerritory') {
    if (tileOwnerPlayerId(state, unit.col, unit.row) !== playerId) return 0;
  }
  if (effect.where === 'foreignTerritory') {
    // `cardUnitStat`'s reading exactly: a hex nobody owns is outside your
    // borders, which is what makes a campaign the thing the card pays for.
    if (tileOwnerPlayerId(state, unit.col, unit.row) === playerId) return 0;
  }
  if (effect.where === 'garrison') {
    // **In the town, not on the town's ground.** The Fubing's whole bargain
    // is that the soldier-farmers fed themselves inside the walls, so this
    // asks the same `cityAt` lookup the `inCity` combat condition asks — one
    // reading of "standing in one of your cities", so a card that pays a
    // garrison and a card that fights in one cannot disagree about which
    // hexes those are. A town somebody else owns is not your garrison.
    // The Akritai: the hexes beside the town are the garrison's too.
    const town = cardBehaviorRule(state, playerId, 'garrisonFromBeside')
      ? townBesideUnit(state, unit)
      : cityAt(state, unit.col, unit.row);
    if (!town || town.ownerId !== playerId) return 0;
  }
  return helpings;
}

/**
 * **Can this piece's upkeep tell where it stands?** `stepIsSeen` (`movement.ts`) asks
 * this when a step crosses the owner's border (`'border'`) or passes a town's gate
 * (`'gate'`), because `rebateReaches` and `cardUpkeepSurchargeLines` read a position
 * for a row with a `where`.
 *
 * The owner's half is remembered on the economy clock, because a law that changes
 * announces. A waiver hung on the piece itself goes through `rebateReaches` as well,
 * so a piece that carries one answers yes.
 */
export function upkeepAsksWhere(state: GameState, unit: Unit, ask: 'border' | 'gate'): boolean {
  if (unit.timed?.some((entry) => entry.effect.kind === 'upkeepRebate') === true) return true;
  const law = slateMemo(state, 'economy', 'upkeepWhere', String(unit.ownerId), () => {
    const wheres: (string | undefined)[] = [
      ...effectsOfKind(state, unit.ownerId, 'upkeepRebate').map(({ effect }) => effect.where),

    ];
    return {
      border: wheres.includes('ownTerritory') || wheres.includes('foreignTerritory'),
      gate: wheres.includes('garrison'),
    };
  });
  return law[ask];
}

/**
 * **The card whose waiver this unit carries**, or `null` (Commerce batch T6,
 * Mercenary Contracts). A waiver is a live `upkeepRebate` with `free` hung on
 * the unit itself (`Unit.timed`, written at its birth by
 * `cardBirthTimedEffects`), which still reaches the unit as a rebate row
 * would (`rebateReaches`). The first live entry wins, so two waivers on one
 * unit still waive its upkeep once.
 *
 * It asks the unit's current owner, so a captured unit keeps its waiver for
 * its new owner until the entry ends, as it keeps a blessing.
 */
function upkeepWaiverOf(state: GameState, unit: Unit): CardId | null {
  const timed = unit.timed;
  if (timed === undefined) return null;
  for (const entry of timed) {
    if (!timedEffectIsLive(state, entry, unit.ownerId)) continue;
    const effect = entry.effect;
    if (effect.kind !== 'upkeepRebate' || effect.free !== true) continue;
    if (rebateReaches(state, unit.ownerId, effect, unit) === 0) continue;
    return entry.card;
  }
  return null;
}

/**
 * Is this unit's upkeep waived by an effect hung on it? See `upkeepWaiverOf`.
 * `explainUnitUpkeepRebate` and `explainUnitUpkeepSurcharge` (`upkeep.ts`)
 * ask it so that no other rebate or surcharge is taken off a waived unit.
 */
export function upkeepWaived(state: GameState, unit: Unit): boolean {
  return upkeepWaiverOf(state, unit) !== null;
}

/**
 * What the waivers hung on this empire's units take off its payroll, one line
 * for each card that hung them (Commerce batch T6, Mercenary Contracts: a
 * military unit you buy costs no upkeep for twenty turns).
 *
 * A give-back line, as The Standing Army's is, and for the reason
 * `explainUnitUpkeepRebate` gives: the ledger shows what the army costs and
 * then what is forgiven, and the creditors keep choosing by what each unit
 * costs. Each waived unit gives back its whole price (`costOf`, handed in for
 * `cardUpkeepRebateLines`' reason). Units are walked in `state.units` order
 * and the lines come out in the order their cards first appear, so a replay
 * prints the same ledger.
 */
export function cardUpkeepWaiverLines(
  state: GameState,
  playerId: number,
  costOf: (unit: Unit) => number,
): CardUpkeepLine[] {
  // The cards in the order they first appear, and the sum for each beside it.
  // Summed in a plain array rather than on a line's `gold`, so the slate
  // register (`slateRegister.test.ts`) does not read it as a bank.
  const cards: CardId[] = [];
  const sums: number[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const card = upkeepWaiverOf(state, unit);
    if (card === null) continue;
    const cost = costOf(unit);
    if (cost <= 0) continue;
    const at = cards.indexOf(card);
    if (at >= 0) sums[at] = (sums[at] ?? 0) + cost;
    else {
      cards.push(card);
      sums.push(cost);
    }
  }
  return cards.map((card, i) => ({ card, source: timedSourceWords(card), gold: sums[i] ?? 0 }));
}

/** One percentage a card puts on a named rule. */
export interface CardRuleLine {
  card: CardId;
  source: string;
  percent: number;
}

/**
 * The percentages this empire's cards put on one named rule.
 *
 * `resourceRulePercent`'s twin, over a union three members wider — a luxury
 * cannot make land cheaper or borders faster, and a card can. Six rules, six
 * consumers, one shape.
 */
export function cardRulePercent(
  state: GameState,
  playerId: number,
  rule: CardRule,
  city?: City,
  tile?: Tile,
): CardRuleLine[] {
  const list: CardRuleLine[] = [];
  // A **city** may be handed in, and then its own live rites join the empire's
  // law: Consecration of the Bounds is a `rulePercent` on `borderCulture` that
  // hangs on one town for twenty turns, and the borders channel must fold it
  // exactly as it folds a Doctrine's (Entry XXVIII). Every other caller passes
  // no city and reads what it always read.
  const live = city ? liveCityEffects(state, city) : liveEffects(state, playerId);
  for (const { source, card, effect } of pickKind(live, 'rulePercent')) {
    if (effect.rule !== rule) continue;
    // **A rate may be narrowed to a town** (Common Table: a following city keeps
    // a quarter of its basket). A scope is a question about a *city*, so a
    // caller with none in hand cannot answer it and the line does not apply —
    // the same reading `cardTileLines` takes of a scoped hex line, and the
    // reason `growthCarryover` now hands its town in.
    if (effect.scope !== undefined) {
      if (!city || !cityScopeAdmits(state, city, effect.scope)) continue;
    }
    // **And a rate may be narrowed to a hex** (batch DT6, The Laurion Leases), on
    // the same bargain: a caller with no hex in hand cannot answer it. The ground
    // facts are the empire's own, so the sight gate on `hasResource` holds and an
    // unseen seam costs the full price (reading 18).
    if (effect.tile !== undefined) {
      if (!tile) continue;
      const here = tile;
      const ring = (): readonly Tile[] => neighborTiles(state.map, tileHex(here));
      const ground = groundFactsFor(state, playerId);
      if (!tileConditionHolds(here, effect.tile, undefined, ring, state.turn, ground)) continue;
    }
    const percent = effect.percent;
    if (percent === 0) continue;
    list.push({ card, source: label(source, scopeNote(effect.scope)), percent });
  }
  return list;
}

/**
 * **The percentages this empire's law puts on the cost of one unit type**
 * (Dominion batch D8, The Servian Reforms' cheaper military units): the
 * `unitCost` rule's rows whose `class` admits the type. A row with no class
 * reaches every unit. Read by `explainUnitCost` (`cities.ts`) as one line.
 */
export function cardUnitCostLines(
  state: GameState,
  playerId: number,
  type: UnitTypeId,
): CardRuleLine[] {
  const list: CardRuleLine[] = [];
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'rulePercent')) {
    if (effect.rule !== 'unitCost' || effect.percent === 0) continue;
    if (!unitMatches(type, effect.class)) continue;
    list.push({ card, source, percent: effect.percent });
  }
  return list;
}

/**
 * **What the damage a defender takes is multiplied by**, from the cards of its
 * own empire (the `damageTaken` rule: The Truce of God, The Volley Fire). `1`
 * when no card speaks, which is the usual answer.
 *
 * A row with a `scope` is about towns and a row with a `class` is about units,
 * so neither kind answers for the other. The rows that reach one target add up
 * before the one multiplication, and the answer is never below nought.
 *
 * `sources` collects the rows that spoke, for a surface that names the cards.
 */
export function cardDamageTakenFactor(
  state: GameState,
  ownerId: number,
  target: { city: City } | { unit: UnitTypeId },
  sources?: CardRuleLine[],
): number {
  let percent = 0;
  for (const { source, card, effect } of effectsOfKind(state, ownerId, 'rulePercent')) {
    if (effect.rule !== 'damageTaken' || effect.percent === 0) continue;
    if ('city' in target) {
      if (effect.class !== undefined) continue;
      if (effect.scope !== undefined && !cityScopeAdmits(state, target.city, effect.scope)) continue;
    } else {
      if (effect.scope !== undefined) continue;
      if (effect.class !== undefined && !unitMatches(target.unit, effect.class)) continue;
    }
    percent += effect.percent;
    sources?.push({ card, source, percent: effect.percent });
  }
  return percent === 0 ? 1 : Math.max(0, 1 + percent / 100);
}

/**
 * **Does a `techPrice` row reach this technology?** (batch DT8, The Court of Rudolf
 * II.) A charter technology is never reached, because the build plan's S8 leaves
 * it to the charter rules. Each narrowing the row names must pass, and a row that
 * names none reaches every ordinary technology.
 *
 * The price and the bots' reading of the price both ask this, so they cannot
 * disagree about which technologies a row touches.
 */
export function techPriceRowReaches(
  effect: Extract<CardEffect, { kind: 'rulePercent' }>,
  tech: TechId,
  ownerAge?: number,
): boolean {
  if (effect.earlierAge) return ownerAge !== undefined && techDef(tech).age < ownerAge;
  if (isCharterTech(tech)) return false;
  if (effect.techAge !== undefined && techDef(tech).age !== effect.techAge) return false;
  if (effect.techChain !== undefined && !techChainOf(effect.techChain).includes(tech)) return false;
  if (effect.notChain !== undefined && techChainOf(effect.notChain).includes(tech)) return false;
  return true;
}

/**
 * **The percentages this empire's law puts on one ordinary technology** (batch DT8,
 * The Court of Rudolf II): the `techPrice` rows that reach it. `explainTechCost` is
 * the one caller, and these join its other card lines.
 */
export function cardTechPriceLines(
  state: GameState,
  playerId: number,
  tech: TechId,
): CardRuleLine[] {
  const list: CardRuleLine[] = [];
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'rulePercent')) {
    if (effect.rule !== 'techPrice' || effect.percent === 0) continue;
    if (!techPriceRowReaches(effect, tech, effect.earlierAge ? ownerAgeOf(state, playerId) : undefined)) continue;
    list.push({ card, source, percent: effect.percent });
  }
  return list;
}

/**
 * **The percentages this empire's law puts on gold poured into one building, in one
 * town** (batch DT8, The Opera del Duomo): the `goldContribution` rows whose
 * `building` names it. `cardRulePercent` has no building to ask about, so this is
 * the rule's own reader. `contributionRate` (`purchase.ts`) is the one caller.
 */
export function cardGoldContributionLines(
  state: GameState,
  city: City,
  building: BuildingId,
): CardRuleLine[] {
  const list: CardRuleLine[] = [];
  for (const { source, card, effect } of effectsOfKind(state, city.ownerId, 'rulePercent')) {
    if (effect.rule !== 'goldContribution' || effect.percent === 0) continue;
    if (effect.building !== undefined && effect.building !== building) continue;
    if (effect.scope !== undefined && !cityScopeAdmits(state, city, effect.scope)) continue;
    list.push({ card, source, percent: effect.percent });
  }
  return list;
}

/**
 * **How much faster a barbarian camp raises its units** (Dominion batch D7, The
 * Hunting Grounds): the largest `campMuster` percentage among the empires with
 * a town within the row's `range` of the camp, or nought when no such row
 * reaches it. A row with no `range` reaches every camp.
 *
 * Two holders near one camp do not add: the camp musters at the faster of
 * their two speeds (the triage's reading 64). Asked once a turn for each camp
 * by `musterCamps`, in `realPlayers` order, which decides nothing because the
 * answer is a maximum.
 */
export function campMusterPercent(state: GameState, camp: { col: number; row: number }): number {
  const site = getTileAt(state.map, camp.col, camp.row);
  if (!site) return 0;
  let best: number | undefined;
  for (const player of realPlayers(state)) {
    for (const { effect } of effectsOfKind(state, player.id, 'rulePercent')) {
      if (effect.rule !== 'campMuster' || effect.percent === 0) continue;
      if (best !== undefined && effect.percent <= best) continue;
      if (effect.range !== undefined && !townWithin(state, player.id, site, effect.range)) continue;
      best = effect.percent;
    }
  }
  return best ?? 0;
}

/** Does this empire hold a town within `reach` hexes of the hex? */
function townWithin(state: GameState, playerId: number, at: Tile, reach: number): boolean {
  const eye = tileHex(at);
  for (const city of citiesOf(state, playerId)) {
    const seat = getTileAt(state.map, city.col, city.row);
    if (seat && wrappedDistance(state.map, eye, tileHex(seat)) <= reach) return true;
  }
  return false;
}

/**
 * Does this empire's law put a **scoped** percentage on this rule — a rate that
 * lands in some of its towns and not in others?
 *
 * The one question a realm-wide reader has to ask before it decides whether to
 * hoist (`explainHappiness`'s demand factor, batch GP2). A scoped rate is a
 * different number in each town, so a caller that folded it once would print one
 * figure for a realm the law treats as two; a caller that walked the towns
 * unconditionally would pay for a shape almost no game holds. This is how it
 * finds out which it is, in one pass over a list it already has in hand.
 *
 * Asked of the **empire's** law alone, never of a town's rites: a rite hangs on
 * one city and is therefore scoped by construction, and a reader that has decided
 * to walk asks `cardRulePercent` with the town anyway. Nothing says
 * `happinessDemand` on a rite today.
 */
export function cardRuleIsScoped(state: GameState, playerId: number, rule: CardRule): boolean {
  for (const { effect } of effectsOfKind(state, playerId, 'rulePercent')) {
    if (effect.rule !== rule) continue;
    if (effect.scope !== undefined && effect.percent !== 0) return true;
  }
  return false;
}

/** The fold of any list of rule percentages: summed, applied once. */
export function foldCardRulePercent(list: readonly CardRuleLine[]): number {
  let percent = 0;
  for (const line of list) percent += line.percent;
  return percent;
}

// --- the meters -------------------------------------------------------------

/** One line a card adds to a meter's ledger. */
export interface CardMeterLine {
  card: CardId;
  source: string;
  amount: number;
}

/**
 * The happiness this empire's cards supply, in walk order.
 *
 * A `per: 'city'` line is multiplied by the cities its scope admits — "cities of
 * 6+ gain +2 each" is one line saying how many qualified, because three lines
 * saying "Ur +2" would bury the ledger. A city-scoped `pays` count is summed
 * across the empire's towns for the same reason.
 *
 * **This function must never read a meter.** It is called *by* `explainHappiness`,
 * and a card line that asked how happy the empire was would be the recursion the
 * module docblock cuts one level up.
 *
 * **The empire's law is swept here; a town's own cards are swept beside it.**
 * This reader is empire-scoped by construction — it sweeps the realm's towns
 * itself rather than being handed one — so it walks `liveEffects` for the law
 * and then `cityLocalEffects` town by town for what only reaches one place: a
 * rite hanging on a city, and (since 2026-08-28) the **follower beliefs of the
 * faith that city follows**, which is how Feast Days pays a happiness a rival's
 * religion put in your town. The two walks are complementary by construction
 * (see `cityLocalEffects`), so nothing is counted twice.
 */
export function cardHappiness(state: GameState, playerId: number): CardMeterLine[] {
  const list: CardMeterLine[] = [];
  const targeted = targetedYieldRises<CardMeterLine>(state, playerId, scaleMeterAmount);

  for (const { source, card, effect } of effectsOfKind(state, playerId, 'happiness')) {
    const each = effect.amount;
    if (each === 0) continue;
    // **A line that stands on a building is not the town's** — it is folded onto
    // the row it names by `buildingHappiness` (`buildingEffects.ts`), off the
    // list `cardBuildingHappiness` below hands over. Skipped here and counted
    // there, exactly once. See `CardHappinessEffect.building`.
    if (effect.building !== undefined) continue;
    if (effect.per !== 'city') {
      if (effect.scope !== undefined) continue;
      list.push({ card, source, amount: each });
      continue;
    }
    let towns = 0;
    for (const city of state.cities) {
      if (city.ownerId !== playerId) continue;
      if (cityScopeAdmits(state, city, effect.scope)) towns += 1;
    }
    if (towns === 0) continue;
    list.push(targeted.record(effect, { card, source: label(source, `${towns} cities`), amount: each * towns }));
  }

  for (const { source, card, effect } of effectsOfKind(state, playerId, 'pays')) {
    if (effect.basis !== 'count' || effect.to !== 'happiness') continue;
    const each = effect.amount ?? 0;
    if (each === 0) continue;
    let times = 0;
    // A count that is city-scoped is summed over the empire's towns; an
    // empire-scale one is asked once. `countOf` answers 0 for a city count with
    // no city, so the branch is about *which question*, not about a guard.
    if (isCityScopedCount(effect)) {
      for (const city of state.cities) {
        if (city.ownerId !== playerId) continue;
        // **And the scope is asked** (D2b): a town-by-town count carries a
        // `scope` like every other line in the vocabulary, and this walk read
        // past it — so a row that said "per kind of wild ground worked, in
        // cities with a Monument" was quietly paid by every town in the realm.
        // The scope names *which towns are counted*, exactly as it does on the
        // `per: 'city'` arm above and on the writ's own.
        if (!cityScopeAdmits(state, city, effect.scope)) continue;
        times += helpings(countOf(state, playerId, card, effect, city), effect.per, effect.max);
      }
    } else {
      times = helpings(countOf(state, playerId, card, effect), effect.per, effect.max);
    }
    if (times === 0) continue;
    list.push(targeted.record(effect, { card, source: label(source, `×${times}`), amount: each * times }));
  }

  list.push(...cityLocalHappiness(state, playerId));
  // **The rises of a tier-26 government** (batch R1): each raised card's line
  // gains a line of its own, so the meter is still the fold of its list.
  list.push(...cardTypeRaiseMeterLines(state, playerId, list));
  list.push(...targeted.rises);
  return list;
}

/**
 * The happiness that reaches this empire **one town at a time** — a rite hanging
 * on a city, and the follower beliefs of the faith each of its cities follows.
 *
 * Summed per card so the ledger keeps its shape: three towns that all follow the
 * Grain Cult contribute one line labelled with the count, exactly as the
 * empire-scoped `per: 'city'` arm above does, because three lines saying
 * "Ur +1" would bury it.
 *
 * A `per: 'city'` clause and a bare one mean the same thing here and are read
 * the same way: the source *is* one town, so "in each such city" and "in this
 * city" are one sentence. The scope is still asked, because a follower belief
 * that names fresh water names it about the town it landed in.
 */
function cityLocalHappiness(state: GameState, playerId: number): CardMeterLine[] {
  const list: CardMeterLine[] = [];
  // Grouped by the label the line will carry, which already contains the card's
  // name and its source word — so two towns following two different religions
  // that happen to hold the same belief stay two lines, which is the honest
  // reading of "whose faith is paying". **An array, walked, never a `Map`**:
  // this list is an outcome, and nothing in this game iterates a keyed
  // collection for one.
  const totals: { card: CardId; source: string; amount: number; towns: number }[] = [];
  const add = (card: CardId, source: string, amount: number): void => {
    const held = totals.find((entry) => entry.source === source);
    if (held) {
      held.amount += amount;
      held.towns += 1;
      return;
    }
    totals.push({ card, source, amount, towns: 1 });
  };

  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    const local = cityLocalEffects(state, city);
    for (const { source, card, effect } of pickKind(local, 'happiness')) {
      const each = effect.amount;
      if (each === 0) continue;
      // The empire walk's clause, said again here because the two walks are
      // complementary and a follower belief takes this road: Feast Days' temple
      // half is the building's line, not the town's.
      if (effect.building !== undefined) continue;
      if (!cityScopeAdmits(state, city, effect.scope)) continue;
      add(card, source, each);
    }
    for (const { source, card, effect } of pickKind(local, 'pays')) {
      if (effect.basis !== 'count' || effect.to !== 'happiness') continue;
      const each = effect.amount ?? 0;
      if (each === 0) continue;
      const times = helpings(countOf(state, playerId, card, effect, city), effect.per, effect.max);
      if (times === 0) continue;
      add(card, source, each * times);
    }
  }

  for (const entry of totals) {
    if (entry.amount === 0) continue;
    list.push({
      card: entry.card,
      source: entry.towns === 1 ? entry.source : label(entry.source, `${entry.towns} cities`),
      amount: entry.amount,
    });
  }
  return list;
}

/**
 * One happiness a card hangs on a **building standing in a named town**.
 *
 * `CardBuildingPercentLine`'s shape one meter over: a resolved fact, not an
 * effect — the scope has already been asked of the town, so the module that
 * folds it (`buildingEffects.ts`, a leaf with no evaluator behind it) needs no
 * opinion about what a `CityScope` is.
 */
export interface CardBuildingHappinessLine {
  card: CardId;
  source: string;
  /** The town it stands in. `City.id`, so the fold can find the walls. */
  cityId: number;
  building: BuildingId;
  amount: number;
}

/**
 * Every happiness this empire's cards put **on a building** rather than on a
 * town — Feast Days' *"Temples supply +1 happiness"*, and nothing else today.
 *
 * `cardHappiness`' complement, and the two are exhaustive by construction: that
 * one skips every `happiness` line carrying a `building` and this one takes
 * exactly those, so a line is counted once and the ledger's total is unchanged
 * by where it is attributed. Both walks are made — the empire's law
 * (`effectsOfKind`) and each town's own cards (`cityLocalEffects`, which is how
 * a follower belief reaches a city a rival converted) — for that function's
 * reason exactly.
 *
 * A **list**, per town and per card, never a total: the fold on the far side
 * prints "Uruk · Temple" as one line of the happiness ledger, and a number here
 * would have handed it a figure with no walls behind it. `state.cities` order,
 * which is founding order and the order every other sweep uses.
 */
export function cardBuildingHappiness(
  state: GameState,
  playerId: number,
): CardBuildingHappinessLine[] {
  const list: CardBuildingHappinessLine[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    const seen: { source: string; card: CardId; effect: CardHappinessEffect }[] = [];
    for (const entry of effectsOfKind(state, playerId, 'happiness')) seen.push(entry);
    for (const entry of pickKind(cityLocalEffects(state, city), 'happiness')) seen.push(entry);
    for (const { source, card, effect } of seen) {
      const building = effect.building;
      if (building === undefined || effect.amount === 0) continue;
      if (!cityScopeAdmits(state, city, effect.scope)) continue;
      list.push({ card, source, cityId: city.id, building, amount: effect.amount });
    }
  }
  // **The rises of a tier-26 government** (batch R1): a raised card's line on
  // a building gains a line of its own on the same building.
  list.push(
    ...cardTypeRaiseOn(
      state,
      playerId,
      list,
      (line) => line.amount,
      (line, raise, extra) => ({ ...line, card: raise.card, source: raiseLabel(raise, line.card), amount: extra }),
    ),
  );
  return list;
}

/**
 * The authority capacity this empire's cards supply.
 *
 * Capacity, never a discount on what a city costs — `resourceAuthority`'s rule,
 * and the reason a card that wants cities *cheaper* says so with a `meterRule`
 * instead. The two halves of the meter go on meaning what they meant.
 */
export function cardAuthority(state: GameState, playerId: number): CardMeterLine[] {
  const list: CardMeterLine[] = [];
  const targeted = targetedYieldRises<CardMeterLine>(state, playerId, scaleMeterAmount);

  for (const { source, card, effect } of effectsOfKind(state, playerId, 'authority')) {
    const each = effect.amount;
    if (each === 0) continue;
    // **The towns the row admits**, which is every one of them where the row
    // names no scope — the reading every line written before the field had. The
    // scope narrows the *count* and never the meter: capacity is capacity, and a
    // card that wants a town cheaper to hold says so with a `meterRule`.
    const towns = effect.per === 'city' ? scopedCityCount(state, playerId, effect.scope) : 1;
    if (towns === 0) continue;
    // **The ceiling is on the writ, not on the towns** — The Great Chancery pays
    // two a town to a ceiling of twelve, which is six towns and not twelve. So
    // it is applied to the product, exactly as a player reads it off the card,
    // and the label still says how many towns were counted: a hover that capped
    // silently is the one thing this ledger exists to prevent. Signed
    // arithmetic, so a negative capacity is floored by its own ceiling rather
    // than clipped to nothing.
    const raw = each * towns;
    const amount =
      effect.per === 'city' && effect.max !== undefined
        ? raw < 0
          ? Math.max(raw, -effect.max)
          : Math.min(raw, effect.max)
        : raw;
    if (amount === 0) continue;
    list.push(targeted.record(effect, {
      card,
      source:
        effect.per === 'city'
          ? label(source, `${towns} ${scopeNote(effect.scope) ?? 'cities'}`)
          : source,
      amount,
    }));
  }

  for (const { source, card, effect } of effectsOfKind(state, playerId, 'pays')) {
    if (effect.basis !== 'count' || effect.to !== 'authority') continue;
    const each = effect.amount ?? 0;
    if (each === 0) continue;
    // **A town-by-town count is summed over the towns** (Dominion batch D4: The
    // Garrison Captains' garrisoned units, The Acropolis' buildings in the
    // capital). `cardHappiness`' reading, for its reason: `countOf` answers 0
    // for a town count with no town, so this row used to pay nothing. The scope
    // names which towns are counted.
    let times = 0;
    if (isCityScopedCount(effect)) {
      for (const city of state.cities) {
        if (city.ownerId !== playerId) continue;
        if (!cityScopeAdmits(state, city, effect.scope)) continue;
        times += helpings(countOf(state, playerId, card, effect, city), effect.per, effect.max);
      }
    } else {
      times = helpings(countOf(state, playerId, card, effect), effect.per, effect.max);
    }
    if (times === 0) continue;
    list.push(targeted.record(effect, { card, source: label(source, `×${times}`), amount: each * times }));
  }

  // **The rises of a tier-26 government** (batch R1), as on happiness.
  list.push(...cardTypeRaiseMeterLines(state, playerId, list));
  list.push(...targeted.rises);
  return list;
}

/** Fixed and proportional increases to the positive happiness bonus. */
export function cardTierBoost(state: GameState, playerId: number): {
  lines: (CardMeterLine & { proportional?: true })[];
  points: number;
  percent: number;
} {
  const lines: (CardMeterLine & { proportional?: true })[] = [];
  let points = 0;
  let percent = 0;
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'happinessTierBoost')) {
    const name = label(source, 'happiness');
    if (effect.points !== undefined && effect.points !== 0) {
      points += effect.points;
      lines.push({ card, source: name, amount: effect.points });
    }
    if (effect.percent !== undefined && effect.percent !== 0) {
      percent += effect.percent;
      lines.push({ card, source: name, amount: effect.percent, proportional: true });
    }
  }
  return { lines, points, percent };
}

/**
 * What a card says about one constant of the two meters, or `null` when no card
 * says anything.
 *
 * `value` replaces and `delta` shifts, and a rule that gets both takes the
 * replacement first and then every shift — which is the only reading under which
 * Hegemony ("captured cities cost 2") and a future "+1 to every city's cost"
 * compose into something a player can predict.
 */
export function cardMeterRule(
  state: GameState,
  playerId: number,
  rule: MeterRuleId,
  base: number,
): number {
  let value = base;
  let replaced = false;
  for (const { effect } of effectsOfKind(state, playerId, 'meterRule')) {
    if (effect.rule !== rule) continue;
    if (effect.value !== undefined && !replaced) {
      value = effect.value;
      replaced = true;
    }
  }
  for (const { effect } of effectsOfKind(state, playerId, 'meterRule')) {
    if (effect.rule !== rule || effect.delta === undefined) continue;
    value += effect.delta;
  }
  return value;
}

/**
 * **What this empire's law says about one town's writ price**: the `cityCost` rows
 * whose scope admits the town, read in one walk. Marcher Lords' border forts, The
 * Chartered Metropolis' surcharge, The Proconsuls' free conquests, The Universal
 * Monarchy's doubled foundings and The Highland Clans' discount all land here.
 * `explainAuthority` (`meters.ts`) asks it once for each town, and
 * `withCityCostRows` applies the answer to the ladder's price.
 *
 * It is not an arm of `cardMeterRule`. That function folds a constant of the
 * realm (what a harbour costs, how many citizens are free) and has no town to ask
 * a scope of. Keeping the two apart keeps the empire-wide fold free of a scope
 * read on rules that can never carry one.
 *
 * What the answer holds (`CityCostRows`):
 * - `value`: the price a row sets, or `null` when none does. If two rows set a
 *   price, the lower one applies, because it is the price each of them promises
 *   at least.
 * - `percent`: the percentages, summed.
 * - `discount`: the deltas that print no minimum (`CardMeterRuleEffect.noMinimum`,
 *   batch DT19c), summed.
 * - `delta`: the other deltas, summed. Two cards that reach one town stack.
 *
 * The floors are the caller's (`withCityCostRows`), because they are facts about
 * the meter the rows land on and not about the rows. `cardProspectCityCost` reads
 * the same rows for a town not yet founded through the same walk. Only the scope
 * test differs.
 */
export function cardCityCostRows(state: GameState, city: City): CityCostRows {
  return walkCityCostRows(state, city.ownerId, (scope) => cityScopeAdmits(state, city, scope));
}

/** One `citizenRelief` row that reaches a town. See `cardCitizenRelief`. */
export interface CitizenReliefRow {
  card: CardId;
  source: string;
  /** The share of the citizens' cost forgiven, in whole percent, at most 100. */
  percent: number;
  /** Only the citizens above this many are reached. Nought reaches them all. */
  above: number;
}

/**
 * **The `citizenRelief` rows of this town's owner whose scope admits the town**
 * (the Expansionist build of 2026-12-18: The Vici, Bread and Circuses), in the
 * law's order. `explainHappiness` (`meters.ts`) turns each into a gain line
 * against the town's citizen cost, as it does for the justices and a puppet.
 */
export function cardCitizenRelief(state: GameState, city: City): CitizenReliefRow[] {
  const rows: CitizenReliefRow[] = [];
  for (const { card, source, effect } of effectsOfKind(state, city.ownerId, 'meterRule')) {
    if (effect.rule !== 'citizenRelief') continue;
    const percent = Math.min(100, effect.percent ?? 0);
    if (percent <= 0) continue;
    if (!cityScopeAdmits(state, city, effect.scope)) continue;
    rows.push({ card, source, percent, above: Math.max(0, effect.above ?? 0) });
  }
  return rows;
}

/**
 * **What the `cityCost` rows say about a town not yet founded** (batch DT1), for
 * the founding preview. The same walk as `cardCityCostRows`, with a scope test
 * that a site can answer.
 *
 * A town not yet founded can answer only a few scopes (`prospectScopeAdmits`).
 * A row with any other scope stays out, so a preview may still quote a dearer or
 * a cheaper price than the town turns out to have. The alternative is to guess
 * at ground or buildings the town does not have.
 */
export function cardProspectCityCost(state: GameState, playerId: number, site: Tile): CityCostRows {
  // Under The Two Capitals (batch DT17) a town founded beside a lone capital is the
  // second capital, so `notCapital` skips it. With two towns or more it starts
  // smaller than, or tied with, an older one, and the older town keeps a tie.
  const held = citiesOf(state, playerId).length;
  const wouldBeCapital = held === 0 || (held === 1 && cardBehaviorRule(state, playerId, 'secondCapital'));
  return walkCityCostRows(state, playerId, (scope) => prospectScopeAdmits(state, scope, wouldBeCapital, site));
}

/**
 * The one walk of the `cityCost` rows, for `cardCityCostRows` and
 * `cardProspectCityCost`. `admits` is the scope test, the only thing the two
 * callers do differently. The rows are read in the law's order.
 */
function walkCityCostRows(
  state: GameState,
  playerId: number,
  admits: (scope: CityScope | undefined) => boolean,
): CityCostRows {
  const rows: CityCostRows = { value: null, percent: 0, discount: 0, delta: 0 };
  for (const { effect } of effectsOfKind(state, playerId, 'meterRule')) {
    if (effect.rule !== 'cityCost' || !admits(effect.scope)) continue;
    if (effect.value !== undefined) {
      rows.value = rows.value === null ? effect.value : Math.min(rows.value, effect.value);
    }
    if (effect.percent !== undefined) rows.percent += effect.percent;
    if (effect.delta !== undefined) {
      if (effect.noMinimum === true) rows.discount += effect.delta;
      else rows.delta += effect.delta;
    }
  }
  return rows;
}

/** What the `cityCost` rows that reach one town add up to. See `cardCityCostRows`. */
export interface CityCostRows {
  /** The price a row sets, the lowest if several do, or `null` if none does. */
  value: number | null;
  percent: number;
  /** The deltas that print no minimum. See `CardMeterRuleEffect.noMinimum`. */
  discount: number;
  delta: number;
}

/**
 * Can a town not yet founded answer this scope, and does it pass? A town being
 * founded is not captured, and its founding turn is this turn, which no stamp can
 * be later than. It counts as a capital only in the case `cardProspectCityCost` names.
 * The hex it would stand on answers the two questions about ground, as `onHills` and
 * `coastal` ask them of a town's own hex.
 */
function prospectScopeAdmits(
  state: GameState,
  scope: CityScope | undefined,
  wouldBeCapital: boolean,
  site: Tile,
): boolean {
  if (scope === undefined) return true;
  switch (scope.test) {
    case 'notCaptured':
    case 'foundedSince':
      return true;
    case 'notCapital':
      return !wouldBeCapital;
    case 'onHills':
      return site.hills;
    case 'coastal':
      return isCoastal(state.map, site);
    case 'all':
      return scope.of.every((inner) => prospectScopeAdmits(state, inner, wouldBeCapital, site));
    default:
      return false;
  }
}

/**
 * **The turn this seat took this Doctrine**, for a rule that says "from now on"
 * (batch DT1). An absolute turn: `settleDoctrineChoice` writes it once, and
 * nothing ticks it.
 *
 * - A seat that holds the Doctrine with no stamp holds it from the start of the
 *   game (nought). Only a test can get there, by pushing the id by hand.
 * - A seat that does not hold it answers this turn, the turn it would stamp if
 *   it took the Doctrine now. So a bot pricing an offer sees that the towns the
 *   seat already founded would not count. Nought here would price every one of
 *   them as doubled.
 */
export function doctrineTakenTurn(state: GameState, playerId: number, id: DoctrineId): number {
  const sc = statecraftOf(state, playerId);
  if (sc === undefined || !sc.doctrines.includes(id)) return state.turn;
  return sc.doctrineTurns?.[id] ?? 0;
}

/** Is a meter rule declared at all? The reading for a flag-shaped rule. */
export function cardMeterFlag(state: GameState, playerId: number, rule: MeterRuleId): boolean {
  for (const { effect } of effectsOfKind(state, playerId, 'meterRule')) {
    if (effect.rule === rule) return true;
  }
  return false;
}

// --- combat -----------------------------------------------------------------

/** Everything a strength line needs to know about the fight it is asked about. */
export interface CombatSituation {
  /** The unit whose owner's cards are being asked about. */
  unit: Unit;
  /** Which posture this side is in. */
  side: 'attack' | 'defend';
  /** The contested hex — where the defender stands. */
  tile: Tile;
  /** True when the other side is the wild. */
  vsBarbarians: boolean;
  /** True when the target is a city. */
  vsCity: boolean;
  /** The opposing unit or city's hit points and maximum. */
  targetHp: number;
  targetMaxHp: number;
  /**
   * The type of the piece on the **other** side, or absent when that side is a
   * city (a town has no silhouette to be "vs mounted" about).
   *
   * `unit`'s mirror, and the field `combatLine.vsClass` reads. It is genuinely
   * the *other* side whichever side is asking — `planCombat` fills it with the
   * defender's type for the attacker's situation and the attacker's type for the
   * defender's — so one filter answers "against horse" for a card held by either
   * empire.
   */
  vsType?: UnitTypeId;
  /**
   * The **base strength** of the piece on the other side, or absent when that
   * side is a city.
   *
   * `vsType`'s sibling and filled from the same place by the same rule — the
   * defender's for the attacker's situation and the attacker's for the
   * defender's — so `strongerTarget` answers "am I outmatched" for a card held
   * by either empire. It is `UnitDef.combatStrength` and never the fold: a strength
   * line that read the ledger it is about to join would be a line inside its own
   * sum.
   */
  vsStrength?: number;
  /**
   * **Whose** the other side is — the seat `vsWiderEmpire` compares realms with.
   *
   * `vsType`'s sibling one question wider, and filled by the same rule from the
   * same place: the defender's owner for the attacker's situation and the
   * attacker's for the defender's, so a card is read for whichever empire holds
   * it. Unlike `vsType` and `vsStrength` it is present against a **city** too —
   * a town has no silhouette and no strength of that kind, but it certainly has
   * an owner, and "the wider empire" is exactly the sentence a player storming a
   * big neighbour's capital is making.
   */
  vsOwnerId?: number;
  /**
   * **The entity id of the piece or town being attacked**, on the attacker's
   * side only (Dominion batch D8, Weight of Numbers). Units and towns take
   * their ids from one counter, so the id names one thing. The
   * `attacksOnTarget` count reads it.
   */
  targetId?: number;
}

/** Does a combat condition hold for this situation? One evaluator. */
function combatConditionHolds(
  state: GameState,
  situation: CombatSituation,
  when: CombatCondition,
): boolean {
  const test = when.test;
  switch (test) {
    case 'always':
      return true;
    case 'vsBarbarians':
      return situation.vsBarbarians;
    case 'unitOnOwnGround':
      return tileOwnerPlayerId(state, situation.unit.col, situation.unit.row) === situation.unit.ownerId;
    case 'ownTerritory':
      return tileOwnerPlayerId(state, situation.tile.col, situation.tile.row) === situation.unit.ownerId;
    case 'foreignTerritory':
      return tileOwnerPlayerId(state, situation.tile.col, situation.tile.row) !== situation.unit.ownerId;
    case 'onHills':
      return situation.tile.hills;
    case 'vsCity':
      return situation.vsCity;
    case 'targetBelowHalf':
      return situation.targetMaxHp > 0 && situation.targetHp * 2 < situation.targetMaxHp;
    case 'targetWounded':
      return (situation.side === 'defend' || !situation.vsCity) && situation.targetMaxHp > 0 && situation.targetHp < situation.targetMaxHp;
    case 'capitalTerritory': {
      // `ownTerritory` narrowed to the capital's own borders, asked by tile id
      // rather than by owner so that a second city standing beside the first
      // does not lend its ground to the Walls of Uruk. The true capital, because no
      // Order or Doctrine reads this condition (`cardCapitalIds`).
      const capital = capitalCityOf(state, situation.unit.ownerId);
      if (!capital) return false;
      return tileOwnerCityId(state, situation.tile.col, situation.tile.row) === capital.id;
    }
    case 'inCity': {
      // A town of this unit's own empire stands on the contested hex. Paired
      // with `side: 'defend'` on every row that wants it — see the condition.
      const here = cityAt(state, situation.tile.col, situation.tile.row);
      return here !== undefined && here.ownerId === situation.unit.ownerId;
    }
    case 'capturedTerritory': {
      const id = tileOwnerCityId(state, situation.tile.col, situation.tile.row);
      const town = id === null ? undefined : cityById(state, id);
      return town?.ownerId === situation.unit.ownerId && town.captured;
    }
    case 'bordersOfTownWith': {
      const id = tileOwnerCityId(state, situation.tile.col, situation.tile.row);
      const town = id === null ? undefined : cityById(state, id);
      return town?.ownerId === situation.unit.ownerId && townHoldsBuilding(state, town, when.building);
    }
    case 'capturedCity': {
      // `inCity` and one more question of the same town, asked of the same
      // field `CityScope`'s `captured` asks of it.
      const here = cityAt(state, situation.tile.col, situation.tile.row);
      return here !== undefined && here.ownerId === situation.unit.ownerId && here.captured;
    }
    case 'inCityWithPost': {
      // `inCity` with the owner test swapped for a post test — the card says
      // "including foreign cities", so who owns the town is exactly the thing
      // not asked. `cityHoldsPost` and not `cityPostPays`: see the condition.
      const here = cityAt(state, situation.tile.col, situation.tile.row);
      return here !== undefined && cityHoldsPost(state, here, situation.unit.ownerId);
    }
    case 'onFeature':
      return situation.tile.feature === when.feature;
    case 'freshwater':
      return tileHasFreshWater(state, situation.tile);
    case 'coastal':
      // This condition describes the hex where the fight takes place.
      return isCoastal(state.map, situation.tile);
    case 'fortified':
      // A fact about the piece this line is being asked for, whichever posture
      // it is in: a dug-in unit that sallies is still dug in until the reducer
      // breaks the fortification, and `breakFortify` is what decides that.
      return situation.unit.fortified !== undefined;
    case 'hasRank':
      // The Tagmata (Dominion batch D2): the piece's own experience.
      return holdsRank(situation.unit, when.rank);
    case 'withinOfCity': {
      // A distance rather than a border: Deborah judges within sight of her own
      // people, which reaches ground nobody has claimed and stops short of a
      // colony's third ring. Measured off the contested hex, as every other
      // radius in the game is.
      const eye = tileHex(situation.tile);
      const reach = Math.max(0, Math.floor(when.hexes));
      for (const city of state.cities) {
        if (city.ownerId !== situation.unit.ownerId) continue;
        if (when.scope !== undefined && !cityScopeAdmits(state, city, when.scope)) continue;
        const seat = getTileAt(state.map, city.col, city.row);
        if (!seat) continue;
        if (wrappedDistance(state.map, eye, tileHex(seat)) <= reach) return true;
      }
      return false;
    }
    case 'followingTerritory': {
      // The banner rather than the border. The hex's *owning* city, its derived
      // `cityReligion`, against the faiths this empire is paid by — the same
      // three readings `CityScope`'s `follows` takes with a viewer named, so a
      // conquered holy city moves this line with it. A hex nobody owns has no
      // congregation and never satisfies it.
      const cityId = tileOwnerCityId(state, situation.tile.col, situation.tile.row);
      // `null`, which is what the reading answers for unclaimed ground — and it
      // is the whole of the rule's reach: the Khopesh is worth its three points
      // on **every hex a following town owns**, third ring included, and on no
      // hex at all out in the wild. (It was written `undefined` here, which
      // fell through to a `find` that could never match and refused the same
      // hexes by accident; the sentence is the same and now it says so.)
      if (cityId === null) return false;
      // The rest is `followingTownAt`'s reading, which The Turning of Swords
      // asks too (Devotion batch DV8), so the two cannot disagree about which
      // ground follows.
      const town = followingTownAt(state, situation.unit.ownerId, situation.tile.col, situation.tile.row);
      if (town === null) return false;
      return !(when.foreign === true && town.ownerId === situation.unit.ownerId);
    }
    case 'strongerTarget':
      // Base against base — never the folded ledger, which would be a line
      // inside its own sum. A city has no such strength and never satisfies it,
      // which is `vsClass`' reading: nothing charges out of a town.
      return (
        situation.vsStrength !== undefined &&
        situation.vsStrength > unitDef(situation.unit.type).combatStrength
      );
    case 'vsWiderEmpire': {
      // `strongerTarget` one scale out: the two **realms** compared, not the two
      // pieces. Through `citiesOf`, the one town walk, so a town taken mid-war
      // moves the line the turn it changes hands. The wild holds none and
      // therefore never satisfies it — no clause needed.
      const them = situation.vsOwnerId;
      if (them === undefined || them === situation.unit.ownerId) return false;
      return cityCount(state, them) > cityCount(state, situation.unit.ownerId);
    }
    case 'vsOpusBuilder': {
      const them = situation.vsOwnerId;
      if (them === undefined || them === situation.unit.ownerId) return false;
      return opusCityOf(state, them) !== null;
    }
    case 'vsFewerTechs': {
      // The Edge of the Sword (Scientific batch S3): the two empires' counts of
      // technologies known, compared. The barbarian seat is not an empire and
      // never satisfies it (the triage's reading 7).
      const them = situation.vsOwnerId;
      if (them === undefined) return false;
      return knowsFewerTechs(state, situation.unit.ownerId, them);
    }
    case 'notFollowingTerritory': {
      // The Crusader Orders. `followingTerritory`'s reading, answered the other
      // way: ground some town owns, where that town does not keep one of the
      // faiths this empire is paid by. Unowned ground is not territory.
      const cityId = tileOwnerCityId(state, situation.tile.col, situation.tile.row);
      if (cityId === null) return false;
      const town = state.cities.find((entry) => entry.id === cityId);
      if (!town) return false;
      const kept = cityReligion(town);
      if (kept === null) return true;
      return !heldReligions(state, situation.unit.ownerId).some((faith) => faith.id === kept);
    }
    case 'beside':
      // The ring of six off this piece's own hex, narrowed by the ordinary
      // filter. A *question*, so three engines pay once.
      //
      // **Any piece the filter names counts, fighting or not** (batch S). The
      // count scale `adjacentFriendlies` keeps its combatants-only rule, but a
      // `beside` condition always names a class, and the classes rows name here
      // include pieces that do not fight: The Oriflamme's religious units and
      // The Escorted Roads' traders. Counting combatants only made both lines
      // pay nothing. A class of fighting pieces (The Siege Train's engines)
      // reads the same either way.
      return besideMatching(state, situation.unit, when.class);
    case 'besideGreatGeneral':
      // The Landsturm (Dominion batch D5): the same ring of six, asked for a
      // great general of the unit's owner.
      return besideGreatGeneral(state, situation.unit);
    case 'vsMoreTechs': {
      // The Upstarts (Dominion batch D15): `vsFewerTechs` the other way round.
      // The barbarian seat is not an empire and never satisfies it (the
      // Dominion triage's reading 25).
      const them = situation.vsOwnerId;
      if (them === undefined) return false;
      return knowsMoreTechs(state, situation.unit.ownerId, them);
    }
    case 'nearLearning':
      // The Strategikon (Scientific batch S9, the triage's readings 11 and 44).
      return nearLearning(state, situation.unit, when);
    case 'standingOnWork': {
      // The Custodians (Magisterial batch MG9, the triage's reading 30). The
      // piece's own hex in both postures: a defender stands on the contested
      // hex, and an attacker strikes from its own. Any great-person work there
      // counts, whoever owns the hex.
      const here = getTileAt(state.map, situation.unit.col, situation.unit.row);
      return here?.improvement !== undefined && isGreatPersonWork(here.improvement);
    }
    case 'aheadOfEveryMetEmpire':
      // The Directorate of Arms: this side's own unit, whichever side it is on.
      return unitAheadOfMet(state, situation.unit.ownerId, situation.unit.type);
    case 'all': {
      // Recursion into the same evaluator, which is the whole reason the
      // composite is a condition rather than a second field on `combatLine` —
      // `CityScope`'s `all` one scale over, and the same reading.
      for (const inner of when.of) {
        if (!combatConditionHolds(state, situation, inner)) return false;
      }
      return true;
    }
    default: {
      const unhandled: never = test;
      void unhandled;
      return false;
    }
  }
}

/**
 * Is one of this empire's pieces matching `filter` standing next to this one?
 * The `beside` combat condition. Unlike `adjacentFriendlies` it does not ask
 * whether the neighbour fights, because the condition names its class and some
 * classes it names (religious units, traders) never fight. See the condition's
 * arm in `combatConditionHolds`.
 */
function besideMatching(state: GameState, unit: Unit, filter: UnitFilter): boolean {
  const from = getTileAt(state.map, unit.col, unit.row);
  if (!from) return false;
  for (const neighbour of neighborTiles(state.map, tileHex(from))) {
    for (const other of state.units) {
      if (other.id === unit.id) continue;
      if (other.ownerId !== unit.ownerId) continue;
      if (other.col !== neighbour.col || other.row !== neighbour.row) continue;
      if (unitMatches(other.type, filter)) return true;
    }
  }
  return false;
}

/**
 * Is a great general of this unit's owner on one of the six hexes around it?
 * The `besideGreatGeneral` combat condition (Dominion batch D5, The Landsturm;
 * the triage's reading 37). It reads a great person the way `generalPresent`
 * does: by the row's `greatWork` marker and the person's family.
 */
function besideGreatGeneral(state: GameState, unit: Unit): boolean {
  const from = getTileAt(state.map, unit.col, unit.row);
  if (!from) return false;
  for (const neighbour of neighborTiles(state.map, tileHex(from))) {
    for (const other of state.units) {
      if (other.ownerId !== unit.ownerId) continue;
      if (other.col !== neighbour.col || other.row !== neighbour.row) continue;
      if (unitDef(other.type).greatWork !== true) continue;
      const person = other.person;
      if (person === undefined || !isGreatPersonId(person)) continue;
      if (greatPersonDef(person).family === 'general') return true;
    }
  }
  return false;
}

/**
 * **Is this piece within reach of its empire's learning?** The `nearLearning`
 * combat condition (Scientific batch S9, The Strategikon). Measured from the
 * hex the piece stands on, as the general's aura is.
 *
 * A work of the row's `improvement` counts on a hex inside the piece's own
 * empire's borders (the triage's reading 11), asked through `workIsRow`, so a
 * great person's work that The Studium Generale lets stand in for an Academy
 * counts too. Batch DS6 removed the second thing that counted, a great person
 * of a named family standing near, because The Strategikon's new text names
 * the Academy alone.
 */
function nearLearning(
  state: GameState,
  unit: Unit,
  when: Extract<CombatCondition, { test: 'nearLearning' }>,
): boolean {
  const from = getTileAt(state.map, unit.col, unit.row);
  if (!from) return false;
  const eye = tileHex(from);
  const reach = Math.max(0, Math.floor(when.hexes));
  const standsIn = worksStandInFor(state, unit.ownerId);
  for (const tile of mapRange(state.map, eye, reach)) {
    if (tile.improvement === undefined) continue;
    if (tileOwnerPlayerId(state, tile.col, tile.row) !== unit.ownerId) continue;
    if (workIsRow(tile, when.improvement, standsIn)) return true;
  }
  return false;
}

/**
 * How many friendly combat units stand next to this one.
 *
 * `filter` narrows them to a silhouette through the same `unitMatches`
 * predicate every other "which units" question in the vocabulary asks. Absent
 * counts every combatant, which is what the count's first reader
 * (`adjacentFriendlies` as a `CombatScale`) has always meant. The `beside`
 * condition asks `besideMatching` instead, which also counts pieces that do not
 * fight.
 */
function adjacentFriendlies(
  state: GameState,
  unit: Unit,
  filter?: UnitFilter,
  rank?: RankId,
): number {
  const from = getTileAt(state.map, unit.col, unit.row);
  if (!from) return 0;
  let count = 0;
  for (const neighbour of neighborTiles(state.map, tileHex(from))) {
    for (const other of state.units) {
      if (other.id === unit.id) continue;
      if (other.ownerId !== unit.ownerId) continue;
      if (other.col !== neighbour.col || other.row !== neighbour.row) continue;
      if (!isCombatant(unitDef(other.type))) continue;
      if (!unitMatches(other.type, filter)) continue;
      // Only the units holding the rank (Dominion batch D8, Centurions' Elites;
      // the triage's reading 19: one each, no cap, and never the unit itself).
      if (rank !== undefined && !holdsRank(other, rank)) continue;
      count += 1;
    }
  }
  return count;
}

/**
 * **How many attacks this empire's units have made this turn on one piece or
 * town** (Dominion batch D8, Weight of Numbers), read off
 * `Player.strikesThisTurn`. A list from an earlier turn counts nothing.
 */
export function strikesOn(state: GameState, playerId: number, targetId: number): number {
  const record = playerById(state, playerId)?.strikesThisTurn;
  if (record === undefined || record.turn !== state.turn) return 0;
  let count = 0;
  for (const id of record.targets) if (id === targetId) count += 1;
  return count;
}

/**
 * **Does this empire's law count its attacks on a target?** True when a live
 * strength line scales by `attacksOnTarget` (Weight of Numbers). `recordStrike`
 * (`combat.ts`) writes the record only for such an empire.
 */
export function lawCountsStrikes(state: GameState, playerId: number): boolean {
  for (const { effect } of effectsOfKind(state, playerId, 'combatLine')) {
    if (effect.scaled?.count === 'attacksOnTarget') return true;
  }
  return false;
}

/** One strength line a card contributes, as `planCombat` needs it. */
export interface CardCombatLine {
  card: CardId;
  source: string;
  amount: number;
}

/**
 * Every flat strength this empire's cards give one side of one fight.
 *
 * The generalisation of `combat.ts`'s own "+2 vs barbarians": that line is a
 * `CombatBonusLine` with a label and a side, and so is every one of these —
 * `planCombat` pushes them into the list it already had, they are counted into
 * the two strengths, and the forecast card itemises them. A card that only ever
 * mattered in the reducer would be a card the player could not plan around.
 *
 * **Flat, and after the terrain multiplier**, exactly as the wild's tax is: a
 * fact about the opponent or the posture must not scale with the ground (see
 * `CombatBonusLine`).
 */
export function cardCombatLines(state: GameState, situation: CombatSituation): CardCombatLine[] {
  const list: CardCombatLine[] = [];
  // **The one place a fight asks a *town's* cards.** Warrior Monks is a strength
  // line a *religion* puts on the walls of every city that follows it, and since
  // the 2026-08-28 ruling a follower belief reaches a town rather than an
  // empire — so the beliefs of whatever faith the town on the contested hex
  // keeps join the walk. Asked of the same `cityAt` lookup the `inCity`
  // condition asks, so a row written `inCity` and a row written for a following
  // city cannot disagree about which town they mean; the condition is still what
  // decides whose side it fights on, which is why a rival's monks do not defend
  // your assault on their gate.
  const here = cityAt(state, situation.tile.col, situation.tile.row);
  const live = here
    ? [...liveUnitEffects(state, situation.unit), ...followerBeliefEffects(state, here)]
    : liveUnitEffects(state, situation.unit);
  // An ordinary building's effects belong to its town, so `liveUnitEffects` does
  // not hold them. The Bastion strengthens units inside its own town's borders,
  // so a fight also asks the buildings of the town that owns the hex.
  const groundTown = tileOwnerCityId(state, situation.tile.col, situation.tile.row);
  const ground = groundTown === null ? undefined : cityById(state, groundTown);
  const lines = ground?.ownerId === situation.unit.ownerId
    ? [...live, ...cityBuildingEffects(state, ground)]
    : live;
  for (const { source, card, effect } of pickKind(lines, 'combatLine')) {
    const amount = combatLineAmount(state, situation, effect);
    if (amount === null) continue;
    list.push({ card, source, amount });
  }
  return raisedCombatLines(state, situation.unit.ownerId, list);
}

/** Count strength that applies to this unit in every fight, on either side. */
export function standingCardCombatLines(state: GameState, unit: Unit): CardCombatLine[] {
  const list: CardCombatLine[] = [];
  const empire = effectsOfKind(state, unit.ownerId, 'combatLine');
  const rows = unit.timed?.length
    ? [...empire, ...pickKind(timedLive(state, unit.ownerId, unit), 'combatLine')]
    : empire;
  for (const { source, card, conditional, effect } of rows) {
    if (conditional) continue;
    if (effect.side !== 'both' || effect.when.test !== 'always' || effect.scaled || effect.vsClass) continue;
    if (!combatLineFitsUnit(state, unit, effect) || effect.amount === 0) continue;
    list.push({ source, card, amount: effect.amount });
  }
  return raisedCombatLines(state, unit.ownerId, list, true);
}

function combatLineFitsUnit(state: GameState, unit: Unit, effect: CardCombatLineEffect): boolean {
  const age = effect.class?.newestAge ? ownerAgeOf(state, unit.ownerId) : undefined;
  return unitMatches(unit.type, effect.class, age) &&
    (effect.levied === undefined || leviedMatches(effect.levied, unit.levied));
}

function raisedCombatLines(state: GameState, ownerId: number, list: CardCombatLine[], standingOnly = false): CardCombatLine[] {
  // **The rises of a tier-26 government** (batch G1): one more strength line
  // beside each line a seated card of the type gives this fight. The rise is
  // taken of what the line gives here, after its own scaling.
  const raises = cardTypeRaises(state, ownerId, standingOnly);
  if (raises.size > 0) {
    const walked = list.length;
    for (let at = 0; at < walked; at++) {
      const line = list[at]!;
      const raise = raises.get(line.card);
      if (raise === undefined) continue;
      const extra = cardTypeRaise(line.amount, raise.percent);
      if (extra === 0) continue;
      list.push({ card: raise.card, source: raiseLabel(raise, line.card), amount: extra });
    }
  }
  return list;
}

/**
 * What one `combatLine` is worth in one fight, or `null` when it does not fire.
 *
 * The whole semantics of the shape — posture, silhouette, the piece opposite,
 * the condition and the scaling — in one place, because since batch R2 there are
 * **two** tables that declare the shape: a card's clause and a strategic
 * resource's signature (obsidian's point on melee). They mean the same thing, so
 * they are read by the same function rather than by two that could drift; the
 * resource half calls it from `resourceCombatLines` (`resourceEffects.ts`), and
 * the label and the attribution stay each caller's own.
 *
 * `null` rather than zero, so a caller can tell "this line does not apply" from
 * "this line applies and comes to nothing" without re-testing the condition.
 */
export function combatLineAmount(
  state: GameState,
  situation: CombatSituation,
  effect: CardCombatLineEffect,
): number | null {
  if (effect.side !== 'both' && effect.side !== situation.side) return null;
  if (!combatLineFitsUnit(state, situation.unit, effect)) return null;
  // And who it pays *against* — Lautaro's mounted. A line with `vsClass` never
  // fires at a city, which has no type at all: see `CardCombatLineEffect`.
  if (effect.vsClass !== undefined) {
    if (situation.vsType === undefined) return null;
    if (!unitMatches(situation.vsType, effect.vsClass)) return null;
  }
  if (!combatConditionHolds(state, situation, effect.when)) return null;
  const each = effect.amount;
  if (each === 0) return null;
  if (!effect.scaled) return each;
  const total = combatScaleCount(state, situation.unit.ownerId, situation.unit, effect.scaled, situation);
  let amount = each * helpings(total, effect.scaled.per, undefined);
  if (effect.scaled.max !== undefined) {
    amount = Math.sign(amount) * Math.min(Math.abs(amount), effect.scaled.max);
  }
  return amount === 0 ? null : amount;
}

/**
 * What a strength line's `scaled` clause counts. One arm each, no default.
 *
 * `countOf`'s much smaller cousin, and separate from it on purpose: a
 * `CombatScale` is asked of a *fight* — it has a piece in hand and no city — so
 * the two counts share nothing but the word "count", and folding them would mean
 * handing `countOf` a unit it has no use for.
 */
function combatScaleCount(
  state: GameState,
  playerId: number,
  unit: Unit,
  scale: CombatScale,
  situation?: CombatSituation,
): number {
  const count = scale.count;
  switch (count) {
    case 'cities':
      return cityCount(state, playerId);
    case 'tileYield': {
      const tile = getTileAt(state.map, unit.col, unit.row);
      if (!tile) return 0;
      const bag = foldTile(tile, tileContextAt(state, playerId, tile));
      return TILE_YIELD_KEYS.reduce((sum, key) => sum + bag[key], 0);
    }
    case 'adjacentFriendlies':
      // Centurions (Dominion batch D8) counts only the Elites beside the unit.
      return adjacentFriendlies(state, unit, undefined, scale.rank);
    case 'attacksOnTarget':
      // Weight of Numbers (Dominion batch D8): the attacks this empire's units
      // have already made this turn on the thing now attacked. The defender's
      // side names no target and counts nothing.
      if (situation === undefined || situation.side !== 'attack' || situation.targetId === undefined) {
        return 0;
      }
      return strikesOn(state, playerId, situation.targetId);
    case 'greatPeopleGained':
      return playerById(state, playerId)?.greatPeopleRecruited ?? 0;
    case 'authoritySurplus':
      return Math.max(0, authorityReading(state, playerId));
    case 'greatPersonFamilies':
      return greatPersonFamiliesGained(state, playerId);
    case 'greatPeopleOfFamily':
      return greatPeopleEarned(state, playerId, scale.family);
    case 'slottedOrdersOfSlot':
      // The War Council. Through the same reading the ledger's count takes
      // (`slottedOrdersOfFlavour`), so the spears a fight is worth and the coin
      // a Guild Charter pays are counting one council.
      return slottedOrdersOfFlavour(state, playerId, scale.slot);
    case 'capitalGreatWorks':
      return capitalGreatWorks(state, playerId);
    case 'uniqueLuxuries':
      // The ledger count's own reading, asked of a fight (Numidian Cavalry),
      // The Commenda's lent kinds included (Commerce batch T5).
      return cardLuxuryCount(state, playerId);
    case 'faithIncome':
      return Math.max(0, Math.floor(foldEmpireRates(state, playerId).faithPerTurn ?? 0));
    case 'followingCities':
      return followingCount(state, playerId, 'followingCities', { kind: 'pays', where: 'empire', count: 'followingCities' });
    case 'goldIncome': {
      // A bot can price several fights before the economy changes.
      const income = () => Math.max(0, Math.floor(foldEmpireRates(state, playerId).goldPerTurn));
      if (restDepth > 0 && !conditionDepth && !rateDepth && !meterDepth && !suppliesDepth && !heldDepth) {
        return slateMemo(state, 'economy', 'combatGoldIncome', String(playerId), income);
      }
      return income();
    }
    case 'bankedGold':
      // War Bonds. The ledger count's own reading, asked of a fight.
      return Math.max(0, Math.floor(playerById(state, playerId)?.gold ?? 0));
    case 'chartersDrafted':
      return heldCharterCount(state, playerId);
    case 'charterTechsKnown':
      // The Grenadier (Scientific batch S1). The ledger count's own reading,
      // asked of a fight.
      return charterTechsKnown(state, playerId);
    case 'techLead':
      // The Proving Ground (Scientific batch S3). The ledger count's own
      // reading, asked of a fight.
      return techLead(state, playerId).length;
    case 'wonders':
      // The Carroccio (batch DT6). The ledger count's own reading, asked of a
      // fight.
      return wondersForCards(state, playerId);
    case 'beliefsHeld':
      // The Paean (batch DT6). The ledger count's own reading, asked of a fight.
      return beliefsHeldBy(state, playerId);
    default: {
      const unhandled: never = count;
      void unhandled;
      return 0;
    }
  }
}

/**
 * Great people of one family this empire has **earned** — spent and standing
 * both.
 *
 * The two halves are where a name can be: `Player.legacies` is the roll of the
 * ones already given up to their act, and the board holds the ones still walking
 * (`Unit.person`). They never overlap — a person is consumed by its act and its
 * id is pushed onto the legacies in the same breath — so the sum is exactly "how
 * many has this realm ever been handed", which is what "earned this game" says.
 *
 * `GameState.recruited` is deliberately *not* the source: it is the world's
 * consumed roster and records no owner (see its docblock), so a count read off
 * it would pay The Empire for a rival's generals.
 */
/** Read recruitment history so spending, losing or revoking a person keeps the family. */
export function greatPersonFamiliesGained(state: GameState, playerId: number): number {
  const counts = playerById(state, playerId)?.greatPeopleByFamily;
  return FAMILIES.filter(family => (counts?.[family] ?? 0) > 0).length;
}

function greatPeopleEarned(state: GameState, playerId: number, family?: Family): number {
  const player = playerById(state, playerId);
  if (!player) return 0;
  const admits = (id: GreatPersonId): boolean =>
    family === undefined || greatPersonDef(id).family === family;
  let total = 0;
  // **Revoked records still count.** "Earned this game" is what the line says,
  // and a general who is no longer heeded was still earned — the one place the
  // count and the effects read the same list differently, and it is stated on
  // `Player.legacies`.
  for (const held of player.legacies) {
    if (admits(held.id)) total += 1;
  }
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const person = unit.person;
    if (person === undefined) continue;
    if (admits(person)) total += 1;
  }
  return total;
}

/**
 * **The guildsmen of one town** (Scientific batch S2): the citizens of one
 * trade, or of every trade when no family is named. Read off
 * `City.specialists`, which the `guilds` phase writes. The general family has
 * no trade, so it counts nobody.
 */
function guildsmenIn(city: City, family?: Family): number {
  const held = city.specialists;
  if (family === undefined) {
    return held.scholar + held.merchant + held.engineer + held.artist;
  }
  if (family === 'general') return 0;
  return Math.max(0, held[family] ?? 0);
}

/** A charter counts from its draft, including another deck's charter. */
function heldCharterCount(state: GameState, playerId: number): number {
  return (playerById(state, playerId)?.statecraft.orders ?? []).reduce(
    (total, id) => total + Number(isCharter(id)), 0);
}

/** Keep the old researched-charter reading for saved effects that still name it. */
function charterTechsKnown(state: GameState, playerId: number): number {
  let total = 0;
  for (const id of playerById(state, playerId)?.techsResearched ?? []) {
    if (isTechId(id) && isCharterTech(id)) total += 1;
  }
  return total;
}

/**
 * **The gods and beliefs this empire holds**: the count `beliefsHeld`, in one
 * function, so The Creed's coin and The Paean's strength cannot disagree (Devotion
 * batch DV3, the triage's reading 16; batch DT6).
 *
 * The empire's own gods as they stand, so the count pays before a religion is
 * founded, and the follower and enhancer beliefs of each religion it is paid by. A
 * religion's own pantheon is not counted: it is a copy of its founder's gods on the
 * day it was founded (`foundReligion`), so the founder would count its gods twice,
 * and a captured holy city would count another empire's gods.
 */
function beliefsHeldBy(state: GameState, playerId: number): number {
  let total = playerById(state, playerId)?.pantheon.beliefs.length ?? 0;
  for (const religion of heldReligions(state, playerId)) {
    total += religion.follower.length + religion.enhancer.length;
  }
  return total;
}

/**
 * **Great people's works standing in the capital's own lands** — the Camel
 * Archer's count.
 *
 * `greatPeopleEarned`'s sibling and deliberately the other question: that one
 * counts the names an empire was handed and this counts the stones they left,
 * so a citadel pillaged or lost with the town that owned its hex stops paying.
 * The marker is `ImprovementDef.greatPerson` (presence is the marker), read
 * through `isGreatPersonWork` — the same predicate `TileCondition`'s
 * `greatWork` and the Commonwealth's adjacency ask, so the five works and the
 * sixth one day have one answer.
 *
 * **The capital alone**, which is the sheet's own wording and the reason the
 * scale needs no `max`: a seat's territory is finite, so the line is capped by
 * the ground rather than by a figure nobody could point at. `capitalCityOf` is
 * the one reading of which town that is and `ownedTiles` is the one town walk,
 * so a seat moved by conquest moves the count with it and a realm with no
 * capital counts nothing.
 */
function capitalGreatWorks(state: GameState, playerId: number): number {
  // The true capital, because no Order or Doctrine reads this scale (`cardCapitalIds`).
  const seat = capitalCityOf(state, playerId);
  if (!seat) return 0;
  let total = 0;
  for (const tile of ownedTiles(state, seat)) {
    if (tile.improvement !== undefined && isGreatPersonWork(tile.improvement)) total += 1;
  }
  return total;
}

// --- unit and city stats ----------------------------------------------------

/**
 * **A unit's age** (Dominion batch D7): the age of the technology that
 * unlocks it, or the first age when no technology does. `UnitFilter.newestAge`
 * reads it.
 */
export function unitAge(type: UnitTypeId): number {
  const gate = UNIT_UNLOCK_TECH.get(type);
  return gate === undefined ? 1 : techDef(gate).age;
}

/**
 * Does this unit type pass a filter? Absent filter admits everything.
 *
 * `ownerAge` is the age of the empire the unit is for (`highestAge`), and only
 * `UnitFilter.newestAge` reads it (Scientific batch S9, The Armoury Patterns).
 * A caller that hands in no age is told no by that member, because the type
 * alone cannot answer it. `ownerAgeOf` reads it for a seat.
 */
export function unitMatches(type: UnitTypeId, filter?: UnitFilter, ownerAge?: number): boolean {
  if (!filter) return true;
  const def = unitDef(type);
  if (filter.modelClass !== undefined && def.modelClass !== (filter.modelClass as ModelClass)) {
    return false;
  }
  // The list form of the same question — the Barracks' foot soldiers. Read
  // beside `modelClass` and never instead of it, so a row carrying both must
  // satisfy both (see `UnitFilter.modelClasses`). An **empty** list admits
  // nothing, which is the honest reading of a row that named no silhouette at
  // all rather than a guard that would quietly admit every piece.
  if (filter.modelClasses !== undefined && !filter.modelClasses.includes(def.modelClass)) {
    return false;
  }
  if (filter.category !== undefined && def.category !== filter.category) return false;
  if (filter.ranged !== undefined && (def.range !== undefined) !== filter.ranged) return false;
  // "Scouts", asked of the roster's own marker (`isExplorer`) rather than of a
  // name — Wolf-Runners reaches the commando a later age adds without its row
  // being touched, exactly as `consecrates` reaches the prophet.
  if (filter.explores !== undefined && isExplorer(def) !== filter.explores) return false;
  // "Military units" in the sense an army is counted in — the roster's own
  // `isFieldSoldier`, the very predicate the bot's levy reads, so Martial Law
  // and a bot deciding whether it has a garrison count one thing.
  if (filter.fieldSoldier !== undefined && isFieldSoldier(def) !== filter.fieldSoldier) {
    return false;
  }
  // "Religious units" (The Oriflamme), asked of the roster's religious
  // markers rather than of names — see `UnitFilter.religious`.
  if (filter.religious !== undefined) {
    const religious =
      def.prophesies === true || def.proclaims === true || def.purges === true;
    if (religious !== filter.religious) return false;
  }
  // The named row, asked last because it is the narrowest thing the filter can
  // say — see `UnitFilter.type`. The *data* names a type here; no rule in
  // `src/sim/` does, which is the claim that has never moved.
  if (filter.type !== undefined && type !== filter.type) return false;
  // One unit line (Scientific batch S1, the line traits): the named unit and
  // every unit its upgrade chain reaches, read off the roster's own table, so
  // a trait stays with a piece through every upgrade (reading 22).
  if (filter.line !== undefined && !isInUnitLine(type, filter.line)) return false;
  // The newest age the owner knows (Scientific batch S9, the triage's reading
  // 43): the unit's age must be the owner's. With no owner in hand the
  // question has no answer, and the filter admits nothing.
  if (filter.newestAge === true && (ownerAge === undefined || unitAge(type) !== ownerAge)) return false;
  return true;
}

/**
 * **The age of an empire, for `unitMatches`** (Scientific batch S9): its
 * `highestAge`, which leaves charter technologies out (reading 1).
 */
export function ownerAgeOf(state: GameState, playerId: number): number {
  return highestAge(playerById(state, playerId)?.techsResearched ?? []);
}

/**
 * What this empire's cards add to one stat of one unit.
 *
 * Read through each stat's **single** evaluator, which is the promise this hook
 * makes: `fullMovement` is the only place a movement allowance is decided,
 * `sightOf` the only place a sight radius is, `healUnits` the only place a heal
 * is, and each of them adds this and nothing else. A card that wrote a unit's
 * movement into the unit would be a second answer that a save could disagree
 * with.
 *
 * `where: 'ownTerritory'` is asked of the hex the unit is standing on, which is
 * the only reading a per-turn allowance can have: Imperium's legions march
 * further because they set out from home.
 *
 * `lines` is an optional list to fill with one labelled line per card that adds
 * to the stat. The return value is always the sum of those lines.
 * `explainCardUnitStat` passes a list; hot callers such as `fullMovement` pass
 * none, so they allocate nothing.
 */
export function cardUnitStat(
  state: GameState,
  unit: Unit,
  stat: 'movement' | 'sight' | 'heal' | 'range',
  groundOwner?: number | null,
  lines?: CardUnitStatLine[],
  /** Read the `always` rows (The Commissariat) instead of the ordinary ones. */
  always = false,
): number {
  let total = 0;
  if (stat === 'movement') {
    const owner = groundOwner === undefined ? tileOwnerPlayerId(state, unit.col, unit.row) : groundOwner;
    if (owner !== null && atWar(state, owner, unit.ownerId)) {
      for (const { effect, source } of effectsOfKind(state, owner, 'unitStat')) {
        if (effect.enemyOccupant && effect.stat === stat && unitMatches(unit.type, effect.class)) {
          total += effect.amount;
          lines?.push({ label: source, amount: effect.amount });
        }
      }
    }
  }
  for (const { effect, source } of effectsOfKind(state, unit.ownerId, 'unitStat')) {
    if (effect.enemyOccupant || effect.stat !== stat) continue;
    if ((effect.always === true) !== always) continue;
    if (!unitMatches(unit.type, effect.class)) continue;
    if (effect.bought === true && unit.bought !== true) continue;
    // The Keshik's Veterans and Elites (Dominion batch D2): a fact about the
    // piece in hand, so it is read here and in `cardCombatPercent`, and a row
    // naming a rank adds no charge at a birth (`cardExtraCharges`).
    if (effect.rank !== undefined && !holdsRank(unit, effect.rank)) continue;
    if (effect.where === 'ownTerritory') {
      if (tileOwnerPlayerId(state, unit.col, unit.row) !== unit.ownerId) continue;
    }
    if (effect.where === 'foreignTerritory') {
      // `ownTerritory`'s mirror, asked of the same field: a hex nobody owns is
      // outside your borders, which is the reach `noHealAbroad` already takes
      // and what makes The Wintering Grounds bite on a campaign.
      if (tileOwnerPlayerId(state, unit.col, unit.row) === unit.ownerId) continue;
    }
    if (effect.where === 'embarked') {
      // On water is embarked: nothing else can be standing there, because
      // embarkation is the only way a piece reaches a water hex at all.
      const here = getTileAt(state.map, unit.col, unit.row);
      if (!here || !isWaterTerrain(here.terrain)) continue;
    }
    if (effect.where === 'fortified') {
      // **Presence is the state**, `path`'s and `sleeping`'s convention: a piece
      // that has dug in carries `fortified` and one that has not carries no
      // key at all. The Alchemical Codex's extra mending, and it rides on the
      // *rested* rule the ordinary heal already keeps (`healUnits`) rather than
      // replacing it — a unit that dug in this turn spent no movement, so the
      // two agree by construction.
      if (unit.fortified === undefined) continue;
    }
    if (effect.where === 'grassOrPlains') {
      // The open country, asked of the hex the piece is standing on — the
      // ship's reading one terrain over, and the only reading a per-turn
      // allowance has (see `CardUnitStatEffect.where`). The two terrains and
      // nothing else: a hilled grassland is still grassland, because a hill is
      // a flag on a hex rather than a ground of its own, and the card says
      // where a horse *runs* rather than how flat the running is.
      const here = getTileAt(state.map, unit.col, unit.row);
      if (!here || (here.terrain !== 'grassland' && here.terrain !== 'plains')) continue;
    }
    if (effect.where === 'ownTown') {
      const town = cityAt(state, unit.col, unit.row);
      if (!town || town.ownerId !== unit.ownerId) continue;
    }
    if (effect.where === 'ownTownKeepingRite') {
      const town = cityAt(state, unit.col, unit.row);
      if (!town || town.ownerId !== unit.ownerId || !cityScopeAdmits(state, town, { test: 'keepingRite' })) continue;
    }
    if (effect.where === 'connectedTown') {
      // The Relay Stations (Dominion batch D14, the triage's reading 36): a
      // connected town of the piece's owner on its hex. The `connected` scope
      // is the one reading of "connected", so the capital admits too (the
      // ruling of 2026-12-19).
      const town = cityAt(state, unit.col, unit.row);
      if (town === undefined || town.ownerId !== unit.ownerId) continue;
      if (!cityScopeAdmits(state, town, { test: 'connected' })) continue;
    }
    total += effect.amount;
    lines?.push({ label: source, amount: effect.amount });
  }
  return total;
}

/** One card's share of a unit's stat: the card's display label and its amount. */
export interface CardUnitStatLine {
  label: string;
  amount: number;
}

/**
 * What this empire's cards add to one stat of one unit, one line per card.
 *
 * The labelled list behind `cardUnitStat`, which is its sum. Both walk the same
 * loop, so the list and the number cannot disagree. The heal a unit gets this
 * turn (`explainUnitHeal`, `healing.ts`) prints these lines under their card
 * names.
 */
export function explainCardUnitStat(
  state: GameState,
  unit: Unit,
  stat: 'movement' | 'sight' | 'heal' | 'range',
  groundOwner?: number | null,
  always = false,
): CardUnitStatLine[] {
  const lines: CardUnitStatLine[] = [];
  cardUnitStat(state, unit, stat, groundOwner, lines, always);
  return lines;
}

/**
 * Extra charges a unit of this type is **born** with — read by `createUnit`,
 * once, at the moment of the birth.
 *
 * At birth rather than on read, and that is the rule the card's text states:
 * "workers are built with +1 charge". A charge is spent, so a bonus computed on
 * read would give a worker its extra charge back every time the card was
 * re-slotted, and take it away mid-job when the card came out.
 *
 * `at` is the hex the piece is born on, which is what resolves *which town
 * raised it* — the one reading `CardUnitStatEffect.scope` has, and the reason
 * this is the only `unitStat` consumer that takes one. Cuius Regio's augurs are
 * charged by the faith of the city they were trained in, so a scoped line is
 * silent when no hex is passed and silent again when no town stands on it.
 */
export function cardExtraCharges(
  state: GameState,
  playerId: number,
  type: UnitTypeId,
  at?: { col: number; row: number },
): number {
  let total = 0;
  // Resolved once rather than per line: the birth hex does not move between
  // effects, and a town lookup per card would be a sweep of forty cities per
  // clause on a row that fires at every completion.
  const born = at ? cityAt(state, at.col, at.row) : undefined;
  for (const { effect } of effectsOfKind(state, playerId, 'unitStat')) {
    if (effect.stat !== 'charges') continue;
    if (!unitMatches(type, effect.class)) continue;
    // A piece being born holds no rank yet, so a row naming one adds nothing.
    if (effect.rank !== undefined) continue;
    // The scope asks about the town, and "my religion" asks about the empire
    // reading the card — the same `viewerId` a follower belief is admitted by.
    if (effect.scope !== undefined) {
      if (!born) continue;
      if (!cityScopeAdmits(state, born, effect.scope, playerId)) continue;
    }
    total += effect.amount;
  }
  return total;
}

/**
 * What this empire's law **stamps** on a piece born now — read by `createUnit`,
 * once, at the moment of the birth, and by nothing else.
 *
 * `cardExtraCharges`' argument for a second field, and the same one: a stamp is
 * a fact about a *moment*, so it is written into the unit rather than computed
 * on read. The Muster Roll's ten hit points belong to the levy that mustered
 * while the Order sat in its slot; unslotting it next year does not un-blood
 * them, and a bonus read live would have.
 *
 * It **is** filtered by a `UnitFilter` since the orders pass of 2026-09-10, and
 * that is the day this docblock said would come: the ratified rows all said
 * *newly created units* until Mercenaries said *military units bought with
 * gold*, so the filter joined `CardUnitStampEffect` and is asked here beside
 * every other narrowing. A row naming none stamps every piece.
 *
 * And by **which bank paid**, where a row names one (`bought`). That fact
 * belongs to no town, no hex and no roster row, so it travels down from the seam
 * that knows it — `purchaseItemAt` through `RealiseOptions.bought` and
 * `createUnit` — rather than being read back out of the cards at the till, which
 * would put a second switch on `CardEffect.kind` in `purchase.ts`. A caller
 * handing over nothing is a birth that was not bought, and a row naming a bank
 * is silent there.
 *
 * It *is* narrowed by **where the piece was raised**, which is a different
 * question and the one the Terracotta Army asks ("units built in this city").
 * `at` is the birth hex, resolved to a town once for the same reason
 * `cardExtraCharges` resolves it once — the hex does not move between effects,
 * and a lookup per clause would sweep the realm's towns at every completion.
 *
 * `bornIn` is the town that raised the piece, where the caller knows it (batch
 * DT14, S16). A unit raised while the town's own hex is full stands beside the
 * town, and the birth hex alone would say it has no town. So a caller with the
 * town in hand names it, and it takes the place of the hex. The same rule holds
 * in `cardBirthTimedEffects`, and `cardBirthExperience` already works this way.
 *
 * Every figure is the card's own, and a stamp that comes out to nothing at all
 * is **not written** — see `createUnit`, where presence is the state.
 */
export function cardUnitStamp(
  state: GameState,
  playerId: number,
  at?: { col: number; row: number },
  type?: UnitTypeId,
  bought?: PurchaseCurrency,
  levied?: LevyUse,
  bornIn?: City,
): UnitStamp {
  let hp = 0;
  let strength = 0;
  let movement = 0;
  const born = bornIn ?? (at ? cityAt(state, at.col, at.row) : undefined);
  // **The birth town's own walk, where there is one** (M2, the War Hall):
  // an ordinary building's effects are the town's and not the empire's
  // (`cityBuildingEffects`), so a stamp on a row a town builds is invisible to
  // `effectsOfKind` and was, until the Hall, silently never written. The idiom
  // is `cardRulePercent`'s — a city in hand reads `liveCityEffects`, none reads
  // `liveEffects` — and it puts a wonder's stamp and a hall's on one path with
  // no special case: the two walks divide the rows between them (`oneOfAKind`),
  // so a wonder is still read exactly once, from the empire's side.
  const live = born
    ? cityEffectsOfKind(state, born, 'unitStamp')
    : effectsOfKind(state, playerId, 'unitStamp');
  for (const { effect } of live) {
    // A scoped stamp asks about the town the piece was raised in, and is silent
    // where there is no town at all — see `CardUnitStampEffect.scope`.
    if (effect.scope !== undefined) {
      if (!born) continue;
      if (!cityScopeAdmits(state, born, effect.scope, playerId)) continue;
    }
    // The silhouette, and the bank. A caller that named neither is every caller
    // written before Mercenaries, and every unfiltered row still answers it.
    if (effect.class !== undefined) {
      if (type === undefined) continue;
      if (!unitMatches(type, effect.class)) continue;
    }
    if (effect.bought !== undefined && effect.bought !== bought) continue;
    // And which levy raised it, where the row narrows to levied pieces (The
    // Trained Bands). A caller that named none is a birth no levy made.
    if (effect.levied !== undefined && !leviedMatches(effect.levied, levied)) continue;
    if (effect.hp !== undefined) hp += effect.hp;
    if (effect.strength !== undefined) strength += effect.strength;
    // The third mark a birth can carry, folded beside the other two — see
    // `CardUnitStampEffect.movement`. `UnitStamp` has held the field since the
    // Levée's conscripts; a card had no way to write it until The Charter Fleet.
    if (effect.movement !== undefined) movement += effect.movement;
  }
  const stamp: UnitStamp = {};
  if (hp !== 0) stamp.hp = hp;
  if (strength !== 0) stamp.strength = strength;
  if (movement !== 0) stamp.movement = movement;
  return stamp;
}

/**
 * **The timed effects this empire's law hangs on a unit born now**
 * (`CardUnitStampEffect.timed`, Commerce batch T6): Mercenary Contracts'
 * twenty turns without upkeep for a military unit bought with gold or faith.
 *
 * Read by `createUnit`, once, at the birth, beside `cardUnitStamp`, and
 * narrowed by the same fields in the same way: the birth town's scope, the
 * unit's class, the bank that paid and the levy that raised it. A row that
 * names a bank is silent at every birth that was not bought from it.
 *
 * Each hung effect becomes one `TimedEffect` with an absolute expiry
 * (`state.turn` plus the row's turns, at least one), so nothing counts down
 * and the broom (`pruneTimedEffects`) only tidies. The entries belong to the
 * unit, so the unit keeps them when the card leaves its chair. An empty list
 * means nothing is written (`createUnit`, where presence is the state).
 */
export function cardBirthTimedEffects(
  state: GameState,
  playerId: number,
  at?: { col: number; row: number },
  type?: UnitTypeId,
  bought?: PurchaseCurrency,
  levied?: LevyUse,
  bornIn?: City,
): TimedEffect[] {
  const hung: TimedEffect[] = [];
  const born = bornIn ?? (at ? cityAt(state, at.col, at.row) : undefined);
  const live = born
    ? cityEffectsOfKind(state, born, 'unitStamp')
    : effectsOfKind(state, playerId, 'unitStamp');
  for (const { card, effect } of live) {
    const timed = effect.timed;
    if (timed === undefined || timed.effects.length === 0) continue;
    // The same narrowings as `cardUnitStamp`, in the same order.
    if (effect.scope !== undefined) {
      if (!born) continue;
      if (!cityScopeAdmits(state, born, effect.scope, playerId)) continue;
    }
    if (effect.class !== undefined) {
      if (type === undefined) continue;
      if (!unitMatches(type, effect.class)) continue;
    }
    if (effect.bought !== undefined && effect.bought !== bought) continue;
    if (effect.levied !== undefined && !leviedMatches(effect.levied, levied)) continue;
    const expiresTurn = state.turn + Math.max(1, Math.floor(timed.turns));
    for (const inner of timed.effects) hung.push({ card, effect: inner, expiresTurn });
  }
  return hung;
}

/** What a unit is gained with, in experience. See `cardBirthExperience`. */
interface BirthExperience {
  /** Flat experience, summed over every row that reaches the unit. */
  experience: number;
  /** The highest rank any row names, or `null` when none does. */
  rank: RankId | null;
}

/**
 * **The experience this empire's law gives a unit it gains in this town** —
 * The Training Cadre's two points and The Drill Masters' Veteran start
 * (Dominion batch D1, `CardUnitStampEffect.experience` and `.rank`).
 *
 * Read by `realiseItem` alone, when a town gains a unit (trained, bought, given
 * free or raised by a levy), which is the set of units the cards that pay on
 * gaining a unit pay for. `createUnit` never reads it, so a unit from a ruin or
 * a great person is not drilled.
 *
 * Narrowed the way `cardUnitStamp` narrows a stamp, with one difference: the
 * scope is asked of **the town that gained the unit**, handed in, rather than of
 * the town on the unit's birth hex. A unit gained in a town whose own hex is
 * occupied appears beside it, and it was still gained in that town.
 *
 * Several `experience` rows add up. Several `rank` rows give the highest rank,
 * never a sum of thresholds. `realiseItem` adds the two together.
 */
export function cardBirthExperience(
  state: GameState,
  city: City,
  type: UnitTypeId,
  bought?: PurchaseCurrency,
  levied?: LevyUse,
): BirthExperience {
  const birth: BirthExperience = { experience: 0, rank: null };
  for (const { effect } of cityEffectsOfKind(state, city, 'unitStamp')) {
    if (effect.experience === undefined && effect.rank === undefined) continue;
    if (effect.scope !== undefined && !cityScopeAdmits(state, city, effect.scope, city.ownerId)) {
      continue;
    }
    if (effect.class !== undefined && !unitMatches(type, effect.class)) continue;
    if (effect.bought !== undefined && effect.bought !== bought) continue;
    // The Trained Bands' Veteran reaches only a unit a levy raised.
    if (effect.levied !== undefined && !leviedMatches(effect.levied, levied)) continue;
    if (effect.experience !== undefined) birth.experience += effect.experience;
    if (effect.rank !== undefined) birth.rank = higherRank(birth.rank, effect.rank);
  }
  return birth;
}

/**
 * Does a row narrowed to levied pieces (`levied`) reach a piece a levy of this
 * use raised? `true` reaches any levy; a use reaches only its own. A piece no
 * levy raised (`have` absent) is never reached. Expansionist batch E1.
 */
function leviedMatches(want: true | LevyUse, have: LevyUse | undefined): boolean {
  if (have === undefined) return false;
  return want === true || want === have;
}

/** The higher of two ranks, `null` standing for no rank at all. */
export function higherRank(a: RankId | null, b: RankId | null): RankId | null {
  if (a === null) return b;
  if (b === null) return a;
  return rankThreshold(b) > rankThreshold(a) ? b : a;
}

/**
 * A counted `cityStat` row read as the count it is asking — `payPeriodicBoon`'s
 * probe one ledger over, and here for that one's reason exactly: `countOf` is
 * the simulation's own answer to "how many of this does a town have", and a
 * second implementation of "citizens" beside it is how two cards start
 * disagreeing about one number. `within: 'city'` because the line lands in one
 * town and the count is that town's. A row that says `within: 'empire'` (The
 * Bulwark of Marvels, Magisterial batch MG3) counts across the empire instead,
 * so its wonders are every wonder the empire holds.
 */
function cityStatProbe(effect: CardCityStatEffect): CardPaysEffect {
  return {
    kind: 'pays',
    where: 'city',
    basis: 'count',
    count: effect.count,
    per: effect.per,
    max: effect.max,
    ...(effect.within === 'empire' ? {} : { within: 'city' as const }),
    // The category a counted wall asks about (Devotion batch DV3, The Sacred
    // Precincts' religious buildings). Absent on every row written before it.
    ...(effect.category === undefined ? {} : { category: effect.category }),
  };
}

/** One line of what a card adds to a city's own defence or sight. */
export interface CardCityStatLine {
  card: CardId;
  source: string;
  amount: number;
}

/**
 * What this empire's cards add to one stat of one **city**.
 *
 * A list rather than a number, because a city's defence is quoted in a combat
 * forecast and a forecast that said "+11" with no reason would be the one thing
 * rule 5 forbids. `planCombat` folds it into the defender's strength and prints
 * the lines beside the walls.
 */
export function cardCityStat(
  state: GameState,
  city: City,
  stat: 'defense' | 'sight' | 'hp',
): CardCityStatLine[] {
  const list: CardCityStatLine[] = [];
  for (const { source, card, effect } of cityEffectsOfKind(state, city, 'cityStat')) {
    if (effect.stat !== stat) continue;
    if (!cityScopeAdmits(state, city, effect.scope)) continue;
    const amount = effect.amount;
    if (amount === 0) continue;
    // **A counted line pays a helping at a time** — The Theodosian Walls'
    // townsfolk on the walls (`CardCityStatEffect.count`). Asked through the simulation's own
    // count with this town in hand, so a card counting citizens for walls and a
    // card counting them for hammers read the same number; a row with no count
    // pays its flat once, which is every row written before the field existed.
    let times = 1;
    let note = scopeNote(effect.scope);
    if (effect.count !== undefined) {
      const probe = cityStatProbe(effect);
      times = helpings(countOf(state, city.ownerId, card, probe, city), effect.per, effect.max);
      if (times === 0) continue;
      note = note === null ? `×${times}` : `${note} · ×${times}`;
    }
    list.push({ card, source: label(source, note), amount: amount * times });
  }
  // **The rises of a tier-26 government** (batch G1) on a town's defence, which
  // is strength. Sight is not, so it is not raised.
  const raises = stat === 'defense' ? cardTypeRaises(state, city.ownerId) : NO_RAISES;
  if (raises.size > 0) {
    const walked = list.length;
    for (let at = 0; at < walked; at++) {
      const line = list[at]!;
      const raise = raises.get(line.card);
      if (raise === undefined) continue;
      const extra = cardTypeRaise(line.amount, raise.percent);
      if (extra === 0) continue;
      list.push({ card: raise.card, source: raiseLabel(raise, line.card), amount: extra });
    }
  }
  return list;
}

/** The fold of a city-stat list. The only sum of one. */
export function foldCityStat(list: readonly CardCityStatLine[]): number {
  let total = 0;
  for (const line of list) total += line.amount;
  return total;
}

// --- windfalls --------------------------------------------------------------

/**
 * What a windfall actually pays once its riders are on it.
 *
 * **A rider is part of the printed number.** Entry XVIII.5 says a one-time grant
 * pays its printed figure exactly — no city percentages, no meter tiers, no
 * Entry XVII staging — and that is unchanged: a rider does not multiply the
 * settlement afterwards, it *changes what is printed before anything is banked*.
 * A 20⚙ chop under The Woodwrights is a 40⚙ windfall, and 40 is what the
 * preview promises, what the basket receives and what the announcement says.
 * This function is the one place the composition happens, so there is exactly
 * one number and no path around it.
 *
 * Riders on one occasion **sum** their percentages before multiplying once —
 * Entry XVII's "additive within a stage" read at a different scale, and the only
 * reading under which two +100% riders are worth +200% rather than ×4.
 */
export interface WindfallPayout {
  experienceAllMilitary?: number;
  /** The occasion's own figure with every percentage rider folded in. */
  amount: number;
  /**
   * Extra voices the riders add outright, keyed by yield. The four delivery
   * marks say where food and production land (`WindfallGrantSpec.toOpus`,
   * `toCapital`, `toEveryTown`, `toNearest`); absent is the nearest town.
   */
  grants: {
    card: CardId;
    source: string;
    yield: CityYieldKey;
    amount: number;
    /** Paid this many turns later (`WindfallGrantSpec.afterTurns`). */
    afterTurns?: number;
    permanentTownYield?: true;
    toOpus?: true; toGreatWork?: true;
    toCapital?: true;
    toEveryTown?: true | CityScope;
    toNearest?: CityScope;
    /**
     * `amount` is the figure for one citizen, and each town it lands in is
     * paid that many times its own citizens (Scientific batch S6, The
     * Journeymen; `WindfallGrantSpec.fromTownPopulation`).
     */
    fromTownPopulation?: true;
  }[];
  /** Hit points a rider restores to the acting unit. */
  heal: number;
  /**
   * Pieces a rider gifts outright, already **drawn** — Camp Followers'.
   *
   * The roll happens here, with every other figure on the payout, because Entry
   * XVIII.5's rule is that the whole thing is composed before anything is banked
   * and a draw made later would be a draw the preview could not have promised.
   * What is left for `payWindfallGrants` is only the delivery, through
   * `realiseItem` — the one completion routine.
   */
  units: {
    card: CardId;
    source: string;
    type: UnitTypeId;
    rank?: RankId;
    /** Copy metadata is delivery-only and is never saved on the unit. */
    person?: GreatPersonId;
    unitCopy?: true;
    /**
     * Where the unit goes (Dominion batch D5): the capital, or one for every
     * town a scope admits. Absent is the town nearest the occasion, or the
     * capital when there is no hex.
     */
    toOpus?: true; toGreatWork?: true;
    toCapital?: true;
    toEveryTown?: true | CityScope;
    toNearest?: CityScope;
  }[];
  /**
   * Science banked toward one technology's own progress (Dominion batch D5,
   * Copying the Enemy), not into the current aim's pool unless that is the
   * same technology. Optional for `healFull`'s reason above.
   */
  techGrants?: { card: CardId; source: string; tech: TechId; amount: number }[];
  /**
   * True when a rider opens an Order draft at once (Dominion batch D5, The New
   * Code). Optional for `healFull`'s reason above.
   */
  freeDraft?: boolean;
  freeRerolls?: number;
  orderDrafts?: number;
  completeResearch?: boolean;
  capturedTechnology?: TechId;
  /**
   * The Orders a rider drew from the decks of a captured town's former owner
   * (The Devshirme). Drawn with every other figure, and added to the collection
   * by `payWindfallGrants`.
   */
  cards?: { card: CardId; source: string; order: OrderId }[];
  /**
   * True when the owner is told about the units of this payout (`logCardNews`): a
   * turn's levy and a war declared, which have no message of their own.
   */
  tellUnits?: true;
  /**
   * The towns that finish the front item of their queue (The Registan), read
   * when the technology lands. `payWindfallGrants` writes them down, and
   * `settleFreshPayouts` (`freshPayouts.ts`) finishes the items.
   */
  completeQueues?: { card: CardId; townIds: number[] }[];
  /**
   * True when a rider heals **the whole army** — The Empire's. A flag and not a
   * figure, because the ratified text is *heals all*: a number here would have
   * been a second, quieter rule about how much.
   */
  healAll: boolean;
  /**
   * Effects a rider hangs on the **empire** until an absolute turn — Crassus'
   * bill. Composed here with every other figure (Entry XVIII.5) and stamped by
   * `payWindfallGrants`, which is the only writer of `Player.timed`.
   */
  timed: {
    townId?: number;
    card: CardId;
    source: string;
    turns: number;
    effects: CardEffect[];
    /** The window reading: rewrite this card's own entries instead of stacking. */
    renews?: true;
  }[];
  /**
   * **Renown** a rider banks on this occasion — Triumphs' twenty-five for taking
   * a town.
   *
   * A list beside the yields rather than a figure among them, because renown is
   * not one of the six voices: it has its own bucket and its own ledger, and it
   * is banked in `payWindfallGrants` through `settleRenownWindfall`, the one
   * place renown is ever added. Composed here with every other figure so the
   * era and the slotted count reach it exactly as they reach a yield grant.
   */
  renown: { card: CardId; source: string; amount: number; family?: Family }[];
  /**
   * **Lumps of faith a rider presses** where the occasion happened — The
   * Crusade's, pressed wherever its soldiers kill.
   *
   * Composed here with every other figure (Entry XVIII.5) and pressed in
   * `payWindfallGrants` through the presser its caller hands in — see that
   * function's `press` parameter for why the seam is injected rather than
   * imported. A payout carrying one on a caller that offered no presser presses
   * nothing, which is the same silence a grant with no city to receive it keeps.
   */
  pressure: { card: CardId; source: string; amount: number; range: number; majority?: true }[];
  /*
   * Dominion batch D3's four, optional because a payout composed outside
   * `windfallPayout` (a commission's reward, `commissions.ts`) carries none of
   * them. `windfallPayout` always writes all four.
   */
  /**
   * True when a rider heals **the piece that acted** to full — The Yam's
   * (`WindfallGrantSpec.healFull`). Acted on by `pillageAt`.
   */
  healFull?: boolean;
  /**
   * Blows on the enemy towns near the occasion's hex — The Chevauchée's
   * (`WindfallGrantSpec.strike`). Struck by `pillageAt` through
   * `strikeTownsNear` (`combat.ts`), one entry a rider.
   */
  strikes?: { card: CardId; source: string; range: number; percent: number }[];
  /**
   * True when a rider throws an ungarrisoned enemy town beside the hex into
   * unrest — The Harrying's (`WindfallGrantSpec.unrestBeside`). Acted on by
   * `pillageAt`.
   */
  unrestBeside?: boolean;
  /**
   * True when a rider spreads the pillage to the enemy works beside the hex —
   * The Horde's (`WindfallGrantSpec.pillageBeside`). Acted on by `pillageAt`,
   * for the raid's own hex and never for the hexes it spreads to.
   */
  pillageBeside?: boolean;
  /**
   * **Lasting marks** a rider puts on the land of the town where the occasion
   * happened (`WindfallGrantSpec.mark`, Expansionist batch E3). Optional for
   * D3's four's reason. Delivered by `payWindfallGrants` through
   * `markTownLand` (`cities.ts`).
   */
  marks?: { card: CardId; source: string; mark: HexMarkId }[];
  /**
   * **Lasting marks** a rider puts on the six hexes around the occasion's hex
   * (`WindfallGrantSpec.markBeside`, Expansionist batch E9, The Marl Pits).
   * Optional for D3's four's reason. Delivered by `payWindfallGrants` through
   * `markHexesBeside` (`cities.ts`).
   */
  marksBeside?: { card: CardId; source: string; mark: HexMarkId }[];
  /**
   * True when a rider claims the unowned hexes beside the occasion's hex for
   * the nearest town (`WindfallGrantSpec.claimBeside`, Magisterial batch MG9,
   * The Landmark Bounds). Optional for D3's four's reason. Delivered by
   * `payWindfallGrants` through `claimUnownedBeside` (`cities.ts`).
   */
  claimBeside?: boolean;
  /**
   * **Citizens** a rider grants outright in the town the moment names
   * (`WindfallGrantSpec.citizens`, Expansionist batch E10, Veteran Colonies).
   * `amount` is already a whole number. Optional for D3's four's reason.
   * Delivered by `payWindfallGrants` through `settlePopulationWindfall`.
   */
  citizens?: { card: CardId; source: string; amount: number; townId: number }[];
  /**
   * **The radius of a heal and of a rank** a rider pays the empire's pieces
   * around the occasion's hex (`WindfallGrantSpec.healWithin` and
   * `rankWithin`, Dominion batch D8, The Soldiers' Share). The widest asked
   * wins. Delivered by `payWindfallGrants`, with the hex in hand.
   */
  nearbyHealing?: { range: number; amount: number }[];
  healWithin?: number;
  rankWithin?: number;
  /**
   * **Timed effects hung on the piece that acted** (`WindfallGrantSpec.
   * actorTimed`, Dominion batch D8, The Scourge of God). Acted on by the seam
   * that holds the piece, `pillageAt` today.
   */
  actorTimed?: {
    card: CardId;
    source: string;
    turns: number;
    effects: CardEffect[];
    renews?: true;
  }[];
  /**
   * **Great people a rider grants** (`WindfallGrantSpec.greatPerson`,
   * Scientific batch S8, The Invitations), one entry for each rider. Dealt by
   * `payWindfallGrants` through `grantGreatPersonOffer` (`greatPeople.ts`),
   * the routine a commission's great person uses. Optional for D3's four's
   * reason.
   */
  people?: { card: CardId; source: string; family: Family | 'any'; queueIfPending?: true }[];
  /** Every rider that touched this payout, for the announcement. */
  lines: { card: CardId; source: string; note: string }[];
  /**
   * The cards whose **once-a-turn** rider rode this payout, to be stamped when
   * it is delivered — Field Academies' first kill of the day.
   *
   * A list on the payout rather than a write inside the composition, and the
   * split is the whole of what makes the limiter honest: composing is not
   * spending. A seam that builds a payout and finds it empty has cost the card
   * nothing, and a limiter that charged for the asking would eat the day every
   * time a preview or a guard looked at the moment. So the composer names what
   * would be spent and `payWindfallGrants` — where a payout stops being a
   * preview — writes the stamp.
   */
  claims: CardId[];
}

/**
 * Which side the occasion was against, where an occasion has a side.
 *
 * Today one question and one asker: a `kill` and a `death` know whether the
 * piece that fell belonged to the wild, and a rider carrying `vsBarbarians`
 * fires only when it did (Border Ballads). Passed rather than derived, because
 * by the time the riders are composed the fallen piece is off the board — the
 * caller is the only thing that still knows.
 */
export interface WindfallOccasionFacts {
  /** A gold or faith purchase caused this spend or completion. */
  purchase?: boolean;
  /** A card treats this completion as a wonder without changing its building category. */
  countsAsWonder?: true;
  /** Number of ranks held when the unit retired. */
  ranks?: number;
  /** Named identity and recursion guard for a newly gained unit. */
  actorPerson?: GreatPersonId;
  /**
   * This empire bought the unit that acted (`Unit.bought`). `payBattleRiders`
   * writes it for a kill, off the unit that struck (The Condottieri).
   */
  actorBought?: true;
  unitCopy?: true;
  warDefender?: true;
  vsBarbarians?: boolean;
  /** The other unit's owner, captured before the unit leaves the board. */
  rivalId?: number;
  /**
   * **Whose piece did it** — the type of the unit whose act opened the occasion,
   * where one did.
   *
   * `vsBarbarians`' mirror and passed for its reason exactly: that one says who
   * was on the other side of the moment and this says who was on this one, and
   * by the time the riders are composed the fight is over and the board no
   * longer holds either. A `CardWindfallRiderEffect.class` is asked against it,
   * so the Pontic peltast mends on its own kills and on nobody else's.
   *
   * The **type** rather than the piece, because a filter is a fact about a row
   * (`UnitFilter`'s own rule) and the piece may already be off the board.
   * Absent on every occasion whose subject is a town rather than a soldier, and
   * a rider that asks for a filter and is handed no actor simply does not ride.
   */
  actor?: UnitTypeId;
  /**
   * The improvement a worker just laid down — carried only by the
   * `improvementBuilt` occasion and read by `CardWindfallRiderEffect.improvement`.
   * Since Magisterial batch MG8 the `greatPersonSpent` occasion carries the
   * work the person laid, if it laid one (`spendGreatPerson`).
   */
  improvement?: ImprovementId;
  /**
   * True when the town just taken held a wonder — The Empire's clause.
   *
   * `vsBarbarians`' sibling, passed for its reason exactly: the caller is the
   * only thing that still knows. A moment after the capture the stones are the
   * captor's own buildings and nothing can tell them from the ones he raised.
   */
  capturedWonder?: boolean;
  /**
   * True when the thing just finished was a **wonder** — Amanitore's clause.
   *
   * `capturedWonder`'s sibling and passed for its reason exactly: the caller is
   * the one thing holding the row it has realised, and a moment later a wonder
   * is simply one more entry in a town's `buildings` list. Carried only by the
   * completion occasions, so a rider asking for it on any other pays nothing.
   */
  wonder?: boolean;
  /**
   * The population the town **grew to** — First Fruits' first citizen.
   *
   * The two facts above are passed because the caller is the only thing that
   * still knows; this one is passed because the *payout* has no town at all.
   * `windfallPayout` is asked of an empire and an occasion, and a growth is the
   * one occasion whose whole subject is a single city — so the figure travels
   * as a fact about the occasion rather than as a city handed to a function
   * that would then have to decide what to do with one on a chop.
   *
   * Since Expansionist batch E2 more occasions carry it: the completions (the
   * town's size when the thing is finished, The Topping Out), the size record
   * (the new size, The Freedom of the City), the census (the empire's
   * citizens, The Tax Rolls) and a town's first joining to its capital (the
   * town's size, The Opening of the Roads). Since Devotion batch DV4 a season
   * started carries the citizens of the town it started in (the `rite`
   * occasion, The Psalter). Since Devotion batch DV5 the `found` occasion
   * carries the citizens the new town is founded with, founding riders
   * included (The Parishes' lump). Since Devotion batch DV6 the
   * `townConverted` occasion carries the citizens of the town that turned,
   * read when it turned (The Mass Baptisms).
   */
  population?: number;
  /**
   * The **family** of the great person who just acted — The Great Poets'
   * artists.
   *
   * Passed for `population`'s reason rather than for `capturedWonder`'s: the
   * payout is asked of an empire and an occasion, and an act's whole subject is
   * one piece which is consumed a moment later. Carried only by the
   * `greatPersonAct` occasion, so a rider asking for it on any other pays
   * nothing.
   */
  family?: Family;
  /**
   * The **combat strength** of the piece the occasion is about — The Art of
   * War's sword, Songs of the Fallen's dead.
   *
   * Passed for `population`'s reason rather than for `capturedWonder`'s: the
   * payout is asked of an empire and an occasion, and a soldier is neither. A
   * completion reads the roster's own figure and a battle reads the fallen
   * piece's, so the two say the same word about two different moments; an
   * occasion with no soldier in it carries nothing and a grant scaled by this
   * pays nought there, which is the silence every fact on this shape keeps.
   *
   * Since Dominion batch D8 a pillage carries the raider's own strength (The
   * Plunder Economy): its roster figure, its training stamp and its rank, read
   * by `pieceStrength` (`combat.ts`), the figure The Chevauchée's strike uses.
   */
  strength?: number;
  /**
   * The **coin that actually left the treasury** — Civic Receipts' share of what
   * the town paid for its roof.
   *
   * The purchase verb is the only place the figure is in hand: a price is
   * composed out of the row's cost, the empire's discounts and the bank it was
   * paid from, and a moment later the treasury simply holds less. Carried by the
   * `purchase` occasion, and since Commerce batch T5 by `tilePurchase` too (the
   * hex's price, Land Speculation).
   */
  gold?: number;
  /**
   * **The hex the occasion is about** (Commerce batch T5, Land Speculation):
   * the hex just bought, on the `tilePurchase` occasion. Read by
   * `CardWindfallRiderEffect.on`, which asks a tile test of it.
   *
   * Since Magisterial batch MG9 the `improvementBuilt` occasion carries the
   * hex the work now stands on (`payWorkLaidRiders`), for a worker's build
   * and a great person's work alike, so The Landmark Bounds can ask for a
   * great-person work there.
   */
  hex?: { col: number; row: number };
  /**
   * The **building** finished or bought, where the occasion is about one.
   *
   * `wonder`'s generalisation and the fact two filters read
   * (`buildingCategory`, `empireBuilding`): the seam is the one thing still
   * holding the row it has realised, and a moment later a Monument is one more
   * entry in a town's `buildings` list. It is the row rather than the shelf
   * because the shelf is a reading of the row and the marker is another —
   * carrying the id lets a filter added later ask a third question without a
   * third fact.
   */
  building?: BuildingId;
  /**
   * The **first-of-a-kind ledgers this occasion opened**, as `markFirst`
   * answered them at the seam.
   *
   * The one fact on this shape the caller *computes* rather than reports, and it
   * has to be: whether a thing was first is a contention the world settles
   * (`markFirst`, the one writer of `GameState.firsts`), and a card asking the
   * question for itself would be a second register beside the ledger. So the
   * seam marks, and hands down what it wrote; a rider naming a ledger this list
   * does not carry simply does not ride.
   *
   * An array in the order the seam marked them, never a set — the determinism
   * rule, and the shape of the loop is what the next reader copies.
   */
  firsts?: FirstKind[];
  /**
   * The hammers a captured town had put into the Magnum Opus, read before the
   * capture wiped its queue (Spolia). Filled by the two capture seams in
   * `combat.ts`.
   */
  opusProgress?: number;
  /**
   * True on a `death` when the piece lost was the one attacked, not an
   * attacker killed by the counter-blow (Songs of the Fallen).
   */
  defending?: boolean;
  /**
   * The rank just earned, on the `rankEarned` occasion (Up Through the Ranks'
   * Elite). Filled by `settleRanksEarned` (`cities.ts`), once for each rank.
   */
  rank?: RankId;
  /**
   * The technology just finished, on the `tech` occasion (Dominion batch D5):
   * The Armourers' Secret raises the units it unlocks. Filled by
   * `settleResearch` (`tech.ts`).
   */
  tech?: TechId;
  /**
   * The type of the unit just killed, on the `kill` occasion (Dominion batch
   * D5): Copying the Enemy. Filled by `applyCombat` (`combat.ts`) at each kill.
   */
  fallen?: UnitTypeId;
  /**
   * What this empire won in the war that just ended, on the `peace` occasion
   * (Dominion batch D6): the citizens of the towns it took by force and still
   * holds (War Reparations), and the other side's hexes it pillaged
   * (Danegeld). Filled by `settlePeacePair` (`diplomacy.ts`) from `warSpoils`.
   */
  takenPopulation?: number;
  hexesPillaged?: number;
  /**
   * The **town the occasion happened in**, where the seam knows one: the town
   * of this empire on whose hex the unit stood, on the `disband` occasion
   * (Dominion batch D7, filled by `applyDisbandUnit`), the town a great
   * person acted in (Expansionist batch E5, filled by `payActRiders`,
   * `greatPeople.ts`), and the town a season started in (Devotion batch DV4,
   * the `rite` occasion, filled by `payRiteRiders`, `religion.ts`). Read by
   * `CardWindfallRiderEffect.inTown`, and by a grant's `fromTowns` figure,
   * which leaves this town out. Since Devotion batch DV6 the `townConverted`
   * occasion carries the foreign town that turned (filled by
   * `drainConversions`, `religion.ts`), which `inTown` never admits because
   * the town is not this empire's.
   */
  townId?: number;
  /**
   * What the disbanded unit costs this empire to build now, on the `disband`
   * occasion (Dominion batch D7, The Legions' Labour). Absent for a unit raised
   * for free (`Unit.freeUpkeep`). Read by the `unitCost` measure.
   */
  unitCost?: number;
  buildingCost?: number;
  /** The city project a town just held, and what it costs there, on `projectHeld`. */
  project?: ProjectId;
  projectCost?: number;
  firstBuildingKind?: boolean;
  previousOwner?: number;
  /**
   * The science the technology just completed cost this empire, on the
   * `tech` occasion (Scientific batch S6, The Scholars' Fame): the folded
   * price `settleResearch` took from the pool (`ResearchPlan.cost`, the
   * triage's reading 39). Read by the `techCost` measure.
   */
  techCost?: number;
  /**
   * The culture this empire paid for the Order hand the moment is about, on
   * the `cardDrafted` occasion (Magisterial batch MG5, The Accessions Register;
   * the triage's reading 11). It is the hand's `OrderOffer.price`, read before
   * the pick removes the hand: `applyChooseOrder` hands it to `payCardDrafted`.
   * Absent for a free hand, which cost nothing. Read by the `handPrice` measure
   * and by a rider's `paidHand` filter.
   */
  handPrice?: number;
  /**
   * The production a levy paid, on the `levy` occasion (batch R1, The
   * Terraces of Moray): the hammers of a levy for production here, for the
   * Magnum Opus or for a world wonder. Filled by `levyAt` (`levies.ts`).
   * Absent for a levy that pays no production. Read by the `production`
   * measure.
   */
  production?: number;
  /**
   * The faith that left the bank, on the `faithSpent` occasion (batch R1,
   * The Pilgrim Staff). Filled by `spendFaith` (`state.ts`). Read by the
   * `faith` measure.
   */
  faith?: number;
  /**
   * True on the `rite` occasion when a kept rite earns its ten-turn credit and
   * no rite starts. Filled by `settleKeptRites` (`religion.ts`). Read by a
   * rider's `excludeKeptRites`.
   */
  keptRite?: true;
  /**
   * True on the `postEstablished` occasion when a trade route made the post.
   * Filled by `runPostEstablishments` (`trade.ts`). Read by a rider's `byRoute`.
   */
  byRoute?: true;
}


/**
 * Whether a composed payout would change anything at all — every list empty
 * and no heal — so a caller can skip the delivery without reading the lists
 * itself. Here rather than beside the caller because the renown list is one
 * of them, and the register (`test/sim/renown.test.ts`) keeps the readers of
 * that column to the files that own it: this module already composes the
 * figure, so the emptiness question is its to answer.
 */
export function windfallPayoutIsEmpty(payout: WindfallPayout): boolean {
  return (
    payout.grants.length === 0 &&
    payout.units.length === 0 &&
    !payout.healAll &&
    payout.timed.length === 0 &&
    payout.renown.length === 0 &&
    payout.healFull !== true &&
    (payout.strikes ?? []).length === 0 &&
    payout.unrestBeside !== true &&
    payout.pillageBeside !== true &&
    (payout.marks ?? []).length === 0 &&
    (payout.marksBeside ?? []).length === 0 &&
    payout.claimBeside !== true &&
    (payout.citizens ?? []).length === 0 &&
    (payout.techGrants ?? []).length === 0 &&
    !payout.orderDrafts && !payout.completeResearch && payout.capturedTechnology === undefined &&
    payout.freeDraft !== true &&
    !payout.freeRerolls && !payout.experienceAllMilitary &&
    !payout.nearbyHealing?.length &&
    (payout.healWithin ?? 0) <= 0 &&
    (payout.rankWithin ?? 0) <= 0 &&
    (payout.actorTimed ?? []).length === 0 &&
    (payout.people ?? []).length === 0 &&
    (payout.cards ?? []).length === 0 &&
    (payout.completeQueues ?? []).length === 0
  );
}

/**
 * Is the building a rider was told about of this kind? Asked of the town it stands
 * in where the moment names one (`countsAsCategory`), and of the row otherwise.
 */
function finishedIsOfKind(
  state: GameState,
  facts: WindfallOccasionFacts,
  id: BuildingId,
  category: BuildingCategory,
): boolean {
  const town = facts.townId === undefined ? undefined : cityById(state, facts.townId);
  return town === undefined ? isBuildingOfCategory(id, category) : countsAsCategory(state, town, id, category);
}

/**
 * **Does this building row pass one test of a rider's any-of filter?**
 * (Scientific batch S8, `CardWindfallRiderEffect.anyOf`.) Every field the test
 * carries must hold, each read as the rider's field of the same name reads it.
 */
export function buildingPassesTest(
  building: BuildingId,
  test: RiderBuildingTest,
  /** The kind test, for a caller with the town in hand (`countsAsCategory`). */
  ofKind: (category: BuildingCategory) => boolean = (category) => isBuildingOfCategory(building, category),
): boolean {
  if (test.building !== undefined && building !== test.building) return false;
  if (test.buildingCategory !== undefined && !ofKind(test.buildingCategory)) return false;
  if (test.empireBuilding !== undefined && isEmpireBuilding(building) !== test.empireBuilding) return false;
  if (test.publicWork === true && !isPublicWork(building)) return false;
  return true;
}

/**
 * Composes the printed number for one occasion. `base` is what the occasion
 * pays with no cards at all; pass 0 for an occasion that has no figure of its
 * own (a death, a kill, a capture) and read the grants.
 *
 * `baseHeal` is the same idea for the *other* thing an occasion can pay
 * (2026-08-28): hit points the act itself restores, before a single card has
 * spoken. A pillage pays `improvements.pillageHeal` to whoever struck the works
 * and Scorched Earth adds to that; both arrive in `payout.heal` as one figure,
 * for exactly the reason the gold does — **the printed number is composed here
 * or it is composed twice**. It is deliberately *not* a `lines` entry: `lines`
 * is the register of what the **cards** did, and an occasion's own figure has
 * never appeared there (`base` does not either).
 *
 * **Batch X restates Entry XVIII.5.** The rule was "one printed figure"; it is
 * now *one exact banked figure, printed rounded*. Base and every rider still
 * compose before anything is banked — that was always the whole point, and it is
 * why a rider is a percentage on a running total rather than a second payment —
 * but the composition no longer floors, so a fifth of a turn's science and half
 * again on a one-point trickle are paid rather than swallowed. The surface
 * rounds the answer (`src/sim/yieldFormat.ts`); the pool keeps it.
 */
export function windfallPayout(
  state: GameState,
  playerId: number,
  occasion: WindfallOccasion,
  base = 0,
  baseHeal = 0,
  facts: WindfallOccasionFacts = {},
  rng: Rng | 'fixedGrantsOnly' = state.rng,
): WindfallPayout {
  const payout: WindfallPayout = {
    amount: base,
    grants: [],
    heal: baseHeal,
    units: [],
    healAll: false,
    timed: [],
    renown: [],
    pressure: [],
    healFull: false,
    strikes: [],
    unrestBeside: false,
    pillageBeside: false,
    marks: [],
    lines: [],
    claims: [],
  };
  let percent = 0;
  // The era multiplier (Entry XXVIII). **One** factor however many riders ask
  // for it, which is Entry XVII's "additive within a stage, applied once" read
  // at this scale: two cards that each say "×your era" agree rather than
  // compounding into ×era². Computed before the walk so a rider's own grant can
  // use the same figure the occasion's payout does.
  const era = highestAge(playerById(state, playerId)?.techsResearched ?? []);
  // The slotted-Order multiplier (War Chief). `perAge`'s sibling and hoisted
  // beside it for the same reason: **one** factor however many riders ask for
  // it, and computed before the walk so a rider's own grant multiplies by the
  // same count the occasion's figure does. Zero is a real answer — an empire
  // with an empty council rides no harder — and it makes every figure on this
  // payout zero, which drops the lines rather than printing noughts.
  const slotted = filledOrderSlots(state, playerId);
  let ageMultiplied = false;
  let slotMultiplied = false;
  /**
   * **Does this rider ride this occasion?** — the whole of the narrowing, in one
   * predicate because it is asked twice.
   *
   * It is a closure rather than a block inside the walk because the occasion's
   * own figure has to be known *before* the grants are composed: Charcoal
   * Burners reads what a felling paid, and what a felling paid is the base with
   * every percentage rider already summed into it
   * (`docs/six-decks-first-cut.md`'s ruling on The Woodwrights). So the
   * percentages are folded in a pass of their own and the grants are composed in
   * the next, over the same set of riders — which only stays one set if there is
   * one place the set is decided.
   *
   * Pure, and it must be: the second pass asks the same question of the same
   * rider and has to get the same answer, so nothing here writes a stamp or a
   * line. `oncePerTurn` is read here and **claimed** in the walk below.
   */
  const rides = (effect: CardWindfallRiderEffect, card: CardId): boolean => {
    if (effect.occasion !== occasion) return false;
    // The Crowned Poets: only the project the row names.
    if (effect.project !== undefined && facts.project !== effect.project) return false;
    if (facts.warDefender && !effect.eitherSide && !effect.whenDefending) return false;
    // The Guarantor Powers: only a war that another empire declared.
    if (effect.whenDefending === true && facts.warDefender !== true) return false;
    // The Psalter and The Stational Masses: a rite as it starts, not its credit.
    if (effect.excludeKeptRites === true && facts.keptRite === true) return false;
    // The Silk Caravans: only a post a trade route made.
    if (effect.byRoute === true && facts.byRoute !== true) return false;
    // The Pinakes: only a charter technology.
    if (effect.charterTech === true && (facts.tech === undefined || !isCharterTech(facts.tech))) return false;
    // The Nestorian Missions: only a town that is not this empire's.
    if (effect.foreignTown === true) {
      const town = facts.townId === undefined ? undefined : cityById(state, facts.townId);
      if (town === undefined || town.ownerId === playerId) return false;
    }
    // The occasion narrowed by who was on the other side of it. A rider that
    // asks for the wild and did not get it is simply not on this payout — the
    // same reading `combatLine`'s conditions take, one system over.
    if (effect.vsBarbarians === true && facts.vsBarbarians !== true) return false;
    if (effect.grant?.unit === 'same' && facts.unitCopy === true) return false;
    if (effect.vsFewerTechs === true) {
      const owner = playerById(state, playerId);
      const rival = facts.rivalId === undefined ? undefined : playerById(state, facts.rivalId);
      if (!owner || !rival || rival.barbarian || techsKnownCount(rival) >= techsKnownCount(owner)) return false;
    }
    // The same narrowing from the other side: the Pontic peltast mends on the
    // kills **it** made. An occasion with no actor at all never satisfies it,
    // which is what keeps a row written onto a growth silent rather than
    // universal — `atPopulation`'s bargain, one fact over.
    if (effect.class !== undefined) {
      if (facts.actor === undefined) return false;
      if (!unitMatches(facts.actor, effect.class)) return false;
    }
    // The same narrowing, one fact over: The Empire pays for a town with a
    // wonder in it and not for a town.
    if (effect.capturedWonder === true && facts.capturedWonder !== true) return false;
    // And the third: First Fruits pays for the citizen that makes a town two
    // people, not for a citizen. An occasion that carries no population at all
    // never satisfies it, which is what keeps a row written onto the wrong
    // occasion silent rather than universal.
    if (effect.atPopulation !== undefined && facts.population !== effect.atPopulation) return false;
    // The Devshirme: a town of at least this size.
    if (effect.populationAtLeast !== undefined && (facts.population ?? 0) < effect.populationAtLeast) return false;
    // And the fourth: Amanitore pays for a wonder raised, not for a granary.
    // An occasion that carries no such fact never satisfies it.
    if (effect.wonder === true && facts.wonder !== true && facts.countsAsWonder !== true) return false;
    // And its opposite (batch R1, The Apprentices): a building that is neither
    // a world wonder nor the Magnum Opus. Asked of the row that was finished,
    // so a moment that names no building never satisfies it.
    if (effect.exceptWonders === true) {
      if (facts.building === undefined) return false;
      if (isWonder(facts.building) || buildingDef(facts.building).endsTheGame === true) return false;
    }
    // And the fifth: The Great Poets pay for an artist's afternoon, not for a
    // general's. An occasion that carries no family never satisfies it.
    if (effect.family !== undefined && facts.family !== effect.family) return false;
    // The town the occasion happened in (Dominion batch D7, the disband
    // occasion; Expansionist batch E5, a great person's act): one of this
    // empire's towns, and, with a scope, one the scope admits. An occasion that
    // names no town never satisfies it.
    if (effect.inTown !== undefined) {
      const town = facts.townId === undefined ? undefined : cityById(state, facts.townId);
      if (town === undefined || town.ownerId !== playerId) return false;
      if (effect.inTown !== true && !cityScopeAdmits(state, town, effect.inTown, playerId)) return false;
    }
    // And the sixth and seventh, both asked of the **row that was finished or
    // bought**: Master Masons pay for a wall and Learned Commissions for one of
    // the realm's great houses. Read off the row rather than off two more facts,
    // for `WindfallOccasionFacts.building`'s stated reason — the shelf and the
    // marker are two readings of one thing the seam already handed over.
    if (effect.buildingCategory !== undefined) {
      if (facts.building === undefined) return false;
      if (!finishedIsOfKind(state, facts, facts.building, effect.buildingCategory)) return false;
    }
    if (effect.empireBuilding !== undefined) {
      if (facts.building === undefined) return false;
      if (isEmpireBuilding(facts.building) !== effect.empireBuilding) {
        return false;
      }
    }
    // The Dedications (Scientific batch S8, the triage's reading 36): the row
    // finished passes at least one of the tests, so a building in two of the
    // named classes pays once.
    if (effect.anyOf !== undefined) {
      const finished = facts.building;
      if (finished === undefined) return false;
      const ofKind = (category: BuildingCategory): boolean => finishedIsOfKind(state, facts, finished, category);
      if (!effect.anyOf.some((test) => buildingPassesTest(finished, test, ofKind))) return false;
    }
    // And the widest of the three, asked of the same fact (batch C3): Civic
    // Receipts pays for a roof and not for a soldier. It is a real narrowing
    // rather than a no-op because the purchase occasion covers both, and it
    // carries no `building` on the unit half.
    if (effect.oncePerBuildingKind && !facts.firstBuildingKind) return false;
    if (effect.anyBuilding === true && facts.building === undefined) return false;
    // The Flood Festival pays for burned country and not for a farm. Only the
    // `improvementBuilt` occasion carries the fact, so the filter is silent
    // everywhere else.
    if (effect.improvement !== undefined && facts.improvement !== effect.improvement) return false;
    // And the eighth, asked of the **world's ledger** rather than of a fact: the
    // seam has already written down what was first (`markFirst`) and handed the
    // answer down, so this is the card asking and never the card deciding.
    if (effect.first !== undefined && !(facts.firsts ?? []).includes(effect.first)) return false;
    // **The day already spent.** Field Academies' first kill of the turn, read
    // off an absolute stamp — the rider is dropped while the card's last ride is
    // this turn, and a turn arriving is the whole of the reset. Nothing here
    // writes: composing is not spending, and the stamp is `payWindfallGrants`'
    // to make (see `CardWindfallRiderEffect.oncePerTurn`).
    if (effect.oncePerTurn === true && riderRodeThisTurn(state, playerId, card)) return false;
    // **The wider window** (Dominion batch D5, The New Code's ten turns): the
    // same stamp, compared over more turns.
    if (
      effect.oncePerTurns !== undefined &&
      riderRodeWithin(state, playerId, card, Math.max(1, Math.floor(effect.oncePerTurns)))
    ) {
      return false;
    }
    // Copying the Enemy (Dominion batch D5): the unit just killed is one this
    // empire cannot build yet. Only the `kill` occasion carries the fallen
    // unit, so the filter is silent elsewhere.
    // The Condottieri: the unit that acted is one this empire bought.
    if (effect.bought === true && facts.actorBought !== true) return false;
    if (effect.fallenUnbuilt === true) {
      if (facts.fallen === undefined) return false;
      if (unbuiltTechFor(state, playerId, facts.fallen) === null) return false;
    }
    // Greek Fire (Scientific batch S3): the unit gained is one no empire this
    // one has met can build (the triage's reading 45). A unit completion
    // names the unit gained as its actor.
    if (effect.unbuildableByMet === true) {
      if (facts.actor === undefined) return false;
      if (!unitAheadOfMet(state, playerId, facts.actor)) return false;
    }
    // The New Code (Dominion batch D5): a free draft rides only when it can
    // open, so the ten-turn stamp is not written for a draft that never came
    // (the triage's reading 16).
    if (effect.grant?.freeDraft === true && !freeDraftCanOpen(state, playerId)) return false;
    // Songs of the Fallen: a loss counts only when the piece was defending.
    if (effect.defending === true && facts.defending !== true) return false;
    // Rank filters read the rank earned or the rank of the unit that died.
    if (effect.rank !== undefined && facts.rank !== effect.rank) return false;
    // Veteran Colonies (the ruling of 2026-12-03): only a unit that holds a
    // rank retires for the reward. The disband moment carries the ranks.
    if (effect.ranked === true && !((facts.ranks ?? 0) > 0)) return false;
    // The Coming of the Water pays for an Aqueduct and not for a granary
    // (Expansionist batch E3). Only a completion carries the row it finished.
    if (effect.buildingSupplies !== undefined) {
      const town = facts.hex && cityAt(state, facts.hex.col, facts.hex.row);
      if (!town || !facts.building || !buildingSupplies(state, town, facts.building, effect.buildingSupplies)) return false;
    }
    if (effect.building !== undefined && facts.building !== effect.building) return false;
    // Land Speculation pays for a hex with a resource on it (Commerce batch
    // T5). The tile test is asked of the hex the moment names, with this
    // empire's ground facts, so a resource test sees only a resource the
    // empire can name. An occasion that names no hex never satisfies it.
    if (effect.on !== undefined && !occasionHexPasses(state, playerId, effect.on, facts.hex)) {
      return false;
    }
    // The Last Commission (Magisterial batch MG8, the triage's reading 21):
    // the rider pays only while one of this empire's towns raises the Magnum
    // Opus. Asked of the board now, through the reading a `toOpus` grant lands
    // by, so the rider never banks its production toward an Opus not begun.
    if (effect.whileRaisingOpus === true && opusCityOf(state, playerId) === null) return false;
    if (effect.whileFundingGreatWork === true && (!greatWorkOpen(state) || !citiesOf(state, playerId).some(city => city.queue[0]?.kind === 'project' && projectDef(city.queue[0].id).greatWork))) return false;
    // `paidHand` (Magisterial batch MG10): the rider pays only for a hand the
    // seat paid culture for. A free hand carries no price, and neither does a
    // moment that names no hand.
    if (effect.paidHand === true && !((facts.handPrice ?? 0) > 0)) return false;
    return true;
  };
  // **The occasion's own figure, folded first.** The percentages sum and apply
  // once (Entry XVII at this scale) and the result is what a grant scaled by
  // `'payout'` reads — so The Woodwrights' doubled chop pays Charcoal Burners a
  // doubled tithe, which is the design doc's own ruling on the pair. Nothing is
  // banked here; this is still the one composition Entry XVIII.5 asks for.
  //
  // **The rises of a tier-26 government** (batch G1) join here too: a seated card
  // of the type adds its own percentage and the rise of it, so the summed share
  // is still applied once. `riseOn` is the one reading the walk below asks again.
  const raises = cardTypeRaises(state, playerId);
  const riseOn = (card: CardId, figure: number): { raise: CardTypeRaise; extra: number } | null => {
    if (raises.size === 0) return null;
    const raise = raises.get(card);
    if (raise === undefined) return null;
    const extra = cardTypeRaise(figure, raise.percent);
    return extra === 0 ? null : { raise, extra };
  };
  // A yield grant's rise is its own grant, beside the card's, on the same
  // delivery. A grant paid once for each citizen of a town is not raised: the
  // delivery resolves that figure (see `CARD_TYPE_RAISED_KINDS`).
  const pushGrantRise = (card: CardId, grant: WindfallGrantSpec, voice: CityYieldKey, amount: number): void => {
    const rise = riseOn(card, amount);
    if (rise === null) return;
    const named = raiseLabel(rise.raise, card);
    payout.grants.push({ card: rise.raise.card, source: named, yield: voice, amount: rise.extra, ...deliveryOf(grant) });
    payout.lines.push({ card: rise.raise.card, source: named, note: `${signed(rise.extra)} ${voice}` });
  };
  let percentTotal = 0;
  for (const { card, effect } of effectsOfKind(state, playerId, 'windfallRider')) {
    if (!rides(effect, card)) continue;
    percentTotal += effect.percent ?? 0;
    percentTotal += riseOn(card, effect.percent ?? 0)?.extra ?? 0;
  }
  const paid = percentTotal !== 0 && base !== 0 ? (base * (100 + percentTotal)) / 100 : base;
  // **Vae Victis** (Dominion batch D6): on a capture, an Order's riders pay
  // their yields, their renown and their faith pressed this many times over. A
  // Doctrine's rider is not scaled, and neither is anything that is not a
  // figure: a timed effect, a unit, a heal, a free draft (the triage's reading
  // 6). The card is named once on the payout's lines, when it scaled something.
  const captureAmplifiers = occasion === 'capture' ? amplifierRows(state, playerId, 'captureRewards') : [];
  const purchaseAmplifiers = isPurchaseOccasion(occasion, facts.purchase)
    ? effectsOfKind(state, playerId, 'cardYieldAmplifier').filter(row => row.effect.reads === 'purchaseOrders')
    : [];
  const purchaseBonus = purchaseAmplifiers.reduce((sum, row) => sum + (row.effect.percent ?? 0), 0) / 100;
  let purchaseBoosted = false;
  const captureBoost = 1 + captureAmplifiers.reduce((sum, row) => sum + row.percent, 0) / 100;
  let captureBoosted = false;
  const boostFor = (card: CardId): number => {
    if (purchaseBonus > 0 && isOrderId(card)) {
      purchaseBoosted = true;
      return 1 + purchaseBonus;
    }
    if (captureBoost === 1 || isDoctrineId(card)) return 1;
    captureBoosted = true;
    return captureBoost;
  };
  // **Harry the Border** (Dominion batch D12, the triage's reading 2): on a
  // pillage by a piece the row admits, every yield the raid pays is raised by
  // the share. That is the base plunder and each rider's yield grant,
  // Doctrines included, each applied once, after the riders' own percentages.
  // Renown, faith pressed, heals and everything that is not a yield stay as
  // they are. The card is named once on the payout's lines, when it raised
  // something.
  const pillageAmplifiers =
    occasion === 'pillage' ? amplifierRows(state, playerId, 'pillageRewards', facts.actor) : [];
  const pillageBoost = 1 + pillageAmplifiers.reduce((sum, row) => sum + row.percent, 0) / 100;
  let pillageBoosted = false;
  const yieldBoost = (): number => {
    if (pillageBoost === 1) return 1;
    pillageBoosted = true;
    return pillageBoost;
  };
  // **The Age of Reason** (Scientific batch S6, the `techCountsTwice` rule):
  // on the `tech` occasion an Order's rider rides once for each time the
  // empire's Orders count the technology, so each of its grants is paid that
  // many times. Only the grants repeat. A rider's percentage and its era and
  // council notes are read on the first round alone, and a once-a-turn rider
  // rides once, because its limit is a promise about the turn. Every other
  // occasion, and every rider that is not an Order's, rides once.
  const riders = effectsOfKind(state, playerId, 'windfallRider');
  const orderRounds = occasion === 'tech' ? techCountsFor(state, playerId) : 1;
  const walk: { row: (typeof riders)[number]; round: number }[] = [];
  for (const row of riders) {
    const limited = row.effect.oncePerTurn === true || row.effect.oncePerTurns !== undefined;
    const rounds = !limited && isOrderId(row.card) ? orderRounds : 1;
    for (let round = 0; round < rounds; round++) walk.push({ row, round });
  }
  for (const {
    row: { source, card, effect },
    round,
  } of walk) {
    if (!rides(effect, card)) continue;
    if (
      (effect.oncePerTurn === true || effect.oncePerTurns !== undefined) &&
      !payout.claims.includes(card)
    ) {
      payout.claims.push(card);
    }
    if (effect.perAge === true) {
      ageMultiplied = true;
      if (era > 1 && round === 0) payout.lines.push({ card, source, note: `×${era} (Æra ${eraNumeral(era)})` });
    }
    if (effect.perSlottedOrder === true) {
      slotMultiplied = true;
      // Noted only when it *changes* the figure, which is `perAge`'s rule for
      // Æra I exactly: a ×1 is not news, and a ×0 has already deleted every
      // line it would have annotated.
      const orders = slotted === 1 ? 'Order' : 'Orders';
      if (slotted > 1 && round === 0) {
        payout.lines.push({ card, source, note: `×${slotted} (slotted ${orders})` });
      }
    }
    if (effect.percent !== undefined && round === 0) {
      const share = effect.percent;
      if (share !== 0) {
        percent += share;
        payout.lines.push({ card, source, note: `${share > 0 ? '+' : ''}${share}%` });
        const rise = riseOn(card, share);
        if (rise !== null) {
          percent += rise.extra;
          payout.lines.push({ card: rise.raise.card, source: raiseLabel(rise.raise, card), note: `+${rise.extra}%` });
        }
      }
    }
    const grant = effect.grant;
    if (!grant) continue;
    if (grant.experienceAllMilitary) {
      const amount = grant.experienceAllMilitary * boostFor(card);
      payout.experienceAllMilitary = (payout.experienceAllMilitary ?? 0) + amount;
      payout.lines.push({ card, source, note: `military units gain ${amount} experience` });
    }
    if (grant.lastingTownYieldsPerRank && facts.ranks && facts.townId !== undefined) {
      for (const voice of VOICES) {
        const amount = (grant.lastingTownYieldsPerRank[voice] ?? 0) * facts.ranks * boostFor(card);
        if (!amount) continue;
        payout.grants.push({ card, source, yield: voice, amount, permanentTownYield: true });
        payout.lines.push({ card, source, note: `town gains ${amount} ${voice} each turn` });
      }
    }
    if (grant.orderDraft) {
      payout.orderDrafts = (payout.orderDrafts ?? 0) + 1;
      payout.lines.push({ card, source, note: 'grants an Order hand' });
    }
    if (grant.completeResearch && playerById(state, playerId)?.researching) {
      payout.completeResearch = true;
      payout.lines.push({ card, source, note: 'completes current research' });
    }
    if (grant.capturedTechnology && facts.previousOwner !== undefined) {
      const player = playerById(state, playerId)!;
      const owner = playerById(state, facts.previousOwner);
      const gap = owner ? ordinaryTechGap(player, [owner]) : [];
      const price = (id: TechId) => foldTechCost(explainTechCost(state, player, id));
      const tech = gap.sort((left, right) => price(left) - price(right))[0];
      if (tech !== undefined) {
        payout.capturedTechnology = tech;
        payout.lines.push({ card, source, note: `learns ${techDef(tech).name}` });
        continue;
      }
    }
    // The Devshirme: a card from the former owner's decks. Drawn here for
    // `randomMilitary`'s reason below, so the payout is decided before anything
    // is paid. An empty bag uses no roll and pays nothing.
    if (grant.cardFromFormerOwner === true && facts.previousOwner !== undefined && rng !== 'fixedGrantsOnly') {
      const taker = playerById(state, playerId);
      const order = taker === undefined ? undefined : drawFormerOwnerCard(state, taker, facts.previousOwner);
      if (order !== undefined) {
        (payout.cards ??= []).push({ card, source, order });
        payout.lines.push({ card, source, note: `you gain the card ${orderDef(order).name}` });
      }
    }
    // The Registan: the towns it reaches, read now, before anything is paid.
    if (grant.completeQueues !== undefined) {
      const scope = grant.completeQueues;
      const townIds = citiesOf(state, playerId)
        .filter((town) => cityScopeAdmits(state, town, scope, playerId))
        .map((town) => town.id);
      if (townIds.length > 0) (payout.completeQueues ??= []).push({ card, townIds });
    }
    if (grant.heal !== undefined) {
      const heal = grant.heal;
      if (heal !== 0) {
        payout.heal += heal;
        payout.lines.push({ card, source, note: `heals ${heal}` });
      }
    }
    if (grant.healAll === true) {
      payout.healAll = true;
      payout.lines.push({ card, source, note: 'your units are healed' });
    }
    // Dominion batch D3: the acting piece healed whole (The Yam), a blow on
    // the towns near the hex (The Chevauchée), unrest beside it (The
    // Harrying) and the pillage spread to the works beside it (The Horde).
    // Composed here with everything else and acted on by the seam that holds
    // the piece and the hex (`pillageAt`).
    if (grant.healFull === true) {
      payout.healFull = true;
      payout.lines.push({ card, source, note: 'healed fully' });
    }
    if (grant.strike !== undefined && grant.strike.percent > 0 && grant.strike.range > 0) {
      (payout.strikes ??= []).push({
        card,
        source,
        range: grant.strike.range,
        percent: grant.strike.percent,
      });
      payout.lines.push({ card, source, note: 'strikes the enemy towns nearby' });
    }
    if (grant.unrestBeside === true) {
      payout.unrestBeside = true;
      payout.lines.push({ card, source, note: 'stirs unrest beside the hex' });
    }
    if (grant.pillageBeside === true) {
      payout.pillageBeside = true;
      payout.lines.push({ card, source, note: 'burns the works beside the hex' });
    }
    // Expansionist batch E3: a lasting mark on the town's land. No figure, so
    // the era and the council multiply nothing here.
    if (grant.mark !== undefined) {
      (payout.marks ??= []).push({ card, source, mark: grant.mark });
      payout.lines.push({ card, source, note: 'marks the city’s land for good' });
    }
    // Expansionist batch E9, The Marl Pits: a lasting mark on the hexes around
    // the moment's hex. No figure, as above.
    if (grant.markBeside !== undefined) {
      (payout.marksBeside ??= []).push({ card, source, mark: grant.markBeside });
      payout.lines.push({ card, source, note: 'marks the land beside it for good' });
    }
    // Magisterial batch MG9, The Landmark Bounds: the unowned hexes around the
    // moment's hex join the nearest town. No figure, as above, and two riders
    // that both claim make one claim.
    if (grant.claimBeside === true) {
      payout.claimBeside = true;
      payout.lines.push({ card, source, note: 'claims the unowned land beside it' });
    }
    // Expansionist batch E10, Veteran Colonies: citizens in the town the moment
    // names. The grant does not ask for the unit's cost, so a unit raised for
    // free gives a citizen too. The player should not have to remember which
    // units were free (the user's change to the triage's reading 25,
    // 2026-10-23). The era and the council multiply the figure as they
    // multiply renown; a citizen is whole, so the figure is rounded down.
    //
    // Batch DT13, The Censors: `toEveryTown` pays each town the field admits, so
    // a census, which names no town, can pay it. Puppets are towns the seat
    // holds, so they gain too. One note for the card, however many towns gain.
    if (grant.citizens !== undefined && grant.citizens > 0) {
      const named = facts.townId === undefined ? undefined : cityById(state, facts.townId);
      const towns =
        grant.toEveryTown !== undefined || grant.toCapital === true
          ? grantTowns(state, playerId, grant).filter((town) => grant.otherTownsOnly !== true || town.id !== facts.townId)
          : named !== undefined && named.ownerId === playerId
            ? [named]
            : [];
      const amount = Math.floor(
        grant.citizens *
          (effect.perAge === true ? era : 1) *
          (effect.perSlottedOrder === true ? slotted : 1) *
          boostFor(card),
      );
      if (amount > 0 && towns.length > 0) {
        for (const town of towns) (payout.citizens ??= []).push({ card, source, amount, townId: town.id });
        const people = `+${amount} ${amount === 1 ? 'citizen' : 'citizens'}`;
        payout.lines.push({
          card,
          source,
          note: grant.toEveryTown === undefined ? people : `${people} in ${towns.length} cities`,
        });
      }
    }
    // Dominion batch D8: the heal and the rank around the hex (The Soldiers'
    // Share), and the timed effects hung on the piece that acted (The Scourge
    // of God). No figure, so the era and the council multiply nothing here.
    if (grant.healNearby) {
      (payout.nearbyHealing ??= []).push(grant.healNearby);
      payout.lines.push({ card, source, note: `heals your units within ${grant.healNearby.range} hexes by ${grant.healNearby.amount} health` });
    }
    if (grant.healWithin !== undefined && grant.healWithin > 0) {
      payout.healWithin = Math.max(payout.healWithin ?? 0, grant.healWithin);
      payout.lines.push({ card, source, note: `heals your units within ${grant.healWithin} hexes` });
    }
    if (grant.rankWithin !== undefined && grant.rankWithin > 0) {
      payout.rankWithin = Math.max(payout.rankWithin ?? 0, grant.rankWithin);
      payout.lines.push({ card, source, note: `raises your units within ${grant.rankWithin} hexes a rank` });
    }
    if (grant.actorTimed !== undefined && grant.actorTimed.effects.length > 0) {
      const turns = Math.max(1, grant.actorTimed.turns);
      (payout.actorTimed ??= []).push({
        card,
        source,
        turns,
        effects: grant.actorTimed.effects,
        ...(grant.actorTimed.renews === true ? { renews: true as const } : {}),
      });
      payout.lines.push({ card, source, note: `on the unit, for ${turns} turns` });
    }
    if (grant.timed !== undefined && grant.timed.effects.length > 0) {
      // The *turns* are the card's own and the effects travel untouched:
      // `timedLive` reads them the way it reads a rite's, because a bill is a
      // bill.
      const turns = Math.max(1, grant.timed.turns);
      payout.timed.push({
        card,
        source,
        turns,
        effects: grant.timed.effects,
        ...(grant.timed.renews === true ? { renews: true as const } : {}),
      });
      // A window says so, because "for 5 turns" and "for 5 turns, again"
      // promise different things to a player reading the announcement.
      payout.lines.push({
        card,
        source,
        note: grant.timed.renews === true ? `for ${turns} turns from now` : `for ${turns} turns`,
      });
    }
    // Scientific batch S8, The Invitations: a great person, dealt later by
    // `payWindfallGrants`. A person is not a figure, so the era and the
    // council multiply nothing here.
    if (grant.greatPerson !== undefined) {
      (payout.people ??= []).push({ card, source, family: grant.greatPerson,
        // The Magistri Militum's general waits its turn too, so a commission met
        // while another offer is open still gives one.
        ...(effect.oncePerBuildingKind || occasion === 'commissionMet' ? { queueIfPending: true as const } : {}),
      });
      payout.lines.push({
        card,
        source,
        note: grant.greatPerson === 'any' ? 'a great person' : `a great ${grant.greatPerson}`,
      });
    }
    // Since Dominion batch D6 a renown grant may be a share of the moment, as a
    // yield grant may (Looted Art's works and wonders). A moment that does not
    // carry the measure pays no renown.
    const renownMeasure =
      grant.fromOccasion === undefined ? 1 : occasionMeasure(grant.fromOccasion, paid, facts);
    if (grant.renown !== undefined && grant.renown !== 0 && renownMeasure !== undefined) {
      // Multiplied by the era and by the council exactly as a yield grant is —
      // two independent facts about the payout, composing as a product — and
      // composed here so the announcement and the pool see one figure.
      const base = grant.renown * renownMeasure;
      const multiplier =
        // `whole` rounds the share down, as it does for a yield (The Crowned
        // Poets pays the same figure in both).
        (grant.whole === true ? Math.floor(base) : base) *
        (effect.perAge === true ? era : 1) *
        (effect.perSlottedOrder === true ? slotted : 1) *
        boostFor(card);
      // An extra turn repeats each recurring family feed. It excludes one-time rewards.
      const feeds = grant.fromRate === 'renownPerTurn'
        ? explainRenown(state, playerId).filter((line) => line.perTurn)
        : [{ family: grant.renownFamily, amount: 1 }];
      for (const feed of feeds) {
        const amount = feed.amount * multiplier;
        if (amount === 0) continue;
        const family = feed.family;
        payout.renown.push({
          card,
          source,
          amount,
          ...(family ? { family } : {}),
        });
        payout.lines.push({ card, source, note: `${signed(amount)} renown` });
        // **A tier-26 government's rise** (batch R1): its own renown grant,
        // beside the card's, for the same family.
        const rise = riseOn(card, amount);
        if (rise !== null) {
          const named = raiseLabel(rise.raise, card);
          payout.renown.push({
            card: rise.raise.card,
            source: named,
            amount: rise.extra,
            ...(family ? { family } : {}),
          });
          payout.lines.push({ card: rise.raise.card, source: named, note: `${signed(rise.extra)} renown` });
        }
      }
    }
    // Since Devotion batch DV5 a lump may be a share of the moment too, as
    // renown may: The Parishes presses for each citizen of the town just
    // founded. A moment that does not carry the measure presses nothing.
    const pressureMeasure =
      grant.fromOccasion === undefined ? 1 : occasionMeasure(grant.fromOccasion, paid, facts);
    if (grant.pressure !== undefined && grant.pressure.amount !== 0 && pressureMeasure !== undefined) {
      // Multiplied by the era and by the council exactly as a yield grant is,
      // for that grant's reason: one printed figure, composed before anything is
      // banked. The *range* is not multiplied — it is a distance the row names
      // and not a payout.
      const amount =
        grant.pressure.amount *
        pressureMeasure *
        (effect.perAge === true ? era : 1) *
        (effect.perSlottedOrder === true ? slotted : 1) *
        boostFor(card);
      if (amount !== 0) {
        // A majority lump (batch DT14, The Ribats) is sized by `pressLump` when it
        // lands, so its line names what it does and not a figure.
        const majority = grant.pressure.majority === true;
        payout.pressure.push({
          card,
          source,
          amount,
          range: grant.pressure.range,
          ...(majority ? { majority: true as const } : {}),
        });
        payout.lines.push({
          card,
          source,
          note: majority ? 'the town converts' : `${signed(amount)} faith pressed`,
        });
      }
    }
    if (grant.unit === 'randomMilitary') {
      // Drawn here, delivered later. `randomMilitary` is "one of the soldiers
      // this empire could raise today", which is what makes the gift keep pace
      // with the tree; the draw is `state.rng`, so a replay lands the same
      // spearman. A realm that can raise nothing at all is gifted nothing, and
      // says so by leaving the list empty.
      const roster = buildableMilitary(state, playerId);
      if (roster.length > 0 && rng !== 'fixedGrantsOnly') {
        const type = roster[Math.min(roster.length - 1, Math.floor(nextFloat(rng) * roster.length))]!;
        payout.units.push({ card, source, type, ...deliveryOf(grant),
          ...(grant.unitRank ? { rank: grant.unitRank } : {}),
          ...(facts.unitCopy === true ? { unitCopy: true as const } : {}),
        });
        payout.lines.push({ card, source, note: `a ${unitDef(type).name} joins you` });
      }
    } else if (grant.unit !== undefined) {
      // Dominion batch D5's two kinds, named here so the lines say which unit
      // and decided before anything is delivered: the best melee unit this
      // empire can build now, or each military unit the technology on the
      // occasion unlocks. No randomness.
      //
      // `unitCount` raises more than one, once for each item its count finds
      // (The Guarantor Powers: two for each independent town this empire is the
      // patron of).
      const copies =
        grant.unitCount === undefined
          ? 1
          : grant.unitCount * (grant.perCount === undefined ? 1 : grantCountHelpings(state, playerId, card, grant.perCount));
      if (copies > 0) {
        for (const type of grantedUnitTypes(state, playerId, grant.unit, facts)) {
          for (let copy = 0; copy < copies; copy++) {
            payout.units.push({ card, source, type, ...deliveryOf(grant),
              ...(grant.unitRank ? { rank: grant.unitRank } : {}),
              ...(grant.unit === 'same' ? { unitCopy: true as const, person: facts.actorPerson } : {}),
              ...(facts.unitCopy === true ? { unitCopy: true as const } : {}),
            });
          }
          const name = unitDef(type).name;
          payout.lines.push({ card, source, note: copies === 1 ? `a ${name} joins you` : `${copies} units join you: ${name}` });
        }
      }
    }
    // Copying the Enemy (Dominion batch D5): science toward the technology
    // that unlocks the unit just killed, a share of its cost.
    if (grant.towardFallenTech !== undefined && facts.fallen !== undefined) {
      const tech = unbuiltTechFor(state, playerId, facts.fallen);
      const learner = playerById(state, playerId);
      if (tech !== null && learner !== undefined) {
        // A share of what the technology costs **this** empire, the price it
        // would pay (`foldTechCost`, Scientific batch S0), never the row's bare
        // column figure.
        const price = foldTechCost(explainTechCost(state, learner, tech));
        const amount = Math.floor((price * grant.towardFallenTech) / 100);
        if (amount > 0) {
          (payout.techGrants ??= []).push({ card, source, tech, amount });
          payout.lines.push({ card, source, note: `+${amount} science toward ${techDef(tech).name}` });
        }
      }
    }
    // The New Code (Dominion batch D5): an Order draft opens at once.
    if (grant.freeRerolls) {
      payout.freeRerolls = (payout.freeRerolls ?? 0) + grant.freeRerolls;
      payout.lines.push({ card, source, note: `+${grant.freeRerolls} free rerolls` });
    }
    if (grant.freeDraft === true) {
      payout.freeDraft = true;
      payout.lines.push({ card, source, note: 'an Order draft opens' });
    }
    if (grant.yield !== undefined && grant.amount !== undefined) {
      // Food or hammers with no town to land in pay nothing and print nothing
      // (Dominion batch D3): Armoury Guilds in an empire with no Armoury, or
      // The Plunder Trains in one with no capital. Asked here so the payout's
      // lines say only what `payWindfallGrants` will deliver.
      if (!grantHasTown(state, playerId, grant)) continue;
      // **A figure quoted in turns** — The Lyceum's extra turn of culture. The
      // rate is read here, with every other figure on this payout, because Entry
      // XVIII.5's whole rule is that the number is composed once before anything
      // is banked: a preview that quoted one turn and a settlement that read the
      // rate again would be two answers to one sentence. Asked lazily, so an
      // occasion no such rider names never sweeps the empire's books.
      // **A figure read off the empire's other towns** (Expansionist batch E5,
      // The Master of Works): `amount` times the production per turn of each
      // other town the scope admits. Composed here with every other figure.
      if (grant.fromTowns !== undefined) {
        const amount =
          grant.amount * townsProduction(state, playerId, grant.fromTowns, facts.townId) * boostFor(card) * yieldBoost();
        if (amount !== 0) {
          payout.grants.push({ card, source, yield: grant.yield, amount, ...deliveryOf(grant) });
          payout.lines.push({ card, source, note: `${signed(amount)} ${grant.yield}` });
          pushGrantRise(card, grant, grant.yield, amount);
        }
        continue;
      }
      if (grant.fromRate !== undefined) {
        const turns = grant.amount;
        const rate = rateOf(state, playerId, grant.fromRate, foldEmpireRates(state, playerId));
        // **Exact** since batch X (Entry XVIII.5 restated: composed exactly,
        // banked exactly, rounded only where it is printed). It used to floor,
        // which quietly paid nothing at all for The Natural Philosophers' fifth
        // of a turn in an empire making four science.
        const amount = turns * rate * boostFor(card) * yieldBoost();
        if (amount !== 0) {
          payout.grants.push({ card, source, yield: grant.yield, amount, ...deliveryOf(grant) });
          payout.lines.push({ card, source, note: `${signed(amount)} ${grant.yield}` });
          pushGrantRise(card, grant, grant.yield, amount);
        }
        continue;
      }
      // **A figure quoted as a share of the moment itself** — Triumphs' ten
      // times a sacked town's people, Charcoal Burners' fifth of the timber.
      //
      // `fromRate`'s sibling and read here for that clause's reason exactly:
      // Entry XVIII.5's whole rule is that the number is composed once, before
      // anything is banked, so the measure is taken at the instant the occasion
      // fired and never again. A rider asking for a measure this occasion does
      // not carry pays nought and is dropped — `atPopulation`'s silence, said
      // about a figure instead of about a filter — which is what keeps a row
      // written onto the wrong occasion quiet rather than universal.
      //
      // The **ceiling lands before the era and the council**, which is the only
      // reading that keeps "at most 30 culture per purchase" true: a cap applied
      // after ×era would have meant three different things in three ages off one
      // clause. See `WindfallGrantSpec.max`.
      if (grant.fromOccasion !== undefined) {
        const measure = occasionMeasure(grant.fromOccasion, paid, facts);
        if (measure === undefined) continue;
        let figure = grant.amount * measure;
        if (grant.max !== undefined) {
          const ceiling = Math.abs(grant.max);
          figure = Math.max(-ceiling, Math.min(ceiling, figure));
        }
        // Commerce batch T5, Land Speculation: half the price, rounded down
        // (the triage's reading 24). After the ceiling, before the era and the
        // council, as the field says.
        if (grant.whole === true) figure = Math.floor(figure);
        const amount =
          figure *
          (effect.perAge === true ? era : 1) *
          (effect.perSlottedOrder === true ? slotted : 1) *
          boostFor(card) *
          yieldBoost();
        if (amount !== 0) {
          const later = grant.afterTurns !== undefined && grant.afterTurns > 0 ? grant.afterTurns : undefined;
          payout.grants.push({ card, source, yield: grant.yield, amount, ...deliveryOf(grant), ...(later === undefined ? {} : { afterTurns: later }) });
          payout.lines.push({ card, source, note: later === undefined ? `${signed(amount)} ${grant.yield}` : `${signed(amount)} ${grant.yield} in ${later} turns` });
          pushGrantRise(card, grant, grant.yield, amount);
        }
        continue;
      }
      // A rider's own grant is multiplied by the era when *that rider* says so —
      // Rites of Blood pays fifteen faith a kill in Æra I and forty-five in Æra
      // III — which is a fact about the card and not about the occasion. The
      // slotted-Order count multiplies the same way and the two **compose as a
      // product**: a rider carrying both is ×era × slots, because they are two
      // independent facts about the payout rather than two competing scalings of
      // one.
      // **Once for each item a count finds** (Dominion batch D5): Valhalla's
      // Monuments and The Mural Crown's great generals. Read now, with every
      // other figure on the payout.
      const counted =
        grant.perCount === undefined ? 1 : grantCountHelpings(state, playerId, card, grant.perCount);
      const amount =
        grant.amount *
        counted *
        (effect.perAge === true ? era : 1) *
        (effect.perSlottedOrder === true ? slotted : 1) *
        boostFor(card) *
        yieldBoost();
      // **A figure for each citizen of the town paid** (Scientific batch S6,
      // The Journeymen): the amount above is for one citizen, and the delivery
      // multiplies it by each town's own citizens (`payWindfallGrants`).
      if (amount !== 0 && grant.fromTownPopulation === true) {
        payout.grants.push({
          card,
          source,
          yield: grant.yield,
          amount,
          ...deliveryOf(grant),
          fromTownPopulation: true,
        });
        payout.lines.push({ card, source, note: `${signed(amount)} ${grant.yield} for each citizen of the city` });
        continue;
      }
      if (amount !== 0) {
        payout.grants.push({ card, source, yield: grant.yield, amount, ...deliveryOf(grant) });
        const duration = grant.permanentTownYield ? ' per turn in the captured city' : '';
        payout.lines.push({ card, source, note: `${signed(amount)} ${grant.yield}${duration}` });
        pushGrantRise(card, grant, grant.yield, amount);
      }
    }
  }
  // Summed, then applied once — see the docblock. **Exact** since batch X: the
  // riders still compose into ONE figure before anything is banked (Entry
  // XVIII.5), and that figure is now the exact one rather than a floored one.
  // The era multiplies **last**, on the figure the percentages already reached,
  // so "×your era" is a fact about the money rather than a competitor to the
  // percentages.
  // The figure the first pass already folded — the percentages summed and
  // applied once. Read back here rather than recomputed, so the number a grant
  // took a share of and the number the occasion banks are one number.
  payout.amount = paid;
  if (ageMultiplied) payout.amount *= era;
  if (slotMultiplied) payout.amount *= slotted;
  // Harry the Border's share on the base plunder, last, on the figure the
  // percentages, the era and the council already reached.
  if (payout.amount !== 0) payout.amount *= yieldBoost();
  if (purchaseBoosted) {
    for (const row of purchaseAmplifiers) {
      payout.lines.push({ card: row.card, source: row.source, note: `+${row.effect.percent}% purchase rewards` });
    }
  }
  if (captureBoosted) {
    for (const row of captureAmplifiers) {
      payout.lines.push({ card: row.card, source: row.source, note: `×${captureBoost} capture rewards` });
    }
  }
  // **The War Academies raise the heal too** ("healing included"). The health
  // every pillage gives and the health a card adds are one figure here, so the
  // share is applied to it once. A full heal has no figure to raise.
  const healBoost = pillageAmplifiers.reduce((sum, row) => sum + (row.healing ? row.percent : 0), 0);
  if (healBoost !== 0 && payout.heal > 0) {
    payout.heal = Math.floor((payout.heal * (100 + healBoost)) / 100);
    pillageBoosted = true;
  }
  if (pillageBoosted) {
    for (const row of pillageAmplifiers) {
      payout.lines.push({ card: row.card, source: row.source, note: `${signed(row.percent)}% yields from pillaging` });
    }
  }
  return payout;
}

/**
 * Every live amplifier row on one target, with its card, for a payout that
 * names the card on its lines (Dominion batch D6, Vae Victis). `cardAmplifier`
 * sums the same rows for a caller that needs only the figure.
 *
 * `actor` is the piece that acted, where the moment carries one (Dominion
 * batch D12, Harry the Border's mounted raiders). A row narrowed to a class is
 * kept only when the actor matches it, and dropped when there is no actor.
 */
function amplifierRows(
  state: GameState,
  playerId: number,
  target: AmplifierTarget,
  actor?: UnitTypeId,
): { card: CardId; source: string; percent: number; healing: boolean }[] {
  const rows: { card: CardId; source: string; percent: number; healing: boolean }[] = [];
  for (const { card, source, effect } of effectsOfKind(state, playerId, 'effectAmplifier')) {
    if (effect.target !== target || effect.percent === undefined || effect.family !== undefined) continue;
    if (effect.class !== undefined && (actor === undefined || !unitMatches(actor, effect.class))) continue;
    // A row narrowed to a luxury's yields (Commerce batch T5) is read only by
    // `cardYieldsOnlyAmplifier`.
    if (effect.yieldsOnly === true) continue;
    rows.push({ card, source, percent: effect.percent, healing: effect.healing === true });
  }
  return rows;
}

/**
 * What the occasion itself measures, or `undefined` where it measures nothing.
 *
 * `rateOf`'s opposite number, one shape over: that one reads the empire's books
 * and this reads the moment. Four questions and one arm apiece, so a fifth
 * measure is a member on `OccasionMeasure` and a line here rather than a
 * second reading of the facts somewhere else.
 *
 * **`undefined` and not nought**, which is the distinction that keeps a row
 * written onto the wrong occasion silent: a kill carries no population, and a
 * grant of "ten times nothing" would have pushed a zero line the fold then has
 * to drop. The caller drops the rider instead.
 */
/**
 * **The production per turn of this empire's other towns that a scope admits**,
 * summed (Expansionist batch E5, The Master of Works' manufactory towns). Each
 * town's production as its panel shows it (`foldCity`, toward its front row),
 * floored, in founding order. `except` is the town the moment happened in.
 */
function townsProduction(
  state: GameState,
  playerId: number,
  scope: CityScope,
  except: number | undefined,
): number {
  let total = 0;
  for (const town of citiesOf(state, playerId)) {
    if (town.id === except) continue;
    if (!cityScopeAdmits(state, town, scope, playerId)) continue;
    total += Math.floor(foldCity(state, town, [], town.queue[0]).production);
  }
  return total;
}

/**
 * **Does the hex an occasion names pass this tile test?** (Commerce batch T5,
 * `CardWindfallRiderEffect.on`.) The tile's own test, asked with the empire's
 * ground facts and the six hexes beside it, as a card's hex line asks it. No
 * hex, or a hex off the map, never passes.
 */
function occasionHexPasses(
  state: GameState,
  playerId: number,
  on: TileCondition,
  hex: { col: number; row: number } | undefined,
): boolean {
  if (hex === undefined) return false;
  const tile = getTileAt(state.map, hex.col, hex.row);
  if (tile === undefined) return false;
  return tileConditionHolds(
    tile,
    on,
    undefined,
    () => neighborTiles(state.map, tileHex(tile)),
    state.turn,
    groundFactsFor(state, playerId),
  );
}

function occasionMeasure(
  measure: OccasionMeasure,
  paid: number,
  facts: WindfallOccasionFacts,
): number | undefined {
  switch (measure) {
    case 'strength':
      return facts.strength;
    case 'population':
      return facts.population;
    // Dominion batch D6: what a peace and a capture carry.
    case 'takenPopulation':
      return facts.takenPopulation;
    case 'hexesPillaged':
      return facts.hexesPillaged;
    case 'gold':
      return facts.gold;
    case 'payout':
      // **What the occasion came to**, percentages folded in — the design doc's
      // own ruling on The Woodwrights and Charcoal Burners. Every occasion has a
      // figure, so this arm never answers `undefined`; a figure of nought is a
      // real nought and the grant it scales is dropped for being zero, one line
      // down.
      return paid;
    case 'opusProgress':
      return facts.opusProgress;
    // Dominion batch D7: what a disbanded unit costs to build.
    case 'buildingCost':
      return facts.buildingCost;
    case 'projectCost':
      return facts.projectCost;
    case 'unitCost':
      return facts.unitCost;
    // Scientific batch S6: what the technology cost this empire.
    case 'techCost':
      return facts.techCost;
    // Magisterial batch MG5: the culture the Order hand cost.
    case 'handPrice':
      return facts.handPrice;
    // Batch R1: the production a levy paid, and the faith spent.
    case 'production':
      return facts.production;
    case 'faith':
      return facts.faith;
    default: {
      const unhandled: never = measure;
      void unhandled;
      return undefined;
    }
  }
}

/**
 * Has this card's once-a-turn rider already ridden this turn?
 *
 * A **comparison against an absolute stamp**, which is the whole subsystem —
 * `TimedEffect`'s discipline read for a limiter. There is no counter to reset
 * and no broom to run: the stamp says which turn, and every turn but that one
 * answers no.
 */
function riderRodeThisTurn(state: GameState, playerId: number, card: CardId): boolean {
  const sc = statecraftOf(state, playerId);
  if (!sc) return false;
  for (const stamp of sc.riderTurns ?? []) {
    if (stamp.card === card) return stamp.turn === state.turn;
  }
  return false;
}

/**
 * Writes the stamp for every card whose once-a-turn rider rode this payout.
 * **The** one writer of `PlayerStatecraft.riderTurns`.
 *
 * Called from `payWindfallGrants` and nowhere else, because that is where a
 * payout stops being a preview — see `WindfallPayout.claims` for why the naming
 * and the spending are two steps. A card already stamped for this turn is
 * rewritten rather than duplicated, so a row carrying two once-a-turn riders
 * keeps one entry.
 */
function stampRiderClaims(
  state: GameState,
  playerId: number,
  claims: readonly CardId[],
): void {
  if (claims.length === 0) return;
  const sc = statecraftOf(state, playerId);
  if (!sc) return;
  const stamps = (sc.riderTurns ??= []);
  for (const card of claims) {
    const held = stamps.find((row) => row.card === card);
    if (held) held.turn = state.turn;
    else stamps.push({ card, turn: state.turn });
  }
}

/**
 * The **military** types this empire could raise right now, in roster order.
 *
 * The pool Camp Followers' gift is drawn from, and it is deliberately "could
 * raise" rather than "has ever unlocked": a card that keeps pace with the tree
 * is the whole of what "a random military unit" means on a card that will be
 * held for two hundred turns.
 *
 * The tech gate is asked of `UNIT_UNLOCK_TECH` directly rather than through
 * `buildError` (`tech.ts`), which reads *this* module and may not be read back.
 * That costs the resource clause — a card may gift a swordsman to an empire
 * with no iron — and that is the honest trade rather than an oversight: a
 * *gift* is not a levy, nothing was spent on it, and the alternative is a
 * runtime cycle. Rows sold out of their own bank (the augur) and rows that are
 * *called* rather than built (a great person) are excluded, in their own
 * markers, so nothing here compares a type against a name.
 *
 * **Roster order**, which is file order, because a draw over it is a seeded
 * outcome and an outcome that depends on an order must depend on an order the
 * data itself carries (CLAUDE.md's iteration rule).
 */
function buildableMilitary(state: GameState, playerId: number): UnitTypeId[] {
  const techs = playerById(state, playerId)?.techsResearched ?? [];
  const list: UnitTypeId[] = [];
  for (const id of UNIT_TYPE_IDS) {
    const def = unitDef(id);
    if (def.category !== 'military') continue;
    if (def.purchase !== undefined) continue;
    if (def.greatWork === true) continue;
    const gate = UNIT_UNLOCK_TECH.get(id);
    if (gate !== undefined && !techs.includes(gate)) continue;
    list.push(id);
  }
  return list;
}

/**
 * How many of this empire's Order slots are **filled**.
 *
 * The non-null entries of `PlayerStatecraft.slots` — held-but-unslotted Orders
 * deliberately do not count, because slotting is the decision the government's
 * spread makes scarce and a card that pays for it has to pay for *that*. A
 * derived count and never a stored one, for `barbarianRoles`' reason: a number
 * on the player would have to be maintained by every path that slots, unslots,
 * or rebuilds the spread on adoption, and one missed path is a silent
 * miscount.
 */
export function filledOrderSlots(state: GameState, playerId: number): number {
  const sc = statecraftOf(state, playerId);
  if (!sc) return 0;
  let count = 0;
  for (const slot of sc.slots) {
    if (slot) count += 1;
  }
  return count;
}

/**
 * **The deck-readers' reading**: how many seated Orders this empire has of the
 * type `flavour`. Absent counts every one, which is `filledOrderSlots` and
 * answered by it.
 *
 * The one place "what kind of council is this" is decided, because two readers
 * ask it — `countOf`'s `slottedOrdersOfSlot` (the buildings that read the
 * council, and the tier-18 signatures until batch G1) and `combatScaleCount`'s (The War Council's
 * spears) — and two implementations of it would be two answers to the question
 * a player is looking at on one screen.
 *
 * **The card's own type, never the chair's** (the user's Senatus, verbatim:
 * *"not a wildcard slot filled, a wildcard card that is active"*), with one
 * exception for the decks not sorted yet: an unsorted card counts as the type
 * of the chair it sits in, a Wildcard chair included (`countedTypeOf`, batch
 * C2). A reader therefore **counts itself**, which is deliberate — the
 * floor of a deck-reader is one helping, and the card's whole promise is that
 * the figure moves when a card beside it is seated.
 */
export function slottedOrdersOfFlavour(
  state: GameState,
  playerId: number,
  flavour?: ChairType,
  byChair = false,
): number {
  const sc = statecraftOf(state, playerId);
  if (!sc) return 0;
  const layout = slotTypesOf(sc);
  let count = 0;
  sc.slots.forEach((slot, index) => {
    if (slot === null) return;
    const chair = layout[index] ?? 'wildcard';
    if (flavour !== undefined && (byChair ? chair : countedTypeOf(slot.card, chair)) !== flavour) {
      return;
    }
    count += 1;
  });
  return count;
}

/**
 * **The drill phase** (Dominion batch D1): at the end of a turn, the units each
 * empire's `drill` effects reach gain experience — The Drill Grounds, The
 * Regimental Schools and The Tactica.
 *
 * For each empire, its fighting units are listed first, in `state.units`
 * order. Each drill that fires this turn adds its experience to every unit on
 * the list it reaches, and then each unit's total is written once, through
 * `grantExperience` (`ranks.ts`), and the ranks it reached go to
 * `settleRanksEarned` (`cities.ts`), which pays the cards that pay when a unit
 * earns a rank. Writing once per unit is what lets two drills on the same turn
 * add up without a rank being announced twice.
 *
 * A drill fires on the turns where `turn % every === 0`, `musterPeriodicUnits`'
 * calendar, and on every turn when it names no `every`. The wild is skipped: it
 * holds no cards.
 */
export function drillUnits(state: GameState): void {
  for (const player of realPlayers(state)) {
    const drills = effectsOfKind(state, player.id, 'drill');
    if (drills.length === 0) continue;
    const units = state.units.filter(
      (unit) => unit.ownerId === player.id && isCombatant(unitDef(unit.type)),
    );
    const gains = units.map(() => 0);
    // Who each kind of drill reaches, asked at most once a turn. Sets of ids,
    // read for membership only; the outcome is decided by `units`' order.
    let garrisoned: Set<number> | null = null;
    let nearGeneral: Set<number> | null = null;
    for (const { card, effect } of drills) {
      const every = Math.floor(effect.every ?? 1);
      if (every <= 0 || state.turn % every !== 0) continue;
      // Double Time (Dominion batch D7): an Order's drill happens twice.
      const experience = effect.experience * turnEffectRepeats(state, player.id, card);
      let reached: Set<number>;
      if (effect.where === 'garrison') {
        garrisoned ??= garrisonedUnitIds(state, player.id);
        reached = garrisoned;
      } else {
        nearGeneral ??= unitIdsNearGenerals(state, player.id);
        reached = nearGeneral;
      }
      units.forEach((unit, index) => {
        if (reached.has(unit.id)) gains[index] = (gains[index] ?? 0) + experience;
      });
    }
    units.forEach((unit, index) => {
      const gain = gains[index] ?? 0;
      if (gain <= 0) return;
      settleRanksEarned(state, unit, grantExperience(state, unit, gain));
    });
  }
}

/**
 * **The harvest** (Dominion batch D7, War Feeds Itself): at the end of a turn,
 * each unit a `harvest` row admits that stands on a hex owned by an empire its
 * owner is at war with yields its owner that hex's yields (the triage's
 * reading 23):
 *
 *   · the hex is read as the harvesting empire sees it (`yieldContextFor`), so
 *     its own technologies and law decide what the hex is worth;
 *   · gold, science, culture and faith go to its banks, and food and production
 *     to its town nearest the unit, through `payWindfallGrants`;
 *   · the hex's owner loses nothing.
 *
 * Run in the `drill` phase, after the drills, so the phase list keeps its
 * length. Empires in `realPlayers` order, rows in the order the law is read,
 * units in `state.units` order, taken before anything is paid. Double Time
 * pays an Order's harvest twice (`turnEffectRepeats`).
 */
export function harvestEnemyHexes(state: GameState): void {
  for (const player of realPlayers(state)) {
    const rows = effectsOfKind(state, player.id, 'harvest');
    if (rows.length === 0) continue;
    const enemies: number[] = [];
    for (const war of state.wars) {
      if (war.a === player.id) enemies.push(war.b);
      else if (war.b === player.id) enemies.push(war.a);
    }
    if (enemies.length === 0) continue;
    const ctx = yieldContextFor(state, player.id);
    for (const { source, card, effect } of rows) {
      const times = turnEffectRepeats(state, player.id, card);
      const army = state.units.filter(
        (unit) => unit.ownerId === player.id && unitMatches(unit.type, effect.class),
      );
      for (const unit of army) {
        const owner = tileOwnerPlayerId(state, unit.col, unit.row);
        if (owner === null || !enemies.includes(owner)) continue;
        const tile = getTileAt(state.map, unit.col, unit.row);
        if (!tile) continue;
        const bag = foldTile(tile, ctx);
        const grants: WindfallPayout['grants'] = [];
        for (const voice of VOICES) {
          const amount = bag[voice] * times;
          if (amount > 0) grants.push({ card, source, yield: voice, amount });
        }
        if (grants.length === 0) continue;
        const at = { col: unit.col, row: unit.row };
        for (const town of payWindfallGrants(state, player, grantsOnlyPayout(grants), at)) {
          if (!settleGrowthWindfall(state, town)) settleProductionWindfall(state, town);
        }
      }
    }
    settleCultureWindfall(state, player);
  }
}

/**
 * **Heals and ranks this empire's pieces around a hex** (Dominion batch D8, The
 * Soldiers' Share; the triage's reading 17). Each piece of the empire within
 * `healRange` hexes is healed whole, and each fighting unit within `rankRange`
 * is raised one rank: none to Veteran, Veteran to Elite, and an Elite gains
 * nothing. The rank counts as earned, so `settleRanksEarned` pays the cards
 * that pay on it. The pieces are taken in `state.units` order before anything
 * is raised, so a replay raises the same pieces in the same order.
 */
function rallyAround(
  state: GameState,
  player: Player,
  at: { col: number; row: number },
  healRange: number,
  rankRange: number,
): void {
  const centre = getTileAt(state.map, at.col, at.row);
  if (!centre) return;
  const eye = tileHex(centre);
  const reach = Math.max(healRange, rankRange);
  const near: { unit: Unit; distance: number }[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== player.id) continue;
    const seat = getTileAt(state.map, unit.col, unit.row);
    if (!seat) continue;
    const distance = wrappedDistance(state.map, eye, tileHex(seat));
    if (distance <= reach) near.push({ unit, distance });
  }
  for (const { unit, distance } of near) {
    if (distance <= healRange) unit.hp = unitMaxHp(unit, unitHealthBonus(state, player.id));
    if (distance <= rankRange) {
      const next = nextRankOf(unit);
      if (next !== null) settleRanksEarned(state, unit, raiseToRank(state, unit, next));
    }
  }
}

/** A payout carrying grants and nothing else, for a delivery no occasion composed. */
function grantsOnlyPayout(grants: WindfallPayout['grants']): WindfallPayout {
  return {
    amount: 0,
    grants,
    heal: 0,
    units: [],
    healAll: false,
    timed: [],
    renown: [],
    pressure: [],
    healFull: false,
    strikes: [],
    unrestBeside: false,
    pillageBeside: false,
    lines: [],
    claims: [],
  };
}

/** The hexes this empire has revealed since the game began. See `CountKind`'s `revealedTiles`. */
export function revealedTileCount(state: GameState, playerId: number): number {
  const grid = state.visibility[playerId];
  if (!grid) return 0;
  let total = 0;
  for (const level of grid) {
    if (level > 0) total += 1;
  }
  return total;
}

/**
 * The ids of this empire's units standing in one of its towns, as `garrisonOf`
 * reads a garrison: fighting units on the town's own hex.
 */
export function garrisonedUnitIds(state: GameState, playerId: number): Set<number> {
  const ids = new Set<number>();
  for (const city of citiesOf(state, playerId)) {
    for (const unit of garrisonOf(state, city)) ids.add(unit.id);
  }
  return ids;
}

/**
 * The ids of this empire's fighting units on the hex of one of its great
 * generals or on one of the six hexes around it (The Tactica's "beside them").
 * A great general is recognised the way `generalAuraLines` (`combat.ts`)
 * recognises one: a great-person piece whose person is of the general family.
 */
export function unitIdsNearGenerals(state: GameState, playerId: number): Set<number> {
  const generals: { col: number; row: number }[] = [];
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    if (unitDef(unit.type).greatWork !== true) continue;
    const person = unit.person;
    if (person === undefined || !isGreatPersonId(person)) continue;
    if (greatPersonDef(person).family !== 'general') continue;
    generals.push({ col: unit.col, row: unit.row });
  }
  const ids = new Set<number>();
  if (generals.length === 0) return ids;
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    if (!isCombatant(unitDef(unit.type))) continue;
    const stands = getTileAt(state.map, unit.col, unit.row);
    if (!stands) continue;
    const eye = tileHex(stands);
    for (const general of generals) {
      const there = getTileAt(state.map, general.col, general.row);
      if (!there) continue;
      if (wrappedDistance(state.map, eye, tileHex(there)) > 1) continue;
      ids.add(unit.id);
      break;
    }
  }
  return ids;
}

/** One row of this empire's law that lets a levy buy something. See `cardLevyGrants`. */
export interface LevyGrant {
  renownFamily?: Family;
  faithPerCitizen?: number;
  sciencePerCitizen?: number;
  renownPerCitizen?: number;
  freeUpkeep?: true;
  percentOfCost?: number;
  use: LevyUse;
  card: CardId;
  source: string;
  /** The row's own town-size floor, if it has one (The Corvée's ten). */
  minPopulation?: number;
  /** The row's waiting period while at war, if it has one (The General Levy). */
  everyAtWar?: number;
  /** The rank a unit raised under this row starts at (The Devshirme's Veteran). */
  rank?: RankId;
}

/**
 * **What a levy may buy in this town** — every row of the law that grants a use
 * and whose `scope` admits the town, in the law's own order (batch L; scopes
 * since Dominion batch D1).
 *
 * Two cards granting the same use are both listed. The city panel still shows
 * one line per use: `levyGrantFor` (`levies.ts`) picks the row that governs it
 * in this town, which is where the town's size is read. An empire holding no
 * levy card, or none whose scope admits this town, answers the empty list, and
 * the panel shows no button.
 */
export function cardLevyGrants(state: GameState, playerId: number, city: City): LevyGrant[] {
  const grants: LevyGrant[] = [];
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'levy')) {
    const use = effect.use;
    if (use === undefined) continue;
    if (effect.scope !== undefined && !cityScopeAdmits(state, city, effect.scope, playerId)) {
      continue;
    }
    const grant: LevyGrant = { use, card, source };
    if (effect.faithPerCitizen !== undefined) grant.faithPerCitizen = effect.faithPerCitizen;
    if (effect.sciencePerCitizen !== undefined) grant.sciencePerCitizen = effect.sciencePerCitizen;
    if (effect.renownFamily !== undefined) grant.renownFamily = effect.renownFamily;
    if (effect.renownPerCitizen !== undefined) grant.renownPerCitizen = effect.renownPerCitizen;
    if (effect.freeUpkeep) grant.freeUpkeep = true;
    if (effect.percentOfCost !== undefined) grant.percentOfCost = effect.percentOfCost;
    if (effect.minPopulation !== undefined) grant.minPopulation = effect.minPopulation;
    if (effect.everyAtWar !== undefined) grant.everyAtWar = effect.everyAtWar;
    if (effect.rank !== undefined) grant.rank = effect.rank;
    grants.push(grant);
  }
  return grants;
}

/**
 * **What a levy leaves on the town that raised it** — Seasonal Levies' season
 * of plenty. One entry per row that carries an `after`, in the law's order;
 * `levyAt` hangs each on the town as ordinary timed effects.
 */
export function cardLevyAftermaths(
  state: GameState,
  playerId: number,
  use?: LevyUse,
): { card: CardId; use?: LevyUse; after: NonNullable<CardLevyEffect['after']> }[] {
  const list: { card: CardId; use?: LevyUse; after: NonNullable<CardLevyEffect['after']> }[] = [];
  for (const { card, effect } of effectsOfKind(state, playerId, 'levy')) {
    if (effect.use !== undefined && effect.use !== use) continue;
    if (effect.after === undefined || effect.after.effects.length === 0) continue;
    list.push({ card, use: effect.use, after: effect.after });
  }
  return list;
}

/**
 * **The shortest whole-turn figure among this empire's live levy rows**, for one
 * field, or `null` when no row carries it. Each figure is floored to whole turns
 * and to at least one before the rows are compared.
 * - `returnsAfter`: when a levied citizen comes home, for The Mit'a (Expansionist
 *   batch E1). `scheduleReturn` (`levies.ts`) asks it once, at the levy, and the
 *   bots price the return with it (`src/ai/value.ts`).
 * - `every`: the empire's shorter wait between levies, for Human Sacrifice (batch
 *   DT19). `levyStandingWait` (`levies.ts`) compares it with the rule's wait.
 */
export function cardLevyShortestTurns(
  state: GameState,
  playerId: number,
  field: 'returnsAfter' | 'every',
  use?: LevyUse,
): number | null {
  let shortest: number | null = null;
  for (const { effect } of effectsOfKind(state, playerId, 'levy')) {
    if (field === 'returnsAfter' && effect.use !== undefined && effect.use !== use) continue;
    const figure = effect[field];
    if (figure === undefined) continue;
    const turns = Math.max(1, Math.floor(figure));
    if (shortest === null || turns < shortest) shortest = turns;
  }
  return shortest;
}

/**
 * **Is this a turn with no levy wait** for this empire? The Slack Season asks
 * it (Expansionist batch E1). True when one of its live levy rows names a
 * `noWaitEvery` that divides the world's turn. The world's calendar, like the
 * periodic musters, so every seat's slack turns fall together.
 */
export function cardLevyNoWait(state: GameState, playerId: number): boolean {
  for (const { effect } of effectsOfKind(state, playerId, 'levy')) {
    if (effect.noWaitEvery === undefined) continue;
    const every = Math.max(1, Math.floor(effect.noWaitEvery));
    if (state.turn % every === 0) return true;
  }
  return false;
}

/** The shortest a periodic clock can ever be. See `CardPeriodShortenEffect`. */
export const PERIODIC_FLOOR = 2;

/** The payout a periodic boon's *count* is asked with, and it is never read. */
export const PERIODIC_PROBE = { where: 'empire', to: 'authority', amount: 0 } as const;

/**
 * What one periodic Order's clock is **for this empire**, this instant —
 * `everyTurns` less every shortener it holds, floored at two.
 *
 * `shorten` is hoisted by the caller because it is a fact about the empire and
 * not about the card: one sweep of the law per seat per phase, `zocField`'s
 * bargain at the scale of a clock.
 */
function periodOf(everyTurns: number, shorten: number): number {
  return Math.max(PERIODIC_FLOOR, Math.floor(everyTurns) - shorten);
}

/**
 * **The periodic boons** — the calendar's own phase (`CardPeriodicEffect`).
 *
 * Two clocks, and which one a card is on is decided by whether it sits in a
 * chair:
 *
 *   · **a slotted Order** keeps an absolute stamp on its slot record
 *     (`SlottedOrder.nextFiresTurn`), so its cadence runs from the turn it was
 *     placed rather than from the world's calendar — which is what makes
 *     "slotting this is worth doing now" a real decision. A slot with no stamp is
 *     stamped on the first phase after the card is placed, and the stamp dies
 *     with the chair;
 *   · **anything else** — a technology's gift, a building's, a Doctrine's — is on
 *     the world's clock, `state.turn % period === 0`, which is `periodicMuster`'s
 *     reading exactly. There is no chair to hang a stamp on
 *     and none is invented: a node held forever has nothing to date its cadence
 *     from but the calendar.
 *
 * **Nothing ticks.** The stamp is compared and re-stamped, never counted down;
 * `firePeriod` records the clock the stamp was made under, so a shortener slotted
 * or unslotted since moves the stamp by exactly the difference (see
 * `CardPeriodShortenEffect` — the rule and its symmetry) and no hook in the
 * reducer is needed.
 *
 * The boon is a **windfall**: its figure is composed once with every rider before
 * anything is banked (Entry XVIII.5), which is what makes "your boons pay more" a
 * `windfallRider` on the `periodic` occasion rather than a second rule.
 *
 * A boon paid renown until batch TT1 (`docs/flags.md` (iiiiiii)), through a
 * `bankRenown` seam `turn.ts` handed in. Chronology's renown was the only row
 * that used it, and it left with that bonus, so the seam went too.
 *
 * `realPlayers` order, then slot order, then walk order, so a replay reproduces
 * every firing in one fixed sequence. The wild is skipped for `runStatecraft`'s
 * reason: it holds no cards.
 */
export function runPeriodicBoons(state: GameState): void {
  for (const player of realPlayers(state)) {
    const sc = player.statecraft;
    const shorten = 0;
    // The chairs first, in slot order — the stamped clock.
    const seated = new Set<CardId>();
    for (const [chair, slot] of sc.slots.entries()) {
      if (!slot || !isOrderId(slot.card)) continue;
      seated.add(slot.card);
      for (const effect of orderDef(slot.card).effects) {
        if (effect.kind !== 'periodic') continue;
        const period = periodOf(effect.everyTurns, shorten);
        if (slot.nextFiresTurn === undefined) {
          slot.nextFiresTurn = state.turn + period;
          slot.firePeriod = period;
          continue;
        }
        // The clock changed under an outstanding stamp: move it by the change and
        // by nothing else. Exact, symmetric, reversible — see the shape.
        if (slot.firePeriod !== undefined && slot.firePeriod !== period) {
          slot.nextFiresTurn += period - slot.firePeriod;
          slot.firePeriod = period;
        }
        if (state.turn < slot.nextFiresTurn) continue;
        // Double Time (Dominion batch D7): a seated Order's boon pays twice.
        // A chair that counts twice does the same (batch DT9, The Arthashastra):
        // this walk reads the row itself, so the live list's second reading of it
        // is skipped below and would not otherwise pay.
        const times =
          turnEffectRepeats(state, player.id, slot.card) * chairReadingsAt(state, player.id, chair);
        for (let round = 0; round < times; round++) {
          payPeriodicBoon(state, player, slot.card, CLASS_WORD.order, effect);
        }
        slot.nextFiresTurn = state.turn + period;
        slot.firePeriod = period;
      }
    }
    // Everything else, on the world's clock.
    for (const { source, card, effect } of effectsOfKind(state, player.id, 'periodic')) {
      if (seated.has(card)) continue;
      const period = periodOf(effect.everyTurns, shorten);
      if (state.turn % period !== 0) continue;
      payPeriodicBoon(state, player, card, source, effect);
    }
  }
}

/**
 * One boon, composed and banked — the half of `runPeriodicBoons` that is about
 * money rather than about clocks.
 *
 * The figure is a flat or a count, and the count is the simulation's own
 * (`countOf`) asked through a probe carrying the row's arguments — so a periodic
 * boon and a `pays` count line cannot disagree about how many faith houses an
 * empire has. Composed through `windfallPayout` before a coin moves, and banked
 * through `payWindfallGrants`, which is the one seam that pays a windfall.
 */
function payPeriodicBoon(
  state: GameState,
  player: Player,
  card: CardId,
  source: string,
  effect: CardPeriodicEffect,
): void {
  // **A boon of units** (The Landsturm), composed and delivered as any other
  // windfall's units are, so each is free and lands where a grant lands it. The
  // towns are read once, before the first unit arrives.
  if (effect.unit !== undefined) {
    const gift = windfallPayout(state, player.id, 'periodic');
    for (const type of grantedUnitTypes(state, player.id, effect.unit, {})) {
      gift.units.push({ card, source, type, toEveryTown: effect.toEveryTown ?? true });
    }
    if (windfallPayoutIsEmpty(gift)) return;
    gift.tellUnits = true;
    for (const city of payWindfallGrants(state, player, gift)) settleGrowthWindfall(state, city);
    settleCultureWindfall(state, player);
    return;
  }
  const bank = effect.pays;
  if (bank === undefined) return;
  const each = effect.amount ?? 1;
  let figure = Math.floor(effect.amount ?? 0);
  if (effect.count !== undefined) {
    const probe: CardPaysEffect = {
      kind: 'pays',
      basis: 'count',
      ...PERIODIC_PROBE,
      count: effect.count,
      per: effect.per,
      max: effect.max,
      building: effect.building,
      category: effect.category,
      categories: effect.categories,
      slot: effect.slot,
      voice: effect.voice,
      class: effect.class,
      tally: effect.tally,
      // The Champagne Fairs (Commerce batch T3): which towns' citizens count.
      admits: effect.admits,
    };
    figure = helpings(countOf(state, player.id, card, probe), effect.per, effect.max) * each;
  }
  const payout = windfallPayout(state, player.id, 'periodic', figure);
  if (payout.amount !== 0) {
    if (bank === 'freeRerolls') payout.freeRerolls = (payout.freeRerolls ?? 0) + payout.amount;
    else payout.grants.push({ card, source, yield: bank, amount: payout.amount });
  }
  // **The rise of a tier-26 government** (batch G1): a seated card of the type
  // pays its boon and the rise of the boon's own figure, as a grant of its own.
  const raise = cardTypeRaises(state, player.id).get(card);
  const extra = raise === undefined ? 0 : cardTypeRaise(figure, raise.percent);
  if (raise !== undefined && extra !== 0) {
    if (bank === 'freeRerolls') payout.freeRerolls = (payout.freeRerolls ?? 0) + extra;
    else payout.grants.push({ card: raise.card, source: raiseLabel(raise, card), yield: bank, amount: extra });
  }
  const touched = payWindfallGrants(state, player, payout);
  // The settlement register's own rule: a grant that filled a basket settles it
  // the instant it lands. `settleGrowthWindfall` settles the hammers too.
  for (const city of touched) settleGrowthWindfall(state, city);
  settleCultureWindfall(state, player);
}

/**
 * Did this card's once-in-a-while rider ride within the last `turns` turns?
 * `riderRodeThisTurn` over a wider window (Dominion batch D5, The New Code's
 * ten turns): one turn is the same question that one asks.
 */
function riderRodeWithin(state: GameState, playerId: number, card: CardId, turns: number): boolean {
  const sc = statecraftOf(state, playerId);
  if (!sc) return false;
  for (const stamp of sc.riderTurns ?? []) {
    if (stamp.card === card) return stamp.turn > state.turn - turns;
  }
  return false;
}

/**
 * **The technology that would let this empire build a unit it cannot build
 * yet**, or `null` (Dominion batch D5, Copying the Enemy). `null` when the
 * empire has already researched it, or when no technology unlocks the unit
 * (the triage's reading 36).
 */
function unbuiltTechFor(state: GameState, playerId: number, type: UnitTypeId): TechId | null {
  const gate = UNIT_UNLOCK_TECH.get(type);
  if (gate === undefined) return null;
  const known = playerById(state, playerId)?.techsResearched ?? [];
  return known.includes(gate) ? null : gate;
}

/**
 * **The units a grant's `unit` kind names** (Dominion batch D5), in roster
 * order:
 *
 *   · `'bestMelee'`: the one best melee unit this empire can build now
 *     (`bestMeleeFor`), or none;
 *   · `'unlockedByTech'`: each military unit the technology on the occasion
 *     unlocks (`facts.tech`), even without its resource (the triage's reading
 *     10). A purchase-only row, a great person, and another figure's unique
 *     unit are left out.
 *
 * `'randomMilitary'` draws from `state.rng` and is handled where it is
 * composed, so it is not here.
 */
function grantedUnitTypes(
  state: GameState,
  playerId: number,
  kind: 'bestMelee' | 'bestRanged' | 'bestSiege' | 'unlockedByTech' | 'same',
  facts: WindfallOccasionFacts,
): UnitTypeId[] {
  if (kind === 'same') return facts.actor === undefined ? [] : [facts.actor];
  if (kind !== 'unlockedByTech') {
    const best = bestOfClassFor(state, playerId, kind === 'bestMelee' ? 'melee' : kind === 'bestSiege' ? 'siege' : 'ranged');
    return best === null ? [] : [best];
  }
  const tech = facts.tech;
  if (tech === undefined) return [];
  const leader = playerById(state, playerId)?.leader;
  const unique = leader === undefined ? undefined : leaderDef(leader).unit;
  const list: UnitTypeId[] = [];
  for (const id of UNIT_TYPE_IDS) {
    const def = unitDef(id);
    if (def.category !== 'military') continue;
    if (def.purchase !== undefined || def.greatWork === true) continue;
    if (def.unlockedByLeader === true && id !== unique) continue;
    if (UNIT_UNLOCK_TECH.get(id) !== tech) continue;
    list.push(id);
  }
  return list;
}

/**
 * **How many helpings a grant's count buys** (`WindfallGrantSpec.perCount`,
 * Dominion batch D5). The count is `countOf`'s, asked with a `pays` row that
 * carries the same fields, so a grant and a `pays` line count alike.
 */
function grantCountHelpings(
  state: GameState,
  playerId: number,
  card: CardId,
  spec: GrantCount,
): number {
  const probe: CardPaysEffect = {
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
  };
  return helpings(countOf(state, playerId, card, probe), spec.per, undefined);
}

/**
 * **What drafting an Order pays in yields, composed once** (Magisterial batch
 * MG14, The Grand Retrospective; the triage's reading 38). Each windfall arm
 * of the card's `onDraft` adds one grant: its amount, once for each item its
 * count finds now. Every count is read here, before anything is paid, so the
 * figures are the empire as it stood when the card entered the collection.
 *
 * A commission's reward is composed the same way (`payCommission`,
 * `commissions.ts`): a printed figure paid once, outside `windfallPayout`,
 * because no seated card rides a moment. So the era, the council and the
 * capture and pillage boosts do not multiply it. `raiseOnDraft` (`cities.ts`)
 * delivers the payout through `payWindfallGrants`, the one delivery. Food and
 * production go to every town if the grant says so. Otherwise they go to the
 * capital. Each town’s amount goes into its basket before any town settles.
 */
export function onDraftPayout(
  state: GameState,
  playerId: number,
  card: CardId,
  grants: readonly OnDraftWindfall[],
): WindfallPayout {
  const source = anyCardDef(card).name;
  const payout: WindfallPayout = {
    amount: 0,
    grants: [],
    heal: 0,
    units: [],
    healAll: false,
    timed: [],
    renown: [],
    pressure: [],
    lines: [],
    claims: [],
  };
  let rates: EmpireRates | undefined;
  for (const grant of grants) {
    if (grant.toEveryTown === true && citiesOf(state, playerId).length === 0) continue;
    const counted = grant.perCount === undefined ? 1 : grantCountHelpings(state, playerId, card, grant.perCount);
    const rate = grant.fromRate === undefined
      ? 1
      : rateOf(state, playerId, grant.fromRate, rates ??= foldEmpireRates(state, playerId));
    const amount = grant.amount * counted * rate;
    if (amount === 0) continue;
    payout.grants.push({
      card,
      source,
      yield: grant.yield,
      amount,
      ...deliveryOf(grant),
      ...(grant.fromTownPopulation === true ? { fromTownPopulation: true } : {}),
    });
    const unit = grant.fromTownPopulation === true ? ' per citizen in the receiving town' : '';
    payout.lines.push({ card, source, note: `${signed(amount)} ${grant.yield}${unit}` });
  }
  return payout;
}

/**
 * False when a grant's food or hammers have no town to land in: no capital for
 * `toCapital`, or no town the `toNearest` scope admits. Every other grant,
 * and every banked voice, has somewhere to go. `grantTowns` is the delivery
 * this agrees with.
 */
function grantHasTown(state: GameState, playerId: number, grant: WindfallGrantSpec): boolean {
  if (grant.yield !== 'food' && grant.yield !== 'production') return true;
  if (grant.toCapital === true) return Boolean(capitalCityOf(state, playerId));
  if (grant.toEveryTown !== undefined && grant.toEveryTown !== true) {
    const scope = grant.toEveryTown;
    return citiesOf(state, playerId).some((city) => cityScopeAdmits(state, city, scope, playerId));
  }
  if (grant.toNearest !== undefined) {
    const scope = grant.toNearest;
    return citiesOf(state, playerId).some((city) => cityScopeAdmits(state, city, scope, playerId));
  }
  return true;
}

/** The delivery marks a grant spec carries onto its payout line. */
function deliveryOf(
  grant: WindfallGrantSpec,
): { permanentTownYield?: true; toOpus?: true; toGreatWork?: true; toCapital?: true; toEveryTown?: true | CityScope; toNearest?: CityScope } {
  if (grant.permanentTownYield) return { permanentTownYield: true };
  if (grant.toGreatWork === true) return { toGreatWork: true };
  if (grant.toOpus === true) return { toOpus: true };
  if (grant.toCapital === true) return { toCapital: true };
  if (grant.toEveryTown !== undefined) return { toEveryTown: grant.toEveryTown };
  if (grant.toNearest !== undefined) return { toNearest: grant.toNearest };
  return {};
}

/**
 * **The towns a grant's food or hammers land in** (Dominion batch D3), in
 * founding order: every town (The Outriders), the capital (The Plunder Trains),
 * the nearest town a scope admits (Armoury Guilds), the town raising the
 * Magnum Opus (Spolia), or by default the town nearest the occasion (the
 * capital when there is no hex). An empty list pays nothing.
 */
function grantTowns(
  state: GameState,
  playerId: number,
  grant: {
    toOpus?: true; toGreatWork?: true;
    toCapital?: true;
    toEveryTown?: true | CityScope;
    toNearest?: CityScope;
  },
  at?: { col: number; row: number },
): City[] {
  if (grant.toEveryTown !== undefined) {
    // Every town, or (The Landsturm, Dominion batch D5) every town the scope
    // admits, in founding order.
    const scope = grant.toEveryTown;
    const towns = citiesOf(state, playerId);
    return scope === true ? towns : towns.filter((city) => cityScopeAdmits(state, city, scope, playerId));
  }
  if (grant.toCapital === true) {
    const capital = capitalCityOf(state, playerId);
    return capital ? [capital] : [];
  }
  if (grant.toNearest !== undefined) {
    const scope = grant.toNearest;
    const admitted = citiesOf(state, playerId).filter((city) =>
      cityScopeAdmits(state, city, scope, playerId),
    );
    if (admitted.length === 0) return [];
    if (!at) return [admitted[0]!];
    const from = getTileAt(state.map, at.col, at.row);
    if (!from) return [admitted[0]!];
    let best = admitted[0]!;
    let bestDistance = Infinity;
    for (const city of admitted) {
      const there = getTileAt(state.map, city.col, city.row);
      if (!there) continue;
      const distance = wrappedDistance(state.map, tileHex(from), tileHex(there));
      // Strictly nearer, so the first in founding order keeps a tie.
      if (distance < bestDistance) {
        best = city;
        bestDistance = distance;
      }
    }
    return [best];
  }
  const city =
    grant.toOpus === true
      ? (opusCityOf(state, playerId) ?? capitalCityOf(state, playerId) ?? null)
      : at
        ? nearestOwnedCity(state, playerId, at)
        : (capitalCityOf(state, playerId) ?? null);
  return city ? [city] : [];
}

/** The preview and the payment use the same distance, health cap and set of injured units. */
export function nearbyHealingTargets(
  state: GameState, playerId: number, at: { col: number; row: number }, heals: NonNullable<WindfallPayout['nearbyHealing']>,
): { unit: Unit; hp: number }[] {
  const origin = getTileAt(state.map, at.col, at.row);
  if (!origin || !heals.length) return [];
  const targets: { unit: Unit; hp: number }[] = [];
  const capBonus = unitHealthBonus(state, playerId);
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    const tile = getTileAt(state.map, unit.col, unit.row);
    if (!tile) continue;
    const distance = wrappedDistance(state.map, tileHex(origin), tileHex(tile));
    const amount = heals.reduce((sum, heal) => sum + (distance <= heal.range ? heal.amount : 0), 0);
    const hp = Math.min(unitMaxHp(unit, capBonus), unit.hp + amount);
    if (hp > unit.hp) targets.push({ unit, hp });
  }
  return targets;
}

/**
 * Pays a windfall's *grants* — the voices a rider adds outright — into the
 * empire's banks and the nearest city's baskets.
 *
 * `at` is where the occasion happened, which is what resolves "its nearest
 * city": the same `nearestOwnedCity` a discovery uses, so a Widow's Levy and a
 * grain cache name the same town. Returns which cities were touched, so the
 * caller can settle them (the windfall settlement register in CLAUDE.md).
 *
 * `realized`, if passed, collects the pieces that actually found a hex to
 * stand on — type and the city they arrived in — for a caller whose
 * announcement needs to name them (Camp Followers'). Optional and additive
 * only: every existing caller that does not pass it sees no change at all.
 *
 * `press` is the **faith seam, injected** — see the parameter. It keeps this the
 * one place a windfall is paid, which is the invariant that matters: a second
 * function that banked half a payout would be a second implementation of what an
 * occasion hands over.
 */
/**
 * **Pays each grant that has fallen due** (`Player.duePayments`, the
 * `duePayments` phase): the amount goes to its bank and the entry leaves the
 * list. An entry is due when the turn it names has come. Empires in
 * `realPlayers` order and entries in the order they were promised.
 */
export function payDuePayments(state: GameState): void {
  for (const player of realPlayers(state)) {
    const due = player.duePayments;
    if (due === undefined) continue;
    const kept: NonNullable<Player['duePayments']> = [];
    for (const entry of due) {
      if (entry.turn > state.turn) {
        kept.push(entry);
        continue;
      }
      const banked = wagerIncome(state, player.id, entry.yield === 'gold' || entry.yield === 'faith' ? 'faithGold' : 'scienceCulture', entry.amount);
      if (entry.yield === 'gold') player.gold += banked;
      else if (entry.yield === 'science') player.sciencePool += banked;
      else if (entry.yield === 'culture') player.culturePool += banked;
      else player.faithPool += banked;
      logCardPayout(state, player, { card: entry.card, yield: entry.yield, amount: banked });
      bumpEconomy(state);
    }
    if (kept.length === 0) delete player.duePayments;
    else player.duePayments = kept;
  }
}

export function payWindfallGrants(
  state: GameState,
  player: Player,
  payout: WindfallPayout,
  at?: { col: number; row: number },
  realized?: { type: UnitTypeId; cityName: string }[],
  /**
   * How a lump of this empire's faith is pressed on the towns around `at` — The
   * Crusade's (`WindfallGrantSpec.pressure`).
   *
   * **Injected rather than imported**, and that is the module boundary doing its
   * job, exactly as `runPeriodicBoons`' `bankRenown` is: `pressLump` is the one
   * routine that presses a lump and it lives in `religion.ts`, which reads *this*
   * file — so the seam is handed in by the caller that holds both (`combat.ts`,
   * where a kill happens). A payout carrying a lump on a caller that offered no
   * presser presses nothing, which is the honest answer for a caller that did not
   * offer one.
   *
   * Since Devotion batch DV5 the founding seam hands one in too (`foundCityAt`,
   * `cities.ts`), for The Parishes' lump on the town just founded. Since
   * Devotion batch DV6 the conversion moment's seam hands one in as well
   * (`drainConversions`, `religion.ts`), for Pentecost's lump around the town
   * that turned. A lump pressed by the battle or the founding presser pays
   * its own conversion moments before it returns, so this function can be
   * called again from inside its own lump step. That is safe: the nested call
   * pays another payout, and changes nothing this call is still reading.
   *
   * `majority` is The Ribats' flag (batch DT14, `WindfallGrantSpec.pressure`). Only
   * the battle seam's presser reads it.
   */
  press?: (amount: number, range: number, at: { col: number; row: number }, majority?: true) => void,
): City[] {
  const touched: City[] = [];
  // **The day is spent here**, first and unconditionally, because this is the
  // moment the payout stops being a preview: every once-a-turn rider that rode
  // it is stamped now, before a coin moves, so a delivery that goes on to find
  // no town to feed has still cost the card its turn. See `WindfallPayout.
  // claims`, and `stampRiderClaims`, the one writer of the stamps.
  stampRiderClaims(state, player.id, payout.claims);
  if (payout.experienceAllMilitary) {
    for (const unit of [...state.units]) {
      if (unit.ownerId !== player.id || !isCombatant(unitDef(unit.type))) continue;
      settleRanksEarned(state, unit, grantExperience(state, unit, payout.experienceAllMilitary));
    }
  }
  // **The pieces first**, because a gifted soldier is a thing that arrives
  // somewhere and the yields are book-keeping. Delivered through `realiseItem`
  // — the one routine that means "the city now has the thing" — so the spawn
  // convention is production's own and this is not a second way to mint a unit.
  // A town with nowhere to put it keeps the gift undelivered rather than
  // stacking a piece on a full hex; `spawnTileFor` is the same refusal a
  // purchase gets.
  const told: { card: CardId; units: { type: UnitTypeId; count: number }[]; townIds: number[] }[] = [];
  for (const gift of payout.units) {
    // The town nearest the occasion by default, or (Dominion batch D5) the
    // capital or every town a scope admits, one unit for each.
    for (const city of grantTowns(state, player.id, gift, at)) {
      const tile = spawnTileFor(state, city, gift.type);
      if (!tile) continue;
      // `free`, because a windfall is by definition a thing nobody paid for:
      // the Levies' spearman and Camp Followers' stray go on no payroll. See
      // `Unit.freeUpkeep`, entry 2.
      realiseItem(state, city, { kind: 'unit', id: gift.type, tile }, {
        free: true, rank: gift.rank, person: gift.person, unitCopy: gift.unitCopy,
      });
      realized?.push({ type: gift.type, cityName: city.name });
      if (payout.tellUnits !== true) continue;
      let entry = told.find((row) => row.card === gift.card);
      if (entry === undefined) told.push((entry = { card: gift.card, units: [], townIds: [] }));
      const same = entry.units.find((row) => row.type === gift.type);
      if (same === undefined) entry.units.push({ type: gift.type, count: 1 });
      else same.count += 1;
      if (!entry.townIds.includes(city.id)) entry.townIds.push(city.id);
    }
  }
  for (const { card, units, townIds } of told) logCardNews(state, player, card, { kind: 'units', units, townIds });
  // **Science toward one technology** (Dominion batch D5, Copying the Enemy),
  // banked into that technology's own progress. The caller settles research,
  // as it does for every windfall that pays science.
  for (const banked of payout.techGrants ?? []) {
    bankTowardTech(state, player, banked.tech, banked.amount);
  }
  // **An Order draft opens at once** (Dominion batch D5, The New Code), free of
  // culture. `openFreeDraft` asks again whether one can open, because an
  // earlier rider on this payout may have opened one.
  if (payout.orderDrafts) grantOrderDrafts(state, player, payout.orderDrafts);
  if (payout.capturedTechnology) grantCapturedTechnology(state, player, payout.capturedTechnology);
  if (payout.completeResearch) completeCurrentResearch(state, player);
  // **A card from another empire's decks** (The Devshirme), taken as a pick
  // takes one, so its own on-draft grant is paid too.
  for (const drawn of payout.cards ?? []) {
    logCardNews(state, player, drawn.card, { kind: 'card', order: drawn.order });
    settleCardTaken(state, player, addToCollection(player, drawn.order));
  }
  // **The queues to finish** (The Registan) are written down and finished by
  // `settleFreshPayouts`. The technology may have landed inside a production
  // settlement (a Symposium's science), and a second settlement of the same
  // queue inside the first would finish the same item twice.
  for (const finish of payout.completeQueues ?? []) {
    for (const townId of finish.townIds) (player.statecraft.queueFinishes ??= []).push({ card: finish.card, townId });
  }
  if (payout.freeDraft === true) openFreeDraft(state, player);
  if (payout.freeRerolls) player.statecraft.freeRerolls = (player.statecraft.freeRerolls ?? 0) + payout.freeRerolls;
  const capturedTown = at && payout.grants.some(grant => grant.permanentTownYield) ? cityAt(state, at.col, at.row) : undefined;
  for (const grant of payout.grants) {
    // A grant promised for a later turn is kept, not banked (`afterTurns`).
    if (grant.afterTurns !== undefined && (grant.yield === 'gold' || grant.yield === 'science' || grant.yield === 'culture' || grant.yield === 'faith')) {
      (player.duePayments ??= []).push({ turn: state.turn + grant.afterTurns, yield: grant.yield, amount: grant.amount, card: grant.card });
      continue;
    }
    if (grant.toGreatWork === true) {
      if (greatWorkOpen(state)) addGreatWorkPoints(state, player.id, grant.amount);
      continue;
    }
    if (grant.permanentTownYield) {
      if (!capturedTown || capturedTown.ownerId !== player.id) continue;
      const totals = (capturedTown.captureGrants ??= []);
      let entry = totals.find(row => row.card === grant.card);
      if (!entry) {
        entry = { card: grant.card, yields: {} };
        totals.push(entry);
      }
      entry.yields[grant.yield] = (entry.yields[grant.yield] ?? 0) + grant.amount;
    } else if (grant.yield === 'gold' || grant.yield === 'science' || grant.yield === 'culture' || grant.yield === 'faith') {
      // The banks are a line of the meters too — see `collectYields` (batch M3).
      const banked = wagerIncome(state, player.id, grant.yield === 'gold' || grant.yield === 'faith' ? 'faithGold' : 'scienceCulture', grant.amount);
      if (grant.yield === 'gold') player.gold += banked;
      else if (grant.yield === 'science') player.sciencePool += banked;
      else if (grant.yield === 'culture') player.culturePool += banked;
      else player.faithPool += banked;
      logCardPayout(state, player, { card: grant.card, yield: grant.yield, amount: banked, at });
    } else {
      // Where the food and the hammers land (Dominion batch D3 added three
      // places): every town, the capital, the nearest town a scope admits,
      // Spolia's Opus town, or by default the town nearest the occasion.
      // **Spolia's production with no Opus begun is kept for it** (Dominion
      // batch D6): banked on the empire until a town raises the Opus
      // (`releaseOpusBank`, `cities.ts`).
      if (grant.toOpus === true && grant.yield === 'production' && opusCityOf(state, player.id) === null) {
        player.opusBank = (player.opusBank ?? 0) + grant.amount;
      } else {
        for (const city of grantTowns(state, player.id, grant, at)) {
          // The Journeymen (Scientific batch S6): the figure is for one
          // citizen, so each town is paid by its own citizens.
          const amount = grant.fromTownPopulation === true ? grant.amount * city.population : grant.amount;
          if (grant.yield === 'food') city.foodBasket += amount;
          else city.hammerBasket += amount;
          logCardPayout(state, player, { card: grant.card, yield: grant.yield, amount, at: at ?? { col: city.col, row: city.row }, townId: city.id });
          if (!touched.includes(city)) touched.push(city);
        }
      }
    }
    bumpEconomy(state);
  }
  if (capturedTown?.ownerId === player.id) refreshCityDerived(state, capturedTown);
  // **The lasting marks** (Expansionist batch E3): The Raising of the Land and
  // The Coming of the Water mark the land of the town where the occasion
  // happened, the town nearest its hex. `markTownLand` is the one routine that
  // marks a town's land, and it re-seats the town when a hex changed.
  for (const entry of payout.marks ?? []) {
    const town = at ? nearestOwnedCity(state, player.id, at) : (capitalCityOf(state, player.id) ?? null);
    if (town) markTownLand(state, town, entry.mark);
  }
  // **The land around the hex** (Magisterial batch MG9, The Landmark Bounds):
  // the unowned hexes beside the moment's hex join the nearest town. Before
  // the marks below, so a mark laid on the same moment sees the new borders.
  // `claimUnownedBeside` re-seats the town and redraws the empire's map. An
  // occasion with no hex claims nothing.
  if (at && payout.claimBeside === true) claimUnownedBeside(state, player.id, at);
  // **The marks around the hex** (Expansionist batch E9, The Marl Pits): the
  // six hexes beside the moment's hex, inside this empire's borders.
  // `markHexesBeside` re-seats each town that gained a mark. An occasion with
  // no hex marks nothing.
  if (at) {
    for (const entry of payout.marksBeside ?? []) markHexesBeside(state, player.id, at, entry.mark);
  }
  // **The citizens** (Expansionist batch E10, Veteran Colonies): granted in the
  // town the moment named, through `settlePopulationWindfall`, the one routine
  // that grants a citizen outright. No growth riders, because a soldier coming
  // home is not growth (the triage's reading 25); the size record still counts
  // it. The routine re-seats the town itself. A town that changed hands since
  // the payout was composed takes nothing.
  for (const entry of payout.citizens ?? []) {
    const town = cityById(state, entry.townId);
    if (town === undefined || town.ownerId !== player.id) continue;
    settlePopulationWindfall(state, town, entry.amount, { riders: false });
  }
  // **The whole army, made whole** — The Empire's. Written straight onto the
  // pieces rather than through `healUnits`, because that phase is the *rested*
  // rule and this is a windfall: a legion that marched into the breach this turn
  // is exactly the legion the clause is about. `state.units` order, so a replay
  // reproduces it.
  if (payout.healAll) {
    for (const unit of state.units) {
      if (unit.ownerId !== player.id) continue;
      unit.hp = unitMaxHp(unit, unitHealthBonus(state, player.id));
    }
  }
  // **The heal and the rank around the hex** (Dominion batch D8, The Soldiers'
  // Share). An occasion with no hex heals and raises nobody.
  if (at && payout.nearbyHealing) {
    for (const { unit, hp } of nearbyHealingTargets(state, player.id, at, payout.nearbyHealing)) unit.hp = hp;
  }
  if (at && ((payout.healWithin ?? 0) > 0 || (payout.rankWithin ?? 0) > 0)) {
    rallyAround(state, player, at, payout.healWithin ?? 0, payout.rankWithin ?? 0);
  }
  // **The only writer of `Player.timed`** — Crassus' bill, stamped at an
  // absolute turn like every other timed effect and swept by the same broom.
  // One entry per effect, `stampRite`'s shape, because every reader walks a flat
  // list and a nested one would be a second shape to unwrap.
  for (const hung of payout.timed) {
    const expiresTurn = state.turn + hung.turns;
    const town = hung.townId === undefined ? undefined : cityById(state, hung.townId);
    const target = hung.townId === undefined ? player : town;
    if (!target) continue;
    if (town && !touched.includes(town)) touched.push(town);
    const list = target.timed ?? [];
    // **A window renews, a bill stacks** (`WindfallGrantSpec.timed.renews`).
    // Renewing rewrites the expiry on the entries this same card already hung
    // and pushes nothing, so a card whose text is "in the last five turns" pays
    // once however often the moment comes. Keyed on the card alone: a card hangs
    // one window, and a row that hung two different windows off one occasion
    // would be two cards.
    if (hung.renews === true && list.some((held) => held.card === hung.card)) {
      for (const held of list) {
        if (held.card === hung.card) held.expiresTurn = expiresTurn;
      }
      target.timed = list;
      bumpEconomy(state);
      continue;
    }
    for (const effect of hung.effects) list.push({ card: hung.card, effect, expiresTurn });
    target.timed = list;
    // **What the realm is carrying is `liveEffects`' eighth source** (batch M3,
    // `slate.ts`) — Crassus' bill is an ordinary card effect in every ledger it
    // reaches, the meters' among them. Announced where it is hung.
    bumpEconomy(state);
  }
  // **The renown last**, and through `settleRenownWindfall` — the one place
  // renown is ever added, and the seam that opens a great-person offer the
  // moment the ladder fills. Last because that settlement can deal an offer, and
  // a deal is the loudest thing a windfall does: the coin, the pieces and the
  // bills should all be banked before the sheet comes up. One grant a line, so
  // two riders on one occasion read as two reasons in `explainRenown`.
  // **The lump**, before the renown and after the coin, for the timed bill's
  // reason: a conversion changes what a town is worth and the books above have
  // already been written. It needs the hex — a lump is pressed *somewhere* — so a
  // payout with no place to have happened presses nothing.
  if (payout.pressure.length > 0 && press && at) {
    for (const lump of payout.pressure) press(lump.amount, lump.range, at, lump.majority);
  }
  if (payout.renown.length > 0) {
    settleRenownWindfall(
      state,
      player,
      payout.renown.map((line) => ({ family: line.family ?? null, amount: line.amount })),
    );
  }
  // **A great person** (Scientific batch S8, The Invitations), after the
  // renown and for its reason: dealing an offer is the loudest thing a
  // windfall does. Through the routine a commission's great person uses, so a
  // seat with an offer already waiting gets the renown for the next one.
  for (const person of payout.people ?? []) {
    const grant = person.queueIfPending ? grantOrQueueGreatPersonOffer : grantGreatPersonOffer;
    grant(state, player, person.family);
  }
  return touched;
}

// --- the flag-shaped hooks --------------------------------------------------

/**
 * **Does this empire's law declare this rule?** The one flag-shaped reading.
 *
 * Four functions stood here before batch H6 — one per flag kind — and they were
 * the same six lines four times over: walk the live list, compare the id, answer
 * yes. The four kinds are one `rule` shape now (`CardRuleEffect`) and this is
 * the whole of what reads it.
 *
 * The **doors below stay four** and stay typed, because that half was never the
 * duplication: a seam that means "is a chop free" has no business being able to
 * ask whether the wild is passive, and a sub-union each is what refuses it at
 * compile time. Every one of them is one line onto this walk.
 */
function cardRuleHolds(
  state: GameState,
  playerId: number,
  rule: CardFlagRuleId,
  type?: UnitTypeId,
  /**
   * The whole piece, where the caller has one (`cardBehaviorRuleFor`). A row
   * naming a `rank` is asked only then, and skipped otherwise, for `class`'
   * reason below.
   */
  piece?: Unit,
): boolean {
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== rule) continue;
    // **A filtered row is asked only where a piece is in hand.** A caller with
    // no `type` is asking the empire's question ("is a chop free here"), and a
    // row that named a silhouette has nothing to say to it — so it is skipped
    // rather than admitted, which is the honest reading of a narrowing nobody
    // can evaluate. A row naming no class answers every caller, which is what
    // every rule written before `CardRuleEffect.class` meant.
    if (effect.class !== undefined) {
      if (type === undefined) continue;
      if (!unitMatches(type, effect.class)) continue;
    }
    // The Varangian Guard's Elites (Dominion batch D2): a rank is a fact about
    // the piece, so a row naming one needs the piece itself.
    if (effect.rank !== undefined) {
      if (piece === undefined) continue;
      if (!holdsRank(piece, effect.rank)) continue;
    }
    return true;
  }
  return false;
}

/** Does this empire hold a card declaring this action rule? */
/** **May this empire's towns buy this city project with gold?** The Choregia's Festival (`goldBuysProject`). */
export function cardBuysProject(state: GameState, playerId: number, project: ProjectId): boolean {
  return effectsOfKind(state, playerId, 'rule').some(
    ({ effect }) => effect.rule === 'goldBuysProject' && effect.project === project,
  );
}

export function cardActionRule(state: GameState, playerId: number, rule: ActionRuleId): boolean {
  return cardRuleHolds(state, playerId, rule);
}

/**
 * **The card that makes this empire's domestic routes pay their origin a
 * copy**, or `null` (Commerce batch T3, The Return Leg: the
 * `homeRoutesPayOrigin` rule).
 *
 * `cardActionRule` with the card kept, because the copy is labelled lines in
 * the origin's fold and a line names the card that pays it (rule 5). The first
 * live row naming the rule wins: two cards holding it would still pay one
 * copy, because the rule says the origin is paid a copy and not a copy per
 * card. Read by `cityReturnLegYields` (`routeYields.ts`) and by `trade.ts`,
 * which refreshes the origin when a home route starts or ends.
 */
export function cardReturnLeg(
  state: GameState,
  playerId: number,
  rule: 'homeRoutesPayOrigin' | 'doubleCapturedDestinationRoutes' = 'homeRoutesPayOrigin',
): { card: CardId; source: string } | null {
  for (const { card, source, effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule === rule) return { card, source };
  }
  return null;
}

/**
 * **How far a great general may stand from a town for a unit gained there to
 * appear beside the general** (Dominion batch D12, Rally to the Standard: the
 * `rallyToGeneral` rule and its `range`). The largest range of the live rows
 * whose `class` admits this type, or `null` when no row does. A row with no
 * range reaches nothing. Read by `spawnTileFor` (`cities.ts`).
 */
export function cardRallyRange(state: GameState, playerId: number, type: UnitTypeId): number | null {
  let reach: number | null = null;
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'rallyToGeneral') continue;
    if (effect.class !== undefined && !unitMatches(type, effect.class)) continue;
    if (effect.range === undefined || effect.range < 0) continue;
    reach = reach === null ? effect.range : Math.max(reach, effect.range);
  }
  return reach;
}

/**
 * **Does this action rule hold in this town?** The reader for the rules that
 * carry a `scope` (`CardRuleEffect.scope`): the three faith-purchase rules,
 * asked by `purchase.ts` with the town and the piece in hand. A row's `class`
 * is asked of `type` when one is given and refuses a caller that gives none,
 * exactly as `cardRuleHolds` does. A row's `buildingCategory` is asked of
 * `building` in the same way (Devotion batch DV3, The Gifts of the Faithful).
 */
export function cardActionRuleAt(
  state: GameState,
  city: City,
  rule: ActionRuleId,
  type?: UnitTypeId,
  building?: BuildingId,
): boolean {
  for (const { effect } of cityEffectsOfKind(state, city, 'rule')) {
    if (effect.rule !== rule) continue;
    if (effect.class !== undefined) {
      if (type === undefined || !unitMatches(type, effect.class)) continue;
    }
    if (effect.buildingCategory !== undefined) {
      if (building === undefined || !isBuildingOfCategory(building, effect.buildingCategory)) continue;
    }
    if (effect.scope !== undefined && !cityScopeAdmits(state, city, effect.scope)) continue;
    return true;
  }
  return false;
}

/**
 * **Does this city rule hold in this town?** The reader for the city rules
 * that carry a `scope` (`CardRuleEffect.scope`), asked with the town in hand:
 * `pacified` (The Bakufu, The Consular Roads, Dominion batch D4), which
 * `runUnrest` asks of each town in unrest. A row with no scope holds in every
 * town of the town's owner.
 */
export function cardCityRuleAt(state: GameState, city: City, rule: CityRuleId | 'goldBuildingsCountTwice'): boolean {
  for (const { effect } of effectsOfKind(state, city.ownerId, 'rule')) {
    if (effect.rule !== rule) continue;
    if (effect.scope !== undefined && !cityScopeAdmits(state, city, effect.scope)) continue;
    return true;
  }
  return false;
}

/**
 * **How many more hexes this town works for the soldiers standing in it**
 * (Dominion batch D13, The Limitanei: the `garrisonWorks` rule and its
 * `max`). It walks the rows as `cardCityRuleAt` does, scope included, and
 * keeps the largest cap of the rows that hold here. A row with no `max` lets
 * every soldier count. The answer is the town's garrison (`garrisonOf`, ships
 * included) up to that cap, or 0 when no row holds.
 *
 * Read by `chooseCitizens` (`cities.ts`), which adds it to the citizens' seats.
 * It is one function so that the assigner and any panel that wants to say how
 * many of a town's worked hexes are the soldiers' read the same number.
 */
export function cardGarrisonSeats(state: GameState, city: City): number {
  let cap: number | null = null;
  for (const { effect } of effectsOfKind(state, city.ownerId, 'rule')) {
    if (effect.rule !== 'garrisonWorks') continue;
    if (effect.scope !== undefined && !cityScopeAdmits(state, city, effect.scope)) continue;
    const most = effect.max ?? Number.POSITIVE_INFINITY;
    cap = cap === null ? most : Math.max(cap, most);
  }
  if (cap === null || cap <= 0) return 0;
  return Math.min(garrisonOf(state, city).length, cap);
}

// --- what a town holds --------------------------------------------------------

/** One building a card says a town holds, and the card that says so. */
interface HeldBuilding {
  building: BuildingId;
  card: CardId;
  /** The card's live label, "Order · The Cura Aquarum". */
  source: string;
}

/**
 * Raised while `cardHeldBuildings` asks a row's scope. A scope that asks what
 * a town holds then reads only what the town built, so a row scoped on its own
 * building cannot ask this function for the answer it is computing. It is the
 * cut `conditionDepth` and `suppliesDepth` make, one question over.
 */
let heldDepth = 0;

/**
 * **The buildings a card says this town holds, that it did not build**
 * (Expansionist batch E12, The Cura Aquarum: the `holdsBuilding` city rule).
 * The only reader of the rule.
 *
 * Each live row of the owner names a building and a scope. A row adds its
 * building when:
 *
 *   · the building is not a wonder or an empire building. Those are read from
 *     the empire's own walk (`buildLiveEffects`), which may not ask the law it
 *     is building, so a card cannot grant one;
 *   · the town did not build it. A building the town built is already held;
 *   · no earlier row granted it;
 *   · the row's scope admits the town. The Cura Aquarum's scope was
 *     `connected`, which admits the capital since the ruling of 2026-12-19.
 *
 * In the order of the owner's live list, so the answer is a fact about the
 * state. Not remembered, because a scope may read anything on the board. A seat that holds no such row pays one walk of
 * its memoised rules.
 */
export function cardHeldBuildings(state: GameState, city: City): HeldBuilding[] {
  if (heldDepth > 0) return [];
  const rows = effectsOfKind(state, city.ownerId, 'rule');
  let any = false;
  for (const { effect } of rows) {
    if (effect.rule === 'holdsBuilding' && effect.building !== undefined) {
      any = true;
      break;
    }
  }
  if (!any) return [];
  const list: HeldBuilding[] = [];
  heldDepth += 1;
  try {
    for (const { source, card, effect } of rows) {
      if (effect.rule !== 'holdsBuilding') continue;
      const id = effect.building;
      if (id === undefined || oneOfAKind(id)) continue;
      if (city.buildings.includes(id)) continue;
      if (list.some((held) => held.building === id)) continue;
      if (effect.scope !== undefined && !cityScopeAdmits(state, city, effect.scope)) continue;
      list.push({ building: id, card, source });
    }
  } finally {
    heldDepth -= 1;
  }
  return list;
}

/**
 * **The buildings this town holds, for what they do** (Expansionist batch E12,
 * the triage's reading 33). What the town built (`City.buildings`, in build
 * order), then each building a card says it holds (`cardHeldBuildings`).
 *
 * The one reading of a town's buildings for their effects. Every reader of a
 * building's effect asks this or `townHoldsBuilding`: the building's own
 * effects (`cityBuildingEffects`), its water and its other markers (the
 * readings in `buildingEffects.ts`, which are handed this list), its lines in
 * the town fold (`explainCityBuildings`, `productionModifiers`, the ground's
 * lines in `cityContext`), and the card scopes and counts that ask what a
 * town holds. The readers of what was built keep reading `City.buildings`:
 * score, maintenance, triumphs, wagers, purchase, the build list, the
 * completion moment and a building's age. `test/sim/decks/expansionistCura.test.ts`
 * pins both lists.
 *
 * The second copies a town holds under The New Exchange (`City.buildingCopies`)
 * come after what it built and before what the cards grant, so a copy does
 * everything the first does.
 *
 * The town's own array when no card grants anything and the town holds no
 * second copy, which is every town in a game where nobody holds such a card.
 */
export function townBuildings(state: GameState, city: City): readonly BuildingId[] {
  const held = cardHeldBuildings(state, city);
  const copies = city.buildingCopies;
  if (held.length === 0 && (copies === undefined || copies.length === 0)) return city.buildings;
  return [...city.buildings, ...(copies ?? []), ...held.map((entry) => entry.building)];
}

/**
 * **May this town raise a second copy of this building now?** (The New
 * Exchange, the `secondGoldBuildings` rule.) True when the town holds the
 * first copy and not yet the second, the building is a gold building that is
 * not a wonder and not held once per empire, and the town's owner holds the
 * rule.
 *
 * The one answer every gate that refuses "already built" asks before it
 * refuses: `validateQueue` (`commands.ts`), `purchaseError` (`purchase.ts`),
 * `settleProduction`'s drop and `realiseItem` (`cities.ts`), and the city
 * panel's build list. So the list offers what the reducer takes.
 */
export function secondBuildingCopyOpen(state: GameState, city: City, id: BuildingId): boolean {
  if (!city.buildings.includes(id)) return false;
  if (city.buildingCopies?.includes(id) === true) return false;
  const def = buildingDef(id);
  if (!isBuildingOfCategory(id, 'gold') || isWonder(id) || def.oncePerEmpire === true) return false;
  return cardActionRule(state, city.ownerId, 'secondGoldBuildings');
}

/** **Does this town hold this building, for what it does?** See `townBuildings`. */
export function townHoldsBuilding(state: GameState, city: City, id: BuildingId): boolean {
  return townBuildings(state, city).includes(id);
}

/**
 * **The public works a town holds, for the cards**: card yields and commission
 * goals both count them.
 *
 * The public work buildings it holds (`townBuildings`), and since the
 * Expansionist build of 2026-12-18 two more things:
 *   - each hex of the town that carries a work marked `publicWork` (the mill
 *     pond), see `publicWorkHexesIn`;
 *   - under The Roman Plan, each kind of public work the capital holds and a
 *     connected town does not (`romanPlanKinds`).
 */
export function publicWorksInTown(state: GameState, town: City): number {
  return (
    townBuildings(state, town).filter(isPublicWork).length +
    publicWorkHexesIn(state, town).length +
    romanPlanKinds(state, town).length
  );
}

/**
 * **The kinds of public work a town holds, for the cards**: each public work
 * building once, the improvement row of each public work hex once, and the
 * kinds The Roman Plan lends a connected town. The Travelling Masons counts
 * these.
 */
export function publicWorkKindsInTown(state: GameState, town: City): string[] {
  const kinds = ownPublicWorkKinds(state, town);
  for (const kind of romanPlanKinds(state, town)) kinds.push(kind);
  return kinds;
}

/** The kinds a town holds itself: its public work buildings and works, each once. */
function ownPublicWorkKinds(state: GameState, town: City): string[] {
  const kinds: string[] = [];
  for (const id of townBuildings(state, town)) {
    if (isPublicWork(id) && !kinds.includes(id)) kinds.push(id);
  }
  for (const work of publicWorkHexesIn(state, town)) {
    if (!kinds.includes(work)) kinds.push(work);
  }
  return kinds;
}

/**
 * **What The Roman Plan lends a town**: each kind of public work the capital
 * holds that the town does not hold itself, when the town is connected and its
 * owner holds the rule (`connectedTownsShareCapitalWorks`). The capital is a
 * connected town (the ruling of 2026-12-19), but it is lent nothing, because
 * its own works would count twice. A kind the town holds counts once (the
 * build list of 2026-12-18).
 */
function romanPlanKinds(state: GameState, town: City): string[] {
  if (!cardBehaviorRule(state, town.ownerId, 'connectedTownsShareCapitalWorks')) return [];
  const capital = capitalCityOf(state, town.ownerId);
  if (capital === undefined || capital.id === town.id) return [];
  if (!cityScopeAdmits(state, town, { test: 'connected' })) return [];
  const own = ownPublicWorkKinds(state, town);
  return ownPublicWorkKinds(state, capital).filter((kind) => !own.includes(kind));
}

/**
 * **The improvement rows of this town's hexes that count as public works**
 * (`ImprovementDef.publicWork`, the mill pond), one entry per hex. The walk of
 * the board is kept per turn on the ground clock, as the meters keep the
 * happiness works (`explainHappiness`), so a town asks a map lookup and not a
 * sweep. A pillaged work does not count.
 */
export function publicWorkHexesIn(state: GameState, town: City): readonly ImprovementId[] {
  const byTown = slateMemo(state, 'ground', 'publicWorkHexes', 'towns', () => {
    const found = new Map<number, ImprovementId[]>();
    const tiles = state.map.tiles;
    for (let index = 0; index < tiles.length; index++) {
      const work = tiles[index]!.improvement;
      if (work === undefined || improvementDef(work).publicWork !== true) continue;
      const owner = state.tileOwner[index];
      if (owner === null || owner === undefined) continue;
      const list = found.get(owner) ?? [];
      list.push(work);
      found.set(owner, list);
    }
    return found;
  });
  return byTown.get(town.id) ?? [];
}

/**
 * **How much further this empire's abilities that count or pay towns within a
 * range reach**, in hexes: the sum of its `townRangeReach` rows (Empire
 * Without End). Every such ability asks `townsInRange`, which adds this.
 */
export function townRangeReach(state: GameState, playerId: number): number {
  let reach = 0;
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule === 'townRangeReach') reach += effect.range ?? 0;
  }
  return reach;
}

/**
 * **The other towns of this empire within `base` hexes of this one**, the
 * reach lengthened by `townRangeReach`. Centre to centre on the wrapped board,
 * in founding order (`citiesOf`). The town itself is never in the list. The
 * one reading for The Daughter Towns, The Ever-Normal Granaries, The
 * Travelling Masons, The Same Track, The Builder Kings and The Corvée.
 */
export function townsInRange(state: GameState, playerId: number, from: City, base: number): City[] {
  const reach = base + townRangeReach(state, playerId);
  const eye = offsetToAxial(from.col, from.row);
  return citiesOf(state, playerId).filter(
    (town) => town.id !== from.id && wrappedDistance(state.map, eye, offsetToAxial(town.col, town.row)) <= reach,
  );
}

/**
 * **The first row of this empire's law that declares this rule, with its
 * range**, or `null`. For the rules that pay towns within a range (The Same
 * Track, The Corvée, The Builder Kings), which need the row's figure and its
 * card's name as well as the yes or no.
 */
export function cardRangedRule(
  state: GameState,
  playerId: number,
  rule: BehaviorRuleId,
): { card: CardId; source: string; range: number } | null {
  for (const { card, source, effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== rule) continue;
    return { card, source, range: effect.range ?? 0 };
  }
  return null;
}

/**
 * **The connected towns within a ranged rule's reach of this town**, other
 * than the town itself, in founding order. "Connected" is the `connected`
 * scope, so the capital is among them when it is in reach (the ruling of
 * 2026-12-19). The town that receives must be connected; the town that gives
 * need not be (the build list of 2026-12-18).
 */
export function connectedTownsInRange(state: GameState, from: City, range: number): City[] {
  return townsInRange(state, from.ownerId, from, range).filter((town) =>
    cityScopeAdmits(state, town, { test: 'connected' }),
  );
}

/** **How many times this empire's alliances pay it**: two under The Grand Alliance, else one. */
export function alliancePayTimes(state: GameState, playerId: number): number {
  return cardBehaviorRule(state, playerId, 'alliancesPayTwice') ? 2 : 1;
}

/**
 * **The extra science toward this technology from the empires this one trades
 * with** (`partnerTechScience`, The Foreign Correspondents): one row for each
 * card, and none when no such empire knows the technology. The partners are
 * asked only when a card is held, because the question walks the routes.
 */
export function cardPartnerScience(state: GameState, playerId: number, tech: TechId): { source: string; percent: number }[] {
  const rows: { source: string; percent: number }[] = [];
  for (const { source, effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule === 'partnerTechScience') rows.push({ source, percent: effect.percent ?? 0 });
  }
  if (rows.length === 0) return rows;
  const partners = tradingPartnerSeats(state, playerId);
  const known = realPlayers(state).some((seat) => partners.includes(seat.id) && seat.techsResearched.includes(tech));
  return known ? rows : [];
}

/**
 * **The movement each hex of this empire's land costs an enemy unit** beyond the
 * usual price (`slowBorders`, The Border Marches), summed over the rows that
 * say it. `0` when no card does. `slowGroundFor` (`pathfind.ts`) is the reader.
 */
export function cardBorderToll(state: GameState, playerId: number): number {
  let toll = 0;
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule === 'slowBorders') toll += effect.value ?? 0;
  }
  return toll;
}

/**
 * **The damage an enemy unit takes for ending a turn inside this empire's
 * borders** (`bordersWound`, The Pré Carré): the card that says it and the
 * damage, or `null`. Two rows add up under the first one's name.
 * `runBorderWounds` (`combat.ts`) is the reader.
 */
export function cardBorderWound(state: GameState, playerId: number): { card: CardId; damage: number } | null {
  const rows = effectsOfKind(state, playerId, 'rule').filter(({ effect }) => effect.rule === 'bordersWound');
  const damage = rows.reduce((sum, { effect }) => sum + (effect.value ?? 0), 0);
  return damage > 0 ? { card: rows[0]!.card, damage } : null;
}

/**
 * **The cards this empire takes from one Order hand**: 1, or the highest
 * `picksPerHand` figure it holds (The Estates General).
 */
export function cardPicksPerHand(state: GameState, playerId: number): number {
  return Math.max(1, ...ruleFigures(state, playerId, 'picksPerHand', 'value'));
}

/**
 * **May this empire pay faith for what gold buys?** The one reading of
 * `faithBuysAsGold` (The Commendams).
 *
 * With `goldRule`, the thing is one that gold buys only under a rule of its own,
 * so the answer is yes only while that rule holds too.
 */
export function faithPaysForGold(state: GameState, playerId: number, goldRule?: ActionRuleId): boolean {
  return cardRuleHolds(state, playerId, 'faithBuysAsGold') &&
    (goldRule === undefined || cardRuleHolds(state, playerId, goldRule));
}

/** May this empire buy hexes with faith? The Temenos, or The Commendams. */
export function faithMayBuyHexes(state: GameState, playerId: number): boolean {
  return cardRuleHolds(state, playerId, 'faithBuysHexes') || faithPaysForGold(state, playerId);
}

/**
 * **The gold this empire spends for each great merchant** (`spendingCallsMerchants`,
 * The Welser House), or `null` without the rule. The lowest figure of several
 * rows applies. `payMerchantLedgers` (`freshPayouts.ts`) is the reader.
 */
export function cardMerchantPrice(state: GameState, playerId: number): number | null {
  let price: number | null = null;
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'spendingCallsMerchants' || !((effect.value ?? 0) > 0)) continue;
    price = price === null ? effect.value! : Math.min(price, effect.value!);
  }
  return price;
}

/**
 * **This empire's towns that a scoped rule reaches**, in founding order: a town
 * once, however many rows of the rule admit it. The Court of Rudolf II
 * (`techStartsSymposium`) and The Inward Roads (`capitalSharesBuildings`).
 */
export function townsUnderRule(
  state: GameState,
  playerId: number,
  rule: 'techStartsSymposium' | 'capitalSharesBuildings',
): City[] {
  const rows = effectsOfKind(state, playerId, 'rule').filter(({ effect }) => effect.rule === rule);
  if (rows.length === 0) return [];
  return citiesOf(state, playerId).filter((town) =>
    rows.some(({ effect }) => cityScopeAdmits(state, town, effect.scope, playerId)),
  );
}

/**
 * **A town's size, for the cards**: its citizens, twice over under The
 * Lustrum (`citizensCountTwice`). Never what the town costs: the meters, the
 * levies and growth read `City.population` itself.
 */
export function cardTownSize(state: GameState, city: City): number {
  return cardBehaviorRule(state, city.ownerId, 'citizensCountTwice') ? city.population * 2 : city.population;
}

/**
 * `townBuildings` in the shape the readings of `buildingEffects.ts` are asked
 * of (`BuildingShelf`). That file is a leaf and cannot ask the cards, so every
 * caller in the simulation hands it this. The town itself when no card grants
 * it anything.
 */
export function townShelf(state: GameState, city: City): { buildings: readonly BuildingId[] } {
  const buildings = townBuildings(state, city);
  return buildings === city.buildings ? city : { buildings };
}

/**
 * **How many hexes this ship raids at the end of its owner's turn** (Dominion
 * batch D14, The Longships: the `shoreRaid` rule, the triage's reading 35), or
 * 0 when no live row of the owner holds the rule for this piece.
 *
 *   · Only a naval combat unit raids, because the card says "ships". A land
 *     unit answers 0 whatever its row's `class` says.
 *   · A row's `class` and `rank` are asked of the ship, as `cardRuleHolds`
 *     asks them.
 *   · One hex for each ship each turn, times Double Time's repeats when the
 *     row is an Order's (`turnEffectRepeats`). The raid happens at the end of
 *     a turn, and Double Time repeats an Order's end-of-turn effects.
 *   · Of several rows, the largest count wins. Two rows never add up.
 *
 * Read by `raidFromTheSea` (`improvements.ts`).
 */
export function cardShoreRaids(state: GameState, unit: Unit): number {
  const def = unitDef(unit.type);
  if (def.category !== 'naval' || !isCombatant(def)) return 0;
  let times = 0;
  for (const { card, effect } of effectsOfKind(state, unit.ownerId, 'rule')) {
    if (effect.rule !== 'shoreRaid') continue;
    if (effect.class !== undefined && !unitMatches(unit.type, effect.class)) continue;
    if (effect.rank !== undefined && !holdsRank(unit, effect.rank)) continue;
    times = Math.max(times, turnEffectRepeats(state, unit.ownerId, card));
  }
  return times;
}

// --- the Opus siege and interdict -------------------------------------------

/** The besieger that stops a town's Magnum Opus, and the card its line names. */
export interface OpusSiege {
  /** The empire whose law holds the `siegeProductionBlock` rule. */
  playerId: number;
  /** The card that holds the rule. */
  card: CardId;
  /** The card's name, which labels the line in the town's breakdown. */
  source: string;
}

/**
 * **Which rival stops this town's work on a Magnum Opus** (Dominion batch D14,
 * Circumvallation: the `siegeProductionBlock` rule, the triage's reading 37), or `null`.
 *
 * The first empire in `realPlayers` order that:
 *
 *   · is not the town's owner;
 *   · holds the rule in its law;
 *   · can lay a siege at all (the `siege` ability, the same test `siegeField`
 *     asks), so its units count among the besiegers;
 *   · has a combat unit on one of the six hexes around the town.
 *
 * The first of that empire's rows names the line.
 *
 * This does not ask whether the town is under siege or what it builds.
 * `explainOpusGate` (`yields/town.ts`) asks both, because the siege reading
 * (`underSiege`) lives in `combat.ts`, which this module does not import.
 */
export function cardOpusSiegeBy(state: GameState, city: City): OpusSiege | null {
  if (!siegeProductionBlockInForce(state)) return null;
  const centre = getTileAt(state.map, city.col, city.row);
  if (!centre) return null;
  for (const player of realPlayers(state)) {
    if (player.id === city.ownerId) continue;
    const row = effectsOfKind(state, player.id, 'rule').find(({ effect }) => effect.rule === 'siegeProductionBlock');
    if (row === undefined) continue;
    if (!canBesiegeFrom(state, player, centre)) continue;
    return { playerId: player.id, card: row.card, source: row.source };
  }
  return null;
}

function canBesiegeFrom(state: GameState, player: Player, centre: Tile): boolean {
  return techsGrant(player.techsResearched, 'siege') && combatUnitBeside(state, player.id, centre);
}

/** A shared siege applies the largest damage bonus among its participating empires once. */
export function siegeDamageBonus(state: GameState, city: City): number {
  const centre = getTileAt(state.map, city.col, city.row);
  if (!centre) return 0;
  let highest = 0;
  for (const player of realPlayers(state)) {
    if (player.id === city.ownerId) continue;
    const lines = cardRulePercent(state, player.id, 'siegeDamage');
    if (lines.length === 0 || !canBesiegeFrom(state, player, centre)) continue;
    highest = Math.max(highest, lines.reduce((sum, line) => sum + line.percent, 0));
  }
  return highest;
}

/**
 * **Does any empire hold the `siegeProductionBlock` rule?** `stepIsSeen` (`movement.ts`) asks
 * this on a soldier's step, because `cardOpusSiegeBy` can read where soldiers stand
 * only for such an empire. Remembered on the economy clock, because a step asks it
 * and a law that changes announces.
 */
export function siegeProductionBlockInForce(state: GameState): boolean {
  return slateMemo(state, 'economy', 'siegeProductionBlock', '', () =>
    realPlayers(state).some((player) =>
      effectsOfKind(state, player.id, 'rule').some(({ effect }) => effect.rule === 'siegeProductionBlock'),
    ),
  );
}

/** The scope a town answers when asked whether it follows a reader's religion. */
const FOLLOWS_READERS_RELIGION: CityScope = { test: 'follows' };

/**
 * **Which rival stops this town's work on a Magnum Opus by its faith**
 * (Devotion batch DV7, The Interdict: the `workInterdict` rule, the triage's
 * reading 29), or `null`.
 *
 * The first empire in `realPlayers` order that:
 *
 *   · is not the town's owner;
 *   · holds the rule in its law;
 *   · is paid by the religion the town follows (the `follows` scope, with
 *     that empire as the reader, which is how The Confessors asks it).
 *
 * The first of that empire's rows names the line, as `cardOpusSiegeBy` does.
 * This does not ask what the town builds: `explainOpusGate` asks that first.
 */
export function cardOpusInterdictBy(state: GameState, city: City): OpusSiege | null {
  for (const player of realPlayers(state)) {
    if (player.id === city.ownerId) continue;
    const row = effectsOfKind(state, player.id, 'rule').find(({ effect }) => effect.rule === 'workInterdict');
    if (row === undefined) continue;
    if (!cityScopeAdmits(state, city, FOLLOWS_READERS_RELIGION, player.id)) continue;
    return { playerId: player.id, card: row.card, source: row.source };
  }
  return null;
}

/**
 * **The production this town loses to rivals whose religion it follows** (The
 * Excommunications, `faithfulEnemiesSlow`): one line for each empire that holds
 * the rule, is at war with the town's owner, and is paid by the religion most of
 * the town's citizens follow (the `follows` scope with that empire as the
 * reader, as `cardOpusInterdictBy` asks it). `cityYieldPercents`
 * (`yields/town.ts`) is the reader.
 *
 * Only the first empire in `realPlayers` order applies: a town follows one
 * religion, and one empire holds its holy city, so a second line could come only
 * from a second row of the same empire, and the penalty is not doubled.
 */
export function cardExcommunicationOn(state: GameState, city: City): { card: CardId; source: string; percent: number } | null {
  for (const holder of excommunicators(state)) {
    if (holder.playerId === city.ownerId || !atWar(state, holder.playerId, city.ownerId)) continue;
    if (!cityScopeAdmits(state, city, FOLLOWS_READERS_RELIGION, holder.playerId)) continue;
    return { card: holder.card, source: holder.source, percent: holder.percent };
  }
  return null;
}

/** The empires that hold the `faithfulEnemiesSlow` rule. Kept on the economy clock, because every fold of every town asks it. */
function excommunicators(state: GameState): { playerId: number; card: CardId; source: string; percent: number }[] {
  return slateMemo(state, 'economy', 'faithfulEnemiesSlow', '', () =>
    realPlayers(state).flatMap((player) => {
      const row = effectsOfKind(state, player.id, 'rule').find(({ effect }) => effect.rule === 'faithfulEnemiesSlow');
      return row === undefined
        ? []
        : [{ playerId: player.id, card: row.card, source: row.source, percent: row.effect.percent ?? 0 }];
    }),
  );
}

/**
 * **The price this empire's cards set on one act of the clergy, in charges**
 * (Devotion batch DV7, The Anchorites: the `chargePrice` rule, the triage's
 * reading 27), or `null` when no live row prices the act.
 *
 * A row prices an act when its `verb` names it and it carries a `value`. With
 * two rows for one act, the lower price applies, because a price is one
 * figure and two cards do not lower it twice. The price is floored and never
 * below nought. Read in one place, `chargeCostOf` (`religion.ts`), which falls
 * back to `rules.religion.prophetCosts` when this answers `null`.
 */
export function cardChargePrice(state: GameState, playerId: number, verb: ChargeVerbName): number | null {
  let price: number | null = null;
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'chargePrice' || effect.verb !== verb || effect.value === undefined) continue;
    const set = Math.max(0, Math.floor(effect.value));
    price = price === null ? set : Math.min(price, set);
  }
  return price;
}

/** Does a combat unit of this empire stand on one of the six hexes around this one? */
function combatUnitBeside(state: GameState, playerId: number, centre: Tile): boolean {
  const ring = neighborTiles(state.map, tileHex(centre));
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    if (!isCombatant(unitDef(unit.type))) continue;
    if (ring.some((hex) => hex.col === unit.col && hex.row === unit.row)) return true;
  }
  return false;
}

// --- the one-to-a-realm building limit --------------------------------------

/**
 * **May this empire raise this building in more than one town?** Caravanserai
 * Cities' one question (batch C7, `ActionRuleId`'s `buildsEverywhere`).
 *
 * A reader of its own rather than `cardActionRule` because the rule names a
 * *building* and `cardRuleHolds` only knows how to narrow by a unit filter. The
 * default is the opposite of that filter's, deliberately: a row naming no
 * building matches nothing. A missing unit filter widens a rule that was already
 * about the whole army; a missing building id would widen a rule that is about
 * one row, and "every building in the game loses its limit" is not a sentence
 * any card says.
 *
 * It answers about the **limit** alone. The building is still whatever class its
 * row says it is — `isEmpireBuilding` is untouched by this — which is the user's
 * ruling and the reason the two markers were split.
 */
export function cardBuildsEverywhere(
  state: GameState,
  playerId: number,
  building: BuildingId,
): boolean {
  return cardLimitLifts(state, playerId, building).length > 0;
}

/**
 * **One lift of the one-to-a-realm limit on a building** (`buildsEverywhere`).
 * `max` is the most extra copies the lift allows in all, absent for no limit
 * (Caravanserai Cities); `scope` is the towns an extra copy may be built in,
 * absent for every town. See `CardRuleEffect.max` and `.scope`.
 */
export interface LimitLift {
  card: CardId;
  max?: number;
  scope?: CityScope;
}

/**
 * **Every lift this empire's cards put on one building's limit**, in walk
 * order (Scientific batch S8). A row lifts a building when it names that row
 * (`building`, Caravanserai Cities) or names every great house
 * (`empireBuilding`, The Second Seat), the Magnum Opus excepted (reading 89).
 * `buildError` reads the counts and the towns; `cardBuildsEverywhere` asks only
 * whether there is one.
 */
export function cardLimitLifts(state: GameState, playerId: number, building: BuildingId): LimitLift[] {
  const lifts: LimitLift[] = [];
  for (const { card, effect } of pickKind(liveEffects(state, playerId), 'rule')) {
    if (effect.rule !== 'buildsEverywhere') continue;
    const reaches =
      effect.building === building ||
      (effect.empireBuilding === true &&
        isEmpireBuilding(building) &&
        buildingDef(building).endsTheGame !== true);
    if (!reaches) continue;
    // The Külliye (batch DT6, reading 25): not the rows that grant a bead.
    if (effect.skipsBeadRows === true && grantsABead(building)) continue;
    lifts.push({
      card,
      ...(effect.max !== undefined ? { max: Math.max(0, Math.floor(effect.max)) } : {}),
      ...(effect.scope !== undefined ? { scope: effect.scope } : {}),
    });
  }
  return lifts;
}

// --- behaviour rules and refusals -------------------------------------------

/**
 * Does this empire hold a card declaring this behaviour rule?
 *
 * `type` is the **piece the rule is being asked about**, for the rows that name
 * a silhouette (`CardRuleEffect.class` — Riders of the Steppe's free raid). A
 * seam asking about the empire rather than about a piece leaves it out, and only
 * the unfiltered rows answer it: see `cardRuleHolds`.
 */
export function cardBehaviorRule(
  state: GameState,
  playerId: number,
  rule: BehaviorRuleId,
  type?: UnitTypeId,
): boolean {
  return cardRuleHolds(state, playerId, rule, type);
}

/**
 * **Does its owner's law protect this laden caravan?** The one answer to both
 * rules (batch DT6), asked by `tradeIsShielded` (`combat.ts`, the blow) and
 * `arriveOnTile` (`arrival.ts`, the arrival), so the two seams cannot disagree.
 *
 * `tradersUnplunderable` covers every caravan. `foreignTradersUnplunderable` (The
 * Muda) covers a caravan whose route ends abroad. It asks `routeCities`, so a route
 * that has stopped describing the board is no route and has no cover: when the
 * owner goes to war with the destination's owner, the cart can be struck.
 *
 * The caller has already checked that the piece trades and carries a route.
 */
export function cardTraderShielded(state: GameState, unit: Unit): boolean {
  if (cardBehaviorRule(state, unit.ownerId, 'tradersUnplunderable')) return true;
  if (!cardBehaviorRule(state, unit.ownerId, 'foreignTradersUnplunderable')) return false;
  const ends = routeCities(state, unit);
  return ends !== null && routeIsInternational(ends.from, ends.to);
}

/**
 * **The name of the first live card in this seat's law that declares this rule**,
 * or `null` when no card does (batch DT7).
 *
 * The refusals print the card's name, so a player who is refused can see which of
 * their cards closed the door. The gates build their sentences from it, and a
 * non-null answer is also the plain "does this seat hold the rule". The rows it
 * serves name no `class` or `rank`, so it does not ask about either.
 */
export function cardHoldingRule(
  state: GameState,
  playerId: number,
  rule: CardFlagRuleId,
): string | null {
  for (const { card, effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule === rule) return anyCardDef(card).name;
  }
  return null;
}

/**
 * **The `buysOnlyInScope` row that shuts this town's treasury**, as the card's
 * name and the scope the town fails, or `null` when the town may buy (batch DT7,
 * The Flying Money).
 *
 * A reader of its own rather than `cardActionRule`, because the answer depends on
 * the town. `clausesBeforeTheBank` (`purchase.ts`) is the one caller, and it asks
 * only of a gold purchase. A row with no scope admits every town, because a scope
 * that was never written closes nothing.
 */
export function cardPurchaseScopeRefuses(
  state: GameState,
  city: City,
): { name: string; scope: CityScope } | null {
  for (const { card, effect } of effectsOfKind(state, city.ownerId, 'rule')) {
    if (effect.rule !== 'buysOnlyInScope' || effect.scope === undefined) continue;
    if (!atTheCounter(state, city, effect.scope)) {
      return { name: anyCardDef(card).name, scope: effect.scope };
    }
  }
  return null;
}

/**
 * **The card that bars the other seat from war on this holder**, by name, or
 * `null` (batch DT7, Canossa; one way since the deck rework of 2026-12-24).
 *
 * The holder holds `faithfulPeace`, and the other seat's capital follows a religion
 * the holder is paid by (`heldReligions`). A seat with no capital, and a capital
 * with no majority, follow nothing. The answer is read fresh at each declaration,
 * so a capital that turns away lifts the bar with no state to unwind.
 *
 * It bars the other seat only. The holder may still declare war.
 */
export function cardFaithfulPeace(
  state: GameState,
  holderId: number,
  otherId: number,
): string | null {
  const card = cardHoldingRule(state, holderId, 'faithfulPeace');
  return card !== null && capitalFollows(state, holderId, otherId) ? card : null;
}

/** **Does the other seat's capital follow a religion this seat is paid by?** Canossa's one test. */
export function capitalFollows(state: GameState, holderId: number, otherId: number): boolean {
  const capital = capitalCityOf(state, otherId);
  const kept = capital === undefined ? null : cityReligion(capital);
  return kept !== null && heldReligions(state, holderId).some((faith) => faith.id === kept);
}

/**
 * **Is this behaviour rule true of this piece?** (Dominion batch D2.)
 * `cardBehaviorRule` asked with the whole piece, so a row may narrow by its
 * `class` and by the `rank` the piece holds (The Varangian Guard's Elites).
 * The piece's owner is the empire whose cards are asked.
 */
export function cardBehaviorRuleFor(state: GameState, unit: Unit, rule: BehaviorRuleId): boolean {
  return cardRuleHolds(state, unit.ownerId, rule, unit.type, unit);
}

/**
 * **Which card has this empire's domestic routes carry surplus food, and how much
 * each route carries** (batch DT18, The Grand Canal), or `null`.
 *
 * Asked by `explainFoodCarried` (`cities.ts`) for each town on every reading of its
 * growth, so a seat with no such row pays one walk of its rule rows. The largest row
 * counts, as `collectionShareIn` reads its rule, so a second row raises nothing.
 */
export function cardSurplusCarrier(
  state: GameState,
  playerId: number,
): { card: CardId; source: string; percent: number } | null {
  let best: { card: CardId; source: string; percent: number } | null = null;
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'routesCarrySurplus' || effect.percent === undefined) continue;
    if (best === null || effect.percent > best.percent) {
      best = { card, source, percent: effect.percent };
    }
  }
  return best;
}

/**
 * **The strength one upgrade from research adds to this piece** (batch DT14, The
 * Nassau Reforms; S16): the sum of the `upgradeStrength` rows that reach it, each
 * row's `value`, through `ruleFigures`. Read in `upgradeUnits` (`tech.ts`), after
 * the upgrade, so a row narrowed by `class` reads the new type, as The Field
 * Refits does.
 */
export function cardUpgradeStrength(state: GameState, unit: Unit): number {
  let strength = 0;
  for (const value of ruleFigures(state, unit.ownerId, 'upgradeStrength', 'value', unit.type)) strength += value;
  return strength;
}

// --- soldiers who turn sides by faith ---------------------------------------

/**
 * **The town that owns this hex, when it follows a religion this empire is
 * paid by**, or `null`.
 *
 * The `followingTerritory` combat condition's reading: the hex's owning town,
 * its derived religion (`cityReligion`), against the religions this empire is
 * paid by (`heldReligions`). A hex no town owns never follows. The town may
 * belong to any empire, this one included.
 */
function followingTownAt(state: GameState, playerId: number, col: number, row: number): City | null {
  const cityId = tileOwnerCityId(state, col, row);
  if (cityId === null) return null;
  const town = state.cities.find((entry) => entry.id === cityId);
  if (!town) return null;
  const kept = cityReligion(town);
  if (kept === null) return null;
  return heldReligions(state, playerId).some((faith) => faith.id === kept) ? town : null;
}

/**
 * **The card that turns an enemy soldier killed on this hex to this empire's
 * side**, or `null` (Devotion batch DV8, The Turning of Swords: the
 * `faithfulKillsConvert` rule; the triage's reading 30).
 *
 * The first live row of the rule, in walk order, whose card has not turned a
 * soldier this turn (`PlayerStatecraft.sidesTurned`), while a town that
 * follows a religion this empire is paid by owns the hex
 * (`followingTownAt`). `applyCombat` asks the rest, which are facts about the
 * fallen piece: it is a land military unit of an empire at war with this
 * one, not a barbarian, and it does not stand in a town.
 */
export function cardTurningSides(state: GameState, playerId: number, col: number, row: number): CardId | null {
  const sc = statecraftOf(state, playerId);
  for (const { card, effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'faithfulKillsConvert') continue;
    if (sc?.sidesTurned?.some((stamp) => stamp.card === card && stamp.turn === state.turn) === true) continue;
    return followingTownAt(state, playerId, col, row) === null ? null : card;
  }
  return null;
}

/**
 * Writes the stamp for a card that has just turned a soldier
 * (`PlayerStatecraft.sidesTurned`). **The** one writer of the list, called
 * from `applyCombat` at the moment the soldier changes sides. A card already
 * stamped is rewritten rather than listed twice, as `stampRiderClaims` does.
 */
export function stampSidesTurned(state: GameState, playerId: number, card: CardId): void {
  const sc = statecraftOf(state, playerId);
  if (!sc) return;
  const stamps = (sc.sidesTurned ??= []);
  const held = stamps.find((row) => row.card === card);
  if (held) held.turn = state.turn;
  else stamps.push({ card, turn: state.turn });
}

// --- rule figures -----------------------------------------------------------

/**
 * **The figures of the live rows of one rule** (Scientific batch S9): each
 * row's `percent`, `turns`, `credit` or `value`, in walk order, for the rows
 * whose `class` admits the piece when one is handed in. A row with a `class`
 * gives nothing when no piece is handed in. A row with no figure gives none.
 * `cardUpgradeStrength` above and the readers below each take one answer from
 * the list.
 */
function ruleFigures(
  state: GameState,
  playerId: number,
  rule: CardFlagRuleId,
  field: 'percent' | 'turns' | 'credit' | 'value',
  type?: UnitTypeId,
): number[] {
  const figures: number[] = [];
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== rule) continue;
    if (effect.class !== undefined && (type === undefined || !unitMatches(type, effect.class))) continue;
    const figure = effect[field];
    if (figure !== undefined) figures.push(figure);
  }
  return figures;
}

/**
 * **The gold this empire pays for each science it buys toward its research**,
 * under the `goldBuysResearch` rule (The Longitude Prize, the Commerce
 * Doctrines of 2026-12-16), or `null` when no live row gives it. With two
 * rows the lowest price applies. `explainResearchPurchase` (`tech.ts`) is the
 * one reader that prices a purchase.
 */
export function cardResearchGoldPerScience(state: GameState, playerId: number): number | null {
  let price: number | null = null;
  for (const figure of ruleFigures(state, playerId, 'goldBuysResearch', 'value')) {
    if (figure <= 0) continue;
    price = price === null ? figure : Math.min(price, figure);
  }
  return price;
}

/**
 * **How much the rare rung of this empire's Order hands rises, as a percentage**:
 * The Jinshi (batch DT10). The sum of the live `rareWeight` rows, nought with
 * none. `drawOrderOffer` deals by it, and the bots and the pass button read it so
 * that they read the odds the hand is dealt at.
 */
export function cardRareWeight(state: GameState, playerId: number): number {
  let total = 0;
  for (const figure of ruleFigures(state, playerId, 'rareWeight', 'percent')) total += figure;
  return total;
}

/**
 * **The points this empire's cards add to the odds of each rarity** in an Order
 * hand (Officials by Merit): the sum of the `points` of its live `rareWeight`
 * rows, noughts with none. Read by `orderRarityBase` (`draft.ts`), which adds
 * them to the seat's own table.
 */
export function cardRarityPoints(state: GameState, playerId: number): Record<OrderRarity, number> {
  const total: Record<OrderRarity, number> = { common: 0, uncommon: 0, rare: 0 };
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'rareWeight' || effect.points === undefined) continue;
    total.common += effect.points.common;
    total.uncommon += effect.points.uncommon;
    total.rare += effect.points.rare;
  }
  return total;
}

// --- great-person works -----------------------------------------------------

/**
 * **How much cheaper laying a work makes this empire's next great person, as a
 * percentage**: The Peregrini (batch DT16). The largest live `workCheapensPerson`
 * row, nought with none. The largest and not the sum, because the card's discount
 * does not stack and a row read twice must not read as a larger one. Read by
 * `greatPersonWorkAt`, and by the bots.
 */
export function cardWorkDiscount(state: GameState, playerId: number): number {
  return Math.max(0, ...ruleFigures(state, playerId, 'workCheapensPerson', 'percent'));
}

// --- the Opus and research rules --------------------------------------------

/**
 * **The share of the Opus's technology this empire must bank before it may
 * begin the Opus**, or `null` when its law holds no `opusEarly` row (Scientific
 * batch S9, The Foundation Stone). With two rows the smaller share opens the
 * door. Read by `isUnlocked` and `buildError` (`tech.ts`).
 */
export function cardOpusEarlyPercent(state: GameState, playerId: number): number | null {
  const shares = ruleFigures(state, playerId, 'opusEarly', 'percent');
  return shares.length === 0 ? null : Math.max(0, Math.min(...shares));
}

/**
 * **What a row of the current research costs this empire, as an extra
 * percentage**, or `null` when its law holds no `prototypes` row (Scientific
 * batch S9, The Prototype Works). With two rows the smaller premium is the
 * price. `isUnlocked` opens the rows; the cost folds add the line.
 */
export function cardPrototypePercent(state: GameState, playerId: number): number | null {
  const premiums = ruleFigures(state, playerId, 'prototypes', 'percent');
  return premiums.length === 0 ? null : Math.min(...premiums);
}

/**
 * **The share of a town's banked Opus production one blow from this piece
 * removes** (Scientific batch S9, The Breaching Batteries): the `workBreach`
 * rows whose `class` admits the piece, added together. Zero when none does.
 * Read by `applyCombat`.
 */
export function cardOpusBreachPercent(state: GameState, unit: Unit): number {
  let total = 0;
  for (const share of ruleFigures(state, unit.ownerId, 'workBreach', 'percent', unit.type)) total += share;
  return Math.max(0, total);
}

/**
 * **How many turns this empire's Closed Book shuts the Opus to the others**,
 * or `null` when its law holds no `closedBook` row (Scientific batch S9). With
 * two rows the longer wins. Read once, by `settleResearch`.
 */
export function cardClosedBookTurns(state: GameState, playerId: number): number | null {
  const turns = ruleFigures(state, playerId, 'closedBook', 'turns');
  return turns.length === 0 ? null : Math.max(0, Math.floor(Math.max(...turns)));
}

// --- the gold a purchase may spend ------------------------------------------

/**
 * **The lowest treasury a purchase with gold may leave this empire** (Commerce
 * batch T6, Letters of Credit: the `buysOnCredit` rule and its `credit`).
 * Zero without the card, so a purchase may never take the treasury below
 * zero; minus the credit with it. With two rows the largest credit applies,
 * because a floor is one line and two cards do not lower it twice.
 *
 * Read by `spendableGold` (the purchase gates) and by `disbandFloor`
 * (`upkeep.ts`), which is the triage's reading 25: the creditors take no unit
 * until the treasury falls below the same floor.
 */
export function cardSpendFloor(state: GameState, playerId: number): number {
  let credit = 0;
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'buysOnCredit') continue;
    credit = Math.max(credit, creditOfRow(state, playerId, effect));
  }
  return credit > 0 ? -credit : 0;
}

/**
 * **The credit one `buysOnCredit` row gives this empire now**, in gold. A
 * plain row gives its `credit`. A row with a `buildingCategory` (The
 * Trapezitai) gives its `credit` once for each building of that category,
 * counted as the cards count them (`buildingsOfCategoryIn`), so a gold
 * building that counts twice raises it too. The bots price the row by the
 * same figure.
 */
export function creditOfRow(
  state: GameState,
  playerId: number,
  effect: Extract<CardEffect, { kind: 'rule' }>,
): number {
  const each = Math.max(0, effect.credit ?? 0);
  if (effect.buildingCategory === undefined) return each;
  let held = 0;
  for (const town of citiesOf(state, playerId)) held += buildingsOfCategoryIn(state, town, effect.buildingCategory);
  return each * held;
}

/**
 * **The gold this empire may spend on a purchase now**: its treasury less the
 * lowest treasury a purchase may leave (`cardSpendFloor`). Without Letters of
 * Credit it is the treasury itself.
 *
 * The one helper the gold gates ask, so they cannot disagree about it:
 * `purchaseGate` (buildings, units and caravans), `tilePurchaseGate` (hexes)
 * and `greatPersonPurchaseError` (great-person drafts). The Trade screen asks
 * it before it offers a hire, so the screen never refuses a hire the reducer
 * would take. Gold poured into a wonder or the Opus and a gold reroll are not
 * purchases and keep their own checks (the triage's reading 25).
 *
 * Not floored at zero: an empire already below its floor may spend nothing,
 * and a negative figure says so to every gate that compares it with a price.
 */
export function spendableGold(state: GameState, playerId: number): number {
  const player = playerById(state, playerId);
  if (!player) return 0;
  return player.gold - cardSpendFloor(state, playerId);
}

// --- draft offers -----------------------------------------------------------

/** Does this empire hold a card declaring this offer rule? */
export function cardOfferRule(state: GameState, playerId: number, rule: OfferRuleId): boolean {
  for (const { effect } of effectsOfKind(state, playerId, 'offerRider')) {
    if (effect.rule === rule) return true;
  }
  return false;
}

/**
 * Which family this empire's law narrows a great-person draft to, or `undefined`
 * when nothing does — A Court of Merchants' bench (batch C3).
 *
 * The **first** row that names one wins, in `liveEffects`' own order, so two
 * cards that each narrow the draft do not silently cancel into the whole roster.
 * Two such cards is a design decision rather than a case to handle here: there
 * is exactly one row in the game that carries the field.
 *
 * It answers only for the great-person draft, because that is the only draft
 * with families in it. The caller (`drawGreatPersonOffer`) is where the fallback
 * lives: a family with nobody left uncalled deals the ordinary hand, so the card
 * is a nudge and never a lock.
 */
export function cardOfferFamily(state: GameState, playerId: number): Family | undefined {
  for (const { effect } of effectsOfKind(state, playerId, 'offerRider')) {
    if (effect.family === undefined) continue;
    if (effect.offer !== 'greatPerson') continue;
    return effect.family;
  }
  return undefined;
}

// --- purchase riders --------------------------------------------------------

/**
 * One line of what a card takes off a purchase price. See `CardPurchaseRiderEffect`.
 */
export interface CardPurchaseLine {
  card: CardId;
  source: string;
  percent: number;
}

/**
 * Every purchase rider this empire's cards put on **one thing for sale** — the
 * ordered lines `explainPurchaseCost` folds into its bank.
 *
 * A list rather than a number for rule 5's reason at the scale of a price tag:
 * the Religion screen prints the augur's price line by line, and a quarter off
 * with no name beside it is exactly the silence a breakdown exists to prevent.
 * The caller sums them and multiplies **once** — two riders on one purchase are
 * additive, as everything else in this game that stacks is.
 *
 * Two arguments where there was one, because Crassus and Jakob Fugger discount
 * "units and buildings" and a `UnitFilter` cannot name a granary: `kind` is what
 * the row's own `on` is matched against, and `type` is the unit's — required for
 * a unit, meaningless for a building. The filter is asked only of a unit, so a
 * building rider needs no vocabulary it does not have (see
 * `CardPurchaseRiderEffect`).
 *
 * **The town's own cards are read too, when the town is in hand** (batch B1,
 * The Alms Box). A follower belief is never in the empire's law: it reaches a
 * town through `cityLocalEffects`, so a rider written on one is found only by a
 * reader that asks the town. The town half is read only for the town's owner,
 * which is the seat that buys there. No building, rite or consecration carries
 * a rider today, so before The Alms Box the town half was empty.
 */
export function cardPurchaseRiders(
  state: GameState,
  playerId: number,
  kind: 'unit' | 'building' | 'route' | 'tile' | 'greatPerson' | 'greatWork' | 'project',
  type?: UnitTypeId,
  /**
   * The town the price is being asked in — `applyRiders` (`purchase.ts`) always
   * has one, since a purchase is made in a city. Only a **scoped** rider reads
   * it, and a caller with none drops every scoped row rather than applying it:
   * the safe reading for a clause whose whole point is that it reaches some
   * towns, and `CardCombatLineEffect.family`'s bargain one ledger over.
   */
  city?: City,
  /** Which building is being priced, for a rider that names a shelf. */
  building?: BuildingId,
  /**
   * Which bank the price is asked in, for a rider that names one (Devotion
   * batch DV3, The Offering Chests). A caller with none drops every such row,
   * the bargain `city` keeps above.
   */
  currency?: PurchaseCurrency,
): CardPurchaseLine[] {
  const list: CardPurchaseLine[] = [];
  const riders: readonly LiveOfKind<'purchaseRider'>[] =
    city === undefined || city.ownerId !== playerId
      ? effectsOfKind(state, playerId, 'purchaseRider')
      : [...effectsOfKind(state, playerId, 'purchaseRider'), ...pickKind(cityLocalEffects(state, city), 'purchaseRider')];
  for (const { source, card, effect } of riders) {
    // **Which bank.** A rider that names one changes only a price asked in it,
    // so a soldier bought with gold pays in full under The Offering Chests.
    if (effect.currency !== undefined && effect.currency !== currency) continue;
    const on = effect.on ?? 'unit';
    // Existing rows use 'all' for units and buildings. Only 'everyPurchase' reaches every counter.
    const roster = kind === 'unit' || kind === 'building';
    if (on !== 'everyPurchase' && on !== kind && !(on === 'all' && roster)) continue;
    if (kind === 'unit' && (type === undefined || !unitMatches(type, effect.class))) continue;
    // **Which shelf**, and only ever of a building: "religious spearmen" is not
    // a sentence, so a row naming a category is silent on every unit whatever
    // its filter says. See `CardPurchaseRiderEffect.buildingCategory`.
    if (effect.buildingCategory !== undefined) {
      if (kind !== 'building' || building === undefined) continue;
      if (!isBuildingOfCategory(building, effect.buildingCategory)) continue;
    }
    if (effect.buildingFilter !== undefined) {
      if (kind !== 'building' || building === undefined) continue;
      if (!buildingMatchesAge(building, ownerAgeOf(state, playerId), effect.buildingFilter)) continue;
    }
    if (effect.suppliesAny !== undefined) {
      if (kind !== 'building' || building === undefined) continue;
      if (!effect.suppliesAny.some((voice) => city
        ? buildingSupplies(state, city, building, voice)
        : buildingRowSupplies(building, voice))) continue;
    }
    // **Which side of the great-house line**, and again only ever of a building
    // — Private Patronage's ordinary shelves. The marker the rows carry
    // (`BuildingDef.oncePerEmpire`), asked the same way the production bonus and
    // the windfall rider ask it.
    if (effect.empireBuilding !== undefined) {
      if (kind !== 'building' || building === undefined) continue;
      if (isEmpireBuilding(building) !== effect.empireBuilding) continue;
    }
    // **Where the price is asked.** A rider naming a class of town is paid in
    // that class and nowhere else, which is the difference between a reason to
    // build the barracks and a discount with no decision in it.
    if (effect.scope !== undefined) {
      if (!city || !atTheCounter(state, city, effect.scope)) continue;
    }
    const percent = effect.percent;
    if (percent === 0) continue;
    list.push({ card, source, percent });
  }
  return list;
}

// --- buildings and works a card opens ---------------------------------------

/**
 * How many extra belief slots this empire's cards open — Stonehenge's one, and
 * Djenné's.
 *
 * A number rather than a list, because the consumer is a *count* and not a
 * ledger: `pantheonSlots` (`religion.ts`) is "how many gods may I hold", and
 * every reading of it — the consecration screen, `hasOpenBeliefSlot`, the offer
 * — folds the technologies' slots and these in one place.
 */
/**
 * Does one of this empire's cards open this building row?
 *
 * `unlocksBuilding`'s one *rule* reader, and the shape stopped being a
 * description the day buildings could be bought (Entry XXIX): The Gilded Court
 * really does hand over the Gilded Hall now. Asked by `isUnlocked` (`tech.ts`)
 * for a row that declares `unlockedByCard`, so availability stays one question
 * with one answer rather than a card gate beside a tech gate.
 *
 * **Two walks, because a follower belief is not the empire's law** (batch B3,
 * the four faith houses). `liveEffects` is the realm's own list and a follower
 * belief is never in it — it is pushed city-locally, into the live list of every
 * town that follows, whoever owns that town (`followerBeliefEffects`, and the
 * 2026-08-28 ruling it states). So a belief that hands over a Mosque would have
 * been invisible here, and the row would have been open to nobody at all.
 *
 * The answer the pool's own rule gives is the one written here: **the owner of a
 * following city may have the row**. The empire's law is asked first, and only a
 * realm whose law says nothing pays for the sweep of its own towns' beliefs — a
 * walk that is reached only for a row declaring `unlockedByCard`, and only when
 * nothing simpler has opened it.
 *
 * *Which* town may raise one is a second question and it is not this one:
 * `purchaseError` asks it of the town in hand (`cityBeliefUnlocksBuilding`,
 * `BuildingDef.followingOnly`), exactly as a wonder's site is asked there rather
 * than folded into availability.
 */
export function cardUnlocksBuilding(
  state: GameState,
  playerId: number,
  building: BuildingId,
  /**
   * The town the row is asked for (Scientific batch S8, The Forward Plans).
   * A scoped row opens the building only in a town its scope admits: this
   * town when one is handed in, and otherwise any of the empire's towns.
   */
  city?: City,
): boolean {
  for (const { effect } of effectsOfKind(state, playerId, 'unlocksBuilding')) {
    if (effect.building !== building) continue;
    const scope = effect.scope;
    if (scope === undefined) return true;
    if (city !== undefined) {
      if (cityScopeAdmits(state, city, scope, playerId)) return true;
      continue;
    }
    if (citiesOf(state, playerId).some((town) => cityScopeAdmits(state, town, scope, playerId))) return true;
  }
  // **A chartered building is open** (the decks rework, D1a; `CharterSpec`):
  // the seat's `charteredBuildings` is the grant a charter's pick wrote, read
  // here so that the one availability question `isUnlocked` asks of the cards
  // has one answer — a charter is a card's grant, not a second gate beside it.
  const seat = playerById(state, playerId);
  if (seat !== undefined && seat.charteredBuildings.includes(building)) return true;
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    if (cityBeliefUnlocksBuilding(state, city, building)) return true;
  }
  return false;
}

/**
 * **The towns this empire's seated cards open a building in early**, one scope
 * for each row that names the building with a scope (Scientific batch S8, The
 * Forward Plans). Empty when no such row is seated. `buildError` reads it to
 * say why a town the scope does not admit is refused.
 */
export function cardUnlockScopes(state: GameState, playerId: number, building: BuildingId): CityScope[] {
  const scopes: CityScope[] = [];
  for (const { effect } of effectsOfKind(state, playerId, 'unlocksBuilding')) {
    if (effect.building === building && effect.scope !== undefined) scopes.push(effect.scope);
  }
  return scopes;
}

/**
 * Does one of this seat's cards open this **improvement row** for its workers?
 * The gate of every row a card opens (`isCardOpenedWork`), asked by
 * `improvementCardError` (`improvements.ts`). `cardUnlocksBuilding`'s sibling
 * for the improvement table. Two answers: a charter the seat has drafted
 * (`CharterSpec.unlocks.improvement`, the tended works), or a seated card whose
 * `unlocksImprovement` effect names the row (Expansionist batch E4: The Keeps,
 * The Polders and Outposts).
 */
export function cardUnlocksImprovement(
  state: GameState,
  playerId: number,
  improvement: ImprovementId,
): boolean {
  // A charter is never seated, so the seat's whole collection is asked rather
  // than its live effects: a drafted card stays in `orders` for good.
  const seat = playerById(state, playerId);
  if (seat === undefined) return false;
  for (const id of seat.statecraft.orders) {
    if (!isOrderId(id)) continue;
    if (charterImprovements(orderDef(id).charter).includes(improvement)) return true;
  }
  return false;
}

// --- what the whole collection holds ----------------------------------------

/**
 * Does this seat hold a charter that opens a **tended work**? The draft gate
 * for the Expansionist cards marked "Needs tended land"
 * (`OrderDef.needsTendedWork`, read in `eligibleFor`).
 */
export function holdsTendedUnlock(state: GameState, playerId: number): boolean {
  const seat = playerById(state, playerId);
  if (seat === undefined) return false;
  for (const id of seat.statecraft.orders) {
    if (!isOrderId(id)) continue;
    const improvement = orderDef(id).charter?.unlocks.improvement;
    if (improvement !== undefined && isTendedWork(improvement)) return true;
  }
  return false;
}

/**
 * **Does this seat's collection hold an Order carrying this rule**, seated or
 * not? (Scientific batch S9.) `holdsLevyGrant`'s reading for a `rule` effect.
 * The completion hold (`completionHeldFor`, `tech.ts`) asks it, so a row queued
 * under The Prototype Works or an Opus begun under The Foundation Stone still
 * waits for its technology after the card leaves its chair, and a seat that
 * never drafted either card is never held.
 */
export function collectionHoldsRule(state: GameState, playerId: number, rule: CardFlagRuleId): boolean {
  const seat = playerById(state, playerId);
  if (seat === undefined) return false;
  for (const id of seat.statecraft.orders) {
    if (!isOrderId(id)) continue;
    for (const effect of orderDef(id).effects) {
      if (effect.kind === 'rule' && effect.rule === rule) return true;
    }
  }
  return false;
}

/**
 * Does this seat hold a card that **grants a levy**? The draft gate for the
 * Expansionist cards marked "Needs a levy" (`OrderDef.needsLevy`, read in
 * `eligibleFor`; Expansionist batch E1). A card grants a levy when one of its
 * `levy` effects names a use. The whole collection is asked, seated or not, as
 * `holdsTendedUnlock` asks it: a levy card waiting for a chair is a levy the
 * seat can use.
 *
 * The Doctrines are asked too (batch DT19). Human Sacrifice brings its own levy,
 * so a seat that holds it is a seat with a levy, even with no Order that grants
 * one.
 */
export function holdsLevyGrant(state: GameState, playerId: number): boolean {
  const seat = playerById(state, playerId);
  if (seat === undefined) return false;
  const grants = (effects: readonly CardEffect[]): boolean =>
    effects.some((effect) => effect.kind === 'levy' && effect.use !== undefined);
  for (const id of seat.statecraft.orders) {
    if (isOrderId(id) && grants(orderDef(id).effects)) return true;
  }
  for (const id of seat.statecraft.doctrines) {
    if (isDoctrineId(id) && grants(doctrineDef(id).effects)) return true;
  }
  return false;
}

// --- buildings a town's faith or scope opens --------------------------------

/**
 * Does the faith **this town keeps** open this building row?
 *
 * `cardUnlocksBuilding`'s town-scale half, and the one reading of "only in a
 * city that follows": a follower belief reaches a town through
 * `followerBeliefEffects`, which is asked of `cityReligion(city)` — the strict
 * majority of the citizens, derived — so a row this answers `true` for is a row
 * whose belief is in the house of the faith this town actually keeps. A town
 * that turns loses it the same turn, and a captured one carries it to its new
 * owner, both of which fall out of the walk rather than being written anywhere.
 *
 * Read in exactly one place — `purchaseError`, for a row that declares
 * `BuildingDef.followingOnly` — because it is a rule about *where a thing may be
 * raised*, which is the purchase's question and nobody else's. Nothing here
 * compares a building id or a religion against a name.
 */
export function cityBeliefUnlocksBuilding(
  state: GameState,
  city: City,
  building: BuildingId,
): boolean {
  for (const { effect } of followerBeliefEffects(state, city)) {
    if (effect.kind !== 'unlocksBuilding') continue;
    if (effect.building === building) return true;
  }
  return false;
}

/**
 * **Does a scoped row of this empire's law open this building in this town?** (batch
 * DT15, The House of Worship.) `purchaseError` asks it beside
 * `cityBeliefUnlocksBuilding` for a `followingOnly` row, so a devout town may buy a
 * faith house whatever beliefs its religion holds.
 *
 * Not `cardUnlocksBuilding`, which is the empire's question: it would also answer yes
 * because another of the seat's towns follows a belief, and the rule would stop
 * meaning anything. A row with no scope does not count here, because it names no
 * town, and the congregation rule is a rule about towns.
 */
export function cardScopeOpensBuilding(
  state: GameState,
  playerId: number,
  building: BuildingId,
  city: City,
): boolean {
  return cardUnlockScopes(state, playerId, building).some((scope) =>
    cityScopeAdmits(state, city, scope, playerId),
  );
}

/**
 * Does one of this empire's cards open this **roster** row?
 *
 * `cardUnlocksBuilding`'s twin one table over, asked by `isUnlocked` (`tech.ts`)
 * for a row that declares `UnitDef.unlockedByCard` — so a belief that hands over
 * a line of soldiers is one clause of the one availability question rather than
 * a gate of its own beside it.
 *
 * Holy Order is an **enhancer** belief, which is to say it pays the founder: the
 * effects reach this walk through `liveEffects` off the empire that holds the
 * holy site, and the Templars are that empire's to call and nobody else's. That
 * is the whole of the rule, and it is not written here — it is where every
 * founder-side clause already lives.
 */
/**
 * **Does one of this empire's charters open this building?** By name, or through
 * the technology the charter opens (The Statute of Monopolies). The seat's own
 * lists are read, so a charter technology it holds no charter for does not count.
 */
export function charterOpensBuilding(state: GameState, playerId: number, building: BuildingId): boolean {
  const seat = playerById(state, playerId);
  if (seat === undefined) return false;
  if (seat.charteredBuildings.includes(building)) return true;
  const tech = BUILDING_UNLOCK_TECH.get(building);
  return tech !== undefined && seat.charteredTechs.includes(tech);
}

export function charterOpensUnit(state: GameState, playerId: number, unit: UnitTypeId): boolean {
  // **A charter's unit** (`CharterSpec.unlocks.unit`). The collection is the
  // record of the pick, so no list on the player is written for it; a charter
  // is never seated and never leaves the collection.
  const sc = statecraftOf(state, playerId);
  if (!sc) return false;
  return sc.orders.some((id) => orderDef(id).charter?.unlocks.unit === unit);
}

export function cardUnlocksUnit(state: GameState, playerId: number, unit: UnitTypeId): boolean {
  for (const { effect } of effectsOfKind(state, playerId, 'unlocksUnit')) {
    if (effect.unit === unit) return true;
  }
  return false;
}

// --- belief slots and religious pressure ------------------------------------

/**
 * **How many more beliefs this empire's law lets it hold**: the `amount` of the
 * live `pantheonSlots` rows whose `pool` is the one asked, summed.
 * - With no `pool`, the rows with no pool: more gods in the pantheon (Stonehenge,
 *   The Old Gods Remain). `pantheonSlots` (`religion.ts`) adds this to the slots
 *   the technologies open.
 * - With a `pool`, the rows that name it: more beliefs of that pool in the
 *   religion's own house (batch DT15, The Seven Councils). `poolSlotsFor`
 *   (`religion.ts`) adds this to the data's figure, for the empire that founded
 *   the religion.
 *
 * So a row with a pool opens no god, and a row with no pool opens no follower or
 * enhancer belief.
 */
export function cardPantheonSlots(state: GameState, playerId: number, pool?: ReligionBeliefPool): number {
  let total = 0;
  for (const { effect } of effectsOfKind(state, playerId, 'pantheonSlots')) {
    if (effect.pool === pool) total += effect.amount;
  }
  return total;
}

/**
 * Does this empire's law make its **borders** exert a zone of control?
 *
 * The Great Wall's one clause, asked of an empire rather than of a hex, so
 * `zocField` resolves it once per sweep beside the units and the cities it
 * already walks. See the `borders` rule.
 */
/**
 * How far this empire's cards move one number of **the tide**, in all.
 *
 * The `meterRule` pattern one system over (`cardMeterRule`): every live
 * `pressureRule` naming this rule, summed, so
 * two enhancer beliefs that both widen a range are additive exactly as
 * everything else in this game that stacks is. Read in exactly one place —
 * `explainPressure` (`religion.ts`) — which is what keeps the whole enhancer
 * pool a table of JSON rows.
 *
 * The rules that are really switches (`routeBothWays`) are read as "is this
 * above zero"; the shape has no boolean, and inventing one for a single row
 * would be a second way to say the same thing.
 */
export function buildingRelicOffer(state: GameState, city: City) {
  return effectsOfKind(state, city.ownerId, 'buildingRelic').find(({ effect }) => city.buildings.includes(effect.building));
}

export function cardPressureRule(
  state: GameState,
  playerId: number,
  rule: PressureRuleId,
): number {
  let total = 0;
  for (const entry of effectsOfKind(state, playerId, 'pressureRule')) {
    if (entry.effect.rule !== rule) continue;
    // A scoped row is a fact about one town and is read only with the town in
    // hand (`cardRivalPressurePercent`). A row that names its kinds of line is
    // read only with the lines in hand (`cardRivalPressureBySource`).
    if (entry.effect.scope !== undefined) continue;
    if (entry.effect.sources !== undefined) continue;
    total += entry.effect.delta;
  }
  return total;
}

/**
 * The percentage this town's owner's cards put on **rival** pressure entering
 * it from every source: the belief Inquisition's −30 and the Order The Holy
 * Inquisition's −80 in every town, and the retired The Peace of God's −100 in
 * the city building the Magnum Opus. Summed, floored at −100 by the caller.
 * Read in `rivalShare` (`religion.ts`), which the tide and every lump go
 * through. A row that names kinds of line (`sources`) is not counted here; see
 * `cardRivalPressureBySource`.
 */
export function cardRivalPressurePercent(state: GameState, city: City): number {
  let total = 0;
  for (const entry of effectsOfKind(state, city.ownerId, 'pressureRule')) {
    if (entry.effect.rule !== 'rivalPressurePercent') continue;
    if (entry.effect.sources !== undefined) continue;
    if (entry.effect.scope !== undefined && !cityScopeAdmits(state, city, entry.effect.scope)) {
      continue;
    }
    total += entry.effect.delta;
  }
  return total;
}

/**
 * The percentage this town's owner's cards put on **rival** pressure that
 * comes by one kind of line, for each kind a row names (`sources`): The
 * Consistory's −50 on roads, trade routes and missions. Summed per kind. The
 * caller adds the all-source figure (`cardRivalPressurePercent`) to each, so
 * the two kinds of row add like any two rows of one rule, and it floors each
 * sum at −100. Read only in `rivalShare` (`religion.ts`), and only for the
 * tide: a lump comes by none of these lines.
 */
export function cardRivalPressureBySource(
  state: GameState,
  city: City,
): Partial<Record<PressureSourceKind, number>> {
  const out: Partial<Record<PressureSourceKind, number>> = {};
  for (const entry of effectsOfKind(state, city.ownerId, 'pressureRule')) {
    const { effect } = entry;
    if (effect.rule !== 'rivalPressurePercent' || effect.sources === undefined) continue;
    if (effect.scope !== undefined && !cityScopeAdmits(state, city, effect.scope)) continue;
    for (const kind of effect.sources) out[kind] = (out[kind] ?? 0) + effect.delta;
  }
  return out;
}

/** One standing source of pressure a building projects. See `cardPressureSources`. */
export interface CardPressureSource {
  source: string;
  city: City;
  amount: number;
  range: number;
}

/**
 * Every **located** source of religious pressure this empire's buildings supply
 * — Hagia Sophia's, today.
 *
 * It walks the empire's towns rather than `liveEffects`, and that is the whole
 * reason it is a reader of its own: a pressure source presses *from somewhere*,
 * and `liveEffects` deliberately forgets which town a wonder stands in (its
 * clauses say so themselves through `hasBuilding`). A fold that had lost the
 * city could not answer "within eight hexes of what".
 *
 * It follows the stones like every other wonder reading: a captured Hagia Sophia
 * presses for its captor's faith the turn the town changes hands, because this
 * asks the town's `buildings` list and nothing else. What the town holds
 * (`townBuildings`, Expansionist batch E12), so a building a card grants
 * presses as a built one does.
 */
export function cardPressureSources(state: GameState, playerId: number): CardPressureSource[] {
  const out: CardPressureSource[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    for (const id of townBuildings(state, city)) {
      for (const effect of buildingDef(id).effects ?? []) {
        if (effect.kind !== 'pressure') continue;
        const pressure: CardPressureEffect = effect;
        // **A counted source presses per helping** (the High Temple's citizens).
        // `countOf` with `within: 'city'`, so the stones' reach and a card's
        // coin are counting one thing; the flat is the reading of a row that
        // names no count, which is every row written before this one. A row that
        // counts and comes to nothing presses nothing at all — a temple in a
        // village is a temple in a village.
        const times =
          pressure.count === undefined
            ? 1
            : helpings(
                countOf(
                  state,
                  playerId,
                  id,
                  {
                    kind: 'pays',
                    where: 'city',
                    basis: 'count',
                    count: pressure.count,
                    voice: pressure.voice,
                    within: 'city',
                  },
                  city,
                ),
                pressure.per,
                pressure.max,
              );
        if (times === 0) continue;
        out.push({
          source: `${isWonder(id) ? CLASS_WORD.wonder : CLASS_WORD.building} · ${buildingDef(id).name}`,
          city,
          amount: pressure.amount * times,
          range: pressure.range,
        });
      }
    }
  }
  return out;
}

// --- zone of control --------------------------------------------------------

export function cardBorderZoc(state: GameState, playerId: number): boolean {
  return cardRuleHolds(state, playerId, 'borders');
}

/**
 * Does this empire's law excuse **this piece** from a rival's picket? Riders of
 * the Steppe's, and `cardBorderZoc`'s opposite number.
 *
 * The piece is required rather than optional, unlike the behaviour door: a
 * caller with no piece in hand has no business asking how one moves. Since
 * Dominion batch D11 it takes the whole piece, not its type, so a row that
 * names a `rank` is read too (Commission: The Chosen Men's Elite units, the
 * triage's reading 16).
 */
export function cardZocIgnored(
  state: GameState,
  playerId: number,
  piece: Unit,
): boolean {
  return cardRuleHolds(state, playerId, 'ignored', piece.type, piece);
}

// --- renown -----------------------------------------------------------------

/** One card's standing renown, as `explainRenown` prints it. See `cardRenownLines`. */
export interface CardRenownLine {
  card: CardId;
  source: string;
  family: Family | null;
  amount: number;
}

/**
 * Every card paying this empire renown **per turn** — the Council of Elders'
 * standing, and whatever else joins it.
 *
 * A *list*, for rule 5's reason at the scale of a count: `explainRenown`
 * (`renown.ts`) is the ordered ledger the HUD's hover prints verbatim, and a
 * government quietly adding three to a total nobody itemised is exactly the
 * silence that ledger exists to prevent. So this reader hands back lines and the
 * bucket's fold stays the only sum.
 *
 * The arithmetic is **printed into the source**, not left for the reader to do:
 * "in every city" is one line whose label says *how* it reached its figure
 * ("Government · Council of Elders · 1 per city × 3"), because a player checking
 * a hover against the ledger needs the multiplicand and the count, and three
 * identical one-renown lines would give them neither.
 *
 * A zero pays no line at all — an empire with no cities holds no counsel worth
 * recording — which is the same rule every other list in this file follows.
 */
/**
 * The payout a `renown` line's *count* is asked with, and it is never read.
 *
 * `countOf` takes a whole `CardPaysEffect` because that is the shape its
 * arguments live on (`building`, `category`, `class`, `within`), and a renown
 * line has none of them — it needs only the sweep. So the probe carries a
 * payout that satisfies the type and is discarded, rather than `countOf` growing
 * a second signature for callers that only want the number.
 */
const RENOWN_PROBE = { where: 'empire', to: 'authority', amount: 0 } as const;

/**
 * How many helpings a **counted** renown trickle pays, at whichever scale the
 * row asks for.
 *
 * Two scales and one count. The realm's is what every counted row meant before
 * batch C5 — one `countOf`, then the row's divisor and ceiling. A row saying
 * `within: 'city'` is asked town by town instead, and the divisor and the
 * ceiling are applied **inside** the walk, which is the whole of what the field
 * buys: The Cosmopolitan Court's three-per-town cap cannot be said any other
 * way, because a ceiling over the sum would let one busy port eat the whole
 * allowance. `scope` picks the towns, through the same `cityScopeAdmits` every
 * other narrowed clause goes through.
 *
 * `citiesOf` is the town walk every evaluator uses, so the order is the board's
 * own and nothing here iterates a keyed collection.
 */
function countedRenownHelpings(
  state: GameState,
  playerId: number,
  card: CardId,
  effect: CardRenownEffect,
): number {
  const probe: CardPaysEffect = {
    kind: 'pays',
    basis: 'count',
    ...RENOWN_PROBE,
    count: effect.count,
    // The ground the count is asked of, where the row named one (The Customs
    // Houses). A count that takes an argument is handed it here or it counts
    // nothing — see the count.
    tile: effect.tile,
    // The voice the suppliers are counted for (The Royal Tutors' science,
    // batch R2d), handed over for `tile`'s reason.
    voice: effect.voice,
    within: effect.within,
  };
  if (effect.within !== 'city') {
    return helpings(countOf(state, playerId, card, probe), effect.countPer, effect.max);
  }
  let total = 0;
  for (const city of citiesOf(state, playerId)) {
    if (!cityScopeAdmits(state, city, effect.scope, playerId)) continue;
    total += helpings(
      countOf(state, playerId, card, probe, city),
      effect.countPer,
      effect.max,
    );
  }
  return total;
}

export function cardBuildingRenown(state: GameState, city: City, buildings: readonly BuildingId[]) {
  const lines: (CardRenownLine & { building: BuildingId })[] = [];
  for (const { effect, source, card } of cityEffectsOfKind(state, city, 'renown')) {
    if (!effect.onCountedBuilding || !cityScopeAdmits(state, city, effect.scope)) continue;
    for (const id of buildings) {
      const matches = effect.count === 'buildingsOfKind'
        ? id === effect.building
        : effect.count === 'buildingsSupplying' && effect.voice !== undefined &&
          buildingSupplies(state, city, id, effect.voice);
      if (matches) {
        lines.push({ building: id, source, card, family: effect.family ?? null, amount: effect.amount });
      }
    }
  }
  return lines;
}

export function cardRenownLines(state: GameState, playerId: number): CardRenownLine[] {
  const list: CardRenownLine[] = [];
  const targeted = targetedYieldRises<CardRenownLine>(state, playerId, scaleMeterAmount);
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'renown')) {
    if (effect.onCountedBuilding) continue;
    const each = effect.amount;
    if (each === 0) continue;
    const per = effect.per;
    const times =
      per === 'city'
        ? // **The towns the row admits**, which is every one of them where it
          // names none — `cardAuthority`'s reading one ledger over, through the
          // same `scopedCityCount`, so "the provinces that keep two culture
          // houses" is one sweep however a card asks for it. The trickle stays
          // an empire fact; the scope narrows the *count*.
          scopedCityCount(state, playerId, effect.scope)
        : per === 'wonder'
          ? countOf(state, playerId, card, {
              kind: 'pays',
              basis: 'count',
              ...RENOWN_PROBE,
              count: 'wonders',
            })
          : per === 'buildingOfCategory'
            ? // Patrons' culture houses, through `countOf` — the one sweep that
              // answers "how many buildings of this shelf does the realm hold",
              // so a patron's renown and a Merchant League's coin are counting
              // one thing. A row naming no shelf counts nothing.
              effect.category === undefined
              ? 0
              : countOf(state, playerId, card, {
                  kind: 'pays',
                  basis: 'count',
                  ...RENOWN_PROBE,
                  count: 'buildingsOfCategory',
                  category: effect.category,
                })
            : // **A counted trickle** (Patronage's capital citizens), and the
              // last arm because `per` is read first: a row asking both
              // questions is asking one of them, and the older field wins so no
              // row written before this changes its figure. The divisor and the
              // cap are the counts' own (`helpings`), so a renown line and a
              // yield line round the same way.
              effect.count !== undefined
              ? countedRenownHelpings(state, playerId, card, effect)
              : 1;
    const amount = each * times;
    if (amount === 0) continue;
    // The multiplicand and the count, printed into the label — a hover that said
    // only the total would be the one thing `explainRenown` exists to prevent.
    // A shelf names itself, because "per building" would not say which. A
    // **counted** trickle says "helping", the word the counted walls already use
    // in a forecast: the noun itself belongs to the describers' tables and a
    // second copy of it here is how two surfaces start naming one count twice.
    const word =
      per === 'buildingOfCategory'
        ? `${effect.category ?? ''} building`
        : per === 'city'
          ? // The scope's own note, so a narrowed trickle says which towns were
            // counted — "3 per city holding a wonder × 2" — rather than a bare
            // "per city" that would print the same words as an unnarrowed row
            // paying twice as much.
            (scopeNote(effect.scope) === null ? 'city' : `city ${scopeNote(effect.scope)}`)
          : per === undefined
            ? 'helping'
            : per;
    list.push(targeted.record(effect, {
      card,
      source:
        per === undefined && effect.count === undefined
          ? source
          : `${source} · ${each} per ${word} × ${times}`,
      family: effect.family ?? null,
      amount,
    }));
  }
  // **The rises of a tier-26 government** (batch R1): a raised card's trickle
  // gains a line of its own, favouring the same family.
  list.push(
    ...cardTypeRaiseOn(
      state,
      playerId,
      list,
      (line) => line.amount,
      (line, raise, extra) => ({ card: raise.card, source: raiseLabel(raise, line.card), family: line.family, amount: extra }),
    ),
  );
  list.push(...targeted.rises);
  return list;
}

/**
 * One share a card puts on **one town's** renown. See `CardCityRenownPercentEffect`.
 */
export interface CardCityRenownShare {
  family?: Family;
  card: CardId;
  source: string;
  percent: number;
  /** The rows the share is taken over, absent for all of them (batch DT6). */
  of?: RenownShareRows;
}

/**
 * Every `cityRenownPercent` reaching this town — the Heroic Epic's half again.
 *
 * A list rather than a total, for `cardRenownLines`' reason exactly: the renown
 * hover is the ordered ledger a player checks, so each share arrives as its own
 * line with its own label and the fold stays the only sum. `explainCityRenown`
 * (`renown.ts`) is the one caller.
 */
export function cardCityRenownShares(state: GameState, city: City): CardCityRenownShare[] {
  const list: CardCityRenownShare[] = [];
  const targeted = targetedYieldRises<CardCityRenownShare>(state, city.ownerId, scaleYieldPercent);
  for (const { source, card, effect } of cityEffectsOfKind(state, city, 'cityRenownPercent')) {
    if (effect.percent === 0) continue;
    // **An empire-scoped share is not a town's** — it is taken once, over the
    // whole recurring trickle, by `cardEmpireRenownShares` below. Skipped here
    // and counted there, exactly once. See `CardCityRenownPercentEffect.where`.
    if (effect.where === 'empire') continue;
    if (!cityScopeAdmits(state, city, effect.scope)) continue;
    list.push(targeted.record(effect, {
      card,
      source: label(source, scopeNote(effect.scope)),
      percent: effect.percent,
      ...(effect.of !== undefined ? { of: effect.of } : {}),
    }));
  }
  list.push(...renownShareRises(state, city.ownerId, list));
  list.push(...targeted.rises);
  return list;
}

/**
 * Every `cityRenownPercent` this empire's law takes of the **whole** trickle —
 * Cult of Heroes' fifteen, and nothing else today.
 *
 * `cardCityRenownShares`' complement, and the two are exhaustive by
 * construction: that one skips `where: 'empire'` and this one takes only those,
 * so a row is read at exactly one scale. A list for that function's reason —
 * the renown hover is an ordered ledger and each share arrives as its own line
 * with its own label.
 *
 * Asked of the **empire** (`effectsOfKind`) rather than of a town, which is what
 * "+15% renown" means and what makes it answerable at all: the figure it is a
 * share of is the fold of every recurring line, and no town holds that.
 */
export function cardEmpireRenownShares(
  state: GameState,
  playerId: number,
): CardCityRenownShare[] {
  const list: CardCityRenownShare[] = [];
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'cityRenownPercent')) {
    if (effect.percent === 0 || effect.where !== 'empire') continue;
    list.push({ card, source, percent: effect.percent, ...(effect.family ? { family: effect.family } : {}) });
  }
  list.push(...renownShareRises(state, playerId, list));
  return list;
}

/**
 * **The rises on renown shares** (batch R1): a raised card's share of renown
 * gains a share of its own, taken over the same rows, so a tier-26 government
 * raises a share as it raises a yield percentage.
 */
function renownShareRises(
  state: GameState,
  playerId: number,
  base: readonly CardCityRenownShare[],
): CardCityRenownShare[] {
  return cardTypeRaiseOn(
    state,
    playerId,
    base,
    (share) => share.percent,
    (share, raise, extra) => ({
      card: raise.card,
      source: raiseLabel(raise, share.card),
      percent: extra,
      ...(share.of !== undefined ? { of: share.of } : {}),
      ...(share.family !== undefined ? { family: share.family } : {}),
    }),
  );
}

// --- routes -----------------------------------------------------------------

/**
 * Every route `pays` line this empire's cards put **on a caravan** that left this
 * town — Silk Roads' coin and the Caravanserai's grain.
 *
 * Asked of the **origin**, which is the rule `routeYields.ts` keeps throughout: a
 * route belongs to the seat that sent it, and its law is that seat's law. The
 * `origin` scope is answered against that same town, so *"routes originating
 * here"* is an ordinary `CityScope` and the hub is a building rather than a
 * field.
 *
 * The **destination** is handed in beside it (`to`), because one clause asks
 * about the town at the far end — the Printing House's *"routes ending here"*.
 * It is still the origin's *empire* whose cards are walked: a route belongs to
 * the seat that sent it, so a rival's presses never print your books, and the
 * clause only ever narrows which of your own roads a line rides.
 *
 * **Faith joined the shape in batch C8.** It had been left out because no row
 * paid it, which the user's sheet changed: Pilgrim Markets pays a road that
 * passes a shrine in faith as well as in coin. It is a voice of the line like
 * any other and is folded, staged and banked by the same code as the five
 * beside it — see `RouteYieldLine` in `routeYields.ts` for what that cost.
 */
export interface CardRouteLine {
  card: CardId;
  source: string;
  food: number;
  production: number;
  gold: number;
  science: number;
  culture: number;
  faith: number;
  /**
   * The bag is paid once per this many **hexes of the road's own length**, or
   * absent on a row that is not counted that way — Marco Polo's coin by the mile
   * (`CountKind`'s `routeLength`, batch GP2).
   *
   * **Carried rather than resolved**: this module holds the law and the fold in `routeYields.ts` holds the two ends, and
   * only something holding both can answer how far apart they are. So the row's
   * `per` comes through as a number and the fold does the division.
   */
  perHexes?: number;
  /**
   * The line is paid only on a route at least this many hexes long, or absent on
   * a row that does not ask (`CardPaysEffect.minHexes`, The Paiza). Carried for
   * the fold in `routeYields.ts` to measure, as `CardRouteShareLine.minHexes` is.
   */
  minHexes?: number;
}

/**
 * One share a card takes of what a road already carries — The Silk Exchange's
 * doubled beakers. `CardPaysEffect.share`, resolved against this pair.
 */
export interface CardRouteShareLine {
  card: CardId;
  source: string;
  yield: CityYieldKey | 'all';
  percent: number;
  /**
   * The share is taken only on a road at least this many hexes long, or absent
   * on a row that does not ask — Venture Routes' long haul (`CardPaysEffect.
   * minHexes`, batch C3).
   *
   * **Carried rather than resolved**, `CardRouteLine.perHexes`' bargain exactly:
   * this module holds the law and the fold in `routeYields.ts` holds both ends,
   * and only something holding both can answer how far apart they are.
   */
  minHexes?: number;
}

/**
 * **How many garrisoned towns of the sender this route passes**, both ends
 * included (`CountKind`'s `routeGarrisons`, The Caravan Guards).
 *
 * A town is passed when its own hex is among the hexes the caravan walks
 * (`routeWalk`). `garrisonOf` is the one reading of a garrison, so this count
 * and the `garrisoned` scope cannot disagree.
 */
export function routeGarrisons(state: GameState, from: City, to: City | undefined, via?: readonly number[]): number {
  const walked = routeWalk(state, from, to, via);
  let towns = 0;
  for (const city of citiesOf(state, from.ownerId)) {
    if (!walked.includes(tileIndex(state.map, city.col, city.row))) continue;
    if (garrisonOf(state, city).length > 0) towns += 1;
  }
  return towns;
}

/**
 * **What the roadside works on a route pay it**: one line for each hex the
 * route passes that the sender owns and that holds an improvement marked
 * `paysRoutes` (the Waystation; the user's ruling of 2026-12-16).
 *
 * The line is the whole yield of the hex as its town reads it
 * (`tileContextAt`), so a card that raises the improvement raises the route by
 * the same figure. Hexes in the order the caravan walks them.
 */
export function routeStopLines(
  state: GameState,
  from: City,
  to: City | undefined,
  via?: readonly number[],
): { source: string; bag: Record<(typeof VOICES)[number], number> }[] {
  const lines: { source: string; bag: Record<(typeof VOICES)[number], number> }[] = [];
  for (const index of routeWalk(state, from, to, via)) {
    const tile = state.map.tiles[index];
    if (tile === undefined || tile.improvement === undefined) continue;
    const def = improvementDef(tile.improvement);
    if (def.paysRoutes !== true) continue;
    if (tileOwnerPlayerId(state, tile.col, tile.row) !== from.ownerId) continue;
    const folded = foldTile(tile, tileContextAt(state, from.ownerId, tile));
    const bag = { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 };
    for (const voice of VOICES) bag[voice] = folded[voice] ?? 0;
    lines.push({ source: def.name, bag });
  }
  return lines;
}

/**
 * **The citizens of the town a route goes to**, for the cards (`CountKind`'s
 * `destinationCitizens`, The Leipzig Fairs). The Lustrum doubles the citizens of
 * its holder's own towns, so a town of another empire is read at its real size.
 * A preview with no far end chosen counts nothing.
 */
export function destinationCitizens(state: GameState, from: City, to: City | undefined): number {
  if (to === undefined) return 0;
  return to.ownerId === from.ownerId ? cardTownSize(state, to) : to.population;
}

export function cardRouteYieldLines(
  state: GameState,
  from: City,
  to?: City,
  age?: number,
  /**
   * Which way the road runs — `CardPaysEffect.mode`, batch C7. Optional and
   * treated as land where a caller names none, which is the same conservative
   * default the two folds in `routeYields.ts` already take: a preview of a pair
   * before a mode has been chosen is never promised a sea line.
   */
  mode?: RouteMode,
  payTo?: 'origin',
  /**
   * A surveyed path for a route that does not run yet, as tile indices
   * (`routeWalk`'s `via`). Only a row counted by `routeGarrisons` reads it.
   */
  via?: readonly number[],
): CardRouteLine[] {
  const list: CardRouteLine[] = [];
  for (const { source, card, effect } of routeRows(state, from, to)) {
    // **A route line pays the empire that sent the cart.** Until batch DS4 a
    // row could name `payee: 'host'` and pay the town the cart walks to (The
    // Common Road's coin). No row does now, so that reading is gone, and a row
    // that names a payee is not a route line (`CardPaysEffect.payee`).
    if (effect.payee !== undefined || effect.payTo !== payTo) continue;
    if (!routeScopesAdmit(state, effect, from, to, age, mode)) continue;
    // **A road counted by a fact about the town that sent it** — Ore Caravans'
    // mines and Luxury Caravans' seams (batch C2). Resolved here rather than
    // carried, which is the opposite bargain from `routeLength` and for that
    // count's stated reason: the length is a fact about the *pair* and only the
    // fold holding both ends can answer it, while these are facts about the
    // origin, which this function has in hand. The origin is handed in as the
    // count's town, so `within: 'city'` narrows to the town the caravan left.
    //
    // The bag is multiplied, which is the (route, count) pair's own rule — a
    // caravan's line is a bag and the road's fold multiplies bags.
    //
    // **The gap is the one count asked of the far end** (Scientific batch S3,
    // Books from the Ships): the books come from the ships of the empire that
    // owns the destination, so the count is the gap to that empire alone. A
    // preview with no far end chosen counts nothing.
    const counted =
      effect.basis === 'count' && effect.count === 'techGap'
        ? helpings(to === undefined ? 0 : techGap(state, from.ownerId, to.ownerId).length, effect.per, effect.max)
        : effect.basis === 'count' && effect.count === 'destinationCitizens'
        ? helpings(destinationCitizens(state, from, to), effect.per, effect.max)
        : effect.basis === 'count' && effect.count === 'routeGarrisons'
        ? helpings(routeGarrisons(state, from, to, via), effect.per, effect.max)
        : effect.basis === 'count' && effect.count !== undefined && effect.count !== 'routeLength'
          ? helpings(countOf(state, from.ownerId, card, effect, from), effect.per, effect.max)
          : 1;
    const line: CardRouteLine = {
      card,
      source: label(source, routeScopeNote(effect)),
      food: (effect.food ?? 0) * counted,
      production: (effect.production ?? 0) * counted,
      gold: (effect.gold ?? 0) * counted,
      science: (effect.science ?? 0) * counted,
      culture: (effect.culture ?? 0) * counted,
      faith: (effect.faith ?? 0) * counted,
      // The road's own length, carried rather than resolved: this module holds
      // the origin and the fold in `routeYields.ts` holds both ends. `per` is
      // how many hexes buy one helping, and the fold that holds both ends does
      // the dividing. A row counted any other way carries nothing.
      ...(effect.basis === 'count' && effect.count === 'routeLength'
        ? { perHexes: effect.per === undefined || effect.per <= 0 ? 1 : effect.per }
        : {}),
      ...(effect.minHexes === undefined ? {} : { minHexes: effect.minHexes }),
    };
    if (line.food === 0 && line.production === 0 && line.gold === 0) {
      if (line.science === 0 && line.culture === 0 && line.faith === 0) continue;
    }
    list.push(line);
  }
  // **The rises of a tier-26 government** (batch G1): one more line beside each
  // line a seated card of the type puts on this caravan. A line counted by the
  // road's own length is left out, because the fold that holds both ends
  // resolves its figure and the rise of one helping is not the rise of the line.
  const raises = cardTypeRaises(state, from.ownerId);
  if (raises.size > 0) {
    const walked = list.length;
    for (let at = 0; at < walked; at++) {
      const paid = list[at]!;
      if (paid.perHexes !== undefined) continue;
      const raise = raises.get(paid.card);
      if (raise === undefined) continue;
      const line: CardRouteLine = {
        card: raise.card,
        source: raiseLabel(raise, paid.card),
        food: cardTypeRaise(paid.food, raise.percent),
        production: cardTypeRaise(paid.production, raise.percent),
        gold: cardTypeRaise(paid.gold, raise.percent),
        science: cardTypeRaise(paid.science, raise.percent),
        culture: cardTypeRaise(paid.culture, raise.percent),
        faith: cardTypeRaise(paid.faith, raise.percent),
        // The rise is paid on the same routes as the line it raises.
        ...(paid.minHexes === undefined ? {} : { minHexes: paid.minHexes }),
      };
      if (VOICES.some((voice) => line[voice] !== 0)) list.push(line);
    }
  }
  return list;
}

/**
 * Every **share** this empire's cards take of what one road carries — the second
 * half of `cardRouteYieldLines`, kept apart from it for the reason the fold in
 * `routeYields.ts` keeps them apart: the flats go *on* the caravan and the share
 * is taken *of* what is on it, so a reader that mixed the two into one list
 * would have had to know which entries it had already multiplied.
 *
 * The same two scopes gate it, asked the same way, so a row that pays a road and
 * a row that raises one cannot disagree about which roads they mean.
 */
export function cardRouteShareLines(
  state: GameState,
  from: City,
  to?: City,
  age?: number,
  /** Which way the road runs. See `cardRouteYieldLines`' own parameter. */
  mode?: RouteMode,
): CardRouteShareLine[] {
  const list: CardRouteShareLine[] = [];
  for (const { source, card, effect } of routeRows(state, from, to)) {
    if (effect.share === undefined) continue;
    // A share is the sender's dial on the sender's goods and never rides a host
    // grant — the design's *"not a second time to an explicit host grant"*. A
    // row that said both would be refused by the register test; this is the
    // reading that makes the refusal honest.
    if (effect.payee !== undefined) continue;
    if (!routeScopesAdmit(state, effect, from, to, age, mode)) continue;
    for (const share of effect.share) {
      if (share.percent === 0) continue;
      list.push({
        card,
        source: label(source, routeScopeNote(effect)),
        yield: share.yield,
        percent: share.percent,
        // The road's own length, carried for the fold that holds both ends to
        // measure — see the field.
        ...(effect.minHexes === undefined ? {} : { minHexes: effect.minHexes }),
      });
    }
  }
  // **The rises of a tier-26 government** (batch G1): one more share beside each
  // share a seated card of the type takes of this road, on the same terms.
  const raises = cardTypeRaises(state, from.ownerId);
  if (raises.size > 0) {
    const walked = list.length;
    for (let at = 0; at < walked; at++) {
      const share = list[at]!;
      const raise = raises.get(share.card);
      if (raise === undefined) continue;
      const extra = cardTypeRaise(share.percent, raise.percent);
      if (extra === 0) continue;
      list.push({ ...share, card: raise.card, source: raiseLabel(raise, share.card), percent: extra });
    }
  }
  return list;
}

/**
 * Every route `pays` row that could speak about this road — the **empire's law**,
 * plus the **two towns' own shelves**.
 *
 * The empire's walk is the rule the whole module keeps: a route belongs to the
 * seat that sent it, so an Order, a Doctrine, a technology and a one-of-a-kind
 * house (the Caravanserai) are all read off the origin's owner. What it cannot
 * answer is a row on an **ordinary building**, whose effects reach
 * `liveCityEffects` and never the realm's — and "routes ending here pay science
 * and culture" is exactly such a row (the Printing House). A town's own shelves
 * are read where the town is in hand, which is `cityContext`'s argument for a
 * granary's tile lines at the scale of a road.
 *
 * Both ends, and the destination **only when the road is domestic**: a domestic
 * route's whole figure is banked by the town it ends at, so its presses are
 * paying their own empire's books; a foreign host's shelves are not the sender's
 * to harvest, which is the sentence the international fold already makes about
 * every other building rate. One-of-a-kind rows are skipped by
 * `cityBuildingEffects` itself, so nothing is counted twice.
 */
function routeRows(
  state: GameState,
  from: City,
  to?: City,
): { source: string; card: CardId; effect: CardPaysEffect }[] {
  const rows = [...effectsOfKind(state, from.ownerId, 'pays')];
  const shelves = [
    ...cityBuildingEffects(state, from),
    ...(to && to.ownerId === from.ownerId ? cityBuildingEffects(state, to) : []),
  ];
  for (const entry of pickKind(shelves, 'pays')) rows.push(entry);
  return rows.filter(({ effect }) => effect.where === 'route');
}

/**
 * Do this row's two ends admit this road? One question, both readers.
 *
 * A `destination` clause with **no destination in hand** admits nothing: the
 * caller with no far end is asking a question about the origin alone (a preview
 * of a road nobody has drawn yet), and a line that answered yes there would be a
 * line the preview promised and the caravan never paid.
 *
 * **The crossing is asked here too** (`CardPaysEffect.crossing`), and it takes
 * the destination clause's bargain for the destination clause's reason: it is a
 * fact about the *pair*, so a caller holding one end cannot answer it and is not
 * promised anything.
 */
function routeScopesAdmit(
  state: GameState,
  effect: {
    origin?: CityScope;
    destination?: CityScope;
    eitherEnd?: CityScope;
    crossing?: 'domestic' | 'international';
    standingTurns?: number;
    mode?: RouteMode;
  },
  from: City,
  to?: City,
  age?: number,
  mode?: RouteMode,
): boolean {
  if (effect.origin !== undefined && !cityScopeAdmits(state, from, effect.origin, from.ownerId)) return false;
  if (effect.destination !== undefined) {
    if (!to) return false;
    // The sender is the viewer, so a destination asked "follows your
    // religion" means the sender's faith (The Silk Road Monks).
    if (!cityScopeAdmits(state, to, effect.destination, from.ownerId)) return false;
  }
  // **Either town will do** (batch C8, Pilgrim Markets). The disjunction the
  // other two clauses cannot express, and it takes their bargain with a caller
  // holding one end: a preview with no far end is promised nothing, because a
  // road whose destination is not chosen yet cannot be shown to have a shrine on
  // it. Admitted once however many ends qualify — the row is a boolean and the
  // bag is paid once, which is the card's own second sentence.
  if (effect.eitherEnd !== undefined) {
    if (!to) return false;
    const either =
      cityScopeAdmits(state, from, effect.eitherEnd, from.ownerId) ||
      cityScopeAdmits(state, to, effect.eitherEnd, from.ownerId);
    if (!either) return false;
  }
  if (effect.crossing !== undefined) {
    if (!to) return false;
    const abroad = routeIsInternational(from, to);
    if (abroad !== (effect.crossing === 'international')) return false;
  }
  // **How long the road has run**, the crossing's bargain read on a date: a
  // caller with no caravan in hand (a preview of a road nobody has drawn) is
  // promised nothing, exactly as it is promised nothing about the far end. The
  // figure is `routeAge`'s one subtraction off an absolute stamp, so nothing
  // ticks here either.
  if (effect.standingTurns !== undefined) {
    if (age === undefined || age < effect.standingTurns) return false;
  }
  // **Which medium the road takes** (batch C7). A caller that names none is
  // asking about land, which is the default both folds in `routeYields.ts` have
  // always carried — so a sea row is silent on a preview that has not chosen a
  // mode yet, exactly as it is silent on a land road.
  if (effect.mode !== undefined && effect.mode !== (mode ?? 'land')) return false;
  return true;
}

/** What a route row's ends say about where a line landed, for the label. */
function routeScopeNote(effect: {
  origin?: CityScope;
  destination?: CityScope;
  eitherEnd?: CityScope;
  crossing?: 'domestic' | 'international';
  standingTurns?: number;
  mode?: RouteMode;
}): string | null {
  const either = scopeNote(effect.eitherEnd);
  const notes = [
    scopeNote(effect.origin),
    scopeNote(effect.destination),
    // The disjunction says which end it found nothing about, because "a holy
    // site" on a route line would read as a fact about the origin.
    either === null ? null : `${either} at either end`,
    // The medium, beside the crossing and for its reason: a fact about the road
    // rather than about either end.
    effect.mode === undefined ? null : effect.mode === 'sea' ? 'by sea' : 'by land',
    // The term reads as a word of its own beside the crossing, and for its
    // reason: it is a narrowing a player cannot check by looking at either town.
    effect.standingTurns === undefined ? null : `kept ${effect.standingTurns}+ turns`,
    // The crossing reads as a word of its own on the ledger line, because it is
    // the one narrowing a player cannot check by looking at either town.
    effect.crossing === undefined ? null : effect.crossing === 'international' ? 'abroad' : 'at home',
  ].filter(
    (note): note is string => note !== null,
  );
  return notes.length === 0 ? null : notes.join(' + ');
}

// --- amplifiers -------------------------------------------------------------

/**
 * What an amplifier does to somebody else's number, as a whole signed percent.
 *
 * The Grand Bazaar's shape and the one hook that reaches *into* another
 * vocabulary: the flat happiness every luxury pays, what a duplicate copy is
 * worth, and — since the wonders pass — how long a blessing runs. The other
 * table goes on saying what it says; this scales the reading.
 */
export function cardAmplifier(
  state: GameState,
  playerId: number,
  target: AmplifierTarget,
  /**
   * **Whose act**, where the caller holds one (`greatPersonActAt`, and nothing
   * else today). A row that names a family is dropped when the family does not
   * match **and when the caller named none** — see the field's own docblock: a
   * clause that reaches one of five must not be read by a seam that cannot tell
   * which.
   */
  family?: Family,
  mode?: RouteMode,
  sources?: { source: string; percent: number; card?: CardId }[],
): number {
  let percent = 0;
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'effectAmplifier')) {
    if (effect.target !== target) continue;
    if (effect.mode !== undefined && effect.mode !== mode) continue;
    if (effect.family !== undefined && effect.family !== family) continue;
    // A row narrowed to a class of piece (Dominion batch D12) is read only
    // where the piece is in hand (`amplifierRows`), never here.
    if (effect.class !== undefined) continue;
    // A row narrowed to a luxury's yields (Commerce batch T5, The Casa da
    // Índia) is read only by `cardYieldsOnlyAmplifier`, never here.
    if (effect.yieldsOnly === true) continue;
    if (effect.percent === undefined) continue;
    percent += effect.percent;
    if (sources) sources.push({ source, card, percent: effect.percent });
  }
  return percent;
}

/**
 * **What the cards add to one city project's one-time burst**, as a whole
 * percent (the deck rework of 2026-12-24: The Disputations, The Chorus
 * Trainers). Asked where a burst is composed (`projectBurstHere`,
 * `cities.ts`), so the figure the city panel prints is the figure banked.
 */
export function cardProjectBurstPercent(state: GameState, playerId: number, project: ProjectId): number {
  let percent = 0;
  for (const { effect } of effectsOfKind(state, playerId, 'effectAmplifier')) {
    if (effect.target !== 'projectBurst') continue;
    if (effect.project !== undefined && effect.project !== project) continue;
    percent += effect.percent ?? 0;
  }
  return percent;
}

/**
 * **The chance, in percent, that a barbarian this empire kills joins it**
 * (Blood Brothers). A row with no figure is certain. The most likely row
 * counts, and nought means no card says it.
 */
export function cardBarbarianJoinChance(state: GameState, playerId: number): number {
  let chance = 0;
  for (const { effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule === 'barbarianKillsConvert') chance = Math.max(chance, effect.percent ?? 100);
  }
  return chance;
}

/**
 * **How often the towns this empire is the patron of send it a unit, and of
 * which kind** (The Client Levies), or `null`. The shortest wait counts.
 */
export function cardPatronLevy(
  state: GameState,
  playerId: number,
): { card: CardId; source: string; turns: number; class: ModelClass } | null {
  let best: { card: CardId; source: string; turns: number; class: ModelClass } | null = null;
  for (const { card, source, effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule !== 'patronTownsSendUnits' || effect.turns === undefined) continue;
    const kind = effect.class?.modelClass;
    if (kind === undefined || (best !== null && best.turns <= effect.turns)) continue;
    best = { card, source, turns: Math.max(1, effect.turns), class: kind };
  }
  return best;
}

/**
 * **The share an amplifier narrowed to a luxury's yields adds**, summed
 * (Commerce batch T5, The Casa da Índia; the triage's reading 23):
 * `cardAmplifier`'s rows that carry `yieldsOnly`, and only those.
 *
 * Asked by the luxury evaluator (`copiesFor`, `resourceEffects.ts`) when it
 * counts the copies behind a flat yield line, and added to the ordinary
 * `luxuryDuplicates` share there. Every other reading of a luxury (its
 * happiness, authority, renown and percentages) asks `cardAmplifier`, which
 * drops these rows, so those still count once a kind.
 */
export function cardYieldsOnlyAmplifier(
  state: GameState,
  playerId: number,
  target: AmplifierTarget,
): number {
  let percent = 0;
  for (const { effect } of effectsOfKind(state, playerId, 'effectAmplifier')) {
    if (effect.target !== target || effect.yieldsOnly !== true) continue;
    if (effect.family !== undefined || effect.class !== undefined) continue;
    if (effect.percent === undefined) continue;
    percent += effect.percent;
  }
  return percent;
}

// --- chairs -----------------------------------------------------------------

/**
 * **How many chairs this empire's law adds to what its government lays out**:
 * The King's Friends' one, or Scutage's minus one (`CardSlotRiderEffect`).
 *
 * The card reading and nothing else: it answers *how many*, and what a council
 * is then shaped like is `chairCount`'s in `council.ts`, which is the one consumer
 * and the one thing that ever writes `PlayerStatecraft.slots`. Here for
 * `cardAmplifier`'s reason — a walk of the live list belongs in the module that
 * knows what a card effect is — and read from there for the module boundary's:
 * a government's layout is the council's business, not this file's.
 *
 * The sum may be below nought, because a card may take a chair away (batch DT11).
 * `chairCount` holds the floor, so no card takes a typed chair.
 */
export function countsWondersForChairs(state: GameState, playerId: number): boolean {
  return effectsOfKind(state, playerId, 'slotRider').some(({ effect }) => effect.count === 'wonders');
}

/** Does this empire's law open chairs for something it counts? `settleCountedChairs` asks. */
export function countsForChairs(state: GameState, playerId: number): boolean {
  return effectsOfKind(state, playerId, 'slotRider').some(({ effect }) => effect.count !== undefined);
}

export function cardExtraChairs(state: GameState, playerId: number, slot?: ChairType): number {
  let extra = 0;
  for (const { effect } of effectsOfKind(state, playerId, 'slotRider')) {
    // A rider with no figure opens the ordinary one chair, exactly as a route
    // rider with none grants the ordinary one road.
    if (slot !== undefined && slot !== (effect.slot ?? 'wildcard')) continue;
    const counted = effect.count === 'wonders' ? wondersForCards(state, playerId)
      : effect.count === 'alliances' ? alliancesHeld(state, playerId)
      : effect.count === 'citiesAdmitted'
        ? (effect.admits === undefined ? 0 : countCitiesAdmitted(state, playerId, effect.admits))
        : null;
    const groups = counted === null
      ? 1
      : Math.min(effect.max ?? Infinity, Math.floor(counted / Math.max(1, effect.per ?? 1)));
    extra += (effect.extra ?? 1) * groups;
  }
  return Math.floor(extra);
}

/**
 * **How many times the card in this chair is read** (batch DT9, The
 * Arthashastra): once, plus what each `whole` `slotPosition` row pointing at this
 * chair adds. It asks the chair and not the card, so the screen can mark an empty
 * chair and the bot can price a card it has not seated yet. Empty or not, the
 * answer is the same one the walk acts on.
 */
export function chairReadingsAt(state: GameState, playerId: number, chair: number): number {
  const player = playerById(state, playerId);
  if (!player) return 1;
  let times = 1;
  for (const { effect } of effectsOfKind(state, playerId, 'slotPosition')) {
    if (effect.whole !== true) continue;
    if (!chairIndicesAtPosition(player, effect.position, effect.slot).includes(chair)) continue;
    times += Math.max(0, Math.floor(effect.factor) - 1);
  }
  return times;
}

/**
 * **The chairs a card acts on** (stage 8 of the Council and In play board; the
 * user, 2026-11-19, on The Grand Vizier: "could we add a highlight effect to the
 * chair that it targets when slotted?"): the chairs its own `slotPosition` rows
 * name, resolved in this seat's council as it stands (`chairIndexAtPosition`,
 * the reading the walk itself takes), in slot order and each once.
 *
 * A chair the card itself sits in is left out, because the walk pays nothing for
 * it: an engine does not read its own line. The answer is empty for a card that
 * names no chair, and for one whose chair the current government does not have.
 * It reads the card's own row whether or not the card is seated, so the Council
 * screen can mark the target of a card held over the council before it lands.
 * Pure, and read by the screen only.
 */
export function chairsActedOn(state: GameState, playerId: number, card: CardId): number[] {
  const player = playerById(state, playerId);
  if (!player) return [];
  const chairs = new Set<number>();
  for (const effect of anyCardDef(card).effects) {
    if (effect.kind !== 'slotPosition') continue;
    for (const index of chairIndicesAtPosition(player, effect.position, effect.slot)) {
      if (player.statecraft.slots[index]?.card !== card) chairs.add(index);
    }
  }
  return [...chairs].sort((x, y) => x - y);
}

// --- amplifiers that add a flat step ----------------------------------------

/**
 * The **flat step** an amplifier puts on somebody else's number, summed.
 *
 * `cardAmplifier`'s other dial (see `CardEffectAmplifierEffect`), and it is
 * asked wherever the amplified figure is quoted *per item*: the happiness one
 * luxury pays (Ea-nāṣir's malice — every luxury counts one fewer) and the gold
 * one connected city pays (Nanaivandak's two). A target whose figure is a
 * whole-ledger total never asks it, which is a fact about that target rather
 * than a rule here.
 *
 * **Applied before the share**, so a card carrying both is one arithmetic and
 * not an argument about order.
 *
 * Since Dominion batch D12 a row's step may be paid once for each item a count
 * finds (`perCount`) and capped (`max`): The Marshalate's +1 aura strength for
 * each great general gained, at most +5. A row narrowed to a class of piece
 * is not read here, as `cardAmplifier` does not read one.
 */
export function cardAmplifierFlat(
  state: GameState,
  playerId: number,
  target: AmplifierTarget,
  sources?: { card: CardId; amount: number }[],
): number {
  let amount = 0;
  for (const { card, effect } of effectsOfKind(state, playerId, 'effectAmplifier')) {
    if (effect.target !== target) continue;
    if (effect.amount === undefined) continue;
    if (effect.class !== undefined) continue;
    // Commerce batch T5: a row narrowed to a luxury's yields is a share, read
    // only by `cardYieldsOnlyAmplifier`.
    if (effect.yieldsOnly === true) continue;
    let step =
      effect.perCount === undefined
        ? effect.amount
        : effect.amount * grantCountHelpings(state, playerId, card, effect.perCount);
    if (effect.max !== undefined) {
      const ceiling = Math.abs(effect.max);
      step = Math.max(-ceiling, Math.min(ceiling, step));
    }
    amount += step;
    if (sources && step !== 0) sources.push({ card, amount: step });
  }
  return amount;
}

/**
 * **The extra copies this empire's law adds for the works on its deposits**
 * (Scientific batch S5, The School of Mines; the triage's reading 32): for
 * each `depositWorkCopies` amplifier, its `amount` once for every deposit in
 * `deposits` whose hex holds the effect's `improvement`.
 *
 * `deposits` are the opened deposits of one strategic resource that carry a
 * work, as the copies sweep found them (`sweepOwnCopies`, `cities.ts`), so
 * the sight gate and the borders are already applied. Each is asked the tile
 * test `improvement` with the empire's ground facts, the one reading of "is
 * an Academy" every card asks (`workIsRow`), so a work that stands in for an
 * Academy under The Studium Generale counts too.
 */
export function cardDepositWorkCopies(
  state: GameState,
  playerId: number,
  deposits: readonly Tile[],
): number {
  if (deposits.length === 0) return 0;
  let extra = 0;
  let standsIn: WorkStandIn | undefined;
  let asked = false;
  for (const { effect } of effectsOfKind(state, playerId, 'effectAmplifier')) {
    if (effect.target !== 'depositWorkCopies') continue;
    if (effect.amount === undefined || effect.improvement === undefined) continue;
    if (!asked) {
      standsIn = worksStandInFor(state, playerId);
      asked = true;
    }
    const row = effect.improvement;
    const held = deposits.filter((tile) => workIsRow(tile, row, standsIn)).length;
    extra += Math.floor(effect.amount) * held;
  }
  return extra;
}

// --- founding a city --------------------------------------------------------

/** What a newly founded city of this empire is founded with. */
export interface FoundingRider {
  /** Extra population beyond the first. */
  population: number;
  /** Buildings it opens with, in walk order. */
  buildings: BuildingId[];
  /** True when the new town is joined to the realm by road. See the shape. */
  roads: boolean;
  /** True when the new town starts with its owner's established trading post. */
  tradingPost: boolean;
  /** Extra hexes claimed at once beyond the first ring. See the shape's `claims`. */
  claims: number;
  /**
   * Units the founding raises to a rank, in the law's order — The Armed
   * Colony's escort (Dominion batch D1). `foundCityAt` raises each through
   * `raiseToRank`. Empty unless a row with an `escort` found one.
   */
  ranks: { unitId: number; rank: RankId }[];
  /**
   * The size the town starts at before `population` is added, where a row
   * names a share of the largest town (The Great Colonies, Expansionist batch
   * E2). `foundCityAt` raises the town to it when it is larger than the usual
   * starting size. Absent when no row names one; the largest of several wins.
   */
  startsAt?: number;
  /**
   * How far from its centre the town claims every unowned hex at once (The
   * Staked Claims, Expansionist batch E4). Absent when no row names one, and
   * the largest of several wins. `foundCityAt` claims beyond the first ring.
   */
  claimRadius?: number;
  /**
   * The units the town starts with, in the law's order (The Frontier Militia,
   * Expansionist batch E5). `foundCityAt` raises each through `raiseFreeUnit`.
   * Absent when no row names one.
   */
  units?: (UnitTypeId | 'bestMelee')[];
}

/**
 * The founding rider for this empire's **next** city.
 *
 * `maxCities` is counted against cities the player currently holds, which is the
 * reading The Founders' Road's text asks for ("your first 5 cities") and the
 * only one that does not need a counter on the player: the fifth city is founded
 * while four stand, and a sixth is not.
 *
 * `at` is the founding hex, which a row with an `escort` needs (The Armed
 * Colony, Dominion batch D1). Such a row applies only when one of this empire's
 * units of that class stands on the hex or beside it, and is skipped when no
 * hex is given.
 */
export function cardFoundingRider(
  state: GameState,
  playerId: number,
  at?: { col: number; row: number },
): FoundingRider {
  const rider: FoundingRider = { population: 0, buildings: [], roads: false, tradingPost: false, claims: 0, ranks: [] };
  const held = cityCount(state, playerId);
  for (const { effect } of effectsOfKind(state, playerId, 'foundingRider')) {
    if (effect.maxCities !== undefined && held >= effect.maxCities) continue;
    let escort: Unit | null = null;
    if (effect.escort !== undefined) {
      if (at === undefined) continue;
      escort = escortAt(state, playerId, at, effect.escort);
      if (escort === null) continue;
    }
    if (effect.population !== undefined) rider.population += effect.population;
    if (effect.building !== undefined && !rider.buildings.includes(effect.building)) {
      rider.buildings.push(effect.building);
    }
    if (effect.roads === true) rider.roads = true;
    if (effect.tradingPost === true) rider.tradingPost = true;
    if (effect.claims !== undefined) rider.claims += effect.claims;
    if (effect.claimRadius !== undefined) {
      rider.claimRadius = Math.max(rider.claimRadius ?? 0, Math.floor(effect.claimRadius));
    }
    if (effect.unit !== undefined) (rider.units ??= []).push(effect.unit);
    // The Colonial Charters (the Expansionist build of 2026-12-18): each public
    // work the capital has raised, read now, in the capital's own order.
    if (effect.capitalPublicWorks === true) {
      for (const id of capitalCityOf(state, playerId)?.buildings ?? []) {
        if (isPublicWork(id) && !rider.buildings.includes(id)) rider.buildings.push(id);
      }
    }
    if (escort !== null && effect.rank !== undefined) {
      rider.ranks.push({ unitId: escort.id, rank: effect.rank });
    }
    // The Great Colonies (Expansionist batch E2): a share of the largest town
    // this empire holds now, rounded down. The town being founded is already
    // on the board at its usual size of one, so counting it changes nothing.
    if (effect.fromLargest !== undefined && effect.fromLargest > 0) {
      let largest = 0;
      for (const town of citiesOf(state, playerId)) largest = Math.max(largest, town.population);
      const share = Math.floor(largest / effect.fromLargest);
      if (share > (rider.startsAt ?? 0)) rider.startsAt = share;
    }
  }
  return rider;
}

/**
 * The unit that meets a founding rider's `escort` condition: the first of this
 * empire's units in `state.units` order that matches the filter and stands on
 * the founding hex or one of the six around it. `null` when there is none.
 */
function escortAt(
  state: GameState,
  playerId: number,
  at: { col: number; row: number },
  filter: UnitFilter,
): Unit | null {
  const centre = getTileAt(state.map, at.col, at.row);
  if (!centre) return null;
  const eye = tileHex(centre);
  for (const unit of state.units) {
    if (unit.ownerId !== playerId) continue;
    if (!unitMatches(unit.type, filter)) continue;
    const stands = getTileAt(state.map, unit.col, unit.row);
    if (!stands) continue;
    if (wrappedDistance(state.map, eye, tileHex(stands)) > 1) continue;
    return unit;
  }
  return null;
}

// --- rules of Statecraft itself ---------------------------------------------

/**
 * **How many times this card's turn effect happens** (Dominion batch D7,
 * Double Time): the largest `turnEffectRepeats` value this empire's law holds
 * when the card is an Order, and once otherwise. The user's ruling of
 * 2026-10-16 (the smaller reading): only Orders repeat, so a Doctrine, a
 * government, a wonder or a building is read once. The five readers are the
 * periodic boons, the periodic musters, the drills, the harvest and The
 * Longships' raid (`cardShoreRaids`, Dominion batch D14).
 */
export function turnEffectRepeats(state: GameState, playerId: number, card: CardId): number {
  if (!isOrderId(card)) return 1;
  let times = 1;
  for (const { effect } of effectsOfKind(state, playerId, 'metaRule')) {
    if (effect.rule !== 'turnEffectRepeats') continue;
    times = Math.max(times, Math.floor(effect.value));
  }
  return times;
}

/**
 * **How many times this empire's Orders count each technology it completes**
 * (Scientific batch S6, The Age of Reason): the largest `techCountsTwice`
 * value its law holds, and once otherwise. `turnEffectRepeats`' reading, one
 * rule over, and for that rule's reason only Orders count twice.
 *
 * Two readers: `windfallPayout`, where the `tech` occasion pays an Order's
 * riders, and `settleResearch` (`tech.ts`), where the technology tallies are
 * written. Every tally belongs to an Order, so the second reader asks with no
 * card. A `card` that is not an Order counts once.
 */
export function techCountsFor(state: GameState, playerId: number, card?: CardId): number {
  if (card !== undefined && !isOrderId(card)) return 1;
  let times = 1;
  for (const { effect } of effectsOfKind(state, playerId, 'metaRule')) {
    if (effect.rule !== 'techCountsTwice') continue;
    times = Math.max(times, Math.floor(effect.value));
  }
  return times;
}

/** How much each event adds to a seated Scaler's tally. */
export function scalerCountsFor(state: GameState, playerId: number): number {
  let times = 1;
  for (const { effect } of effectsOfKind(state, playerId, 'metaRule')) {
    if (effect.rule === 'scalersCountTwice') times = Math.max(times, Math.floor(effect.value));
  }
  return times;
}

/**
 * How long slotting an Order seals it, for this empire.
 *
 * One of the `metaRule` hook's three consumers — a card that rewrites a rule of
 * Statecraft itself (Entry XV.b). The others are `turnEffectRepeats` (Dominion
 * batch D7, Double Time) and `techCountsFor` (Scientific batch S6, The Age of
 * Reason).
 *
 * **The table's figure is the same on every shelf**, and it stays that way: the
 * Æra III fork proposed a ten-turn seal from Government III on and the user
 * vetoed it (2026-09-05) — swapping a card in and out is skill, not a thing to
 * be priced out of the late game. See `StatecraftMeterConfig.sealTurns`.
 *
 * **A card's figure is read as a departure from the table's own**, and the
 * departures sum — Entry XVII's "additive within a stage, applied once" at the
 * scale of a rule. `min` used to be the fold, and it was right while the only
 * card that spoke *loosened* the seal (The Loose Rein's two turns); it silently
 * deleted the first card that tightened one, and Absolutism's ten-turn seal is a
 * **cost** it pays for six points of writ, so a fold that threw it away would
 * have made that card strictly better than its printed text. One card still
 * lands exactly on its own number — 5 + (2 − 5) is 2, and 5 + (10 − 5) is 10 —
 * which is what a player reads off the card either way.
 */
export function sealTurnsFor(state: GameState, playerId: number): number {
  let turns = METER.sealTurns;
  for (const { effect } of effectsOfKind(state, playerId, 'metaRule')) {
    if (effect.rule !== 'sealTurns') continue;
    turns += effect.value - METER.sealTurns;
  }
  return Math.max(0, turns);
}

/** Point bonuses use the ordinary card counts and add before one rounding step. */
export function cardGreatWorkBonuses(
  state: GameState,
  city: City,
  currency?: 'gold' | 'faith',
  /** The yield the town spends. A row that names a yield pays only for that one. */
  from?: 'production' | 'science' | 'culture',
): CardRuleLine[] {
  const lines: CardRuleLine[] = [];
  const targeted = targetedYieldRises<CardRuleLine>(state, city.ownerId, scaleYieldPercent);
  for (const { source, card, effect } of cityEffectsOfKind(state, city, 'greatWorkBonus')) {
    if (effect.currency !== currency) continue;
    if (effect.from !== undefined && effect.from !== from) continue;
    if (!cityScopeAdmits(state, city, effect.scope)) continue;
    const count = effect.count === undefined ? 1 : helpings(countOf(state, city.ownerId, card, {
      kind: 'pays', where: 'empire', basis: 'count', to: 'production', amount: 0,
      count: effect.count, admits: effect.admits, tile: effect.tile,
    }, city), effect.per, effect.max);
    if (count !== 0) lines.push(targeted.record(effect, { card, source, percent: effect.percent * count }));
  }
  const raises = cardTypeRaises(state, city.ownerId);
  for (const line of lines.slice()) {
    const raise = raises.get(line.card);
    if (raise === undefined) continue;
    const percent = cardTypeRaise(line.percent, raise.percent);
    if (percent !== 0) lines.push({ card: raise.card, source: raiseLabel(raise, line.card), percent });
  }
  lines.push(...targeted.rises);
  return lines;
}

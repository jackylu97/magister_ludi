import type { WorkBoonId } from './greatWorkData';
/**
 * Typed access to `data/statecraft.json` — governments, Doctrines, Orders, and
 * the **effect vocabulary** all three are written in.
 *
 * The sibling of `resourceData.ts` one scale out. That file's claim is that *a
 * new luxury is a JSON row*; this file's claim is the same one for a card, and
 * it is the whole reason the vocabulary below is shaped the way it is: a card is
 * a name, a line of flavour and a **list of effects**, and `statecraft.ts` is the
 * only module in the game that reads one. Nothing anywhere else switches on
 * `effect.kind`.
 *
 * That is deliberately narrower than "cards can do things". A vocabulary where a
 * row could name an arbitrary behaviour is a vocabulary where every row is a
 * special case somewhere in the simulation. So every shape here is **generic**:
 * `combatLine` is not "+3 vs barbarians", it is *a labelled strength line under a
 * stated condition*, and Blooded Spears, Border Wardens, The Shield Wall, Siege
 * Doctrine, The Finisher's Art, Vanguard and The Marshals are seven rows of it.
 * A card whose ratified text needs a one-off is **deferred and annotated**
 * (`deferred` on the row, and `docs/deprecated/statecraft-cards.md`) rather than bent into a
 * shape that nearly fits — Entry XV.b's rule, and `resourceData.ts`'s precedent.
 *
 * Three classes, one vocabulary
 * -----------------------------
 * A **government** carries a slot spread and a signature; a **Doctrine** is
 * permanent and slotless; an **Order** is slottable and sealed. They differ in
 * how they are *acquired and held* — which is `statecraft.ts`'s business — and
 * not at all in what they can say. One `CardEffect` union serves all three, so
 * the day a signature and an Order want the same clause there is one clause.
 *
 * A card is what it prints
 * ------------------------
 * **There are no levels** (the user's ruling of 2026-09-04: *"no more upgrading
 * altogether, all cards are as is"*). A row's `effects` are its whole face,
 * held once, in every empire that drafted it. The three fields that used to say
 * otherwise — `upgrade`, `maxLevel` and `upgradable` — are gone from this table
 * with the ladder that read them, and so is `maxOrderLevel` from the config
 * block. What was second-drafted is now simply another card, which is the whole
 * of what the ruling bought: a draft is always "widen", never "widen or deepen".
 */

import statecraftJson from '../../data/statecraft.json';
// Each deck owns its Orders and Doctrines. Common rows live in common.json.
// The combined registries reject duplicate IDs before the game starts.
import commerceDeck from '../../data/decks/commerce.json';
import commonDeck from '../../data/decks/common.json';
import devotionDeck from '../../data/decks/devotion.json';
import dominionDeck from '../../data/decks/dominion.json';
import expansionistDeck from '../../data/decks/expansionist.json';
import magisterialDeck from '../../data/decks/magisterial.json';
import scientificDeck from '../../data/decks/scientific.json';
import smallSetDeck from '../../data/smallSet.json';

// Type-only in both directions with `beadData.ts`, exactly as `religionData.ts`
// is: a bead ID can label a card effect. A runtime import would create a cycle.
import type { BeadCardId } from './beadData';
import type {
  BuildingCategory,
  BuildingId,
  CompletionGrant,
  ProductionCategory,
} from './buildingData';
// Type-only in both directions, exactly as `religionData.ts` is. See `CardId`.
import type { Family, GreatPersonId } from './greatPeopleData';
import type { ImprovementId } from './improvementData';
import type { ProjectId } from './projectData';
// Type-only in both directions, exactly as `beadData.ts` is: a leader's bonus
// and its deck's cards carry ordinary `CardEffect`s, and both are `CardId`s.
import type { IndependentId } from './independentData';
import type { LeaderAbilityId, LeaderId } from './leaderData';
import type { ModifierStage } from './yields/stages';

import type { BeliefId, BeliefKeyword, ConsecrationId, ReligionBeliefPool, RiteId } from './religionData';
// Type-only, so no load-time edge: a card that prices an act of the clergy
// names the act in the words `chargeCostOf` reads (Devotion batch DV7).
import type { ChargeVerbName } from './religion';
import type { CityYieldKey, ResourceId, ResourceKind } from './resourceData';
// Type-only: a rank is named on a card the way the rule book names it.
import type { HexMarkId, RankId } from './rulesData';
import type { TerrainId } from './terrainData';
// Type-only, so no load-time edge: a route's medium is one vocabulary and the
// card table names it rather than respelling it. See `CardPaysEffect.mode`.
import type { RouteMode } from './routes';
import type { TechAge, TechId } from './techData';
import type { ModelClass, UnitCategory, UnitTypeId } from './unitData';

// --- ids --------------------------------------------------------------------

export type GovernmentId = keyof typeof statecraftJson.governments & string;
/** The keys of a deck file's `doctrines` map, or none for a file that has no map. */
type DeckDoctrineKey<T> = T extends { doctrines: infer D } ? keyof D : never;
/** A Doctrine ID comes from a deck file. New rows need no registry edit. */
export type DoctrineId = (
  | DeckDoctrineKey<typeof dominionDeck>
  | DeckDoctrineKey<typeof expansionistDeck>
  | DeckDoctrineKey<typeof commerceDeck>
  | DeckDoctrineKey<typeof devotionDeck>
  | DeckDoctrineKey<typeof scientificDeck>
  | DeckDoctrineKey<typeof magisterialDeck>
  | DeckDoctrineKey<typeof commonDeck>
) &
  string;
/** An Order ID comes from one of the seven deck files. */
export type OrderId = keyof (typeof dominionDeck.orders &
  typeof expansionistDeck.orders &
  typeof commerceDeck.orders &
  typeof devotionDeck.orders &
  typeof scientificDeck.orders &
  typeof magisterialDeck.orders &
  typeof commonDeck.orders &
  typeof smallSetDeck.orders) &
  string;

/**
 * A card of any class, named the way the state stores it.
 *
 * The classes are *pools*, never separate id spaces: a card id is unique across
 * the whole table, which is what lets a breakdown line carry one string and lets
 * one lookup answer for all of them.
 *
 * **Five classes now, and two of them are not Statecraft's** (ledger Entry
 * XXVIII). A pantheon belief and an augur's rite are written in this exact
 * vocabulary and read by this exact evaluator, so they are cards in every sense
 * that matters here; what differs is only how they are acquired and held, which
 * is `religion.ts`'s business. The *lookup* that spans all five lives in
 * `statecraft.ts` (`anyCardDef`) rather than in `cardDef` below, because the
 * import between this file and `religionData.ts` is type-only in both
 * directions and must stay that way — see that file's docblock.
 *
 * **Seven classes since the great people pass**, and the seventh is the one that
 * *walks*: a great person's legacy is a list of effects in this vocabulary
 * (`GreatPersonDef.legacy`), attached to the empire when the person is spent and
 * read by this evaluator through `liveEffects`' sixth source. A person is a card
 * for the same reason a belief is — what differs is only how it is acquired and
 * held, which is `greatPeople.ts`'s business.
 *
 * **Six classes since the wonders framework**, and the sixth is the loosest fit
 * on purpose. A *wonder* is a building row carrying `effects` in this
 * vocabulary (`BuildingDef.effects`), so the thing a live line came from may be
 * a `BuildingId`; widening this union is what lets one lookup, one label and one
 * `describeCard` answer for it, instead of a parallel evaluator for buildings.
 * The union admits every building id rather than only the wonders because
 * "which rows are wonders" is a *flag in the data*, not a type — and an ordinary
 * building that one day carries an effect is then already spoken for. Ids
 * remain unique across the whole table: no building id is a card id, and
 * `test/sim/wonders.test.ts` pins that.
 *
 * **Eight classes since the Bead Race**, and the eighth is the quietest: a
 * bead's boon may carry a *cap* — a permanent step in contentment, in authority
 * capacity, in route capacity — written in this vocabulary on a row of
 * `beads.json` and read by this evaluator through `liveEffects`' ninth source.
 * A bead is not drafted and not slotted; like every card since the 2026-09-04
 * ruling, it is exactly what its row prints.
 *
 * **Nine classes since the tree pass of 2026-08-30**, and the ninth is held for
 * as long as the game lasts: a *technology* may carry `effects` in this
 * vocabulary (`TechDef.effects`), read by this evaluator through `liveEffects`'
 * tenth source. It is a card for the reason a wonder is — what differs is only
 * how it is acquired, which is `tech.ts`'s business — and, like a wonder and a
 * bead, it is never drafted and never slotted. Ids stay unique across the whole
 * table: no technology id is any other class's id, and `test/sim/tech.test.ts`
 * pins that.
 */
export type CardId =
  | WorkBoonId
  | GovernmentId
  | DoctrineId
  | OrderId
  | BeliefId
  | RiteId
  | BuildingId
  | GreatPersonId
  | BeadCardId
  | TechId
  // **Ten classes since the Cathedral** (design ledger Entry LV), and the tenth
  // is the only one nobody chooses: a consecration is *rolled* when a cathedral
  // is topped out and is then a fact about that town. Like a wonder, a bead and
  // a technology it is never drafted and never slotted. Ids stay unique across
  // the whole table.
  | ConsecrationId
  // **Thirteen classes since the leaders** (batch L2a, `docs/flags.md` (dddd);
  // re-aimed at the second cut in L6a), and they arrive as a pair because a
  // figure gives a seat two different things: `LeaderId` names the **figure**,
  // which is what a line says when it means "because of who you are", and
  // `LeaderAbilityId` names **one of its two abilities**, which is what a line
  // says when it means "because of this rule". Both are read through
  // `liveEffects`' twelfth source and described by the same describers as an
  // Order, which is the whole argument for writing a leader in the card
  // vocabulary at all. Ids stay unique across the whole table, and
  // `test/sim/leaders.test.ts` pins that.
  | LeaderId
  | LeaderAbilityId
  // An independent town (`independents.json`): the envoys' pay and the patron's bonus.
  | IndependentId
  // **Fourteen classes since the city projects** (the user's rulings of
  // 2026-12-20, `docs/plans/city-projects-2026-12-20.md`). A finished project
  // hangs its effect on its town for ten turns, as a rite does, and a timed
  // effect names the card that hung it. Like a wonder it is never drafted and
  // never slotted. Ids stay unique across the whole table, and
  // `test/sim/cityProjects.test.ts` pins that.
  | ProjectId;

/**
 * **The six decks** (`docs/six-decks-first-cut.md` "The structure"; the decks
 * rework, `docs/plans/decks-rework.md` D1a, ruled `docs/flags.md` (iiiiii)).
 *
 * A deck is the thing a card *belongs to* and the thing a leader *holds*: every
 * figure carries two of these on its row, Ibn Battuta carries all six, and a
 * seat drafts from its own decks plus the shared commons and the cross-type
 * rows that name either of its decks (`deckPoolOf`, `statecraft/draft.ts`).
 * Six and no seventh, because the generic pool is deliberately *not* a deck —
 * a row with no deck membership belongs to everyone, and giving that a name
 * would be a seventh deck every rainbow draw had to sample (the design doc's
 * rule 4 says so in as many words).
 *
 * The order here is the design doc's table order, and it is the order every
 * sweep walks: a rainbow seat's two sampled decks are drawn out of this list,
 * and a draw that depends on an order must depend on an order the data carries.
 */
export type DeckId =
  | 'dominion'
  | 'expansionist'
  | 'commerce'
  | 'devotion'
  | 'scientific'
  | 'magisterial';

/** The six decks, in the design doc's order. See `DeckId`. */
export const DECK_IDS: readonly DeckId[] = [
  'dominion',
  'expansionist',
  'commerce',
  'devotion',
  'scientific',
  'magisterial',
];

/** How a deck reads on a card, a badge and a leader's face. One table, one voice. */
export const DECK_WORDS: Record<DeckId, string> = {
  dominion: 'Dominion',
  expansionist: 'Expansionist',
  commerce: 'Commerce',
  devotion: 'Devotion',
  scientific: 'Scientific',
  magisterial: 'Magisterial',
};

export function isDeckId(value: unknown): value is DeckId {
  return typeof value === 'string' && (DECK_IDS as readonly string[]).includes(value);
}

/**
 * **The five content bands**: the deck sheets' Tier 0 to Tier IV. A seat is
 * dealt from the band of its tier, which a Reform raises
 * (`dealtBandOf`, `statecraft/draft.ts`). The research age plays no part
 * since the user's ruling of 2026-10-17 (`docs/flags.md` (eeeeeee)). Only that
 * one band is dealt (the user's ruling of 2026-10-13): earlier bands stop
 * being drawn from once a later one opens.
 *
 * Band 4 (Tier IV) was added in the deck implementation's foundation batch.
 */
export type Band = 0 | 1 | 2 | 3 | 4 | 5;

/** The five bands in order. `tierLadder` has one rung per member. */
export const BANDS: readonly Band[] = [0, 1, 2, 3, 4, 5];

/** The highest band. No seat's tier goes above it. */
export const LAST_BAND: Band = BANDS[BANDS.length - 1]!;

/**
 * **What a charter hands over when it is drafted** (the design doc's "The
 * structure": *"Five Scientific research Charters and three Commerce building
 * Charters instead unlock their named content once drafted and never occupy a
 * chair"*, and the two Devotion rite charters beside them).
 *
 * A charter is an Order row with this field on it. It is drafted like any
 * other — dealt into a hand by its deck, band and rarity — and the pick is
 * where it acts: `applyCharter` writes the named technology, building or rites
 * onto the seat (`Player.charteredTechs` and its two siblings), once, and the
 * card then sits in the collection as a record of the grant. It never enters a
 * chair (`slotOrderError` refuses it), because a charter has nothing to say
 * while seated — the grant is a fact about the seat from the moment of the
 * pick, and a chair would be a chair spent on a card that does nothing there.
 *
 * What the grant *opens* and what it *gives* are two different things, and the
 * design doc is exact about it: a chartered technology becomes **researchable**
 * (the research gate reads the list), a chartered building becomes
 * **buildable** (through the existing `unlockedByCard` seam), chartered rites
 * become **learnable** (the ability gate reads the list) — and every one of them
 * still costs what it costs. A charter grants neither a free technology nor a
 * free building.
 */
export interface CharterSpec {
  unlocks: {
    tech?: TechId;
    building?: BuildingId;
    rites?: RiteId[];
    /**
     * An improvement row that workers may build once this charter is drafted —
     * the Expansionist deck's tended works (The Forest Gardens and its three
     * siblings). Nothing is written on the seat: the improvement gate asks
     * whether the seat holds a charter naming the row (`cardUnlocksImprovement`,
     * `statecraft/evaluator.ts`), and a held card never leaves the collection.
     */
    improvement?: ImprovementId;
    improvements?: ImprovementId[];
    /**
     * **A unit the charter opens** — Numidian Cavalry (Commerce). No list on
     * the player is written for it: the seat's collection already holds the
     * charter, and `isUnlocked` asks the collection (`charterOpensUnit`). The
     * unit row carries `unlockedByCard` and a `column`, and it arrives when its
     * column is reached, as a leader's unique does. The shared The Chartered
     * Company can use the same field.
     */
    unit?: UnitTypeId;
  };
}

/**
 * **The old three-word vocabulary of offices**: the office a pre-rework row
 * fitted (`OrderDef.slot`, printed by the Compendium) and the chair a malice
 * takes (`MaliceDef.chair`).
 *
 * Nothing seats a card by it any more. Since batch C2 a chair's type and a
 * card's type are the four-word `CardType` (`ChairType` when it names a
 * chair), and these three words are three of those four, so a malice's chair
 * is read as the chair type of the same name (`maliceChairFor`). A row
 * written after the decks rework carries no `slot`; it carries a `type`.
 */
export type SlotType = 'military' | 'economic' | 'wildcard';

/** The old offices in the order the old spread printed them. See `SlotType`. */
export const SLOT_TYPES: readonly SlotType[] = ['military', 'economic', 'wildcard'];

/**
 * **The four card types** (batch C1 of `docs/plans/chairs-build.md`). A card's
 * type is what it mainly pays or does, sorted by the rules in
 * `docs/plans/doctrines-governments-chairs.md` section 4:
 *
 *   · **military**: combat strength, movement and unit rules, ranks and
 *     experience, units gained, and unit upkeep;
 *   · **economic**: food, production, gold, land and growth;
 *   · **civic**: science, culture, faith, happiness, authority, unrest, renown
 *     and great people;
 *   · **wildcard**: commissions, and cards that act on other cards.
 *
 * The type decides two things. Its face is printed in its type's ink
 * (`src/ui/suitFace.ts`, batch C1), and since batch C2 it decides which chair
 * the card fits (`orderFitsSlot`): a Military, Economic or Civic card fits a
 * chair of its own type or a Wildcard chair, and a Wildcard card fits only a
 * Wildcard chair. The buildings that read the council count seated cards by
 * type, and the tier-26 governments raise them by type (`countedTypeOf`; the
 * tier-18 signatures counted them until batch G1).
 *
 * Its own union rather than a fourth member of `SlotType`, because that union
 * is the retired rows' and the malices' vocabulary and several tables outside
 * the simulation are keyed on it. See `SlotType`.
 */
export type CardType = 'military' | 'economic' | 'civic' | 'wildcard';

/** The four types, in the order the A3 board's key prints them. */
export const CARD_TYPES: readonly CardType[] = ['military', 'economic', 'civic', 'wildcard'];

/**
 * **A chair's type** (batch C2): the same four words as a card's type, because
 * a chair is named by the cards it takes. A Military, Economic or Civic chair
 * takes a card of its own type and an unsorted card; a Wildcard chair takes any
 * card. The alias is for the reader: a layout is a list of chairs, not cards.
 */
export type ChairType = CardType;

/** The chair types, in the order a government's chairs are laid out. */
export const CHAIR_TYPES: readonly ChairType[] = CARD_TYPES;

/**
 * **How many chairs of each type a government opens** (batch C2): its row's
 * `chairMix`, the table in `docs/plans/doctrines-governments-chairs.md`
 * section 4. The four counts add up to the row's `chairs`.
 */
type ChairMix = Record<ChairType, number>;

/**
 * **A card's type as every reader sees it** (`orderType`): one of the four
 * types, or `'unsorted'` for a row that carries none.
 *
 * Unsorted is a state, not a fifth type. It means the card's deck has not been
 * sorted yet: Dominion, with the cards it shares, is the only sorted deck, and
 * the user asked for the others to wait (2026-10-16: *"for decks outside of
 * dominion, we can just assign everything as a wildcard slot until we get to
 * them"*). It stays distinct from `'wildcard'` because the two seat
 * differently: a Wildcard card fits only a Wildcard chair, and an unsorted card
 * fits any chair (confirmed by the user, 2026-10-16). The face draws an
 * unsorted card in the Wildcard ink.
 */
export type CardTypeReading = CardType | 'unsorted';

export function isCardType(value: unknown): value is CardType {
  return typeof value === 'string' && (CARD_TYPES as readonly string[]).includes(value);
}

/**
 * How often a card turns up in a draft — `OrderDef.rarity`, the deck's only
 * weight since the levelling ruling of 2026-09-04.
 *
 * Three rungs and no fourth, because three is what the design worksheet marks
 * (● ◆ ○) and the marks are the spec of record. They are ordered here weakest
 * pull to strongest, which is the order the weights are read in and the order a
 * screen would print them.
 */
export type OrderRarity = 'common' | 'uncommon' | 'rare';

/**
 * The archetype thread a card belongs to, for the screen's grouping and for
 * nothing else. `'none'` is the neutral card, which is most of the good ones.
 */
export type CardLine =
  | 'hunt'
  | 'caravan'
  | 'green'
  | 'forge'
  | 'star'
  | 'procession'
  | 'wayfarers'
  /**
   * The five threads the art pass drew marks for (2026-08-28) and the table had
   * no words for yet. They are here so `line` stays a *closed* union — a row
   * naming a thread nothing draws is a card the gallery cannot group — and
   * `src/art/lineMarks.ts`' temporary `PendingCardLine` collapses onto them.
   *
   * Nothing in the simulation switches on a `line`, exactly as nothing switches
   * on a `tier`: it is the screen's grouping and the designer's shorthand.
   */
  | 'court'
  | 'cloister'
  | 'charter'
  | 'ploughshare'
  | 'highlands'
  /**
   * **The Tide** — the sea, the coast and the trade that runs along it. Named in
   * the worksheet's own theme table since the threads were drawn and declared
   * here in B1, when Boatwrights and Fish Weirs became the first two rows to
   * claim it. Its mark and its ink joined `src/art/lineMarks.ts` and
   * `style.css` in the same pass, which is the rule for a new visual asset.
   */
  | 'tide'
  | 'none';

// --- conditions -------------------------------------------------------------

/**
 * Which of an empire's cities an effect lands in. Absent means every one.
 *
 * `resourceData.ts`'s `ResourceCityScope` widened from two words to a *shape*,
 * because Entry XV.b's table asks about population thresholds and held
 * resources, and neither is expressible as a word. One shape, one evaluator
 * (`cityScopeAdmits` in `statecraft.ts`) — a new scope is a member here and an
 * arm there, never a clause in the card that wanted it.
 *
 * **There is no `not` composite.** A negation is a named member, such as
 * `notFreshwater`, `notCapital` or `notKeepingRite`, and it is written only when
 * a card needs it. A `not` over `all` and `any` would let a scope say things no
 * describer can print. "Every city that is not (coastal and keeping a rite)" is
 * a sentence a first-time player cannot act on (hard rule 7). A named member
 * costs one arm and one phrase, and it gives a clause a player can read. Batch
 * D2a made this ruling on `notHasWonder`. Batch DS7 removed that member with
 * its last two rows (The Cornerstone and The Wonder Commonwealth).
 */
export type CityScope =
  /** The town is on the coast. `isCoastalCity`. */
  | { test: 'coastal' }
  /** The town's own tile has fresh water — a river edge or a lake beside it. */
  | { test: 'freshwater' }
  /** Its negation, which River Kings needs as its own line rather than as a sign. */
  | { test: 'notFreshwater' }
  /**
   * The town's **own hex has a river running along one of its edges** — The
   * Great Yangtze, whose provinces are the ones the river reaches.
   *
   * `freshwater`'s narrow half and a member of its own rather than a flag on
   * it, for `terrainBeside`'s reason exactly: the two are different
   * measurements of the same ground. That one asks *can this town drink*, which
   * a lake next door answers and a card in the law (Cistern Works) can declare
   * outright; this asks *was this town planted on a river*, which is a fact
   * about where the settler stopped that nothing later can grant. A figure who
   * pays for river towns is paying for the founding decision, so a cistern must
   * not buy the bonus and a lakeside town must not collect it.
   *
   * Read off `Tile.riverEdges` — the mask itself, the field `water.ts` is the
   * only writer of — because a river in this game runs along an *edge* and "any
   * edge at all" is the whole question. Never `Tile.freshwater`, which is the
   * derived answer to the other question.
   */
  | { test: 'riverside' }
  /**
   * A mountain stands within `radius` hexes of the town — one by default, which
   * is the town's own hex plus the ring of six, the reach every other "beside
   * this town" clause in the game takes.
   *
   * `radius` is `frontier`'s field one scope over and it arrived for the same
   * reason: the Stargazers' Charter's Orrery read two hexes, and the row's
   * own number is the honest place for a distance a card names out loud. Absent
   * is the reading every row written before it had, so nothing moves. Since
   * the ruling of 2026-12-03 the Orrery asks `terrainInBorders` instead, and no
   * row writes `radius`.
   */
  | { test: 'mountainAdjacent'; radius?: number }
  /** Some tile within `radius` (default 3) belongs to another civilization. */
  | { test: 'frontier'; radius?: number }
  /** The town was taken by force, ever (`City.captured`). */
  | { test: 'captured' }
  /**
   * The town was **never taken by force** (`City.captured` is false): the towns
   * an empire founded, for The Universal Monarchy (Dominion batch D4). It is
   * `captured`'s negation, as `notCapital` is `capital`'s.
   */
  | { test: 'notCaptured' }
  /**
   * **The town was founded on or after the turn this seat took this Doctrine**
   * (batch DT1, The Universal Monarchy's "towns you found from now on").
   *
   * Compares `City.foundedTurn` with `PlayerStatecraft.doctrineTurns`, both
   * absolute turns, asked of the town's owner through `doctrineTakenTurn`. The
   * stamp sits on the town and not on the Doctrine, so a town founded earlier
   * never starts to count. A town that changes hands keeps its turn, which is
   * why The Universal Monarchy's row pairs this with `notCaptured`.
   */
  | { test: 'foundedSince'; doctrine: DoctrineId }
  /**
   * The town is a **puppet** — taken and never taken in (`City.puppet`) — The
   * Heavenly Khagan's vassals and The Tribute of the Han's.
   *
   * `captured`'s neighbour and emphatically not a reading of it: that one is
   * sticky and says *whether ever*, so a conquest the captor annexed is still
   * `captured` forever, while this is the **standing arrangement** the captor
   * may end at any turn by annexing. A tribute is owed by a vassal and not by a
   * province, which is exactly the difference, and it is the difference a player
   * can act on — annex the town and the tribute stops.
   *
   * Asked of the **town's owner**, exactly as `capital` and `captured` are: a
   * puppet is somebody's puppet, and a card read of another empire's town means
   * that empire's arrangement.
   *
   * The scope beside `CountKind`'s `puppetPopulation`, and the two are two
   * questions: that counts the citizens a tribute is quoted per, and this admits
   * the towns a line is paid *in*. A card that wants a share of what a vassal
   * makes can only say it here, because a share is a fact about one town's fold.
   */
  | { test: 'puppet' }
  /**
   * **The town was founded as another empire's capital**: Commission: The
   * Captured Marvel's institution (Dominion batch D11, the triage's reading
   * 14). Read off `City.originalCapitalOf`, which is written once at founding
   * (Dominion batch D6). It admits a town whose mark names an empire other than
   * the one that holds the town now, so an empire's own first town never
   * admits, even after it was lost and taken back. Asked of the town's owner,
   * as `captured` is.
   */
  | { test: 'rivalCapital' }
  /**
   * The town counts as this empire's capital for its Orders, Doctrines and beliefs
   * (`cardCapitalIds`): the true capital, and a second town under The Two Capitals.
   * **Only an Order, a Doctrine or a belief may write this.** Every other row writes
   * `trueCapital`, and a test walks the data for it.
   */
  | { test: 'capital' }
  /**
   * The town is this empire's true capital (`capitalCityOf`), whatever any card says
   * (batch DT17). Its words are `capital`'s, because a player has one capital and The
   * Two Capitals is a rule about Orders, Doctrines and beliefs. A wonder, a building's
   * site, a government, a leader, a legacy and a luxury write this. On a
   * `where: 'capital'` line it shuts the second town, and a `capitalPopulation` count
   * reads it too.
   */
  | { test: 'trueCapital' }
  /** A legacy can pay every city except the capital, even under The Two Capitals. */
  | { test: 'notTrueCapital' }
  /**
   * The town is at least this large.
   *
   * Under The Lustrum (`citizensCountTwice`) the town counts as twice its size
   * for this test and its mirror. `trueSize` reads the real size instead. A
   * row that changes what a town or a citizen costs carries it, because The
   * Lustrum changes what cards count and not what towns cost (the build list
   * of 2026-12-18).
   */
  | { test: 'populationAtLeast'; value: number; trueSize?: true }
  /**
   * The town is **at most** this large — Hearth Songs, whose songs are sung in
   * the villages and not in the capital.
   *
   * `populationAtLeast`'s mirror, and a member of its own rather than a sign on
   * that one for `notFreshwater`'s stated reason: there is no `not` composite
   * and there will not be one, so a negation the ratified table actually asks
   * for earns its own arm. Both are inclusive, so a card that pays "size 4 or
   * less" and one that pays "size 4 or more" both reach a town of exactly four —
   * which is the reading the printed words take.
   */
  | { test: 'populationAtMost'; value: number; trueSize?: true }
  /**
   * The town is **one of its owner's `most` largest towns** by citizens (the
   * Tier IV cards of 2026-12-27: The Hall of Worthies, The Water Boards, The
   * Arte di Calimala). On a tie the older town is the larger one, as in
   * `secondCapitalCity`. An empire with `most` towns or fewer has them all in.
   *
   * It reads the real sizes and stores nothing, so when a town passes another
   * the bonus moves in the same turn. The Lustrum doubles every town alike and
   * so cannot change the order.
   */
  | { test: 'amongLargest'; most: number }
  /**
   * A hex **touching the town's own** carries this improvement — The Pilgrim's
   * Purse, whose money is made by standing next door to the shrine.
   *
   * Deliberately the ring of six and not the work radius: "adjacent to a holy
   * site" is a fact about where the town was *put*, which a player can plan a
   * settler around, and a third-ring reading would have made it a fact about
   * where the borders happened to grow. `isMountainAdjacent`'s reach exactly,
   * asked of `Tile.improvement` rather than of the ground — and of the hex
   * itself as well, because a town founded on the shrine is not further from it
   * than its neighbour is.
   */
  | { test: 'adjacentImprovement'; improvement: ImprovementId }
  /** The town controls one of these resources (`openedResource`). */
  | { test: 'holding'; resources: ResourceId[] }
  /** The town controls any resource of this kind. */
  | { test: 'holdingCategory'; category: ResourceKind }
  /**
   * A hex **inside the town's own borders** carries this improvement —
   * Quarrymen's Guild, whose masons are paid for the quarry in the hills the
   * city works.
   *
   * `terrainInBorders` asked of what has been *built* rather than of the ground,
   * and it is a member of its own for that scope's reason exactly: what the
   * borders have taken in is a different question from what touches the centre
   * (`adjacentImprovement`, the ring of six) and from what the centre stands on.
   * A quarry three hexes out is the city's quarry; a quarry over the border is
   * somebody else's. Read over `ownedTiles`, the board's own answer, so a hex a
   * rival's culture swallows stops paying the turn it changes hands.
   */
  | { test: 'hasImprovement'; improvement: ImprovementId }
  /**
   * A combat unit of this town's owner is **standing in it** — River Wardens,
   * whose wardens have to actually be there.
   *
   * The first scope in the union whose answer is a fact about *the pieces on the
   * board* rather than about the ground or the ledger, and it is read through
   * the one sweep that already answers it (`garrisonOf`, which `CountKind`'s
   * `garrison` counts): a garrison is a garrison whether a card counts it or
   * asks whether there is one, and two answers to "who is standing here" is
   * exactly the drift the one-evaluator rule exists to prevent.
   *
   * A boolean question, so it **cannot stack**: three spearmen in the town admit
   * it once, which is what "when a unit is stationed in a city" says. A card
   * that wants the count says `pays` count with `garrison`.
   */
  | { test: 'garrisoned' }
  /**
   * **A unit standing in the town holds at least this rank** — The Fabricae's
   * "towns whose garrison is a Veteran or Elite" (Dominion batch D2).
   *
   * `garrisoned`'s question asked of the same sweep (`garrisonOf`, the town's
   * own combat units on its hex) with one more clause: at least one of them
   * holds the rank, and an Elite holds Veteran too (`holdsRank`, `ranks.ts`).
   * Boolean, so two Veterans admit it once. Because the answer moves with a
   * unit's experience, every experience write is announced on the economy
   * clock (`writeExperience`).
   */
  | { test: 'garrisonRank'; rank: RankId }
  /**
   * **A town that holds the ten-turn effect of a finished city project** (the
   * deck rework of 2026-12-24: The Painted Porch, The Festival Grounds). The
   * card text calls it a celebrating town. A great person's act that holds the
   * project counts too, because it hangs the same effect. `project` narrows it
   * to one project.
   *
   * Read off `City.timed`, whose entries carry an absolute end turn, so nothing
   * new is stored.
   */
  | { test: 'celebrating'; project?: ProjectId }
  /**
   * **An independent town the reader is the patron of** (The Merchant
   * Adventurers' far end). Read off `IndependentTown.patron`. The town belongs
   * to the independent seat, so the question needs the reader's own seat: a
   * caller that names none gets no.
   */
  | { test: 'patronTown' }
  /**
   * **An independent town**, whoever its patron is (Kumasi's trade routes). Read
   * off `GameState.independents`, so a town that a player has captured is not one.
   */
  | { test: 'independentTown' }
  /**
   * **A great general of this town's owner stands on the town's own hex**: The
   * Bakufu (Dominion batch D4). A general beside the town does not count,
   * because the card says "standing in a town". Read through `generalPresent`
   * in the evaluator, which asks the unit's own `greatWork` marker and family,
   * never a type name.
   */
  | { test: 'generalPresent' }
  /**
   * The town has finished this building.
   *
   * Entry XXVIII's addition, and the shape that makes "granaries supply +1
   * faith" an ordinary town `pays` line rather than a new effect kind: a
   * building's yield *is* a city yield in the towns that have the building.
   */
  | {
      test: 'hasBuilding';
      building: BuildingId;
      /**
       * **And it has stood at least this many turns** — The Long Study's library,
       * The Learned Realm's (batch D2d, the age stamp).
       *
       * A field rather than a member of its own, and for `queueDepth`'s stated
       * reason exactly: "this town has a Library" and "this town has a Library
       * that has stood twenty turns" are one question with a threshold on it, and
       * the figure is the card's. Absent is the reading every row written before
       * it had — any Library at all — so nothing moves.
       *
       * Read through `buildingAge` (`state.ts`), which is a subtraction against
       * `state.turn` off `City.buildingTurns`' absolute stamp: **nothing ticks**,
       * and the scope starts admitting on the turn the arithmetic passes. A town
       * holding the row with no stamp on it admits nothing, which is the silence
       * every absent fact in this vocabulary keeps — "cannot be shown to be old
       * enough" rather than "new".
       *
       * Inclusive, exactly as `populationAtLeast` is: a library raised on turn 10
       * is twenty turns old on turn 30 and admits there.
       */
      standingTurns?: number;
    }
  /**
   * A **rite is running** in this town — The Vigil, whose lamp is lit only while
   * somebody is keeping the watch.
   *
   * Asked of `cityRite` (`religion.ts`), which is the one reading of "what is
   * this town keeping" and is itself derived from `City.timed`'s absolute
   * stamps — so nothing ticks, nothing is stored, and the scope stops admitting
   * on the turn the rite's own expiry passes. A boolean rather than a named
   * rite: the belief is about the vigil and not about which prayer is being
   * said, and a row that wanted one rite would name it the day one is written.
   */
  | { test: 'keepingRite' }
  /**
   * The town holds a building that **supplies this yield at all** — Hero of
   * Alexandria's "a wonder that supplies science".
   *
   * `hasBuilding` asked of what a building *does* rather than of which row it
   * is: `CountKind`'s `buildingsSupplying` lifted to a scope. A building
   * supplies a voice when its category is that voice or its package pays it
   * in the town (`buildingSupplies`, batch R2b), so a designer who retunes a
   * library cannot leave a legacy paying for something that no longer teaches
   * anybody, and a wonder a card makes pay science admits the town.
   *
   * `wonder: true` narrows it to the rows the data calls wonders (`isWonder`),
   * which is the half Hero's ratified text asks for. Absent counts every
   * building, wonders included, because a wonder *is* a building.
   */
  | { test: 'hasBuildingYielding'; yields: CityYieldKey; wonder?: boolean }
  /**
   * The town's **own hex** is hills — Tycho Brahe's observatory ground.
   *
   * `onTerrain`'s sibling and deliberately *not* one of its values: hills are an
   * overlay on a terrain rather than a terrain (`terrainData.ts`'s `hills`
   * block), so a grassland hill is grassland *and* hills and a scope that tried
   * to say "hills" through `onTerrain` could never match anything. Asked of
   * `cityTile`, exactly as `onTerrain` is, and `TileCondition`'s own `hills` one
   * scale up.
   */
  | { test: 'onHills' }
  /**
   * A hex of this terrain stands **inside the town's own borders** —
   * Star-Gazers' mountain, which the ratified text spells "the mountain hex is
   * within the city boundaries".
   *
   * `onTerrain`'s sibling one ring wider, and the two are deliberately separate
   * questions rather than a radius argument on one: `onTerrain` is a fact about
   * *the ground the centre was planted on* and this is a fact about *what the
   * borders have taken in*, which moves with culture. Read over
   * `ownedTiles(state, city)` — the board's own answer to "whose hex is this" —
   * so a mountain a rival's culture swallowed stops paying the turn it changes
   * hands.
   *
   * It is **not** `mountainAdjacent`, which is the ring of six around the centre
   * and reaches ground nobody owns. A card may want either; the table now says
   * which.
   *
   * `atLeast` (Expansionist batch E9, The Mountain Schools: two mountains; the
   * triage's reading 15) is how many such hexes the borders must hold, worked
   * or not. Absent, one is enough.
   */
  | { test: 'terrainInBorders'; terrain: TerrainId; atLeast?: number }
  /** Orders and Doctrines with this scope skip both cities under The Two Capitals. */
  | { test: 'notCapital' }
  /**
   * The town's **own hex** is this terrain — Petra's desert city.
   *
   * A fact about the ground the centre stands on and nothing wider: a city with
   * one desert tile in its third ring is not a desert city, and a scope that
   * counted the ring would be a second, fuzzier answer to a question the board
   * already answers exactly. `TileCondition`'s `terrain` one scale up, asked of
   * `cityTile`.
   */
  | { test: 'onTerrain'; terrain: TerrainId }
  /**
   * The town's **own hex or one of the six touching it** is this terrain —
   * Petra, which wants a caravan city at the edge of the sand.
   *
   * The third ring in the family, and the three are deliberately three questions
   * rather than one with a radius on it: `onTerrain` asks what the *centre*
   * stands on, this asks what the centre stands **at the edge of**, and
   * `terrainInBorders` asks what the *borders* have taken in — a set that grows
   * with culture and shrinks when a rival's does. A radius argument would have
   * made the second and third one shape and then lied about it, because they are
   * not the same measurement: the ring of six is fixed ground that no border can
   * move, and a hex three rings out is inside the borders and not beside
   * anything. `mountainAdjacent` is this exact reach, written before the family
   * existed and kept because the mountain rows spell their radius; a row that
   * wants a terrain names it here.
   *
   * Ruled on 2026-09-08 for Petra (the user: *"To build petra, you only need to
   * be settled on or adjacent to desert"*, flags (uu)), which had been the
   * centre alone — a wonder about a desert trading city that only a town founded
   * *in* the sand could raise.
   */
  | { test: 'terrainBeside'; terrain: TerrainId }
  /**
   * The town's **own hex** carries a resource of this kind — The Prize Grounds'
   * city founded on a luxury.
   *
   * `onTerrain`'s sibling and a fact about the ground the centre was planted on,
   * asked of the same hex: a town with a silk seam in its third ring is not a
   * town *settled on* silk, and a scope that counted the ring would be a second,
   * fuzzier answer to a question `holdingCategory` already answers exactly. So
   * the two are the pair — this one is where the settler stopped, that one is
   * what the borders have taken in.
   *
   * `TileCondition`'s `resourceKind` one scale up, read off `Tile.resource` and
   * the resource's own row, so a designer who reclassifies a seam moves the
   * scope with it.
   */
  | { test: 'onResourceKind'; kind: ResourceKind }
  /**
   * A hex **touching the town's own** carries a great person's work — The
   * Master's Presence.
   *
   * `adjacentImprovement` asked of the *family* rather than of the row, exactly
   * as `TileCondition`'s `greatWork` is: it reads the marker the improvement
   * table already carries (`ImprovementDef.greatPerson`, presence is the marker)
   * rather than a list of five names, so a sixth work joins for free. The ring
   * of six and the hex itself, which is `adjacentImprovement`'s own reach and
   * for its reason — a town founded on the academy is not further from it than
   * its neighbour is.
   *
   * A boolean question, so it **cannot stack**: two academies beside one town
   * admit it once, which is what The Master's Presence's "never stacks" says.
   */
  | { test: 'adjacentGreatWork' }
  /**
   * This town is **building** a row of this category right now — The
   * Wonder-Feasts' feast, thrown while the scaffolding is up.
   *
   * `EmpireCondition`'s `queueHolds` at the other scale, and the two are
   * deliberately the same word for the same question: that one asks *is anybody
   * building one* and opens a clause wherever the clause lands, and this one
   * asks *is this town building one* and lands in the towns that are. Read off
   * `City.queue` through `queueCategory` — the one place a row is sorted into a
   * category — so a project, a wonder and a building are told apart here by
   * exactly the rule production tells them apart by.
   *
   * The **front row only**, because a city has one basket and it pays for
   * `queue[0]`: a wonder standing second is a plan rather than a building site,
   * and a feast thrown for it would be a feast thrown for every row a player
   * ever queued.
   */
  | {
      test: 'queueHolds';
      category: ProductionCategory;
      // Batch DS4 removed `empireBuilding`, the narrowing to one of the realm's
      // single great houses. Its one row, The Merchant Works, now pays a town
      // building a wonder and nothing else.
      /**
       * And the row at the front is this one building (Devotion batch DV3, the
       * shared The Rising Nave's Cathedral and Magnum Opus). The empire
       * condition of the same name carries the same field. Absent admits any
       * row of the category.
       */
      building?: BuildingId;
    }
  /**
   * The town has **at least this many things lined up to build** — The Vizier's
   * Hall's clause, which pays a town that plans ahead and nothing to a town
   * living hand to mouth (`docs/flags.md` (www)).
   *
   * `queueHolds`' sibling and deliberately a second arm rather than a field on
   * it: that one asks *what* is in the queue and this asks *how much*, and a
   * scope that took both would be a scope nobody could print in one clause. Read
   * off `City.queue.length` — the rows themselves, not what they are worth or
   * whether any of them can be paid for this turn, because "has this town a
   * works list" is a question about the list.
   *
   * `atLeast` is on the row rather than fixed here for `queueFloor`'s reason:
   * the figure is the building's, and a second row wanting a deeper list is a
   * JSON row.
   */
  | { test: 'queueDepth'; atLeast: number }
  /**
   * Every one of these holds. The composite, and the only one there is.
   *
   * There is deliberately no `any` and no `not`. A disjunction is two lines on
   * a card and reads better as two; a negation is how a scope system turns into
   * a query language. `all` earns its place because the ratified table asks for
   * one conjunction it cannot otherwise say — River Mother's shrines *in the
   * river towns* — and a card that wanted "freshwater and a shrine" would
   * otherwise have to be two cards that each pay half.
   */
  /**
   * The town **follows my religion** — more than half its citizens do
   * (`cityReligion`), and the religion is the one this card's holder founded.
   *
   * The follower pool's scope, and the only one in the union that is about the
   * *reader* as well as about the town: "my" is the empire the effect is being
   * evaluated for, which is why `cityScopeAdmits` takes an optional `viewerId`.
   * Absent viewer answers **false** rather than true — a scope nobody can be the
   * subject of admits nothing, which is the safe reading for a shape whose whole
   * point is that it reaches other people's cities.
   */
  | { test: 'follows' }
  /**
   * The town **does** (`keeps: true`) or **does not** (`keeps: false`) follow a
   * religion its **owner** is paid by (`heldReligions`, the holy city's).
   * Convert It or Tax It (shared Dominion and Devotion card, batch S).
   *
   * `follows` asks about the card's reader when one is named and about "any
   * faith at all" otherwise, and most readers name none, so it cannot say
   * "your religion" in a town's own yields or authority. This member always
   * asks the town's owner, which is the empire whose card is being read for
   * its own towns. One member with a flag rather than a `not`, because the
   * scope union has no negation. A town that keeps no faith, or an owner that
   * holds no religion, does not follow.
   */
  | { test: 'ownersFaith'; keeps: boolean }
  /**
   * The town is **connected**: it holds its owner's established trading post
   * (the user's ruling of 2026-12-26). It is the list the gold ledger pays by
   * (`connectedCities`, `routes.ts`), so the cards and the treasury agree. A
   * route by land or by sea opens the post. Roads do not decide it.
   *
   * **The capital always admits** (the user's ruling of 2026-12-19: "The capital
   * should count as a connected town"). So a card that pays connected towns pays
   * the capital, and a card that counts them counts it. `connectedCities` leaves
   * the capital out, because the capital pays no connection gold. The capital is
   * the true capital (`capitalCityOf`), never a second capital.
   */
  | { test: 'connected' }
  /**
   * **A town within `range` hexes of its owner's capital** (Empire Without
   * End, the Expansionist build of 2026-12-18), centre to centre on the
   * wrapped board. The capital itself is not admitted. The range is
   * lengthened by the owner's `townRangeReach` rows, as every ability that
   * counts or pays towns within a range is.
   */
  | { test: 'nearCapital'; range: number }
  /**
   * **A town holding at least this many public works** (The Water Tribunal,
   * the Expansionist build of 2026-12-18), counted as the cards count them
   * (`publicWorksInTown`: mill ponds and The Roman Plan included). Inclusive.
   */
  | { test: 'publicWorksAtLeast'; atLeast: number }
  /**
   * **A town that is not connected** (batch DT6, All Roads Lead to Rome): it
   * does not hold its owner's established trading post. The capital is not admitted. A charge written on this scope
   * must not reach a capital that costs nothing (reading 7 of
   * `docs/plans/doctrines-build-triage.md`). This is still not the plain
   * opposite of `connected`: it asks the trading posts only, so a town The
   * Pilgrim Roads counts as connected can be admitted here too. A seat with no
   * capital has no connected town, so every town it holds is admitted.
   */
  | { test: 'notConnected' }
  /**
   * The **last town this empire came by** — The Charter of the Marches, whose
   * whole point is that the frontier is wherever you last planted a flag.
   *
   * `capital`'s opposite number, and the second scope in the union that admits
   * exactly **one** town rather than a class of them: a card written on it moves
   * the moment a settler stops walking, which is the decision the row is about
   * — keep expanding and the charter keeps travelling, stop and it settles on
   * the last place you built.
   *
   * Read off `state.cities`, which is **founding order** and the same order
   * every other sweep in the simulation walks: the last entry this empire owns
   * is the newest town it holds. A town taken by force keeps the place in that
   * order it was founded at, so a conqueror who storms a young capital really
   * has come by a newer town than his own last colony — which is the honest
   * reading of "newest" and the only one the board can answer without a second
   * record. An empire holding nothing admits nothing.
   */
  | { test: 'newest' }
  /**
   * **Trade routes meet this town** — the Bank's coin, which is only worth
   * counting in a town the caravans actually come to, and the three Commerce
   * rows that ask how many rather than whether (batch C5).
   *
   * The one scope whose subject is a *caravan* rather than the town. It began
   * as a yes-or-no, for the reason `garrisoned` is one, and it is now a
   * threshold on a tally: The Home Market wants two routes arriving, The
   * Chartered Metropolis three setting out, The League of Cities one setting
   * out and its own mirror for the towns with none. One member with three
   * optional fields rather than four members, because the alternative is
   * spelling `crossing` and the direction again in each of them.
   *
   * Read off the pieces through `countRoutesAt` (`routes.ts`) — `Unit.trade`
   * **is** the route, there is no register, and the tally and the predicate
   * have to be one walk or they will eventually disagree. Only **active**
   * routes are counted (`routeIsLive`), which is the one test there is: a route
   * whose pair no longer describes the board sits inert on its cart until the
   * shuttle tidies it, and a town a dead route once ended at is not a town
   * caravans come to. Two of the cards
   * say "paying routes"; the user ruled that decorative (2026-09-19), so there
   * is nothing here for that word to select on.
   *
   * Whoever *sent* the caravan is not asked, exactly as `cityRouteYields` does
   * not ask: a foreign caravan in your market is a caravan in your market. Note
   * that the cards' word "your" costs nothing here — a route setting out from a
   * town belongs to that town's owner by construction, and a domestic route
   * arriving started in another of the same empire's towns.
   *
   * The name is the one this member had when it could only say yes, kept rather
   * than migrated because four data files outside batch C5's fence spell it.
   */
  | {
      test: 'routeEndsHere';
      /**
       * **Which side of a border the road had to cross** — The Entrepôt's, whose
       * whole subject is the foreign cart in your market.
       *
       * `CardPaysEffect.crossing`'s field one shape over and the same reading
       * (`routeIsInternational`, `routes.ts`), so a card asked about a *caravan*
       * and a card asked about the *town it comes to* cannot disagree about what
       * a foreign road is. Absent admits any live route ending here, which is
       * what every row written before it meant.
       */
      crossing?: 'domestic' | 'international';
      /**
       * **Which way the road runs, seen from this town** — routes arriving, or
       * routes setting out. Absent is `'arriving'`, which is what every row
       * written before batch C5 meant.
       *
       * A field rather than a second member because the two directions take the
       * same `crossing` and the same threshold, and a `routeLeavesHere` beside
       * this one would have had to repeat both. The two really are one question
       * asked from the two ends of the same road — `countRoutesAt` answers them
       * with the same walk and the same idea of what "still paying" means.
       */
      direction?: 'arriving' | 'departing';
      /**
       * **How many such routes the town needs.** Absent is one, which is what a
       * yes-or-no always meant.
       *
       * Inclusive, exactly as `populationAtLeast` and `buildingsOfCategory` are,
       * and on the row rather than fixed here for their reason: the figure is
       * the card's.
       */
      atLeast?: number;
      /**
       * **…or at most this many** — The League of Cities' second sentence, the
       * towns that send none.
       *
       * The negation, and it is a field here rather than a `notRouteEndsHere`
       * member (the form `notCapital` and `notKeepingRite` take) because a
       * negated route question still has to name a direction and a crossing, and
       * a second member would have carried a second copy of both. `atMost: 0` is
       * the sentence every card in the design actually writes; a row carrying
       * both fields means the band between them, which is a real sentence nobody
       * has written yet.
       */
      atMost?: number;
      /**
       * **What the town at the far end of those routes must be** — The Grain
       * Exchange's *"cities receiving one gain +1 happiness"*, where "one" is a
       * domestic route out of a town with a Granary (batch C8).
       *
       * The field the scope was missing. `crossing` and `direction` narrow a
       * route by facts about the *pair* and by which way it runs; this narrows it
       * by the town at the other end, which is the one thing about a route a
       * town could not previously be asked. Absent counts every route the other
       * three fields admit, which is what every row written before it meant.
       *
       * An ordinary `CityScope`, evaluated by the ordinary evaluator: "from a
       * town with a Granary" is `{ test: 'hasBuilding', building: 'granary' }`
       * and no vocabulary of its own. `countRoutesAt` (`routes.ts`) takes it as a
       * **predicate handed down** rather than as a scope, because that file is a
       * leaf and may not import the evaluator that answers one — the same shape
       * `combat.ts` hands a presser down to the windfall riders.
       *
       * **Do not write a route question inside it.** A `farEnd` that itself said
       * `routeEndsHere` would walk the board once per route per town; nothing
       * asks for that sentence and the evaluator refuses it rather than
       * recursing (see `cityScopeAdmits`' arm).
       */
      farEnd?: CityScope;
    }
  /**
   * **This empire's commercial post stands in the town, and is paying** — The
   * Merchant Commonwealth's provinces, and the Posts line in Commerce (batch
   * D2e).
   *
   * `routeEndsHere`'s neighbour and a different question: that one asks whether
   * carts are coming *now*, and this asks whether they came long enough to leave
   * a house behind. A post is established by twenty turns of unbroken trading
   * presence (`postTermTurns`) and is then permanent, so a card written on it is paying for a
   * relationship that was built rather than for traffic on the day.
   *
   * Asked through `cityPostPays` (`routes.ts`), so the design's two suspensions
   * come with it and no row has to spell them: a post pays nothing while its
   * holder and the town's owner are at war, or while the town is blockaded. The
   * card that wants the footprint whatever the weather is not a scope at all —
   * it is a strength line, and `CombatCondition`'s `inCityWithPost` is where it
   * asks.
   *
   * **Whose post** is the empire the card belongs to, which is the `viewerId`
   * every scope is already handed. That is the whole of the member: a town is
   * admitted for holding *your* house, whoever owns the town — so a row scoped
   * this way and paid `where: 'city'` reaches your own provinces, and the same
   * row carrying `payee: 'host'` reaches the foreign ones.
   */
  | { test: 'holdsPost' }
  /**
   * **The town belongs to an ally of the empire that reads the card** (The Paper
   * Road). Any of the five alliances counts, and a friendship without one does
   * not (`areAllies`, `pacts.ts`). A caller that names no viewer gets no.
   */
  | { test: 'allyTown' }
  /**
   * **The town carries this commission's mark, set by the empire that holds it
   * now** (Expansionist batch E5, The Heartland). A commission whose reward
   * marks the town that met its goal (`CommissionReward.markTown`) writes the
   * card and the owner onto `City.markedBy`; a town that changes hands is not
   * admitted while another empire holds it (the triage's reading 40). The
   * lasting effects of the reward are scoped this way.
   */
  | { test: 'markedBy'; card: OrderId }
  /**
   * The town has raised **at least this many buildings of one shelf** — The
   * Civic Stage's *"cities with at least two culture buildings"*, and most of
   * Magisterial's civic line with it.
   *
   * `hasBuilding` asked of *how many* rather than of *which*, and the two are
   * deliberately two members rather than a count on that one: a card that names
   * a Monument means the Monument, and a card that says "several culture
   * buildings" means the shelf and does not care which of them. Read through
   * `buildingsOfCategoryIn` — the same walk `CountKind`'s `buildingsOfCategory`
   * takes with `within: 'city'` — so a card that *counts* a town's culture
   * houses for gold and a card that *admits* the town for having them cannot
   * disagree about how many there are.
   *
   * The shelf is `BuildingDef.category`, the one word every row declares, so an
   * eighth festival court joins every card written on it without an edit here —
   * `CardPaysEffect.category`'s bargain one table over. `atLeast` is on the row
   * rather than fixed here for `queueDepth`'s reason: the figure is the card's,
   * and a row wanting three of them is a JSON row. Inclusive, exactly as
   * `populationAtLeast` is.
   */
  | { test: 'buildingsOfCategory'; category: BuildingCategory; atLeast: number }
  /**
   * **A citizen of this town is standing on one of these works** — The
   * Sculptors' Quarries' masons, who are paid for the quarry somebody is
   * actually cutting.
   *
   * `hasImprovement`'s companion and emphatically not a reading of it: that one
   * asks what lies *inside the borders*, and a quarry in the third ring that
   * nobody works is still the town's quarry by that reading — which is the
   * wrong sentence for a card about labour. This asks `City.workedTiles`, the
   * assignment itself, so the line moves the turn a governor moves a citizen
   * and a town that grows into its quarry starts collecting.
   *
   * A **list**, `anyImprovement`'s shape one scale up and for its reason: the
   * ratified text names one kind of ground ("mines and camps", Lay Offerings)
   * that the improvement table spells as two rows. Asked through
   * `tileConditionHolds` — so `improvementCountsAs` applies here exactly as it
   * does on a hex line, and a variant row joins by carrying `countsAs`.
   *
   * `atLeast` counts them, and it is a field rather than a second member for
   * `buildingsOfCategory`'s reason: "working a quarry" and "working at least
   * two of them" are one question with a threshold on it. Absent is one, which
   * is what every "working a …" row means.
   *
   * `standingTurns` (Scientific batch S5, The Long Inheritance; the triage's
   * reading 34) admits only a work that has stood that many turns. It is
   * `workingGreatWork`'s field of the same name, passed down to the tile test
   * `standingSince` in the same way.
   */
  | {
      test: 'workingImprovement';
      improvements: ImprovementId[];
      atLeast?: number;
      standingTurns?: number;
    }
  /**
   * **A citizen of this town is standing on a great person's work** — The
   * Master's Presence, The Laureate, and Scientific's whole distributed-works
   * line.
   *
   * `workingImprovement` asked of the *family* rather than of the rows, exactly
   * as `TileCondition`'s `greatWork` is and through that very condition: it
   * reads the marker the improvement table already carries
   * (`ImprovementDef.greatPerson`, presence is the marker), so the sixth work
   * added the day a great admiral lands joins every card written on this for
   * free.
   *
   * `adjacentGreatWork` is the other question about the same stones and stays
   * its own member: that one asks whether an academy *stands next door to the
   * centre* — a fact about where the settler stopped — and this asks whether
   * anybody is working it, which is a decision the player makes every turn.
   */
  | {
      test: 'workingGreatWork';
      atLeast?: number;
      /**
       * **And the work has stood at least this many turns** — The Long
       * Inheritance's *"cities working a great-person improvement at least twenty
       * turns old"* (batch D2d).
       *
       * `hasBuilding.standingTurns`' field on a hex instead of on a shelf, and it
       * is passed straight down to `TileCondition`'s `standingSince`, which is
       * where a work's age is actually read: a worked hex is counted here only if
       * that condition holds of it, so "working an academy" and "working an
       * academy that has stood a while" are one walk with one extra clause. A
       * town counted with `atLeast` counts only the works old enough.
       */
      standingTurns?: number;
    }
  /**
   * **A marvel stands in this town** — The Grand Tour's, The Civic Pantheon's,
   * and every Magisterial row whose subject is the town a wonder was built in.
   *
   * `hasBuilding` asked of the class rather than of the row (`isWonder`, the
   * data's own declaration), and it is the predicate `CountKind`'s `wonders`
   * with `within: 'city'` could never be: a count says *how many* and pays per
   * marvel, and "cities containing a wonder" admits the town once however many
   * it holds. Both read the same declaration, so the shelf a card counts and
   * the town a card admits cannot disagree.
   *
   * Pay follows the stones, like every other wonder reading: a captured town
   * carries its marvel to its captor, and the scope moves with it the turn the
   * town changes hands.
   */
  /**
   * `age` asks for a wonder of that age, which is the age of the technology
   * that opens it (The Registan). A great person's work that counts as a wonder
   * (`worksAreWonders`) has no age, so it never meets a row with `age`.
   */
  | { test: 'hasWonder'; age?: TechAge }
  /**
   * **No rite is running in this town.** The Rites Commonwealth used it for
   * its penalty until batch R1 removed the penalty (the user, 2026-10-25:
   * "remove malice"). No row names it today. It is kept because the Devotion
   * themes pass lists it among the scopes its cards may use.
   *
   * `keepingRite`'s mirror, through the same `cityRite` reading so the two
   * halves of one card cannot both be true of one town. A named member, for
   * the reason the `CityScope` docblock gives.
   */
  | { test: 'notKeepingRite' }
  /**
   * **One of the realm's single great houses stands in this town** — The Royal
   * Society's, The Learned Chancery's, and the whole of Scientific's
   * Institutions line.
   *
   * An **empire building** is the user's name for the class (2026-09-17): a row
   * an empire may raise exactly once, wherever it chooses to raise it — the
   * Forum, the Caravanserai, the High Temple. The marker has always been on the
   * rows (`BuildingDef.oncePerEmpire`) and the evaluator has always divided its
   * two walks on it (`oneOfAKind`, which is that marker **or** a wonder); what
   * was missing was any way for a card to name the class.
   *
   * A member of its own rather than `hasBuildingYielding`'s `wonder` flag one
   * table over, and the difference is the whole point: a wonder is one per
   * *world* and an empire building is one per *realm*, so "the town that holds
   * my Forum" is a sentence about a choice this empire made and "the town that
   * holds the Pyramids" is a sentence about a race it won. `hasWonder` is the
   * other class and stays its own member; a card wanting either says `any`.
   *
   * Read off the marker alone and **never** off the wonder flag, which is why it
   * is not `oneOfAKind`: the Opus is an empire building by the data's own
   * declaration and a wonder is not, and a card that said "an empire building"
   * and quietly meant "or any marvel" would be paying for a class the player
   * did not choose. A town holding two counts once — it is a predicate, and
   * `CountKind`'s `empireBuildings` is what pays per house.
   */
  // There was a `standingTurns` field on this test (the oldest empire building
  // had stood that many turns). Enduring Institutions was its only row, and
  // batch DS6 removed its age condition, so the field went with it.
  | { test: 'hasEmpireBuilding' }
  | { test: 'all'; of: CityScope[] }
  /**
   * **Any one of these** holds — the Stable's pasture *or* camp.
   *
   * The `all` composite's mirror, and it exists for one reason the union's own
   * docblock had not met: a **site** (`BuildingDef.requiresSite`) is a single
   * scope, so a row whose ground may be either of two things has nowhere to put
   * the second line. "A disjunction is two lines on a card and reads better as
   * two" is still true of a card's *clauses* — and a site is not a clause, it is
   * one question asked once in `buildError`.
   *
   * It stays as narrow as that argument: `all` and `any`, and still no `not`,
   * because a scope system that can say anything is a query language nobody can
   * print — the argument D2a re-ran and kept, written out in the `CityScope`
   * docblock.
   * An empty list admits nothing, which is the honest reading of "any of
   * none" and the same answer `all` of none would give inverted.
   */
  | { test: 'any'; of: CityScope[] }
  /**
   * **This town has the Magnum Opus at the front of its queue** (the Dominion
   * deck's Tier IV: The Praetorian Guard). Found by the row's own marker
   * (`BuildingDef.endsTheGame`), never by name, through `isRaisingOpus` in the
   * evaluator. Front of the queue only, because that is the row the town's
   * hammers are paying for. Other decks that need "the city building the
   * Magnum Opus" should use this scope.
   */
  | { test: 'raisingOpus' }
  | { test: 'projectionCity' }
  /**
   * The **front of the town's queue** is a row of this category, and, for a
   * unit, one the filter admits (Dominion batch D7): The Laws of Lord Shang's
   * "while a town builds a military unit", and The Legions' Labour's town
   * building a wonder. Front of the queue only, `raisingOpus`' reading.
   */
  | { test: 'producing'; category: ProductionCategory; class?: UnitFilter }
  /**
   * The town's owner has **told it to stop growing**: the Avoid growth tick on
   * the town's focus pane (`City.avoidGrowth`). Expansionist batch E6, The
   * Breadbasket. A town that stops growing for any other reason (unrest, the
   * meters, a full basket) is not admitted.
   */
  | { test: 'avoidsGrowth' }
  /**
   * The town's citizens work at least `atLeast` hexes (default one) that meet a
   * hex condition — The Local Census's "four improved or tended tiles" and The
   * Garden of the World's "six tended tiles". `workingImprovement` with any
   * hex condition in place of a list of improvement rows; counted through the
   * same walk of the worked hexes.
   */
  | { test: 'workingTiles'; on: TileCondition; atLeast?: number }
  /**
   * **The town's owner is at war** with another empire — The Neutral Flag
   * (Commerce, Tier IV), whose trade routes pay more to an empire that is
   * fighting somebody else.
   *
   * Read off `state.wars`, the register itself, exactly as `EmpireCondition`'s
   * `atWar` is: the wild is never in the register, so a town whose owner is
   * only fighting barbarians does not admit it. Asked of the **town's owner**,
   * as `capital` and `captured` are. A war with the card's holder cancels the
   * trade routes between them, so on a trade route's destination this admits
   * only a war with a third empire.
   */
  | { test: 'ownerAtWar' }
  /**
   * The town that holds the **holy site of a religion this empire is paid by**
   * (`heldReligions`) — the Devotion deck's holy-city cards. The same reading
   * `religionFounder` takes, so a conquered holy city moves the clause with it.
   */
  | { test: 'holyCity' };

/**
 * A fact about the empire that gates a whole clause. `conditionRule`'s subject.
 *
 * Deliberately tiny, and it stays tiny: a condition is a *gate*, not a second
 * scope system. Anything about one city is a `CityScope`.
 */
export type EmpireCondition =
  | { test: 'cityCountAtMost'; value: number }
  | { test: 'cityCountAtLeast'; value: number }
  | { test: 'authorityNegative' }
  /**
   * The empire has **spare** authority — its writ covers its cities with room
   * left over. Bread and Circuses' gate.
   *
   * `authorityNegative`'s mirror and a named member for `notFreshwater`'s
   * reason exactly: there is no `not` composite and there will not be one, so a
   * negation the ratified table actually asks for earns its own arm. Both read
   * the same total (`authorityOf`) under the same recursion cut, so an empire
   * sitting at exactly zero satisfies neither — balance is balance.
   */
  | { test: 'authorityPositive' }
  | { test: 'happinessNegative' }
  | { test: 'happinessNonnegative' }
  // There was a `queueHolds` gate here (a town of this empire has a row of one
  // category in its queue). The Tithe of Nations was its last row, and batch
  // DS5 removed its Magnum Opus condition, so the gate went with it. A town's
  // own queue is still `CityScope`'s `queueHolds`.
  /**
   * **There is a war on** — The Arsenal Law's forges, which only run while
   * somebody is being shot at.
   *
   * Read off `state.wars`, the register itself (`wars.ts`), and that is the
   * whole of why it is honest: the wild is **never** in the register — a
   * barbarian has nothing to sign — so `atWar(state, x, y)` answering *true*
   * against raiders forever cannot leak in here, and a realm that has never
   * declared on anybody reads false however many camps it has burnt. A row per
   * unordered pair, so the question is "does any row name me".
   *
   * A gate and not a scope, which is the distinction this union keeps: war is a
   * fact about the *empire*, and the clause it opens lands wherever the clause
   * says it lands.
   *
   * An independent town has a seat, so a war with one is in the register and
   * opens the clause. A row with `withEmpire` counts only a war with another
   * empire (Tlaxcala).
   */
  | { test: 'atWar'; withEmpire?: true }
  /**
   * **Nobody is shooting at you** — The Long Peace's unpaid garrisons, Reserve
   * Officers' quiet half, and The Pageants of Peace.
   *
   * `atWar`'s mirror and a **named member** rather than a `not` composite: this
   * union has none and is not getting one, for the reason the `CityScope`
   * docblock gives — the moment a gate can be any boolean tree it is
   * a gate nobody can print, and "while you are at peace" is a sentence a
   * player acts on where "while not (at war or …)" is not.
   *
   * Read off the same register (`state.wars`) and therefore with the same
   * honesty: the wild signs nothing and is never in it, so a realm that has
   * burnt a hundred camps and declared on nobody is at peace here — which is
   * what a card about peace means. The two arms are exact complements, so a
   * card carrying both halves covers every turn of the game and never both at
   * once.
   */
  | { test: 'atPeace' }
  /**
   * **A rite is burning somewhere in this realm** — The Rite of the Sky, whose
   * riders are bolder while the fires are lit.
   *
   * A gate and not a scope, which is the distinction this union keeps:
   * `CityScope`'s `keepingRite` asks whether *this town* is keeping one and
   * lands the clause in the towns that are, and this asks whether *anybody* is
   * and opens a clause that has nothing to do with a town at all — a strength
   * line on an army in the field, which no city scope could ever reach.
   *
   * Read through `cityRite` over this empire's towns, the one reading of "what
   * is this place keeping", so the gate closes on the turn the last rite's own
   * absolute expiry passes and nothing ticks (`TimedEffect`'s rule). The
   * condition is evaluated ignoring condition-gated effects (`conditionDepth`,
   * the one stated cut), which costs nothing here: a rite is stamped on a city
   * and no card can grant one by being read.
   */
  | { test: 'keepingRite' }
  /**
   * At war with an empire that has a town raising the Magnum Opus — The Grand
   * Coalition. Read through the same `isRaisingOpus` as `CityScope`'s
   * `raisingOpus`.
   */
  | { test: 'atWarWithOpusBuilder' }
  // There was a `noReligionFounded` gate here (this empire has not founded a
  // religion yet). The Calling was its only row, and batch DS5 changed it to a
  // flat +3 faith in the capital, so the gate went with it.
  /**
   * **Another empire this one has met holds more towns** (Dominion batch D7,
   * The Defiant Kingdom). Only empires in `Player.metSeats` are compared, so the
   * card reveals nothing about an empire not yet met (the triage's reading 11).
   */
  | { test: 'rivalHoldsMoreTowns' }
  /**
   * **No empire this one has met knows more technologies** (batch DT6, The
   * Directorate of Arms). A tie holds, and it holds while the seat has met nobody,
   * because the card says "no empire you have met". Reads `metRivals` and
   * `knowsMoreTechs` (`rivals.ts`), so an eliminated empire does not count.
   */
  | { test: 'noMetEmpireAhead' }
  /**
   * **This empire knows a technology that no other empire knows** (batch R3,
   * The Kept Secret; `docs/plans/scientific-review-2026-10-28.md`).
   *
   * Every other real player counts (`realPlayers`), met or not, because the
   * user's words are "no other empire has researched". So the condition can
   * hold while the seat has met nobody, which is where `techLead` and The
   * Secret Arts differ. An eliminated empire still counts: it did research
   * what it knew. The barbarian seat knows nothing and never counts.
   *
   * Charter technologies do not count, as `columnReached` leaves them out: no
   * rival can research one, so counting it would make the condition a gift of
   * the draft. Read through `knowsUniqueTech` (`statecraft/evaluator.ts`),
   * which the bots ask too.
   */
  | { test: 'knowsUniqueTech' }
  /**
   * **This empire completed a technology this turn** (The War Academies).
   * Reads `Player.technologyTurn`, the turn in which the newest technology
   * counts as completed. A technology that the end of the turn completes counts
   * for the turn that follows, because the player can act only then.
   */
  | { test: 'technologyThisTurn' };

/**
 * When a strength line applies. The whole of `combatCardLine`'s generality.
 *
 * Read once, in `statecraft.ts`'s `combatCardLines`, against the same
 * `(attacker, target, tile)` triple `planCombat` already has — so a condition is
 * a question about the fight rather than about the card.
 */
export type CombatCondition =
  /** Unconditional. What a `scaled` line uses when the scaling *is* the rule. */
  | { test: 'always' }
  /** The other side is the wild. `combat.ts`'s own +2 precedent, generalised. */
  | { test: 'vsBarbarians' }
  /** The contested tile is inside this player's borders. */
  | { test: 'unitOnOwnGround' }
  | { test: 'ownTerritory' }
  /** The contested tile is not. Border Wardens' mirror. */
  | { test: 'foreignTerritory' }
  /** The contested tile is hills. */
  | { test: 'onHills' }
  /** The target is a city. */
  | { test: 'vsCity' }
  /** The target is below half its maximum hit points. */
  | { test: 'targetBelowHalf' }
  /**
   * **The target is a unit below its full health** (batch DT1, The Steppe
   * Confederacy). A town is not a wounded unit, so this is false against walls,
   * whatever they have lost. It reads the defender, so a row that means "the
   * unit I attack" says `side: 'attack'`.
   */
  | { test: 'targetWounded' }
  /**
   * The contested tile belongs to this player's **capital** — the Walls of
   * Uruk's line, and `ownTerritory` narrowed to one town's borders.
   *
   * Asked of the same hex `ownTerritory` is asked of (the contested one), for
   * that arm's reason exactly: a strength line is a fact about *the fight*, and
   * the fight happens on one hex whichever side is being asked about.
   */
  | { test: 'capitalTerritory' }
  /**
   * A city of this player's stands on the contested tile — a garrison, said as
   * a condition rather than as a count.
   *
   * The Terracotta Army's, and it pairs with `side: 'defend'` on every row that
   * will ever want it: the contested hex is the defender's own, so "garrisoned"
   * and "standing on the hex being stormed" are the same sentence.
   */
  | { test: 'inCity' }
  /**
   * A city of this player's stands on the contested tile **and was taken by
   * force** — El Cid in Valencia.
   *
   * `inCity` narrowed exactly as `capitalTerritory` narrows `ownTerritory`, and
   * it reads `City.captured`, which is the same field `CityScope`'s `captured`
   * reads. One fact about a town, asked at two scales.
   */
  | { test: 'capturedCity' }
  | { test: 'capturedTerritory' }
  /**
   * The contested tile belongs to **a town of this player's that holds this
   * building** (the Bastion, the deck rework of 2026-12-24). `ownTerritory`
   * narrowed to the borders of the towns with the building, asked of the same
   * hex.
   */
  | { test: 'bordersOfTownWith'; building: BuildingId }
  /**
   * A city holding **this player's commercial post** stands on the contested
   * tile — Entrenched Interests, and the one card that reads a post without
   * reading its income (batch D2e).
   *
   * `inCity` with the owner test swapped for a post test, which is exactly what
   * the card says: *"in cities holding your trading post, including foreign
   * cities"*. So it admits your own towns where your house stands and a rival's
   * town where it stands too, and the soldier standing in the street is paid
   * either way.
   *
   * Read through `cityHoldsPost` (`routes.ts`) and deliberately **not** through
   * `cityPostPays`: the card's second sentence is *"going to war does not remove
   * these posts"*, and a strength line that went out the moment war started
   * would be the one line in the game that only works in peacetime. The
   * suspension is about income; this is about the factors who live there.
   */
  | { test: 'inCityWithPost' }
  /** The contested tile carries this feature. Nzinga's forest and jungle. */
  | { test: 'onFeature'; feature: string }
  /**
   * The contested tile has fresh water — a river edge or a lake beside it.
   *
   * `CityScope`'s and `TileCondition`'s `freshwater` at the third scale, asked
   * of the hex the fight is on. Han Xin's backs-to-the-river half.
   */
  | { test: 'freshwater' }
  /**
   * The contested tile touches open water — `isCoastal`, the same predicate a
   * coastal *city* is decided by (Entry I.b: one evaluator).
   *
   * Han Xin's other half. A disjunction is two lines, so "beside a river or
   * coast" is this member and the one above it on one card, and a hex that is
   * both pays twice — the vocabulary's own reading, stated in
   * `greatPeopleData.ts` and not bent here.
   */
  | { test: 'coastal' }
  /**
   * This piece is dug in (`Unit.fortified`) — Jan Žižka's wagon fort.
   *
   * A fact about the *piece* rather than about its type, which is precisely why
   * it is a condition and not a `UnitFilter` field: see that interface's
   * docblock, which names "is this unit wounded" as the same mistake. The
   * condition asks about the side the line pays, exactly as `class` does.
   */
  | { test: 'fortified' }
  /**
   * **This piece holds at least this rank** — The Tagmata's "Veteran and Elite
   * units" (Dominion batch D2). A fact about the piece, read off its experience
   * (`holdsRank`, `ranks.ts`), and a condition rather than a `UnitFilter` field
   * for `fortified`'s reason. An Elite holds Veteran too.
   */
  | { test: 'hasRank'; rank: RankId }
  /**
   * The contested hex is within `hexes` of one of this player's **cities** —
   * Deborah under the palm, judging Israel within sight of her own people.
   *
   * `ownTerritory` said as a *distance* rather than as a border, and the two are
   * genuinely different questions: a border moves with culture and a march moves
   * with the army, so "near my towns" reaches ground nobody has claimed and
   * stops short of a colony's third ring. Measured by `wrappedDistance` off the
   * contested tile, exactly as every other radius in the game is.
   */
  | {
      test: 'withinOfCity';
      hexes: number;
      /**
       * Only towns this scope admits count — The Praetorian Guard's "within two
       * hexes of the city raising your Magnum Opus". Absent counts every town
       * of yours, which is what the rows written before it meant.
       */
      scope?: CityScope;
    }
  /**
   * The piece on the **other** side is stronger than this one — Spartacus, and
   * the vocabulary's first comparison rather than a lookup.
   *
   * Base strength against base strength (`UnitDef.combatStrength`), not the folded
   * ledger: a line that read the fold would be a line inside its own sum, and
   * "attacking a stronger unit" is a fact about what the two pieces *are*. A
   * city has no strength of that kind and never satisfies it, for `vsClass`'
   * reason — nothing charges out of a town.
   */
  | { test: 'strongerTarget' }
  /**
   * The other side's empire holds **more cities than yours** — Spartacus, who
   * fought Rome and not a legionary.
   *
   * `strongerTarget`'s sibling one scale out, and the pair is the whole of what a
   * comparison in this union may ask: that one compares the two *pieces*, this
   * compares the two *realms*. Counted through `citiesOf`, the one town walk
   * every evaluator takes, so a town captured mid-war moves the line the turn it
   * changes hands — which is exactly the sentence the card makes ("the wider
   * empire"), rather than a snapshot of who was bigger when the war opened.
   *
   * The **wild** holds no cities and therefore never satisfies it, which needs no
   * clause: a realm of zero towns is not wider than a realm of one, and an empire
   * that has lost its last city is not one either. A city as the target has an
   * owner like any other piece, so storming a big neighbour's town counts.
   */
  | { test: 'vsWiderEmpire' }
  /**
   * A piece of this empire's matching `class` is **standing next to** the one
   * this line is being asked for — The Siege Train's engines, which are worth
   * something to the spearmen walking beside them.
   *
   * `CombatScaleCount`'s `adjacentFriendlies` asked as a *question* rather than
   * as a count, and narrowed by the ordinary `UnitFilter`: "is there an engine
   * here" and "how many friends are here" are two different sentences, and a
   * card that wanted the count would say `scaled`. Boolean, so three engines
   * beside one column pay once — which is what "standing beside a siege engine"
   * says.
   *
   * The ring of six off the piece's own hex, exactly as `adjacentFriendlies`
   * counts it, and combatants only for that count's reason: a worker parked next
   * door is not a formation.
   */
  | { test: 'beside'; class: UnitFilter }
  /**
   * **Every one of these** holds — The Siege Train's "against a city *and*
   * beside an engine".
   *
   * `CityScope`'s and `TileCondition`'s composite at the third scale, and here
   * for their stated reason exactly: `all` is the only composite there is and
   * there will not be an `or`, because a card whose condition could be any
   * boolean tree is a card nobody can print. A disjunction is two rows.
   */
  | { test: 'all'; of: CombatCondition[] }
  /**
   * The contested hex belongs to a city that **keeps this empire's faith** —
   * The Crusade, whose soldiers fight harder among their own congregation.
   *
   * `ownTerritory` asked of the *banner* rather than of the border, and the two
   * are genuinely different questions: a border says who collects the taxes and
   * this says who the people pray with. Read the way every other faith question
   * in this file is read — the hex's owning city, its derived `cityReligion`,
   * against the religions this empire is paid by (`heldReligions`, the holy
   * city's, so a conquered shrine moves the sentence with it) — so nothing here
   * can disagree with what the town flies.
   *
   * `foreign: true` narrows it to a town **somebody else owns**, which is the
   * half The Crusade's ratified text asks for ("inside foreign cities that
   * follow your religion"). Absent counts your own towns too, because a card
   * that meant the whole congregation should be able to say so.
   */
  | { test: 'followingTerritory'; foreign?: boolean }
  /**
   * The contested hex belongs to a city that does **not** follow this empire's
   * religion. The Crusader Orders (shared Dominion and Devotion card, batch S).
   *
   * The mirror of `followingTerritory`, as its own member because this union has
   * no negation. Any town's ground counts, your own included, and a town that
   * keeps no faith at all counts too. Ground nobody owns is not territory and
   * never counts. An empire that holds no religion finds every town's ground
   * unbelieving, which is what the sentence says.
   */
  | { test: 'notFollowingTerritory' }
  /**
   * The other side belongs to an empire with a town raising the Magnum Opus —
   * The Grand Coalition's strength against the empire racing to finish.
   * Asked of `CombatSituation.vsOwnerId`, so it holds against that empire's
   * units and its cities alike.
   */
  | { test: 'vsOpusBuilder' }
  /**
   * **A great general of this empire stands next to the unit** (Dominion batch
   * D5): The Landsturm's doubled strength. "Next to" is the six hexes around
   * the general (the triage's reading 37), the ring `beside` reads, and not
   * the general's two-hex aura. A `UnitFilter` cannot name a family, which is
   * why this is a test of its own.
   */
  | { test: 'besideGreatGeneral' }
  /**
   * **The other side's empire knows more technologies than this one**
   * (Dominion batch D15, The Upstarts). The mirror of `vsFewerTechs`, asked of
   * `CombatSituation.vsOwnerId` through `knowsMoreTechs` (`rivals.ts`), so it
   * holds against that empire's units and its cities alike, in attack and in
   * defence. Charter technologies count on both sides. The barbarian seat is
   * not an empire and never satisfies it (the Dominion triage's reading 25).
   */
  | { test: 'vsMoreTechs' }
  /**
   * **The other side's empire knows fewer technologies than this one**
   * (Scientific batch S3, The Edge of the Sword). Asked of
   * `CombatSituation.vsOwnerId` through `knowsFewerTechs` (`rivals.ts`), so it
   * holds against that empire's units and its cities alike. Charter
   * technologies count on both sides (the triage's reading 17). The barbarian
   * seat is not an empire and never satisfies it (reading 7).
   */
  | { test: 'vsFewerTechs' }
  /**
   * **This side's piece stands within `hexes` of one of this empire's works of
   * the named row** (Scientific batch S9, The Strategikon; since batch DS6,
   * "within two hexes of an Academy"; the triage's readings 11 and 44).
   *
   * It reads the hex the piece stands on: the contested hex for a defender,
   * and its own hex for an attacker. Only this empire's own works count
   * (reading 11). A work counts on a hex inside this empire's borders, through
   * `workIsRow`, so a great person's work that The Studium Generale lets stand
   * in for an Academy counts too. The line stacks with the general's aura
   * (reading 44): the aura is its own line in `planCombat`.
   *
   * Until batch DS6 the row also named great-person families, and a great
   * general or great scholar standing near counted too. The Strategikon was
   * the only row, and its new text names the Academy alone, so that field went.
   */
  | { test: 'nearLearning'; hexes: number; improvement: ImprovementId }
  /**
   * **This side's piece stands on a hex carrying a great-person work**
   * (Magisterial batch MG9, The Custodians; the triage's reading 30).
   *
   * It reads the hex the piece stands on: the contested hex for a defender,
   * and its own hex for an attacker. Any of the
   * six works counts (`isGreatPersonWork`, the `greatWork` tile test's
   * reading), whoever owns the hex and whoever laid the work.
   */
  | { test: 'standingOnWork' }
  /**
   * **No empire this one has met knows the technology that unlocks this side's
   * unit** (The Directorate of Arms). Read through `unitAheadOfMet`
   * (`rivals.ts`). It is false while the empire has met nobody, and for a unit
   * that no technology unlocks.
   */
  | { test: 'aheadOfEveryMetEmpire' };

/** What a strength line counts, when it counts something. */
export type CombatScaleCount =
  | 'authoritySurplus'
  | 'greatPersonFamilies'
  | 'faithIncome'
  | 'followingCities'
  | 'goldIncome'
  | 'tileYield'
  | 'greatPeopleGained'
  | 'cities'
  | 'adjacentFriendlies'
  /**
   * Great people of one **family** this empire has earned — The Empire's line
   * ("+1 combat strength for every great general earned this game").
   *
   * `CardPaysEffect.class`' sibling one table over, and the same bargain:
   * a count that needs an argument names it on the scale (`family`) rather than
   * in the union, so "per great general" and "per great engineer" are one arm.
   * *Earned*, not *held*: the sweep is `Player.legacies` — the people already
   * spent — plus this empire's pieces still standing, which between them are
   * every name it has ever been handed. A general who plants his citadel keeps
   * paying, which is what "earned this game" says.
   */
  | 'greatPeopleOfFamily'
  /**
   * Seated Orders of the type named in `CombatScale.slot` — The War Council,
   * the deck-reader family's military member.
   *
   * `CountKind`'s member of the same name, asked of a *fight* rather than of a
   * ledger: the two unions share nothing but the word "count" (see
   * `combatScaleCount`), so a reader that pays strength and a reader that pays
   * yields each name the question in their own table. The reading is identical
   * and deliberately so (`countedTypeOf`: the card's own type, or its chair's
   * for an unsorted card), so the council a player can see on the Statecraft
   * screen is the council that shows up in the combat preview.
   */
  | 'slottedOrdersOfSlot'
  /**
   * **Great people's works standing in the capital's own lands** — Al-Ma'mun's
   * Camel Archer, whose arrows grow keener for every academy, manufactory and
   * citadel the House of Wisdom has planted around Baghdad.
   *
   * `greatPeopleOfFamily`'s sibling one step down the chain and deliberately a
   * different question: that one counts the *names* an empire has ever been
   * handed, and this counts the *stones* they left behind — a work pillaged, or
   * lost with the town that owned the hex, stops paying. Read off
   * `ImprovementDef.greatPerson` (presence is the marker), which is what
   * `TileCondition`'s `greatWork` reads one scale down, so the sixth work added
   * the day a great admiral lands joins this count with nothing touched.
   *
   * **The capital and no other town** (`docs/leaders.md`: "for every great
   * person improvement in your capital"), walked through `capitalCityOf` ×
   * `ownedTiles` — the one seat reading and the one town walk. That narrowness
   * is the design rather than an economy: it is what caps the line without a
   * `max` on the scale, it is what makes the choice of *where* to plant a work
   * a decision, and a work out in a colony or out in the wild belongs to no
   * count at all. A realm with no capital counts nothing, which is the honest
   * answer for an empire that has just lost its seat rather than a silence.
   */
  | 'capitalGreatWorks'
  /**
   * **Distinct luxuries this empire controls** — Numidian Cavalry (Commerce),
   * which fights harder for every kind of luxury its empire holds. The same
   * reading as `CountKind`'s `uniqueLuxuries` (`controlledResources`), asked of
   * a fight.
   */
  | 'uniqueLuxuries'
  /**
   * **Gold in the treasury** — War Bonds (shared Commerce and Dominion card,
   * batch S): strength paid for by the reserve. The same reading as
   * `CountKind`'s `bankedGold`, asked of a fight.
   */
  | 'bankedGold'
  /**
   * **The attacks this empire's units have already made this turn on the
   * piece or town now being attacked** (Dominion batch D8, Weight of Numbers).
   * Read off `Player.strikesThisTurn`, which `applyCombat` writes as each
   * attack is made, after its plan, so an attack does not count itself. Asked only of
   * the attacker's side; the defender's side counts nothing.
   */
  | 'attacksOnTarget'
  // There was a `townCitizensHere` count here (the citizens of the town the
  // piece stands in). The Hoplite trait was its only row, and batch DS6 made
  // that trait a plain +2 strength, so the count went with it.
  /**
   * **Charter technologies this empire knows** (Scientific batch S1, the
   * Grenadier trait; the triage's reading 27). The same reading as
   * `CountKind`'s `charterTechsKnown`, asked of a fight. Charters drafted and
   * not yet researched do not count.
   */
  | 'charterTechsKnown'
  /** All charter Orders held, whether their technologies are researched or not. */
  | 'chartersDrafted'
  /**
   * **The lead** (Scientific batch S3, The Proving Ground): technologies this
   * empire knows that no empire it has met knows. The same reading as
   * `CountKind`'s `techLead` (`techLead` in `rivals.ts`), asked of a fight.
   */
  | 'techLead'
  /**
   * **World wonders this empire holds** (batch DT6, The Carroccio). The same
   * reading as `CountKind`'s `wonders`, asked of a fight, so a wonder lost with
   * its town stops paying at once.
   */
  | 'wonders'
  /**
   * **The gods and beliefs this empire holds** (batch DT6, The Paean). The same
   * reading as `CountKind`'s `beliefsHeld`, asked of a fight.
   */
  | 'beliefsHeld';

/** A strength line that scales with a count, capped where the design caps it. */
export interface CombatScale {
  count: CombatScaleCount;
  /** How many of the thing buys one helping. */
  per: number;
  /** The most it may ever be worth, in strength points. */
  max?: number;
  /** Which family `greatPeopleOfFamily` counts. Ignored by the other counts. */
  family?: Family;
  /**
   * Which type `slottedOrdersOfSlot` counts. Ignored by the other counts.
   *
   * `family`'s sibling one count over, and on the scale for that field's reason:
   * a count that needs an argument names it here rather than in the union, so
   * the union stays a list of questions.
   */
  slot?: ChairType;
  /**
   * **Only units holding this rank or a higher one** count (Dominion batch D8,
   * Centurions' "each Elite unit gives +3 strength to your units beside it").
   * Read by `adjacentFriendlies`. Ignored by the other counts.
   */
  rank?: RankId;
}

/**
 * Which units an effect reaches. Absent means every one.
 *
 * Two shapes read it now — `unitStat` since Entry XV, and `combatLine`'s
 * `class` since the wonders pass — and one predicate answers for both
 * (`unitMatches` in `statecraft.ts`). Every field is a fact about the *type*, so
 * nothing here can ask about the piece: a filter that could ask "is this unit
 * wounded" would be a `CombatCondition` wearing a filter's clothes.
 */
export interface UnitFilter {
  modelClass?: ModelClass;
  /**
   * **Any one of these silhouettes** — the Barracks' foot soldiers, which the
   * roster draws in two model classes (`melee` and `ranged`) and the user's tree
   * pass calls one thing: *"the spear, warrior and archer lines"*.
   *
   * `TileCondition`'s `anyFeature`/`anyImprovement` one table over, and here for
   * their reason exactly: the sentence names **one** kind of soldier the roster
   * happens to draw two ways, and there is no `or` composite in this vocabulary
   * — a filter that could be any boolean tree is a filter nobody can print. So a
   * list is the smallest honest thing to say.
   *
   * `modelClass` stays for the single-silhouette reading rather than being
   * folded into a one-element list: a row that means *one* silhouette says so,
   * four tables already spell it that way, and the describer prints the two
   * differently ("mounted units" against "melee and ranged units"). A row
   * carrying both must satisfy both, which is the reading every other pair of
   * narrowings on this shape takes.
   */
  modelClasses?: ModelClass[];
  category?: UnitCategory;
  /** True: only types that shoot. False: only types that close. */
  ranged?: boolean;
  /**
   * True: only the pieces an empire sends out to **look** — the ones that walk
   * anywhere at one point a hex (`isExplorer`). False: everything else.
   *
   * Wolf-Runners' scouts, and it is the roster's own marker for the reason
   * `consecrates` is: nothing in `src/sim/` compares a unit type against
   * `"scout"`, exactly as nothing compares against `"settler"` or `"augur"`, so
   * the commando a later age adds is quick under this card without the row being
   * touched.
   */
  explores?: boolean;
  /**
   * True: only the pieces an empire **levies, garrisons with and marches** —
   * `isFieldSoldier` (`unitData.ts`), Martial Law's count.
   *
   * The one member of this filter that says a thing the others cannot compose:
   * "a combatant that is neither a scout nor a hull" is three clauses and a
   * negation, and there is no `not` in this vocabulary and will not be — a
   * filter that can say anything is a filter nobody can print. So the roster's
   * own predicate earns a member, exactly as `consecrates` and `explores` did.
   *
   * It is deliberately the **rules'** reading and not a second one: the bot's
   * levy, its mix and its strike force have counted these pieces since 2026-09-05
   * and re-export the same function, so a card that pays for a garrison and a
   * bot that decides it has one cannot disagree about what a soldier is.
   */
  fieldSoldier?: boolean;
  /**
   * True: only **religious units** — prophets, apostles, inquisitors and any
   * other piece whose row carries one of the religious markers (`prophesies`,
   * `proclaims`, `purges`, `consecrates`). False: everything else.
   *
   * The Oriflamme (shared Dominion and Devotion card, batch S) needed "beside
   * one of your religious units", and no single marker covers all three
   * pieces: `consecrates` is the retired augur's alone. Reading the markers
   * rather than the type names means a new religious piece is covered when its
   * row carries one of them.
   */
  religious?: boolean;
  /**
   * One **named** roster row, and nothing else — State Workforce's cheaper
   * worker (tree revision 4, 2026-09-02).
   *
   * The narrowest member of the filter and deliberately the last resort: every
   * other field asks what a piece *is*, so a card written against one of them
   * keeps meaning what it said when the roster grows. This one does not, which
   * is why it exists only for the case none of the others can reach — "workers"
   * as a *purchase* class is `{ modelClass: 'worker', consecrates: false }`
   * everywhere else in the game, and that phrase also admits the caravan, the
   * prophet and the inquisitor, three rows a discount on the spade has no
   * business touching.
   *
   * A card that could have used a silhouette and named a row instead is a card
   * that will quietly stop applying to the unit that replaces it; prefer the
   * fields above whenever one of them says the thing.
   */
  type?: UnitTypeId;
  /**
   * **One unit line**: the named unit and every unit its `upgradesTo` chain
   * reaches (Scientific batch S1, the line traits; the triage's reading 22).
   *
   * A charter technology's trait (`TechDef.traits`) names its line here, so a
   * Catapult with the Onager trait keeps it when it becomes a Trebuchet. The
   * piece carries no new field: the filter reads the piece's type each time.
   * Units before the named one are not members, so the Gun Galley line holds
   * the Gun Galley and the Frigate and not the Fire Ship. The table is
   * `unitLine` (`unitData.ts`).
   */
  line?: UnitTypeId;
  /**
   * **Only units of the newest age the owner knows** (Scientific batch S9, The
   * Armoury Patterns; the triage's reading 43). A unit's age is its unlocking
   * technology's (`unitAge`), and the owner's age is `highestAge`, which leaves
   * charter technologies out. The type alone cannot answer it, so
   * `unitMatches` takes the owner's age, and a caller that hands in none is
   * told no.
   */
  newestAge?: true;
}

/**
 * What a tile must be for a line of yield to land on it.
 *
 * Declared here because Statecraft's hex `pays` was the first shape to need
 * one, and shared from here because it was not the last: a building's
 * `tileYields` (`buildingData.ts`) and a luxury's `improvementYields`
 * (`resourceData.ts`) ask exactly the same question of exactly the same hex.
 * One predicate, `tileConditionHolds` in `statecraft.ts`, answers for all three
 * — a second copy of "is this water" is how a granary and a card start
 * disagreeing about the same coastline.
 */
export type TileCondition =
  /**
   * **A hex this empire bought with faith** (The Temenos): `Tile.boughtWithFaith`.
   * The mark leaves the hex when another empire takes it.
   */
  | { test: 'boughtWithFaith' }
  | { test: 'hasResource' }
  | { test: 'hills' }
  | { test: 'feature'; feature: string }
  /**
   * **Any one of these features** stands here — The Unbroken Land's forest and
   * jungle, after the narrowing of 2026-09-03.
   *
   * `resource`'s shape one field over, and here for `resource`'s reason exactly:
   * the ratified text names *one* kind of ground ("the woods you have not
   * cleared") that the feature table spells as two rows, and there is no `or`
   * composite — `all` is the only one there is, deliberately, because a card
   * whose condition could be any boolean tree is a card nobody can print. So a
   * list is the smallest honest thing to say, and it composes under `all` with
   * `unimproved` the way the Hanging Gardens' farm composes with its water.
   *
   * `feature` stays for the single-feature reading rather than being folded into
   * a one-element list here: a row that means *one* feature says so, and the
   * describer prints the two differently ("forest hex" against "forest or
   * jungle hex").
   */
  | { test: 'anyFeature'; features: string[] }
  | { test: 'improved' }
  /**
   * **Any one of these improvements** stands here — The Stone Hoard's mine and
   * quarry (batch B2, the user's mark of 2026-09-08: *"a Mine **or** Quarry
   * carrying a resource"*).
   *
   * `anyFeature`'s shape one field over, and here for its reason exactly: the
   * ratified text names *one* kind of works ("the seams you have opened") that
   * the improvement table spells as two rows, and there is no `or` composite —
   * `all` is the only one there is, deliberately, because a card whose condition
   * could be any boolean tree is a card nobody can print. So a list is the
   * smallest honest thing to say, and it composes under `all` with
   * `hasResource` exactly as `unimproved` composes with `anyFeature`.
   *
   * `improvement` stays for the single-improvement reading rather than being
   * folded into a one-element list here: a row that means *one* works says so,
   * and the describer prints the two differently ("with a Mine", "with a Mine or
   * Quarry").
   */
  | { test: 'anyImprovement'; improvements: ImprovementId[] }
  /**
   * **Nothing has been built here** — `improved`'s mirror, and the whole home of
   * the 🌿 ladder (The Unbroken Land, The Greenwood Law).
   *
   * A named member rather than a sign on `improved`, for `notFreshwater`'s
   * reason exactly: there is no `not` composite and there will not be one, so a
   * negation the ratified table actually asks for earns its own arm. Asked of
   * `Tile.improvement`, where **presence is the state** — an unimproved hex is
   * one the field is simply absent from, so a pillaged farm becomes unimproved
   * ground again the turn the works come down, which is the reading the ladder's
   * cards want (leave the land alone and it pays you).
   */
  | { test: 'unimproved' }
  /** Any water hex — ocean, coast or lake. The granary's line (Entry XXVII). */
  | { test: 'water' }
  /** One *named* improvement, where `improved` is any of them at all. */
  | { test: 'improvement'; improvement: ImprovementId }
  /**
   * One named terrain. Desert Fathers' and Winter Mother's (Entry XXVIII).
   *
   * A fact about the ground itself, where `hills` is a fact about its shape and
   * `water` a whole category of it. Asked of `Tile.terrain` and nothing else.
   */
  | { test: 'terrain'; terrain: TerrainId }
  /**
   * A resource of this **kind** sits here — and, with `yields`, one that pays
   * that voice at all.
   *
   * `hasResource` widened by exactly the two questions the ratified table asks:
   * "a bonus resource that feeds you" (Goddess of the Harvest) and "a luxury"
   * (Lord of the Hoard). `yields` reads the resource's own row, so a designer
   * retuning wheat cannot leave a belief paying for something that no longer
   * feeds anybody.
   */
  | { test: 'resourceKind'; kind: ResourceKind; yields?: CityYieldKey }
  /**
   * One of these **named** resources sits here — Stonehenge's stone and marble.
   *
   * `CityScope`'s `holding` one scale down and deliberately the same shape: a
   * list, because the ratified text names a *material* ("stone") that the table
   * spells as two rows, and two cards each paying half would be the wrong fix.
   * Where `resourceKind` asks what class a seam is, this asks which seam it is.
   */
  | { test: 'resource'; resources: ResourceId[] }
  /**
   * The hex has fresh water — a river edge or a lake beside it (`Tile.freshwater`).
   *
   * `CityScope`'s `freshwater` one scale down, and the Hanging Gardens' half of
   * "farms beside fresh water": the farm is an `improvement` condition, the
   * water is this one, and `all` is what makes them one line.
   */
  | { test: 'freshwater' }
  /**
   * A **mountain stands next door** — one of the hex's six neighbours is one.
   * Raised Fields' half of "farms beside a mountain feed better", where the farm
   * is an `improvement` condition and `all` is what makes them one line.
   *
   * `freshwater`'s exact shape and read the same way: off a **derived field on
   * the ground** (`Tile.mountainAdjacent`, baked once at generation), never off
   * a walk of the map here. That is not an optimisation dressed as a rule — this
   * predicate is asked millions of times a turn and holds a tile with no map
   * behind it, so a condition that needed the neighbours would have had to be a
   * second kind of condition with a second kind of caller. Mountains never move,
   * so the bake is correct for the life of the map.
   *
   * It is the tile scale of `CityScope`'s `mountainAdjacent`, and the two are
   * deliberately separate questions rather than one with a radius: that one asks
   * whether a *town* has a peak on its doorstep, and this asks it of a field.
   */
  | { test: 'adjacentMountain' }
  /**
   * The hex **pays this voice at all**, off its own ground — The Gilded Court's
   * "+1 science and +1 culture on every hex that yields gold".
   *
   * The one condition in the union that is not a fact about *what is on* the hex
   * but about *what the hex is worth*, and it is answered the only honest way
   * there is: by the breakdown the tile chain has already built. `explainTileYield`
   * hands its own entries in (`tileConditionHolds`' third argument, folded once
   * per hex and only when a condition asks), so "yields gold" means here exactly
   * what the hover card says the hex pays — terrain, hills, canopy, seam and
   * works — and a second implementation of the ground's arithmetic never comes
   * into existence. Rule 5 read at the scale of a question.
   *
   * **A caller that hands in no reading answers false**, which is
   * `CardRulePercentEffect.scope`'s bargain: a building's `tileYields` and a
   * luxury's `improvementYields` ask this predicate about a bare hex with no
   * breakdown behind them, and a condition nobody can be the subject of admits
   * nothing. That is the honest reading rather than an omission — a granary
   * cannot ask what a hex is worth, because what a hex is worth is partly the
   * granary.
   */
  | { test: 'yields'; yield: CityYieldKey; atLeast?: number }
  /**
   * The hex carries a **great person's work** — an academy, a landmark, a
   * manufactory, a customs house, a citadel.
   *
   * `improvement` asked of the *family* rather than of the row, and it reads the
   * marker the improvement table already carries (`ImprovementDef.greatPerson`,
   * presence is the marker) rather than a list of five names. So a sixth work
   * added the day a great admiral lands joins The Commonwealth's clause for
   * free, which is exactly why it is not the five-row `improvement` list a card
   * would otherwise have to spell out.
   */
  | { test: 'greatWork' }
  /**
   * **The work standing on this hex has stood at least this long** — The Old
   * Academy's ivy (batch D2d, the age stamp).
   *
   * The first condition in this union whose answer is a fact about *when* rather
   * than about *what*, and the one that needs the clock: a tile carries no
   * calendar, so `tileConditionHolds` takes a `turn` the way it takes the ring
   * and the fold — from whoever has it — and a caller with no clock answers
   * **no**, which is `yields`' and `beside`'s bargain exactly.
   *
   * Read off `Tile.improvedOn` through `improvementAge` (`map.ts`), an absolute
   * stamp subtracted from the turn, so **nothing ticks**. Bare ground and ground
   * whose stones carry no stamp both answer no — "cannot be shown to be old
   * enough" rather than "new" — and a work torn up and rebuilt starts again,
   * because the stamp goes with the improvement it is a fact about.
   *
   * It says nothing about *which* work stands there: a card that means an academy
   * says `all` of this and `improvement`, which is how every other narrowing in
   * this union composes. Inclusive, `populationAtLeast`'s reading.
   */
  | { test: 'standingSince'; turns: number }
  /**
   * **A road runs through this hex** — Market Gardens' farms, which are worth a
   * coin because the cart can reach them.
   *
   * `Tile.road` and nothing else, which is the one field a road is ever written
   * on (`layRoad`, `roads.ts`). **Presence, never the builder**: this predicate
   * holds a tile and no empire — it is handed to a granary and to a luxury as
   * well as to a card — so "whose road" is a question it cannot ask, and a
   * clause that pretended to would be answering about the reader rather than
   * about the ground. A road on your own hex is in practice yours or an ally's;
   * a rival's road inside your borders is a road your carts can use too.
   *
   * Absence is the state, `unimproved`'s reading of the same kind of field, so
   * a hex whose road was never laid simply says no.
   */
  | { test: 'road' }
  /**
   * **One of the six hexes touching this one satisfies that** — Market Gardens'
   * farms beside a road, The Sculpted Landscape's fields beside a master's
   * work.
   *
   * The one member of this union whose answer is a fact about ground the
   * predicate does not hold, and it is answered the only honest way there is:
   * **the caller hands in the ring**. `TileCondition` is a tile and no map by
   * construction (see the union's own docblock and `adjacentMountain`'s, which
   * bakes its answer onto the ground precisely because mountains never move),
   * and roads, woods and works all move — so the ring cannot be baked and a
   * second kind of condition with a second kind of caller would have been the
   * price. Instead `tileConditionHolds` takes a fourth argument, a thunk for
   * the neighbours, exactly as `yields` takes one for the breakdown; the yield
   * chain supplies it from `TileYieldContext.neighbours`, and **a caller that
   * hands in no ring answers no** — `yields`' own bargain, taken for its reason.
   *
   * It is a **composite over the union** rather than three named members
   * ("beside a road", "beside a forest", "beside a work") because the ring asks
   * the same question the hex asks: the six neighbours are hexes, and every
   * predicate that reads a hex already exists. So "beside an unimproved forest"
   * is this member over `all`, and nothing new is written the day a card wants
   * "beside a quarry".
   *
   * **A `beside` inside a `beside` answers no.** The ring is not re-supplied to
   * the inner evaluation, so the reach is exactly one hex and cannot become a
   * flood fill — a rule the type could not express and the cost of the walk
   * makes worth stating. The hex's own breakdown is not handed down either: a
   * neighbour's worth is not this hex's, and `yields` asked of a neighbour
   * answers no for the same reason a bare caller's does.
   */
  | { test: 'beside'; of: TileCondition; atLeast?: number }
  /**
   * Every one of these holds. `CityScope`'s composite, one scale down, and here
   * for its reason: a wooded tundra and a mine standing on a luxury are single
   * conditions in the ratified text and two questions about one hex.
   */
  | { test: 'all'; of: TileCondition[] }
  /**
   * The hex carries a **tended work** (`ImprovementDef.tended`): a forest
   * garden, fish traps, a wild orchard or burned country. The Expansionist
   * deck's tended-land cards pay on it. A tended hex also answers yes to
   * `unimproved` and no to `improved`, because tended land counts as wild.
   */
  | { test: 'tended' }
  | { test: 'uniqueImprovement' }
  /**
   * At least one of these holds — `CityScope`'s `any`, one scale down. Used
   * where a card names two kinds of ground in one clause ("hills or
   * mountains", "improved or tended"). An empty list admits nothing.
   */
  | { test: 'any'; of: TileCondition[] }
  /**
   * **A river runs along one of this hex's edges** (Expansionist batch E3). The
   * Doctrine The Gift of the River asks it: "worked tiles beside a river".
   *
   * Read off `Tile.riverEdges`, the map's own river mask, and narrower than
   * `freshwater`: a lake or an oasis gives a hex fresh water but no river.
   */
  | { test: 'river' }
  /**
   * **This hex is the centre of a town that holds a world wonder**, whoever
   * owns the town (Expansionist batch E3, The Landscape Garden, the triage's
   * reading 25). Meant to be asked through `beside`: "a tended hex beside a
   * wonder" is a hex beside the centre of a town holding one.
   *
   * A tile alone cannot answer it, so the caller hands in the board's answer
   * (`GroundFacts.wonderCentre`, built by `groundFactsFor`). A caller with no
   * such answer reads no, `beside`'s bargain.
   */
  | { test: 'wonderTown' }
  /**
   * **This hex is the centre of a town**, whoever owns the town (batch DT6, The
   * Highland Clans, reading 45 of `docs/plans/doctrines-build-triage.md`). Meant
   * to be asked through `beside`: "a hill beside a town" is a hill next to a
   * town's centre. A tile alone cannot answer it, so the caller hands in the
   * board's answer (`GroundFacts.townCentre`). A caller with no such answer reads
   * no.
   */
  | { test: 'townCentre'; building?: BuildingId }
  | { test: 'ownCapital' }
  /**
   * **A fortified military unit of this empire stands on the hex** (Dominion
   * batch D7: The Farming Garrisons and The Castra). A tile carries no units,
   * so the answer comes from the board's facts (`GroundFacts.fortified`, which
   * the yield context carries), and a caller with no board answers no. A
   * town's centre hex counts when its garrison is fortified (the triage's
   * reading 25).
   */
  | { test: 'fortifiedUnit' }
  /**
   * **This hex's great-person work stands on a straight line of at least
   * `length` works** (Magisterial batch MG15, The Processional Way; the
   * triage's reading 39).
   *
   * A line runs along one of the three hex axes, and its works stand on
   * hexes next to each other, with no gap. Every work of the line must be in
   * the asking empire's borders. A work on two lines counts once, so a card
   * that pays on this test pays a work once.
   *
   * A hex's ring does not reach two hexes away, so the answer comes from the
   * board (`GroundFacts.workLine`, built by `groundFactsFor`), and a caller
   * with no board answers no.
   */
  | { test: 'workLine'; length: number };

// --- the counts -------------------------------------------------------------

/** What `basis: 'count'` counts. Each has exactly one arm in `countOf`. */
export type CountKind =
  | 'happinessSurplus'
  /** Distinct luxuries the empire controls. `controlledResources`. */
  | 'uniqueLuxuries'
  /** Improved luxury *copies* — duplicates count. `resourceCopies` summed. */
  | 'luxuryCopies'
  /**
   * Luxuries the empire controls **two or more copies of** — Village Fairs, and
   * the count that makes a surplus worth something.
   *
   * `uniqueLuxuries` and `luxuryCopies` are the two ends of the same sweep (how
   * many kinds, how many seams) and this is the middle one neither can say: it
   * counts *kinds*, but only the kinds there is more than one of. A member of
   * its own rather than a threshold argument on `luxuryCopies`, for
   * `improvedStrategicResources`' reason — the three read differently on a card
   * and a member each is what lets `COUNT_WORDS` write the words.
   */
  | 'duplicateLuxuries'
  /**
   * **Extra copies of luxuries** (The Damask Looms): each copy after the first
   * of each kind, so four copies of one luxury count three. `duplicateLuxuries`
   * counts the kinds, and this counts the copies.
   */
  | 'extraLuxuryCopies'
  /**
   * **The copies of the one luxury this empire holds most of** (The Plantation
   * Isles). Each kind is counted as the other luxury counts read it
   * (`countedLuxuryCopies`), and the largest number is the answer.
   */
  | 'mostHeldLuxuryCopies'
  /**
   * **How many times this empire has held one city project** since the start of
   * the game (`Player.projectsHeld`, The Annals of the School). The row's
   * `project` names it. A `projectHeld` tally starts when its card is seated,
   * and this count does not.
   */
  | 'projectsHeld'
  /** Improved bonus-resource tiles the empire controls. */
  | 'improvedBonusResources'
  /**
   * Improved **strategic** seams the empire controls — Shen Kuo's.
   *
   * `improvedBonusResources`' sibling and answered by the same sweep with the
   * other `ResourceKind`, rather than by a `kind:` argument on the effect: the
   * two counts read differently on a card ("per improved bonus resource", "per
   * improved strategic resource") and a member each is what lets `COUNT_WORDS`
   * say so without a second table. Luxuries already have two counts of their
   * own, which is why this pair is the whole of it.
   */
  | 'improvedStrategicResources'
  /** Cities held. */
  | 'cities'
  /**
   * Citizens across the empire. `within: 'city'` narrows it to one town.
   *
   * A row that names `admits` counts only the citizens of the towns that
   * scope admits (Commerce batch T3, The Champagne Fairs: towns a domestic
   * route of yours arrives at). A row with no `admits` counts every town, as
   * every row written before it did.
   */
  | 'population'
  /**
   * Citizens in the capital. Under The Two Capitals (batch DT17) an Order's or a
   * Doctrine's `where: 'capital'` line counts the citizens of the town it pays, and
   * its other rows count both. A row that names the scope `trueCapital` counts the
   * true capital alone.
   */
  | 'capitalPopulation'
  /**
   * Citizens living in this empire's **puppets** — Tribute's, and the tax a
   * conqueror takes instead of taking a town into the realm proper.
   *
   * `population` narrowed to the towns that chose nothing for themselves
   * (`City.puppet`, the flag `annexCity` deletes), and a member of its own
   * rather than a filter on that count for `improvedStrategicResources`' reason
   * exactly: "per citizen" and "per citizen in a puppet" read differently on a
   * card, and a member each is what lets `COUNT_WORDS` write the words. It is
   * **never** narrowed by `within: 'city'` — a puppet spends nothing, so a line
   * paid *in* one would be a payout the town could not use; the tribute is the
   * realm's, which is the whole sentence the card makes.
   */
  | 'puppetPopulation'
  /** Combat units standing in this city (city-scoped). */
  | 'garrison'
  /**
   * Fortified units in the city's garrison, each worth 1 (city-scoped). Each
   * was worth 1 more for every turn it had been fortified, up to two, until the
   * user's ruling of 2026-11-23 made fortification flat.
   */
  | 'garrisonWatch'
  /**
   * **The defensive buildings of the town times the units in its garrison**
   * (The Wall Wardens, the deck rework of 2026-12-24): "for each military unit
   * in its town", paid by each defensive building. The two readings are
   * `defensiveBuildings`' and `garrison`'s, so a town with walls and nobody in
   * it counts nothing. City-scoped.
   */
  | 'mannedDefences'
  /**
   * **Fortified military units** of this empire inside its borders (Dominion
   * batch D7, The Fortress Empire). With `within: 'city'`, only those on hexes
   * the town owns.
   */
  | 'fortifiedUnits'
  /** Worked hill tiles of this city (city-scoped). */
  | 'workedHills'
  /** Faith banked in `Player.faithPool`. */
  | 'bankedFaith'
  /** Gold in the treasury. */
  | 'bankedGold'
  /** Barbarian camps the empire can currently see. */
  | 'visibleCamps'
  // `chargedAugurs` — augurs standing in this city with a rite left in them —
  // was retired here on 2026-09-06 with the augur itself (`data/units.json`'s
  // row is `retired`, so nothing on any board can ever be charged and the count
  // could only answer zero). Court Augurs is re-cut to read *cities with an
  // active rite* (`docs/history/fewer-things.md` §3), which is a different count and
  // will be added as one. A member no row names and no board can satisfy is a
  // vocabulary entry that reads as a feature.
  // `scienceBuildings` (the buildings in this city whose row paid science)
  // was retired here by batch R2d: "supplies" means one thing across the
  // game, and its four rows (Maimonides, Āryabhaṭa, The Royal Tutors and The
  // Common Tables) count `buildingsSupplying` with the science voice.
  /**
   * Buildings of **one named kind** the empire holds — one per city that has
   * built it. The effect names which in `CardPaysEffect.building`.
   *
   * The Circus Maximus' barracks and Notre-Dame's temples, and the first count
   * in the union that needs an argument. It is empire-wide by default and
   * narrowed to the holding town by `within: 'city'` like every other count that
   * can be asked either way; a building is one per city, so this is also "how
   * many of my cities have one".
   */
  | 'buildingsOfKind'
  /**
   * Buildings standing in **this city**, of every kind (city-scoped).
   *
   * The Mausoleum's, and deliberately the town's whole `buildings` list —
   * wonders included, because a wonder is a building and the tomb is paid for
   * what the city has raised, not for what class it belongs to.
   */
  | 'buildingsInCity'
  /**
   * Tiles **this city** is working (city-scoped) — `City.workedTiles`, the city
   * centre excluded exactly as the assigner counts them.
   *
   * Angkor Wat's, and `workedHills`' unfiltered twin: one asks how much of a
   * town's labour is on high ground and this asks how much labour there is.
   */
  | 'workedTilesInCity'
  /**
   * Hexes **this city** is working that nobody has built anything on
   * (city-scoped) — The Quiet Fields', and the 🌿 ladder's one clause that is
   * about labour rather than about ground.
   *
   * `workedHills`' shape exactly, asked of `TileCondition`'s `unimproved`
   * question instead of of the shape of the land: `City.workedTiles`, the city
   * centre excluded as the assigner counts them, keeping only the hexes whose
   * `improvement` is absent. A member of its own rather than a filter argument
   * on `workedTilesInCity`, for `improvedStrategicResources`' reason — the two
   * read differently on a card ("per hex worked here", "per unimproved hex
   * worked here") and a member each is what lets `COUNT_WORDS` write the words.
   */
  | 'workedUnimprovedTiles'
  /**
   * **Wonders** standing in this empire's cities — Phidias' and Dürer's.
   *
   * `buildingsOfKind` without the argument, and a count rather than a widening
   * of that one because "a wonder" is a class the data already declares
   * (`BuildingDef.wonder`, read by `isWonder`) while `buildingsOfKind` names one
   * row. A wonder is one per world, so counting across the empire's towns is
   * exact — and a wonder that changes hands changes this count with it, which is
   * the wonders framework's own rule (what a wonder *pays* follows the stones).
   *
   * **Narrowed to one town by `within: 'city'`** (batch L3c): the Valley of
   * Kings is paid for the great houses standing in its own valley and not for
   * the realm's. The same narrowing `improvedBonusResources` takes, and for its
   * reason — it is the same sweep, asked of different ground.
   */
  | 'wonders'
  /** Count each held wonder and each physical great-person work once. */
  | 'worksAndWondersHeld'
  /**
   * Hexes this empire has **explored** — Eratosthenes' well and stick, and
   * Zhang Qian's road west.
   *
   * Read off `GameState.visibility`, which is monotone: a tile explored is
   * explored forever, so this count never falls and a card written on it cannot
   * be farmed by walking away. It is the *seat's* own grid and not the world's,
   * which is what makes two empires' Eratosthenes worth different numbers.
   */
  | 'revealedTiles'
  /**
   * Foreign cities this empire has ever **sighted** — Ibn Baṭṭūṭa's Rihla.
   *
   * `GameState.citySightings`, the M8 city memory, filtered to other seats'
   * towns. A memory rather than a live watch, deliberately: the Rihla is thirty
   * years of roads, and a count that fell when a scout came home would be a card
   * that punishes the traveller for arriving.
   */
  | 'sightedCities'
  /**
   * Ages this empire has **closed** — one less than the era it stands in
   * (`highestAge`), so a realm still in the first age counts nothing.
   *
   * Sima Qian's, and the generic answer to a clause that until now only a
   * `windfallRider` could say (`perAge`): that flag multiplies a payout by the
   * era, and this counts the eras *behind* you. Two readings of the calendar,
   * each in the shape its cards want.
   */
  | 'agesClosed'
  | 'agesReached'
  /**
   * Great people this empire has **called** — the House of Learning's, and the
   * doc's own sentence (`docs/leaders.md`: *"+1 science for every great person
   * you've recruited"*).
   *
   * `Player.greatPeopleRecruited`, which is the count kept where a person is
   * *picked* rather than where it is spent — so a house that learnt from the
   * scholar goes on learning from her after the academy is planted and the
   * piece is gone, which is what "the realm has called" means. Nothing lowers
   * it, so a card written on it can never be farmed by spending one.
   *
   * Deliberately not `legacies.length` and not a walk of the living pieces, for
   * the field's own stated reason: a person is recruited when it is picked and
   * leaves its legacy only when it is spent, and an empire holding an unspent
   * great person has already paid for it.
   */
  | 'greatPeopleCalled'
  | 'otherEmpiresGreatPeopleCalled'
  /**
   * **Charter technologies this empire knows** (Scientific batch S1): the rows
   * of `Player.techsResearched` that carry `TechDef.charter`. A charter drafted
   * and not yet researched does not count (the triage's reading 27). The
   * Grenadier trait reads it as a strength scale, and The Great Catalogue
   * (batch S6) as a count.
   */
  | 'charterTechsKnown'
  /**
   * **Every technology this empire knows** (Scientific batch S6, The Sum of
   * Knowledge), its charter technologies included (the triage's reading 17).
   * Read through `techsKnownCount` (`rivals.ts`), the count The Edge of the
   * Sword compares, so the two cards cannot disagree about what "know" means.
   */
  | 'techsKnown'
  /**
   * **The charters this empire has drafted** (Scientific batch S6, The
   * Charter Rolls): the charter rows in its collection
   * (`PlayerStatecraft.orders`). A charter counts from the pick, before its
   * technology is researched, which is how this differs from
   * `charterTechsKnown`.
   */
  | 'chartersDrafted'
  /**
   * This empire's **living pieces**, narrowed by `CardPaysEffect.class`.
   *
   * Murasaki Shikibu's melee line. The second count in the union that takes an
   * argument, and it takes the ordinary `UnitFilter` — so "per melee unit", "per
   * ranged unit" and "per religious unit" are one shape, one arm and one table
   * entry, exactly as `buildingsOfKind` made "per Barracks" and "per Temple"
   * one. An absent filter counts every piece, the filter's own reading
   * everywhere else.
   */
  | 'unitsInField'
  /**
   * Buildings of one **category** the empire holds — one per city per building,
   * counted across the realm, narrowed to the town by `within: 'city'`.
   *
   * `buildingsOfKind`'s variant, and it takes its argument the same way
   * (`CardPaysEffect.category`): where that count names *one row*, this
   * names what a row is *for* (`BuildingDef.category`, the one word every
   * building declares). The Merchant League's "+1 gold for every gold-producing
   * building" is one line of it, and a second gold building is a JSON row rather
   * than an edit here — which is exactly why the category and not a list.
   */
  | 'buildingsOfCategory'
  /**
   * Buildings somebody **bought** rather than built — The Endowment's, counted
   * across the realm and narrowed to one town by `within: 'city'` (batch C8).
   *
   * `buildingsOfCategory`'s sibling asked about provenance instead of purpose.
   * Read off `City.buildingBanks`, which is written only by `addBuilding` at the
   * moment the till rings, so the count is of roofs an empire actually paid for
   * at a counter — a completion, a card's grant, a founding Monument and a relic
   * are all uncounted, and no reading afterwards could have told them apart.
   *
   * **Which bank is deliberately not asked.** The card says "purchased", and a
   * library bought with faith is as bought as one bought with gold. A row that
   * wanted one bank would be a narrowing on this member, not a second member.
   *
   * A captured town brings its record with it, exactly as it brings its dates:
   * a conqueror who takes a town of bought roofs is paid for them, which is what
   * pay-follows-the-stones already means everywhere else.
   */
  | 'buildingsBoughtWithFaith'
  | 'buildingsBoughtWithGold'
  /** Lifetime building purchases, paid with either gold or faith. */
  | 'buildingsBought'
  | 'purchasedBuildings'
  /**
   * **Fortification** buildings standing in this city (city-scoped) — a
   * palisade, a wall, whatever a later age calls a castle.
   *
   * The Long Watch's second line. "Which buildings are fortifications" is read
   * off the rows rather than off a list of names: a building that raises what a
   * town is worth to storm (`cityStat.defense`) or how long it takes to empty
   * (`cityHp`) is a fortification, and nothing else is. So a watchtower added to
   * the table joins the count for free and a granary never can.
   */
  | 'defensiveBuildings'
  /**
   * Barbarian camps standing on hexes this seat has **explored** — Border
   * Ballads', and deliberately not `visibleCamps`.
   *
   * The difference is the card: "per camp you can currently see" is a reason to
   * park a scout, and "per camp you have discovered" is a reason to go and look.
   * Read off `GameState.visibility`, which is monotone — a hex explored is
   * explored forever — so the count falls only when a camp is actually burnt
   * out, which is the trade the card is about.
   */
  | 'discoveredCamps'
  /**
   * Trade routes this empire is **running right now** — Silk Roads'.
   *
   * The caravans of this seat carrying a route, counted off the board
   * (`Unit.trade`) rather than off `trade.ts`, which reads *this* module for its
   * slot fold and may not be read back. A route has no term (batch TR2), so
   * every caravan carrying one counts.
   */
  | 'tradeRoutes'
  /**
   * Trade routes this empire runs whose **partner belongs to somebody else** —
   * Marco Polo's road to Khanbaliq.
   *
   * `tradeRoutes` narrowed by who owns the far end, and a member of its own for
   * `followingForeign`'s reason exactly: the two read differently on a card
   * ("per trade route you run", "per trade route to another empire") and a
   * member each is what lets the words be written without a second table. The
   * far end is read off the board each turn (`TradeRoute.to` resolved through
   * `cityById`), so a partner that changes hands changes the count with it.
   *
   * **Narrowed to one town by `within: 'city'`** (batch C5): the foreign routes
   * that set out from *that* town, which is The Cosmopolitan Court's count.
   * Departing rather than arriving is the only reading the narrowing can have —
   * a foreign route this empire runs ends in somebody else's town, so "arriving
   * at one of my own" would be nought everywhere. `tradeRoutes` and
   * `internalTradeRoutes` take no such narrowing: both ends of a domestic route
   * are this empire's, so a town scale would have to pick a direction, and no
   * card has asked yet.
   */
  | 'foreignTradeRoutes'
  /**
   * **Foreign towns holding this empire's paying commercial post** — The Foreign
   * Factor's *"each foreign city holding your established commercial post"*
   * (batch D2e).
   *
   * Foreign by construction rather than by a field: every card that counts posts
   * is counting the ones abroad, because a house in your own province is a thing
   * the `holdsPost` scope admits a town *for* and not a thing an empire tallies.
   * If a card ever wants its own, that is a second member and a second sentence.
   *
   * Through `cityPostPays` (`routes.ts`), so the count and the town scope agree
   * about which posts are live: a post suspended by war or by a blockade is not
   * counted, exactly as it is not paid. That is what makes The Foreign Factor's
   * two halves one card — the coin it takes and the coin it gives out are
   * counting the same houses.
   */
  | 'postCities'
  | 'allPostCities'
  | 'allPostCitizens'
  /**
   * **The citizens of the foreign towns holding this empire's paying post**
   * (Commerce batch T3, The Foreign Factor; the triage's reading 14).
   *
   * The same towns `postCities` counts, through the same `cityPostPays`, so
   * a post a war or a blockade suspends counts nothing. The row's `perTown`
   * divides each town's citizens before the towns are summed, and each
   * town's share is rounded down on its own: a quarter of 7 and a quarter of
   * 5 is 1 and 1, never 3. A row with no `perTown` counts every citizen.
   */
  | 'postCitizens'
  /**
   * **Every live trade route in the world**, this empire's and every other
   * empire's, foreign and domestic (Commerce batch T3, The Lingua Franca; the
   * triage's reading 15).
   *
   * A route is counted while `routeIsLive` (`routes.ts`) says it runs, which is
   * the one test of an active route. A route is the caravan that carries it. A
   * walk of `state.units` in id order.
   */
  | 'worldTradeRoutes'
  /**
   * **The luxury copies this empire lends in its live deals** (Commerce batch
   * T5, feature D, Export Guilds; the triage's readings 20 and 21).
   *
   * One for each kind each live deal row names on this empire's side, so two
   * copies of silk lent in two deals count twice. A copy lent while The
   * Commenda is seated is still lent. Read by `lentCopyCount` (`deals.ts`).
   */
  | 'copiesLent'
  /**
   * **The empires this empire holds a live deal with**, each once (Commerce
   * batch T5, feature D, The Treaty Ports; the triage's reading 20).
   *
   * A deal of gold alone leaves no row, so it makes no partner, and a war
   * cancels every deal between the two. Read by `dealPartnerSeats`
   * (`deals.ts`).
   */
  | 'dealPartners'
  | 'activeDealAges'
  /**
   * Trade routes this empire runs whose **partner is one of its own towns** —
   * The Provisioners' grain, which never leaves the realm.
   *
   * `foreignTradeRoutes`' mirror over the same sweep, and a member of its own
   * for that count's reason exactly: the two read differently on a card ("per
   * trade route to another empire", "per trade route between your own cities")
   * and a member each is what lets `COUNT_WORDS` write the words without a
   * second table. The far end is resolved off the board every turn, so a partner
   * that changes hands moves from one count to the other with it.
   */
  | 'internalTradeRoutes'
  /**
   * The Orders this empire has placed in a slot — The Archives, for which
   * every law on the books is a shelf longer.
   *
   * Read off `PlayerStatecraft.slots`, which is the same table
   * `windfallRider`'s `perSlottedOrder` reads: that flag multiplies a payout by
   * how many chairs are filled, and this pays per chair. It counted the
   * *levels* of those cards until the levelling ruling of 2026-09-04, which
   * left the word nothing to mean — a card is held once now, so a full council
   * is a count of chairs.
   */
  | 'slottedOrders'
  /**
   * Orders this empire holds and has **not** placed in a slot — The Annals of
   * Law, for which the laws you chose not to pass are also history.
   *
   * `slottedOrders`' opposite number, over the shelf rather than the chairs:
   * the card is about the archive, and an archive is what was decided and not
   * enacted as much as what was.
   */
  | 'unslottedOrders'
  /**
   * Seated Orders of the **type** named in `CardPaysEffect.slot` — the
   * deck-readers: the buildings that read the council. The tier-18
   * signatures (Imperium's Military Orders, the Merchant League's Economic
   * Orders, Divine Mandate's Civic Orders) read it until batch G1.
   *
   * `slottedOrders` counts how *full* the council is and this counts what kind
   * of council it is, which is the whole of what a deck-reader asks: a
   * draft stops being a shopping trip the moment a card is worth more beside its
   * own kind. It takes its argument on the effect exactly as `buildingsOfKind`
   * does, so "per military Order" and "per civic Order" are one arm, one table
   * entry and several data rows.
   *
   * **The card's own type, not the chair's** (the user's Senatus, verbatim:
   * *"not a wildcard slot filled, a wildcard card that is active"*), so a
   * Military card in a Wildcard chair counts as Military. The one exception is
   * an unsorted card, which counts as the type of the chair it sits in, a
   * Wildcard chair included (batch C2's interim rule, until every deck is
   * sorted): a Commerce card in an Economic chair still counts for the Merchant
   * League, and one in a Wildcard chair counts as a Wildcard Order for the
   * Assembly Hall. `countedTypeOf` is the reading. A deck-reader **counts
   * itself**, which is deliberate: it makes the floor of the card one helping
   * rather than nothing at all.
   */
  | 'slottedOrdersOfSlot'
  /**
   * Barbarian camps this empire has **burnt out**, across the whole game — The
   * Last Hunt's tally.
   *
   * `discoveredCamps` counts what is still standing on ground you have walked;
   * this counts what is no longer standing because you rode it down, so it only
   * ever rises. It is the one count in the union answered off a *record* rather
   * than off the board (`Player.campsCleared`) — a cleared camp leaves nothing
   * behind to sweep, which is exactly what clearing one means — and the record
   * is written at the single seam that clears one (`arriveOnTile`).
   */
  | 'clearedCamps'
  /**
   * **Ranks this empire's units have earned, across the whole game** — The
   * Veterans' Roll (Dominion batch D1).
   *
   * `clearedCamps`' twin: answered off a record (`Player.ranksEarned`) rather
   * than off the board, because a Veteran who dies takes its rank off the board
   * with it and the card counts every rank ever earned. A unit that earns
   * Veteran and then Elite counts twice. The record is written in one place,
   * `settleRanksEarned` (`cities.ts`), so a rank earned in a fight, at a drill,
   * at a founding or by a unit gained as a Veteran all count alike.
   */
  | 'ranksEarned'
  /**
   * **Hexes this empire's units have pillaged, across the whole game** — The
   * Sagas (Dominion batch D3).
   *
   * Answered off a record (`Player.hexesPillaged`), for `clearedCamps`' reason:
   * a burnt farm leaves nothing on the board to count. One for each hex, so a
   * raid that also tears up the works beside it (The Horde) counts every hex it
   * burnt. Written in one place, `pillageAt` (`improvements.ts`).
   */
  | 'hexesPillaged'
  /**
   * **Citizens this empire has spent on levies, across the whole game**, for
   * The Labour Rolls (Expansionist batch E1).
   *
   * Answered off a record (`Player.citizensLevied`), for `clearedCamps`'
   * reason: a citizen spent on a levy leaves nothing on the board to count. One
   * for each levy, whatever it bought, and counted from the first levy of the
   * game whether or not the card was held then. Written in one place,
   * `recordLevy` (`levies.ts`).
   */
  | 'citizensLevied'
  /**
   * **Units this empire's units have killed in the game, barbarians included**:
   * The Captured Arms (Dominion batch D4, the triage's reading 7).
   *
   * It reads a record of its own (`Player.enemiesKilled`), not
   * `Player.unitsKilled`. That one leaves out the wild, so a Tier 0 card would
   * pay almost nothing. The record is written in one place, `tallyFall`
   * (`combat.ts`).
   */
  | 'enemiesKilled'
  /**
   * **Units this empire has lost in battle in the game**: The Hall of the Slain
   * (Dominion batch D4). It reads `Player.unitsLost`, which counts every fall.
   */
  | 'unitsLost'
  /**
   * **Towns this empire has taken by force in the game**: Spear-won Land
   * (Dominion batch D4). It reads `Player.citiesCaptured`.
   */
  | 'citiesCaptured'
  /**
   * **Great people this empire has gained in the game** (Dominion batch D5): The
   * Mural Crown's great generals. The row's `family` narrows the count to one
   * family; absent counts every great person. It reads
   * `Player.greatPeopleByFamily`, written in `settleGreatPersonChoice`
   * (`greatPeople.ts`), because a great person spent leaves nothing on the
   * board to count.
   */
  | 'greatPeopleGained'
  /**
   * **Commissions this empire has met in the game**, of every deck: The Res
   * Gestae (Dominion batch D11, the triage's readings 19 and 34). It reads
   * `PlayerStatecraft.commissionsFulfilled`, which `runCommissions` writes once
   * for each commission met, so a commission met before the card was seated
   * counts too.
   */
  | 'commissionsMet'
  /**
   * **Towns this empire has founded in the game**: The Book of Settlements
   * (Expansionist batch E2). It reads `Player.citiesFounded`, the record
   * `foundCityAt` raises for every town an empire founds, its first town
   * included. A town lost later still counts, because it was still founded.
   */
  | 'citiesFounded'
  /**
   * **Towns this empire holds that a town scope admits**: The Land's Great
   * Work (towns of at least eight citizens), The Great Aqueducts (towns with an
   * Aqueduct) and The Imperial Highways (connected towns),
   * Expansionist batch E2.
   *
   * The scope is the count's argument, `CardPaysEffect.admits`, and it is the
   * ordinary `CityScope`, asked of each town in founding order. So a card that
   * counts towns of some other kind is a data row. A row that names no scope
   * counts nothing, which is `tilesInBorders`' reading of a missing argument.
   * The capital counts when the scope admits it. The `connected` scope always
   * admits it (the ruling of 2026-12-19).
   */
  | 'citiesAdmitted'
  /**
   * **Public works this empire holds** (`BuildingDef.publicWork`): The Public
   * Good (Expansionist batch E11; the triage's reading 31). Read off the
   * towns' own `buildings` lists, so pay follows the stones: a captured
   * town's Granary counts for its new owner from the turn it changes hands.
   * Narrowed to one town by `within: 'city'`, as `empireBuildings` is.
   *
   * Since the Expansionist build of 2026-12-18 a mill pond counts too
   * (`ImprovementDef.publicWork`), and under The Roman Plan a connected town
   * counts the public works of the capital (`publicWorksInTown`). With
   * `admits` and no `within`, only the towns the scope admits are counted
   * (The Royal Road: the public works in the capital).
   */
  | 'publicWorks'
  /**
   * Wonders standing **anywhere in the world**, yours and everybody's — The
   * Grand Tour's "seen or not".
   *
   * `wonders` counts what this empire holds; this counts what the age has
   * raised. Read off `GameState.wonders`, the claim register, which is the one
   * place a wonder is written down and never moves — so the count is exactly
   * "how many marvels exist", with no fog clause and nothing to sight. The two
   * are separate members for `followingForeign`'s reason: they read differently
   * on a card, and a member each is what lets the words be written.
   */
  | 'worldWonders'
  /**
   * Cities **in the world** that follow the religion this empire founded —
   * yours and everybody's.
   *
   * The tide, counted. The five counts below are one family and they are all
   * asked of `foundedReligion(state, playerId)`: an empire that has founded
   * nothing counts nothing, which is the honest answer rather than a guard. They
   * sweep `state.cities` (founding order) and read `cityReligion`, which is
   * derived from the citizens — so nothing here can disagree with the banner.
   */
  | 'followingCities'
  /**
   * Following cities **somebody else owns** — the founder's trickle's own count.
   *
   * `followingCities` minus your own towns, and a member of its own rather than
   * a flag for `sightedCities`' reason exactly: the two read differently on a
   * card ("per following city", "per foreign following city") and a member each
   * is what lets the words be written without a second table.
   */
  | 'followingForeign'
  /** Citizens summed across every following city, yours and foreign. */
  | 'followingPop'
  /**
   * Citizens summed across the following cities **somebody else owns** —
   * Pilgrims', whose whole subject is the congregation beyond your own borders.
   *
   * `followingPop` is to `followingCities` what this is to `followingForeign`,
   * and it is a member of its own for that count's stated reason: "per citizen
   * who follows you" and "per foreign citizen who follows you" read differently
   * on a card, and a member each is what lets the words be written without a
   * second table. Answered by the same sweep, which is what keeps the four
   * readings of the tide from disagreeing about who is in it.
   */
  | 'followingForeignPop'
  /** Empires with at least one following city. The reach of the faith. */
  | 'followingEmpires'
  /**
   * Following cities that have raised one **named** building — the effect says
   * which in `CardPaysEffect.building`, exactly as `buildingsOfKind`
   * does. Pilgrims' Coin's temples.
   */
  | 'followingWithBuilding'
  /**
   * Following cities that hold **at least one wonder** — Marvels of the Faith's,
   * and the tide counted by where the age's marvels stand.
   *
   * `followingWithBuilding`'s sibling with the class in place of the name, and a
   * member of its own for `wonders`' reason exactly one scale out: "a wonder" is
   * a class the data already declares (`BuildingDef.wonder`, read by `isWonder`)
   * while that count names one row, and "per following city with a Temple" and
   * "per following city that holds a marvel" read differently on a card. It is
   * a count of **towns**, not of wonders: a city holding three marvels is one
   * helping, which is what "every city in the world that follows you and holds a
   * wonder" says.
   *
   * Read off the town's own `buildings` list rather than off `state.wonders`,
   * which is the wonders framework's own rule — the claim register is history
   * and what a wonder *pays* follows the stones — so a marvel that changes hands
   * moves this count with it.
   */
  | 'followingCitiesWithWonder'
  /**
   * Buildings of **one category** standing in following cities, world-wide —
   * The Scriptoria's faith houses.
   *
   * `buildingsOfCategory` asked of the tide instead of of the realm, and a
   * member of its own rather than a `following` flag on that count for
   * `improvedStrategicResources`' reason exactly: the two read differently on a
   * card ("per faith building", "per faith building in a city that follows
   * you") and a member each is what lets `countNoun` write the words. Which
   * shelf is `CardPaysEffect.category`, exactly as `followingWithBuilding` names
   * a row in `building`; a line naming no category counts nothing at all, which
   * is the honest answer for a question that never said which buildings rather
   * than a guard that would quietly count every roof in the world.
   *
   * A count of **buildings**, not of towns: a following city with a shrine and a
   * temple in it is two helpings, which is the whole difference between this and
   * the count above it.
   */
  | 'followingBuildingsOfCategory'
  /**
   * Citizens of **this city** who follow the religion this city follows
   * (city-scoped) — the Cathedral's Scholars' Crypt and Eternal Flame.
   *
   * The `following…` family's opposite number, and a member of its own for that
   * family's reason exactly: those five are questions about a *founder* answered
   * across the world, and this is a question about **one town** answered off its
   * own `followers` count. A city that follows nothing counts nothing, which is
   * the honest answer rather than a guard — the banner is derived from the
   * citizens (`cityReligion`), so this cannot disagree with what the town flies.
   */
  | 'followersHere'
  /**
   * **What this card has watched happen** — the growing cards' counter
   * (`docs/history/doctrine-ideas.md`, "Growing cards", ruled 2026-09-04).
   *
   * Every other member of this union is a question the board answers *now*: ask
   * it twice and it says the same thing, because the luxuries, the citizens and
   * the wonders are all still standing there to be counted. This one is the
   * opposite kind of question — it counts **occasions**, which are moments and
   * are gone — so what it reads is the tally the empire has been keeping for
   * this very card (`PlayerStatecraft.tallies`, written by
   * `recordScalingOccasion`).
   *
   * It is one member and not five because the difference between The
   * Ballad-Weavers and The Bell-Founders is *which* occasion, and an occasion is
   * an argument: `CardPaysEffect.tally` names it, exactly as `building`
   * names a building and `slot` a flavour. So a sixth growing card is a JSON row.
   *
   * The counter belongs to the **card**, not to the occasion, which is what lets
   * two cards watch one moment and each keep its own count — and it grows only
   * while the card is in a slot (the standing ruling: the bench is never
   * productive, and nothing is retroactive).
   */
  | 'tally'
  /**
   * **Hexes this empire has laid a road on** — The Long Roads', and the one
   * shape the cards pass of 2026-09-05 was allowed to add.
   *
   * Read off `Tile.road`, which is written by `layRoad` and by nothing else, so
   * the count is the *builder's* mark: a road a rival's culture has since grown
   * over is still a road this empire paved, and a road nobody paved is not a
   * road. That is deliberately not the ratified text's "inside your borders to
   * its nearest city" — a payout routed to a particular town would need a
   * second answer to "which town is nearest", and the borders move under a road
   * that does not — so the row prints what it counts and the doc's notes say
   * what it stopped saying.
   *
   * An **index sweep** over `map.tiles`, `revealedTiles`' shape exactly: four
   * thousand field reads with no address arithmetic, which is the only reading
   * a whole-map count can afford. `roadFree` hexes count — a decreed road is a
   * road, and only the *maintenance* ledger cares who is billed for it.
   */
  | 'roadHexes'
  /**
   * Buildings of **two or more categories at once** — The Long Count's science
   * *and* faith houses.
   *
   * `buildingsOfCategory` with a list where that one has a word, reading
   * `CardPaysEffect.categories`, and a member of its own rather than a
   * widening of that field for `improvedStrategicResources`' reason exactly: the
   * two read differently on a card ("per gold building", "per science or faith
   * building") and a member each is what lets `COUNT_WORDS` write the words
   * without a second table. A row naming no list counts nothing at all, which is
   * the honest answer for a question that was never asked rather than a guard
   * that would quietly count every building in the realm.
   */
  | 'buildingsOfCategories'
  /**
   * **The buildings that supply one voice** (batch R2b,
   * `docs/plans/devotion-review-2026-10-28.md`): "+2 science for each building
   * in the town that supplies faith". Which voice is `CardPaysEffect.voice`; a
   * row that names none counts nothing.
   *
   * A building supplies a voice when its category is that voice, or when its
   * package pays it: its row plus every line a card or a luxury puts on it in
   * the town, asked now (`buildingSupplies`, `explainBuildingPackage`). So
   * every faith building supplies faith, and so does a Library a card makes pay
   * faith. Counted in the town with `within: 'city'`, and across the realm
   * without it.
   *
   * One count for any voice, rather than one member a voice, because the user
   * asked for one rule (2026-10-28). The older `scienceBuildings`, which read
   * the row alone, was retired into it by batch R2d.
   */
  | 'buildingsSupplying'
  /**
   * **What this empire's books say it makes in one voice, this turn** — Horology's
   * "science equal to your empire-wide production", and the Long Count's kin.
   *
   * The one count in the union whose subject is the ledger rather than the board,
   * and it is answered by the ledger's own reading (`foldEmpireRates`,
   * `cities.ts`) rather than by a second sweep of the towns — the same bargain
   * `pays` rate strikes one shape over, widened to all six voices because a
   * periodic boon may be quoted in hammers and a rate never was.
   *
   * **It cannot feed itself**, and that is a stated cut rather than an accident:
   * while the empire's books are being computed, this count answers nothing
   * (`rateDepth` in `statecraft.ts`, `conditionDepth`'s idiom one question over).
   * A card that paid gold for the gold it makes would otherwise be a loop with no
   * answer — the share basis' first clause, at empire scale.
   *
   * Which voice is `CardPaysEffect.voice`; a row naming none counts
   * nothing.
   *
   * With `within: 'city'` it reads **the town the line is paid in** instead:
   * that town's own fold in the voice (Money at Work's "for every 4 gold it
   * makes", the ruling of 2026-12-03). The same cut applies. Upkeep and the
   * empire's own lines belong to no town, so they are not in that figure.
   */
  | 'empireYield'
  /**
   * **Order drafts this empire has rerolled while this card sat in its chair** —
   * the shrine engine of `docs/history/orders-pass-3.md` §9 ("+1🕯 on Shrines for every
   * faith roll while this Order is slotted").
   *
   * `tally`'s cousin and deliberately not a `TallyOccasion`: a tally belongs to
   * the *card* and survives the bench (`PlayerStatecraft.tallies`), and this one
   * belongs to the **chair** — the count is what this placement has watched, so
   * benching the card and slotting it again starts a new watch. That is the
   * ruling read literally ("while this Order is slotted") and it is why the
   * counter is `SlottedOrder.rerollsSeen` rather than a row of the tally table.
   *
   * **Nothing writes it yet.** The reroll verb is batch C1's
   * (`docs/fewer-things-plan.md`); the field is declared here so that batch only
   * has to increment it, and until it does this count reads nought in every
   * empire — which is the honest answer for a thing that has not happened.
   */
  | 'rerollsWhileSlotted'
  /**
   * **Other empires this seat has a live road to**, counted once each — Ibn
   * Baṭṭūṭa, whose worth is the number of courts he reached and not the number of
   * times he set out.
   *
   * `foreignTradeRoutes` counts *caravans*; this counts **partners**, and the two
   * are a member each for `internalTradeRoutes`' reason exactly: three roads to
   * one neighbour read differently on a card from three roads to three, and the
   * whole of what a card about the wider world means is the second one. The sweep
   * is `foreignTradeRoutes`' — the board's own caravans, the far end resolved
   * fresh every turn — with the partner's *owner* remembered rather than tallied,
   * so a rival that changes hands moves the count with it.
   *
   * An array of seat ids walked and searched, never a `Set`: this is an outcome,
   * and nothing in this game iterates a keyed collection for one.
   */
  | 'tradePartnerEmpires'
  /**
   * **The writ this empire is not using** — capacity less what its cities spend,
   * floored at nothing (Gracia Mendes Nasi, whose fortune was what the treasury
   * did not need).
   *
   * `EmpireCondition`'s `authorityPositive` said as a *figure* rather than as a
   * gate, and read off the same fold (`explainAuthority` through `authorityOf`),
   * so the meter's own sheet and the card's helpings cannot disagree by a point.
   * Floored at nothing because the sentence is "spare", and an empire in deficit
   * has no surplus to be paid for — a card that paid for the shortfall would be a
   * card that rewards over-reach.
   *
   * **It cannot feed itself**, and the cut is stated rather than hoped for: a row
   * paying `to: 'authority'` off this count would ask the meter for the answer it
   * is helping to compute, so while the writ is being folded this count answers
   * nothing (`meterDepth`, `rateDepth`'s idiom one meter over).
   */
  | 'authoritySurplus'
  /**
   * **Every coin this empire has ever spent buying something** — Cosimo de'
   * Medici, paid for the habit rather than for the purse.
   *
   * `bankedGold` counts what is *in* the treasury; this counts what has gone out
   * of it, and the two are a member each because they read opposite ways: a realm
   * that spends is poor by the first count and rich by this one, which is the
   * whole of what the card is about.
   *
   * Read off `Player.goldSpent` — a **record**, `clearedCamps`' reason exactly:
   * coin that has left the treasury leaves nothing on the board to sweep. It is
   * written at the seams where a *player's own act* takes gold out for a thing
   * (see that field), and nothing lowers it.
   *
   * Not `TallyOccasion`'s `goldSpent`, which is the same moment written down for a
   * different holder: a tally belongs to a **card in a chair** and grows only
   * while it sits there, and a legacy sits in no chair at all. Two records of one
   * moment, each answering the question its own holder can ask.
   */
  | 'goldSpent'
  /**
   * **How long one road is, in hexes** — Marco Polo, paid by the mile.
   *
   * The one count in this union asked of a *route* rather than of an empire or a
   * town, and it is answered only where a road is in hand: `where: 'route'`, in
   * the caravan's own fold (`routeYields.ts`), which is the module that holds
   * both ends. Every other reader answers nothing, exactly as a city-scoped count
   * answers nothing to a caller with no town.
   *
   * **The distance between the two towns, not the path the cart walks**
   * (`routeHexes`, `routes.ts`). A walked path shortens every time somebody paves
   * a hex and lengthens when a border closes, so a card written on it would pay a
   * different figure every turn for the same road and the send preview could not
   * promise what the route would earn. The distance is a fact about the pair, is
   * the figure the Trade screen can print before a caravan exists, and is the
   * same for a route running and a route being considered.
   */
  | 'routeLength'
  /**
   * **Towns of the sender, with a garrison, that this route passes**, both ends
   * included (The Caravan Guards; the user's ruling of 2026-12-16).
   *
   * A town is passed when its own hex is among the hexes the caravan walks
   * (`routeWalk`, `routes.ts`). Like `routeLength`, it is answered only where a
   * road is in hand (`cardRouteYieldLines`), and `countOf` answers 0.
   */
  | 'routeGarrisons'
  /**
   * **The citizens of the town a trade route goes to** (The Leipzig Fairs).
   * Like `routeGarrisons` it is answered only where a road is in hand
   * (`cardRouteYieldLines`), and `countOf` answers 0. A domestic route counts
   * too, and there The Lustrum doubles the citizens.
   */
  | 'destinationCitizens'
  /**
   * **Towns this empire took rather than founded** — Imperium's, whose whole
   * subject is the realm built by conquest.
   *
   * `cities` narrowed by `City.captured`, the sticky flag that says *whether
   * ever* (a town founded and lost and retaken is captured; a town raised from
   * nothing never is), and a member of its own rather than a scope on that count
   * for `improvedStrategicResources`' reason exactly: "per city" and "per
   * captured city" read differently on a card, and a member each is what lets
   * `COUNT_WORDS` write the words.
   *
   * It counts what this empire **holds now**, not what it has ever taken: a town
   * lost back is somebody else's count the turn it changes hands, which is what
   * "each captured city you hold" says and the only reading a card about an
   * empire's extent could honestly have.
   */
  | 'capturedCities'
  /**
   * **The realm's single great houses** — The Royal Society's, and the count
   * `CityScope`'s `hasEmpireBuilding` pays per house rather than per town.
   *
   * `wonders` one class over: that count reads the class the *world* allows one
   * of and this reads the class a *realm* allows one of
   * (`BuildingDef.oncePerEmpire`, the marker `oneOfAKind` has always divided the
   * two building walks on). Two counts because the two read differently on a
   * card, and because the same town may hold one of each.
   *
   * A count of **buildings**, and by construction also a count of the rows this
   * empire has finished: one per kind is all there can ever be. Narrowed to one
   * town by `within: 'city'`, `wonders`' own narrowing and for its reason — the
   * same sweep, asked of different ground. Read off the towns' own `buildings`
   * lists, so pay follows the stones exactly as a wonder's does and a captured
   * Forum is its captor's from the turn the town changes hands.
   */
  | 'empireBuildings'
  /**
   * **Different kinds of strategic seam this empire can draw on** — The Assay's,
   * and the first of the five *distinct-kind* counts (D2b).
   *
   * `improvedStrategicResources` counts *seams* and this counts **kinds**, which
   * is the pair `uniqueLuxuries` and `luxuryCopies` already are one resource
   * class over — and a member each for that pair's reason: "per improved
   * strategic resource" and "per different kind of strategic deposit" read
   * differently on a card, and the second is the sentence a card about breadth
   * means. Answered by `controlledResources(…, 'strategic')`, the same reading
   * `uniqueLuxuries` takes, so the two resource classes cannot disagree about
   * what "controlled" means.
   *
   * **Access, not ownership**: a seam a card cannot name pays nothing anywhere
   * (`resourceIsVisibleTo`), and that reading is inside the sweep rather than
   * beside it.
   */
  | 'uniqueStrategicResources'
  /**
   * **Different kinds of wild ground this town's citizens work** (city-scoped) —
   * The Naturalists', who are paid for the variety and not for the acreage.
   *
   * `workedTilesInCity`'s shape with the *kinds* counted instead of the hexes:
   * `City.workedTiles`, the city centre excluded as the assigner counts them,
   * keeping each distinct `Tile.feature` once. Bare ground counts nothing at all
   * — `'none'` is the table's empty value rather than a kind of wild, and open
   * plain is the absence of a feature rather than one more of them.
   *
   * A member of its own rather than a flag on `workedTilesInCity`, for
   * `workedUnimprovedTiles`' reason exactly: the two read differently on a card
   * and a member each is what lets the words be written.
   */
  | 'distinctWorkedFeatures'
  /**
   * **Different kinds of great-person work this town's citizens stand on**
   * (city-scoped) — The Great Exhibition's, and The Academy Quarter's.
   *
   * `distinctWorkedFeatures`' twin one layer of the ground up: the same walk of
   * `City.workedTiles`, keeping each distinct `Tile.improvement` once and only
   * where the improvement table marks it a great person's
   * (`ImprovementDef.greatPerson`, presence is the marker — the very declaration
   * `TileCondition`'s `greatWork` reads). So the sixth work added the day a great
   * admiral lands joins every card written on this for free.
   *
   * `CityScope`'s `workingGreatWork` is the predicate over the same ground and
   * stays its own member: that one admits a town for working any, and this pays
   * per *kind*, which is the whole difference The Great Exhibition's two clauses
   * are made of.
   */
  | 'distinctWorkedGreatWorks'
  /**
   * **Different shelves of building this town has raised** (city-scoped) — The
   * Complete Court's, paid for the breadth of what a capital keeps.
   *
   * `buildingsInCity` counts the roofs and this counts the **kinds of roof**:
   * the town's own `buildings` list, keeping each distinct `BuildingDef.category`
   * once. Wonders and empire buildings are in it, exactly as they are in
   * `buildingsInCity`, because a marvel is a building and the court is paid for
   * what the town has raised.
   *
   * The shelf is the data's own word, so a category added to the table widens
   * every card written on this without an edit here — `buildingsOfCategory`'s
   * bargain, counted the other way round.
   */
  | 'distinctBuildingCategories'
  /**
   * **Different great-person families whose legacy this empire still holds** —
   * The Living Canon's, and The Inherited School's.
   *
   * The distinct-kind reading of `Player.legacies`, which is the register a
   * spent great person leaves behind (`LegacyRecord`, revoked by **marking**).
   * A revoked legacy is not held, which is the whole meaning of the mark, so the
   * count falls the turn one is revoked and a card written on it cannot be
   * farmed by a legacy the realm no longer keeps.
   *
   * **Families, not legacies**: three scholars leave three legacies and one
   * family, and "the variety of legacies you hold" is a sentence about the five
   * families rather than about the roster. `greatPeopleCalled` is the other
   * count of the same people and stays its own member — that one counts how many
   * were ever picked and this counts how many kinds still pay.
   */
  | 'legacyFamilies'
  /**
   * **Shelves this empire's towns have opened** — The Chronicle of Works', one
   * line for every time a town raised its first building of a kind.
   *
   * The first count in the union answered off `GameState.firsts` rather than off
   * the board or off a card's own books, and that is the whole of what the
   * ledger is for: "a culture building you complete **for the first time** in a
   * city" is a fact about what has already happened, and nothing standing
   * anywhere can be asked it — a town that raised a Monument and lost it to a
   * conqueror still opened the shelf.
   *
   * Narrowed by `CardPaysEffect.category` to one shelf, exactly as
   * `buildingsOfCategory` is and for its reason: "per culture building" and "per
   * faith building" are one entry in the words. A row naming no category counts
   * every shelf every town has opened, which is the honest reading of an unnamed
   * argument rather than a guard.
   *
   * It is **never** narrowed by `within: 'city'`: the record is the realm's, the
   * card is paid in the capital, and a line paid per town would count the same
   * chronicle once in every town that has one.
   */
  | 'firstBuildingsInCity'
  /**
   * **Foreign towns this empire's faith reached first** — The Living Hymnal's.
   *
   * `firstBuildingShelves`' sibling, off the same ledger and a member of its own
   * for that count's reason: the two read differently on a card and a member
   * each is what lets the words say so. A *foreign* town, decided where the
   * record is written (`bankPressure`) and never re-derived here — a town
   * converted while it was somebody else's and taken a decade later is still a
   * verse the hymnal wrote first.
   */
  | 'firstConversions'
  /**
   * **Hexes inside this empire's borders that satisfy `CardPaysEffect.tile`** —
   * Ore Caravans' mines, Luxury Caravans' luxury seams, The Customs Houses'
   * works (batch C2).
   *
   * The first count asked of the *ground* rather than of the towns, the army or
   * the ledger, and it takes a whole `TileCondition` rather than being three
   * members because those three cards count three different facts about a hex:
   * what is built on it, what is buried in it, and which work stands there. The
   * condition vocabulary already says all three, and `perNeighbour` took the
   * same bargain one scale down — "beside a forest" and "beside an unimproved
   * forest" are one field with a different condition.
   *
   * **Ownership, not labour.** The sweep is `ownedTiles`, the one town walk, so
   * a mine nobody is working is still a mine the town has dug — the sheet's own
   * rule for this line (*"mine adjacency and origin-city mine counts do not
   * require every counted mine to be worked"*, `docs/decks/commerce.md`), and
   * the opposite reading from `workedHills` and `workedTilesInCity`, which count
   * citizens at work.
   *
   * Empire-wide by default and narrowed to one town by `within: 'city'`, the
   * narrowing `improvedBonusResources` and `wonders` already take. A row naming
   * no condition counts nothing, which is the honest answer for a question that
   * never said which hexes.
   */
  | 'tilesInBorders'
  /**
   * **Other empires this seat has met** — Travellers' Letters, whose news
   * travels with the cargo.
   *
   * `Player.metSeats`, the permanent register written by `recordMeetings`
   * (`visibility.ts`) the first time this seat sees a piece or a hex of
   * somebody else's. Read off the register rather than through
   * `hasMetSeat` (`diplomacy.ts`) because that module imports this one: the
   * derived clauses under the register only exist to backfill saves written
   * before it, and the schema has moved far past them.
   *
   * The wild is never in the register and is filtered out again here, so a
   * raider under your eye is nobody's acquaintance. Nothing lowers the count —
   * an empire you met and then destroyed is still an empire you met — which is
   * what makes the card's "no cap" safe to write.
   */
  | 'empiresMet'
  /**
   * **Luxuries this empire holds a monopoly on** — The Monopoly (Commerce,
   * Tier III): a luxury it holds (deals included) that no other real empire
   * holds a single copy of (the net `resourceCopies` figure). The one count that
   * reads other empires' holdings, and it reads only whether each holds the good
   * at all. Until batch DS4 the empire also needed three or more copies.
   */
  | 'monopolyLuxuries'
  /** This empire's towns **keeping a rite** right now — The Priest-Astronomers. */
  | 'citiesKeepingRite'
  /**
   * **Guildsmen** (Scientific batch S2, feature A, The Scholars' Guild): the
   * citizens in the trades (`City.specialists`, which the `guilds` phase
   * fills). The row's `family` narrows the count to one trade; absent counts
   * every trade. Empire-wide by default, and narrowed to the town the line is
   * paid in by `within: 'city'`.
   */
  | 'guildsmen'
  /**
   * **The lead** (Scientific batch S3, feature B, The Secret Arts): the
   * technologies this empire knows that no empire it has met knows, its
   * charter technologies included. Zero while it has met nobody (the
   * triage's reading 18). Read through `techLead` (`rivals.ts`).
   */
  | 'techLead'
  /**
   * **The gap** (Scientific batch S3, feature B, the shared Books from the
   * Ships): the technologies an empire this one has met knows and this one
   * does not, their charter technologies left out (the triage's reading 2).
   * Read through `techGap` (`rivals.ts`).
   *
   * On a trade route it is asked of the empire that owns the town at the far
   * end, because the books come from that empire's ships. Anywhere else it is
   * asked of every met empire together, each technology counted once.
   */
  | 'techGap'
  /**
   * The gods and beliefs this empire holds (The Creed). Since Devotion batch
   * DV3 (the triage's reading 16) it counts the empire's own gods
   * (`Player.pantheon.beliefs`), and the follower and enhancer beliefs of the
   * religions it is paid by (`heldReligions`). So two gods count before a
   * religion is founded. A captured holy city adds its religion's follower and
   * enhancer beliefs, and not the gods of the empire that founded it.
   */
  | 'beliefsHeld'
  /**
   * Turns since the oldest religion this empire is paid by was founded —
   * The Apostolic Succession. Zero for an empire paid by none.
   */
  | 'turnsSinceFounded'
  /**
   * **The faith this empire has spent this game** (Devotion batch DV3, The
   * Book of Life; the triage's reading 13). Read off `Player.faithSpent`, a
   * record that `spendFaith` (`state.ts`) raises wherever faith leaves the
   * bank: purchases, contributions to a build, rites, rerolls, the gods the
   * ladder buys and great-person drafts bought with faith. It is
   * `goldSpent`'s twin for the other bank. Nothing lowers it.
   */
  | 'faithSpent'
  /**
   * **How far the town's current build has come, in tenths** (Devotion batch
   * DV3, the shared The Rising Nave; the triage's reading 18). The hammers in
   * the town's basket against the cost of the front row of its queue, times
   * ten, rounded down, and at most ten. A town with an empty queue, or a
   * project at the front, counts nothing. It is asked only of a town, so it is
   * on `CITY_SCOPED_COUNTS`.
   */
  | 'frontRowTenths'
  /**
   * **Every Order this empire holds, seated or not** (Magisterial batch MG4,
   * The Universal Library; the triage's reading 7). It is the length of the
   * collection (`PlayerStatecraft.orders`), so boons, charters and fulfilled
   * commissions count, and a card counts itself. Doctrines and malices are
   * not kept in the collection, so they do not count. Read through
   * `ordersHeldCount` (`statecraft/evaluator.ts`), which the commission
   * figure of the same name reads too (Commission: The Roll of the Senate),
   * so the card and the goal cannot disagree.
   */
  | 'ordersHeld'
  /**
   * **The different decks among the Orders this empire holds** (Magisterial
   * batch MG4, The Polymath's Study and the shared Travelling Players; the
   * triage's reading 8). Each Order adds every deck its row names, so a card
   * that two decks share counts for both. The cards that name no deck count
   * together as one more deck. With `CardPaysEffect.seated` only the Orders in
   * chairs count (Travelling Players); without it every Order held counts
   * (The Polymath's Study). Read through `decksHeldCount`.
   */
  | 'decksHeld'
  /**
   * **The Doctrines this empire holds** (Magisterial batch MG7, The
   * Pandects; the triage's reading 20). The length of
   * `PlayerStatecraft.doctrines`: every Doctrine taken, of any deck. A
   * Doctrine is held for the whole game, so the count never falls.
   */
  | 'doctrinesHeld'
  /**
   * **The censuses this empire has led** (Doctrine batch DT13, The Censors),
   * read from `state.census.taken`. A seat tally cannot serve, because
   * `recordScalingOccasion` tallies seated Orders only and a Doctrine has no
   * chair.
   *
   * `CardPaysEffect.sinceDoctrine` leaves out the censuses led before the seat
   * took that Doctrine. `within: 'city'` makes the count a town's question, so
   * the happiness walk (`cardHappiness`) pays each town once for each census.
   * With no town in hand it then answers nought, as `publicWorks` does.
   */
  | 'censusesLed'
  /**
   * **The other towns of this empire within a range of this town** (the
   * Expansionist build of 2026-12-18, The Daughter Towns). A town's question,
   * so it needs a town. The range is the row's `range`, lengthened by the
   * empire's `townRangeReach` rules (`townsInRange`). The town itself never
   * counts.
   */
  | 'townsInRange'
  /**
   * **The other towns within a range of this town that hold the row's
   * `building`** (The Ever-Normal Granaries). One for each such town, as
   * `buildingsOfKind` counts one for each town. The same range as
   * `townsInRange`. The town itself never counts.
   */
  | 'buildingsInRange'
  /**
   * **The different kinds of public work in this town and in the other towns
   * within a range of it** (The Travelling Masons). A kind is a public work
   * building, or the mill pond, as `publicWorkKindsInTown` reads a town. The
   * same range as `townsInRange`.
   */
  | 'publicWorkKindsInRange'
  /**
   * **The different kinds of improvement on the hexes this town works** (The
   * Three-Field System). A kind is the improvement row; a hex with no work
   * counts nothing. The town centre is not a worked hex.
   */
  | 'distinctWorkedImprovements'
  /**
   * **How many hexes this town stands from the capital** (The Planted Towns),
   * the shortest distance on the map from centre to centre. Nought in the
   * capital and in an empire with no capital.
   */
  | 'hexesFromCapital'
  /**
   * **The ranks held by the units in this town**, added up (the deck rework of
   * 2026-12-24: The Soldier-Scholars, Commission: The Winter Quarters). A new
   * unit holds none, a Veteran one and an Elite two (`ranksHeld`). A town's
   * question, through the one garrison sweep.
   */
  | 'garrisonRanks'
  /**
   * **A share of the strength of each unit in this town's garrison**, added up
   * (The Legion Workshops). The row's `strengthShare` divides each unit's base
   * strength, and each unit's part is rounded down.
   */
  | 'garrisonStrength'
  /** **The alliances this empire holds** (`Pact.alliance`, The Heqin). */
  | 'alliances'
  /**
   * **The quests this empire has completed for independent towns** in this game
   * (`Player.questsCompleted`, The Amphictyony).
   */
  | 'questsCompleted'
  /**
   * **Every envoy this empire has**, over all the independent towns
   * (`envoysIn`, The Resident Envoys). It counts what The Proxenoi adds.
   */
  | 'envoys'
  /** **The empires this one is friends with** (`pactsOf`, The Guest-Friends). An ally is a friend too. */
  | 'friends'
  /** **The independent towns this empire is the patron of** (`patronages`, The Tribute Bearers). */
  | 'patronTowns'
  /**
   * **The other empires' and independent towns that hold an open mission of
   * this empire** (The Mission Gardens). A mission in a town of its own does
   * not count, and neither does one that has not opened yet. Each town once.
   */
  | 'missionsAbroad'
  /**
   * **The religious pressure this town feels this turn from the religions this
   * empire holds** (Pentecost), read off `explainPressure`, the list the tide
   * is banked from. A town's question.
   */
  | 'pressureFelt';

/**
 * **The ledgers of what an empire did first.** Each is one `GameState.firsts`
 * record kind, written once and never again (`markFirst`, `state.ts`).
 *
 * A first is a **contention**, which is why the ledger is a list on the state
 * and not a derived reading: two empires may finish the same technology on the
 * same turn, and one of them was first. The rule is the codebase's standing one
 * — log order within a turn, sweep order within a phase — and it is stated on
 * `markFirst` itself, which is the only writer.
 *
 * A record is a **fact with a turn on it, never a countdown** (`TimedEffect`'s
 * discipline, and `SlottedOrder.sealedUntil`'s): nothing prunes this list and
 * nothing ticks it down. It is read two ways — a windfall rider asks whether
 * *this* occasion was a first (`CardWindfallRiderEffect.first`), and a count
 * asks how many of a kind an empire has written.
 */
export type FirstKind =
  /**
   * A town's **first building of a shelf** — Master Masons' guild, paid for the
   * wall that had no wall before it. Keyed on the town and the
   * `BuildingCategory`, so a second Monument in a second town is a second
   * record and a Monument and a Festival Court in one town are one.
   *
   * The town, and not the realm, because that is the sentence the cards make:
   * *"completing a culture building for the first time in a city"*. Its sibling
   * below is the same question asked of the whole empire.
   *
   * Since batch DS7 Master Masons asks no ledger. The retired Master Workshops
   * still asks this one, and a save may hold it, so the kind stays.
   */
  | 'buildingInCity'
  /**
   * The realm's **first building of a row** — Learned Commissions', paid once
   * for each kind of great house the empire ever finishes. Keyed on the
   * `BuildingId` alone, so the first Forum anywhere is the record and the second
   * is not.
   */
  | 'buildingKind'
  /**
   * A town's **first purchase of a building** — Civic Receipts', paid for the
   * roof the town paid for rather than built. Keyed on the town alone: the card
   * is about a town learning to buy, not about which building it bought.
   */
  | 'purchaseInCity'
  /**
   * A **foreign town this empire's faith reached first** — The Living Hymnal's
   * verses. Keyed on the town, and written for the founder of the faith that
   * took the majority (`religionFounder`, so pay follows the stones).
   */
  | 'conversion'
  /**
   * **The world's first** completion of a technology — The Patent Rolls'.
   *
   * The one ledger in this union whose key is not an empire's own: it is written
   * against the world, so the second empire to finish Bronze Working writes
   * nothing and the card pays nobody twice. `markFirst`'s `world` reading, and
   * the contention rule above is what settles a tie.
   */
  | 'techWorld';

/** Every first-of-a-kind ledger, for the register that pins the seams. */
export const FIRST_KINDS: readonly FirstKind[] = [
  'buildingInCity',
  'buildingKind',
  'purchaseInCity',
  'conversion',
  'techWorld',
];

/** The ledgers whose key is the **world's**, not one empire's. See `markFirst`. */
export const WORLD_FIRST_KINDS: readonly FirstKind[] = ['techWorld'];

/**
 * The moments a growing card can be counting. See `CountKind`'s `tally`.
 *
 * A **separate, small union** rather than a reuse of `WindfallOccasion`, and the
 * distinction is the one that matters here: a windfall occasion pays *at* the
 * moment, out of the empire's own cards, and a tally occasion is only ever
 * written down. Some of these have no windfall twin at all (a wonder finished by
 * somebody else is nobody's windfall), and some windfall occasions would be
 * nonsense to count. Two vocabularies, each closed, each read in one place.
 */
export type TallyOccasion =
  | 'commissionMet'
  | 'buildingPurchased'
  | 'citizenSpent'
  | 'pillageTrader'
  /** An explicit Order seating; automatic council rearrangements do not count. */
  | 'orderSeated'
  /** A draft was rerolled while the card was seated. */
  | 'draftRerolled'
  | 'orderGained'
  | 'greatPersonGained'
  /** A barbarian unit killed in battle — The Ballad-Weavers. */
  | 'barbarianKill'
  /**
   * A wonder finished **anywhere in the world**, by anybody — The Bell-Founders.
   *
   * The one occasion in this union whose subject is not the empire counting it,
   * and the reason the design allows exactly one such card: jealousy pays, and a
   * deck of world-watchers would play itself.
   */
  | 'wonderAnywhere'
  /**
   * A great person spent on a work or a boon — The Reliquary Rolls. A work
   * carries the improvement it laid (`TallyFacts.improvement`, Dominion batch
   * D11), which Commission: The Border Fortress's floor reads.
   */
  | 'greatPersonSpent'
  /**
   * One of this empire's own units **died in battle** — The Chroniclers of the
   * Fallen.
   *
   * Battle, and deliberately not every way a piece can leave the board: it is
   * fired from the one seam that already means "somebody's soldier fell", the
   * `death` battle rider, so a disbanded worker and a starved-out garrison are
   * not deaths a chronicler writes down. That is the honest reading of "one of
   * your units dies" and it is also the only one with a single hook.
   */
  | 'unitLost'
  /**
   * Gold paid out of the treasury by the **purchase verb** — The Almoners' Book.
   *
   * The amount is the coin itself rather than one, which is what
   * `recordScalingOccasion`'s `amount` is for: the tally holds the raw sum spent
   * and the card's `per` divides it, so the remainder is kept by the counter
   * instead of being rounded away a purchase at a time.
   *
   * `purchaseItemAt` and nowhere else — the verb whose whole name is *purchase*.
   * Buying a hex, recruiting a great person and paying a payroll all spend gold
   * and none of them is a purchase in the sense the card's face uses the word.
   */
  | 'goldSpent'
  /**
   * Gold spent buying **buildings** (the user's proposal of 2026-12-16). The
   * amount is the coin, as for `goldSpent`, and it is written beside it in
   * `purchaseItemAt` when the thing bought is a building.
   */
  | 'goldSpentOnBuildings'
  /**
   * A unit of **somebody else's** killed in battle — The War Chronicle.
   *
   * `barbarianKill`'s unnarrowed twin and a member of its own rather than an
   * argument on it, for `improvedStrategicResources`' reason one union over: the
   * two read differently on a card ("per barbarian you have killed", "per unit
   * you have killed") and a member each is what lets `TALLY_WORDS` say so. Both
   * are written at one seam (`payBattleRiders`, the `kill` occasion) and a kill
   * against the wild therefore raises **both** counters — two cards watching two
   * different questions about one moment, which is exactly what the pair is for.
   */
  | 'unitKilled'
  /**
   * A unit **trained** — The Muster Rolls, and the ratified text's *"purchases
   * do not count"*.
   *
   * Written in `realiseItem`'s unit path, the one routine that means "the city
   * now has the thing", and narrowed there by the two facts that routine is the
   * only thing holding: a piece bought at the till (`RealiseOptions.bought`) and
   * a piece handed over free (`options.free`, Camp Followers' stray) were not
   * trained. That is the same clause the escalation ladder already reads two
   * lines away, said once more rather than derived from the board — a moment
   * later a bought spearman and a hammered one are one spearman.
   *
   * It is deliberately **not** `WindfallOccasion`'s `unitCompletion`, which
   * fires for a bought unit on purpose (Rites of Passage is one row and pays
   * once). Two vocabularies, two readings, each closed.
   */
  | 'unitTrained'
  /**
   * A barbarian camp **burnt out** — The Pacified Marches.
   *
   * `CountKind`'s `clearedCamps` written into a chair: that count is the
   * lifetime record on `Player.campsCleared` and this is the same moment counted
   * by whichever slotted Order was watching, so a card that pays for a border
   * pacified *since it was seated* can say so. The pair is `goldSpent`'s
   * exactly — one deed, two counters, because a card in a chair and a record on
   * the player answer different questions.
   */
  | 'campCleared'
  /**
   * A city **taken by force** — Commission: Take the City and Commission: The
   * Grand Campaign. Written in `captureCity` (`combat.ts`), the one seam a
   * town is taken in battle, so a town handed over in a treaty is not counted.
   */
  | 'cityCaptured'
  /**
   * A city taken by force that held a world wonder or was another empire's
   * original capital — Commission: The Captured Marvel. Written beside
   * `cityCaptured`, from facts read before the town changed hands.
   */
  | 'wonderOrCapitalCaptured'
  /**
   * A hex **claimed** by an outpost (`claimGroundForWork`, `improvements.ts`),
   * by clearing a camp (`claimClearedCampGround`, `camps.ts`) or by buying it
   * (`purchaseTileAt`): The Wide Country's goal (the triage's reading 35). Each
   * moment counts the hexes it claimed. A town's border growth and the other
   * claims do not count. It was `hexBought`, buying alone, before Expansionist
   * batch E4.
   */
  | 'hexClaimed'
  /**
   * A **season** started in one of this empire's towns: The Founding Vows and
   * The Rogations. Since Devotion batch DV4 (the triage's reading 9) it is
   * raised at the moments the `rite` occasion is paid: a rite with no `atOnce`
   * started in a town, and a prophet's rite over the realm once in each town
   * it reaches. The Votive Offering and the Restoring of the Host do not raise
   * it.
   */
  | 'riteStarted'
  /**
   * A foreign town turned to a religion this empire is paid by — The Mission.
   * Written where the first-conversion record is written, on every conversion.
   */
  | 'foreignCityConverted'
  /**
   * One of this empire's units **earned a rank** — The Campaign Annals
   * (Dominion batch D1). Written in `settleRanksEarned` (`cities.ts`), once for
   * each rank, so a unit that goes from nothing to Elite in one step counts
   * twice. The same moment as `WindfallOccasion`'s `rankEarned` and the
   * lifetime record `Player.ranksEarned`: a card in a chair, a card that pays
   * on the moment and a card that reads the record each ask their own question
   * about it. Since Dominion batch D11 each rank is written on its own and
   * carries the rank reached (`TallyFacts.rank`), which Commission: The Chosen
   * Men's floor reads.
   */
  | 'rankEarned'
  /**
   * One of this empire's units **pillaged a hex** — The Captive Craftsmen
   * (Dominion batch D3). Written in `pillageAt` (`improvements.ts`), once for
   * each hex, so a raid that also tears up the works beside it (The Horde)
   * counts every hex it burnt. The wild keeps no tally.
   */
  | 'hexPillaged'
  /**
   * This empire **gained a unit**: trained, bought, raised free by a card or a
   * muster, or levied as a conscript (Dominion batch D5, The Gathering Host;
   * the user's ruling that conscripts count as gained). Written in
   * `realiseItem` (`cities.ts`) for every unit it brings into being. A unit
   * taken from someone else is not gained, and neither is a great person.
   *
   * Since Dominion batch D12 no live card reads it: The Gathering Host counts
   * `militaryGained` instead. It stays hooked, with its meaning, for a later
   * card (the triage's reading 20).
   */
  | 'unitGained'
  /**
   * This empire **gained a land military unit** (`category: 'military'`, as
   * Rites of Passage reads it), in any of the ways `unitGained` counts, a
   * levied conscript included. A ship does not count (Dominion batch D12, The
   * Gathering Host; the triage's reading 20). Written in `realiseItem` beside
   * `unitGained`.
   */
  | 'militaryGained'
  /**
   * A **war this empire was in ended**: by a peace both sides signed, or by the
   * other empire's destruction while the war stood (Dominion batch D6,
   * Commission: A Victor's Peace; the triage's reading 31). Written by
   * `settlePeacePair` (`diplomacy.ts`) for both sides and by
   * `updateElimination` (`combat.ts`) for each empire at war with the one
   * destroyed. It carries `TallyFacts.townsTaken`, the towns this empire took
   * from the other in that war and still holds.
   */
  | 'warEnded'
  /**
   * One of this empire's towns **grew past the most citizens it has ever
   * had**: The Grain Census (Expansionist batch E2). Written in
   * `settleSizeRecord` (`cities.ts`), once for each new size, so a town that
   * gains two citizens above its record at once counts twice.
   *
   * This is the growth counter the design doc asks for. Its standing clause
   * says that rewards for natural growth count only growth beyond a town's
   * largest size (`docs/six-decks-first-cut.md`, the Expansionist and
   * Magisterial convention blocks), and `City.largestSize` is that size. A
   * citizen that a levy took and that the town regrows is not counted again.
   */
  | 'sizeRecord'
  /**
   * One of this empire's towns **finished a public work**
   * (`BuildingDef.publicWork`): The Aediles (Expansionist batch E11; the
   * triage's reading 29). Written in `realiseItem` (`cities.ts`), the one
   * routine that means "the town now has the building", so a public work
   * built with hammers, bought, or granted by a completion counts the same.
   * A town taken with its public works passes through no such routine, so a
   * captured Granary adds nothing.
   */
  | 'improvementBuilt'
  | 'uniqueImprovementBuilt'
  | 'publicWorkCompleted'
  /** An ordinary building enters a town through queue completion or purchase. */
  | 'buildingCompleted'
  /**
   * This empire **completed a technology** (Scientific batch S6, The
   * Astronomical Diaries). Written in `settleResearch` (`tech.ts`), the one
   * completion routine, so a technology finished by a turn's science and one
   * finished by a grant count the same. A charter technology counts too. The
   * moment carries the technology (`TallyFacts.tech`), which a commission's
   * `tech` floor reads (batch S9, The Great Instrument). Under The Age of
   * Reason (`MetaRuleId`'s `techCountsTwice`) each completion counts twice.
   */
  | 'techCompleted'
  /**
   * This empire **completed a charter technology** (Scientific batch S6, The
   * Royal Charter Commission). Written beside `techCompleted`, for a row that
   * carries `TechDef.charter`, and counted twice under The Age of Reason in
   * the same way.
   */
  | 'charterTechCompleted'
  /**
   * This empire **bought something with gold** (batch R1, The Strongbox: the
   * user's ruling of 2026-11-11, "one moment fires for each purchase made
   * with gold, of any kind"). Written once for each purchase by `buyWithGold`
   * (`state.ts`), the one subtraction a purchase with gold goes through. It
   * counts:
   *
   *   · a unit or a building bought at a town's purchase counter
   *     (`purchaseItemAt`);
   *   · a hex bought (`purchaseTileAt`);
   *   · a trade route hired (`applyBuyRoute`);
   *   · a great-person draft bought (`chargeBank`).
   *
   * Gold given toward a build (`contributeAt`) buys nothing outright, so it
   * is not a purchase and is not counted. Neither is a unit upgrade, which
   * nobody orders, nor gold handed over at the diplomacy table. A purchase
   * with faith or culture is not counted.
   *
   * It replaces the `treasuryHeld` moment (a turn ended with at least 300
   * gold), which The Strongbox read until batch R1.
   */
  | 'goldPurchase'
  | 'faithPurchase'
  /**
   * **A town of this empire held a city project** (the deck rework of
   * 2026-12-24, The Proceedings): it finished one, or a great person's act held
   * one there. An act that reaches five towns is five moments, one for each
   * town. Written in `announceProjectHeld` (`cities.ts`). The moment carries
   * the project (`TallyFacts.project`), which a row's `project` narrows.
   */
  | 'projectHeld'
  /**
   * This empire **claimed a discovery** (Commission: The Road to Punt).
   * Written in `claimDiscoveryAt` (`discoveries.ts`), the one claim.
   */
  | 'discoveryClaimed'
  /**
   * This empire **completed a world wonder** in one of its towns (Magisterial
   * batch MG4, Commission: The Eighth Wonder; the triage's readings 3 and 4).
   * Written in `claimWonderFor` (`cities.ts`) beside `wonderAnywhere`, for the
   * town's owner alone, so a wonder built, bought or granted counts the same.
   * A captured wonder passes through no claim, so it does not count, and the
   * Magnum Opus is not a wonder. The moment carries the town
   * (`TallyFacts.cityId`).
   */
  | 'wonderCompleted'
  /**
   * **Production this empire put into a world wonder or the Magnum Opus**
   * (Magisterial batch MG4, Commission: The Wonder of the Age; the triage's
   * reading 35). The amount is the production itself. Written in
   * `collectYields` (`yields/empire.ts`), the one place a town's production
   * for the turn goes into its basket, when the front row of the town's queue
   * is a world wonder or the Opus. A lump of production from a windfall, a
   * purchase or a refund is not written. It is counted when it goes in, so
   * production in a wonder that a rival finishes first still counts.
   */
  | 'wonderProduction';
// There is still no bare "a town grew" counter, and there should not be one:
// it would pay twice for a citizen that a levy took and the fields gave back.
// `sizeRecord` above is the counter the design doc's clause allows.

/** Every tally occasion, for the register test that pins the hooks. */
export const TALLY_OCCASIONS: readonly TallyOccasion[] = [
  'commissionMet', 'buildingPurchased', 'citizenSpent', 'pillageTrader',
  'orderSeated',
  'draftRerolled',
  'orderGained',
  'greatPersonGained',
  'barbarianKill',
  'wonderAnywhere',
  'greatPersonSpent',
  'unitLost',
  'goldSpent',
  'goldSpentOnBuildings',
  'unitKilled',
  'unitTrained',
  'campCleared',
  'cityCaptured',
  'wonderOrCapitalCaptured',
  'hexClaimed',
  'riteStarted',
  'foreignCityConverted',
  'rankEarned',
  'hexPillaged',
  'unitGained',
  'militaryGained',
  'warEnded',
  'sizeRecord',
  'improvementBuilt', 'uniqueImprovementBuilt',
  'publicWorkCompleted',
  'buildingCompleted',
  'techCompleted',
  'charterTechCompleted',
  'goldPurchase',
  'faithPurchase',
  'projectHeld',
  'discoveryClaimed',
  'wonderCompleted',
  'wonderProduction',
];

/** What a `pays` rate reads. A *rate* or a meter standing, never a bank. */
export type RateSource =
  /** Faith the empire banked this turn. */
  | 'faithPerTurn'
  /**
   * Faith **the capital** banked this turn — Theocracy's tithe of the temple
   * city ("10% of your capital's faith is gained as science and culture").
   *
   * `faithPerTurn` narrowed to one town, and a source of its own rather than a
   * scope on the shape for `CityScope`'s stated reason: a rate is a fact about
   * the empire's *books*, and the two questions ("what did I bank", "what did
   * the capital bank") are two readings of the calendar, each in the shape its
   * cards want. Handed in by `collectYields`, which has just computed the
   * capital's total, exactly as the empire-wide rates are.
   */
  | 'capitalFaithPerTurn'
  /**
   * Faith banked this turn by the towns that **keep this empire's faith** —
   * Cuius Regio's, *cuius regio, eius religio*: whose realm, his religion.
   *
   * `capitalFaithPerTurn`'s sibling one congregation wider, and a source of its
   * own for that member's reason exactly: a rate is a fact about the empire's
   * books, and "what did my faithful towns bank" is a third reading of the
   * calendar beside "what did I bank" and "what did the capital bank". Summed
   * off the same sweep `collectYields` is already making, over the towns this
   * empire owns whose derived `cityReligion` is one of the faiths it is paid by
   * (`heldReligions` — the holy city's, so a conquered shrine moves the sentence
   * with it), so nothing here can disagree with the banner a town flies.
   */
  | 'followingFaithPerTurn'
  /** Culture the empire banked this turn. */
  | 'culturePerTurn'
  /** Gold the empire banked this turn. */
  | 'goldPerTurn'
  /** Science the empire gains per turn. */
  | 'sciencePerTurn'
  | 'renownPerTurn'
  /** The happiness meter, counted only while positive. */
  | 'happiness'
  /** The authority meter, counted only while positive. */
  | 'authority';

// --- the rules a card may bend ----------------------------------------------

/**
 * A named percentage on one *rule* of the simulation.
 *
 * `resourceData.ts`'s `ResourceRule` with three more members, and the three are
 * the reason it is a separate union rather than a reuse: a luxury cannot make
 * land cheaper or borders faster, and a card can. Each has exactly one consumer.
 */
export type CardRule =
  | 'defeatedShipJoins'
  /** What a citizen demands (`happinessDemand`). */
  | 'happinessDemand'
  /**
   * **How fast a town in unrest is pacified**: The Satraps' "twice as fast" in
   * garrisoned towns (Dominion batch D4). A positive percentage is faster. It
   * is read in `explainPacification` (`unrest.ts`) as one labelled line for
   * each card: that percentage of the town's other lines.
   */
  | 'pacificationRate'
  /** What the next border tile costs (`borderCostFor`). */
  | 'borderCost'
  /** What a city keeps of its basket on growing (`growthCarryover`). */
  | 'growthCarryover'
  /** What a tile costs to buy (`tilePurchasePrice`). */
  | 'tilePurchase'
  /** How fast the border basket fills (`borderGrowth`). */
  | 'borderCulture'
  /** What a settler costs in hammers (`unitProductionCost`). */
  | 'settlerCost'
  /**
   * How much of a city's food **surplus** reaches its basket (`growthSurplus`).
   *
   * The Hanging Gardens' channel, and the seventh rule for the reason the other
   * six are rules: growth is not a yield. Entry XIV.D.4 keeps the surplus in a
   * channel of its own with its own fold, so a percentage on it is neither a
   * city-stage nor a global-stage percentage on food — it is a different rule
   * with a different consumer, and the meters' stifle already sums into exactly
   * this figure.
   */
  | 'growthSurplus'
  /**
   * **How fast a town's guild bar fills** (Expansionist batch E10, The
   * Burghers: half again as fast in towns of twelve citizens or more; the
   * triage's reading 28). A positive percentage is faster. It is read in
   * `explainGuildInflow` (`guilds.ts`) as one labelled line for each card:
   * that percentage of the town's other lines. The row's scope is asked of the
   * town. The share cap and the renown-building gate do not change.
   */
  | 'guildInflow'
  /**
   * What this empire's army costs it every turn (`unitUpkeepTotal`).
   *
   * The eighth rule, and it exists because there is finally something to
   * discount: Tyranny's "30% less maintenance cost for units" and The Standing
   * Army's "units cost no upkeep" were both `deferred` on their rows with the
   * note *"units cost no maintenance in this game"* until the 2026-08-28 ruling
   * gave the game `upkeep.ts`.
   *
   * The sign is the rule's own: a **negative** percentage is a discount, exactly
   * as `settlerCost`'s is, so a card that halves the payroll prints −50 and a
   * card that doubles it prints +100. Folded once, in `explainEmpireGold`'s
   * maintenance line, and clamped so a −100% army is free rather than a mint.
   */
  | 'unitUpkeep'
  /**
   * **What one step along a road costs a marching piece** (`roadStepCost`,
   * `pathfind.ts`) — Interior Lines' roads at a fifth instead of a third.
   * Machinery's *"roads at a fifth instead of a third"* was the first row, until
   * batch TT1 cut it (`docs/flags.md` (iiiiiii)).
   *
   * The ninth rule and the only one that is not about a city's books at all. It
   * is here rather than as an effect kind of its own because it is exactly what
   * `settlerCost` and `unitUpkeep` are: a percentage on a constant the game
   * already reads in one place, with the same sign convention — a **negative**
   * percentage is a discount, so a third becoming a fifth is −40.
   *
   * Read **once per sweep**, into `MoveProfile.roadStep`, and never inside
   * `stepCost` itself: a step's price is asked tens of thousands of times inside
   * one search and a card walk per edge would be `zocField`'s mistake made
   * again. Everything downstream — `findPath`, `reachableTiles`,
   * `advanceAlongPath`, `pathTurns` — inherits it through the one evaluator, so
   * no highlight can promise a march the walk will not make.
   *
   * The result is snapped onto `MOVEMENT_DENOMINATOR`, which is fifteen for this
   * rule's sake: a third and a fifth are both exact fifteenths, and every
   * running total in the searches has to compare equal to itself.
   */
  | 'roadStepCost'
  /**
   * **How far a caravan may be sent by sea** (`rules.trade.rangeTurns`) — The
   * Harbour Chain's three extra turns of reach (batch C7).
   *
   * The range is one constant the gate reads in one place (`routeRange`,
   * `trade.ts`), so a percentage on it is the same shape as a settler's price
   * rather than a new kind of effect. A **positive** percentage is further, because the figure is
   * a length and not a price.
   *
   * The medium is in the rule's name rather than in a narrowing on the shape,
   * for `ActionRuleId`'s `capitalBuysWithoutLimit` reason: `cardRulePercent`
   * asks the empire and takes at most a town, so it has no route to ask which
   * way one runs. A card that wanted longer land routes would be a twelfth
   * member.
   *
   * The percentage is taken of the **base** range and the trading posts' turns
   * are added after it, so a card reading "+3 range" adds exactly three however
   * many posts the pair holds. `routeRange`'s docblock says why.
   */
  | 'seaRouteRange'
  /**
   * **How far any trade route may be sent**, by land or by sea — The Trade
   * Winds (Commerce, Tier IV). The twelfth member `seaRouteRange` anticipated:
   * read in `routeRange` beside it, as a percentage on the same base figure,
   * for every medium.
   */
  | 'routeRange'
  /** The faith price of rerolling an Order hand — The Penitents' Roll. Read in `explainRerollCost`. */
  | 'rerollCost'
  /**
   * How far faith poured into a row goes: +50 buys half as many hammers again
   * — The Last Offering. Read in `explainContribution`, with the town in hand.
   */
  | 'faithContribution'
  /**
   * **How far gold poured into a row goes** (batch DT8, The Opera del Duomo): +100
   * buys twice as many hammers for the same gold. It is `faithContribution`'s
   * sibling, with the same formula. Only `contributionRate` (`purchase.ts`) reads
   * it, through `cardGoldContributionLines`, with the town and the row in hand. The
   * row's `building` names what it reaches, so a card about the Magnum Opus does not
   * touch a Cathedral.
   */
  | 'goldContribution'
  /**
   * **What an ordinary technology costs this empire in research** (batch DT8, The
   * Court of Rudolf II). A negative percentage is cheaper. It joins the card lines
   * of `explainTechCost`, through `cardTechPriceLines`, and adds to the other card
   * percentages before the one multiplication. The row's `techChain`, `notChain` and
   * `techAge` say which technologies it reaches, and it never reaches a charter
   * technology.
   */
  | 'techPrice'
  /**
   * **What a rite costs this empire** (batch DT8, The Capitulary of Herstal: −50,
   * half as much; the Great Ziggurat, 30% less in its own town). Only
   * `riteCostExact` (`religion.ts`) reads it, on the age's flat price, so every
   * surface that asks the price sees it, the great rite's lines included.
   */
  | 'riteCost'
  /**
   * **How fast barbarian camps near this empire's towns raise their units**
   * (Dominion batch D7, The Hunting Grounds). A positive percentage is faster:
   * +50 musters every two thirds of the usual turns, rounded. Only camps within
   * the row's `range` hexes of one of the empire's towns are sped up (the
   * triage's reading 8). Read in `musterCamps` (`barbarians.ts`).
   */
  | 'campMuster'
  | 'siegeDamage'
  /**
   * **What a unit of the row's `class` costs this empire to build** (Dominion
   * batch D8, The Servian Reforms: military units 25% cheaper). A negative
   * percentage is cheaper. It is a line of `explainUnitCost`, so a purchase,
   * which is priced off the full production cost, follows it. The row's
   * `class` names the units; a row that names no class reaches every unit.
   */
  | 'unitCost'
  // There was a `buildingCost` rule here (what a building costs this empire to
  // build). The Almanac's cheaper Libraries was its only row, and batch DS6
  // removed that half of the card, so the rule went with it.
  /**
   * **What a charter technology costs this empire in research** (Scientific
   * batch S0, the retired The Commonplace Book: 15% less). A negative
   * percentage is cheaper. It is a line of `explainTechCost` (`tech.ts`), read
   * only for a charter technology, and taken of the column price. Since batch
   * DS9 the column price is the whole charter price, so it takes 15% off that.
   */
  | 'charterTechCost'
  /**
   * **The premium a charter technology cost above its column's price**
   * (Scientific batch S0, the retired The Patent Office: −100 removed it).
   * Batch DS9 removed the premium itself (`docs/flags.md` item (hhhhhhh): "a
   * charter technology costs the ordinary price"), so nothing reads this rule
   * now and it changes nothing. It stays in the vocabulary because The Patent
   * Office's row still names it, and a save may hold that card.
   */
  | 'charterPremium'
  /**
   * **What a technology in the gap costs this empire in research**
   * (Scientific batch S3, The Translation Movement: 20% less). The gap is the
   * technologies an empire this one has met already knows (`techGap`,
   * `rivals.ts`). A negative percentage is cheaper. It is a line of
   * `explainTechCost`, read only for an ordinary technology: the gap holds no
   * charter technology (the triage's readings 2 and 15).
   */
  | 'gapTechCost'
  /**
   * **How far one great scholar this empire has gained moves it up the
   * great-person price ladder** (Scientific batch S8, The Royal Readers: −50,
   * "half as much"; the triage's reading 38). A negative percentage is a
   * smaller step. Read in `renownThreshold` (`renown.ts`): each scholar the
   * empire has gained (`Player.greatPeopleByFamily`) counts as this share of
   * one recruit, and every other great person counts as a whole one. Every
   * scholar gained counts while the card is seated, the ones gained before it
   * was seated too.
   */
  | 'scholarLadderStep'
  /**
   * **What this empire's next great person costs in renown** (batch G1, the
   * Aristocracy: 15% less). A negative percentage is cheaper. Read in one place,
   * `renownThreshold` (`renown.ts`), after the price ladder's arithmetic and
   * beside The Peregrini's discount. The percentages add together, and the
   * price is rounded down once. The ladder itself does not move, so each great
   * person still raises the price of the next one by a full step.
   */
  | 'greatPersonCost'
  /**
   * **What an Order hand costs this empire in culture** (Magisterial batch
   * MG5, The Open Door: 15% less; the triage's reading 12). A negative
   * percentage is cheaper. Read in one place, `draftCostFor`
   * (`statecraft/draft.ts`), which every price of a hand asks: the pool's
   * charge, the screens and the bots. The percentages add together before
   * the price is taken once and rounded down. The draft count and the
   * tiers at which governments are offered do not change.
   */
  | 'draftCost'
  /**
   * **How much damage this empire's towns or units take** (The Truce of God,
   * The Volley Fire). A row with a `scope` is about the towns it admits. A row
   * with a `class` is about the units it admits, when they defend. The rows on
   * one target add up, and the damage is multiplied once by the sum.
   *
   * Read by `cardDamageTakenFactor` (`statecraft/evaluator.ts`), which every
   * source of damage to a defender asks: the forecast and the blow
   * (`planCombat`), a pillager's strike on the towns nearby
   * (`strikeTownsNear`), the guns on a town's walls (`runWallGuns`), and a
   * siege at the end of the turn (`healCities`).
   */
  | 'damageTaken'
  /**
   * **How much experience this empire's units gain** (Zürich: +100). Read by
   * `ranks.ts` for each amount a unit gains, from a fight or from a card. The
   * amount is rounded down. A unit that is raised to a rank gains the rank and
   * no more, because a rank is not an amount.
   */
  | 'unitExperience'
  /** **How much health a town of this empire regains each turn** (Valletta: +100). Read by `healCities`. */
  | 'cityHealing';

/** A constant of the two meters a card may rewrite. */
export type MeterRuleId =
  /** What a captured city costs in authority. `value` replaces the constant. */
  | 'capturedCityCost'
  /**
   * What a city standing **on hills** costs. `delta` shifts the constant.
   *
   * Hill Forts' second half: a
   * fact about the ground a town was founded on, priced once in
   * `cityAuthorityCost` and previewed by `explainFoundingCost` through the same
   * reading, so the settler sheet cannot disagree with the meter.
   */
  | 'hillCityCost'
  /**
   * How many citizens in each city demand **no happiness at all** — The
   * Scattered Hearths' first three, who are the household and not the crowd.
   *
   * `delta` shifts the count, which is zero in every game nothing says
   * otherwise. Read in `explainHappiness`'s demand line and nowhere else: the
   * town's demand is charged on `max(0, population − free)` citizens
   * instead of on all of them, and **outside** the `happinessDemand` factor —
   * a waiver is a fact about *who is counted*, where Toleration Edicts is a
   * discount on what each one asks for.
   */
  | 'freeCitizens'
  /** Borders keep growing while the writ is in deficit. */
  | 'borderFreezeExempt'
  /** A negative writ stops slowing production toward units. */
  | 'authorityUnitProductionExempt'
  /**
   * **Spare authority's bonus has no top rung** (Expansionist batch E5, The
   * Sovereign Writ; the triage's reading 39). The ladder's first bonus rung is
   * paid once for every step of its size, with no ceiling: with +10% at five
   * points, fifteen spare points pay +30% to production and border growth.
   * A switch, so the row carries `value: 1`. Read in `meterEffectsOf`
   * (`meters.ts`). Deficits are not changed.
   */
  | 'surplusAuthorityFaith'
  | 'writUncapped'
  /** Apply the positive happiness rung at every step, without a ceiling. */
  | 'happinessUncapped'
  /**
   * **What one town costs this empire's writ**, for the towns a scope admits —
   * Marcher Lords' border forts, The Learned Chancery's institutes, The
   * Chartered Metropolis' surcharge.
   *
   * The two rules above it price a **kind of ground** (a seizure, a hill) and
   * are chosen by an exclusive ladder in `cityAuthorityCost`: a captured hill
   * town is priced once, as a seizure. A coastal town had its own rule until
   * batch TT1, when the coastal discount left the game. That ladder is the
   * whole reason a card could not say *"this city costs one less authority"* of
   * anything else — a fourth arm would have had to decide where in the
   * precedence it sat, and ten rows across five decks each wanted a different
   * class of town.
   *
   * So this one is **not an arm of the ladder**: it is a `delta` applied to
   * whatever the ladder priced, once per town, off `CardMeterRuleEffect.scope`.
   * A row with no scope reaches every town and is the honest reading of "cities
   * cost one less"; a row with one reaches the towns it admits. Two cards stack,
   * because two deltas on one constant have always summed here.
   *
   * **The floor is stated and is two-sided** (`withCityCostRows`, `meters.ts`): a
   * discount never takes a town below one and never charges a town that was
   * already free — `max(min(cost, 1), cost + delta)`. The first half is every
   * card's own printed words ("minimum one"); the second is what keeps a
   * discount a discount, since a capital and a relieved puppet can both cost
   * nothing and a naïve floor at one would have made a *gift* raise their price.
   *
   * It is a **cost**, never capacity, which is the meter's standing rule read
   * the way it was written: a card that wants the realm's writ wider says
   * `authority` and gets a line in the gains; a card that wants one town cheaper
   * to hold says this and the town's own line moves. The two halves of the meter
   * go on meaning what they meant.
   *
   * **The settler's preview carries only the rows a town not yet founded can
   * answer** (batch DT1, `cardProspectCityCost`): a row with no scope, and a row
   * whose scope is `notCaptured`, `foundedSince`, `notCapital`, `onHills` or
   * `coastal`, alone or inside an `all`. So a preview under The Universal Monarchy
   * or The Highland Clans matches the meter. Any other scope needs a town: Marcher
   * Lords' asks about ground the site may have and The Learned Chancery's about a
   * building it has not raised. Those rows stay out of the preview, and the town's
   * real line moves the turn it is founded.
   *
   * **A row may also set or scale the price** (Dominion batch D4). A `value`
   * sets the price of the towns the scope admits, and the lowest value wins;
   * The Proconsuls and The Universal Monarchy use it to make a town cost
   * nothing. A `percent` scales the ladder's price before the deltas; The
   * Universal Monarchy doubles what a founded town costs. The order in
   * `explainAuthority` is: the ladder's price, then the percentages, then the
   * `noMinimum` discounts down to nothing, then the other deltas with the two-sided
   * floor above. A set price replaces all of them.
   */
  | 'cityCost'
  /**
   * **A share of what a town's citizens cost in happiness is forgiven** (the
   * Expansionist build of 2026-12-18: The Vici, Bread and Circuses). `percent`
   * is the share. The row's `scope` names the towns; `above` forgives only the
   * citizens above that many. Read by `cardCitizenRelief` and written by
   * `explainHappiness` as a gain line beside the town's citizen cost, as the
   * justices and the puppet relief are. The reliefs of one town never forgive
   * more than the town's citizens cost.
   */
  | 'citizenRelief';

/** A verb whose behaviour a card changes outright. */
export type ActionRuleId =
  /** A chop spends no worker charge. */
  | 'freeChop'
  /**
   * **Each of this empire's towns may buy one more military unit each turn**
   * (The Recruiting Captains), beyond the one unit every town may buy. Any
   * currency counts. `purchaseError` and `purchaseItemAt` (`purchase.ts`) are
   * the readers, and the second purchase has a stamp of its own
   * (`City.purchasedExtraTurn`).
   */
  | 'extraMilitaryPurchase'
  /**
   * **A town this empire captures is pacified at once**: Pax Romana (Dominion
   * batch D4, the triage's reading 27). Read in `captureCity` (`combat.ts`).
   * The unrest ends at the moment of capture, so the pacified moment pays at
   * once (The Provincial Census).
   */
  | 'pacifyOnCapture'
  /**
   * **A unit gained appears beside the nearest great general** (Dominion batch
   * D12, Rally to the Standard; the triage's reading 23). Read in
   * `spawnTileFor` (`cities.ts`) through `cardRallyRange`, with the unit's type
   * asked against the row's `class` and the row's `range` (`CardRuleEffect`)
   * as the farthest the general may stand from the town.
   */
  | 'rallyToGeneral'
  /** Production overflow from a completion is doubled. */
  | 'doubleOverflow'
  /** A unit further down the queue completes ahead of an unaffordable building. */
  | 'unitJumpsQueue'
  /**
   * A great person waiting in the offer may be **bought outright with gold** —
   * The Commonwealth's, and the honest reading of "great people can be purchased
   * with gold" in a game where a great person is *called* rather than built or
   * bought (`UnitDef.greatWork`, refused by both `buildError` and
   * `purchaseError`).
   *
   * What is for sale is the **recruitment**, not the piece: the command pours
   * the remaining renown into `settleRenownWindfall` and the offer opens exactly
   * as the ladder would have opened it, so there is still one draft path and one
   * place a name is taken. See `purchaseGreatPersonOffer` (`greatPeople.ts`).
   */
  | 'buyGreatPersonWithGold'
  /** The same, out of the faith bank — The Magisterium's. */
  | 'buyGreatPersonWithFaith'
  /**
   * A draft of great **scholars** may be bought with faith — The Academy's, and
   * the user's ruling of 2026-09-03 (*"you could spend faith for a great person
   * draft that only contained scholar. Shouldn't scale the renown costs"*).
   *
   * Its sibling above buys a **rung of the ladder**: renown is poured to the
   * threshold, the pool is spent and the next recruitment is dearer. This buys
   * the **draft itself** — a hand of scholars dealt on the spot at a flat price,
   * with the renown pool and the threshold untouched — which is why it is a
   * third entry in `OFFER_PURCHASES` rather than a second price on the faith
   * bank. Still one draft path: the offer it opens is the offer the ladder would
   * have opened, blocks End Turn the same way, and `chooseGreatPerson` answers
   * it. See `greatPeople.ts`.
   */
  | 'buyScholarDraftWithFaith'
  /**
   * **A building that supplies science may be bought with faith**, in every town
   * — al-Khwārizmī's second half (the great-person pass, batch GP2).
   *
   * A *verb* whose behaviour changes and therefore an `ActionRuleId`: the
   * question it answers is "which bank sells this", which is `purchaseError`'s
   * and `explainPurchaseCost`'s, and it is answered in the one place that
   * question is answered (`faithBankOpen`, `purchase.ts`) beside the Reliquary's
   * marker rather than instead of it. So a town holding both sells its soldiers
   * *and* its libraries out of faith, and neither clause has heard of the other.
   *
   * **Which buildings** is the reading `CardBuildingYieldPercentEffect.pays`
   * takes of the same word: a building that supplies science
   * (`buildingSupplies`, batch R2d). The building is not in the town yet, so
   * that is a science building or a row that pays science, flat or per
   * citizen. So a card that raises the buildings that supply science and a
   * card that sells them cannot disagree about which buildings those are.
   *
   * **The rate is `faithPerHammer`**, the rate a contribution and a Reliquary's
   * unit already pay, which is the marker's own bargain: the empire's law widens
   * *which bank may pay* and never what a thing costs. A row naming its own bank
   * is untouched, for that marker's stated reason.
   */
  | 'faithBuysScienceBuildings'
  /**
   * **The first redraw of every hand this seat is dealt costs nothing** — Ibn
   * Battuta's Rihla (batch L6a, `docs/leaders.md` "The thirteen").
   *
   * It opens the reroll's door and waives the reroll's price, once per offer:
   * the redraw itself is the one the game already deals (`settleReroll`), from
   * the seat's own pool and off `state.rng`, so there is one draw and one place
   * a hand comes from. The stamp that spends it is on the **offer** rather than
   * on the seat (`OrderOffer.rerolled` and its two siblings, presence-is-state),
   * which is what makes it *every* draft rather than one a game.
   *
   * **Never a belief.** A belief hand's first asking is already free on its own
   * ladder (`explainBeliefRerollCost`), so the rule would be waiving a price of
   * nought and then charging the second asking as if it were the first.
   */
  | 'rerollOffers'
  /**
   * **The capital may buy as many units in a turn as it can pay for** — The
   * Capital Arsenal (batch C2).
   *
   * The one-unit-a-turn stamp (`City.purchasedUnitTurn`) is
   * compared against in exactly one place, and this rule is a clause beside
   * that comparison. Nothing else changes: the stamp is still written by
   * `purchaseItemAt`, so a town that loses the card is back under the limit the
   * same turn and no state has to be unwound.
   *
   * The capital is named in the rule rather than left to a scope because a flag
   * rule carries none — `cardActionRule` asks the empire, not a town — and the
   * one town every empire has exactly one of is the only place a flag can
   * honestly mean. A second card that wanted the same licence somewhere else
   * would want a scoped shape, which is a design decision rather than a member
   * here.
   */
  | 'capitalBuysWithoutLimit'
  /**
   * **A unit bought with coin needs no strategic resource** — Foreign
   * Procurement (batch C2).
   *
   * The requirement is `buildError`'s (`tech.ts`, the two clauses under
   * `requiredResource`), and the purchase rail reaches it through that same
   * gate — so the rule is read where the till asks the question and handed down
   * as `BuildGateOptions.ignoreResourceRequirement` rather than read inside
   * `buildError` itself. That is what keeps it a rule about *buying*: a town
   * still may not put the swordsman in its queue.
   *
   * It waives the requirement and not the ledger. A piece bought this way is an
   * ordinary piece afterwards, so it takes a copy in `resolveCommitments` like
   * any other — an empire that buys past its iron finds the iron spoken for.
   * That is the honest consequence of a derived ledger rather than a second
   * kind of unit nobody else would know about.
   */
  | 'buysWithoutResources'
  /**
   * **Only some of this empire's towns may buy units and buildings with gold**:
   * The Flying Money (batch DT7, reading 17). The row's `scope` names the towns
   * that may buy.
   *
   * One clause in `clausesBeforeTheBank` (`purchase.ts`), through
   * `cardPurchaseScopeRefuses`. It concerns gold alone. A faith purchase is a
   * different bank, and a caravan and a hex are not on this shelf, so all three
   * stay open in every town.
   */
  | 'buysOnlyInScope'
  /**
   * **Gold may buy a world wonder** — The Gilded Scaffold (batch C3, ruled in
   * `docs/flags.md` item (pppppp)).
   *
   * "A wonder is never for sale" is one `if` in `purchaseError`, and it already
   * had one lift: the Valley of Kings waives it for faith in a single town
   * (`BuildingDef.faithBuysWonders`). This is the second clause of that same
   * `if` and not a second way to buy a wonder, which is what keeps every other
   * refusal below it intact — `buildError` still refuses a wonder another empire
   * has claimed, one whose technology is not in, and one whose site the ground
   * does not hold.
   *
   * It is wider than the faith lift on purpose, because the card is: the faith
   * lift is narrow in two dimensions (one bank, one town) and this is narrow in
   * one (gold, anywhere this empire buys). What the original refusal protected —
   * that one-per-world is not decided by whoever is richest the turn a wonder
   * unlocks — is paid for by the card's other half rather than by the rule, and
   * the ruling says so.
   */
  | 'goldBuysWonders'
  /**
   * **Gold may pay for a redraw** — The Brokers' Redraw (batch C3, the same
   * ruling).
   *
   * A redraw is priced in faith on one rising ladder (`explainRerollCost`) and
   * charged to `Player.faithPool`. This rule does not add a second ladder: it
   * opens the *bank* as a parameter, the way `purchaseItem` has always carried
   * one, and the gold figure is the faith figure times
   * `statecraft.redraw.goldMultiple` — a premium above what the two banks trade
   * at elsewhere in the game, so faith stays the efficient route and the card is
   * a convenience rather than a replacement. That is what the faith-only rule
   * was protecting: a reason to keep faith worth banking in an empire with no
   * religion.
   */
  | 'goldBuysRedraw'
  /**
   * **Gold may buy a hex while the writ is overdrawn** — Purchased Prosperity
   * (batch C4).
   *
   * An empire in authority deficit has its borders frozen (`bordersFrozen`,
   * `meters.ts`), and the freeze is deliberately three things at once: the
   * accrual stops, the border stops expanding, and `purchaseTile` is refused —
   * *"a freeze money could step around would be a freeze on the poor only"*,
   * which is `tilePurchaseError`'s own note. This lifts the third of those and
   * only the third, as one more clause on that same `if`, which is
   * `goldBuysWonders`' shape and for its reason: every other refusal in the
   * function still stands, so a hex another empire owns, a hex out of reach of
   * any of your towns and a treasury that cannot pay are all still refused.
   *
   * It is deliberately **not** `MeterRuleId`'s `borderFreezeExempt`, which is
   * the same freeze lifted at the accrual: that one says an overdrawn realm goes
   * on growing for free, and this says it may go on *paying*. A card that meant
   * both would name both.
   */
  | 'goldBuysFrozenTiles'
  /**
   * **A route whose destination holds this empire's paying trading post may
   * be sent any distance**, by land or by sea: The Admiralty of Trade (batch
   * C7; widened and renamed in Commerce batch T3, the triage's reading 18).
   *
   * The range clause in `routeStartable` (`trade.ts`) compares the march with
   * `routeRange`. This rule adds one condition to that comparison
   * (`rangeWaived`) and does not change the figure. Every other clause of the
   * gate still runs, so a lane no caravan can use, a partner not met, a war, a
   * full slot table and a route already running that way are all still
   * refused.
   *
   * The narrowing is in the gate, because a flag rule carries no scope
   * (`cardActionRule` asks the empire). The gate holds both towns when it asks,
   * and it asks only that the **destination** holds a **paying** post
   * (`cityPostPays`): a war or a blockade stops the waiver, as it stops a
   * post's income. The origin needs no post. Until batch T3 the rule was
   * `postsWaiveSeaRouteRange`, which asked for a sea route and a post at both
   * ends.
   */
  | 'postsWaiveRouteRange'
  /**
   * **This empire may send no caravan to another empire's town**: The Sea Ban and
   * The Inward Roads (batch DT7, reading 16).
   *
   * One clause in `gateRoute` (`trade.ts`), through `foreignRouteBan`, so a hire,
   * a send and a greyed row on the Trade screen share one sentence. A route has
   * no term since batch TR2, so a route already abroad ends when the Doctrine is
   * adopted (`endRoutesBannedAbroad`), and the march ends one that comes to run
   * abroad later (`routeBannedAbroad`). The cart stays idle.
   */
  | 'noForeignRoutes'
  /**
   * **A domestic route also pays its origin a copy of everything it pays its
   * destination**: The Return Leg (Commerce batch T3, the triage's reading
   * 16).
   *
   * Read by `cityReturnLegYields` (`routeYields.ts`) through
   * `cardReturnLeg` (`statecraft/evaluator.ts`), which names the card for the
   * label. The copy is labelled lines at step 6 of the origin's fold
   * (`docs/yields.md`), after the routes arriving. It copies the route's whole
   * list as the destination receives it: the base, every card line, every
   * share and the blockade. The copy is not a route line: no card that reads or
   * multiplies a route reaches it, and the age's count of what caravans carried
   * leaves it out. A route to another empire is not copied.
   */
  | 'homeRoutesPayOrigin'
  /**
   * **Purchases with gold may take the treasury below zero**: Letters of
   * Credit (Commerce batch T6, the triage's reading 25). The row's `credit`
   * says how far below zero, in gold.
   *
   * Read through `cardSpendFloor` (`statecraft/evaluator.ts`), which turns the
   * credit into the lowest treasury a purchase may leave. Two places ask it:
   *
   *   - `spendableGold`, which the three gold gates ask: `purchaseGate`
   *     (buildings, units and caravans), `tilePurchaseGate` (hexes) and
   *     `greatPersonPurchaseError` (great-person drafts). The Trade screen
   *     asks the same helper before it offers a hire;
   *   - `disbandFloor` (`upkeep.ts`), so the creditors take no unit until the
   *     treasury falls below the same floor.
   *
   * Gold poured into a wonder or the Magnum Opus (`contributeError`) and a
   * gold reroll (`rerollError`) are not purchases, so they keep their own
   * checks. The debt penalty to science and culture still starts below zero
   * (`treasuryInDebt`). With two rows, the largest credit applies.
   *
   * A row with a `buildingCategory` gives its `credit` once for each building
   * of that category the empire's cards count (The Trapezitai: 100 gold for
   * each gold building). The count is the cards' count, so a building that
   * counts twice or a route that counts as a gold building raises it too.
   */
  | 'buysOnCredit'
  /**
   * **Gold may finish the technology being researched**: The Longitude Prize
   * (the Commerce Doctrines of 2026-12-16). The row's `value` is the gold for
   * each science still needed. Read by `explainResearchPurchase` (`tech.ts`),
   * which the `buyResearch` command and the star chart's button both ask. With
   * two rows the lowest price applies.
   */
  | 'goldBuysResearch'
  /**
   * **Each town may hold a second copy of each gold building** — The New
   * Exchange (the Commerce Doctrines of 2026-12-16). Wonders and buildings
   * held once per empire are left out.
   *
   * Read through `secondBuildingCopyOpen` (`statecraft/evaluator.ts`), which
   * the gates that refuse a building a town already holds ask: the queue
   * (`validateQueue`), the purchase counter (`purchaseError`), the build list
   * and `settleProduction`'s drop. A finished copy goes into
   * `City.buildingCopies` (`addBuildingCopy`), and `townBuildings` returns it
   * beside the first, so the copy pays and counts as the first does. A copy
   * stays when the card goes, as any building stays.
   */
  | 'secondGoldBuildings'
  /**
   * **A town may hold two of each improvement that is one in each town**
   * (The Master Builders, the Expansionist build of 2026-12-18). Read in one
   * place, `uniqueWorkLimit` (`cities.ts`), which the worker's build, the
   * repair and a town's take of a hex ask. A second work stays when the card
   * goes, as a town that gains one through a border change keeps both.
   */
  | 'secondUniqueImprovements'
  /**
   * **The named building may be raised in every town** — Caravanserai Cities
   * (batch C7).
   *
   * It lifts `BuildingDef.oncePerEmpire`, the *limit*, and nothing else. That
   * separation is the whole of the work behind this member and it is the user's
   * own ruling: *"the caravanserai should still be an empire building"*. So the
   * row keeps `BuildingDef.empireBuilding`, and every reading that asks what
   * class a building is goes on answering the same — the price still scales a
   * great house by the towns it serves, `hasEmpireBuilding` still admits the
   * town, `CountKind`'s `empireBuildings` still counts each one, and Private
   * Patronage's discount on the *ordinary* shelves still passes it by. The card
   * buys a realm many of an expensive thing rather than turning it into a cheap
   * thing.
   *
   * **Which** building is `CardRuleEffect.building`, which is why this is the
   * first rule in the union to carry a narrowing that is not a `UnitFilter`: a
   * flag rule reaches the empire, and "every building loses its limit" is not a
   * sentence anybody wants written by accident.
   *
   * Read in `buildError` (`tech.ts`) beside the refusal it lifts, which is
   * `goldBuysWonders`' shape: every other clause of the gate still runs, so the
   * technology, the site and the town's own duplicate check all still refuse.
   */
  | 'buildsEverywhere'
  /**
   * **A town with a world wonder or the Magnum Opus at the front of its queue
   * may buy any number of military units with gold in a turn** — The Hired
   * Garrison (Commerce, Tier IV).
   *
   * `capitalBuysWithoutLimit`'s sibling, read beside it at the one comparison
   * against `City.purchasedUnitTurn` (`purchaseError`). It lifts the limit for
   * military units bought with gold only, and only while the front row is a
   * wonder or the Opus, so a town that finishes the wonder is back under the
   * limit the same turn. Since the town has one stamp for every unit (the
   * ruling of 2026-11-23), a soldier bought under this rule still writes the
   * stamp, and any other unit is refused in that town for the rest of the turn.
   */
  | 'wonderTownBuysWithoutLimit'
  /**
   * **A unit bought at the counter counts as trained** — Bought Swords
   * (Commerce, Tier I). Read in `realiseItem`'s unit path, where the
   * `unitTrained` tally is written, so a card counting trained units counts
   * bought ones too while this is held.
   */
  | 'boughtUnitsCountAsTrained'
  /**
   * **Clearing a barbarian camp claims ground** — The Barbarian Frontier
   * (shared Dominion and Expansionist card, batch S). Read in
   * `settleCampBounty` (`camps.ts`): the camp's hex and every unowned hex
   * beside it go to this empire's nearest town, if that town stands within
   * `rules.barbarians.frontierClaimTownRange` hexes of the camp. Hexes that
   * another town already owns are never taken.
   */
  | 'campClaimsGround'
  /**
   * Faith may buy the **units** the row's `class` names, in the towns its
   * `scope` admits — Consecrated Labor's workers. Read in `faithBankOpen`.
   */
  | 'faithBuysUnits'
  /**
   * Faith may buy **ordinary buildings** (never a wonder), in the towns the
   * row's `scope` admits — The Lay Brothers, The Offered Stones. A row with a
   * `buildingCategory` opens only the buildings of that category (The Gifts of
   * the Faithful's religious buildings, Devotion batch DV3).
   */
  | 'faithBuysBuildings'
  /**
   * Faith may buy a **world wonder at least half built**, in the towns the row's
   * `scope` admits — The Pious Masons. Never the Magnum Opus.
   */
  | 'faithBuysWonders'
  /**
   * **This empire may begin the Magnum Opus before any empire knows the
   * technology that opens it** (Scientific batch S9, The Foundation Stone; the
   * triage's reading 49), once it has banked the row's `percent` of that
   * technology's folded cost toward it (`bankedTowardTech`). Read in
   * `isUnlocked` and `buildError` (`tech.ts`) through `cardOpusEarlyPercent`.
   * Every other clause of the Opus's gate still runs, the beads included.
   * While the card is seated, and while no empire knows the technology, the
   * Opus cannot be finished until this empire knows it (`opusHeldFor`).
   */
  | 'opusEarly'
  /**
   * **This empire may build the buildings and train the units of the
   * technology it is researching** (Scientific batch S9, The Prototype Works;
   * the triage's reading 48). Only `Player.researching`, not the queue, and
   * never a wonder. Read in `isUnlocked` (`tech.ts`) through
   * `cardPrototypePercent`. The row's `percent` is the extra production such a
   * row costs, a labelled line of `explainBuildingCost` and `explainUnitCost`
   * (`cities.ts`): 100 is double. A row queued this way cannot finish until
   * its technology is known (`prototypeHeld`).
   */
  | 'prototypes'
  /**
   * **This empire may not reroll an Order hand** (Magisterial batch MG6,
   * Officials by Merit; the triage's reading 13). Read in one place,
   * `rerollError` (`religion.ts`), and only when the hand on the table is an
   * Order hand. A Doctrine hand, a great-person hand and a belief hand may
   * still be rerolled. The card's other half, two more cards in each Order
   * hand, is an ordinary `offerRider`, and the cap on a hand still holds.
   */
  | 'noOrderReroll'
  /**
   * **The third card of this empire's Order hands comes from a deck it does not
   * hold**: The Hospitium (batch DT10, reading 27).
   *
   * Read in one place, `thirdCardIsForeign` (`statecraft/draft.ts`), each time a
   * hand is dealt or rerolled. A seat that holds every deck keeps the ordinary
   * third card, because no deck is foreign to it.
   */
  | 'thirdCardForeign'
  /**
   * **Rare cards come up more often in this empire's Order hands**: The Jinshi
   * (batch DT10). The row's `percent` raises the rare rung's points before the odds are spread over the rungs a bag
   * holds, so 100 doubles the rung. Read in one place, `cardRareWeight`. The draw
   * of an Order hand takes it (`drawOrderOffer`). The card The Cabinet of
   * Curiosities grants does not, because that draw is not a hand.
   *
   * A row may carry `points` in place of `percent` (Officials by Merit). These
   * are added to the seat's own table of odds, for each rarity
   * (`orderRarityBase`, `statecraft/draft.ts`).
   */
  | 'rareWeight'
  /**
   * **A card sets the price of one act of the clergy, in charges** (Devotion
   * batch DV7, The Anchorites: a further holy site costs one charge; the
   * triage's reading 27). The row's `verb` names the act and its `value` is
   * the price. Read in one place, `chargeCostOf` (`religion.ts`), through
   * `cardChargePrice`, so every reader of a price sees it: the refusal, the
   * spending, the unit sheet and the bots. With two rows for one act, the
   * lower price applies. A row with no verb or no value changes nothing.
   */
  | 'chargePrice'
  /**
   * **This empire's apostles may raise a further holy site, as its prophets
   * do** (Devotion batch DV7, The Abbeys; the triage's reading 28). Read in
   * `plantHolySiteError` (`religion.ts`) through `apostlesRaiseHolySites`.
   * Only for an empire that has founded a religion, so an apostle never
   * founds one. The apostle pays the planting price in charges
   * (`chargeCostOf`). The unit sheet shows the row to an apostle while the
   * rule holds.
   */
  | 'apostlesPlantHolySites'
  /**
   * **This empire's towns may keep two different rites at once** (Devotion
   * batch DV8, The Double Feast; the triage's reading 31). Read in one place,
   * `ritePlacesFor` (`religion.ts`), which answers two places for a town of
   * an empire that holds the rule and one for every other town. The rite gate
   * (`riteGate`) refuses a rite the town already keeps, or a town whose places
   * are all taken. A prophet's rite over the realm takes a free place, or the
   * place of the town's oldest rite when every place is taken
   * (`ritesDisplacedBy`). The Votive Offering and the Restoring of the Host
   * take a place while their mark runs.
   */
  | 'capitalRiteOverRealm'
  | 'twoRites'
  /**
   * **A wonder race this empire loses to a rival keeps its hammers**
   * (Magisterial batch MG9, The Envious Eye; the triage's reading 34). Read
   * in one place, `refundBeatenWonders` (`cities.ts`), for each town of the
   * holder that banked hammers toward the wonder, at any position of its
   * queue. Once the wonder's row is removed, the hammers go into the town's
   * basket, toward its new front row, in place of the gold refund, and the
   * town settles through `settleProductionWindfall`, so hammers that cover
   * the next item complete it. A town whose queue is then empty takes the
   * gold refund. A race lost to another town of the same empire is not lost
   * to a rival, so it takes the gold refund too.
   */
  | 'wonderHammersMoveOn'
  /**
   * **Culture may buy the world wonder at the front of a town's queue**
   * (Magisterial batch MG11, Magnificence; the triage's reading 36). Never the
   * Magnum Opus, which is not a wonder (`isWonder`).
   *
   * It is the fourth lift of "a wonder is never for sale" in `purchaseError`,
   * beside the Valley of Kings and The Pious Masons (faith) and The Gilded
   * Scaffold (gold), and every other clause of the gate still runs. Culture
   * is a bank of the purchase verb (`PurchaseCurrency`), opened only by this
   * rule and only for that one row (`cultureBankOpen`, `purchase.ts`).
   *
   * The price is not the full cost, as gold's and faith's are: it is one
   * culture (`production.culturePerHammer`) for each hammer the wonder still
   * needs, its cost less what the town has banked toward it. The banked
   * hammers are used, not refunded. The culture comes from the draft pool
   * (`spendCulture`), and the purchase is not gold or faith spent, so no
   * record of either moves.
   */
  | 'cultureBuysWonders'
  /**
   * **Every card of this empire fits every chair** (Magisterial batch MG12,
   * The Mixed Constitution; the triage's reading 24). Read in one place,
   * `chairFitFor` (`statecraft/council.ts`), which every reader of a seat's
   * chairs asks: the slot refusal, the re-seating, the council screen, the
   * bots and the card stamp.
   *
   * The rule holds only while the card sits in a chair, so the card itself is
   * seated by the plain rule, in a Wildcard chair. At an adoption the rule is
   * read from the old council, so every card is re-seated while chairs
   * remain. When the rule is lost (the card is unseated, a malice takes its
   * chair, the card fits no chair at an adoption, or a council shrinks under
   * it), the council is re-seated at once by the plain rule
   * (`settleCouncilFit`). A card still counts as its own type wherever it
   * sits (`countedTypeOf`).
   */
  | 'cardsFitAnyChair'
  /**
   * **This empire's great people may act and then still lay their work**
   * (Magisterial batch MG13, The Universal Genius; the triage's reading 23).
   * Read in one place, `greatPersonActAt` (`greatPeople.ts`), when the person
   * acts. While it holds, the act pays and does not spend the person: the
   * piece stays on the board, marked `Unit.acted`. The mark, not the rule,
   * then decides what the piece may do: `greatPersonActError` refuses a
   * second act, and the work spends the piece as usual, even after the card
   * has left its chair. So the legacy, the `greatPersonSpent` tally and the
   * `greatPersonSpent` moment all come once, when the work is laid.
   */
  | 'actThenWork'
  /**
   * **Each of this empire's great-person works takes one rival hex beside it
   * each turn** (Magisterial batch MG16, The Pull of the Masters; the
   * triage's reading 40). Read in one place, `pullRivalHexesToWorks`
   * (`cities.ts`), which `expandBorders` calls at the end of the borders
   * phase, so the rule adds no phase.
   *
   * The holders are swept in `realPlayers` order, each holder's works in
   * tile order, and each work's six neighbours in ring order. A work takes
   * the first hex that a rival's town owns, that the town does not work,
   * that is not a town centre, that carries no great-person work, that no
   * work took earlier in the same sweep, and that lies within
   * `cities.claimRadius` of the holder's nearest town. The hex joins that
   * town through `seizeTile`, and both towns are re-seated and both
   * empires' sight redrawn. Peace or war does not matter.
   */
  | 'worksPullRivalHexes'
  /** Each wonder can receive and count as a work without occupying a hex. */
  | 'wondersAreWorks'
  /**
   * **A tended work costs this empire's workers no charge** (batch DT12, The
   * Wildwood Compact; the triage's reading 41). "Tended" is the row's own marker
   * (`ImprovementDef.tended`), so The Two Harvests' fields still cost a charge.
   * Read in one place, `workChargeCost` (`improvements.ts`), which the gate on a
   * build and the spending both ask. The build still takes the worker's movement.
   */
  | 'tendedWorksFree'
  /**
   * **Every great person of this empire founds an Academy as their work** (batch
   * DT16, The Platonic Academy; the triage's reading 31). Read in one place,
   * `familyWork` (`greatPeople.ts`), which `workOf` asks, so the gate, the work
   * itself, the unit sheet and the bot all follow it. The Academy is the scholars'
   * row, asked through `workForFamily`, and it goes through `improvementErrorAt`
   * like any other work. Acts do not change. Works already laid stay, and a
   * prophet's holy site is a different verb that this rule does not touch. A
   * general's Academy claims no hexes, because the claim is the Citadel row's.
   */
  | 'everyWorkIsAcademy'
  // The Doctrines of the deck rework of 2026-12-24.
  /**
   * **This empire's great-person works count as wonders for its cards** (The
   * Peregrini). Read in `wondersForCards` (`statecraft/evaluator.ts`), so a
   * card that counts wonders counts the works in the empire's borders too, and
   * in the `hasWonder` scope. Score, the census and the wonders themselves are
   * not changed, and laying a work does not complete a wonder.
   */
  | 'worksAreWonders'
  /**
   * **A great artist's, merchant's, engineer's or general's act also holds the
   * scholar's project in every town** (The Peripatetic School). Read in
   * `alsoHeldByAct` (`greatPeople.ts`).
   */
  | 'actsHoldScholarProject'
  /**
   * **The first domestic route from each town is not counted against the
   * limit** (The Grand Canal). Read in `usedRouteSlots` and `routeSlotOpen`
   * (`trade.ts`). The hire price still counts every running route.
   */
  | 'firstDomesticRouteFree'
  /**
   * **A hex may be bought with faith** (The Temenos), at the figure it costs in
   * gold. The hex is marked (`Tile.boughtWithFaith`). Read in
   * `tilePurchaseGate` (`cities.ts`).
   */
  | 'faithBuysHexes'
  /**
   * **A town may buy the row's `project` with gold** (The Choregia), at the
   * usual gold price of its production cost. Read in `projectForSale`
   * (`purchase.ts`).
   */
  | 'goldBuysProject'
  /**
   * **Faith buys what gold buys** (The Commendams). Units, buildings, hexes and
   * trade routes always. Wonders, city projects, great people and technologies
   * only while another rule lets this empire buy them with gold. Read through
   * `faithPaysForGold` (`statecraft/evaluator.ts`).
   */
  | 'faithBuysAsGold';

/**
 * Something about the world that stops being true — or starts.
 *
 * Three of these were Wolf-Mother's Pact, which is the shape working: a
 * doctrine that rewrites the wild's relationship with an empire says so in
 * named rules that three verbs read, rather than in one clause the wild's own
 * module has to know about. The user's card pass of 2026-09-03 cut that
 * doctrine back to **one** of the three, and the other two are **held with no
 * live row naming them** — the verbs go on asking, so restoring either clause
 * to a card is a JSON row rather than a change to the wild's own module.
 */
export type BehaviorRuleId =
  | 'holySitesCountAsAcademies'
  // The "counts as" and "counts twice" rules of the small playtest set
  // (`data/smallSet.json`). Each changes what a card's count or scope reads,
  // and none changes what a building or a town itself pays.
  | 'faithAndGoldBuildingsPair'
  | 'publicWorksCountAsScience'
  | 'militaryBuildingsCountAsScience'
  | 'goldBuildingsCountTwice'
  /**
   * **Each trade route counts as a gold building of the town it left**, for
   * this empire's cards: The Colleganza (the Commerce Doctrines of
   * 2026-12-16). Read in `countsAsBuildings` (`statecraft/evaluator.ts`), so
   * a card that counts gold buildings, or asks whether a town holds them,
   * counts the town's running routes too. It gives no building yields. It
   * gives no purchase rights either: the purchase rules ask the town's real
   * buildings (`atTheCounter`).
   */
  | 'routesCountAsGoldBuildings'
  /**
   * **Each culture building in the capital counts twice** for this empire's
   * cards (The New Rome): the counts by category, by kind and by voice. Read in
   * `countsAsBuildings` and `heldKindCount`. The building's own yields stay as
   * they are.
   */
  | 'capitalCultureBuildingsCountTwice'
  /**
   * **A unit within one hex of a town counts as its garrison** for this
   * empire's cards (The Akritai). A unit counts for its nearest town, one town
   * only. Read in `garrisonOf`, so combat, capture and unrest do not change.
   */
  | 'garrisonFromBeside'
  | 'treasuryCountsTwice'
  | 'faithfulTownsCountAsConnected'
  // The Expansionist build of 2026-12-18. The first two change what a card
  // counts; none changes what a town or a citizen costs.
  /**
   * **Each town counts as having twice its citizens** for this empire's cards
   * (The Lustrum): the citizen counts and the size tests of a scope, except a
   * size test marked `trueSize`. Read through `cardTownSize`.
   */
  | 'citizensCountTwice'
  /**
   * **A connected town counts as holding each public work of the capital**
   * for this empire's cards (The Roman Plan). A kind the town holds itself
   * counts once. The capital is a connected town, but it is lent nothing, so
   * its own works are not counted twice. Read in `publicWorkKindsInTown`.
   */
  | 'connectedTownsShareCapitalWorks'
  /**
   * **Each public work also pays its own yields to every other connected town
   * of the empire within the row's `range`** (The Same Track). The building
   * row's own yields only, never what cards add to it. Read in
   * `sharedWorkLines` (`explainCardCityYields`).
   */
  | 'publicWorksPayConnectedNeighbours'
  /**
   * **A levy that pays production also pays half of it to every other
   * connected town within the row's `range` of the levying town** (The
   * Corvée Doctrine). Read in `levyAt` (`levies.ts`) through
   * `cardRangedRule`.
   */
  | 'levyPaysConnectedNeighbours'
  /**
   * **A great engineer's rush also pays its production to the front build of
   * every other connected town within the row's `range`** (The Builder
   * Kings). Read in `greatPersonActAt` (`greatPeople.ts`) through
   * `cardRangedRule`.
   */
  | 'engineerRushPaysConnectedNeighbours'
  /**
   * **Every ability that counts or pays towns within a range reaches the
   * row's `range` hexes further** (Empire Without End). Read in one place,
   * `townRangeReach`. It does not reach Outposts or anything that claims or
   * places things.
   */
  | 'townRangeReach'
  | 'capturedCountAsFounded'
  /**
   * **The first envoy in each independent town counts as two** (the deck
   * rework of 2026-12-24, The Proxenoi). Read by `explainEnvoys`, so it counts
   * toward being the patron, for what the envoys pay and for cards that count
   * envoys.
   */
  | 'firstEnvoyCountsTwice'
  /**
   * **Each independent town this empire is the patron of sends a unit every
   * `turns` turns** (The Client Levies). `class` names the kind of unit, and
   * the best one the empire can train comes. Read by `cardPatronLevy`; the
   * clock is `IndependentTown.nextLevyTurn`, an absolute turn.
   */
  | 'patronTownsSendUnits'
  /**
   * **This seat sees every barbarian camp** (The Scouts' Reports), on ground it
   * has not explored too. It changes only what the seat is shown: the
   * visibility grid, the counts and every other seat are left alone. Read by
   * `campsShownTo` (`camps.ts`).
   */
  | 'campsOnMap'
  | 'convertCapturedTown'
  | 'empireBuildingCountsAsWonderCompletion'
  | 'doubleCapturedDestinationRoutes'
  /**
   * The wild never attacks this empire. Theft continues.
   *
   * Read at two seams — `nearestTarget` and `barbarianRoles` — and carried by
   * no live row since 2026-09-03. See the union's docblock.
   */
  | 'barbariansPassive'
  /**
   * A barbarian **killed** by this empire changes sides instead of dying, **at
   * full health** — handed over by `captureUnit` in `applyCombat`'s kill path,
   * which is the one implementation of a change of hands and the reason this is
   * a rule rather than a second way to acquire a piece. The health is the
   * user's card pass of 2026-09-03: the pact lost its two other clauses and
   * bought a whole soldier with the difference.
   */
  | 'barbarianKillsConvert'
  /**
   * This empire can no longer **clear a camp**: arriving on one burns nothing
   * out and pays no bounty (`arriveOnTile`). It was Wolf-Mother's price for the
   * conversion above — the wild is an ally, and you do not sack an ally's
   * villages — and is carried by no live row since 2026-09-03. See the union's
   * docblock.
   */
  | 'noCampClearing'
  /**
   * This empire's pieces **do not heal outside its own borders** — Homer's
   * price, sung for an army ten years from home.
   *
   * Read in `healUnits` (`turn.ts`), which is the one place a heal is decided,
   * beside the rested rule and the `unitStat` bonus rather than instead of
   * either: the piece is still rested, it still carries whatever a card adds,
   * and the *ground* refuses it. A hex nobody owns is outside your borders, which
   * is the reading that makes the clause bite on a campaign rather than only in a
   * rival's homeland.
   */
  | 'noHealAbroad'
  /**
   * **Roads near a city cost nothing to keep** — The Imperial Post's.
   *
   * A rule about the *count* rather than about the price, and read in the one
   * place a road's upkeep is counted (`roadsBuiltBy`, `empireGold.ts`), which
   * is what keeps `explainEmpireGold`'s four lines four. `rules.trade.postRange`
   * is how near "near" is, so the reach is data and this is only the switch.
   */
  | 'freeCityRoads'
  /**
   * A piece that **kills** is given its movement back for the rest of the turn —
   * Blitz's first half.
   *
   * Read in the one place an attack spends a turn (`applyCombat`, the surviving
   * attacker's bookkeeping), beside the light hull's hit-and-run price rather
   * than instead of it: what is refilled is the *purse*, and `hasAttacked` is
   * still set, so "one blow a turn" is untouched and what the Doctrine buys is
   * somewhere to be afterwards. It fires only on a kill — a blow that wounded
   * ends the turn exactly as it always did — which is what the card's own words
   * say.
   */
  | 'moveAfterKill'
  | 'actAfterKill'
  | 'doubleGarrisonBonus'
  /**
   * A raid **costs this empire nothing to make** — Tyranny's, and the user's
   * Governments marks of 2026-09-08 ("Pillaging pays +50% and costs no
   * movement").
   *
   * Read in the one place a raid spends a turn (`pillageAt`, `improvements.ts`),
   * where the single point comes off, and it is that point the rule withholds —
   * not the whole allowance and not the verb's gate. `pillageError` is untouched
   * on purpose: a column that has run itself dry still cannot burn a farm, so
   * the law buys tempo inside a turn rather than a free action out of nothing.
   *
   * A rule rather than a second windfall rider because the coin and the walking
   * are different things: the salvage composes through `windfallPayout` with
   * three other rows, and the movement is a fact about the piece that no payout
   * has a field for.
   */
  | 'freePillage'
  /**
   * This empire's pieces **cannot dig in** — Blitz's price.
   *
   * Read in `fortifyError` (`combat.ts`), which is the one rule the button and
   * the reducer both ask, so a Doctrine that forbids the trench greys the button
   * out and refuses the command with one sentence. It says nothing about a piece
   * already fortified when the card was slotted: a trench is broken by moving or
   * attacking (`breakFortify`) and nothing here reaches back to fill one in.
   */
  | 'noFortify'
  /**
   * A piece of this empire that **comes to rest in one of its own cities** has
   * its allowance filled back up — The King's Road, whose whole point is that
   * the realm's towns are stages on a march.
   *
   * Read at the one seam a piece comes to rest (`arriveOnTile`), beside the
   * ruins and the camps, because that is what the clause is: a consequence of
   * the foot landing rather than a verb anybody issues. The allowance is **set**
   * to `fullMovement` and never added to, which is what stops it compounding —
   * a piece cannot bank a second turn's marching by walking in and out, because
   * leaving costs a step and arriving only ever refills to the same figure. A
   * piece that arrives and leaves has left; the refill is the arrival's, not the
   * town's, so standing in the city all turn is worth nothing at all.
   */
  | 'cityRestoresMovement'
  /**
   * **Wading ashore costs this empire nothing** — Admiralty's landing.
   *
   * The shore crossing is a fact about a *pair* of hexes and is therefore priced
   * in `stepCost` and nowhere else (the movement trap): the rule rides the
   * mover's own `MoveProfile`, resolved once per sweep like `embarks`, so the
   * highlight, the estimate and the march all quote the free landing by
   * construction. It is the **landing** half alone — a step from water onto
   * land. Embarking still ends the turn, which is what keeps a sea a sea.
   */
  | 'freeLanding'
  /**
   * **This empire's laden caravans cannot be taken** — Jang Bogo, who
   * drove the raiders from the Yellow Sea (the great-person pass, batch GP2).
   *
   * A *fact about the world* and therefore a `BehaviorRuleId`: what changes is
   * not a verb this empire uses but what everybody else's soldiers may do to its
   * carts, which is `noHealAbroad`'s shape exactly (a rule read on the far side
   * of somebody else's decision).
   *
   * **Read as target selection, not as a blow that lands for nothing.** A laden
   * trader of a protected empire is simply not something to attack
   * (`attackTargetAt`, `combat.ts`) — the one reading the tint, the forecast and
   * the reducer all take, so the hex is not painted, the card is not offered and
   * the command is refused with the sentence a hex holding nothing gets. The
   * alternative — a blow that resolves and does nothing — would have spent the
   * attacker's turn on a shrug and given a player no way to see why.
   *
   * **Melee and shot alike.** The ratified text is *"your trade units cannot be
   * pillaged"*, and a caravan killed by an archer is as taken as one plundered by
   * a spearman: the two seams differ in what the attacker walks away with, not
   * in what the merchant loses. Stated here because it is the one place the
   * reading could have gone the other way.
   *
   * **And the arrival seam with it** (`arriveOnTile`): a winner that kills an
   * escort and steps onto the hex leaves the cart standing — neither plundered
   * nor captured, which is the third thing that could have happened and would
   * have been worse than either. Same rule, second sentence, exactly as the
   * plunder clause itself is written in both places.
   */
  | 'tradersUnplunderable'
  /**
   * **The same protection for a caravan whose route ends abroad** (batch DT6, The
   * Muda; reading 19 of `docs/plans/doctrines-build-triage.md`). It covers melee
   * and shot, at both seams. `cardTraderShielded` is the one reader of the two
   * rules. A route that a war has ended is no route, so the rule stops covering
   * the cart when its owner goes to war with the destination's owner.
   */
  | 'foreignTradersUnplunderable'
  /**
   * **This empire may not lend a luxury in a deal**: The Forbidden Silks (batch
   * DT7, reading 16).
   *
   * One clause in `dealSideError` (`diplomacy.ts`), asked of the seat giving the
   * luxury, through `luxuryLendingBan`. It binds a new loan only, so a deal already
   * signed runs out. It says nothing about a luxury this empire receives.
   */
  | 'noLuxuryLending'
  | 'oneBorrowerPerLuxury'
  /**
   * **An improved luxury hex takes every flat bonus this empire's cards give to
   * a gold building or a Market**: The Laurion Leases (the Commerce Doctrines
   * of 2026-12-16). `buildingBonusHexLines` (`statecraft/evaluator.ts`) finds
   * the bonuses and puts them on the hex as card lines of step 2. A bonus is a
   * `pays` row on a town that counts the town's gold buildings or Markets one
   * by one, or a flat town row whose only scope is a Market. The row's other
   * conditions still apply to the town that owns the hex.
   */
  | 'luxuryHexesTakeBuildingBonuses'
  /**
   * **The capital also gains the yields of the best improved hex of each
   * luxury this empire holds**: The Casa de Contratación (the Commerce
   * Doctrines of 2026-12-16). `capitalLuxuryHexLines`
   * (`statecraft/evaluator.ts`) finds the hexes, and `explainCardCityYields`
   * pays them as card lines of step 3, one line for each luxury.
   */
  | 'capitalTakesBestLuxuryHexes'
  /**
   * **An improved luxury hex also gains the yields of the best hex beside it**:
   * The Haciendas (the Commerce Doctrines of 2026-12-16). The hex fold reads
   * the neighbour through `GroundFacts.bestNeighbour`, beside the works.
   */
  | 'luxuryHexesCopyBestNeighbour'
  /**
   * **A garrisoned town gains the yields of its best worked hex twice** (The
   * Limitanei). `garrisonBestHexLine` (`statecraft/evaluator.ts`) finds the hex
   * and `explainCardCityYields` pays its yields once more, as one card line of
   * step 3. The town centre is not a worked hex.
   */
  | 'garrisonedBestHexTwice'
  /**
   * **A share of a town's food surplus is also paid as production** (The Free
   * Imperial Cities). `percent` is the share and `scope` names the towns. The
   * citizens keep all the food, unlike `surplusToProduction`, which moves it.
   * Read by `surplusBuilderFor` and paid at step 14 (`explainSurplusBuilt`,
   * `yields/town.ts`).
   */
  | 'foodSurplusAlsoBuilds'
  /**
   * **A building this empire bought with faith counts as a faith building**
   * for its cards (The Canons of the Holy Sepulchre). A wonder does not. Read
   * in `countsAsCategory` (`statecraft/evaluator.ts`), which every count, scope
   * and share that asks about a town's buildings goes through. The building's
   * own yields and its other kinds do not change.
   */
  | 'faithBoughtCountAsFaith'
  /**
   * **A town that works a great person's work always celebrates a Festival**
   * (The Joyous Entries). Derived on each reading and never stamped: the town
   * has the Festival's effect (`keepsFestival`), and a Festival it also held
   * does not add a second one. No culture is paid and no Festival is counted
   * as held.
   */
  | 'worksKeepFestival'
  /**
   * **The capital also builds the second item in its queue**, at `percent` of
   * its production toward that item (The Bâtiments du Roi). The first item
   * loses nothing. `secondItemProduction` (`cities.ts`) is the figure,
   * `collectYields` banks it in `City.itemProgress`, and `advanceProduction`
   * completes the item (`settleSecondItem`).
   */
  | 'capitalBuildsSecond'
  /**
   * **This empire always sees the land within the row's `range` of every town
   * that holds its trading post** (The Merchant Newsletters). Read in
   * `sightSources` (`visibility.ts`). High ground does not hide the land.
   */
  | 'postsSee'
  /**
   * **This empire sees what the units and towns of its friends and allies
   * see** (The Resident Ambassadors). Read in `sightSources`
   * (`visibility.ts`), which takes only each partner's own sources, so sight
   * does not pass from one empire to a third.
   */
  | 'friendsShareSight'
  /**
   * **At the end of each turn, each of this empire's towns with walls shoots
   * one enemy unit within the row's `range`** (The Wall Guns). `runWallGuns`
   * (`combat.ts`) is the one reader. A town has walls when it holds a building
   * that `isFortification` admits.
   */
  | 'wallsShoot'
  /**
   * **An enemy unit pays `value` more movement for each hex it enters inside
   * this empire's borders** (The Border Marches). An enemy is a barbarian or
   * an empire at war with this one. `moveProfile` (`pathfind.ts`) reads the
   * rule once for each sweep, and `stepCost` adds the toll to the step.
   */
  | 'slowBorders'
  /**
   * **This empire's military units pillage every enemy hex they enter, at no
   * cost in movement** (The Akinji). `pillageOnTheMarch` (`improvements.ts`)
   * is the one reader, and it asks `pillageError`, so a hex that a unit could
   * not pillage by order is not pillaged on the march. Leaving an enemy hex by
   * road costs the full step, because the march burns the road
   * (`MoveProfile.burnsRoads`).
   */
  | 'marchPillages'
  /**
   * **A commission this empire fulfils opens again with the number in its goal
   * doubled** (The Prorogation). `commissionIsOpen` and
   * `commissionGoalScale` (`statecraft/draft.ts`) are the two readings: the
   * register of fulfilled commissions holds one row for each time, and the
   * goal doubles for each row. A commission whose goal is a yes or a no
   * (`COMMISSION_GOALS_WITHOUT_NUMBER`) does not return.
   */
  | 'commissionsReturn'
  /**
   * **When this empire completes a quest for an independent town, one other
   * independent town it has met, at random, also gives it an envoy** (The
   * Bureau of Tributaries). Read in `runQuest` (`independentTurns.ts`).
   */
  | 'questsPayAnotherTown'
  /**
   * **An independent town joins this empire when the empire completes a quest
   * for it and is its patron** (The Attalid Bequest). Read in
   * `runIndependents` (`independentTurns.ts`), and the town changes hands
   * through `annexTown` (`combat.ts`).
   */
  | 'questsJoinPatronTown'
  /**
   * **The holder has one copy of the luxury the row names** (`resource`), which
   * the map does not have (Jingdezhen's porcelain). The copy counts as the
   * holder's own: it pays as any luxury does, and a deal may lend it.
   *
   * This rule and `holdsMissingStrategics` work only on a row of
   * `data/independents.json`. What an empire holds is remembered between
   * changes of the board, and it is asked for while the list of its live cards
   * is being built. So the readers (`patronLuxuries` and `patronLendsStrategics`,
   * `independentData.ts`) read the patronages, whose changes are announced, and
   * not that list.
   */
  | 'holdsLuxury'
  /**
   * **The holder has one copy of each strategic resource it can see and does
   * not hold** (Hattusa). The copy goes when the holder opens a deposit of its
   * own or borrows a copy, and a deal may not lend it. Read in `netCopies`
   * (`cities.ts`). See `holdsLuxury`.
   */
  | 'holdsMissingStrategics'
  /**
   * **A trade route opens this empire's trading post in each town it
   * passes**: The Estado da Índia (the Commerce Doctrines of 2026-12-16). A
   * town is passed when its own hex is on the route's walk, as for The
   * Caravan Guards. `trade.ts` opens and closes the records
   * (`openPassedPosts`, `closePassedPosts`), and a post still takes
   * `rules.trade.postEstablishTurns`.
   */
  | 'routesPostInPassedTowns'
  /**
   * **When one of this empire's great merchants acts, the empire gains a
   * trading post in every town within the row's `range` of the merchant** (The
   * Levant Company). Towns of every owner count, this empire's own included.
   * Read in `greatPersonActAt` (`greatPeople.ts`) through `cardRangedRule`. Each
   * post is established at once (`writeEstablishedPost`).
   */
  | 'merchantsOpenPosts'
  /**
   * **An empire whose capital follows this empire's religion may not declare
   * war on this empire**: Canossa (batch DT7; one way since the deck rework of
   * 2026-12-24). This empire may still declare war on it.
   *
   * One clause in `declareWarError` (`diplomacy.ts`), asked through
   * `cardFaithfulPeace`. It is asked at each declaration and stores
   * nothing, so a capital that turns away lifts it at once. A war already running
   * goes on.
   */
  | 'faithfulPeace'
  /**
   * **A foreign town holding this empire's paying post lends it a luxury**:
   * The Capitulations (Commerce batch T5; the triage's reading 22).
   *
   * Each foreign town where `cityPostPays` holds lends one kind it has opened,
   * and every figure that copy pays is worth `rules.trade.importedLuxuryPercent`
   * of what an owned seam pays. Read in one walk (`luxuryLoans`,
   * `resourceEffects.ts`), in `state.cities` order, so a kind the empire already
   * holds, or another post already lends, is never lent twice.
   *
   * The Silk Road's routes lent luxuries the same way until batch TT1
   * (`docs/flags.md` (iiiiiii)). That rule, `routesImportLuxuries`, is gone, and
   * this is the only loan left.
   */
  | 'postsLendLuxuries'
  /**
   * **This empire also holds every luxury of a foreign town that holds its
   * trading post** (The Sogdian Colonies). The same walk as
   * `postsLendLuxuries`, which takes one kind from each town. This takes them
   * all. A copy cannot be put in a deal, and the town's owner loses nothing.
   */
  | 'postsHoldEveryLuxury'
  /**
   * **An attack does not break this empire's fortification** — The Marching
   * Camps (Dominion batch D2).
   *
   * Read in the one place an attack spends a turn (`applyCombat`, the surviving
   * attacker's bookkeeping), where the attack would otherwise call
   * `breakFortify`. Moving still breaks it: a melee winner that advances into
   * the hex it took has moved, and `advanceAlongPath` breaks the trench as it
   * always has.
   */
  | 'attackKeepsFortification'
  /**
   * **A piece may move after it attacks** — The Swift Riders' mounted units
   * (Dominion batch D2), narrowed by the row's `class`.
   *
   * The light hull's hit-and-run, given to a land piece: the attack costs
   * `rules.naval.hitAndRunCost` (one point) and the rest of the allowance is
   * kept, which is the triage's reading 21. `hasAttacked` is still set, so it is
   * somewhere to be afterwards and never a second attack. Read in `applyCombat`
   * beside the hull's own marker.
   */
  | 'moveAfterAttack'
  /**
   * **This empire's pieces may attack twice a turn** — The Varangian Guard's
   * Elite units (Dominion batch D2), narrowed by the row's `rank`.
   *
   * The first attack is the hull's price (reading 20): one point of movement,
   * the rest kept, and `hasAttacked` left unset, with the turn written into
   * `Unit.firstAttackTurn`. The second attack ends the turn as any attack does.
   * The turn is compared rather than counted down, so nothing resets it, and a
   * third attack is never possible: Blitz's refill and the hull's
   * hit-and-run both keep `hasAttacked` set on the second.
   */
  | 'secondAttack'
  /**
   * **A blow on a town's walls takes the town to its floor at once** — The
   * Great Bombards' siege units (Dominion batch D2), narrowed by the row's
   * `class`.
   *
   * Read in `planCombat` at the `walls` beat: the damage to the town is
   * whatever it has above the floor, so the forecast and the fight agree that
   * one blow breaks the walls. The town still hits back while its walls stand,
   * and the garrison and the capture are still two more blows.
   */
  | 'breachInOneBlow'
  /**
   * **This empire's units pay only the open-ground price in forest and
   * jungle** (Expansionist batch E3, The Woodland Bands; the triage's reading
   * 28: every land unit, civilians included).
   *
   * Read once a sweep in `moveProfile` into `MoveProfile.ignoresWoods`, and
   * applied in `tileMoveCost`, so the four readers of `stepCost` agree. The
   * rule removes a feature's own movement price (`moveCostOverride`, which
   * forest and jungle carry) and nothing else: a hill still costs its climb.
   */
  | 'woodsWalk'
  /**
   * **A farm of this empire joined to a farm on fresh water by an unbroken
   * chain of its farms counts as having fresh water** (Expansionist batch E3,
   * The Water Courts). Read by `farmWaterOf`, which every fresh-water question
   * about a farm asks. The Watercourses had a one-step rule beside it
   * (`riverFarmsWater`) until batch DS3 removed it with that card's relay.
   */
  | 'farmChainsWater'
  /**
   * **This empire's works of the named rows also count as tended land for
   * its cards, but not as wild land** (Expansionist batch E9, The Two
   * Harvests: farms, mines and lumber mills; the triage's reading 14). The
   * rows are the effect's `improvements`, so the card names them and no code
   * does.
   *
   * Read by `cardFieldsTended` into the ground facts (`GroundFacts.
   * tendedFields`), which the tile test `tended` asks, so a hex line, a count
   * of hexes in borders and a town scope all see it. The commission figure
   * `tendedTiles` reads the same facts. `unimproved` does not change, and a
   * hex asked "improved or tended" counts once.
   */
  | 'fieldsTended'
  /**
   * **A great person's work beside one of this empire's works of the named
   * row counts as that row for its cards** (Scientific batch S5, The Studium
   * Generale; the triage's reading 33). The row is the effect's
   * `improvement`, so the card names the Academy and no code does.
   *
   * Read by `cardWorksCountAs`, which `worksStandInFor` turns into the one
   * reading every card question about a row goes through: the tile tests
   * `improvement` and `anyImprovement` (hex lines, counts of hexes, worked
   * hexes), the town scope `hasImprovement`, and The School of Mines' deposit
   * count. The row's own yield is not a card, so a work that stands in for an
   * Academy does not gain the Academy's science.
   */
  | 'worksCountAs'
  /**
   * **This empire may not found new cities** (Dominion batch D8, The Soldiers'
   * Share). Refused in `foundingError`, and, because a settler would then be
   * worth nothing, a unit that founds cities may be neither built nor bought
   * (`buildError`, the triage's reading 17).
   */
  | 'noFounding'
  /**
   * **This empire's units never gain experience** (Dominion batch D8, The
   * Servian Reforms): no fight, drill, grant or starting rank raises it. Read
   * in `ranks.ts` by the fight's award and by `canEarn`. Experience already
   * earned is kept (the triage's reading 70).
   */
  | 'noExperience'
  /**
   * **This empire's siege units cannot be attacked in melee while one of its
   * melee units stands beside them** (Dominion batch D8, Combined Arms). Refused
   * by `screenError` (`combat.ts`), the one clause the tint, the forecast and
   * the reducer ask.
   */
  | 'siegeScreened'
  /**
   * **This empire's ships raid the shore** (Dominion batch D14, The Longships;
   * the triage's reading 35). At the end of the owner's turn, in the `drill`
   * phase, each of its naval combat units pillages one improved land hex
   * beside it that an empire at war with it owns: the first such hex in
   * neighbour order, never a tended work. It is a full pillage through
   * `pillageAt`, with salvage, riders, tally and record. Read by
   * `raidFromTheSea` (`improvements.ts`) through `cardShoreRaids`, which
   * also asks the row's `class` of each ship and Double Time's repeats.
   */
  | 'shoreRaid'
  /**
   * **A rival town this empire besieges adds no production toward a Magnum
   * Opus** (Dominion batch D14, Circumvallation; the triage's reading 37).
   * Held by the besieger and read in the rival's town: `explainOpusGate`
   * (`yields/town.ts`) holds the town's production at nothing while the Opus
   * is what it builds, the town is under siege (`underSiege`) and a combat
   * unit of a holder who can lay a siege stands beside it
   * (`cardOpusSiegeBy`). Step 13 of `docs/yields.md`, beside the unrest gate.
   */
  | 'siegeProductionBlock'
  /**
   * **This empire's ships blockade** as the heavy hulls do (Scientific batch
   * S1, the Galleass trait; the triage's reading 25), narrowed by the row's
   * `class`.
   *
   * Read through `blockades(state, unit)` (`blockade.ts`), which asks the row's
   * own `UnitDef.blockades` marker first and this rule second. So the places
   * that ask whether a piece blockades (the harbour mouth and the sea lane in
   * `siegeField`) give a card's hulls what the marker gives the heavy line. Only
   * a ship can blockade: the rule says nothing about a land piece.
   */
  | 'blockades'
  /**
   * **A piece that research upgrades heals fully** (Scientific batch S9, The
   * Field Refits; the triage's reading 41). Read in `upgradeUnits`
   * (`tech.ts`) after each upgrade it makes, through `cardBehaviorRuleFor`, so
   * a row may narrow it by `class`. Every upgrade counts: on the turn a
   * technology lands, and later when the resource the new unit needs
   * arrives. A trait a piece gains is not an upgrade and never heals.
   */
  | 'upgradeHeals'
  /**
   * **Research upgrades this empire's pieces without the strategic resource
   * the new unit needs** (Scientific batch S9, The Model Army; the triage's
   * reading 42). Read in `upgradeTargetFor` (`tech.ts`) for a piece on the
   * board, and never in the type reading (`upgradeTargetForType`) that the
   * build list and the obsolescence clause ask, so a new unit still needs the
   * resource. A piece that climbs past the resource gate this way holds no
   * copy (`Unit.unsupplied`).
   */
  | 'upgradeIgnoresResource'
  /**
   * **Each upgrade from research adds strength to the piece for good** (batch
   * DT14, The Nassau Reforms; S16 and reading 32 of
   * `docs/plans/doctrines-build-triage.md`). The row's `value` is the strength.
   * Read through `cardUpgradeStrength` in `upgradeUnits` (`tech.ts`), once for each
   * climb, so a piece that climbs two rungs in one step gains the value once. It
   * is written to `Unit.stamp`, so the piece keeps it when the card is gone.
   */
  | 'upgradeStrength'
  /**
   * **This empire's follower beliefs also pay it in each foreign town that follows
   * its religion** (batch DT15, The Apostolic Camera; S18 and reading 36 of
   * `docs/plans/doctrines-build-triage.md`). Read in `explainCardEmpireYields`, which
   * adds the lines of `explainFollowerLinesAbroad` at step 18 of `docs/yields.md`.
   * The town's owner keeps its own pay, so this reads the lines and moves nothing.
   */
  | 'followerBeliefsPayAbroad'
  /**
   * **Each blow this empire's pieces land on a town raising the Magnum Opus
   * removes a share of the production banked toward it** (Scientific batch
   * S9, The Breaching Batteries; the triage's reading 52). The share is the
   * row's `percent`, and the pieces are the row's `class`. Read in
   * `applyCombat` (`combat.ts`) through `cardOpusBreachPercent`, after the
   * blow lands, on any beat of the siege. The loss is floored.
   */
  | 'workBreach'
  /**
   * **Completing the Opus's technology before any other empire closes the
   * door on the others for a while** (Scientific batch S9, The Closed Book;
   * the triage's reading 50). The turns are the row's `turns`. Read once, in
   * `settleResearch` (`tech.ts`), when this empire completes the technology
   * that opens the Magnum Opus as a world first while the card is seated: it
   * writes `GameState.closedBook`. `buildError` then refuses the Opus to every
   * other empire that does not know that technology until the record's turn.
   */
  | 'closedBook'
  /**
   * **Every town that follows this empire's religion is one of its eyes**
   * (Devotion batch DV5, The Confessors; the triage's reading 22). A town of
   * any other empire whose religion is one this empire is paid by (the town
   * scope `follows`, with this empire as the reader) is a sight source for
   * this empire, at the base city sight (`visibility.citySight`). Its owner's
   * cards and buildings add nothing to it. Read in `sightSources`
   * (`visibility.ts`), so it takes effect whenever this empire's visibility
   * is recomputed. The empire's own towns are sources already.
   */
  | 'followersShareSight'
  /**
   * **A rival town that follows this empire's religion adds no production
   * toward a Magnum Opus** (Devotion batch DV7, The Interdict; the triage's
   * reading 29). Held by the empire whose religion the town follows, and read
   * in the rival's town: `explainOpusGate` (`yields/town.ts`) holds the
   * town's production at nothing while the Opus is what it builds and the
   * town follows a religion the holder is paid by (`cardOpusInterdictBy`).
   * The holder's own towns are never stopped. `siegeProductionBlock`'s sibling, at the
   * same gate of step 13 of `docs/yields.md`.
   */
  | 'workInterdict'
  /**
   * **An enemy soldier this empire kills on ground that follows its religion
   * joins its side instead** (Devotion batch DV8, The Turning of Swords; the
   * triage's reading 30). `barbarianKillsConvert` widened from the wild to
   * the empires and held to the faith's ground. Read in `applyCombat`
   * (`combat.ts`) beside that rule, through `cardTurningSides`.
   *
   * The attack of this empire kills a land military unit of an empire it is
   * at war with, on a land hex that a town following a religion this empire
   * is paid by owns (the `followingTerritory` reading). The unit is not a
   * barbarian and does not stand in a town. It changes sides at full health
   * through `captureUnit`, so it costs no upkeep. As with the barbarian rule
   * it is a capture and not a kill: no kill or death riders and no kill or
   * loss tallies. The loser's war record counts it (`recordWarLoss`).
   *
   * At most once a turn for each card that holds the rule, by an absolute
   * stamp (`PlayerStatecraft.sidesTurned`).
   */
  | 'faithfulKillsConvert'
  /**
   * **Orders this empire holds and has not seated pay part of their yields**
   * (batch DT11, Scutage; the triage's reading 26). The row's `percent` is the
   * part, so 50 is half.
   *
   * Read in one place, `buildLiveEffects`, which pushes a labelled copy of each
   * row `offTheChairRows` admits: a flat or counted line that pays one of the six
   * voices. Every reader of `pays` then works unchanged. Nothing else about a card
   * follows it off its chair. It takes no card out of a chair and puts none in.
   * The walk asks the list it has built so far, so only a government, a Doctrine, a
   * seated Order or a malice can hold this rule.
   */
  | 'collectionPays'
  /**
   * **Training a settler also costs its town a citizen** (batch DT12, The Planted
   * Towns; the triage's reading 47). Read in one place, `realiseItem` (`cities.ts`),
   * for a unit with `foundsCity` that a town trained. A bought, levied or free
   * settler costs nothing. The citizen leaves through `loseCitizen`, so a town of
   * one citizen keeps it, and the town is re-seated at once (register entry 34).
   */
  | 'trainedSettlerCostsCitizen'
  /**
   * **This empire's tended works also count as improved, for every card it holds**
   * (batch DT12, Arcadia). Read by `groundFactsFor` into `GroundFacts.tendedImproved`,
   * which the tile tests `improved` and `unimproved` ask, so a hex line, a count of
   * hexes and a town scope all change together. The commission figure
   * `improvedOnlyTilesWorked` asks the rule too. `tended` stays true, so a hex asked
   * "improved or tended" still counts once.
   *
   * The rule changes what cards read and nothing about the works: a tended work
   * still cannot be pillaged, and The Burning Season still lays its row over one
   * and writes no mark, because those are facts about the hex (`markInsteadOf`).
   */
  | 'tendedCountsImproved'
  /**
   * **Laying a great-person work makes this empire's next great person cheaper**
   * (batch DT16, The Peregrini; the triage's reading 30). `percent` is how much
   * cheaper. Read in one place, `greatPersonWorkAt` (`greatPeople.ts`), through
   * `cardWorkDiscount`, which writes `Player.personDiscount`. A write overwrites, so
   * two works before the next person still give one discount. A prophet's holy site
   * goes through `plantHolySiteAt` and gives none.
   */
  | 'workCheapensPerson'
  /**
   * **A second town counts as this empire's capital for its Orders, Doctrines and beliefs**
   * (batch DT17, The Two Capitals; the triage's reading 33). Read in one place, `cardCapitalIds`
   * (`statecraft/evaluator.ts`), whose docblock lists what asks it and what keeps
   * to the true capital.
   */
  | 'secondCapital'
  /**
   * **Each of this empire's domestic routes carries part of its origin's surplus
   * food to its destination** (batch DT18, The Grand Canal). `percent` is the part
   * for one route, so 50 is half. Read in one place, `cardSurplusCarrier`, and paid
   * by `explainFoodCarried` (`cities.ts`), a list on the growth channel beside
   * `foldCity`.
   */
  | 'routesCarrySurplus'
  /**
   * **More science toward a technology that an empire this one trades with
   * already knows** (The Foreign Correspondents). `percent` is the extra. Read
   * by `explainTechCost` beside the learning alliance's own percentage: the two
   * are added and the price is divided once. "Trades with" is a trade route or
   * a live deal (`tradingPartnerSeats`).
   */
  | 'partnerTechScience'
  /**
   * **This empire's alliances pay it twice** (The Grand Alliance). Read through
   * `alliancePayTimes` for the gold and culture of an alliance
   * (`allianceGain`), the extra science of a learning alliance
   * (`explainTechCost`) and the extra pay of missions in a faith ally's towns
   * (`faithAllianceMultiple`). A defence alliance pays nothing.
   */
  | 'alliancesPayTwice'
  /**
   * **The patron bonus of each independent town whose patron is an ally**, paid
   * to this empire too (The Concert of Europe). Read in the last source of
   * `buildLiveEffects`, off the list built so far. It reads the stored patron
   * of each town, so two allies who both hold the rule never read each other.
   */
  | 'alliesPatronBonuses'
  /**
   * **A mountain in this empire's borders is a manufactory** for its yields and
   * for its cards (The High Towns). The hex fold pays the row's yields with its
   * renewals (`GroundFacts.mountainWork`), and the tile test `improvement`
   * admits the mountain where a card names the manufactory (`worksStandInFor`).
   * It is still unimproved ground, and no other test changes.
   */
  | 'mountainsAreManufactories'
  /**
   * **A technology completed starts a Symposium's effect in each town the row's
   * `scope` admits** (The Court of Rudolf II). Read in `settleResearch`
   * (`tech.ts`), which calls `stampProjectEffect` for each town. Nothing else
   * of the project is paid, and the town has not held it (`projectsHeld`).
   */
  | 'techStartsSymposium'
  /**
   * **A Festival that a town finishes also counts as a Symposium, and a
   * Symposium as a Festival** (The Academy of Secrets). Read in
   * `completeProject` (`cities.ts`), which pays both projects in one step. A
   * great person's act (`holdProject`) does not ask it.
   */
  | 'festivalsAndSymposiums'
  /**
   * **A great merchant each time this empire has spent `value` gold** (The
   * Welser House), counted from the day the rule first held
   * (`Player.merchantLedger`). Read by `payMerchantLedgers`
   * (`freshPayouts.ts`), after every command and every phase, so the purchase
   * that reaches the figure is complete before the offer opens.
   */
  | 'spendingCallsMerchants'
  /**
   * **A building the capital finishes also goes up in each town the row's
   * `scope` admits** (The Inward Roads). Read in `realiseItem` (`cities.ts`).
   * Wonders, empire buildings and the Great Work are left out, and the towns
   * that gain the building pay no completion reward.
   */
  | 'capitalSharesBuildings'
  /**
   * **An enemy unit that ends a turn inside this empire's borders takes `value`
   * damage** (The Pré Carré). An enemy is a barbarian or an empire at war with
   * this one. `runBorderWounds` (`combat.ts`) is the one reader.
   */
  | 'bordersWound'
  /**
   * **Every land hex this empire owns counts as a road for its own units** (The
   * Grenzers). `moveProfile` (`pathfind.ts`) reads the rule once for each
   * sweep, and `stepCost` prices the step. `Tile.road` and the upkeep of roads
   * do not change.
   */
  | 'bordersAreRoads'
  /**
   * **While an empire is at war with the holder, each of its towns that follows
   * the holder's religion makes `percent` production** (The Excommunications).
   * Held by one empire and read in another's towns: `cityYieldPercents`
   * (`yields/town.ts`), through `cardExcommunicationOn`.
   */
  | 'faithfulEnemiesSlow'
  /**
   * **This empire takes `value` cards from each Order hand** (The Estates
   * General). `settleOrderChoice` (`statecraft/draft.ts`) keeps the hand open
   * until they are taken, through `cardPicksPerHand`.
   */
  | 'picksPerHand';

/** A rule of **Statecraft itself** that a card rewrites. Entry XV.b's metaRule. */
export type MetaRuleId =
  // The small playtest set: the lasting rewards of fulfilled commissions, and
  // the effects of a town's rites, are each read this many times.
  | 'commissionsCountTwice'
  /**
   * The value is the count. A row's `scope` limits the rule to the towns it
   * admits (The Jubilee Year's small towns, The Ommegang's celebrating towns).
   * When two rows hold in one town, the larger count applies and they do not
   * add up.
   */
  | 'ritesCountTwice'
  /**
   * **How many times this empire's beliefs pay their yields** (The Holy See).
   * It reaches each belief of the empire: its gods, and the follower and
   * enhancer beliefs of each religion it holds the holy city of. Only the
   * clauses that pay a yield are read again (`yieldClausesOf`), so happiness,
   * authority, strength and pressure stay as printed.
   *
   * The extra reading is pushed under the card that asks for it, as an
   * amplifier's rise is. So it does not raise, and is not raised by, The
   * Doctors of the Church: the two add up. Only a source walked before the
   * gods can hold it. The Holy See is a Doctrine.
   */
  | 'beliefYieldsCountTwice'
  | 'sealTurns'
  /**
   * **How many times this empire's Orders' turn effects happen** (Dominion
   * batch D7, Double Time; the user's ruling of 2026-10-16, the smaller
   * reading). The value is the count: 2 is twice. It reaches only Orders, and
   * of their effects only those that happen at the end of a turn or every few
   * turns: periodic boons, periodic musters, drills and harvests (the
   * triage's reading 3). Renown trickles, yields, timed effects, commissions
   * and Doctrines are not repeated. Read by `turnEffectRepeats`.
   */
  | 'turnEffectRepeats'
  /**
   * **How many times this empire's Orders count each technology it
   * completes** (Scientific batch S6, The Age of Reason; Double Time's
   * shape). The value is the count: 2 is twice. Read by `techCountsFor` in
   * two places: where the `tech` occasion pays an Order's riders (each rider
   * rides that many times), and where `settleResearch` writes the
   * `techCompleted` and `charterTechCompleted` tallies. A Doctrine, a
   * building, a technology's own effects and a great person's legacy are
   * read once.
   */
  | 'techCountsTwice'
  /** Multiply future tally gains for seated Scalers. Commissions use their usual count. */
  | 'scalersCountTwice'
  /**
   * **How many times this empire reads each legacy it holds** (Magisterial
   * batch MG8, The Immortals; the triage's reading 22). The value is the
   * count: 2 is twice. Read once, at `liveEffects`' legacy source
   * (`buildLiveEffects`), off the effects already walked: each legacy that is
   * not revoked is pushed that many times, as if the person had been spent
   * that many times. A yes-or-no rule gains nothing from the second reading.
   * The counts of people and families (`Player.legacies`,
   * `Player.greatPeopleRecruited`) do not change.
   *
   * Only a source walked before the legacies can hold it: the government,
   * the Doctrines, the Orders in chairs, the malices, the beliefs and the
   * wonders. The Immortals is an Order.
   */
  | 'legaciesCountTwice'
  /**
   * **How many times this empire reads each of its gods** (batch DT9, The
   * Serapeum). The value is the count: 2 is twice. Read once, at
   * `liveEffects`' pantheon source (`buildLiveEffects`), off the effects
   * already walked: each god in `Player.pantheon.beliefs` is pushed that many
   * times. `offerRider` is read once, because the card doubles a god's effects
   * and not the offers a god gives (the triage's reading 28). A follower or
   * enhancer belief is not a god and is read once.
   *
   * Only a source walked before the pantheon can hold it: the government, the
   * Doctrines, the Orders in chairs and the malices. The Serapeum is a Doctrine.
   */
  | 'godsCountTwice'
  /**
   * **This empire also reads the other governments of its tier** (batch DT9,
   * The Union of Lublin). Read once, at `liveEffects`' first source, in
   * `buildLiveEffects`: after the held government, each other row of
   * `governmentsAtTier` is pushed under its own name. The tier is the held
   * government's, read fresh each walk, so an adoption moves it. `slotRider` is
   * left out, and chairs come from the held government alone (the triage's
   * reading 29). The value says nothing and is written as 1.
   *
   * The walk reaches the governments before the Doctrines, so this rule is read
   * off `PlayerStatecraft.doctrines` directly and only a Doctrine's top-level
   * row can hold it. The Union of Lublin is the one such row.
   */
  | 'governmentsOfTier';

/** What an amplifier reaches into. */
export type AmplifierTarget =
  /**
   * **How many copies this empire's own strategic seams supply** — Strategic
   * Exports' doubling (batch C7).
   *
   * The user's ruling is what makes it an amplifier rather than anything that
   * touches the board: *"it doesn't need to modify map state, just the player
   * data on resource totals"*. So no card writes `Tile.resourceCopies`, the
   * tile facts stay placed-once, and this scales the empire's **total** on the
   * way out of the sweep.
   *
   * Read in `resourceCopies` and in `controlledHoldings` (`cities.ts`), on the
   * one term the two folds share — what the empire's own opened tiles supply —
   * and **outside the memo those two walks are kept in**. Two reasons, and both
   * are load-bearing:
   *
   *   · the walk is remembered on the economy clock, and that clock does not
   *     move when a card is slotted. A law read inside it would leave every copy
   *     count stale for the rest of the turn, and a stale copy count is a unit a
   *     seat can or cannot build — a played game parting from a replay of its
   *     own log;
   *   · copies another empire **lent** you are not your deposits. The card says
   *     *your* strategic resource deposits, so the factor reaches the term the
   *     ground supplies and neither of the two terms a bargain moves.
   *
   * Strategic rows only, which is the card's own word: asked of
   * `ResourceDef.kind`, so a luxury seam is untouched however large the share.
   */
  | 'strategicCopies'
  /**
   * **How many copies a luxury deposit with a mine on it supplies** — Royal
   * Assays' extra copy (batch C8).
   *
   * `strategicCopies` one kind over and one dial across: that one is a *share*
   * of the whole term this empire's own strategic seams supply, and this is a
   * **flat step per deposit** (`amount`, read through `cardAmplifierFlat`), which
   * is what "each deposit provides one additional copy" says. A share could not
   * have said it — half again on three seams is not one more from each.
   *
   * Everything C7 established about the other target holds here unchanged, and
   * for the same reasons:
   *
   *   · read in `resourceCopies` (`cities.ts`) and **outside the memo** the map
   *     walk is kept in, because that memo sits on the economy clock and a card
   *     slotted mid-turn does not move it. A stale copy count is a unit a seat
   *     can or cannot build;
   *   · applied to the term the **ground** supplies, so a copy lent to this
   *     empire gains nothing and a copy lent away comes off the raised figure
   *     rather than being raised with it;
   *   · no tile is written. The map's own quantities are placed once in
   *     `newGame` and stay what they were.
   *
   * What differs is the narrowing: **luxury rows with a mine standing on them**.
   * The kind is `ResourceDef.kind`, the work is the improvement on the hex, and
   * the deposit has to be open to this empire like any other — the sweep counts
   * qualifying deposits beside the copies they supply, so the law multiplies a
   * figure the walk already had rather than walking the map a second time.
   *
   * The card says "improved … with a mine", which the mine itself satisfies: a
   * mine is an improvement, so there is no second test for "improved".
   */
  | 'luxuryMineCopies'
  /**
   * **How many more copies a strategic deposit supplies while a named work
   * stands on it** (Scientific batch S5, The School of Mines: one more for each
   * Academy on a strategic resource; the triage's reading 32). A flat step per
   * deposit (`amount`), and the work is the effect's `improvement`.
   *
   * `luxuryMineCopies`' bargain on the other kind: read in `ownCopies`
   * (`cities.ts`), outside the copies memo, on the deposits this empire's own
   * ground supplies. The sweep keeps the opened deposits that carry a work, and
   * `cardDepositWorkCopies` asks each one the card vocabulary's `improvement`
   * tile test with the empire's ground facts, so a work that stands in for an
   * Academy under The Studium Generale counts too. Only a deposit the empire
   * can see is opened, so the sight gate holds by construction.
   */
  | 'depositWorkCopies'
  /** The flat happiness every unique luxury pays. */
  | 'luxuryHappiness'
  /**
   * What a *duplicate* copy of a luxury is worth, as a share of the first.
   *
   * A row with `yieldsOnly` reaches only the luxury's flat yields (Commerce
   * batch T5, The Casa da Índia). See that field.
   */
  | 'luxuryDuplicates'
  /** Extra luxury copies added to the counts used by cards, without changing innate happiness. */
  | 'luxuryCounts'
  /**
   * **What a luxury copy this empire lends in a deal is still worth to it**, as
   * a share of one copy (Commerce batch T5, The Commenda; the triage's reading
   * 2). Read in three places, all outside the holdings memo, because a card
   * seated mid-turn does not move the economy clock:
   *
   *   · the card counts and Corner the Market's figure add the share of each
   *     lent copy, rounded down (`countedLuxuryCopies`, `cities.ts`);
   *   · a kind the empire now holds only through lent copies is held at the
   *     share (`lentLuxuriesKept`, `resourceEffects.ts`), as a post's loan
   *     is held, and the happiness meter pays it at the share (`meters.ts`);
   *   · a per-copy line pays the share for each lent copy.
   *
   * The deal gate (`availableCopies`) and the bots' last-copy checks do not
   * read it, so one copy is never lent twice. Clamped to 0 to 100.
   */
  | 'lentLuxuryCopies'
  /**
   * How long a **timed** effect runs — Chichen Itza's fifty percent.
   *
   * Read where a rite's `expiresTurn` is computed (`performRiteAt`), on the
   * duration, floored once. It stays a comparison and never becomes a countdown:
   * the amplifier changes what turn a blessing is stamped to expire on and
   * nothing anywhere ticks anything, which is `TimedEffect`'s whole rule. Read
   * at the moment of the stamp for `cardExtraCharges`' reason — a blessing that
   * got longer when the wonder finished would be re-deriving a fact the state
   * already wrote down.
   */
  | 'riteDuration'
  /**
   * What a **trade route** pays — the Merchant League's fifty percent, and The
   * Sea Charter's.
   *
   * Read in `explainRouteYieldBetween` (`routeYields.ts`), which is where the three
   * lines of a route's figure are folded, and it joins as **one more line of
   * that list** rather than as a multiplication afterwards: rule 5 for a
   * caravan. The route's owner is the origin's, which is the seat that sent it.
   */
  | 'routeYields'
  // `'founderTrickle'` was a target here: a share on what founding a religion
  // pays its founder. Apostles was its only row, and batch B1 made that belief
  // a cheaper apostle, so the target and its reader went.
  /**
   * What a **great person's act** pays — Leonardo, whose notebooks make another
   * man's one afternoon worth two.
   *
   * Read in `greatPersonActAt` (`greatPeople.ts`), on each family's own figure
   * before it reaches the seam that banks it, so a doubled engineer pours twice
   * the hammers through the *same* `settleProductionWindfall` and a doubled
   * scholar twice the beakers through the same `settleResearchWindfall`. It
   * reaches the act and never the **work**: a citadel is a thing on the ground
   * and has no figure to amplify, which is the honest split rather than a
   * silence.
   *
   * An act is not a project (Entry XXVI) and this is not a `projectRider`: a
   * project is a queue row that pays every turn, and an act happens once.
   */
  | 'greatPersonAct'
  | 'greatPersonUses'
  /**
   * What a **city project's one-time burst** pays (the deck rework of
   * 2026-12-24: The Disputations, The Chorus Trainers). `project` on the row
   * names the project. Read by `cardProjectBurstPercent` alone, both when a
   * town finishes the project and when a great person's act holds it there. On
   * an act it adds to the act's own share, and the sum is applied once. The
   * ten-turn effect does not change.
   */
  | 'projectBurst'
  /**
   * How many turns a **city project's effect** lasts (The Feast of the Muses).
   * Read by `projectEffectTurns` (`cities.ts`) as the effect is stamped, so a
   * finished project and a great person's act both last longer, and an effect
   * that already runs keeps its end turn.
   */
  | 'projectDuration'
  /**
   * What **city connections** pay — Nanaivandak's road home, both halves of it.
   *
   * Read in `explainEmpireGold` (`empireGold.ts`), on the connection line's own
   * figures, and it joins that fold as the line's own total rather than as a
   * multiplication afterwards — rule 5 for a treasury, exactly as `routeYields`
   * is rule 5 for a caravan. It reaches the connections and nothing else: road
   * maintenance and the two payrolls are separate lines of the same list and are
   * not what a merchant's ledger made cheaper.
   *
   * The **second target that reads `amount`**, and the one that shows why that
   * field is generic rather than a favour to Ea-nāṣir: a connection's gold is
   * quoted *per city*, so "+2 gold for each city connected to your capital" and
   * "+10% gold from those connections" are one card's two dials on one figure,
   * and Nanaivandak carries both on one row.
   *
   * It reaches the connection gold only. The gold of a trading post is on the
   * same treasury line since 2026-12-26 and is not raised.
   */
  | 'connectionYields'
  /**
   * What a **Triumph** pays in renown — The Academy of Deeds' "every Triumph
   * pays its renown twice over".
   *
   * Read in `awardTriumph` (`triumphs.ts`), on the row's printed figure, before
   * `settleRenownWindfall` banks it — Entry XVIII.5's discipline at the fifth
   * bucket: the figure is composed once, so what the annal announces and what
   * the pool receives are one number. It reaches a Triumph's lump and never the
   * buildings' trickle, which is a different line of `explainRenown` and a
   * different sentence.
   */
  | 'triumphRenown'
  /**
   * **What a capture pays** (Dominion batch D6, Vae Victis: "your capture
   * rewards are paid twice"). Read in `windfallPayout` on the `capture`
   * occasion. It scales the yields, the renown and the faith pressed by every
   * Order's capture rider, Spolia's production included. It does not scale a
   * timed effect, a unit, a heal or a free draft, a commission's reward, or a
   * Doctrine's rider (the triage's reading 6).
   */
  | 'captureRewards'
  /**
   * **What a pillage pays the raider** (Dominion batch D12, Commission: Harry
   * the Border: "your mounted units gain +50% yields from pillaging"). Read in
   * `windfallPayout` on the `pillage` occasion. It scales every yield the raid
   * pays: the base plunder and the yield grants of every card's rider,
   * Doctrines included. It is applied once to each figure, after the riders'
   * own percentages. Renown, faith pressed, heals, strikes and the spread are
   * not yields and do not change (the triage's reading 2). A row's `class` is
   * asked of the raider (`WindfallOccasionFacts.actor`), so the hexes The Horde
   * spreads to count too.
   */
  | 'pillageRewards'
  /**
   * **What a great general's aura is worth** (Dominion batch D8, The Strategoi:
   * "your great generals' strength aura is doubled"). Read in
   * `generalAuraLines` (`combat.ts`) on the rule book's figure. It does not
   * reach a general's one-time rally (the user's answer on the sheet).
   *
   * Since Dominion batch D12 the flat step (`amount`) is read too, and it may
   * be scaled by a count (`perCount`, `max`): The Marshalate's +1 for each
   * great general gained, at most +5. The step is added to the rule book's
   * figure before the share, so The Strategoi doubles it too (reading 22).
   */
  | 'generalAura'
  /**
   * **How far a great general's aura reaches**, in hexes (The Marshals of the
   * Empire). Only the flat step (`amount`) is read, in `generalAuraLines`.
   */
  | 'generalAuraRange';

/**
 * A rule about how an offer *pays*, as against how big it is.
 *
 * `discoveryOfferSize` used to sit here as a placeholder for "this card makes a
 * discovery deal more options" and is gone: the size of an offer is now a fold
 * of its own (`explainOfferSize`), one evaluator for all four drafts, and a rule
 * id that named one of them would have been a second answer to the same
 * question. What is left is the shape this list was always for — a rule about
 * what happens when the offer is *answered*.
 */
export type OfferRuleId =
  | 'discoveryClaimAll'
  | 'doubleScoutDiscovery'
  | 'additionalCharter'
  /**
   * **A fourth card in each Order hand: a commission of the seat's tier**, if
   * its pool has one left (The Cursus Honorum). Read in `drawOrderOffer`.
   */
  | 'additionalCommission';

/**
 * Which draft an `offerRider` widens.
 *
 * The five offers a game deals, plus the `'all'` that widens every one of them —
 * the Leaning Tower's line, and John Dee's. Kept as a string union here rather
 * than derived from the rules block so a JSON row that names a sixth kind fails
 * to compile against the table rather than silently widening nothing. It is
 * `OfferKind` (`statecraft.ts`) plus `'all'`; the two move together, and the
 * great people pass added `'greatPerson'` to both.
 */
export type OfferRiderScope =
  | 'order'
  | 'doctrine'
  | 'belief'
  | 'discovery'
  | 'greatPerson'
  | 'all';

/**
 * The occasion a `windfallRider` rides on — Entry XVIII's payouts, and the
 * moments that ought to have one.
 *
 * **A rider is part of the printed number.** Entry XVIII.5 says a windfall pays
 * its printed figure exactly, with no percentages, no meter tiers and no Entry
 * XVII staging — and a rider does not violate that, it *changes what is
 * printed*. A chop under The Woodwrights is a 40⚙ windfall, not a 20⚙ windfall
 * multiplied by something afterwards: `windfallGrant` composes the base and its
 * riders into one figure, and that figure is what the settlement banks, what the
 * preview promises and what the announcement says. Nothing downstream of that
 * one function ever sees the base again.
 */
export type WindfallOccasion =
  | 'draftRerolled'
  | 'citizenSpent'
  | 'hexClaimed'
  /** One of the empire's missions opened in a town (`runMissionOpenings`). */
  | 'missionOpened'
  | 'ageEntered'
  /** A forest felled (`chopFeature`). */
  | 'chop'
  /** A barbarian camp cleared (`arriveOnTile`). */
  | 'camp'
  /** A city gained a citizen (`settleGrowth`). */
  | 'growth'
  /**
   * A city **founded** (`foundCityAt`) — The Charter of the Marches' bounty for
   * planting another flag.
   *
   * `CardFoundingRiderEffect` and this occasion are two questions about the same
   * moment and neither is the other, which is why both exist: that shape says
   * what the new town is founded *with* — a citizen, a granary, a road home —
   * and this says what the **empire** is paid for having founded it. A charter
   * that granted culture through the rider would have had to invent a place to
   * put it, because a rider is read by the town being built and culture belongs
   * to the realm.
   *
   * It fires for the founding and not for a capture: a captured town is
   * somebody else's founding, and `capture` is its own occasion.
   */
  | 'found'
  /** Any item completed. */
  | 'completion'
  // **There is deliberately no `purchase` occasion**, and finding out why is
  // what the one-completion-routine rule is worth: a bought thing is realised
  // through `realiseItem` exactly as a built one is, and `payCompletionRiders`
  // lives *inside* that routine — so `unitCompletion` already fires for a unit
  // however it was paid for. Rites of Passage's "buying or completing a unit"
  // is therefore **one row**, and an occasion added beside it would have paid
  // that card twice for one warrior. The day a card wants to pay on a purchase
  // and *not* on a completion, that is a real distinction and earns a member.
  /** A building completed. */
  | 'buildingCompletion'
  /** A unit completed. */
  | 'unitCompletion'
  /** A city captured. */
  | 'capture'
  /** A discovery claimed (`claimDiscoveryAt`). */
  | 'discovery'
  /** One of this empire's units died. */
  | 'death'
  /** This empire killed somebody. */
  | 'kill'
  /** An improvement pillaged (`pillageAt`). */
  | 'pillage'
  /**
   * A worker **laid down an improvement** (`buildImprovementAt`) — The Flood
   * Festival's faith for each hex of burned country (shared Expansionist and
   * Devotion card, batch S). The improvement travels as
   * `WindfallOccasionFacts.improvement`, and a rider names the one it pays for
   * with `CardWindfallRiderEffect.improvement`.
   *
   * A great person's work is paid here too (`payWorkLaidRiders`). Since
   * Magisterial batch MG9 the moment also carries its hex
   * (`WindfallOccasionFacts.hex`), so a rider's tile test (`on`) can ask
   * what now stands there: The Landmark Bounds asks for a great-person work.
   */
  | 'improvementBuilt'
  /** A laden caravan destroyed (`settleTraderPlunder`, the trade pass). */
  | 'pillageTrader'
  /** A technology completed (`settleResearch`). */
  | 'tech'
  /** A tile bought (`purchaseTileAt`). */
  | 'tilePurchase'
  /**
   * **A season started** (Devotion batch DV4, the triage's reading 9). A rite
   * with no `atOnce` started in one of this empire's towns (`performRiteAt`),
   * or a prophet's rite over the realm, paid once in each town it reaches, in
   * `state.cities` order (`sayRiteOverRealm`). The Votive Offering and the
   * Restoring of the Host act at once, so they do not pay it.
   *
   * It carries the town (`WindfallOccasionFacts.townId`) and its citizens
   * (`population`), so a rider's `inTown` scope and a grant's
   * `fromOccasion: 'population'` can read them (The Psalter). The `riteStarted`
   * tally is raised at the same moments.
   */
  | 'rite'
  /**
   * **A foreign town turned to this empire's religion** (Devotion batch DV6,
   * feature F; the triage's readings 3 and 4). Paid to the empire the
   * religion pays (`religionFounder`) each time a town that empire does not
   * hold turns its majority to the religion: by the tide or by a
   * lump. A town of the empire's own that turns pays nothing, so a
   * town turned by a capture's lump or a founding's lump pays nothing either.
   *
   * The moment is queued where the town turns (`noteFirstConversion`,
   * `religion.ts`) and paid when the pressing that turned it ends: after the
   * tide's sweep, or at the end of a lump (`drainConversions`). The queue is
   * paid in the order the towns turned. A lump a rider pays here (Pentecost)
   * can turn more towns, and they join the end of the queue. A town queues
   * the moment at most once a turn for each religion (`City.convertedOn`), so
   * a chain always ends.
   *
   * It carries the town (`WindfallOccasionFacts.townId`), its citizens when
   * it turned (`population`), and `firsts` with `conversion` the first time
   * the town turns to this empire's faith (The Mass Baptisms). The town is
   * foreign, so a rider's `inTown` never admits it. Food and production a
   * rider pays land in this empire's town nearest to the town that turned.
   */
  | 'townConverted'
  /**
   * A thing **bought** with gold or faith (`purchaseItemAt`, Entry XXIX).
   *
   * The member the comment above says would one day be earned, and Crassus is
   * what earned it: *"−1 happiness for 10 turns after every purchase"* is a card
   * that wants to pay on a purchase and emphatically **not** on a completion — a
   * penalty on buying your way out of a queue is no penalty at all if building
   * the same warrior triggers it. That is the real distinction the note asked
   * for, so this occasion fires *only* from the purchase verb, and
   * `unitCompletion` goes on firing for a bought unit exactly as it did (Rites
   * of Passage is still one row and still pays once).
   */
  | 'purchase'
  /**
   * **This empire declared war** (`declareWarAt`, `diplomacy.ts`) — The Casus
   * Belli's ten turns of fury.
   *
   * The declaring side only, and only against a real empire: `declareWarError`
   * has already refused the wild by the time the war is opened, so there is no
   * clause here about raiders. The seat declared upon is paid nothing — a card
   * that fired for the defender would be a different card, and the design has
   * not written one.
   *
   * It fires on the **declaration**, which is a moment, and what it hangs is a
   * `grant.timed` — so a Casus Belli that was on the bench when the herald rode
   * out sees nothing, and one unslotted the turn after keeps what it already
   * bought. That is `windfallRider`'s ordinary reading of "while slotted" and it
   * is why this is an occasion rather than a standing `atWar` condition: the
   * card pays for *starting* a war, not for being in one.
   */
  | 'declareWar'
  /**
   * **The calendar came round** — a `periodic` Order's own boon, fired by
   * `runPeriodicBoons` when its slot's absolute stamp is reached.
   *
   * The one occasion in the union with no event behind it at all: a chop is a
   * forest felled and a capture is a town taken, and this is simply a turn
   * arriving. It is here rather than outside the vocabulary because the boon *is*
   * a windfall — its figure is composed once, riders and all, before anything is
   * banked (Entry XVIII.5), and a card that says "your boons pay more" is then an
   * ordinary `windfallRider` on this occasion rather than a second kind of thing.
   *
   * Fired once per firing slot, so an empire holding two periodic Orders that
   * come round on the same turn pays two windfalls — the riders ride each.
   */
  | 'periodic'
  /**
   * **A great person was spent on its family's boon** (`greatPersonActAt`) —
   * The Great Poets' quickened years of work and song.
   *
   * `declareWar`'s shape rather than a chop's: the act has no figure of its own
   * here — what a scholar's beakers or an artist's culture come to is composed
   * inside the act itself, ageing and Leonardo's share included (Entry XVIII.5),
   * and banked through that family's own seam — so this occasion pays the
   * **riders and nothing else**, with a base of nought. A card that wanted to
   * scale the act's own figure says `effectAmplifier` at `greatPersonAct`, which
   * is the reading that reaches the arithmetic; this is the moment beside it.
   *
   * Narrowed by `CardWindfallRiderEffect.family`, so "when one of your artists
   * finishes a work" is one row on one occasion rather than five occasions.
   *
   * It fires for the **act** and never for the **work**: a citadel is a thing on
   * the ground and a boon is a moment, which is the same split the amplifier's
   * own docblock states, and `TallyOccasion`'s `greatPersonSpent` already counts
   * both for the cards that mean to. Since Magisterial batch MG8 the
   * `greatPersonSpent` moment of this union is paid for both too, after this
   * one.
   */
  | 'greatPersonAct'
  /**
   * **One of this empire's units earned a rank** — Honours of the Legion, The
   * Tactica and Up Through the Ranks (Dominion batch D1).
   *
   * Fired by `settleRanksEarned` (`cities.ts`) once for each rank reached, so a
   * unit that goes from no rank to Elite in one step pays twice: once as a
   * Veteran and once as an Elite. Every way a unit gains experience reaches it:
   * a fight, a drill at the end of a turn, The Armed Colony's escort, and a unit
   * that is gained already holding a rank. The last is the user's ruling of
   * 2026-10-16: a unit that starts as a Veteran counts as earning the rank.
   *
   * It carries the rank reached (`WindfallOccasionFacts.rank`, which
   * `CardWindfallRiderEffect.rank` narrows on), the unit's type as the actor and
   * its strength, read the way a completion reads it: the roster's figure plus
   * the unit's stamp. Food and production a rider pays land in the town nearest
   * the unit.
   */
  | 'rankEarned'
  /**
   * **A town's unrest ended** (Dominion batch D4): The Provincial Census. Paid
   * by `endUnrest` (`unrest.ts`) in three cases: the town's pacification
   * filled, a card pacified it at once (The Bakufu, The Consular Roads), or it
   * was pacified at capture (Pax Romana). It carries the town's `population`.
   */
  | 'pacified'
  /**
   * This empire **razed a town taken by force** (Dominion batch D5): The Sack.
   * "Taken by force" is `City.capturedOn`, so a town ceded at a peace does not
   * count (the triage's reading 48). Paid by `razeCityAt` (`diplomacy.ts`)
   * after the town is gone, so its food and production land in the owner's
   * nearest other town. It carries the town's `population` as it stood.
   * Razing a town the empire founded pays nothing.
   */
  | 'raze'
  /**
   * This empire **gained a great person** (Dominion batch D5): The Mural Crown.
   * Paid by `settleGreatPersonChoice` (`greatPeople.ts`), the one place a great
   * person joins an empire, with the person's `family`. The person is already
   * counted (`Player.greatPeopleByFamily`) when the riders pay, so a general
   * gained now counts toward its own payout (the triage's reading 33).
   */
  | 'greatPersonGained'
  /**
   * This empire **made peace** (Dominion batch D6): War Reparations and
   * Danegeld. Paid by `settlePeacePair` (`diplomacy.ts`) to each side, after
   * the terms are honoured and the war is closed, through `payOccasionRiders`.
   * It carries what this side won in that war: `takenPopulation` and
   * `hexesPillaged` (the triage's reading 31). An empire destroyed in a war
   * makes no peace, so this does not fire then.
   */
  | 'peace'
  /**
   * This empire **met a commission's goal** (Dominion batch D11, The Ovation;
   * the triage's reading 34). Paid by `runCommissions` (`commissions.ts`) through
   * `payOccasionRiders`, once for each commission met, after its reward is
   * paid. A commission of any deck fires it. It carries no facts, and its food
   * and production land in the capital.
   */
  | 'commissionMet'
  /**
   * **A town of this empire completed a rite** (The Rites of Zhou): the rite ran
   * for its ten turns, and again for each ten turns more. A rite that another
   * takes the place of early is not complete. Paid by `settleCompletedRites`
   * (`religion.ts`) at the end of the last of the ten turns, once for each town
   * and each rite. It carries the town (`townId`) and its citizens.
   */
  | 'riteCompleted'
  /**
   * **A town of this empire held a city project** (the deck rework of
   * 2026-12-24, The Crowned Poets). The tally moment of the same name says when.
   * It carries the project, its cost in that town (`projectCost`) and the town.
   */
  | 'projectHeld'
  /**
   * This empire **completed an independent town's quest** (The Court Gifts,
   * The Court of Petitions). Paid by `runQuest` (`independentTurns.ts`). It
   * carries no facts, and its food and production land in the capital.
   */
  | 'questCompleted'
  /**
   * **A town grew past the most citizens it has ever had** (Expansionist batch
   * E2): The Freedom of the City. Paid by `settleSizeRecord` (`cities.ts`)
   * once for each new size, in rising order, with that size as `population`.
   * Any gain reaches it: growth, a population grant or a citizen coming home
   * from a levy. A town's record never falls, so a rider narrowed by
   * `atPopulation` pays once in the life of a town. Food and production land
   * in the town.
   */
  | 'sizeRecord'
  /**
   * **The world took a census** (Expansionist batch E2): The Tax Rolls. Paid
   * by `runCensus` (`census.ts`) to every real empire, in seat order, with the
   * empire's citizens as `population`. The census itself pays only its leader
   * (a Triumph); this occasion pays every empire's own cards. There is no hex,
   * so food and production land in the capital.
   */
  | 'census'
  /**
   * **A town became connected for the first time** (Expansionist batch E2): The Opening of the Roads. Paid by the
   * `roadJoinings` phase (`roadJoinings.ts`) with the town's `population`. The
   * town keeps a list of the empires it has paid this for
   * (`City.joinedBy`), so each owner is paid once for each town, and a town
   * that is lost and taken back pays nothing more. Food and
   * production land in the town.
   */
  | 'joinedToCapital'
  /**
   * This empire **disbanded one of its units** (Dominion batch D7): The
   * Legions' Labour, and Expansionist's Veteran Colonies after it. Paid by
   * `applyDisbandUnit` (`commands.ts`) after the unit is gone, at the hex it
   * stood on, with the unit's type as `actor`. It carries the town the unit
   * stood in, if it stood in one of this empire's towns (`townId`), and the
   * unit's production cost (`unitCost`), which a unit raised for free does not
   * carry. Creditors taking a unit for debt is not a disband.
   */
  | 'disband'
  /**
   * **A card entered this empire's collection** (Commerce batch T7). The
   * shared The Art Dealers rode it until batch R1, when it became a pay for
   * each card seated. Magisterial's The Court Painter (batch MG2) and The
   * Accessions Register (batch MG5) ride it now. Paid by `payCardDrafted`
   * (`statecraft/draft.ts`) through `payOccasionRiders`, at the capital, so
   * food and production a rider pays land there.
   *
   * Two ways fire it, and both go through `settleCardTaken` (`cities.ts`),
   * the one caller of `payCardDrafted` (Magisterial batch MG14):
   *
   *   · the pick of an Order hand (`applyChooseOrder`, `commands.ts`);
   *   · the card The Cabinet of Curiosities draws (`raiseOnDraft`,
   *     `cities.ts`), with no price.
   *
   * `settleCardTaken` pays the moment last: after the card is in the
   * collection, its charter is applied and its on-draft grants are paid. So:
   *
   *   · an ordinary card and a charter both count, because both enter the
   *     collection the same way;
   *   · a pick from a free hand (The New Code) counts, because it is the same
   *     pick;
   *   · a Reform does not count, and neither does a Doctrine, a belief, a discovery, a great person or a malice the
   *     world seats.
   *
   * The card just drafted is in the collection and not in a chair, so it does
   * not pay for itself. The docblock on `payCardDrafted` names every way a
   * card enters the collection.
   *
   * Since Magisterial batch MG5 it carries one fact: the culture the hand
   * cost (`handPrice`), read off the offer before the pick removes it. A
   * pick from a free hand carries none. The Court Painter pays a flat figure;
   * The Accessions Register pays a share of the price.
   */
  | 'cardDrafted'
  /**
   * **One of this empire's trading posts became established** (Commerce batch
   * T3): The Fondaci. A post is established when a full post term has passed
   * since its record opened (`cityHoldsPost`, `routes.ts`). It fires once for
   * each post, at home or abroad. A route writes a post at both of its ends,
   * so one route to a new town can establish two.
   *
   * Paid by `payPostEstablished` (`trade.ts`) through `payOccasionRiders`,
   * with the post's town as `townId` and its citizens as `population`. Food
   * and production a rider pays land in the town of this empire nearest to
   * the post.
   *
   * Two seams call that helper, and its docblock names them:
   *
   *   · `runPostEstablishments` (`trade.ts`), a sweep of `City.posts` in the
   *     `roadJoinings` phase. It fires for each post whose term ends on the
   *     turn that is resolving. The moment fires whether or not the post pays
   *     that turn: a war or a blockade stops a post's pay, not its record;
   *   · a writer that puts down a post already established (Commerce batch
   *     T4, The World's Fair) calls the helper itself.
   */
  | 'postEstablished'
  /**
   * **This empire adopted a government** (Magisterial batch MG7, feature G;
   * the triage's reading 17): The Sed Festival. Paid by `adoptGovernmentAt`
   * (`statecraft/draft.ts`) through `payOccasionRiders`, at the capital,
   * after the council is re-seated and the Triumph is awarded, and before the
   * Doctrine offer is drawn. It carries no facts.
   *
   * The riders are read after the re-seating, so only a card in a chair of
   * the new council pays. An empire adopts at most four times a game (tiers
   * 4, 10, 18 and 26), and each banked offer is spent once.
   *
   * It is not the Triumph of the same name (`Occasion` in `occasions.ts`): the
   * Triumph is a moment the world announces, and this is the moment a card
   * rider is paid at. The two are asked at the same point of the adoption.
   */
  | 'governmentAdopted'
  /**
   * **One of this empire's great people was spent** (Magisterial batch MG8;
   * the triage's reading 21): The Last Commission and the shared Sacred
   * Patronage. Paid by `spendGreatPerson` (`greatPeople.ts`), the one place a
   * person is spent, through `payOccasionRiders`, at the capital. Both verbs
   * reach it: an act and a work. So it fires once for each person, after the
   * legacy is pushed, the `greatPersonSpent` tally is written and the piece is
   * removed.
   *
   * It carries the work the person laid, if it laid one
   * (`WindfallOccasionFacts.improvement`), so a rider's `improvement` filter
   * can name a work. An act carries no work.
   *
   * `greatPersonAct` is the moment of the act alone, and it is paid before
   * this one. The tally of the same name (`TallyOccasion`) counts the same
   * moment for the cards that grow; this is the moment a card rider is paid
   * at, as `sizeRecord` is both.
   */
  | 'greatPersonSpent'
  /**
   * **One of this empire's towns levied a citizen** (batch R1, The Terraces
   * of Moray: "a levy also grants science equal to half its production").
   * Paid by `levyAt` (`levies.ts`) through `payOccasionRiders`, once for each
   * levy of any use, after the levy has paid and before a card hangs its
   * aftermath on the town. Food and production a rider pays land in the town
   * that levied.
   *
   * It carries the town (`WindfallOccasionFacts.townId`) and the production
   * the levy paid (`production`): the hammers of a levy for production here,
   * for the Magnum Opus or for a world wonder. A levy that pays no
   * production (a unit, a worker, a settler or a rite) carries none, so a
   * grant scaled by it pays nothing for that levy.
   */
  | 'levy'
  /**
   * **This empire spent faith** (batch R1, The Pilgrim Staff: "spending faith
   * grants culture equal to a fourth of it"). Paid by `spendFaith`
   * (`state.ts`), the one subtraction from the faith bank, through
   * `payOccasionRiders`, at the capital. So it fires at all seven places
   * faith is spent (the list is on `Player.faithSpent`): the gods the ladder
   * buys, a reroll, a town's rite and a prophet's rite, a great-person draft
   * bought with faith, and a purchase or a contribution to a build.
   *
   * It carries the faith that actually left the bank
   * (`WindfallOccasionFacts.faith`), the figure `Player.faithSpent` takes. A
   * spend of nothing fires nothing.
   */
  | 'faithSpent';

/**
 * **What a grant is a share of, where it is a share of the occasion itself.**
 *
 * `RateSource`'s opposite number one shape over: that one reads the empire's own
 * books and this reads the *moment* — how strong the piece was, how many people
 * lived in the town, what the coin actually came to. Each member asks for one
 * fact that only the seam that fired the occasion still holds
 * (`WindfallOccasionFacts`, whose members these read). The list is not
 * counted here, because new members join it.
 *
 * **It is still an Entry XVIII.5 printed number.** A grant scaled by the
 * occasion is a *base* figure entering `windfallPayout`'s one composition, not a
 * second multiplication after it and not a second fold beside it: the measure is
 * read once, `amount` multiplies it, the era and the council multiply that
 * exactly as they multiply a flat grant, and the whole thing is banked once. A
 * rider asking for a measure the occasion cannot supply simply does not ride —
 * `atPopulation`'s silence, said about a figure instead of about a filter.
 */
export type OccasionMeasure =
  | 'buildingCost'
  /** What the city project just held costs in its town, on `projectHeld`. */
  | 'projectCost'
  /**
   * The **combat strength** of the piece the occasion is about — The Art of
   * War's sword, Songs of the Fallen's dead. Read off
   * `WindfallOccasionFacts.strength`, which the roster's own figure fills at a
   * completion and the fallen piece's fills at a kill or a death.
   */
  | 'strength'
  /**
   * The **citizens** the occasion is about — Triumphs' sacked town, and the same
   * `WindfallOccasionFacts.population` a growth already carries. A capture reads
   * the town as it stood the moment before it changed hands, because a moment
   * later the conqueror's own hand is on it.
   */
  | 'population'
  /**
   * The **coin that actually left the treasury** — Civic Receipts' share of what
   * the town paid for its roof. Read off `WindfallOccasionFacts.gold`, filled by
   * the purchase verb, which is the one place the figure is in hand.
   */
  | 'gold'
  /**
   * **What the occasion itself paid** — Charcoal Burners' share of the timber a
   * felling gave.
   *
   * The occasion's own figure **after the percentage riders have summed and
   * before any one rider's era or council multiplies it**, and that is the
   * design's own ruling rather than a choice made here:
   * `docs/six-decks-first-cut.md` says, of The Woodwrights, *"chop percentages
   * add together before Charcoal Burners reads the payout"*. So a doubled chop
   * pays a doubled tithe, which is the sentence a player reads on the two cards
   * side by side.
   *
   * The cut lands where it does because the two halves are different kinds of
   * fact: the percentages are what *this occasion* came to, and `perAge` /
   * `perSlottedOrder` are facts about the **rider that asked** — a grant scaled
   * by another card's era multiplier would be one card reading another's
   * bargain. Entry XVII's "sum within a stage, apply once" at this scale, and
   * still one printed figure composed before anything is banked.
   */
  | 'payout'
  /**
   * The hammers the captured town had put into the Magnum Opus, read before
   * the capture wiped its queue — Spolia. Filled only on the `capture`
   * occasion (`WindfallOccasionFacts.opusProgress`).
   */
  | 'opusProgress'
  /**
   * The **citizens of the towns this empire took by force from the other
   * empire during the war that just ended, and still holds** (Dominion batch
   * D6, War Reparations). Filled only on the `peace` occasion
   * (`WindfallOccasionFacts.takenPopulation`).
   */
  | 'takenPopulation'
  /**
   * The **hexes of the other empire this one pillaged during the war that just
   * ended** (Dominion batch D6, Danegeld). Filled only on the `peace` occasion
   * (`WindfallOccasionFacts.hexesPillaged`).
   */
  | 'hexesPillaged'
  /**
   * **What the unit the occasion is about costs this empire to build now**
   * (Dominion batch D7, The Legions' Labour). Filled only on the `disband`
   * occasion, and never for a unit raised for free
   * (`WindfallOccasionFacts.unitCost`).
   */
  | 'unitCost'
  /**
   * **The science the technology just completed cost this empire**
   * (Scientific batch S6, The Scholars' Fame): the folded price the seat paid
   * (`foldTechCost`, the triage's reading 39), so a charter technology, with
   * its premium, pays more than an ordinary one of its column. Filled only on
   * the `tech` occasion, by `settleResearch` (`WindfallOccasionFacts.
   * techCost`).
   */
  | 'techCost'
  /**
   * **The culture this empire paid for the Order hand** (Magisterial batch
   * MG5, The Accessions Register; the triage's reading 11): the hand's price after any discount, stored on the offer
   * when it was dealt (`OrderOffer.price`) and kept by a reroll. Filled on
   * the `cardDrafted` occasion
   * (`WindfallOccasionFacts.handPrice`). A free hand has no price, so a grant
   * scaled by it pays nothing for a free hand.
   */
  | 'handPrice'
  /**
   * **The production the moment paid** (batch R1, The Terraces of Moray):
   * the hammers a levy paid, on the `levy` occasion
   * (`WindfallOccasionFacts.production`). A levy that pays no production
   * carries none, so a grant scaled by it pays nothing.
   */
  | 'production'
  /**
   * **The faith the moment spent** (batch R1, The Pilgrim Staff): what left
   * the faith bank, on the `faithSpent` occasion
   * (`WindfallOccasionFacts.faith`).
   */
  | 'faith';

/** What a rider adds on top of the occasion's own payout. */
export interface WindfallGrantSpec {
  experienceAllMilitary?: number;
  /** Retirement retains the value of ranks earned by the unit. */
  lastingTownYieldsPerRank?: Partial<Record<CityYieldKey, number>>;
  /** The captured town adds this amount to its income each turn. */
  permanentTownYield?: true;
  orderDraft?: true;
  completeResearch?: true;
  capturedTechnology?: true;
  /** A voice and an amount — culture on a kill, food on a camp. */
  yield?: CityYieldKey;
  amount?: number;
  /**
   * The figure is **a share of something the occasion itself measures** rather
   * than a number printed on the row — Triumphs' *"culture equal to ten times
   * its population"*.
   *
   * `fromRate`'s sibling, and the pair is the whole of what a scaled grant may
   * read: that one reads the empire's books and this reads the moment. `amount`
   * stops being coins and becomes the **multiplier** — ten times a town's people
   * is `amount: 10` with `fromOccasion: 'population'`, a tenth of the coin paid
   * is `amount: 0.1` with `'gold'` — exactly as `fromRate` turns it into turns.
   *
   * A row carrying both is a row asking two questions of one figure; the
   * occasion's measure is read **first** and the rate is not asked, because a
   * moment is the nearer fact and a row that meant the books would not have
   * named the moment. The two are disjoint in the data by construction.
   *
   * Since Dominion batch D6 it scales a `renown` grant the same way: Looted
   * Art's 20 renown for each great-person work and wonder in the town.
   *
   * Since Devotion batch DV5 it scales a `pressure` grant too: The Parishes
   * presses 10 faith for each citizen of the town just founded, which is the
   * price of one convert (`religion.pressurePerConvert`) for each of them.
   */
  fromOccasion?: OccasionMeasure;
  /**
   * **The ceiling on this grant**, in whole units of the voice — Civic
   * Receipts' *"at most 30 culture per purchase"*.
   *
   * Applied to the scaled figure and **before** the era and the council multiply
   * it, which is the only reading that keeps the card's sentence true: "at most
   * 30 culture per purchase" is a cap on what the purchase is worth, and a cap
   * applied after ×era would have printed thirty in Æra I and ninety in Æra III
   * off one clause. It caps a *magnitude*, so a negative grant is capped at
   * −`max` and a card cannot use the ceiling to change a bill into a blessing.
   *
   * Meaningless on a flat grant that never grows, which is a fact about the row
   * rather than a rule here — a row that prints its own figure has already said
   * what the most is.
   */
  max?: number;
  /**
   * **The scaled figure is rounded down to a whole number** (Commerce batch
   * T5, Land Speculation: culture equal to half the gold paid, rounded down;
   * the triage's reading 24). Read only with `fromOccasion`, after the
   * ceiling and before the era and the council multiply the figure. Absent,
   * the figure is exact, as Civic Receipts' share is. A renown share reads it
   * too (The Crowned Poets, 2026-12-24).
   */
  whole?: true;
  /**
   * The figure is **that many turns of a rate**, read at the moment the occasion
   * fires, rather than a number printed on the row — The Lyceum's *"completing a
   * technology grants an extra turn of culture"*.
   *
   * `amount` stops being coins and becomes **turns**: one turn of culture is
   * `amount: 1` with `fromRate: 'culturePerTurn'`, and an Order whose authored
   * increment carries a second such rider pays two turns — one more ordinary
   * line of the same kind, exactly as every other deepening reads.
   *
   * It is still an Entry XVIII.5 **printed number**: the rate is read once, in
   * `windfallPayout`, before anything is banked — so the preview, the basket and
   * the announcement are one figure, and a card that pays "a turn of culture"
   * cannot pay a different turn's worth to each of them. The rate itself is the
   * *base* one (`foldEmpireRates`, the same reading a `pays` rate takes),
   * which is what stops a card feeding itself.
   */
  fromRate?: RateSource;
  /**
   * The figure is `amount` times **the production per turn of each other town
   * of this empire that the scope admits**, summed (Expansionist batch E5, The
   * Master of Works: the towns with a manufactory in their borders; the
   * triage's reading 43). "Other" is every town but the one the moment
   * happened in (`WindfallOccasionFacts.townId`), and "per turn" is the town's
   * production as its panel shows it (`foldCity`). Read once, in
   * `windfallPayout`, before anything is banked.
   */
  fromTowns?: CityScope;
  /**
   * **Each town that receives the grant is paid `amount` times its own
   * citizens** (Scientific batch S6, The Journeymen: "production equal to
   * three times its population"; the triage's reading 40). Food or
   * production only, and a flat grant only: never with `fromOccasion`,
   * `fromRate` or `fromTowns`. The towns are the ones the delivery names
   * (`toEveryTown`, `toCapital`, `toNearest`, or the town nearest the
   * occasion), so the field is not tied to one card: Expansionist's The
   * Topping Out may use it the same way.
   *
   * `windfallPayout` composes the figure for one citizen (the era and the
   * council multiply it there, as they multiply any flat grant) and marks the
   * payout's grant. `payWindfallGrants` multiplies it by each town's
   * citizens as it pays that town, because the figure is different in each
   * town and nothing between the two changes a town's size.
   */
  fromTownPopulation?: true;
  /** Hit points restored to the acting unit. Pillage's, today. */
  heal?: number;
  /**
   * **Renown**, banked to the pool the moment the occasion fires — Triumphs'
   * twenty-five for taking a town.
   *
   * `yield`'s sibling and deliberately its own field rather than a seventh
   * voice: renown is not one of the six (`docs/great-people.md`), it has its own
   * bucket, its own ladder and its own ledger, and a `CityYieldKey` that could
   * spell it would have let every yield-bearing shape in the vocabulary pay a
   * great person by accident.
   *
   * Composed with every other figure on the payout — the era and the slotted
   * count multiply it exactly as they multiply a yield grant (Entry XVIII.5, one
   * printed figure) — and paid in `payWindfallGrants` through
   * `settleRenownWindfall`, which is the one place renown is ever added. So an
   * occasion that fills the ladder opens a great-person offer before the verb
   * returns, exactly as a Triumph does.
   *
   * It feeds no **family**: an occasion is a deed rather than a shelf of
   * buildings, and the draw's bias is a fact about what an empire keeps.
   */
  renown?: number;
  /**
   * The family `renown` favours — Battle Honours' great generals. The one
   * exception to the rule above, and it is the card's own words: the renown
   * still lands through `settleRenownWindfall`, which already takes a family.
   * Absent feeds no family.
   */
  renownFamily?: Family;
  /**
   * **A great person of this family** (Scientific batch S8, The Invitations:
   * "completing an empire building grants a great scholar"; the triage's
   * reading 37). `'any'` deals the ordinary offer.
   *
   * Dealt as a commission's `CommissionReward.greatPerson` is, through the
   * same routine (`grantGreatPersonOffer`, `greatPeople.ts`): an offer
   * narrowed to the family when the empire may call great people and has none
   * waiting, and otherwise the renown that fills the ladder to its next rung,
   * so the person arrives when the waiting offer is answered or the rites are
   * known. A person is not a figure, so the era and the council do not
   * multiply it. On the `tech` occasion The Age of Reason's second round
   * grants a second one, as it gives a second unit (reading 82).
   */
  greatPerson?: Family | 'any';
  /**
   * Production from this grant goes to the town raising the Magnum Opus —
   * Spolia. When no town is raising it, the production is kept for the Opus
   * (`Player.opusBank`, Dominion batch D6) until one is. Absent sends it where
   * every other production grant goes (the nearest town, or the capital).
   */
  toOpus?: true;
  toGreatWork?: true;
  /**
   * **The grant is paid this many turns later** (the user's proposal of
   * 2026-12-16: "After purchasing anything with gold, refund 20% of the amount
   * after 5 turns"). The figure is composed when the moment happens, with every
   * multiplier of that moment, and kept on `Player.duePayments` with the
   * absolute turn it falls due. Read for gold, science, culture and faith.
   */
  afterTurns?: number;
  /**
   * A **piece**, gifted outright — Camp Followers' "and gift a random military
   * unit".
   *
   * A named *kind of draw* rather than a `UnitTypeId`, because the card's
   * sentence is about the draw: "a random military unit" means one of the
   * soldiers this empire could actually raise on the turn it happens, so a
   * bronze-age camp pays a warrior and a later one pays whatever the tree has
   * opened since. Rolled from `state.rng` in `windfallPayout` — where every
   * other figure on a payout is composed, so the whole thing is decided before
   * anything is banked (Entry XVIII.5) and a replay reproduces it — and realised
   * through `realiseItem`'s unit path by `payWindfallGrants`, which is the one
   * completion routine and the reason this is not a second way to mint a unit.
   *
   * Two more kinds since Dominion batch D5, both read in `windfallPayout`:
   *
   *   · `'bestMelee'`: the best melee unit this empire can build now
   *     (`bestMeleeFor`), the word buildings and musters already use. The State
   *     Forges, The Open Muster and The Landsturm.
   *   · `'unlockedByTech'`: one of each military unit the technology on the
   *     occasion unlocks (`WindfallOccasionFacts.tech`), even without its
   *     resource (the triage's reading 10). The Armourers' Secret.
   *
   * `same` repeats the actor's type and named-person identity. The copy still
   * counts as gained, but cannot produce another same-unit copy.
   *
   * A unit goes where `toCapital` or `toEveryTown` sends it, or by default to
   * the town nearest the occasion. Every unit a grant raises is free: it costs
   * no upkeep (the triage's reading 2).
   */
  unit?: 'randomMilitary' | 'bestSiege' | 'bestRanged' | 'bestMelee' | 'unlockedByTech' | 'same';
  /** The minimum starting rank of a unit this grant raises. */
  unitRank?: RankId;
  /**
   * **How many of the unit the grant raises in each town it names** (The
   * Guarantor Powers' two), one when absent. `perCount` multiplies it: two for
   * each independent town this empire is the patron of. Read for `bestMelee`,
   * `bestRanged` and `bestSiege`.
   */
  unitCount?: number;
  /**
   * **Each town the scope admits finishes the front item of its queue** (The
   * Registan), a city project included and a wonder left out. Read on the
   * `tech` occasion only. `payWindfallGrants` notes the towns
   * (`PlayerStatecraft.queueFinishes`), and `settleFreshPayouts`
   * (`freshPayouts.ts`) finishes them, outside every completion.
   */
  completeQueues?: CityScope;
  /**
   * **A random Order from the decks of the empire that held the captured town**
   * (The Devshirme). Drawn from `state.rng` in `windfallPayout`
   * (`drawFormerOwnerCard`, `statecraft/draft.ts`) and settled as a draft pick.
   */
  cardFromFormerOwner?: true;
  /**
   * **Every one of this empire's pieces is healed whole** — The Empire's "taking
   * a city with a wonder in it heals all your units".
   *
   * `heal`'s sibling and deliberately not a number: the ratified text is *heals
   * all*, which is a fact about the army rather than a quantity, and a figure
   * here would have been a second, quieter rule about how much. Paid in
   * `payWindfallGrants`, which is where a payout stops being a preview.
   */
  healAll?: boolean;
  /**
   * A **timed effect hung on the empire**, for `turns` turns — Crassus' bill,
   * which comes due one purchase at a time.
   *
   * `Player.timed`'s only writer's only source, and the shape is the one
   * `City.timed` and `Unit.timed` already use: absolute expiry, ordinary
   * `CardEffect`s, read by the ordinary evaluators, swept by the same broom.
   * What is new is only the *holder* — an empire, because "−1 happiness" under
   * Crassus is a fact about the realm's mood and not about the town that bought
   * the granary.
   *
   * It is a **grant on a windfall** rather than a shape of its own because that
   * is exactly what it is: something an occasion hands over that the occasion did
   * not pay by itself. A rite stamps its own because a rite *is* the occasion.
   *
   * **`renews` is the window reading** (batch C4, Purchased Prosperity). Two
   * different sentences hang a timed effect off a repeatable moment, and until
   * now the vocabulary could only say the first:
   *
   *   · *a bill, one per occasion* — Crassus' unhappiness, which is meant to
   *     pile up, and does, because each purchase pushes another entry;
   *   · *a window, however often the moment comes* — "if you have bought a hex
   *     in the last five turns, your cities are happier", which is one standing
   *     fact with a fresh expiry date and not a stack of them.
   *
   * With `renews`, an entry this same card already hangs on this same holder has
   * its `expiresTurn` **rewritten** instead of a second entry being pushed. That
   * is the discipline every other timed thing in the game keeps — an absolute
   * turn, compared rather than counted down — said about the writer rather than
   * about the broom, and it is the only honest way to write a card whose text is
   * a window: a stacking reading would pay a player who bought three hexes three
   * times for a sentence that promises once. Absent is the bill, which is what
   * every row written before this meant.
   */
  timed?: { turns: number; effects: CardEffect[]; renews?: true };
  /**
   * **A lump of this empire's faith pressed on the towns around the occasion** —
   * The Crusade's, whose soldiers preach with what they have to hand.
   *
   * A *lump* and not a tide, and the difference is the whole of why it is here:
   * the tide (`spreadReligion`) is what a holy site does every turn from where
   * it stands, and this is a thing that happened once, in a place, because
   * somebody did it. That is exactly a windfall — an occasion handing over
   * something the occasion did not pay by itself — so it is a grant beside the
   * coin and the renown rather than a rule of its own, and it is banked through
   * `pressLump`, which is the one routine that presses a lump and converts on
   * the spot. `bankPressure` has two callers, the tide and `pressLump`, and a
   * test pins both by source. This grant reaches it through `pressLump`.
   *
   * `range` is in hexes off the occasion's own tile, so a kill in a rival's
   * heartland preaches to the rival's towns — the whole point of a crusade.
   * An empire that has founded no religion presses nothing, which is the same
   * silence a grant with no city to receive it keeps.
   *
   * Since Devotion batch DV5 the founding moment presses too (The Parishes,
   * at range 0 on the town just founded), and `fromOccasion` can scale the
   * amount. Each seam that pays a moment with a lump hands
   * `payWindfallGrants` its own presser: `payBattleRiders` (`combat.ts`) and
   * `foundCityAt` (`cities.ts`).
   *
   * Since Devotion batch DV6 the `townConverted` moment presses too
   * (Pentecost, around the town that turned), through the presser
   * `drainConversions` (`religion.ts`) hands down. That lump joins the chain
   * of the pressing that turned the town, so a town it turns is paid its own
   * moment in turn.
   */
  pressure?: {
    amount: number;
    range: number;
    /**
     * **This lump makes the religion the majority of the town on the hex** (batch
     * DT14, The Ribats; S17 and reading 34 of `docs/plans/doctrines-build-triage.md`).
     * `pressLump` sizes it to turn just enough citizens, and no Temple reduces it,
     * so `amount` only has to be other than nought and `range` is not read. It
     * presses only the first of `heldReligions`, so a seat with two holy cities
     * does not press a town against itself.
     *
     * Only the battle seam's presser reads the flag (`payBattleRiders`). The
     * founding and conversion pressers would press `amount` as an ordinary lump,
     * so a row sets it only on a `capture` rider.
     */
    majority?: true;
  };
  /**
   * **Food and production from this grant go to the capital** — The Plunder
   * Trains (Dominion batch D3). Absent sends them where every other grant's go:
   * the town nearest the occasion, or the capital when the occasion has no hex.
   * Ignored for the four voices an empire banks (gold, science, culture,
   * faith). One of `toOpus`, `toCapital`, `toEveryTown` and `toNearest` at most.
   */
  toCapital?: true;
  /**
   * **Food and production from this grant go to every town of the empire**,
   * the whole figure to each — The Outriders' 8 production (Dominion batch D3).
   * Paid in founding order. Ignored for the banked voices, as `toCapital` is.
   *
   * Since Dominion batch D5 a scope can narrow the towns ("every town of five
   * or more citizens", The Landsturm), and a unit grant can use this field and
   * `toCapital` too: one unit for each town.
   */
  toEveryTown?: true | CityScope;
  /**
   * **Food and production from this grant go to the nearest town this scope
   * admits** — Armoury Guilds' nearest town with an Armoury (Dominion batch
   * D3). Nearest to the occasion's hex, the first in founding order on a tie;
   * with no hex it is the first admitted town in founding order. When no town
   * qualifies, the grant pays nothing. Ignored for the banked voices.
   */
  toNearest?: CityScope;
  /**
   * **The grant is paid once for each item a count finds** (Dominion batch D5):
   * Valhalla's 25 culture for each Monument, The Mural Crown's 100 science for
   * each great general gained. The count is the card vocabulary's own
   * (`countOf`), read when the payout is composed; `per` makes one helping out
   * of that many items. A banked voice only, and never with `fromOccasion` or
   * `fromRate`.
   */
  perCount?: GrantCount;
  /**
   * **Science toward the technology that unlocks the unit just killed**, this
   * percentage of that technology's cost (Dominion batch D5): Copying the Enemy.
   * Read off `WindfallOccasionFacts.fallen`, so only the `kill` occasion pays
   * it, and paid into the technology's own progress (`bankTowardTech`), not the
   * current aim. A unit no technology unlocks pays nothing.
   */
  towardFallenTech?: number;
  /**
   * **An Order draft opens at once, at no culture cost** (Dominion batch D5):
   * The New Code. It does not raise the draft count or the next draft's cost
   * (the triage's reading 16), and it is skipped while a draft or a Doctrine
   * offer is already waiting, or when the seat's decks have nothing left to
   * deal. Opened by `openFreeDraft` (`statecraft/draft.ts`).
   */
  freeDraft?: true;
  /** Adds rerolls to the existing stock. A pending offer is not required. */
  freeRerolls?: number;
  /**
   * **The piece that acted is healed to full** — The Yam's mounted raiders
   * (Dominion batch D3).
   *
   * `healAll`'s narrow sibling: a flag rather than a figure, because the
   * ratified text is *heal fully*. Acted on by the seam that holds the acting
   * piece, which today is `pillageAt` alone; the windfall rider's `class` is
   * what narrows it to the mounted.
   */
  healFull?: true;
  /**
   * **A blow on every enemy town within `range` hexes, at `percent` of the
   * acting piece's strength** — The Chevauchée (Dominion batch D3, the
   * triage's reading 4).
   *
   * Struck by `strikeTownsNear` (`combat.ts`) through the ordinary damage
   * curve: the piece's own strength (its roster figure, its stamp and its
   * rank) at `percent`, against the town's defending strength at its walls.
   * One roll from `state.rng` for each town struck, in founding order. No blow
   * comes back, the town never drops below its floor, and the strike never
   * takes it. "Enemy" is an empire this one is at war with. Acted on by
   * `pillageAt` alone today.
   */
  strike?: { range: number; percent: number };
  /**
   * **An ungarrisoned enemy town beside the occasion's hex falls into unrest**
   * — The Harrying (Dominion batch D3, the triage's reading 34).
   *
   * "Beside" is a town whose own hex is next to the occasion's. "Ungarrisoned"
   * is the unrest rule's own reading (`unrestGarrison`, no soldier of the
   * owner's standing in it). A town already in unrest keeps the record it has.
   * "Enemy" is an empire this one is at war with. Acted on by `pillageAt`
   * alone.
   */
  unrestBeside?: true;
  /**
   * **Every enemy improvement beside the occasion's hex is pillaged too** — The
   * Horde (Dominion batch D3, the triage's reading 5).
   *
   * Each extra hex is a full pillage: its improvement and road are torn up, the
   * salvage and every pillage rider are paid, and it counts toward the tally and
   * the lifetime record. What the raid spends once is the raider's: one movement
   * point and one heal. The extra hexes do not spread again. Acted on by
   * `pillageAt` alone.
   */
  pillageBeside?: true;
  /**
   * **A lasting mark on the town's land** (Expansionist batch E3): The Raising
   * of the Land's raised hexes and The Coming of the Water's watered farms.
   *
   * The town is the one where the occasion happened (the town nearest the
   * occasion's hex). Every hex in its borders where the mark's own condition
   * holds at that moment is marked (`rules.improvements.hexMarks`), once; a
   * hex already carrying the mark is left alone (the triage's reading 23).
   * Delivered by `payWindfallGrants` through `markTownLand` (`cities.ts`). A
   * mark has no figure, so the era and the council multiply nothing here.
   */
  mark?: HexMarkId;
  /**
   * **A lasting mark on the six hexes around the occasion's hex** (Expansionist
   * batch E9, The Marl Pits: `marl`; the triage's reading 12).
   *
   * `mark`'s sibling, with the ring in place of a town's borders. A hex is
   * marked when it lies inside this empire's borders at that moment and the
   * mark's own condition holds there. A hex that already carries the mark
   * takes the next one in the mark's chain (`HexMarkRule.then`: `marl`, then
   * `marlSecond`), and a hex that carries the whole chain takes nothing.
   * Delivered by `payWindfallGrants` through `markHexesBeside` (`cities.ts`).
   * An occasion with no hex marks nothing. No figure, so the era and the
   * council multiply nothing here.
   */
  markBeside?: HexMarkId;
  /**
   * **Every unowned hex beside the occasion's hex joins this empire's nearest
   * town** (Magisterial batch MG9, The Landmark Bounds; the triage's reading
   * 29).
   *
   * `markBeside`'s sibling for ownership: the six hexes around the moment's
   * hex, in the map's neighbour order. A hex any town owns is left alone, so
   * nothing is taken from a rival or moved between this empire's own towns.
   * The town is the one nearest the moment's hex (`nearestOwnedCity`).
   * Delivered by `payWindfallGrants` through `claimUnownedBeside`
   * (`cities.ts`), which re-seats the town and redraws the empire's map. An
   * occasion with no hex claims nothing. No figure, so the era and the
   * council multiply nothing here.
   */
  claimBeside?: true;
  /**
   * **Citizens, granted outright in the town the moment names** (Expansionist
   * batch E10, Veteran Colonies: a soldier who retires in one of your towns
   * gives that town a citizen; the triage's readings 25 and 26).
   *
   * The town is `WindfallOccasionFacts.townId`, and it must be one of this
   * empire's towns. A moment that names no town pays nothing. The grant does
   * not read the unit's cost (`WindfallOccasionFacts.unitCost`), so a unit
   * raised for free gives a citizen too: the player should not have to
   * remember which units were free (the user's change to reading 25,
   * 2026-10-23, which replaces the first triage's reading 79). Veteran
   * Colonies asks for the `disband` moment.
   *
   * Paid by `payWindfallGrants` through `settlePopulationWindfall` with no
   * growth riders, because a soldier coming home is not growth. The citizen
   * still counts toward the town's largest size. The era and the council
   * multiply the figure as they multiply renown, and the result is rounded
   * down.
   *
   * With `toEveryTown` (batch DT13, The Censors) each town the field admits gains
   * them, whatever the moment names, so a moment with no town can pay this.
   */
  citizens?: number;
  /**
   * **`citizens` with `toEveryTown` only: the town the moment names gains none**
   * (The Parilia, the user, 2026-12-27: "each of your other towns"). The new
   * town already stands when the `found` moment is paid, so without this it
   * would be founded one citizen larger.
   */
  otherTownsOnly?: true;
  /**
   * **Every piece of this empire within this many hexes of the occasion's hex
   * is healed whole** (Dominion batch D8, The Soldiers' Share). `healAll`
   * narrowed to a radius. Acted on by `payWindfallGrants`; an occasion with no
   * hex heals nobody.
   */
  healNearby?: { range: number; amount: number };
  healWithin?: number;
  /**
   * **Every fighting unit of this empire within this many hexes of the
   * occasion's hex is raised one rank** (Dominion batch D8, The Soldiers'
   * Share). A unit with no rank becomes a Veteran, a Veteran becomes an Elite,
   * and an Elite gains nothing. The rank counts as earned, so it pays the cards that
   * pay when a unit earns a rank (the triage's reading 17). Acted on by
   * `payWindfallGrants`; an occasion with no hex raises nobody.
   */
  rankWithin?: number;
  /**
   * **A timed effect hung on the piece that acted** (Dominion batch D8, The
   * Scourge of God: "units that have pillaged in the last five turns gain +6
   * strength"). `timed`'s sibling with a piece for the holder: written to
   * `Unit.timed` with an absolute expiry, read by the ordinary evaluators and
   * swept by the same broom. `renews` is the window reading: a second
   * occasion rewrites the expiry instead of stacking. Acted on by the seam
   * that holds the piece, which today is `pillageAt` alone.
   */
  actorTimed?: { turns: number; effects: CardEffect[]; renews?: true };
}

/**
 * **A count a grant is scaled by** (`WindfallGrantSpec.perCount`, Dominion
 * batch D5). The fields are the ones `countOf` reads off a `pays` row, so a
 * grant counts exactly what a `pays` line with the same fields would.
 */
export interface GrantCount {
  count: CountKind;
  /** The building `buildingsOfKind` counts. */
  building?: BuildingId;
  /** The family `greatPeopleGained` counts. */
  family?: Family;
  /**
   * The hexes `tilesInBorders` counts (Magisterial batch MG14, The Grand
   * Retrospective's great-person works; the triage's reading 38). The same
   * field as `CardPaysEffect.tile`, so a grant and a `pays` line count the
   * same hexes. Absent counts nothing, as it does on a `pays` line.
   */
  tile?: TileCondition;
  /** How many items make one helping. Default 1. */
  per?: number;
}

// --- the vocabulary ---------------------------------------------------------

/** The bag every yield-bearing shape carries. Absent is zero. */
export interface CardYieldBag {
  food?: number;
  production?: number;
  gold?: number;
  science?: number;
  culture?: number;
  faith?: number;
}

/**
 * **Where a `pays` line lands.** The first of the shape's two dimensions.
 *
 * `'capital'` is the narrow reading of the town — *once, in one town* — and it
 * exists because an empire line has no basket: `collectYields` banks a realm's
 * gold, science, culture and faith and has nowhere to put food or production, so
 * a row that pays a hammer for a thing counted across the whole realm (The Guild
 * Charter's guilds) has to name a town for it to be built in. Read in
 * `explainCardCityYields` beside the ordinary city lines and skipped by the
 * empire fold, so it is paid exactly once. Under The Two Capitals (batch DT17) an
 * Order's, a Doctrine's or a belief's row is paid once in each town that `cardCapitalIds` names.
 * Every other such row names the scope `trueCapital`, which shuts the second town.
 */
type PayWhere = 'city' | 'capital' | 'hex' | 'empire' | 'route';

/**
 * **What a `pays` line is a figure of.** The second dimension.
 *
 * `'flat'` is the default and is the bag on the row itself. The other four each
 * read something and pay a share of what they read:
 *
 *   · `'count'`  — so many of a counted thing buy one helping (`count`, `per`);
 *   · `'mirror'` — what the buildings of one shelf pay in `from`, paid as `to`;
 *   · `'share'`  — a share of the town's own fold of `from`, paid as `to`. At
 *     `where: 'hex'` it is a share of the hex's own fold (The Book of Ingenious
 *     Devices), rounded down for each hex;
 *   · `'rate'`   — a rate or a meter standing (`fromRate`), converted per `per`.
 */
export type PayBasis = 'flat' | 'count' | 'mirror' | 'share' | 'rate';

/** Which other empires a share is taken of. See `CardPaysEffect.fromOthers`. */
export type ForeignGroup = 'allies' | 'faithfulCapitals';

/** What one helping of a counted or converted row pays. See `CardPaysEffect.to`. */
type PayTarget = CityYieldKey | 'happiness' | 'authority';

/**
 * **Pay a voice** — the one shape, and the one `kind` that moves one of the six
 * voices through `docs/yields.md`'s sequence.
 *
 * Batch **E5** (`docs/audit/e5-yield-shape.md`, `docs/flags.md` (pp)). Eight
 * kinds said one thing — town `pays`, hex `pays`, empire `pays`,
 * route `pays`, `pays` mirror, `pays` count, `pays` share,
 * `pays` rate — and differed only in **where** the figure lands and on what
 * **basis** it is computed. Each carried its own reader, its own describer, its
 * own bot arm and its own row in the yields register, so a ninth way to pay a
 * voice was a shape somebody could add in eight places rather than a decision
 * somebody had to make in one. They are that pair of fields now, exactly as
 * batch H6 folded the four flag-rule kinds into one `rule`.
 *
 * `where` is **required**: it is the question the old kind's *name* was
 * answering, and a default would put it back in the reader's head. `basis` is
 * optional and defaults to `'flat'`, which is what makes a flat row's whole
 * declaration `{ kind: 'pays', where: 'city' }` plus its bag.
 *
 * **Where each pair lands is the sequence of record and did not move**
 * (`docs/yields.md`'s register): the hex at step 2, the town's flats, counts and
 * mirrors at 3, the caravan at 6 and 14, the town's share at 10, a count's
 * percentage at 11, and the empire's flats, counts and rate conversions at 16.
 *
 * **The caravan's count pays the bag** (batch GP2, the (route, count) pair).
 * Every other count says its figure with `to` and `amount`, because every other
 * count pays into a fold that carries one voice at a time; a route's line is a
 * **bag** in `RouteYieldLine` and the road's own fold multiplies bags. So a road
 * counted by its length says `per` and its bag, and the helpings multiply the
 * bag.
 *
 * **The hex's count pays the bag too** (batch DT13, the (hex, count) pair; The
 * Hydraulic Empire, The Builder Kings). A hex line is a bag for the same reason.
 * The count is asked of the town working the hex, so only
 * `scopedCardTileLines` can resolve it, and a row usually says `within: 'city'`.
 * The helpings multiply the bag and nothing else on the row. These two pairs are
 * the only counted rows that read the bag, and every other pair says `to`.
 *
 * **Three fields serve two readings each**, and each pair is disjoint by
 * (`where`, `basis`) rather than by convention:
 *
 *   · **`percent`** is a share in whole percent — of the hex's *works* at
 *     `where: 'hex'`, of the town's fold of `from` at `basis: 'share'`, and of a
 *     voice per helping at `basis: 'count'` (where `stage` is present);
 *   · **`category`** is *which shelf* — the buildings a mirror reads off, and the
 *     buildings `buildingsOfCategory` counts. One question, one field;
 *   · **`per`** is *how many of the thing read buy one helping* — the count's and
 *     the rate's, which were always the same sentence about two readings.
 *
 * `stage` is the discriminant between a count's two payout forms: **present iff
 * the helping pays a percentage**, which is the reading `percentYields` already
 * gives the field, and the flat form has never carried one.
 *
 * A payout to a **meter** (`to: 'happiness' | 'authority'`) carries
 * `where: 'empire'` and nothing reads it: a meter has exactly one bank per
 * empire. It is written down rather than left absent so `where` is total and a
 * reader never has to ask what a blank meant.
 */
export interface CardPaysEffect extends CardYieldBag {
  /** Hex additions apply only to yields the improvement itself supplies. */
  ownYieldOnly?: true;
  /** Each qualifying building receives its share before building yield modifiers. */
  onCountedBuilding?: true;
  /** Keep a counted payment on the named building when other cards multiply it. */
  onNamedBuilding?: true;
  /** Use the chair's type when counting seated Orders. */
  byChair?: true;
  excludeWonders?: boolean;
  kind: 'pays';
  /** The town, the capital, the hex, the empire, or the road. Required. */
  where: PayWhere;
  /** How the figure is arrived at. Absent is `'flat'` — the bag above. */
  basis?: PayBasis;

  // --- what is paid, where the bag does not say it -------------------------

  /**
   * The voice (or meter) one helping pays — `basis` `'count'`, `'mirror'`,
   * `'share'` and `'rate'`. The flat basis says it with the bag instead.
   */
  to?: PayTarget;
  /** The flat figure one helping pays. With `to`, on a count or a rate. */
  amount?: number;
  /**
   * A share, in whole percent. **Three readings**, disjoint by (`where`,
   * `basis`) — see the shape's docblock:
   *
   *   · at `where: 'hex'`, a percentage on what the hex's **improvement**
   *     already pays (The Commonwealth's great-person works). It reaches the
   *     improvement's own contribution and nothing else, which is why it is a
   *     field here and not a `percentYields` with a tile scope: a hex's yield is
   *     a list, and a card saying "this hex pays half again" would be silently
   *     multiplying the terrain, the resource, the river and whatever a second
   *     card had already added. Read as one more labelled line of that list, so
   *     the breakdown still sums to the total. A row may carry both a bag and
   *     this; the bag lands first as an ordinary flat and the share is taken of
   *     the improvement's own figure — never of the card's own flat, which would
   *     be a card paying interest on itself;
   *   · at `basis: 'share'`, the share of the town's fold of `from` that is paid
   *     again as `to`, floored per city;
   *   · at `basis: 'rate'`, a share of the empire's current rate with fractions kept;
   *   · at `basis: 'count'` **with `stage`**, the percentage one helping adds.
   */
  percent?: number;
  /**
   * A percentage on what the hex's **own ground** already pays — its terrain,
   * the hill or canopy over it, and the seam in it. The Old Ways' doubling.
   * `where: 'hex'` only.
   *
   * `percent`'s opposite number, and the pair is the whole of what a percentage
   * on a hex may say. That one reaches the *works* — the improvement and its
   * renewals — and this one reaches everything that was there before anybody
   * built anything, which is exactly the half The Old Ways is about: *leave the
   * land alone and it pays you*. Neither reaches the other, and neither reaches
   * another card's line, so two cards cannot pay each other interest.
   *
   * Riders sum before one multiplication and the share is floored per voice,
   * exactly as the works' percentage is.
   */
  basePercent?: number;
  /**
   * A percentage on **everything the hex pays**, taken last (Dominion batch
   * D8, The Strategoi: "citadel yields are doubled"; the triage's reading 28).
   * `where: 'hex'` only.
   *
   * The third hex share, and the only one that reaches the lines other cards
   * put on the hex: it is a share of the hex's whole fold, the works, the
   * ground, the marks, every card line and the other two shares included.
   * Riders sum before one multiplication, as the other two do.
   */
  wholePercent?: number;
  /**
   * **This whole share is taken over the other whole shares** (batch DT19c, The
   * Pandidakterion and The Two Sanctuaries: "applied after every other change to the
   * hex"). `where: 'hex'` only, beside `wholePercent`.
   *
   * Whole shares otherwise sum before one multiplication, so an Academy under The
   * Nizamiyya's +50% and a doubling would pay 2.5 times. A doubling that comes after
   * every other change pays 3 times. It is the same order `appliedLast` states on
   * `buildingYieldPercent`, one step of the sequence earlier.
   */
  appliedLast?: true;
  /**
   * **Paid once for every mountain standing beside the hex** — Pachacuti's
   * *"farms gain +1 food for each adjacent mountain"* (`docs/leaders.md`).
   * `where: 'hex'` only.
   *
   * A multiplier on this row's own bag rather than a count of its own: the thing
   * counted is a fact about *the hex*, and nothing in the count vocabulary can **count** a
   * hex's six neighbours — a `CountKind` is asked of an empire or of a town, and
   * `TileCondition` answers yes or no. Since D2a that condition can *ask* about
   * the ring (`beside`), which is a different sentence and deliberately so: a
   * predicate admits the hex once however many peaks stand around it, and this
   * field is what pays a helping apiece.
   *
   * Read off the ground's own baked mark (`Tile.mountainsBeside`, written once
   * at generation), so the peak is counted where the adjacency is already
   * decided and no second walk of the ring of six comes into existence. The bag
   * is multiplied where the line is pushed (`explainTileYield`, `yields/hex.ts`)
   * and lands as **one** labelled entry, so the breakdown still folds to the
   * total; a hex with no peak beside it carries the row at nought and the line
   * simply says nothing, exactly as a zero bag does.
   *
   * The two hex percentages are untouched by it: `percent` and `basePercent` are
   * shares of what the hex *already* pays, and a card that multiplied a share by
   * the mountains would be paying interest on the land twice.
   */
  perAdjacentMountain?: true;
  /**
   * **Paid once for every neighbouring hex that satisfies this** — The Woodland
   * Edge's *"+1 production per adjacent forest, at most +2"*. `where: 'hex'`
   * only, and capped by `max` in helpings.
   *
   * `perAdjacentMountain` generalised, and the older field stays exactly as it
   * is rather than being migrated: that one is answered off the ground's **baked
   * mark** (`Tile.mountainsBeside`, written once at generation, because peaks
   * never move) and this one has to walk the ring, because woods are felled,
   * farms are raised and roads are paved. Two readings of one sentence, each
   * paying for what it can afford — a row carrying both is a row asking for both
   * multipliers, which sum before the bag is multiplied once.
   *
   * The ring is the caller's, exactly as `TileCondition`'s `beside` takes it and
   * for that member's stated reason: a hex is a tile and no map, so the yield
   * chain hands the neighbours down (`TileYieldContext.neighbours`) and **a
   * caller with no ring pays nothing**. The neighbour is asked the ordinary
   * `TileCondition`, so "beside a forest" and "beside an unimproved forest" are
   * the same field with a different condition and nothing new is written the day
   * a card wants quarries.
   *
   * **A `beside` inside this answers no**, the same one-hex reach that member
   * states: the ring is not re-supplied to the neighbour's own evaluation, so
   * the walk is six hexes and cannot become a flood fill.
   *
   * The bag is multiplied where the line is pushed and lands as **one** labelled
   * entry, `perAdjacentMountain`'s own arithmetic, so the breakdown still folds
   * to the total; a hex with nothing beside it carries the row at nought and the
   * line simply says nothing. The two hex percentages are untouched by it, for
   * that field's reason — a share of what the land already pays, multiplied by
   * the ring, would be paying interest on the ground twice.
   */
  perStandingTurns?: number;
  perNeighbour?: TileCondition;
  /** Which of Entry XVII's stages a counted percentage joins. Its discriminant. */
  stage?: ModifierStage;

  // --- what is read ---------------------------------------------------------

  /** The voice read — `basis: 'mirror'` (off the shelf) and `'share'` (the fold). */
  from?: CityYieldKey;
  /** A town can receive a share of the whole empire's output. */
  fromEmpire?: true;
  /**
   * **The share is of what other empires make**, one line for each of them:
   *
   *   · `'allies'`: each empire this one holds an alliance of any type with
   *     (The Congress of Princes);
   *   · `'faithfulCapitals'`: each empire whose capital follows this empire's
   *     religion (Canossa).
   *
   * A town's share reads the voice in `from` (`where: 'city'`, basis `share`),
   * and an empire's share reads the voice in `fromRate` (`where: 'empire'`,
   * basis `rate`). Both carry `percent`. The figure is what the other empire
   * makes in a turn before any such share of its own, rounded down for each
   * empire. The other empire loses nothing. Read by `foreignShares`
   * (`statecraft/evaluator.ts`).
   */
  fromOthers?: ForeignGroup;
  /** The rate or meter standing read — `basis: 'rate'`. See `RateSource`. */
  fromRate?: RateSource;
  /** What `basis: 'count'` counts. See `CountKind`. */
  count?: CountKind;
  /** Show the current bonus on the card for an empire-wide percentage. */
  showCountPercent?: true;
  /**
   * How many of the thing read buy one helping. Default 1.
   *
   * The count's and the rate's, which is one question: "so many luxuries buy a
   * coin" and "so much faith a turn buys a beaker" are the same sentence about
   * two readings.
   *
   * **And the ring's** (batch C2): at `where: 'hex'` with `perNeighbour`, how
   * many answering neighbours buy one helping — Mining Districts' *"+1 gold and
   * +1 science for every two adjacent mines"*. That is the third reading of one
   * question, and it is a reading of this field for `max`'s reason exactly:
   * `max` already caps the helpings at both of those places, the two can never
   * be asked of one row, and a divisor is a divisor. The division floors, so a
   * hex with one mine beside it under a divisor of two is paid nothing.
   */
  per?: number;
  /**
   * **The ceiling**: at `basis: 'count'` (and at `where: 'hex'` with
   * `perNeighbour`), the most **helpings** that ever pay.
   *
   * A `basis: 'share'` row has no cap. The field used to cap a share's figure
   * in each town too. The Learned Patron was the only row that did, and batch
   * DS7 removed its cap, so that reading was removed with it.
   */
  max?: number;

  // --- the counts' arguments ------------------------------------------------

  /** Which building `buildingsOfKind` counts. Ignored by every other count. */
  building?: BuildingId;
  /**
   * Which shelf. **Two readings, one question**: the buildings a
   * `basis: 'mirror'` row reads its `from` off, and the buildings
   * `buildingsOfCategory` counts.
   *
   * On the shape rather than in a union for the stated reason — the count union
   * stays a list of *questions* and the row says which one it is asking.
   */
  category?: BuildingCategory;
  /**
   * Which categories `buildingsOfCategories` counts. `category`'s sibling one
   * grade wider. An absent or empty list counts nothing — see the count.
   */
  categories?: BuildingCategory[];
  /** Which units `unitsInField` counts. Absent counts every piece. */
  class?: UnitFilter;
  /**
   * Which hexes `tilesInBorders` counts — the ordinary `TileCondition` (batch
   * C2). Absent counts nothing; see the count.
   *
   * Named apart from `on`, which is the hex a `where: 'hex'` line *lands on*.
   * The two are different questions — one says where a yield is paid and this
   * says what is being counted — and a row could honestly carry both (a hex
   * line paid per mine in its own town), so one field serving both would have
   * been a collision rather than a double duty.
   */
  tile?: TileCondition;
  /**
   * Which towns `citiesAdmitted` counts: the ordinary `CityScope` (Expansionist
   * batch E2). Absent counts nothing; see the count.
   *
   * Since Commerce batch T3 it also narrows `population` to the citizens of
   * the towns it admits (The Champagne Fairs). There an absent scope counts
   * every town, as `population` always has.
   *
   * Named apart from `scope`, which says which towns a line is *paid* in. The
   * two are different questions, and a row could carry both.
   */
  admits?: CityScope;
  /**
   * **What part of a unit's strength a `garrisonStrength` count takes**: 4 is a
   * quarter (The Legion Workshops). Each unit's part is rounded down. Absent
   * takes the whole strength. Every other count ignores it.
   */
  strengthShare?: number;
  /**
   * **How far, in hexes, a count of other towns reaches** (the Expansionist
   * build of 2026-12-18): `townsInRange`, `buildingsInRange` and
   * `publicWorkKindsInRange`. Measured from town centre to town centre, and
   * lengthened by the empire's `townRangeReach` rules (Empire Without End).
   */
  range?: number;
  /** Count only entries above this many in the selected scope. */
  countAbove?: number;
  /**
   * **How many of one town's citizens make one counted thing**, rounded down
   * in each town before the towns are summed (Commerce batch T3, The Foreign
   * Factor's "for every four of its citizens"). Read only by `postCitizens`.
   *
   * It is not `per`, which divides the empire's total once. A town of 7 and a
   * town of 5 at four citizens each count 1 and 1 here, and `per: 4` would
   * have counted 3. Absent or below one counts every citizen.
   */
  perTown?: number;
  /**
   * Which type `slottedOrdersOfSlot` counts. Absent counts every seated Order
   * whatever its type, which is the honest reading of an unnamed argument
   * rather than a guard.
   */
  slot?: ChairType;
  /**
   * Which moment `tally` counts. A `tally` row that names no occasion counts
   * nothing at all — the honest answer for a card that never said what it was
   * watching, rather than a guard that would quietly count everything.
   */
  tally?: TallyOccasion;
  alsoTallies?: TallyOccasion[];
  /** A `projectHeld` tally that counts only this city project (The Proceedings). */
  project?: ProjectId;
  excludeRerollPurchases?: true;
  /**
   * A `riteStarted` tally that counts **only a rite as it starts**, and not the
   * credit a kept rite gives every ten turns (The Rogations, the deck rework of
   * 2026-12-24). The credit carries `TallyFacts.keptRite`.
   */
  excludeKeptRites?: true;
  /**
   * A `tally` row that **counts each Order once**: The Changing Council's "each
   * different Order you seat" (the user's ruling of 2026-12-03). The moment must
   * name its Order (`TallyFacts.order`), and an Order the card's tally has
   * already counted adds nothing. The counted Orders are kept on the card's
   * tally row (`OrderTally.seen`), so the rule holds across a bench as the
   * count does. Read where a tally is written (`recordScalingOccasion`).
   */
  eachOrderOnce?: true;
  /** Count only moments whose town has at least this population. */
  minPopulation?: number;
  // There was a `minTreasury` field here: the least treasury a moment had to
  // carry to be counted. The Strongbox's 300 gold was its only row, and batch
  // R1 made the card count purchases with gold instead, so the field went.
  /**
   * Which family `greatPeopleGained` counts (Dominion batch D5), and which
   * trade `guildsmen` counts (Scientific batch S2). Absent counts every great
   * person, or every guildsman. No guildsman is a general, so `general`
   * counts no guildsmen.
   */
  family?: Family;
  /**
   * Which voice `empireYield` reads, and which voice the buildings counted by
   * `buildingsSupplying` supply (batch R2b). Absent counts nothing, which is
   * the honest answer for a question that never said which voice.
   */
  voice?: CityYieldKey;
  /**
   * Narrows an **empire** count to the town the line is being paid in.
   *
   * The Temple of Artemis' "in this city", and a modifier on the *count* rather
   * than a second count: `improvedBonusResources` is the same sweep whether it
   * is asked of a realm or of one town's ground, so the question is which
   * ground, not which sweep. The city-scoped counts (`garrison`, `workedHills`,
   * the rest) already answer per town and ignore this.
   */
  within?: 'city' | 'empire';
  /**
   * **Which bank paid** — narrows `purchasedBuildings` to buildings bought
   * with gold (The Waqf, Bought and Paid For) or with faith. Absent counts
   * either bank, which is The Endowment's reading. Ignored by every other
   * count. With `category`, `purchasedBuildings` also counts only that shelf
   * (The Waqf's faith buildings).
   */
  bank?: 'gold' | 'faith';
  /**
   * **Count only the Orders in chairs** (Magisterial batch MG4, the shared
   * Travelling Players; the triage's reading 8). Read by `decksHeld`, which
   * otherwise counts every Order held, seated or not (The Polymath's Study).
   * Every other count ignores it.
   */
  seated?: true;
  /**
   * **Count only from the turn this seat took this Doctrine** (batch DT13, The
   * Censors' "for the rest of the game"). Read by `censusesLed`, through
   * `doctrineTakenTurn`. It names the Doctrine on the row for the reason the
   * scope `foundedSince` does: a bot's probe asks `countOf` with no card in
   * hand. Every other count ignores it.
   */
  sinceDoctrine?: DoctrineId;

  // --- where it lands -------------------------------------------------------

  /**
   * The hex's own condition — `where: 'hex'`, and required there. The one field
   * that reaches into `explainTileYield`, and therefore the one that has to obey
   * rule 5 at the hex.
   *
   * At `where: 'city'` with `basis: 'share'` (The Deep Caves) it says which of the
   * town's worked hexes the share reads, in place of the whole town.
   */
  on?: TileCondition;
  /**
   * Which towns admit it. Absent means every one.
   *
   * At `where: 'hex'` it is whose *ground*: the hex pays only if its **owning
   * city** is admitted. Petra's desert and the Hanging Gardens' farms are both
   * "in this city", which a wonder says the way every other wonder clause says
   * it — `hasBuilding` on its own row, derived from the board, so a captured
   * wonder moves its ground bonus with it. It is read where the *town* is known
   * (`cityContext`) rather than in the empire-wide pass, for the granary's
   * reason exactly: a fact about one city can only be resolved by whoever has
   * one in hand, and a hex outside anybody's borders has no city to ask.
   */
  scope?: CityScope;
  /**
   * Which origin towns' caravans carry it — `where: 'route'`. Absent reaches
   * every route this empire sends.
   *
   * Asked of the town the caravan **left**, which is what makes the Caravanserai
   * a hub rather than a nationwide subsidy: *"routes originating here +1🌾 +1⚒"*
   * is `origin: { test: 'hasBuilding', building: … }`, one ordinary `CityScope`
   * and no field of its own.
   */
  origin?: CityScope;
  /**
   * Which **destination** towns' caravans carry it — the Printing House's
   * beakers, paid for the roads that end at its presses.
   *
   * `origin`'s twin, asked of the town the caravan is walking *to*. Which
   * **books** the line lands in does not move: a domestic route's whole figure
   * is banked by its destination and a route ending abroad carries its lines in
   * the sender's fold, so a card of this empire's still never pays a foreign
   * host. The row is read off the **origin's** empire either way, which is the
   * module's own rule — a route belongs to the seat that sent it — so a rival's
   * presses do not print your books.
   */
  destination?: CityScope;
  /**
   * **Either of the two towns will do** — Pilgrim Markets' *"routes gain +2 gold
   * and +2 faith if either endpoint contains a Holy Site"* (batch C8).
   *
   * `origin` and `destination` are two clauses joined by *and*: a row carrying
   * both pays only a road whose two ends both answer. This is the *or*, and it
   * is a third field rather than a flag on the other two because it is a
   * different question — "one of these two towns has a shrine" cannot be written
   * as a predicate over either town alone, in the same way `crossing` cannot.
   *
   * **It pays once whatever happens**, which is the card's own second sentence.
   * The row is admitted or it is not; a road with a holy site at both ends is
   * one admitted road and carries the bag once. A card that wanted to pay per
   * qualifying end would be counting, and would say so with a count.
   *
   * A row that names it and is asked about an origin with **no far end in hand**
   * — a preview of a road nobody has drawn — admits nothing, exactly as
   * `destination` and `crossing` do there and for their reason: a line the
   * preview promised and the caravan never paid is a lie about a price.
   *
   * It composes with the other three: a row may say `eitherEnd` and `crossing`
   * and mean "a domestic road with a shrine at one end of it".
   */
  eitherEnd?: CityScope;
  /**
   * A **share of what the road already carries**, voice by voice — The Silk
   * Exchange's doubled beakers and songs. `where: 'route'`.
   *
   * The bag puts yields *on* the caravan; this multiplies what is on it, which
   * is the ordering the whole fold is built around ("put yields on a thing, then
   * multiply the thing"). It is on this shape rather than an `effectAmplifier`
   * for one reason: that target (`routeYields`) is the whole caravan and cannot
   * say *which voice*, and a card that meant to double the beakers would have
   * doubled the grain with them.
   *
   * A list, because a row that raises two voices is one clause on a card and
   * reads as one line in the fold. Every share on one route sums per voice
   * before a single multiplication, and each voice is floored once — Entry
   * XVII's rule at the scale of a road.
   */
  share?: CardRouteShare[];
  /**
   * **Which side of a border the road has to cross** — The Common Road's coin on
   * a caravan sent abroad, and Provisioning Contracts' grain on one that never
   * leaves. `where: 'route'`.
   *
   * `origin` and `destination` ask about the two *towns*; this asks about the
   * **pair**, which is the one question neither of them can answer: a scope is a
   * predicate over one city and "the two ends belong to different empires" is a
   * fact about both at once. It is `routeIsInternational` (`routes.ts`) either
   * way round, so a card and the two folds cannot disagree about what a foreign
   * road is.
   *
   * Absent reaches every road this empire sends, which is what every row written
   * before it meant. A row that names a crossing and is asked about an origin
   * with **no far end in hand** (a preview of a road nobody has drawn) admits
   * nothing, exactly as a `destination` clause does there and for its reason: a
   * line that answered yes would be a line the preview promised and the caravan
   * never paid.
   */
  crossing?: 'domestic' | 'international';
  /**
   * **The road has been running at least this many turns** — Established Routes'
   * *"kept routes pay 50% more"* (batch D2d, the age stamp). `where: 'route'`.
   *
   * `crossing`'s sibling and a filter on the *caravan* for its reason exactly: a
   * road and a road kept up for a season are one question asked two ways. Read
   * off `TradeRoute.startedTurn` — an absolute stamp written once when the route
   * opens and never rewritten — so the figure is `state.turn - startedTurn` and
   * **nothing ticks**. Everything that ends a route destroys `Unit.trade` itself,
   * so a road that was cancelled, plundered or lost its partner starts its count
   * over, which is what "kept up" means. A route has no term since batch TR2, so
   * every route that keeps running reaches the count.
   *
   * Absent reaches every road this empire sends, which is what every row written
   * before it meant. A row that names a term and is asked about an origin with
   * **no caravan in hand** — a preview of a road nobody has drawn — admits
   * nothing, exactly as a `crossing` clause does there and for its reason: a line
   * the preview promised and the caravan never paid is a lie about a price.
   */
  standingTurns?: number;
  /**
   * **The two towns are at least this many hexes apart** — Venture Routes' long
   * haul (batch C3). `where: 'route'`.
   *
   * `crossing`'s and `standingTurns`' third sibling: a fact about the *pair*
   * that neither end's scope can answer. The distance is `routeHexes`
   * (`routes.ts`), the one reading of how far apart two towns are — the wrapped
   * map distance, not the path a cart walks, so the seam of a wrapping map is
   * not a wall and the figure is the same for a road running and a road being
   * considered.
   *
   * **Carried rather than resolved**, which is `CardRouteLine.perHexes`' bargain
   * exactly: this module holds the law and the fold in `routeYields.ts` holds
   * both ends, so the threshold comes through as a number and the fold does the
   * measuring. Unlike `crossing` and `standingTurns`, a preview with no far end
   * in hand is therefore not refused here — the fold with both ends is where the
   * row is dropped.
   *
   * A `share` row and a flat row both read it (the flat one since The Paiza):
   * `CardRouteShareLine.minHexes` and `CardRouteLine.minHexes`.
   *
   * The figure is the **lowest distance that qualifies**, so a card whose words
   * are "more than fourteen hexes apart" carries fifteen.
   */
  minHexes?: number;
  /**
   * **Which medium the road takes** — The Harbour Chain's coin by the mile, paid
   * on the water and nowhere else (batch C7). `where: 'route'`.
   *
   * `crossing`'s fourth sibling, and it is the same kind of narrowing: a fact
   * about the *road* that neither end's scope can answer. The board has always
   * known it — a route is entirely a land route or entirely a sea route
   * (`TradeRoute.sea`, read through `routeMode`), and the fold that prices one
   * has been handed the mode since batch R1 for the sea premium — so nothing new
   * is decided here. What is new is only that a card may say the word.
   *
   * Absent reaches both media, which is what every row written before it meant.
   * The mode is handed down from `explainRouteYieldBetween` and its sender twin,
   * both of which already take it; a caller that names none is treated as land,
   * which is the same conservative default those folds have always had — so a
   * preview of a pair before a mode has been chosen is never promised a sea
   * line it has not earned.
   *
   * A card that wants a **longer** sea route is not this field: range is not a
   * yield, and it says so with `CardRule`'s `seaRouteRange`.
   */
  mode?: RouteMode;
  /**
   * **Who this line pays, when it is not the empire holding the card** — The
   * Foreign Factor's coin to the town its house stands in (batch D2e, the
   * bilateral grant).
   *
   * Absent on almost every row, and absent means what it has always meant: a
   * card pays the empire that holds it. This is the exception, not a widening of
   * the rule — a reader that does not mention `payee` is reading the common case
   * and is still correct.
   *
   * `'host'` means a different empire's books, and only `where: 'city'` reads
   * it: **every foreign town holding this empire's paying commercial post**
   * (`cityPostPays`, `routes.ts`). Foreign only, which is what makes the field
   * mean one thing: a row that wants to pay your own provinces for holding your
   * house is an ordinary `where: 'city'` row scoped `holdsPost` and needs no
   * payee at all. The town's own `City.posts` is the index of who might pay it,
   * so a town no foreign house stands in costs nothing to ask. A row carrying it
   * is read **only** by the payee's fold — the ordinary passes skip it — so
   * there is no arrangement under which one row pays twice.
   *
   * **`where: 'route'` read it too until batch DS4**: the town a caravan walks
   * to, paid inside that town's own fold (The Common Road's coin to its host,
   * and The Exchange's science and culture). Both rows dropped that clause, so
   * the route reading is gone and the route fold skips a row that names a
   * payee (`cardRouteYieldLines`).
   */
  payee?: 'host';
  /** A route can pay this line directly to its origin city. */
  payTo?: 'origin';
}

/**
 * A percentage on a yield, joining one of Entry XVII's two stages.
 *
 * `yield: 'all'` expands to one line per voice in the evaluator rather than in
 * the data, so The Hermit Crown is one row and reads as six labelled lines.
 * `stage` defaults to `'city'` — Entry XVII.5: the global stage is spent
 * sparingly and a card that wants it says so.
 */
interface CardPercentYieldsEffect {
  kind: 'percentYields';
  /**
   * The voice, or every voice, or **`'largest'`: the voice the town makes most
   * of** (The Staple Towns, the Expansionist build of 2026-12-18). That voice
   * is read before any `'largest'` row's own percentage, from the town's flats
   * with its other percentages applied (`stapleVoice`). On a tie the first
   * voice in the order food, production, gold, science, culture, faith wins.
   */
  yield: CityYieldKey | 'all' | 'largest';
  percent: number;
  scope?: CityScope;
  stage?: ModifierStage;
  /**
   * **The row also takes its share of the empire's own income** (batch DT19c, The
   * Contented City: "Your gold income is halved"). A card's percentage is written
   * about a town, so without this field it never reaches what the empire earns beyond
   * its towns: city connections, caravans abroad and cards' empire payouts.
   *
   * `explainEmpireLines` reads it through `cardEmpireIncomeShares` and prints one
   * labelled line, over every line but the bills. The row's town half is unchanged. A
   * row with a scope still takes the empire's whole share, so the field belongs only
   * on a row about every town.
   */
  empireIncome?: true;
}

/**
 * Hammers behind a category, optionally only behind one class of unit.
 *
 * `'wonder'` is a category of its own (see `ProductionCategory`), which is what
 * lets the ratified great-person legacies say "+30%⚙ toward wonders" as a data
 * row. Nothing supplies one yet.
 */
export type CardGreatWorkBonusEffect = {
  kind: 'greatWorkBonus';
  currency?: 'gold' | 'faith';
  /** Only points that a town makes from this yield (The Athanor of Prague). */
  from?: 'production' | 'science' | 'culture';
} & Pick<CardProductionBonusEffect, 'percent' | 'scope' | 'count' | 'admits' | 'tile' | 'per' | 'max'>;

interface CardProductionBonusEffect {
  /** Match the yield a building supplies when the city builds it. */
  supplies?: CityYieldKey;
  /** Count this category in the producing city, independent of the target. */
  countCategory?: BuildingCategory;
  /**
   * Only this city project (The Grove of Academus). A `category: 'project'` row
   * must name one, because no bonus reaches every project.
   */
  project?: ProjectId;
  kind: 'productionBonus';
  category: ProductionCategory | 'project';
  /**
   * Limits the bonus to older buildings, to buildings already in the true
   * capital, or to defensive buildings (The City Engineers), which are the
   * buildings `isFortification` names. `charterUnlocked` (The Statute of
   * Monopolies) is a building that one of this empire's charters opens, by name
   * or through its technology (`charterOpensBuilding`).
   */
  buildingFilter?: 'earlierAges' | 'newestAge' | 'capitalHas' | 'defensive' | 'charterUnlocked';
  percent: number;
  /**
   * **The empire stage** (Dominion batch D7, The Marian Reforms' "your towns
   * build them at half speed"). Absent is the city stage, where every other
   * production bonus sums with the town's buildings. At the empire stage the
   * percentage multiplies everything the town's own bonuses made, so −50 halves
   * it. It still adds with the empire's other percentages on production (Entry
   * XVII: additive within a stage).
   */
  stage?: 'empire';
  /** Narrows a unit bonus to one silhouette — the mounted line, today. */
  modelClass?: ModelClass;
  /**
   * Narrows a unit bonus by the **ordinary `UnitFilter`** — The Shipwright
   * Shores' ships, and The Dry Docks'.
   *
   * `modelClass` is the silhouette shorthand every row written before this field
   * uses, in four tables this module may not edit, and `class: { modelClass: … }`
   * says exactly the same thing — so the two are one question and the older
   * spelling stays rather than being migrated across the tree, the roster, the
   * wonders and the great people at once. What the filter buys is the sentences
   * a silhouette cannot say: "ships" is *three* model classes (`navalLight`,
   * `navalHeavy`, `navalRanged`), and three rows saying a third of one card each
   * is exactly the drift `unitMatches` exists to prevent.
   *
   * Read by that same predicate, beside `modelClass` and never instead of it: a
   * row carrying both must satisfy both, which is the reading every other pair
   * of narrowings on this shape takes.
   */
  class?: UnitFilter;
  /**
   * Narrows the bonus to the towns a scope admits — Amenhotep son of Hapu's
   * wonders **in the capital**.
   *
   * The ordinary `CityScope`, read in `cardProduction`, which already has the
   * town in hand because a production modifier is asked of one city's queue.
   * `modelClass` narrows *what* is being built and this narrows *where*, so the
   * two are independent and a row may carry both.
   */
  scope?: CityScope;
  /**
   * Narrows the bonus to **one named row** — Mimar Sinan's mosques.
   *
   * `modelClass` narrows a unit bonus to a silhouette and this narrows a
   * building bonus to a building, which is the same idea on the other half of
   * the roster. It is asked only of the row being built, so a bonus carrying it
   * is meaningless on a category nothing names (a project, a unit) — a fact
   * about the row rather than a rule here.
   *
   * A card that wants "every science building" says `category` and the day the
   * design wants a *class* of building narrower than a category, that is a
   * `BuildingCategory` decision in the table rather than a list here.
   */
  building?: BuildingId;
  /**
   * Narrows the bonus to buildings of one **category** — The Encyclopaedia's
   * "science buildings cost −50%".
   *
   * `building`'s sibling one grade wider, and it takes its argument the way
   * `CardPaysEffect.category` does: that field names one row, this names
   * what a row is *for* (`BuildingDef.category`, the one word every building
   * declares). So a second science building is a JSON row rather than an edit
   * here — the reason it is the category and not a list.
   *
   * Named `buildingCategory` rather than `category` because that word is already
   * this shape's `ProductionCategory`, which is a different question: one says
   * *which queue rows* (unit, building, wonder, project) and this says *which
   * buildings among them*.
   */
  buildingCategory?: BuildingCategory;
  /**
   * Narrows the bonus to the realm's **single great houses** — The Land's Great
   * Work, The Merchant Works, and Scientific's Institutions line.
   *
   * `buildingCategory`'s sibling one class over, and a **marker rather than a
   * fifth `ProductionCategory`**, which is the one judgement this field is. A
   * production category is what kind of *queue row* is being built (unit,
   * building, wonder, project) and every reader of that union — the queue, the
   * purchase gate, the bot's appraisal, the Compendium — switches on it
   * exhaustively; an empire building is a **building** by every one of those
   * readings, and a fifth member would have made `category: 'building'`
   * ambiguous in each of them (does it still include the Forum?) for one
   * narrowing on one shape. So it sits here beside the two narrowings that are
   * already about *which building among the buildings*, and reads the marker the
   * rows already carry (`BuildingDef.oncePerEmpire`, `CityScope`'s
   * `hasEmpireBuilding` one question over).
   *
   * Asked only of the row being built, exactly as `building` is, so a bonus
   * carrying it says nothing about a unit or a project. A wonder is **not** one
   * of these — the two classes are separate by the marker's own reading — and a
   * card that means both says so with two rows.
   *
   * **`false` is the other half of the question** (batch C4, Private Patronage):
   * an *ordinary* building is one the marker is absent from. It is a boolean
   * rather than a `true` for `CardWindfallRiderEffect.empireBuilding`'s reason
   * exactly — that field has been a boolean since it was written, and a card
   * whose whole sentence is "everything except the great houses" has no other
   * way to say so, because there is no `not` anywhere in this vocabulary and
   * there will not be one. Absent still reaches every building, which is what
   * every row written before this meant.
   */
  empireBuilding?: boolean;
  /**
   * **Leaves out the rows whose completion grants a bead**: the Magnum Opus and
   * the three works of the Observatory (`grantsABead`, batch DT3, reading 24 of
   * `docs/plans/doctrines-build-triage.md`). These rows are empire buildings, so
   * `empireBuilding: true` alone reaches them. The Academy of Gondishapur and The
   * Külliye set this field because, together, they would give a Scientific seat
   * +70% toward the Opus, which changes the race for the win. The Many Hands and
   * Learned Commissions do not set it, so they still reach those rows.
   */
  skipsBeadRows?: true;
  /**
   * Narrows the bonus to **public works** (batch DT6, The Curator of Waters): the
   * rows that carry `BuildingDef.publicWork`, read through `isPublicWork`. Asked
   * only of a building being built, so it says nothing about a unit, a wonder or a
   * project. A new row marked in the data joins with no change here.
   */
  publicWork?: true;
  /**
   * **Only while no empire this one has met knows the technology that opens
   * the row** (Scientific batch S3, The Great Designs; the triage's readings
   * 6 and 46). The technology is the one that names the row in its unlocks.
   * Read through `aheadOfMet` (`rivals.ts`), so the bonus stops the turn a met
   * empire learns it, and it pays nothing while this empire has met nobody. A
   * row no technology opens never matches.
   */
  aheadOfMet?: true;
  /**
   * **A share per helping of something counted** — The Great Consecration's
   * *"+5% toward the Magnum Opus for every foreign city that follows you, at
   * most +40%"*, and The World's Exchange's roads.
   *
   * `percent` is the figure **one helping** adds where this is present, and the
   * flat reading where it is not — the discriminant `CardPaysEffect`'s counted
   * percentage already uses (`stage`, present iff the helping pays a share).
   * Every helping sums before Entry XVII's one multiplication, which is what
   * `cardProduction` returning a **list** has always guaranteed: a counted bonus
   * is one labelled line whose figure is `percent × helpings`, never a second
   * multiplication after the first.
   *
   * Answered by `countOf` — the simulation's own counting question, the very
   * reading the yields and the renown trickle ask — so a card counting a
   * congregation for hammers and a card counting it for coin cannot disagree
   * about how big it is. A row naming no count keeps the flat reading, which is
   * what every row written before this field meant.
   */
  count?: CountKind;
  /**
   * Which towns a `citiesAdmitted` count counts (Expansionist batch E2: The
   * Land's Great Work, The Great Aqueducts, The Imperial Highways). Handed to
   * `countOf` with the count. `CardPaysEffect.admits` says the rest.
   */
  admits?: CityScope;
  /**
   * Which hexes a `tilesInBorders` count counts (batch DT6, The Gobelins' works).
   * Handed to `countOf` with the count. Every other count ignores it.
   */
  tile?: TileCondition;
  /** How many of `count` buy one helping of `percent`. Default 1. */
  per?: number;
  /** The most helpings that ever pay — The Great Consecration's eight. */
  max?: number;
}

/** A percentage on a named rule. See `CardRule`. */
interface CardRulePercentEffect {
  kind: 'rulePercent';
  rule: CardRule;
  percent: number;
  /**
   * Which towns the rate applies in. Absent means the realm, which is what a
   * Doctrine's rate has always meant.
   *
   * The scope the 2026-08-28 ruling asked for and Common Table's whole home: *a
   * city that follows keeps a quarter of its stored food when it grows*. Read
   * in `cardRulePercent`, which already took an optional city for the borders
   * channel — a rate narrowed to towns is answerable only by a caller holding
   * one, so a scoped line is silent to every caller that passes none.
   *
   * It is the ordinary `CityScope` and nothing narrower, so an Order may say
   * "faster borders in captured cities" on the same terms tomorrow.
   */
  scope?: CityScope;
  /**
   * **How far from this empire's towns a world rule reaches**, in hexes
   * (Dominion batch D7, The Hunting Grounds' "within ten hexes of your
   * cities"). Read only by `campMuster`, which asks it of each camp.
   */
  range?: number;
  /**
   * **Which units the rule is about** (Dominion batch D8, The Servian Reforms'
   * military units). Read only by `unitCost`.
   */
  class?: UnitFilter;
  /**
   * **Which building the rule is about** (batch DT8, The Opera del Duomo's Magnum
   * Opus). Read by `goldContribution`. Absent reaches every building. (Batch R1's
   * `buildingCost` rule, The Almanac's Libraries, read it too until batch DS6.)
   */
  building?: BuildingId;
  /**
   * **Which hexes the rate applies to** (batch DT6, The Laurion Leases' hexes with
   * a resource). `scope`'s bargain for a hex: a rate narrowed to hexes is
   * answerable only by a caller holding one, so `cardRulePercent` keeps it silent
   * for every caller that passes none. Only `explainTilePurchase` passes one. The
   * test is asked with the empire's own ground facts, so the sight gate on
   * `hasResource` applies, and an unseen seam costs the full price (reading 18).
   */
  tile?: TileCondition;
  /**
   * **`techPrice` reaches only this technology and the rows of its own age that
   * lead to it** (batch DT8, The Court of Rudolf II's Alchemy). `techChainOf`
   * (`tech.ts`) is the walk. Read only by `techPrice`.
   */
  techChain?: TechId;
  /**
   * **`techPrice` skips this technology and the rows of its own age that lead to
   * it** (batch DT8, The Court of Rudolf II's drawback). `techChain`'s opposite.
   * Read only by `techPrice`.
   */
  notChain?: TechId;
  /** **`techPrice` reaches only technologies of this age** (batch DT8). */
  techAge?: TechAge;
  earlierAge?: true;
}

/** Flat happiness, once for the empire or once per city a scope admits. */
export interface CardHappinessEffect {
  kind: 'happiness';
  amount: number;
  per?: 'city';
  scope?: CityScope;
  /**
   * **The line stands on a building rather than on the town** — Feast Days'
   * *"Temples supply +1 happiness"* (the user's mark of 2026-09-08: *"modify, so
   * that this is affected by temple multipliers"*).
   *
   * The building package's bargain one meter over (`explainBuildingPackage`,
   * batch R2b). A town `pays` naming a building in its scope is already folded
   * into that building's own figure —
   * which is what lets the Synod's share reach a belief's science on a temple —
   * but happiness is not a voice (`CityYieldKey` has no member for it), so the
   * yield path could not carry it and a share of it has nothing to multiply
   * *yet*. What the field buys today is the **attribution**: the line leaves
   * `cardHappiness` and is folded by `buildingHappiness` (`buildingEffects.ts`)
   * onto the row it names, so the happiness ledger says "Uruk · Temple" — a
   * thing standing in a named town that a player may be about to lose — instead
   * of naming the law that put it there. The day a card says "your temples are
   * twice as glad", that share has one figure to take.
   *
   * The scope is still asked and is still what admits the town: a row carrying
   * this says `hasBuilding` too, because the attribution is *which* line the
   * happiness hangs on and the scope is *whether* it is paid at all.
   */
  building?: BuildingId;
}

/** Flat authority capacity. Capacity, never a discount — `resourceAuthority`'s rule. */
export interface CardAuthorityEffect {
  kind: 'authority';
  amount: number;
  per?: 'city';
  /**
   * **Which towns are counted**, on a `per: 'city'` line — The Tribute Road's
   * provinces at the end of a road, and The Great Yangtze's on the water.
   *
   * The ordinary `CityScope`, read by the ordinary evaluator, so "the towns a
   * road reaches" means here exactly what it means in the treasury and on a
   * yield line. It is a narrowing of the **count** and nothing else: capacity is
   * still capacity (`cardAuthority`'s own rule — a card that wants cities
   * *cheaper* says so with a `meterRule`), and a figure paid per admitted town
   * is the honest way to say "these ones cost you less to hold" without
   * inventing a second discount on the meter.
   *
   * Meaningless without `per: 'city'`, and ignored there: a flat capacity is a
   * fact about the realm and has no town to ask about. Absent counts every town,
   * which is what every row written before it meant.
   */
  scope?: CityScope;
  /**
   * **The ceiling, in capacity** — The Provincial Chancery's *"at most +8"*, The
   * Great Chancery's twelve.
   *
   * A cap on the **writ the line supplies**, not on the towns counted, and the
   * difference matters the moment `amount` is more than one: The Great Chancery
   * pays two a town to a ceiling of twelve, which is six towns and not twelve.
   * So it is applied to the product exactly as a player reads the card, and the
   * label still says how many towns were counted — a hover that capped silently
   * is the one thing `explainAuthority` exists to prevent.
   *
   * Meaningless without `per: 'city'` and ignored there, for `scope`'s reason: a
   * flat capacity is already the figure the card prints and a ceiling on it
   * would be a second way to write the same number.
   */
  max?: number;
}

/** Percentage points on the positive happiness rungs. Amber's shape. */
export interface CardHappinessTierBoostEffect {
  kind: 'happinessTierBoost';
  /** Fixed points added after the tier clamp. Luxuries use this field. */
  points?: number;
  /** Increases the positive bonus by this percent after fixed points are added. */
  percent?: number;
}

/** A labelled strength line under a stated condition. See `CombatCondition`. */
export interface CardCombatLineEffect {
  kind: 'combatLine';
  amount: number;
  when: CombatCondition;
  /** Which posture it pays in. `'both'` is the common case. */
  side: 'attack' | 'defend' | 'both';
  scaled?: CombatScale;
  /**
   * Which units the line reaches. Absent means every one of this empire's.
   *
   * The Alhambra's mounted +2, and the field the ratified great-person legacies
   * have been waiting on ("+3 to your ships", "+2 to siege"). It is the *same*
   * `UnitFilter` `unitStat` takes, read by the same predicate, so "which units"
   * is one question with one answer however a card asks it — and it is asked of
   * whichever side the line pays, exactly as `side` says.
   */
  class?: UnitFilter;
  /**
   * Which units the line pays **against**. Absent means anything at all.
   *
   * `class`' mirror and the field Lautaro was waiting on ("+3 combat vs
   * mounted"): `class` names *this* side's piece and `vsClass` names the one
   * opposite, read by the same `unitMatches` predicate off the same
   * `UnitFilter`. Two fields rather than one with a side, because a row that
   * says both — "your spearmen, against their horse" — is an ordinary thing for
   * a card to say and a single field could not.
   *
   * A **city has no silhouette**, so a line carrying `vsClass` never pays
   * against walls. That is the honest reading rather than an omission: "vs
   * mounted" is about what is charging at you, and nothing charges out of a
   * town. A row that wants the walls says `when: { test: 'vsCity' }`.
   */
  vsClass?: UnitFilter;
  /**
   * **Only a unit a levy raised** (Expansionist batch E10, Watch and Ward; the
   * triage's reading 27). `true` reaches a unit raised by any levy; a use
   * reaches only units raised by a levy of that use. Read in
   * `combatLineAmount` off the piece's own mark (`Unit.levied`), which a levy
   * writes when it creates the piece, the same field `unitStamp` reads. It is
   * asked of this side's piece, whichever side the line pays. Absent reaches
   * every unit.
   */
  levied?: true | LevyUse;
}

/** A stat on a class of unit. Each stat has exactly one evaluator downstream. */
interface CardUnitStatEffect {
  /**
   * Only a unit this empire **bought** (`Unit.bought`, The Army Contractors).
   * The mark lasts for the unit's life, and the row reads it only while its
   * card is seated.
   */
  bought?: true;
  enemyOccupant?: boolean;
  kind: 'unitStat';
  stat: 'movement' | 'sight' | 'heal' | 'charges' | 'range';
  amount: number;
  class?: UnitFilter;
  /**
   * Narrows the stat to *where the piece is standing*. Absent means anywhere.
   *
   *   · `'ownTerritory'` — on its owner's ground. Imperium's.
   *   · `'foreignTerritory'` — anywhere else, which includes ground nobody has
   *     claimed. `ownTerritory`'s mirror and a named value for `notFreshwater`'s
   *     reason exactly: there is no negation composite and there will not be
   *     one, so a reading the ratified table actually asks for earns its own
   *     word. The Wintering Grounds' mending, and the same reach
   *     the `noHealAbroad` rule already takes — a hex nobody owns is
   *     outside your borders, which is what makes the clause bite on a campaign
   *     rather than only in a rival's homeland.
   *   · `'embarked'` — on water, which for a piece that is on the board at all
   *     means it embarked to get there (`isEmbarkableTerrain`, Entry XXVII).
   *     The Great Lighthouse's extra point of movement at sea.
   *   · `'fortified'` — the piece has dug in (`Unit.fortified`, presence is
   *     the state). The Alchemical Codex's extra mending, and the only one of
   *     the three that is a fact about the *posture* rather than the ground.
   *   · `'grassOrPlains'` — **the open country**: flat or hilled grassland and
   *     plains, the two terrains a horse runs on. Modu Chanyu's extra pace,
   *     which `docs/leaders.md` gives as "+1 movement on grassland and plains".
   *   · `'connectedTown'` — **in one of the owner's connected towns**
   *     (Dominion batch D14, The Relay Stations; the triage's reading 36). The
   *     piece stands on the hex of a town of its owner that the `connected`
   *     city scope admits. The capital admits too (the ruling of 2026-12-19).
   *     The allowance refills where the piece
   *     stands (`resetMovement`), so a unit that starts its turn in such a town
   *     has the extra movement for that turn.
   *
   * All of them are asked of the piece where it stands, in `cardUnitStat`, which
   * is the only reading a per-turn allowance can have: a ship is quick because
   * it set out from the water, and the allowance is refilled where it stands.
   *
   * That reading is also the **answer to the obvious other one** — an extra
   * point that may only be spent *entering* the open country. There is no such
   * thing in this game and there must not be: `stepCost` returns one number,
   * the four readers subtract it from one purse, and `snapMovement` keeps that
   * purse a whole number of fifteenths. A point that could only be spent on
   * some steps would be a second currency and a fifth pricer, which is exactly
   * what the movement trap forbids. So the steppe is read where the ship's
   * water is read: a column that sets out across the grass rides further that
   * turn, and one that wakes up in the hills does not.
   */
  where?:
    | 'ownTerritory'
    | 'foreignTerritory'
    | 'embarked'
    | 'fortified'
    | 'grassOrPlains'
    | 'ownTownKeepingRite'
    | 'ownTown'
    | 'connectedTown';
  /**
   * Narrows the stat to *the town the piece was trained in*. Absent means every
   * one. Cuius Regio's augurs, raised in the cities that keep his faith.
   *
   * `CardRulePercentEffect.scope`'s bargain, and it is taken here for that
   * field's stated reason: **a scoped line is silent to every caller that
   * passes no town**. Only `cardExtraCharges` has one — a charge is written at
   * the *birth*, so the hex the piece is born on is the town that raised it —
   * and the per-turn reading (`cardUnitStat`) is asked of
   * a piece on the march, which has no town at all. That is the honest reading
   * rather than an omission: "trained in a city that follows you" is a fact
   * about a moment, and a movement allowance is a fact about a hex.
   */
  scope?: CityScope;
  /**
   * **Only pieces holding at least this rank** — The Keshik's "mounted Veteran
   * and Elite units" (Dominion batch D2).
   *
   * Read by `cardUnitStat` for movement and healing, both of which use the piece
   * itself. `cardExtraCharges` is asked at a birth, before a piece has any
   * experience, so a row naming a rank never adds a charge. An Elite holds
   * Veteran too.
   */
  rank?: RankId;
  /**
   * **A `heal` that a unit gets even if it moved or attacked** (The
   * Commissariat). Read by `explainUnitHeal` (`healing.ts`), outside the test of
   * whether the unit rested, so a rested unit gets it once and not twice.
   */
  always?: true;
}

/**
 * Something written onto a unit **at the moment it is created**, and true of
 * that piece for the rest of its life — The Muster Roll's ten hit points, Drums
 * of War's point of strength.
 *
 * `CardUnitStatEffect`'s opposite number, and the split is worth stating because
 * the two shapes look alike and mean different things. A `unitStat` is a
 * *standing reading of the board*: ask it every turn and it answers what the
 * cards say today, so unslotting the Order slows the legion down again. A stamp
 * is a **moment** — the card was live when the levy mustered, and the levy is a
 * levy of veterans whatever the council does next year. That is exactly what the
 * ratified text says ("newly created units gain …"), and it is the argument
 * `unitStat`'s `charges` arm already makes for the one stat that could not be
 * read live.
 *
 * So it is written where a card is already read at a birth — `createUnit`
 * (`state.ts`), the one place a piece comes into existence — into
 * `Unit.stamp` (presence is the state, `chargesLeft`'s convention). Every
 * creation is stamped: a completion, a purchase, a wonder's grant, a ruin's
 * escort. Both fields have exactly one reader apiece and neither is a
 * multiplier: `unitMaxHp` folds the hit points into the roster's maximum, and
 * `planCombat` folds the strength in as one labelled line ("Training +1";
 * "Veteran" since batch WC3 names a rank) on whichever side the piece is
 * standing (`unitData.ts`).
 *
 * It is deliberately **not** in the piece fingerprint (`signUnits`, `pieces.ts`):
 * nothing a stamp changes is drawn. The hp bar reads a *fraction* and the
 * strength is a number on a forecast card, so a stamped warrior and a plain one
 * are the same sculpt — which is the fingerprint's own test ("any new
 * visual-affecting unit property"), answered no.
 */
interface CardUnitStampEffect {
  kind: 'unitStamp';
  /** Hit points every unit created while this is live is born with. */
  hp?: number;
  /** Strength points it carries into every fight, both sides. */
  strength?: number;
  /**
   * Movement points every unit created while this is live is born with — The
   * Charter Fleet's hulls, which are bought at sea and keep the extra league for
   * the rest of their lives.
   *
   * `hp`'s sibling in every respect, and the field was missing here rather than
   * missing from the game: `UnitStamp.movement` has existed since The Levée en
   * Masse, is written by `periodicMuster`'s own `stamp`, and is read by the one
   * evaluator of an allowance (`fullMovement`), so a piece marked here is
   * already quoted correctly by every reader of a step's price. What this adds is
   * the *card* half — the third of the three marks a birth can carry, written the
   * way the other two are and folded in the same loop.
   *
   * The card that asked for it is the one the design revised **towards** the
   * shape: The Charter Fleet used to promise its hulls a keener lookout, which is
   * the one mark a piece cannot carry, and the sheet now promises them a longer
   * league instead. A stamp is written once at the birth, so a fleet already at
   * sea when the Order is slotted gains nothing.
   */
  movement?: number;
  /**
   * Narrows the stamp to **the town the piece was raised in** — the Terracotta
   * Army's "units built in this city".
   *
   * `CardUnitStatEffect.scope`'s field one shape over, read the same way by the
   * same predicate. The town is the one that raised the piece where the caller
   * knows it (`createUnit`'s `bornIn`, batch DT14), so a unit raised while the
   * town's own hex is full is still raised in that town. Otherwise it is the town
   * on the birth hex. A wonder says "here" by naming itself
   * (`{ test: 'hasBuilding' }`), which is the same sentence its town `pays`
   * clauses already say — so a stamp that reaches one town and a yield that
   * reaches one town are one vocabulary.
   *
   * **A stamp with a scope is silent where there is no town at all**: a piece
   * created off the board (a ruin's escort on open ground) is born unstamped by
   * that row, which is the honest reading of "built in this city" rather than a
   * quiet default to everywhere.
   */
  scope?: CityScope;
  /**
   * **Which pieces are stamped** — Mercenaries' military line (the user's orders
   * pass, `docs/flags.md` (xxx) mark 14).
   *
   * The day `cardUnitStamp`'s docblock said would come: the ratified rows all
   * said *newly created units* until one said *military units bought with gold*,
   * so the ordinary `UnitFilter` joins the shape and is asked beside
   * `unitMatches` like every other narrowing. Absent stamps every piece, which
   * is what The Muster Roll and Drums of War have always meant.
   */
  class?: UnitFilter;
  /**
   * **Only a piece bought out of this bank** — Mercenaries' hired sword, which
   * is a different animal from a levy the countryside raised.
   *
   * `scope` narrows *where* a piece was raised and this narrows *how it was paid
   * for*, which is the one fact about a birth that the town, the roster and the
   * hex all fail to carry. It travels the way `scope`'s town does — handed down
   * from the seam that knows (`purchaseItemAt` → `RealiseOptions.bought` →
   * `createUnit` → `cardUnitStamp`) — rather than being read back out of the
   * cards at the purchase seam, because `statecraft/evaluator.ts` is the only
   * module that may switch on a `CardEffect.kind`.
   *
   * A row naming a bank is silent at every other birth: a completion, a wonder's
   * grant, a ruin's escort and a purchase out of the *other* bank all leave it
   * unstamped, which is the honest reading of "bought with gold". Absent stamps
   * every birth, bought or built.
   */
  bought?: 'gold' | 'faith';
  /**
   * **Experience the unit is gained with** — The Training Cadre's "units gained
   * in a town with a Barracks start with 2 experience" (Dominion batch D1).
   *
   * Unlike the three marks above, experience is not kept on the stamp: it is
   * written into `Unit.experience` (through `grantExperience`, `ranks.ts`) and
   * grows from there like any unit's. And it is read at a different moment:
   * `cardBirthExperience`, called by `realiseItem` when a town **gains** a unit
   * (trained, bought, given free or raised by a levy), and never by
   * `createUnit`. That is the same set of units the cards that pay on gaining a
   * unit pay for (the user's ruling of 2026-10-16), so a unit from a ruin or a
   * great person starts with nothing. `scope` is asked of the town that gained
   * the unit, `class` and `bought` as above. Only an empire's fighting units
   * hold experience (`ranks.ts`), so a settler gains none.
   *
   * Experience from several rows adds up, and it adds on top of `rank` below.
   */
  experience?: number;
  /**
   * **The rank the unit is gained at** — The Drill Masters' "units you gain
   * start as Veterans" (Dominion batch D1).
   *
   * Read with `experience`, at the same moment and with the same narrowing. The
   * unit starts with the rank's threshold of experience, plus whatever
   * `experience` rows add: a Veteran start and The Training Cadre's two make a
   * Veteran two points closer to Elite. Several rows naming ranks give the
   * highest of them, never the sum. A unit gained at a rank counts as earning
   * it (the user's ruling of 2026-10-16), so it pays the cards that pay when a
   * unit earns a rank.
   */
  rank?: RankId;
  /**
   * **Only a unit a levy raised**, for The Trained Bands (Expansionist batch E1).
   * `true` reaches a unit raised by any levy; a use reaches only units raised
   * by a levy of that use. A levy says which use raised the unit when it
   * creates it (`RealiseOptions.levied`, written as `Unit.levied`), so this is
   * asked of the birth and never of a unit already standing in the field.
   * Absent reaches every unit, as every row written before it does.
   */
  levied?: true | LevyUse;
  /**
   * **Effects hung on the unit for a number of turns from its birth**:
   * Mercenary Contracts' "military units you buy cost no upkeep for twenty
   * turns" (Commerce batch T6, the triage's reading 27).
   *
   * `CardLandfallEffect`'s pair of fields, read at a different moment. At the
   * birth, `cardBirthTimedEffects` writes one `TimedEffect` on `Unit.timed`
   * for each effect, with an absolute `expiresTurn` (`state.turn` plus
   * `turns`). It is narrowed as the marks above are (`class`, `bought`,
   * `scope`, `levied`), so Mercenary Contracts reaches only a military unit
   * bought with gold or faith.
   *
   * The effects belong to the unit, not to the card: a unit keeps them when
   * the card leaves its chair, as it keeps a strength stamp, and they end on
   * their own turn. The only reader today is the upkeep fold, which reads a
   * hung `upkeepRebate` with `free` as a waiver on that unit
   * (`cardUpkeepWaiverLines`). `Unit.freeUpkeep` is not written.
   */
  timed?: { turns: number; effects: CardEffect[] };
}

/**
 * A **fact about a city** that a card simply declares to be true — Cistern
 * Works, whose aqueducts mean every town of the realm can drink.
 *
 * `MeterRuleId`'s pattern one system over, and it is a shape rather than a
 * `CityScope` because it works in the other direction: a scope *asks* whether a
 * town has fresh water, and this *answers*. So the rule is read inside the one
 * predicate every such question already goes through (`cityHasFreshwater` in
 * `statecraft.ts`, which is what `cityScopeAdmits`' `freshwater` and
 * `notFreshwater` arms consult), and a card, a river and a lake are one answer.
 *
 * It reaches the questions asked of a **town** and deliberately not those asked
 * of a **hex**: a farm beside a river is a fact about the ground under the farm
 * (`TileCondition`'s `freshwater`, the renewal's `requiresFreshwater`, the
 * improvement gate's waiver), and a cistern in the town square does not water
 * the third ring. That is the honest split rather than a silence, and the row
 * says so in its own words.
 *
 * The shape it is said in is `CardRuleEffect` (`"kind": "rule"`) since batch H6:
 * `cityRule` was one of four flag kinds that were one evaluation apiece. What
 * survives is the id union, which is the typed door `cityHasFreshwater` knocks
 * on.
 */
export type CityRuleId =
  | 'freshwater'
  /**
   * **A town that the rule's scope admits is pacified at once** (Dominion batch
   * D4): The Bakufu's general and The Consular Roads' garrisoned, connected
   * towns. Read by `runUnrest` (`unrest.ts`) through `cardCityRuleAt`, which
   * asks the scope (`CardRuleEffect.scope`). The unrest ends in the unrest
   * phase at the end of the turn in which the scope admits the town (the
   * triage's reading 27).
   */
  | 'pacified'
  /**
   * **Each soldier in a town lets it work one more hex** (Dominion batch D13,
   * The Limitanei). The soldiers are the town's garrison (`garrisonOf`: every
   * combat unit of the owner on the town's hex, ships included), and
   * `CardRuleEffect.max` caps the extra hexes. Read by `chooseCitizens`
   * (`cities.ts`) through `cardGarrisonSeats`, which asks the scope as
   * `cardCityRuleAt` does. The extra hexes are filled after the citizens',
   * eat no food (upkeep is per citizen), and count as worked hexes for every
   * card. They are seated at the next assignment, not when a unit walks in
   * (the triage's reading 24).
   */
  | 'garrisonWorks'
  /**
   * **This town's citizens may work the mountains in its borders**
   * (Expansionist batch E3, The Mountain Terraces). Read by `assignableTiles`
   * through `cardCityRuleAt`. When the card leaves, the citizens on a mountain
   * move at the next assignment (the triage's reading 20).
   */
  | 'workMountains'
  /**
   * **This town may work owned hexes one ring beyond the usual work radius**
   * (Expansionist batch E3, The Common Domain, with the scope "ten or more
   * citizens"). Read by `workRadiusOf`, which every question about how far a
   * town reaches asks. When the scope stops admitting the town, its citizens
   * on the outer ring move at the next assignment (the triage's reading 21).
   */
  | 'widerReach'
  | 'widerWaterReach'
  /**
   * **A town the rule's scope admits holds the rule's building, for what the
   * building does** (Expansionist batch E12, The Cura Aquarum: an Aqueduct in
   * every connected town). The row names the building
   * (`CardRuleEffect.building`) and the towns (`CardRuleEffect.scope`).
   *
   * Read in one place, `cardHeldBuildings` (`statecraft/evaluator.ts`), which
   * `townBuildings` and `townHoldsBuilding` ask. Those two are the one reading
   * of "this town holds this building" for the building's effects: its own
   * effects, its water and its other markers (`buildingEffects.ts`), its lines
   * in the town fold, and every card scope and count that asks what a town
   * holds. What was built still reads `City.buildings`: score, maintenance,
   * triumphs, wagers, purchase, the build list, the completion moment and a
   * building's age. So a town may still build a real one, and The Coming of
   * the Water does not fire for a held one (the triage's reading 33).
   *
   * A row naming a wonder or an empire building grants nothing: those are
   * read from the empire's own walk, which may not ask the law it is building.
   */
  | 'holdsBuilding'
  /**
   * **A town the rule's scope admits cannot be besieged** (The Palladium: a
   * town with a wonder). Read by `underSiege` (`combat.ts`), which every rule
   * about a siege asks, so the town also loses nothing to a siege and its
   * routes stay open. An enemy unit beside the town still stops the healing of
   * a town that has no health left (`enemyAtTheGate`), because that is not a
   * siege.
   */
  | 'cannotBeBesieged';

/** A rider on a windfall. See `WindfallOccasion` for what "rider" means. */
export interface CardWindfallRiderEffect {
  /** Only a charter technology, on `tech` (The Pinakes). */
  charterTech?: true;
  /** Only in a town of another empire or an independent town, on an occasion that names a town (The Nestorian Missions). */
  foreignTown?: true;
  /** Only this city project, on `projectHeld` (The Crowned Poets' Symposium). */
  project?: ProjectId;
  oncePerBuildingKind?: true;
  /** Pay this declaration rider to the defending empire as well. */
  eitherSide?: true;
  /** Pay this declaration rider to the defending empire only (The Guarantor Powers). */
  whenDefending?: true;
  /**
   * Only when the town the moment names has at least this many citizens (The
   * Devshirme). A capture counts the citizens before the town changes hands.
   */
  populationAtLeast?: number;
  buildingSupplies?: CityYieldKey;
  kind: 'windfallRider';
  occasion: WindfallOccasion;
  /** Scales the occasion's own payout, in whole percent. */
  percent?: number;
  /** Adds something the occasion did not pay at all. */
  grant?: WindfallGrantSpec;
  /**
   * **Everything on this rider is multiplied by the empire's era** — ×1 in Æra
   * I, ×2 in Æra II, ×3 in Æra III (`highestAge`).
   *
   * One flag serves two readings because it is one idea, a payout quoted in the
   * money of the era it is paid in: a rider with no grant multiplies the
   * *occasion's own* figure (a discovery's twenty hammers become sixty), and a
   * rider with a grant multiplies its own **grant**. (Keeper of the Calendar and
   * Rites of Blood were the first two rows, one of each reading. Batch B1 gave
   * both gods new effects. The Orders that carry the flag today all carry a
   * grant; the reading of a rider with no grant is kept, since the field still
   * has rows.)
   *
   * It is a *multiplier*, not a percentage, and it is applied **after** the
   * summed `percent` riders (`windfallPayout`), which keeps Entry XVII's "sum
   * within a stage, apply once" true at this scale: two riders that each say
   * ×era do not compound into ×era², they agree.
   *
   * Still an Entry XVIII.5 printed number: the era changes what is *printed*,
   * before anything is banked, so the preview, the basket and the announcement
   * are one figure.
   */
  perAge?: boolean;
  /**
   * **Everything on this rider is multiplied by the number of Orders this
   * empire has *slotted*** — the non-null entries of `PlayerStatecraft.slots`.
   * `perAge`'s sibling, in every respect that matters:
   *
   *   · it multiplies the *occasion's own* figure and the rider's own **grant**,
   *     exactly as the era does, because a payout "per slotted Order" is one
   *     idea however the occasion happens to be quoted;
   *   · it composes with `perAge` as a **product** — a rider carrying both is
   *     ×era × slots — rather than as a second competitor to the summed
   *     percentages, which is Entry XVII's "sum within a stage, apply once" read
   *     at this scale for the second time;
   *   · it is folded in `windfallPayout`, **before anything is banked**, so the
   *     preview, the basket and the announcement remain one figure (Entry
   *     XVIII.5).
   *
   * Zero slotted Orders therefore pays **nothing**, and pays it silently: a
   * grant of zero is dropped from the payout the way every other zero line in
   * this file is dropped, rather than printed as a nought nobody can act on.
   * The card's own text is where a player reads the condition ("per slotted
   * Order"), which is War Chief's whole bargain — a warlord who fills his
   * council rides harder on every kill.
   */
  perSlottedOrder?: boolean;
  /**
   * The rider fires **only against the wild** — Border Ballads' "+4 culture for
   * every barbarian killed".
   *
   * A filter on the *occasion* rather than a fourth occasion, because "a kill"
   * and "a kill of a barbarian" are one moment asked two ways, exactly as
   * `CombatCondition`'s `vsBarbarians` narrows a strength line rather than
   * earning a second `combatLine` shape. Read where the occasion is fired: the
   * caller says whether the piece that fell was the wild's, and a rider that
   * asks for it is dropped when it was not. Meaningless on an occasion that has
   * no other side (a chop, a growth), which is a fact about the row rather than
   * a rule here.
   */
  vsBarbarians?: boolean;
  /** Restrict a kill reward to a real empire with fewer researched technologies. */
  vsFewerTechs?: boolean;
  /**
   * The rider fires only when **this empire's own piece** was the one that did
   * it — Mithridates' Pontic peltast, which mends on a kill where the rest of
   * the army does not.
   *
   * `vsBarbarians`' mirror: that one narrows the occasion by who was on the
   * *other* side and this narrows it by who was on *this* one, and both are
   * filters on one moment rather than a second occasion. The same `UnitFilter`
   * every "which units" question in this file asks, read by the same
   * `unitMatches` predicate — so a rider written for one row keeps meaning what
   * it said, and a rider written for a silhouette reaches whatever the roster
   * draws that way.
   *
   * Read against `WindfallOccasionFacts.actor`, which the caller passes for
   * `vsBarbarians`' reason exactly: by the time the riders are composed the
   * fight is over and the board no longer says whose blow it was. An occasion
   * that carries no actor at all — a growth, a town founded — never satisfies
   * it, which is what keeps a row written onto the wrong occasion silent rather
   * than universal.
   */
  class?: UnitFilter;
  /**
   * The rider fires only when the town taken **held a wonder** — The Empire's
   * "capturing a city with a wonder heals all your units".
   *
   * `vsBarbarians`' sibling and a filter on the *occasion* for its reason
   * exactly: a capture and a capture-of-a-wonder-city are one moment asked two
   * ways. Read where the occasion is fired (`applyCombat`'s capture path), which
   * is the only place that still knows what stood in the town — by the time the
   * riders are composed the city is the captor's and its buildings are simply
   * his. Meaningless on any other occasion, which is a fact about the row.
   */
  capturedWonder?: boolean;
  /**
   * The rider fires only when the town **grew to exactly this population** —
   * First Fruits' "the first citizen born in each city pays +10 faith once".
   *
   * `vsBarbarians`' and `capturedWonder`'s third sibling, and a filter on the
   * *occasion* for their reason exactly: a growth and a growth-to-two are one
   * moment asked two ways, and the caller (`payGrowthRider`) is the only thing
   * that knows which citizen this was. Read off
   * `WindfallOccasionFacts.population`, so a rider that asks for a figure the
   * occasion cannot supply is simply not on that payout — meaningless on any
   * occasion but a growth, which is a fact about the row rather than a rule
   * here.
   *
   * **"Once" is the board's word, not a ledger's.** Nothing is written down
   * about a town that has already paid: the card fires whenever a town reaches
   * the stated size, which for the only figure the design uses (two — the
   * first citizen a town ever gains) is once in the life of every town that
   * never starves. A town starved back to one and grown again pays a second
   * time, and that is the honest reading of a rule made of comparisons rather
   * than of a stamp on the city (the same discipline `TimedEffect` keeps one
   * system over).
   *
   * **The size record carries the same fact** (Expansionist batch E2, The
   * Freedom of the City). On `sizeRecord` the town has reached that size for
   * the first time, and its record never falls, so there the rider really
   * does pay once in a town's life.
   */
  atPopulation?: number;
  /**
   * The rider fires only when the thing finished was a **wonder** — Amanitore's
   * ten turns of hammers for raising one.
   *
   * `vsBarbarians`', `capturedWonder`'s and `atPopulation`'s fourth sibling, and
   * a filter on the *occasion* for their reason exactly: a building completed
   * and a wonder completed are one moment asked two ways, and the seam that
   * fires it (`payCompletionRiders`) is the one thing holding the row it has
   * just realised. Read off `WindfallOccasionFacts.wonder`, so a rider written
   * onto an occasion that carries no such fact is simply never on that payout —
   * silent rather than universal, which is what keeps a row written onto the
   * wrong occasion honest.
   */
  wonder?: boolean;
  /**
   * The rider fires only when the building finished is **neither a world
   * wonder nor the Magnum Opus** (batch R1, The Apprentices: the user's ruling
   * of 2026-11-11, "wonders should not count"). Read off
   * `WindfallOccasionFacts.building`, so a moment that names no building (a
   * unit finished, or any other occasion) never satisfies it.
   */
  exceptWonders?: true;
  /**
   * The rider fires only when the great person who acted was of this **family**
   * — The Great Poets' quickened years, which follow an artist and nobody else.
   *
   * `vsBarbarians`', `capturedWonder`'s, `atPopulation`'s and `wonder`'s fifth
   * sibling, and a filter on the *occasion* for their reason exactly: a great
   * person acting and an artist acting are one moment asked two ways, and the
   * seam that fires it (`payActRiders`) is the one thing holding the person.
   * Read off `WindfallOccasionFacts.family`, so a rider written onto an occasion
   * that carries no such fact is simply never on that payout — silent rather
   * than universal.
   */
  family?: Family;
  /**
   * The rider fires only when the occasion happened **in one of this empire's
   * towns** (Dominion batch D7, the `disband` occasion): `true` for any of its
   * towns (Veteran Colonies), or a town scope the town must meet (The Legions'
   * Labour: a town building a wonder or the Magnum Opus). A great person's act
   * names its town too (Expansionist batch E5): The Master of Works' act in the
   * town raising the Magnum Opus (`raisingOpus`). Read off
   * `WindfallOccasionFacts.townId`, so an occasion that names no town never
   * pays it. Food or production the rider pays lands in that town, the nearest
   * town to the occasion's hex.
   */
  inTown?: true | CityScope;
  /**
   * The rider fires only when the building finished or bought was of this
   * **shelf** — Master Masons' culture buildings.
   *
   * The sixth sibling of `vsBarbarians`, and a filter on the *occasion* for
   * their reason exactly: a building completed and a culture building completed
   * are one moment asked two ways. Read off `WindfallOccasionFacts.building`,
   * the row the seam is the only thing still holding — a moment later a Monument
   * is one more entry in a town's `buildings` list — so the shelf is asked of
   * that row rather than carried as a second fact. Never satisfied by an
   * occasion that names no building, which is what keeps a row written onto a
   * kill silent rather than universal.
   */
  buildingCategory?: BuildingCategory;
  /**
   * The rider fires only when the building finished was one of the realm's
   * **single great houses** — Learned Commissions'.
   *
   * `buildingCategory`'s sibling one class over, reading the marker the rows
   * already carry (`BuildingDef.oncePerEmpire`) off the same
   * `WindfallOccasionFacts.building` — the reading `CityScope`'s
   * `hasEmpireBuilding` and `CountKind`'s `empireBuildings` already take, said
   * about the row that was just finished instead of about a town's shelf. A
   * wonder is **not** one of these: the two classes are separate by the marker's
   * own reading, and `wonder` is the filter that names the other.
   */
  empireBuilding?: boolean;
  /**
   * The rider fires when the building finished passes **at least one** of
   * these tests (Scientific batch S8, The Dedications: "a science building or
   * an empire building"; the triage's reading 36).
   *
   * The other building filters on this shape must all hold. This one lets a
   * row name two classes and still pay once for a building in both, such as
   * Chart the Stars, which is a science building and an empire building. Two
   * riders, one for each class, would pay that building twice. Read off
   * `WindfallOccasionFacts.building`, so an occasion that names no building
   * never pays it.
   */
  anyOf?: RiderBuildingTest[];
  /**
   * The rider fires only when the occasion was about a **building at all**,
   * whichever one — Civic Receipts' rebate on every roof a town buys (batch C3).
   *
   * `buildingCategory`'s and `empireBuilding`'s sibling with the narrowing taken
   * out: all three read `WindfallOccasionFacts.building`, and this one asks only
   * that the seam carried a row. The filter exists because the purchase occasion
   * fires for a unit as well as for a building and carries no building on the
   * unit's half, so a card that pays "on the purchase of any building" needs to
   * say *building* out loud. Before the C3 rework Civic Receipts got that for
   * free by carrying `empireBuilding: false`, which also excluded the realm's
   * single great houses — a narrowing the rework removed.
   */
  anyBuilding?: true;
  /**
   * The rider fires only when the improvement just laid down is this one — The
   * Flood Festival's burned country. Read off
   * `WindfallOccasionFacts.improvement`, which only the `improvementBuilt`
   * occasion carries, so a rider written onto any other occasion never pays.
   */
  improvement?: ImprovementId;
  /**
   * The rider fires only when this occasion was a **first of its kind** — Master
   * Masons' guild, Civic Receipts' roof, The Patent Rolls' patent.
   *
   * `vsBarbarians`' discipline read against a ledger instead of against a fact:
   * the seam marks the first (`markFirst`, `state.ts` — the one writer) and
   * hands the ledgers this occasion opened down as
   * `WindfallOccasionFacts.firsts`, so the *world* decides what was first and a
   * card only asks. That split is load-bearing — a record written by whoever
   * happened to hold a card would be a record two empires could each own, and
   * "first" is a contention question (see `FirstKind`).
   *
   * An occasion that opened no ledger never satisfies it, which is the silence
   * every filter on this shape keeps.
   */
  first?: FirstKind;
  /**
   * The rider fires **at most once in a turn** — Field Academies' *"your first
   * combat kill each turn"*.
   *
   * An **absolute stamp and never a counter that resets**, which is this
   * codebase's one discipline about time (`TimedEffect`, `SlottedOrder.
   * sealedUntil`, `City.purchasedUnitTurn`): `PlayerStatecraft.riderTurns`
   * holds the turn this card last rode, the rider is dropped while that turn is
   * the current one, and nothing anywhere ticks it down or sweeps it clean. A
   * turn arriving is the whole of the reset.
   *
   * The stamp is written where the payout is **delivered** (`payWindfallGrants`)
   * rather than where it is composed, because composing is not spending: a seam
   * that builds a payout and finds it empty has cost the card nothing, and a
   * limiter that charged for the asking would silently eat the day.
   *
   * It is per **card**, not per piece: "once per unit per turn" is a different
   * sentence, and Blitz — which says it — is still deferred.
   */
  oncePerTurn?: boolean;
  /**
   * **The rider fires at most once in this many turns** (Dominion batch D5):
   * The New Code's "at most once every ten turns". `oncePerTurn`'s stamp,
   * compared over a wider window: the rider is dropped while its card last
   * rode fewer than this many turns ago.
   */
  oncePerTurns?: number;
  /**
   * The rider fires only when the unit just killed is **one this empire cannot
   * build yet** (Dominion batch D5): Copying the Enemy. "Cannot yet build"
   * means the technology that unlocks it is not researched (the triage's
   * reading 36); a unit no technology unlocks never counts. Read off
   * `WindfallOccasionFacts.fallen`, which only the `kill` occasion carries.
   */
  fallenUnbuilt?: true;
  /**
   * The rider fires only when the unit that acted is **one this empire bought**
   * (`Unit.bought`, The Condottieri). Read off `WindfallOccasionFacts.actorBought`. A
   * captured unit loses the mark, so it does not count.
   */
  bought?: true;
  /**
   * The rider fires only when the unit the occasion is about is **one no
   * empire this one has met can build** (Scientific batch S3, Greek Fire; the
   * triage's reading 45): a technology opens the type and no met empire knows
   * it. Read off `WindfallOccasionFacts.actor`, which a unit completion fills
   * with the unit gained, through `unitAheadOfMet` (`rivals.ts`). A type no
   * technology opens never counts, and nothing counts while this empire has
   * met nobody.
   */
  unbuildableByMet?: true;
  /**
   * **Only a rite as it starts** (The Psalter, The Stational Masses), and not the
   * credit a kept rite gives every ten turns. The `rite` moment fires for both,
   * and the credit carries `WindfallOccasionFacts.keptRite`. The tally field of
   * the same name asks the same question.
   */
  excludeKeptRites?: true;
  /**
   * **Only a trading post that a trade route opened** (The Silk Caravans). The
   * `postEstablished` moment fires for every way to gain a post, and
   * `WindfallOccasionFacts.byRoute` marks the ones a route made.
   */
  byRoute?: true;
  /**
   * The rider fires only when the unit lost was **defending** — Songs of the
   * Fallen's losing half. Read off `WindfallOccasionFacts.defending`, which
   * the `death` occasion carries for the piece that was attacked and not for
   * an attacker killed by the counter-blow.
   */
  defending?: boolean;
  /**
   * The rider fires only when the rank just earned is **this one** — Up Through
   * the Ranks, which pays for an Elite and not for a Veteran (Dominion batch
   * D1). Read off `WindfallOccasionFacts.rank`, which only the `rankEarned`
   * occasion carries, so a rider written onto any other occasion never pays.
   */
  rank?: RankId;
  /**
   * The rider fires only when the unit the moment is about **holds a rank**
   * above the base one: Veteran Colonies' retirement (the user's ruling of
   * 2026-12-03, "lets make this ranked units"). Read off
   * `WindfallOccasionFacts.ranks`, which the `disband` occasion carries, so a
   * moment that names no unit never pays it. Disbanding is never refused for
   * it: an unranked unit can still be let go, and the rider pays nothing.
   */
  ranked?: true;
  /**
   * The rider fires only when the building finished is **this one**: The
   * Coming of the Water's Aqueduct (Expansionist batch E3). Read off
   * `WindfallOccasionFacts.building`, the row the completion seam holds, so a
   * rider written onto an occasion that names no building never pays.
   */
  building?: BuildingId;
  /**
   * The rider fires only when **the hex the occasion is about** passes this
   * tile test (Commerce batch T5, Land Speculation: a hex with a resource on
   * it; the triage's reading 24). Read off `WindfallOccasionFacts.hex`, which
   * only the `tilePurchase` occasion carries today, and asked with the
   * empire's ground facts, so a resource test sees only a resource the empire
   * can name. An occasion that names no hex never pays it.
   */
  on?: TileCondition;
  /**
   * **The rider fires only while one of this empire's towns raises the
   * Magnum Opus** (Magisterial batch MG8, The Last Commission; the triage's
   * reading 21). Raising it means the Opus is the front row of the town's
   * queue (`opusCityOf`, the reading a grant's `toOpus` lands by). It is asked
   * of the empire when the moment comes, not of a fact the moment carries.
   *
   * Without it, a `toOpus` production grant with no such town is banked
   * toward the Opus (`Player.opusBank`). This filter is how a rider says that
   * it pays nothing at all in that case.
   */
  whileRaisingOpus?: true;
  whileFundingGreatWork?: true;
  /**
   * **The rider fires only when the Order hand on the moment cost culture**
   * (Magisterial batch MG10, The Second Sitting; the triage's reading 16).
   * Read off `WindfallOccasionFacts.handPrice`, the culture the seat paid for
   * the hand (Magisterial batch MG5), which the `cardDrafted`
   * moment carries. A free hand has no price, so it never pays.
   * A moment that names no hand never pays it either.
   */
  paidHand?: true;
}

/**
 * **One test of a building row**, for a rider's any-of filter
 * (`CardWindfallRiderEffect.anyOf`, Scientific batch S8). Each field means
 * what the rider's field of the same name means, and every field a test
 * carries must hold for the test to pass.
 */
export interface RiderBuildingTest {
  /** The row's shelf (`BuildingDef.category`). */
  buildingCategory?: BuildingCategory;
  /** One of the realm's great houses (`isEmpireBuilding`), or, with `false`, not one. */
  empireBuilding?: boolean;
  /** This row. */
  building?: BuildingId;
  /** A public work (`BuildingDef.publicWork`): The Office of Works. */
  publicWork?: true;
}

/** What a newly founded city is founded *with*. */
interface CardFoundingRiderEffect {
  kind: 'foundingRider';
  population?: number;
  building?: BuildingId;
  /**
   * The new town is **joined to the realm by road** — The Founders' Road's
   * second half, live since the trade pass gave the game roads.
   *
   * On this shape rather than on a `rule` clause because it is the same
   * question the other two fields answer — what does this empire's law found a
   * city *with* — and a founding is where all three are read (`foundCityAt`,
   * through `cardFoundingRider`). The road is laid along the path the caravan
   * would have worn, through `Tile.road` and nothing else: one writer, so a
   * highway a doctrine grants and a highway a trader wears are the same mark on
   * the same field.
   */
  roads?: boolean;
  /**
   * **The new town starts with your trading post, already established** (The Road
   * Home, the user's ruling of 2026-12-26). So the town is connected from the turn
   * it is founded, whether or not a road could be laid. `foundCityAt` writes it
   * through `writeEstablishedPost` (`posts.ts`), which pays the moment a post is
   * established.
   */
  tradingPost?: true;
  /**
   * Only the first N cities. Absent means all of them.
   *
   * Carried by no live row since the user's card pass of 2026-09-03 took The
   * Founders' Road's free Monument away — read by `cardFoundingRider` exactly as
   * it was, so a card that counts an empire's first towns again is a JSON row.
   */
  maxCities?: number;
  /**
   * Extra hexes the new town claims at once, beyond its first ring — The
   * Beating of the Bounds. Each is the hex the town's borders would grow into
   * next (`bestExpansionTile`), claimed in `foundCityAt`.
   */
  claims?: number;
  /**
   * **The row applies only to a town founded beside one of your units of this
   * class** — The Armed Colony's "a town founded beside one of your military
   * units" (Dominion batch D1).
   *
   * "Beside" is the founding hex itself or one of the six around it, the reading
   * recorded in `docs/plans/dominion-build-triage.md`, item 9. The unit that
   * meets the condition is the first one in `state.units` order: that is the
   * unit `rank` below speaks of, and a replay finds the same one. Without this
   * field a row applies to every founding, as every row written before it does.
   *
   * It is a condition on the whole row, so every other field on the row (the
   * extra hexes, a building, citizens) waits for it too. A caller that names no
   * founding hex (`cardFoundingRider` asked without one) reads such a row as not
   * applying.
   */
  escort?: UnitFilter;
  /**
   * **The escort becomes at least this rank** — The Armed Colony's "and that
   * unit becomes a Veteran" (Dominion batch D1).
   *
   * Read only with `escort`, because it speaks of the unit that met that
   * condition; a row carrying it alone names no unit and raises nobody. A unit
   * that already holds the rank, or a higher one, gains nothing (item 9 of the
   * triage). Raised through `raiseToRank` (`ranks.ts`), so a rank earned this
   * way pays the cards that pay when a unit earns a rank.
   */
  rank?: RankId;
  /**
   * **The new town starts with one citizen for every this many citizens of
   * your largest town**, rounded down: The Great Colonies' "a third", which
   * is `3` (Expansionist batch E2).
   *
   * A floor on the starting size, not an addition: the town starts with the
   * larger of its usual size and this share (the triage's reading 14). The
   * extra citizens of `population` (The Seed Grain) are added after it. The
   * largest town is the largest one now, read when the town is founded, not
   * the largest size any town has ever had.
   */
  fromLargest?: number;
  /**
   * **The new town claims every unowned hex within this many hexes of its
   * centre** (Expansionist batch E4, The Staked Claims: two). Ground another
   * town holds is left alone (the triage's reading 15). Claimed in
   * `foundCityAt` after the first ring, in map order.
   */
  claimRadius?: number;
  /**
   * **The new town starts with this unit** (Expansionist batch E5, the shared
   * The Frontier Militia): a unit id, or `'bestMelee'`, the best melee unit the
   * empire can build now. Raised free of upkeep in the new town by
   * `raiseFreeUnit` (`cities.ts`, Dominion batch D5), so it counts as gained,
   * and only when there is room for it (the triage's reading 45).
   */
  unit?: UnitTypeId | 'bestMelee';
  /**
   * **The new town starts with each public work the capital holds at that
   * moment** (The Colonial Charters, the Expansionist build of 2026-12-18).
   * The buildings the capital has raised, read when the town is founded and
   * added through the founding's own buildings. A building that only a card
   * says the capital holds is not copied, and neither is a mill pond.
   */
  capitalPublicWorks?: true;
}

/** A payout scaled by a count. See `CountKind` and `CardPayout`. */
/** A payout converted from a rate or a meter standing. See `RateSource`. */
/**
 * A rule about a draft offer rather than about the world.
 *
 * **Two halves, and a row says exactly one of them.** `rule` is a named rule
 * about how an offer *pays* (`OfferRuleId`); `offer` + `extra` say how much
 * *wider* an offer is dealt — the Oracle's card in every Statecraft draft, the
 * Leaning Tower's card in every draft of every kind, and the great person who
 * shows one more of everything. Both live on one shape because they are one
 * question asked of one hook ("what does this card do to an offer"), and a
 * second `kind` would have been a second thing for `liveEffects` consumers to
 * remember to read.
 *
 * A deepened Order widens an offer by carrying a second rider in its authored
 * increment — one more line of the same kind, folded by `explainOfferSize` like
 * any other — and the cap in `rules.offers.max` is what keeps a deeply drafted
 * card from dealing a spread nobody can see.
 */
export interface CardOfferRiderEffect {
  rerollsOnly?: true;
  kind: 'offerRider';
  /** A named rule of what an answered offer does. */
  rule?: OfferRuleId;
  /** Which draft this widens. `'all'` widens every one of them. */
  offer?: OfferRiderScope;
  /** How many extra cards it deals. Absent means one — the ordinary card. */
  extra?: number;
  /**
   * **The draft is dealt from one family alone** — A Court of Merchants' bench
   * of merchants (batch C3).
   *
   * Only a great-person draft has families, so a row carrying this says
   * `offer: 'greatPerson'` and every other reader ignores it. It narrows the
   * **pool** and nothing else, which is the parameter `drawGreatPersonOffer`
   * has taken since The Turning Heavens: the weights, the walk and the rolls
   * stay the ordinary ones, so a narrowed hand is the same machine with a
   * shorter bag.
   *
   * **It is a nudge and never a lock** (`docs/flags.md` item (pppppp)). When the
   * named family has nobody left uncalled, the draw falls back to the whole
   * roster, so the standing rule that a spent roster *banks rather than blocks*
   * survives a card that would otherwise have been able to empty one family and
   * then deal nothing at all.
   *
   * A row that carries this is **not a widening** and is skipped by
   * `explainOfferSize`: narrowing a draft and dealing one more card are two
   * different sentences that happen to live on one shape, exactly as `rule` and
   * `extra` do.
   */
  family?: Family;
  /**
   * **One helping of `extra` for every `per` of something counted** (Magisterial
   * batch MG6, The Hall of Wonders: one more card in each Order hand for every
   * two wonders held, at most two more; the triage's reading 13).
   *
   * `CardRouteRiderEffect`'s `count`, `per` and `max`, read the same way:
   * `explainOfferSize` asks `countOf` for the count and `helpings` for the
   * divisor and the ceiling, as `cardRouteSlots` does. `max` is in helpings,
   * so a row with `extra: 1` and `max: 2` deals at most two more cards. The
   * line is labelled with the helpings. A row whose count buys no helping adds
   * no line. The cap on a hand (`rules.offers.max`) still holds over the sum.
   * A row with a `family` is a narrowing and is never counted.
   */
  count?: CountKind;
  /** How many of `count` buy one helping of `extra`. Default 1. */
  per?: number;
  /** The most helpings that ever widen a hand. */
  max?: number;
}

/**
 * Trade routes an empire may run at once, on top of what its buildings supply.
 *
 * `CardOfferRiderEffect`'s sibling one system over, and deliberately the same
 * shape: a number of extra somethings, scaled by an Order's level like every
 * other figure in the vocabulary, folded into a list the surface prints line by
 * line (`explainRouteSlots` in `trade.ts` — the **only** reader).
 *
 * **Scope-free for now**, and that is a declaration rather than an oversight.
 * Harbourmasters' ratified text is "coastal cities +1 route", which wants a
 * `CityScope` on a fold that is empire-wide — a route belongs to an empire, not
 * to a town — so the day that card is written the honest move is to decide what
 * a scoped route slot *means* (a slot only a coastal city may send from?) and
 * give this shape the field then. Until then the Great Lighthouse carries the
 * first one empire-wide, with a `note` on its row saying so.
 */
interface CardRouteRiderEffect {
  kind: 'routeRider';
  /** How many extra routes. Absent means one. */
  extra?: number;
  /**
   * **Once for every town that admits it** — Harbourmasters' *"+1 trade route in
   * every coastal city with a Harbour"* (the user's orders pass, `docs/flags.md`
   * (xxx) mark 8).
   *
   * The ordinary `CityScope`, and it turns the rider from a fact about the realm
   * into the sea build's own slots-by-count: the fold walks this empire's towns
   * and lines up one entry per admitting town, exactly as `explainRouteSlots`
   * lines up one entry per market. Absent is the realm-wide reading every row
   * written before it meant — the Great Lighthouse grants one route to the
   * empire, not one to each harbour — and the note on Harbourmasters' own row
   * is what stopped saying so.
   */
  scope?: CityScope;
  /**
   * **A road per helping of something counted** — The Harbour Chain's *"+1 route
   * capacity per two Harbours you own, at most +4"*, and The Admiralty's
   * shipyards.
   *
   * `scope` opens a slot **per admitting town** and this opens one per *helping
   * of a count*, and the two are different sentences rather than two spellings
   * of one: Harbourmasters gives every coastal harbour its own road, and The
   * Harbour Chain gives the realm one road for every second harbour anywhere in
   * it. A row carrying both would be asking two questions, so the scope is read
   * first and this is ignored there — `CardRenownEffect`'s precedence, and for
   * its reason.
   *
   * `extra` is what **one helping** opens, which is what makes "+1 per two
   * harbours" the ordinary row and "+2 per two harbours" a row that says so.
   * Answered by `countOf` with the counts' own divisor and ceiling (`helpings`),
   * so a road counted off the harbours and a coin counted off them round the
   * same way. One line, labelled with the helpings, because `explainRouteSlots`
   * is the ledger a player checks when a road they expected is not there.
   */
  count?: CountKind;
  /** How many of `count` buy one helping of `extra`. Default 1. */
  per?: number;
  /** The most helpings that ever open a road — The Harbour Chain's four. */
  max?: number;
  /** Which building `count: 'buildingsOfKind'` counts. The Harbour Chain's harbour. */
  building?: BuildingId;
  /**
   * **Which trade `count: 'guildsmen'` counts** (Commerce batch T6, The
   * Merchant Guilds: one more route for every two merchants in the trades).
   * `CardPaysEffect.family`'s reading, passed to the same `countOf` by
   * `cardRouteSlots`. Absent counts every trade.
   */
  family?: Family;
}

/**
 * **Chairs at the council**, on top of whatever government this empire keeps —
 * The King's Friends, who kept the men who had nowhere else to go.
 *
 * `CardRouteRiderEffect`'s sibling one system over and deliberately its shape: a
 * number of extra somethings, read by one fold, printed as one line. What it
 * says is a fact about the *realm* rather than about a government — "every
 * government opens one more free chair" — which is why it is not a number on a
 * government's own `slots` spread: a row there would have had to be written six
 * times and re-written every time a seventh government is added.
 *
 * **The extra chair is a wildcard**, and that is a ruling rather than a
 * convenience: `slotLayout` groups a government's chairs by flavour, military
 * first, and the index of a chair is a position a player arranges cards in and a
 * card may be paid for (`slotTypesOf`'s contract). A typed chair inserted into
 * the middle of that layout would renumber every position card in the game; one
 * appended at the end takes anything, which is what a free chair means. A row
 * that wants a *typed* chair is a design decision and earns its own field then.
 *
 * Read in exactly one place — `chairCount` (`statecraft/council.ts`), which every
 * rebuild of `PlayerStatecraft.slots` goes through — and the array's **length**
 * is the standing fact it produces, so a card taken mid-government widens the
 * council the moment it is taken (`refitSlots`) and a card that stopped being
 * held narrows it again on the next refit.
 *
 * A wonder may carry one too (The Forbidden City, bot batch BP7). Its effects are
 * the law of whoever holds its town, so the chair follows the town: the seams that
 * finish the wonder, hand its town over and raze its town refit the councils
 * involved (`refitSlots`' register).
 */
interface CardSlotRiderEffect {
  kind: 'slotRider';
  slot?: ChairType;
  /**
   * One group of chairs for each `per` of these. `alliances` is The Heqin's.
   * `citiesAdmitted` is The Mandarinate's: each town that `admits` lets in.
   */
  count?: 'wonders' | 'alliances' | 'citiesAdmitted';
  /** Which towns a `citiesAdmitted` rider counts. */
  admits?: CityScope;
  per?: number;
  max?: number;
  /**
   * How many extra chairs. Absent means one. A negative figure takes chairs away
   * (batch DT11, Scutage): the last ones go first, and `chairCount` never goes
   * below the government's typed chairs.
   */
  extra?: number;
}

/**
 * A percentage on somebody else's effect. The Grand Bazaar's whole identity.
 *
 * **Two dials, and a row turns one of them.** `percent` is a share of the figure
 * the other table printed; `amount` is a flat step on it, and the pair is
 * `CardMeterRuleEffect`'s `value`/`delta` at this scale — for the reason that
 * shape has both: some numbers a card wants to move are shares ("trade routes
 * pay 50% more") and some are *counts* that a share cannot say exactly
 * ("every luxury you hold counts one fewer toward happiness" — Ea-nāṣir, whose
 * point is a whole point and not a third of one). A row may carry both; the flat
 * step is applied first and the share on what is left, so a card that does both
 * is one arithmetic rather than an argument about order.
 *
 * The flat step is only meaningful where the amplified figure is quoted **per
 * item** — the happiness one luxury pays, and nothing else today. An amplifier
 * on a whole-ledger total (`routeYields`, `founderTrickle`) reads `percent` and
 * ignores `amount`, which is a fact about that target rather than a rule here.
 */
interface CardEffectAmplifierEffect {
  /** Which city project a `projectBurst` row raises. Absent, every project. */
  project?: ProjectId;
  /** A route yield bonus can apply only to routes that travel by this mode. */
  mode?: RouteMode;
  kind: 'effectAmplifier';
  target: AmplifierTarget;
  /** A share of the other table's figure. Absent is no share at all. */
  percent?: number;
  /** A flat step on it, applied before the share. See the docblock. */
  amount?: number;
  /**
   * **Whose act** — The Great Poets, whose hundred percent is the artists' and
   * nobody else's.
   *
   * A narrowing on the `greatPersonAct` target and meaningless on every other,
   * for `CardWindfallRiderEffect.vsBarbarians`' reason exactly: an act and an
   * artist's act are one moment asked two ways, and a second target
   * (`greatArtistAct`, `greatEngineerAct`, …) would have been five targets for
   * one reading. Read where the amplifier is (`greatPersonActAt`, which holds
   * the person), and a reader with no family in hand — every other target's —
   * **drops** a narrowed row rather than applying it, which is the safe reading
   * for a clause whose whole point is that it reaches one of five.
   *
   * Absent reaches every family, which is what Leonardo's row means and what
   * every row written before this field meant.
   */
  family?: Family;
  /**
   * **Which pieces the amplifier is for** (Dominion batch D12, Harry the
   * Border's mounted raiders). `family`'s sibling for a unit: read only on the
   * `pillageRewards` target, against the raider (`WindfallOccasionFacts.actor`).
   * A reader with no piece in hand drops a narrowed row, as it drops a row
   * narrowed to a family. Absent reaches every piece.
   */
  class?: UnitFilter;
  /**
   * **The flat step is paid once for each item a count finds** (Dominion batch
   * D12, The Marshalate: "+1 more strength for each great general you have
   * gained this game"). The count is the card vocabulary's own (`countOf`, as
   * `WindfallGrantSpec.perCount` reads it). Read with `amount` only, by
   * `cardAmplifierFlat`.
   */
  perCount?: GrantCount;
  /**
   * The most the flat step may be worth after the count, in the target's own
   * units (The Marshalate's +5 strength). Absent is no cap.
   */
  max?: number;
  /**
   * **The work that must stand on the deposit** (Scientific batch S5, The
   * School of Mines: the Academy). Read only on the `depositWorkCopies`
   * target, by `cardDepositWorkCopies`. A row on that target with no work
   * names nothing and adds nothing.
   */
  improvement?: ImprovementId;
  /**
   * **The share reaches only a luxury's flat yields** (Commerce batch T5, The
   * Casa da Índia; the triage's reading 23). Read only on the
   * `luxuryDuplicates` target, by `cardYieldsOnlyAmplifier`, where the luxury
   * evaluator (`resourceEffects.ts`) counts the copies behind a yield line:
   * food, production, gold, science, culture and faith. A luxury's happiness,
   * authority, renown and percentages still count once a kind, and a per-copy
   * row (silver's, gold's) is not counted twice. `cardAmplifier` drops a row
   * that carries it.
   */
  yieldsOnly?: true;
  /**
   * **The share also raises the health a pillage gives back** (The War
   * Academies: "healing included"). Read only on the `pillageRewards` target,
   * by `windfallPayout`, where the health every pillage gives and the health a
   * card adds are one figure.
   */
  healing?: true;
}

/** A constant of the meters, replaced (`value`) or shifted (`delta`). */
interface CardMeterRuleEffect {
  kind: 'meterRule';
  rule: MeterRuleId;
  /**
   * Replaces the constant. On `cityCost` (Dominion batch D4) it sets the price
   * of the towns the scope admits outright: The Proconsuls and The Universal
   * Monarchy make a town cost no authority. If two rows set a price for one
   * town, the lower one applies, and no percentage or delta changes it.
   */
  value?: number;
  delta?: number;
  /**
   * **`cityCost` only: scales the town's price** before any delta, in whole
   * percent (Dominion batch D4). +100 is twice the price: The Universal
   * Monarchy's founded towns. Percentages from several rows add up first.
   */
  percent?: number;
  /**
   * **`cityCost` only: this discount may take a town's price to nothing** (batch
   * DT19c, The Highland Clans and The Delian League). The two-sided floor stands on
   * every card that prints "minimum one". These two print no minimum, and under both a
   * coastal town on hills gets the two points their text promises. Such rows apply
   * before the other deltas, so a row that does print a minimum still never takes a
   * town below one by its own discount.
   */
  noMinimum?: true;
  /**
   * **`citizenRelief` only: the citizens above this many** are the ones whose
   * cost is shared out (Bread and Circuses: "citizens above ten"). Absent
   * reaches every citizen the town is charged for.
   */
  above?: number;
  /**
   * **Which towns the rewrite reaches** — `rule: 'cityCost'` only, and required
   * there in spirit if not in the type: a row naming none reprices every town,
   * which is a real sentence and the honest reading of an unnamed argument.
   *
   * The ordinary `CityScope`, read by the ordinary evaluator
   * (`cardCityCostRows`), so "a town holding an empire building" costs what it
   * costs by the same reading that pays it. Meaningless on the other six rules
   * and **ignored** there rather than refused: those are constants of the realm
   * — what a harbour town costs, how many citizens are free, whether borders
   * freeze — and a scope on a realm's constant is a question with no town to ask
   * it of. `cardMeterRule` therefore never looks at this field, which is what
   * keeps the empire-wide fold exactly as fast and exactly as simple as it was.
   * `citizenRelief` (2026-12-18) reads it too, in `cardCitizenRelief`.
   */
  scope?: CityScope;
}

/** A whole clause gated on a fact about the empire. */
interface CardConditionRuleEffect {
  kind: 'conditionRule';
  when: EmpireCondition;
  then: CardEffect[];
}

/**
 * **A rule this empire's law simply declares true.** One shape for every
 * flag-shaped clause (batch H6).
 *
 * Four kinds stood here before — `actionRule`, `behaviorRule`, `cityRule` and
 * `zocRule` — and all four were *the same evaluation written out four times*:
 * walk the live list for one kind, return true if any effect names this rule.
 * Nothing distinguished them but the id union each drew from, and the four
 * unions are disjoint, so a card naming `freeChop` and a card naming
 * `noHealAbroad` were never two questions — they were one question asked in two
 * dialects, with two describer arms, two bot arms and two readers to keep in
 * step. The four names are **retired**; the rows say `"kind": "rule"` and name
 * the same rule they always named.
 *
 * The **id unions stay four**, and that is the half worth keeping: a seam asks
 * `cardActionRule` or `cardBehaviorRule` and cannot accidentally ask whether the
 * wild is passive when what it meant was whether a chop is free. One shape in
 * the data, four typed doors in the code, one evaluation under all of them
 * (`cardRuleHolds`).
 *
 * No namespace on the id, deliberately: the four unions share no member, so a
 * flat union is unambiguous today and a collision tomorrow is a compile error in
 * `RULE_WORDS` rather than a silent overlap. A prefix would have been a
 * migration of every row for a hazard the type system already refuses.
 */
interface CardRuleEffect {
  kind: 'rule';
  rule: CardFlagRuleId;
  /**
   * **Which pieces the rule is true of** — Riders of the Steppe's mounted line,
   * which ignores a picket and burns a farm for nothing while the rest of the
   * army does neither.
   *
   * The ordinary `UnitFilter`, asked through `unitMatches` exactly as every
   * other narrowing on this vocabulary is, and **absent means every piece** —
   * which is what every row written before it meant, so Tyranny's free raid is
   * byte-identical without being touched.
   *
   * It is meaningful only where the seam asking has a piece in hand: the two
   * rules that admit one today are `freePillage` (asked in `pillageAt` of the
   * raider) and `ignored` (resolved once per sweep onto `MoveProfile`). A rule
   * about the *empire* — a free chop, a passive wild, a bank that sells
   * libraries — is asked with no piece at all, and a filter on such a row is
   * simply never consulted rather than silently narrowing it to nothing.
   */
  class?: UnitFilter;
  /**
   * **Which building the rule is true of** — Caravanserai Cities' yard, and the
   * only rule in the union that reads it (`buildsEverywhere`).
   *
   * `class`' sibling on the other half of the table, and required in spirit
   * where it is meaningful: a rule that lifted the one-to-a-realm limit on
   * *every* building is a sentence no card says, so `cardBuildsEverywhere` asks
   * for the id and a row that names none matches nothing rather than matching
   * everything. That is the opposite default from `class`, deliberately — a
   * missing unit filter widens a rule that was already about the whole army,
   * and a missing building id would widen a rule that is about one row.
   *
   * Meaningless on every other member and simply never consulted there.
   *
   * **The second reader** (Expansionist batch E12): `holdsBuilding` names the
   * building a town counts as holding. A row of that rule with no building
   * grants nothing, for the reason above.
   */
  building?: BuildingId;
  /**
   * **Every great house, in place of one named row** (Scientific batch S8, The
   * Second Seat: "one second copy of an empire building"). Read only by
   * `buildsEverywhere`, through `cardLimitLifts`: the rule reaches every
   * building that is one to a realm and is an empire building
   * (`isEmpireBuilding`), except the Magnum Opus (`BuildingDef.endsTheGame`),
   * because a second Opus would race itself (reading 89). Meaningless on every
   * other member.
   */
  empireBuilding?: true;
  /**
   * **Leaves out the rows whose completion grants a bead** (batch DT6, The
   * Külliye; reading 25 of `docs/plans/doctrines-build-triage.md`). Read only by
   * `buildsEverywhere`, through `cardLimitLifts`. `empireBuilding` already leaves
   * out the Magnum Opus; this also leaves out the three works of the Observatory,
   * because a second copy would grant nothing and would race the win. No Order
   * sets it, so The Second Seat does not change.
   */
  skipsBeadRows?: true;
  /**
   * **Which towns the rule is true in** — The Lay Brothers' Temple towns and
   * Consecrated Labor's Shrine towns. Read by `cardActionRuleAt`, which
   * the three faith-purchase rules (`faithBuysUnits`, `faithBuysBuildings`,
   * `faithBuysWonders`) are asked through with the town in hand, and by the
   * city rules' readers (`cardCityRuleAt`, `cardGarrisonSeats` and, since
   * Expansionist batch E12, `cardHeldBuildings`). Absent means every town.
   *
   * Since Scientific batch S8 it is also read by `buildsEverywhere` (The
   * Second Seat: "in a city with a University"): the extra copy may be built
   * only in a town the scope admits, asked by `buildError` with the town in
   * hand.
   *
   * Since batch DT7 it is also read by `buysOnlyInScope` (The Flying Money): a
   * town the scope does not admit may not spend gold on a unit or a building,
   * asked by `cardPurchaseScopeRefuses`.
   */
  scope?: CityScope;
  /**
   * **The rank a piece must hold for the rule to be true of it** — The
   * Varangian Guard's Elite units (Dominion batch D2).
   *
   * `class`' sibling, but a fact about the piece rather than its type, so it is
   * read only where a whole piece is in hand (`cardBehaviorRuleFor`). A row
   * carrying it is skipped by a caller that has only a type or nothing at all,
   * which is `class`' own rule for a narrowing nobody can evaluate. An Elite
   * holds Veteran too.
   */
  rank?: RankId;
  /**
   * **The most extra hexes the rule gives one town** (Dominion batch D13).
   * Read by `garrisonWorks`: a town works one more hex for each soldier
   * in it, up to this many. Absent, every soldier counts.
   *
   * Since Scientific batch S8 it is also read by `buildsEverywhere` (The
   * Second Seat): **the most extra copies of the rows it reaches, in all**,
   * standing or being built. A copy is extra when the empire already holds or
   * is building another of the same row, so `1` is one second copy of one row
   * (the triage's reading 47). Absent, the rule lifts the limit outright, as
   * Caravanserai Cities does. Meaningless on every other member.
   */
  max?: number;
  /**
   * **How far, in hexes, the rule reaches** (Dominion batch D12). Read only by
   * `rallyToGeneral`: the farthest a great general may stand from the town for
   * a unit gained there to appear beside the general. Absent, that rule reaches
   * nothing. Meaningless on every other member.
   */
  range?: number;
  /** **The luxury the rule is about**. Read only by `holdsLuxury` (Jingdezhen's porcelain). */
  resource?: ResourceId;
  /** **Which city project the rule is about**. Read only by `goldBuysProject` (The Choregia's Festival). */
  project?: ProjectId;
  /**
   * **Which work the rule is about** (Scientific batch S5, The Studium
   * Generale's Academy). Read only by `worksCountAs`, through
   * `cardWorksCountAs`. A row of that rule with no work names nothing and
   * changes nothing. Meaningless on every other member.
   */
  improvement?: ImprovementId;
  /**
   * **Which works the rule is about** (Expansionist batch E9, The Two
   * Harvests: farms, mines and lumber mills). Read only by `fieldsTended`,
   * through `cardFieldsTended`. A variant of a named row counts as the row
   * (`improvementCountsAs`), so a terrace is a farm here. Meaningless on
   * every other member.
   */
  improvements?: ImprovementId[];
  /**
   * **The rule's one figure, as a percentage** (Scientific batch S9). These
   * rules read it, each in its own sense:
   *
   *   - `opusEarly` (The Foundation Stone): the share of the technology's
   *     folded cost that must be banked toward it before the Opus may begin;
   *   - `prototypes` (The Prototype Works): the extra production a row of the
   *     current research costs, so 100 is double;
   *   - `workBreach` (The Breaching Batteries): the share of the banked Opus
   *     production one blow removes;
   *   - `rareWeight` (The Jinshi): how much the rare rung of an Order hand's odds
   *     rises, so 100 is double;
   *   - `collectionPays` (Scutage): the part of its yields an Order off its chair
   *     pays, so 50 is half;
   *   - `workCheapensPerson` (The Peregrini): how much cheaper the next great
   *     person is after a work is laid, so 20 is a fifth off;
   *   - `barbarianKillsConvert` (Blood Brothers): the chance that the unit
   *     joins, so 50 is one kill in two. Absent, every one joins.
   *
   * A row of one of these rules with no figure changes nothing. Meaningless
   * on every other member.
   */
  percent?: number;
  /**
   * **The points a `rareWeight` row adds to the odds of each rarity**
   * (Officials by Merit: -15, +5 and +10). They move the seat's own table, which
   * depends on the difficulty. Meaningless on every other member.
   */
  points?: Record<OrderRarity, number>;
  /**
   * **How many turns the rule lasts once it fires** (Scientific batch S9, The
   * Closed Book). Read by `closedBook`, when the record is written, and by
   * `patronTownsSendUnits` as the turns between two units.
   * Meaningless on every other member.
   */
  turns?: number;
  /**
   * **How far below zero, in gold, the treasury may go** (Commerce batch T6,
   * Letters of Credit). Read only by `buysOnCredit`, through `cardSpendFloor`.
   * A row of that rule with no credit, or a credit of zero or less, changes
   * nothing. Meaningless on every other member.
   */
  credit?: number;
  /**
   * **Which category of building the rule opens** (Devotion batch DV3, The
   * Gifts of the Faithful: "religious buildings may be bought with faith").
   * Read only by `faithBuysBuildings`, through `cardActionRuleAt` with the
   * building in hand. A row with a category opens only the buildings of that
   * category (`BuildingDef.category`), and a caller that names no building
   * gets no answer from it. Absent, the rule opens every ordinary building,
   * which is what every row written before it meant. Wonders keep their own
   * rules, because `faithBankOpen` asks about a wonder first.
   *
   * On `buysOnCredit` (The Trapezitai) it is the category the credit is
   * counted by: the `credit` is given once for each such building. Meaningless
   * on every other member.
   */
  buildingCategory?: BuildingCategory;
  /**
   * **Which act of the clergy the rule prices** (Devotion batch DV7, The
   * Anchorites: `plantHolySite`, a further holy site). Read only by
   * `chargePrice`, through `cardChargePrice`, beside `value`. Meaningless on
   * every other member.
   */
  verb?: ChargeVerbName;
  /**
   * **The price the rule sets, in charges** (Devotion batch DV7, The
   * Anchorites). Read only by `chargePrice`, for the act `verb` names. It
   * replaces the price in `rules.religion.prophetCosts` for this empire. A
   * row with no value changes nothing.
   *
   * Batch DT14 adds a second reader: on `upgradeStrength` (The Nassau Reforms) it
   * is the strength each upgrade adds. On `goldBuysResearch` (The Longitude
   * Prize) it is the gold for each science still needed. Meaningless on every
   * other member.
   */
  value?: number;
}

/**
 * Every rule a `rule` effect may name — the four disjoint sub-unions, joined.
 *
 * `FLAG_RULE_WORDS` in `statecraft/describers.ts` is an exhaustive `Record` over
 * this, so a member added to any of the four and left unworded fails the build.
 * (The table used to be called `RULE_WORDS` and to live in `statecraft.ts`; the
 * name is taken now by `resourceEffects.ts`' table over `ResourceRule`, which is
 * a different union.)
 */
export type CardFlagRuleId = ActionRuleId | BehaviorRuleId | CityRuleId | ZocRuleId;

/** A stat on the empire's *cities* — what they are worth to storm, and how far
 * they see. */
export interface CardCityStatEffect {
  kind: 'cityStat';
  stat: 'defense' | 'sight' | 'hp';
  amount: number;
  scope?: CityScope;
  /**
   * **What buys one helping of `amount`**, taken in the town the line lands in —
   * Siegecraft's *"cities gain +1 combat strength per 4 citizens"* (the user's
   * tree pass of 2026-09-10, `docs/flags.md` (uuu) mark 15). Absent pays the
   * flat once, which is what every row written before this meant.
   *
   * `CardPaysEffect`'s `count`/`per`/`max` trio, said again here rather than
   * borrowed by making a walls line a `pays` row: a city's defence is not one of
   * the six voices, it is not staged by Entry XVII, and it lands in a combat
   * forecast rather than in a ledger. What is shared is the **count** itself —
   * the same `countOf` the yields ask, with the same `within: 'city'` reading —
   * so a card counting citizens for hammers and a card counting them for walls
   * cannot disagree about how many there are. A row may ask the count across
   * the whole empire instead (`within`, below).
   *
   * Read in `cardCityStat`, which already holds the town, and folded into the
   * defender's strength as one more labelled line (rule 5 in a fight): the
   * forecast says "Siegecraft · 3 helpings", never a bare number.
   */
  count?: CountKind;
  /** How many of the thing counted buy one helping. Default 1. */
  per?: number;
  /** The most helpings that ever pay. */
  max?: number;
  /**
   * **Which category of building a counted line counts** (Devotion batch DV3,
   * The Sacred Precincts: "+3 defence for every religious building"). Handed
   * to the count as `CardPaysEffect.category`, so `buildingsOfCategory` counts
   * the town's buildings of that category, as The Painted Chapels counts them
   * (the triage's reading 17). Meaningless without a count that reads it.
   */
  category?: BuildingCategory;
  /**
   * **Count across the whole empire, not only the town** (Magisterial batch
   * MG3, The Bulwark of Marvels: "+4 defence for each wonder you hold").
   *
   * A counted line is asked with `within: 'city'` by default, so a count that
   * can be narrowed to one town (wonders, buildings, citizens) counts only
   * what stands in the town the line lands in. With `'empire'` the count is
   * asked without that narrowing, so it counts every wonder the empire holds.
   * Absent keeps the town reading, which every row written before this one
   * uses. Meaningless without a count.
   */
  within?: 'empire';
}

/** A rule of Statecraft itself. See `MetaRuleId`. */
interface CardMetaRuleEffect {
  kind: 'metaRule';
  rule: MetaRuleId;
  value: number;
  /** Which towns the rule holds in. Read by `ritesCountTwice` only. Absent means every town. */
  scope?: CityScope;
}

/**
 * **A drill**: at the end of a turn, some of this empire's units gain
 * experience (Dominion batch D1). The Drill Grounds (units standing in your
 * towns, every four turns), The Regimental Schools (garrisoned units, every
 * turn) and The Tactica (units beside a great general, every turn).
 *
 * Read by the `drill` phase (`drillUnits` in `statecraft/evaluator.ts`), which
 * runs after the periodic muster. Each unit's experience from every drill that
 * reaches it that turn is added together and written once, through
 * `grantExperience` (`ranks.ts`), so only an empire's fighting units are
 * drilled and a rank reached this way pays the cards that pay when a unit
 * earns a rank.
 *
 * `periodicMuster`'s sibling in how it keeps time: a drill with `every` fires
 * on the turns where `turn % every === 0`, the world's own calendar, so two
 * empires holding The Drill Grounds drill on the same turns.
 */
/**
 * **A town's food surplus becomes production** (Dominion batch D7, The Laws of
 * Lord Shang; Expansionist's The Breadbasket can reuse it as it is).
 *
 * While the row applies to a town and to what it is building, the town's
 * growth surplus, as the growth channel computes it (`channelSurplus`,
 * `cities.ts`), is added one for one to its production as a
 * labelled line after both stages and the unrest gate, and the food basket
 * gains nothing (the triage's reading 18). A deficit is never moved: a
 * starving town starves as before. A town in unrest moves nothing, because its
 * production is stopped. Step 14 of `docs/yields.md`, `explainSurplusMoved`.
 */
export interface CardSurplusToProductionEffect {
  kind: 'surplusToProduction';
  /**
   * Only while the town builds a row of this **category**: the front of its
   * queue, or the row a quote asks about. Absent: whatever the town builds.
   */
  category?: ProductionCategory;
  /** Narrows a unit category by the ordinary filter: The Laws of Lord Shang's military units. */
  class?: UnitFilter;
  /** Only in the towns this scope admits. Absent: every town. */
  scope?: CityScope;
}

/**
 * **A town's production becomes culture** (Devotion batch DV4: the Rite of the
 * Sabbath, which The Sabbath Laws' charter opens; the triage's reading 20).
 *
 * While the row reaches a town, the town's production for the turn becomes
 * culture, one for one, as one labelled line. The figure is the production as
 * the fold computes it after the gates and after the food surplus moved, so
 * the production basket gains none of it. A purchase or a production windfall
 * still goes into the basket, because neither is the town's production for the
 * turn. A town whose production a gate stops has nothing to move. Step 14 of
 * `docs/yields.md`, its second line, `explainProductionMoved`.
 *
 * A rite carries it, so the reader asks the town's own effects
 * (`liveCityEffects`), not only the empire's law.
 */
interface CardProductionToCultureEffect {
  kind: 'productionToCulture';
  /** Only in the towns this scope admits. Absent: every town the row reaches. */
  scope?: CityScope;
}

/**
 * **The yields of the hexes this empire's units stand on in enemy territory**
 * (Dominion batch D7, War Feeds Itself). At the end of each turn, each unit the
 * filter admits that stands on a hex owned by an empire this one is at war
 * with yields its owner that hex's yields, read as this empire sees the hex.
 * Gold, science, culture and faith go to the banks; food and production go to
 * this empire's town nearest the unit. The hex's owner loses nothing (the
 * triage's reading 23). Run by `harvestEnemyHexes` in the `drill` phase.
 */
interface CardHarvestEffect {
  kind: 'harvest';
  /** Which units harvest. Absent: every unit. */
  class?: UnitFilter;
}

interface CardDrillEffect {
  kind: 'drill';
  /** Experience each unit reached gains when the drill fires. */
  experience: number;
  /**
   * Which units are drilled:
   *
   *   · `'garrison'` — the fighting units standing in one of your towns, the
   *     same units the `garrison` count and the `garrisoned` scope read
   *     (`garrisonOf`). "Units standing in your towns" and "each garrisoned
   *     unit" are this one set.
   *   · `'general'` — your fighting units on the hex of one of your great
   *     generals or on one of the six hexes around it. A unit beside two
   *     generals is drilled once.
   */
  where: 'garrison' | 'general';
  /** Turns between drills. A turn drills when `turn % every === 0`. Absent: every turn. */
  every?: number;
}

/**
 * What a levy can buy. A levy is the `levyCitizen` command: a town gives up one
 * citizen and gets something for it. Which of these a town may choose depends
 * on the cards its owner holds.
 *
 *   · `production` — hammers in the town itself, one for each point of food it
 *     took to grow the citizen (Levy of the Land);
 *   · `muster` — the best melee unit the empire can build, counted as trained:
 *     it goes on the payroll and the cards that pay for training pay for it (The
 *     Muster of the Fields);
 *   · `opus` — the same hammers as `production`, sent to the empire's town that
 *     has the Magnum Opus at the front of its queue (The Corvée);
 *   · `conscript` — the best melee unit, not counted as trained (The General
 *     Levy);
 *   · `worker` and `settler`: the empire's own worker or settler, not counted
 *     as trained (The Work Gangs, The Colonists; Expansionist batch E1). The
 *     row is the first the empire can build of that model class, so a leader's
 *     own worker would be the one raised;
 *   · `wonder`: the same hammers as `production`, sent to the nearest other
 *     town of the empire with a world wonder at the front of its queue (The
 *     Builders' Levy). The Magnum Opus is not a world wonder: The Corvée sends
 *     hammers there;
 *   · `rite`: a rite the empire knows, performed in every town it holds, for the
 *     citizen alone: no faith and no prophet (Human Sacrifice). The command names
 *     the rite (`LevyCitizenCommand.rite`).
 *
 * There was a `science` use (beakers equal to that food, The Terraces of
 * Moray). Batch R1 made the card a rider on the production of every levy (the
 * `levy` windfall occasion), so the use lost its only row and went.
 */
export type LevyUse =
  | 'scholar'
  | 'buyingPower'
  | 'production'
  | 'muster'
  | 'opus'
  | 'conscript'
  | 'worker'
  | 'settler'
  | 'wonder'
  | 'faith'
  | 'rite';

/** Every levy use, in the order the city panel lists them. */
export const LEVY_USES: readonly LevyUse[] = [
  'scholar',
  'buyingPower',
  'production',
  'muster',
  'opus',
  'conscript',
  'worker',
  'settler',
  'wonder',
  'faith',
  'rite',
];

/**
 * **A card that lets a town spend a citizen** (batch L), or reacts when one
 * does.
 *
 * Read in `statecraft/evaluator.ts` (`cardLevyGrants`, `cardLevyAftermaths`)
 * and acted on by the levy verb in `levies.ts`. A row says one or both halves:
 *
 *   · `use` — something a levy may buy while the card is held. Two cards that
 *     grant the same use give one menu line; the first card in the law's order
 *     names it.
 *   · `after` — effects hung on the town that just levied, for `turns` turns, at
 *     most once every `every` turns per town (Seasonal Levies). Stored on
 *     `City.timed` like a rite's, so the ordinary readers fold them.
 *   · `returnsAfter` and `noWaitEvery`: the citizen coming home later (The
 *     Mit'a), and the turns on which a town may levy with no wait (The Slack
 *     Season). Expansionist batch E1.
 *   · `every`: a shorter waiting period for every levy in every town (Human
 *     Sacrifice, batch DT19).
 *
 * Every levy shares one waiting period per town, `rules.cities.levy.everyTurns`,
 * or the smallest `every` in the law when that is shorter. `everyAtWar` shortens
 * it for this use while the empire is at war with another empire (The General
 * Levy: every turn). `minPopulation` raises the town size a levy under this use
 * needs (The Corvée: ten).
 *
 * **Two cards may grant the same use** (The Muster of the Fields and The
 * Devshirme both grant `muster`). The town's menu still shows one line for the
 * use, and `levyGrantFor` (`levies.ts`) decides which card's row governs it in
 * that town: among the rows whose `scope` admits the town and whose floor the
 * town meets, the one with the highest `rank`, then the first in the law's
 * order. If the town meets no row's floor, the row with the lowest floor speaks,
 * so the refusal names the smallest town that would do.
 */
export interface CardLevyEffect {
  freeUpkeep?: true;
  percentOfCost?: number;
  kind: 'levy';
  use?: LevyUse;
  faithPerCitizen?: number;
  sciencePerCitizen?: number;
  renownPerCitizen?: number;
  renownFamily?: Family;
  /** Smallest town that may levy for this use. Never below the rule's minimum. */
  minPopulation?: number;
  /** Turns between levies for this use while the empire is at war. */
  everyAtWar?: number;
  /**
   * **Turns between levies, for every use in every town** (Human Sacrifice,
   * batch DT19). The law's smallest `every` applies, and only where it is
   * shorter than the rule's wait. A row's `everyAtWar` still wins where that is
   * shorter (`waitFor`, `levies.ts`). A row needs no `use` to say this, because
   * the wait is a fact about the empire and not about one thing a levy buys.
   */
  every?: number;
  /**
   * **Which towns this row lets levy** — The Devshirme's captured towns
   * (Dominion batch D1). Asked of the levying town through `cityScopeAdmits`,
   * the predicate every scoped clause uses. Absent lets every town levy, as
   * every row written before it does.
   */
  scope?: CityScope;
  /**
   * **The rank a unit raised under this row starts at** — The Devshirme's "as a
   * Veteran" (Dominion batch D1). Read only by the uses that raise a unit
   * (`muster`, `conscript`, `worker`, `settler`), handed to `realiseItem` as
   * `RealiseOptions.rank`,
   * and combined there with the cards' own starting experience
   * (`CardUnitStampEffect.rank`): the higher of the two ranks applies.
   */
  rank?: RankId;
  /** What a levy leaves on the town that raised it. */
  after?: { on?: 'citizenSpent'; turns: number; every: number; effects: CardEffect[] };
  /**
   * **The citizen comes home** after this many turns, for The Mit'a
   * (Expansionist batch E1). `levyAt` writes the return turn on the town that
   * levied (`CityLevyRecord.returns`, an absolute turn), and the `levyReturns`
   * phase gives the citizen back when that turn comes. The return is written
   * when the levy is spent, so it happens even if the card has left its chair
   * by then. If two rows say it, the shortest wait applies, and one citizen
   * returns per levy.
   */
  returnsAfter?: number;
  /**
   * **A turn with no wait**, for The Slack Season (Expansionist batch E1). On
   * every turn of the world's calendar divisible by this number, a town may
   * levy however long ago it last did. Only the wait is lifted: a use's
   * town-size floor still applies, and a levy taken then starts the ordinary
   * wait again.
   */
  noWaitEvery?: number;
}

/**
 * A building a card makes available. **Declared and deferred**: nothing in the
 * game can buy a building with gold yet, so The Gilded Court's Gilded Hall has
 * no mechanism to unlock into. The shape is here so the row can name it and the
 * deferral is legible; `statecraft.ts` reads it into a *description* and never
 * into a rule.
 */
interface CardUnlocksBuildingEffect {
  kind: 'unlocksBuilding';
  building: BuildingId;
  /**
   * **Which towns the row opens in** (Scientific batch S8, The Forward Plans:
   * a University "in any city whose Library has stood at least 30 turns").
   * Absent opens the row in every town, which is what every row written
   * before it meant.
   *
   * Read by `cardUnlocksBuilding`. With a town in hand (`buildError`, through
   * `isUnlocked`) the scope is asked of that town; with none (the build list,
   * the Compendium) it is asked of each of the empire's towns, so the row
   * shows while any town qualifies and a town that does not is refused with a
   * sentence that says why.
   */
  scope?: CityScope;
}

/**
 * **This empire's works count as older than they are, for its cards** (batch
 * DT12, The Georgics; the triage's reading 42). `factor` multiplies the real
 * age of every work the empire's cards read: improvements, tended works and
 * great people's works, in hex lines, counts of hexes and town scopes.
 *
 * Read by `cardWorkAgeFactor` into the ground facts (`GroundFacts.
 * workAgeFactor`), and used in the one place a work's age is compared, the
 * tile test `standingSince`. A building's age does not change, and neither
 * does the age stamp on the hex (`Tile.improvedOn`): the stamp is a fact
 * about the hex, and the factor is the empire's law. A work with no stamp is
 * still not shown to be old. Two rows with a factor read the larger, so a row
 * read twice cannot square it.
 *
 * Commission: Break the Sod's reward once added a number of turns to a work's
 * age (`turns`, Expansionist batch E9). Batch DS3 gave that card a farm yield
 * instead, and the field was removed with it.
 */
interface CardWorkAgeEffect {
  kind: 'workAge';
  factor?: number;
}

/**
 * A **roster row** a card makes available — Holy Order's Knights Templar (batch
 * B2), and the shape `docs/religion-v2.md` deferred that belief on.
 *
 * `CardUnlocksBuildingEffect`'s twin one table over, and it is a *rule* from the
 * day it was declared rather than a description: `cardUnlocksUnit` is read by
 * `isUnlocked` (`tech.ts`) for a row that declares `UnitDef.unlockedByCard`, so
 * availability stays one question with one answer instead of a card gate beside
 * a tech gate. A row no card names and no node names is shut, which is the
 * clause the Gilded Hall already relies on.
 *
 * It is what an enhancer belief needed and could not say: the founder's law
 * hands over a line of soldiers, and nothing else in the game may raise one.
 */
interface CardUnlocksUnitEffect {
  kind: 'unlocksUnit';
  unit: UnitTypeId;
}

/**
 * Room for another god — Stonehenge's, and the Great Mosque of Djenné's.
 *
 * A *slot grant*, and the first shape in the vocabulary whose subject is a
 * structural limit rather than a number in a ledger. It is read exactly where
 * the technologies' slots are read (`pantheonSlots`, `religion.ts`), as one more
 * line of the same fold, so "how many beliefs may I hold" has one answer and a
 * wonder cannot open a slot the consecration screen does not offer.
 *
 * Its Statecraft twin is `slotRider` (`CardSlotRiderEffect`). Since bot batch
 * BP7 the Forbidden City carries one: its holder has one more Wildcard chair,
 * appended at the end of the layout like every chair a card opens, so no
 * adoption has to decide which kind of chair it is.
 */
interface CardPantheonSlotsEffect {
  kind: 'pantheonSlots';
  amount: number;
  /** A named pool adds slots to that belief pool instead of the pantheon. */
  pool?: ReligionBeliefPool;
}

/**
 * A percentage on what a **unit costs to buy** — the Great Ziggurat's cheaper
 * augurs.
 *
 * One labelled line in `explainPurchaseCost`'s bank (`purchase.ts`), which is
 * the whole of why it is a shape rather than a `CardRule`: a purchase price is
 * already an ordered list whose fold is the number on the button, so a discount
 * joins it as a line and the screen prints the reason without being told about
 * cards. Riders **sum before one multiplication** and the price is floored once,
 * exactly as Entry XVII sums within a stage.
 *
 * `class` is the ordinary `UnitFilter`, so the row says "religious units" by
 * asking the roster (`consecrates`) rather than by naming the augur.
 *
 * **`on` is what a filter cannot say.** Crassus and Jakob Fugger both discount
 * "units and buildings", and a `UnitFilter` has no vocabulary for a granary — so
 * *which kind of thing* is a field of its own beside the filter that says *which
 * units*. It defaults to `'unit'`, which is what every row written before it
 * meant, so the Ziggurat's augurs are byte-identical without being touched. A
 * building admits no filter at all: `class` is simply not asked when the thing
 * being priced is a building, because "religious granaries" is not a sentence.
 * (A wonder is still never for sale, in any bank, at any discount —
 * `purchaseError` refuses one before the price is ever asked for.)
 */
interface CardPurchaseRiderEffect {
  buildingFilter?: 'earlierAges' | 'newestAge';
  kind: 'purchaseRider';
  class: UnitFilter;
  /** One price adjustment applies even when the building supplies several listed yields. */
  suppliesAny?: CityYieldKey[];
  /**
   * Which kind of purchase this rides on. Absent means `'unit'`.
   *
   * **`'route'` is the fourth, and `'all'` deliberately does not include it**
   * (batch C7, The Factors' Houses). The other three are rows on a shelf: a unit
   * or a building with a production cost, a bank and a queue. A trade route is
   * none of those — `explainRoutePrice` prices the caravan the road puts on the
   * board and returns, and no bank names it — so the three cards in play that
   * say `'all'` were written about the roster and repricing their owners' routes
   * would be changing live cards by a side effect. A row that means a route says
   * so. `everyPurchase` also includes hexes, caravans and great-person offers.
   *
   * `class` is not asked of a route, exactly as it is not asked of a building:
   * the row writes `{}` and the filter is skipped.
   */
  on?: 'unit' | 'building' | 'route' | 'all' | 'everyPurchase';
  /** Signed whole percent off the price. `-25` is the Ziggurat's quarter. */
  percent: number;
  /**
   * **Which towns buy at this price** — Mercenary Companies' barracks towns, The
   * Great Patrons' towns that hold a marvel.
   *
   * A price was an **empire** fact until now and nothing else on this shape is
   * about a place, which is exactly what four rows in three decks could not say:
   * "cheaper here" is a reason to build the barracks, and "cheaper everywhere"
   * is a discount with no decision in it. The ordinary `CityScope`, read where
   * the price is folded (`applyRiders`, `purchase.ts`) — which always had the
   * town in hand, since a purchase is made in one — so the counter's line and a
   * yield line mean the same thing by "a town with a Temple".
   *
   * Absent reaches every town, which is what every row written before it meant,
   * so the Great Ziggurat's augurs are byte-identical without being touched. A
   * **bank-less** reading has no town at all (nothing in this game prices a
   * purchase without one), so no caller has to decide what a scoped rider means
   * with nowhere to spend.
   */
  scope?: CityScope;
  /**
   * Narrows a **building** rider to one shelf — The Tithe's religious houses,
   * The Great Patrons' culture houses.
   *
   * `class` says which units and could never say a granary — the very gap `on`
   * was added for — so the building half of this shape had exactly one setting:
   * all of them. This is `CardProductionBonusEffect.buildingCategory`'s field
   * one ledger over and named after it, reading the same one word every row
   * declares (`BuildingDef.category`), so a second culture house is a JSON row
   * rather than an edit here.
   *
   * Asked only of a building being priced: a row carrying it is silent on every
   * unit, whatever `class` says, because "religious spearmen" is not the
   * sentence and a rider that narrowed one half would be narrowing the other by
   * accident. Absent reaches every building, the reading `on: 'building'` has
   * always had.
   */
  buildingCategory?: BuildingCategory;
  /**
   * **Which side of the great-house line the building is on** — Private
   * Patronage's discount on the ordinary shelves and nothing else (batch C4).
   *
   * `buildingCategory`'s sibling, reading the marker the rows already carry
   * (`BuildingDef.oncePerEmpire`) exactly as `CardProductionBonusEffect` and
   * `CardWindfallRiderEffect` read it: `true` narrows to the realm's single
   * great houses, `false` to everything that is not one. It is a boolean rather
   * than a `true` because the card that needed it needed the negative half —
   * "ordinary buildings" is a class this vocabulary can otherwise only name by a
   * `not` it does not have.
   *
   * A **wonder** is not on either side of it and never reaches this field: one
   * is refused in `purchaseError` before a price is asked for at all, so
   * "wonders are unaffected" is true of every purchase rider by construction
   * (and stays true under The Gilded Scaffold, which lifts that refusal in the
   * `if` rather than routing a wonder through a second counter).
   *
   * Asked only of a building being priced, exactly as `buildingCategory` is: a
   * row carrying it is silent on every unit, whatever `class` says. Absent
   * reaches every building, which is what every row written before it meant.
   */
  empireBuilding?: boolean;
  /**
   * **Which bank the price is paid from** (Devotion batch DV3, The Offering
   * Chests: "military units bought with faith cost 30% less"; the triage's
   * reading 15). A row with a currency changes only a price asked in that
   * bank, so a soldier bought with gold pays in full. Read where the riders
   * are gathered (`cardPurchaseRiders`, asked by `applyRiders` in
   * `purchase.ts`), and a caller that names no bank drops the row. Absent, the
   * rider reaches both banks, which is what every row written before it meant.
   * It still sums with the other riders before the price changes once.
   */
  currency?: 'gold' | 'faith';
}

/**
 * A rule of the **zone of control** — the Great Wall's, and the only one there
 * is.
 *
 * `'borders'`: every hex this empire owns exerts a zone of control against
 * everybody else, exactly as one of its combat units would. One clause in
 * `zocField` (`pathfind.ts`), after the units and the cities, so the lock's
 * arithmetic and its four readers are untouched — a border is simply another
 * source, and `stepCost` prices a step alongside it the way it prices a step
 * alongside a spearman.
 *
 * Said as `CardRuleEffect` (`"kind": "rule"`) since batch H6, with the other
 * three flag kinds. The union below is the typed door `cardBorderZoc` knocks on.
 */
type ZocRuleId =
  | 'borders'
  /**
   * `'ignored'`: the pieces this card names **walk past a picket for nothing** —
   * Riders of the Steppe's, and the horse's whole argument against the phalanx.
   *
   * `'borders'`' opposite number, and the second rule of the zone of control
   * there is: that one *adds* a source, this one excuses a mover from the toll.
   * Resolved once per sweep onto `MoveProfile.ignoresZoc` (`moveProfile`,
   * `pathfind.ts`) for the reason every other empire-wide fact on that struct is
   * — a step's price is asked tens of thousands of times inside one search — and
   * read in `stepCost`, so the highlight, the estimate and the march quote the
   * free ride by construction. The unit sheet's own reading
   * (`inZoneOfControl`) asks the same question, or a rider would be told it was
   * pinned by a line it does not pay.
   *
   * Which pieces is `CardRuleEffect.class`; a row naming none excuses the whole
   * army, which is the filter's own reading everywhere else.
   */
  | 'ignored';

/**
 * Renown, paid **every turn** — the fifth Entry XVIII bucket said as a card
 * clause. The Council of Elders' standing: *1 renown per turn in every city*.
 *
 * It is a `renown` shape rather than a town `pays` one because renown is not a
 * yield: it is not worked by a citizen, it is not staged by Entry XVII's
 * percentages, and it does not sit in a city at all — it accumulates on the
 * *player*, toward a great person. So it joins `explainRenown`'s list
 * (`renown.ts`) rather than any city's, and the trickle the `renown` phase banks
 * is still the fold of exactly that list.
 *
 * `per` is the only scaling this shape has and `'city'` is its only reading:
 * "in every city" is a multiplier on a fact about the *empire*, not a line per
 * town, so one line prints with the arithmetic shown ("… · 1 per city × 3")
 * rather than three lines a player has to add up. Absent means flat.
 *
 * `family` is **optional on purpose**. A named family biases the great-person
 * draw through `Player.renownByFamily`; an unfamilied trickle feeds the pool and
 * no family, which leaves the draw exactly as flat as it was — and flat is the
 * documented behaviour when nothing has fed (`chooseGreatPerson`'s weighting).
 * A government's counsel favours nobody in particular, so the Council names
 * none.
 */
export interface CardRenownEffect {
  building?: BuildingId;
  /** Put this renown on each building that supplies the selected yield. */
  onCountedBuilding?: true;
  kind: 'renown';
  amount: number;
  /**
   * What the trickle is multiplied by. Absent means flat.
   *
   *   · `'city'` — the cities this empire holds. The Council of Elders'.
   *   · `'wonder'` — the wonders standing in them. The Magisterium's, and it
   *     follows the stones like every other wonder reading: a captured wonder
   *     pays its captor from the turn the town changes hands.
   *   · `'buildingOfCategory'` — the buildings of one shelf the realm has
   *     raised, one per city per row (Patrons' culture houses). The shelf is
   *     named in `category`, and the sweep is `CountKind`'s
   *     `buildingsOfCategory` asked through `countOf` — so the renown a patron
   *     pays and the coin a Merchant League pays are counting one thing.
   *
   * All three are multipliers on a fact about the *empire* rather than a line
   * per thing, so one line prints with the arithmetic shown ("… · 3 per culture
   * building × 2") rather than a column a player has to add up.
   */
  per?: 'city' | 'wonder' | 'buildingOfCategory';
  /**
   * Which shelf `per: 'buildingOfCategory'` counts. Ignored by the other two.
   *
   * `CardPaysEffect.category`'s field one shape over, and on the effect
   * for that field's reason exactly: a multiplier that needs an argument names
   * it on the row, so `per` stays a list of questions. Absent counts nothing —
   * the honest answer for a row that never said which shelf.
   */
  category?: BuildingCategory;
  /**
   * **What the empire is counted for** — Patronage's *"+1 renown per 4 citizens
   * in your capital"* (the user's orders pass, `docs/flags.md` (xxx) mark 16).
   *
   * `per`'s wider sibling, and it is a second field rather than three more
   * members on that one because the question is different: `per` names a *thing
   * the trickle is multiplied by* out of a list of three, and this asks the
   * simulation's own counting question (`countOf`, the very reading the yields
   * ask) with a divisor of its own. So a card counting citizens for renown and a
   * card counting them for beakers cannot disagree about how many there are —
   * `CardCityStatEffect.count`'s bargain one ledger over.
   *
   * A row carrying both is a row asking two questions; `per` is read first and
   * this is ignored there, because a multiplier and a count are not composable
   * into a sentence anybody would print.
   */
  count?: CountKind;
  /**
   * How many of `count` buy one helping of `amount`. Default 1.
   *
   * Named apart from `per` because `per` is this shape's older word for *what
   * the trickle is multiplied by* and the two would read as one field with two
   * meanings — which is exactly the confusion `CardPaysEffect`'s three
   * double-duty fields are documented into being safe from, and there is no
   * (`where`, `basis`) pair here to make it disjoint.
   */
  countPer?: number;
  /**
   * **Count it town by town, and cap it town by town** — The Cosmopolitan
   * Court's *"+1 renown per outgoing foreign route, at most three per city"*
   * (batch C5).
   *
   * `CardPaysEffect.within`'s field one shape over and the same word, and it
   * changes three things about a `count` trickle at once, which is why it is one
   * field and not three: the count is asked of each town rather than of the
   * realm, `max` becomes the ceiling **per town** rather than over the whole
   * sum, and `scope` — which means nothing on a bare count — starts naming which
   * towns are walked.
   *
   * A card wanting a per-town cap could not be written any other way. An empire
   * count with a ceiling caps the realm's total, and a staircase of three
   * `per: 'city'` rows at three thresholds adds up to the same figure while
   * printing three near-identical sentences at the player, which is the near-fit
   * the deck's house rule refuses. The trickle is still an **empire** fact: it
   * accrues on the player and joins `explainRenown`'s one list, exactly as
   * `scope` says of the `per: 'city'` arm.
   *
   * Meaningless with `per` (that field is read first and wins) and ignored
   * there.
   */
  within?: 'city';
  /**
   * Which hexes a `count: 'tilesInBorders'` trickle counts — The Customs
   * Houses' works (batch C2).
   *
   * `CardPaysEffect.tile`'s field one ledger over, and here for `count`'s own
   * reason: the renown probe hands the count its arguments, and a count that
   * takes one has to be able to carry it. Ignored by every other count.
   */
  tile?: TileCondition;
  /**
   * Which voice a `count: 'buildingsSupplying'` trickle counts the suppliers
   * of: The Royal Tutors' buildings that supply science (batch R2d).
   *
   * `CardPaysEffect.voice`'s field one ledger over, for `tile`'s reason: the
   * renown probe hands the count its arguments. Absent counts nothing, as it
   * does on a `pays` row. Ignored by every other count.
   */
  voice?: CityYieldKey;
  /**
   * The most helpings that ever pay. `count` only — and **per town** where the
   * row also says `within: 'city'`, which is the whole reason that field exists.
   */
  max?: number;
  /** Which family this feeds. Absent feeds the pool and no family. */
  family?: Family;
  /**
   * **Which towns are counted**, on a `per: 'city'` trickle — The Provincial
   * Stages' towns outside the capital that keep several culture houses, The
   * Laureate's towns whose citizens work a master's ground.
   *
   * `CardAuthorityEffect.scope`'s field one ledger over and read the same way:
   * the ordinary `CityScope`, asked by the ordinary evaluator, so "a town
   * holding a marvel" means here exactly what it means on a yield line. Renown
   * is still an **empire** fact and this changes nothing about that — the
   * trickle accrues on the player and joins `explainRenown`'s one list, as it
   * always has. What the scope narrows is the *count*: it is the difference
   * between "one renown in every town" and "one renown for each of the towns
   * that earned it", which is the sentence seven Magisterial rows are written in
   * and none of them could say.
   *
   * Meaningless on `'wonder'` and `'buildingOfCategory'` and ignored there:
   * those count *things*, and a scope is a predicate over a town. A bare
   * `count` ignores it too, for the same reason — unless the row says
   * `within: 'city'`, which turns the count into a walk over towns and so gives
   * the scope something to narrow. Absent counts every town,
   * which is what every row written before it meant, so the Council of Elders is
   * byte-identical without being touched.
   */
  scope?: CityScope;
}

/**
 * A number of the **tide** that a card rewrites. See `rules.religion`.
 *
 * `MeterRuleId`'s pattern one system over, and it is here for that type's
 * reason: the enhancer pool is entirely about how belief travels, and a
 * vocabulary that could not name a range would have needed six one-off clauses
 * in `explainPressure`. Every member is a key of `rules.religion` and every one
 * of them is read in exactly one place — the pressure fold — so a designer who
 * adds a source adds a member here and an arm there and nothing else.
 *
 * `routeBothWays` is the one that is a switch wearing a number's clothes: any
 * delta above zero turns it on, which is how a boolean joins a shape whose whole
 * point is that it is arithmetic.
 */
export type PressureRuleId =
  | 'siteRange'
  | 'siteStrength'
  | 'cityRange'
  | 'cityStrength'
  // What a road carries, as a percentage of a town's strength (the ruling of
  // 2026-11-27: a quarter, and a town's full strength with The Long Road).
  | 'roadStrengthPercent'
  | 'routeStrength'
  | 'templeOwnPercent'
  /** Turns more, or fewer, before a new mission of this empire opens. */
  | 'missionOpenTurns'
  /**
   * A percentage on the turns a new mission takes to open, taken after
   * `missionOpenTurns` and rounded up (The Apostolic Camera's −50).
   */
  | 'missionOpenPercent'
  /**
   * **A percentage on everything this empire's religion presses on a town**
   * (The Apostolic Camera): holy sites, towns, roads, trade routes, missions and
   * wonders. Applied once, to their sum, in `pressureWalk`. Pressure pressed
   * at once (`pressLump`) does not change.
   */
  | 'pressurePercent'
  /** Whole percent more pressure from this empire's missions in foreign towns. */
  | 'foreignMissionPercent'
  /** Faith more from each mission that pays. */
  | 'missionFaith'
  | 'routeBothWays'
  /**
   * A percentage on **rival** pressure entering this empire's own towns, read
   * for the town's owner in `rivalShare` (tide and lump alike, with or
   * without a Temple). The belief Inquisition says −30 and the Order The Holy
   * Inquisition −80. −100 shuts it out (The Peace of God, retired in batch DS1
   * and kept for saves). Not a key of `rules.religion`: its base is nought.
   */
  | 'rivalPressurePercent';

/**
 * The kinds of pressure line a `pressureRule` may name in `sources`: the
 * three that come from far away (a road at any distance, a trade route, a mission). The Consistory names all three. A new member needs an arm in
 * `explainPressure`'s walk (`religion.ts`), which reports each kind's sum.
 */
export const PRESSURE_SOURCE_KINDS = ['road', 'route', 'mission'] as const;
export type PressureSourceKind = (typeof PRESSURE_SOURCE_KINDS)[number];

/** A signed shift on one number of the tide. See `PressureRuleId`. */
interface CardPressureRuleEffect {
  kind: 'pressureRule';
  rule: PressureRuleId;
  delta: number;
  /**
   * Which of this empire's towns the shift applies in. Read only for
   * `rivalPressurePercent`, the one rule asked with a town in hand (The Peace
   * of God's city building the Magnum Opus). Absent means every town.
   */
  scope?: CityScope;
  /**
   * Which kinds of pressure line the shift applies to. Read only for
   * `rivalPressurePercent` (`cardRivalPressureBySource`), so a row can weaken
   * rival pressure along roads, trade routes and missions and leave the rest
   * alone (The Consistory, the age IV build spec of 2026-11-27). Absent means
   * every line, a lump included. A row with `sources` never
   * touches a lump, because a lump comes from none of these.
   */
  sources?: readonly PressureSourceKind[];
}

/**
 * A standing source of religious pressure — Hagia Sophia's.
 *
 * The wonders' half of the tide, and deliberately the *simplest* shape in the
 * union: a number of faith projected `range` hexes from the city the stones
 * stand in, for the religion that city's owner founded. Read only in
 * `explainPressure`, which is the whole of the claim that a wonder that presses
 * is a JSON row.
 *
 * It follows the stones like every other wonder clause: a captured Hagia Sophia
 * presses for its captor's faith the turn the town changes hands.
 */
export interface CardPressureEffect {
  kind: 'pressure';
  voice?: CityYieldKey;
  amount: number;
  range: number;
  /**
   * **What the town is counted for** — the High Temple's *"presses its faith
   * harder for every 4 citizens it holds"* (the user's orders pass,
   * `docs/flags.md` (xxx) mark 17, where the ability came off a card and onto
   * the stones).
   *
   * `CardCityStatEffect.count`'s trio said a third time, and here for that
   * shape's reason exactly: what a wall is worth per citizen and what a shrine
   * presses per citizen are the same *counting* question, and a second
   * implementation of "how many people live here" beside `countOf` is how two
   * rows start disagreeing about one number. Asked with `within: 'city'` of the
   * town the stones stand in — `cardPressureSources` is the one fold that has
   * kept the town, which is why this is expressible here and nowhere else.
   *
   * Absent pays the flat once, which is what every row written before it meant.
   */
  count?: CountKind;
  /** How many of the thing counted buy one helping of `amount`. Default 1. */
  per?: number;
  /** The most helpings that ever press. */
  max?: number;
}

export interface CardUpkeepRebateEffect {
  kind: 'upkeepRebate';
  /** Waives the upkeep of buildings up to this research age, inclusive. */
  buildingAgeAtMost?: TechAge;
  /** Gold off each matching piece's own figure. Ignored when `free` is set. */
  amount?: number;
  /** The matching piece costs nothing at all — The Wintering Grounds'. */
  free?: boolean;
  /** Which pieces. Absent reaches every one this empire pays for. */
  class?: UnitFilter;
  /**
   * Where the piece must be standing. Absent means anywhere.
   *
   *   · `'ownTerritory'` / `'foreignTerritory'` — the border, read the way
   *     `CardUnitStatEffect.where` reads it: a hex nobody owns is abroad.
   *   · `'garrison'` — **standing in one of your own towns**, which is a
   *     narrower thing than standing on your own ground and is exactly what
   *     Taizong's Fubing says (`docs/leaders.md`: "costs no upkeep while
   *     garrisoned"). A named value rather than a `CityScope`, for
   *     `foreignTerritory`'s reason: a scope is a question about a *town's*
   *     ledger and this is a question about a hex a soldier is standing on.
   *     The soldier-farmers of the fubing system fed themselves in the
   *     garrison town and cost the treasury nothing there; in the field they
   *     were an army like any other.
   */
  where?: 'ownTerritory' | 'foreignTerritory' | 'garrison';
  /**
   * **Only a unit this empire bought** (`Unit.bought`, The Swiss Contracts), with
   * gold or with faith. The mark lasts for the unit's life, so a unit bought
   * before the card was seated counts too.
   */
  bought?: true;
  /**
   * **The amount is taken once for each rank the piece holds** — The Soldiers'
   * Purse's "1 less upkeep for each rank they hold" (Dominion batch D2): once
   * for a Veteran, twice for an Elite, and not at all for a piece with no rank
   * (`ranksHeld`, `ranks.ts`). Still never more than the piece costs.
   * Meaningless beside `free`.
   */
  perRank?: true;
  /**
   * **Only pieces holding this rank or a higher one** (batch DT1, Centurions'
   * "each Elite unit ... costs 1 less upkeep"). The surcharge's field of the
   * same name, read the same way, through `holdsRank`.
   */
  rank?: RankId;
}

/**
 * **What your other Orders pay, paid again** — the engine shape of
 * `docs/history/fewer-things.md` §4, ruled: *"your Orders that give food give an
 * additional food"*.
 *
 * The first clause in the vocabulary whose subject is the **deck**. Every other
 * reader of the cards counts them (`slottedOrdersOfSlot`) or counts what they
 * are worth once (`effectAmplifier`'s targets are other systems' figures); this
 * one reads the card fold itself — `explainCardCityYields`, `explainCardEmpireYields` and the
 * lines the cards put on the ground — and adds to every line of one voice.
 *
 * Additive is the default, and that is the user's ruling rather than a taste
 * -----------------------------------------------------------------------
 * *"Amplifiers stack additively, not multiplicatively … (per line instance, so
 * it stacks with '+1 food on each resource hex' hex by hex)"*
 * (`docs/history/orders-pass-3.md` §9). `amount` is therefore paid **once per line
 * instance** — per town for a per-town line, per hex for a hex line, once for an
 * empire line — which is what makes the engine worth more in a wide realm and
 * worth more beside a card that already dresses forty hexes. A share (`percent`)
 * is the late, rare variant and survives on one card ("half again"); a row may
 * carry both, and the flat is added before the share is taken of what the other
 * card printed, which is `CardEffectAmplifierEffect`'s own order one table over.
 *
 * What it reaches, and what it deliberately does not
 * --------------------------------------------------
 *   · **the Orders' lines only** — the ruled sentence says *your Orders*, and a
 *     government's signature, a wonder's clause and a technology's gift are not
 *     things a player arranged in a chair. Read off the line's own `card`;
 *   · **never its own card**, so an amplifier cannot amplify itself and two of
 *     them cannot amplify each other into a spiral. Every amplifier reads the
 *     fold *as it stood before any amplifier spoke*, so their order cannot change
 *     what either pays — `cardYieldConversions`' rule, one list over;
 *   · **the ground only when the row names no `scope`**. A scope is a question
 *     about a *town* and the empire's tile pass has none in hand; a scoped
 *     amplifier is a fact about one town's ledger and stays out of the hexes.
 *     (`scopedCardTileLines`' own lines are likewise left alone: they already
 *     name which town they landed in, and a second scope on one fold would be two
 *     answers to one question.)
 *
 * The building and capital selectors read the original effect of each line.
 * This lets a card pay a separate bonus on one of another card's effects.
 */
interface CardYieldAmplifierEffect {
  kind: 'cardYieldAmplifier';
  /** The voice amplified. `'all'` reaches every one of the six. */
  yield: CityYieldKey | 'all';
  /** Paid once per amplified **line instance**. The default shape. */
  amount?: number;
  /** A share of what the amplified line prints. The late, rare variant. */
  percent?: number;
  /** Which towns the amplified line must land in. Absent means everywhere. */
  scope?: CityScope;
  /**
   * Which lines receive the bonus. The default selects Order yield lines.
   * `followerBeliefs` selects local belief flat yields. `buildingOrders` selects
   * yield lines from Orders that require or count buildings in a town.
   * `capitalCards` selects recurring payments that Orders and Doctrines
   * direct to a capital.
   * `allCards` selects the hex lines of Orders, Doctrines, wonders and great
   * people's legacies, scoped lines included. It needs `on`, and it reaches
   * hexes only. The user asked for it on The Age of Improvement (2026-11-27):
   * "the bonuses your cards give to improved tiles are doubled. Includes great
   * people and wonders and doctrines." It does not raise a hex's own yield or
   * the yield of a great-person work itself, because no card pays those.
   * `townCards` selects the flat yields that Orders and Doctrines pay to a town
   * itself, a commission's lasting reward included: The Municipal Charters (the
   * user's version of 2026-12-27, `docs/flags.md`). It does not raise a hex, a
   * trade route, a percentage, happiness, authority or strength.
   */
  reads?: 'followerBeliefs' | 'buildingOrders' | 'capitalCards' | 'purchaseOrders' | 'allCards' | 'townCards';
  /**
   * **Only on hexes where this holds** (Expansionist batch E3, The Age of
   * Improvement's improved hexes).
   *
   * An amplifier carrying a tile test raises the Orders' **hex lines** only:
   * each helping lands on the hexes where both the dressed line's own test and
   * this one hold. It raises no town line and no empire line, because a town
   * line is not paid on a hex (the triage's reading 24: The Manors and The
   * Plough Teams count improved hexes and are not doubled).
   */
  on?: TileCondition;
}

/**
 * **A share on what a class of buildings pays**, its per-citizen lines included
 * — The Synod's *"your faith buildings +50%"*, The Counting Houses' gold, and
 * the doublers the balance turn asked for.
 *
 * `CardPercentYieldsEffect` is a percentage on a **town's** voice and joins Entry
 * XVII's staged multiplication; this is a percentage on a **building's own
 * lines** and is therefore a *flat* addition to the town, folded beside
 * `explainCityBuildings` and staged afterwards exactly as the building's own
 * figure is. The two are different questions and neither is the other: "+10%
 * science in this city" reaches the tiles, the caravans and the cards, and
 * "science buildings pay half again" reaches four shelves.
 *
 * Which buildings, and the voice selector
 * ---------------------------------------
 * `category` is `BuildingDef.category`, the one word every row declares. It is
 * *not* the same question as "a faith building" in a card's own sentence — the
 * table's seven categories are what a building is **for**, and a Shrine
 * categorised `faith` and a Cathedral categorised `culture` both pay faith. So
 * `pays` is the second selector: **the buildings that supply the voice**
 * (`buildingSupplies`, batch R2d). That is every building of the voice's
 * category, and every building whose package pays it in the town: its row,
 * its own lines, and the lines cards and luxuries put on it. `CityScope`'s
 * `hasBuildingYielding` and `CountKind`'s `buildingsSupplying` ask the same
 * question and answer it the same way. A row may name one selector, the
 * other, or both; naming neither reaches every building the town has raised.
 *
 * `yield` is which of the *building's* voices is raised — absent means all of
 * them, which is what a doubler means.
 *
 * `appliedLast`, and the only thing here that could be got wrong
 * -------------------------------------------------------------
 * The user's ruling: a doubler *"applies to total yields, including from other
 * effects"*. So the arithmetic is two stages and never one:
 *
 *     raised  = base + floor(base × Σ ordinary% ÷ 100)
 *     paid    = raised + floor(raised × Σ appliedLast% ÷ 100)
 *
 * summed within each stage before one multiplication (Entry XVII's rule, read
 * one ledger down), floored per building and per voice so two half-points buy
 * two halves rather than rounding into a free one. A doubler is therefore
 * `percent: 100, appliedLast: true`, and it doubles what the Vestry already
 * raised rather than racing it.
 */
export interface CardBuildingYieldPercentEffect {
  kind: 'buildingYieldPercent';
  publicWork?: true;
  /**
   * Only the buildings that one of this empire's charters opens, by name or
   * through its technology (`charterOpensBuilding`): The Society of Arts. The
   * same word a `productionBonus` uses for them.
   */
  buildingFilter?: 'charterUnlocked';
  /** The share, in whole percent. */
  percent: number;
  /** Which buildings, by what the row is *for*. Absent means any. */
  category?: BuildingCategory;
  /** Which buildings, by the voice the building **supplies** in the town. Absent means any. */
  pays?: CityYieldKey;
  /**
   * **One named row, and nothing else** — Rūmī's *"double the yields of
   * temples"* (the great-person pass, batch GP2).
   *
   * `UnitFilter.type`'s bargain one table over, and the last resort for the same
   * reason: `category` and `pays` ask what a building *is*, so a clause written
   * against either keeps meaning what it said when the table grows, and this one
   * does not. It exists because a ratified text sometimes names one house — a
   * scholar who taught in the temples means the temples — and the honest way to
   * say that is the row's own id rather than a category that would quietly
   * collect the cathedral beside it.
   *
   * Folded with the others: a row naming a building *and* a category reaches
   * only what satisfies both, which is the selector's own rule and not a
   * special case.
   */
  building?: BuildingId;
  /**
   * **Only the marvels** — Dürer's *"+50% yields from wonders"*.
   *
   * `CountKind`'s `wonders` asked of one building instead of of a realm, off the
   * same declaration (`BuildingDef.wonder`, read by `isWonder`), so nothing here
   * compares an id against a name. A class the data already declares, which is
   * why it is a flag beside the two selectors rather than an eighth
   * `BuildingCategory`: a wonder's category says what it *pays*, and the Oracle
   * and the Colossus belong to different shelves and to one class.
   *
   * `true` narrows to wonders; **absent reaches everything**, wonders included,
   * which is the reading a doubler naming no class has always had. There is no
   * `false` half — a card that meant "your ordinary buildings and not the
   * marvels" has never been written, and a negation the table does not ask for
   * would be dead vocabulary.
   */
  wonder?: true;
  /** Which of the building's voices is raised. Absent means every one. */
  yield?: CityYieldKey | 'all';
  /** Taken over the building's total **including** the ordinary shares. */
  appliedLast?: boolean;
  /** Which towns it lands in. Absent means every one. */
  scope?: CityScope;
}

/**
 * **The Order in one chair, paid again** — *"your first economic slot pays
 * twice"*, the most Balatro of the five engine shapes.
 *
 * It is `cardYieldAmplifier` narrowed from a voice to a **chair**: instead of
 * "every line of food", the subject is every line of whichever Order is sitting
 * in one named position, in every voice at once. So the two shapes are one pass
 * over one list and neither is a special case of the other's arithmetic.
 *
 * The position is a fact because the slots are ordered
 * ----------------------------------------------------
 * `PlayerStatecraft.slots` is an array indexed by the government's `slotLayout`
 * and **the index is the drawn order** — the contract stated on that field and on
 * `slotTypesOf`. So "the first economic slot" is the lowest-indexed slot whose
 * *layout flavour* is economic, whatever card happens to be in it (a wildcard
 * chair holding an economic card is not an economic chair — the player is being
 * paid for where they put it, which is the decision the card is about).
 *
 * `slot` absent means "any chair", so `position: 1` with no flavour is the very
 * first chair on the screen. `factor` is what the line is multiplied by — 2 pays
 * twice — and the extra is added as its own labelled line, never by rewriting the
 * card's own (rule 5: the sheet says where the second helping came from).
 *
 * **`whole` reads the card again instead** (batch DT9, The Arthashastra). The
 * plain form reaches only flat lines in the town and empire folds. A `whole` row
 * is not read by those folds at all: `buildLiveEffects` pushes the seated card's
 * effects again right after the seated Orders, under a label of their own, so
 * its hex lines, percentages, combat lines and riders count too. `slotRider`,
 * `slotPosition` and `metaRule` stay out of that reading, so a chair count cannot
 * depend on the card in the chair and an engine cannot read an engine. A rule
 * that is simply on or off holds once. The reasons are the triage's reading 4.
 */
interface CardSlotPositionEffect {
  kind: 'slotPosition';
  /** Which type of chair is counted. Absent counts every chair. */
  slot?: ChairType;
  /**
   * Which chair of that flavour, counting from one, in slot order. -1 is the
   * last chair of the flavour, so it moves when another card opens a chair.
   */
  position: number | 'all';
  /** What that Order's lines are multiplied by. 2 pays twice. */
  factor: number;
  /** Read the whole card again, not only its flat lines. See above. */
  whole?: true;
}

/**
 * **Every seated card of one type gives more** (batch G1, the three tier-26
 * governments: "Your Military cards are 30% stronger", "Your Economic cards pay
 * 30% more", "Your Civic cards pay 30% more").
 *
 * The rule is the spec's (`docs/plans/deck-simplification-2026-11-10.md`,
 * "Governments"): every number that a seated card of the type gives is larger by
 * `percent`, rounded to the nearest whole number, and never less than one larger
 * where the number is one or more. `cardTypeRaise` (`statecraft/evaluator.ts`)
 * is the one statement of that arithmetic.
 *
 * Why it is a new shape and not one of the three that do a similar job:
 *
 *   · `cardYieldAmplifier` picks the lines it raises by **voice**. This one picks
 *     them by the **card's type**, in every voice, and it also reaches
 *     percentages and strength;
 *   · `slotPosition` picks **one chair**. This one reaches every chair whose card
 *     is of the type;
 *   · `effectAmplifier` raises a figure that **another system** prints (a trade
 *     route, a founder's share). This one raises figures that cards print.
 *
 * How it is read. The rise is taken of each **line** a card prints, in the
 * reader that prints the line, and it is printed as its own labelled line
 * beside it (CLAUDE.md rule 5). So a card that pays +4 food in a town of eight
 * citizens gets one more food there, not one more for each helping of its
 * count. The readers are the town and empire yield folds, the hex lines, the
 * trade route lines and shares, the town percentages on yields and on
 * production, the combat strength lines, a town's defence, the yield grants and
 * percentages of one-time rewards, and a periodic boon's figure. Since batch R1
 * (the user's ruling of 2026-11-11) they are also the happiness and authority
 * lines, the renown trickle and the renown shares, and the renown a one-time
 * reward grants. `CARD_TYPE_RAISED_KINDS` names the effect kinds those readers
 * cover. Every other kind is left as it is printed: the points a card adds to
 * the happiness rewards (`happinessTierBoost`) and a card's change to what a
 * town costs in authority (`meterRule`) are not happiness or authority a card
 * gives, so they are not raised.
 *
 * Which cards. A card counts while it sits in a chair, as its own type, or as
 * the type of its chair if it is unsorted (`countedTypeOf`, the reading the
 * tier-18 counts take). A card off its chair (Scutage) and a fulfilled
 * commission's lasting reward are not seated, so they are not raised.
 *
 * Matching rows add their percentages before the rise is taken once. The
 * shared Order selector matches any seated Order that names two decks. A cost (a figure below nought) is not raised, because a larger
 * cost is not a stronger card. A row with a percentage of nought or less raises
 * nothing.
 */
type CardTypeAmplifierEffect = {
  kind: 'cardTypeAmplifier';
  /** How much larger each number is, in whole percent. */
  percent: number;
} & (
  | { type: ChairType; shared?: never }
  | { shared: true; type?: never }
);

/**
 * **Every so many turns, a boon** — the periodic occasion of
 * `docs/history/fewer-things.md` §4, ruled worthwhile because *frequency × size* is a
 * second axis of scaling beside the flats.
 *
 * Nothing ticks, and that is the whole of the discipline
 * -----------------------------------------------------
 * The next firing is an **absolute turn stamp** on the slot record
 * (`SlottedOrder.nextFiresTurn`), compared and never counted down —
 * `TimedEffect`'s rule at a different cadence. The phase
 * (`runPeriodicBoons`) fires when `state.turn >= nextFiresTurn` and re-stamps
 * `state.turn + period`; a slot with no stamp yet is stamped on the first phase
 * after the card is placed. A card taken out of its chair loses its clock with
 * the chair, which is the standing ruling ("the bench is never productive") read
 * literally.
 *
 * The **period** is `max(2, everyTurns − Σ periodShorten)` — the floor of two is
 * on the period and never on the stamp, so a stack of shorteners cannot buy a
 * boon every turn. See `CardPeriodShortenEffect` for what happens to a stamp
 * already made when the clock changes.
 *
 * The boon **is a windfall** (`WindfallOccasion`'s `periodic`): its figure is
 * composed once with every rider before anything is banked, so it is
 * modifier-immune like every other grant and a card that says "your boons pay
 * more" is an ordinary rider rather than a second rule.
 *
 * The figure is a flat, or a count
 * --------------------------------
 * `amount` alone is the flat. With `count`, the figure is that count's answer
 * times `amount` (one by default), and the count's arguments ride on this row
 * exactly as they ride on `pays` count — so "faith equal to your empire's
 * science" is `count: 'empireYield', voice: 'science'`, and a boon counted by
 * two kinds of building is `count: 'buildingsOfCategories'` with its
 * `categories`. One evaluator answers both, because it is the same `countOf`.
 */
export interface CardPeriodicEffect {
  kind: 'periodic';
  /** Turns between firings, before any shortener. The period floors at two. */
  everyTurns: number;
  /**
   * Which bank the boon lands in. `'renown'` was a bank too until batch TT1,
   * when Chronology's renown, its only row, was cut. Absent when the boon is a
   * unit.
   */
  pays?: CityYieldKey | 'freeRerolls';
  /**
   * **The boon is a unit** (The Landsturm): the best melee unit this empire can
   * build, one in each town `toEveryTown` admits. It costs no upkeep. Never with
   * `pays`.
   */
  unit?: 'bestMelee';
  /** The towns that gain `unit`. */
  toEveryTown?: true | CityScope;
  /** The flat figure, or what one helping of `count` pays. Default one. */
  amount?: number;
  /** …or the figure is this count's answer. See `CountKind`. */
  count?: CountKind;
  /** How many counted things buy one helping. Default one. */
  per?: number;
  /** The most helpings that ever pay. */
  max?: number;
  /** The count's arguments, `CardPaysEffect`'s fields exactly. */
  building?: BuildingId;
  category?: BuildingCategory;
  categories?: BuildingCategory[];
  slot?: ChairType;
  voice?: CityYieldKey;
  class?: UnitFilter;
  tally?: TallyOccasion;
  /**
   * Which towns the count reads, `CardPaysEffect.admits` exactly (Commerce
   * batch T3, The Champagne Fairs: the citizens of towns a domestic route of
   * yours arrives at). Passed into the probe the count is asked through.
   */
  admits?: CityScope;
}

/**
 * **A share on what one town earns in renown** — the Heroic Epic's *"this city
 * gains +50% renown"* (`docs/history/tech-gifts.md` §7).
 *
 * Renown is a flat per building today (`BuildingDef.renown`), so this is the
 * first percentage the ladder has ever had, and it is city-scoped by
 * construction: a unique building is *a decision about where*, and a percentage
 * that reached the realm would have made the decision for the player.
 *
 * Read in `explainCityRenown` (`renown.ts`) as one more labelled line of the list
 * the total is the fold of — never as a multiplication afterwards. It is taken
 * over **that town's buildings' own trickle** and nothing else: a specialist's
 * point is added beside the call rather than inside it (that function's own
 * split, and for its reason — the guild bar is filled by the buildings' figure
 * and a percentage feeding the bar that made it would be a loop with no brake),
 * and a Triumph's lump is not a town's at all.
 *
 * An unnamed empire share increases the pool without changing family weights.
 * A family share increases that family's recurring income and draw weight.
 * Both leave one-time grants unchanged.
 */
interface CardCityRenownPercentEffect {
  kind: 'cityRenownPercent';
  /** An empire share may read one family and feed the same family. */
  family?: Family;
  /** The share, in whole percent. Floored once, per town. */
  percent: number;
  /** Which towns it lands in. Absent means every one. */
  scope?: CityScope;
  /**
   * **Which reading of "renown" the share is taken of** — the town's buildings
   * (absent, the Heroic Epic's) or the whole recurring trickle (`'empire'`, Cult
   * of Heroes' *"+15% renown"*, batch B2).
   *
   * A field rather than a second kind, because it is the same sentence asked at
   * two scales and the words differ by one clause. The two are read in two
   * places and never in both: `cardCityRenownShares` hands the town-scoped ones
   * to `explainCityRenown`, and `cardEmpireRenownShares` hands this one to
   * `explainRenown`, which takes it over the fold of every recurring line above
   * it — the buildings, the specialists, the cards and the luxuries — and never
   * over another share, because two shares on one empire must buy two shares
   * rather than compounding.
   *
   * A Triumph's lump is deliberately outside it: that renown was banked the
   * instant it was earned, and a percentage of history is not a trickle. The
   * line names **no family**, the town-scoped arm's construction exactly.
   *
   * An empire-scoped share takes no `scope`: there is no town for one to be
   * asked about, and a scoped one would be a city reading wearing this field's
   * name.
   */
  where?: 'city' | 'empire';
  /**
   * **Which of the town's buildings the share is taken over** (batch DT6, The
   * Peripatetic School's science buildings and wonders). Absent is every building.
   * Read only by the town arm (`explainCityRenown`), because the empire arm's
   * figure is a fold of lines that no longer name their rows. See
   * `RenownShareRows`.
   */
  of?: RenownShareRows;
}

/**
 * **The building rows a renown share reaches**: rows of this category, and any
 * wonder if `wonder` is set. A row that answers to both still counts once
 * (reading 23 of `docs/plans/doctrines-build-triage.md`). `renownShareReaches`
 * (`renown.ts`) is the one reading.
 */
export interface RenownShareRows {
  category?: BuildingCategory;
  wonder?: true;
  /**
   * **Every public work** (The Office of Works, the Expansionist build of
   * 2026-12-18). A share over public works keeps each line's family, so
   * "public works give twice their renown" feeds the families their renown
   * feeds (`cityRenownRows`).
   */
  publicWork?: true;
}

/**
 * One voice of a route raised by a share. See `CardPaysEffect.share`.
 *
 * `CardYieldAmplifierEffect`'s pair of fields exactly (a voice and a percent),
 * because it is the same sentence one ledger over — and `'all'` means every
 * voice a caravan pays, which is the five of them: faith is not among them, for
 * `RouteYieldLine`'s reason (nothing pays a caravan in it).
 */
interface CardRouteShare {
  yield: CityYieldKey | 'all';
  percent: number;
}

/** Everything a card may say. One union, one evaluator (`statecraft.ts`). */
export type CardEffect =
  // Batch E5: town `pays`, hex `pays`, empire `pays`, route `pays`,
  // `pays` mirror, `pays` count, `pays` share and `pays` rate were
  // eight names for one idea — *pay a voice* — and are retired into this one.
  // See `CardPaysEffect`, and `docs/audit/e5-yield-shape.md` for the table.
  | CardPaysEffect
  | CardPercentYieldsEffect
  | CardProductionBonusEffect
  | CardGreatWorkBonusEffect
  | CardRulePercentEffect
  | CardHappinessEffect
  | CardAuthorityEffect
  | CardHappinessTierBoostEffect
  | CardCombatLineEffect
  | CardUnitStatEffect
  | CardUnitStampEffect
  | CardWindfallRiderEffect
  | CardFoundingRiderEffect
  | CardOfferRiderEffect
  | CardRouteRiderEffect
  // Batch L3a: the route rider's sibling, and the one shape that widens a
  // council. See `CardSlotRiderEffect`.
  | CardSlotRiderEffect
  | CardEffectAmplifierEffect
  | CardMeterRuleEffect
  | CardConditionRuleEffect
  | CardCityStatEffect
  | CardMetaRuleEffect
  // Batch H6: `actionRule`, `behaviorRule`, `cityRule` and `zocRule` were four
  // names for one evaluation and are retired into this one. See `CardRuleEffect`.
  | CardRuleEffect
  // Dominion batch D1: units gain experience at the end of a turn.
  | CardDrillEffect
  // Dominion batch D7: a town's food surplus into production, and the yields
  // of the hexes a unit stands on in enemy territory.
  | CardSurplusToProductionEffect
  | CardHarvestEffect
  // Devotion batch DV4: a town's production into culture (the Rite of the
  // Sabbath), the second line of step 14.
  | CardProductionToCultureEffect
  // Batch L: a town may spend one citizen on what the card names.
  | CardLevyEffect
  // E4b's one new shape: a moment in a piece's life that is not its birth.
  | CardUnlocksBuildingEffect
  | CardUnlocksUnitEffect
  // Expansionist batch E4: a seated card opens a work row, tended works on
  // ground beyond the borders, and two shapes that run on a cadence.
  // Expansionist batch E9: a work counts as older for the empire's cards.
  | CardWorkAgeEffect
  | CardPantheonSlotsEffect
  | CardPurchaseRiderEffect
  | CardRenownEffect
  | { kind: 'buildingRelic'; building: BuildingId; science: number; culture: number }
  | CardPressureRuleEffect
  | CardPressureEffect
  | CardUpkeepRebateEffect
  // The engine shapes of `docs/history/fewer-things.md` §4 and `docs/history/tech-gifts.md` §7,
  // built as batch A of `docs/fewer-things-plan.md` ahead of the rows that
  // would use them. Batches D through F wrote those rows, and all seven shapes
  // are now live in the table — so the fixtures in `test/sim/statecraft.test.ts`
  // that proved them before any row existed are a second reading rather than
  // the only one.
  | CardYieldAmplifierEffect
  | CardBuildingYieldPercentEffect
  | CardSlotPositionEffect
  // Batch G1's one new shape: the tier-26 governments raise every seated card of
  // one type.
  | CardTypeAmplifierEffect
  | CardPeriodicEffect
  | CardCityRenownPercentEffect
  // H3's one new shape (`docs/audit/orchestrator.md`): the four Æra V bead
  // Orders had `effects: []` and were being dealt paying nothing.
  // B1's one new shape: The Muses' Call opens a door the tree opens.
;

/** Every `kind` in the union, for the register test that pins the evaluator. */
export type CardEffectKind = CardEffect['kind'];

// --- the rows ---------------------------------------------------------------

/** What every card carries, whatever class it is. */
export interface CardDefBase {
  name: string;
  /** One line in the voice of the tech tree's aphorisms. Never a rule. */
  flavor: string;
  line?: CardLine;
  /** The ratified rules text, for the screen. The effects are the truth. */
  text?: string;
  /** Why part of this card is not built. Printed on the card, in italics. */
  note?: string;
  /** Named halves that are deliberately absent. See `docs/deprecated/statecraft-cards.md`. */
  deferred?: string[];
  effects: CardEffect[];
}

interface GovernmentDef extends CardDefBase {
  /** The culture tier at which this government is offered. 0 is the start. */
  tier: number;
  /**
   * **How many chairs this government supplies.** The number is its tier's
   * rung on `tierLadder` (3 / 5 / 6 / 8 / 11 at draft counts 0 / 4 / 10 / 18 /
   * 26; the retired tier-38 rows take the top rung's), written on the row so
   * that the count is a field somebody can retune. Since batch G1 the tier-10
   * rung has six chairs. The retired Theocracy keeps the five it was written
   * with, because a retired row's body is kept as it was.
   *
   * A leader's extra chair and a card's (`CardSlotRiderEffect`) are added on
   * top by `chairCount`, and every one of them is a Wildcard chair.
   */
  chairs: number;
  /**
   * **Which type each of those chairs is** (batch C2; the table in
   * `docs/plans/doctrines-governments-chairs.md` section 4, and batch G1's
   * tier-10 mixes in `docs/orders-and-doctrines.md`). The four counts
   * add up to `chairs`, and `test/sim/statecraft.test.ts` pins that against
   * the ladder. `slotLayout` lays the chairs out from it, Military first and
   * Wildcard last.
   *
   * Absent on a retired row, which was never given a mix (the tier-38
   * governments, ruled 2026-10-16): its chairs read as Wildcard chairs, which
   * is how every chair read before typed chairs came back.
   */
  chairMix?: ChairMix;
  /** Hide this row from new offers and build lists. Version 270 removes
   * previously retired rows; this marker does not preserve old saves. */
  retired?: boolean;
}

export interface DoctrineDef extends CardDefBase {
  /**
   * **Which adoption offers this Doctrine**: the government tier (4, 10, 18 or
   * 26) whose adoption deals it. 0 means *no live pool* — deferred. A retired
   * pre-rework row keeps the tier it was written with, 29 among them.
   *
   * On a pre-rework row (`statecraft.json`) it is written in the data. On a
   * deck's row (batch C3) it is **derived when the files are folded**, from
   * the row's `band`, by the one-to-one pairing the user ruled on 2026-10-16:
   * the Tier I Doctrines come with the tier-4 governments, Tier II with tier
   * 10, Tier III with tier 18 and Tier IV with tier 26
   * (`governmentTierForDoctrineBand`). A deck row therefore says only its own
   * tier, as its deck sheet does, and the pairing lives in one place.
   */
  tier: number;
  /**
   * **The decks this Doctrine belongs to** — one, or two for a Doctrine two
   * decks share — in the shape every Order row carries (see
   * `OrderDef.decks`). A seat is offered the Doctrines of its own decks
   * (`drawDoctrineOffer`). Empty on the pre-rework rows, which are retired and
   * dealt to nobody.
   */
  decks: DeckId[];
  /**
   * **The Doctrine's tier on its deck sheet**, I to IV as 1 to 4 — the same
   * numbering an Order's `band` uses for its tier. There are no Tier 0
   * Doctrines. On a deck's row it decides which adoption offers it (`tier`,
   * above); on a pre-rework row it is the band it would have been dealt in.
   */
  band: Band;
  /** Hide this row from new offers and build lists. Version 270 removes
   * previously retired rows; this marker does not preserve old saves. */
  retired?: boolean;
  /**
   * **Offered only to a seat that holds a tended-work charter** (batch DT5):
   * `OrderDef.needsTendedWork` at the Doctrine's scale. It is a second field for
   * the reason `retired` is, because each kind of card has its own deal. Read in
   * `doctrineBagFor`, so the gate is on the offer only: a seat that takes the
   * Doctrine keeps it. The Compendium prints a "Needs" row off this field.
   */
  needsTendedWork?: true;
  /**
   * **Offered only to a seat that holds a religion when the offer opens** (batch
   * DT5; the plan's reading 15). "Holds" is `heldReligions`, the holy city's
   * reading, so a seat that captured a holy city qualifies and a seat that lost
   * its own does not. The card's text does not say this, because the seat that
   * fails the gate never sees the card. A seat that later loses its religion
   * keeps the Doctrine. Read in `doctrineBagFor`. The Compendium prints a "Needs"
   * row off this field.
   */
  needsReligion?: true;
  /**
   * **What adopting this hands over, at the moment it is adopted** — The Muses'
   * Call's *"adopting this calls one great person"*.
   *
   * `OrderDef.onSlot` at the Doctrine's scale, in the shape that field already
   * uses (`OrderSlotGrant`), and it is a second field rather than a widening of
   * that one for the reason `retired` is two fields: an Order enters a *slot*
   * and may leave it and enter it again, a Doctrine is *adopted* and never
   * leaves — so the two are read by the two verbs that settle their own kind.
   *
   * The Order's half needs a once-flag (`PlayerStatecraft.grantedOnSlot`) and
   * this one deliberately has none: `settleDoctrineChoice` pushes the id onto a
   * list that is never spliced, so an adoption *is* the once. That is the same
   * discipline the timed effects keep — a rule made of what the board already
   * says beats a second ledger saying it again.
   *
   * **It is not a `windfallRider` on an adoption occasion**, and the difference
   * is the whole reason this exists. A rider is a *standing* reading — it fires
   * on every occasion of its kind for as long as the card is held — so a rider
   * hung on "a Doctrine was adopted" would have paid a great person at every
   * tier the empire ever reached, four more times over a game, for a card whose
   * printed words say *one*. A grant fired by the verb that takes the card pays
   * exactly what the card says, once, and nothing is written down about it.
   */
  onAdopt?: OrderSlotGrant[];
}

/**
 * Something an Order hands over **the first time it is slotted**, once per game.
 *
 * The Laureate's "gain a great person". It is not a `CardEffect` and must not
 * become one: every shape in that union is a *standing* reading of the board —
 * ask it twice and it answers the same thing — while this happens at a moment
 * and never again, which is the same split `CompletionGrant` draws for a
 * building and `WindfallOccasion` draws for an act. So it is a field on the row,
 * fired by `slotOrderAt` against a once-flag on the player
 * (`PlayerStatecraft.grantedOnSlot`), and a second Order that wants one is a
 * JSON row rather than a clause in the slot verb.
 *
 * **A Doctrine's adoption reads the same shape** (`DoctrineDef.onAdopt`, B1),
 * because it is the same sentence at another scale: a thing handed over at a
 * moment and never again. The name kept the Order's word rather than growing a
 * neutral one — the two verbs that fire it say which moment they mean, and a
 * rename would have moved a field nobody's reading changed.
 *
 * It is deliberately a *named kind of grant* rather than a figure: "gain a great
 * person" is not renown, it is the recruitment the ladder would have opened, so
 * the settlement pours exactly what the ladder still needs through
 * `settleRenownWindfall` and the offer opens the way a Triumph opens one.
 */
export interface OrderSlotGrant {
  /**
   * `'greatPerson'` — the recruitment the ladder would have opened, and the one
   * kind there is.
   *
   * There was a second, `'die'`, until schema 71: The Auspicious Seal handed
   * over a die of the Magister the first time it was slotted. The dice went with
   * the fewer-things pass (`docs/history/fewer-things.md` §1 — faith rerolls a draft
   * now) and the card was retired with them, so the union is one member wide
   * again. A second *kind* is a design decision; a second card wanting the
   * existing one is a JSON row.
   */
  grant: 'greatPerson';
}

/**
 * **What drafting an Order hands over, once** (`OrderDef.onDraft`). Four arms,
 * each paid by `raiseOnDraft` (`cities.ts`) when the card enters the
 * collection:
 *
 *   · `unit` and `greatPerson`, two arms of a building's `CompletionGrant`
 *     (Dominion batch D5, The Sword of State; Magisterial batch MG6, The
 *     Wandering Muse);
 *   · `windfall`, a yield paid once (`OnDraftWindfall`, Magisterial batch
 *     MG14, The Grand Retrospective);
 *   · `foreignCard`, a random card from a deck the seat does not hold
 *     (`OnDraftForeignCard`, Magisterial batch MG14, The Cabinet of
 *     Curiosities).
 */
export type OnDraftGrant =
  | Extract<CompletionGrant, { grant: 'freeRerolls' }>
  | Extract<CompletionGrant, { grant: 'tech' }>
  | { grant: 'citizensInEveryTown'; amount: number }
  | {
      grant: 'unit';
      /** `'bestRanged'` is the best ranged unit the empire can build (The Sword of State since 2026-12-24). */
      unit: Extract<CompletionGrant, { grant: 'unit' }>['unit'] | 'bestRanged';
      count?: number;
      toEveryTown?: CityScope;
    }
  | { grant: 'experience'; amount: number }
  | Extract<CompletionGrant, { grant: 'greatPerson' }>
  | OnDraftWindfall
  | OnDraftForeignCard
  | { grant: 'effects'; effects: CardEffect[]; turns?: number }
  | { grant: 'doctrineOffer' }
  | { grant: 'completeQueues' }
  | { grant: 'healAll' }
  | { grant: 'strongestYield'; turns: number }
  | { grant: 'technologyChoice'; age: TechAge };

/** The number of units an on-draft grant attempts to raise. */
export function onDraftUnitCount(count?: number): number {
  return count === undefined ? 1 : Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
}

/**
 * **A yield paid once when the card is drafted** (Magisterial batch MG14, The
 * Grand Retrospective; the triage's reading 38).
 *
 * The grant can pay a fixed amount, pay once per item counted, or read a
 * current rate. A grant to every town can use each town's own population.
 * These fields match the corresponding `WindfallGrantSpec` fields.
 *
 * All of a card's windfall arms make one payout, composed by
 * `onDraftPayout` (`statecraft/evaluator.ts`) before anything is paid, and
 * delivered once by `payWindfallGrants`, the one delivery. So every count is
 * read at the same moment, after the card has entered the collection: a
 * count of the Orders held counts the card itself. The era and the council do
 * not multiply the figure, because the card pays from no chair. Food and
 * production go to the capital by default.
 */
export interface OnDraftWindfall {
  grant: 'windfall';
  yield: CityYieldKey;
  amount: number;
  perCount?: GrantCount;
  fromRate?: RateSource;
  toCapital?: true;
  toEveryTown?: true;
  fromTownPopulation?: true;
}

/**
 * **A random card from a deck the seat does not hold** (Magisterial batch
 * MG14, The Cabinet of Curiosities; the triage's reading 37).
 *
 * Drawn by `drawForeignCard` (`statecraft/draft.ts`) from the live rows of
 * the seat's current band whose decks the seat holds none of, less the cards
 * it holds, rarity first at the ordinary odds. A card that
 * belongs to no deck is left out. The card then enters the collection as a
 * pick does (`settleCardTaken`, `cities.ts`): a charter applies its grant,
 * its own on-draft grant is paid, and the draft moment fires for it with no
 * hand price. An empty bag gives nothing and uses no randomness.
 */
interface OnDraftForeignCard {
  grant: 'foreignCard';
}

// --- commissions ------------------------------------------------------------

/**
 * A figure about the empire's own state that a commission's goal can ask for
 * (batch C of `docs/plans/deck-implementation.md`). Each one reads only the
 * seat's own empire, because commissions are private and never races (ruling
 * (qqqqqq) 6). `commissionFigure` in `commissions.ts` is the one place each is
 * measured.
 */
export type CommissionFigure =
  | 'sameElementStages'
  | 'namedWorkHexes'
  | 'researchBeforeAlchemyComplete'
  | 'foreignTownsFollowing'
  | 'foreignFollowingPopulation'
  | 'townPopulation'
  | 'authoritySurplus'
  | 'dealPartners'
  | 'publicWorks'
  /**
   * The towns this empire holds (the Expansionist build of 2026-12-18:
   * Commission: The Three Tribes and The Dodecapolis). Under The Municipal
   * Charters each town counts twice.
   */
  | 'townsHeld'
  /** Gold in the treasury. The Strongroom. */
  | 'treasury'
  /** Copies held of the one luxury this empire holds most of, deals included. */
  | 'luxuryCopies'
  /** This empire's trade routes running at once. */
  | 'tradeRoutes'
  /**
   * Every yield this empire's running trade routes pay it each turn, added up
   * over all six yields (the user's proposal of 2026-12-16).
   */
  | 'routeYieldTotal'
  /** Hexes inside this empire's borders. */
  | 'hexesOwned'
  /** The total population of the towns this empire holds. */
  | 'empirePopulation'
  /** Towns this empire holds that meet the goal's population floor. */
  | 'townsAtPopulation'
  /** Tiles worked by this empire's towns that carry an improvement. */
  | 'improvedTilesWorked'
  /**
   * Tiles worked by this empire's towns that carry an improvement other than a
   * tended work (Expansionist batch E5, Commission: Break the Sod). The cards'
   * `improved` reading, where `improvedTilesWorked` also counts tended works
   * (the triage's reading 2). Under Arcadia (batch DT12) the two read the same,
   * because Arcadia counts tended works as improved for every card.
   */
  | 'improvedOnlyTilesWorked'
  /**
   * **The most such hexes any one town works** (Expansionist batch E5, The
   * Heartland): worked hexes that carry a work, improved or tended, and that
   * yield at least the goal's `hexYieldAtLeast` in all six voices together, as
   * the town works them. The town is the goal's town (`commissionGoalTown`):
   * the one with the most such hexes, ties going to the earlier town (the
   * triage's reading 40).
   */
  | 'oneTownWorkedHexes'
  /**
   * Other empires' original capitals this empire holds. Commission: Hold the
   * Capitals. Read off `City.originalCapitalOf` since Dominion batch D6, so the
   * empire's own first town does not count however it came back.
   */
  | 'originalCapitalsHeld'
  /**
   * **This empire's towns with a unit standing in them** (Dominion batch D11,
   * Commission: Man the Walls; the triage's reading 17). A town counts when a
   * combat unit of its owner stands on its hex, a ship included: the
   * `garrisoned` town scope, asked of each town.
   */
  /** The other empires this one has met. An independent town is not an empire. */
  | 'empiresMet'
  /** This empire's envoys in every independent town, added up (The Guarantor Powers). */
  | 'envoys'
  | 'garrisonedTowns'
  /**
   * **This empire's units standing in its own towns** (Commission: The Border
   * Watch, the deck rework of 2026-12-24): every fighting unit of every
   * garrison, a ship included (`garrisonedUnitIds`), so a town with a soldier
   * and a ship counts two.
   */
  | 'garrisonedUnits'
  /**
   * **This empire's military units outside its borders** (Commission: The Eagles
   * Abroad). Land that nobody owns is outside.
   */
  | 'unitsAbroad'
  /**
   * **The hexes this empire has revealed** since the game began (Commission:
   * The Long Patrol, the deck rework of 2026-12-24): the `revealedTiles`
   * count's walk (`revealedTileCount`). A revealed hex stays revealed, so the
   * figure never falls.
   */
  | 'revealedTiles'
  /** Hexes inside this empire's borders that carry a tended work. Six Gardens. */
  | 'tendedTiles'
  /**
   * This empire's gold per turn, as the top bar shows it (the same sum the
   * empire reading makes). The Great Loan's goal (at least one) and the size
   * of its loan.
   */
  | 'goldIncome'
  /**
   * Percent of the world's cities that follow a religion this empire is paid by,
   * rounded down — The Great Commission.
   */
  | 'followingCityShare'
  /** Rival original capitals that follow a religion this empire is paid by — The Conversion of Kings. */
  | 'rivalCapitalsFollowing'
  /**
   * **What the Magnum Opus costs this empire** (Scientific batch S9, The Great
   * Instrument's "a tenth of its cost"; the triage's reading 51): the folded
   * production cost of the row that ends the game (`BuildingDef.endsTheGame`),
   * priced for this empire. A reward reads it; no goal does.
   */
  | 'opusCost'
  /**
   * **The Academies inside this empire's borders** (Scientific batch S8, The
   * Lynx-Eyed Academy: "hold four Academies"; the triage's reading 53). The
   * count The Republic of Letters pays by (`tilesInBorders` with the tile test
   * `improvement: academy`), asked through the same walk
   * (`countTilesInBorders`), so a great-person work
   * that counts as an Academy under The Studium Generale counts here too
   * (reading 33).
   */
  | 'firstAgeResearchComplete'
  /**
   * One when this empire knows every technology of the first three ages that
   * is not a charter technology, and nought until then. Commission: The Sum of
   * Knowledge asks it (the user's ruling of 2026-12-03, Astra's LB07). Before
   * that ruling the commission asked `researchBeforeAlchemyComplete`, which
   * also needed the fourth age and could arrive after the reward stopped
   * helping. No row asks that older figure now.
   */
  | 'firstThreeAgesResearchComplete'
  | 'academyHexes'
  /**
   * **This empire's towns that the goal's town scope admits** (Commerce batch
   * T4, Commission: The Great Fair; the triage's reading 10). The scope is the
   * goal's `admits` field. The walk is `CountKind` `citiesAdmitted`'s
   * (`countCitiesAdmitted`, `statecraft/evaluator.ts`), so a card that counts
   * the same towns and this goal cannot disagree. A goal with no scope counts
   * nothing, which is the count's reading of a missing scope.
   */
  | 'citiesAdmitted'
  /**
   * **The other empires this empire's trade routes reach** (Commerce batch T4,
   * The World's Fair; the triage's reading 11). Each empire counts once,
   * however many routes run to it. The walk is `CountKind`
   * `tradePartnerEmpires`' (`tradePartnerSeats`, `statecraft/evaluator.ts`),
   * and the reward that writes posts in the partners' capitals reads the same
   * walk.
   */
  | 'tradePartnerEmpires'
  /**
   * **The Orders this empire holds, seated or not** (Magisterial batch MG4,
   * Commission: The Roll of the Senate; the triage's reading 7). The walk is
   * `CountKind` `ordersHeld`'s (`ordersHeldCount`, `statecraft/evaluator.ts`),
   * so the goal counts itself, boons, charters and fulfilled commissions, and
   * no Doctrine.
   */
  | 'ordersHeld'
  /**
   * **A council in order** (Magisterial batch MG7, Commission: The Golden
   * Bull; the triage's reading 18): 1 when every Military, Economic and Civic
   * chair holds a card that counts as the chair's type, and 0 otherwise. A
   * card counts as its own type, or as its chair's type when it is unsorted
   * (`countedTypeOf`, the reading The Prefects and The Polemarch count by). A
   * chair a malice holds is left out. An empty typed chair fails. Wildcard
   * chairs are not read. Measured by `councilInOrder` (`commissions.ts`).
   */
  | 'councilInOrder'
  /**
   * **The families of the great-person works in this empire's borders**
   * (Magisterial batch MG8, Commission: The Patron's Gallery; the triage's
   * reading 32): one for each family that has a work on a hex the empire
   * owns. The family is the work's own (`ImprovementDef.greatPerson`):
   * scholar (Academy), artist (Landmark), engineer (Manufactory), merchant
   * (Customs House), general (Citadel) and prophet (Holy Site). Who laid the
   * work does not matter, so a partner deck's work counts, and a work does
   * not have to be worked. Measured by `workFamiliesHeld` (`commissions.ts`).
   */
  | 'worksHeld'
  | 'workFamilies'
  /**
   * **The most great-person works one town works, among the towns that hold
   * enough world wonders** (Magisterial batch MG9, Commission: The Ideal
   * City; the triage's reading 33). A town counts when it holds at least the
   * goal's `wondersAtLeast` world wonders (every town when the goal sets
   * none); a captured wonder counts, and the Magnum Opus is not a wonder. A
   * work counts when one of the town's citizens works its hex, whoever laid
   * it. Measured by `worksTownFor` (`commissions.ts`), and
   * `commissionGoalTown` names the first town in founding order that meets
   * both floors, so a reward that marks a town marks that one.
   */
  | 'oneTownWorksWorked'
  /**
   * **The most hexes beside one great-person work in this empire's borders
   * that carry a great-person work or a tended work** (Magisterial batch
   * MG15, Commission: The Paradise Garden; the triage's reading 41). The six
   * hexes around the work are asked through the cards' own tile tests
   * (`greatWork`, and `tended` with the empire's ground facts, so a farm that
   * The Two Harvests makes tended counts). A hex beside the work counts
   * whoever owns it. Measured by `worksBesideWork` (`commissions.ts`).
   *
   * **The goal's hex** is the first work in map order whose count meets the
   * goal (`gardenWorkFor`, named by `commissionGoalHex`), so a reward that
   * claims land around it claims around that work.
   */
  | 'worksBesideWork';

/** Every figure, for validation and the register test. */
export const COMMISSION_FIGURES: readonly CommissionFigure[] = [
  'sameElementStages',
  'namedWorkHexes',
  'researchBeforeAlchemyComplete',
  'foreignTownsFollowing',
  'foreignFollowingPopulation',
  'townPopulation',
  'dealPartners',
  'publicWorks',
  'treasury',
  'luxuryCopies',
  'tradeRoutes',
  'routeYieldTotal',
  'hexesOwned',
  'empirePopulation',
  'townsAtPopulation',
  'improvedTilesWorked',
  'improvedOnlyTilesWorked',
  'oneTownWorkedHexes',
  'originalCapitalsHeld',
  'empiresMet',
  'envoys',
  'garrisonedTowns',
  'garrisonedUnits',
  'unitsAbroad',
  'revealedTiles',
  'tendedTiles',
  'goldIncome',
  'authoritySurplus',
  'followingCityShare',
  'rivalCapitalsFollowing',
  'firstAgeResearchComplete',
  'firstThreeAgesResearchComplete',
  'academyHexes',
  'opusCost',
  'citiesAdmitted',
  'tradePartnerEmpires',
  'ordersHeld',
  'councilInOrder',
  'worksHeld',
  'workFamilies',
  'oneTownWorksWorked',
  'worksBesideWork',
];

/**
 * One part of a commission's goal. There are two kinds:
 *
 *   · `counted` — a count of an occasion that only grows while the card sits in
 *     a chair. The count is the card's own tally (`PlayerStatecraft.tallies`,
 *     keyed by card), which is the existing store for "counted while seated":
 *     it survives unseating and adoption, and only seated cards add to it.
 *   · `reached` — a figure about the empire, checked at the end of each turn
 *     while the card is seated. Nothing is stored for it.
 *
 * A goal is met when every part of it is met. A card may carry at most one
 * `counted` part, because the tally holds one number per card.
 */
export type CommissionGoal =
  | ({ kind: 'counted'; occasion: TallyOccasion; count: number } & GoalFloor)
  | ({ kind: 'reached'; figure: CommissionFigure; count: number } & HexFloor & GoalTowns);

/**
 * **Which towns a reached figure counts** (Commerce batch T4). `HexFloor`'s
 * sibling for towns rather than for hexes.
 */
interface GoalTowns {
  /** The improvement that namedWorkHexes counts inside the empire. */
  work?: ImprovementId;
  /** The minimum population of each town that counts toward `townsAtPopulation`. */
  populationAtLeast?: number;
  /**
   * Only a town of this empire that this scope admits counts: Commission: The
   * Great Fair's "towns that a domestic trade route arrives at" is
   * `{ test: 'routeEndsHere', crossing: 'domestic' }`. The ordinary
   * `CityScope`, asked of each town as the `citiesAdmitted` count asks it.
   * Read by `citiesAdmitted`; every other figure ignores it.
   */
  admits?: CityScope;
  /**
   * **Every town of this empire must be admitted** (Devotion batch DV5,
   * Commission: The State Church; the triage's reading 23). With it,
   * `citiesAdmitted` answers its count only while the scope admits every town
   * the empire holds, and nought while any town is left out. So "hold at
   * least six towns, all of them devout" is a count of six with this switch.
   * Read by `citiesAdmitted` with `admits`; every other figure ignores it.
   */
  every?: true;
  /**
   * **Only a town holding at least this many world wonders counts**
   * (Magisterial batch MG9, Commission: The Ideal City's "hold two wonders";
   * the triage's reading 33). A captured wonder counts, and the Magnum Opus
   * is not a wonder. Read by `oneTownWorksWorked`; every other figure
   * ignores it.
   */
  wondersAtLeast?: number;
}

/**
 * **A floor on each hex a reached figure counts** (Expansionist batch E5).
 * `GoalFloor`'s sibling for a figure rather than for a moment.
 */
interface HexFloor {
  /**
   * Only a hex whose six yields, as its town works it, add up to at least this
   * counts: The Heartland's "tiles that each yield 5 or more in total". Read by
   * `oneTownWorkedHexes`; every other figure ignores it.
   */
  hexYieldAtLeast?: number;
}

/**
 * **What a counted moment must reach to count** (Dominion batch D6). A goal
 * with no floor counts every moment; a floor reads a fact the moment carries
 * (`TallyFacts`), so a moment without that fact never counts.
 */
interface GoalFloor {
  /**
   * Only a town of at least this many citizens counts: Commission: Take the
   * City's "a city with at least five citizens". Read off
   * `TallyFacts.population`, the town as it stood before it changed hands (the
   * triage's reading 30).
   */
  minPopulation?: number;
  /**
   * Only a war in which this empire took at least this many of the other
   * empire's towns counts: Commission: A Victor's Peace. Read off
   * `TallyFacts.townsTaken`.
   */
  minTownsTaken?: number;
  /**
   * Only a rank of at least this rank counts: Commission: The Chosen Men's
   * "become Elite" (Dominion batch D11, the triage's reading 16). Read off
   * `TallyFacts.rank`, the rank the unit reached, so a Veteran rank does not
   * count toward an Elite floor.
   */
  rank?: RankId;
  /**
   * Only a great person spent on this work counts: Commission: The Border
   * Fortress's "plant a citadel" (Dominion batch D11, the triage's reading 15).
   * Read off `TallyFacts.improvement`, so a great person spent on a boon never
   * counts.
   */
  work?: ImprovementId;
  /**
   * Only this building counts: Commission: The Twin Shrines' "build two
   * Shrines" (the deck rework of 2026-12-24). Read off `TallyFacts.building`,
   * which `realiseItem` writes on the `buildingCompleted` moment.
   */
  building?: BuildingId;
  /**
   * Only the completion of this technology counts (Scientific batch S6, for
   * S9's The Great Instrument: "complete Alchemy"). Read off `TallyFacts.tech`,
   * which `settleResearch` writes on the `techCompleted` and
   * `charterTechCompleted` moments, so a goal on any other occasion never
   * counts.
   */
  tech?: TechId;
}

/**
 * **What a counted moment carries for a commission's goal** (Dominion batch
 * D6). Handed to `recordScalingOccasion` by the seam that knows the moment:
 * `captureCity` names the town, its citizens and its world wonders, as the
 * town stood before it changed hands; the end of a war names the towns taken.
 * A goal's floor reads these (`minPopulation`, `minTownsTaken`), and the
 * goal's own record keeps the town and its figures for the reward
 * (`OrderTally`).
 */
export interface TallyFacts {
  /** The city project a town just held. */
  project?: ProjectId;
  rerollPurchase?: true;
  /** A `riteStarted` moment that is the ten-turn credit of a kept rite, and not a start. */
  keptRite?: true;
  /** The building just finished, on `buildingCompleted`. Read by a goal's `building` floor. */
  building?: BuildingId;
  /** The town the moment is about. */
  cityId?: number;
  /** That town's citizens. */
  population?: number;
  /** The world wonders in that town. */
  wonders?: number;
  /** The other empire's towns this empire took in the war that ended, and still holds. */
  townsTaken?: number;
  /** The rank a unit reached (Dominion batch D11). `settleRanksEarned` writes one moment for each rank. */
  rank?: RankId;
  /** The work a great person laid when spent (Dominion batch D11). A boon carries none. */
  improvement?: ImprovementId;
  /** The technology just completed (Scientific batch S6). Read by a goal's `tech` floor. */
  tech?: TechId;
  /**
   * The Order the moment is about: the Order seated, on `orderSeated`. Read by
   * a tally row that counts each Order once (`CardPaysEffect.eachOrderOnce`).
   */
  order?: OrderId;
}

/**
 * Where a commission's citizens go (`CommissionReward.citizens`, Dominion batch
 * D6). `'capital'` is the capital (Commission: Clear the Frontier).
 * `{ smallest: n }` is the empire's `n` smallest towns, each one getting the
 * whole figure, ties going to the earlier town (The Wide Country).
 */
export type CitizensTarget = 'capital' | 'eachTown' | { smallest: number };

/**
 * **What a reward reads off the goal it pays for** (`CommissionReward.fromGoal`,
 * Dominion batch D6). A counted goal keeps the figures of the moments it
 * counted, up to its count (`OrderTally`): `'population'` is the citizens of
 * those towns, as each stood before it changed hands, and `'wonders'` is the
 * world wonders in them.
 */
export type GoalMeasure = 'population' | 'wonders';

/**
 * One line of what a commission pays when its goal is met. Paid through the
 * existing windfall delivery (`payWindfallGrants`), the great-person draw and
 * the renown ladder; nothing here is a new way to pay.
 */
export interface CommissionReward {
  bead?: import('./beadData').BeadGrantId;
  healAll?: true;
  /**
   * A bank or a basket. Gold, science, culture and faith go to the empire's
   * pools; food and production land in the capital's baskets.
   */
  yield?: CityYieldKey;
  /**
   * The figure. With `fromFigure` it is a multiplier on that figure instead
   * (The Strongroom's culture is `0.2` of the treasury).
   */
  amount?: number;
  /** Scale `amount` by this figure, read the moment the goal is met. */
  fromFigure?: CommissionFigure;
  /**
   * **The production goes toward the Magnum Opus** (Scientific batch S9, The
   * Great Instrument; the triage's reading 51): into the town raising it, or,
   * when no town is, into `Player.opusBank` until one begins it. A grant's own
   * `toOpus`, so it lands through `payWindfallGrants` as Spolia's does. Read
   * only with `yield: 'production'`.
   */
  toOpus?: true;
  toGreatWork?: true;
  /**
   * A great person. A family narrows the offer to that family (a great
   * merchant); `'any'` deals the ordinary offer.
   */
  greatPerson?: Family | 'any';
  /** A unit trained in the capital, free of upkeep. `'bestMelee'` is The King's Levy's reading. */
  unit?: UnitTypeId | 'bestMelee';
  /** Effects held on the empire until an absolute turn (`Player.timed`). */
  timed?: { turns: number; effects: CardEffect[] };
  /**
   * **Scale `amount` by what the goal counted**, read when the goal is met
   * (Dominion batch D6): ten times the citizens of the towns The Grand
   * Campaign took, 200 for each world wonder in the town The Captured Marvel
   * took. See `GoalMeasure`.
   */
  fromGoal?: GoalMeasure;
  /**
   * **Citizens**, granted outright through `settlePopulationWindfall`, so the
   * growth riders pay for each one (Dominion batch D6, Commission: Clear the
   * Frontier's 2 population). Where they go is `citizensTo`.
   */
  citizens?: number;
  /** Where `citizens` go. Absent is the capital. */
  citizensTo?: CitizensTarget;
  /**
   * **A building, raised free in the town that met the goal** (Dominion batch
   * D6, Commission: Take the City's Barracks). Through `realiseItem`, as a
   * building grant is. Nothing is raised when that town is no longer this
   * empire's, or already has the building. The town is `commissionGoalTown`'s
   * (`commissions.ts`).
   */
  building?: BuildingId;
  /**
   * **Wildcard chairs for the rest of the game** (Dominion batch D6,
   * Commission: A Victor's Peace). Kept on `PlayerStatecraft.chairsWon` and
   * read by `chairCount`, so the chair survives every adoption. It is appended
   * after the government's chairs, as a card's extra chair is.
   */
  wildcardChairs?: number;
  /**
   * **Each town is paid from its own figure** (Expansionist batch E5, The
   * Domesday Survey): every town of the empire gains `amount` times
   * `fromFigure` read for that town alone, into its own baskets, and settles at
   * once (the triage's reading 44). Only a figure with a town reading may be
   * used (`improvedTilesWorked`, `improvedOnlyTilesWorked`).
   *
   * **Without `fromFigure`, `amount` is flat** (Dominion batch D11, Commission:
   * Man the Walls): each town gains `amount`, and `scope` says which towns.
   */
  eachTown?: true;
  /**
   * **Which towns an `eachTown` reward pays** (Dominion batch D11, Commission:
   * Man the Walls' towns with a garrison; Scientific's The Lynx-Eyed Academy
   * reuses it). The ordinary `CityScope`, asked of each town when the goal is
   * met. Absent pays every town. Read only with `eachTown`.
   */
  scope?: CityScope;
  /**
   * **Marks the town that met the goal** (`commissionGoalTown`) for the empire
   * that holds it then (Expansionist batch E5, The Heartland). Written on
   * `City.markedBy`; the `markedBy` town scope reads it.
   */
  markTown?: true;
  /**
   * **Effects that hold for the rest of the game** once the goal is met
   * (Expansionist batch E5, The Heartland). Read by `liveEffects` from
   * `PlayerStatecraft.commissionsFulfilled`, so nothing more is written for
   * them. An effect about the town the goal marked is scoped `markedBy`.
   */
  lasting?: CardEffect[];
  /**
   * **Your trading post, established at once, in the capital of each empire
   * your trade routes reach** (Commerce batch T4, The World's Fair; the
   * triage's reading 11).
   *
   * The partners are read when the goal is met, through the walk the
   * `tradePartnerEmpires` figure uses. In each partner's current capital the
   * post is written by `writeEstablishedPost` (`trade.ts`), dated a full route
   * term back, so it is established on the turn it is written and a route
   * that ends later never removes it. The writer pays the moment a post is
   * established (The Fondaci) once for each post it writes.
   *
   * A capital that already holds your established post gains nothing. A
   * partner with no capital gives nothing. The post pays by the ordinary rule
   * (`cityPostPays`: not during a war, not while the town is blockaded).
   */
  postsInPartnerCapitals?: true;
  /**
   * **A Doctrine offer of the government's tier** (Magisterial batch MG7,
   * Commission: The Golden Bull; the triage's readings 18 and 19). Opened by
   * `openDoctrineOffer` (`cities.ts`), the one helper a building's
   * `doctrineDraft` grant uses too: Doctrines of the current government's
   * tier from the seat's decks, never one already held.
   *
   * **The commission waits for it** (question 3's recommended answer): while
   * no Doctrine of that tier is left to offer, or a Doctrine offer already
   * waits, the goal does not count as met, so the card stays in its chair
   * rather than paying nothing (`commissionRewardWaits`, `commissions.ts`).
   */
  doctrineOffer?: true;
  /**
   * **Every unowned hex within this many hexes of the goal's hex joins the
   * empire's nearest town** (Magisterial batch MG15, Commission: The
   * Paradise Garden; the triage's reading 41).
   *
   * The goal's hex is `commissionGoalHex`'s (`commissions.ts`): the
   * great-person work that met a `worksBesideWork` goal. The claim goes
   * through `claimUnownedBeside` (`cities.ts`), the routine The Landmark
   * Bounds' grant uses, with this radius in place of the ring of six. A hex
   * any town owns is left alone. The town is the one nearest the goal's hex,
   * and it is re-seated at once. A goal with no hex claims nothing.
   */
  claimWithin?: number;
}

/**
 * **What makes an Order row a commission**: a goal, and what meeting it pays.
 *
 * A field on the row rather than a `CardEffect`, for `OrderSlotGrant`'s reason:
 * every effect shape is a standing reading of the board, and a commission is
 * met once, pays once and then leaves its chair. A commission row usually
 * carries no effects at all, which `orderIsDealt` allows for.
 */
export interface CommissionSpec {
  goals: CommissionGoal[];
  reward: CommissionReward[];
}

interface OrderDef extends CardDefBase {
  /** In the small playtest set: the only rows a game with `GameConfig.smallDecks` deals. */
  small?: true;
  /** On a row of `data/smallSet.json` that stands in for a live row: the live row's id. */
  replaces?: string;
  /** Show the current values of this Order’s empire counts on the card. */
  showCountValue?: true;
  slot?: SlotType;
  /**
   * **Which decks this card belongs to** — the draw's first question since the
   * decks rework (`docs/six-decks-first-cut.md` "The structure"; D1a).
   *
   * One deck is a single-type card, dealt into the position that deck fills.
   * Two decks is a **cross-type** card: one row, one id, one effect, and
   * *either* membership grants access — a seat holding one of the two draws
   * it, and matching both neither doubles its chance nor its effect (rule 3).
   * **Empty is generic**: a row with no membership belongs to every seat, in
   * the third position's generic turn (rule 2), and to nobody's deck in
   * particular. Required on every row, retired ones included, for `rarity`'s
   * reason: a card's home is a decision, not a default. The old rows carry the
   * empty list because no deck was ever assigned to them and they are retired
   * — D1b's rows are the first to name one.
   */
  decks: DeckId[];
  /**
   * **When this card is dealt** — the content band (`Band`; the deck sheets'
   * Tier 0 to Tier IV). A card is dealt only while its band is the seat's
   * current band, which is the seat's tier (`dealtBandOf`, `statecraft/draft.ts`).
   * Once the seat Reforms to a later tier, this card is no longer dealt to that seat (the
   * user's ruling of 2026-10-13, `docs/decks/deck-design.md`), but a seat that
   * already holds it keeps it. Required on every row, retired ones included.
   */
  band: Band;
  /**
   * **The last band this card is dealt in**, when it is dealt in more than one
   * (the user, 2026-10-16: Double Time is offered in Tiers II and III). The
   * card is dealt in every band from `band` to this one. Absent: `band` only.
   * A held card is still never dealt again.
   */
  lastBand?: Band;
  /**
   * **What drafting this hands over, once** — see `CharterSpec`. Present on a
   * charter row and on no other; a row with it is never seated.
   */
  charter?: CharterSpec;
  /**
   * **How often this card is dealt** — the draw's only weight (the user's
   * ruling of 2026-09-04: *"players are given an option to skip and increase
   * the rarity of their next draft"*).
   *
   * Three rungs, taken from the worksheet's own marks (● common · ◆ uncommon ·
   * ○ rare in `docs/orders-and-doctrines.md`, and a sync test pins the mark to
   * this field). It weights the bag and nothing else: a rare card is not a
   * stronger card, it is a card the deck holds back.
   *
   * Since the decks rework the rarity is drawn **first** — a rung at the odds
   * of `StatecraftConfig.rarityOdds`, then a card uniformly within the rung —
   * so a rarity is a probability target and never a per-card weight that
   * shrinks as the catalogue grows (the design doc's rule 1). Required on
   * every row, retired ones included, so adding a card is a decision about how
   * often it turns up rather than a field somebody forgets and a default
   * quietly answers for.
   */
  rarity: OrderRarity;
  /**
   * **The card's type** (`CardType`). Read through `orderType` and nowhere
   * else, so that a row without one reads as `'unsorted'` in one place.
   *
   * Written on Dominion's live rows and on the shared rows that Dominion's sheet
   * lists, from the Type column of `docs/decks/dominion.md`;
   * `test/sim/decks/dominion.test.ts` checks the two against each other. Every
   * other row carries none until its deck's sheet is sorted, and so do the
   * retired rows, which no sheet lists.
   */
  type?: CardType;
  /** True for a card with no archetype thread. Presentation only. */
  neutral?: boolean;
  /** What slotting this hands over, once per game. See `OrderSlotGrant`. */
  onSlot?: OrderSlotGrant[];
  /**
   * **What drafting this hands over, once** (Dominion batch D5): The Sword of
   * State's best melee unit and The Cleruchy's settler, in the capital. A field
   * on the row rather than an effect, for `onSlot`'s reason: it happens at a
   * moment, and seated the card does nothing. The unit arm of a building's
   * `CompletionGrant`, raised by `raiseOnDraft` (`cities.ts`) through
   * `realiseItem`, free of upkeep. A row whose whole text is this carries no
   * effects and is still dealt (`orderIsDealt`).
   *
   * Since Magisterial batch MG6 a row may also carry the `greatPerson` arm
   * (The Wandering Muse; the triage's reading 15). `raiseOnDraft` pays it
   * through `grantGreatPersonOffer` (`greatPeople.ts`), the routine a rider's
   * and a commission's great person use: an offer now when the seat may call
   * great people and none waits, and otherwise the renown still needed for
   * the next one. It needs no capital.
   *
   * Since Magisterial batch MG14 a row may also carry a `windfall` arm (The
   * Grand Retrospective) and a `foreignCard` arm (The Cabinet of Curiosities).
   * See `OnDraftGrant`.
   */
  onDraft?: OnDraftGrant[];
  /**
   * Present on a commission: a goal that only counts while the card is seated,
   * and a reward paid once when it is met. See `CommissionSpec`.
   */
  commission?: CommissionSpec;
  /** Hide this row from new offers and build lists. Version 270 removes
   * previously retired rows; this marker does not preserve old saves. */
  retired?: boolean;
  /**
   * **Dealt only from this age on** (the user, 2026-09-06: "the era 4 victory
   * cards are showing in the game at age 3, that's a bug, they should only
   * show upon reaching age 4").
   *
   * Governments carry no age gate (ruled), so a seat that climbs the tier
   * ladder quickly opens pool V in Æra III — and the four bead Orders, whose
   * whole text is the last age, were in its hand. This is the row's own gate,
   * read in `drawablePool` (the bag the draw deals from): the empire's
   * `highestAge` must reach it or the row is out of the bag. Absent is every
   * age. A row already held when the gate would have shut it keeps its chair —
   * the gate is on the deal, never on the holding — and `livePool`, the
   * government's whole shelf, stays ungated.
   */
  fromAge?: TechAge;
  /**
   * **Dealt only to a seat that holds a tended-work unlock** — the Expansionist
   * payoff cards marked "Needs tended land" on the deck's sheet. A tended-work
   * unlock is a charter naming an improvement row marked `tended`. Read in
   * `eligibleFor` (`statecraft/draft.ts`), so the gate is on the deal only: a
   * card already held keeps its chair.
   */
  needsTendedWork?: true;
  /**
   * **Dealt only to a seat that holds a card granting a levy**: the
   * Expansionist cards marked "Needs a levy" on the deck's sheet (the user's
   * ruling of 2026-10-16; Expansionist batch E1). A card grants a levy when one
   * of its `levy` effects names a use (`CardLevyEffect.use`); the card may sit
   * in a chair or wait in the collection. Read in `eligibleFor`
   * (`statecraft/draft.ts`), so the gate is on the deal only: a card already
   * held keeps its chair. `needsTendedWork`'s twin.
   */
  needsLevy?: true;
  /** Deal only if the seat owns a Scaler, even if it has never seated it. */
  needsScaler?: true;
  /**
   * **Not dealt to a seat that knows this technology** (Scientific batch S9,
   * The Great Instrument: "not dealt to a seat that knows Alchemy"). Read in
   * `eligibleFor` (`statecraft/draft.ts`), so the gate is on the deal only: a
   * card already held keeps its chair. `describeCard` prints it.
   */
  notDealtKnowing?: TechId;
}

/** The escalating meter, and the seal. Every number the ladder is made of. */
interface StatecraftMeterConfig {
  /** What the first draft of the game costs, in culture. */
  start: number;
  /** Each Reform multiplies the starting price of a draft by this. */
  step: number;
  /** Each draft bought in a tier adds this percentage of that tier's starting price. */
  growthPercent: number;
  /**
   * How long slotting an Order seals it. `metaRule` may rewrite this.
   *
   * **One number for every shelf**, and the Æra III fork of 2026-09-05 is why
   * that is written down rather than assumed: the fork's proposal was a longer
   * seal from Government III on (`docs/history/age-three.md` section 3) and the user
   * vetoed it the same day — *certain cards you want to slot in and out; that
   * should be part of the game's skill expression*. So a seal is a fixed price
   * for anticipating a posture (Entry XV), never a tax that climbs with the
   * ladder, and a per-pool table is a shape this file deliberately does not
   * have.
   */
  sealTurns: number;
  /**
   * How far a seat's tier may stand above its research age (the user,
   * 2026-12-26). At 1, a seat in Age II may Reform to Tier III and no further.
   */
  tiersAboveAge: number;
  /**
   * What it costs to open each tier, in culture, by the tier's number (the user,
   * 2026-12-26 and 2026-12-27). No hand is dealt for culture while a seat pays.
   * Tier 0 is where every seat starts, so its entry is 0 and is never asked.
   */
  upgradePrice: readonly number[];
}

/**
 * One tier: the chairs a government of that tier supplies. A seat moves up by a
 * Reform (`reformAt`, `statecraft/draft.ts`). See `StatecraftConfig.tierLadder`.
 */
interface TierRung {
  chairs: number;
}

interface StatecraftConfig {
  meter: StatecraftMeterConfig;
  /**
   * **How often each rung of `OrderDef.rarity` is dealt**, as probability
   * points over the rungs *present in a bag* — the design doc's rule 1, common
   * 60 · uncommon 30 · rare 10, renormalised when a rarity is absent.
   *
   * Points rather than per-card weights, and that is the whole difference from
   * the `rarityWeights` this replaced (D1a): a weight per card made a rarity's
   * share grow with how many cards of it the catalogue held, so a deck with
   * thirty commons and three rares dealt rares far more seldom than a deck with
   * ten and three. A target is a promise about the *hand* — one card in ten is
   * rare — kept whatever the shelf holds, which is the only reading a designer
   * can size a catalogue against. Read in one place (`rarityOdds`,
   * `statecraft/draft.ts`) and drawn in one (`drawRarityFirst`).
   */
  rarityOdds: Record<OrderRarity, number>;
  /**
   * **What a redraw costs when gold pays for it** — The Brokers' Redraw (batch
   * C3, ruled in `docs/flags.md` item (pppppp)).
   *
   * The faith ladder is unchanged and lives where it always did
   * (`rules.religion.reroll`, folded by `explainRerollCost`); this is the one
   * figure the gold arm adds, a multiple of whatever that ladder quotes. It is
   * here rather than beside the faith ladder because the ladder is a rule of the
   * draft and this is a card's price — a game with no such card never reads it.
   *
   * **Why the figure is three.** A hammer costs four gold or two faith
   * (`docs/flags.md` item (qqqqqq) 3), so one faith is worth two gold. Three
   * keeps gold at the same premium over that break-even (one and a half times)
   * that six gave when a hammer cost one faith. The user chose three on
   * 2026-10-12. One number, and turning it is the whole of retuning the card.
   */
  redraw: {
    /** The faith price times this, floored once, is the gold price. */
    goldMultiple: number;
  };
  // There is deliberately **no `offer` block**. How many cards a draft deals was
  // moved to `rules.offers` by the offer-size pass (Entry XXXI) and folded by
  // `explainOfferSize`, because a wonder, a belief or a great person may widen
  // it and one evaluator has to answer for all five kinds; the two numbers that
  // sat here were dead the day that landed, and a dead number in a data file is
  // a dial a designer will one day turn expecting something to happen.
  /**
   * **The six tiers**, one per band: the Chiefdom, the four government tiers and
   * Tier V, with 3, 5, 6, 8, 11 and 11 chairs. A government's chairs are the
   * figure on its own row (`slotCount`). `chairsAtTier` reads this list so that a
   * test can hold every row's figure to its tier.
   *
   * A seat moves from one tier to the next by a Reform, never by its draft count
   * (the user, 2026-12-23, `docs/plans/draft-reform-2026-12-23.md`). Until then a
   * tier opened at 4, 10, 18, 26 and 34 drafts.
   */
  tierLadder: TierRung[];
  governments: Record<GovernmentId, GovernmentDef>;
  doctrines: Record<DoctrineId, DoctrineDef>;
  orders: Record<OrderId, OrderDef>;
}

/** The six decks and their shared card file. */
type DeckFile = DeckId | 'common';

/** The deck files in fold order. `common` last. See `DeckFile`. */
export const DECK_FILES: readonly DeckFile[] = [...DECK_IDS, 'common'];

const DECK_FILE_JSON: Record<DeckFile, { orders: Record<string, unknown>; doctrines?: Record<string, unknown> }> = {
  dominion: dominionDeck,
  expansionist: expansionistDeck,
  commerce: commerceDeck,
  devotion: devotionDeck,
  scientific: scientificDeck,
  magisterial: magisterialDeck,
  common: commonDeck,
};

/** Combine deck rows and reject duplicate Order IDs. */
function foldOrders(): Record<string, unknown> {
  const folded: Record<string, unknown> = {};
  const from: Record<string, string> = {};
  const add = (file: string, rows: Record<string, unknown>): void => {
    for (const [id, row] of Object.entries(rows)) {
      if (Object.prototype.hasOwnProperty.call(folded, id)) {
        throw new Error(
          `Order "${id}" is written twice: in ${from[id]} and in ${file}. An id is one row.`,
        );
      }
      folded[id] = row;
      from[id] = file;
    }
  };
  for (const file of DECK_FILES) add(`data/decks/${file}.json`, DECK_FILE_JSON[file].orders);
  return folded;
}

/**
 * **The government tier that offers a Doctrine tier** (the user's pairing of
 * 2026-10-16): the Tier I governments offer the Tier I Doctrines, and so on.
 * 0 for a band no live government tier pairs with, which no adoption offers.
 * Read off the government rows in `statecraft.json`, because it is needed while
 * the table is still being folded, before `GOVERNMENT_TIERS` exists.
 */
export function governmentTierForDoctrineBand(band: number): number {
  const rows = Object.values(statecraftJson.governments) as { tier: number; retired?: boolean }[];
  return band >= 1 && rows.some((row) => row.retired !== true && row.tier === band) ? band : 0;
}

/** Combine Doctrine rows, reject duplicate IDs and derive the adoption tier from each band. */
function foldDoctrines(): Record<string, unknown> {
  const folded: Record<string, unknown> = {};
  const from: Record<string, string> = {};
  const add = (file: string, rows: Record<string, unknown>): void => {
    for (const [id, row] of Object.entries(rows)) {
      if (Object.prototype.hasOwnProperty.call(folded, id)) {
        throw new Error(
          `Doctrine "${id}" is written twice: in ${from[id]} and in ${file}. An id is one row.`,
        );
      }
      const def = row as { band?: number };
      folded[id] = { ...def, tier: governmentTierForDoctrineBand(def.band ?? 0) };
      from[id] = file;
    }
  };
  for (const file of DECK_FILES) add(`data/decks/${file}.json`, DECK_FILE_JSON[file].doctrines ?? {});
  return folded;
}

export const STATECRAFT = {
  ...statecraftJson,
  orders: foldOrders(),
  doctrines: foldDoctrines(),
} as unknown as StatecraftConfig;

/**
 * **The ids each deck file carries**, in that file's order — what the doc-sync
 * test reads a deck's table against, and what the register pins (every row in
 * `<deck>.json` names that deck in `decks`; a `common.json` row names none or
 * two).
 */
export const DECK_FILE_ORDERS: Readonly<Record<DeckFile, readonly OrderId[]>> = Object.fromEntries(
  DECK_FILES.map((file) => [file, Object.keys(DECK_FILE_JSON[file].orders) as OrderId[]]),
) as unknown as Record<DeckFile, readonly OrderId[]>;

/**
 * **The Doctrine ids each deck file carries**, in that file's order (batch
 * C3) — `DECK_FILE_ORDERS`' twin, for the sheet tests: a Doctrine with a data
 * row must match its sheet row.
 */
export const DECK_FILE_DOCTRINES: Readonly<Record<DeckFile, readonly DoctrineId[]>> = Object.fromEntries(
  DECK_FILES.map((file) => [file, Object.keys(DECK_FILE_JSON[file].doctrines ?? {}) as DoctrineId[]]),
) as unknown as Record<DeckFile, readonly DoctrineId[]>;

// --- ordered id lists -------------------------------------------------------

/**
 * Every id in **file order**, which is the order every draw, every sweep and
 * every screen walks them in.
 *
 * File order rather than sorted, for `DISCOVERY_IDS`' reason exactly: an outcome
 * that depends on an order must depend on an order the data itself carries, so a
 * designer reordering the JSON is making a decision rather than tripping over
 * one. `Object.keys` on an object literal is insertion order for string keys,
 * which is specified behaviour and stable across engines.
 */
export const GOVERNMENT_IDS = Object.keys(STATECRAFT.governments) as GovernmentId[];
export const DOCTRINE_IDS = Object.keys(STATECRAFT.doctrines) as DoctrineId[];
export const ORDER_IDS = Object.keys(STATECRAFT.orders) as OrderId[];

/**
 * The cards written for the small playtest set (`data/smallSet.json`).
 * They are kept out of `STATECRAFT.orders` and `ORDER_IDS`, so the full game,
 * its deck sheets and its tests do not see them. Only a game with
 * `GameConfig.smallDecks` deals them (`deckPoolOf` in `statecraft/draft.ts`).
 * `orderDef` and `isOrderId` answer for them, so a held one works as any card.
 */
const SMALL_SET_ORDERS = smallSetDeck.orders as unknown as Record<string, OrderDef>;
for (const id of Object.keys(SMALL_SET_ORDERS)) {
  if (Object.prototype.hasOwnProperty.call(STATECRAFT.orders, id)) {
    throw new Error(`Order "${id}" is in data/smallSet.json and in a deck file. An id is one row.`);
  }
}
export const SMALL_SET_ORDER_IDS = Object.keys(SMALL_SET_ORDERS) as OrderId[];

/** The government every game opens under. The tier-0 row, by definition. */
export const STARTING_GOVERNMENT: GovernmentId =
  GOVERNMENT_IDS.find((id) => STATECRAFT.governments[id]!.tier === 0) ?? GOVERNMENT_IDS[0]!;

// --- lookups ----------------------------------------------------------------

export function isGovernmentId(value: unknown): value is GovernmentId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(STATECRAFT.governments, value);
}

export function isDoctrineId(value: unknown): value is DoctrineId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(STATECRAFT.doctrines, value);
}

export function isOrderId(value: unknown): value is OrderId {
  return (
    typeof value === 'string' &&
    (Object.prototype.hasOwnProperty.call(STATECRAFT.orders, value) ||
      Object.prototype.hasOwnProperty.call(SMALL_SET_ORDERS, value))
  );
}

export function governmentDef(id: GovernmentId): GovernmentDef {
  const def = STATECRAFT.governments[id];
  if (!def) throw new Error(`Unknown government "${String(id)}"`);
  return def;
}

export function doctrineDef(id: DoctrineId): DoctrineDef {
  const def = STATECRAFT.doctrines[id];
  if (!def) throw new Error(`Unknown doctrine "${String(id)}"`);
  return def;
}

export function orderDef(id: OrderId): OrderDef {
  const def = STATECRAFT.orders[id] ?? SMALL_SET_ORDERS[id];
  if (!def) throw new Error(`Unknown order "${String(id)}"`);
  return def;
}

/**
 * Any of **Statecraft's own three** classes by id.
 *
 * Deliberately not the five-class lookup: `CardId` also spans beliefs and rites
 * (ledger Entry XXVIII), and this file may not import `religionData.ts` at
 * runtime — the two are type-only in both directions, which is what keeps a type
 * cycle from becoming a runtime one. The lookup that answers for all five is
 * `anyCardDef` in `statecraft.ts`, beside the evaluator that needs it, and any
 * surface that can be handed a belief must use that one.
 */
export function cardDef(id: CardId): CardDefBase {
  if (isOrderId(id)) return orderDef(id);
  if (isDoctrineId(id)) return doctrineDef(id);
  if (isGovernmentId(id)) return governmentDef(id);
  throw new Error(`Unknown card "${String(id)}"`);
}

/**
 * A Statecraft card's name, or the raw id when nothing here knows it — which
 * includes every belief and every rite — `anyCardDef` in `statecraft.ts` is the
 * lookup that spans all five classes. See `cardDef` above.
 */
export function cardName(id: CardId): string {
  if (isOrderId(id) || isDoctrineId(id) || isGovernmentId(id)) return cardDef(id).name;
  return String(id);
}

/**
 * The Doctrines offered at one adoption tier, in file order — **retired and
 * deferred rows excluded**. Never tier 0. Every deck's Doctrines are here; the
 * offer narrows them to the seat's own decks (`drawDoctrineOffer`).
 *
 * `poolOrders`' opposite number, and the one reader of `DoctrineDef.retired`
 * for the same reason: every draw and every screen that lists a tier comes
 * through here, so a row taken out is out of all of them at once and still
 * readable by a save that holds it.
 */
export function poolDoctrines(tier: number): DoctrineId[] {
  if (tier <= 0) return [];
  return DOCTRINE_IDS.filter((id) => {
    const def = doctrineDef(id);
    return def.tier === tier && def.retired !== true && def.deferred === undefined;
  });
}

/**
 * The tiers that have a government to offer, ascending: 1 to 4, read off the
 * rows. The number is the seat's tier (`PlayerStatecraft.tier`), so an Order
 * tier opens with the government of the same number. Retired rows are left out.
 */
export const GOVERNMENT_TIERS: readonly number[] = [
  ...new Set(
    GOVERNMENT_IDS.filter((id) => governmentDef(id).retired !== true)
      .map((id) => governmentDef(id).tier)
      .filter((tier) => tier > 0),
  ),
].sort((a, b) => a - b);

/**
 * The fixed triple offered at a tier, in file order — **retired rows
 * excluded**, which is what keeps the tier-38 governments off every offer.
 * Deterministic — never rolled.
 */
export function governmentsAtTier(tier: number): GovernmentId[] {
  return GOVERNMENT_IDS.filter(
    (id) => governmentDef(id).tier === tier && governmentDef(id).retired !== true,
  );
}

/**
 * **How many chairs of each type a government opens** (batch C2): the row's
 * `chairMix`, or every chair a Wildcard chair for a row with no mix (a retired
 * row). The four counts add up to `slotCount`.
 *
 * The mix is read as written and never trimmed to `chairs`;
 * `test/sim/statecraft.test.ts` pins that the two agree, so a row edited in one
 * field and not the other fails the build rather than seating a council of the
 * wrong size.
 */
export function slotSpread(id: GovernmentId): ChairMix {
  const mix = governmentDef(id).chairMix;
  if (mix === undefined) return { military: 0, economic: 0, civic: 0, wildcard: slotCount(id) };
  const spread = { military: 0, economic: 0, civic: 0, wildcard: 0 };
  for (const type of CHAIR_TYPES) spread[type] = Math.max(0, Math.floor(mix[type] ?? 0));
  return spread;
}

/**
 * **The chairs a government lays out**: one entry per chair, grouped by type in
 * `CHAIR_TYPES` order — Military, Economic, Civic, then Wildcard.
 *
 * A flat array, because the state stores what is *in* each chair by index and
 * an index has to mean the same thing in every reading of it (the slot-order
 * contract on `slotTypesOf`). Wildcard last, so the chairs a law adds on top
 * (`chairCount`, all of them Wildcard chairs) extend the Wildcard run rather
 * than splitting it.
 */
export function slotLayout(id: GovernmentId): ChairType[] {
  const spread = slotSpread(id);
  const layout: ChairType[] = [];
  for (const type of CHAIR_TYPES) {
    for (let i = 0; i < spread[type]; i++) layout.push(type);
  }
  return layout;
}

/** How many chairs a government supplies. The row's own figure, floored at nought. */
export function slotCount(id: GovernmentId): number {
  return Math.max(0, Math.floor(governmentDef(id).chairs));
}

/**
 * **Does an Order fit a chair of this type?** The fit rule of batch C2
 * (`docs/plans/chairs-build.md`, ruled by the user 2026-10-16):
 *
 *   · a **Wildcard chair** takes any card;
 *   · a **Military, Economic or Civic chair** takes a card of its own type, or
 *     an unsorted card (`orderType` answers `'unsorted'` for a deck not sorted
 *     yet, and such a card fits any chair so the other decks play as before);
 *   · a **Wildcard card** therefore fits only a Wildcard chair.
 *
 * The one statement of the plain rule. Since Magisterial batch MG12 a seat's
 * own council can widen it: while The Mixed Constitution sits in a chair,
 * every card of that seat fits every chair. So every reader of a seat's chairs
 * asks `chairFitFor` (`statecraft/council.ts`), which answers this function or
 * the wider fit. Outside the fit's own module, two readers ask this function
 * directly: the flair gallery, whose sample cards have no seat behind them,
 * and the council screen's staging, which orders a batch by the plain rule
 * (`diff`, `src/ui/statecraftStaging.ts`).
 */
export function orderFitsSlot(order: OrderId, chair: ChairType): boolean {
  if (chair === 'wildcard') return true;
  const type = orderType(order);
  return type === 'unsorted' || type === chair;
}

/**
 * **A fit rule, as a function**: does this card fit a chair of this type?
 * `orderFitsSlot` is the plain one. `chairFitFor` (`statecraft/council.ts`)
 * answers the one a seat's council grants now, read once, so a caller that
 * asks about many cards and chairs reads the seat's law once.
 */
export type ChairFit = (order: OrderId, chair: ChairType) => boolean;

/**
 * **The type a seated Order counts as** for the cards that count the council by
 * type (`slottedOrdersOfSlot`): the card's own type, or, for an unsorted card,
 * the type of the chair it sits in, a Wildcard chair included.
 *
 * The second half is batch C2's interim rule (`docs/plans/chairs-build.md`),
 * in the spirit of the user's *"assign everything as a wildcard slot until we
 * get to them"*: until every deck is sorted, a Commerce card in an Economic
 * chair still counts for the Merchant League, and one in a Wildcard chair
 * counts as a Wildcard Order for the Assembly Hall (a Magisterial building that
 * pays per Wildcard Order). The first draft of the rule counted an unsorted
 * card in a Wildcard chair as no type, which left the Assembly Hall paying
 * nothing for the decks not sorted yet; the spec dropped that on 2026-10-16.
 */
export function countedTypeOf(order: OrderId, chair: ChairType): ChairType {
  const type = orderType(order);
  return type === 'unsorted' ? chair : type;
}

/**
 * **A card's type**: the row's `type`, or `'unsorted'` when the row carries
 * none. The one reading of `OrderDef.type`, so every reader (the card faces,
 * the chairs, the counts) gets the same answer for a row without one.
 *
 * Never the row's old `slot`: a retired row's office is history the Compendium
 * prints, and a row with no type must stay unsorted rather than read as
 * Wildcard. See `CardTypeReading`.
 */
export function orderType(order: OrderId): CardTypeReading {
  return orderDef(order).type ?? 'unsorted';
}

// --- the decks ---------------------------------------------------------------

/** The tiers in order. See `StatecraftConfig.tierLadder`. */
export const TIER_LADDER: readonly TierRung[] = STATECRAFT.tierLadder.map((rung) => ({
  chairs: Math.max(0, Math.floor(rung.chairs)),
}));

/** The chairs a government of this tier supplies. */
export function chairsAtTier(tier: number): number {
  return TIER_LADDER[tier]?.chairs ?? 0;
}

/** Is this row a charter — drafted for its grant, never seated? */
export function isCharter(id: OrderId): boolean {
  return orderDef(id).charter !== undefined;
}

// --- the card keywords ----------------------------------------------------------

/**
 * **The four keywords an Order can carry** (batch DS8,
 * `docs/plans/deck-simplification-2026-11-10.md`, "Keywords"). The card face
 * prints the keyword, and the keyword's tooltip states the rule that the card's
 * own sentence used to repeat.
 */
export type OrderKeyword = 'commission' | 'charter' | 'scaler' | 'boon';

/** The keywords in the order the Compendium lists them. */
export const ORDER_KEYWORDS: readonly OrderKeyword[] = ['commission', 'charter', 'scaler', 'boon'];

/**
 * **Every keyword a card face can print**: the four an Order can carry, and the
 * one a belief can carry (Faith house, batch B1; `BeliefKeyword`,
 * `religionData.ts`). The describers print one as a card's first clause, and
 * the interface gives each the same tooltip and Compendium page.
 */
export type CardKeyword = OrderKeyword | BeliefKeyword;

/** A Scaler's line: a `pays` row that counts what the card has watched happen. */
function isTallyLine(effect: CardEffect): effect is CardPaysEffect {
  return effect.kind === 'pays' && effect.basis === 'count' && effect.count === 'tally';
}

/**
 * **Which keyword this row carries**, or `null` for a plain card.
 *
 * Read from the row's own data, never from its name or its `text`:
 *
 *   - `commission`: the row has a goal and a reward (`OrderDef.commission`);
 *   - `charter`: the row takes no chair and opens a thing (`OrderDef.charter`);
 *   - `boon`: the row's whole effect is a grant paid when it is drafted
 *     (`OrderDef.onDraft`, with no effects and no grant on seating);
 *   - `scaler`: the row gains a stored amount each time a moment happens while
 *     it is seated (a `pays` line with `count: 'tally'`).
 *
 * No live row matches two of these. If one did, the first in the list wins.
 * Doctrines and governments carry no keyword: none of them has any of these
 * four shapes.
 */
export function orderKeyword(id: OrderId): OrderKeyword | null {
  const def = orderDef(id);
  if (def.commission !== undefined) return 'commission';
  if (def.charter !== undefined) return 'charter';
  if ((def.onDraft?.length ?? 0) > 0 && def.effects.length === 0 && (def.onSlot?.length ?? 0) === 0) {
    return 'boon';
  }
  if (def.effects.some(isTallyLine)) return 'scaler';
  return null;
}

/**
 * Is this row a Boon: paid once when it is drafted, and never seated? Since
 * batch DS8 the chair refuses it (`slotOrderError`), so the game agrees with
 * the keyword's rule that a Boon needs no chair.
 */
export function isBoon(id: OrderId): boolean {
  return orderKeyword(id) === 'boon';
}

/** One voice a Scaler gains: the counted line, and what the card gives before its first gain. */
export interface ScalerPart {
  /** The `pays` line with `count: 'tally'`. Its `to`, `amount`, `per` and `max` are the gain. */
  readonly line: CardPaysEffect;
  /**
   * The value before the first gain: the figure a flat line of the same card pays
   * in the same voice and the same place. Nought when the card has no such line.
   */
  readonly start: number;
}

/** A Scaler's rows, read once for the describer and for the figure on the face. */
export interface ScalerShape {
  readonly parts: readonly ScalerPart[];
  /**
   * The indices in `effects` that the parts cover: the counted lines and the flat
   * lines that are only their starting values. The describer prints these as one
   * sentence, and every other row of the card in its own words.
   */
  readonly rows: readonly number[];
}

/** Are two optional row fields the same, compared as plain data? */
function sameField(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * **The parts of a Scaler**, read off its effects (batch DS8). Empty for a row
 * with no counted line.
 *
 * A flat `pays` line is a starting value when it pays only voices that a counted
 * line of the same card gains, in the same place (`where` and `scope`), and
 * carries nothing else. The Gathering Host's "+2 science, +2 culture" is the
 * value its figure shows before the first military unit is gained. A flat line
 * that does anything more stays a sentence of its own.
 */
export function scalerShape(effects: readonly CardEffect[]): ScalerShape {
  const tallies: { line: CardPaysEffect; at: number }[] = [];
  effects.forEach((effect, at) => {
    if (isTallyLine(effect)) tallies.push({ line: effect, at });
  });
  if (tallies.length === 0) return { parts: [], rows: [] };
  const starts = new Map<CardPaysEffect, number>();
  const rows = tallies.map((tally) => tally.at);
  const VOICE_KEYS: readonly CityYieldKey[] = ['food', 'production', 'gold', 'science', 'culture', 'faith'];
  const ALLOWED = new Set<string>(['kind', 'where', 'basis', 'scope', ...VOICE_KEYS]);
  effects.forEach((effect, at) => {
    if (effect.kind !== 'pays' || (effect.basis ?? 'flat') !== 'flat') return;
    if (Object.keys(effect).some((key) => !ALLOWED.has(key))) return;
    const paid = VOICE_KEYS.filter((voice) => (effect[voice] ?? 0) !== 0);
    if (paid.length === 0) return;
    const matched = paid.map((voice) =>
      tallies.find(
        (tally) =>
          tally.line.to === voice &&
          tally.line.where === effect.where &&
          sameField(tally.line.scope, effect.scope) &&
          !starts.has(tally.line),
      ),
    );
    if (matched.some((tally) => tally === undefined)) return;
    paid.forEach((voice, index) => starts.set(matched[index]!.line, effect[voice] ?? 0));
    rows.push(at);
  });
  return {
    parts: tallies.map((tally) => ({ line: tally.line, start: starts.get(tally.line) ?? 0 })),
    rows: rows.sort((a, b) => a - b),
  };
}

/** A charter can open one work or a pair of works. */
export function charterImprovements(charter: CharterSpec | undefined): readonly ImprovementId[] {
  if (charter?.unlocks.improvements) return charter.unlocks.improvements;
  return charter?.unlocks.improvement ? [charter.unlocks.improvement] : [];
}

/** Only active charters appear in the build refusal and Compendium. */
export function charterThatOpensImprovement(improvement: ImprovementId): OrderId | null {
  for (const id of ORDER_IDS) {
    const def = orderDef(id);
    if (def.retired === true) continue;
    if (charterImprovements(def.charter).includes(improvement)) return id;
  }
  return null;
}

/**
 * **Is this row on any shelf at all?** The one reading of what keeps a row out
 * of every pool, so the three reasons are stated once:
 *
 *   · **retired** — withdrawn, kept for saves and the Compendium (the rule
 *     `OrderDef.retired` states, and every pre-rework row carries it);
 *   · **deferred whole** — a row with a `deferred` sentence and nothing to
 *     slot: no effects and no charter. D1b's convention for a card whose text
 *     needs a shape that does not exist yet: in the data, in the Compendium,
 *     in no pool. A row with effects *and* a deferred half is dealt — the half
 *     that is built is a card.
 *
 * A charter with no effects is dealt: its grant is the whole of the card — but
 * only while the grant names something that exists. **A deferred charter is not
 * dealt** (the D1b audit, `docs/plans/decks-shape-audit.md` "A deferred charter
 * is still dealt"): a charter whose building, technology or rites have not been
 * drawn up yet carries a `deferred` sentence and no effects, and dealing it
 * would seat nothing and write a dead id onto the player's `charteredBuildings`.
 * Two D1b agents worked around it by marking those rows `retired`, which lied
 * about *why* they are off the shelf — a retired row is one the design withdrew,
 * a deferred row is one the design is waiting for. The clause is the honest fix,
 * and it is stated here rather than at the draw so that the Compendium, the
 * doc-sync and the pool all read one answer.
 */
export function orderIsDealt(id: OrderId): boolean {
  const def = orderDef(id);
  if (def.retired === true) return false;
  // A commission's goal and reward are the whole card, as a charter's grant is.
  if (def.commission !== undefined) return def.deferred === undefined;
  if (def.effects.length === 0 && def.charter === undefined && def.onDraft === undefined) {
    return false;
  }
  if (def.effects.length === 0 && def.deferred !== undefined) return false;
  return true;
}

/**
 * **Every dealt row that this set of decks may draw**, in file order — the seat
 * pool's shape without a seat: a generic row (no membership) for everyone, a
 * single or cross-type row when *any* of its decks is held. `deckPoolOf` in
 * `statecraft/draft.ts` asks this of `Player.decks`; the tests and the
 * Compendium ask it of a deck list of their own.
 */
export function smallSetOrdersForDecks(decks: readonly DeckId[]): OrderId[] {
  return SMALL_SET_ORDER_IDS.filter((id) => {
    // A small-set card that was cut keeps its row, marked retired, so a save
    // that holds it still loads. It is not dealt.
    if (!orderIsDealt(id)) return false;
    const home = orderDef(id).decks;
    return home.length === 0 || home.some((deck) => decks.includes(deck));
  });
}

export function ordersForDecks(decks: readonly DeckId[]): OrderId[] {
  return ORDER_IDS.filter((id) => {
    if (!orderIsDealt(id)) return false;
    const home = orderDef(id).decks;
    if (home.length === 0) return true;
    return home.some((deck) => decks.includes(deck));
  });
}

/**
 * **The technologies a charter names**, in file order — the set the research
 * gate asks about (`researchError`, `tech.ts`). Derived from the card rows
 * rather than marked on the tech rows, so a chartered technology is a fact
 * about the charter that opens it and a tech row needs no second flag: a node
 * named here is researchable by a seat whose `charteredTechs` names it and by
 * nobody else, however the tree places it.
 *
 * **A retired row names nothing** (Scientific batch S0). The Metallurgists' and
 * Naturalists' Charters were cut and name technologies the tree will never
 * hold, so a retired charter is left out of the list. `TechDef.charter` marks
 * the same rows on the tech side, and `test/sim/charterTechs.test.ts` checks
 * that the two agree.
 */
export function charteredTechIds(): TechId[] {
  const techs: TechId[] = [];
  // A charter that only the small set deals names its technology too.
  for (const id of [...ORDER_IDS, ...SMALL_SET_ORDER_IDS]) {
    if (orderDef(id).retired === true) continue;
    const tech = orderDef(id).charter?.unlocks.tech;
    if (tech !== undefined && !techs.includes(tech)) techs.push(tech);
  }
  return techs;
}

/** Is this technology one only a charter opens? See `charteredTechIds`. */
export function techIsChartered(tech: TechId): boolean {
  return charteredTechIds().includes(tech);
}

/**
 * The active charter that opens an improvement, or null for an ordinary work.
 *
 * A work only a small-set card opens (the Expansionist build of 2026-12-18:
 * the mill pond) names that card, so a refusal in the small game names the
 * card to draft. The full decks are asked first, so a work both open keeps the
 * full deck's card. A small-set card has no Compendium page, so the
 * Compendium prints its name without a keyword ref.
 */
export function cardThatOpensImprovement(improvement: ImprovementId): OrderId | null {
  const charter = charterThatOpensImprovement(improvement);
  if (charter !== null) return charter;
  for (const id of SMALL_SET_ORDER_IDS) {
    const def = orderDef(id);
    if (def.retired === true) continue;
    if (charterImprovements(def.charter).includes(improvement)) return id;
  }
  return null;
}

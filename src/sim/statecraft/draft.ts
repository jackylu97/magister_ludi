/**
 * **The draft** — the ladder, the pools, the offers, the rerolls and the
 * governments. The chairs and the slots are in `council.ts`.
 *
 * Culture fills a meter, and each fill deals an Order hand. The seat takes a
 * card, passes, or Reforms: a Reform gives up the hand, offers the next tier's
 * governments and makes later drafts dearer. Adopting swaps the chairs, re-seats the cards that fit the new ones,
 * lifts every seal and opens a Doctrine offer of
 * the government's tier from the seat's decks. All of it is `state.rng` at the
 * moment an offer opens, an ordinary command to spend it, and both halves in
 * the log — `discoveries.ts`' shape inherited rather than re-invented.
 *
 * Split out of `statecraft.ts` in batch E3b (`docs/flags.md` item pp,
 * `docs/audit/evaluations.md` §4b step 9). It reads `evaluator.ts` for the
 * offers a card opens; the evaluator reads it
 * back for what a seat holds — a function-level cycle, the documented kind
 * (CLAUDE.md), and `test/mapgen/moduleCycles.test.ts` loads both first in turn.
 * `../statecraft.ts` re-exports it, so no import path in the tree changed.
 */

import { greatWorkOpen } from '../greatWorkGate';
import { humanOrderRarity } from '../difficulty';

import type { AgeTally, CardNews, CardPayout, PaidRow } from '../cardPayouts';
import { settleCardPayouts } from '../cardPayouts';
import type { CityYields } from '../cities';
import { nextFloat } from '../rng';
import { RULES } from '../rulesData';
import {
  type GameState,
  type Player,
  capitalCityOf,
  playerById,
  realPlayers,
} from '../state';
// The payment when a card is drafted, and since Magisterial batch MG7 when a
// government is adopted. Called inside a function only, so the
// import cycle through `cities.ts` stays a function-level one
// (`test/mapgen/moduleCycles.test.ts`).
import { openWaitingDoctrineOffer, payOccasionRiders } from '../cities';
import {
  type Band,
  type ChairType,
  type CardId,
  type DeckId,
  type DoctrineId,
  type GovernmentId,
  type OrderId,
  type OrderRarity,
  type CommissionFigure,
  type CommissionGoal,
  type TallyFacts,
  type TallyOccasion,
  GOVERNMENT_TIERS,
  ORDER_IDS,
  SMALL_SET_ORDER_IDS,
  smallSetOrdersForDecks,
  STARTING_GOVERNMENT,
  STATECRAFT,
  LAST_BAND,
  doctrineDef,
  governmentDef,
  governmentsAtTier,
  isDoctrineId,
  isGovernmentId,
  isOrderId,
  orderDef,
  orderIsDealt,
  orderKeyword,
  ordersForDecks,
  poolDoctrines,
  slotCount,
  slotLayout,
} from '../statecraftData';
import { awardOccasion } from '../triumphs';
import { type TechAge, highestAge } from '../techData';
import {
  cardActionRule,
  cardOfferRule,
  cardPicksPerHand,
  cardRareWeight,
  cardRarityPoints,
  cardRulePercent,
  cityScopeAdmits,
  countOf,
  effectsOfKind,
  forgetTheLaw,
  heldReligions,
  helpings,
  holdsLevyGrant,
  holdsTendedUnlock,
  scalerCountsFor,
} from './evaluator';
// The council (`council.ts`), which an adoption seats again. That file imports
// this one back, and these names are used only inside `adoptGovernmentAt`.
import { chairLayoutUnder, rememberChairLayout, chairFitFor, refitSlots, reseatCouncil, settleCouncilFit } from './council';
import { bumpEconomy } from '../slate';

const METER = STATECRAFT.meter;

/** The last tier that has governments. Tier V has none and keeps this tier's price. */
const LAST_GOVERNMENT_TIER = GOVERNMENT_TIERS[GOVERNMENT_TIERS.length - 1] ?? 0;

// --- the ladder's arithmetic ------------------------------------------------

/**
 * What a draft costs, in culture: `picks` is the number of hands already bought
 * in this tier, so the first hand of a tier is `draftCost(tier, 0)`.
 *
 * Two curves (the user, 2026-12-23, `docs/plans/draft-reform-2026-12-23.md`):
 * the price rises slowly inside a tier, and each Reform multiplies it. So a seat
 * that Reforms too early cannot afford the next hand. Opening a tier also has a
 * price of its own (`deckUpgradePrice`).
 *
 * Tier V keeps the Tier IV price, because the last Reform is the culture route
 * into the last age and brings no chairs.
 *
 * It never reads the number of towns: authority is the only cost that grows
 * with the size of an empire.
 */
export function draftCost(tier: number, picks: number): number {
  const priced = Math.min(Math.max(0, Math.floor(tier)), LAST_GOVERNMENT_TIER);
  const bought = Math.max(0, Math.floor(picks));
  return Math.round((METER.start * METER.step ** priced * (100 + METER.growthPercent * bought)) / 100);
}

/**
 * **What a draft costs this empire, in culture**, with its cards' discounts:
 * every `draftCost` rule its cards carry (The Open Door). The percentages add
 * together first, and the price is taken once and rounded down. A price never
 * goes below nothing.
 *
 * `tier` and `picks` default to the seat's own, so the default is the price of
 * the next hand. A caller that plans ahead passes other values.
 *
 * This is the one reader of the rule. Every place that charges, prints or
 * plans the price of a hand asks it here: `planDraft`, a Reform with no hand on
 * the table, the top bar, the empire drawer, the Council screen and the bots.
 */
export function draftCostFor(
  state: GameState,
  player: Player,
  tier: number = player.statecraft.tier,
  picks: number = player.statecraft.tierPicks,
): number {
  const base = draftCost(tier, picks);
  let percent = 0;
  for (const line of cardRulePercent(state, player.id, 'draftCost')) percent += line.percent;
  if (percent === 0) return base;
  return Math.max(0, Math.floor((base * (100 + percent)) / 100));
}

/** What this player's next draft costs, discounts included. See `draftCostFor`. */
export function nextDraftCost(state: GameState, player: Player): number {
  return draftCostFor(state, player);
}

// --- rarity ----------------------------------------------------------------

/** The three rarities, weakest first: the order the odds are read in. */
export const RARITIES: readonly OrderRarity[] = ['common', 'uncommon', 'rare'];

/**
 * **The odds of each rarity**, in points (`rarityOdds` in
 * `data/statecraft.json`, or the seat's own `base` from the difficulty).
 *
 * These are points and not probabilities, because a bag may hold no card of
 * one rarity. Each reader spreads the points over the rarities the bag holds.
 *
 * `rarePercent` (batch DT10, The Jinshi; `cardRareWeight`) raises the rare
 * points, and 100 doubles them. The three may then sum to more than the
 * table's hundred, which is safe because every reader divides by the sum.
 *
 * A passed hand once moved points from common to the other two. Passing was
 * removed on 2026-12-23, when Reform became the second answer to a hand.
 */
export function rarityOdds(rarePercent = 0, base = STATECRAFT.rarityOdds): Record<OrderRarity, number> {
  return {
    common: Math.max(0, base.common ?? 0),
    uncommon: Math.max(0, base.uncommon ?? 0),
    rare: Math.max(0, base.rare ?? 0) * Math.max(0, 1 + rarePercent / 100),
  };
}

/**
 * **The odds table an Order hand of this seat is dealt from**: the seat's own
 * table (the difficulty's for a human, or `rarityOdds`) with the points its cards
 * add (`cardRarityPoints`, Officials by Merit). The deal and the bots all pass
 * this as the `base` of `rarityOdds`. The Cabinet of Curiosities' card is not a
 * hand, so it does not read the points.
 *
 * `points` is a parameter so that the bots can price a row they do not hold.
 */
export function orderRarityBase(
  state: GameState,
  player: Player,
  points: Record<OrderRarity, number> = cardRarityPoints(state, player.id),
): Record<OrderRarity, number> {
  const base = humanOrderRarity(state, player) ?? STATECRAFT.rarityOdds;
  return {
    common: Math.max(0, base.common + points.common),
    uncommon: Math.max(0, base.uncommon + points.uncommon),
    rare: Math.max(0, base.rare + points.rare),
  };
}

/**
 * **The chance each card in a bag has of being the one dealt**, under the
 * rarity-first draw — the distribution `drawRarityFirst` samples from, written
 * out so the bot's expectation (`expectedBestOrder`, `ai/value.ts`) and the
 * tests read the same arithmetic the draw performs rather than a second copy.
 *
 * A rung's points are renormalised over the rungs the bag holds, and a rung's
 * share is split evenly over its cards. An empty bag is an empty list. A bag
 * whose every rung weighs nothing (a table retuned to nought) is dealt
 * uniformly, which is `drawRarityFirst`'s own fallback.
 */
export function rarityFirstOdds(
  bag: readonly OrderId[],
  rarePercent = 0,
  base = STATECRAFT.rarityOdds,
): { id: OrderId; chance: number }[] {
  if (bag.length === 0) return [];
  const odds = rarityOdds(rarePercent, base);
  const counts: Record<OrderRarity, number> = { common: 0, uncommon: 0, rare: 0 };
  for (const id of bag) counts[orderDef(id).rarity] += 1;
  let total = 0;
  for (const rarity of RARITIES) if (counts[rarity] > 0) total += odds[rarity];
  return bag.map((id) => {
    const rarity = orderDef(id).rarity;
    const chance = total <= 0 ? 1 / bag.length : odds[rarity] / total / counts[rarity];
    return { id, chance };
  });
}

// --- what a player holds ----------------------------------------------------

/**
 * An Order in a slot, and the turn from which it may be taken out again.
 *
 * The seal is stored as an **absolute turn**, not a countdown, and that is
 * deliberate: a countdown is state that has to be ticked, and a phase that ticks
 * it is a phase that can be skipped, run twice, or run in the wrong order. A
 * turn number is compared instead of maintained, so "sealed for 3" is a
 * subtraction the interface does and the simulation never has to remember.
 */
export interface SlottedOrder {
  card: OrderId;
  /** `state.turn >= sealedUntil` means it is free to move. */
  sealedUntil: number;
  /**
   * **When this chair's periodic boon next comes round**, absolute, or absent
   * because the card in it has no clock (which is every card in the table today).
   *
   * `sealedUntil`'s discipline at a different cadence and for its reason exactly:
   * a countdown is state a phase has to tick, and a phase that ticks it is a
   * phase that can be skipped, run twice, or run in the wrong order. See
   * `CardPeriodicEffect` for the stamping rule and `runPeriodicBoons` for the one
   * place either field is written.
   *
   * It lives on the **chair** rather than on the owned card, unlike
   * `PlayerStatecraft.tallies`, and that is the ruled reading: a card taken out
   * of its chair loses its clock, because the bench is never productive.
   */
  nextFiresTurn?: number;
  /**
   * The **period the stamp above was made under**, so a shortener slotted or
   * unslotted since can move the stamp by exactly the difference.
   *
   * Written beside `nextFiresTurn` and never without it. It is the only thing
   * that lets the phase notice a clock that changed between two firings, which is
   * what keeps the re-stamping rule out of the reducer: the one moment anything
   * fires is the one moment anything has to be re-stamped.
   */
  firePeriod?: number;
  /**
   * Each Order draft reroll adds one to every occupied chair. A missing count
   * means zero. `rerollsWhileSlotted` reads this count for the seated card.
   */
  rerollsSeen?: number;
}

/**
 * A draft: the cards dealt, and nothing else.
 *
 * The options are an ordered list and a pick is an **index**, never an id —
 * `DiscoveryOffer`'s rule, and here for its reason: an index can only ever name
 * something the player was actually dealt.
 *
 * The other answer to a hand is a Reform (`reformAt`), which is a command of its
 * own and not an index. There is no way to pass on a whole hand: the user removed
 * Pass on 2026-12-23, because Reform does the same job. A hand that already gave
 * one of two cards can be left (`passOrderHand`, The Estates General).
 */
export interface OrderOffer {
  /** The new cards, in draw order. */
  options: OrderId[];
  /**
   * **This hand has already had its free redraw** — the Rihla's stamp (batch
   * L6a, `CardActionRule` `rerollOffers`). Presence is the state and it dies
   * with the offer, which is what makes the waiver one per *draft* rather than
   * one per game; a seat without the rule never writes it.
   */
  rerolled?: true;
  /** A new draft starts at the base price. Only paid rerolls raise it. */
  paidRerolls?: number;
  /**
   * **The culture this seat paid for the hand** (Magisterial batch MG5; the
   * triage's reading 11): the price `settleDraft` took from the pool, after
   * any discount (`draftCostFor`). Written when a bought hand is dealt, and
   * kept by a reroll (`settleReroll`), so a redrawn hand keeps the price of
   * the hand it replaced. Absent on a free hand (`openFreeDraft`), which cost
   * nothing. A pick hands it to `payCardDrafted` as the moment's `handPrice`
   * fact, so The Accessions Register pays from it.
   */
  price?: number;
  /**
   * **The cards still to take from this hand** (The Estates General,
   * `cardPicksPerHand`). Written by the first pick, when the hand stays open,
   * and kept by a reroll. Absent on a hand that nobody has picked from.
   */
  picksLeft?: number;
}

/**
 * **What one position of a Doctrine offer is dealt from**: a Doctrine of one
 * named deck, or a Doctrine of any deck the seat holds (`either`). An Order hand
 * has no positions: all its cards come from one pool (`drawOrderOptions`).
 */
export type DoctrinePosition = { kind: 'deck'; deck: DeckId } | { kind: 'either' };

/**
 * One growing card's counter: what it is counting for, and how much.
 *
 * `count` is deliberately **raw** — the occasions themselves, or in The Almoners'
 * Book's case the coin itself — and never the helpings it works out to. The
 * card's own `per` does the dividing when the line is read (`helpings`), so a
 * remainder is kept by the counter rather than rounded away an occasion at a
 * time: four hundred gold spent in four purchases of a hundred pays the same as
 * one purchase of four hundred, which is the only reading a player can check.
 */
export interface OrderTally {
  card: OrderId;
  count: number;
  /**
   * **What a commission's counted goal counted** (Dominion batch D6), kept so
   * the reward can read it (`CommissionReward.fromGoal`, `building`). Only the
   * moments up to the goal's count are kept, so the figures are those of the
   * moments that met the goal:
   *
   *   · `people`: the citizens of the towns counted, as each stood before it
   *     changed hands (Take the City, The Grand Campaign);
   *   · `wonders`: the world wonders in them (The Captured Marvel);
   *   · `town`: the last town counted, which is the one that met the goal
   *     (Take the City's Barracks).
   *
   * Absent on every tally a commission does not keep, and on a commission
   * whose moments carry no town.
   */
  people?: number;
  wonders?: number;
  town?: number;
  /**
   * The Orders this tally has counted, in the order it counted them, on a card
   * that counts each Order once (`CardPaysEffect.eachOrderOnce`, The Changing
   * Council). Absent on every other tally.
   */
  seen?: OrderId[];
}

/**
 * **What one card has paid this empire, voice by voice, since it first paid
 * anything** — the lifetime tally (`docs/flags.md` (bbbbbb), batch S2).
 *
 * `OrderTally`'s twin and its opposite in what it counts: that row is what a
 * card *watched*, this one is what a card *paid*. The figure is the Ledger's own
 * — `explainDeckLedger`'s per-card line of the statecraft class, which is the
 * very slice `collectYields` banks, added once a turn by `recordDeckTally`
 * (`ledgerFold.ts`), so the six numbers here are what the sheet's first band
 * has said this card made, turn after turn, and nothing else.
 *
 * **Per card and not per voice**, though the ruling's first sentence says "per
 * voice", and for a reason the ruling itself supplies: the Ledger's third band
 * prints *per card*, and a per-voice sum could not be un-summed into one. The
 * per-voice figure the score reads is the fold of these rows (`foldDeckLedger`),
 * which keeps rule 5's shape — the total is the sum of the list, never a second
 * counter kept beside it — and keeps *one add a turn* exactly as ruled: the fold
 * already attributes every turn's slice to the card that paid it, so writing the
 * lines down is the same one pass whether the rows are six or sixty.
 *
 * Keyed by the **card** (any `CardId` the class files under the deck — an Order,
 * a Doctrine, a government, a malice), for `OrderTally`'s reason: the figure
 * lives on the card, survives the bench, survives adoption's rebuild of `slots`
 * and cannot be inherited by a card that happens to fill the same chair. A row
 * is never removed and never zeroed — a card unslotted, or a government left
 * behind, keeps what it paid, because "what has this card paid me" is history.
 */
export interface CardYieldTally {
  card: CardId;
  /** Six voices, whole numbers, signed — a malice's row is what it cost. */
  paid: CityYields;
}

/** Three Doctrines from one adoption's pool, drawn without replacement. */
/**
 * **The Doctrines an adoption offers** (batch C3): Doctrines of the adopted
 * government's tier from the seat's own decks, dealt by `drawDoctrineOffer`.
 * Spent by `chooseDoctrine` or passed by `skipDoctrineOffer`, and it blocks
 * End Turn until it is answered, as a draft does.
 */
export interface DoctrineOffer {
  /** The Doctrines dealt, in draw order. A pick names an index into this list. */
  options: DoctrineId[];
  /**
   * **This hand has already had its free redraw** — the Rihla's stamp (batch
   * L6a, `CardActionRule` `rerollOffers`). Presence is the state and it dies
   * with the offer, which is what makes the waiver one per *draft* rather than
   * one per game; a seat without the rule never writes it.
   */
  rerolled?: true;
  /** A new draft starts at the base price. Only paid rerolls raise it. */
  paidRerolls?: number;
}

/**
 * A government offer, **banked until claimed** (Entry XV: adoption is bankable).
 *
 * It is a fixed triple rather than a draw — the deterministic spine — so the
 * options are read off the table and the *tier* is what is stored. Storing the
 * list anyway would be a second copy of the table that a retune could put out of
 * step with it.
 */
export interface GovernmentOffer {
  tier: number;
  options: GovernmentId[];
}

/**
 * Everything Statecraft knows about one empire.
 *
 * A nested object rather than eight fields on `Player`, because it is one
 * subject with one lifecycle: it is created whole, it is replaced wholesale on
 * adoption, and a screen reads all of it at once.
 *
 * **There is no basket field.** The culture banked toward the next draft *is*
 * `Player.culturePool` — the pool `state.ts` has always described as "banked
 * toward the next social policy" and nothing has ever spent. A second bank would
 * be a second answer to "how close am I", and the two would disagree the first
 * time a windfall paid one of them. Border culture stays its own channel
 * (`City.culture`) and is not spent here, which is what "do not double-spend"
 * means: one turn's culture fills the city's border basket *and* the empire's
 * pool, exactly as it did before this system existed.
 */
export interface PlayerStatecraft {
  /**
   * Hands dealt this game, free hands left out. It chooses what the third
   * position of a hand is dealt from (`thirdPositionOf`) and nothing else. It
   * opens no tier.
   */
  drafts: number;
  /**
   * **The seat's tier**, 0 to 5: the one tier its hands are dealt from, and the
   * step its price stands on. Raised by a Reform (`reformAt`) and by nothing
   * else.
   */
  tier: Band;
  /** Hands bought with culture in this tier. Each one raises the price. A Reform sets it to 0. */
  tierPicks: number;
  /**
   * **The seat is paying for its next tier** (`deckUpgradeOf`). Its culture pool
   * fills toward that price and not toward a hand. Presence is the state: the
   * field is written by `reformAt` and removed when the tier opens.
   */
  upgrading?: true;
  government: GovernmentId;
  /** Every Order held, in the order they were drafted. Each is held once. */
  orders: OrderId[];
  /**
   * What is in each slot, indexed by the government's `slotLayout`. `null` is
   * an empty slot — a real state, unlike an absent key, because the *number* of
   * slots is a fact about the government and the array's length says so.
   */
  slots: (SlottedOrder | null)[];
  extraTypedChairs?: ChairType[];
  waitingDoctrineOffers?: number;
  waitingGreatPersonOffers?: number;
  waitingGreatPersonFamilies?: (import('../greatPeopleData').Family | 'any')[];
  /**
   * Doctrines held, in the order they were taken. Permanent and slotless: a
   * Doctrine is held for the whole game, takes no chair, and is the second
   * source of `liveEffects`, after the government.
   */
  doctrines: DoctrineId[];
  /**
   * **The turn each Doctrine was taken** (batch DT1), for a rule that says "from
   * now on", read through `doctrineTakenTurn`. Absolute turns, compared and never
   * ticked. Written once, in `settleDoctrineChoice`. Presence is the state: a
   * seat that has taken no Doctrine has no field.
   */
  doctrineTurns?: Partial<Record<DoctrineId, number>>;
  /**
   * The Orders whose `onSlot` grant has already been paid, in the order it was
   * paid — the once-per-game flag for The Laureate's great person.
   *
   * A **list of ids** rather than a boolean per card, for `Player.legacies`'
   * reason exactly: it is the register of what has happened, so a second Order
   * with a slot grant needs no second field, and iteration order that is part of
   * the state is iteration order a replay reproduces. Presence is the state, and
   * nothing ever removes an entry — unslotting The Laureate and slotting it
   * again is not a second great person, which is what "once" means.
   */
  grantedOnSlot: OrderId[];
  /** Paid Order, Doctrine and great-person rerolls under the current government. */
  rerollsTaken: number;
  freeRerolls?: number;
  /** Free Order drafts waiting for the player to finish a hand or unlock more cards. */
  waitingOrderOffers?: number;
  /**
   * **What each growing card has watched happen** — the counters the scaling
   * family reads (`docs/history/doctrine-ideas.md`, ruled 2026-09-04).
   *
   * A list of `{card, count}` rather than a map, for `Player.legacies`' reason
   * and `grantedOnSlot`'s: iteration order that is part of the state is
   * iteration order a replay reproduces, and a Map's order is the one thing
   * CLAUDE.md's determinism rule forbids an outcome to depend on. The order is
   * **the order each counter first opened**, which is history, and history is
   * what a replay replays.
   *
   * Keyed by the **card** and never by the occasion, which is the whole of the
   * standing ruling read as a shape: the counter lives on the owned order, so it
   * survives being benched, survives adoption's total rebuild of `slots` (which
   * touches this field not at all) and cannot be inherited by a second card that
   * happens to watch the same moment.
   *
   * It grows in exactly one place (`recordScalingOccasion`) and only for cards
   * that are **in a slot** at the moment the occasion fires. Nothing ever
   * removes an entry: a card counted to seven, benched and re-slotted resumes at
   * seven, because the tally is what the player watched happen and no part of it
   * is retroactive in either direction.
   *
   * Always present, never optional, so a seat that has
   * counted nothing and a seat that has counted and been benched serialise
   * identically.
   */
  tallies: OrderTally[];
  /**
   * **What each card has paid, voice by voice, since it first paid** — the
   * lifetime tally beside the occasion counters above (schema 117,
   * `docs/flags.md` (bbbbbb)). See `CardYieldTally` for the shape and why it is
   * per card.
   *
   * A list rather than a map, for `tallies`' reason exactly: the order is the
   * order each card first paid, which is history, and history is what a replay
   * reproduces. It grows in exactly one place — `recordDeckTally` in
   * `ledgerFold.ts`, called once a turn at the head of the `collectYields` phase
   * and nowhere else (`test/sim/ledgerFold.test.ts` reads the source for it) —
   * and nothing removes or zeroes an entry.
   *
   * Always present on a seat this build made. A state
   * restored from a print older than 117 has no key here, and every reader
   * takes `?? []` for it: that seat's deck has paid nothing it remembers.
   */
  yieldTallies: CardYieldTally[];
  /**
   * **What each card has paid on occasions**, for the whole game
   * (`cardPayouts.ts`, schema 283). The twin of `yieldTallies`, and apart from
   * it because the score reads that list alone. Written by `logCardPayout`.
   */
  grantTallies?: PaidRow[];
  /** The one-time payouts of this turn and the turn before, for the screen (`cardPayouts.ts`). */
  payouts?: CardPayout[];
  /** The cards, buildings and units that cards gave this turn and the turn before, for the screen. */
  cardNews?: CardNews[];
  /** The number of the last payout recorded. It only grows. */
  payoutSeq?: number;
  /**
   * The towns whose front queue item a card finishes (The Registan), with the
   * card. Written by `payWindfallGrants` and emptied by `settleFreshPayouts`
   * before the same command or phase ends, so a save holds none.
   */
  queueFinishes?: { card: string; townId: number }[];
  /** Both tallies as they stood when each age was entered (`markAgeTally`). */
  ageTallies?: AgeTally[];
  /** Lifetime payments from the other sources on the score sheet. */
  inPlayYieldTallies?: { card: string; paid: CityYields }[];
  /**
   * **The renown, happiness and authority each source in play has given**,
   * summed over the game (schema 270, the ruling of 2026-11-26: `docs/flags.md`,
   * "The score"). One row a source, keyed as `inPlayYieldTallies` keys its rows
   * (a card or building id), in the order each first gave something.
   *
   * Renown is the trickle the source paid each turn. Happiness and authority
   * are levels, so each turn adds the level the source gave that turn: five
   * happiness held for sixty turns is three hundred. Written in one place,
   * `recordDeckTally` (`ledgerFold.ts`), once a turn; nothing removes or zeroes
   * a row. Absent until a source first gives one of the three, so a seat that
   * never had one serialises as before the field existed.
   */
  inPlayMeterTallies?: { card: string; paid: Record<'renown' | 'happiness' | 'authority', number> }[];
  /**
   * **The turn each once-a-turn rider last rode** — Field Academies' first kill
   * of the day (batch D2c, `CardWindfallRiderEffect.oncePerTurn`).
   *
   * An **absolute stamp and never a counter that resets**, the discipline this
   * codebase keeps everywhere it keeps time (`TimedEffect.expiresTurn`,
   * `SlottedOrder.sealedUntil`, `City.purchasedUnitTurn`): the entry says
   * *when*, the rider compares it against `state.turn`, and a turn arriving is
   * the whole of the reset. Nothing ticks it, nothing sweeps it, and a phase
   * that zeroed it would be a phase that can be run twice.
   *
   * A list of `{card, turn}` rather than a map, for `tallies`' reason exactly —
   * a Map's order is the one thing the determinism rule forbids an outcome to
   * depend on — and keyed by the **card**, because "once a turn" is a promise a
   * card makes and not a property of the occasion: two cards riding one kill
   * each spend their own day.
   *
   * Written in exactly one place (`payWindfallGrants`, where a payout stops
   * being a preview) and read in exactly one (`windfallPayout`). Optional, so a
   * seat that has never held such a card serialises as one that never will.
   */
  riderTurns?: { card: CardId; turn: number }[];
  /**
   * **The turn each card holding the `faithfulKillsConvert` rule last turned
   * an enemy soldier to this empire's side** (Devotion batch DV8, The Turning
   * of Swords; the triage's reading 30).
   *
   * `riderTurns`' shape and its reasons: an absolute stamp compared against
   * `state.turn`, so nothing ticks it and a new turn is the whole of the
   * reset; a list rather than a map, so no outcome depends on a Map's order;
   * and keyed by the card, because "at most once a turn" is the card's
   * promise. A list of its own, because `riderTurns` belongs to the windfall
   * riders and has one writer and one reader of its own.
   *
   * Written in one place (`stampSidesTurned`, called from `applyCombat`) and
   * read in one (`cardTurningSides`). Optional, so a seat that has never
   * turned a soldier serialises as it did before the field existed.
   */
  sidesTurned?: { card: CardId; turn: number }[];
  /**
   * **The commissions this empire has fulfilled**, in the order they were
   * fulfilled, with the turn each goal was met on (batch C,
   * `docs/plans/deck-implementation.md`). Written in exactly one place,
   * `runCommissions` (`commissions.ts`), and never removed: a fulfilled
   * commission stays in the collection and can never be seated or paid again.
   * Under The Prorogation it can be paid again, and then the list holds one row
   * for each time it was met.
   * A list rather than a map for `tallies`' reason. Absent until the first
   * commission is fulfilled, so a seat that has fulfilled none serialises as
   * it did before the field existed.
   */
  commissionsFulfilled?: { card: OrderId; turn: number }[];
  /**
   * **Wildcard chairs a commission's reward gave for the rest of the game**
   * (Dominion batch D6, Commission: A Victor's Peace). Written only by the
   * reward (`payCommission`, `commissions.ts`), read only by `chairCount`, so
   * every adoption builds the council with them. Absent until the first is
   * won.
   */
  chairsWon?: number;
  /** A draft awaiting a pick, or the key is absent. Blocks End Turn. */
  pendingOrder?: OrderOffer;
  /**
   * The Doctrine offer an adoption opened, awaiting a pick or a pass, or
   * absent. Blocks End Turn.
   */
  pendingDoctrine?: DoctrineOffer;
  /** A banked government offer, or absent. Deliberately does **not** block. */
  pendingGovernment?: GovernmentOffer;
}

/** A brand-new empire's Statecraft: the chiefdom, one slot spread, nothing held. */
export function newPlayerStatecraft(): PlayerStatecraft {
  return {
    drafts: 0,
    tier: 0,
    tierPicks: 0,
    government: STARTING_GOVERNMENT,
    orders: [],
    slots: slotLayout(STARTING_GOVERNMENT).map(() => null),
    doctrines: [],
    grantedOnSlot: [],
    rerollsTaken: 0,
    tallies: [],
    yieldTallies: [],
  };
}

/** This player's Statecraft, or `undefined` for an id that names nobody. */
export function statecraftOf(state: GameState, playerId: number): PlayerStatecraft | undefined {
  return playerById(state, playerId)?.statecraft;
}

/** Does this player hold this card? The whole of what a collection knows. */
export function holdsOrder(sc: PlayerStatecraft, id: OrderId): boolean {
  return sc.orders.includes(id);
}

/** Which slot index holds this card, or −1. */
export function slotOf(sc: PlayerStatecraft, id: OrderId): number {
  for (let i = 0; i < sc.slots.length; i++) {
    if (sc.slots[i]?.card === id) return i;
  }
  return -1;
}

/** Is this card in a slot right now? */
export function isSlotted(sc: PlayerStatecraft, id: OrderId): boolean {
  return slotOf(sc, id) >= 0;
}

/**
 * What this card has counted for this empire so far. Nought for a card that has
 * never counted anything, which is the same answer as an absent row.
 */
export function tallyOf(sc: PlayerStatecraft, id: OrderId): number {
  for (const held of sc.tallies) {
    if (held.card === id) return held.count;
  }
  return 0;
}

/** How many times this empire has fulfilled this commission. */
export function commissionTimesMet(sc: PlayerStatecraft, id: OrderId): number {
  let times = 0;
  for (const row of sc.commissionsFulfilled ?? []) if (row.card === id) times += 1;
  return times;
}

/**
 * **What the number in this commission's goal is multiplied by**: `1` the first
 * time, then twice as much for each time it was fulfilled (The Prorogation).
 */
export function commissionGoalScale(sc: PlayerStatecraft, id: OrderId): number {
  return 2 ** commissionTimesMet(sc, id);
}

/** The figures that answer yes or no, or a share of the whole world, so no number in them can double. */
const FIGURES_WITHOUT_NUMBER: ReadonlySet<CommissionFigure> = new Set<CommissionFigure>([
  'firstAgeResearchComplete',
  'firstThreeAgesResearchComplete',
  'followingCityShare',
]);

/**
 * **Does this commission come back when it is fulfilled?** Only for an empire
 * with the `commissionsReturn` rule (The Prorogation). Two kinds never do: a Great
 * Work commission, whose reward is a bead that can be won once, and one with a
 * goal that has no number to double.
 *
 * The rule is read from the empire's own Doctrines and not from its live
 * effects, because the live effects read the fulfilled commissions.
 */
export function commissionReturns(sc: PlayerStatecraft, id: OrderId): boolean {
  const spec = orderDef(id).commission;
  if (spec === undefined || !holdsReturningCommissions(sc)) return false;
  if (spec.reward.some((reward) => reward.bead !== undefined)) return false;
  return spec.goals.every((goal) =>
    goal.kind === 'counted' ? goal.tech === undefined : !FIGURES_WITHOUT_NUMBER.has(goal.figure),
  );
}

function holdsReturningCommissions(sc: PlayerStatecraft): boolean {
  return sc.doctrines.some((id) =>
    doctrineDef(id).effects.some((effect) => effect.kind === 'rule' && effect.rule === 'commissionsReturn'),
  );
}

/** Commissions track events from draft to fulfilment, in collection order. */
export function openCommissions(sc: PlayerStatecraft): OrderId[] {
  return sc.orders.filter(card => orderDef(card).commission !== undefined && commissionFulfilledTurn(sc, card) === undefined);
}

/** Seated Scalers and open commissions each record a matching event once. */
export function recordScalingOccasion(
  state: GameState,
  playerId: number,
  occasion: TallyOccasion,
  amount = 1,
  /**
   * What the moment carries for a commission's goal (Dominion batch D6): the
   * town, its citizens and its wonders for a capture, the towns taken for the
   * end of a war. A goal's floor reads them, and the goal's record keeps them.
   * See `TallyFacts`.
   */
  facts?: TallyFacts,
): void {
  if (amount <= 0) return;
  const sc = statecraftOf(state, playerId);
  if (!sc) return;
  let scalerMultiplier: number | undefined;
  const watchers = sc.slots.flatMap(slot =>
    slot && isOrderId(slot.card) && !orderDef(slot.card).commission ? [slot.card] : []);
  watchers.push(...openCommissions(sc));
  for (const card of watchers) {
    if (!orderWatches(card, occasion, facts)) continue;
    // A commission counts only a moment that meets its goal's floor.
    const goal = countedGoalFor(card, occasion);
    if (goal !== null && !goalFloorMet(goal, facts)) continue;
    // **Each Order once** (The Changing Council, the ruling of 2026-12-03): a
    // moment that names no Order, or names one this tally has counted, adds
    // nothing.
    const once = countsEachOrderOnce(card, occasion);
    if (once && facts?.order === undefined) continue;
    if (once && sc.tallies.find((row) => row.card === card)?.seen?.includes(facts!.order!)) continue;
    const gained = orderKeyword(card) === 'scaler'
      ? amount * (scalerMultiplier ??= scalerCountsFor(state, playerId))
      : amount;
    let held = sc.tallies.find((row) => row.card === card);
    const before = held?.count ?? 0;
    if (held) held.count += gained;
    else {
      held = { card, count: gained };
      sc.tallies.push(held);
    }
    if (once) (held.seen ??= []).push(facts!.order!);
    if (goal !== null && facts !== undefined && before < goal.count * commissionGoalScale(sc, card)) {
      keepGoalFacts(held, facts);
    }
  }
}

/**
 * Does this card count each Order once on this moment? True when a tally row
 * that watches the moment carries `eachOrderOnce` (The Changing Council).
 */
function countsEachOrderOnce(id: OrderId, occasion: TallyOccasion): boolean {
  return orderDef(id).effects.some(
    (effect) =>
      effect.kind === 'pays' &&
      effect.basis === 'count' &&
      effect.count === 'tally' &&
      effect.eachOrderOnce === true &&
      (effect.tally === occasion || effect.alsoTallies?.includes(occasion) === true),
  );
}

/** The commission goal part that counts this occasion on this card, or `null`. */
function countedGoalFor(
  id: OrderId,
  occasion: TallyOccasion,
): Extract<CommissionGoal, { kind: 'counted' }> | null {
  for (const goal of orderDef(id).commission?.goals ?? []) {
    if (goal.kind === 'counted' && goal.occasion === occasion) return goal;
  }
  return null;
}

/**
 * Does this moment meet the goal's floor (Dominion batch D6)? A goal with no
 * floor counts every moment. A floor reads a fact the moment must carry, so a
 * moment without it never counts. Dominion batch D11 added the rank reached
 * (The Chosen Men) and the work a great person laid (The Border Fortress).
 * Scientific batch S6 added the technology completed.
 */
function goalFloorMet(goal: Extract<CommissionGoal, { kind: 'counted' }>, facts: TallyFacts | undefined): boolean {
  if (goal.minPopulation !== undefined && (facts?.population ?? 0) < goal.minPopulation) return false;
  if (goal.minTownsTaken !== undefined && (facts?.townsTaken ?? 0) < goal.minTownsTaken) return false;
  // The rank reached must be at least the floor's rank. The two are compared
  // by the experience each rank needs, which is the rule book's order of the
  // ranks (`holdsRank` reads the same thresholds).
  if (goal.rank !== undefined) {
    const reached = facts?.rank;
    if (reached === undefined) return false;
    const ladder = RULES.combat.ranks.ladder;
    if (ladder[reached].experience < ladder[goal.rank].experience) return false;
  }
  // The great person must have laid this work.
  if (goal.work !== undefined && facts?.improvement !== goal.work) return false;
  // The building finished must be this one (Commission: The Twin Shrines).
  if (goal.building !== undefined && facts?.building !== goal.building) return false;
  // The technology completed must be this one (Scientific batch S6, for S9's
  // The Great Instrument).
  if (goal.tech !== undefined && facts?.tech !== goal.tech) return false;
  return true;
}

/**
 * Adds one counted moment's figures to its goal's record (Dominion batch D6):
 * the citizens and wonders are summed, and the town is the latest one.
 */
function keepGoalFacts(held: OrderTally, facts: TallyFacts): void {
  if (facts.population !== undefined) held.people = (held.people ?? 0) + facts.population;
  if (facts.wonders !== undefined) held.wonders = (held.wonders ?? 0) + facts.wonders;
  if (facts.cityId !== undefined) held.town = facts.cityId;
}

/**
 * The **world's** occasions, written into every real empire's books at once —
 * The Bell-Founders' jealousy.
 *
 * `realPlayers` order, which is seat order, because a sweep's outcome must
 * depend on an order the state itself carries; the wild keeps no books and holds
 * no cards, so it is out of this by the same clause that keeps it out of every
 * other meter.
 */
export function recordWorldScalingOccasion(
  state: GameState,
  occasion: TallyOccasion,
  amount = 1,
): void {
  for (const player of realPlayers(state)) {
    recordScalingOccasion(state, player.id, occasion, amount);
  }
}

/**
 * Is this card watching for this moment? Read off the row's own effects, so what
 * a card counts and what it pays for counting are one declaration.
 */
function orderWatches(id: OrderId, occasion: TallyOccasion, facts?: TallyFacts): boolean {
  for (const effect of orderDef(id).effects) {
    if (effect.kind !== 'pays' || effect.basis !== 'count') continue;
    if (effect.count !== 'tally') continue;
    if (effect.excludeRerollPurchases && facts?.rerollPurchase) continue;
    if (effect.excludeKeptRites && facts?.keptRite) continue;
    if (effect.project !== undefined && facts?.project !== effect.project) continue;
    if (effect.tally !== occasion && !effect.alsoTallies?.includes(occasion)) continue;
    if (effect.minPopulation !== undefined && (facts?.population ?? 0) < effect.minPopulation) continue;
    return true;
  }
  for (const goal of orderDef(id).commission?.goals ?? []) {
    if (goal.kind === 'counted' && goal.occasion === occasion) return true;
  }
  return false;
}

/**
 * The turn this commission was fulfilled on, or `undefined` while it is open.
 * Read off `PlayerStatecraft.commissionsFulfilled`. A commission that comes back
 * under The Prorogation is open, whatever it was before.
 */
export function commissionFulfilledTurn(sc: PlayerStatecraft, id: OrderId): number | undefined {
  if (sc.commissionsFulfilled === undefined || commissionReturns(sc, id)) return undefined;
  for (const row of sc.commissionsFulfilled ?? []) {
    if (row.card === id) return row.turn;
  }
  return undefined;
}

/**
 * **The seat pool** — every dealt row this seat's decks may draw, in file
 * order: its own decks' single-type rows, the cross-type rows naming either,
 * and the generic rows that belong to everybody (`docs/six-decks-first-cut.md`
 * "The structure"; the decks rework, D1a). A rainbow seat holds all six decks
 * and its pool is the whole dealt table.
 *
 * **The draw's source, replacing `poolOfGovernment`** (kept in
 * `statecraftData.ts` for the retired shelves, read by nothing live). A
 * government's pool used to be replaced whole on adoption. A seat's decks never
 * change, so an adoption now buys chairs, and the seat's tier chooses which
 * band of these decks is dealt (`dealtBandOf`). This
 * list is every band at once and does **not** take out held cards: it is the
 * shape of the seat's shelf, which the bot's margin and the Compendium ask
 * about. The bag a hand is actually dealt from is `eligibleFor`.
 */
export function deckPoolOf(state: GameState, player: Player): OrderId[] {
  const pool = ordersForDecks(player.decks);
  // A small-decks game also deals the cards written for the small set.
  return state.smallDecks === true ? [...pool, ...smallSetOrdersForDecks(player.decks)] : pool;
}

/**
 * **Is a two-deck seat, or a rainbow one?** Read off the list's length, never
 * off the figure: a seat under nobody holds all six too (`leaderDecks`), and
 * the draw's rainbow rule — two *distinct* decks sampled per hand — is the
 * honest deal for any seat holding more than a pair.
 */
export function isRainbowSeat(player: Player): boolean {
  return player.decks.length > 2;
}

/**
 * **The seat's research age**: the highest age among its technologies,
 * floored at one (`highestAge` answers one for an empty list). Since the
 * user's ruling of 2026-10-17 the age plays no part in which band is dealt
 * (`dealtBandOf`). Two rules read it: a Reform may not open a tier too far above
 * it (`reformError`), and a row's own `fromAge` (`eligibleFor`), which only
 * retired rows carry today.
 */
export function researchAgeOf(player: Player): TechAge {
  return highestAge(player.techsResearched);
}

/**
 * **The band this seat's hands are dealt from**: the seat's own tier, or Tier V
 * for everybody once the last age is open.
 *
 * Only this band is dealt (the user's ruling of 2026-10-13). When a seat
 * Reforms, the earlier band leaves the draw for good. The answer is never
 * widened when the band has nothing left to deal: `draftExhausted` reads that.
 *
 * `tier` defaults to the seat's own. A caller asking about a later tier passes it.
 */
export function dealtBandOf(state: GameState, player: Player, tier: number = player.statecraft.tier): Band {
  return greatWorkOpen(state) ? LAST_BAND : (Math.min(LAST_BAND, tier) as Band);
}

/**
 * **The bag a hand is dealt from**: the seat pool narrowed to the seat's
 * current band (`dealtBandOf`), minus everything already held (the
 * minus-held half is Entry XV's), in file order. Cards of earlier bands are
 * not dealt once a later band has opened (the user's ruling of 2026-10-13),
 * unless the row names a later last band (`OrderDef.lastBand`, Double Time),
 * but a card already held keeps its chair: every gate here is on the deal,
 * never on holding. A row's own `fromAge` gate is a separate rule from the band
 * (the ruling of 2026-09-06, for the bead Orders of the last age). Only
 * retired rows carry it today, so it holds no live card back.
 *
 * `tier` defaults to the seat's own. A caller asking about the tier after a
 * Reform passes it.
 *
 * Empty is a real answer and the one the exhausted-pool rule reads
 * (`draftExhausted`): a seat that holds everything its current band can deal
 * it is charged nothing for a draft that would deal nothing. The bag is never
 * refilled from an earlier band.
 */
export function eligibleFor(
  state: GameState,
  player: Player,
  tier: number = player.statecraft.tier,
): OrderId[] {
  return deckPoolOf(state, player).filter(dealGateFor(state, player, tier));
}

/**
 * **Whether a row may be dealt to this seat now**, every gate but the deck:
 * not held, in the band of the seat's tier, and past the row's own
 * gates. `eligibleFor` asks it of the seat pool, and the foreign-card grant
 * asks it of the decks the seat does not hold (`foreignCardBag`, Magisterial
 * batch MG14), so both deal by one rule.
 *
 * It returns a test rather than a list, so that the facts it reads once (the
 * band, the age, the tended-work and levy unlocks) are read once per bag, not
 * once per row.
 */
function dealGateFor(state: GameState, player: Player, tier: number): (id: OrderId) => boolean {
  const sc = player.statecraft;
  const age = researchAgeOf(player);
  const band = dealtBandOf(state, player, tier);
  const held = new Set(sc.orders);
  // Asked once: whether the seat holds a tended-work unlock decides every card
  // marked "Needs tended land" (`OrderDef.needsTendedWork`) at once, and
  // whether it holds a card granting a levy decides every card marked "Needs a
  // levy" (`OrderDef.needsLevy`, Expansionist batch E1).
  const tends = holdsTendedUnlock(state, player.id);
  const levies = holdsLevyGrant(state, player.id);
  const ownsScaler = sc.orders.some((id) => orderKeyword(id) === 'scaler');
  const smallOnly = state.smallDecks === true;
  return (id) => {
    if (held.has(id)) return false;
    const def = orderDef(id);
    // A small-decks game deals only the rows marked for the small set.
    if (smallOnly && def.small !== true) return false;
    // Dealt from its band through its last band (`OrderDef.lastBand`). Double
    // Time was dealt in Tiers II and III (the user, 2026-10-16) until batch DS1
    // retired it, so no dealt row has a last band now. Most rows have one band.
    if (band < def.band || band > (def.lastBand ?? def.band)) return false;
    if (def.needsTendedWork === true && !tends) return false;
    if (def.needsLevy === true && !levies) return false;
    if (def.needsScaler === true && !ownsScaler) return false;
    // The Great Instrument (Scientific batch S9): not dealt to a seat that
    // already knows the technology its goal asks for.
    if (def.notDealtKnowing !== undefined && player.techsResearched.includes(def.notDealtKnowing)) return false;
    return def.fromAge === undefined || age >= def.fromAge;
  };
}

/**
 * **The bag of the decks the seat does not hold**: what The Cabinet of Curiosities
 * draws from (Magisterial batch MG14; the triage's reading 37), and what The
 * Hospitium's third card is dealt from (batch DT10). Every live row of a deck the
 * seat does not hold, in file order, that the seat could be dealt now if it held
 * that deck. A card that two decks share is in the bag only when the seat holds
 * neither deck. A card that belongs to no deck is left out, because every seat is
 * dealt those already. The gates are the deal's own (`dealGateFor`): the seat's
 * current band, not held, and the row's own gates.
 *
 * A seat that holds every deck has an empty bag.
 *
 * `tier` defaults to the seat's own, as in `eligibleFor`.
 */
export function foreignCardBag(
  state: GameState,
  player: Player,
  tier: number = player.statecraft.tier,
): OrderId[] {
  const dealt = dealGateFor(state, player, tier);
  const live = (state.smallDecks === true ? [...ORDER_IDS, ...SMALL_SET_ORDER_IDS] : ORDER_IDS).filter((id) => orderIsDealt(id));
  return live.filter((id) => {
    const home = orderDef(id).decks;
    return home.length > 0 && !home.some((deck) => player.decks.includes(deck)) && dealt(id);
  });
}

/**
 * **One card from `foreignCardBag`**, drawn from `state.rng` rarity first at
 * the table's own odds (the triage's reading 37): the same draw a hand's card
 * is dealt by (`drawRarityFirst`). An empty bag gives `undefined` and uses no
 * randomness.
 *
 * Called by `raiseOnDraft` (`cities.ts`) for The Cabinet of Curiosities. The
 * caller adds the card to the collection (`addToCollection`) and settles it
 * as a pick (`settleCardTaken`).
 */
export function drawForeignCard(state: GameState, player: Player): OrderId | undefined {
  return drawRarityFirst(state, foreignCardBag(state, player), 0, humanOrderRarity(state, player));
}

/**
 * **One Order from the decks of the empire that held a captured town** (The
 * Devshirme), drawn from `state.rng` rarity first at the seat's own odds, as
 * `drawForeignCard` draws. The bag is every live row of either deck of that
 * empire that the seat could be dealt now (`dealGateFor`), a deck the seat holds
 * too included. The wild and an independent town have no decks. An empty bag
 * gives `undefined` and uses no randomness.
 */
export function drawFormerOwnerCard(state: GameState, player: Player, formerOwner: number): OrderId | undefined {
  const decks = realPlayers(state).find((seat) => seat.id === formerOwner)?.decks ?? [];
  if (decks.length === 0) return undefined;
  const dealt = dealGateFor(state, player, player.statecraft.tier);
  const live = (state.smallDecks === true ? [...ORDER_IDS, ...SMALL_SET_ORDER_IDS] : ORDER_IDS).filter((id) => orderIsDealt(id));
  const bag = live.filter((id) => orderDef(id).decks.some((deck) => decks.includes(deck)) && dealt(id));
  return drawRarityFirst(state, bag, 0, humanOrderRarity(state, player));
}

// --- the draw ---------------------------------------------------------------

/**
 * `count` ids drawn **without replacement**, uniformly, in the candidate list's
 * own order.
 *
 * `drawDiscoveryOffer`'s walk without the weights: three cards that can be the
 * same card are two cards and a joke, and a pool shorter than the offer hands
 * back what it has — the honest answer, and the one a late-game retired pool
 * needs. Every draw spends exactly one roll whether or not it is used, because a
 * conditional roll is the one way a replay falls out of step with the game it
 * replays.
 */
export function drawWithoutReplacement<T>(state: GameState, from: readonly T[], count: number): T[] {
  const remaining = [...from];
  const wanted = Math.min(Math.max(0, Math.floor(count)), remaining.length);
  const drawn: T[] = [];
  for (let taken = 0; taken < wanted; taken++) {
    const index = Math.min(remaining.length - 1, Math.floor(nextFloat(state.rng) * remaining.length));
    drawn.push(remaining[index]!);
    remaining.splice(index, 1);
  }
  return drawn;
}

// --- how big an offer is ----------------------------------------------------

/**
 * The kinds of offer this game deals, and the axis `explainOfferSize` is asked
 * about.
 *
 * **Open on purpose, and the great people pass took it up**: `'greatPerson'` is
 * a member here, a key of `rules.offers` and a member of `OfferRiderScope` —
 * three edits, no fourth, and every rider that already said `'all'` widened the
 * new draft the day it existed without anybody revisiting a card. Nothing
 * switches over these names: the base is an index into the rules block and a
 * rider matches by equality or by `'all'`.
 */
export type OfferKind = 'order' | 'doctrine' | 'belief' | 'discovery' | 'greatPerson';

/** One contribution to how many cards an offer deals. Rule 5, for a count. */
export interface OfferSizeLine {
  /**
   * Where the number came from: the table itself, a card's own label ("Wonder ·
   * The Oracle"), or the cap. The interface prints these verbatim — see the
   * offer header — so no consumer composes a second sentence about a card.
   */
  source: string;
  /** The **difference** this line makes to the running count, signed. */
  delta: number;
}

/** What the table deals before any card widens it. One label per kind. */
const OFFER_BASE_WORDS: Record<OfferKind, string> = {
  order: 'a draft',
  doctrine: 'a doctrine draft',
  belief: 'a consecration',
  discovery: 'a discovery',
  greatPerson: 'a great-person offer',
};

/**
 * How many cards an offer of this kind deals *this empire, right now* — as the
 * ordered list it is the fold of (rule 5, at the scale of a decision).
 *
 * **One evaluator for four drafts.** A Statecraft draft, a Doctrine triple, a
 * consecration and a claimed ruin all ask this, so a card that says "every draft
 * shows one more card" is read once and lands on all of them — which is the
 * whole point: The Oracle (+1 Statecraft draft) and the Leaning Tower (+1 in
 * every draft of every kind) are JSON rows, and the great person who does the
 * same is a row on another table read through the same fold.
 *
 * The lines, in order:
 *
 *   1. **the base**, `rules.offers[kind]` — every number data, as ever.
 *   2. **one line per live `offerRider`** whose `offer` is this kind or `'all'`,
 *      from every source `liveEffects` walks. A wonder standing in a city, a
 *      belief, a Doctrine and an Order are all the same sentence here, and none
 *      of them needed code. A counted rider (`count`, `per`, `max`; Magisterial
 *      batch MG6, The Hall of Wonders) adds its figure once for each helping
 *      the count buys, on one line labelled with the helpings.
 *   3. **the cap**, `rules.offers.max`, as a negative line — so an offer that was
 *      trimmed says it was trimmed rather than quietly ignoring a card the
 *      player paid for.
 *
 * A Reform is not in this count, because it is a command and not a card.
 */
export function explainOfferSize(
  state: GameState,
  playerId: number,
  kind: OfferKind,
  reroll = false,
): OfferSizeLine[] {
  const lines: OfferSizeLine[] = [
    { source: OFFER_BASE_WORDS[kind], delta: Math.max(0, Math.floor(RULES.offers[kind])) },
  ];
  let running = lines[0]!.delta;

  for (const { source, card, effect } of effectsOfKind(state, playerId, 'offerRider')) {
    if (effect.offer !== kind && effect.offer !== 'all') continue;
    if (effect.rerollsOnly && !reroll) continue;
    // **A narrowing is not a widening** (batch C3): a row that names a family
    // says which names a draft is dealt from and deals no extra card, so it is
    // skipped before the figure below — which would otherwise read its absent
    // `extra` as the ordinary one.
    if (effect.family !== undefined) continue;
    // A rider with no figure deals the ordinary one card, so a data row may say
    // only which draft it widens. The cap below is what stops a stack of them
    // becoming a spread nobody can read.
    const extra = (effect.extra ?? 1);
    if (extra === 0) continue;
    // **One helping for every `per` of something counted** (Magisterial batch
    // MG6, The Hall of Wonders; the triage's reading 13). Read as
    // `cardRouteSlots` reads a counted road: `countOf` for the count, then
    // `helpings` for the row's divisor and ceiling. The line is labelled with
    // the helpings, and a count that buys none adds no line.
    if (effect.count !== undefined) {
      const times = helpings(
        countOf(state, playerId, card, {
          kind: 'pays',
          where: 'empire',
          basis: 'count',
          to: 'authority',
          amount: 0,
          count: effect.count,
        }),
        effect.per,
        effect.max,
      );
      if (times === 0) continue;
      lines.push({ source: `${source} · ×${times}`, delta: extra * times });
      running += extra * times;
      continue;
    }
    lines.push({ source, delta: extra });
    running += extra;
  }

  const max = Math.max(1, Math.floor(RULES.offers.max));
  if (running > max) lines.push({ source: `the table's limit of ${max}`, delta: max - running });
  return lines;
}

/**
 * Every extra trade route this empire's cards grant, as labelled lines —
 * `explainOfferSize`'s second half at the scale of a caravan.
 *
 * It stops here, in the one module that switches on a `CardEffect.kind`, and
 * hands `trade.ts` a list it folds into `explainRouteSlots` beside the lines the
 * *buildings* supply. A market's slot and the Great Lighthouse's are one number
 * with two sources, exactly as authority capacity is.
 *
 * **A scoped rider lines up once per town that admits it** (Harbourmasters,
 * `docs/flags.md` (xxx) mark 8). One line each rather than one line multiplied,
 * for `explainRouteSlots`' own reason: a market's slot is printed with the town
 * that raised it, and a player watching four routes appear is owed the four
 * harbours. The towns are walked in `state.cities` order, which is what that fold
 * already walks, so the two halves of the list are one ordering.
 */
export function cardRouteSlots(state: GameState, playerId: number): OfferSizeLine[] {
  const lines: OfferSizeLine[] = [];
  for (const { source, card, effect } of effectsOfKind(state, playerId, 'routeRider')) {
    // A rider with no figure grants the ordinary one route, so a data row may
    // say only that it widens the fold.
    const extra = (effect.extra ?? 1);
    if (extra === 0) continue;
    const scope = effect.scope;
    if (scope === undefined) {
      // **A road per helping of something counted** — The Harbour Chain's, and
      // the other way a rider may open more than one. Read after the scope and
      // never beside it: a row carrying both is asking two questions, and the
      // scope is the older field so no row written before this changes its
      // figure. `countOf` and `helpings` are the counts' own reading and their
      // own divisor, so a road counted off the harbours and a coin counted off
      // them round the same way.
      if (effect.count !== undefined) {
        const times = helpings(
          countOf(state, playerId, card, {
            kind: 'pays',
            where: 'empire',
            basis: 'count',
            to: 'authority',
            amount: 0,
            count: effect.count,
            building: effect.building,
            // The Merchant Guilds' merchants (Commerce batch T6): the trade
            // `guildsmen` counts, read as a counted line reads it.
            family: effect.family,
          }),
          effect.per,
          effect.max,
        );
        if (times === 0) continue;
        lines.push({ source: `${source} · ×${times}`, delta: extra * times });
        continue;
      }
      lines.push({ source, delta: extra });
      continue;
    }
    for (const city of state.cities) {
      if (city.ownerId !== playerId) continue;
      if (!cityScopeAdmits(state, city, scope, playerId)) continue;
      lines.push({ source: `${source} · ${city.name}`, delta: extra });
    }
  }
  return lines;
}

/** The fold of `explainOfferSize`, and the only sum of one. */
export function foldOfferSize(lines: readonly OfferSizeLine[]): number {
  let total = 0;
  for (const line of lines) total += line.delta;
  return total;
}

/**
 * How many cards this offer deals. The fold, and the **one** number every
 * generator draws to.
 *
 * Asked at the moment the offer opens and never again — the trap the whole
 * Statecraft chapter is built on (an offer is drawn once and spent by a
 * command), which for a *size* matters twice over: an empire that finishes a
 * wonder between the draw and the click would otherwise be shown a hand with a
 * card missing, and under simultaneous turns two seats look at different times.
 * The drawn array is the offer; its length is the size, for good.
 */
export function offerSize(state: GameState, playerId: number, kind: OfferKind, reroll = false): number {
  return foldOfferSize(explainOfferSize(state, playerId, kind, reroll));
}

// --- dealing a hand ----------------------------------------------------------

/**
 * **The size of the base hand**: three cards. `rules.offers.order` is the table's
 * size and a rider still widens it (`explainOfferSize`). The Hospitium changes
 * the last of these three.
 */
export const HAND_POSITIONS = 3;

/**
 * **One card, rarity first** (rule 1): a rung at the odds of `rarityOdds`
 * renormalised over the rungs the bag holds, then a card uniformly within it —
 * in **one roll**. The roll lands in the rungs' points laid end to end; where
 * it lands says the rung, and how far into the rung it landed, rescaled, says
 * the card. One roll per card is the contract a replay needs; two rolls would
 * say the same thing and spend twice.
 *
 * An empty bag deals nothing and spends nothing (emptiness is a fact about the
 * shelf, never about the moment, so two runs of one state spend the same
 * rolls). A table whose every rung weighs nothing deals uniformly.
 */
export function drawRarityFirst(
  state: GameState,
  bag: readonly OrderId[],
  rarePercent = 0,
  base = STATECRAFT.rarityOdds,
): OrderId | undefined {
  if (bag.length === 0) return undefined;
  const odds = rarityOdds(rarePercent, base);
  const rungs = RARITIES.map((rarity) => ({
    rarity,
    cards: bag.filter((id) => orderDef(id).rarity === rarity),
  })).filter((rung) => rung.cards.length > 0);
  let total = 0;
  for (const rung of rungs) total += Math.max(0, odds[rung.rarity]);
  const roll = nextFloat(state.rng);
  if (total <= 0) {
    return bag[Math.min(bag.length - 1, Math.floor(roll * bag.length))];
  }
  let running = 0;
  for (let index = 0; index < rungs.length; index++) {
    const rung = rungs[index]!;
    const width = Math.max(0, odds[rung.rarity]) / total;
    const last = index === rungs.length - 1;
    if (roll < running + width || last) {
      const within = width <= 0 ? 0 : Math.min(0.999999, Math.max(0, (roll - running) / width));
      return rung.cards[Math.min(rung.cards.length - 1, Math.floor(within * rung.cards.length))];
    }
    running += width;
  }
  return bag[bag.length - 1];
}

/**
 * **The new cards of one draft**, all from one pool (the user, 2026-12-23: *"let's
 * simplify, all 3 cards share the 60% 30% 10% ratio, from either of the two decks
 * + generic pools."*).
 *
 * `eligible` is the pool: the cards of both of the seat's decks, the shared cards
 * that name either deck, and the cards with no deck. Each card of the hand is
 * drawn from it by `drawRarityFirst`, and no card is dealt twice in one hand. So a
 * hand may hold no card of one of the two decks. Before this, the hand had one
 * card from each deck and a third card by a fixed cycle.
 *
 * `foreign` is the one exception (batch DT10, The Hospitium): while the seat holds
 * that Doctrine, the third card comes from this bag. If the bag has nothing left,
 * the third card comes from the pool. `null` means that the rule is not in force.
 *
 * `rarePercent` raises the rare points (`cardRareWeight`) for every card.
 *
 * **One roll for each card dealt**, and none for a bag that is empty, so two runs
 * of one state use the same rolls in the same order.
 */
export function drawOrderOptions(
  state: GameState,
  eligible: readonly OrderId[],
  size: number,
  foreign: readonly OrderId[] | null = null,
  rarePercent = 0,
  base = STATECRAFT.rarityOdds,
): OrderId[] {
  const hand: OrderId[] = [];
  const left = (bag: readonly OrderId[]): OrderId[] => bag.filter((id) => !hand.includes(id));
  const wanted = Math.max(0, Math.floor(size));
  for (let index = 0; index < wanted; index++) {
    const strangers = foreign !== null && index === HAND_POSITIONS - 1 ? left(foreign) : [];
    const bag = strangers.length > 0 ? strangers : left(eligible);
    const drawn = drawRarityFirst(state, bag, rarePercent, base);
    if (drawn !== undefined) hand.push(drawn);
  }
  return hand;
}

/**
 * **Does the third card of this seat's hands come from a deck it does not hold?**
 * (The Hospitium, batch DT10.) A rainbow seat holds every deck, so no deck is
 * foreign to it.
 */
function thirdCardIsForeign(state: GameState, player: Player): boolean {
  return !isRainbowSeat(player) && cardActionRule(state, player.id, 'thirdCardForeign');
}

/**
 * **The bags the next hand would be dealt from, one for each card, with no roll.**
 * The bots read it to price a hand (`expectedBestOrder`, `ai/value.ts`). It has the
 * shape of `drawOrderOptions`: the seat's one pool for each card, and the foreign
 * bag for the third while The Hospitium is held.
 *
 * `foreignThird` answers for a hand with or without that Doctrine, whatever the seat
 * holds, which is how the bots price the Doctrine itself.
 */
export function expectedHandBags(
  state: GameState,
  player: Player,
  foreignThird: boolean = thirdCardIsForeign(state, player),
  additionalCharter = cardOfferRule(state, player.id, 'additionalCharter'),
  additionalCommission = cardOfferRule(state, player.id, 'additionalCommission'),
  /** The hand that a reroll deals, which a card may widen. */
  reroll = false,
): OrderId[][] {
  const eligible = eligibleFor(state, player);
  if (eligible.length === 0) return [];
  const size = offerSize(state, player.id, 'order', reroll);
  const bags: OrderId[][] = Array.from({ length: size }, () => eligible);
  if (foreignThird && !isRainbowSeat(player) && size >= HAND_POSITIONS) {
    const strangers = foreignCardBag(state, player);
    if (strangers.length > 0) bags[HAND_POSITIONS - 1] = strangers;
  }
  if (bags.length < RULES.offers.max && additionalCharter) {
    const charters = eligible.filter(id => orderDef(id).charter !== undefined);
    if (charters.length > 0) bags.push(charters);
  }
  if (bags.length < RULES.offers.max && additionalCommission) {
    const commissions = tierCommissions(player, eligible);
    if (commissions.length > 0) bags.push(commissions);
  }
  return bags;
}

/**
 * Deals one draft: `offerSize` cards from the seat's pool (`drawOrderOptions`).
 *
 * The hand is drawn once and everything about it is decided then. A reroll calls
 * this again and gets a new hand by the same rules.
 *
 * It takes the whole player and not only its `PlayerStatecraft`, because a rider
 * on the hand's size may be on a wonder in one of its cities.
 */
export function drawOrderOffer(state: GameState, player: Player, reroll = false): OrderOffer {
  const eligible = eligibleFor(state, player);
  const base = orderRarityBase(state, player);
  const rare = cardRareWeight(state, player.id);
  const options = drawOrderOptions(
    state,
    eligible,
    offerSize(state, player.id, 'order', reroll),
    thirdCardIsForeign(state, player) ? foreignCardBag(state, player) : null,
    rare,
    base,
  );
  if (options.length < RULES.offers.max && cardOfferRule(state, player.id, 'additionalCharter')) {
    const charters = eligible.filter(id => orderDef(id).charter !== undefined && !options.includes(id));
    const extra = drawRarityFirst(state, charters, rare, base);
    if (extra !== undefined) options.push(extra);
  }
  if (options.length < RULES.offers.max && cardOfferRule(state, player.id, 'additionalCommission')) {
    const commissions = tierCommissions(player, eligible).filter(id => !options.includes(id));
    const extra = drawRarityFirst(state, commissions, rare, base);
    if (extra !== undefined) options.push(extra);
  }
  return { options };
}

/** The commissions of the seat's own tier left in its pool (The Cursus Honorum's fourth card). */
function tierCommissions(player: Player, eligible: readonly OrderId[]): OrderId[] {
  return eligible.filter(id => orderDef(id).commission !== undefined && orderDef(id).band === player.statecraft.tier);
}

/**
 * **Is this empire owed a draft it cannot be dealt?** The meter is full and the
 * eligible bag is empty — the exhausted-pool rule (the design doc's rule 7:
 * *"explain that it is exhausted and stop charging for empty normal drafts"*).
 * `settleDraft` reads it to charge nothing; the statecraft screen reads it to
 * say so. Derived, never stored: the culture stays in the pool and the day a
 * band opens or a card is added the draft simply happens.
 *
 * The seat can still Reform out of an empty tier (`reformError`), for the price
 * of the draft it cannot be dealt.
 */
export function draftExhausted(state: GameState, player: Player): boolean {
  if (player.barbarian) return false;
  const sc = player.statecraft;
  if (sc.pendingOrder !== undefined || sc.pendingDoctrine !== undefined) return false;
  const plan = planDraft(state, player);
  if (plan === null) return false;
  return eligibleFor(state, player).length === 0;
}

/**
 * **The Doctrines this seat may be offered at an adoption of this tier** (batch
 * C3): the tier's live Doctrines (`poolDoctrines`, which pairs the tier with a
 * Doctrine tier) that belong to one of the seat's decks, less the ones it
 * already holds — a Doctrine is offered at most once a game (Entry XV.b). In
 * file order.
 *
 * **The gates** (batch DT5): a row marked `needsTendedWork` or `needsReligion`
 * leaves the bag while the seat cannot use it. Every reader asks the bag, so the
 * offer, the "can one open" check and the bots' price of an offer stay in step.
 * Each fact is read once per bag, as `dealGateFor` reads its own, and the gate is
 * on the offer only: a Doctrine already held stays held.
 */
export function doctrineBagFor(state: GameState, player: Player, tier: number): DoctrineId[] {
  const held = new Set<DoctrineId>(player.statecraft.doctrines);
  const tends = holdsTendedUnlock(state, player.id);
  const keepsFaith = heldReligions(state, player.id).length > 0;
  return poolDoctrines(tier).filter((id) => {
    if (held.has(id)) return false;
    const def = doctrineDef(id);
    if (!def.decks.some((deck) => player.decks.includes(deck))) return false;
    if (def.needsTendedWork === true && !tends) return false;
    return def.needsReligion !== true || keepsFaith;
  });
}

/**
 * **The Doctrine offer an adoption opens** (batch C3; the user, 2026-10-15:
 * *"doctrines offered with the government, as before. Show a combination of
 * the two deck's doctrines"*). The offer holds Doctrines of the adopted
 * government's tier from both of the seat's decks.
 *
 * **One from each deck, then a third from either** — the reward hands' old
 * rule, used until the user rules the mix (`docs/plans/chairs-build.md`, C3).
 * The positions are `drawDoctrinePositions`'; each is dealt evenly from the
 * Doctrines of its deck, and a position whose deck has none left falls back
 * to the whole bag. A rider that widens a Doctrine offer (`offerSize`) adds
 * cards from the whole bag after the base three. A bag smaller than the offer
 * deals the bag, and an empty bag deals nothing and spends no randomness, so
 * the caller can skip the offer.
 *
 * `tier` is the government tier the offer is for. The adoption passes its own
 * offer's tier; a wonder's Doctrine grant and the faith reroll pass the
 * current government's.
 */
export function drawDoctrineOffer(
  state: GameState,
  player: Player,
  tier: number,
  reroll = false,
): DoctrineOffer {
  const bag = doctrineBagFor(state, player, tier);
  if (bag.length === 0) return { options: [] };
  const size = Math.max(HAND_POSITIONS, offerSize(state, player.id, 'doctrine', reroll));
  const options: DoctrineId[] = [];
  const take = (from: readonly DoctrineId[]): void => {
    const [pick] = drawWithoutReplacement(state, from, 1);
    if (pick !== undefined) options.push(pick);
  };
  const left = (): DoctrineId[] => bag.filter((id) => !options.includes(id));
  for (const position of drawDoctrinePositions(state, player)) {
    if (options.length >= size) break;
    const remaining = left();
    if (remaining.length === 0) break;
    const ofDeck =
      position.kind === 'deck' ? remaining.filter((id) => doctrineDef(id).decks.includes(position.deck)) : [];
    take(ofDeck.length > 0 ? ofDeck : remaining);
  }
  while (options.length < size) {
    const remaining = left();
    if (remaining.length === 0) break;
    take(remaining);
  }
  return { options };
}

/**
 * **How `drawDoctrineOffer` would deal the next hand, with no roll**: the bag, and
 * the deck that each card position names (`null` for the whole bag). The bots read
 * it to price a hand they have not seen.
 *
 * A seat has one list of positions. A rainbow seat draws its two decks when the
 * hand is dealt, so it has one list for each ordered pair, all equally likely.
 * `doctrineDeal` and `drawDoctrineOffer` must change together, and
 * `test/sim/handOdds.test.ts` compares them.
 */
export function doctrineDeal(
  state: GameState,
  player: Player,
  tier: number,
  reroll = false,
): { bag: DoctrineId[]; hands: (DeckId | null)[][] } {
  const bag = doctrineBagFor(state, player, tier);
  const size = Math.max(HAND_POSITIONS, offerSize(state, player.id, 'doctrine', reroll));
  const decks = player.decks;
  const pairs: DeckId[][] = [];
  if (isRainbowSeat(player)) {
    for (const first of decks) for (const second of decks) if (first !== second) pairs.push([first, second]);
  } else {
    pairs.push(decks.length === 0 ? [] : [decks[0]!, decks[1] ?? decks[0]!]);
  }
  return {
    bag,
    hands: pairs.map((pair) => Array.from({ length: size }, (_, index) => pair[index] ?? null)),
  };
}

// --- the ladder -------------------------------------------------------------

/**
 * What spending this empire's culture pool would do. `planProduction`'s sibling
 * a fourth bucket over (Entry XVIII.1's three shapes: plan · settle · windfall
 * wrapper), and the pure half of "would this empire draft".
 *
 * `culture` defaults to the real pool; a caller weighing a grant that has not
 * landed yet — forgotten hymns in a ruin, The Lyceum's fifteen — passes what the
 * pool *would* hold, which is what lets a choice card promise a draft before it
 * is taken.
 *
 * It takes the state because the price is the seat's own, discounts included
 * (`nextDraftCost`, Magisterial batch MG5).
 *
 * `null` when the pool does not cover the threshold.
 */
export interface DraftPlan {
  /** Culture the pool gives up: the threshold exactly. */
  cost: number;
  /** Culture left over, which stays in the pool toward the draft after this. */
  overflow: number;
}

export function planDraft(
  state: GameState,
  player: Player,
  culture = player.culturePool,
): DraftPlan | null {
  // A seat that pays for its next tier buys no hand.
  if (deckUpgradeOf(state, player) !== null) return null;
  const cost = nextDraftCost(state, player);
  return culture < cost ? null : { cost, overflow: culture - cost };
}

/** What a draft did, for the line the interface announces it in. */
export interface DraftCompletion {
  offer: OrderOffer;
}

/**
 * Spends one fill of the meter: the pool keeps the overflow and a hand is dealt
 * from `state.rng`.
 *
 * **The one completion routine for the culture bucket** (Entry XVIII.1), used by
 * both the end-of-turn phase and the windfall wrapper below, so the two paths
 * cannot differ on what a draft costs or deals.
 *
 * No draft is dealt while an offer waits: a second one on top of it would
 * destroy the first. The culture stays in the pool, and the draft happens when
 * the waiting offer is answered.
 *
 * **The hand is bought here**, so the price rises here (`tierPicks`), whether
 * the seat then takes a card or Reforms.
 *
 * A seat that is paying for its next tier spends the pool on that instead
 * (`settleDeckUpgrade`), and is dealt no hand in the same settlement.
 */
export function settleDraft(state: GameState, player: Player): DraftCompletion | null {
  const sc = player.statecraft;
  if (sc.pendingOrder !== undefined || sc.pendingDoctrine !== undefined) return null;
  if (settleDeckUpgrade(state, player)) return null;
  const plan = planDraft(state, player);
  if (!plan) return null;
  // **An exhausted pool charges nothing** (the design doc's rule 7). Asked before
  // anything changes, so a seat whose tier has run dry serialises exactly as it
  // did the turn before. The screen says why through `draftExhausted`.
  if (eligibleFor(state, player).length === 0) return null;

  player.culturePool = plan.overflow;
  // The banks are a line of the meters too — see `collectYields` (batch M3).
  bumpEconomy(state);
  sc.drafts += 1;
  sc.tierPicks += 1;
  const offer = drawOrderOffer(state, player);
  // **The hand keeps its price** (Magisterial batch MG5; the triage's reading
  // 11): the culture just taken from the pool, for the cards that pay from it
  // when a card is picked from the hand.
  offer.price = plan.cost;
  sc.pendingOrder = offer;
  return { offer };
}

// --- the Reform ---------------------------------------------------------------

/** Tiers and ages as the interface prints them, for a refusal's sentence. */
const TIER_NUMERAL = ['0', 'I', 'II', 'III', 'IV', 'V'] as const;

/** The tier a Reform would open, or `null` when there is none left to open. */
export function nextTierOf(state: GameState, player: Player): Band | null {
  const next = player.statecraft.tier + 1;
  if (next > LAST_BAND) return null;
  // Tier V is dealt to everybody once the last age is open, and it brings no
  // government, so a Reform into it would buy nothing.
  if (next > LAST_GOVERNMENT_TIER && greatWorkOpen(state)) return null;
  return next as Band;
}

/**
 * **What opening this tier costs, in culture**, past the hand the seat gives up
 * (`METER.upgradePrice`). The user, 2026-12-26: Tiers III and later need a large
 * investment. The user, 2026-12-27: so do Tiers I and II, by the same rule.
 * Discounts on a draft do not lower it.
 */
export function deckUpgradePrice(tier: Band): number {
  return METER.upgradePrice[tier] ?? 0;
}

/** The tier this seat is paying for and its price, or `null` when it pays for none. */
export function deckUpgradeOf(state: GameState, player: Player): { tier: Band; cost: number } | null {
  if (player.statecraft.upgrading !== true) return null;
  // Tier V is free to everybody once the last age opens, so a seat stops paying.
  const tier = nextTierOf(state, player);
  return tier === null ? null : { tier, cost: deckUpgradePrice(tier) };
}

/**
 * Opens the tier this seat is paying for, when its pool covers the price. The
 * rest of the culture stays in the pool. Returns whether a tier opened.
 */
function settleDeckUpgrade(state: GameState, player: Player): boolean {
  if (player.statecraft.upgrading !== true) return false;
  const upgrade = deckUpgradeOf(state, player);
  if (upgrade === null) {
    delete player.statecraft.upgrading;
    return false;
  }
  if (player.culturePool < upgrade.cost) return false;
  const sc = player.statecraft;
  player.culturePool -= upgrade.cost;
  delete sc.upgrading;
  // The old tier is not dealt again, and the price of a hand starts from the new
  // tier's first step. Tier V keeps the Tier IV price, count included (`draftCost`).
  sc.tier = upgrade.tier;
  if (upgrade.tier <= LAST_GOVERNMENT_TIER) sc.tierPicks = 0;
  bumpEconomy(state);
  const options = governmentsAtTier(upgrade.tier);
  if (options.length > 0) sc.pendingGovernment = { tier: upgrade.tier, options };
  return true;
}

/**
 * What a seat's first draft would cost after a Reform, discounts included. The
 * offer sheet prints it on the Reform button, so the player sees the jump before
 * the choice.
 */
export function draftCostAfterReform(state: GameState, player: Player): number {
  const next = nextTierOf(state, player);
  if (next === null || next > LAST_GOVERNMENT_TIER) return nextDraftCost(state, player);
  return draftCostFor(state, player, next, 0);
}

/**
 * Why this player cannot Reform, or `null` when they can.
 *
 * A Reform is an answer to an Order hand. The one other case is a tier with no
 * cards left (`draftExhausted`): no hand can be dealt there, so the seat pays
 * the price of the draft and Reforms with no hand on the table.
 *
 * The research age limits the tier (`METER.tiersAboveAge`). A seat that waits for
 * its age keeps drafting in its own tier.
 */
export function reformError(state: GameState, playerId: number): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  if (player.barbarian) return `${player.name} has no government to reform`;
  const next = nextTierOf(state, player);
  if (next === null) return 'There is no higher tier to open.';
  if (player.statecraft.upgrading === true) return `Your culture is already paying to open Tier ${TIER_NUMERAL[next]}.`;
  // A seat's tier may stand only so far above its research age (the user, 2026-12-26).
  const needs = next - METER.tiersAboveAge;
  if (researchAgeOf(player) < needs) {
    return `Tier ${TIER_NUMERAL[next]} opens when you know a technology of Age ${TIER_NUMERAL[needs]}.`;
  }
  // Two banked governments would leave the first one, and its Doctrine, unclaimed.
  if (player.statecraft.pendingGovernment !== undefined) return 'Choose your waiting government before you upgrade your decks again.';
  if (player.statecraft.pendingOrder === undefined && !draftExhausted(state, player)) {
    return 'You can upgrade your decks when you have an Order hand to answer.';
  }
  // The upgrade costs the hand, and this hand has already given a card.
  if (player.statecraft.pendingOrder?.picksLeft !== undefined) return 'You have already taken a card from this hand.';
  return null;
}

/**
 * **Reforms**: the seat gives up its hand to open the next tier
 * (`docs/plans/draft-reform-2026-12-23.md`). The interface calls this a deck
 * upgrade (the user, 2026-12-26); the code keeps the first name.
 *
 * The seat starts to pay the tier's price (`upgrading`), and the tier opens when its culture covers the price, which can
 * also be at once.
 *
 * Validates nothing: the rule is `reformError`'s.
 */
export function reformAt(state: GameState, player: Player): void {
  const sc = player.statecraft;
  if (nextTierOf(state, player) === null) return;
  if (sc.pendingOrder !== undefined) delete sc.pendingOrder;
  else player.culturePool -= nextDraftCost(state, player);
  sc.upgrading = true;
  bumpEconomy(state);
  settleDeckUpgrade(state, player);
}

/**
 * The mid-turn entry point: culture landed outside a phase, so settle it now.
 *
 * The fourth `settle…Windfall`, and the one `discoveries.ts` has been carrying a
 * stated absence for since Entry XX ("a `settleCultureWindfall` written today
 * would be a completion routine with nothing to complete"). There is something
 * to complete now. It is `settleDraft` plus nothing: a draft mutates no city's
 * derived state, so unlike the growth and production windfalls it owes the
 * mid-turn register no refresh — the empire owes the player a *decision*, and
 * the End Turn blocker is what collects it.
 *
 * One payment deals one hand. The player answers it before the next is dealt.
 */
export function settleCultureWindfall(state: GameState, player: Player): DraftCompletion | null {
  const done = settleDraft(state, player);
  settleCardPayouts(player, 'culture', undefined, done ? { kind: 'draft' } : null);
  return done;
}

/** What a lump of culture would complete, in words, or `null`. The card's preview. */
export function draftSettledBy(state: GameState, player: Player, grant: number): string | null {
  const upgrade = deckUpgradeOf(state, player);
  if (upgrade !== null) {
    return player.culturePool + grant < upgrade.cost ? null : `your upgrade to Tier ${TIER_NUMERAL[upgrade.tier]}`;
  }
  const plan = planDraft(state, player, player.culturePool + grant);
  return plan === null ? null : 'an Order draft';
}

/**
 * The Statecraft phase: every empire banks what it earned and drafts what it can
 * afford.
 *
 * Its position in `END_OF_TURN_PHASES` is a rules decision like every other
 * entry: directly after `advanceResearch`, because the two are the same shape —
 * an empire spending a pool `collectYields` filled at the top of the resolution
 * — and because a draft must be dealt from a board that has already grown, built
 * and learnt this turn. It is before `expandBorders` and that is harmless by
 * construction: border culture is a **separate channel** (`City.culture`) that
 * this phase never touches, which is the whole of "do not double-spend".
 *
 * The wild is skipped, exactly as `advanceResearch` skips it: it has no screen
 * to be asked on, so an offer left on that seat would hang forever behind a
 * blocker nobody can answer.
 *
 * There are no seals to tick — a seal is an absolute turn, compared rather than
 * maintained (see `SlottedOrder`).
 */
export function runStatecraft(state: GameState): void {
  for (const player of state.players) {
    if (player.barbarian) continue;
    // `settleDraft` deals nothing over a free hand that has just opened.
    openWaitingOrderOffer(state, player);
    settleDraft(state, player);
    openWaitingDoctrineOffer(state, player);
  }
}

// --- picking a card ---------------------------------------------------------

/**
 * Why this player cannot take this option, or `null` when they can.
 *
 * **The** gate: the `chooseOrder` command refuses with this sentence and the
 * offer card is built from exactly the offer it answers `null` about, so a card
 * a player can click is a command the reducer takes. `discoveryChoiceError`'s
 * shape, and it asks nothing about the turn — that is a question about the actor
 * and belongs to the command.
 */
export function orderChoiceError(
  state: GameState,
  playerId: number,
  optionIndex: unknown,
): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  const offer = player.statecraft.pendingOrder;
  if (!offer) return `${player.name} has no Statecraft draft awaiting a pick`;
  if (!Number.isInteger(optionIndex)) {
    return `chooseOrder needs an integer optionIndex, got ${String(optionIndex)}`;
  }
  const index = optionIndex as number;
  const size = offer.options.length;
  if (index < 0 || index >= size) return `Option ${index} is not one of the ${size} offered`;
  const id = offer.options[index];
  // Only reachable from a hand-edited save or a data file retuned under a live
  // game; an offer naming a row this build does not have is unanswerable.
  if (!isOrderId(id)) return `Option ${index} names no known Order`;
  return null;
}

/** What a pick did, for the announcement. */
export interface OrderChoice {
  id: OrderId;
  name: string;
  /** True when the card was a charter and its grant has just been written. */
  chartered: boolean;
}

/**
 * Takes one option and clears the offer, or keeps the hand open for one more card
 * (`cardPicksPerHand`). Validates nothing — the rule is
 * `orderChoiceError`'s and the command asks it first. `settleDiscovery`'s shape
 * exactly, and the mechanism rather than the rule.
 *
 * The offer is cleared **before** the card is added, for `settleDiscovery`'s
 * reason: anything reading `pendingOrder` during the addition would see a
 * decision that has in fact already been made. The key is *deleted* rather than
 * set to `undefined`, so a player who has answered a draft serialises identically
 * to one who has never had one.
 *
 * A new card lands in the **collection**, never in a slot. Slotting is its own
 * command because it is its own decision and it costs a seal — which is the
 * whole of Entry XV's swap friction, and would be given away by a draft that
 * auto-slotted.
 *
 * A card the empire already holds cannot be dealt (`livePool` filters what is
 * held out of the bag), so there is no second-copy case to answer — which is
 * the levelling ruling read from this end: a draft can only ever widen.
 */
export function settleOrderChoice(state: GameState, player: Player, optionIndex: number): OrderChoice | null {
  const sc = player.statecraft;
  const offer = sc.pendingOrder;
  if (!offer) return null;
  const id = offer.options[optionIndex];
  if (id === undefined || !isOrderId(id)) return null;

  // **A second card from the same hand** (The Estates General). The hand stays,
  // without the card just taken. The first pick reads the rule and writes the
  // count, so a hand that is half taken does not change under the player.
  const left = (offer.picksLeft ?? cardPicksPerHand(state, player.id)) - 1;
  const options = offer.options.filter((_, index) => index !== optionIndex);
  if (left > 0 && options.length > 0) {
    offer.options = options;
    offer.picksLeft = left;
  } else {
    delete sc.pendingOrder;
  }
  return addToCollection(player, id);
}

/**
 * Drops from a half-taken hand each card the seat came to hold another way, and
 * closes the hand when none is left. The card just taken can hand over another
 * card (`foreignCard`), and one card cannot be held twice.
 */
export function pruneOrderHand(player: Player): void {
  const sc = player.statecraft;
  const offer = sc.pendingOrder;
  if (offer?.picksLeft === undefined) return;
  offer.options = offer.options.filter((id) => !sc.orders.includes(id));
  if (offer.options.length === 0) delete sc.pendingOrder;
}

/**
 * Why this player cannot leave the rest of the hand, or `null` when they can.
 * Only a hand that already gave a card can be left (The Estates General). A new
 * hand is answered with a card or a deck upgrade.
 */
export function orderPassError(state: GameState, playerId: number): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  const offer = player.statecraft.pendingOrder;
  if (!offer) return `${player.name} has no Order hand to leave`;
  if (offer.picksLeft === undefined) return 'Take a card from this hand first.';
  return null;
}

/** Closes a half-taken hand. The rule is `orderPassError`'s. */
export function settleOrderPass(player: Player): void {
  delete player.statecraft.pendingOrder;
}

/**
 * **Adds a card to the collection, as a pick does** (Magisterial batch MG14):
 * the card joins `PlayerStatecraft.orders`, never a chair, and a charter
 * applies its grant at once (`applyCharter`, the decks rework D1a). It
 * touches no hand, which is the pick's own business (`settleOrderChoice`).
 *
 * Two callers: `settleOrderChoice`, the pick of an Order hand, and
 * `raiseOnDraft` (`cities.ts`), for the card The Cabinet of Curiosities draws
 * (`drawForeignCard`; the triage's reading 37). Each then settles the card
 * through `settleCardTaken` (`cities.ts`), which takes the state this does
 * not.
 */
export function addToCollection(player: Player, id: OrderId): OrderChoice {
  const sc = player.statecraft;
  if (!sc.orders.includes(id)) sc.orders.push(id);
  // **A charter acts on the pick** (the decks rework, D1a) — see `applyCharter`.
  const chartered = applyCharter(player, id);
  return { id, name: orderDef(id).name, chartered };
}

/**
 * **Applies a charter's grant to the seat, once** — the one writer of
 * `Player.charteredTechs`, `charteredBuildings` and `charteredRites`
 * (`CharterSpec` carries the whole argument for why a charter is a grant on
 * the pick and never a chair).
 *
 * Called by the verb that takes a card into the collection
 * (`addToCollection`, which the pick and The Cabinet of Curiosities' grant
 * share since Magisterial batch MG14) and by nothing else, so a second way to
 * draft a card would call this or not grant at all. (The reward hand's pick
 * was the other caller until batch C3 removed the reward hands.) A row that is no
 * charter writes nothing and answers `false`. Every list is grown by presence
 * — an id already there is left there — so a grant is idempotent and a save
 * that replays it lands on the same bytes.
 */
export function applyCharter(player: Player, id: OrderId): boolean {
  const charter = orderDef(id).charter;
  if (charter === undefined) return false;
  const { tech, building, rites } = charter.unlocks;
  if (tech !== undefined && !player.charteredTechs.includes(tech)) player.charteredTechs.push(tech);
  if (building !== undefined && !player.charteredBuildings.includes(building)) {
    player.charteredBuildings.push(building);
  }
  for (const rite of rites ?? []) {
    if (!player.charteredRites.includes(rite)) player.charteredRites.push(rite);
  }
  return true;
}

/**
 * **Pays the cards that pay when a card enters the collection** (Commerce
 * batch T7): the `cardDrafted` moment, paid at the capital through
 * `payOccasionRiders`. Without a capital, food and production land where that
 * function puts them. The Art Dealers rode the moment until batch R1. The
 * Court Painter (Magisterial batch MG2) and The Accessions Register (batch
 * MG5) ride it now.
 *
 * It is a function of its own, beside `applyCharter`, so that every way a card
 * enters the collection pays the same riders. It has one caller,
 * `settleCardTaken` (`cities.ts`), which every way a card enters the
 * collection goes through (Magisterial batch MG14):
 *
 *   · the pick of an Order hand (`applyChooseOrder`, `commands.ts`);
 *   · the card The Cabinet of Curiosities draws (`raiseOnDraft`, `cities.ts`;
 *     the triage's reading 37), with no price.
 *
 * `settleCardTaken` calls it last: after the card has been added and its
 * charter applied, after the law has been dropped for a charter, and after
 * the card's on-draft grants are paid. So the riders read the law the card
 * left.
 *
 * `price` is the culture the seat paid for the hand the card came from
 * (`OrderOffer.price`, Magisterial batch MG5). The pick reads it before
 * `settleOrderChoice` removes the hand, and it travels as the moment's
 * `handPrice` fact. A free hand has no price, and neither has a card a grant
 * hands over, so a rider that pays a share of the price pays nothing for
 * them.
 */
export function payCardDrafted(state: GameState, player: Player, price?: number): void {
  recordScalingOccasion(state, player.id, 'orderGained');
  const capital = capitalCityOf(state, player.id);
  payOccasionRiders(
    state,
    player,
    'cardDrafted',
    capital ? { col: capital.col, row: capital.row } : undefined,
    price === undefined ? {} : { handPrice: price },
  );
}

/**
 * **Can a free Order draft open for this seat now?** (Dominion batch D5, The
 * New Code.) Not while a draft or a Doctrine offer is waiting, and not when
 * the seat's decks have nothing left to deal in its tier (the
 * triage's reading 16). The rider asks this before it rides, so its ten-turn
 * stamp is written only for a draft that opens.
 */
export function freeDraftCanOpen(state: GameState, playerId: number): boolean {
  const player = playerById(state, playerId);
  if (!player || player.barbarian === true) return false;
  const sc = player.statecraft;
  if (sc.pendingOrder !== undefined || sc.pendingDoctrine !== undefined) return false;
  return eligibleFor(state, player).length > 0;
}

/**
 * **Opens an Order draft at once, free of culture** (Dominion batch D5, The New
 * Code). The draft count and the next draft's cost do not move (the triage's
 * reading 16): only the offer is dealt, from `state.rng`, as `settleDraft`
 * deals one. Returns false and changes nothing when no free draft can open.
 *
 * The hand carries no `price`, because it cost no culture (Magisterial batch
 * MG5; the Magisterial triage's reading 11).
 */
export function openFreeDraft(state: GameState, player: Player): boolean {
  if (!freeDraftCanOpen(state, player.id)) return false;
  player.statecraft.pendingOrder = drawOrderOffer(state, player);
  return true;
}

/** Earned hands wait behind the current decision. */
export function grantOrderDrafts(state: GameState, player: Player, count: number): void {
  const sc = player.statecraft;
  sc.waitingOrderOffers = (sc.waitingOrderOffers ?? 0) + count;
  openWaitingOrderOffer(state, player);
}

/** Deal one earned draft as soon as a hand can open. A pick or a Reform can release the next. */
export function openWaitingOrderOffer(state: GameState, player: Player): void {
  const sc = player.statecraft;
  if (!sc.waitingOrderOffers || !openFreeDraft(state, player)) return;
  if (--sc.waitingOrderOffers === 0) delete sc.waitingOrderOffers;
}

// --- the Doctrine offer's positions --------------------------------------------

/**
 * **The three positions of a Doctrine offer** (batch C3): one of the seat's
 * decks, its other deck, then either — *"one Doctrine from each deck, then a
 * third from either"*, the rule the reward hands dealt by until they were
 * removed. A rainbow seat, which holds every deck, samples two distinct decks
 * for the first two positions. The third position names no deck and is dealt from
 * the whole bag.
 */
export function drawDoctrinePositions(state: GameState, player: Player): DoctrinePosition[] {
  const decks = player.decks;
  let first: DeckId | undefined;
  let second: DeckId | undefined;
  if (isRainbowSeat(player)) {
    [first] = drawWithoutReplacement(state, decks, 1);
    [second] = drawWithoutReplacement(state, decks.filter((deck) => deck !== first), 1);
  } else {
    first = decks[0];
    second = decks[1] ?? decks[0];
  }
  const positions: DoctrinePosition[] = [];
  if (first !== undefined) positions.push({ kind: 'deck', deck: first });
  if (second !== undefined) positions.push({ kind: 'deck', deck: second });
  positions.push({ kind: 'either' });
  return positions;
}

// --- adoption ---------------------------------------------------------------

/**
 * Why this player cannot adopt this government, or `null` when they can.
 *
 * The offer is **banked**, so the only questions are whether one is banked at
 * all and whether the index names one of its three. There is no tier check
 * beyond that: a seat may put the choice off for as long as it likes.
 *
 * **A Doctrine offer that is waiting is answered first** (batch C3). An
 * adoption opens a Doctrine offer, and one written over a waiting offer (a
 * wonder's grant, or an earlier offer still unanswered) would throw that offer
 * away. `settleDraft` holds a draft back for the same reason.
 */
export function governmentChoiceError(
  state: GameState,
  playerId: number,
  choiceIndex: unknown,
): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  const offer = player.statecraft.pendingGovernment;
  if (!offer) return `${player.name} has no government offer to claim`;
  if (player.statecraft.pendingDoctrine !== undefined) {
    return `${player.name} must answer the waiting Doctrine offer before adopting a government`;
  }
  if (!Number.isInteger(choiceIndex)) {
    return `adoptGovernment needs an integer choiceIndex, got ${String(choiceIndex)}`;
  }
  const index = choiceIndex as number;
  if (index < 0 || index >= offer.options.length) {
    return `Choice ${index} is not one of the ${offer.options.length} offered`;
  }
  if (!isGovernmentId(offer.options[index])) return `Choice ${index} names no known government`;
  return null;
}

/** What an adoption did, for the announcement and the screens it re-opens. */
export interface GovernmentAdoption {
  id: GovernmentId;
  name: string;
  /** Cards that kept a chair in the new council, in their old seat order. */
  reseated: OrderId[];
  /** Cards that fitted no chair left and went back to the collection. */
  returned: OrderId[];
  /** The Doctrine offer the adoption opened, or `null` when no Doctrine was left to offer. */
  doctrines: DoctrineOffer | null;
}

/**
 * Adopts a government: **the chapter break** (Entry XV.b).
 *
 * Three things happen in one breath, and they are one decision rather than
 * three. The **chairs** change, so the array is rebuilt to the new
 * government's layout. The seated cards are **re-seated** in it as far as they
 * fit (`reseatCouncil`, batch C2): a card whose chair still exists and still
 * fits it keeps that chair, the rest move to free chairs that fit them, and
 * every seal is lifted so the player can re-lay the council at once; a card
 * that fits no chair left goes back to the collection with its progress. And a
 * **Doctrine offer opens** (batch C3: Doctrines of this government's tier from
 * the seat's decks, `drawDoctrineOffer`), drawn here rather than at the next
 * resolution because it belongs to *this* moment and a draw taken later would
 * be a draw taken from a moved generator. With no Doctrine left to offer, none
 * opens.
 *
 * Since Magisterial batch MG7 the adoption is also a moment the cards are paid
 * at (`governmentAdopted`, feature G), after the re-seating and the Triumph and
 * before the Doctrine draw.
 *
 * Since Magisterial batch MG12 the re-seating uses the fit the old council
 * granted (`chairFitFor`): while The Mixed Constitution sits in it, every card
 * fits every chair. If that card finds no chair in the new council, the fit
 * narrows and the council is re-seated again by the plain rule
 * (`settleCouncilFit`), before the moment pays.
 *
 * The banked offer is spent (the key deleted), so a tier's triple is claimed
 * once. Entry XV settles the open question: a government pick cannot be
 * revisited within a tier.
 *
 * Validates nothing — the rule is `governmentChoiceError`'s.
 */
export function adoptGovernmentAt(
  state: GameState,
  player: Player,
  choiceIndex: number,
): GovernmentAdoption | null {
  const sc = player.statecraft;
  const offer = sc.pendingGovernment;
  if (!offer) return null;
  const id = offer.options[choiceIndex];
  if (id === undefined || !isGovernmentId(id)) return null;

  // Spent before anything else, for `settleDiscovery`'s reason: the draw below
  // advances `state.rng`, and anything reading the banked offer during the
  // adoption would see a decision that has already been made.
  delete sc.pendingGovernment;

  // The old council, kept to re-seat from once the new chairs are laid out.
  const previous = sc.slots;
  // **And the fit the old council grants** (Magisterial batch MG12, The Mixed
  // Constitution; the triage's reading 24). Read before the government and
  // the chairs change, so while that card sits in the old council every card
  // is re-seated while chairs remain.
  const fit = chairFitFor(state, player.id);
  sc.government = id;
  // **The charter has changed hands, and the chair count below reads it**
  // (batch R1). A government is the first source of `liveEffects`, and the walk
  // is remembered — so without this line `chairCount` answered off whatever was
  // remembered under the stamps this command came in on: the **old** charter's
  // law in a played game, where a reader had warmed the memo a moment before,
  // and the **new** one in a replay of that game's own log, where nothing had
  // asked. Two boards, one log. The law shadow found it on turn 23 of a bot
  // game; it is latent on today's seeds only because no seat there holds a card
  // that opens a chair, and `cardExtraChairs` answers the same either way.
  //
  // Dropping it here also makes the count the one the comment below has always
  // claimed it was — *the new government with the old chairs* — rather than the
  // whole of the old charter.
  forgetTheLaw(state);
  // Rebuilt rather than resized: the new layout's slot 2 is not the old one's,
  // so carrying anything across by index would seat a card in the wrong kind
  // of chair. The cards are re-seated by type below instead.
  //
  // **To `chairCount` and not to `slotLayout`**, so a law that opens chairs of
  // its own (The King's Friends) opens them under every government this realm
  // ever adopts — which is the whole sentence that card makes. `chairCount`
  // reads the live law, which the memo below answers — so the announcement
  // comes **after** the rebuild, not before it: a bump in front of this line
  // would have the memo record the old slots as this government's first
  // reading, and a benched card would go on paying (found 2026-09-10, the
  // growing-orders pin). That is still true, and the drop above does not undo
  // it: the walk this count takes records the **old chairs**, and the drop after
  // the rebuild is what throws that reading away again. One drop each side, and
  // each for its own half of the sentence.
  const layout = chairLayoutUnder(state, player.id, id);
  rememberChairLayout(sc, layout);
  sc.slots = new Array<SlottedOrder | null>(layout.length).fill(null);
  // **The reroll's ladder starts again** (B1 rule 3, `docs/flags.md` (aaaaaa)):
  // a fresh charter arrives with a cheap reroll. An event write here, in the
  // one place a government changes hands, and never a countdown — see the
  // field's own docblock for why a *pick* still does not reset it.
  sc.rerollsTaken = 0;
  // **The malices take their chairs first, then the Orders are re-seated**
  // (§4 and batch C2): the debt is owed to the next wager rather than to the
  // government that owed it, so every malice this realm carries takes a chair
  // in the new layout, and the cards fill the chairs left. See `reseatCouncil`.
  reseatCouncil(player, previous, state.turn, fit);
  // A government is the first source of `liveEffects` and the re-seating above
  // rewrote every chair — two writes the meters fold, announced together (batch
  // M3, `slate.ts`). **And the slate dropped** (`forgetTheLaw`'s register): the
  // chair count above read the law with the new government and the *old*
  // chairs, and a memo warmed mid-rebuild answered for a benched Order as if
  // it still sat — the growing-orders pin caught it, 2026-09-10.
  forgetTheLaw(state);
  bumpEconomy(state);
  // **If the card that widened the fit found no chair in the new council**,
  // the fit is the plain one again, and the council is re-seated by it at
  // once (Magisterial batch MG12; reading 24). It does nothing otherwise.
  settleCouncilFit(state, player);
  refitSlots(state, player, 'reseat');
  // What the adoption did, read off the old council and the final one, in
  // the old seat order: so the second re-seating above is counted too.
  const seating = councilOutcome(previous, sc.slots);

  // The Writ Extends. **Before** the Doctrine draw, so a triumph that fills the
  // renown ladder opens its great-person offer before this empire is handed a
  // second card to answer — and so the two draws spend `state.rng` in an order
  // a replay reproduces.
  awardOccasion(state, player.id, 'governmentAdopted');

  // **And the cards pay on it** (Magisterial batch MG7, feature G; the
  // triage's reading 17): The Sed Festival's great person. After the
  // re-seating, so only a card in a chair of the new council pays, and after
  // the Triumph, so the Triumph keeps its place. Before the Doctrine draw, for
  // the Triumph's reason: a great-person offer opens before the seat is
  // handed a second hand, and the draws spend `state.rng` in an order a
  // replay reproduces. At the capital, so food and production a rider pays
  // land there.
  const capital = capitalCityOf(state, player.id);
  payOccasionRiders(
    state,
    player,
    'governmentAdopted',
    capital ? { col: capital.col, row: capital.row } : undefined,
  );

  const doctrines = drawDoctrineOffer(state, player, offer.tier);
  let opened: DoctrineOffer | null = null;
  if (doctrines.options.length > 0) {
    sc.pendingDoctrine = doctrines;
    opened = doctrines;
  }
  return {
    id,
    name: governmentDef(id).name,
    reseated: seating.reseated,
    returned: seating.returned,
    doctrines: opened,
  };
}

/**
 * Which cards of an old council are still seated in a new one, and which went
 * back to the collection, each in the old seat order.
 */
function councilOutcome(
  previous: readonly (SlottedOrder | null)[],
  now: readonly (SlottedOrder | null)[],
): { reseated: OrderId[]; returned: OrderId[] } {
  const reseated: OrderId[] = [];
  const returned: OrderId[] = [];
  for (const slot of previous) {
    if (slot === null || !isOrderId(slot.card)) continue;
    const card = slot.card;
    (now.some((one) => one?.card === card) ? reseated : returned).push(card);
  }
  return { reseated, returned };
}

/** Why this player cannot take this Doctrine, or `null`. `orderChoiceError`'s twin. */
export function doctrineChoiceError(
  state: GameState,
  playerId: number,
  optionIndex: unknown,
): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  const offer = player.statecraft.pendingDoctrine;
  if (!offer) return `${player.name} has no Doctrine offer awaiting a pick`;
  if (!Number.isInteger(optionIndex)) {
    return `chooseDoctrine needs an integer optionIndex, got ${String(optionIndex)}`;
  }
  const index = optionIndex as number;
  if (index < 0 || index >= offer.options.length) {
    return `Option ${index} is not one of the ${offer.options.length} offered`;
  }
  if (!isDoctrineId(offer.options[index])) return `Option ${index} names no known Doctrine`;
  return null;
}

/** Takes a Doctrine. Permanent and slotless — it joins a list and never leaves it. */
export function settleDoctrineChoice(
  player: Player,
  optionIndex: number,
  turn: number,
): { id: DoctrineId; name: string } | null {
  const sc = player.statecraft;
  const offer = sc.pendingDoctrine;
  if (!offer) return null;
  const id = offer.options[optionIndex];
  if (id === undefined || !isDoctrineId(id)) return null;
  delete sc.pendingDoctrine;
  sc.doctrines.push(id);
  (sc.doctrineTurns ??= {})[id] = turn;
  return { id, name: doctrineDef(id).name };
}

/** Why this player cannot pass on their Doctrine offer, or `null`. */
export function doctrineSkipError(state: GameState, playerId: number): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  if (!player.statecraft.pendingDoctrine) return `${player.name} has no Doctrine offer to pass on`;
  return null;
}

/**
 * **Passes on the Doctrine offer** (batch C3: *"the player takes one or
 * passes"*). The offer is spent and nothing is given back,
 * because a Doctrine offer is not a draft and nothing was paid to
 * deal it. A Doctrine passed over is not held, so a later offer of the same
 * tier (a wonder's Doctrine grant) may deal it again.
 */
export function settleDoctrineSkip(player: Player): boolean {
  const sc = player.statecraft;
  if (!sc.pendingDoctrine) return false;
  delete sc.pendingDoctrine;
  return true;
}

// --- what the interface asks ------------------------------------------------

/**
 * Is this empire owed a decision that must be made before the turn can end?
 *
 * Two of the three offers block and one deliberately does not: a draft and a
 * Doctrine offer are decisions the empire *owes the game*, exactly as a claimed
 * ruin is, while a banked government is a decision the empire is **allowed to
 * defer** — Entry XV makes adoption bankable on purpose, and a blocker on it
 * would delete the only reason banking exists.
 */
export function statecraftBlocker(player: Player): string | null {
  const sc = player.statecraft;
  if (sc.pendingOrder !== undefined) return 'an Order draft is waiting';
  if (sc.pendingDoctrine !== undefined) return 'a Doctrine offer is waiting';
  return null;
}

/** Is any Statecraft card waiting to be answered or claimed? The top bar's badge. */
export function hasStatecraftOffer(player: Player): boolean {
  const sc = player.statecraft;
  return (
    sc.pendingOrder !== undefined ||
    sc.pendingDoctrine !== undefined ||
    sc.pendingGovernment !== undefined
  );
}

/** The Orders of one pool, for the screen's browser. Re-exported for one import. */
export { slotCount };

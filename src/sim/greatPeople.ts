/**
 * Great people: the offer a filled renown bucket opens, the piece it puts on the
 * board, and its two verbs, the act and the work (`docs/great-people.md`).
 *
 * What this module is, and what it deliberately is not
 * ----------------------------------------------------
 * It is the **rules**: how the roster is drawn from, when a pick is legal, what
 * each family's act pays and what each family's work plants. It is emphatically
 * *not* a second evaluator — a legacy is a list of ordinary `CardEffect`s read
 * by `statecraft.ts`, which is still the only module in the game that switches
 * on `effect.kind`. Nothing below reads one. That is the same claim
 * `religion.ts` makes for a belief, made a fourth time, and it is what keeps
 * eighty names a data table.
 *
 * The shapes, and their precedents — every one of them inherited
 * -------------------------------------------------------------
 *   · **The offer** is `drawOrderOffer`'s (`statecraft.ts`): dealt from
 *     `state.rng` at the moment the bucket fills, stored on the player, spent by
 *     a command naming an **index**, blocking End Turn until it is answered.
 *     Entry XV's doctrine for the fifth time.
 *   · **The agent** is the augur's (`religion.ts`): a civilian with charges and
 *     two verbs, removed through `removeUnit` like every other disappearance.
 *     Its charge buys an *act* or a *work* rather than a rite or a god. The
 *     work always spends the person. The act spends it too, except under The
 *     Universal Genius (Magisterial batch MG13, the `actThenWork` rule): then
 *     the person acts, stays on the board marked `Unit.acted`, and is spent
 *     when it lays its work. Either way the legacy comes once, when the person
 *     is spent.
 *   · **The act** is Entry XVIII's windfall, four times over: every family pays
 *     through the `settle…Windfall` its bucket already has, so a scholar's
 *     beakers finish a technology by exactly the code an end-of-turn technology
 *     is finished by, and an engineer's hammers finish a granary by exactly the
 *     code a chop finishes one by.
 *   · **The work** is `buildImprovementAt`'s: a tile field written instantly,
 *     validated by `improvementErrorAt` — the *same* ground rules a worker's
 *     farm is held to — and the town that owns the ground refreshed through
 *     `refreshTileDerived`.
 *
 * The one thing here that is genuinely new is the **draw**, and it is new
 * because the roster is shared by the whole world. See `drawGreatPersonOffer`.
 *
 * Contention
 * ----------
 * Two seats can hold offers with the same name. The first seat to choose it
 * recruits the person. If the other seat picks that name, the command redraws
 * its offer. The log records both commands so replay repeats the same draw.
 */

import { purchaseDiscountLines } from './purchaseDiscount';
import {
  foldUnitCost,
  capitalCityOf,
  cityAt,
  claimTile,
  nearestOwnedCity,
  payConnectedNeighbours,
  payOccasionRiders,
  refreshCityDerived,
  refreshRingDerived,
  refreshTileDerived,
  seizeTile,
  settleProductionWindfall,
  realiseItem,
  spawnTileFor,
  holdProject,
  projectBurstHere,
  projectCost,
  type ProjectCompletionReport,
  takeTile,
} from './cities';
import { type ProjectId, type ProjectYield, projectDef } from './projectData';
import {
  FAMILIES,
  type Family,
  type GreatPersonId,
  type LegacyRevocation,
  ROSTER_AGES,
  greatPersonDef,
  isGreatPersonId,
  rosterOfAge,
} from './greatPeopleData';
import {
  type ImprovementId,
  improvementDef,
  workForFamily,
} from './improvementData';
import { improvementErrorAt, payWorkLaidRiders } from './improvements';
import {
  type Tile,
  getTileAt,
  offsetToAxial,
  raiseImprovement,
  tileHex,
  wrappedDistance,
} from './map';
import { nextFloat } from './rng';
import { cityHoldsPost } from './routes';
import { RULES } from './rulesData';
import {
  type City,
  type GameState,
  type GreatPersonOffer,
  type Player,
  type TimedEffect,
  type Unit,
  citiesOf,
  playerById,
  removeUnit,
  buyWithFaith,
  buyWithGold,
  unitById,
} from './state';
import { happinessOf } from './meters';
import { writeEstablishedPost } from './posts';
import { planRecruitment, renownThreshold, settleRenownWindfall } from './renown';
import {
  cardActionRule,
  faithPaysForGold,
  cardPurchaseRiders,
  cardAmplifier,
  cardOfferFamily,
  cardRangedRule,
  cardWorkDiscount,
  payWindfallGrants,
  spendableGold,
  townRangeReach,
  windfallPayout,
  windfallPayoutIsEmpty,
} from './statecraft/evaluator';
import {
  offerSize,
  openWaitingOrderOffer,
  recordScalingOccasion,
  settleCultureWindfall,
} from './statecraft/draft';
import type { ActionRuleId, CardEffect } from './statecraftData';
import { hasAbility, settleResearchWindfall } from './tech';
import { ABILITY_TECH, highestAge, techDef } from './techData';
import { unitDef, unitMaxHp } from './unitData';
// The empire's live share of a piece's maximum health — iron's ten points (R2).
import { unitHealthBonus } from './resourceEffects';
import { recomputeVisibilityFor } from './visibility';
import { bumpEconomy } from './slate';

const PEOPLE = RULES.greatPeople;

// --- what a piece is --------------------------------------------------------

/**
 * The roster row a recruited great person stands on the board as.
 *
 * A constant rather than a lookup because there is exactly one such row, and
 * `UnitDef.greatWork` is what every *rule* asks — this is only the answer to
 * "which piece do I mint", which is a question about the one row that exists.
 * A second agent type (a great admiral the day naval units land) makes this a
 * lookup off the family, and `settleGreatPersonChoice` is the one line that
 * changes; nothing else in this file names a unit type at all.
 */
const GREAT_PERSON_UNIT = 'greatPerson' as const;

/** Is this piece a great person — a unit whose charge is an act or a work? */
export function isGreatPerson(unit: Unit): boolean {
  return unitDef(unit.type).greatWork === true;
}

/** Which person this piece is, or `null` when it is not one at all. */
export function personOf(unit: Unit): GreatPersonId | null {
  const id = unit.person;
  return id !== undefined && isGreatPersonId(id) ? id : null;
}

/** Which family this piece serves, or `null`. The switch both verbs turn on. */
export function familyOf(unit: Unit): Family | null {
  const id = personOf(unit);
  return id === null ? null : greatPersonDef(id).family;
}

// --- the draw ---------------------------------------------------------------

/** An early grant uses the first roster. Once the empire reaches that age, the two ages match. */
export function rosterAgeFor(techAge: number): number {
  const first = ROSTER_AGES[0] ?? 2;
  const last = ROSTER_AGES[ROSTER_AGES.length - 1] ?? first;
  return Math.min(last, Math.max(first, Math.floor(techAge)));
}

/** The roster age this empire draws from, read off what it has researched. */
function rosterAgeOf(player: Player): number {
  return rosterAgeFor(highestAge(player.techsResearched));
}

/**
 * The ages a draw walks, in the order it walks them: **this one, then the
 * previous ones descending, then the next ones ascending**.
 *
 * The spill rule (`docs/great-people.md`), written once as an ordering rather
 * than three times as a special case. A short age reaches backwards first —
 * *the forgotten*, recruited late — and only then forwards — *ahead of their
 * time* — and both readings are flavour the annal can state. Nothing is ever
 * excluded: the walk covers every age the table holds, so an offer is empty only
 * when the **whole roster** is spent.
 */
export function spillOrder(age: number): number[] {
  const before = ROSTER_AGES.filter((a) => a < age).sort((a, b) => b - a);
  const after = ROSTER_AGES.filter((a) => a > age).sort((a, b) => a - b);
  return [age, ...before, ...after];
}

/**
 * The names this empire could be dealt, in draw order, already spilled.
 *
 * Ages are taken whole and in `spillOrder`, and the walk **stops as soon as the
 * list can fill the hand** — which is the precise reading of "if the age's pool
 * has fewer than `offerSize` names, draw from the previous age's unclaimed
 * first". An age with plenty therefore never leaks a name from the age beside
 * it, and an age with two hands back two of its own plus enough of the previous
 * one to make up the difference.
 */
export function greatPersonPool(
  state: GameState,
  player: Player,
  size: number,
  family?: Family,
): GreatPersonId[] {
  const spent = new Set<GreatPersonId>(state.recruited);
  const list: GreatPersonId[] = [];
  for (const age of spillOrder(rosterAgeOf(player))) {
    for (const id of rosterOfAge(age)) {
      if (spent.has(id)) continue;
      // **A narrowed draft is the same walk with one clause** (Entry LVIII —
      // The Turning Heavens' "a draft of scholars"). It filters and never
      // reorders, so a narrowed pool is a subsequence of the ordinary one and
      // the spill still reaches back an age at a time until the hand can fill.
      // A family with fewer names than the hand wants simply deals fewer, which
      // is what a spent roster already does.
      if (family !== undefined && greatPersonDef(id).family !== family) continue;
      list.push(id);
    }
    if (list.length >= size) break;
  }
  return list;
}

/**
 * The base every candidate's weight starts from. See `greatPersonWeights`.
 *
 * A thousand rather than one because the weights are **integers**: a share is
 * `floor(1000 × fed / total)`, so the arithmetic is exact on every engine and a
 * replay cannot drift on a rounding difference. `drawDiscoveryOffer` gets this
 * for free by weighting with whole numbers off a data row; this one computes its
 * weights, so it has to buy the same guarantee deliberately.
 */
const WEIGHT_BASE = 1000;

/**
 * How likely each candidate is, given what has fed this empire's renown.
 *
 * **The feed biases the draw and never restricts it** — the first of the three
 * rules `docs/great-people.md` gives for a roster smaller than the game needs.
 * A candidate's weight is
 *
 *     WEIGHT_BASE + floor(WEIGHT_BASE × renownByFamily[family] / total)
 *
 * so an empire that has fed nothing sees a flat bag, and an empire whose renown
 * came *entirely* from libraries sees scholars at twice the weight of everybody
 * else and **nobody at zero**. Twice is the whole range on purpose: a bias a
 * player can feel, and never a family they can lock themselves out of by
 * building the wrong things for forty turns.
 *
 * Returned as a parallel array to `candidates`, so the draw below walks one list
 * in one order and the ordering is the candidate list's own — which is file
 * order, which is an order the data carries.
 */
export function greatPersonWeights(
  player: Player,
  candidates: readonly GreatPersonId[],
): number[] {
  let total = 0;
  for (const family of FAMILIES) total += Math.max(0, player.renownByFamily[family] ?? 0);
  return candidates.map((id) => {
    if (total <= 0) return WEIGHT_BASE;
    const fed = Math.max(0, player.renownByFamily[greatPersonDef(id).family] ?? 0);
    return WEIGHT_BASE + Math.floor((WEIGHT_BASE * fed) / total);
  });
}

/**
 * What the next great-person draw deals from: the hand size, the family a card
 * narrows it to, the names in the bag and the weight of each.
 *
 * The draw (`drawGreatPersonOffer`) and the Renown tab's odds
 * (`greatPersonOdds`) both read this, so the odds cannot drift from the draw.
 * It reads the state and changes nothing.
 *
 * **A Court of Merchants narrows an unnarrowed hand** (batch C3, ruled in
 * `docs/flags.md` item (pppppp)). It is asked only when the caller named no
 * family of its own, so the Academy's scholar draft (a hand somebody bought as
 * scholars) is untouched, and so is a reroll that deals a narrowed hand again.
 *
 * **And it falls back rather than locking.** If the family has nobody left
 * uncalled, the ordinary weighted hand is dealt instead of an empty one. The
 * draw is weighted rather than restricted so that a spent roster banks rather
 * than blocks, and a card that could empty one family and then deal nothing
 * would take that away. It is checked against the pool rather than against a
 * roster count, so it asks the question `greatPersonPool` answers, the spill
 * included.
 */
export interface GreatPersonBag {
  /** The offer size `offerSize` gives, before the bag caps it. */
  size: number;
  /** How many names the draw will deal: the size, capped by the bag. */
  wanted: number;
  /** The family the hand is narrowed to, or `undefined` for the whole roster. */
  family?: Family;
  /** The names in the bag, in draw order (`greatPersonPool`). */
  candidates: GreatPersonId[];
  /** Each candidate's weight, parallel to `candidates` (`greatPersonWeights`). */
  weights: number[];
}

export function greatPersonBag(state: GameState, player: Player, family?: Family, reroll = false): GreatPersonBag {
  const size = offerSize(state, player.id, 'greatPerson', reroll);
  const narrowed = family !== undefined ? family : narrowingFamily(state, player, size);
  const candidates = greatPersonPool(state, player, size, narrowed);
  const weights = greatPersonWeights(player, candidates);
  const wanted = Math.min(Math.max(0, Math.floor(size)), candidates.length);
  return narrowed === undefined
    ? { size, wanted, candidates, weights }
    : { size, wanted, family: narrowed, candidates, weights };
}

/**
 * The odds of the next great-person offer, for the Renown tab (batch GP1 of
 * 2026-11-12, `docs/flags.md` item (mmmmmmm)).
 */
export interface GreatPersonOdds {
  /** How many names the next offer deals. Zero when the roster is spent. */
  wanted: number;
  /** The family a card narrows the hand to, if any. */
  family?: Family;
  /** The roster age this empire draws from first. */
  age: number;
  /** The unclaimed names of that age that the draw may deal. */
  ageLeft: number;
  /** The ages whose names are in the bag, in the order the draw walks them. */
  ages: number[];
  /**
   * For each family in `FAMILIES` order: the names of that family in the bag,
   * and the chance that a name in the offer is of that family (0 to 1).
   */
  families: { family: Family; names: number; chance: number }[];
}

/**
 * **The chance that a name in the next offer comes from each family**, worked
 * out exactly from the draw's own bag and weights (`greatPersonBag`).
 *
 * The draw takes `wanted` names one at a time, without replacement, each with
 * a chance equal to its weight over the weight left in the bag. The chance
 * here is the expected share of the hand: the expected number of a family's
 * names in the offer, divided by the offer's size. For a hand of one it is the
 * family's share of the bag's weight. For a larger hand, a family with few
 * names left gets less than its weight share, because a name that is taken
 * cannot be drawn again. A family with no name in the bag has no chance.
 *
 * The walk groups names with the same family and weight, because the draw
 * cannot tell them apart. A state is how many names of each group the hand
 * has taken, and there are few such states.
 */
export function greatPersonOdds(state: GameState, player: Player): GreatPersonOdds {
  const bag = greatPersonBag(state, player);
  const age = rosterAgeOf(player);
  const ageOf = (id: GreatPersonId): number => greatPersonDef(id).age;
  const ages = spillOrder(age).filter((walked) => bag.candidates.some((id) => ageOf(id) === walked));
  const ageLeft = bag.candidates.filter((id) => ageOf(id) === age).length;

  // The groups: one for each (family, weight), in the order the bag shows them.
  const groups: { family: Family; weight: number; count: number }[] = [];
  bag.candidates.forEach((id, at) => {
    const family = greatPersonDef(id).family;
    const weight = bag.weights[at]!;
    const group = groups.find((one) => one.family === family && one.weight === weight);
    if (group) group.count += 1;
    else groups.push({ family, weight, count: 1 });
  });

  // Walk the draw one pick at a time. Each state is how many names of each
  // group the hand has taken so far, and the chance of reaching that state.
  const expected = groups.map(() => 0);
  let layer: { taken: number[]; chance: number }[] = [{ taken: groups.map(() => 0), chance: 1 }];
  for (let pick = 0; pick < bag.wanted; pick++) {
    const next: { taken: number[]; chance: number }[] = [];
    for (const here of layer) {
      let total = 0;
      groups.forEach((group, at) => {
        total += (group.count - here.taken[at]!) * group.weight;
      });
      // The draw's own guard: a bag with no weight left deals nothing more.
      if (total <= 0) continue;
      groups.forEach((group, at) => {
        const left = group.count - here.taken[at]!;
        if (left <= 0 || group.weight <= 0) return;
        const chance = (here.chance * left * group.weight) / total;
        expected[at] = expected[at]! + chance;
        const taken = [...here.taken];
        taken[at] = taken[at]! + 1;
        const same = next.find((one) => one.taken.every((n, i) => n === taken[i]));
        if (same) same.chance += chance;
        else next.push({ taken, chance });
      });
    }
    layer = next;
  }

  const families = FAMILIES.map((family) => {
    let names = 0;
    let share = 0;
    groups.forEach((group, at) => {
      if (group.family !== family) return;
      names += group.count;
      share += expected[at]!;
    });
    return { family, names, chance: bag.wanted > 0 ? share / bag.wanted : 0 };
  });
  const odds: GreatPersonOdds = { wanted: bag.wanted, age, ageLeft, ages, families };
  if (bag.family !== undefined) odds.family = bag.family;
  return odds;
}

/**
 * Deals one great-person offer: `offerSize` names from the (spilled) pool,
 * without replacement, weighted by the feed.
 *
 * `drawDiscoveryOffer`'s walk with computed weights instead of tabled ones, and
 * `drawWithoutReplacement`'s guarantee: **every draw spends exactly one roll**
 * whether or not the bag was long enough, because a conditional roll is the one
 * way a replay falls out of step with the game it replays.
 *
 * **How many is asked of `offerSize`** (`statecraft.ts`), the one evaluator all
 * five drafts share, at the moment the offer opens — so John Dee's own legacy
 * widens the next empire's recruitment with nothing written here.
 *
 * An offer with **no options at all** is the honest answer when the whole roster
 * is spent, and its caller (`settleRenownWindfall`) is what turns that into "the
 * renown just banks" rather than into a blocker nobody can answer.
 *
 * `family` narrows the *pool* and nothing else (Entry LVIII, The Turning
 * Heavens): the weights, the walk and the rolls are the ordinary ones, so a
 * narrowed draft is the same machine with a shorter bag. Absent — which is every
 * caller but one — is the whole roster, and a game with no such row deals
 * byte-identically to one played before the parameter existed.
 *
 * It is also **written onto the offer** (schema 85), which is the one thing about
 * a hand that could not be read back off it: the reroll deals the hand again and
 * has to deal it as what it was dealt as, or a scholar draft somebody bought
 * would widen into the whole roster the moment they asked again. Set only when
 * one was given, so an ordinary hand serialises exactly as it always has.
 */
export function drawGreatPersonOffer(
  state: GameState,
  player: Player,
  family?: Family,
  reroll = false,
): GreatPersonOffer {
  // The bag, its weights and the hand size come from `greatPersonBag`, which
  // the Renown tab's odds read too (`greatPersonOdds`), so the odds a player is
  // shown are this draw's own.
  const bag = greatPersonBag(state, player, family, reroll);
  const narrowed = bag.family;
  const remaining = [...bag.candidates];
  const weights = [...bag.weights];
  const wanted = bag.wanted;
  const options: GreatPersonId[] = [];

  for (let taken = 0; taken < wanted; taken++) {
    let total = 0;
    for (const weight of weights) total += weight;
    // Unreachable while `WEIGHT_BASE` is positive; the guard is here so a
    // retuned base cannot turn this into a division by zero.
    if (total <= 0) break;
    let roll = nextFloat(state.rng) * total;
    let chosen = remaining.length - 1;
    for (let i = 0; i < remaining.length; i++) {
      roll -= weights[i]!;
      if (roll < 0) {
        chosen = i;
        break;
      }
    }
    options.push(remaining[chosen]!);
    remaining.splice(chosen, 1);
    weights.splice(chosen, 1);
  }
  // The narrowing a card made is written onto the hand exactly as one a caller
  // named is, and for the same reason: a reroll deals the hand again as what it
  // was dealt as. A seat that loses the card mid-hand still redeals merchants,
  // which is the honest reading of "this is the hand you were dealt".
  const offer: GreatPersonOffer = narrowed === undefined ? { options } : { options, family: narrowed };
  if (reroll && options.length > offerSize(state, player.id, 'greatPerson')) offer.widenedOnReroll = true;
  return offer;
}

/**
 * The family this empire's law narrows an unnamed great-person draft to, or
 * `undefined` — A Court of Merchants, with its fallback applied.
 *
 * Two questions and both are the ruling's: does a card narrow the draw at all
 * (`cardOfferFamily`), and has that family anybody left to call. A family that
 * is spent answers `undefined` and the hand is dealt the ordinary way.
 *
 * Kept beside the draw rather than inside `greatPersonPool`, because the pool is
 * asked with a family by three callers that mean it literally and this is the
 * one caller that means it as a preference.
 */
function narrowingFamily(state: GameState, player: Player, size: number): Family | undefined {
  const wanted = cardOfferFamily(state, player.id);
  if (wanted === undefined) return undefined;
  return greatPersonPool(state, player, size, wanted).length === 0 ? undefined : wanted;
}

// --- buying the recruitment -------------------------------------------------

/**
 * Which bank an early recruitment is bought out of. `PurchaseCurrency`'s twin,
 * kept here rather than imported for `purchase.ts`'s reason: what is for sale is
 * not an *item*, so it is not that module's question.
 */
type OfferCurrency = 'gold' | 'faith';

/**
 * **What may be bought at the offer.** Two of them buy a rung of the ladder and
 * are named for the bank that pays; the third buys a narrowed draft outright and
 * is named for what it is.
 *
 * One union rather than a currency plus a flag, because these are three
 * *purchases* a law may open and only the register below knows what each one
 * costs, which bank it charges and what it deals. The command names one of them
 * (`purchaseGreatPersonOffer`), and a fourth is a row here plus an
 * `ActionRuleId` — no second command and no second draft path.
 */
export type OfferPurchaseId = 'gold' | 'faith' | 'scholarDraft';

/** Every purchase in `OfferPurchaseId`, for validation and for the tests. */
export const OFFER_PURCHASE_IDS: readonly OfferPurchaseId[] = ['gold', 'faith', 'scholarDraft'];

interface OfferPurchaseDef {
  /** Which bank pays. */
  currency: OfferCurrency;
  /** The card clause that opens this purchase. */
  rule: ActionRuleId;
  price: (state: GameState, player: Player) => { source: string; amount: number };
  /** Narrows the draw to one family. Absent deals from the whole roster. */
  family?: Family;
  /**
   * True when what is bought is a **rung of the ladder**: renown is poured to
   * the threshold through `settleRenownWindfall`, the pool is spent down to the
   * overflow, and the next recruitment is dearer for it.
   *
   * False when what is bought is the **draft itself** — The Academy's scholars,
   * the user's ruling of 2026-09-03 (*"shouldn't scale the renown costs"*): the
   * hand is dealt on the spot, the pool is not touched and the threshold does
   * not move. What a *pick* costs is unchanged either way, because that is the
   * pick's own arithmetic (`settleGreatPersonChoice` climbs
   * `greatPeopleRecruited` for every name anybody takes, however the offer was
   * opened) — a purchase that also rewrote the pick would be a second
   * recruitment rule.
   */
  ladder: boolean;
}

function recruitmentPrice(state: GameState, player: Player, currency: OfferCurrency, rate: number) {
  const renown = renownThreshold(state, player);
  return { source: `${renown} renown × ${rate} ${currency}`, amount: renown * rate };
}

/** Each offer uses its own currency, price and recruitment rule. */
const OFFER_PURCHASES: Record<OfferPurchaseId, OfferPurchaseDef> = {
  gold: {
    currency: 'gold',
    rule: 'buyGreatPersonWithGold',
    price: (state, player) => recruitmentPrice(state, player, 'gold', PEOPLE.offerGoldPerRenown),
    ladder: true,
  },
  faith: {
    currency: 'faith',
    rule: 'buyGreatPersonWithFaith',
    price: (state, player) => recruitmentPrice(state, player, 'faith', PEOPLE.offerFaithPerRenown),
    ladder: true,
  },
  scholarDraft: {
    currency: 'faith',
    rule: 'buyScholarDraftWithFaith',
    price: () => ({ source: 'Scholar draft price', amount: PEOPLE.scholarDraftFaith }),
    family: 'scholar',
    ladder: false,
  },
};

/** Is this one of the three purchases? The reducer's and the gate's question. */
function isOfferPurchaseId(value: unknown): value is OfferPurchaseId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(OFFER_PURCHASES, value);
}

/**
 * **What this purchase costs this empire**, out of the bank its row names, or out
 * of `currency` when the caller names one. The gold recruitment paid in faith
 * (The Commendams) costs the same figure.
 */
export function explainGreatPersonOfferPrice(
  state: GameState,
  playerId: number,
  purchase: OfferPurchaseId,
  currency: OfferCurrency = OFFER_PURCHASES[purchase].currency,
) {
  const player = state.players[playerId]!;
  const def = OFFER_PURCHASES[purchase];
  const base = currency === def.currency
    ? def.price(state, player)
    : recruitmentPrice(state, player, currency, PEOPLE.offerGoldPerRenown);
  const riders = cardPurchaseRiders(state, playerId, 'greatPerson', undefined, undefined, undefined, currency);
  return [base, ...purchaseDiscountLines(base.amount, riders)];
}

export function greatPersonOfferPrice(
  state: GameState,
  playerId: number,
  purchase: OfferPurchaseId,
  currency?: OfferCurrency,
): number {
  return foldUnitCost(explainGreatPersonOfferPrice(state, playerId, purchase, currency));
}

/** Which bank this purchase charges. The interface's coin, and the refusal's. */
export function greatPersonOfferBank(purchase: OfferPurchaseId): OfferCurrency {
  return OFFER_PURCHASES[purchase].currency;
}

/**
 * **Is this purchase open to this empire at all** — does its law name it?
 *
 * `rerollDoorOpen`'s twin (`religion.ts`), and here for that function's reason
 * exactly: the interface has two different silences to keep. A purchase the law
 * has not opened draws **no control** — a button for a rule the empire has never
 * met is a question it cannot answer — while a purchase that is open and cannot
 * be afforded draws a greyed one carrying `greatPersonPurchaseError`'s sentence,
 * because a price nobody can see is a plan nobody can make.
 *
 * Asked as a question rather than read out of a refusal's words, so the two
 * silences never have to be told apart by matching on prose.
 */
export function greatPersonPurchaseOpen(
  state: GameState,
  playerId: number,
  purchase: OfferPurchaseId,
): boolean {
  return cardActionRule(state, playerId, OFFER_PURCHASES[purchase].rule);
}

/**
 * Why this empire cannot make this purchase at the offer, or `null`.
 *
 * **A great person is neither built nor bought — it is *called*** (CLAUDE.md),
 * and this does not change that by a word: `UnitDef.greatWork` is still refused
 * by `buildError` and by `purchaseError`, and no coin anywhere puts a piece on
 * the board. What is for sale is the **recruitment** — the moment the ladder
 * would have opened an offer, or the draft that moment deals — which is why the
 * settlement below opens an offer rather than minting anybody, and why a seat
 * that already holds one is refused: it has nothing to buy.
 *
 * The gate is a `rule` clause and therefore a *card's* to grant, which is the
 * whole of The Commonwealth, The Magisterium and now The Academy. Refusals in
 * precedence, each a different sentence: who you are, what your law allows, what
 * you already owe the game, whether the roster has anybody left **to deal from
 * under this purchase's own narrowing**, and only then the money.
 *
 * Nothing here mutates, the spent-roster clause included — the pool is read, not
 * drawn from — so a refusal leaves the state byte-identical, which is what lets
 * the reducer ask this before the bank is charged.
 */
export function greatPersonPurchaseError(
  state: GameState,
  playerId: number,
  purchase: unknown,
  /** The bank that pays. Absent means the purchase's own. */
  paidIn?: OfferCurrency,
): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  if (!isOfferPurchaseId(purchase)) {
    return `purchaseGreatPersonOffer needs one of ${OFFER_PURCHASE_IDS.join(', ')}, got ${String(purchase)}`;
  }
  const def = OFFER_PURCHASES[purchase];
  if (!cardActionRule(state, playerId, def.rule)) {
    return `${player.name}'s law does not let ${purchaseWords(purchase)} be bought with ${def.currency}`;
  }
  const currency = paidIn ?? def.currency;
  if (currency !== def.currency &&
      !(purchase === 'gold' && currency === 'faith' && faithPaysForGold(state, playerId))) {
    return `${purchaseWords(purchase)} is bought with ${def.currency}, not ${String(currency)}`;
  }
  if (purchase === 'gold' && !hasAbility(state, playerId, 'ancestorRites')) {
    const tech = ABILITY_TECH.get('ancestorRites')!;
    return `To recruit Great People, research ${techDef(tech).name} or gain the ability from a card.`;
  }
  if (player.greatPersonOffer !== undefined) {
    return `${player.name} already has a great person waiting to be chosen`;
  }
  // The honest refusal rather than a silent purchase of nothing: a spent roster
  // is `settleRenownWindfall`'s "bank rather than block", asked *before* the
  // money changes hands instead of after. A narrowed purchase asks it of its own
  // family, because a world with nobody but generals left has nothing to sell
  // The Academy either.
  if (greatPersonPool(state, player, 1, def.family).length === 0) {
    return def.family === undefined
      ? 'every great person in the world has already been called'
      : `every great ${def.family} in the world has already been called`;
  }
  const price = greatPersonOfferPrice(state, player.id, purchase, currency);
  const held = currency === 'gold' ? player.gold : player.faithPool;
  // Gold may go below zero under Letters of Credit (Commerce batch T6, the
  // triage's reading 25), through the one helper the three gold gates ask.
  const spendable = currency === 'gold' ? spendableGold(state, playerId) : held;
  if (spendable < price) {
    return spendable === held
      ? `${player.name} needs ${price} ${currency} and has ${held}`
      : `${player.name} needs ${price} ${currency} and may spend ${Math.floor(spendable)}, credit included`;
  }
  return null;
}

/** What each purchase is called in a refusal. Plain words, never an id. */
function purchaseWords(purchase: OfferPurchaseId): string {
  const family = OFFER_PURCHASES[purchase].family;
  return family === undefined
    ? 'a great person waiting to be called'
    : `a draft of great ${family}s`;
}

/**
 * Makes the purchase. Validates nothing — `greatPersonPurchaseError` is the rule
 * and the command asks it first.
 *
 * **One draft path, and two ways of paying for it.** A *ladder* purchase charges
 * the bank and then covers the threshold through `settleRenownWindfall` — the
 * fifth Entry XVIII seam and the only way renown is ever added — with exactly
 * what it still wants, so the offer opens by the same code an end-of-turn
 * trickle opens one by. A *draft* purchase (The Academy's scholars) charges the
 * bank and deals the hand itself, through the same `drawGreatPersonOffer` every
 * other offer in the game comes out of, with the renown pool and the threshold
 * untouched: it is buying the hand, not the rung, so pouring renown into the
 * pool would be the game charging for it twice.
 *
 * Both end in the same place — an offer on the player, blocking End Turn, spent
 * by `chooseGreatPerson` — and neither spends the roster or touches
 * `state.recruited`, which is still the pick's own business.
 *
 * The ladder grant names **no family**, which is deliberate: gold buys a
 * hearing, not a reputation, so the feed record — and therefore the weighting of
 * the draw — is left exactly as the empire's own buildings made it. A narrowed
 * draft names one only to *pick the bag*, and likewise feeds nothing.
 */
export function purchaseGreatPersonOfferAt(
  state: GameState,
  player: Player,
  purchase: OfferPurchaseId,
  paidIn?: OfferCurrency,
): GreatPersonOffer | null {
  const def = OFFER_PURCHASES[purchase];
  const currency = paidIn ?? def.currency;
  const price = greatPersonOfferPrice(state, player.id, purchase, currency);
  let offer: GreatPersonOffer | null;
  if (def.ladder) {
    chargeBank(state, player, currency, price);
    const owed = Math.max(0, renownThreshold(state, player) - player.renownPool);
    offer = settleRenownWindfall(state, player, [{ family: null, amount: owed }]);
  } else {
    offer = drawGreatPersonOffer(state, player, def.family);
    if (offer.options.length === 0) return null;
    chargeBank(state, player, currency, price);
    player.greatPersonOffer = offer;
  }
  // Purchase rewards can grant renown. Install the bought offer before they pay.
  payOccasionRiders(state, player, 'purchase', undefined,
    currency === 'gold' ? { gold: price } : { faith: price });
  return offer;
}

/**
 * **A great person granted outright**, by a commission's reward
 * (`CommissionReward.greatPerson`) or a rider's grant
 * (`WindfallGrantSpec.greatPerson`, Scientific batch S8, The Invitations).
 * Returns the words for the report.
 *
 * When the empire may call great people and has none waiting, an offer is
 * dealt now, narrowed to the family named (the draw the Academy's scholar
 * draft uses). Otherwise the ladder is filled to its next rung instead (the
 * grant The Laureate pays), so the person arrives as soon as the waiting one
 * is chosen or the rites are known. Moved here from `commissions.ts` in batch
 * S8, so the two callers share one routine.
 */
export function grantGreatPersonOffer(state: GameState, player: Player, family: Family | 'any', allowEarly = false): string {
  const narrowed = family === 'any' ? undefined : family;
  const word = narrowed === undefined ? 'a great person' : `a great ${narrowed}`;
  if (player.greatPersonOffer === undefined && (allowEarly || hasAbility(state, player.id, 'ancestorRites'))) {
    const offer = drawGreatPersonOffer(state, player, narrowed);
    if (offer.options.length > 0) {
      player.greatPersonOffer = offer;
      bumpEconomy(state);
      return `${word} to call`;
    }
  }
  const plan = planRecruitment(state, player);
  const owed = plan === null ? renownThreshold(state, player) - player.renownPool : 0;
  settleRenownWindfall(state, player, [{ family: narrowed ?? null, amount: Math.max(0, owed) }]);
  return `renown for ${word}`;
}

/** A named reward can come before the recruitment gate or behind another offer. */
export function grantOrQueueGreatPersonOffer(state: GameState, player: Player, family: Family | 'any'): string {
  const name = family === 'any' ? 'a great person' : `a great ${family}`;
  if (player.greatPersonOffer) {
    (player.statecraft.waitingGreatPersonFamilies ??= []).push(family);
    return `${name} to call after the current offer`;
  }
  return grantGreatPersonOffer(state, player, family, true);
}

/** Takes the price out of one of the two banks. The only subtraction here. */
function chargeBank(
  state: GameState,
  player: Player,
  currency: OfferCurrency,
  price: number,
): void {
  if (currency === 'gold') {
    // Through the one seam, so a rung bought with coin joins the almoner's
    // ledger (`spendGold`, `state.ts`) — it is a purchase, and the most
    // deliberate one an empire makes. So `buyWithGold` writes the moment of a
    // purchase with gold too (batch R1).
    buyWithGold(state, player, price);
    return;
  }
  // The faith arm goes through its own seam (Devotion batch DV3), so a draft
  // bought with faith counts as faith spent (`Player.faithSpent`). Each bank
  // keeps its own record.
  buyWithFaith(state, player, price);
}

// --- taking a name ----------------------------------------------------------

/** A taken name needs a new offer. Invalid input leaves the existing offer alone. */
export function greatPersonChoiceProblem(
  state: GameState,
  playerId: number,
  optionIndex: unknown,
): { kind: 'invalid' | 'taken'; reason: string } | null {
  const player = playerById(state, playerId);
  if (!player) return { kind: 'invalid', reason: `No player with id ${String(playerId)}` };
  const offer = player.greatPersonOffer;
  if (!offer) return { kind: 'invalid', reason: `${player.name} has no great person waiting to be chosen` };
  if (!Number.isInteger(optionIndex)) {
    return { kind: 'invalid', reason: `chooseGreatPerson needs an integer optionIndex, got ${String(optionIndex)}` };
  }
  const index = optionIndex as number;
  if (index < 0 || index >= offer.options.length) {
    return { kind: 'invalid', reason: `Option ${index} is not one of the ${offer.options.length} offered` };
  }
  const id = offer.options[index];
  // Only reachable from a hand-edited save or a retuned roster under a live game.
  if (!isGreatPersonId(id)) return { kind: 'invalid', reason: `Option ${index} names no known great person` };
  // The contention clause, and the only one in this file. See the module
  // docblock: the roster is shared by every seat and resolved by log order.
  if (state.recruited.includes(id)) {
    return { kind: 'taken', reason: `${greatPersonDef(id).name} has already been called by another empire` };
  }
  return null;
}

/** The bot uses the same reason when it rules out a name in its offer. */
export function greatPersonChoiceError(state: GameState, playerId: number, optionIndex: unknown): string | null {
  return greatPersonChoiceProblem(state, playerId, optionIndex)?.reason ?? null;
}

/** An empty roster clears the offer so the player can still end the turn. */
export function redrawGreatPersonOffer(state: GameState, player: Player): GreatPersonOffer | null {
  const previous = player.greatPersonOffer;
  if (previous === undefined) return null;
  const offer = drawGreatPersonOffer(state, player, previous.family, previous.widenedOnReroll);
  if (offer.options.length === 0) {
    delete player.greatPersonOffer;
    return null;
  }
  // Replacing a taken name continues the same draft.
  if (previous.rerolled) offer.rerolled = true;
  if (previous.paidRerolls !== undefined) offer.paidRerolls = previous.paidRerolls;
  player.greatPersonOffer = offer;
  return offer;
}

/** What a pick did, for the announcement and for the interface's camera. */
interface GreatPersonRecruit {
  id: GreatPersonId;
  name: string;
  family: Family;
  /** The piece that arrived, or `null` when there was nowhere to stand. */
  unitId: number | null;
  /** The town it arrived in, or `null` for an empire with no cities. */
  cityId: number | null;
}

/**
 * Takes one name and clears the offer. Validates nothing — the rule is
 * `greatPersonChoiceError`'s and the command asks it first.
 *
 * The order is the arithmetic and each step is a rule:
 *
 *   1. **the offer is spent first** (the key *deleted*, not set to
 *      `undefined`), for `settleOrderChoice`'s reason: a reader that saw it
 *      during the recruitment would see a decision that had in fact already been
 *      made, and a player who has answered must serialise identically to one who
 *      never had an offer.
 *   2. **the world's register is written**, which is what makes the name
 *      unavailable to every other seat — one place, this one.
 *   3. **the ladder climbs**, so the next recruitment is dearer. At the *pick*
 *      rather than at the offer, exactly as `unitsBuilt` climbs at completion
 *      rather than when a settler is queued: an empire has recruited somebody
 *      when it has somebody.
 *   4. **the piece arrives**, in the capital or the nearest town to it, through
 *      `createUnit` — full movement, its charge, its owner's fog refreshed — so
 *      it can act on the turn it was called, which is Entry XVIII.2's reading of
 *      a windfall.
 *
 * An empire with **no city** still recruits: the name is spent, the ladder
 * climbs, and no piece stands anywhere. That is the honest reading rather than a
 * refusal, because by the time this runs the offer has already been dealt and a
 * seat with no cities is a seat about to be eliminated.
 */
export function settleGreatPersonChoice(
  state: GameState,
  player: Player,
  optionIndex: number,
): GreatPersonRecruit | null {
  const offer = player.greatPersonOffer;
  if (!offer) return null;
  const id = offer.options[optionIndex];
  if (id === undefined || !isGreatPersonId(id)) return null;

  delete player.greatPersonOffer;
  state.recruited.push(id);
  player.greatPeopleRecruited += 1;
  // The next person spends The Peregrini's discount, however this one was called
  // (batch DT16; `Player.personDiscount`).
  delete player.personDiscount;
  const def = greatPersonDef(id);
  // **The family's own count, and the moment the cards pay on** (Dominion batch
  // D5, The Mural Crown). The count is raised first, so a general gained now
  // counts toward its own payout (the triage's reading 33). A count reads the
  // record and can reach the meters, so the write is announced (the slate
  // register). Paid before the piece is placed, because the person is gained
  // even when there is nowhere for it to stand.
  player.greatPeopleByFamily = {
    ...player.greatPeopleByFamily,
    [def.family]: (player.greatPeopleByFamily?.[def.family] ?? 0) + 1,
  };
  bumpEconomy(state);
  recordScalingOccasion(state, player.id, 'greatPersonGained');
  const seatHex = capitalCityOf(state, player.id);
  payOccasionRiders(
    state,
    player,
    'greatPersonGained',
    seatHex ? { col: seatHex.col, row: seatHex.row } : undefined,
    { family: def.family },
  );
  const sc = player.statecraft;
  if (sc.waitingGreatPersonFamilies?.length && !player.greatPersonOffer && !sc.waitingGreatPersonOffers) {
    const family = sc.waitingGreatPersonFamilies.shift()!;
    if (sc.waitingGreatPersonFamilies.length === 0) delete sc.waitingGreatPersonFamilies;
    grantOrQueueGreatPersonOffer(state, player, family);
  } else if (sc.waitingGreatPersonOffers && !player.greatPersonOffer) {
    if (--sc.waitingGreatPersonOffers === 0) delete sc.waitingGreatPersonOffers;
    grantGreatPersonOffer(state, player, 'any');
  }
  const recruit: GreatPersonRecruit = {
    id,
    name: def.name,
    family: def.family,
    unitId: null,
    cityId: null,
  };

  const seat = capitalCityOf(state, player.id);
  if (!seat) return recruit;
  recruit.cityId = seat.id;
  const tile = spawnTileFor(state, seat, GREAT_PERSON_UNIT);
  if (!tile) return recruit;
  const born = realiseItem(state, seat, { kind: 'unit', id: GREAT_PERSON_UNIT, tile }, {
    free: true, person: id,
  });
  recruit.unitId = born.unitId ?? null;
  return recruit;
}

// --- the act ----------------------------------------------------------------

/**
 * Why this piece cannot spend itself on its family's boon, or `null`.
 *
 * **The** gate: the `greatPersonAct` command refuses with this sentence and the
 * unit panel greys its Act row with it, so an offered button is a command the
 * reducer takes. `riteError`'s shape — the actor's questions, then the family's
 * one requirement — and the requirements are exactly the ones a *wasted* boon
 * would otherwise be: a scholar with nothing under research, and an engineer or
 * an artist with no town in reach, are spending a whole person on nothing.
 *
 * A person acts once (Magisterial batch MG13; the triage's reading 23). A
 * person that acted under The Universal Genius stays on the board, marked
 * `Unit.acted`, and this refuses it a second act, whether or not the card is
 * still seated. It may still lay its work (`greatPersonWorkError` does not
 * read the mark).
 */
export function greatPersonActError(
  state: GameState,
  playerId: number,
  unitId: number,
): string | null {
  const problem = actorProblem(state, playerId, unitId);
  if (problem !== null) return problem;
  const unit = unitById(state, unitId)!;
  const player = playerById(state, playerId)!;
  const family = familyOf(unit)!;
  const person = greatPersonDef(personOf(unit)!);

  if (unit.acted === true) {
    return `${person.name} has already acted, and can now only lay their work`;
  }
  // The scholar's Symposium pays science, and science with nothing under
  // study finishes nothing, so the gate that refused a scholar with nothing to
  // study stays.
  if (family === 'scholar' && player.researching === null) {
    return `${person.name} has nothing to study — choose a technology first`;
  }
  // An act that holds a project needs a town to hold it in (section 6 of the
  // city projects plan). The engineer's also pours its production into that
  // town.
  const holding = actHolding(state, player, unit);
  if ((family === 'engineer' || holding !== null) && actCityFor(state, unit) === null) {
    return family === 'engineer' || holding === null
      ? `${person.name} needs one of your cities to work in`
      : `${person.name} needs one of your cities to hold ${projectDef(holding.project).name} in`;
  }
  return null;
}

/** The actor's half of both gates, written once. */
function actorProblem(state: GameState, playerId: number, unitId: number): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  const unit = unitById(state, unitId);
  if (!unit) return `No unit with id ${String(unitId)}`;
  if (unit.ownerId !== playerId) return `Unit ${unit.id} does not belong to player ${playerId}`;
  if (!isGreatPerson(unit)) return `A ${unitDef(unit.type).name} has no legacy to leave`;
  // A `greatWork` piece with no name on it is a hand-edited save; it has no
  // family, so it has neither verb.
  if (personOf(unit) === null) return `Unit ${unit.id} is not a named great person`;
  return null;
}

/**
 * The town an act lands in: the one the piece is standing in, or the nearest
 * this empire holds.
 *
 * `nearestOwnedCity`'s reading, and it is shared by the gate and the mechanism
 * so a greyed button and a paid windfall name the same town — two
 * implementations of "which city gets this" is exactly how a preview starts
 * lying (`chopCity`'s argument, one verb over).
 */
export function actCityFor(state: GameState, unit: Unit): City | null {
  const standing = cityAt(state, unit.col, unit.row);
  if (standing && standing.ownerId === unit.ownerId) return standing;
  return nearestOwnedCity(state, unit.ownerId, { col: unit.col, row: unit.row });
}

/**
 * **The city project a family's act holds** (section 6 of
 * `docs/plans/city-projects-2026-12-20.md`), off `rules.greatPeople`: The
 * Symposium for a scholar, The Festival for an artist, The Fair for a
 * merchant, The Harvest Feast for an engineer. `null` for the general, whose
 * act holds nothing.
 */
export function actProjectOf(family: Family): ProjectId | null {
  switch (family) {
    case 'scholar':
      return PEOPLE.scholarProject;
    case 'artist':
      return PEOPLE.artistProject;
    case 'merchant':
      return PEOPLE.merchantProject;
    case 'engineer':
      return PEOPLE.engineerProject;
    default:
      return null;
  }
}

/**
 * **What a great person's act holds** (section 6 of
 * `docs/plans/city-projects-2026-12-20.md`): its family's project
 * (`actProjectOf`), the towns it holds it in, the owner's
 * cost by age, and the burst each town gets.
 *
 * The scholar, the artist and the merchant hold theirs in every town the
 * owner holds, in `citiesOf` order. The engineer holds its own in the one town
 * its production goes to (`actCityFor`). `null` for a family that holds
 * nothing (the general).
 *
 * The burst carries the card boost on an act (`cardAmplifier(...,
 * 'greatPersonAct', family)`), composed once (Entry XVIII.5). One reading for
 * the act, its gate, the unit sheet's preview and the bot, so the figure a
 * player decides on is the figure the act banks.
 */
export interface ActHolding {
  project: ProjectId;
  towns: City[];
  cost: number;
  /** The percentage a card adds to what this act pays. */
  boost: number;
  /** What each town gets, after the boost. `null` for a row with no burst. */
  burst: { yield: ProjectYield; amount: number } | null;
}

export function actHolding(state: GameState, player: Player, unit: Unit): ActHolding | null {
  const family = familyOf(unit);
  if (family === null) return null;
  const project = actProjectOf(family);
  if (project === null) return null;
  let towns: City[];
  if (family === 'engineer') {
    const city = actCityFor(state, unit);
    towns = city === null ? [] : [city];
  } else {
    towns = citiesOf(state, player.id);
  }
  const cost = projectCost(state, player.id, project);
  const boost = cardAmplifier(state, player.id, 'greatPersonAct', family);
  const burst = projectBurstHere(state, player.id, project, cost, boost);
  return { project, towns, cost, boost, burst };
}

/**
 * **The Symposium a great artist, merchant, engineer or general holds beside the
 * family's own act** (The Peripatetic School, `actsHoldScholarProject`): in every
 * town, at the cost, the burst and the ten turns of a scholar's act. `null`
 * without the rule, for a scholar, who holds it already, and with no town.
 */
export function alsoHeldByAct(state: GameState, player: Player, unit: Unit): ActHolding | null {
  const family = familyOf(unit);
  if (family === null || family === 'scholar') return null;
  if (!cardActionRule(state, player.id, 'actsHoldScholarProject')) return null;
  const towns = citiesOf(state, player.id);
  if (towns.length === 0) return null;
  const project = PEOPLE.scholarProject;
  const cost = projectCost(state, player.id, project);
  const boost = cardAmplifier(state, player.id, 'greatPersonAct', family);
  return { project, towns, cost, boost, burst: projectBurstHere(state, player.id, project, cost, boost) };
}

/** What spending a great person on its family's boon did, for the announcement. */
interface GreatPersonAct {
  id: GreatPersonId;
  name: string;
  family: Family;
  /** The town it landed in, or `null` for a boon that lands on the empire. */
  city: City | null;
  /** The technologies the beakers completed, by name and in order, or `null`. */
  research: string | null;
  /** Pieces a general's aura reached, in `state.units` order. */
  blessed: number[];
  /** The turn a timed half runs out, or `null` for a pure windfall. */
  expiresTurn: number | null;
  /** The city projects the act held, one for each town, with what each paid. */
  projects: ProjectCompletionReport[];
  /**
   * The legacy the person leaves. Always the person's own id. It hangs on the
   * empire now, or, when the person stays on the board under The Universal
   * Genius (`Unit.acted`), when it lays its work.
   */
  legacy: GreatPersonId;
}

/**
 * Spends a great person on its family's boon. Validates nothing —
 * `greatPersonActError` is the rule and the command asks it first.
 *
 * **The scholar, the artist and the merchant hold their project in every
 * town** (section 6 of `docs/plans/city-projects-2026-12-20.md`, the user's
 * ruling of 2026-12-20): The Symposium, The Festival and The Fair. Each town
 * gets the burst and the ten-turn effect, and no renown (`holdProject`). Until
 * that ruling these acts paid turns of the empire's own income.
 *
 * **The engineer** keeps its production burst in one town and also holds The
 * Harvest Feast there. **The general** is unchanged. The user left both open
 * for the playtest.
 *
 * **Every payment goes through the seam its bucket already has**: hammers
 * through `settleProductionWindfall`, a project's burst through
 * `bankProjectBurst`'s seams. Entry XVIII: the moment of the gift is the moment
 * of the payoff.
 *
 * What runs out (`TimedEffect`, an **absolute** expiry — nothing ticks
 * anything) is stamped **before** the windfall is paid, for `performRiteAt`'s
 * reason exactly: a boon whose windfall settles a queue should settle it under
 * the effects it just granted. `holdProject` stamps each town's effect before
 * its burst.
 *
 * The piece is consumed and **the legacy attaches** — either verb leaves it, and
 * that is the design (`docs/great-people.md`): the board decision is burst or
 * ground, and the card is yours whichever you chose.
 *
 * One exception (Magisterial batch MG13, The Universal Genius): while the
 * empire holds `actThenWork`, the act pays and the piece stays on the board,
 * marked `Unit.acted`. Then the work spends it, and the legacy attaches once,
 * at the work.
 */
/**
 * The act's age: ×(1 + actPerTech × technologies researched) — exported so the
 * sheet's hint prints the same figure the act will bank (rule 5; the preview
 * and the payout are one number).
 */
export function agedActFactor(player: Player): number {
  return 1 + PEOPLE.actPerTech * player.techsResearched.length;
}

/**
 * **The towns where this merchant's act opens a trading post** (The Levant
 * Company, `merchantsOpenPosts`): every town within the row's range of the piece,
 * whoever owns it, that holds no established post of this empire. In
 * `state.cities` order. Empty for another family and for an empire without the
 * rule. The hint reads this list too, so it counts the posts the act opens.
 *
 * Empire Without End lengthens the range (`townRangeReach`), as it does for every
 * rule that asks for the towns within a range.
 */
export function postsOpenedByAct(state: GameState, player: Player, unit: Unit): City[] {
  const person = personOf(unit);
  if (person === null || greatPersonDef(person).family !== 'merchant') return [];
  const rule = cardRangedRule(state, player.id, 'merchantsOpenPosts');
  if (rule === null) return [];
  const reach = rule.range + townRangeReach(state, player.id);
  const here = offsetToAxial(unit.col, unit.row);
  return state.cities.filter(
    (city) =>
      !cityHoldsPost(state, city, player.id) &&
      wrappedDistance(state.map, here, offsetToAxial(city.col, city.row)) <= reach,
  );
}

/** Whether this person can build their Work after using their last Act. */
export function canWorkAfterFinalAct(state: GameState, player: Player, unit: Unit): boolean {
  return cardActionRule(state, player.id, 'actThenWork') && workOf(state, unit) !== null;
}

export function greatPersonActAt(
  state: GameState,
  player: Player,
  unit: Unit,
): GreatPersonAct {
  const id = personOf(unit)!;
  const def = greatPersonDef(id);
  const era = highestAge(player.techsResearched);
  // **The Universal Genius** (Magisterial batch MG13; the triage's reading 23):
  // the rule is read once, here, as the person acts, before anything the act
  // pays can change the empire. While it holds, the person is not spent at the
  // end of the act (see below). A family with no work to lay is spent as
  // before, so no piece is left on the board with nothing it may do.
  const stays = canWorkAfterFinalAct(state, player, unit);
  // **Leonardo's notebooks**, read once for the whole act (`greatPersonAct`) and
  // applied to each family's own figure *before* it reaches the seam that banks
  // it — so a doubled engineer pours twice the hammers through the same
  // `settleProductionWindfall` and a doubled scholar twice the beakers through
  // the same `settleResearchWindfall`. Entry XVIII.5's discipline for a windfall
  // that is not a `windfallRider`: the figure is composed once, before anything
  // is banked, so the preview and the payout are one number. It reaches what an
  // act *pays* and never a duration or a radius — a general's aura is not a
  // figure, which is the honest split rather than a silence.
  // **Whose act**, handed in since batch L3a: The Great Poets lift the artists'
  // afternoons and nobody else's, and this is the one seam in the game that
  // knows which family is being spent. A row that names no family reaches all
  // five, exactly as Leonardo's always has.
  const boost = cardAmplifier(state, player.id, 'greatPersonAct', def.family);
  // The act ages with the tree (user, 2026-08-30): every *flat* figure pays
  // ×(1 + actPerTech × techs) — composed here, once, before Leonardo's boost
  // and before anything is banked, so the preview and the payout stay one
  // number (Entry XVIII.5). Only the engineer's hammers are flat now. A held
  // project's burst is set by the age table and carries the boost alone
  // (`actHolding`).
  const aged = agedActFactor(player);
  const paid = (base: number): number => Math.floor((Math.floor(base * aged) * (100 + boost)) / 100);
  const done: GreatPersonAct = {
    id,
    name: def.name,
    family: def.family,
    city: null,
    research: null,
    blessed: [],
    expiresTurn: null,
    projects: [],
    legacy: id,
  };
  // **The project this act holds, and where** — read once, before the first
  // town, so a burst that finishes a technology does not change the cost or
  // the towns the rest of the act pays (`actHolding`).
  const holding = actHolding(state, player, unit);
  const symposium = alsoHeldByAct(state, player, unit);
  const learnt: string[] = [];
  const hold = (city: City, what: ActHolding | null = holding): void => {
    if (what === null) return;
    const held = holdProject(state, city, what.project, what.cost, what.boost);
    done.projects.push(held.report);
    if (held.report.expiresTurn !== null) done.expiresTurn = held.report.expiresTurn;
    learnt.push(...held.learnt);
  };

  switch (def.family) {
    case 'scholar':
    case 'artist':
    case 'merchant': {
      // The Symposium, The Festival or The Fair, in every town the owner
      // holds. The artist's act still lands in its own town for its riders
      // (`payActRiders`), as it did before the ruling. The scholar's and the
      // merchant's riders are paid at the capital, as before.
      if (def.family === 'artist') done.city = actCityFor(state, unit);
      for (const city of holding?.towns ?? []) hold(city);
      // Every technology the science finished is named (the ruling of
      // 2026-11-23).
      done.research = learnt.length > 0 ? learnt.join(', ') : null;
      break;
    }
    case 'engineer': {
      const city = actCityFor(state, unit);
      done.city = city;
      if (city) {
        // The Harvest Feast first, so its effect is on the town before the
        // hammers settle its queue (the docblock's rule).
        hold(city);
        const hammers = paid(PEOPLE.engineerHammers * era);
        city.hammerBasket += hammers;
        settleProductionWindfall(state, city);
        refreshCityDerived(state, city);
        // The Builder Kings: the same production to each connected town within
        // range of this one (`payConnectedNeighbours`).
        payConnectedNeighbours(state, city, hammers, 'engineerRushPaysConnectedNeighbours');
      }
      break;
    }
    case 'general': {
      const effects: CardEffect[] = [
        { kind: 'combatLine', amount: PEOPLE.generalCombat, when: { test: 'always' }, side: 'both' },
      ];
      for (const other of unitsWithin(state, unit, PEOPLE.generalRadius)) {
        other.hp = unitMaxHp(other, unitHealthBonus(state, other.ownerId));
        done.expiresTurn = stampTimed(state, other, id, PEOPLE.generalTurns, effects);
        done.blessed.push(other.id);
      }
      break;
    }
    default: {
      const unhandled: never = def.family;
      void unhandled;
      break;
    }
  }

  // The Peripatetic School: the Symposiums, after the family's own act.
  if (symposium !== null) {
    for (const city of symposium.towns) hold(city, symposium);
    if (learnt.length > 0) done.research = learnt.join(', ');
  }

  // The Levant Company: the posts, after the merchant's own act. A post pays
  // cards and can connect a town, so every town the empire owns is re-seated
  // once (entry 40 of `refreshCityDerived`'s list).
  const opened = postsOpenedByAct(state, player, unit).filter((city) => writeEstablishedPost(state, city, player.id));
  if (opened.length > 0) for (const city of citiesOf(state, player.id)) refreshCityDerived(state, city);

  // **The riders on the moment, after the act's own boon** — The Great Poets'
  // quickened years of work and song. Last, so a card that hangs a share of
  // production on the realm hangs it on a board where the engineer's hammers
  // have already been poured: a rider is what the *law* adds to an occasion, and
  // an occasion is over before anybody adds to it (Entry XVIII.5 keeps the act's
  // own figure composed once, upstream of this, which is why nothing here can
  // change what was banked).
  payActRiders(state, player, def.family, done.city);
  // Under The Universal Genius the act has paid, with its riders, and the
  // person stays on the board, marked as having acted. The mark is what
  // `greatPersonActError` refuses a second act with, and it outlives the card's
  // chair. The legacy, the `greatPersonSpent` tally and the spent moment wait
  // for the work, which spends the piece (`greatPersonWorkAt`). The act uses no
  // movement, so the person may walk on this turn.
  if (useAdditionalPersonAction(state, player, unit, def.family)) return done;
  if (stays) {
    unit.acted = true;
    return done;
  }
  spendGreatPerson(state, player, unit, id);
  return done;
}

/**
 * Pays one empire's riders on the moment one of its great people acted.
 *
 * `payDeclarationRiders`' twin one system over (`diplomacy.ts`) and deliberately
 * its shape, for that function's stated reason: the occasion has **no figure of
 * its own** — an act's payout is composed and banked inside the act, aged and
 * amplified, before this is called — so everything a card may hang on the moment
 * is `windfallPayout`'s to compose and `payWindfallGrants`' to deliver. A second
 * rider that granted coin or beakers needs no edit here, which is the whole
 * reason it is written this way.
 *
 * The **family travels as a fact about the occasion** (`WindfallOccasionFacts`),
 * because a moment later the piece is spent and nothing on the board can say who
 * it was.
 *
 * **The town the act landed in** is where the riders land (Expansionist batch
 * E3): The Raising of the Land marks the land of the town where the engineer
 * rushed the works. An act that lands in no town (a scholar's, a merchant's, a
 * general's) is paid at the capital, as every act was before.
 */
function payActRiders(state: GameState, player: Player, family: Family, town: City | null): void {
  // The town rides along since Expansionist batch E5: The Master of Works pays
  // only for an act in the town raising the Magnum Opus.
  const payout = windfallPayout(state, player.id, 'greatPersonAct', 0, 0, {
    family,
    ...(town ? { townId: town.id } : {}),
  });
  if (windfallPayoutIsEmpty(payout)) return;
  const seat = town ?? capitalCityOf(state, player.id);
  const at = seat ? { col: seat.col, row: seat.row } : undefined;
  for (const city of payWindfallGrants(state, player, payout, at)) {
    settleProductionWindfall(state, city);
  }
  settleCultureWindfall(state, player);
  settleResearchWindfall(state, player);
}

/**
 * Every friendly piece within `radius` of this one, **including itself**, in
 * `state.units` order.
 *
 * Itself, because a general standing in the line is in the line — a rule that
 * excluded the caster would be a rule nobody could discover, and the piece is
 * consumed a moment later anyway, so the only thing it changes is whether a
 * general standing alone does anything at all.
 */
function unitsWithin(state: GameState, unit: Unit, radius: number): Unit[] {
  const from = getTileAt(state.map, unit.col, unit.row);
  if (!from) return [];
  const eye = tileHex(from);
  const list: Unit[] = [];
  for (const other of state.units) {
    if (other.ownerId !== unit.ownerId) continue;
    const to = getTileAt(state.map, other.col, other.row);
    if (!to) continue;
    if (wrappedDistance(state.map, eye, tileHex(to)) > radius) continue;
    list.push(other);
  }
  return list;
}

/**
 * Hangs effects on a holder until an **absolute** turn, and answers when they
 * run out.
 *
 * `stampRite`'s twin (`religion.ts`), and deliberately the same shape: one
 * `TimedEffect` per effect rather than one carrying a list, because every reader
 * walks a flat list and a nested one would be a second shape to unwrap; the
 * array created lazily so a town that was never blessed serialises exactly as it
 * did before great people existed.
 */
function stampTimed(
  state: GameState,
  holder: { timed?: TimedEffect[] },
  card: GreatPersonId,
  turns: number,
  effects: readonly CardEffect[],
): number {
  const expiresTurn = state.turn + Math.max(1, Math.floor(turns));
  const list = holder.timed ?? [];
  for (const effect of effects) list.push({ card, effect, expiresTurn });
  holder.timed = list;
  // **What the realm is carrying is one of `liveEffects`' sources** (batch M3,
  // `slate.ts`), and a town's is read by `cityLocalEffects`, which
  // `cardBuildingHappiness` folds — so a boon hung here can move a meter. The
  // holder may be a seat, a town or a piece; announced for all three rather than
  // sorted, because the cheap answer is the safe one.
  bumpEconomy(state);
  return expiresTurn;
}

/** Extra uses granted to a new recruit, before any have been spent. */
export function extraPersonActions(state: GameState, player: Player, family: Family): number {
  return Math.floor(cardAmplifier(state, player.id, 'greatPersonUses', family) / 100);
}

/** Each additional use can pay for a family action or a work. The final use grants the legacy. */
function useAdditionalPersonAction(state: GameState, player: Player, unit: Unit, family: Family): boolean {
  if (unit.acted) return false;
  const allowed = extraPersonActions(state, player, family);
  const used = unit.extraUsesTaken ?? 0;
  if (used >= allowed) return false;
  unit.extraUsesTaken = used + 1;
  return true;
}

/**
 * Takes the piece off the board and hangs its legacy on the empire. **The** one
 * place a great person is spent, reached by both verbs. `work` is the work the
 * piece laid, when it laid one (Dominion batch D11): the `greatPersonSpent`
 * tally carries it, so Commission: The Border Fortress counts only a citadel.
 *
 * The piece goes through `removeUnit` like every other disappearance, so the
 * owner's fog is refreshed without this function knowing fog exists. The legacy
 * is pushed once — a name is recruited once in a world, so a duplicate is
 * unreachable, and the guard is here because a hand-edited save is not.
 *
 * **The moment the cards pay on is last** (Magisterial batch MG8; the triage's
 * reading 21): the `greatPersonSpent` windfall occasion, paid once for each
 * person through `payOccasionRiders`, at the capital, with the work as its
 * fact. It comes after the legacy, the tally and the piece's removal, so a
 * rider reads an empire that has already spent the person. An act's own
 * riders (`greatPersonAct`) are paid before this is called.
 *
 * Under The Universal Genius (Magisterial batch MG13) an act does not call
 * this: the person stays, marked `Unit.acted`, and the work calls it later.
 * So a person is still spent once, and the legacy, the tally and the moment
 * still come once (the triage's readings 21 and 23).
 */
function spendGreatPerson(
  state: GameState,
  player: Player,
  unit: Unit,
  id: GreatPersonId,
  work?: ImprovementId,
): void {
  // Stamped with the empire's era, which is the one revocation that is a
  // comparison rather than an occasion: Boudica's revolt belonged to her
  // century, and "which century" is a number written down once. See
  // `LegacyRecord`.
  if (!player.legacies.some((held) => held.id === id)) {
    player.legacies.push({ id, age: highestAge(player.techsResearched) });
    // A legacy is `liveEffects`' sixth source, and the walk the meters fold
    // (batch M3, `slate.ts`).
    bumpEconomy(state);
  }
  const grant = greatPersonDef(id).onSpend;
  if (grant !== undefined) {
    const sc = player.statecraft;
    if (grant.freeRerolls) sc.freeRerolls = (sc.freeRerolls ?? 0) + grant.freeRerolls;
    sc.waitingOrderOffers = (sc.waitingOrderOffers ?? 0) + grant.orderDrafts;
    openWaitingOrderOffer(state, player);
  }
  // The growing cards' occasion, written here because this is **the** one place
  // a great person is spent — both verbs reach it, so The Reliquary Rolls counts
  // a citadel exactly as it counts a boon, and neither caller has to remember.
  recordScalingOccasion(state, player.id, 'greatPersonSpent', 1, work === undefined ? undefined : { improvement: work });
  removeUnit(state, unit.id);
  // The Last Commission's production and Sacred Patronage's faith. Food and
  // production a rider pays land in the capital unless the grant names a
  // place (The Last Commission names the town raising the Opus).
  const capital = capitalCityOf(state, player.id);
  payOccasionRiders(
    state,
    player,
    'greatPersonSpent',
    capital ? { col: capital.col, row: capital.row } : undefined,
    work === undefined ? {} : { improvement: work },
  );
}

// --- revocation -------------------------------------------------------------

/**
 * Marks every legacy of this empire that the named occasion silences. **The**
 * one place a legacy is revoked.
 *
 * A *mark*, never a splice: `Player.legacies` stays exactly the roll of who
 * served this empire, in spend order, and `liveEffects` is where a marked record
 * stops being read (one filter, one line). That is the whole of the mechanism —
 * the 2026-08-28 ruling's "hook the occasion, mark the legacy, never delete
 * history" — and it is why the count The Empire pays on (`greatPeopleEarned`)
 * needs no clause: a general who is no longer heeded was still earned.
 *
 * Idempotent, which is what lets the two swept occasions be swept: `ageAdvanced`
 * and `happinessNegative` are read once a turn off the board and re-marking an
 * already-marked record changes nothing, exactly as `pruneTimedEffects` deleting
 * an already-inert effect changes nothing.
 *
 * Answers **what it silenced this call**, so a caller with a toast to write has
 * the names without diffing two lists.
 */
export function revokeLegacies(
  state: GameState,
  playerId: number,
  occasion: LegacyRevocation,
): GreatPersonId[] {
  const player = playerById(state, playerId);
  if (!player) return [];
  const lost: GreatPersonId[] = [];
  for (const held of player.legacies) {
    if (held.revoked === true) continue;
    if (!isGreatPersonId(held.id)) continue;
    if (greatPersonDef(held.id).revokedWhen !== occasion) continue;
    // The age's own clause: a legacy is Boudica's while the era she was spent in
    // is still the era the empire stands in. Compared, never counted down.
    if (occasion === 'ageAdvanced' && highestAge(player.techsResearched) <= held.age) continue;
    held.revoked = true;
    lost.push(held.id);
  }
  // **A revocation is a write nothing else reports** (batch M3, `slate.ts`): a
  // marked record is the one filter on `liveEffects`' sixth source, and a
  // soldier walking into a capital revokes one mid-march. Announced here, at the
  // mark — it used to be a flag `applyCommand` read on the way out (M2's
  // `noteEconomyWrite`), and the mark is the honest place for it.
  if (lost.length > 0) bumpEconomy(state);
  return lost;
}

/**
 * The two revocations that are **conditions of a turn** rather than events,
 * read once a turn off the board.
 *
 * `runRenown`'s standing Triumphs, one mechanism over, and for their reason
 * exactly: "the first turn your happiness goes negative" and "the age she was
 * recruited in has closed" are *facts*, not moments somebody has to hook, and a
 * sweep cannot miss one. The third revocation (`enemyEntersCapital`) genuinely
 * is a moment and is hooked at the one "a piece arrived" seam — a sweep would
 * let a column march through the capital between two end-of-turns.
 *
 * It skips nobody: the wild holds no legacies, so the loop over its empty list
 * is the honest way to say that rather than a `realPlayers` filter that would
 * imply there was something to skip.
 */
export function reviewLegacies(state: GameState): void {
  for (const player of state.players) {
    if (player.legacies.length === 0) continue;
    if (happinessOf(state, player.id) < 0) revokeLegacies(state, player.id, 'happinessNegative');
    revokeLegacies(state, player.id, 'ageAdvanced');
  }
}

// --- the work ---------------------------------------------------------------

/**
 * The improvement this piece plants, or `null` when it plants none.
 *
 * Asked of the family and answered by the *improvement table's own inverse*
 * (`workForFamily`), so "what does a scholar build?" has one answer in one place
 * and a sixth work is a JSON row. It takes the state because a card can change the
 * answer (`familyWork`, The Platonic Academy).
 */
export function workOf(state: GameState, unit: Unit): ImprovementId | null {
  const family = familyOf(unit);
  return family === null ? null : familyWork(state, unit.ownerId, family);
}

/**
 * **The family whose work this family lays under this empire's law**: its own, or
 * the scholars' under The Platonic Academy (batch DT16). A family with no work of
 * its own has none to replace. The surfaces that name a work ask this too, because
 * each family's words for its work are on its own data row (`familyVerb`).
 */
export function familyLayingWork(state: GameState, playerId: number, family: Family): Family {
  if (workForFamily(family) === null) return family;
  return cardActionRule(state, playerId, 'everyWorkIsAcademy') ? 'scholar' : family;
}

/**
 * What a person of this family lays for this empire. `workOf`'s answer for a person
 * not on the board yet, which is what the bots ask of a name on an offer.
 */
export function familyWork(state: GameState, playerId: number, family: Family): ImprovementId | null {
  return workForFamily(familyLayingWork(state, playerId, family));
}

/**
 * Why this piece cannot plant its family's work where it stands, or `null`.
 *
 * **The** gate: the `greatPersonWork` command refuses with this sentence and the
 * unit panel greys its Work row with it. The actor's questions here and the
 * ground's delegated **whole** to `improvementErrorAt` — the *same* function a
 * worker's farm is held to, so an academy is refused on somebody else's ground,
 * under a city, on a lake and on a wheat seam for exactly the sentences a farm
 * would be refused with, and there is no second copy of the constraint shape.
 *
 * It deliberately does *not* check whose turn it is. That is a question about
 * the actor and belongs to the command.
 */
export function greatPersonWorkError(
  state: GameState,
  playerId: number,
  unitId: number,
): string | null {
  const problem = actorProblem(state, playerId, unitId);
  if (problem !== null) return problem;
  const unit = unitById(state, unitId)!;
  const work = workOf(state, unit);
  if (work === null) {
    return `${greatPersonDef(personOf(unit)!).name} has no work to leave behind`;
  }
  const tile = getTileAt(state.map, unit.col, unit.row);
  if (!tile) return `Unit ${unit.id} is not on the map`;
  return improvementErrorAt(state, unit.ownerId, tile, work);
}

/** What planting a work did, for the announcement. */
interface GreatPersonWork {
  id: GreatPersonId;
  name: string;
  family: Family;
  improvement: ImprovementId;
  col: number;
  row: number;
  /** Tiles the work claimed for its owner, in map order. The citadel's. */
  claimed: { col: number; row: number }[];
  legacy: GreatPersonId;
}

/**
 * Plants the family's work and spends the piece. Validates nothing — the rule is
 * `greatPersonWorkError`'s.
 *
 * `buildImprovementAt`'s three mutations minus the one that does not apply: the
 * tile gains the improvement **instantly** (there is no progress to bank and so
 * nothing for two simultaneous seats to contend over), the owning town's derived
 * state is refreshed through `refreshTileDerived` — a manufactory pays this
 * instant, in the *mechanism*, so an AI gets it too — and the piece is consumed
 * whole rather than charged. There is no movement to spend: a great person plants
 * one thing and is gone.
 *
 * The **citadel** claims its hex and the ring around it, which is the one thing
 * an improvement does to the board beyond standing on it. See `claimAround`.
 *
 * A person that acted under The Universal Genius (`Unit.acted`, Magisterial
 * batch MG13) lays its work here like any other, and is spent here. Its
 * legacy and the spent moment come now, once.
 *
 * **The Peregrini's discount is written here** (batch DT16; `Player.personDiscount`),
 * and only here, so a prophet's holy site gives none. A lower price may now be within
 * the pool, and an offer opens the instant the ladder is covered
 * (`settleRenownWindfall`), so this asks once more. It asks after the person is spent,
 * so a rider paid on the spent moment has already reached the pool.
 */
export function greatPersonWorkAt(
  state: GameState,
  player: Player,
  unit: Unit,
  tile: Tile,
): GreatPersonWork {
  const id = personOf(unit)!;
  const def = greatPersonDef(id);
  const work = workOf(state, unit)!;

  // **A lasting work is stamped like any other** (batch D2d): an academy that
  // has stood a long while is Scientific's whole Continuity line, and the hex
  // learns its age at the one seam that puts the stones down.
  const previous = { ...tile };
  raiseImprovement(tile, work, state.turn);
  // **A work opens the seam it covers** ("Iron · academy"), which is
  // `openedResource`'s clause and so `controlledHoldings`' answer — announced at
  // the write (batch M3, `slate.ts`).
  bumpEconomy(state);
  const claimed = improvementDef(work).claimsNeighbours === true
    ? claimAround(state, player, tile, PEOPLE.citadelClaimRadius)
    : [];
  refreshTileDerived(state, tile);
  // A work changes what a line such as The Peregrini's pays on the six hexes around
  // it, and another town may work those hexes (register entry 35).
  refreshRingDerived(state, tile, previous);
  // **A work laid is a work built** (Scientific batch S5, The Founding Gift;
  // new reading 75): the riders on laying a work down are paid here as a
  // worker's build pays them, with the hex as where the grant lands.
  payWorkLaidRiders(state, player.id, tile, work);

  if (!useAdditionalPersonAction(state, player, unit, def.family)) {
    spendGreatPerson(state, player, unit, id, work);
  }
  const discount = cardWorkDiscount(state, player.id);
  if (discount > 0) {
    player.personDiscount = discount;
    settleRenownWindfall(state, player, []);
  }
  return {
    id,
    name: def.name,
    family: def.family,
    improvement: work,
    col: tile.col,
    row: tile.row,
    claimed,
    legacy: id,
  };
}

/**
 * Claims a hex and everything within `radius` of it for this empire's nearest
 * town, and answers what changed hands.
 *
 * Written through `state.tileOwner` — the *same* parallel array a border
 * expansion and a tile purchase write, and the only one there is — so a claimed
 * hex is claimed ground in every reading of the word: it is worked, it is
 * improvable, it pays its owner, and it is what `improvementErrorAt` asks about.
 * The city it is booked to is the nearest one this empire holds, because a tile
 * belongs to a *city* in this state and not to a player (see `state.ts`).
 *
 * Ground another empire already holds is **taken**, which is the citadel's whole
 * point (`docs/great-people.md`: "the tile and its neighbours are claimed") and
 * the reason the work is a general's. A hex of another of this empire's towns
 * moves to the nearest town too, as it always did. Water is claimed like any
 * other hex.
 *
 * **Through the three writers of a hex's town** (tidy batch Z1): `claimTile`
 * for a hex nobody owns, `takeTile` for a hex of another of this empire's
 * towns, and `seizeTile` for a rival's. Until Z1 this sweep wrote the array
 * itself, so a town that lost a hex kept its pin there, a citizen it could
 * never seat. The two takers drop that pin. Each writer announces the write
 * (batch M3, `slate.ts`).
 *
 * Map order, so the report reads the same for whoever is looking at it.
 */
function claimAround(
  state: GameState,
  player: Player,
  centre: Tile,
  radius: number,
): { col: number; row: number }[] {
  const seat = nearestOwnedCity(state, player.id, { col: centre.col, row: centre.row });
  if (!seat) return [];
  const eye = tileHex(centre);
  const claimed: { col: number; row: number }[] = [];
  // Whose panels this changed. Ground taken off a rival is ground its own town
  // must stop counting *now* — the pillage rule read from the other end (see
  // `refreshTileDerived`) — so the losers are collected as the sweep goes and
  // re-seated once, rather than once per hex. In the order they were first
  // met, so the re-seats run in map order.
  const dispossessed: City[] = [];
  for (const tile of state.map.tiles) {
    if (wrappedDistance(state.map, eye, tileHex(tile)) > Math.max(0, Math.floor(radius))) continue;
    if (claimTile(state, seat, tile)) {
      claimed.push({ col: tile.col, row: tile.row });
      continue;
    }
    const loser = takeTile(state, seat, tile) ?? seizeTile(state, seat, tile);
    if (loser === null) continue;
    claimed.push({ col: tile.col, row: tile.row });
    if (!dispossessed.includes(loser)) dispossessed.push(loser);
  }
  if (claimed.length === 0) return claimed;
  refreshCityDerived(state, seat);
  const seats = new Set<number>([player.id]);
  for (const loser of dispossessed) {
    refreshCityDerived(state, loser);
    seats.add(loser.ownerId);
  }
  // A border that moved is a pair of eyes that moved with it: a city watches its
  // own territory, so both empires' maps are redrawn — the same refresh
  // `foundCityAt` takes after it claims its opening ring.
  recomputeVisibilityFor(state, [...seats]);
  return claimed;
}

// --- what the interface asks ------------------------------------------------

/**
 * Why this empire cannot end its turn yet, or `null`.
 *
 * `statecraftBlocker`'s and `religionBlocker`'s third sibling, and the same debt
 * in a fifth currency: an offer sits on the empire until it is spent, no other
 * seat can answer it, and the reducer refuses a `chooseGreatPerson` from a seat
 * that has ended its turn — so a player who pressed past it would have to wait a
 * whole resolution to answer a card already on screen.
 *
 * An **empty** offer never blocks, because it is not a decision: it is what a
 * spent roster leaves behind for one instant before `redrawGreatPersonOffer`
 * clears it.
 */
export function greatPersonBlocker(player: Player): string | null {
  const offer = player.greatPersonOffer;
  if (offer === undefined || offer.options.length === 0) return null;
  return 'a great person is waiting to be chosen';
}

/** Is a great person waiting to be called? The dock button's badge. */
export function hasGreatPersonOffer(player: Player): boolean {
  return greatPersonBlocker(player) !== null;
}

import { wagerIncome } from './wagerMilestoneData';
/**
 * Religion v1: the augur and the pantheon (design ledger, Entry XXVIII;
 * `docs/deprecated/religion.md` is the ratified design).
 *
 * Faith is the **third draft currency**. Culture drafts Orders (slottable
 * posture), faith drafts **beliefs** (permanent identity) — and, unlike culture,
 * it does not draft directly: it buys the *agent* who does the drafting. That
 * one indirection is the whole design. **An agent is one deed** (Entry LVIII,
 * the faith rework of 2026-09-02) — an augur is one rite *or* one god, a prophet
 * is a founding *or* a proclamation *or* a belief — and every one of them costs
 * more faith than the last, so "what is this prophet for" is a question asked
 * once, answered once, and never taken back.
 *
 * That one-charge rule replaced a ladder of partial spends (three rites out of
 * an augur, two acts out of a prophet) and it is worth saying why: a piece with
 * three charges makes the *first* act nearly free and the last one agonising,
 * which is the opposite of the decision the price ladder was built to pose. One
 * charge puts the whole price on every deed.
 *
 * What this module is, and what it deliberately is not
 * ----------------------------------------------------
 * It is the **rules**: what an augur costs, when Consecrate is legal, what a
 * rite does, when a belief offer may be dealt and how long a rite lasts. It is
 * emphatically *not* a second evaluator. A belief's effects and a rite's lasting
 * effects are ordinary `CardEffect`s read by `statecraft.ts`, which is still the
 * only module in the game that switches on `effect.kind`. Nothing below reads
 * one. That is the same claim `resourceEffects.ts` makes for luxuries, made a
 * third time, and it is what keeps eighteen beliefs and five rites a data table.
 *
 * The three shapes, and their precedents
 * --------------------------------------
 *   · **The purchase** is `explainUnitCost`'s shape in a different bank
 *     (`explainPurchaseCost`): an ordered list of labelled lines whose fold is
 *     the price, so the number on the button is the number the pool is charged.
 *     Currency-agnostic, because the M9 gold purchases are the same transaction.
 *   · **The draft** is `drawOrderOffer`'s shape (`consecrateAt` /
 *     `settleBeliefChoice`): dealt from `state.rng` at the moment the offer
 *     opens, stored on the player, and spent by a command naming an **index**.
 *     Entry XV's doctrine, inherited for the third time rather than reinvented.
 *   · **The rite** is Entry XVIII's windfall plus one new thing — a bag of
 *     effects that hangs on a city or a unit for a stated number of turns
 *     (`TimedEffect`). The instant half settles into its bucket through the same
 *     `settle…Windfall` helpers a chop and a ruin use; the lasting half is read
 *     by the same evaluators a slotted Order is.
 *
 * Timed effects, said precisely
 * -----------------------------
 * An expiry is an **absolute turn** and the reading is a comparison
 * (`timedEffectIsLive`). Nothing decrements. `pruneTimedEffects` is a broom, not
 * a clock: deleting nothing would change no outcome, and that property is the
 * whole reason the subsystem is safe under simultaneous turns, where a phase can
 * in principle be reordered under you. It is `SlottedOrder.sealedUntil`'s lesson
 * — the seal that taught this codebase not to tick anything — applied to a
 * thing that hangs on a *town* rather than on a card.
 *
 * What is not here (and why the file does not pretend otherwise)
 * -------------------------------------------------------------
 * Prophets, founder/follower/enhancer pools, founding a religion, spread,
 * conversion and the Religious Mandate doctrine are the **Age 2–3 pass**
 * (`docs/deprecated/religion.md`'s scope ruling). Pantheons are native and never convert
 * away, which is exactly why this half ships alone and needs no spread
 * machinery: every belief here applies in every city its empire owns, always.
 */

import {
  type City,
  type GameState,
  type Player,
  type Religion,
  type ReligionId,
  type TimedEffect,
  type Unit,
  addBuilding,
  cityById,
  cityReligion,
  convertCitizen,
  firstKey,
  followerCount,
  foundedReligion,
  markFirst,
  playerById,
  realPlayers,
  removeUnit,
  spendFaith,
  buyWithFaith,
  buyWithGold,
  unconvertCitizen,
  unitById,
} from './state';
import {
  type UnitCostLine,
  type WonderCompletion,
  capitalCityOf,
  cityAt,
  foldUnitCost,
  refreshCityDerived,
  payOccasionRiders,
  refreshRingDerived,
  refreshTileDerived,
  settleGrowthWindfall,
  settleProductionWindfall,
  tileOwnerCityId,
  tileOwnerField,
} from './cities';
import { buildingDef, isBuildingId, isWonder } from './buildingData';
import {
  type Tile,
  getTileAt,
  neighborTiles,
  raiseImprovement,
  tileHex,
  tileIndex,
  wrappedDistance,
} from './map';
import {
  religionLimitForSeats,
  type BeliefId,
  type BeliefOffer,
  type ReligionBeliefPool,
  type RiteDef,
  type RiteId,
  BELIEF_IDS,
  dealtBeliefs,
  LIVE_RITE_IDS,
  RELIGION,
  beliefDef,
  isBeliefId,
  isPantheonBeliefId,
  isRiteId,
  poolBeliefs,
  riteAbility,
  riteCost,
  riteDef,
  slotsFromTechs,
} from './religionData';
import {
  type WindfallOccasionFacts,
  cardActionRule,
  cardPantheonSlots,
  buildingRelicOffer,
  cardPressureRule,
  cardPressureSources,
  cardRulePercent,
  cardRivalPressurePercent,
  cardRivalPressureBySource,
  heldReligions,
  payWindfallGrants,
  nearbyHealingTargets,
  religionFounder,
  timedEffectIsLive,
  windfallPayout,
  windfallPayoutIsEmpty,
} from './statecraft/evaluator';
import {
  doctrineBagFor,
  drawDoctrineOffer,
  drawOrderOffer,
  drawWithoutReplacement,
  offerSize,
  recordScalingOccasion,
  settleCultureWindfall,
} from './statecraft/draft';
// The one reader of a card row's clauses for "which card teaches this verb",
// asked by `riteTeachingCard`. Straight from the evaluator, as `levies.ts`
// imports its readings, so the index needs no new line.
// Expansionist batch E12: what a town holds, a card's grants included.
import { townHoldsBuilding, townShelf } from './statecraft/evaluator';
// Devotion batch DV7: a card's price on an act of the clergy (The Anchorites),
// asked by `chargeCostOf` alone. Straight from the evaluator, for the reason
// above.
import { cardChargePrice } from './statecraft/evaluator';
// Tidy batch Z1: the row that holds the free redraw's rule, which the price
// line names (`freeRedrawSource`). Straight from the evaluator, as above.
import { cardAmplifier, effectsOfKind } from './statecraft/evaluator';
import { hasAbility, hasTech, settleResearchWindfall } from './tech';
import { type TechId, eraNumeral, highestAge, techDef } from './techData';
import type { BuildingId } from './buildingData';
import {
  PLACED_BUILDING,
  buildingRitePay,
  cityKeepsRelics,
} from './buildingEffects';
import {
  type CardEffect,
  type OrderId,
  type PressureRuleId,
  type PressureSourceKind,
  ORDER_IDS,
  PRESSURE_SOURCE_KINDS,
  STATECRAFT,
  governmentDef,
  orderDef,
} from './statecraftData';
// The great-person dealer, for the heavy hand `settleReroll` redeals. A
// function-level import (the documented exception): `greatPeople.ts` reaches
// `cities.ts`, which reaches this module — the cycle `cities.ts` and this file
// have always stood in — so nothing here may be read at load time, and nothing
// is: it is called from inside one arm of one verb.
import { drawGreatPersonOffer, greatPersonBag } from './greatPeople';
import { type ImprovementId, workForFamily } from './improvementData';
import { improvementErrorAt, missionGroundError } from './improvements';
import { nextFloat } from './rng';
import { RULES } from './rulesData';
import { awardOccasion } from './triumphs';
import { unitDef, unitMaxHp } from './unitData';
// The empire's live share of a piece's maximum health — iron's ten points (R2).
import { unitHealthBonus } from './resourceEffects';
import { bumpEconomy } from './slate';

// --- the pantheon's slots ---------------------------------------------------

/**
 * How many gods this empire may hold: the technologies it holds, **plus every
 * live `pantheonSlots` card** — Stonehenge's, and the Great Mosque of Djenné's.
 *
 * **Never stored.** Divination opens two (two, so early synergy exists at all),
 * and the High Temple's third is a row in `data/religion.json` rather than a
 * code change. A counter on the player would be a second answer that disagrees
 * with the tree the moment a save is replayed against a retuned table — and it
 * would disagree with the *stones* the moment a wonder changed hands, which is
 * why a wonder's slot is folded here rather than granted when it is finished.
 *
 * One fold, so "how many gods may I hold" has one answer: `hasOpenBeliefSlot`,
 * the consecration screen and the offer all ask this. Floored at zero, because
 * a card that took a slot away must not make an empire owe one back.
 */
export function pantheonSlots(state: GameState, playerId: number): number {
  const player = playerById(state, playerId);
  if (!player) return 0;
  return Math.max(0, slotsFromTechs(player.techsResearched) + cardPantheonSlots(state, playerId));
}

/** Is a slot open for another god? */
export function hasOpenBeliefSlot(state: GameState, playerId: number): boolean {
  const player = playerById(state, playerId);
  if (!player) return false;
  return player.pantheon.beliefs.length < pantheonSlots(state, playerId);
}

/** One place at the fire: the god standing in it, or what is keeping it shut. */
interface PantheonPlace {
  /** The god here, or `null` for a place nobody has named. */
  belief: BeliefId | null;
  /** The technology that would open this place, or `null` when it is already open. */
  awaits: TechId | null;
}

/**
 * Every place at the fire in the order the tree opens them — the ones filled,
 * the ones standing empty, and the ones a technology has yet to open.
 *
 * `pantheonSlots` answers "how many may I hold", which is the whole of what the
 * *rules* need; a sheet drawing the pantheon needs the shape as well, and the
 * third place existing-but-shut is the fact it exists to print. Derived here
 * rather than on the screen for `poolTechName`'s reason: which technology opens
 * which place is `RELIGION.pantheon.slotsFromTech`, and a screen holding a copy
 * would be a second table that disagrees with the data the day it is retuned.
 *
 * A god held beyond the open places (a card's slot withdrawn, a hand-edited
 * save) still gets a place, because a god you hold is a god that pays.
 */
export function pantheonPlaces(state: GameState, playerId: number): PantheonPlace[] {
  const player = playerById(state, playerId);
  if (!player) return [];
  const held = player.pantheon.beliefs;
  const open = Math.max(held.length, pantheonSlots(state, playerId));
  const places: PantheonPlace[] = [];
  for (let index = 0; index < open; index++) {
    places.push({ belief: held[index] ?? null, awaits: null });
  }
  for (const [tech, slots] of Object.entries(RELIGION.pantheon.slotsFromTech)) {
    if (player.techsResearched.includes(tech as TechId)) continue;
    for (let index = 0; index < Math.max(0, Math.floor(slots ?? 0)); index++) {
      places.push({ belief: null, awaits: tech as TechId });
    }
  }
  return places;
}

/**
 * The gods still drawable: every live pantheon row **this empire** does not
 * hold, in file order.
 *
 * A **declined** god goes back in the bag and a held one leaves it, which is the
 * ratified rule and the honest one: declining is not a decision about the god,
 * it is a decision about the two beside it. `livePool`'s shape (`statecraft.ts`)
 * without the retirement, because a pantheon has no ages.
 *
 * **Two empires may hold the same god** (batch R2a; the user, 2026-10-28:
 * *"lets make all pantheons available to draft (no longer one in the
 * world)"*). Until then a god another empire held was out of every other
 * empire's bag (the ruling of 2026-08-29). The bag now reads only this
 * empire's own gods, so what a rival holds changes nothing here. This is for
 * pantheon gods only: the follower and enhancer beliefs a prophet draws keep
 * their own rules (`religionBeliefPool`).
 *
 * It still takes the state, so its callers and the bots' readers keep one
 * signature.
 */
export function beliefPool(state: GameState, player: Player): BeliefId[] {
  const held = new Set<BeliefId>(player.pantheon.beliefs);
  // **The pantheon's bag alone.** `isBeliefId` spans all three pools now, so a
  // filter that asked it would have offered a Consecrate the enhancer pool;
  // `BELIEF_IDS` is the pantheon's own list, which is what a god is drawn from.
  //
  // **And a withdrawn god is out of it**, `poolBeliefs`' clause said again at
  // the third pool (batch B2 — The Living Rock is the first pantheon row the
  // design has taken out). `retired` is the whole system's discipline: the row
  // stays so a save that named it loads and still pays, and it simply stops
  // being dealt. A filter here rather than in `BELIEF_IDS` for that reason —
  // the list is what a *save* may name, this is what a *draw* may offer.
  // A small-decks game deals the small set's row in place of the live row it replaces.
  return dealtBeliefs(BELIEF_IDS, state.smallDecks === true).filter(
    (id) => !held.has(id) && isPantheonBeliefId(id) && beliefDef(id).retired !== true,
  );
}

/**
 * Deals one belief offer: `offerSize` gods from the pool, without replacement.
 *
 * `drawOrderOffer`'s draw exactly — the shared `drawWithoutReplacement`, over a
 * candidate list in file order, spending the generator once per card whether or
 * not the bag was long enough. A pool shorter than the offer hands back what it
 * has, which is the honest answer for a late pantheon.
 *
 * **How many is asked of `offerSize`**, the one evaluator all four drafts share
 * (`statecraft.ts`), at the moment the offer opens. Three is what the table says
 * and a rider is what changes it, so the wonder that widens every draft widens
 * this one with nothing written here.
 */
export function drawBeliefOffer(state: GameState, player: Player, reroll = false): BeliefOffer {
  return {
    options: drawWithoutReplacement(
      state,
      beliefPool(state, player),
      offerSize(state, player.id, 'belief', reroll),
    ),
  };
}

// --- the faith ladder -------------------------------------------------------

/**
 * What the `n`-th rung of the faith ladder asks of the bank. `n` is the number
 * already climbed, so the first consecration is `faithRungCost(0)`.
 *
 * `draftCost`'s arithmetic exactly, one currency over — `base + linear·n +
 * n^exp`, floored — and it is the same function for the same reason: a bank of
 * whole numbers wants a whole threshold, and two ladders that disagreed about
 * how a threshold is shaped would be two systems to retune. The numbers are
 * `RELIGION.ladder` and what they were chosen to reproduce is in
 * `FaithLadderConfig`: the augur's old price ladder, without the errand.
 */
export function faithRungCost(rungs: number): number {
  const n = Math.max(0, Math.floor(rungs));
  const ladder = RELIGION.ladder;
  return Math.floor(ladder.costBase + ladder.costLinear * n + n ** ladder.costExponent);
}

/** What this empire's next consecration asks. The fold of the curve and its rungs. */
export function nextFaithRungCost(player: Player): number {
  return faithRungCost(player.pantheon.rungs);
}

/**
 * The technology that would open the **next** place at the fire, or `null` when
 * the tree has none left to open.
 *
 * The first shut place `pantheonPlaces` lists, which walks
 * `RELIGION.pantheon.slotsFromTech` in its own key order — Divination's two,
 * then The High Temple's third. Off that list rather than off a second walk of
 * the table, so "what opens the next place" and the place drawn on the sheet
 * can never name two different technologies.
 */
function nextPantheonTech(state: GameState, playerId: number): TechId | null {
  for (const place of pantheonPlaces(state, playerId)) {
    if (place.awaits !== null) return place.awaits;
  }
  return null;
}

/**
 * Where this empire stands on the faith ladder — one reading, four states, for
 * every surface that answers "when is my next god".
 *
 * Four states and no fifth, because there are exactly four things that can be
 * true of the next place at the fire and a screen that folded any two of them
 * together would lie about one:
 *
 *   · **`waiting`** — a hand is already dealt and unanswered. The bank is not
 *     the question; the player is.
 *   · **`open`** — a place stands empty and the ladder is charging for it. The
 *     rung, its price, what is banked, and how long the current rate needs.
 *   · **`closed`** — every place the tree has opened is filled and a further
 *     technology would open another. The player is not saving, they are
 *     researching.
 *   · **`full`** — the pantheon holds every place it will ever hold.
 *
 * **The rate is the caller's**, and deliberately: what an empire gathers a turn
 * is `readEmpire`' fold of every town — the same figure the top bar prints — and
 * folding it a second time here would be a second answer to a question the
 * interface has already asked. So the surface hands in the number it is already
 * showing, and this composes.
 *
 * Exact figures, one rounding: `turns` is whole because a partial turn buys
 * nothing, and everything else is the bank's own arithmetic. `nextRungWords`
 * below is the one sentence both surfaces print.
 */
export type NextRung =
  | { kind: 'waiting' }
  | {
      kind: 'open';
      /** Which place this would be — the gods held, plus one. */
      rung: number;
      /** What the ladder asks of the bank, `faithRungCost`'s own figure. */
      cost: number;
      /** Faith banked now. */
      banked: number;
      /** Faith a turn, as the caller reads it. */
      perTurn: number;
      /** Whole turns at that rate — `0` when the bank already covers it, `null` when nothing gathers. */
      turns: number | null;
    }
  | { kind: 'closed'; tech: TechId }
  | { kind: 'full' };

export function explainNextRung(state: GameState, playerId: number, perTurn: number): NextRung {
  const player = playerById(state, playerId);
  if (!player) return { kind: 'full' };
  if (player.pantheon.pending !== undefined) return { kind: 'waiting' };
  if (!hasOpenBeliefSlot(state, playerId)) {
    const tech = nextPantheonTech(state, playerId);
    return tech === null ? { kind: 'full' } : { kind: 'closed', tech };
  }
  const cost = nextFaithRungCost(player);
  const banked = Math.max(0, Math.floor(player.faithPool));
  const owing = Math.max(0, cost - banked);
  return {
    kind: 'open',
    rung: player.pantheon.beliefs.length + 1,
    cost,
    banked,
    perTurn,
    turns: owing === 0 ? 0 : perTurn > 0 ? Math.ceil(owing / perTurn) : null,
  };
}

/**
 * The reading as the one sentence every surface prints — "Next god: 56 faith ·
 * 31 banked · about 4 turns".
 *
 * Beside the reading rather than on either screen, for `riteGrantWords`'
 * reason turned the right way round: the faith chip's card and the Religion
 * sheet's empty place answer the same question, and two compositions of one
 * reading is how two surfaces come to disagree about a threshold. A figure is
 * never composed by the interface — this is where it is written, once.
 *
 * "about", because the rate is this turn's and the next town changes it.
 */
export function nextRungWords(reading: NextRung): string {
  if (reading.kind === 'waiting') return 'A god is waiting to be named';
  if (reading.kind === 'full') return 'The pantheon is full';
  if (reading.kind === 'closed') return `${techDef(reading.tech).name} opens the next place`;
  const parts = [`Next god: ${reading.cost} faith`, `${reading.banked} banked`];
  if (reading.turns === 0) parts.push('enough is gathered');
  else if (reading.turns !== null) {
    parts.push(reading.turns === 1 ? 'about a turn' : `about ${reading.turns} turns`);
  }
  return parts.join(' · ');
}

/**
 * Would the ladder deal this empire a consecration right now, and at what price?
 * `null` when it would not.
 *
 * `planDraft`'s shape — the pure half of "would this empire consecrate" — and it
 * carries every clause the phase would otherwise inline, so a screen counting
 * down to the next god and the phase that deals it cannot disagree:
 *
 *   · **the bank covers the rung.** Faith already banked, never faith owing:
 *     the ladder is a threshold reached, the culture meter's discipline.
 *   · **a slot is open** (`hasOpenBeliefSlot`), which is where "three rungs and
 *     no fourth" actually comes from: the pantheon has three slots, the third
 *     of them opens at The High Temple, and the ladder never learns the number.
 *   · **an offer is not already outstanding**, `settleDraft`'s rule for
 *     `discoveryClaimError`'s reason — a second hand dealt on top of the first
 *     would silently destroy it.
 *   · **the bag is not empty**, which is `consecrateError`'s last clause: a
 *     draft with nothing to deal is an End Turn blocker nobody could clear.
 */
export function planFaithRung(state: GameState, player: Player): { rung: number; cost: number } | null {
  if (player.pantheon.pending !== undefined) return null;
  if (!hasOpenBeliefSlot(state, player.id)) return null;
  if (beliefPool(state, player).length === 0) return null;
  const cost = nextFaithRungCost(player);
  if (player.faithPool < cost) return null;
  return { rung: player.pantheon.rungs + 1, cost };
}

/**
 * The ladder's phase: every empire whose faith has reached the next rung is
 * dealt a consecration.
 *
 * **A rung is not spent here.** The offer opens, carrying the price it was
 * quoted (`BeliefOffer.rungCost`), and the bank is charged by the *pick* —
 * which is the one place the ladder and the culture meter differ, and
 * deliberately: culture fills a meter that a draft empties, and faith is a bank
 * the player also spends on units and buildings, so a threshold that emptied it
 * the instant it was crossed would take the choice away rather than offer one.
 * A pick is a command, so the charge is as log-determined as the draw.
 *
 * It is the religion phase itself (`turn.ts`): an offer dealt from `state.rng`
 * at the end of a resolution, on a board that has already grown, built and
 * banked this turn, blocking End Turn until it is answered. The wild is skipped
 * by `realPlayers` for `runStatecraft`'s reason. (The phase also dealt Keeper of
 * the Calendar's cadenced discovery hand, through `openPeriodicOffers`, until
 * batch B1 removed the `periodicOffer` shape.)
 *
 * At most one rung an empire a turn: `planFaithRung` refuses while an offer is
 * outstanding, and it has just made one. A bank deep enough for two rungs
 * climbs the second next turn.
 */
export function openFaithLadder(state: GameState): void {
  for (const player of realPlayers(state)) {
    const plan = planFaithRung(state, player);
    if (!plan) continue;
    const offer = drawBeliefOffer(state, player);
    // **The rung is paid at the deal** (the user, 2026-09-06, evening: "it
    // should auto-draft a pantheon once you reach the requisite faith — it
    // subtracts that amount from your faith total"). The docblock above
    // described the earlier reading, in which the pick paid; the reading now
    // is the culture meter's — the threshold spends what it crossed — and the
    // rung is climbed the moment the hand is dealt. `rungCost` stays on the
    // offer as the record of what was paid (and as the tell that this is the
    // ladder's hand, which `rerollError` reads), and the pick charges nothing.
    // Through the one subtraction, so the gods the ladder buys count as faith
    // spent (`Player.faithSpent`). It announces the bank for the meters too.
    buyWithFaith(state, player, plan.cost, true);
    player.pantheon.rungs += 1;
    offer.rungCost = plan.cost;
    offer.rerolls = 0;
    player.pantheon.pending = offer;
  }
}

/**
 * A consecration **paid by something other than the bank** — Stonehenge's
 * completion grant, and nothing else today (`CompletionGrant`, ruled
 * 2026-09-06: the stones leave an augur behind and hand over a god instead).
 *
 * `openFaithLadder`'s deal with the ladder taken out of it, and the two
 * differences are the whole of what "free" means here: **no rung is quoted**, so
 * `settleBeliefChoice` charges the pick nothing and `PlayerPantheon.rungs` does
 * not move — a god the stones gave is not a rung climbed, which is that field's
 * own docblock and the reason it counts rungs rather than gods. The empire's
 * next *paid* god therefore costs exactly what it would have cost anyway.
 *
 * Every other clause `planFaithRung` asks is asked here and in its order, and
 * for its reasons: a place has to be open, a hand already dealt must not be
 * destroyed by a second, and an empty bag is an End Turn blocker nobody could
 * clear. `false` says the grant did not land, which `payCompletionGrants` reports
 * as `done: false` rather than silently paying nothing.
 *
 * The pool is asked **before** the draw, `planFaithRung`'s discipline: an empty
 * bag must not spend the generator.
 */
export function openFreeRung(state: GameState, player: Player): boolean {
  if (player.pantheon.pending !== undefined) return false;
  if (!hasOpenBeliefSlot(state, player.id)) return false;
  if (beliefPool(state, player).length === 0) return false;
  player.pantheon.pending = drawBeliefOffer(state, player);
  return true;
}

// --- the reroll -------------------------------------------------------------

interface RerollPrice {
  lines: UnitCostLine[];
  total: number;
}

export type RerollKind = 'order' | 'belief' | 'doctrine' | 'greatPerson';

function openDraft(player: Player, kind: RerollKind) {
  switch (kind) {
    case 'order': return player.statecraft.pendingOrder;
    case 'doctrine': return player.statecraft.pendingDoctrine;
    case 'greatPerson': return player.greatPersonOffer;
    case 'belief': return null;
  }
}

/**
 * **Is the Rihla paying for this redraw?** — the one reading of the free arm,
 * asked by the price, by the refusal and by the settlement, so a button that
 * says "free" is the button that charges nothing.
 *
 * Three conditions and all three are the rule's own sentence: the seat holds it,
 * the hand is not a belief, and this particular hand has not been asked again.
 */
export function rihlaPaysFor(state: GameState, player: Player, kind: RerollKind): boolean {
  if (kind === 'belief') return false;
  if (openDraft(player, kind)?.rerolled) return false;
  return cardActionRule(state, player.id, 'rerollOffers');
}

/**
 * **The name of the row that makes the first redraw free**: the first live
 * row holding the `rerollOffers` rule, as `liveEffects` lists it (tidy batch
 * Z1). Ibn Battuta's boon The Rihla holds it, and so does the Magisterial card
 * The Second Reading. The price line names this row (rule 5: a line names
 * what pays it). Until Z1 the line always said "The Rihla", even when the
 * rule came from The Second Reading.
 */
function freeRedrawSource(state: GameState, playerId: number): string {
  for (const { source, effect } of effectsOfKind(state, playerId, 'rule')) {
    if (effect.rule === 'rerollOffers') return source;
  }
  return 'The Rihla';
}

/**
 * **Which bank pays for a redraw.** Faith unless a card opened the other one.
 *
 * `PurchaseCurrency`'s twin one system over, and named after it for the reason
 * the great-person offer's `OfferCurrency` is: what is being bought is not an
 * item, so it is not `purchase.ts`' question — but "which bank" is the same
 * question, and a command carrying a currency field is the precedent.
 */
export type RerollCurrency = 'faith' | 'gold';

/**
 * **May this empire pay gold for a redraw?** The Brokers' Redraw's door, read in
 * one place so the price, the refusal and the settlement agree.
 *
 * A belief hand is deliberately included: it is a hand like any other at the
 * counter, and the card's words are "a draft", not "an Order draft". What the
 * card does *not* change is the ladder — a belief hand's first asking is still
 * free, in either bank, because a price of nothing multiplies to nothing.
 */
export function goldMayRedraw(state: GameState, playerId: number): boolean {
  return cardActionRule(state, playerId, 'goldBuysRedraw');
}

/** Both offer ladders use the same faith discount and leave gold prices unchanged. */
function applyRerollDiscount(state: GameState, playerId: number, currency: RerollCurrency, lines: UnitCostLine[]): void {
  if (currency !== 'faith') return;
  const percent = cardRulePercent(state, playerId, 'rerollCost').reduce((sum, line) => sum + line.percent, 0);
  if (percent === 0) return;
  const before = foldUnitCost(lines);
  const after = Math.max(0, Math.floor(before * (100 + percent) / 100));
  if (after !== before) lines.push({ source: 'Order cards', amount: after - before });
}

export function explainRerollCost(
  state: GameState,
  playerId: number,
  kind: RerollKind = 'order',
  currency: RerollCurrency = 'faith',
  /** Forecast the paid price when valuing a reroll added to the stock. */
  ignoreFreeOffers = false,
): RerollPrice {
  if (kind === 'belief') return explainBeliefRerollCost(state, playerId, currency);
  const player = playerById(state, playerId);
  // **The free redraw, first and alone on the list** (batch L6a): a waived
  // price is a price of nothing, so the list is the one line that says why
  // rather than the three that would have said how much. Rule 5 holds — the
  // total is still the fold of the list. The line names the row that holds the
  // rule (`freeRedrawSource`), The Rihla or The Second Reading.
  if (!ignoreFreeOffers && player && rihlaPaysFor(state, player, kind)) {
    return { lines: [{ source: freeRedrawSource(state, player.id), amount: 0 }], total: 0 };
  }
  if (!ignoreFreeOffers && (player?.statecraft.freeRerolls ?? 0) > 0) return { lines: [{ source: 'Free draft reroll', amount: 0 }], total: 0 };
  const spec = RELIGION.reroll;
  const taken = player ? openDraft(player, kind)?.paidRerolls ?? 0 : 0;
  const age = player ? highestAge(player.techsResearched) : 1;
  const multiplier = spec.ageMultiplier[age - 1] ?? 1;

  const base = spec.base[kind];
  const aged = Math.floor(base * multiplier);
  const full = Math.floor(base * multiplier * spec.exponent ** taken);

  const lines: UnitCostLine[] = [{ source: 'A fresh hand', amount: base }];
  if (aged !== base) lines.push({ source: `Æra ${eraNumeral(age)}`, amount: aged - base });
  if (full !== aged) {
    lines.push({
      source: `${taken} reroll${taken === 1 ? '' : 's'} already taken`,
      amount: full - aged,
    });
  }
  applyRerollDiscount(state, playerId, currency, lines);
  if (currency === 'gold') {
    const faith = foldUnitCost(lines);
    const coin = Math.floor(faith * Math.max(0, STATECRAFT.redraw.goldMultiple));
    if (coin !== faith) lines.push({ source: 'Paid in coin, not in prayer', amount: coin - faith });
  }
  return { lines, total: foldUnitCost(lines) };
}

/**
 * What this empire's next reroll of `kind` costs. The fold.
 *
 * Defaulted to the Order draft, which is what every caller written before the
 * heavy hands existed was asking about.
 */
export function nextRerollCost(
  state: GameState,
  playerId: number,
  kind: RerollKind = 'order',
  currency: RerollCurrency = 'faith',
): number {
  return explainRerollCost(state, playerId, kind, currency).total;
}

/**
 * What asking **this belief hand** again would cost — the pantheon's or a
 * prophet's, the same reading.
 *
 * The first asking on a hand is free and prints as such (an empty list, a
 * total of nothing); each one after is the reroll sheet's base, the age's
 * multiplier, and the per-asking exponent raised to the askings this hand has
 * already had **less one** — the free one is not a step on the ladder. The
 * count is the offer's own (`BeliefOffer.rerolls`) and dies with the hand,
 * which is what "prophet re-rolls reset per roll" means; the Order draft's
 * lifetime count is not consulted and does not move.
 */
export function explainBeliefRerollCost(
  state: GameState,
  playerId: number,
  currency: RerollCurrency = 'faith',
): RerollPrice {
  const player = playerById(state, playerId);
  const offer = player?.pantheon.pending;
  const asked = Math.max(0, Math.floor(offer?.rerolls ?? 0));
  if (!player || !offer || asked === 0) return { lines: [], total: 0 };
  if ((player.statecraft.freeRerolls ?? 0) > 0) return { lines: [{ source: 'Free draft reroll', amount: 0 }], total: 0 };
  const spec = RELIGION.reroll;
  const age = highestAge(player.techsResearched);
  const multiplier = spec.ageMultiplier[age - 1] ?? 1;
  const base = Math.floor(spec.base.belief);
  const aged = Math.floor(spec.base.belief * multiplier);
  const full = Math.floor(spec.base.belief * multiplier * spec.beliefExponent ** (asked - 1));
  const lines: UnitCostLine[] = [{ source: 'Asking the gods again', amount: base }];
  if (aged !== base) lines.push({ source: `Æra ${eraNumeral(age)}`, amount: aged - base });
  if (full !== aged) {
    lines.push({
      source: `${asked - 1} paid asking${asked - 1 === 1 ? '' : 's'} on this hand`,
      amount: full - aged,
    });
  }
  applyRerollDiscount(state, playerId, currency, lines);
  // The gold premium, `explainRerollCost`'s line one ladder over — the hand's
  // own ladder is untouched and the coin is what costs more.
  if (currency === 'gold') {
    const faith = foldUnitCost(lines);
    const coin = Math.floor(faith * Math.max(0, STATECRAFT.redraw.goldMultiple));
    if (coin !== faith) lines.push({ source: 'Paid in coin, not in prayer', amount: coin - faith });
  }
  return { lines, total: foldUnitCost(lines) };
}

/** What asking this belief hand again costs. The fold; nothing on the first asking. */
export function nextBeliefRerollCost(
  state: GameState,
  playerId: number,
  currency: RerollCurrency = 'faith',
): number {
  return explainBeliefRerollCost(state, playerId, currency).total;
}

/**
 * Which draft a reroll would redeal, or `null` when there is nothing on the
 * table.
 *
 * **One command, four hands**, and a seat can hold all four at once. The
 * precedence is `firstBlocker`'s (`src/ui/turnBlockers.ts`) — Order draft,
 * Doctrine draft, belief hand, name — because that is the order the interface
 * raises them in, so the hand this verb answers is the hand the player is
 * looking at when they press the button. A precedence of its own would be a
 * button that redealt something off screen.
 *
 * The old rule (the Order draft first because it was the one that cost
 * something) survives inside it: it is still first, and the belief hand — the
 * one whose first asking is free — is still behind every hand that charges the
 * faith bank, so a control that says "free" is never the control that spends.
 */
export function rerollKindFor(player: Player): RerollKind | null {
  if (player.statecraft.pendingOrder !== undefined) return 'order';
  if (player.statecraft.pendingDoctrine !== undefined) return 'doctrine';
  if (player.pantheon.pending !== undefined) return 'belief';
  if (player.greatPersonOffer !== undefined && player.greatPersonOffer.options.length > 0) {
    return 'greatPerson';
  }
  return null;
}

/**
 * **Is the reroll's door open to this empire at all?** — the question a surface
 * asks before it draws a button, as opposed to `rerollError`'s "may this be
 * pressed right now".
 *
 * The two are different decisions and the interface needs both: a bank that
 * cannot pay is drawn **greyed with the price on it**, because the rising cost
 * is the mechanism and a player has to see it coming; a technology nobody has
 * researched draws **nothing**, because a control for a rule the empire has not
 * met yet is a question it cannot answer. A caller that told them apart by
 * reading the refusal's words would break the day a sentence was reworded.
 */
export function rerollDoorOpen(state: GameState, playerId: number): boolean {
  // **Or the Rihla opened it** (batch L6a). A figure whose whole line is "you
  // always get a second look" would be a figure with no line at all until the
  // Long Count came in, which is four ages of nothing.
  if ((playerById(state, playerId)?.statecraft.freeRerolls ?? 0) > 0) return true;
  if (cardActionRule(state, playerId, 'rerollOffers')) return true;
  return hasAbility(state, playerId, RELIGION.reroll.ability);
}

export function rerollError(
  state: GameState,
  playerId: number,
  named: unknown = 'faith',
): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  const kind = rerollKindFor(player);
  if (kind === null) return `${player.name} has no draft waiting to be answered`;
  // **The bank, before anything about the hand** (The Brokers' Redraw, batch
  // C3). Taken as `unknown` and narrowed here, which is `purchaseError`'s own
  // shape one system over: the currency arrives off a plain JSON command, so the
  // gate that says which banks exist is this one and the reducer is left with
  // nothing to validate.
  const currency: RerollCurrency | null =
    named === 'gold' ? 'gold' : named === 'faith' ? 'faith' : null;
  if (currency === null) return `There is no bank called "${String(named)}"`;
  if (currency === 'gold' && !goldMayRedraw(state, playerId)) {
    return 'A fresh hand is asked for with faith, not with gold';
  }
  // **A belief hand — the ladder's or a prophet's — asks nothing the first
  // time and faith after that**, rising per asking on this hand and reset with
  // the next (the user, 2026-09-06, evening: "once you are shown your options,
  // you get one free re-roll … prophet re-rolls reset per roll, and are
  // entirely separate from order drafts"). No door: the pantheon opens in Æra
  // I, before the Long Count, and a free asking that waited on a later tech
  // would not be free. The Order draft's clauses follow, for the Order draft.
  if (kind === 'belief') {
    const price = nextBeliefRerollCost(state, playerId, currency);
    if (price <= 0) return null;
    if (bankOfPlayer(player, currency) < price) {
      return (
        `Asking again costs ${price} ${currency} and ${player.name} has ` +
        `${Math.floor(bankOfPlayer(player, currency))}`
      );
    }
    return null;
  }
  // Another seat can take the last name while this hand waits for a choice.
  if (kind === 'greatPerson' && greatPersonBag(state, player, player.greatPersonOffer?.family).wanted === 0) {
    return 'No great person remains for this hand. Choose the name already taken to close the hand.';
  }
  // **A Doctrine hand with nothing left to deal** (batch DT5). A gate can shut
  // the bag while an offer waits: turns are simultaneous, so a seat can lose its
  // holy city with a religion's Doctrines on the table. It may still take one or
  // pass, but a redraw would charge it for an empty hand, so it is refused.
  if (
    kind === 'doctrine' &&
    doctrineBagFor(state, player, governmentDef(player.statecraft.government).tier).length === 0
  ) {
    return 'No other Doctrine can be offered to you now';
  }
  // **A card that forbids it** (Magisterial batch MG6, Officials by Merit; the
  // triage's reading 13): an Order hand only. A Doctrine hand and a
  // great-person hand pass this clause. Asked before the door, because the
  // card is the reason that holds whatever the empire has researched, and the
  // reroll control prints this sentence on the greyed button.
  if (kind === 'order' && cardActionRule(state, playerId, 'noOrderReroll')) {
    return 'Your laws forbid rerolling an Order hand';
  }
  if (!rerollDoorOpen(state, playerId)) {
    return 'Your calendars cannot yet call for a second reading';
  }
  const price = nextRerollCost(state, playerId, kind, currency);
  if (bankOfPlayer(player, currency) < price) {
    return (
      `A second reading asks ${price} ${currency} and ${player.name} has ` +
      `${Math.floor(bankOfPlayer(player, currency))}`
    );
  }
  return null;
}

/**
 * What one of this empire's two redraw banks holds. The one reading, so the
 * refusal above and the settlement below cannot charge different purses.
 */
function bankOfPlayer(player: Player, currency: RerollCurrency): number {
  return currency === 'gold' ? player.gold : player.faithPool;
}

/** What a reroll did, for the line the interface announces it in. */
interface RerollOutcome {
  kind: RerollKind;
  /**
   * What the bank gave up. Nought for a belief hand's first asking, and nought
   * under the Rihla's free redraw. In `currency`'s units.
   */
  paid: number;
  /**
   * Which bank paid — faith unless The Brokers' Redraw opened the other one
   * and the command named it (batch C3). Carried so the announcement can say
   * what was spent rather than guessing at the usual bank.
   */
  currency: RerollCurrency;
  /** Rerolls this empire has taken once this one is counted. */
  taken: number;
}

/** Keep the original draft terms when the player pays to see another hand. */
export function settleReroll(
  state: GameState,
  player: Player,
  currency: RerollCurrency = 'faith',
): RerollOutcome | null {
  const kind = rerollKindFor(player);
  if (kind === null) return null;
  const spend = (paid: number): void => {
    if (paid <= 0) return;
    if (currency === 'gold') {
      buyWithGold(state, player, paid, true);
      recordScalingOccasion(state, player.id, 'goldSpent', paid);
    } else spendFaith(state, player, paid, true);
  };

  const finish = (paid: number): void => {
    recordScalingOccasion(state, player.id, 'draftRerolled');
    payOccasionRiders(state, player, 'draftRerolled');
    if (paid > 0 && currency === 'gold') {
      payOccasionRiders(state, player, 'purchase', undefined, { gold: paid });
    }
  };

  if (kind === 'belief') {
    const old = player.pantheon.pending!;
    const religion = foundedReligion(state, player.id);
    const pool = old.pool;
    let offer: BeliefOffer;
    if (pool !== undefined) {
      if (!religion) return null;
      offer = drawPoolBeliefOffer(state, player, religion, pool, true);
    } else {
      offer = drawBeliefOffer(state, player, true);
    }
    // The offer's own facts travel with it: the rung the ladder quoted is still
    // the rung the pick pays. (`givenBack` travelled here too until the field
    // went with the last of the recast — see `BeliefOffer`.)
    if (old.rungCost !== undefined) offer.rungCost = old.rungCost;
    // **The hand's own count, and the hand's own price** — see `rerollError`.
    // The first asking on any belief hand is free; every one after costs the
    // belief ladder's price for that asking, read *before* the count moves.
    // Nothing here touches the Order draft's lifetime count or the chairs'
    // tally: a god asked again is not an Order asked again.
    const paid = nextBeliefRerollCost(state, player.id, currency);
    spend(paid);
    // The banks are a line of the meters too (batch M3, `slate.ts`).
    bumpEconomy(state);
    const useStock = (old.rerolls ?? 0) > 0 && (player.statecraft.freeRerolls ?? 0) > 0;
    if (useStock) player.statecraft.freeRerolls! -= 1;
    offer.rerolls = (old.rerolls ?? 0) + ((old.rerolls ?? 0) === 0 || paid > 0 ? 1 : 0);
    player.pantheon.pending = offer;
    finish(paid);
    bumpEconomy(state);
    return { kind, paid, currency, taken: player.statecraft.rerollsTaken };
  }

  const sc = player.statecraft;
  const oldHand = openDraft(player, kind);
  const free = rihlaPaysFor(state, player, kind);
  const paid = free ? 0 : nextRerollCost(state, player.id, kind, currency);
  spend(paid);
  // The banks are a line of the meters too (batch M3, `slate.ts`).
  bumpEconomy(state);
  if (!free) {
    if ((sc.freeRerolls ?? 0) > 0) sc.freeRerolls! -= 1;
    else if (paid > 0) sc.rerollsTaken += 1;
  }

  const keepRerollHistory = (): void => {
    const hand = openDraft(player, kind);
    if (!hand) return;
    if (free || oldHand?.rerolled) hand.rerolled = true;
    const count = (oldHand?.paidRerolls ?? 0) + (paid > 0 ? 1 : 0);
    if (count > 0) hand.paidRerolls = count;
  };

  if (kind === 'doctrine') {
    sc.pendingDoctrine = drawDoctrineOffer(state, player, governmentDef(sc.government).tier, true);
    keepRerollHistory();
    finish(paid);
    bumpEconomy(state);
    return { kind, paid, currency, taken: sc.rerollsTaken };
  }
  if (kind === 'greatPerson') {
    const old = player.greatPersonOffer!;
    // The family travels with the hand exactly as a belief hand's quoted rung
    // does: what was dealt narrowed is dealt narrowed again.
    player.greatPersonOffer = drawGreatPersonOffer(state, player, old.family, true);
    keepRerollHistory();
    finish(paid);
    bumpEconomy(state);
    return { kind, paid, currency, taken: sc.rerollsTaken };
  }

  // The Order draft, and the one hand the chairs are counting.
  for (const slot of sc.slots) {
    if (slot === null) continue;
    slot.rerollsSeen = (slot.rerollsSeen ?? 0) + 1;
  }
  // **The new hand keeps the old hand's price** (Magisterial batch MG5; the
  // triage's reading 11). A reroll is paid in faith or gold, not culture, so
  // the culture the seat paid is still what the hand cost. A free hand had no
  // price and its redraw has none.
  const price = sc.pendingOrder?.price;
  sc.pendingOrder = drawOrderOffer(state, player, true);
  if (price !== undefined) sc.pendingOrder.price = price;
  keepRerollHistory();
  finish(paid);
  bumpEconomy(state);
  return { kind, paid, currency, taken: sc.rerollsTaken };
}

/**
 * Why this player cannot take this option, or `null` when they can.
 *
 * `orderChoiceError`'s shape, refusal for refusal: the offer card is built from
 * exactly the offer this answers `null` about, so a god a player can click is a
 * command the reducer takes.
 */
export function beliefChoiceError(
  state: GameState,
  playerId: number,
  optionIndex: unknown,
): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  const offer = player.pantheon.pending;
  if (!offer) return `${player.name} has no belief waiting to be chosen`;
  if (!Number.isInteger(optionIndex)) {
    return `chooseBelief needs an integer optionIndex, got ${String(optionIndex)}`;
  }
  const index = optionIndex as number;
  if (index < 0 || index >= offer.options.length) {
    return `Option ${index} is not one of the ${offer.options.length} offered`;
  }
  // Only reachable from a hand-edited save or a retuned table under a live game.
  if (!isBeliefId(offer.options[index])) return `Option ${index} names no known belief`;
  return null;
}

/** What a pick did, for the announcement. */
interface BeliefChoice {
  id: BeliefId;
  name: string;
}

/**
 * Takes one god and clears the offer. Validates nothing — `beliefChoiceError` is
 * the rule.
 *
 * The offer is cleared **before** the belief is added, and the key is *deleted*
 * rather than set to `undefined`, both for `settleOrderChoice`'s reasons: a
 * reader that saw `pending` during the addition would see a decision that had in
 * fact already been made, and a player who has answered must serialise
 * identically to one who never had an offer.
 *
 * **The ladder's rung is paid here**, and only when the offer says so
 * (`BeliefOffer.rungCost`): the offer is the ladder's own record of what it
 * quoted, so an augur's hand, a prophet's and a founding's second all cost the
 * bank nothing and the one shape that charges is the one that opened on a
 * threshold. Floored at nothing, because faith is a bank the player may spend
 * between the deal and the pick — the End Turn blocker keeps that window inside
 * one turn, and an empire that emptied it meanwhile pays what it has rather
 * than going into debt no other pool in this game can go into.
 */
export function settleBeliefChoice(
  state: GameState,
  player: Player,
  optionIndex: number,
): BeliefChoice | null {
  const offer = player.pantheon.pending;
  if (!offer) return null;
  const id = offer.options[optionIndex];
  if (id === undefined || !isBeliefId(id)) return null;
  delete player.pantheon.pending;
  // The ladder's rung was paid and climbed when the hand was dealt
  // (`openFaithLadder`, since the evening of 2026-09-06); the pick charges
  // nothing. `rungCost` on the offer is the record of what was paid, not a bill.
  // **Which shelf it goes on is the offer's own answer.** One field, one
  // command, three drafts: an offer that names a pool is a prophet's and lands
  // on the religion; one that names none is an augur's and lands on the
  // pantheon. A pooled pick that arrives with no religion to hold it is dropped
  // rather than thrown on, which is only reachable from a hand-edited save.
  const pool = offer.pool;
  if (pool !== undefined) {
    const religion = foundedReligion(state, player.id);
    if (!religion) return null;
    if (pool === 'follower') religion.follower.push(id);
    else religion.enhancer.push(id);
    // **A belief is a card of the same vocabulary the meters fold** (batch M3,
    // `slate.ts`): an enhancer reaches `liveEffects` through the holy city, a
    // follower row reaches `cityLocalEffects` in every town that follows, and
    // `explainHappiness` reads both.
    bumpEconomy(state);
    refreshBeliefDerived(state, player);
    payBeliefDebt(state, player);
    return { id, name: beliefDef(id).name };
  }
  player.pantheon.beliefs.push(id);
  // The pantheon is `liveEffects`' fourth source (batch M3, `slate.ts`).
  bumpEconomy(state);
  refreshBeliefDerived(state, player);
  // A God Named. It takes the `state` **only** for this — the belief itself is a
  // fact about the player alone — and that is a fair price for putting the
  // triumph in the mechanism rather than in the reducer, where an AI naming a
  // god would earn nothing.
  awardOccasion(state, player.id, 'beliefConsecrated');
  payBeliefDebt(state, player);
  return { id, name: beliefDef(id).name };
}

/**
 * Deals the next draft an empire is **owed**, if it is owed one — the founding's
 * second offer, and nothing else today (Entry LVIII).
 *
 * **The moment an offer opens is the moment it is drawn**, and this function is
 * that doctrine applied to a debt. A founding grants two belief drafts off one
 * prophet; both come out of the same bag, so dealing them together would put the
 * same belief on two tables and leave the second hand offering a belief the
 * religion had already taken. The second hand therefore opens the instant the
 * first is answered — which is a *command*, so the draw is as log-determined as
 * every other draft in the game and no seat can affect it by when it looks at a
 * screen.
 *
 * Three ways the debt is simply forgiven rather than carried, all of them the
 * same condition read through `drawableBeliefPool`: the religion is gone, the
 * ladder has no rung open, or the bag for that rung is empty. A debt that
 * outlived its ability to be paid would be a `pending` offer nobody could ever
 * deal and an End Turn blocker nobody could ever clear — `riteError`'s
 * empty-hand refusal, one system over.
 *
 * The key is deleted the moment the debt reaches zero, so an empire that has
 * answered everything serialises exactly like one that was never asked.
 */
function payBeliefDebt(state: GameState, player: Player): void {
  const owed = player.pantheon.owed ?? 0;
  if (owed <= 0) {
    delete player.pantheon.owed;
    return;
  }
  const religion = foundedReligion(state, player.id);
  const pool = religion === undefined ? null : drawableBeliefPool(state, player.id, religion);
  if (religion === undefined || pool === null) {
    delete player.pantheon.owed;
    return;
  }
  player.pantheon.pending = drawPoolBeliefOffer(state, player, religion, pool);
  if (owed > 1) player.pantheon.owed = owed - 1;
  else delete player.pantheon.owed;
}

/**
 * Re-seats every town of one empire after a belief is taken.
 *
 * `settleResearchWindfall`'s shape and its argument exactly: a belief is an
 * **empire-wide fact about what ground is worth** — Ecclesia pays a holy site's
 * hex, Desert Fathers pays every dune — so the citizen who should move is in
 * whichever town stands on the seam, and the register's rule is that a mid-turn
 * yield mutation refreshes rather than waiting for the phase. It is the
 * sixteenth entry in `refreshCityDerived`'s register.
 *
 * Idempotent and derived, like every entry in that register, so the end-of-turn
 * `collectYields` recomputes it and agrees.
 */
function refreshBeliefDerived(state: GameState, player: Player): void {
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    refreshCityDerived(state, city);
  }
}

// --- rites ------------------------------------------------------------------
//
// **A rite is a city's verb** (`docs/history/fewer-things.md` §3, ruled 2026-09-06).
//
// It was an augur's: call the piece for forty faith, walk it one to three
// hexes, aim it, spend it — four to six clicks for something worth under one
// percent of a voice on the user's turn-92 board. The failure was the errand
// rather than the figures, so the errand is gone. The empire is still what is
// *taught* a rite (`ABILITY_TECH`, the same five nodes the augur's rites sat
// on); the **town** is what performs one, out of the empire's faith bank, and
// keeps it for ten turns.
//
// Three rules, and each is one line below:
//
//   · **the tree is the only gate** (the user, 2026-09-06: "have the rites
//     unlock in the tech tree where they used to be") — a town performs any
//     rite its empire has been taught; no building opens the verb. The Chapel
//     is a *bonus* (`ritePays`: a rite performed in a town holding one pays
//     culture too), never a door — the door was a misreading of the ruling and
//     left the whole subsystem behind one uncommon wildcard card;
//   · **one rite at a time, per town** — the seal *is* the rite's ten turns
//     (`cityRite`), so there is no second clock to keep and nothing to tick.
//     A town of an empire that holds The Double Feast keeps two different
//     rites at once (`ritePlacesFor`, Devotion batch DV8);
//   · **the price is flat in each age** (`riteCost`, the ruling of
//     2026-11-26): 15, 30, 50 and 120 faith in ages I to IV. Starting a rite
//     does not raise the price of the next one.

/**
 * Every rite this empire has been taught, in table order.
 *
 * The withdrawn rows are out by construction (`LIVE_RITE_IDS`): Recasting the
 * Omens is the faith reroll's job now and The Preaching is the prophet's, and a
 * pool that still dealt them would be a pool disagreeing with the table.
 */
export function availableRites(state: GameState, playerId: number): RiteId[] {
  return LIVE_RITE_IDS.filter((id) => hasAbility(state, playerId, riteAbility(id)));
}

/**
 * The Order that teaches this rite, or `null` when no card does and the tree
 * teaches it.
 *
 * A card can teach a rite in two ways, and both are written on the Order's
 * row: a charter that lists the rite (`charter.unlocks.rites`, copied onto
 * `Player.charteredRites` when the card is drafted), or a `grantsAbility`
 * effect naming the rite's ability, which teaches it while the card is seated.
 * Those are the two card clauses `hasAbility` folds beside the tree, so this
 * names the same card that actually opens the rite. The rite row's own `tech`
 * only dates a card-taught rite and must not be printed as its teacher.
 *
 * This reads the data tables, not a seat: whether an empire knows the rite is
 * still `hasAbility`'s question. Orders are walked in file order and retired
 * rows are skipped, as every pool skips them. Whether a row's clauses hand over
 * the verb is asked of the evaluator (`effectsGrantAbility`), the one module
 * that reads `CardEffect.kind`.
 */
export function riteTeachingCard(rite: RiteId): OrderId | null {
  for (const id of ORDER_IDS) {
    const def = orderDef(id);
    if (def.retired === true) continue;
    if (def.charter?.unlocks.rites?.includes(rite) === true) return id;
  }
  return null;
}

/**
 * **What a rite costs this empire**, in faith, right now.
 *
 * One reading: the rite button, the refusal, the charge and the bots all ask
 * this function, so they show and charge the same figure. The price is the
 * flat price of the empire's age (`riteCost`, the ruling of 2026-11-26). An
 * unknown seat pays the age I price.
 *
 * The cards that change the price apply here (batch DT8, The Capitulary of
 * Herstal; the Great Ziggurat in its own town). Their percentages add together
 * and apply once, floored once, so a price of 15 at half price is 7. This is the
 * one reader of the `riteCost` rule, so the button, the refusal, the charge, the
 * great rite's lines and the bots all read the same price.
 */
export function riteCostFor(state: GameState, playerId: number, city?: City): number {
  return Math.floor(riteCostExact(state, playerId, city));
}

/**
 * `riteCostFor` before its one floor. The great rite takes a share of this in
 * each town and floors the sum once (`explainGreatRiteCost`), so a half of an
 * odd price is not rounded away town by town.
 */
function riteCostExact(state: GameState, playerId: number, city?: City): number {
  const player = playerById(state, playerId);
  const price = riteCost(highestAge(player?.techsResearched ?? []));
  let percent = 0;
  for (const line of cardRulePercent(state, playerId, 'riteCost', city)) percent += line.percent;
  if (percent === 0) return price;
  return (price * Math.max(0, 100 + percent)) / 100;
}

/**
 * How many rites this bank pays for at today's price. The price is flat, so
 * this is the bank over the price, rounded down. Nought when a rite costs
 * nothing, because "as many as you like" is not a count a surface can print.
 */
export function ritesAffordable(state: GameState, playerId: number, bank: number): number {
  if (!Number.isFinite(bank)) return 0;
  const price = riteCostFor(state, playerId);
  if (price <= 0) return 0;
  return Math.max(0, Math.floor(bank / price));
}

/**
 * A rite started: the `riteStarted` tally that The Founding Vows, The
 * Rogations and The Votive Accounts read. Later ten-turn credits are paid by
 * `settleKeptRites` and do not come here. The price no longer reads a count of
 * rites started (the ruling of 2026-11-26), so nothing else is counted.
 */
function countRiteStarted(state: GameState, player: Player): void {
  recordScalingOccasion(state, player.id, 'riteStarted');
}

/**
 * **The rite this town is keeping**, or `null`. Under The Double Feast a town
 * may keep two (`cityRites`), and this answers the older one. So it is the
 * reading for every question that asks whether a town keeps any rite at all:
 * the `keepingRite` scope and condition, the `citiesKeepingRite` count, The
 * Festival Calendar and the bots (the triage's reading 31). A question about
 * one rite or about every rite asks `cityRites`.
 *
 * Derived off `City.timed`, never stored, and the reading is the ordinary
 * comparison every timed effect in this game is read by (`timedEffectIsLive`):
 * the seal *is* the blessing, so there is no `sealedUntil` beside it, nothing to
 * clear when it lapses and no phase that could clear it twice. A town whose rite
 * ran out this turn may perform another this turn, which is exactly what "ten
 * turns" means.
 *
 * It answers the rite's **id** rather than a boolean because every surface that
 * asks wants to say *which* — the panel prints its name and its turns left, and
 * the refusal names it too.
 *
 * A withdrawn row hanging on an old save is skipped: it is not a rite the town
 * may be said to be keeping, and refusing a fresh one on the strength of a
 * blessing the design has taken out would be a save punishing a player for the
 * turn it was made on.
 */
export function cityRite(state: GameState, city: City): RiteId | null {
  for (const entry of city.timed ?? []) {
    if (!timedEffectIsLive(state, entry)) continue;
    if (!isRiteId(entry.card)) continue;
    if (riteDef(entry.card).retired === true) continue;
    return entry.card;
  }
  return null;
}

/**
 * **Every rite this town is keeping**, oldest first, each named once
 * (Devotion batch DV8, The Double Feast; the triage's reading 31).
 *
 * `cityRite`'s reading over the whole list: the live entries of `City.timed`
 * that name a rite that is not withdrawn. A rite hangs one entry for each of
 * its effects, so a rite is listed at its first entry. The entries are pushed
 * in the order the rites were stamped (`stampRite`), and every writer that
 * takes entries off keeps the order of the rest, so the first rite listed is
 * the one started first. That is what "older" means where a prophet's rite
 * takes the place of the older one (`ritesDisplacedBy`).
 *
 * One rite or none for a town of an empire without The Double Feast. Two at
 * most under it, and a town keeps two after the card leaves until they run
 * out.
 */
export function cityRites(state: GameState, city: City): RiteId[] {
  const rites: RiteId[] = [];
  for (const entry of city.timed ?? []) {
    if (!timedEffectIsLive(state, entry)) continue;
    if (!isRiteId(entry.card)) continue;
    if (riteDef(entry.card).retired === true) continue;
    if (!rites.includes(entry.card)) rites.push(entry.card);
  }
  return rites;
}

/**
 * **How many rites a town of this empire may keep at once**: one, or two
 * while the empire holds The Double Feast (the `twoRites` rule; Devotion
 * batch DV8, the triage's reading 31).
 *
 * The rite gate protects occupied places unless a manual order names
 * the rites being replaced. A prophet's rite over the realm takes the
 * place of a town's older rite only when they are (`ritesDisplacedBy`), and
 * the faith screen draws a town with a free place among the free towns. Two
 * is the card's own number: the rule names it, as `secondAttack` names a
 * second attack.
 */
export function ritePlacesFor(state: GameState, playerId: number): number {
  return cardActionRule(state, playerId, 'twoRites') ? 2 : 1;
}

/**
 * **The rites a town would stop keeping if this rite were said there over
 * the realm**, in the order they are taken off (Devotion batch DV8; the
 * triage's reading 31).
 *
 * Two steps, so the same rite is never kept twice and a free place is used
 * before a rite is lost:
 *
 *   1. if the town already keeps this rite, it is taken off, so the new one
 *      starts its season afresh;
 *   2. while every place is still taken (`ritePlacesFor`, asked of the town's
 *      owner), the town's oldest rite is taken off.
 *
 * With one place this is every rite the town keeps, which is what a
 * prophet's rite has always done. With two, a town keeping one other rite
 * keeps it, and a town keeping two loses the older. `rite` may be `null` for
 * a question about no rite in particular (the faith screen's realm line
 * before a rite is chosen); then only the second step is asked.
 *
 * A reading: nothing in the town is touched. `sayRiteOverRealm` and the rite
 * preview (`cityTimedWithRite`) both ask it, so the preview shows what the
 * realm's rite would leave.
 */
export function ritesDisplacedBy(state: GameState, city: City, rite: RiteId | null): RiteId[] {
  const kept = cityRites(state, city);
  const displaced: RiteId[] = [];
  if (rite !== null && kept.includes(rite)) displaced.push(rite);
  const places = ritePlacesFor(state, city.ownerId);
  for (const held of kept) {
    if (kept.length - displaced.length < places) break;
    if (!displaced.includes(held)) displaced.push(held);
  }
  return displaced;
}

/**
 * How many turns are left of the rite this town is keeping, or `0`.
 *
 * With a `rite`, the turns left of that rite alone, for the surfaces that
 * print each of a town's rites (Devotion batch DV8, The Double Feast).
 * Without one, the most left of any rite the town keeps, which is the same
 * figure for a town keeping one.
 */
export function keptRiteSchedule(state: GameState, city: City, rite: RiteId): { duration: number; nextCount: number | null; realm: boolean } | null {
  const entry = city.timed?.find(one => one.card === rite && timedEffectIsLive(state, one));
  if (!entry) return null;
  const started = entry.startedTurn ?? (entry.expiresTurn - (riteTurnsFor(state, city.ownerId, rite, city) ?? 0));
  const every = RELIGION.rite.keptInterval;
  const next = started + (Math.floor((state.turn - started) / every) + 1) * every;
  return { duration: entry.expiresTurn - started, nextCount: next < entry.expiresTurn ? next : null, realm: !!entry.realmRite };
}

export function cityRiteTurnsLeft(state: GameState, city: City, rite?: RiteId): number {
  let left = 0;
  for (const entry of city.timed ?? []) {
    if (!timedEffectIsLive(state, entry)) continue;
    if (!isRiteId(entry.card)) continue;
    if (riteDef(entry.card).retired === true) continue;
    if (rite !== undefined && entry.card !== rite) continue;
    left = Math.max(left, entry.expiresTurn - state.turn);
  }
  return left;
}

/**
 * **The rites that ended in this town at the last turn change**, oldest first,
 * each named once (batch RT1, `docs/flags.md` (jjjjjjj)). Empty when none did.
 *
 * A rite is live while `state.turn < expiresTurn`. So an entry with
 * `expiresTurn === state.turn` is a rite that ran through the last turn and
 * stopped when the turn number moved. The entry is still in `City.timed` for
 * the whole of this turn: `pruneTimedEffects` runs inside the resolution,
 * before `applyEndTurn` moves the turn number, so it only sweeps entries that
 * ended a turn earlier. This reading stores nothing and counts nothing down.
 *
 * Three cases give an empty list:
 *
 *   - a rite that acts at once (`RiteDef.atOnce`: the Votive Offering and the
 *     Restoring of the Host). Its entry is only the wait between two uses, not
 *     a season, so its end is not news;
 *   - a withdrawn rite, for `cityRite`'s reason;
 *   - a town with no free place for a rite now (`ritePlacesFor`). It has
 *     already started a rite this turn, so there is nothing to renew.
 *
 * The one reader is End Turn's "Renew rites" prompt (`src/ui/turnBlockers.ts`).
 * No rule of the game reads it.
 */
export function ritesEndedAt(state: GameState, city: City): RiteId[] {
  const ended: RiteId[] = [];
  for (const entry of city.timed ?? []) {
    if (entry.expiresTurn !== state.turn) continue;
    if (!isRiteId(entry.card)) continue;
    const def = riteDef(entry.card);
    if (def.retired === true || def.atOnce !== undefined) continue;
    if (!ended.includes(entry.card)) ended.push(entry.card);
  }
  // The place count reads the cards, so it is asked only when a rite ended.
  if (ended.length === 0) return ended;
  if (cityRites(state, city).length >= ritePlacesFor(state, city.ownerId)) return [];
  return ended;
}

/**
 * Why this city cannot perform this rite, or `null` when it can.
 *
 * **The** gate: the city panel greys its rite rows with exactly it, so an
 * offered row is a command the reducer takes and the sentence on a refusal is
 * the reducer's own. The refusals in the order a player would think of them: is
 * this my town, has it the door, do I know this rite, is the town already
 * keeping it or as many rites as it may (one, or two under The Double Feast),
 * and can I pay for it.
 *
 * The clauses before the bank are in `riteClausesBeforeTheBank` below, and the
 * last one, the bank, is in `riteGate`. This function returns the gate's
 * sentence; `riteShortfall` returns its figure. Both come from the same pass,
 * so they cannot disagree. `purchaseError` and `purchaseShortfall`
 * (`purchase.ts`) are split the same way.
 */
export function riteError(
  state: GameState,
  playerId: number,
  cityId: number,
  rite: unknown,
  replace?: readonly RiteId[],
): string | null {
  return riteGate(state, playerId, cityId, rite, replace).refusal;
}

/** The rite gate's two answers about one rite in one town. */
export interface RiteGateAnswer {
  /** `riteError`'s sentence, or `null` when the gate takes the rite. */
  refusal: string | null;
  /**
   * How much more faith the bank must hold, when the bank is the only clause
   * that refused: every other clause passed and the bank holds less than the
   * price. `null` in every other case, including when the gate takes the rite.
   * Not rounded, because a bank holds fractions.
   */
  shortfall: number | null;
}

/**
 * How much more faith this rite needs in this town when the bank is the only
 * thing stopping it, or `null` when it is not (the rite is allowed, or some
 * other clause refuses it, whether or not the bank could also pay).
 *
 * The faith screen's Rites tab uses it to grey a Start button with "short 7"
 * rather than a refusal, and the bot's want book uses it to keep a rite it
 * cannot pay for yet as something to save toward. Neither has to recognise
 * this case by rebuilding the gate's sentence and comparing words.
 */
export function riteShortfall(
  state: GameState,
  playerId: number,
  cityId: number,
  rite: unknown,
): number | null {
  return riteGate(state, playerId, cityId, rite).shortfall;
}

/**
 * Both of the gate's answers from one pass through its clauses: the refusal
 * (`riteError`) and the bank's shortfall (`riteShortfall`).
 *
 * The bank is the gate's last clause and is asked here, so the sentence and
 * the figure come from one comparison: the price against what the bank holds.
 */
export function riteGate(
  state: GameState,
  playerId: number,
  cityId: number,
  rite: unknown,
  replace?: readonly RiteId[],
): RiteGateAnswer {
  const reached = riteClausesBeforeTheBank(state, playerId, cityId, rite, replace);
  if (typeof reached === 'string') return { refusal: reached, shortfall: null };
  const { player, name, cost } = reached;
  if (player.faithPool < cost) {
    return {
      refusal: `${name} asks ${cost} faith and ${player.name} has ${Math.floor(player.faithPool)}`,
      shortfall: cost - player.faithPool,
    };
  }
  return { refusal: null, shortfall: null };
}

/** What the rite gate's bank clause needs once every earlier clause has passed. */
interface AtTheRiteBank {
  player: Player;
  /** The rite's display name, as the refusal prints it. */
  name: string;
  /** `riteCostFor`'s price for this empire now. */
  cost: number;
}

/**
 * Every clause of the rite gate except the bank, in the order `riteError`'s
 * docblock gives. Returns the sentence of the first clause that refuses, or,
 * when they all pass, what the bank clause in `riteGate` needs.
 */
function riteClausesBeforeTheBank(
  state: GameState,
  playerId: number,
  cityId: number,
  rite: unknown,
  replace?: readonly RiteId[],
): string | AtTheRiteBank {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  const city = state.cities.find((row) => row.id === cityId);
  if (!city) return `No city with id ${String(cityId)}`;
  if (city.ownerId !== playerId) return `${city.name} does not belong to player ${playerId}`;
  if (!isRiteId(rite)) return `There is no rite called "${String(rite)}"`;
  const def = riteDef(rite);
  if (def.retired === true) return `${def.name} is no longer performed`;
  if (!hasAbility(state, playerId, riteAbility(rite))) {
    return `${def.name} is not known to ${player.name}`;
  }
  // **A town keeps a rite once, and as many as it has places** (Devotion
  // batch DV8, The Double Feast; the triage's reading 31). One place for a
  // town whose empire lacks the card, so the first sentence is the old one
  // word for word: the town keeps one rite, and that is the one it names.
  const kept = cityRites(state, city);
  if (kept.includes(rite)) return `${city.name} is already keeping ${def.name}`;
  if (replace !== undefined) {
    // Never let a stale drop evict a different rite. No replacement is
    // needed when there is room, and repeating a rite stays illegal.
    const expected = ritesDisplacedBy(state, city, rite);
    if (!Array.isArray(replace) || !expected.length || expected.length !== replace.length ||
        expected.some((id, i) => id !== replace[i])) {
      return `The rites in ${city.name} have changed. Choose the town again`;
    }
  } else if (kept.length >= ritePlacesFor(state, playerId)) {
    return `${city.name} is already keeping ${kept.map((id) => riteDef(id).name).join(' and ')}`;
  }
  // **An offering needs something to be given to** (`RiteDef.atOnce`): the
  // faith becomes hammers for the front row, and a wonder is not hurried this way.
  if (def.atOnce?.hammersFromFaith === true) {
    const front = city.queue[0];
    if (front === undefined) return `${city.name} is building nothing`;
    if (front.kind === 'building' && isBuildingId(front.id) && isWonder(front.id)) {
      return `${def.name} is not given toward a wonder`;
    }
  }
  // Only the bank is left to ask, and `riteGate` asks it.
  return { player, name: def.name, cost: riteCostFor(state, playerId, city) };
}

/** What performing a rite did, for the announcement and the chronicle. */
interface RitePerformance {
  rite: RiteId;
  name: string;
  /** The town that is keeping it. */
  city: City;
  /** The faith actually taken out of the bank. */
  cost: number;
  /** The turn the blessing runs out — absolute, and nothing ticks it. */
  expiresTurn: number;
  /**
   * How many turns the blessing runs, amplifiers folded in.
   *
   * `expiresTurn` minus the turn it was stamped on, carried rather than left to
   * be subtracted by whoever announces it: the row's printed `duration` is *not*
   * the answer once Chichen Itza is standing, and a caller that quoted the row
   * would promise ten turns and deliver fifteen.
   */
  turns: number;
  /**
   * Culture this town's own shelves paid for the saying of it — the Chapel's
   * five, banked into the draft basket. Zero for a town whose door pays nothing.
   */
  chapelCulture: number;
  /**
   * Wonders a rider's hammers finished, in the order they completed.
   *
   * Empty on every rite that finished nothing. The Psalter rides the `rite`
   * occasion and pays science and culture, so no live card's rider finishes a
   * wonder today; a caller that has never heard of this field is unaffected.
   */
  wonders: WonderCompletion[];
}

/**
 * Performs one rite in one town. Validates nothing — `riteError` is the rule and
 * the command asks it first.
 *
 * The order is the arithmetic and each step is a rule:
 *
 *   1. **the faith is taken first**, so nothing downstream can read a bank that
 *      has not paid yet — a rider on the `rite` occasion that counted banked
 *      faith would otherwise count the price it is about to cost;
 *   2. **the blessing is stamped**, ten turns from *this* turn as an absolute
 *      expiry (`TimedEffect`), amplifiers folded in once at the stamp;
 *   3. **the season is counted and the riders fire**, on the `riteStarted`
 *      tally and the `rite` occasion, so a card may pay for the *act* of
 *      starting one. Only for a rite with no `atOnce` (Devotion batch DV4,
 *      the triage's reading 9): the Votive Offering and the Restoring of the
 *      Host act at once, are not seasons, and count for neither;
 *   4. **the town's own shelves pay** — the Chapel's culture, after the riders
 *      because it is neither a grant nor a law: a rider is the empire's and
 *      reaches every rite in the realm, and this is a fact about one town;
 *   5. **the town is re-seated** (`refreshCityDerived`, the rite's own entry in
 *      that helper's register):
 *      a lasting tile line and a lasting count were just hung on it, so what its
 *      citizens are worth has changed before the turn ends.
 *
 * There is deliberately **no instant half**. A rite used to pay a citizen, a
 * purse of beakers, a lump of coin — the windfall that made it worth the errand
 * — and the errand is gone. What is left is the season, which is the thing the
 * ruling is about.
 */
export function performRiteAt(
  state: GameState,
  player: Player,
  city: City,
  rite: RiteId,
  replace?: readonly RiteId[],
): RitePerformance {
  const def = riteDef(rite);
  const cost = riteCostFor(state, player.id, city);
  // Through the one subtraction, so the rite counts as faith spent. It
  // announces the bank for the meters too (batch M3, `slate.ts`).
  spendFaith(state, player, cost, true);

  if (cityRiteCoversRealm(state, player.id, city)) {
    const { expiresTurn, chapelCulture, wonders } = sayRiteOverRealm(state, player, rite);
    return { rite, name: def.name, city, cost, expiresTurn, turns: expiresTurn - state.turn, chapelCulture, wonders };
  }
  // The new season costs the full price. Never settle or refund the old one.
  if (replace !== undefined) clearCityRite(state, city, replace);
  const expiresTurn = stampRite(state, player.id, rite, city) ?? state.turn;
  // **A rite started is a season** (Devotion batch DV4, the triage's reading
  // 9). The tally that The Founding Vows and The Rogations count, and the
  // `rite` moment that The Psalter rides, are for a rite with no `atOnce`. The
  // Votive Offering and the Restoring of the Host act at once and raise
  // neither, so a town cannot grow either card by saying them every turn.
  const season = def.atOnce === undefined;
  if (season) countRiteStarted(state, player);
  payRiteAtOnce(state, player, city, def, cost);
  const wonders = season ? payRiteRiders(state, player, city) : [];
  const chapelCulture = payRiteBuildings(state, player, city);
  refreshCityDerived(state, city);

  return {
    rite,
    name: def.name,
    city,
    cost,
    expiresTurn,
    turns: expiresTurn - state.turn,
    chapelCulture,
    wonders,
  };
}

/** The production a sum of faith buys at the faith rate (`faithPerHammer`), floored. */
function faithAsHammers(cost: number): number {
  const rate = RULES.production.faithPerHammer;
  return rate > 0 ? Math.floor(cost / rate) : 0;
}

/**
 * The production the offering (`RiteDef.atOnce.hammersFromFaith`) would put
 * into a town's build if this empire said it now: the rite's price at the faith
 * rate. Zero for every other rite.
 *
 * One figure for the preview (`explainRitePreview`) and for `payRiteAtOnce`,
 * which reaches the same `faithAsHammers` with the price it has just charged.
 * The price does not depend on the bank, so the two cannot disagree.
 */
export function riteOfferingHammers(state: GameState, playerId: number, rite: RiteId, city?: City): number {
  if (riteDef(rite).atOnce?.hammersFromFaith !== true) return 0;
  return faithAsHammers(riteCostFor(state, playerId, city));
}

/**
 * **What a rite does the moment it is said** (`RiteDef.atOnce`): the Devotion
 * deck's two card-taught rites. Validated by `riteError`.
 *
 *   · the offering puts the faith it cost into the town's basket at
 *     `faithPerHammer`, then settles the basket through
 *     `settleProductionWindfall`, the one completion routine (the register's
 *     production-windfall entry);
 *   · the restoring heals every unit of this empire standing on a hex whose
 *     owning town follows a religion this empire is paid by — the same reading
 *     the `followingTerritory` strength line takes. `state.units` order.
 */
function payRiteAtOnce(
  state: GameState,
  player: Player,
  city: City,
  def: RiteDef,
  cost: number,
): void {
  const now = def.atOnce;
  if (now === undefined) return;
  if (now.hammersFromFaith === true) {
    const hammers = faithAsHammers(cost);
    if (hammers > 0) {
      city.hammerBasket += hammers;
      settleProductionWindfall(state, city);
    }
  }
  if (now.healFollowing === true) {
    const held = heldReligions(state, player.id).map((religion) => religion.id);
    for (const unit of state.units) {
      if (unit.ownerId !== player.id) continue;
      const owner = tileOwnerCityId(state, unit.col, unit.row);
      if (owner === null) continue;
      const town = state.cities.find((entry) => entry.id === owner);
      const kept = town ? cityReligion(town) : null;
      if (kept === null || !held.includes(kept)) continue;
      unit.hp = unitMaxHp(unit, unitHealthBonus(state, player.id));
    }
  }
}

/**
 * What the buildings of the town this rite was performed in pay their empire —
 * the Chapel's five culture.
 *
 * Paid through `settleCultureWindfall`, the one settlement culture reaches the
 * draft basket by, so a chapel's culture fills a pool and may open a draft
 * exactly as a rite's border culture once did. Read through `buildingEffects.ts`,
 * so this module has never heard of a chapel; `refreshCityDerived` is not owed
 * anything because culture is the realm's basket and no town's yield moved.
 *
 * Returns what was paid, for the report.
 */
function payRiteBuildings(state: GameState, player: Player, city: City): number {
  if (city.ownerId !== player.id) return 0;
  // What the town holds (`townShelf`, Expansionist batch E12).
  const paid = buildingRitePay(townShelf(state, city));
  if (paid <= 0) return 0;
  player.culturePool += wagerIncome(state, player.id, 'scienceCulture', paid);
  // The banks are a line of the meters too (batch M3, `slate.ts`).
  bumpEconomy(state);
  settleCultureWindfall(state, player);
  return paid;
}

/** The mark an instant rite leaves on its town. See `stampRite`. */
const RITE_MARK: CardEffect = { kind: 'pays', where: 'city' };

export interface RiteDurationLine { source: string; percent: number }

/** A rite uses the owner's active bonuses and the buildings in the town that starts it. */
function riteDurationLines(state: GameState, playerId: number, city?: City): RiteDurationLine[] {
  const lines: RiteDurationLine[] = [];
  cardAmplifier(state, playerId, 'riteDuration', undefined, undefined, lines);
  if (city) {
    for (const id of townShelf(state, city).buildings) {
      const row = buildingDef(id);
      if (row.riteDurationPercent) lines.push({ source: row.name, percent: row.riteDurationPercent });
    }
  }
  return lines;
}

/** The game records the duration when a rite starts. The city panel can also collect the sources for its preview. */
export function riteTurnsFor(
  state: GameState, playerId: number, rite: RiteId, city?: City, sources?: RiteDurationLine[],
): number | null {
  const base = riteDef(rite).duration;
  if (base === undefined) return null;
  const lines = riteDurationLines(state, playerId, city);
  sources?.push(...lines);
  const percent = lines.reduce((sum, line) => sum + line.percent, 0);
  return Math.max(1, Math.floor(Math.max(1, base) * (100 + percent) / 100));
}

/**
 * The entries a rite started now by this empire would hang on a town: one
 * `TimedEffect` per lasting effect, every one expiring on the turn
 * `riteTurnsFor` gives. `null` when the rite hangs nothing, which is a
 * withdrawn row.
 *
 * One `TimedEffect` per effect rather than one carrying a list, because every
 * reader walks a flat list of `{ card, effect }` and a nested one would be a
 * second shape for the evaluator to unwrap.
 *
 * A reading, so the stamp and the preview share it: `stampRite` hangs exactly
 * these entries, and `explainRitePreview` (`cardImpact.ts`) reads a copy of the
 * town wearing them. The objects are built in the order and key order the
 * stamp has always written, so a save is byte-identical.
 */
export function riteTimedEntries(
  state: GameState,
  playerId: number,
  rite: RiteId,
  city?: City,
): TimedEffect[] | null {
  const def = riteDef(rite);
  if (def.duration === undefined) return null;
  // **A rite that only acts at once** (`RiteDef.atOnce`) still marks its town
  // for its duration, which is the lock between two performances. The mark is
  // a `pays` line that pays nothing, so every reader of the town's timed list
  // reads it and adds nothing; `cityRite` sees the rite's id on it.
  const effects: readonly CardEffect[] =
    def.effects.length > 0 ? def.effects : [RITE_MARK];
  if (effects.length === 0) return null;
  // The duration was checked above, so this is never `null` here.
  const turns = riteTurnsFor(state, playerId, rite, city);
  if (turns === null) return null;
  const expiresTurn = state.turn + turns;
  return effects.map((effect) => ({ card: rite, effect, startedTurn: state.turn, expiresTurn }));
}

/**
 * Hangs a rite's lasting effects on a town, and answers when they run out.
 *
 * The entries are `riteTimedEntries`', so the number of turns is
 * `riteTurnsFor`'s, read once here. The expiry is an absolute turn that nothing
 * ticks (`TimedEffect`): a rite that got longer the day a wonder was finished,
 * or shorter the day it was captured, would be a countdown, and timed effects in
 * this game are comparisons. The array is created lazily so a city that has
 * never been blessed serialises exactly as it did before this system existed
 * (`City.timed`'s convention).
 */
function stampRite(state: GameState, playerId: number, rite: RiteId, city: City, origin?: City): number | null {
  const entries = riteTimedEntries(state, playerId, rite, origin ?? city);
  if (entries === null) return null;
  const list = city.timed ?? [];
  for (const entry of entries) {
    if (origin) entry.realmRite = true;
    list.push(entry);
  }
  city.timed = list;
  const blessing = riteDef(rite).unitBlessing;
  if (blessing) {
    for (const unit of riteBlessingTargets(state, playerId, rite, city)) {
      // A realm rite can reach the same soldier from several towns.
      const timed = (unit.timed ??= []);
      const existing = timed.find(entry => entry.card === rite && timedEffectIsLive(state, entry));
      const source = { cityId: city.id, started: state.turn };
      if (existing) {
        existing.expiresTurn = Math.max(existing.expiresTurn, entries[0]!.expiresTurn);
        (existing.riteSources ??= []).push(source);
      } else timed.push({ card: rite, expiresTurn: entries[0]!.expiresTurn, riteSources: [source], effect: {
        kind: 'combatLine', amount: blessing.strength, side: 'both', when: { test: 'always' },
      } });
    }
  }
  // A rite reaches `cityLocalEffects`, which `cardBuildingHappiness` folds into
  // the empire's contentment — announced at the stamp (batch M3, `slate.ts`).
  bumpEconomy(state);
  return entries[0]!.expiresTurn;
}

/**
 * Is this timed entry part of a rite the town is keeping right now? Expired
 * entries are not (they are inert, and `pruneTimedEffects` sweeps them), and
 * neither are withdrawn rows, for `cityRite`'s reason. The one test
 * `clearCityRite` and `cityTimedWithRite` both apply.
 */
function isKeptRiteEntry(state: GameState, entry: TimedEffect): boolean {
  return timedEffectIsLive(state, entry) && isRiteId(entry.card) && riteDef(entry.card).retired !== true;
}

/**
 * Is this timed entry part of one of these rites, kept by the town right now?
 * `isKeptRiteEntry` narrowed to the rites `ritesDisplacedBy` names.
 */
function isDisplacedRiteEntry(state: GameState, entry: TimedEffect, rites: readonly RiteId[]): boolean {
  return isKeptRiteEntry(state, entry) && (rites as readonly string[]).includes(entry.card);
}

/**
 * A town's timed list as it would stand after this rite were said there: the
 * rites a prophet's word would take off taken off (`ritesDisplacedBy`, the
 * triage's reading 31), then this rite's entries hung (`riteTimedEntries`).
 * For a town with a free place that is exactly what `performRiteAt` leaves,
 * and for a town keeping nothing it is the same with nothing taken off.
 *
 * Built new; the town is not touched. `null` when the rite hangs nothing. The
 * rite preview (`explainRitePreview`, `cardImpact.ts`) reads a copy of the town
 * wearing this list.
 */
export function cityTimedWithRite(
  state: GameState,
  playerId: number,
  city: City,
  rite: RiteId,
): TimedEffect[] | null {
  const entries = riteTimedEntries(state, playerId, rite, city);
  if (entries === null) return null;
  const displaced = ritesDisplacedBy(state, city, rite);
  const kept = (city.timed ?? []).filter((entry) => !isDisplacedRiteEntry(state, entry, displaced));
  return [...kept, ...entries];
}

/**
 * Ends the named blessings early for a manual swap or realm rite. These are
 * `ritesDisplacedBy`'s: every rite the town keeps when it has one place, and
 * under The Double Feast the same rite or the older one, only when every
 * place is taken (Devotion batch DV8, the triage's reading 31).
 *
 * A **splice of the live entries that name one of these rites**, not a broom:
 * an expired entry is already inert and `pruneTimedEffects` owns the dead
 * paper. Withdrawn rows are left where they are for `cityRite`'s reason —
 * they are not a rite the town is keeping, so they are not a rite anything may
 * take away. The entries left keep their order, which is what keeps the
 * oldest rite first (`cityRites`).
 */
function clearCityRite(state: GameState, city: City, rites: readonly RiteId[]): void {
  const timed = city.timed;
  if (!timed || rites.length === 0) return;
  const kept = timed.filter((entry) => !isDisplacedRiteEntry(state, entry, rites));
  if (kept.length === timed.length) return;
  if (rites.some(id => riteDef(id).unitBlessing)) {
    for (const unit of state.units) {
      if (!unit.timed) continue;
      for (const entry of unit.timed) {
        if (!entry.riteSources || !rites.includes(entry.card as RiteId)) continue;
        entry.riteSources = entry.riteSources.filter(source => source.cityId !== city.id);
      }
    }
  }
  if (kept.length === 0) delete city.timed;
  else city.timed = kept;
  // `stampRite`'s announcement, said the other way round (batch M3, `slate.ts`).
  bumpEconomy(state);
}

/**
 * The riders a **season started** in one town pays out: the `rite` occasion.
 *
 * Asked by `performRiteAt` for a rite with no `atOnce`, and by
 * `sayRiteOverRealm` once in each town a rite said over the realm reaches
 * (Devotion batch DV4, the triage's reading 9). The Psalter rides it.
 *
 * The moment carries the town (`townId`) and its citizens (`population`), so a
 * rider can ask whether the town is one its scope admits (`inTown`) and scale
 * a grant by the town's size (`fromOccasion: 'population'`). The citizens are
 * read when the season starts, after the rite is stamped and before anything
 * the riders pay.
 *
 * **Grants only, deliberately.** A `percent` rider scales an occasion's own
 * figure, and a rite has no figure at all: it is a season, not a purse. The
 * percentage arm is left unread on this occasion and said so here. The heal
 * arm is unread too, because a rite is not said over a piece.
 */
function payRiteRiders(state: GameState, player: Player, city: City, starts = true): WonderCompletion[] {
  const wonders: WonderCompletion[] = [];
  const payout = windfallPayout(state, player.id, 'rite', 0, 0, {
    townId: city.id,
    population: city.population,
  });
  if (!payout.grants.length && !payout.pressure.length) return wonders;
  const at = { col: city.col, row: city.row };
  const press = (amount: number, range: number, origin: { col: number; row: number }) => {
    for (const faith of heldReligions(state, player.id)) pressLump(state, faith, origin, range, amount);
  };
  for (const touched of payWindfallGrants(state, player, payout, at, undefined, starts ? press : undefined)) {
    // A rider's hammers may finish a wonder, and the news goes out the same way
    // every other completion does. See `RitePerformance.wonders`.
    // The hammers can finish several rows (the ruling of 2026-11-23), and
    // every wonder among them is reported.
    for (const done of settleProductionWindfall(state, touched)) {
      if (done.wonder) wonders.push(done.wonder);
    }
    refreshCityDerived(state, touched);
  }
  return wonders;
}

/**
 * What a rite would do, in one sentence, for the panel's payoff preview.
 *
 * The row's own ratified text and its length, and nothing composed here: a rite
 * is a bag of ordinary `CardEffect`s now, so the *clauses* are `describeCard`'s
 * job on every surface that prints them and this is only the one-line summary
 * beside the button. `null` when the row says nothing at all, which no live row
 * does.
 */
export function ritePreview(rite: RiteId): string | null {
  const def = riteDef(rite);
  if (def.duration === undefined) return def.text ?? null;
  const turns = `lasts ${def.duration} ${def.duration === 1 ? 'turn' : 'turns'}`;
  return def.text ? `${def.text} · ${turns}` : turns;
}

// --- the great rite ---------------------------------------------------------
//
// **The great rite** (the user's ruling of 2026-11-26, `docs/flags.md`, "Rite
// prices"): an empire that holds a holy city may start one rite it knows in
// every town it owns at once. It needs no prophet. It takes the place of the
// prophet's rite over the realm, which is no longer one of the prophet's acts.
//
// The price is a share of a rite's price for each town
// (`rite.greatRitePercentPerTown`, half), summed and floored once
// (`explainGreatRiteCost`, `foldGreatRiteCost`). The sweep is
// `sayRiteOverRealm`, the one the prophet's act used, so the rite replaces what
// each town keeps as it did before: with one place a town loses the rite it
// keeps, and under The Double Feast it takes a free place first and loses its
// older rite only when both places are taken (`ritesDisplacedBy`).

/** One town's part of the great rite's price. */
export interface GreatRiteCostLine {
  cityId: number;
  /** The town's name, as the line prints it. */
  source: string;
  /** Faith, not rounded: the sum is floored once (`foldGreatRiteCost`). */
  faith: number;
}

/**
 * **What the great rite costs this empire now**, as the list its price is the
 * fold of (rule 5): one line for each town it owns, in `state.cities` order.
 * Each line is `greatRitePercentPerTown` percent of a rite's price in that town
 * before the price is floored, so a card that changes the price in one town
 * (the Great Ziggurat) changes that town's line alone. Empty for an empire with
 * no town.
 */
export function explainGreatRiteCost(state: GameState, playerId: number): GreatRiteCostLine[] {
  const share = RELIGION.rite.greatRitePercentPerTown;
  const lines: GreatRiteCostLine[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    lines.push({
      cityId: city.id,
      source: city.name,
      faith: (riteCostExact(state, playerId, city) * share) / 100,
    });
  }
  return lines;
}

/** The great rite's price: the sum of its lines, floored once. The only sum of them. */
export function foldGreatRiteCost(lines: readonly GreatRiteCostLine[]): number {
  let total = 0;
  for (const line of lines) total += line.faith;
  return Math.floor(total);
}

/**
 * Why the great rite is closed to this empire whatever the rite, or `null`
 * when some rite could be started. The clauses that do not name a rite: the
 * seat exists, it holds a holy city, and it owns a town to start it in.
 *
 * A holy city is a town that holds the first holy site of a religion, the
 * reading `heldReligions` takes. So a captured holy city opens the great rite
 * for its new owner, as every founder's pay follows the stones.
 */
export function greatRiteUnavailable(state: GameState, playerId: number): string | null {
  const player = playerById(state, playerId);
  if (player === undefined) return `No player with id ${String(playerId)}`;
  if (heldReligions(state, playerId).length === 0) return `${player.name} holds no holy city`;
  if (capitalCityOf(state, playerId) === undefined) return `${player.name} has no city to bless`;
  return null;
}

/**
 * Why this empire cannot start the great rite with this rite now, or `null`.
 * The reducer asks it before anything moves, so a refused command leaves the
 * state as it was.
 */
export function greatRiteError(state: GameState, playerId: number, rite: unknown): string | null {
  return greatRiteGate(state, playerId, rite).refusal;
}

/**
 * How much more faith the great rite needs when the bank is the only thing
 * stopping it, or `null` when it is not. `riteShortfall`'s twin, so a screen can
 * grey its button with "short 7" and a bot can save toward it.
 */
export function greatRiteShortfall(state: GameState, playerId: number, rite: unknown): number | null {
  return greatRiteGate(state, playerId, rite).shortfall;
}

/**
 * Both of the great rite's answers from one pass through its clauses, in this
 * order:
 *
 *   1. `greatRiteUnavailable`: the seat, the holy city, a town;
 *   2. `realmRiteError`: the rite is real, not withdrawn, known, not one that
 *      acts at once, and the capital is not still keeping a rite said over the
 *      realm that this one would take off;
 *   3. the bank covers `foldGreatRiteCost`.
 */
export function greatRiteGate(state: GameState, playerId: number, rite: unknown): RiteGateAnswer {
  const closed = greatRiteUnavailable(state, playerId);
  if (closed !== null) return { refusal: closed, shortfall: null };
  const clause = realmRiteError(state, playerId, rite);
  if (clause !== null) return { refusal: clause, shortfall: null };
  const player = playerById(state, playerId)!;
  const cost = foldGreatRiteCost(explainGreatRiteCost(state, playerId));
  if (player.faithPool < cost) {
    return {
      refusal: `The great rite asks ${cost} faith and ${player.name} has ${Math.floor(player.faithPool)}`,
      shortfall: cost - player.faithPool,
    };
  }
  return { refusal: null, shortfall: null };
}

/**
 * **May this rite be said over the whole realm at all?** The clauses that do not
 * depend on who pays: the great rite's gate (`greatRiteGate`) asks them after
 * the holy city and before the bank, and the levy's gate (`levyError`, Human
 * Sacrifice, batch DT19) asks them on their own. So both refuse the same rites
 * in the same words.
 */
export function realmRiteError(state: GameState, playerId: number, rite: unknown): string | null {
  const player = playerById(state, playerId);
  if (player === undefined) return `No player with id ${String(playerId)}`;
  if (!isRiteId(rite)) return `There is no rite called "${String(rite)}"`;
  const def = riteDef(rite);
  if (def.retired === true) return `${def.name} is no longer performed`;
  if (!hasAbility(state, playerId, riteAbility(rite))) {
    return `${def.name} is not known to ${player.name}`;
  }
  // A rite that acts at once is said by one town for its own reason, never over
  // the whole realm for one price.
  if (def.atOnce !== undefined) return `${def.name} is said by one city, not over the realm`;
  const capital = capitalCityOf(state, playerId);
  if (!capital) return `${player.name} has no city to bless`;
  const protectedRite = ritesDisplacedBy(state, capital, rite).find(id =>
    capital.timed?.some(entry => entry.card === id && entry.realmRite && timedEffectIsLive(state, entry)));
  if (protectedRite) return `${capital.name} is still keeping ${riteDef(protectedRite).name} across the realm`;
  return null;
}

/** What the great rite did, for the announcement. */
interface GreatRitePerformance {
  rite: RiteId;
  name: string;
  /** Every town it landed on, in `state.cities` order. */
  cities: City[];
  /** The faith taken out of the bank: `foldGreatRiteCost` at the moment it was said. */
  cost: number;
  expiresTurn: number;
  turns: number;
  /**
   * What the empire's chapels paid for the saying of it, summed. Every town the
   * rite landed on pays its `ritePays` as a town's own rite does
   * (`payRiteBuildings`; the user, 2026-09-15, `docs/flags.md` (lllll)).
   */
  chapelCulture: number;
  /**
   * Wonders a rider's hammers finished, in the order they completed, over
   * every town the rite reached (Devotion batch DV4 pays the `rite` occasion in
   * each town).
   */
  wonders: WonderCompletion[];
}

/**
 * Starts one rite in every town of the realm. Validates nothing:
 * `greatRiteError` is the rule and the command asks it first.
 *
 * **The price is paid once, before anything is stamped**, for `performRiteAt`'s
 * reason: nothing downstream may read a bank that has not paid yet. The faith
 * is counted as spent once. The sweep is `sayRiteOverRealm`, which a levy also
 * calls (Human Sacrifice, batch DT19).
 */
export function greatRiteAt(state: GameState, player: Player, rite: RiteId): GreatRitePerformance {
  const def = riteDef(rite);
  const cost = foldGreatRiteCost(explainGreatRiteCost(state, player.id));
  // Through the one subtraction, so the rite counts as faith spent once,
  // however many towns it reaches. It announces the bank for the meters too.
  spendFaith(state, player, cost, true);
  const { cities, expiresTurn, chapelCulture, wonders } = sayRiteOverRealm(state, player, rite);
  return {
    rite,
    name: def.name,
    cities,
    cost,
    expiresTurn,
    turns: expiresTurn - state.turn,
    chapelCulture,
    wonders,
  };
}

/** One rite a town keeps, and the turn it ends. See `keptRitesByTown`. */
export interface KeptRiteEntry {
  rite: RiteId;
  /**
   * The turn the rite ends: it is in force while `state.turn` is below this
   * figure (`TimedEffect.expiresTurn`, an absolute turn that nothing ticks).
   */
  endsTurn: number;
  /** True for a rite said over the realm (the great rite, a levy, The Rites Commonwealth). */
  realm: boolean;
}

/** One town and the rites it keeps. See `keptRitesByTown`. */
export interface TownKeptRites {
  cityId: number;
  /** Oldest first, as `cityRites` lists them. Empty for a town keeping none. */
  rites: KeptRiteEntry[];
}

/**
 * **Which rites each town of this empire keeps, and the turn each ends**: one
 * row for each town it owns, in `state.cities` order, each rite read off the
 * town's own timed list. A reading for the Rites tab; nothing is stored.
 */
export function keptRitesByTown(state: GameState, playerId: number): TownKeptRites[] {
  const rows: TownKeptRites[] = [];
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    const rites: KeptRiteEntry[] = [];
    for (const rite of cityRites(state, city)) {
      const entry = city.timed?.find((one) => one.card === rite && timedEffectIsLive(state, one));
      if (entry === undefined) continue;
      rites.push({ rite, endsTurn: entry.expiresTurn, realm: entry.realmRite === true });
    }
    rows.push({ cityId: city.id, rites });
  }
  return rows;
}

/** What a rite said over the realm did, whoever said it. See `sayRiteOverRealm`. */
interface RealmRiteSweep {
  /** Every town it landed on, in `state.cities` order. */
  cities: City[];
  expiresTurn: number;
  chapelCulture: number;
  wonders: WonderCompletion[];
}

/**
 * **The sweep of a rite said over the realm.** It takes no price and validates
 * nothing. Its callers are `greatRiteAt`, which pays faith (the great rite),
 * `performRiteAt` in a capital under The Rites Commonwealth, which pays one
 * rite's price, and `levyAt`, which pays a citizen (Human Sacrifice, batch
 * DT19).
 *
 * It walks `state.cities` in array order, never a distance sort, because an
 * outcome may only depend on an order the state carries (hard rule 2). Each town
 * loses whatever it was keeping and takes this instead, and each is re-seated
 * through the one helper every mid-turn yield mutation goes through. Under The
 * Double Feast a town loses only the rite `ritesDisplacedBy` names: the same
 * rite, or its older rite when both of its places are taken, and nothing when a
 * place is free (Devotion batch DV8, the triage's reading 31).
 *
 * **Each town it reaches starts a season** (Devotion batch DV4, the triage's
 * reading 9). So, in each town and in the same order, the `riteStarted` tally
 * is raised and the `rite` occasion is paid with that town's facts, as
 * `performRiteAt` does for one town. One rite over the realm grows The
 * Rogations by one a town, counts toward The Founding Vows once a town, and
 * pays The Psalter in each devout town. The price of the next rite does not
 * move (the ruling of 2026-11-26).
 *
 * Every town's chapel pays for the saying of it too (`payRiteBuildings`), as a
 * town's own rite does (the user, 2026-09-15, `docs/flags.md` (lllll)).
 */
export function sayRiteOverRealm(state: GameState, player: Player, rite: RiteId): RealmRiteSweep {
  const cities: City[] = [];
  const origin = capitalCityOf(state, player.id);
  const wonders: WonderCompletion[] = [];
  let expiresTurn = state.turn;
  let chapelCulture = 0;
  for (const city of state.cities) {
    if (city.ownerId !== player.id) continue;
    // **A free place first** (Devotion batch DV8, the triage's reading 31):
    // every rite the town keeps when it has one place, and under The Double
    // Feast the same rite, or the older rite when both places are taken.
    clearCityRite(state, city, ritesDisplacedBy(state, city, rite));
    const until = stampRite(state, player.id, rite, city, origin ?? city);
    if (until !== null) expiresTurn = until;
    refreshCityDerived(state, city);
    // **A season in each town** (Devotion batch DV4): counted and paid once
    // here, with this town's facts. `realmRiteError` refuses a rite that acts
    // at once, so every rite said over the realm is a season.
    countRiteStarted(state, player);
    for (const done of payRiteRiders(state, player, city)) wonders.push(done);
    // **An empire rite is the rite performed in every town**, so every chapel
    // pays for the saying of it — the same seam and the same settlement a city
    // rite's chapel goes through, once per town. Before 2026-09-15 this loop
    // stamped and never paid, and the user noticed the chapels standing silent.
    chapelCulture += payRiteBuildings(state, player, city);
    cities.push(city);
  }
  return { cities, expiresTurn, chapelCulture, wonders };
}

/** Credit a kept rite at turns ten, twenty and onward while it remains active. */
export function settleKeptRites(state: GameState): void {
  for (const city of state.cities) {
    if (!city.timed?.length) continue;
    const credited = new Set<string>();
    for (const entry of city.timed) {
      if (entry.startedTurn === undefined || !isKeptRiteEntry(state, entry) || credited.has(entry.card)) continue;
      const age = state.turn - entry.startedTurn;
      if (age <= 0 || age % RELIGION.rite.keptInterval !== 0) continue;
      credited.add(entry.card);
      recordScalingOccasion(state, city.ownerId, 'riteStarted');
      payRiteRiders(state, state.players[city.ownerId]!, city, false);
    }
  }
}

// --- timed effects ----------------------------------------------------------

/**
 * Sweeps every rite that has run out.
 *
 * **A broom, not a clock.** Every reader compares `state.turn` against
 * `expiresTurn` (`timedEffectIsLive`), so an expired effect is already inert and
 * deleting it changes no outcome whatsoever — which is exactly the property that
 * makes this phase safe to place anywhere, skip, or run twice. It exists so a
 * long game's save does not accumulate dead paper, and so a panel listing a
 * town's blessings does not have to filter a list that only ever grows.
 *
 * It is **first** in the pipeline, so the turn's arithmetic is done over a list
 * with nothing dead in it, and the key is *deleted* when the list empties, so a
 * town whose blessings have all run out serialises identically to one that was
 * never blessed (`City.timed`'s convention).
 */
export function pruneTimedEffects(state: GameState): void {
  for (const city of state.cities) sweep(state, city);
  for (const unit of state.units) sweep(state, unit);
  // **The third holder** (2026-08-28): what the empire itself is carrying that
  // runs out — Crassus' bill. The same broom, because it is the same shape: an
  // expired effect is already inert, so deleting it changes no outcome.
  for (const player of state.players) sweep(state, player);
}

function sweep(state: GameState, holder: { timed?: TimedEffect[] }): void {
  const timed = holder.timed;
  if (!timed) return;
  const live = timed.filter((entry) => timedEffectIsLive(state, entry));
  if (live.length === timed.length) return;
  if (live.length === 0) delete holder.timed;
  else holder.timed = live;
  // **The broom is still a write** (batch M3, `slate.ts`). Sweeping a dead
  // entry changes no outcome — every reader compares an absolute turn — but it
  // changes what a *list* prints, and `explainHappiness`' lines are the list.
  // The clock the entry expired on has already been announced by `applyEndTurn`;
  // this is the shape of the list catching up with it.
  bumpEconomy(state);
}

// --- what religion owes the player ------------------------------------------

/**
 * Why this empire cannot end its turn yet, or `null`.
 *
 * `statecraftBlocker`'s twin, and the same debt in a different currency: a
 * belief offer sits on the empire until it is spent, no other seat can take it,
 * and the reducer refuses a `chooseBelief` from a seat that has ended its turn —
 * so a player who pressed past it would have to wait a whole resolution to
 * answer a card already on screen.
 */
export function religionBlocker(player: Player): string | null {
  return player.pantheon.pending !== undefined ? 'a belief is waiting to be chosen' : null;
}

/** Is anything religious waiting to be answered? The dock button's badge. */
export function hasReligionOffer(player: Player): boolean {
  return player.pantheon.pending !== undefined;
}

// --- the religion -----------------------------------------------------------

/** Is this piece a prophet — a unit whose charges found and spread a faith? */
export function isProphet(unit: Unit): boolean {
  return unitDef(unit.type).prophesies === true;
}

/**
 * How many religions this world will hold at all.
 *
 * The user's ruling of 2026-08-27: two thirds of the seats in the lobby, rounded
 * **up**. It is written as two integers (`rules.religion.maxReligions`) rather
 * than as `0.667`, so the ceiling is exact arithmetic on whole numbers and a
 * five-seat game is four everywhere, forever, on every machine — the same reason
 * every percentage in this game is whole points.
 *
 * Counted over `realPlayers`, which is the register for "who counts": the wild
 * is a seat and never a nation, and a solo game whose share was computed over
 * three players including the barbarians would hand out one religion too many.
 */
export function maxReligions(state: GameState): number {
  return religionLimitForSeats(realPlayers(state).length);
}

/**
 * Why this empire cannot found a religion, or `null` when it can.
 *
 * Three refusals and each is a ruling:
 *
 *   · **no gods** — identity is the pantheon (`docs/religion-v2.md`), so a realm
 *     that has consecrated nothing has nothing to found a faith *out of*;
 *   · **already founded** — one religion per empire, ever. Unreachable from the
 *     verb, which only asks this when the register holds no row for the seat,
 *     and written down anyway so that "ever" is a sentence somewhere rather than
 *     an accident of one caller's ordering;
 *   · **the world is full** — `maxReligions`, and the sentence a player reads is
 *     about the world rather than about them.
 */
export function foundReligionError(state: GameState, playerId: number): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  if (player.pantheon.beliefs.length === 0) {
    return 'You have no gods to found a religion on';
  }
  if (foundedReligion(state, playerId) !== undefined) {
    return `${player.name} has already founded a religion`;
  }
  if (state.religions.length >= maxReligions(state)) {
    return 'The world has all the religions it will hold';
  }
  return null;
}

/** Use one draw at every founding, including when all matching names are taken. */
function generateReligionName(state: GameState, pantheon: readonly BeliefId[]): string {
  const taken = state.religions.map(religion => religion.name.trim().toLowerCase());
  const free = RELIGION.names.roster.filter(row => !taken.includes(row.name.toLowerCase()));
  const axes = pantheon.map(id => beliefDef(id).axis);
  const matching = free.filter(row => axes.includes(row.axis));
  const pool = matching.length ? matching : free;
  // The roster validator guarantees a free name for every legal founding.
  return pool[Math.floor(nextFloat(state.rng) * pool.length)]!.name;
}

/**
 * Founds a religion. Validates nothing — `foundReligionError` is the rule.
 *
 * **The one writer of `GameState.religions`**, from the one verb, which is the
 * discipline `claimWonder` keeps for a wonder and `captureUnit` for a change of
 * hands. The id is the row's index, so founding order *is* id order and every
 * tie in the spread is broken by an order the state carries.
 *
 * The pantheon is **copied** rather than aliased: a religion is what its founder
 * believed at the moment it was founded, and an empire that consecrates a fourth
 * god afterwards has not renamed its faith.
 */
export function foundReligion(state: GameState, player: Player): Religion {
  const pantheon = [...player.pantheon.beliefs];
  const religion: Religion = {
    id: state.religions.length,
    founderId: player.id,
    name: generateReligionName(state, pantheon),
    pantheon,
    follower: [],
    enhancer: [],
    foundedTurn: state.turn,
  };
  state.religions.push(religion);
  // **A faith founded is a source opened** (batch M3, `slate.ts`): the enhancer
  // shelf `liveEffects` reads through the holy city is this row's, and a town's
  // majority is derived against `state.religions`.
  bumpEconomy(state);
  // **The First Faith** — a bead occasion the Triumph table has no word for, so
  // it is hooked here rather than at `awardOccasion` (design ledger Entry VI).
  // In the *mechanism* beside the register write, for `awardFoundingTriumphs`'
  // reason: an AI that founds a faith earns what a player would.
  return religion;
}

/**
 * Why this prophet cannot rename its empire's religion, or `null`.
 *
 * **Pure prose, and the only command in the game that is.** The name is
 * generated so that a religion has one at all; renaming is a courtesy, it
 * changes no rule, and it is refused for exactly two reasons — you have no
 * religion, or what you typed is not a name.
 */
export function renameReligionError(
  state: GameState,
  playerId: number,
  name: unknown,
): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  if (foundedReligion(state, playerId) === undefined) {
    return `${player.name} has founded no religion`;
  }
  if (typeof name !== 'string' || name.trim().length === 0) {
    return 'A religion needs a name';
  }
  if (name.trim().length > RELIGION_NAME_LIMIT) {
    return `A religion's name is at most ${RELIGION_NAME_LIMIT} letters`;
  }
  return null;
}

/** How long a religion's name may be. Long enough for a phrase, short enough for a banner. */
export const RELIGION_NAME_LIMIT = 40;

/** Renames a religion. Validates nothing — `renameReligionError` is the rule. */
export function renameReligionAt(state: GameState, playerId: number, name: string): void {
  const religion = foundedReligion(state, playerId);
  if (!religion) return;
  religion.name = name.trim();
  // A faith's name is printed on every line its beliefs pay — `liveEffects`
  // labels an enhancer "Religion · <name>" and `explainHappiness` folds that
  // list — so the ledger a reader is holding is out of date on this line. No
  // number moves; the words do, and the words are the reading (batch M3,
  // `slate.ts`, and hard rule 5).
  bumpEconomy(state);
}

// --- the prophet's pools ----------------------------------------------------

/** The beliefs of one pool this religion does not already hold, in file order. */
export function religionBeliefPool(religion: Religion, pool: ReligionBeliefPool, small = false): BeliefId[] {
  const held = new Set<BeliefId>([...religion.follower, ...religion.enhancer]);
  return poolBeliefs(pool, small).filter((id) => !held.has(id));
}

/** How many beliefs of this pool a religion may hold at once. Data (`pools`). */
export function poolSlots(pool: ReligionBeliefPool): number {
  const pools = RELIGION.pools;
  return Math.max(0, Math.floor(pool === 'follower' ? pools.followerSlots : pools.enhancerSlots));
}

/**
 * How many beliefs of one pool **this religion** may hold: the data's figure, and the
 * room in the law of the seat that founded it (batch DT15, The Seven Councils).
 *
 * The founder, and not the holder of the holy city, because only a founder can teach
 * (`gainBeliefError`). Read off the holder, a card held by a seat that captured the
 * holy city would give its room to the old founder's prophets (batch DT19c). So a
 * founder that loses its holy city keeps the room while it holds the card, and a seat
 * that only captured a holy city gains none.
 */
export function poolSlotsFor(
  state: GameState,
  religion: Religion,
  pool: ReligionBeliefPool,
): number {
  return Math.max(0, poolSlots(pool) + cardPantheonSlots(state, religion.founderId, pool));
}

/** How many this religion currently holds. */
export function poolHeld(religion: Religion, pool: ReligionBeliefPool): number {
  return (pool === 'follower' ? religion.follower : religion.enhancer).length;
}

/**
 * The next rung of a religion's belief **ladder**, or `null` when it is full —
 * the one rule the ruled caps of Entry LVIII are stated as.
 *
 * The ruling is "three follower beliefs, two enhancer beliefs, in total". The
 * shape it is built in is a *ladder* rather than two independent allowances:
 * every prophet spent on a belief fills the follower house first, and only when
 * that house is full does the same act start drawing enhancers. So there is one
 * verb (`gainBelief`), one question ("is a rung open"), and the whole of the
 * pacing lives in two numbers in `data/religion.json`.
 *
 * **This is an interpretation, and it is written here so it can be re-ruled in
 * one place.** The user ruled the caps and ruled that a founding drafts twice
 * and that a later prophet drafts a follower belief; what happens *after* the
 * third follower was left unstated. This is the reading: the same act keeps
 * going, one house along. The alternatives are a second verb for enhancers
 * (which is the verb this rework deleted) and an enhancer draft available from
 * the start (which would strand the Theology gate). Changing the reading means
 * changing this function and the two sentences `gainBeliefError` prints.
 *
 * Deliberately a **function of the religion and its limits alone**: the technology
 * gate belongs to the *draft*, not to the ladder, and keeping it out of here is what
 * lets one function answer for the offer, the refusal sentence and the screen alike.
 * The state is here for `poolSlotsFor` (batch DT15). There is still one ladder: a
 * seat that gains room in the follower house goes back to it before the next enhancer.
 */
export function nextBeliefPool(state: GameState, religion: Religion): ReligionBeliefPool | null {
  if (poolHeld(religion, 'follower') < poolSlotsFor(state, religion, 'follower')) return 'follower';
  if (poolHeld(religion, 'enhancer') < poolSlotsFor(state, religion, 'enhancer')) return 'enhancer';
  return null;
}

/**
 * The next rung a draft could actually be **dealt from**, or `null`.
 *
 * `nextBeliefPool` plus the two things that are about the world rather than
 * about the religion: the enhancer house waits on Theology (`ENHANCER_TECH`,
 * unchanged by this rework), and a bag with nothing left in it deals no hand.
 *
 * Asked by everything that opens one of these drafts — the founding, its second
 * offer, and `gainBeliefAt` — so an offer that opens is an offer with cards on
 * it. `gainBeliefError` asks the same three questions separately, because a
 * refusal owes the player *which* of them it was.
 */
function drawableBeliefPool(
  state: GameState,
  playerId: number,
  religion: Religion,
): ReligionBeliefPool | null {
  const pool = nextBeliefPool(state, religion);
  if (pool === null) return null;
  if (pool === 'enhancer' && !hasTech(state, playerId, ENHANCER_TECH)) return null;
  if (religionBeliefPool(religion, pool, state.smallDecks === true).length === 0) return null;
  return pool;
}

/**
 * Deals one offer from a religion's pool.
 *
 * `drawBeliefOffer`'s twin, one bag over and with the bag written on the offer
 * so that one `chooseBelief` can answer for all three drafts. **How many** is
 * `offerSize`'s, at the moment the offer opens (Entry XXXI), so the wonder that
 * widens every draft widens this one with nothing written here.
 */
function drawPoolBeliefOffer(
  state: GameState,
  player: Player,
  religion: Religion,
  pool: ReligionBeliefPool,
  reroll = false,
): BeliefOffer {
  return {
    options: drawWithoutReplacement(
      state,
      religionBeliefPool(religion, pool, state.smallDecks === true),
      offerSize(state, player.id, 'belief', reroll),
    ),
    pool,
  };
}

// --- the prophet's four verbs ----------------------------------------------

/** Is this piece an apostle — a unit whose charges are the small preacher's? */
export function isApostle(unit: Unit): boolean {
  return unitDef(unit.type).proclaims === true;
}

/**
 * The questions every one of a prophet's verbs asks first — is this my piece, is
 * it a prophet, has it a charge, has it a day left, and is it already holding a
 * decision it owes the game.
 *
 * One function, so four refusals cannot drift, and in the order a player would
 * think of them. The **pending offer** clause is `consecrateError`'s and for its
 * reason: a second hand dealt on top of the first would silently destroy it.
 */
function prophetProblem(
  state: GameState,
  playerId: number,
  unitId: number,
  verb: ChargeVerbName,
): string | null {
  return agentProblem(state, playerId, unitId, isProphet, 'prophet', verb);
}

/**
 * `prophetProblem`'s twin for the small preacher, and the same five questions.
 *
 * A second entry point rather than a widened first one, because the *sentence*
 * is the whole point of the function: a player who pressed a row on an apostle
 * and was told "a Worker is no prophet" would be reading about a piece that is
 * not on the screen.
 */
function apostleProblem(
  state: GameState,
  playerId: number,
  unitId: number,
  verb: ChargeVerbName,
): string | null {
  return agentProblem(state, playerId, unitId, isApostle, 'apostle', verb);
}

/**
 * The five questions, asked once, with the piece's own word in the refusal.
 *
 * `is` is the roster **marker** (`prophesies`, `proclaims`), never a type name —
 * so a third preacher is a data row and this function is unchanged — and `noun`
 * is what a player calls the thing, because a refusal is a sentence.
 *
 * **The charge question knows what is being asked of the piece** (the ruling of
 * 2026-09-10): it is no longer "has it a charge" but "has it *this act's*
 * charges", so a prophet that has already spoken once is refused a founding here
 * — in the verb's own gate, with the verb's own sentence — rather than being
 * quietly emptied by the act. One clause, so the reducer, the greyed row and the
 * bot's feed are all reading the same refusal.
 */
function agentProblem(
  state: GameState,
  playerId: number,
  unitId: number,
  is: (unit: Unit) => boolean,
  noun: string,
  verb: ChargeVerbName,
): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  const unit = unitById(state, unitId);
  if (!unit) return `No unit with id ${String(unitId)}`;
  if (unit.ownerId !== playerId) return `Unit ${unit.id} does not belong to player ${playerId}`;
  if (!is(unit)) return `A ${unitDef(unit.type).name} is no ${noun}`;
  const left = unit.chargesLeft ?? 0;
  if (left < 1) return `That ${noun} has nothing left to give`;
  if (left < chargeCostOf(state, playerId, verb)) return tooFewCharges(noun, left, verb);
  if (unit.movesLeft <= 0) return `Unit ${unit.id} has no movement left`;
  if (player.pantheon.pending !== undefined) {
    return `${player.name} still has a belief waiting to be chosen`;
  }
  return null;
}

/**
 * The verbs a prophet's charges may be spent on, named as the interface names
 * them, so a row and a command cannot drift apart by a typo.
 *
 * **Two charges, and a price on each act** (the user, 2026-09-10,
 * `docs/flags.md` (bbbb)). Entry LVIII gave the prophet one charge because a
 * piece with three made the first act nearly free and the last one agonising;
 * two with a ladder is a different shape and it is the one the ruling asks for.
 * The two acts that settle what a faith *is* — founding it on stones, drawing it
 * another belief — take **both** charges, and the act that merely spends its
 * voice, a proclamation, takes **one**. So a prophet either does one lasting
 * thing and is gone, or it speaks twice. (A rite said over the realm took one
 * charge until 2026-11-26; it is the great rite now and needs no prophet.)
 *
 * Which is which is no longer a fact about *which routine an act calls*: it is a
 * figure in `rules.religion.prophetCosts`, read in one place (`chargeCostOf`),
 * spent in one place (`spendCharge`) and refused in one place (`agentProblem`).
 * A designer who wants a prophet that can found twice moves a number.
 *
 * `foundReligion` and `plantHolySite` are two keys for what is today one verb —
 * planting *is* founding (Entry LVIII) — because they are two questions, and
 * `plantingCost` chooses between them by what the act is about to do.
 */
type ProphetVerbName =
  | 'foundReligion'
  | 'plantHolySite'
  | 'gainBelief'
  | 'proclaim';
  // A fifth act, a rite said over every town at once, was the prophet's from
  // the fewer-things pass until the ruling of 2026-11-26. It is the great rite
  // now (`greatRiteGate`), which an empire holding a holy city starts without
  // a prophet.

/**
 * Every act any religious agent spends a charge on — the prophet's ladder plus
 * the three small deeds that cost one charge apiece by construction.
 *
 * One union rather than three, because `spendCharge`, the refusal and the price
 * word are one function each and every one of them takes a verb. The apostle's
 * and the inquisitor's acts carry no data row (see `ProphetChargeCosts`): a
 * piece whose whole existence is one or two deeds prices them at one charge, and
 * a table entry for each would be a knob that cannot move on its own.
 */
export type ChargeVerbName =
  | ProphetVerbName
  | 'healAdjacent'
  | 'placeRelic'
  | 'purge'
  // The apostle's fourth act (the ruling of 2026-11-27), and the one of the
  // small deeds whose price is a data row: `rules.religion.missionCharges`.
  | 'buildMission';

/**
 * What one act costs this empire's piece — **the one read of
 * `rules.religion.prophetCosts`**.
 *
 * Everything that has an opinion about a charge asks this: the reducer before it
 * spends, the verb's own refusal before it consents, the sheet that prints the
 * price, and the bots planning a piece they have not bought yet. So the sentence
 * a player is refused with and the arithmetic that refused them cannot drift.
 *
 * **It takes the empire** (Devotion batch DV7, the triage's reading 27),
 * because a card may set the price of an act: The Anchorites makes a further
 * holy site cost one charge. A price a card sets (`cardChargePrice`) replaces
 * the book's, so every reader of a price sees the card through this one
 * function. A prophet and an apostle of one empire pay the same price for the
 * same act, which is what The Abbeys asks of an apostle that plants.
 *
 * The three small deeds are one charge and say so here rather than in the data,
 * for `ChargeVerbName`'s stated reason.
 */
export function chargeCostOf(state: GameState, playerId: number, verb: ChargeVerbName): number {
  const set = cardChargePrice(state, playerId, verb);
  if (set !== null) return set;
  const costs = RULES.religion.prophetCosts;
  switch (verb) {
    case 'foundReligion':
      return costs.foundReligion;
    case 'plantHolySite':
      return costs.plantHolySite;
    case 'gainBelief':
      return costs.gainBelief;
    case 'proclaim':
      return costs.proclaim;
    // The small preachers' three, enumerated rather than defaulted: a new verb
    // has to come here and say what it costs, which is the whole point of one
    // reader.
    case 'healAdjacent':
    case 'placeRelic':
    case 'purge':
      return 1;
    // A mission's price is in the data (`rules.religion.missionCharges`), and
    // this is the one place it is read.
    case 'buildMission':
      return RULES.religion.missionCharges;
  }
}

/**
 * What that act costs this empire, in the words every surface prints — "2
 * charges".
 *
 * One formatter, so the city panel's card, the unit sheet's row and the hover
 * card beside it all say it the same way. Digits, because this is a price on a
 * row rather than a sentence about the rules (hard rule 7's line): the *prose*
 * that explains the ladder is the Compendium's and carries no numbers at all.
 * It takes the empire for `chargeCostOf`'s reason, so a price a card sets is
 * the price the row prints.
 */
export function chargeCostWords(state: GameState, playerId: number, verb: ChargeVerbName): string {
  const cost = chargeCostOf(state, playerId, verb);
  return `${cost} ${cost === 1 ? 'charge' : 'charges'}`;
}

/**
 * Which of the two planting prices this act pays: the founding's, or a second
 * set of stones'.
 *
 * **Both arms are reachable now** (batch F3, `docs/flags.md` (kkkk)): an empire
 * with no faith founds one where its prophet stands, and an empire that already
 * holds one raises a *further* holy site for the same price in charges. The rule
 * survived two entries as an unreachable second row of the table precisely
 * because it was kept whole, which is the argument `consecrateAt`'s arm still
 * makes for itself.
 *
 * It is also the one question the sheet asks to name its row, which is why it is
 * exported: "Found religion" and "Plant holy site" are one verb whose *name*
 * follows the board, and an interface deciding that for itself would be a second
 * opinion about which act the button sends.
 */
export function plantingCost(state: GameState, playerId: number): ProphetVerbName {
  return foundedReligion(state, playerId) === undefined ? 'foundReligion' : 'plantHolySite';
}

/**
 * Spends an act's charges, and lets go of a piece that emptied.
 *
 * Returns true when the piece left the board — which is the *exhaustion* rule,
 * not the consumption one: a two-charge prophet that founds is spent because
 * founding costs both, and one that proclaims walks away with a charge in hand.
 * The day goes with the act (`movesLeft = 0`): an act is the whole turn.
 *
 * **Every agent shares it**, and now every act does too. There was a second
 * routine here (`spendProphet`) that removed the piece outright, and the split
 * between them *was* the price ladder — which is exactly the shape this file
 * spends its docblocks refusing, because a rule stated in the choice of a
 * function name is a rule no designer can retune. The price is
 * `chargeCostOf(verb)` and the arithmetic is these five lines.
 *
 * It never validates: a verb whose cost exceeds what the piece carries is
 * refused upstream, in that verb's own `…Error` (`agentProblem`).
 */
function spendCharge(state: GameState, unit: Unit, verb: ChargeVerbName): boolean {
  // The piece's owner pays the price its own cards set (Devotion batch DV7).
  const left = (unit.chargesLeft ?? 0) - chargeCostOf(state, unit.ownerId, verb);
  if (left <= 0) {
    removeUnit(state, unit.id);
    return true;
  }
  unit.chargesLeft = left;
  unit.movesLeft = 0;
  return false;
}

/**
 * What a piece too poor for an act is told, in a first-time player's words.
 *
 * The ruling's own sentence ("a prophet with one charge left cannot found a
 * faith"), and it is one function because it is said by four gates, three
 * panels and every bot's feed. The count is spelt rather than printed: this is
 * prose, and the digits belong on the price beside the row (`chargeCostWords`).
 */
function tooFewCharges(noun: string, left: number, verb: ChargeVerbName): string {
  return `A ${noun} with ${chargesInWords(left)} left cannot ${CHARGE_ACT_WORDS[verb]}`;
}

/** What each act is called when a refusal has to name it. Plain, no identifiers. */
const CHARGE_ACT_WORDS: Record<ChargeVerbName, string> = {
  foundReligion: 'found a faith',
  plantHolySite: 'plant a holy site',
  gainBelief: 'draw another belief',
  proclaim: 'proclaim',
  healAdjacent: 'lay on hands',
  placeRelic: 'leave a relic',
  purge: 'purge',
  buildMission: 'raise a mission',
};

/** "one charge", "two charges" — a count small enough to be a word, said as one. */
function chargesInWords(count: number): string {
  const words = ['no charges', 'one charge', 'two charges', 'three charges'];
  return words[count] ?? `${count} charges`;
}

/**
 * Why this prophet cannot plant a holy site here, or `null` when it can.
 *
 * **Two acts behind one verb** (batch F3, `docs/flags.md` (kkkk)), and which one
 * is being asked for is `plantingCost`'s answer rather than a second command:
 *
 *   · an empire with **no faith** founds one where the stones go up, and is held
 *     to all three founding refusals ("no gods", "already founded", "the world is
 *     full") here, at the ground, rather than in a gate the command never asks —
 *     which is Entry LVIII's argument and it is unchanged;
 *   · an empire that **already holds a faith** raises a *further* site, and the
 *     founding questions are not asked of it at all. They would all refuse: an
 *     empire founding its second religion is exactly what "already founded" is
 *     about, and a later site founds nothing.
 *
 * So the holy sites an empire ends up with are its first, every further one a
 * prophet was spent on, and whatever it takes off somebody else — and the seat of
 * the faith is still only the first (`plantHolySiteAt`), which is what keeps the
 * original stones worth defending.
 *
 * The ground's half is delegated whole to `improvementErrorAt`, exactly as
 * `greatPersonWorkError` delegates it: a work stands anywhere its planter can
 * stand, which for a holy site is any hex of your own that is not water and not
 * a mountain. A hex that already carries one is refused there too, in that
 * function's own sentence — there is no clause for it here, because "two
 * improvements never stand on one hex" is a rule about the ground.
 *
 * **An apostle may plant too, under The Abbeys** (Devotion batch DV7, the
 * triage's reading 28). While the empire holds the rule
 * (`apostlesRaiseHolySites`), an apostle is asked the apostle's questions in
 * place of the prophet's, and pays what a prophet pays for the act
 * (`chargeCostOf`). It raises only a further site: an empire with no religion
 * is refused, so an apostle never founds one. Every other piece is still asked
 * the prophet's questions, so its refusal says it is no prophet.
 */
export function plantHolySiteError(
  state: GameState,
  playerId: number,
  unitId: number,
): string | null {
  const verb = plantingCost(state, playerId);
  const piece = unitById(state, unitId);
  const byApostle =
    piece !== undefined && isApostle(piece) && apostlesRaiseHolySites(state, playerId);
  if (byApostle) {
    // The founding is refused first, so an apostle short of a founding's
    // charges is not told it cannot found a faith for want of charges.
    if (verb === 'foundReligion') return 'An apostle can raise a holy site only for a religion you have founded';
    const problem = apostleProblem(state, playerId, unitId, verb);
    if (problem !== null) return problem;
  } else {
    const problem = prophetProblem(state, playerId, unitId, verb);
    if (problem !== null) return problem;
    if (verb === 'foundReligion') {
      const cannot = foundReligionError(state, playerId);
      if (cannot !== null) return cannot;
    }
  }
  // Both sets of questions refuse a piece that does not exist.
  const unit = piece!;
  const tile = getTileAt(state.map, unit.col, unit.row);
  if (!tile) return `Unit ${unit.id} is not on the map`;
  // The one case worth a sentence of its own: a bought prophet spawns on the
  // city centre, and `improvementErrorAt`'s refusal there — "Uruk stands on
  // (x, y)" — is a fact about the tile, not the answer a player standing on
  // the fix wants (user, 2026-08-28: "I have my first prophet and I can't
  // create a religion with it"). Named before the ground gate is asked, plain
  // voice, no digits — everything else still gets the reducer's own sentence.
  // An apostle is bought in a town too, so it is told the same thing in its
  // own word.
  if (cityAt(state, tile.col, tile.row)) {
    return `Move the ${byApostle ? 'apostle' : 'prophet'} off the city centre to plant a holy site`;
  }
  return improvementErrorAt(state, unit.ownerId, tile, HOLY_SITE);
}

/**
 * **May this empire's apostles raise a further holy site?** The Abbeys'
 * question (Devotion batch DV7, the `apostlesPlantHolySites` rule; the
 * triage's reading 28).
 *
 * Exported so that the unit sheet shows the row to an apostle only while the
 * rule holds, from the same answer `plantHolySiteError` reads. Whether the
 * empire has a religion to raise the site for is the gate's question, not
 * this one's: the sheet shows the row greyed with the gate's sentence.
 */
export function apostlesRaiseHolySites(state: GameState, playerId: number): boolean {
  return cardActionRule(state, playerId, 'apostlesPlantHolySites');
}

/** The improvement a prophet plants, read off the table's own inverse. */
const HOLY_SITE: ImprovementId = workForFamily('prophet') ?? 'holySite';

/** What planting a holy site did, for the announcement. */
export interface HolySitePlanting {
  religion: Religion;
  /**
   * True when these stones **founded** the faith, false when they were raised
   * beside a faith that already stood (batch F3). It was a field that could only
   * say one thing for two entries and it says two now, so a reader that assumed
   * the founding is a reader that is now wrong: the announcement, the chronicle
   * line and the world's watcher each ask before they say "you founded".
   */
  founded: boolean;
  /**
   * The first of the founding's two drafts, or `null` — which is every later
   * planting, because the belief drafts are the founding's alone.
   */
  offer: BeliefOffer | null;
  col: number;
  row: number;
  /**
   * True when the piece that planted was spent. A founding costs both of a
   * prophet's charges (`rules.religion.prophetCosts`), so it always is. A
   * further site may cost less (The Anchorites, Devotion batch DV7), and then
   * a prophet, or an apostle under The Abbeys, with a charge left keeps
   * standing. It is the act's own report rather than a constant for that
   * reason.
   */
  prophetSpent: boolean;
}

/**
 * Plants a holy site — **founding the faith where there is none**, and raising a
 * further set of stones for one that already stands (batch F3).
 * Validates nothing — `plantHolySiteError` is the rule.
 *
 * The order is the arithmetic and each step is a rule:
 *
 *   1. **the religion first** on the founding arm, because the site is the
 *      religion's anchor and a site standing for nobody's faith would press for
 *      nothing. On the later arm the faith is already there and is only read;
 *   2. **the stones**, through `tile.improvement` and `refreshTileDerived` — the
 *      same two lines `buildImprovementAt` and `greatPersonWorkAt` write, so a
 *      holy site pays its faith into the panel this instant. Both arms, and the
 *      same two lines in both: there is one way to put a work on a hex;
 *   3. **the first draft**, dealt *after* the stones for `consecrateAt`'s reason
 *      exactly — the draw advances `state.rng`, and anything that could throw
 *      between the two would leave a prophet able to deal a second hand from a
 *      moved generator;
 *   4. **the debt for the second**, which is a *number* rather than a second
 *      dealt hand (user's ruling: "founding drafts a founder belief and one
 *      follower belief"). Both come out of the same bag at this stage of the
 *      ladder, so two hands dealt now would put the same belief on both tables;
 *      the second opens the instant the first is answered (`payBeliefDebt`).
 *      Owed only when a first was actually dealt — an empire that could not be
 *      offered one belief is not owed two. **Steps 3 and 4 are the founding's
 *      alone**: a later planting draws nothing, spends no generator, and so
 *      raises no offer card and no End Turn blocker.
 *   5. **the piece's charges**, the planting's price (`chargeCostOf`). For a
 *      founding that is both of a prophet's charges (`prophetCosts`, the
 *      ruling of 2026-09-10). A further site may cost less under The
 *      Anchorites, and the piece that raised it may be an apostle under The
 *      Abbeys (Devotion batch DV7). Through `spendCharge` like every other
 *      act: the price is a figure, not a routine.
 *
 * **The stones are the seat of the faith, and only the first stones are.** The
 * `??=` is what says so, and it is load-bearing now that a second planting
 * reaches it: what `religionFounder` reads is the *first* hex, a later site
 * extends the tide and never moves the seat (`docs/religion-v2.md`), and a
 * captured holy city changes who a faith pays rather than where its seat is.
 *
 * **Nothing here tells the tide about the new stones**, and that is the design
 * rather than an omission: `holySites` derives every site from the board each
 * sweep by walking the improvement, so a second one presses the moment it is
 * written and there is no register to keep in step.
 */
export function plantHolySiteAt(
  state: GameState,
  player: Player,
  unit: Unit,
  tile: Tile,
): HolySitePlanting {
  // Asked **before** the faith exists, because that is the question the price is
  // an answer to: the stones that found a religion are the founding's price, and
  // the ones a later prophet raises beside them are their own.
  const verb = plantingCost(state, player.id);
  const founded = verb === 'foundReligion';
  const religion = founded ? foundReligion(state, player) : foundedReligion(state, player.id)!;

  const previous = { ...tile };
  raiseImprovement(tile, HOLY_SITE, state.turn);
  // The stones are an improvement like any other to `openedResource`, and they
  // are also what `religionFounder` follows — announced at the write (batch M3,
  // `slate.ts`).
  bumpEconomy(state);
  refreshTileDerived(state, tile);
  // A holy site counts as a work for the hexes beside it, whoever works them (batch
  // DT16, The Peregrini).
  refreshRingDerived(state, tile, previous);
  religion.holySite ??= { col: tile.col, row: tile.row };

  let offer: BeliefOffer | null = null;
  if (founded) {
    const pool = drawableBeliefPool(state, player.id, religion);
    if (pool !== null) {
      offer = drawPoolBeliefOffer(state, player, religion, pool);
      player.pantheon.pending = offer;
      player.pantheon.owed = 1;
    }
  }

  // The planting's own price (`plantingCost`), spent through the one routine
  // every charge goes through. `prophetSpent` is what the act actually did to
  // the piece.
  const prophetSpent = spendCharge(state, unit, verb);
  return { religion, founded, offer, col: tile.col, row: tile.row, prophetSpent };
}

/**
 * Why this prophet cannot draw another belief for its faith, or `null` when it
 * can — **the one belief-gaining verb** (Entry LVIII).
 *
 * It replaced `enhanceReligion`, and the deletion is the point: there were two
 * verbs for "give this religion another belief", one per house, and a player had
 * to know which house was open before pressing either. There is one now, and the
 * ladder decides which bag it draws from (`nextBeliefPool`).
 *
 * The refusals in the order a player would think of them, and each names *which*
 * rung it failed on, because "your faith is full" and "you need Theology" are
 * entirely different pieces of news for somebody holding an expensive prophet:
 *
 *   · is this my prophet, and has it a deed left (`prophetProblem`);
 *   · have I a religion at all;
 *   · is any rung open — the ladder, and nothing about the world;
 *   · if the rung is the enhancer house, do I hold Theology. **Unchanged by this
 *     rework**: the enhancer pool opens at `ENHANCER_TECH` exactly as it did,
 *     asked of the tree rather than of a constant, so a retuned tree moves it;
 *   · is the bag for that rung empty.
 */
export function gainBeliefError(
  state: GameState,
  playerId: number,
  unitId: number,
): string | null {
  const problem = prophetProblem(state, playerId, unitId, 'gainBelief');
  if (problem !== null) return problem;
  const religion = foundedReligion(state, playerId);
  if (!religion) return 'You have founded no religion to teach';
  const pool = nextBeliefPool(state, religion);
  if (pool === null) return `${religion.name} has all the beliefs it will hold`;
  if (pool === 'enhancer' && !hasTech(state, playerId, ENHANCER_TECH)) {
    return `Deepening a religion needs ${techDef(ENHANCER_TECH).name}`;
  }
  if (religionBeliefPool(religion, pool, state.smallDecks === true).length === 0) {
    return pool === 'follower'
      ? 'There are no beliefs left to choose'
      : 'There are no enhancements left to choose';
  }
  return null;
}

/** The technology that opens the enhancer pool. Named once, read twice. */
const ENHANCER_TECH: TechId = 'theology';

/**
 * Spends the prophet's two charges on one belief draft — the whole piece, at
 * today's figures. Validates nothing — `gainBeliefAt`'s gate is
 * `gainBeliefError`.
 *
 * `plantHolySiteAt`'s closing steps in the same order and for the same reasons —
 * the draw, then the piece. **Which house it draws from is the ladder's answer**
 * and never the caller's: one verb, one rung, so the interface has one row and
 * `commands.ts` has one arm.
 */
export function gainBeliefAt(state: GameState, player: Player, unit: Unit): BeliefOffer {
  const religion = foundedReligion(state, player.id)!;
  const pool = drawableBeliefPool(state, player.id, religion)!;
  const offer = drawPoolBeliefOffer(state, player, religion, pool);
  player.pantheon.pending = offer;
  spendCharge(state, unit, 'gainBelief');
  return offer;
}

/**
 * Why this piece cannot proclaim here, or `null` when it can.
 *
 * The faith bomb, and the ruling that shaped it (user, 2026-08-27): it **only
 * converts**. There is no site, no lasting anchor and nothing to defend — which
 * is precisely what makes the choice between this charge and a holy site a real
 * one. A bomb converts; a site keeps.
 *
 * **Two pieces make this noise** since the apostle landed (2026-09-06), and one
 * gate serves both because it is one act: the apostle's is half the weight over
 * a little more than half the ground (`bombFigures` reads the piece), and every
 * refusal above the figures is identical. Asked of the two roster **markers**
 * rather than of two type names, so a third preacher is a data row.
 */
export function proclaimError(state: GameState, playerId: number, unitId: number): string | null {
  const unit = unitById(state, unitId);
  const problem =
    unit !== undefined && isApostle(unit)
      ? apostleProblem(state, playerId, unitId, 'proclaim')
      : prophetProblem(state, playerId, unitId, 'proclaim');
  if (problem !== null) return problem;
  if (foundedReligion(state, playerId) === undefined) {
    return 'You have founded no religion to proclaim';
  }
  return null;
}

/** How far a proclamation reaches and what it presses. See `bombFigures`. */
interface BombFigures {
  range: number;
  lump: number;
}

/**
 * The reach and the weight of one empire's faith bomb.
 *
 * `rules.religion`'s two numbers, **shifted by the enhancer pool** through the
 * one reader (`cardPressureRule`), asked in one place so the figure the preview
 * promises is the figure the command banks — `explainDiscoveryOption`'s rule,
 * and `stampRite`'s: a promise on a button is made by the function that keeps
 * it.
 */
function bombFigures(state: GameState, playerId: number, unit?: Unit): BombFigures {
  const rules = RULES.religion;
  const rangeScale = 1 + cardPressureRule(state, playerId, 'bombRangePercent') / 100;
  const full: BombFigures = {
    range: Math.max(0, Math.floor((rules.bombRange + cardPressureRule(state, playerId, 'bombRange')) * rangeScale)),
    lump: Math.max(0, rules.bombLump + cardPressureRule(state, playerId, 'bombLump')),
  };
  if (unit === undefined || !isApostle(unit)) return full;
  // **The apostle's share**, taken after the riders rather than before them, so
  // an empire whose cards have made its prophets louder has made its apostles
  // louder in the same proportion — which is the ruled sentence ("half a
  // prophet's strength") read as a rule rather than as a number. The reach is
  // its own figure (`apostle.proclaimRange`), because the ruled reaches of the
  // two pieces are not in that proportion.
  const apostle = RELIGION.apostle;
  return {
    range: Math.max(0, Math.floor(apostle.proclaimRange * rangeScale)),
    lump: Math.max(0, Math.floor((full.lump * Math.max(0, apostle.proclaimPercent)) / 100)),
  };
}

export function cityRiteCoversRealm(state: GameState, playerId: number, city: City): boolean {
  return city.id === capitalCityOf(state, playerId)?.id && cardActionRule(state, playerId, 'capitalRiteOverRealm');
}

/** A capital's rite can reach the same units as a prophet's realm rite. */
export function riteUnitTargets(state: GameState, playerId: number, rite: RiteId, city?: City): Unit[] {
  return riteBlessingTargets(state, playerId, rite, city && !cityRiteCoversRealm(state, playerId, city) ? city : undefined);
}

/** A realm rite checks every owned town. Overlapping towns bless a unit once. */
function riteBlessingTargets(state: GameState, playerId: number, rite: RiteId, city?: City): Unit[] {
  const def = riteDef(rite);
  const range = def.unitBlessing?.range ?? def.healing?.range;
  if (range === undefined) return [];
  const origins = (city ? [city] : state.cities).filter(town => town.ownerId === playerId)
    .map(town => tileHex(getTileAt(state.map, town.col, town.row)!));
  return state.units.filter(unit => unit.ownerId === playerId && origins.some(origin =>
    wrappedDistance(state.map, origin, tileHex(getTileAt(state.map, unit.col, unit.row)!)) <= range));
}

/** The last charge removes the speaker before the proclamation pays its riders. */
export function proclamationHealingTargets(state: GameState, playerId: number, at: { col: number; row: number }, speaker?: Unit): Unit[] {
  // Another rider on this occasion can draw a random unit. A hover must leave the next draw untouched.
  const heals = windfallPayout(state, playerId, 'proclamationMade', 0, 0, {}, { ...state.rng }).nearbyHealing;
  if (!heals) return [];
  const spentId = speaker && (speaker.chargesLeft ?? 0) <= chargeCostOf(state, playerId, 'proclaim') ? speaker.id : undefined;
  return nearbyHealingTargets(state, playerId, at, heals).map(target => target.unit).filter(unit => unit.id !== spentId);
}

/**
 * Proclaims. Validates nothing — `proclaimError` is the rule.
 *
 * **The bomb is a lump, and it lands now** (user, 2026-08-28): "an immediate
 * burst of pressure applied instantly, following the regular conversion rules,
 * just as a lump sum". So there is nothing left standing on the board when this
 * returns — no pulse, no anchor, no decay to wait out. `pressLump` is the whole
 * of it and the augur's Preaching calls the same function out of a smaller
 * purse, which is what keeps the two acts one rule.
 *
 * That instantaneity is the *point* of the ruling and not an optimisation: a
 * player who spends a prophet's whole charge beside a rival's town sees what it
 * bought before the turn ends.
 */
export function proclaimAt(state: GameState, player: Player, unit: Unit): ProclamationReport {
  const religion = foundedReligion(state, player.id)!;
  const { range, lump } = bombFigures(state, player.id, unit);
  const report = pressLump(state, religion, { col: unit.col, row: unit.row }, range, lump, undefined, undefined, player.id);
  spendCharge(state, unit, 'proclaim');
  // **The Final Proclamation's bead** — announced at the act rather than at the
  // command, the ten Triumph seams' rule: this is the one place a proclamation
  // happens, and a prophet is a prophet whoever is driving it.
  const eye = tileHex(getTileAt(state.map, unit.col, unit.row)!);
  const townsInReach = state.cities.filter((town) => town.ownerId === player.id &&
    wrappedDistance(state.map, eye, tileHex(getTileAt(state.map, town.col, town.row)!)) <= range).map((town) => town.id);
  payOccasionRiders(state, player, 'proclamationMade', unit, { townsInReach });
  return report;
}

/** One town a proclamation would reach, and what it would do there. */
interface ProclaimPreviewCity {
  cityId: number;
  population: number;
  /** Citizens the lump would turn, after this town's temple has had its say. */
  wouldConvert: number;
  /** True when those converts would leave this town following the faith. */
  wouldFollow: boolean;
}

/** What a proclamation would do, for the prophet's row. See `proclaimPreview`. */
interface ProclaimPreview {
  range: number;
  lump: number;
  cities: ProclaimPreviewCity[];
}

/**
 * What this prophet's proclamation would do, town by town — the facts the
 * interface's sentence is made of ("Converts 3 cities within 15 hexes — Uruk,
 * Nippur, Ur").
 *
 * The *sentence* is the interface's and the *facts* are the simulation's, which
 * is `ritePreview`'s bargain read one verb over. Every figure comes from the
 * function that will pay it: the reach and the weight from `bombFigures`, the
 * town's share from `templeShare`, the converts from the same `perConvert`
 * division `pressLump` does — including the pressure the town has **already
 * banked**, because a bomb landing on a town nine faith from its next convert
 * buys one more citizen than the arithmetic on the lump alone would say.
 *
 * `null` when there is no prophet or no faith to proclaim; the panel prints
 * `proclaimError`'s blocker instead.
 *
 * It is a *forecast* and says so: the towns are the ones in range at the moment
 * it is asked, and a prophet that walks a hex before speaking gets a different
 * list.
 */
export function proclaimPreview(state: GameState, unitId: number): ProclaimPreview | null {
  const unit = unitById(state, unitId);
  if (!unit) return null;
  const religion = foundedReligion(state, unit.ownerId);
  if (!religion) return null;
  const { range, lump } = bombFigures(state, unit.ownerId, unit);
  const perConvert = Math.max(1, Math.floor(RULES.religion.pressurePerConvert));
  const cities: ProclaimPreviewCity[] = [];
  for (const { city, pressed } of lumpTargets(state, religion, unit, range, lump, unit.ownerId)) {
    const banked = (city.pressureBank?.[religion.id] ?? 0) + pressed;
    // What the converter would actually manage: the division, capped by the
    // citizens there are left to turn onto this faith. A town wholly converted
    // already has none, which is what stops the row promising six.
    const turnable = city.population - followerCount(city, religion.id);
    const wouldConvert = Math.max(0, Math.min(Math.floor(banked / perConvert), turnable));
    const majority = Math.floor(city.population / 2) + 1;
    cities.push({
      cityId: city.id,
      population: city.population,
      wouldConvert,
      wouldFollow: followerCount(city, religion.id) + wouldConvert >= majority,
    });
  }
  return { range, lump, cities };
}

// --- the apostle -------------------------------------------------------------
//
// **The small preacher** (`docs/history/tech-gifts.md` §7, ruled 2026-09-06). The
// prophet's price put a travelling agent out of reach for most of a game, so
// Theology opens a cheaper one: two charges, four movement, and three acts each
// worth one charge — a proclamation at half a prophet's weight, a laying-on of
// hands, and the relic it may leave in a town that has topped out a cathedral.
//
// It founds nothing, plants no stones and draws no belief. That is the whole of
// what keeps it from being a cheap prophet: an empire's *identity* still costs
// the expensive piece, and this one only carries it about.
//
// A fourth act joined on 2026-11-27: the mission, raised on land no empire
// owns (see "the mission" below). Its price is a data row,
// `rules.religion.missionCharges`.

/**
 * Why this apostle cannot mend the pieces beside it, or `null` when it can.
 *
 * **No clause about what is standing there**, deliberately, and it is
 * `purgeError`'s stated rule one piece over: an apostle spent on an empty ring
 * is a wasted charge exactly as a proclamation that reached nothing is, and a
 * refusal there would be the interface playing the turn for the player. The
 * preview says what it would touch.
 */
export function healAdjacentError(
  state: GameState,
  playerId: number,
  unitId: number,
): string | null {
  return apostleProblem(state, playerId, unitId, 'healAdjacent');
}

/** One piece an apostle's hands mended. See `HealingReport`. */
interface HealedUnit {
  unitId: number;
  /** Hit points actually restored — zero for a piece that was already whole. */
  healed: number;
}

/** What a laying-on of hands did, for the announcement. */
interface HealingReport {
  /** What each piece was mended, in `state.units` order. */
  units: HealedUnit[];
  /** True when the apostle was spent by this act's last charge. */
  apostleSpent: boolean;
}

/**
 * Mends every friendly piece on this hex and the six touching it, and spends one
 * of the apostle's charges. Validates nothing — `healAdjacentError` is the rule.
 *
 * Three rules, each a decision:
 *
 *   · **the ring of six plus the centre**, which is `keepHeal`'s reach and the
 *     reach every other "beside this piece" clause in the game already takes;
 *   · **its own seat only.** There are no allies, so "friendly" has one reading;
 *   · **`state.units` in array order**, never a distance sort, because an
 *     outcome may only depend on an order the state carries (hard rule 2).
 *
 * The cap is `unitMaxHp` — the **piece's** maximum, not the roster's, so a
 * stamped legion mends to the points its law gave it. It is the same cap the
 * rested heal keeps, which is what stops two mendings in one turn walking a
 * piece past its own ceiling.
 *
 * It mends **the apostle too**, which is useless and legal — a rule forbidding
 * it would be a rule nobody could discover (`riteUnitTarget`'s old argument,
 * kept).
 */
export function healAdjacentAt(state: GameState, player: Player, unit: Unit): HealingReport {
  const amount = Math.max(0, Math.floor(RELIGION.apostle.heal));
  const units: HealedUnit[] = [];
  const from = getTileAt(state.map, unit.col, unit.row);
  if (from) {
    const eye = tileHex(from);
    for (const other of state.units) {
      if (other.ownerId !== player.id) continue;
      const tile = getTileAt(state.map, other.col, other.row);
      if (!tile) continue;
      if (wrappedDistance(state.map, eye, tileHex(tile)) > 1) continue;
      const maxHp = unitMaxHp(other, unitHealthBonus(state, other.ownerId));
      const healed = Math.max(0, Math.min(maxHp, other.hp + amount) - other.hp);
      other.hp += healed;
      units.push({ unitId: other.id, healed });
    }
  }
  const apostleSpent = spendCharge(state, unit, 'healAdjacent');
  return { units, apostleSpent };
}

/**
 * What a laying-on of hands would mend, piece by piece — the facts the
 * interface's sentence is made of.
 *
 * `proclaimPreview`'s bargain one act over: the *sentence* is the interface's
 * and the *facts* are the simulation's, and every figure comes from the function
 * that will pay it. A forecast, and it says so — an apostle that walks a hex
 * before laying on hands gets a different list.
 */
export function healAdjacentPreview(state: GameState, unitId: number): HealingReport | null {
  const unit = unitById(state, unitId);
  if (!unit || !isApostle(unit)) return null;
  const amount = Math.max(0, Math.floor(RELIGION.apostle.heal));
  const units: HealedUnit[] = [];
  const from = getTileAt(state.map, unit.col, unit.row);
  if (!from) return { units, apostleSpent: false };
  const eye = tileHex(from);
  for (const other of state.units) {
    if (other.ownerId !== unit.ownerId) continue;
    const tile = getTileAt(state.map, other.col, other.row);
    if (!tile) continue;
    if (wrappedDistance(state.map, eye, tileHex(tile)) > 1) continue;
    const maxHp = unitMaxHp(other, unitHealthBonus(state, other.ownerId));
    units.push({ unitId: other.id, healed: Math.max(0, Math.min(maxHp, other.hp + amount) - other.hp) });
  }
  return { units, apostleSpent: (unit.chargesLeft ?? 0) <= 1 };
}

/**
 * The row an apostle leaves behind, read off the table's own marker.
 *
 * `HOLY_SITE`'s trick one table over: the *rule* is "the placed row", the data
 * says which row that is (`PLACED_BUILDING`, `buildingEffects.ts`), and nothing
 * in this module compares a building id against a name.
 */
const RELIC: BuildingId | undefined = PLACED_BUILDING;

/**
 * Why this apostle cannot leave a relic here, or `null` when it can.
 *
 * The refusals in the order a player would think of them: is this my apostle and
 * has it a charge (`apostleProblem`), is it standing in one of my towns, has
 * that town finished the shelf a relic is kept in, and is there one there
 * already.
 *
 * **"One per cathedral" is read off the board**, never counted: a town has one
 * cathedral at most, so "this town has a cathedral and no relic" *is* the rule,
 * and there is no register to keep and nothing to fix up when a town changes
 * hands. The cathedral is asked of the marker every consecration already reads
 * (`BuildingDef.consecrated`) rather than of a name, so the day a second row
 * keeps relics it says so in JSON.
 */
export function placeRelicError(
  state: GameState,
  playerId: number,
  unitId: number,
  host?: 'cathedral' | 'belief',
): string | null {
  const problem = apostleProblem(state, playerId, unitId, 'placeRelic');
  if (problem !== null) return problem;
  if (RELIC === undefined) return 'There is no relic to leave';
  const unit = unitById(state, unitId)!;
  const city = cityAt(state, unit.col, unit.row);
  if (!city || city.ownerId !== playerId) {
    return 'A relic is left in one of your own cities';
  }
  // The shelf is what the town holds (`townShelf`, Expansionist batch E12).
  // Whether a relic already stands here is what an act placed, so it reads the
  // town's own list.
  if (host !== undefined && host !== 'cathedral' && host !== 'belief') return 'Choose a relic building';
  if (host !== 'cathedral' && buildingRelicOffer(state, city)) return null;
  if (host === 'belief') return 'This town needs the building and belief to keep this relic';
  if (!cityKeepsRelics(townShelf(state, city))) {
    return `${city.name} has no cathedral to keep a relic in`;
  }
  if (city.buildings.includes(RELIC)) return `${city.name} already keeps a relic`;
  return null;
}

/** What leaving a relic did, for the announcement. */
interface RelicPlacement {
  city: City;
  building: BuildingId;
  /** What it pays its town every turn, off the row that will pay it. */
  faith: number;
  /** True when the apostle was spent by this act's last charge. */
  apostleSpent: boolean;
}

/**
 * Leaves a relic in this town, and spends one of the apostle's charges.
 * Validates nothing — `placeRelicError` is the rule.
 *
 * The shelf is written straight into `City.buildings`, which is the one place a
 * town's stones are recorded, so what a relic pays is read by the ordinary fold
 * that reads a granary's — **and follows the stones**: a conqueror who takes the
 * town takes the relic and the faith with it, with no bookkeeping at all. There
 * is no completion, no claim and no grant, because nothing was built: `placed`
 * is exactly the marker that says so (`BuildingDef.placed`).
 *
 * `refreshCityDerived` is owed and paid — the town's faith moved mid-turn, and
 * this act joins that helper's register beside the rite's own entry (the note
 * on the helper is `cities.ts`'s to keep; the debt is written in
 * `docs/fewer-things-plan.md`).
 */
export function placeRelicAt(state: GameState, _player: Player, unit: Unit, host?: 'cathedral' | 'belief'): RelicPlacement {
  const city = cityAt(state, unit.col, unit.row)!;
  const offer = host === 'cathedral' ? undefined : buildingRelicOffer(state, city);
  const building = offer?.effect.building ?? RELIC!;
  // Through the one seam (`addBuilding`, `state.ts`): a relic is a thing the
  // town now holds, and it is stamped with the turn the apostle laid it down.
  if (offer) {
    const rows = city.buildingRelics ??= [];
    const existing = rows.find((row) => row.card === offer.card && row.building === building);
    if (existing) existing.count++;
    else rows.push({ card: offer.card, source: offer.source, building, count: 1,
      science: offer.effect.science, culture: offer.effect.culture });
    bumpEconomy(state);
  } else addBuilding(state, city, building);
  // A roof on a town is a line of `buildingHappiness` — `realiseItem`'s
  // announcement, made by an apostle instead of a basket (batch M3, `slate.ts`).
  bumpEconomy(state);
  refreshCityDerived(state, city);
  const apostleSpent = spendCharge(state, unit, 'placeRelic');
  return {
    city,
    building,
    faith: offer ? 0 : Math.max(0, Math.floor(RELIGION.relicFaith)),
    apostleSpent,
  };
}

// --- the mission -------------------------------------------------------------
//
// **The apostle's fourth act** (the ruling of 2026-11-27, `docs/flags.md`,
// "Playtest notes and rulings of 2026-11-27", part A): a mission raised on land
// no empire owns. It presses the apostle's religion on every town within
// `rules.religion.missionRange` hexes, at `missionStrengthPercent` of a
// following town's strength (half), as its own line in `explainPressure`.
//
// What ends one: it is an improvement, so a pillage razes it, and no worker can
// repair it (`repairGroundError`). If an empire's borders grow over it, it
// stays and keeps pressing its builder's religion; that empire's worker can
// take it out or build over it, as with any improvement on its land. The row's
// `note` says the same to the player.

/** The improvement an apostle raises, read off the table's own inverse. */
const MISSION: ImprovementId = workForFamily('apostle') ?? 'mission';

/**
 * Whole percent of a figure, floored once and never below nought. The
 * capital's and the mission's shares of a town's strength.
 */
function shareOf(value: number, percent: number): number {
  return Math.max(0, Math.floor((value * Math.max(0, percent)) / 100));
}

/**
 * **Pressure can be a fraction of a point, in quarters.** A road presses a
 * quarter of a town's strength (the user's ruling of 2026-11-27), which is
 * 0.5 at today's `cityStrength` of 2, and a whole-point floor would make one
 * road press nothing.
 *
 * So a road's figure is floored to a quarter, not to a whole point. A quarter
 * is a binary fraction, so every sum of quarters is exact in a JavaScript
 * number: the tide's lines, the bank (`City.pressureBank`), and
 * `bankPressure`'s arithmetic against the whole `pressurePerConvert` (a
 * floor of a quarter divided by a whole number never lands beside a whole
 * number, and the remainder subtracts exactly). A save writes and reads a
 * quarter exactly. Nothing is scaled and no field is added.
 *
 * The town's own two lines ("Resisted", "Altar") still floor to a whole
 * point, as they did, so a town with either may drop a quarter.
 */
const PRESSURE_QUARTERS = 4;

/**
 * Whole percent of a whole figure, floored to a quarter of a point and never
 * below nought. A road's share of a town's strength. `value × percent` is a
 * whole number, so the floor is exact.
 */
function quarterShareOf(value: number, percent: number): number {
  const quarters = Math.floor((value * Math.max(0, percent) * PRESSURE_QUARTERS) / 100);
  return Math.max(0, quarters) / PRESSURE_QUARTERS;
}

/**
 * What one mission of this religion presses on each town in reach: a
 * following town's strength (as the holder of the holy city's cards shift it)
 * at `missionStrengthPercent`. The tide, the apostle's row and the bots all
 * read this figure.
 */
export function missionStrength(state: GameState, religion: Religion): number {
  const founder = religionFounder(state, religion);
  const town = RULES.religion.cityStrength + cardPressureRule(state, founder, 'cityStrength');
  return shareOf(town, RULES.religion.missionStrengthPercent);
}

/**
 * What one following town joined by road presses on another, for the empire
 * whose cards bend this faith (`founder`): a town's strength at
 * `roadStrengthPercent`, both shifted by that empire's cards (The Long Road
 * adds 75, which makes it a town's full strength). In quarters of a point
 * (`quarterShareOf`). The tide reads it, and so does the bots' reach of a
 * faith not yet founded (`tideReach`, `ai/wants.ts`), with the seat itself as
 * the founder.
 */
export function roadStrength(state: GameState, founder: number): number {
  const town = RULES.religion.cityStrength + cardPressureRule(state, founder, 'cityStrength');
  const percent = RULES.religion.roadStrengthPercent + cardPressureRule(state, founder, 'roadStrengthPercent');
  return quarterShareOf(town, percent);
}

/**
 * Why this apostle cannot raise a mission where it stands, or `null` when it
 * can. The piece's questions first (`apostleProblem`, with the mission's price
 * in charges), then the religion, then the ground (`missionGroundError`).
 */
export function buildMissionError(state: GameState, playerId: number, unitId: number): string | null {
  const problem = apostleProblem(state, playerId, unitId, 'buildMission');
  if (problem !== null) return problem;
  if (foundedReligion(state, playerId) === undefined) {
    return 'You have founded no religion for a mission to press';
  }
  const unit = unitById(state, unitId)!;
  const tile = getTileAt(state.map, unit.col, unit.row);
  if (!tile) return `Unit ${unit.id} is not on the map`;
  return missionGroundError(state, tile);
}

/** What raising a mission did, for the announcement. */
export interface MissionRaising {
  religion: Religion;
  col: number;
  row: number;
  /** True when the apostle was spent by this act's last charge. */
  apostleSpent: boolean;
}

/**
 * Raises a mission where the apostle stands, and spends the mission's price in
 * charges. Validates nothing: `buildMissionError` is the rule.
 *
 * The stones go up through `raiseImprovement`, the one writer of a hex's work,
 * with the builder's religion handed in, so the hex stores whose faith it
 * presses (`Tile.missionFaith`). The tide finds it the next time it walks the
 * board (`missionSites`), so there is no register to keep in step.
 *
 * The refreshes are `plantHolySiteAt`'s: the mission pays no yields, but a
 * town that owns a hex beside it may hold a line about works beside a hex
 * (`refreshRingDerived`), so the register of mid-turn yield mutations lists
 * this act (`refreshCityDerived`'s docblock, `cities.ts`).
 */
export function buildMissionAt(state: GameState, player: Player, unit: Unit, tile: Tile): MissionRaising {
  const religion = foundedReligion(state, player.id)!;
  const previous = { ...tile };
  raiseImprovement(tile, MISSION, state.turn, religion.id);
  bumpEconomy(state);
  refreshTileDerived(state, tile);
  refreshRingDerived(state, tile, previous);
  const apostleSpent = spendCharge(state, unit, 'buildMission');
  return { religion, col: tile.col, row: tile.row, apostleSpent };
}

/** One town a mission raised here would press. See `missionPreview`. */
interface MissionPreviewCity {
  cityId: number;
  population: number;
  /** Citizens of the town who do not yet follow the apostle's religion. */
  unconverted: number;
}

/** What a mission raised where an apostle stands would press. See `missionPreview`. */
export interface MissionPreview {
  range: number;
  /** What it would press on each town in reach, a turn. */
  strength: number;
  /** Every town in reach, in `state.cities` order. */
  cities: MissionPreviewCity[];
}

/**
 * What a mission raised on this hex would press, town by town: the facts the
 * apostle's row and the bots read (`proclaimPreview`'s bargain). `null` when
 * the empire has founded no religion.
 *
 * Every town in reach is listed, whoever owns it and whatever it follows,
 * because the tide presses them all. `unconverted` is what is left for the
 * mission to win there.
 */
export function missionPreview(
  state: GameState,
  playerId: number,
  at: { col: number; row: number },
): MissionPreview | null {
  const religion = foundedReligion(state, playerId);
  if (!religion) return null;
  const from = getTileAt(state.map, at.col, at.row);
  if (!from) return null;
  const range = RULES.religion.missionRange;
  const eye = tileHex(from);
  const cities: MissionPreviewCity[] = [];
  for (const city of state.cities) {
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile || wrappedDistance(state.map, eye, tileHex(tile)) > range) continue;
    cities.push({
      cityId: city.id,
      population: city.population,
      unconverted: Math.max(0, city.population - followerCount(city, religion.id)),
    });
  }
  return { range, strength: missionStrength(state, religion), cities };
}

// --- the inquisitor ---------------------------------------------------------

/** Is this piece an inquisitor — a unit whose one charge is the Purge? */
export function isInquisitor(unit: Unit): boolean {
  return unitDef(unit.type).purges === true;
}

/**
 * The faith an empire's inquisitor **serves**, and therefore the one faith a
 * Purge spares — or `null` when the realm believes nothing.
 *
 * Two readings, in precedence, and the order is the ruling: the religion this
 * empire *founded*, and failing that the religion most of its towns *follow*
 * (`majorityReligion`). A realm that founded nothing and converted wholesale to
 * a neighbour's faith still has something to defend, and an inquisitor that
 * could not tell which faith that was would purge its own people.
 *
 * Derived every time it is asked, never stored — `majorityReligion`'s own rule,
 * for its reason: what a realm believes is a fact about the map this turn.
 */
function servedReligion(state: GameState, playerId: number): ReligionId | null {
  const founded = foundedReligion(state, playerId);
  if (founded !== undefined) return founded.id;
  return majorityReligion(state, playerId);
}

/**
 * Why this inquisitor cannot purge here, or `null` when it can.
 *
 * **The** gate — the `purge` command refuses with this sentence and the panel
 * greys the row with exactly it. The refusals in the order a player would think
 * of them: is this my piece, is it an inquisitor, has it a charge left, has it a
 * day left, and is there a faith of mine to purge *for*.
 *
 * There is deliberately **no clause about what is in range**. A purge that
 * reached nothing is a wasted inquisitor, exactly as a proclamation that reached
 * nothing is a wasted prophet, and a refusal there would be the interface
 * playing the turn for the player. The preview says what it would touch.
 */
export function purgeError(state: GameState, playerId: number, unitId: number): string | null {
  const player = playerById(state, playerId);
  if (!player) return `No player with id ${String(playerId)}`;
  const unit = unitById(state, unitId);
  if (!unit) return `No unit with id ${String(unitId)}`;
  if (unit.ownerId !== playerId) return `Unit ${unit.id} does not belong to player ${playerId}`;
  if (!isInquisitor(unit)) return `A ${unitDef(unit.type).name} cannot purge`;
  if ((unit.chargesLeft ?? 0) < 1) return `That inquisitor has nothing left to give`;
  if (unit.movesLeft <= 0) return `Unit ${unit.id} has no movement left`;
  if (servedReligion(state, playerId) === null) {
    return `${player.name} follows no faith to purge for`;
  }
  return null;
}

/** One town a purge landed on. See `PurgeReport`. */
interface PurgeStrip {
  cityId: number;
  /** Citizens who stopped following anything at all here. Zero is ordinary. */
  unfollowed: number;
}

/**
 * What a purge did, for the announcement — `CommandResult.purged`.
 *
 * `ProclamationReport`'s twin and it is carried out of the reducer for that
 * type's reason exactly: a strip is a **difference** that stops existing the
 * instant the command returns. By then the banks are empty and the
 * congregations are smaller, and a diff of two states could not tell an
 * inquisitor's work from a rival's bad turn.
 *
 * Every town in range is listed, including the ones that lost nobody, because
 * "Nippur held" is exactly the news a player who spent an inquisitor needs.
 */
export interface PurgeReport {
  /** The faith spared — the one this empire serves. See `servedReligion`. */
  religionId: ReligionId;
  cities: PurgeStrip[];
}

/**
 * The reach and the weight of a purge. `bombFigures`' twin, out of
 * `rules.religion`'s own pair.
 *
 * **No card rider reads these yet**, and that is a statement rather than an
 * omission: `cardPressureRule` names `bombRange` and `bombLump` because cards in
 * the table bend them, and a `PressureRuleId` nothing supplies would be a dial
 * with nothing on the other end. The day an Order sharpens the Holy Office, the
 * two ids join that union and this function grows the same `rule()` line
 * `bombFigures` has.
 */
function purgeFigures(): BombFigures {
  const rules = RULES.religion;
  return {
    range: Math.max(0, Math.floor(rules.purgeRange)),
    lump: Math.max(0, Math.floor(rules.purgeLump)),
  };
}

/**
 * Strips every **rival** faith off every town within reach, and spends the
 * inquisitor. Validates nothing — `purgeError` is the rule.
 *
 * The proclamation read backwards, and deliberately built out of the same three
 * parts so the two can never disagree about what banked faith is worth: the same
 * bank (`City.pressureBank`), the same convert price
 * (`religion.pressurePerConvert`), and one shared piece of bookkeeping
 * (`writeBank`). Where a bomb banks *for* one faith, this takes *from* every
 * other.
 *
 * Three rules, each a decision:
 *
 *   · **Every town in range, not only your own.** The bomb's rule, mirrored: an
 *     inquisitor walked to a rival's border town and emptied of every faith is
 *     the aggressive half of the Holy Office, and the piece that only ever
 *     tidied its own realm would be a chore rather than a march.
 *   · **A temple does not change it.** `templeShare` applies to *pressure
 *     arriving*; a purge takes away what is already banked and turns back
 *     people who already believe. The building that answers an inquisitor is
 *     the one your own inquisitor is standing in.
 *   · **`state.cities` in array order**, never a distance sort, because an
 *     outcome may only depend on an order the state carries (hard rule 2).
 *
 * The town is re-seated through `refreshCityDerived` wherever a citizen actually
 * turned, for `pressLump`'s reason exactly — follower beliefs apply city-locally,
 * so a congregation that shrank at noon changes the panel before the turn ends.
 * Register entry 16's sibling, and it is asked of foreign towns too, which is
 * fine because the helper is idempotent and derived.
 */
export function purgeAt(state: GameState, player: Player, unit: Unit): PurgeReport {
  const spared = servedReligion(state, player.id)!;
  const { range, lump } = purgeFigures();
  const perConvert = Math.max(1, Math.floor(RULES.religion.pressurePerConvert));
  const cities: PurgeStrip[] = [];
  const here = getTileAt(state.map, unit.col, unit.row);
  if (here) {
    const eye = tileHex(here);
    for (const city of state.cities) {
      const tile = getTileAt(state.map, city.col, city.row);
      if (!tile) continue;
      if (wrappedDistance(state.map, eye, tileHex(tile)) > range) continue;
      let unfollowed = 0;
      for (const religion of state.religions) {
        if (religion.id === spared) continue;
        unfollowed += purgePressure(city, religion.id, lump, perConvert);
      }
      // The Purge unmakes belief, which is the same write the tide makes and the
      // same announcement (batch M3, `slate.ts`).
      if (unfollowed > 0) {
        bumpEconomy(state);
        refreshCityDerived(state, city);
      }
      cities.push({ cityId: city.id, unfollowed });
    }
  }
  // One charge, so the piece goes with the act — the routine all three agents
  // share (`spendCharge`), rather than a fourth statement of the same rule.
  spendCharge(state, unit, 'purge');
  return { religionId: spared, cities };
}

/**
 * What this inquisitor's purge would do, town by town — the facts the
 * interface's sentence is made of.
 *
 * `proclaimPreview`'s bargain: the *sentence* is the interface's and the *facts*
 * are the simulation's, and every figure comes from the function that will pay
 * it. It is a forecast and says so — an inquisitor that walks a hex before
 * speaking gets a different list.
 *
 * `null` when there is no inquisitor or no faith to purge for; the panel prints
 * `purgeError`'s blocker instead.
 */
interface PurgePreview {
  range: number;
  lump: number;
  /** Towns in reach, each with what it would lose. `PurgeStrip`'s shape. */
  cities: PurgeStrip[];
}

export function purgePreview(state: GameState, unitId: number): PurgePreview | null {
  const unit = unitById(state, unitId);
  if (!unit) return null;
  const spared = servedReligion(state, unit.ownerId);
  if (spared === null) return null;
  const { range, lump } = purgeFigures();
  const perConvert = Math.max(1, Math.floor(RULES.religion.pressurePerConvert));
  const here = getTileAt(state.map, unit.col, unit.row);
  const cities: PurgeStrip[] = [];
  if (!here) return { range, lump, cities };
  const eye = tileHex(here);
  for (const city of state.cities) {
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    if (wrappedDistance(state.map, eye, tileHex(tile)) > range) continue;
    let unfollowed = 0;
    for (const religion of state.religions) {
      if (religion.id === spared) continue;
      // The same arithmetic `purgePressure` performs, read rather than done: the
      // deficit past the bank, divided by the convert price, capped by the
      // citizens there actually are to take off that congregation.
      const deficit = lump - (city.pressureBank?.[religion.id] ?? 0);
      if (deficit <= 0) continue;
      unfollowed += Math.min(
        Math.floor(deficit / perConvert),
        followerCount(city, religion.id),
      );
    }
    cities.push({ cityId: city.id, unfollowed });
  }
  return { range, lump, cities };
}

// --- the tide ---------------------------------------------------------------

/**
 * One holy site standing on the board, and whose faith it presses for.
 *
 * Derived from the ground every sweep and never stored: the site is an
 * *improvement*, so who it presses for is whoever owns the hex — which is what
 * makes a captured holy site change sides with the town around it, and what
 * makes pillaging one the single way to hurt a religion (`docs/religion-v2.md`).
 */
interface HolySite {
  col: number;
  row: number;
  religion: ReligionId;
}

/**
 * Every holy site on the board, in map order.
 *
 * **The tide's one source walk**, and it walks the *ground*: a site is wherever
 * the improvement stands, so an empire that raises a second one (batch F3) is
 * pressing from both the instant the stones go up, and there has never been a
 * register to keep in step. `Religion.holySite` is the seat of the faith and is
 * read by `religionFounder` alone — the tide does not ask it.
 *
 * **Hoisted for one sweep**, `zocField`'s and `tileOwnerField`'s bargain: the
 * spread phase asks once and hands the list to forty towns, where asking per
 * town would be forty passes over four thousand hexes. A caller with no list —
 * a panel asking about one city — gets a fresh one, which is correct and costs a
 * single pass.
 */
export function holySites(state: GameState): HolySite[] {
  const out: HolySite[] = [];
  if (state.religions.length === 0) return out;
  const owners = tileOwnerField(state);
  for (let index = 0; index < state.map.tiles.length; index++) {
    const tile = state.map.tiles[index]!;
    if (tile.improvement !== HOLY_SITE) continue;
    const owner = owners.at(index);
    if (owner === null) continue;
    const religion = foundedReligion(state, owner);
    if (!religion) continue;
    out.push({ col: tile.col, row: tile.row, religion: religion.id });
  }
  return out;
}

/**
 * One mission standing on the board, and the religion it presses (the ruling
 * of 2026-11-27). See `missionSites`.
 */
export interface MissionSite {
  col: number;
  row: number;
  religion: ReligionId;
}

/**
 * Every mission on the board, in map order. It is `holySites`' twin, and it is
 * hoisted for one sweep for the same reason.
 *
 * A mission presses the religion stored on its hex (`Tile.missionFaith`), not
 * the religion of whoever owns the hex: it stands on land no empire owns when
 * it is raised, and it keeps its builder's religion when an empire's borders
 * grow over it. A pillage razes the improvement and the religion with it, so
 * a damaged mission is not listed.
 */
export function missionSites(state: GameState): MissionSite[] {
  const out: MissionSite[] = [];
  if (state.religions.length === 0) return out;
  for (const tile of state.map.tiles) {
    if (tile.improvement !== MISSION) continue;
    const faith = tile.missionFaith;
    if (faith === undefined || state.religions[faith] === undefined) continue;
    out.push({ col: tile.col, row: tile.row, religion: faith });
  }
  return out;
}

/**
 * The cities joined to any of these towns by **road**, in `state.cities` order.
 * The start towns themselves are left out. Restored with pressure along roads
 * (the ruling of 2026-11-27); this is the fill the tide used before the ruling
 * of 2026-11-23 removed it, unchanged.
 *
 * A flood fill over paved hexes and the towns standing on them, asked when it
 * is wanted and never stored. Whose road it is does not matter, and whose
 * ground it crosses does not matter: belief walks every road. A town is where
 * a road ends: the fill reaches it, and goes on through it only when its own
 * hex is paved. So two networks meet at a town only if a road crosses its
 * centre.
 *
 * `admits` narrows the fill to hexes a reader may know about. The bots pass
 * their own explored hexes (`tideReach`, `src/ai/wants.ts`), so a road the seat
 * has never seen joins nothing. The tide passes nothing.
 */
export function roadJoinedCities(
  state: GameState,
  from: readonly City[],
  admits?: (tile: Tile) => boolean,
): City[] {
  const { map } = state;
  const cityAtIndex = new Map<number, City>();
  for (const city of state.cities) cityAtIndex.set(tileIndex(map, city.col, city.row), city);
  const seen = new Uint8Array(map.tiles.length);
  const starts = new Set<number>();
  const frontier: Tile[] = [];
  for (const town of from) {
    const start = getTileAt(map, town.col, town.row);
    if (!start) continue;
    const index = tileIndex(map, start.col, start.row);
    starts.add(town.id);
    if (seen[index] === 1) continue;
    seen[index] = 1;
    frontier.push(start);
  }
  const reached = new Set<number>();
  while (frontier.length > 0) {
    const tile = frontier.pop()!;
    for (const neighbour of neighborTiles(map, tileHex(tile))) {
      const index = tileIndex(map, neighbour.col, neighbour.row);
      if (seen[index] === 1) continue;
      const paved = neighbour.road !== undefined;
      const town = cityAtIndex.get(index);
      if (!paved && town === undefined) continue;
      if (admits !== undefined && !admits(neighbour)) continue;
      seen[index] = 1;
      // A town is where a road ends, not a hex a road runs through: the fill
      // stops at an unpaved gate rather than treating every town as a
      // junction onto whatever is paved on the other side of it. It is still
      // *reached*, which is the whole of what pressure asks.
      if (town !== undefined) {
        if (!starts.has(town.id)) reached.add(town.id);
        if (!paved) continue;
      }
      frontier.push(neighbour);
    }
  }
  // In `state.cities` order rather than fill order, because a fill's order is
  // an artefact of the frontier and an outcome may only depend on an order the
  // state carries. The sets are read for membership only.
  return state.cities.filter((city) => reached.has(city.id));
}

/**
 * The labels of the three source lines the ruling of 2026-11-27 added. They
 * are exported for the screens that draw the tide, so a chart that wants to
 * draw a mission's line finds it by its label: a mission's parts carry the
 * mission's hex as `from` (`explainPressureBySource`).
 */
export const CAPITAL_LINE = 'Capital';
export const ROAD_LINE = 'Road';
export const MISSION_LINE = 'Mission';

/** One labelled contribution to one religion's pull on one town. Rule 5, for a tide. */
export interface PressureLine {
  religion: ReligionId;
  /** Player-facing, and plain: "Holy site", "Trade route", "Altar". */
  source: string;
  /**
   * The faith this line presses, already what the bank receives. Whole, or a
   * quarter of a point when a road's part is in it (`quarterShareOf`).
   */
  amount: number;
}

/**
 * What every religion presses on this town this turn, as an ordered list whose
 * fold is the figure the bank receives.
 *
 * **The** reading of the tide (hard rule 5 at the scale of a faith), and it is
 * derived from the board with nothing stored but the missions' religions. The
 * sources, in the order the list prints them:
 *
 *   1. "Holy site": each holy site in reach;
 *   2. "Nearby city": each town in reach that follows the religion;
 *   3. "Capital": each following town in reach that is its owner's capital,
 *      at `capitalStrengthPercent` of a town's strength (the ruling of
 *      2026-11-27), in place of its "Nearby city" part;
 *   4. "Road": each following town joined to this one by road, at any
 *      distance (`roadJoinedCities`; restored by the same ruling), at
 *      `roadStrengthPercent` of a town's strength, in quarters of a point;
 *   5. "Trade route": each caravan from a following town;
 *   6. "Mission": each mission of the religion in reach, at
 *      `missionStrengthPercent` of a town's strength (the same ruling).
 *
 * A wonder that presses adds its own line, and the town's own share changes
 * the total last. Recomputed every turn by the `spreadReligion` phase and by
 * any surface that explains a banner.
 *
 * Two orderings are load-bearing and neither is negotiable. The **religions** are
 * walked in `state.religions` order, which is founding order, so a fold is the
 * same on every machine. The **town's two lines are last** within each religion,
 * because each is a percentage of everything above it: first "Resisted" (the
 * owner's cards on a rival, `rivalShare`), then "Altar". Each is taken once,
 * floored once, and carried as the *difference* it makes so that the list still
 * sums to the total (`explainUnitCost`'s discipline for the fourth time).
 *
 * `sites` is the hoisted sweep. Absent means "ask the board", which is what a
 * panel does and what a test does.
 */
export function explainPressure(
  state: GameState,
  city: City,
  sites: readonly HolySite[] = holySites(state),
  missions: readonly MissionSite[] = missionSites(state),
): PressureLine[] {
  return pressureWalk(state, city, sites, missions, null);
}

/**
 * One part of one religion's pressure on one town, with the town it comes
 * from. See `explainPressureBySource`.
 */
export interface PressureSourceLine extends PressureLine {
  /**
   * The town the pressure comes from: the town round a holy site or a
   * mission, a nearby town that follows the religion (a capital included), a
   * following town joined by road, the far end of a trade route, or the town
   * whose building presses. `null` for the town's own two lines ("Resisted"
   * and "Altar"), which change the town's whole total, and for a holy site or
   * a mission outside every town's borders, which is where a mission is raised.
   */
  fromCityId: number | null;
  /**
   * The hex the pressure comes from: the source town's, or the holy site's or
   * the mission's own hex. `null` for the town's own two lines. A chart draws
   * a mission's line from here, because a mission has no town.
   */
  from: { col: number; row: number } | null;
}

/**
 * What every religion presses on this town this turn, **split by the town it
 * comes from**: the Faith sheet's Spread tab draws one line from each source
 * town, and a line's parts are these.
 *
 * The same walk as `explainPressure` (`pressureWalk`), so the two cannot
 * disagree: for each religion the fold of these parts
 * (`foldPressureBySource`) is the fold of `explainPressure`'s lines, which is
 * what `spreadReligion` banks for that town and religion (`pressureTotals`).
 * A kind of source that `explainPressure` leaves out (its sum is nothing) is
 * left out here too, part by part. The town's own two lines come last, as
 * there, with no source town.
 *
 * Pure, and it changes no rule: the tide still asks `explainPressure`.
 */
export function explainPressureBySource(
  state: GameState,
  city: City,
  sites: readonly HolySite[] = holySites(state),
  missions: readonly MissionSite[] = missionSites(state),
): PressureSourceLine[] {
  const parts: PressureSourceLine[] = [];
  pressureWalk(state, city, sites, missions, parts);
  return parts;
}

/**
 * The one sum of `explainPressureBySource`'s parts for one religion, floored
 * at zero as `pressureTotals` floors it.
 */
export function foldPressureBySource(lines: readonly PressureLine[], religion: ReligionId): number {
  let total = 0;
  for (const line of lines) if (line.religion === religion) total += line.amount;
  return Math.max(0, total);
}

/**
 * The walk both readings of the tide share. It returns `explainPressure`'s
 * lines; when `parts` is given it also writes each line's parts there, one for
 * each source (a holy site, a town, a road, a route, a mission, a building),
 * with the town and the hex each comes from. A kind whose sum `say` drops
 * (nothing, or less) has its parts taken back, so the parts always fold to the
 * lines.
 */
function pressureWalk(
  state: GameState,
  city: City,
  sites: readonly HolySite[],
  missions: readonly MissionSite[],
  parts: PressureSourceLine[] | null,
): PressureLine[] {
  const lines: PressureLine[] = [];
  if (state.religions.length === 0) return lines;
  const rules = RULES.religion;
  const here = getTileAt(state.map, city.col, city.row);
  if (!here) return lines;
  const eye = tileHex(here);
  // What the town holds (`townHoldsBuilding`, Expansionist batch E12). Asked
  // once for the town rather than once for each religion.
  const hasAltar = townHoldsBuilding(state, city, ALTAR);
  // Every empire's capital, asked once for the town (the ruling of
  // 2026-11-27). Read for membership only.
  const capitals = new Set<number>();
  for (const player of state.players) {
    const seat = capitalCityOf(state, player.id);
    if (seat) capitals.add(seat.id);
  }
  // One fill for the whole town rather than one per religion: which towns this
  // one is joined to by road is a fact about the board, not about a faith. The
  // fill reaches nothing when no paved hex touches the town, so it is skipped
  // then, which is most towns early in a game.
  const paved = neighborTiles(state.map, eye).some((tile) => tile.road !== undefined);
  const byRoad = paved ? roadJoinedCities(state, [city]) : [];

  for (const religion of state.religions) {
    // **The tide is bent by whoever holds the seat**, not by whoever first
    // raised it (the 2026-08-28 ruling): the enhancer pool pays the holy city's
    // owner, so the pressure rules it carries — and the wonders that press —
    // are asked of `religionFounder`. A conqueror who takes a holy city takes
    // the reach of its faith with the stones.
    const founder = religionFounder(state, religion);
    const rule = (id: PressureRuleId, base: number): number =>
      base + cardPressureRule(state, founder, id);
    const before = lines.length;
    // Where this kind's parts start, so `say` can take them back.
    let mark = parts?.length ?? 0;
    const say = (source: string, amount: number): void => {
      if (amount > 0) lines.push({ religion: religion.id, source, amount });
      else if (parts !== null) parts.length = mark;
      mark = parts?.length ?? 0;
    };
    const part = (source: string, amount: number, fromCityId: number | null, from: { col: number; row: number }): void => {
      parts?.push({ religion: religion.id, source, amount, fromCityId, from });
    };

    // **The anchor.** A site is the strongest thing on the board and the only
    // one a rival can take away.
    const siteRange = rule('siteRange', rules.siteRange);
    const siteStrength = rule('siteStrength', rules.siteStrength);
    let fromSites = 0;
    for (const site of sites) {
      if (site.religion !== religion.id) continue;
      const tile = getTileAt(state.map, site.col, site.row);
      if (!tile) continue;
      if (wrappedDistance(state.map, eye, tileHex(tile)) > siteRange) continue;
      fromSites += siteStrength;
      if (parts !== null) {
        part('Holy site', siteStrength, tileOwnerCityId(state, site.col, site.row), { col: site.col, row: site.row });
      }
    }
    say('Holy site', fromSites);

    // **The slow tide**, and the caravan's other cargo. A following city is a
    // source; whose it is does not matter, which is what makes a faith spread
    // through a rival's realm without anybody marching.
    const cityRange = rule('cityRange', rules.cityRange);
    const cityStrength = rule('cityStrength', rules.cityStrength);
    let fromCities = 0;
    // **A capital presses twice** (the ruling of 2026-11-27): a following
    // capital in reach is its own line, "Capital", at `capitalStrengthPercent`
    // of a town's strength, and it is not counted again as a nearby city.
    // Gathered here and walked below, so each kind's parts stay together.
    const capitalsInReach: City[] = [];
    for (const other of state.cities) {
      if (other.id === city.id) continue;
      if (cityReligion(other) !== religion.id) continue;
      const tile = getTileAt(state.map, other.col, other.row);
      if (!tile) continue;
      if (wrappedDistance(state.map, eye, tileHex(tile)) > cityRange) continue;
      if (capitals.has(other.id)) {
        capitalsInReach.push(other);
        continue;
      }
      fromCities += cityStrength;
      if (parts !== null) part('Nearby city', cityStrength, other.id, { col: other.col, row: other.row });
    }
    say('Nearby city', fromCities);

    const capitalStrength = shareOf(cityStrength, rules.capitalStrengthPercent);
    let fromCapitals = 0;
    for (const seat of capitalsInReach) {
      fromCapitals += capitalStrength;
      if (parts !== null) part(CAPITAL_LINE, capitalStrength, seat.id, { col: seat.col, row: seat.row });
    }
    say(CAPITAL_LINE, fromCapitals);

    // **Along the roads**, restored by the ruling of 2026-11-27: every
    // following town joined to this one by road presses, at any distance and
    // on top of any line above, a quarter of a town's strength
    // (`roadStrengthPercent`; a town's full strength with The Long Road). In
    // quarters of a point, so one road presses something (`quarterShareOf`).
    const roadPercent = rule('roadStrengthPercent', rules.roadStrengthPercent);
    const roadStrength = quarterShareOf(cityStrength, roadPercent);
    let fromRoads = 0;
    for (const other of byRoad) {
      if (cityReligion(other) !== religion.id) continue;
      fromRoads += roadStrength;
      if (parts !== null) part(ROAD_LINE, roadStrength, other.id, { col: other.col, row: other.row });
    }
    say(ROAD_LINE, fromRoads);

    const routeStrength = rule('routeStrength', rules.routeStrength);
    const bothWays = rule('routeBothWays', 0) > 0;
    let fromRoutes = 0;
    for (const unit of state.units) {
      const route = unit.trade;
      if (route === undefined) continue;
      const partner =
        route.to === city.id ? route.from : bothWays && route.from === city.id ? route.to : null;
      if (partner === null) continue;
      const origin = state.cities.find((town) => town.id === partner);
      if (!origin || cityReligion(origin) !== religion.id) continue;
      fromRoutes += routeStrength;
      if (parts !== null) part('Trade route', routeStrength, origin.id, { col: origin.col, row: origin.row });
    }
    say('Trade route', fromRoutes);

    // **The missions** (the ruling of 2026-11-27): each mission of this
    // religion within `missionRange` presses `missionStrengthPercent` of a
    // town's strength. Its part comes from the mission's own hex, and from the
    // town that holds the hex when an empire's borders have grown over it.
    const missionStrength = shareOf(cityStrength, rules.missionStrengthPercent);
    let fromMissions = 0;
    for (const mission of missions) {
      if (mission.religion !== religion.id) continue;
      const tile = getTileAt(state.map, mission.col, mission.row);
      if (!tile) continue;
      if (wrappedDistance(state.map, eye, tileHex(tile)) > rules.missionRange) continue;
      fromMissions += missionStrength;
      if (parts !== null) {
        part(MISSION_LINE, missionStrength, tileOwnerCityId(state, mission.col, mission.row), {
          col: mission.col,
          row: mission.row,
        });
      }
    }
    say(MISSION_LINE, fromMissions);

    // There is no proclamation line, and the absence is the 2026-08-28 ruling
    // rather than an omission: a faith bomb is a **lump** banked at the moment
    // it is made (`pressLump`), not a source that presses every turn until it
    // fades. The tide is the standing world; a bomb is an event.

    // The stones. `cardPressureSources` keeps the town each one presses from,
    // which is what `liveEffects` deliberately forgets.
    let fromWonders = 0;
    for (const source of cardPressureSources(state, founder)) {
      const tile = getTileAt(state.map, source.city.col, source.city.row);
      if (!tile) continue;
      if (wrappedDistance(state.map, eye, tileHex(tile)) > source.range) continue;
      fromWonders += source.amount;
      if (parts !== null) part('Wonder', source.amount, source.city.id, { col: source.city.col, row: source.city.row });
    }
    say('Wonder', fromWonders);

    // **What the town lets through**, last. Two lines, each carried as a
    // difference so the list still sums to the total, and in the order
    // `templeShare` takes them:
    //   1. "Resisted": the town owner's cards on a rival religion
    //      (`rivalShare`; the belief Inquisition and the Order The Holy
    //      Inquisition on every line, The Consistory on the three lines that
    //      reach far). No temple is needed (the user's ruling of 2026-11-23,
    //      "Follow-ups to the eight simpler rules").
    //   2. "Altar": an Altar doubles the faith the town already keeps. Other
    //      religions press at full strength (the user's ruling of 2026-11-23).
    // These are the same steps a proclamation's lump goes through
    // (`templeShare`), so a slow tide and a bomb are treated the same way.
    let subtotal = 0;
    for (let i = before; i < lines.length; i++) subtotal += lines[i]!.amount;
    if (subtotal === 0) continue;
    // The part of the subtotal each far-reaching kind of line brought, for a
    // card that weakens only those (`CardPressureRuleEffect.sources`).
    const far: FarPressure = { road: fromRoads, route: fromRoutes, mission: fromMissions };
    const resisted = rivalShare(state, city, religion, subtotal, far);
    if (resisted !== subtotal) {
      lines.push({ religion: religion.id, source: RESISTED_LINE, amount: resisted - subtotal });
      parts?.push({ religion: religion.id, source: RESISTED_LINE, amount: resisted - subtotal, fromCityId: null, from: null });
    }
    if (!hasAltar) continue;
    const after = templeShare(state, city, religion, subtotal, founder, far);
    if (after !== resisted) {
      lines.push({ religion: religion.id, source: ALTAR_LINE, amount: after - resisted });
      parts?.push({ religion: religion.id, source: ALTAR_LINE, amount: after - resisted, fromCityId: null, from: null });
    }
  }
  return lines;
}

/**
 * The building a town defends its faith with. Named once, read twice. It was
 * the Temple row until 2026-12-21, when the row was renamed the Altar and a new
 * Temple row was added in age 3 (`docs/plans/town-buildings-2026-12-21.md`).
 * The new Temple does not carry this rule.
 */
const ALTAR: BuildingId = 'altar';

/**
 * The labels of the two lines `explainPressure` adds for what the town itself
 * does to the pressure. A seat that cannot see the town does not know either
 * fact, so the faith hover drops both lines from a remembered reading
 * (`faithHover.ts`).
 */
export const RESISTED_LINE = 'Resisted';
export const ALTAR_LINE = 'Altar';

/**
 * The fold of `explainPressure`, by religion id — one entry per religion in
 * founding order, and zero for the ones pressing nothing.
 *
 * A plain array indexed by id, because an id *is* an index into
 * `state.religions` and a sweep already holds the address. Totals are floored at
 * zero: a card may cut a faith's pull, never turn it into a push.
 */
export function pressureTotals(
  state: GameState,
  city: City,
  sites?: readonly HolySite[],
  missions?: readonly MissionSite[],
): number[] {
  const totals = new Array<number>(state.religions.length).fill(0);
  for (const line of explainPressure(state, city, sites, missions)) {
    totals[line.religion] = (totals[line.religion] ?? 0) + line.amount;
  }
  for (let i = 0; i < totals.length; i++) totals[i] = Math.max(0, totals[i]!);
  return totals;
}

// --- the converter, shared by the phase and the bomb -------------------------

/**
 * Turns up to `count` citizens onto one religion, and answers how many actually
 * turned.
 *
 * `convertCitizen`'s loop, written once. The order is that function's docblock
 * and the whole of the rule — **the unconverted first, then the religion with
 * the fewest followers, ties by id** — and it stops the moment there is nobody
 * left to turn, which is only when the town already follows this faith to a
 * citizen.
 */
function convertCitizens(
  city: City,
  religion: ReligionId,
  order: readonly ReligionId[],
  count: number,
): number {
  let turned = 0;
  while (turned < count) {
    if (!convertCitizen(city, religion, order)) break;
    turned += 1;
  }
  return turned;
}

/**
 * Writes down a **foreign town this faith has just turned for the first time** —
 * The Living Hymnal's verses (batch D2c, `FirstKind`'s `conversion`).
 *
 * Said by `bankPressure`'s two callers rather than by `bankPressure` itself, and
 * that is the same split the announcement beside it takes: the converter is
 * deliberately free of the state, because the tide's towns are pure `City`. One
 * implementation, two call sites — `assignCitizens`' own arrangement.
 *
 * Three clauses, and each is a decision:
 *
 *   · **a town turns once**, when the majority first lands on this faith. The
 *     comparison is against the banner the town flew a line ago, so a town that
 *     was already following writes nothing however many more citizens turn;
 *   · **foreign means not the founder's**, asked at the moment it happened and
 *     never re-derived. A town converted while it was somebody else's and taken
 *     a decade later is still a verse this faith wrote first, which is the only
 *     reading under which the count cannot fall;
 *   · **pay follows the stones.** The record is the *founder's* —
 *     `religionFounder`, the holder of the holy site — so a conqueror who takes
 *     the first seat takes the hymnal with it, exactly as he takes every other
 *     founder-side payment.
 *
 * **It also queues the `townConverted` moment** (Devotion batch DV6, feature
 * F; the triage's readings 3 and 4). The moment is not paid here, because
 * this runs inside a pressing: a lump paid now would change towns that the
 * same sweep has not reached yet. So the town goes on the pressing's queue,
 * and the pressing pays the queue when it ends (`drainConversions`).
 *
 * A town queues the moment at most once a turn for each religion. The limit
 * is an absolute turn stamp on the town (`City.convertedOn`), compared with
 * `state.turn` and never counted down. It is what makes a chain of moments
 * end: two empires whose lumps turn the same towns back and forth can turn
 * each town to each religion once a turn, and no more.
 *
 * **The `foreignCityConverted` tally reads the same stamp** (tidy batch Z1).
 * It counts a town at most once a turn for each religion, so The Mission's
 * goal cannot be met by one town a Pentecost chain turns twice. The
 * first-of-a-kind record is not limited by the stamp; it can only be written
 * once a town anyway.
 */
function noteFirstConversion(
  state: GameState,
  city: City,
  religion: Religion,
  before: ReligionId | null,
  queue: PendingConversion[],
): void {
  if (before === religion.id) return;
  if (cityReligion(city) !== religion.id) return;
  const founder = religionFounder(state, religion);
  if (city.ownerId === founder) return;
  const first = markFirst(state, founder, 'conversion', firstKey(city.id));
  if (city.convertedOn?.[religion.id] === state.turn) return;
  city.convertedOn = { ...city.convertedOn, [religion.id]: state.turn };
  // Not only the first conversion: The Mission counts towns turned while it is
  // seated, and a town won back on a later turn counts again. But at most once
  // a turn for each religion, read off the moment's own stamp just written
  // (tidy batch Z1): a town that a Pentecost chain turns, turns away and turns
  // again in one turn counts once.
  recordScalingOccasion(state, founder, 'foreignCityConverted');
  queue.push({
    payee: founder,
    cityId: city.id,
    religion: religion.id,
    population: city.population,
    first,
  });
}

/**
 * One foreign town that has just turned to a religion, waiting for its
 * `townConverted` moment (Devotion batch DV6). Every figure is read at the
 * moment the town turned, because that is the moment the occasion is about.
 * Exported only because `pressLump` names it; nothing outside this module
 * makes one.
 */
interface PendingConversion {
  /** The empire the religion pays (`religionFounder`) when the town turned. */
  payee: number;
  cityId: number;
  religion: ReligionId;
  /** The town's citizens when it turned. */
  population: number;
  /**
   * True when this was the first time the town turned to the payee's faith:
   * the answer the `conversion` first-of-a-kind record gave at the seam.
   */
  first: boolean;
}

/**
 * Pays the `townConverted` moment for every town in the queue, in queue order
 * (Devotion batch DV6, feature F; the triage's readings 3, 4 and 25).
 *
 * Called where each pressing ends: at the end of the tide's sweep
 * (`spreadReligion`), and at the end of a lump that is a pressing of its own
 * (`pressLump` with no queue handed in). The queue is in the order the towns
 * turned, which is the sweep order of the pressing, so a replay pays it in
 * the same order.
 *
 * **A lump paid at the moment joins the same chain.** Pentecost's grant is a
 * lump, and the presser this function hands `payWindfallGrants` presses it
 * with this queue, so a town that lump turns is added to the end of the queue
 * and paid in its turn. The loop reads the queue's length on every step, so
 * it pays those towns too. It is one of the four callers of `pressLump`, and
 * the pin in `test/sim/religion.test.ts` names it.
 *
 * **The chain always ends.** A town is queued at most once a turn for each
 * religion (`noteFirstConversion`, by the stamp on the town), nothing a moment
 * pays founds a town or a religion, so the queue holds at most one entry for
 * each pair of town and religion, and every entry is paid once.
 *
 * Each religion the payee is paid by is pressed, in founding order
 * (`heldReligions`), as the battle and founding pressers do (reading 25). The
 * lump is a grant's figure and not a proclamation, so cards that change a
 * proclamation do not change it. A payout with nothing in it is skipped, and
 * the wild is never paid. Food and hammers settle in the towns they land in,
 * and culture and science at once, as every windfall's do.
 */
function drainConversions(state: GameState, queue: PendingConversion[]): void {
  for (let next = 0; next < queue.length; next += 1) {
    const turned = queue[next]!;
    const player = playerById(state, turned.payee);
    const city = cityById(state, turned.cityId);
    if (!player || player.barbarian || !city) continue;
    const facts: WindfallOccasionFacts = {
      townId: turned.cityId,
      population: turned.population,
      ...(turned.first ? { firsts: ['conversion' as const] } : {}),
    };
    const payout = windfallPayout(state, player.id, 'townConverted', 0, 0, facts);
    if (windfallPayoutIsEmpty(payout) && payout.pressure.length === 0) continue;
    const press = (amount: number, range: number, where: { col: number; row: number }): void => {
      for (const religion of heldReligions(state, player.id)) {
        pressLump(state, religion, where, range, amount, queue);
      }
    };
    const at = { col: city.col, row: city.row };
    for (const town of payWindfallGrants(state, player, payout, at, undefined, press)) {
      if (!settleGrowthWindfall(state, town)) settleProductionWindfall(state, town);
    }
    settleCultureWindfall(state, player);
    settleResearchWindfall(state, player);
  }
}

/**
 * Banks one figure of pressure on one town for one religion and turns whoever it
 * pays for. Answers how many citizens turned.
 *
 * **The one converter, and there are exactly two callers**: `spreadReligion`,
 * once per religion per town per turn, and `pressLump`, once when a prophet or
 * an augur speaks. Writing it twice is how a bomb and a tide come to disagree
 * about what ten banked faith buys, and a source-reading test in
 * `test/sim/religion.test.ts` pins the pair — the same discipline
 * `assignCitizens` keeps for its two callers.
 *
 * Two properties are load-bearing and both were the phase's before they were
 * shared:
 *
 *   · **the remainder carries**, exactly as a food basket's does, so a town
 *     nine faith short is nine faith along next turn;
 *   · **the bank is capped just below the next convert** when there was nobody
 *     left to turn. A stored surplus would be a town that re-converts the
 *     instant a rival takes one citizen back.
 *
 * The key is **deleted** when a religion's bank empties, and the bank itself
 * when the last key goes, so a town nothing presses on serialises exactly like
 * one from before any of this existed. That bookkeeping is `writeBank`, which
 * the Purge shares — see `purgePressure`.
 *
 * The **inquisitor's Purge is deliberately not a third caller here** (Entry
 * LVIII). It is the mirror act, and folding it in as a signed `amount` would
 * have been two functions sharing a name: the carry, the cap and the convert
 * loop all read the wrong way round under a negative lump. What the two acts
 * genuinely share is the bank's bookkeeping, and that is what they share.
 */
function bankPressure(
  city: City,
  religion: ReligionId,
  order: readonly ReligionId[],
  amount: number,
  perConvert: number,
): number {
  const banked = (city.pressureBank?.[religion] ?? 0) + amount;
  const wanted = Math.floor(banked / perConvert);
  const turned = convertCitizens(city, religion, order, wanted);
  writeBank(city, religion, turned < wanted ? perConvert - 1 : banked - turned * perConvert);
  return turned;
}

/**
 * Writes one religion's banked pressure on one town — **the one place
 * `City.pressureBank` is shaped**, and the whole of what the tide and the Purge
 * share.
 *
 * The key is deleted when a religion's bank empties and the bank itself when the
 * last key goes, so a town nothing presses on serialises exactly like one from
 * before any of this existed. Floored at zero: a bank is a count of faith
 * *toward* a convert, and a negative one would be a debt no rule reads.
 */
function writeBank(city: City, religion: ReligionId, left: number): void {
  const bank = city.pressureBank ?? {};
  if (left > 0) bank[religion] = left;
  else delete bank[religion];
  if (Object.keys(bank).length > 0) city.pressureBank = bank;
  else delete city.pressureBank;
}

/**
 * Takes one lump of banked pressure away from one religion on one town, and
 * turns back whoever the deficit reaches. Answers how many citizens stopped
 * following.
 *
 * `bankPressure`'s mirror and the Purge's whole arithmetic (Entry LVIII, The
 * Holy Office). Said in the order it happens: the lump comes off the bank; if
 * the bank covered it there is nothing more to do, and if it did not, every
 * `pressurePerConvert` of the **deficit** takes one citizen off that
 * congregation and leaves them following nothing at all.
 *
 * Three rules, each a decision rather than an accident:
 *
 *   · **The citizen goes to nobody, not to the purger's faith.** An inquisitor
 *     unmakes belief; it does not preach. That is what keeps the Purge and the
 *     Preaching two different verbs — one clears the ground, the other takes it
 *     — and it is why the Holy Office is worth marching *before* a prophet
 *     rather than instead of one.
 *   · **The remainder does not carry.** A purge is an event, exactly as a
 *     proclamation is: nothing is left standing on the board when it returns,
 *     and a negative bank would be a debt every other reader would have to learn
 *     about. The bank is simply emptied.
 *   · **The spared faith is never touched**, which is the caller's loop rather
 *     than a clause here — this function is told one religion and strips it.
 */
function purgePressure(
  city: City,
  religion: ReligionId,
  lump: number,
  perConvert: number,
): number {
  const banked = (city.pressureBank?.[religion] ?? 0) - lump;
  if (banked >= 0) {
    writeBank(city, religion, banked);
    return 0;
  }
  writeBank(city, religion, 0);
  const wanted = Math.floor(-banked / perConvert);
  let turned = 0;
  while (turned < wanted && unconvertCitizen(city, religion)) turned += 1;
  return turned;
}

/**
 * What one town's Temple lets through of one figure of one religion's pressure.
 *
 * **The** temple rule. The per-turn tide applies it in `explainPressure` and a
 * proclamation applies it in `pressLump`, so a temple treats both the same way
 * (user, 2026-08-28: "the temple rule applied … so a temple resists the bomb").
 *
 * A Temple doubles the faith its town already keeps (`templeOwnPercent`, whole
 * percentage points, floored once), shifted by the pressure rules of **whoever
 * holds the seat** of that faith (`religionFounder`). Every other religion gets
 * its figure back at full strength: the user's ruling of 2026-11-23 removed the
 * rival half of the rule ("lets remove the temples' 75% to rival strength").
 * The owner's own cards may still weaken a rival first (`rivalShare`), in every
 * town of the owner's, with or without a Temple.
 *
 * A town with no Temple and no such card gets its figure back untouched, which
 * is why callers do not ask whether there is one. `explainPressure` prints the
 * two steps as two lines: `rivalShare` alone, then the rest of this figure.
 */
export function templeShare(
  state: GameState,
  city: City,
  religion: Religion,
  amount: number,
  founder: number = religionFounder(state, religion),
  far?: FarPressure,
): number {
  const shielded = rivalShare(state, city, religion, amount, far);
  // What the town holds (`townHoldsBuilding`, Expansionist batch E12).
  if (!townHoldsBuilding(state, city, ALTAR)) return shielded;
  if (cityReligion(city) !== religion.id) return shielded;
  const percent =
    RULES.religion.templeOwnPercent + cardPressureRule(state, founder, 'templeOwnPercent');
  return Math.max(0, Math.floor((shielded * Math.max(0, percent)) / 100));
}

/**
 * The part of one religion's pressure on one town that came by each kind of
 * line that reaches far: roads, trade routes and missions. Each is part of the
 * `amount` handed beside it. A lump has none of these.
 */
type FarPressure = Readonly<Record<PressureSourceKind, number>>;

/**
 * What the town's **owner's** cards let through of a rival religion's pressure
 * (`rivalPressurePercent`). A religion the owner is paid by (`heldReligions`)
 * is not a rival and passes untouched; so does everything when no card speaks.
 *
 * **How the defences stack.** Every row's percentage adds, as any two rows of
 * one rule do:
 *
 *   - a row for every line (`cardRivalPressurePercent`): the belief
 *     Inquisition's −30, the Order The Holy Inquisition's −80, and the retired
 *     The Peace of God's −100;
 *   - a row for some kinds of line (`cardRivalPressureBySource`): The
 *     Consistory's −50 on roads, trade routes and missions. Its figure is
 *     added to the all-line figure for the part of `amount` that came by
 *     those lines (`far`), and only for that part.
 *
 * So with Inquisition and The Consistory a road presses at 20% (−80), and
 * with The Holy Inquisition and The Consistory at nothing (−130, floored).
 * Each part's percentage is floored at nothing, so a cut never turns into a
 * push. The parts are summed and the result floored to a whole point once.
 * Applied before the temple, so the two multiply.
 */
function rivalShare(
  state: GameState,
  city: City,
  religion: Religion,
  amount: number,
  far?: FarPressure,
): number {
  const percent = cardRivalPressurePercent(state, city);
  const bySource = far === undefined ? {} : cardRivalPressureBySource(state, city);
  const narrow = PRESSURE_SOURCE_KINDS.some((kind) => (bySource[kind] ?? 0) !== 0 && (far?.[kind] ?? 0) > 0);
  if (percent === 0 && !narrow) return amount;
  if (heldReligions(state, city.ownerId).some((held) => held.id === religion.id)) return amount;
  // In hundredths of a point: each part at its own percentage, then the rest
  // of the amount at the all-line percentage.
  let kept = 0;
  let rest = amount;
  for (const kind of PRESSURE_SOURCE_KINDS) {
    const part = far?.[kind] ?? 0;
    if (part <= 0) continue;
    kept += part * Math.max(0, 100 + percent + (bySource[kind] ?? 0));
    rest -= part;
  }
  kept += rest * Math.max(0, 100 + percent);
  return Math.max(0, Math.floor(kept / 100));
}

/** One town a proclamation reaches, and the figure it will actually bank there. */
interface LumpTarget {
  city: City;
  /** The lump after this town's Temple has had its say. See `templeShare`. */
  pressed: number;
}

/**
 * Every town within `range` of a proclamation, in `state.cities` order, each
 * with the figure the temple lets through.
 *
 * **Every** town, not every town of the speaker's — a bomb aimed at a rival's
 * capital is the whole reason the verb exists — and in the order the state
 * carries rather than in distance order, because an outcome may only depend on
 * an order a replay reproduces.
 *
 * Hoisted so `pressLump` and `proclaimPreview` walk the board by the same rule.
 */
function lumpTargets(
  state: GameState,
  religion: Religion,
  at: { col: number; row: number },
  range: number,
  lump: number,
  speaker?: number,
): LumpTarget[] {
  const out: LumpTarget[] = [];
  const here = getTileAt(state.map, at.col, at.row);
  if (!here) return out;
  const eye = tileHex(here);
  const foreignPercent = speaker === undefined ? 0 : cardPressureRule(state, speaker, 'foreignBombPercent');
  const founder = religionFounder(state, religion);
  for (const city of state.cities) {
    const tile = getTileAt(state.map, city.col, city.row);
    if (!tile) continue;
    if (wrappedDistance(state.map, eye, tileHex(tile)) > range) continue;
    const amount = city.ownerId === speaker ? lump : Math.floor(lump * (1 + foreignPercent / 100));
    out.push({ city, pressed: templeShare(state, city, religion, amount, founder) });
  }
  return out;
}

/**
 * The one town a majority lump reaches (batch DT14, The Ribats; S17): the town on
 * the hex, with the figure that turns just enough of its citizens.
 *
 * The figure is the price of the citizens this religion still needs, less what the
 * town has banked toward it, so `bankPressure` turns exactly that many and leaves
 * this religion's bank empty. It does not go through `templeShare`: the user's
 * ruling is that the town converts "however much pressure others held". A town that
 * already follows this religion is pressed nothing. An empty hex is no target.
 */
function majorityTarget(
  state: GameState,
  religion: Religion,
  at: { col: number; row: number },
  perConvert: number,
): LumpTarget[] {
  const city = cityAt(state, at.col, at.row);
  if (!city) return [];
  const needed = Math.floor(city.population / 2) + 1 - followerCount(city, religion.id);
  const banked = city.pressureBank?.[religion.id] ?? 0;
  return [{ city, pressed: Math.max(0, perConvert * needed - banked) }];
}

/** One town a proclamation landed on. See `ProclamationReport`. */
interface ProclamationConversion {
  cityId: number;
  /** Citizens that turned this instant. Zero for a town the lump did not turn. */
  converted: number;
  /** True when the town follows the proclaimed faith now the dust has settled. */
  nowFollows: boolean;
}

/**
 * What a proclamation did, for the announcement — `CommandResult.proclaimed`.
 *
 * `arrivals`' argument in a third currency: it is a **difference** that stops
 * existing the instant the command returns. By then the citizens have turned,
 * the banks hold their remainders and nothing on the board says which towns a
 * prophet had just spoken to — a diff of two states could not tell a bomb's
 * six converts from a turn of ordinary tide.
 *
 * Every town in range is listed, including the ones where nobody turned,
 * because "Nippur resisted" is exactly the news a player who spent a whole
 * prophet's charge needs.
 */
export interface ProclamationReport {
  religionId: ReligionId;
  cities: ProclamationConversion[];
}

/**
 * Presses one lump of faith on every town in range, and turns whoever it pays
 * for — **the faith bomb, and the augur's Preaching out of a smaller purse**.
 *
 * The user's ruling of 2026-08-28, said in the order it happens: the lump is
 * *banked* (so a town already part-way to a convert gets the benefit of what it
 * had), the **temple** takes its share on the way in (`templeShare`), and the
 * phase's **own converter** runs on the spot (`bankPressure`) so a town may flip
 * this instant. Nothing is left standing afterwards — that is the difference
 * between this charge and a holy site, and the difference is the decision.
 *
 * `refreshCityDerived` for every town that turned a citizen, because a town's
 * banner is a fact about what its citizens are worth: follower beliefs apply
 * city-locally (`liveCityEffects`), so a conversion at noon changes the panel
 * before the turn ends. The register's rule, and this is entry 14 on it. It is
 * asked of **foreign** towns too — a bomb is aimed at somebody else's — which is
 * fine because the helper is idempotent and derived and the phase recomputes it.
 *
 * **A lump is a pressing, and a pressing pays its conversion moments when it
 * ends** (Devotion batch DV6, the triage's reading 4). With no `queue` handed
 * in, this lump is a pressing of its own: it collects the foreign towns it
 * turns and pays their `townConverted` moments after its last town
 * (`drainConversions`), before it returns. A proclamation, a battle rider's
 * lump and a founding's lump all call it that way. A lump that a moment pays
 * (Pentecost) is handed the queue of the chain it belongs to, so the towns it
 * turns join that queue and this call pays nothing itself.
 *
 * The report's `nowFollows` is read after the moments are paid, so it says
 * where each town stands when the whole pressing is over.
 *
 * **`majority`** (batch DT14, The Ribats) replaces the targets: `range` and `lump`
 * are not read, and `majorityTarget` gives the one town and its figure. The town
 * still turns through `bankPressure`, so a town's religion stays derived from who
 * follows it.
 */
export function pressLump(
  state: GameState,
  religion: Religion,
  at: { col: number; row: number },
  range: number,
  lump: number,
  queue?: PendingConversion[],
  majority?: true,
  speaker?: number,
): ProclamationReport {
  const order = state.religions.map((one) => one.id);
  const perConvert = Math.max(1, Math.floor(RULES.religion.pressurePerConvert));
  const turned = queue ?? [];
  const landed: { city: City; converted: number }[] = [];
  const targets =
    majority === true
      ? majorityTarget(state, religion, at, perConvert)
      : lumpTargets(state, religion, at, range, lump, speaker);
  for (const { city, pressed } of targets) {
    const before = cityReligion(city);
    const converted = bankPressure(city, religion.id, order, pressed, perConvert);
    noteFirstConversion(state, city, religion, before, turned);
    // **A convert can change what a town believes** (batch M3, `slate.ts`), and
    // a follower belief reaches `cityLocalEffects` in every town that follows,
    // which `cardBuildingHappiness` folds. Announced where the citizens turn —
    // `bankPressure` itself is deliberately free of the state (it is shared with
    // the tide, whose towns are pure `City`), so the two callers say it.
    if (converted > 0) {
      bumpEconomy(state);
      refreshCityDerived(state, city);
    }
    landed.push({ city, converted });
  }
  if (queue === undefined) drainConversions(state, turned);
  const cities: ProclamationConversion[] = landed.map(({ city, converted }) => ({
    cityId: city.id,
    converted,
    nowFollows: cityReligion(city) === religion.id,
  }));
  return { religionId: religion.id, cities };
}

/**
 * The tide, run for one turn — **one of two writers of `City.followers`** and of
 * `City.pressureBank`.
 *
 * The phase sits **before `collectYields`** and that is a rules decision like
 * every other position in the pipeline: a town that changes its banner this turn
 * pays its new majority's founder *this* turn, rather than a turn late. It is
 * also why the phase is early enough that nothing has yet been banked out of the
 * world it is about to change.
 *
 * Two things happen, per town in `state.cities` order and per religion in
 * founding order: **the bank fills** with every religion's pressure folded off
 * the board, and **citizens turn** — both through `bankPressure`, which is the
 * converter a proclamation also runs so the two can never disagree about what
 * ten banked faith buys. Its docblock carries the carry-and-cap rules.
 *
 * There is no broom any more, and the *absence* is the 2026-08-28 ruling: a
 * proclamation is a lump paid the instant it is made (`pressLump`), so there is
 * nothing standing on the board with an expiry to sweep. The one phase in this
 * module that still sweeps is `pruneTimedEffects`, over rites.
 *
 * **The tide is one pressing** (Devotion batch DV6, the triage's reading 4).
 * The foreign towns it turns are queued in sweep order (town, then religion),
 * and their `townConverted` moments are paid after the last town has moved
 * (`drainConversions`), so a lump paid at a moment never changes a town the
 * sweep has not reached. Every town has been measured and moved by then, so
 * the rule above, that every town moves against the same board, still holds.
 */
export function spreadReligion(state: GameState): void {
  if (state.religions.length === 0) return;
  const order = state.religions.map((religion) => religion.id);
  const perConvert = Math.max(1, Math.floor(RULES.religion.pressurePerConvert));
  const sites = holySites(state);
  const missions = missionSites(state);
  const turned: PendingConversion[] = [];
  // **Every town is measured against the same board, and then every town is
  // moved.** Two passes rather than one, and it is the pipeline's own rule read
  // at the scale of a phase (`turn.ts`: "a rule is applied to the empire, not to
  // a city, so no city can ever be a turn ahead of its neighbour because it was
  // founded first"). A single pass would have let a town that converted early in
  // `state.cities` order press on its neighbour *in the same turn* — deterministic,
  // but a tide that runs faster along founding order than against it.
  const measured = state.cities.map((city) => pressureTotals(state, city, sites, missions));
  for (const [index, city] of state.cities.entries()) {
    const totals = measured[index]!;
    for (const religion of state.religions) {
      // `pressLump`'s announcement, made by the tide (batch M3, `slate.ts`) —
      // and the hymnal's verse beside it, for that announcement's reason
      // exactly: `bankPressure` is free of the state, so the two callers say
      // both.
      const before = cityReligion(city);
      if (bankPressure(city, religion.id, order, totals[religion.id] ?? 0, perConvert) > 0) {
        bumpEconomy(state);
      }
      noteFirstConversion(state, city, religion, before, turned);
    }
  }
  drainConversions(state, turned);
}

/**
 * The religion most of this empire's **towns** follow, or `null`.
 *
 * Derived, never stored, and counted in towns rather than in citizens: "what
 * does this realm believe" is a question about places, and a future Doctrine or
 * bead race asks it of the map. Ties are broken by founding order, which is the
 * order `state.religions` carries.
 */
function majorityReligion(state: GameState, playerId: number): ReligionId | null {
  if (state.religions.length === 0) return null;
  const counts = new Array<number>(state.religions.length).fill(0);
  for (const city of state.cities) {
    if (city.ownerId !== playerId) continue;
    const followed = cityReligion(city);
    if (followed === null) continue;
    counts[followed] = (counts[followed] ?? 0) + 1;
  }
  let best: ReligionId | null = null;
  let most = 0;
  for (const religion of state.religions) {
    const count = counts[religion.id] ?? 0;
    if (count > most) {
      best = religion.id;
      most = count;
    }
  }
  return best;
}

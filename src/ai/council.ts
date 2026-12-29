/**
 * **The bot's council**: how a seat answers an offer, and which chair each of
 * its cards sits in.
 *
 * This file holds how a bot answers an Order, Doctrine, belief or discovery
 * offer, which of its held cards it seats in which chair, and how it weighs the
 * faces of a government's charter. Each of these prices a card with the same
 * appraisal (`explainCard`, near the end of this file), so a draft, a slotting
 * and an adoption cannot disagree about what one card is worth.
 *
 * It is a separate file from `bot.ts` because these decisions are about one
 * thing: the cards a seat holds and the chairs they sit in. The towns, the units
 * and the banks in `bot.ts` do not need them. Until batch S5 this code sat in
 * two places in `bot.ts`: inside the section of the entry point, and in the
 * section of the offers.
 *
 * The caller supplies the appraisal context. A callback builds it only when
 * the decision needs it, so an early refusal does not price the whole empire.
 * This module does not import the bot that calls it.
 */

import { aiConfigFor } from './aiConfig';
import {
  type Appraisal,
  type BotCandidate,
  type BotDecision,
  type ValueTerm,
  appraise,
  foldTerms,
  nest,
  round as round1,
  unweighed,
} from './decision';
import { explainLump, lumpOfPoints, paymentCost } from './gifts';
import { delayDiscount, hammerTerm, incomeTurns, planTurns } from './prices';
import {
  type CardReading,
  type ValueContext,
  // Bot batch BP3: the chair a stamped Order is read in on its stamp's board.
  cardStampChair,
  explainCardEffects,
  explainCouncilChange,
  // Bot batch BP6: what an offered Order adds to the Doctrines still to come,
  explainDoctrineProgress,
  expectedBestOrder,
  orderHand,
  nextAdoption,
  onDraftWorth,
  // Batch DT11: what a card already pays with no chair, under Scutage.
  orderPaysOffItsChair,
  // Batch DT9: what a chair that counts twice reads again.
  orderReadAgain,
  freeRerollWorth,
  waitingChairsWorth,
} from './value';
import { type Displaced, type PricedCard, displacedBy, seatBest } from './councilPlan';
import { deckHand, evenHand, expectedBest, sampleHand } from './handOdds';

import { GREAT_WORK } from '../sim/greatWorkData';
import { greatWorkOpen } from '../sim/greatWorkGate';
import { doctrineDeal } from '../sim/statecraft/draft';
import { cardImpactWorlds } from '../sim/cardImpact';
import { foldEmpireRates } from '../sim/yields/empire';
import { type DiscoveryPayoff, explainDiscoveryOffer } from '../sim/discoveries';
import { type DiscoveryEffect, discoveryDef } from '../sim/discoveryData';
import { RULES } from '../sim/rulesData';
import type { UnitTypeId } from '../sim/unitData';
import { seatName } from '../sim/leaderData';
import {
  beliefPool,
  explainRerollCost,
  type RerollKind,
  religionBeliefPool,
  rerollError,
  rerollKindFor,
  rihlaPaysFor,
} from '../sim/religion';
import type { BeliefId } from '../sim/religionData';
import type { GameState, Player } from '../sim/state';
import {
  SLOT_WORDS,
  anyCardDef,
  cardRareWeight,
  // Magisterial batch MG12: the fit a seat's council grants.
  chairFitFor,
  chairFitWithout,
  chairLayoutUnder,
  councilRefit,
  deckUpgradePrice,
  draftCostFor,
  draftCostAfterReform,
  nextTierOf,
  orderOpensChairs,
  refitSlots,
  chairReadingsAt,
  expectedHandBags,
  orderRarityBase,
  offerSize,
  windfallPayout,
  heldReligions,
  isSlotted,
  neverSeatedError,
  reformError,
  sealRemaining,
  sealTurnsFor,
  slotOrderAt,
  recordScalingOccasion,
  slotOrderError,
  slotTypesOf,
  unslotOrderError,
} from '../sim/statecraft';
import {
  type CardId,
  type Band,
  type ChairFit,
  type ChairType,
  type DeckId,
  type DoctrineId,
  type GovernmentId,
  type OrderId,
  DECK_WORDS,
  doctrineDef,
  governmentDef,
  governmentsAtTier,
  isDoctrineId,
  isOrderId,
  orderDef,
} from '../sim/statecraftData';

// --- the chairs: which held card sits where ---------------------------------

/**
 * **The best held card into the scarcest office it fits** — the scored slotting
 * (P3), where the v1 took the first pair the rules would accept.
 *
 * First-fit is wrong in exactly one way, and it is the way that costs an empire
 * its whole deck: a wildcard office takes *any* card, so a first-fit walk put
 * the first Order it held into the wildcard and then had nowhere to put the
 * military card it drew next. Two decisions come out of that:
 *
 *   · **the office's scarcity** — how many cards this empire holds that could go
 *     in an office of that type. A wildcard fits everything, so it is the least
 *     scarce office there is and it is spent **last**; a military office that
 *     only one held card fits is spent first, because nothing else can use it;
 *   · **the card's worth** — `scoreCard`, the same appraisal the drafts use, so
 *     a slotting and a draft cannot disagree about what a card is worth.
 *
 * One command per call, like every other arm: the best pair goes in, and the
 * next call re-asks the question on a board where that office is full. That is
 * what keeps it monotone (a slot that was empty is not), and it is also what
 * makes it *correct* — the second-best pair is re-scored against the deck the
 * first one left behind rather than fixed in advance.
 *
 * `slotOrderError` is the whole gate. A pair it accepts is a pair the command
 * accepts, and the refusals it gives (sealed, already slotted, wrong office) are
 * printed on the rows rather than restated as clauses here.
 */
export function slottingDecision(
  state: GameState,
  player: Player,
  getContext: () => ValueContext,
): BotDecision | null {
  const sc = player.statecraft;
  const ctx = getContext();
  const layout = slotTypesOf(sc);
  // The fit this seat's council grants (Magisterial batch MG12): while The
  // Mixed Constitution sits, every card fits every chair.
  const fit = chairFitFor(state, player.id);
  // How many held cards each office could take. Asked once for the whole table
  // rather than per pair, and it is the *scarcity* the placement sorts on. A
  // card that can never sit (a Boon, a charter, a met commission) is not
  // counted, since it could fill no chair (batch BP2).
  const seatable = seatableOrders(player);
  const fits = new Map<ChairType, number>();
  for (const type of layout) {
    if (fits.has(type)) continue;
    fits.set(type, seatable.filter((id) => fit(id, type)).length);
  }
  const rows: BotCandidate[] = [];
  const pairs: { cardId: OrderId; slot: number; row: number; score: number }[] = [];

  for (const ownedId of sc.orders) {
    for (let slot = 0; slot < layout.length; slot++) {
      const type = layout[slot]!;
      const label = `${cardName(ownedId)} → slot ${slot + 1} (${SLOT_WORDS[type]})`;
      const refusal = slotOrderError(state, player.id, ownedId, slot);
      if (refusal !== null) {
        rows.push({ label, score: 0, chosen: false, terms: [], rejected: refusal });
        continue;
      }
      const terms = slotPairTerms(player, ctx, ownedId, slot, type, fits.get(type) ?? 1);
      const score = foldTerms(terms);
      rows.push({ label, score, chosen: false, terms });
      // A card that would cost the empire more than it pays stays out.
      if (score >= 0) pairs.push({ cardId: ownedId, slot, row: rows.length - 1, score });
    }
  }
  const best = bestPair(state, player, ctx, layout, fit, pairs);
  if (best === null) return null;
  rows[best.row]!.chosen = true;
  const type = layout[best.slot]!;
  return {
    kind: 'draft',
    command: { type: 'slotOrder', playerId: player.id, cardId: best.cardId, slotIndex: best.slot },
    subject: seatName(state, player.id),
    summary:
      `Puts ${cardName(best.cardId)} into slot ${best.slot + 1}, the ${SLOT_WORDS[type]} office — ` +
      'a card outside a slot is paying nothing, and the office fewest cards fit is filled first.',
    candidates: rows,
  };
}

/** One card and one empty chair it may take, with its quick score. */
interface ChairPair {
  cardId: OrderId;
  slot: number;
  row: number;
  score: number;
}

/**
 * **The pair to seat first.** The quick score puts the pairs in order. The best
 * pair is taken if the cards and chairs left over can still form the best
 * council, so a card never takes the only chair that another card fits when it
 * could sit elsewhere.
 *
 * When only one chair is open to these cards, the choice is between whole
 * councils, so the best few cards are compared by what the empire makes with
 * each of them seated (`explainCouncilChange`). The swap decision
 * (`reslotDecision`) compares councils in the same way. That matters: it
 * empties a chair for one card, and this decision must then choose that card
 * and not the one that has just left. The swap looks at `COUNCIL_FINALISTS`
 * cards, so this one looks at one more, the card that left.
 */
function bestPair(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  layout: readonly ChairType[],
  fit: ChairFit,
  pairs: ChairPair[],
): ChairPair | null {
  if (pairs.length === 0) return null;
  const ranked = [...pairs].sort((a, b) => b.score - a.score || a.row - b.row);
  const chairs = [...new Set(pairs.map((pair) => pair.slot))];
  if (chairs.length === 1) {
    if (ranked.length === 1) return ranked[0]!;
    let best: { pair: ChairPair; change: number } | null = null;
    for (const pair of ranked.slice(0, COUNCIL_FINALISTS + 1)) {
      const after = councilWith(state, player, pair.slot, pair.cardId);
      const change = after === null ? -Infinity : explainCouncilChange(ctx, after).total;
      if (best === null || change > best.change) best = { pair, change };
    }
    return best!.pair;
  }
  const bench = heldPrices(player, ctx).filter(
    (card) => card.worth > 0 && !isSlotted(player.statecraft, card.id),
  );
  const most = seatBest(chairs.map((slot) => layout[slot]!), bench, fit).total;
  for (const pair of ranked) {
    const card = bench.find((one) => one.id === pair.cardId);
    if (card === undefined) continue;
    const rest = seatBest(
      chairs.filter((slot) => slot !== pair.slot).map((slot) => layout[slot]!),
      bench.filter((one) => one !== card),
      fit,
    );
    if (card.worth + rest.total >= most - 1e-6) return pair;
  }
  return ranked[0]!;
}

/**
 * How many of the best changes by the quick ranking are compared as whole
 * councils (step 6 of the forecast plan asks for two or three). Each costs one
 * reading of the empire's books.
 */
const COUNCIL_FINALISTS = 3;

/**
 * **What a chair adds to each held card that may sit**, by the quick ranking:
 * the card's own price, less what it pays with no chair (Scutage).
 */
function heldPrices(player: Player, ctx: ValueContext, reading: CardReading = 'stamp'): PricedCard[] {
  return seatableOrders(player).map((id) => ({
    id,
    worth: explainCard(player, id, ctx, reading).total - benchPay(id, ctx, reading),
  }));
}

/**
 * What a card goes on paying off its chair. A held card's stamp already leaves
 * this out, so only a walked price takes it off (`slotPairTerms`).
 */
function benchPay(id: OrderId, ctx: ValueContext, reading: CardReading): number {
  if (reading === 'stamp' && cardStampChair(ctx, id) !== null) return 0;
  return orderPaysOffItsChair(id, ctx);
}

/**
 * **This seat after the commands that put a card in a chair**: the card that
 * sits there leaves, the council is re-seated if it must be, and the new card
 * sits. `null` when the rules leave the new card no chair. `card` may be `null`,
 * for a chair that is only emptied.
 *
 * The steps are those of the two commands (`applyUnslotOrder` and
 * `applySlotOrder`, `commands.ts`), on a copy. A test plays the real commands
 * and compares the chairs. The seat's towns are copied too when the council may
 * change size, because that rule can edit a build list.
 */
export function councilWith(state: GameState, player: Player, chair: number, card: OrderId | null): Player | null {
  const old = player.statecraft.slots[chair]?.card;
  const resizes =
    (old !== undefined && isOrderId(old) && orderOpensChairs(old)) || (card !== null && orderOpensChairs(card));
  const cities = resizes
    ? state.cities.map((city) => (city.ownerId === player.id ? { ...city, queue: [...city.queue] } : city))
    : state.cities;
  const boardOf = (seat: Player): GameState => ({
    ...state,
    cities,
    players: state.players.map((one) => (one.id === seat.id ? seat : one)),
  });
  const seatWith = (slots: Player['statecraft']['slots']): Player => {
    const seat = { ...player, statecraft: { ...player.statecraft, slots: [...slots] } };
    if (resizes) refitSlots(boardOf(seat), seat, 'reseat');
    return seat;
  };
  let seat = player;
  if (old !== undefined) {
    seat = seatWith(player.statecraft.slots.map((slot, index) => (index === chair ? null : slot)));
    const refit = councilRefit(boardOf(seat), player.id);
    if (refit !== null) seat = seatWith(refit.slots);
  }
  if (card === null) return seat;
  const layout = slotTypesOf(seat.statecraft);
  const fit = chairFitFor(boardOf(seat), player.id);
  const free = (index: number): boolean => seat.statecraft.slots[index] === null && fit(card, layout[index]!);
  const at = free(chair) ? chair : layout.findIndex((_type, index) => free(index));
  if (at < 0) return null;
  // Read the seal after the old Order leaves. Both the grant register and
  // the once-per-Order tally belong to this preview, even during a second swap.
  const sc = seat.statecraft;
  const after = {
    ...seat,
    statecraft: {
      ...sc,
      slots: [...sc.slots],
      grantedOnSlot: [...sc.grantedOnSlot],
      tallies: sc.tallies.map(row => row.seen ? { ...row, seen: [...row.seen] } : { ...row }),
    },
  };
  slotOrderAt(boardOf(after), after, card, at);
  // A fresh board reads the newly seated law, including the new Order itself.
  const board = boardOf(after);
  if (orderOpensChairs(card)) refitSlots(board, after, 'reseat');
  recordScalingOccasion(board, player.id, 'orderSeated', 1, { order: card });
  return after;
}

/**
 * **What one card in one office is worth** — the slotting scorer, shared by the
 * three arms that place a card so they cannot disagree about one placement
 * (batch 8 made it a function; it was `slottingDecision`'s inline arithmetic).
 *
 * **The scarcer office wins the card**, and it is a *division* rather than a
 * penalty for a reason: what is being compared is value per contested office. A
 * wildcard six of this empire's cards would fit is worth a sixth of what it
 * looks like, because five other cards could have taken it; a military office
 * only one card fits is worth the whole card. A card twice as good as anything
 * else can still take the wildcard, which is right — scarcity is a tie-break
 * with teeth, not a veto.
 *
 * **A chair that counts twice adds the second reading after the division** (batch
 * DT9, The Arthashastra). The second reading is only paid in this chair, so no
 * other chair competes for it and scarcity has nothing to say about it. That
 * sends the card with the most to read again here first, however many cards fit
 * a Wildcard chair, while a card that is only yes-or-no rules gains nothing and
 * still goes to its own type's chair.
 *
 * **Under Scutage a chair adds only what the card does not already pay** (batch
 * DT11), so its pay off the chair comes off the card's worth. A card of flat lines
 * then has less claim on a chair than one of percentages, riders or rules.
 */
function slotPairTerms(
  player: Player,
  ctx: ValueContext,
  cardId: OrderId,
  slot: number,
  type: ChairType,
  fits: number,
): ValueTerm[] {
  const scarcity = Math.max(1, fits);
  const terms: ValueTerm[] = [nest('what the card is worth', explainCard(player, cardId, ctx))];
  // **A stamped card is read in a chair already** (bot batch BP3): its stamp is
  // the books with it seated against the books with it held and not seated. So
  // what it pays with no chair under Scutage is already out of that figure, and
  // the chair it is read in is the one its stamp put it in.
  const stampChair = cardStampChair(ctx, cardId);
  const benched = stampChair === null ? orderPaysOffItsChair(cardId, ctx) : 0;
  if (benched !== 0) terms.push({ label: 'what it pays with no chair', value: -benched });
  terms.push({
    label: `÷ ${scarcity} — cards of this empire's that would also fit a ${SLOT_WORDS[type]} office`,
    value: scarcity,
    op: 'div',
  });
  const readsNow = stampChair === null ? 1 : chairReadingsAt(ctx.state, player.id, stampChair);
  const again = chairReadingsAt(ctx.state, player.id, slot) - readsNow;
  if (again !== 0) {
    terms.push({ label: 'what this chair reads again', value: again * orderReadAgain(cardId, ctx) });
  }
  return terms;
}

/**
 * **The arrangement, improved once a turn** — batch 8 of
 * `docs/bot-priorities.md`, and the half of the slot arm that never existed.
 *
 * `slottingDecision` fills an **empty** chair, so a card that arrived after the
 * chairs were full stayed on the bench for the rest of the game however good it
 * was. This is the other move: the best **swap** — a held card off the bench for
 * a card sitting in an unsealed chair it would outscore — and it is greedy in
 * the plainest sense the ruling asked for. One improvement, the single best one,
 * and silence when there is no strictly better arrangement.
 *
 * Four things make it safe to run every turn:
 *
 *   · **strictly better** (`>`), never merely equal, so two cards of the same
 *     worth cannot trade chairs for ever;
 *   · **the same scorer as the drafts** (`slotPairTerms`), which is what makes
 *     the second half of the move predictable: this arm empties the chair, and
 *     `slottingDecision` — running before it, and asked again the moment the
 *     board changes — fills it with the best card the same fold can find, which
 *     is the card this arm emptied it for or something better;
 *   · **one move a turn**, and it is derived rather than remembered: a slot
 *     sealed *this* turn is a slot something has already put a card into, and
 *     while one exists this arm stands down (`sealedThisTurn`). No stored state,
 *     principle 3;
 *   · **the seal is the gate's**. `unslotOrderError` is the command's own rule
 *     and it is what refuses a sealed chair — a sealed chair is not a choice, so
 *     it is not this arm's business to restate why.
 *
 * The one clause asked here rather than of a gate is whether the bench card
 * *fits* the office, and it is asked with the simulation's own predicate
 * (`chairFitWithout`, the fit the seat would have with that chair emptied, and
 * so the one the scarcity count walks unless the card leaving is The Mixed
 * Constitution, Magisterial batch MG12). `slotOrderError` cannot be asked of
 * an occupied chair — it refuses on the occupant before it ever looks at the
 * fit — so the honest reading is the predicate underneath it, and the slotting
 * that follows is held to the whole gate as always. The gate's card half,
 * `neverSeatedError`, needs no chair, so the bench is only the cards it admits
 * (`seatableOrders`, batch BP2): a Boon, a charter or a met commission is
 * never named for a chair it cannot take.
 *
 * What the re-seating that follows The Mixed Constitution's unslot costs is in
 * the card's own price (Magisterial batch MG17, `widerFitWorth` in
 * `value.ts`): the council its wide fit seats, less the council the plain fit
 * would seat in the same chairs. A bench card takes its chair only when it is
 * worth more than that, so the bot does not lose the cards only the wide fit
 * seated for a card worth less than they are.
 *
 * **The swap is looked for once a seal's length, not every turn** (bot batch
 * BP3). Every card here is priced by its stamp, one sweep of the empire's towns
 * a card, and a seat holding thirty cards would pay thirty sweeps a turn to learn
 * on most turns that nothing beats what sits. A card seated now cannot leave its
 * chair for a seal's length anyway, so the arrangement is looked at on one turn
 * in each seal's length, a different turn for each seat (`isReseatTurn`). A chair
 * left empty is filled on any turn (`slottingDecision`), and so is a chair that
 * counts twice (`moveToCountedChair`).
 */
export function reslotDecision(
  state: GameState,
  player: Player,
  getContext: () => ValueContext,
): BotDecision | null {
  const sc = player.statecraft;
  if (sealedThisTurn(state, player)) return null;
  const ctx = getContext();
  const layout = slotTypesOf(sc);
  const fit = chairFitFor(state, player.id);
  // Only the cards that may sit, for the scarcity count and for the bench
  // (batch BP2). See `seatableOrders`.
  const seatable = seatableOrders(player);
  const fits = new Map<ChairType, number>();
  for (const type of layout) {
    if (fits.has(type)) continue;
    fits.set(type, seatable.filter((id) => fit(id, type)).length);
  }
  const rows: BotCandidate[] = [];
  if (!isReseatTurn(state, player)) {
    return moveToCountedChair(state, player, ctx, layout, fits, rows);
  }
  const swaps: { cardId: OrderId; slot: number; row: number; quick: number; sitting: Appraisal; elsewhere: number }[] = [];

  for (let slot = 0; slot < layout.length; slot++) {
    const seated = sc.slots[slot];
    if (!seated) continue;
    const type = layout[slot]!;
    const refusal = unslotOrderError(state, player.id, slot);
    if (refusal !== null) {
      rows.push({
        label: `${cardName(seated.card)} keeps slot ${slot + 1} (${SLOT_WORDS[type]})`,
        score: 0,
        chosen: false,
        terms: [],
        rejected: refusal,
      });
      continue;
    }
    // The fit the bench card is held to once this chair is empty, which is
    // narrower when the card leaving is the one that widened it (MG12).
    const fitHere = chairFitWithout(state, player.id, slot);
    const challengers = seatable.filter((ownedId) => !isSlotted(sc, ownedId) && fitHere(ownedId, type));
    // **A chair no bench card fits is not priced** (bot batch BP3): nothing could
    // take it, so the seated card's price would decide nothing, and a price is
    // a stamp, one sweep of the empire's towns.
    if (challengers.length === 0) {
      rows.push({
        label: `${cardName(seated.card)} keeps slot ${slot + 1} (${SLOT_WORDS[type]})`,
        score: 0,
        chosen: false,
        terms: [],
        rejected: 'no card on the bench fits this chair',
      });
      continue;
    }
    const sittingTerms = slotPairTerms(player, ctx, seated.card, slot, type, fits.get(type) ?? 1);
    const sittingScore = foldTerms(sittingTerms);
    rows.push({
      label: `${cardName(seated.card)} keeps slot ${slot + 1} (${SLOT_WORDS[type]})`,
      score: sittingScore,
      chosen: false,
      terms: sittingTerms,
    });
    // An empty chair that this card fits and no bench card does: it can move
    // there and leave its own chair to a card that has none.
    const elsewhere = layout.findIndex((other, index) => sc.slots[index] === null && fitHere(seated.card, other));
    for (const ownedId of challengers) {
      const terms = slotPairTerms(player, ctx, ownedId, slot, type, fits.get(type) ?? 1);
      const score = foldTerms(terms);
      rows.push({
        label: `${cardName(ownedId)} takes slot ${slot + 1} from ${cardName(seated.card)}`,
        score,
        chosen: false,
        terms,
      });
      swaps.push({
        cardId: ownedId,
        slot,
        row: rows.length - 1,
        quick: score - (elsewhere < 0 ? sittingScore : 0),
        elsewhere,
        sitting: { total: sittingScore, terms: sittingTerms },
      });
    }
  }
  // **The best few swaps, compared as whole councils** (step 6 of the forecast
  // plan). The quick gain cannot see that the card leaving held another one up,
  // so a swap goes ahead only when the empire is better off after it.
  swaps.sort((a, b) => b.quick - a.quick || a.row - b.row);
  let best: { cardId: OrderId; slot: number; row: number; gain: number } | null = null;
  for (const swap of swaps.slice(0, COUNCIL_FINALISTS)) {
    const swapped = councilWith(state, player, swap.slot, swap.cardId);
    if (swapped === null) continue;
    const moved = swap.elsewhere < 0 ? null : councilWith(state, swapped, swap.elsewhere, sc.slots[swap.slot]!.card);
    const change = explainCouncilChange(ctx, moved ?? swapped);
    const row = rows[swap.row]!;
    row.terms = [
      nest('what the card in this chair is worth', swap.sitting),
      nest('what the whole council gains by the swap', change),
    ];
    row.score = foldTerms(row.terms);
    // Strictly better: an arrangement that nothing beats produces no command.
    if (change.total <= 0) continue;
    if (best === null || change.total > best.gain) {
      best = { cardId: swap.cardId, slot: swap.slot, row: swap.row, gain: change.total };
    }
  }
  if (best === null) return moveToCountedChair(state, player, ctx, layout, fits, rows);
  rows[best.row]!.chosen = true;
  const seated = sc.slots[best.slot]!;
  return {
    kind: 'draft',
    command: { type: 'unslotOrder', playerId: player.id, slotIndex: best.slot },
    subject: seatName(state, player.id),
    summary:
      `Empties slot ${best.slot + 1}: ${cardName(best.cardId)} is worth ${round1(best.gain)} a turn more to ` +
      `this empire than ${cardName(seated.card)}, and the chair is out of its seal.`,
    candidates: rows,
  };
}

/**
 * **A seated card moves into an empty chair that counts twice** (batch DT9, The
 * Arthashastra). The other arms cannot do this: `slottingDecision` seats only the
 * bench, and the swap above only trades a bench card for a seated one. So a seat
 * with no bench would leave the chair it took the card for standing empty.
 *
 * It empties the seated card's chair, and `slottingDecision` then seats the card.
 * A move is made only when the same scorer prefers the card in the new chair, so
 * `slottingDecision` agrees, and the card does not go straight back. Nothing is
 * moved into a chair that is held, so two cards cannot trade places for ever.
 */
function moveToCountedChair(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  layout: readonly ChairType[],
  fits: ReadonlyMap<ChairType, number>,
  rows: BotCandidate[],
): BotDecision | null {
  const sc = player.statecraft;
  // The chair that counts twice is never one a malice holds (`chairIndexAtPosition`).
  const chair = layout.findIndex(
    (_type, index) => sc.slots[index] === null && chairReadingsAt(state, player.id, index) > 1,
  );
  if (chair < 0) return null;
  const type = layout[chair]!;
  let best: { from: number; card: OrderId; gain: number; row: number } | null = null;
  for (let from = 0; from < sc.slots.length; from++) {
    const seated = sc.slots[from];
    if (!seated || unslotOrderError(state, player.id, from) !== null) continue;
    if (!chairFitWithout(state, player.id, from)(seated.card, type)) continue;
    const here = foldTerms(slotPairTerms(player, ctx, seated.card, from, layout[from]!, fits.get(layout[from]!) ?? 1));
    const terms = slotPairTerms(player, ctx, seated.card, chair, type, fits.get(type) ?? 1);
    const gain = foldTerms(terms) - here;
    rows.push({
      label: `${cardName(seated.card)} moves from slot ${from + 1} to slot ${chair + 1}, which counts twice`,
      score: foldTerms(terms),
      chosen: false,
      terms,
    });
    if (gain > 0 && (best === null || gain > best.gain)) {
      best = { from, card: seated.card, gain, row: rows.length - 1 };
    }
  }
  if (best === null) return null;
  rows[best.row]!.chosen = true;
  return {
    kind: 'draft',
    command: { type: 'unslotOrder', playerId: player.id, slotIndex: best.from },
    subject: seatName(state, player.id),
    summary:
      `Empties slot ${best.from + 1}: ${cardName(best.card)} is worth ${round1(best.gain)} a turn more ` +
      `in slot ${chair + 1}, the chair that counts twice.`,
    candidates: rows,
  };
}

/**
 * **The held Orders that may take a chair**, in the order the seat holds them
 * (bot pass 3, batch BP2; `docs/flags.md` (ooooooo) B5).
 *
 * A Boon, a charter and a fulfilled commission never sit. The reducer refuses
 * them with `neverSeatedError`, the card half of `slotOrderError`, and this
 * asks the same function, so the bot holds no second copy of the rule. The
 * re-seat arm used to name such a card as the one that should take a chair:
 * it emptied the chair, the slot arm could not seat the card, and the old card
 * went straight back (35 of 302 logged unseatings in the audit, one seat every
 * five turns for 80 turns). The scarcity counts and a new government's chairs
 * counted them too.
 */
function seatableOrders(player: Player): OrderId[] {
  const sc = player.statecraft;
  return sc.orders.filter((id) => neverSeatedError(sc, id) === null);
}

/**
 * **Is this the seat's turn to look for a better arrangement?** One turn in each
 * seal's length (`sealTurnsFor`), offset by the seat's id so the six seats do not
 * all look on the same turn. Derived from the turn and nothing stored, as
 * `sealedThisTurn` is. A council with no seal looks every turn. See
 * `reslotDecision`.
 */
function isReseatTurn(state: GameState, player: Player): boolean {
  const every = sealTurnsFor(state, player.id);
  if (every <= 1) return true;
  return (state.turn + player.id) % every === 0;
}

/**
 * Has this empire sealed a slot **this very turn**? A derived reading, never a
 * flag: a card slotted now carries `sealedUntil = turn + sealTurnsFor`, so a
 * slot whose seal has its full length left is a slot somebody has just filled.
 */
function sealedThisTurn(state: GameState, player: Player): boolean {
  const full = sealTurnsFor(state, player.id);
  if (full <= 0) return false;
  for (const slot of player.statecraft.slots) {
    // **Exactly** the full length, which is what a seal stamped this turn reads.
    // Not "at least": a hand-arranged board, or a card that lengthened the seal
    // after the stamp, can carry a longer one, and a slot nobody touched this
    // turn must not stand this arm down.
    if (slot && sealRemaining(state, slot) === full) return true;
  }
  return false;
}

// --- a charter's faces, compared --------------------------------------------

/**
 * **The governments on offer, compared with the one the seat has** (step 6 of
 * the forecast plan).
 *
 * For each government the simulation lays out the adoption on a copy
 * (`cardImpactWorlds`): its chairs, and the present cards moved into them. An
 * adoption lifts every seal, so the bot may then arrange the council again. The
 * best arrangement of all held cards is chosen by their prices (`seatBest`),
 * and the empire's books with that council are compared with the books today
 * (`explainCouncilChange`). So a government is charged for what the old one
 * paid and for a card that loses its chair. A chair left empty is worth the
 * cards the seat will draft for it (`waitingChairsWorth`).
 *
 * The scores are changes from today, so nought is keeping the present council.
 */
export function adoptionTable(
  state: GameState,
  player: Player,
  options: readonly GovernmentId[],
  getContext: () => ValueContext,
): { index: number; candidates: BotCandidate[] } {
  const ctx = getContext();
  const prices = heldPrices(player, ctx);
  const candidates: BotCandidate[] = [];
  let index = 0;
  let bestScore = -Infinity;
  for (let option = 0; option < options.length; option++) {
    const id = options[option]!;
    const terms = adoptionTerms(state, player, id, prices, ctx);
    const score = foldTerms(terms);
    candidates.push({ label: cardName(id), score, chosen: false, terms });
    if (score > bestScore) {
      bestScore = score;
      index = option;
    }
  }
  if (candidates.length > 0) candidates[index]!.chosen = true;
  return { index, candidates };
}

/** One government's row in `adoptionTable`. */
function adoptionTerms(
  state: GameState,
  player: Player,
  id: GovernmentId,
  prices: readonly PricedCard[],
  ctx: ValueContext,
): ValueTerm[] {
  const world = cardImpactWorlds(state, player.id, { kind: 'government', id })?.with;
  const seat = world?.players.find((one) => one.id === player.id);
  if (world === undefined || seat === undefined) return [];
  const layout = slotTypesOf(seat.statecraft);
  const { seated } = seatBest(layout, prices, chairFitFor(world, player.id));
  const slots = seated.map((card) => (card === null ? null : { card, sealedUntil: state.turn }));
  const change = explainCouncilChange(ctx, { ...seat, statecraft: { ...seat.statecraft, slots } });
  const empty = seated.filter((card) => card === null).length;
  return [
    nest('what the empire gains with this government and its best council', change),
    ...seated.map((card, chair) => ({
      label:
        card === null
          ? `a ${SLOT_WORDS[layout[chair]!]} office with nothing held that fits it`
          : `a ${SLOT_WORDS[layout[chair]!]} office, which ${cardName(card)} would fill`,
      value: 0,
    })),
    { label: `what cards still to draft would pay in ${empty} empty chair(s)`, value: waitingChairsWorth(empty, ctx) },
  ];
}

/**
 * **What the Doctrine hand of an adoption is worth**: its best Doctrine on
 * average. A seat may pass on the hand, so it is never worth less than nought.
 */
function doctrineHandWorth(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  tier: number,
  reading: CardReading,
  reroll = false,
): number {
  const { bag, hands } = doctrineDeal(state, player, tier, reroll);
  if (bag.length === 0) return 0;
  const score = scoredOnce((id: DoctrineId) => Math.max(0, explainDraftCard(player, id, ctx, reading).total));
  const best = hands.map((positions) => expectedBest(deckHand(bag, (id) => doctrineDef(id).decks, positions), score));
  return best.reduce((sum, value) => sum + value, 0) / Math.max(1, best.length);
}

/**
 * **Claims the government the seat has banked, or keeps the council it has.**
 * The best of the options is adopted when it gains something, the Doctrine hand
 * that comes with it included. `null` keeps the offer for a later turn: it
 * stays banked, and the bot asks again next turn.
 */
export function adoptionDecision(
  state: GameState,
  player: Player,
  getContext: () => ValueContext,
): BotDecision | null {
  const offer = player.statecraft.pendingGovernment;
  if (offer === undefined) return null;
  const faces = adoptionTable(state, player, offer.options, getContext);
  const chosen = faces.candidates[faces.index];
  if (chosen === undefined) return null;
  if (
    chosen.score <= 0 &&
    chosen.score + doctrineHandWorth(state, player, getContext(), offer.tier, 'walk') <= 0
  ) {
    return null;
  }
  return {
    kind: 'draft',
    command: { type: 'adoptGovernment', playerId: player.id, choiceIndex: faces.index },
    subject: seatName(state, player.id),
    summary:
      `Adopts ${cardName(offer.options[faces.index]!)}: with its best council the empire gains more ` +
      'than with the others or with the government it has.',
    candidates: faces.candidates,
  };
}

// --- the offers -------------------------------------------------------------

/**
 * **Reforms when that beats the hand on the table** (step 6 of the forecast
 * plan), or when the tier has no cards left. `null` otherwise.
 *
 * The alternative is the same card or reroll the draft decision would choose.
 * `reformPlan` has the comparison. A seat with no culture income
 * has nothing to plan on, so it Reforms after `reform.cardsPerTier` hands. The
 * hand on the table is already counted when it was bought, so it is left out.
 */
export function reformDecision(
  state: GameState,
  player: Player,
  getContext?: () => ValueContext,
  alternative?: DraftAlternative,
): BotDecision | null {
  if (reformError(state, player.id) !== null) return null;
  const sc = player.statecraft;
  const reform = (summary: string, candidates: BotCandidate[]): BotDecision => ({
    kind: 'draft',
    command: { type: 'reform', playerId: player.id },
    subject: seatName(state, player.id),
    summary,
    candidates,
  });
  if (sc.pendingOrder === undefined) {
    return reform('Reforms: its tier has no Orders left to deal.', unweighed(['Reform']));
  }
  const ctx = getContext?.();
  const plan = ctx === undefined ? null :
    reformPlan(state, player, ctx, alternative ?? draftChoice(state, player, ctx, sc.pendingOrder.options).alternative);
  if (plan === null) {
    const taken = sc.tierPicks - (sc.pendingOrder.price === undefined ? 0 : 1);
    if (taken < aiConfigFor(player.persona).reform.cardsPerTier) return null;
    return reform(
      `Reforms after ${taken} hands in its tier, for more chairs and the next tier of Orders.`,
      unweighed(['Reform']),
    );
  }
  if (plan.now.score <= plan.wait.score) return null;
  plan.now.chosen = true;
  return reform(
    `Reforms now: worth ${round1(plan.now.score)} a turn over the plan, against ${round1(plan.wait.score)} for ` +
      'taking more hands first.',
    [plan.now, plan.wait],
  );
}

/** Use the same six possible sequences for all choices in this decision. */
const DRAFT_PATHS = 6;
const HANDS_BEFORE_REFORM = 5;

interface PoolPrice {
  chair: number;
  always: number;
}

interface DraftAlternative {
  card: OrderId | undefined;
  /** The price and rewards of rerolling, in the same units as the cards. */
  redraw?: { adjust: number; priced: (id: OrderId) => Appraisal };
}

/**
 * Compare upgrades on the same culture budget and horizon. Each path keeps
 * the cards it actually chose. A strong Order can win at most once per path,
 * even if several positions, or two different tiers, can offer it.
 *
 * The current choice uses the full appraisal. Keep the cheaper effect prices
 * for projecting the council over many hands. The forecast assumes the seat
 * meets future age gates. The current upgrade must pass reformError first.
 */
export function reformPlan(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  alternative: DraftAlternative,
): { now: BotCandidate; wait: BotCandidate; keep: BotCandidate } | null {
  const income = foldEmpireRates(state, player.id).culturePerTurn;
  const next = nextTierOf(state, player);
  if (next === null || income <= 0) return null;
  const sc = player.statecraft;
  const growth = ctx.ai.reform.incomeGrowth;
  const horizon = planTurns(ctx);
  const turnsFor = (culture: number): number => {
    if (culture <= 0) return 0;
    return growth <= 0 ? culture / income : Math.log1p(growth * culture / income) / Math.log1p(growth);
  };
  const price = scoredPool(player, ctx);
  const rare = cardRareWeight(state, player.id);
  const odds = orderRarityBase(state, player);
  const fit = chairFitFor(state, player.id);
  const held = heldPrices(player, ctx, 'walk');
  const here = slotTypesOf(sc);
  const lawOf = scoredOnce((id: GovernmentId) => explainCard(player, id, ctx).total);
  const tierAt = scoredOnce((tier: Band) => {
    const seat = { ...player, statecraft: { ...sc, tier } };
    const governments = (tier === sc.tier ? [] : governmentsAtTier(tier)).map(id => ({
      layout: chairLayoutUnder(state, player.id, id),
      law: lawOf(id),
    }));
    return {
      governments,
      doctrine: governments.length === 0 ? 0 : doctrineHandWorth(state, player, ctx, tier, 'walk'),
      pool: orderHand(expectedHandBags(state, seat), rare, odds),
      next: nextTierOf(state, seat),
      cost: scoredOnce((picks: number) => draftCostFor(state, player, tier, picks)),
      after: scoredOnce((picks: number) =>
        draftCostAfterReform(state, { ...seat, statecraft: { ...seat.statecraft, tierPicks: picks } })),
    };
  });
  const redraw = alternative.redraw;
  const redeal = redraw && orderHand(expectedHandBags(state, player, undefined, undefined, undefined, true), rare, odds);
  const workOpen = greatWorkOpen(state);
  const plan = (before: number, stopAt?: Band): BotCandidate => {
    const reforms = stopAt !== sc.tier;
    const totals = new Map<string, number>();
    for (let path = 0; path < DRAFT_PATHS; path++) {
      const add = (label: string, worth: number, turns: number): void => {
        const key = `${label}, in ${round1(turns)} turns`;
        totals.set(key, (totals.get(key) ?? 0) + worth * delayDiscount(turns, ctx));
      };
      const cards = [...held];
      const taken = new Set<OrderId>();
      let chairs = here;
      let law = lawOf(sc.government);
      let spent = -player.culturePool;
      let picks = sc.tierPicks;
      let tier = sc.tier;
      let opened = workOpen;
      const take = (options: OrderId[], label: string, turns: number, reroll?: DraftAlternative['redraw']): boolean => {
        if (options.length === 0) return false;
        const out = displacedBy(chairs, cards, fit);
        const gain = (id: OrderId) => pickGain(price(id), out(id));
        const score = reroll ? (id: OrderId) => reroll.priced(id).total : gain;
        const winner = options.reduce((best, id) => score(id) > score(best) ? id : best);
        add(label, gain(winner) + (reroll?.adjust ?? 0), turns);
        taken.add(winner);
        const worth = price(winner).chair;
        if (worth > 0) cards.push({ id: winner, worth });
        if (!opened && orderDef(winner).band >= GREAT_WORK.openingBand) {
          opened = true;
          add('open the Great Work with the first Tier V Order', ctx.ai.research.doorValue, turns);
        }
        return true;
      };
      if (before > 0) {
        if (redeal) take(sampleHand(redeal, taken, path), 'the new hand after payment', 0, redraw);
        else if (alternative.card !== undefined) take([alternative.card], 'the hand on the table', 0);
      }
      // The visible hand has already been paid for. Every later Reform
      // gives up another paid hand, even when the tier has run out of cards.
      let limit = reforms ? before - 1 : Infinity;
      let firstCost: number | undefined;
      for (;;) {
        const current = tierAt(tier);
        const upcoming = current.next;
        const stay = upcoming === null || tier === stopAt;
        if (stay) limit = Infinity;
        for (let n = 0; n < limit; n++) {
          const cost = n === 0 && firstCost !== undefined ? firstCost : current.cost(picks);
          const turns = turnsFor(spent + cost);
          if (turns >= horizon) break;
          const hand = sampleHand(current.pool, taken, path + DRAFT_PATHS * (n + 1));
          if (!take(hand, `Tier ${tier}, hand ${n + 1}`, turns)) break;
          spent += cost;
          picks++;
        }
        if (stay) break;
        if (tier !== sc.tier || before > 0) {
          spent += current.cost(picks);
          picks++;
        }
        spent += deckUpgradePrice(upcoming);
        const opens = turnsFor(spent);
        if (opens >= horizon) break;
        firstCost = current.after(picks);
        tier = upcoming;
        const { governments, doctrine } = tierAt(tier);
        // Tier V has Orders but no government. It keeps the council and
        // the number of hands bought in IV, including the forfeited hand.
        if (governments.length > 0) {
          picks = 0;
          const old = seatBest(chairs, cards, fit).total;
          let best = -Infinity;
          let chosen = governments[0]!;
          for (const one of governments) {
            const value = one.law + seatBest(one.layout, cards, fit).total;
            if (value > best) {
              best = value;
              chosen = one;
            }
          }
          chairs = chosen.layout;
          add(`the Tier ${tier} government and Doctrine`, best - old - law + doctrine, opens);
          law = chosen.law;
        }
        limit = ctx.ai.reform.cardsPerTier;
      }
    }
    const terms = [...totals].filter(([, total]) => total !== 0)
      .map(([label, total]) => ({ label, value: total / DRAFT_PATHS }));
    const label = !reforms ? 'Keep drafting in this tier' :
      before === 0 ? 'Reform now' : `Reform after ${before} more ${before === 1 ? 'hand' : 'hands'}`;
    return { label, score: foldTerms(terms), chosen: false, terms };
  };

  // Staying put can collect cards for the whole horizon. Give the next
  // tier that same option instead of forcing a second costly upgrade.
  const upgrade = (before: number): BotCandidate => {
    const ladder = plan(before);
    if (tierAt(next).next === null) return ladder;
    const stay = plan(before, next);
    return stay.score > ladder.score ? stay : ladder;
  };
  const now = upgrade(0);
  const keep = plan(1, sc.tier);
  let wait = keep;
  for (let before = 1; before <= HANDS_BEFORE_REFORM; before++) {
    const later = upgrade(before);
    if (later.score > wait.score) wait = later;
  }
  return { now, wait, keep };
}

/**
 * Which card of an Order draft this bot takes: **the best-scoring one**, by what
 * the seat gains from it (`pickPricer`). Ties go to the first index, which is
 * draw order and therefore part of the log.
 *
 * There is no pass (the user, 2026-12-23), so a hand is answered with its best
 * card, a reroll when the replacement is worth its price, or a Reform when that
 * is worth more than both (`reformDecision`).
 */
export function orderDecision(state: GameState, player: Player, getContext: () => ValueContext): BotDecision {
  const playerId = player.id;
  const offer = player.statecraft.pendingOrder;
  if (offer === undefined) {
    // The Estates General: a half-taken hand comes back here for its second card,
    // because the bot is asked again while an offer waits. A Reform is refused then.
    const reform = reformDecision(state, player);
    if (reform !== null) return reform;
    return {
      kind: 'draft',
      command: { type: 'chooseOrder', playerId, optionIndex: 0 },
      subject: seatName(state, player.id),
      summary: 'Takes the first option: there is no offer to read.',
      candidates: [],
    };
  }
  const ctx = getContext();
  const { alternative, picked, redirect } = draftChoice(state, player, ctx, offer.options);
  const taken = alternative.card;
  const reform = reformDecision(state, player, () => ctx, alternative);
  if (reform !== null) return reform;
  if (redirect) return redirect;
  return {
    kind: 'draft',
    command: { type: 'chooseOrder', playerId, optionIndex: picked.index },
    subject: seatName(state, player.id),
    summary:
      taken === undefined
        ? 'Takes the first option: there is no card to read.'
        : `Drafts ${cardName(taken)}, the best of ${picked.candidates.length} on what the seat gains from each.`,
    candidates: picked.candidates,
  };
}

/** Price the visible hand once for the draft and the upgrade comparison. */
function draftChoice(state: GameState, player: Player, ctx: ValueContext, options: readonly (OrderId | undefined)[]) {
  const priced = pickPricer(player, ctx);
  const picked = pickCard(options, priced);
  const reroll = evaluateReroll(state, player, ctx, 'order', picked.candidates, () => expectedNextCard(state, player, priced));
  const alternative: DraftAlternative = { card: options[picked.index] };
  if (reroll) alternative.redraw = { adjust: reroll.adjust, priced };
  return { alternative, picked, redirect: reroll?.decision };
}

/** What a chair adds to a card, and what it pays without one, by the walk. Each card is priced once. */
function scoredPool(player: Player, ctx: ValueContext): (id: OrderId) => PoolPrice {
  const held = new Map<OrderId, PoolPrice>();
  return (id) => {
    const known = held.get(id);
    if (known !== undefined) return known;
    const { chair, always } = splitPick(player, id, ctx, 'walk');
    const price = { chair, always };
    held.set(id, price);
    return price;
  };
}

/** What the seat gains from a card: what it always pays, and what a chair adds over the card pushed out. */
function pickGain(price: PoolPrice, out: Displaced): number {
  return price.always + Math.max(0, price.chair - out.worth);
}

/**
 * A pick's price in two parts: what a chair adds to the card, and the rest (the
 * grants of the draft, the deck terms and what the card pays on the bench). A
 * card that never sits is all rest.
 */
function splitPick(
  player: Player,
  id: OrderId,
  ctx: ValueContext,
  reading: CardReading,
): PoolPrice & { whole: Appraisal } {
  const whole = explainDraftCard(player, id, ctx, reading);
  if (neverSeatedError(player.statecraft, id) !== null) return { chair: 0, always: whole.total, whole };
  const effects = explainCardEffects(id, orderDef(id).effects, ctx, reading).total;
  const chair = effects - orderPaysOffItsChair(id, ctx);
  return { chair, always: whole.total - chair, whole };
}

/**
 * **What the seat gains by drafting a card** (step 6 of the forecast plan): the
 * card's price as a pick (`explainDraftCard`), less what it must push out of a
 * chair.
 *
 * The card pushed out is the weakest one in the chairs the new card can reach,
 * with the rest of the council moved to suit (`displacedBy`). A weak card in a
 * chair that the new card does not fit costs nothing and frees nothing. A card
 * that is worth less than that stays on the bench, and its chair adds nothing.
 *
 * The next government opens more chairs, so from the turn it is expected
 * (`nextAdoption`) the card is read in those chairs instead, as the average of
 * that tier's governments.
 *
 * One pricer serves one decision. It prices the held cards once, on first use.
 */
export function pickPricer(
  player: Player,
  ctx: ValueContext,
  reading: CardReading = 'stamp',
): (id: OrderId) => Appraisal {
  let council: { now: (id: OrderId) => Displaced; later: ((id: OrderId) => Displaced)[]; share: number } | null = null;
  const read = () => {
    if (council !== null) return council;
    const cards = heldPrices(player, ctx, reading);
    const fit = chairFitFor(ctx.state, player.id);
    const ahead = nextAdoption(ctx);
    const later = ahead === null ? [] : governmentsAtTier(ahead.tier);
    council = {
      now: displacedBy(slotTypesOf(player.statecraft), cards, fit),
      later: later.map((id) => displacedBy(chairLayoutUnder(ctx.state, player.id, id), cards, fit)),
      share: ahead === null || later.length === 0 ? 0 : delayDiscount(ahead.turns, ctx),
    };
    return council;
  };
  return scoredOnce((id: OrderId) => {
    const { chair, whole } = splitPick(player, id, ctx, reading);
    if (chair <= 0) return whole;
    const { now, later, share } = read();
    const today = Math.max(0, chair - now(id).worth);
    const then =
      later.length === 0
        ? today
        : later.reduce((sum, out) => sum + Math.max(0, chair - out(id).worth), 0) / later.length;
    const gain = today * (1 - share) + then * share;
    const lost = chair - gain;
    if (lost <= 0) return whole;
    const out = now(id).card;
    const why =
      out === null
        ? 'less what it loses with no chair to take'
        : `less ${cardName(out)}, the weakest card in a chair it can take, until a government opens more`;
    return appraise([...whole.terms, { label: why, value: lost, op: 'sub' }]);
  });
}

/**
 * **What the best card of a new hand is worth on average**: the estimate a reroll
 * is priced by. It reads the pool the next hand is dealt from (`expectedHandBags`)
 * through the draft plan's own estimator (`expectedBestOrder`).
 *
 * Every card of the pool is stamped, as the cards on the table are. The cheaper
 * walked price reads 10% to 55% low (`docs/bot-priorities.md`, "The best card of
 * an unseen hand"), so the bot refused rerolls that were worth taking. The stamps
 * are kept for the sitting: about a quarter of a second for one draft.
 */
function expectedNextCard(state: GameState, player: Player, priced: (id: OrderId) => Appraisal): number {
  // Priced as the hand on the table is.
  return expectedBestOrder(
    expectedHandBags(state, player, undefined, undefined, undefined, true),
    (id) => priced(id).total,
    cardRareWeight(state, player.id),
    orderRarityBase(state, player),
  );
}

/**
 * **The best-scoring Doctrine of an adoption's offer, or a pass** (batch C3:
 * *"the bots take a Doctrine, priced by the existing effect scoring, or
 * pass"*). The offer is read through the same appraisal a draft is
 * (`pickCard`), and the best Doctrine is taken when it scores above nothing.
 * When none does — every Doctrine on the table costs this empire more than it
 * pays — the offer is passed: a pass costs nothing and buys nothing, and a
 * Doctrine is held for the whole game, so the bar is only that it is worth
 * holding.
 */
export function doctrineDecision(state: GameState, player: Player, getContext: () => ValueContext): BotDecision {
  const playerId = player.id;
  const options = player.statecraft.pendingDoctrine?.options ?? [];
  const ctx = getContext();
  const picked = pickCard(options, (id) => explainDraftCard(player, id, ctx));
  const redirect = rerollDecision(state, player, ctx, 'doctrine', picked.candidates, () =>
    doctrineHandWorth(state, player, ctx, governmentDef(player.statecraft.government).tier, 'stamp', true),
  );
  if (redirect) return redirect;
  const best = picked.candidates.find((candidate) => candidate.chosen) ?? null;
  if (options.length === 0 || best === null || best.score <= 0) {
    return {
      kind: 'draft',
      command: { type: 'skipDoctrineOffer', playerId },
      subject: seatName(state, player.id),
      summary:
        options.length === 0
          ? 'Passes: there is no Doctrine on the offer.'
          : 'Passes on the Doctrine offer: none of them is worth holding for the rest of the game.',
      candidates: picked.candidates,
    };
  }
  return {
    kind: 'draft',
    command: { type: 'chooseDoctrine', playerId, optionIndex: picked.index },
    subject: seatName(state, player.id),
    summary: `Takes ${cardName(options[picked.index]!)}, the best-scoring of the ${options.length} offered.`,
    candidates: picked.candidates,
  };
}

export function beliefDecision(state: GameState, player: Player, getContext: () => ValueContext): BotDecision {
  const playerId = player.id;
  const offer = player.pantheon.pending;
  const options = offer?.options ?? [];
  const ctx = getContext();
  const picked = pickCard(options, (id) => explainDraftCard(player, id, ctx));
  const redeal = rerollDecision(state, player, ctx, 'belief', picked.candidates, () => {
    const width = offerSize(state, player.id, 'belief', true);
    return expectedBest(evenHand(redealBag(state, player), width), (id) => explainDraftCard(player, id, ctx).total);
  });
  if (redeal !== null) return redeal;
  return {
    kind: 'draft',
    command: { type: 'chooseBelief', playerId, optionIndex: picked.index },
    subject: seatName(state, player.id),
    summary:
      options.length === 0
        ? 'Takes the first option: there is no offer to read.'
        : `Takes ${cardName(options[picked.index]!)} — the best-scoring belief on offer.`,
    candidates: picked.candidates,
  };
}

/** A score that prices each card once, for a hand that is read several times. */
function scoredOnce<Card, Score>(score: (card: Card) => Score): (card: Card) => Score {
  const held = new Map<Card, Score>();
  return (card) => {
    const known = held.get(card);
    if (known !== undefined) return known;
    const value = score(card);
    held.set(card, value);
    return value;
  };
}

/**
 * **Take the best of this hand, or ask for another** (step 3 of
 * `docs/plans/bot-decision-forecasts.md`). The bot asks again when the best card
 * of a new hand is worth more on average than the best card of this one, after
 * what the reroll costs and pays.
 *
 * `expected` answers for the hand that a reroll really deals: its width, its
 * odds and its positions (`handOdds.ts`).
 */
export function rerollDecision(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  kind: RerollKind,
  current: readonly BotCandidate[],
  expected: () => number,
): BotDecision | null {
  return evaluateReroll(state, player, ctx, kind, current, expected)?.decision ?? null;
}

function evaluateReroll(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  kind: RerollKind,
  current: readonly BotCandidate[],
  expected: () => number,
): { decision: BotDecision; adjust: number } | null {
  if (rerollKindFor(player) !== kind || current.length === 0) return null;
  let cheapest: { currency: 'faith' | 'gold'; paid: number; value: number } | undefined;
  for (const currency of ['faith', 'gold'] as const) {
    if (rerollError(state, player.id, currency) !== null) continue;
    const paid = explainRerollCost(state, player.id, kind, currency).total;
    const value = paymentCost(currency, paid, ctx);
    if (!cheapest || value < cheapest.value) cheapest = { currency, paid, value };
  }
  if (!cheapest) return null;
  // A reroll from the stock is free now, and a later hand cannot use it.
  const sc = player.statecraft;
  const fromStock =
    cheapest.paid === 0 &&
    (sc.freeRerolls ?? 0) > 0 &&
    (kind === 'belief' ? (player.pantheon.pending?.rerolls ?? 0) > 0 : !rihlaPaysFor(state, player, kind));
  const stock = fromStock ? freeRerollWorth(ctx) : null;
  const estimate = expected();
  const reward = windfallPayout(state, player.id, 'draftRerolled', 0, 0, {}, 'fixedGrantsOnly');
  const renown = reward.renown.reduce((sum, line) => sum + line.amount, 0);
  const renownValue = lumpOfPoints(renown * ctx.ai.weights.renown, ctx);
  const scores = current.filter((row) => row.rejected === undefined).map((row) => row.score);
  // Only a Doctrine offer may be passed. In any other hand the bot must take a card.
  if (kind === 'doctrine') scores.push(0);
  if (scores.length === 0) return null;
  const best = Math.max(...scores);
  const net = estimate + renownValue.total - cheapest.value - (stock?.total ?? 0);
  if (net <= best) return null;
  const terms: ValueTerm[] = [
    { label: 'the best card of a new hand, on average', value: estimate },
    ...(renown ? [nest(`${renown} renown from rerolling`, renownValue)] : []),
    { label: `${cheapest.paid} ${cheapest.currency} to reroll`, value: cheapest.value, op: 'sub' },
    ...(stock ? [nest('a free reroll that a later hand cannot use', stock, 'sub')] : []),
  ];
  const decision: BotDecision = {
    kind: 'draft',
    command: { type: 'rerollOffer', playerId: player.id, ...(cheapest.currency === 'gold' ? { currency: 'gold' } : {}) },
    subject: seatName(state, player.id),
    summary: `Rerolls the hand for ${cheapest.paid} ${cheapest.currency}. The replacement is worth ${round1(net)} after payment against ${round1(best)} now.`,
    candidates: [...current.map(row => ({ ...row, chosen: false })), { label: 'reroll the hand', score: net, chosen: true, terms }],
  };
  return { decision, adjust: net - estimate };
}

/**
 * **The bag the redeal would draw from** — the pantheon's own (`beliefPool`) or
 * the founded faith's remaining follower/enhancer rows (`religionBeliefPool`),
 * whichever hand is on the table.
 *
 * The simulation's two readings, asked rather than reimplemented: which one it is
 * is `BeliefOffer.pool`'s answer, exactly as `settleReroll` reads it when it
 * deals the replacement.
 */
function redealBag(state: GameState, player: Player): readonly BeliefId[] {
  const pool = player.pantheon.pending?.pool;
  if (pool === undefined) return beliefPool(state, player);
  const mine = heldReligions(state, player.id)[0];
  return mine === undefined ? [] : religionBeliefPool(mine, pool, state.smallDecks === true);
}

/**
 * A ruin's boons, each priced as a gift paid once (`explainLump`), and the best
 * one taken. Before 2026-12-28 the bot always took the first.
 *
 * The amounts are the simulation's own (`explainDiscoveryOffer`), so the bot
 * weighs the figures a player reads on the card. A boon that would be lost, such
 * as grain with no town to take it, is worth nothing. A unit is worth what the
 * build list says it is, a turn: priced as the hammers it costs, a free worker
 * lost to a bag of gold in 35 of 36 early ruins.
 */
export function discoveryDecision(
  state: GameState,
  player: Player,
  ctx: ValueContext,
  /** What one more of this unit is worth a turn, as the build list prices it (`unitRoleValue`, `bot.ts`). */
  unitWorth: (type: UnitTypeId) => Appraisal,
): BotDecision {
  const offer = player.pendingDiscovery;
  const payoffs = offer === undefined ? [] : explainDiscoveryOffer(state, player.id, offer);
  const rows = payoffs.map((payoff, index) => {
    const worth = boonWorth(ctx, payoff, discoveryDef(offer!.options[index]!).effect, unitWorth);
    return { label: payoff.name, score: worth.total, chosen: false, terms: worth.terms };
  });
  let best = 0;
  for (let index = 1; index < rows.length; index++) {
    if (rows[index]!.score > rows[best]!.score) best = index;
  }
  const chosen = rows[best];
  if (chosen !== undefined) chosen.chosen = true;
  const decision: BotDecision = {
    kind: 'draft',
    command: { type: 'chooseDiscovery', playerId: player.id, optionIndex: best },
    subject: seatName(state, player.id),
    summary: `Takes ${chosen?.label ?? 'the boon'}, the best of the ${rows.length} the site offers.`,
    candidates: rows,
  };
  if (offer !== undefined) decision.focus = { col: offer.col, row: offer.row };
  return decision;
}

/** What one boon is worth to this seat, in points a turn. */
function boonWorth(
  ctx: ValueContext,
  payoff: DiscoveryPayoff,
  effect: DiscoveryEffect,
  unitWorth: (type: UnitTypeId) => Appraisal,
): Appraisal {
  if (payoff.warning !== null) return appraise([{ label: `nothing lands: ${payoff.warning}`, value: 0 }]);
  if (effect.kind === 'unit') {
    return appraise([nest(`${payoff.unitName ?? effect.unitType}, as the build list prices one`, unitWorth(effect.unitType))]);
  }
  const voice = payoff.yield;
  if (voice === null) return appraise([]);
  // **Gold is worth the hammers it buys**, and not the live price of a coin. That
  // price is one purchase's (a warrior for an empty town), which a bag of gold
  // pays for once.
  const hammers =
    voice === 'gold' ? payoff.amount / RULES.production.goldPerHammer : voice === 'production' ? payoff.amount : 0;
  const terms = [
    voice === 'gold'
      ? nest(`${payoff.amount} gold, which buys ${round1(hammers)} hammers, once`, explainLump({ production: hammers }, ctx))
      : nest(`${payoff.amount} ${voice}, once`, explainLump({ [voice]: payoff.amount }, ctx)),
  ];
  // Hammers shorten what the towns are raising, as a mine's do.
  const premium = hammerTerm(hammers / incomeTurns(ctx), ctx);
  if (premium !== null) terms.push(premium);
  return appraise(terms);
}

/** The highest-scoring id of a plain list of options, ties to the first. */
function pickCard<Card extends CardId>(
  options: readonly (Card | undefined)[],
  priced: (id: Card) => Appraisal,
): { index: number; candidates: BotCandidate[] } {
  const candidates: BotCandidate[] = [];
  let bestIndex = 0;
  let bestScore = -Infinity;
  let bestCandidate: BotCandidate | null = null;
  for (let index = 0; index < options.length; index++) {
    const id = options[index];
    if (id === undefined) continue;
    const appraisal = priced(id);
    const candidate: BotCandidate = {
      label: cardName(id),
      score: appraisal.total,
      chosen: false,
      terms: appraisal.terms,
    };
    if (appraisal.total > bestScore) {
      bestScore = appraisal.total;
      bestIndex = index;
      bestCandidate = candidate;
    }
    candidates.push(candidate);
  }
  if (bestCandidate !== null) bestCandidate.chosen = true;
  return { index: bestIndex, candidates };
}

// --- what one card is worth to the seat -------------------------------------

/**
 * How much this bot likes one card: **what it pays this empire**, in the one
 * currency.
 *
 * The valuation is `explainCardEffects` (`value.ts`), which reads magnitudes off
 * the row rather than counting labels. Since bot batch BP3 the effects term is
 * the card's stamp, the sim's own reading of the empire's books with the card
 * in place, plus what a stamp cannot see (`CardReading`).
 *
 * **No deck term** (bot batch BP6, `docs/flags.md` (ooooooo) B1). Until BP6 this
 * added 14 points (`score.synergyBonus`) for each held card of the card's deck,
 * with a seated card counted twice and no cap. The audit found that the bonus
 * decided 42% of Order picks and was 60% of a typical offered card's price
 * (`docs/audit/bot-pass-3-card-values.md`, fault 1), so two-deck seats held one
 * deck only, and commissions worth nothing were drafted. The user asked why a
 * greedy pick on correct prices would need it, and ruled it out. A seating, a
 * re-seating and a new government's chairs read this price alone. A draft reads
 * `explainDraftCard`, which adds two small deck terms.
 */
export function scoreCard(
  player: Player,
  id: CardId,
  ctx: ValueContext,
  reading: CardReading = 'stamp',
): number {
  return explainCard(player, id, ctx, reading).total;
}

/**
 * `scoreCard`'s arithmetic, labelled. See `decision.ts`.
 *
 * **Stamped unless a caller says otherwise** (bot batch BP3): an offer, a chair
 * and a council are decisions about this card, and the bot takes the card's
 * stamp as its pay now (`explainCardEffects`). A caller that prices a whole pool
 * asks for the walk (`CardReading`).
 */
export function explainCard(player: Player, id: CardId, ctx: ValueContext, reading: CardReading = 'stamp') {
  const def = anyCardDef(id);
  // The card is handed to the reader, not only its effects: a growing card's
  // count is a fact about *this holding* (`CountKind`'s `tally`), so an
  // appraisal that did not say which card it was reading would price a counter
  // twelve occasions deep exactly as it prices an empty one.
  // **`explainCardEffects`, not `explainEffects`** (batch F2 of
  // `docs/fewer-things-plan.md`): a row whose whole text is a multiplier on the
  // deck or on the shelves is priced by the difference the board itself reads
  // (`V(deck ∪ card) − V(deck)`), and every other row by the same walk as ever.
  const terms: ValueTerm[] = [
    nest('what its effects are worth', explainCardEffects(id, def.effects ?? [], ctx, reading)),
  ];
  // What drafting it hands over (Dominion batch D5): a card whose whole text
  // is a unit on the draft has no effects to price. A card the seat already
  // holds has handed its unit over, so the term is left out. Otherwise the
  // slotting scorer, which reads this appraisal too, would seat a card that
  // does nothing in a chair.
  const alreadyDrafted = isOrderId(id) && player.statecraft.orders.includes(id);
  const drafted = alreadyDrafted ? 0 : onDraftWorth(id, ctx);
  if (drafted !== 0) terms.push({ label: 'what drafting it hands over', value: drafted });
  return appraise(terms);
}

/**
 * **What one card is worth as a pick in a draft**: its own price
 * (`explainCard`) and the deck terms (`deckTerms`). The arms that take a card
 * into the collection read this: the Order, Doctrine and belief offers
 * (`pickCard`), a reroll's estimate of the next hand (`expectedNextCard`) and the
 * culture price's estimate of it (the `cardWorth` closure in `bot.ts`). So
 * the hand on the table and the hand it is compared with are priced alike.
 */
export function explainDraftCard(
  player: Player,
  id: CardId,
  ctx: ValueContext,
  reading: CardReading = 'stamp',
): Appraisal {
  const own = explainCard(player, id, ctx, reading);
  const deck = deckTerms(player, id, ctx, own.total);
  return deck.length === 0 ? own : appraise([...own.terms, ...deck]);
}

/**
 * **The deck terms of a pick** (bot batch BP6, `docs/flags.md` (ooooooo) B1).
 * Empty for a card of no deck (a common Order, a belief) and for an Order the
 * seat already holds, which is not being drafted.
 *
 * The ruled version, the default:
 *
 *   · **a tie-break** of at most `score.deck.tieBreak` (2) points: the points
 *     times the share of the seat's held cards (Orders and Doctrines) that
 *     share a deck with this one. Two cards that pay the same break toward the
 *     deck the seat holds more of, and no price moves by more than that;
 *   · **the progress toward the Doctrines still to come**, for an Order: what
 *     the card adds to a Doctrine of the seat's decks whose pay counts the
 *     seat's Orders (`explainDoctrineProgress`, `value.ts`). It is the one
 *     thing a single card's price cannot see.
 *
 * The cautious version, when `score.deck.sharePerCard` is above nought: the
 * card gains that share of its own price for each held card of its decks, at
 * most `score.deck.shareCap`, in place of both terms above. A card worth
 * nothing or less gains nothing. It is the audit's first fix, kept behind the
 * knob so the two versions can be measured side by side.
 */
function deckTerms(player: Player, id: CardId, ctx: ValueContext, own: number): ValueTerm[] {
  const decks = decksOf(id);
  if (decks.length === 0) return [];
  if (isOrderId(id) && player.statecraft.orders.includes(id)) return [];
  const knobs = ctx.ai.score.deck;
  const words = decks.map((deck) => DECK_WORDS[deck]).join(' or ');
  const shared = heldOfDecks(player, decks);
  if (knobs.sharePerCard > 0) {
    const share = Math.min(Math.max(0, knobs.shareCap), knobs.sharePerCard * shared);
    if (share <= 0 || own <= 0) return [];
    return [
      {
        label:
          `the deck share: ${shared} held card${shared === 1 ? '' : 's'} of the ${words} deck × ` +
          `${round1(knobs.sharePerCard * 100)}% of the card's own ${round1(own)}, at most ${round1(knobs.shareCap * 100)}%`,
        value: share * own,
      },
    ];
  }
  const terms: ValueTerm[] = [];
  const held = heldCards(player);
  if (shared > 0 && held > 0 && knobs.tieBreak !== 0) {
    terms.push({
      label: `the deck tie-break: ${shared} of the ${held} cards held are of the ${words} deck × ${round1(knobs.tieBreak)}`,
      value: (knobs.tieBreak * shared) / held,
    });
  }
  if (isOrderId(id)) {
    const progress = explainDoctrineProgress(id, ctx);
    if (progress !== null) terms.push(nest('progress toward the Doctrines its decks still offer', progress));
  }
  return terms;
}

/** A card's own printed name, for a candidate row. */
export function cardName(id: CardId): string {
  return anyCardDef(id).name;
}

/**
 * **The decks a card calls home**, or none.
 *
 * `decks` is a field on `OrderDef` and `DoctrineDef` rather than on
 * `CardDefBase`, because the other card classes (beliefs, rites, legacies,
 * malices, a leader's abilities) are not dealt from a deck. So the reading asks
 * the two classes that have one and answers nothing for the rest. A common
 * Order (no deck, in every seat's pool) belongs to no deck and gets no deck
 * term.
 */
function decksOf(id: CardId): readonly DeckId[] {
  if (isOrderId(id)) return orderDef(id).decks;
  if (isDoctrineId(id)) return doctrineDef(id).decks;
  return [];
}

/**
 * **The held cards that share a deck with the named decks**: each Order held,
 * seated or not, and each Doctrine taken, once. A card of two decks shares with
 * either, as the draw's pool does (`ordersForDecks`).
 */
function heldOfDecks(player: Player, decks: readonly DeckId[]): number {
  const sc = player.statecraft;
  const shares = (id: CardId): boolean => decksOf(id).some((deck) => decks.includes(deck));
  let count = 0;
  for (const id of sc.orders) if (shares(id)) count += 1;
  for (const id of sc.doctrines) if (shares(id)) count += 1;
  return count;
}

/** Every card the seat holds that the tie-break counts: its Orders and its Doctrines. */
function heldCards(player: Player): number {
  return player.statecraft.orders.length + player.statecraft.doctrines.length;
}

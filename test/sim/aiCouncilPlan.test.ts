/**
 * Whole councils compared (step 6 of `docs/plans/bot-decision-forecasts.md`).
 *
 *   - `seatBest` finds the best council, checked against every arrangement;
 *   - a new card is charged for a card in a chair it can take, and no other;
 *   - a previewed swap is the council the real commands leave, and its books
 *     are the books after them;
 *   - a sealed chair takes no part in a swap, and a finished swap stays put;
 *   - a previewed government is the government after the real adoption;
 *   - the bot Reforms for a weak hand and keeps a strong one, at any count.
 */
import { describe, expect, it } from 'vitest';

import { valueContext } from '../../src/ai/bot';
import {
  adoptionTable,
  councilWith,
  orderDecision,
  pickPricer,
  explainDraftCard,
  reslotDecision,
  slottingDecision,
} from '../../src/ai/council';
import { type PricedCard, displacedBy, seatBest } from '../../src/ai/councilPlan';
import { foldTerms } from '../../src/ai/decision';
import { explainCouncilChange } from '../../src/ai/value';
import { applyCommand, type Command } from '../../src/sim/commands';
import { restoreState, snapshotState } from '../../src/sim/game';
import { type GameState, type Player, bumpRevision, playerById } from '../../src/sim/state';
import { neverSeatedError, slotTypesOf, unslotOrderError } from '../../src/sim/statecraft';
import {
  type ChairType,
  type OrderId,
  GOVERNMENT_IDS,
  ORDER_IDS,
  governmentDef,
  governmentsAtTier,
  orderDef,
  orderFitsSlot,
  orderType,
} from '../../src/sim/statecraftData';
import { readEmpire } from '../../src/sim/readings';
import { recordedGame } from './recordedGameHelpers';

const LIVE = ORDER_IDS.filter((id) => orderDef(id).retired !== true);
const MIXED = 'theMixedConstitution' as OrderId;
const DIVAN = 'magisterialTheDivan' as OrderId;

const ofType = (type: ReturnType<typeof orderType>): OrderId[] =>
  LIVE.filter(
    (id) => orderType(id) === type && orderDef(id).commission === undefined && orderDef(id).charter === undefined,
  );

function copy(state: GameState): GameState {
  return restoreState(snapshotState(state));
}

function send(state: GameState, command: Command): void {
  const result = applyCommand(state, command);
  expect(result.ok ? '' : result.error).toBe('');
}

const cardsOf = (player: Player): (string | null)[] => player.statecraft.slots.map((slot) => slot?.card ?? null);

/** A seat of a recorded game with every seal lifted, and these cards added to its bench. */
function seatAt(turn: 61 | 81, playerId: number, extra: OrderId[] = []): { state: GameState; player: Player } {
  const { state } = recordedGame('six-standard', turn);
  const player = playerById(state, playerId)!;
  for (const slot of player.statecraft.slots) if (slot) slot.sealedUntil = 0;
  for (const id of extra) if (!player.statecraft.orders.includes(id)) player.statecraft.orders.push(id);
  state.turnEnded[playerId] = false;
  bumpRevision(state);
  return { state, player };
}

describe('the best council', () => {
  it('is the best of every arrangement', () => {
    const chairs: ChairType[] = ['military', 'economic', 'civic', 'wildcard'];
    const some = [
      ...ofType('military').slice(0, 2),
      ...ofType('economic').slice(0, 2),
      ...ofType('civic').slice(0, 1),
      ...ofType('wildcard').slice(0, 1),
    ];
    const most = (at: number, left: PricedCard[]): number => {
      if (at === chairs.length) return 0;
      let best = most(at + 1, left);
      for (const card of left) {
        if (!orderFitsSlot(card.id, chairs[at]!)) continue;
        best = Math.max(best, card.worth + most(at + 1, left.filter((one) => one !== card)));
      }
      return best;
    };
    for (let round = 0; round < 60; round++) {
      const cards = some.map((id, at) => ({ id, worth: ((round * 31 + at * 17) % 23) - 4 }));
      expect(seatBest(chairs, cards, orderFitsSlot).total).toBe(most(0, cards));
    }
  });

  it('charges a new card for a card in a chair it can take, not for a weaker one elsewhere', () => {
    const [soldier] = ofType('military');
    const [trader, newTrader] = ofType('economic');
    const cards = [
      { id: soldier!, worth: 1 },
      { id: trader!, worth: 30 },
    ];
    const out = displacedBy(['military', 'economic'], cards, orderFitsSlot);
    expect(out(newTrader!)).toEqual({ card: trader, worth: 30 });
    expect(out(ofType('military')[1]!)).toEqual({ card: soldier, worth: 1 });
    // A card that no chair takes gains nothing from one.
    expect(out(ofType('civic')[0]!).worth).toBe(Infinity);
    // An empty chair costs nothing.
    expect(displacedBy(['economic', 'wildcard'], cards, orderFitsSlot)(newTrader!).card).toBe(soldier);
    expect(displacedBy(['economic', 'wildcard', 'wildcard'], cards, orderFitsSlot)(newTrader!).worth).toBe(0);
  });
});

describe('a previewed swap', () => {
  it('is the council and the books the real commands leave', () => {
    let checked = 0;
    for (const [turn, extra] of [
      [81, []],
      [81, [DIVAN]],
      [61, [DIVAN]],
    ] as const) {
      for (const id of [0, 1, 2]) {
        const { state, player } = seatAt(turn, id, [...extra]);
        const sc = player.statecraft;
        const bench = sc.orders.filter(
          (card) => !cardsOf(player).includes(card) && neverSeatedError(sc, card) === null,
        );
        for (let chair = 0; chair < sc.slots.length; chair++) {
          if (sc.slots[chair] === null) continue;
          const card = [...bench].reverse().find((one) => orderFitsSlot(one, slotTypesOf(sc)[chair]!));
          if (card === undefined) continue;
          const before = snapshotState(state);
          const after = councilWith(state, player, chair, card)!;
          expect(snapshotState(state)).toBe(before);
          const real = copy(state);
          send(real, { type: 'unslotOrder', playerId: id, slotIndex: chair });
          send(real, { type: 'slotOrder', playerId: id, cardId: card, slotIndex: chair });
          expect(cardsOf(after)).toEqual(cardsOf(playerById(real, id)!));
          const board = { ...state, players: state.players.map((one) => (one.id === id ? after : one)) };
          expect(readEmpire(board, id).totals).toEqual(readEmpire(real, id).totals);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('moves the council as the rules do when the card that widened the fit leaves', () => {
    const { state, player } = seatAt(81, 0, [MIXED]);
    const sc = player.statecraft;
    const layout = slotTypesOf(sc);
    const wild = layout.indexOf('wildcard');
    const typed = layout.indexOf('civic');
    const misfit = ofType('military').find((id) => !cardsOf(player).includes(id))!;
    sc.orders.push(misfit);
    sc.slots[wild] = { card: MIXED, sealedUntil: 0 };
    sc.slots[typed] = { card: misfit, sealedUntil: 0 };
    bumpRevision(state);
    const after = councilWith(state, player, wild, null)!;
    const real = copy(state);
    send(real, { type: 'unslotOrder', playerId: 0, slotIndex: wild });
    expect(cardsOf(after)).toEqual(cardsOf(playerById(real, 0)!));
    expect(cardsOf(after)[typed]).not.toBe(misfit);
  });

  it('is worth nothing when nothing changes, and the reverse of its own undoing', () => {
    const { state, player } = seatAt(81, 1);
    const ctx = valueContext(state, player);
    expect(explainCouncilChange(ctx, player).total).toBe(0);
    const chair = player.statecraft.slots.findIndex((slot) => slot !== null);
    const change = explainCouncilChange(ctx, councilWith(state, player, chair, null)!);
    expect(foldTerms(change.terms)).toBe(change.total);
  });
});

describe('the swap the bot makes', () => {
  it('leaves sealed chairs alone, gains by the whole council, and is not undone', () => {
    let swaps = 0;
    for (const id of [0, 1, 2, 3, 4, 5]) {
      const { state, player } = seatAt(81, id);
      // Each seat looks once a seal's length, so walk to its turn.
      let decision = null;
      for (let turn = 0; turn < 8 && decision === null; turn++, state.turn++, bumpRevision(state)) {
        const ctx = () => valueContext(state, player);
        if (slottingDecision(state, player, ctx) !== null) break;
        decision = reslotDecision(state, player, ctx);
        if (decision !== null) {
          const chosen = decision.candidates.find((row) => row.chosen)!;
          expect(foldTerms(chosen.terms)).toBeCloseTo(chosen.score, 9);
          expect(chosen.terms[1]!.value).toBeGreaterThan(0);
          const { slotIndex } = decision.command as { slotIndex: number };
          expect(unslotOrderError(state, id, slotIndex)).toBeNull();
          const left = player.statecraft.slots[slotIndex]!.card;
          send(state, decision.command);
          const fill = slottingDecision(state, player, ctx)!;
          const seated = fill.command as { cardId: OrderId; slotIndex: number };
          expect(seated.cardId === left && seated.slotIndex === slotIndex).toBe(false);
          swaps += 1;
          break;
        }
      }
    }
    expect(swaps).toBeGreaterThan(0);

    const { state, player } = seatAt(81, 0);
    for (const slot of player.statecraft.slots) if (slot) slot.sealedUntil = state.turn + 99;
    for (let turn = 0; turn < 6; turn++, state.turn++) {
      bumpRevision(state);
      expect(reslotDecision(state, player, () => valueContext(state, player))).toBeNull();
    }
  });
});

describe('a previewed government', () => {
  it('has the chairs of the real adoption, and is compared with the present one', () => {
    const { state, player } = seatAt(81, 0);
    const now = governmentDef(player.statecraft.government).tier;
    const options = governmentsAtTier(now + 1);
    player.statecraft.pendingGovernment = { tier: now + 1, options };
    delete player.statecraft.pendingDoctrine;
    bumpRevision(state);
    const table = adoptionTable(state, player, options, () => valueContext(state, player));
    options.forEach((_id, choiceIndex) => {
      const real = copy(state);
      send(real, { type: 'adoptGovernment', playerId: 0, choiceIndex });
      const row = table.candidates[choiceIndex]!;
      const chairs = row.terms.filter((term) => term.label.startsWith('a '));
      expect(chairs.length).toBe(playerById(real, 0)!.statecraft.slots.length);
      expect(foldTerms(row.terms)).toBe(row.score);
    });
    expect(GOVERNMENT_IDS).toContain(options[table.index]);
  });
});

describe('a pick', () => {
  it('is worth its price less the card it pushes out, and never less than nothing for a chair', () => {
    const { state, player } = seatAt(81, 0);
    const ctx = valueContext(state, player);
    const priced = pickPricer(player, ctx, 'walk');
    let charged = 0;
    for (const id of LIVE.filter((one) => !player.statecraft.orders.includes(one)).slice(0, 80)) {
      const whole = explainDraftCard(player, id, ctx, 'walk').total;
      const gain = priced(id);
      expect(foldTerms(gain.terms)).toBe(gain.total);
      expect(gain.total).toBeLessThanOrEqual(whole + 1e-9);
      if (neverSeatedError(player.statecraft, id) !== null) expect(gain.total).toBe(whole);
      if (gain.total < whole - 1e-9) charged += 1;
    }
    expect(charged).toBeGreaterThan(0);
  });
});

describe('a hand and a Reform', () => {
  it('is decided by what each is worth, and not by a count of hands', () => {
    const { state, player } = seatAt(81, 1);
    const sc = player.statecraft;
    delete sc.pendingDoctrine;
    delete sc.pendingGovernment;
    delete sc.upgrading;
    bumpRevision(state);
    const priced = pickPricer(player, valueContext(state, player), 'walk');
    const worth = new Map(LIVE.map((id) => [id, priced(id).total]));
    const ranked = LIVE.filter((id) => !sc.orders.includes(id)).sort((a, b) => worth.get(b)! - worth.get(a)!);
    // Many hands into the tier, where the next hand costs much. The same seat
    // keeps a strong hand and gives up a weak one.
    const decide = (options: OrderId[], picks: number) => {
      sc.pendingOrder = { options, price: 1 };
      sc.tierPicks = picks;
      player.culturePool = 300;
      // No reroll, so the hand is taken or given up.
      player.faithPool = 0;
      player.gold = 0;
      sc.freeRerolls = 0;
      bumpRevision(state);
      return orderDecision(state, player, () => valueContext(state, player));
    };
    expect(decide(ranked.slice(0, 3), 24).command.type).toBe('chooseOrder');
    const weak = decide(ranked.slice(-3), 24);
    expect(weak.command.type).toBe('reform');
    expect(weak.candidates).toHaveLength(2);
    for (const row of weak.candidates) expect(foldTerms(row.terms)).toBeCloseTo(row.score, 9);
    // The old rule gave up every fifth hand, however good it was.
    expect(decide(ranked.slice(0, 3), 5).command.type).toBe('chooseOrder');
    send(state, weak.command);
  });
});

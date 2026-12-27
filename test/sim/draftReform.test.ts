/**
 * The Reform (the user, 2026-12-23, `docs/plans/draft-reform-2026-12-23.md`): the
 * third answer to an Order hand. The seat takes no card, moves to the next tier,
 * and pays that tier's price from then on.
 *
 * The price table is `statecraftPacing.test.ts`. What each tier deals is
 * `decks.test.ts`.
 */

import { describe, expect, it } from 'vitest';

import { reformDecision } from '../../src/ai/council';
import { AI } from '../../src/ai/aiConfig';
import type { Command } from '../../src/sim/commands';
import { dispatch, loadGame, restoreState, saveGame, snapshotState } from '../../src/sim/game';
import { type Player, bumpRevision } from '../../src/sim/state';
import {
  draftCost,
  deckUpgradeOf,
  deckUpgradePrice,
  draftCostAfterReform,
  draftExhausted,
  draftSettledBy,
  eligibleFor,
  nextDraftCost,
  nextTierOf,
  reformError,
  runStatecraft,
  settleDraft,
  statecraftBlocker,
} from '../../src/sim/statecraft';
import { type Band, governmentsAtTier } from '../../src/sim/statecraftData';
import { TECH_IDS, techDef } from '../../src/sim/techData';
import { createGame } from './newGameHelpers';

const REFORM: Command = { type: 'reform', playerId: 0 };

function game(seed = 7) {
  return createGame({
    seed,
    sizeName: 'duel',
    players: [
      { name: 'Ada', color: '#d4502e', isHuman: true },
      { name: 'Bey', color: '#1f8a85', isHuman: true },
    ],
    barbarians: false,
  });
}

/** Seat 0 in this tier with a bought hand on the table and no culture left. */
function withHand(tier: Band = 0, picks = 0) {
  const g = game();
  const player = g.state.players[0]!;
  player.statecraft.tier = tier;
  player.statecraft.tierPicks = picks;
  player.culturePool = draftCost(tier, picks);
  bumpRevision(g.state);
  expect(settleDraft(g.state, player)).not.toBeNull();
  return { g, player, sc: player.statecraft };
}

/** Seat 0 knows one technology of this age. */
function knowAge(g: ReturnType<typeof game>, age: number): void {
  g.state.players[0]!.techsResearched.push(TECH_IDS.find((id) => techDef(id).age === age)!);
  bumpRevision(g.state);
}

/** The command is refused with these words, and changes nothing. */
function refused(g: ReturnType<typeof game>, words: string): void {
  const before = snapshotState(g.state);
  const result = dispatch(g, REFORM);
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error).toContain(words);
  expect(snapshotState(g.state)).toBe(before);
}

describe('what a Reform does', () => {
  it('gives up the hand, opens the next tier’s governments and starts that tier’s price', () => {
    const { g, player, sc } = withHand(0, 3);
    const orders = [...sc.orders];
    expect(nextDraftCost(g.state, player)).toBe(draftCost(0, 4));
    expect(draftCostAfterReform(g.state, player)).toBe(draftCost(1, 0));
    player.culturePool = deckUpgradePrice(1);
    expect(dispatch(g, REFORM).ok).toBe(true);
    expect(sc.pendingOrder).toBeUndefined();
    expect(sc.orders).toEqual(orders);
    expect([sc.tier, sc.tierPicks]).toEqual([1, 0]);
    expect(sc.pendingGovernment).toEqual({ tier: 1, options: governmentsAtTier(1) });
    expect(nextDraftCost(g.state, player)).toBe(draftCost(1, 0));
    // The government waits for the player, and the turn may end.
    expect(statecraftBlocker(player)).toBeNull();
  });

  it('costs five first drafts of the tier it leaves, up to Tier IV', () => {
    for (const tier of [0, 1, 2, 3] as const) {
      expect(deckUpgradePrice((tier + 1) as Band)).toBe(5 * draftCost(tier, 0));
    }
    const { g, player, sc } = withHand();
    player.culturePool = deckUpgradePrice(1) + 9;
    expect(dispatch(g, REFORM).ok).toBe(true);
    expect([sc.tier, player.culturePool]).toEqual([1, 9]);
  });

  it('answers a free hand too, and a free hand never raises the price', () => {
    const g = game();
    const player = g.state.players[0]!;
    const sc = player.statecraft;
    sc.waitingOrderOffers = 1;
    runStatecraft(g.state);
    expect(sc.pendingOrder).toBeDefined();
    expect(sc.pendingOrder!.price).toBeUndefined();
    expect(sc.tierPicks).toBe(0);
    player.culturePool = deckUpgradePrice(1);
    expect(dispatch(g, REFORM).ok).toBe(true);
    expect(sc.tier).toBe(1);
  });

  it('opens Tier V from Tier IV with no government and the same price', () => {
    const { g, player, sc } = withHand(4, 2);
    knowAge(g, 4);
    player.culturePool = deckUpgradePrice(5);
    const price = nextDraftCost(g.state, player);
    expect(draftCostAfterReform(g.state, player)).toBe(price);
    expect(dispatch(g, REFORM).ok).toBe(true);
    expect(sc.tier).toBe(5);
    expect(sc.pendingGovernment).toBeUndefined();
    expect(nextDraftCost(g.state, player)).toBe(price);
    expect(nextTierOf(g.state, player)).toBeNull();
  });
});

describe('a tier with a price', () => {
  it('holds from the first tier: Tier I takes culture too', () => {
    const { g, player, sc } = withHand();
    expect(dispatch(g, REFORM).ok).toBe(true);
    expect([sc.tier, sc.upgrading]).toEqual([0, true]);
    player.culturePool = deckUpgradePrice(1);
    settleDraft(g.state, player);
    expect([sc.tier, sc.upgrading, player.culturePool]).toEqual([1, undefined, 0]);
  });

  it('takes the seat’s culture and deals no hand until the price is met', () => {
    const { g, player, sc } = withHand(2, 4);
    knowAge(g, 2);
    const price = deckUpgradePrice(3);
    expect(price).toBeGreaterThan(draftCost(2, 5));
    expect(dispatch(g, REFORM).ok).toBe(true);
    // The hand is gone and the old tier stands while the seat pays.
    expect([sc.tier, sc.upgrading, sc.pendingOrder]).toEqual([2, true, undefined]);
    expect(deckUpgradeOf(g.state, player)).toEqual({ tier: 3, cost: price });
    player.culturePool = price - 1;
    expect(settleDraft(g.state, player)).toBeNull();
    expect([sc.tier, sc.pendingOrder, player.culturePool]).toEqual([2, undefined, price - 1]);
    expect(draftExhausted(g.state, player)).toBe(false);
    expect(draftSettledBy(g.state, player, 1)).toBe('your upgrade to Tier III');
    refused(g, 'already paying to open Tier III');
    // Paid: the tier opens with its governments, and the rest stays in the pool.
    player.culturePool = price + 7;
    settleDraft(g.state, player);
    expect([sc.tier, sc.tierPicks, sc.upgrading, player.culturePool]).toEqual([3, 0, undefined, 7]);
    expect(sc.pendingGovernment).toEqual({ tier: 3, options: governmentsAtTier(3) });
  });

  it('opens at once for a seat that already holds the culture', () => {
    const { g, player, sc } = withHand(3);
    knowAge(g, 3);
    player.culturePool = deckUpgradePrice(4) + 3;
    expect(dispatch(g, REFORM).ok).toBe(true);
    expect([sc.tier, sc.upgrading, player.culturePool]).toEqual([4, undefined, 3]);
  });

  it('still deals a free hand from the old tier, and opens the new tier after its answer', () => {
    const { g, player, sc } = withHand(2);
    knowAge(g, 2);
    sc.waitingOrderOffers = 1;
    expect(dispatch(g, REFORM).ok).toBe(true);
    expect(sc.pendingOrder).toBeDefined();
    player.culturePool = deckUpgradePrice(3);
    settleDraft(g.state, player);
    expect(sc.tier).toBe(2);
    expect(dispatch(g, { type: 'chooseOrder', playerId: 0, optionIndex: 0 }).ok).toBe(true);
    settleDraft(g.state, player);
    expect(sc.tier).toBe(3);
  });

  it('keeps the culture when the last age opens before Tier V is paid for', () => {
    const { g, player, sc } = withHand(4);
    knowAge(g, 4);
    expect(dispatch(g, REFORM).ok).toBe(true);
    expect(sc.upgrading).toBe(true);
    g.state.players[1]!.techsResearched.push('alchemy');
    player.culturePool = 100;
    bumpRevision(g.state);
    settleDraft(g.state, player);
    expect([sc.tier, sc.upgrading, player.culturePool]).toEqual([4, undefined, 100]);
  });
});

describe('when a Reform is refused', () => {
  it('needs an Order hand to answer', () => {
    refused(game(), 'when you have an Order hand to answer');
  });

  it('waits until the last government is chosen, so none is lost', () => {
    const { g, sc } = withHand();
    sc.pendingGovernment = { tier: 1, options: governmentsAtTier(1) };
    refused(g, 'Choose your waiting government');
  });

  it('stops at the last tier', () => {
    const { g } = withHand(5);
    refused(g, 'no higher tier');
  });

  it('does not open Tier V once the last age deals it to everybody', () => {
    const { g, player } = withHand(4);
    g.state.players[1]!.techsResearched.push('alchemy');
    bumpRevision(g.state);
    expect(nextTierOf(g.state, player)).toBeNull();
    refused(g, 'no higher tier');
    // An earlier tier still has governments to offer.
    player.statecraft.tier = 3;
    expect(nextTierOf(g.state, player)).toBe(4);
  });

  it('opens a tier at most one above the research age', () => {
    // Age I reaches Tier II and stops there.
    const early = withHand(1);
    expect(reformError(early.g.state, 0)).toBeNull();
    for (const [tier, age, words] of [[2, 1, 'Age II.'], [3, 2, 'Age III.'], [4, 3, 'Age IV.']] as const) {
      const { g, player } = withHand(tier);
      if (age > 1) knowAge(g, age);
      refused(g, words);
      // The bots ask the same rule, and take a card instead.
      player.statecraft.tierPicks = 20;
      expect(reformDecision(g.state, player)).toBeNull();
      knowAge(g, age + 1);
      expect(reformError(g.state, 0)).toBeNull();
    }
  });

  it('is refused to a seat that has ended its turn', () => {
    const { g } = withHand();
    g.state.turnEnded[0] = true;
    refused(g, 'has ended turn');
  });
});

describe('a tier with no cards left', () => {
  function spent(culture: number): { g: ReturnType<typeof game>; player: Player } {
    const g = game();
    const player = g.state.players[0]!;
    player.statecraft.orders.push(...eligibleFor(g.state, player));
    player.culturePool = culture;
    bumpRevision(g.state);
    return { g, player };
  }

  it('is left for the price of the draft that cannot be dealt', () => {
    const { g, player } = spent(draftCost(0, 0) + deckUpgradePrice(1) + 5);
    expect(reformError(g.state, 0)).toBeNull();
    expect(dispatch(g, REFORM).ok).toBe(true);
    expect(player.culturePool).toBe(5);
    expect(player.statecraft.tier).toBe(1);
  });

  it('is not left without that culture', () => {
    const { g } = spent(draftCost(0, 0) - 1);
    refused(g, 'when you have an Order hand to answer');
  });
});

describe('saves', () => {
  it('keeps the tier and the count through a snapshot', () => {
    const { g, sc } = withHand(2, 3);
    const back = restoreState(snapshotState(g.state)).players[0]!.statecraft;
    expect([back.tier, back.tierPicks]).toEqual([sc.tier, sc.tierPicks]);
  });

  it('replays a Reform from the log to the same state', () => {
    // The culture comes from play, because a replay reads the log alone.
    const g = game(11);
    for (let turn = 0; turn < 60 && g.state.players[0]!.statecraft.tier === 0; turn++) {
      const settler = g.state.units.find((unit) => unit.ownerId === 0 && unit.type === 'settler');
      if (settler) dispatch(g, { type: 'foundCity', playerId: 0, settlerUnitId: settler.id } as Command);
      // Answers the hand the last turn dealt, when it dealt one.
      dispatch(g, REFORM);
      for (const playerId of [0, 1]) {
        dispatch(g, { type: 'chooseOrder', playerId, optionIndex: 0 });
        dispatch(g, { type: 'endTurn', playerId } as Command);
      }
    }
    expect(g.state.players[0]!.statecraft.tier).toBe(1);
    const replayed = loadGame(saveGame(g));
    expect(snapshotState(replayed.state)).toBe(snapshotState(g.state));
  });
});

describe('the bots', () => {
  it('Reform once they have bought their cards in the tier, and not before', () => {
    const need = AI.reform.cardsPerTier;
    const early = withHand(0, need - 1);
    expect(reformDecision(early.g.state, early.player)).toBeNull();
    const ready = withHand(0, need);
    expect(reformDecision(ready.g.state, ready.player)?.command).toEqual(REFORM);
  });

  it('leave a tier with no cards left', () => {
    const g = game();
    const player = g.state.players[0]!;
    player.statecraft.orders.push(...eligibleFor(g.state, player));
    player.culturePool = 100;
    bumpRevision(g.state);
    expect(reformDecision(g.state, player)?.command).toEqual(REFORM);
  });
});

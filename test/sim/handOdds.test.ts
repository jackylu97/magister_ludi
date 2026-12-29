/**
 * What the best card of an unseen hand is worth (`src/ai/handOdds.ts`). Each
 * reading is compared with a plain list of every hand, or with the simulation's
 * own dealers over many deals.
 */
import { describe, expect, it } from 'vitest';
import {
  type HandOdds,
  bestOfHand,
  deckHand,
  evenHand,
  expectedBest,
  handFromBags,
  rerollGain,
  sampleHand,
  weightedHand,
} from '../../src/ai/handOdds';
import { orderHand } from '../../src/ai/value';
import { drawGreatPersonOffer, greatPersonBag } from '../../src/sim/greatPeople';
import {
  cardRareWeight,
  drawDoctrineOffer,
  drawOrderOffer,
  expectedHandBags,
  orderRarityBase,
} from '../../src/sim/statecraft';
import { doctrineDeal } from '../../src/sim/statecraft/draft';
import { DECK_IDS, type DoctrineId, doctrineDef } from '../../src/sim/statecraftData';
import { bumpRevision, type GameState, type Player } from '../../src/sim/state';
import { recordedGame } from './recordedGameHelpers';

it('draws distinct cards and removes a winner from every later position', () => {
  const pool = [1, 2, 100];
  const hand = handFromBags([pool, pool, [100, 2]], () => 'one', () => 1);
  for (let path = 0; path < 6; path++) {
    const held = new Set<number>();
    let total = 0;
    for (let round = 0; round < 3; round++) {
      const options = sampleHand(hand, held, path + round * 6);
      expect(new Set(options).size).toBe(options.length);
      expect(options.every(card => !held.has(card))).toBe(true);
      const winner = Math.max(...options);
      total += winner;
      held.add(winner);
    }
    expect(total).toBe(103);
    expect(sampleHand(hand, held, path)).toEqual([]);
  }
  expect(pool).toEqual([1, 2, 100]);
});

/** The mean best over every hand a weighted dealer can deal, by walking them all. */
function walked(cards: readonly number[], weights: readonly number[], count: number, best = -Infinity): number {
  if (count === 0 || cards.length === 0) return best;
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return cards.reduce((sum, card, at) => {
    const rest = cards.filter((_, index) => index !== at);
    const left = weights.filter((_, index) => index !== at);
    return sum + (weights[at]! / total) * walked(rest, left, count - 1, Math.max(best, card));
  }, 0);
}

const itself = (value: number): number => value;

describe('the best card of an unseen hand', () => {
  it('finds the best of three cards in two draws with a chance of two thirds', () => {
    const spread = bestOfHand(evenHand([1, 2, 3], 2), itself);
    expect(spread.map((row) => row.value)).toEqual([2, 3]);
    expect(spread[1]!.chance).toBeCloseTo(2 / 3, 12);
    expect(expectedBest(evenHand([1, 2, 3], 2), itself)).toBeCloseTo(8 / 3, 12);
  });

  it('reads a one-card hand as the mean, and a hand of the whole pool as its best card', () => {
    expect(expectedBest(evenHand([1, 2, 9], 1), itself)).toBeCloseTo(4, 12);
    expect(expectedBest(evenHand([1, 2, 9], 3), itself)).toBeCloseTo(9, 12);
    // A hand cannot hold more cards than the pool.
    expect(expectedBest(evenHand([5], 3), itself)).toBe(5);
    expect(expectedBest(evenHand([4, 4, 4], 2), itself)).toBeCloseTo(4, 12);
    expect(expectedBest(evenHand([-3, -8], 1), itself)).toBeCloseTo(-5.5, 12);
    expect(expectedBest(evenHand([], 3), itself)).toBe(0);
    expect(expectedBest(evenHand([1], 0), itself)).toBe(0);
  });

  it('agrees with a walk of every hand when the cards have weights', () => {
    const cards = [3, 14, 15, 9, 26, 5];
    const weights = [1000, 1700, 1000, 1300, 1000, 1700];
    for (const count of [1, 2, 3, 4]) {
      expect(expectedBest(weightedHand(cards, weights, count), itself)).toBeCloseTo(walked(cards, weights, count), 9);
    }
  });

  it('never deals one card twice when two bags share it', () => {
    const shared = [1, 10];
    const hand = handFromBags([shared, shared], () => 'one', () => 1);
    expect(expectedBest(hand, itself)).toBeCloseTo(10, 12);
    // The second bag holds one card of the first, so it deals nothing when that card is gone.
    const part = [10];
    expect(expectedBest(handFromBags([shared, part], () => 'one', () => 1), itself)).toBeCloseTo(10, 12);
  });

  it('draws a position from its deck, and from the whole bag when the deck is empty', () => {
    const decks: Record<number, string[]> = { 1: ['a'], 2: ['a'], 50: ['b'] };
    const from = (positions: (string | null)[]): HandOdds<number> => deckHand([1, 2, 50], (card) => decks[card]!, positions);
    expect(expectedBest(from(['a']), itself)).toBeCloseTo(1.5, 12);
    expect(expectedBest(from(['a', 'b']), itself)).toBe(50);
    // The second position of deck b falls back to the bag.
    expect(expectedBest(from(['b', 'b']), itself)).toBe(50);
    expect(expectedBest(from(['c']), itself)).toBeCloseTo(53 / 3, 12);
  });

  it('values the right to a new hand by the hands it would replace', () => {
    const spread = bestOfHand(evenHand([0, 10], 1), itself);
    expect(rerollGain(spread, 5)).toBeCloseTo(2.5, 12);
    expect(rerollGain(spread, 0)).toBe(0);
  });
});

describe('the dealers', () => {
  const DEALS = 4000;

  /** The mean best of many real deals. The board's own random state moves on. */
  function dealt<Card>(deal: () => readonly Card[], score: (card: Card) => number): number {
    let sum = 0;
    for (let index = 0; index < DEALS; index++) sum += Math.max(...deal().map(score));
    return sum / DEALS;
  }

  /** A score with no pattern, from 0 to 100, for a card of any kind. */
  const mark = (id: string): number => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 101, 7);

  function seat(): { state: GameState; player: Player } {
    const { state } = recordedGame('six-standard', 61);
    return { state, player: state.players[3]! };
  }

  it('deal Orders at the odds the forecast reads', () => {
    const { state, player } = seat();
    for (const reroll of [false, true]) {
      const hand = orderHand(
        expectedHandBags(state, player, undefined, undefined, undefined, reroll),
        cardRareWeight(state, player.id),
        orderRarityBase(state, player),
      );
      const real = dealt(() => drawOrderOffer(state, player, reroll).options, mark);
      expect(Math.abs(expectedBest(hand, mark) - real)).toBeLessThan(1.5);
    }
  });

  it('deal great people at the odds the forecast reads', () => {
    const { state, player } = seat();
    const bag = greatPersonBag(state, player, undefined, true);
    expect(bag.wanted).toBeGreaterThan(1);
    const real = dealt(() => drawGreatPersonOffer(state, player, undefined, true).options, mark);
    expect(Math.abs(expectedBest(weightedHand(bag.candidates, bag.weights, bag.wanted), mark) - real)).toBeLessThan(1.5);
  });

  it('deal Doctrines from the positions the forecast reads, for a seat of two decks and of all six', () => {
    for (const rainbow of [false, true]) {
      const { state, player } = seat();
      if (rainbow) player.decks = [...DECK_IDS];
      bumpRevision(state);
      const { bag, hands } = doctrineDeal(state, player, 2, true);
      expect(bag.length).toBeGreaterThan(4);
      const each = hands.map((positions) => expectedBest(deckHand(bag, (id) => doctrineDef(id).decks, positions), mark));
      const forecast = each.reduce((sum, value) => sum + value, 0) / each.length;
      const real = dealt<DoctrineId>(() => drawDoctrineOffer(state, player, 2, true).options, mark);
      expect(Math.abs(forecast - real)).toBeLessThan(1.5);
    }
  });
});

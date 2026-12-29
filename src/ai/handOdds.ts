/**
 * **The value of the best card in a hand that has not been dealt**
 * (`docs/plans/bot-decision-forecasts.md`, step 3).
 *
 * A player who opens a hand takes its best card, not its average card. So the
 * bot prices an unknown hand by the expected value of its best card, over the
 * draw that the simulation performs. Nothing here rolls and nothing samples.
 *
 * **A hand is a list of draws from groups.** Every dealer in the game picks
 * evenly inside some group of cards and removes the card that it picked. The
 * dealers differ in how they choose the group:
 *
 *   - a Belief hand has one group;
 *   - an Order draw chooses a rarity by its odds, then a card inside it;
 *   - a great person draw chooses by weight, so names of one weight are a group;
 *   - a Doctrine draw is even over the Doctrines that its position allows.
 *
 * The dealer cannot tell the cards of one group apart. So the chances of how many
 * cards each group gives do not depend on what the cards are worth, and there are
 * few such cases. Inside a case, the chance that every card is worth `v` or less
 * is a simple product. The expected best is the sum of the values, each
 * multiplied by the chance that it is the best.
 *
 * **It is exact, removal included.** The older reading (`expectedBestOrder`
 * before this step) treated the cards of a hand as separate draws, so it could
 * deal the best card of a small pool twice.
 */

/** Cards that the dealer cannot tell apart. */
export interface HandGroup<Card> {
  cards: readonly Card[];
}

/**
 * One draw. Given how many cards each group still holds, the share of the
 * chance that each group has. The shares need not add up to one. A draw that
 * gives every group nothing deals nothing.
 */
export type HandDraw = (left: readonly number[]) => readonly number[];

/** A hand as its dealer deals it. */
export interface HandOdds<Card> {
  groups: readonly HandGroup<Card>[];
  draws: readonly HandDraw[];
}

/**
 * One possible hand for a sequence of drafts. Use the same sample index for
 * competing plans. This keeps their draws comparable without reading game RNG.
 * The Halton sequence spreads a short run of samples across each position.
 */
export function sampleHand<Card>(hand: HandOdds<Card>, held: ReadonlySet<Card>, index: number): Card[] {
  const groups = hand.groups.map(group => group.cards.filter(card => !held.has(card)));
  const left = groups.map(group => group.length);
  const cards: Card[] = [];
  for (const [position, draw] of hand.draws.entries()) {
    const weights = draw(left);
    let at = fraction(index + 1, DRAW_BASES[position % DRAW_BASES.length]!) * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < groups.length; i++) {
      const weight = weights[i]!;
      if (at < weight) {
        const group = groups[i]!;
        const slot = Math.min(group.length - 1, Math.floor(at * group.length / weight));
        cards.push(group[slot]!);
        group.splice(slot, 1);
        left[i]--;
        break;
      }
      at -= weight;
    }
  }
  return cards;
}

// Each position uses a different prime base so that two positions do not
// consistently draw cards from the same part of their pools.
const DRAW_BASES = [2, 3, 5, 7, 11, 13, 17, 19];

function fraction(index: number, base: number): number {
  let result = 0;
  for (let unit = 1 / base; index > 0; unit /= base) {
    result += (index % base) * unit;
    index = Math.floor(index / base);
  }
  return result;
}

/** The chance that one value is the best of the hand. */
export interface BestChance {
  value: number;
  chance: number;
}

/**
 * Every value that the best card of the hand can have, lowest first, with its
 * chance. Empty when the hand deals nothing.
 */
export function bestOfHand<Card>(hand: HandOdds<Card>, score: (card: Card) => number): BestChance[] {
  const groups = hand.groups.map((group) => group.cards.map(score).sort((a, b) => a - b));
  const sizes = groups.map((scores) => scores.length);
  const deals = dealtFromGroups(hand.draws, sizes);
  // A hand that deals no card has no best.
  if (deals.every((deal) => deal.taken.every((count) => count === 0))) return [];
  const values = [...new Set(groups.flat())].sort((a, b) => a - b);
  const under = groups.map(() => 0);
  const spread: BestChance[] = [];
  let below = 0;
  for (const value of values) {
    groups.forEach((scores, at) => {
      while (under[at]! < scores.length && scores[under[at]!]! <= value) under[at]! += 1;
    });
    let chance = 0;
    for (const deal of deals) chance += deal.chance * chanceUnder(deal.taken, sizes, under);
    if (chance > below) spread.push({ value, chance: chance - below });
    below = Math.max(below, chance);
  }
  return spread;
}

/** The mean value of the best card of the hand, or nought for a hand that deals nothing. */
export function expectedBest<Card>(hand: HandOdds<Card>, score: (card: Card) => number): number {
  return bestOfHand(hand, score).reduce((sum, row) => sum + row.value * row.chance, 0);
}

/**
 * **What the right to a new hand adds to a hand that is not dealt yet.** `next`
 * is what a new hand is worth, less what it costs. The player changes the hand
 * only when its best card is worth less than that.
 */
export function rerollGain(spread: readonly BestChance[], next: number): number {
  return spread.reduce((sum, row) => sum + Math.max(0, next - row.value) * row.chance, 0);
}

/** One way that a hand can fall: how many cards each group gave, and the chance of it. */
interface Deal {
  taken: number[];
  chance: number;
}

/** Every way that the draws can fall on the groups. */
function dealtFromGroups(draws: readonly HandDraw[], sizes: readonly number[]): Deal[] {
  let cases: Deal[] = [{ taken: sizes.map(() => 0), chance: 1 }];
  for (const draw of draws) {
    const next = new Map<string, Deal>();
    const add = (taken: number[], chance: number): void => {
      const key = taken.join(',');
      const same = next.get(key);
      if (same === undefined) next.set(key, { taken, chance });
      else same.chance += chance;
    };
    for (const here of cases) {
      const left = sizes.map((size, at) => size - here.taken[at]!);
      const shares = draw(left).map((share, at) => (left[at]! > 0 ? Math.max(0, share) : 0));
      const total = shares.reduce((sum, share) => sum + share, 0);
      if (total <= 0) {
        // The dealer has nothing for this position, so the hand is one card shorter.
        add(here.taken, here.chance);
        continue;
      }
      shares.forEach((share, at) => {
        if (share <= 0) return;
        const taken = [...here.taken];
        taken[at] = taken[at]! + 1;
        add(taken, (here.chance * share) / total);
      });
    }
    cases = [...next.values()];
  }
  return cases;
}

/**
 * The chance that the cards taken from each group are all among its lowest
 * `under`. Each set of that many cards of a group is equally likely.
 */
function chanceUnder(taken: readonly number[], sizes: readonly number[], under: readonly number[]): number {
  let chance = 1;
  for (let at = 0; at < taken.length; at++) {
    for (let drawn = 0; drawn < taken[at]!; drawn++) {
      const good = under[at]! - drawn;
      if (good <= 0) return 0;
      chance *= good / (sizes[at]! - drawn);
    }
  }
  return chance;
}

/** `count` even draws from one pool. */
export function evenHand<Card>(pool: readonly Card[], count: number): HandOdds<Card> {
  const draws = Math.min(Math.max(0, Math.floor(count)), pool.length);
  return { groups: [{ cards: pool }], draws: Array.from({ length: draws }, () => (left) => left) };
}

/** `count` draws from one pool, each card by its own weight. */
export function weightedHand<Card>(pool: readonly Card[], weights: readonly number[], count: number): HandOdds<Card> {
  const byWeight = new Map<number, Card[]>();
  pool.forEach((card, at) => {
    const weight = Math.max(0, weights[at] ?? 0);
    const same = byWeight.get(weight);
    if (same === undefined) byWeight.set(weight, [card]);
    else same.push(card);
  });
  const rows = [...byWeight.entries()];
  const draws = Math.min(Math.max(0, Math.floor(count)), pool.length);
  return {
    groups: rows.map(([, cards]) => ({ cards })),
    draws: Array.from({ length: draws }, () => (left) => rows.map(([weight], at) => weight * left[at]!)),
  };
}

/**
 * One draw from each bag in turn, where a card may be in several bags and is
 * never dealt twice. `shareOf` splits a draw's chance among the kinds of card its
 * bag still holds: a rarity's odds, for instance. A bag with nothing left deals
 * nothing.
 */
export function handFromBags<Card>(
  bags: readonly (readonly Card[])[],
  kindOf: (card: Card) => string,
  shareOf: (kind: string) => number,
): HandOdds<Card> {
  const distinct = [...new Set(bags)];
  const sets = distinct.map((bag) => new Set(bag));
  const groups = new Map<string, { kind: string; within: boolean[]; cards: Card[] }>();
  const seen = new Set<Card>();
  for (const bag of distinct) {
    for (const card of bag) {
      if (seen.has(card)) continue;
      seen.add(card);
      const within = sets.map((set) => set.has(card));
      const kind = kindOf(card);
      const key = `${kind}|${within.map((yes) => (yes ? 1 : 0)).join('')}`;
      const same = groups.get(key);
      if (same === undefined) groups.set(key, { kind, within, cards: [card] });
      else same.cards.push(card);
    }
  }
  const rows = [...groups.values()];
  const from = (bag: number) => (left: readonly number[]): number[] => {
    // The kind is chosen by its share, then a card evenly among the kind's.
    const ofKind = new Map<string, number>();
    rows.forEach((row, at) => {
      if (row.within[bag] === true) ofKind.set(row.kind, (ofKind.get(row.kind) ?? 0) + left[at]!);
    });
    const shares = [...ofKind].map(([kind, count]) => ({ kind, count, share: count > 0 ? Math.max(0, shareOf(kind)) : 0 }));
    const weighed = shares.some((row) => row.share > 0);
    return rows.map((row, at) => {
      if (row.within[bag] !== true || left[at]! <= 0) return 0;
      const kind = shares.find((one) => one.kind === row.kind)!;
      // When no kind has a share, the dealer picks evenly over the whole bag.
      return weighed ? (kind.share * left[at]!) / kind.count : left[at]!;
    });
  };
  return { groups: rows.map((row) => ({ cards: row.cards })), draws: bags.map((bag) => from(distinct.indexOf(bag))) };
}

/** One card position of a Doctrine hand: a deck, or `null` for the whole bag. */
type DeckPosition = string | null;

/**
 * A Doctrine hand: one even draw for each position. A position that names a deck
 * draws from that deck's Doctrines, and from the whole bag when none is left.
 */
export function deckHand<Card>(
  bag: readonly Card[],
  decksOf: (card: Card) => readonly string[],
  positions: readonly DeckPosition[],
): HandOdds<Card> {
  const named = [...new Set(positions.filter((deck): deck is string => deck !== null))];
  const groups = new Map<string, { decks: string[]; cards: Card[] }>();
  for (const card of bag) {
    const decks = named.filter((deck) => decksOf(card).includes(deck));
    const key = decks.join('|');
    const same = groups.get(key);
    if (same === undefined) groups.set(key, { decks, cards: [card] });
    else same.cards.push(card);
  }
  const rows = [...groups.values()];
  return {
    groups: rows.map((row) => ({ cards: row.cards })),
    draws: positions.map((deck) => (left) => {
      if (deck === null) return left;
      const own = rows.map((row, at) => (row.decks.includes(deck) ? left[at]! : 0));
      return own.some((count) => count > 0) ? own : left;
    }),
  };
}

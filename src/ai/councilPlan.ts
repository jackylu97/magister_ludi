/**
 * **Which cards a council would seat, and what a new card would push out**
 * (step 6 of `docs/plans/bot-decision-forecasts.md`).
 *
 * This file is arithmetic on a list of chairs, a list of priced cards and the
 * rule for which card fits which chair. It prices nothing itself. The callers
 * are the slot, swap, draft and Reform decisions (`council.ts`), the culture
 * plan (`wants.ts`) and the price of a wider fit (`value.ts`).
 *
 * The prices are the quick ranking: each card alone, added together. The final
 * choice between two or three councils reads the empire's books for each whole
 * council (`explainCouncilChange`, `value.ts`), because two cards can be worth
 * more or less together than apart.
 */

import { type ChairFit, type ChairType, type OrderId, orderType } from '../sim/statecraftData';

/** A card that may sit, and what a chair adds to it. */
export interface PricedCard {
  id: OrderId;
  worth: number;
}

/** The council `seatBest` lays out: the card in each chair, and their sum. */
export interface Seating {
  seated: (OrderId | null)[];
  total: number;
}

/**
 * **The best council these cards can form in these chairs.**
 *
 * The cards are taken from the best price down. Each one sits if a chair can be
 * found for it, and the cards already placed may move to make room. This gives
 * the highest possible sum, because a card that is placed never loses its
 * place to a cheaper one. A card worth nothing or less stays out.
 *
 * Ties keep the order of `cards`, and a card takes the first chair that fits,
 * so the answer does not depend on anything but the arguments.
 */
export function seatBest(chairs: readonly ChairType[], cards: readonly PricedCard[], fit: ChairFit): Seating {
  const ranked = cards.filter((card) => card.worth > 0);
  ranked.sort((a, b) => b.worth - a.worth);
  const holder: (PricedCard | null)[] = chairs.map(() => null);
  let filled = 0;
  let total = 0;
  const place = (card: PricedCard, tried: boolean[]): boolean => {
    for (let chair = 0; chair < chairs.length; chair++) {
      if (holder[chair] !== null || tried[chair] || !fit(card.id, chairs[chair]!)) continue;
      holder[chair] = card;
      return true;
    }
    for (let chair = 0; chair < chairs.length; chair++) {
      const other = holder[chair];
      if (!other || tried[chair] || !fit(card.id, chairs[chair]!)) continue;
      tried[chair] = true;
      if (!place(other, tried)) continue;
      holder[chair] = card;
      return true;
    }
    return false;
  };
  for (const card of ranked) {
    if (filled === chairs.length) break;
    if (!place(card, chairs.map(() => false))) continue;
    filled += 1;
    total += card.worth;
  }
  return { seated: holder.map((card) => card?.id ?? null), total };
}

/** The card that a new one would push out, or a price of nought and no card. */
export interface Displaced {
  card: OrderId | null;
  worth: number;
}

/**
 * **What a new card would push out of the best council**, by the type of the new
 * card. A card gains the difference between its own price and this one, or
 * nothing when it is worth less.
 *
 * The answer depends only on the chairs the new card can reach, so it is the
 * same for every new card of one type. It is worked out once a type: a card
 * better than every other is added, and the card that then loses its chair is
 * the one pushed out. A type with no chair at all reads as an infinite price.
 */
export function displacedBy(
  chairs: readonly ChairType[],
  cards: readonly PricedCard[],
  fit: ChairFit,
): (id: OrderId) => Displaced {
  const base = seatBest(chairs, cards, fit);
  const top = cards.reduce((most, card) => Math.max(most, card.worth), 0) + 1;
  const known = new Map<string, Displaced>();
  return (id) => {
    const type = orderType(id);
    const held = known.get(type);
    if (held !== undefined) return held;
    let out: Displaced;
    if (!chairs.some((chair) => fit(id, chair))) {
      out = { card: null, worth: Infinity };
    } else {
      const others = cards.filter((card) => card.id !== id);
      const seated = seatBest(chairs, [...others, { id, worth: top }], fit).seated;
      const lost = base.seated.find((card) => card !== null && card !== id && !seated.includes(card)) ?? null;
      out = { card: lost, worth: lost === null ? 0 : (cards.find((card) => card.id === lost)?.worth ?? 0) };
    }
    known.set(type, out);
    return out;
  };
}

/**
 * **The deck badge and the charter mark** — what a card face says about where
 * a card comes from, since the decks rework (`docs/plans/decks-rework.md`
 * D1a: *"the draft sheet shows the deck badge on each card and a 'charter'
 * mark where a row is one"*; finished in D1c).
 *
 * Four readers and one table: the draft sheet's eyebrow and chips
 * (`main.ts`, `showStatecraftOffer`), the Doctrine offer's face
 * (`doctrineFaceOf`), the collection's grouping (`statecraftScreen.ts`) and
 * the Compendium's shelf (`compendium.ts`). All of them print a deck's name through `DECK_WORDS` —
 * the simulation's own word table — so the badge on a dealt card, the heading
 * it is filed under afterwards and the shelf it is read on are one string.
 * Nothing here invents a word for a deck.
 *
 * **A badge is a label and a tone**, and the tone is the one thing D1a left
 * unfinished: the chips reached the card as bare strings, so a Dominion badge
 * and a Commerce badge were the same grey word under the same neutral lozenge,
 * saying twice what the eyebrow above them had already said once. A tone is an
 * opaque key — exactly what `OfferOption.line` is and for exactly that reason —
 * which one block of `style.css` turns into ink. The card component still knows
 * nothing about decks and must not start guessing; it sets the key on the
 * element and lets the stylesheet answer.
 *
 * **The deck is named once and shown once** (U1, `docs/flags.md` item
 * (nnnnnn); the user, reading a hand: *"i notice the deck type is mentioned on
 * the card design twice … add the rarity to the card somewhere"*). D1c kept
 * both the eyebrow's word and a chip repeating it, deliberately and wrongly —
 * on screen it is the same word twice under the same neutral plate. So:
 *
 *   · the **eyebrow keeps the words**. It is the accessible reading order
 *     ("1, dominion order, Blooded Spears, …") and it is the one place a
 *     cross-type can name *both* of its decks.
 *   · the **emblem takes the deck's drawing and the deck's ink** (`DECK_MARKS`,
 *     and `deckFaceOf` below is the one place a row is turned into a face).
 *   · the **chip the deck word vacated is spent on rarity**, which the card
 *     has never carried though it is the field the draw is weighted by and the
 *     one thing that tells a player whether a card they passed on will come
 *     round again.
 *   · the **charter's chip is gone since batch DS8**. A charter is one of the
 *     four card keywords now (`orderKeyword`), and the keyword is printed as the
 *     card's first clause by `describeCard`, with a tooltip that says it takes
 *     no chair. A chip would say the same thing twice.
 *
 * **Since batch C1 an Order's face is the A3 face** (`suitFace.ts`): the suit
 * shows the deck, the ink shows the card's type, and the frame and the ornament
 * at the top show its rarity. `orderSuitFace` below is the one place an Order
 * row becomes that face, and every surface that draws an Order asks it: the
 * draft, the council, the collection, the Compendium and the commission chips.
 * The U1 pieces above stayed for the reward sheet until batch C3 removed it,
 * and stay for the eyebrow, which the A3 face keeps.
 * `deckFaceOf` stays too: since batch C3 a deck's Doctrine is offered on the
 * emblem face, inked by the deck (`doctrineFaceOf`).
 */

import {
  type Band,
  type CardTypeReading,
  DECK_WORDS,
  type DeckId,
  type DoctrineId,
  type OrderId,
  type OrderRarity,
  doctrineDef,
  orderDef,
  orderType,
} from '../sim/statecraftData';
import { deckUpgradePrice } from '../sim/statecraft';
import { type DeckFace } from './cardLine';
import { type InkId, type SuitFace, type SuitId, suitMarkDataUri } from './suitFace';

export type { DeckFace };

/** The word the badge wears for a row with no deck at all. */
export const GENERIC_WORD = 'Generic';

/** The mark a charter row wears beside its deck. */
const CHARTER_WORD = 'Charter';

/**
 * One chip under a card's name: the word on it, and the key the stylesheet
 * inks it by. See the module docblock for why a tone is a string.
 */
interface OrderBadge {
  label: string;
  /** A rarity. Absent draws the plain chip. */
  tone?: string;
  /**
   * A single character set *before* the label, hidden from the reading.
   *
   * The rarity's own ● ◆ ○, which are the doc's column and the sync test's
   * (`docs/orders-and-doctrines.md` §Rarity). A mark rather than a second word,
   * because the word is already there and what the mark buys is the glance: a
   * hand of three is sorted into commons and a rare before a syllable of it is
   * read. `aria-hidden` wherever it is drawn — a reader that announced "white
   * circle, Rare" would be saying the field twice.
   */
  mark?: string;
}

/**
 * **The rarity marks**, which are the doc's own column and the sync test's:
 * ● common · ◆ uncommon · ○ rare (`docs/orders-and-doctrines.md` §Rarity).
 *
 * Filled, half-filled, hollow — the ladder is legible as a *shape* before it is
 * legible as a colour, which is what makes it survive a colour-blind reader and
 * a greyscale screenshot both.
 */
export const RARITY_MARK: Readonly<Record<OrderRarity, string>> = {
  common: '●',
  uncommon: '◆',
  rare: '○',
};

/**
 * The rarity in words, and **one table for every surface**.
 *
 * The book used to soften these to "often · less often · seldom", on the
 * argument that "common" reads as a judgement about a card rather than a
 * statement about a deck. That argument was right while rarity lived only in a
 * ledger row nobody had met. It is wrong now that the chip under a card's name
 * says it at the moment of the choice: a field printed as one word on the hand
 * that dealt the card and a different word on its page in the book is the drift
 * this module exists to prevent. The draw's own three names win, and the shelf
 * says what the weight *does* in its own prose instead.
 */
export const RARITY_WORD: Readonly<Record<OrderRarity, string>> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
};

/**
 * **Which face a row is entitled to** — the one place a card's decks become a
 * drawing, and the ruling on the two rows that have no single deck.
 *
 * A generic row (no deck at all) keeps the lozenge seal, and a cross-type (two
 * decks) takes the seal doubled. The argument for both is `DECK_MARKS`'s
 * docblock in `src/art/lineMarks.ts`; what belongs here is the consequence for
 * *ink*, since the accent this key resolves lands on the frame and the eyebrow
 * as well as the mark. Both neutral faces take plain ink, and a cross-type
 * takes it for a reason of its own: a frame cannot be two colours, so a
 * cross-type painted in the first of its decks would be a card wearing half of
 * its own answer, with the half chosen by nothing but the order the row happens
 * to list them in.
 *
 * Read by the Doctrine face since batch C3 (`doctrineFaceOf`); an Order wears
 * the A3 face instead.
 */
export function deckFaceOf(def: { decks: readonly DeckId[] }): DeckFace {
  if (def.decks.length === 0) return 'generic';
  if (def.decks.length > 1) return 'shared';
  return def.decks[0]!;
}

/**
 * A deck's name for a badge. One door for every surface, so the leader's face
 * and the card's chip agree on the spelling.
 */
export function deckWord(deck: DeckId): string {
  return DECK_WORDS[deck];
}

// --- the A3 face (batch C1) ---------------------------------------------------

/** **Which suit each deck is** (the A3 board's "Deck · the suit"). */
export const DECK_SUIT: Readonly<Record<DeckId, SuitId>> = {
  dominion: 'swords',
  expansionist: 'wands',
  commerce: 'coins',
  devotion: 'cups',
  scientific: 'spheres',
  magisterial: 'crowns',
};

/**
 * **The ink each type is drawn in.** An unsorted card takes the Wildcard ink:
 * the user asked for the decks that are not sorted yet to be treated as
 * wildcard until they are (2026-10-16). Unsorted stays its own reading in the
 * data (`orderType`), because it seats differently: an unsorted card fits any
 * chair, and a Wildcard card only a Wildcard chair (batch C2).
 */
export const TYPE_INK: Readonly<Record<CardTypeReading, InkId>> = {
  military: 'military',
  economic: 'economic',
  civic: 'civic',
  wildcard: 'wildcard',
  unsorted: 'wildcard',
};

/**
 * **A type in words.** An unsorted card says so, rather than borrowing the
 * Wildcard word its ink borrows: the two fit different chairs (batch C2), and
 * the word is how a player can tell them apart. A chair's plate says its type
 * in the same words (`chairWord`, `chairs.ts`).
 */
export const TYPE_WORD: Readonly<Record<CardTypeReading, string>> = {
  military: 'Military',
  economic: 'Economic',
  civic: 'Civic',
  wildcard: 'Wildcard',
  unsorted: 'Unsorted',
};

/** **The tier numeral** a card's rank carries: its band, numbered as the deck sheets number their tiers. */
export const BAND_NUMERAL: Readonly<Record<Band, string>> = {
  0: '0',
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
};

/** A government's tier as the cards print theirs. A retired row keeps its old number. */
export function governmentTierNumeral(tier: number): string {
  return (BAND_NUMERAL as Readonly<Record<number, string>>)[tier] ?? String(tier);
}

/** What a Reform to this tier does, for its button's hover text. */
export function reformNote(tier: Band, hasGovernment: boolean): string {
  const name = `Tier ${BAND_NUMERAL[tier]}`;
  const paid =
    deckUpgradePrice(tier) > 0
      ? 'Your culture then pays for the upgrade, and it buys no Order hands until the price is met. You cannot stop an upgrade. When it is paid: '
      : '';
  const opens = hasGovernment
    ? `choose a ${name} government with its chairs, then a Doctrine. From then on you draft ${name} Orders, at a higher price. Your present tier closes for good.`
    : `from then on you draft ${name} Orders. Your present tier closes for good.`;
  return `Take no card from this hand. ${paid}${paid === '' ? opens.charAt(0).toUpperCase() + opens.slice(1) : opens}`;
}

/** The words at a face's foot: its deck, both of its decks, or "Generic" for a card of none. */
function orderDeckWords(def: { decks: readonly DeckId[] }): string {
  return def.decks.length === 0 ? GENERIC_WORD : def.decks.map(deckWord).join(' · ');
}

/**
 * **An Order's A3 face**, from the row alone: its decks' suits, its type's ink,
 * its rarity, its tier and the words for each. The one place an Order row
 * becomes a face; every surface that draws an Order asks this.
 */
export function orderSuitFace(id: OrderId): SuitFace {
  const def = orderDef(id);
  const type = orderType(id);
  const deck = orderDeckWords(def);
  const numeral = BAND_NUMERAL[def.band];
  return {
    suits: def.decks.map((one) => DECK_SUIT[one]),
    ink: TYPE_INK[type],
    rank: def.rarity,
    numeral,
    deck,
    caption: `${TYPE_WORD[type]} · ${RARITY_WORD[def.rarity]} · ${deck} · Tier ${numeral}`,
  };
}

/**
 * **A deck Doctrine's face** (batch C3), for the Doctrine offer. A Doctrine
 * takes no chair, so it has no chair ink and does not wear the A3 Order face;
 * it keeps the emblem face Doctrines have always worn, with its deck where the
 * archetype thread used to be:
 *
 *   · the eyebrow says the deck or decks and the tier ("Dominion · doctrine ·
 *     tier I");
 *   · the emblem is the deck's suit (the first deck's, for a Doctrine two
 *     decks share, whose eyebrow names both);
 *   · the accent key is `deckFaceOf`'s, so a one-deck Doctrine is inked in its
 *     deck's colour and a shared one in plain ink, for the reason the
 *     `[data-line='shared']` rule in `style.css` gives.
 *
 * The Statecraft screen's shelf draws the same face (`drawDeckDoctrineFace`).
 *
 * Plain strings, for `offerCard.ts`. `null` for a pre-rework Doctrine, which
 * has no deck and keeps its thread's face (`cardFace` in `main.ts`).
 */
export function doctrineFaceOf(
  id: DoctrineId,
): { payoff: string; emblem: string; line: DeckFace; lineName: string } | null {
  const def = doctrineDef(id);
  const first = def.decks[0];
  if (first === undefined) return null;
  const decks = def.decks.map(deckWord).join(' · ');
  const line = deckFaceOf(def);
  return {
    payoff: `${decks} · doctrine · tier ${BAND_NUMERAL[def.band]}`,
    emblem: `url("${suitMarkDataUri(DECK_SUIT[first])}")`,
    line,
    lineName: `${decks} Doctrine, Tier ${BAND_NUMERAL[def.band]}`,
  };
}

/**
 * **The eyebrow of a dealt card**: "Dominion order", "Dominion · Commerce
 * order" for a cross-type, "Generic order" for a row of nobody's, and
 * "charter" in the place of "order" for a row that is one.
 */
export function orderPayoff(id: OrderId): string {
  const def = orderDef(id);
  const home = def.decks.length === 0 ? GENERIC_WORD : def.decks.map(deckWord).join(' · ');
  return `${home} ${def.charter === undefined ? 'order' : CHARTER_WORD.toLowerCase()}`;
}

/**
 * **The chips under the eyebrow**: the rarity, one chip.
 *
 * The deck chips that stood here until U1 are gone — the eyebrow above says the
 * deck in words and the emblem shows it as a mark, and a third statement of the
 * same fact was the complaint. A charter's own chip went in batch DS8, when the
 * keyword took its place (see the module docblock). Since batch C1 no surface
 * draws this row: the A3 face shows the rarity in its frame. It stays as the one
 * table that pairs a rarity with its word and its mark.
 */
export function orderBadges(id: OrderId): OrderBadge[] {
  const def = orderDef(id);
  return [{ label: RARITY_WORD[def.rarity], tone: def.rarity, mark: RARITY_MARK[def.rarity] }];
}

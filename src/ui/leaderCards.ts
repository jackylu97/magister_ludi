/**
 * **The parts of a leader that two screens share**: the arched portrait window,
 * the leader's pennant, the stacks of the two decks, an ability, and a unique
 * unit, building or improvement with what it does.
 *
 * Two screens show a leader (`docs/flags.md`, "New game and the leader sheet:
 * the second pass is approved", 2026-12-02):
 * - the leader step of a new game, R3 of the mock-ups (`leaderStep.ts`);
 * - the leader plate in play, L2 of the mock-ups (`leaderSheet.ts`).
 * Each part is built here once, so the two screens cannot show a leader in two
 * different ways. The styles are in `leaderCards.css`.
 *
 * Where the words come from:
 * - an ability's clauses are `describeCard`'s (through `leaderFaces`);
 * - a unique's clauses are its own Compendium page's (`leaderRowEntry`), less
 *   the opening line, the notes and the parts the game does not have yet;
 * - a unit's strength and movement are its row's figures.
 * No number is written in prose here.
 *
 * The pure half is first: `leaderUniqueCard` and `thisTurnText` are folds a
 * suite with no document can test. The DOM half is `append` calls.
 */

import './leaderCards.css';

import { heraldryFor, heraldryMarkDataUri } from '../art/heraldryMarks';
import { leaderBannerInk } from '../art/leaderBanners';
import { orderFaceMarkUri } from '../art/orderFaceMarks';
import type { SeatInks } from '../art/seatInks';
import type { CityYieldKey } from '../sim/resourceData';
import { type CardClause, ref, stripRefs } from '../sim/statecraft';
import { DECK_IDS, type DeckId } from '../sim/statecraftData';
import { type UnitTypeId, unitDef } from '../sim/unitData';
import { OPENING_WORDS, UNIQUE_IMPROVEMENT_CLAUSE, compendiumId, leaderRowEntry } from './compendium';
import { DECK_SUIT, deckWord } from './deckBadges';
import { element } from './dom';
import { YIELD_NAME, figure, signedFigure, signedMeterFigure } from './figures';
import { openKeyword, setDescriptorText } from './keywords';
import { leaderPortraitFace, leaderPortraitUrl } from './leaderPortraits';
import {
  LEADER_ROW_WORD,
  type LeaderAbilityFace,
  type LeaderFace,
  type LeaderRowKind,
  type LeaderUniqueFace,
  leaderPortraitNode,
} from './leaderSelect';
import { SUIT_WORD, suitMarkDataUri } from './suitFace';
import { setYieldText } from './yieldMark';

/**
 * The words the two screens print around a leader. The user approved them
 * with the mock-ups (2026-12-02). Plain, and no number in any of them.
 */
export const LEADER_CARD_WORDS = {
  ability: 'Ability',
  more: 'More on its card',
  thisTurn: 'This turn',
  nothingYet: 'Nothing yet',
  buildNow: 'You can build it now',
  /** "Opens with Æra III", "Opens with Bronze Working": `when` is `leaderOpeningWords`. */
  opens: (when: string): string => `Opens ${when}`,
  nextTown: 'Your next town',
  everyDeck: 'Every deck',
  everySuit: 'Every suit',
  strength: 'Strength',
  ranged: 'Ranged',
  movement: 'Movement',
} as const;

/**
 * How much of a unique's page a screen prints before "More on its card": a
 * budget of letters and a most number of lines. The first line is always
 * printed, however long it is.
 */
export interface ClauseBudget {
  letters: number;
  lines: number;
}

/** The leader step's budget: its one column is narrow (R3 of the mock-ups). */
export const STEP_CLAUSE_BUDGET: ClauseBudget = { letters: 70, lines: 2 };

/** The plate's budget: each unique has a sheet of paper to itself (L2). */
export const PLATE_CLAUSE_BUDGET: ClauseBudget = { letters: 140, lines: 3 };

/** One figure of a unique's row, with its short label. */
export interface UniqueStat {
  label: string;
  /** May carry yield glyphs; printed through `setYieldText`. */
  figure: string;
}

/** A unique unit, building or improvement, as the two screens print it. */
export interface LeaderUniqueCard {
  kind: LeaderRowKind;
  id: string;
  name: string;
  /** "Unique unit", "Unique building", "Unique improvement". */
  eyebrow: string;
  /** "with Æra II", or "with [[tech:…|…]]" (`leaderOpeningWords`). */
  opens: string;
  stats: UniqueStat[];
  /** What it does, cut to the budget. */
  clauses: CardClause[];
  /** True when its page says more than `clauses` shows. */
  more: boolean;
  /** Its Compendium page: `unit:hypaspist`. */
  entry: string;
}

/**
 * Whether a clause of a Compendium page is about what the row *does*. The
 * opening line ("Unlocked for … alone, with Æra II.") is said by the
 * eyebrow or the state line instead, and so is the line that marks a unique
 * improvement; a note and a struck-through part are the page's own business.
 */
function saysWhatItDoes(clause: { text: string; note?: boolean; standing?: boolean; deferred?: boolean }): boolean {
  if (clause.note === true || clause.standing === true || clause.deferred === true) return false;
  if (clause.text === UNIQUE_IMPROVEMENT_CLAUSE) return false;
  const words = stripRefs(clause.text);
  return !OPENING_WORDS.some((opening) => words.startsWith(opening));
}

/** The row's own figures: a unit's strength and movement, an improvement's yield on its hex. */
function uniqueStats(row: LeaderUniqueFace, rows: readonly { label: string; figures: string }[]): UniqueStat[] {
  if (row.kind === 'unit') {
    const def = unitDef(row.id as UnitTypeId);
    const stats: UniqueStat[] = [];
    if (def.combatStrength > 0) stats.push({ label: LEADER_CARD_WORDS.strength, figure: figure(def.combatStrength) });
    if (def.rangedStrength !== undefined) {
      stats.push({ label: LEADER_CARD_WORDS.ranged, figure: figure(def.rangedStrength) });
    }
    stats.push({ label: LEADER_CARD_WORDS.movement, figure: figure(def.movement) });
    return stats;
  }
  if (row.kind === 'improvement') {
    // The page's own row, so the figure and its yield marks are the book's.
    const adds = rows.find((each) => each.label === 'Adds to the hex');
    return adds === undefined ? [] : [{ label: adds.label, figure: adds.figures }];
  }
  return [];
}

/**
 * **A unique, as the two screens print it**: its page's clauses cut to a
 * budget, its figures, and the address of its page.
 */
export function leaderUniqueCard(row: LeaderUniqueFace, budget: ClauseBudget): LeaderUniqueCard {
  const entry = leaderRowEntry(row.kind, row.id);
  const all = entry.clauses.filter(saysWhatItDoes).map((clause) => ({ text: clause.text }));
  const shown: CardClause[] = [];
  let used = 0;
  for (const clause of all) {
    const length = stripRefs(clause.text).length;
    if (shown.length > 0 && (used + length > budget.letters || shown.length >= budget.lines)) break;
    shown.push(clause);
    used += length;
  }
  return {
    kind: row.kind,
    id: row.id,
    name: row.name,
    eyebrow: LEADER_ROW_WORD[row.kind],
    opens: row.opens,
    stats: uniqueStats(row, entry.rows),
    clauses: shown,
    more: shown.length < all.length,
    entry: compendiumId(row.kind, row.id),
  };
}

/** One figure on an ability's "This turn" line: a yield or a meter, and what it pays. */
export interface ThisTurnFigure {
  key: CityYieldKey | 'happiness' | 'authority';
  value: number;
}

/** One figure split for printing: the signed number, and the word for what it pays. */
function thisTurnWords(part: ThisTurnFigure): { value: string; word: string } {
  const meter = part.key === 'happiness' || part.key === 'authority';
  return {
    value: meter ? signedMeterFigure(part.value) : signedFigure(part.value),
    word: meter ? part.key : YIELD_NAME[part.key as CityYieldKey],
  };
}

/** "+9 gold", "+2 happiness": one figure in words, as the line prints it. */
export function thisTurnText(part: ThisTurnFigure): string {
  const { value, word } = thisTurnWords(part);
  return `${value} ${word}`;
}

// --- the DOM half -------------------------------------------------------------

/**
 * **The leader's pennant**: the banner's charge on the seat's two inks, the
 * field in the primary and the device in the secondary (batch H7). The
 * heraldry rule is kept: the charge is never in the field's own ink.
 *
 * `inks` is the seat's pair (`seatInks`) in play, or the leader's own pair on
 * the leader step, where no seat exists yet.
 */
export function leaderPennantNode(inks: SeatInks, leader: string | undefined, charge?: string, seat = 0): HTMLElement {
  const mark = element('span', 'leader-canton');
  mark.setAttribute('aria-hidden', 'true');
  const uri = heraldryMarkDataUri(heraldryFor(seat, charge, leader), inks.secondary);
  mark.style.setProperty('--canton-mark', `url("${uri}")`);
  mark.style.setProperty('--canton-field', inks.primary);
  mark.style.setProperty('--canton-device', leaderBannerInk(leader, inks.primary, inks.secondary));
  return mark;
}

/**
 * **The arched portrait window** (3:4, the arch at its head). The leader's
 * portrait when one exists, cut so the face is in the middle; otherwise the
 * charge on the seat's ink (`leaderPortraitNode`), inside the same arch.
 */
export function leaderArchNode(face: LeaderFace, seat: { color: string; secondary?: string; charge?: string }): HTMLElement {
  const arch = element('div', 'lc-arch');
  const url = leaderPortraitUrl(face.id);
  if (url === null) {
    arch.dataset.picture = 'charge';
    arch.append(leaderPortraitNode(face, seat));
    return arch;
  }
  arch.dataset.picture = 'painted';
  const picture = element('img', 'lc-arch-picture');
  picture.src = url;
  picture.alt = face.name;
  picture.decoding = 'async';
  const at = leaderPortraitFace(face.id);
  picture.style.objectPosition = `${Math.round(at.x * 100)}% ${Math.round(at.y * 100)}%`;
  arch.append(picture);
  return arch;
}

/** A small stack of three cards with a mark on the top one. */
function stackNode(mark: string, ink: string): HTMLElement {
  const cards = element('span', 'lc-deck-cards');
  cards.setAttribute('aria-hidden', 'true');
  cards.style.setProperty('--deck-ink', ink);
  const top = element('b');
  const suit = element('span', 'lc-suit');
  suit.style.setProperty('--suit-mark', `url("${mark}")`);
  top.append(suit);
  cards.append(element('i'), element('i'), top);
  return cards;
}

/** **One deck as a stack of cards**: the suit on the top card, the deck's name and its suit beside it. */
export function deckStackNode(deck: DeckId): HTMLElement {
  const node = element('div', 'lc-deck');
  const suit = DECK_SUIT[deck];
  node.append(stackNode(suitMarkDataUri(suit), `var(--deck-${deck})`));
  const words = element('div', 'lc-deck-words');
  words.append(element('div', 'lc-deck-name', deckWord(deck)), element('div', 'lc-deck-suit', SUIT_WORD[suit]));
  node.append(words);
  return node;
}

/**
 * **The leader who holds every deck**: one stack with the star on it, "Every
 * deck", and the six suits in a row under the words.
 */
function everyDeckNode(): HTMLElement {
  const node = element('div', 'lc-deck is-every');
  node.append(stackNode(orderFaceMarkUri('star'), 'var(--deep-gilt)'));
  const words = element('div', 'lc-deck-words');
  words.append(element('div', 'lc-deck-name', LEADER_CARD_WORDS.everyDeck));
  const suits = element('div', 'lc-deck-suits');
  suits.setAttribute('aria-label', LEADER_CARD_WORDS.everySuit);
  for (const deck of DECK_IDS) {
    const mark = element('span', 'lc-suit');
    mark.style.setProperty('--suit-mark', `url("${suitMarkDataUri(DECK_SUIT[deck])}")`);
    mark.style.setProperty('--deck-ink', `var(--deck-${deck})`);
    suits.append(mark);
  }
  words.append(suits);
  node.append(words);
  return node;
}

/** **The leader's decks**: two stacks, or the one stack of the leader who holds every deck. */
export function deckRowNode(face: LeaderFace): HTMLElement {
  const row = element('div', 'lc-deck-row');
  if (face.rainbow) row.append(everyDeckNode());
  else for (const deck of face.deckIds) row.append(deckStackNode(deck));
  return row;
}

/** A list of clauses, each drawn through the descriptor writer (never a raw `[[`). */
function clauseList(clauses: readonly CardClause[]): HTMLElement {
  const list = element('ul', 'lc-clauses');
  for (const clause of clauses) {
    const item = element('li', clause.deferred ? 'leader-clause is-deferred' : 'leader-clause');
    setDescriptorText(item, clause.text);
    list.append(item);
  }
  return list;
}

/**
 * **One ability**: "Ability", its name and its clauses. With `now`, the "This
 * turn" line under them: the figures, or "Nothing yet" when it pays nothing.
 */
export function abilityNode(ability: LeaderAbilityFace, now?: readonly ThisTurnFigure[]): HTMLElement {
  const node = element('section', 'lc-ability');
  node.append(element('p', 'lc-eyebrow', LEADER_CARD_WORDS.ability));
  node.append(element('h3', 'lc-block-name', ability.name));
  node.append(clauseList(ability.clauses));
  if (now !== undefined) {
    const line = element('p', 'lc-now');
    line.append(element('span', 'lc-now-label', LEADER_CARD_WORDS.thisTurn));
    const figures = element('span', 'lc-now-figures');
    if (now.length === 0) figures.append(element('span', 'lc-now-none', LEADER_CARD_WORDS.nothingYet));
    for (const part of now) {
      const one = element('span', 'lc-now-figure');
      const { value, word } = thisTurnWords(part);
      one.append(element('span', 'lc-num', value), ' ', element('span', `lc-y lc-y-${part.key}`, word));
      figures.append(one);
    }
    line.append(figures);
    node.append(line);
  }
  return node;
}

/** How a unique is printed on each screen. */
interface UniqueNodeOptions {
  /** The leader step prints "· with Æra II" in the eyebrow; the plate prints a state line. */
  opensInEyebrow?: boolean;
  /** The plate's line: "You can build it now", or "Opens with …". */
  state?: { open: boolean; text: string };
  /** The leader step's link to the unique's own Compendium page. */
  moreLink?: boolean;
  /** The plate draws the name as a keyword, so a press on it opens the page. */
  nameLinked?: boolean;
}

/** **One unique**: the eyebrow, the name, its figures, what it does, and the link or the state line. */
export function uniqueNode(card: LeaderUniqueCard, options: UniqueNodeOptions = {}): HTMLElement {
  const node = element('section', `lc-unique is-${card.kind}`);
  const eyebrow = element('p', 'lc-eyebrow');
  setDescriptorText(eyebrow, options.opensInEyebrow === true ? `${card.eyebrow} · ${card.opens}` : card.eyebrow);
  node.append(eyebrow);
  const name = element('h3', 'lc-block-name');
  if (options.nameLinked === true) setDescriptorText(name, ref(card.kind, card.id, card.name));
  else name.textContent = card.name;
  if (options.moreLink === true) {
    // The link sits at the right of the name, so it takes no line of its own.
    const head = element('div', 'lc-unique-head');
    const more = element('button', 'lc-more', LEADER_CARD_WORDS.more);
    more.type = 'button';
    more.addEventListener('click', () => openKeyword(card.entry));
    head.append(name, more);
    node.append(head);
  } else {
    node.append(name);
  }
  if (card.stats.length > 0) {
    const stats = element('p', 'lc-stats');
    for (const stat of card.stats) {
      const one = element('span', 'lc-stat');
      const value = element('b', 'lc-num');
      setYieldText(value, stat.figure);
      one.append(element('span', undefined, stat.label), value);
      stats.append(one);
    }
    node.append(stats);
  }
  if (card.clauses.length > 0) node.append(clauseList(card.clauses));
  if (options.state !== undefined) {
    const state = element('p', options.state.open ? 'lc-state is-open' : 'lc-state');
    setDescriptorText(state, options.state.text);
    node.append(state);
  }
  return node;
}

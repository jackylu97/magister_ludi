/**
 * **The census scroll**: the world measured on one figure, and where this
 * empire stands in it (`docs/wager.md` §10/§11). A scroll that unrolls over
 * the dimmed board.
 *
 * The design is the one the user approved on 2026-11-27 (`docs/flags.md`,
 * "Ledger and Census, final design: the user's comments (2026-11-27)"; the page
 * is `~/code/webciv-review/ledger-census/ledger-census-final.html`). The user's
 * words: "this is great. The scroll design feels a bit too simple (the
 * gradient and flat outline feel a bit too plain) but it otherwise is great.
 * Have the final build decorate the scroll somehow, like how the ribbon is
 * decorated for the wonder screen."
 *
 * What is on it
 * -------------
 * - A painted head: the picture for this kind of census (`censusPaintings.ts`),
 *   "The Histories · Book …" (the count of censuses so far), the title "Of the
 *   world's culture", and the line about who took it.
 * - The ranking: each people's place, its banner colours, its name and leader,
 *   the historian's line about it (`censusWords.ts`), the figure and a bar.
 *   The reader's own row has a gold ground.
 * - The Triumph, when the reader was first. The census's Triumph has no sheet
 *   of its own (`TriumphDef.quiet`, read by `reportTriumphs` in `controls.ts`).
 * - One control, "Close the book". Escape, Enter and a press on the dimmed
 *   board do the same.
 * - No "Flavour" label on the historian's lines, by the user's word of
 *   2026-11-27 ("just write the flavour without marking it"). This is an
 *   exception to hard rule 7 for this screen; `censusWords.ts` says more.
 *
 * How it is decorated
 * -------------------
 * In the manner of the wonder plate's ribbon (`plateRibbon.ts`), from the
 * game's own marks (`orderFaceMarks.ts`): the rods are lapis with gilt rules
 * and a line of stars, moons and suns along them, and end in gilt finials with
 * a sun on the left and a moon on the right. The paper's two sides carry a
 * lapis edge with a line of gilt stars. Under the painting runs the ribbon's
 * own edge strip, and the ranking sits inside four gilt corner flourishes.
 *
 * How it opens
 * ------------
 * The upper rod is fixed and the paper unrolls downward from it in about a
 * second and a quarter, with the lower rod travelling on the paper's edge. The
 * head's words and then the rows come in one after the other. It plays once
 * on each opening, not on a repaint. With reduced motion the scroll is open at
 * once. The wonder's ribbon draws out sideways from the centre and its
 * painting rises; this motion is the scroll's own (`censusSheet.css`).
 *
 * The shell
 * ---------
 * It keeps `modalShell.ts`'s contract: `hidden` is its only state, every way
 * out reaches one `close`, the keyboard goes back where it came from, and
 * `dispose` unbinds and is registered in `gameDisposers`. It is not a
 * full-screen sheet, so it does not wear `.statecraft-overlay`. "Close the
 * book" is the shell's own close button, so the shell puts the keyboard on it
 * when the scroll opens. Closing sends `dismissCensus`: the ranking is already
 * written and the renown already paid, so the only thing left to record is
 * that this seat has read it.
 *
 * The End Turn blocker raises it, and nothing else does: a census is read
 * once. The Abacus page kept a copy of the last one until its redesign of
 * 2026-11-27, which left it out, so the scroll's foot now says that another
 * census follows rather than where to read this one again.
 *
 * The pure half
 * -------------
 * Everything that can be quietly wrong (the order of the rows, the shared
 * places of a tie, which line each row takes, which row is yours, whether the
 * Triumph is drawn, which picture shows) is a fold above the DOM, so the
 * suite can test it without a DOM.
 */

import './plateRibbon.css';
import './censusSheet.css';

import type { CensusRecord, GameState } from '../sim/state';
import { capitalCityOf, playerById } from '../sim/state';
import { type CensusStat, censusTriumphIds, isCensusStat, lastCensus } from '../sim/census';
import { earnedTriumphPays, triumphDef } from '../sim/triumphData';
import { isExploredBy } from '../sim/visibility';
import { seatName, seatPeople } from '../sim/leaderData';
import { orderFaceMarkUri } from '../art/orderFaceMarks';
import { seatInks } from '../art/seatInks';
import { YIELD_GLYPH, figure } from './figures';
import { element } from './dom';
import { createModalShell } from './modalShell';
import { censusAccounts, censusHeadLine, censusPlaces } from './censusWords';
import { censusPainting } from './censusPaintings';

/**
 * How each figure is **said**: the word the title ends on, the mark beside a
 * row's number, and whether it is a rate.
 *
 * One table for every surface that says a census, so no two of them can come
 * to disagree about what was measured. Hard rule 7: a first-time
 * player's words, no identifiers, and no digits in prose.
 *
 * The six yields wear their own glyph (`YIELD_GLYPH`); the other nine print
 * the word alone. The yields from cards is a rate with no glyph, because it
 * adds all six yields together.
 */
export const CENSUS_STAT_WORDS: Record<CensusStat, { word: string; glyph: string; rate: boolean }> =
  {
    technologies: { word: 'learning, all told', glyph: '', rate: false },
    science: { word: 'science', glyph: YIELD_GLYPH.science, rate: true },
    culture: { word: 'culture', glyph: YIELD_GLYPH.culture, rate: true },
    food: { word: 'food', glyph: YIELD_GLYPH.food, rate: true },
    production: { word: 'labour', glyph: YIELD_GLYPH.production, rate: true },
    gold: { word: 'gold', glyph: YIELD_GLYPH.gold, rate: true },
    faith: { word: 'faith', glyph: YIELD_GLYPH.faith, rate: true },
    drafts: { word: 'statecraft', glyph: '', rate: false },
    followers: { word: 'faithful', glyph: '', rate: false },
    cities: { word: 'towns', glyph: '', rate: false },
    citizens: { word: 'citizens', glyph: '', rate: false },
    armyStrength: { word: 'armies', glyph: '', rate: false },
    cardYields: { word: 'yields from cards', glyph: '', rate: true },
    landHeld: { word: 'land', glyph: '', rate: false },
    wondersHeld: { word: 'wonders', glyph: '', rate: false },
  };

/** The scroll's fixed words. Plain, and no number inside a sentence. */
export const CENSUS_SCROLL_WORDS = {
  /** Before the book's numeral: "The Histories · Book VIII". */
  book: 'The Histories · Book',
  /** Before the measured word: "Of the world's culture". */
  title: 'Of the world’s',
  rate: 'a turn',
  you: 'you',
  close: 'Close the book',
  /** After the foot line, around the two keys. */
  keys: ['', 'or', 'closes it.'],
  empty: 'No census has been taken.',
} as const;

/** The rank marks, largest first. Lowercase on a row, capitals for the book. */
const RANK_MARKS: readonly (readonly [number, string])[] = [
  [50, 'l'],
  [40, 'xl'],
  [10, 'x'],
  [9, 'ix'],
  [5, 'v'],
  [4, 'iv'],
  [1, 'i'],
];

/**
 * A place in the ranking as a Roman numeral: `i`, `ii`, `iii`, `iv`.
 *
 * Lowercase on a row; the book's numeral is the same mark in capitals.
 */
export function censusRankMark(place: number): string {
  let left = Math.max(1, Math.round(place));
  let out = '';
  for (const [value, mark] of RANK_MARKS) {
    while (left >= value) {
      out += mark;
      left -= value;
    }
  }
  return out;
}

/** One seat's line, as the scroll prints it. Numbers and words, no sim types. */
interface CensusSeatLine {
  playerId: number;
  /** The leader's name, or the seat's name when it has no leader. */
  name: string;
  /** The people, as a sentence puts it after "the". */
  people: string;
  /** The seat's two banner inks, for the swatch. */
  color: string;
  secondary: string;
  /** "ii": its place in the ranking. Rows with the same figure share it. */
  rank: string;
  /** The figure with the yield's mark where it has one (the Abacus band's form). */
  figure: string;
  /** The figure alone, whole and grouped ("5,779"), as the scroll prints it. */
  count: string;
  /** How long the bar is, a fraction of the leading figure. */
  fraction: number;
  /** The historian's line about this people. */
  account: string;
  /** The local seat's own row, which the scroll lifts. */
  you: boolean;
  /** The head of the ranking. At most one row, and only when it read something. */
  leader: boolean;
}

/** The Triumph the leader took, as the scroll prints it. */
interface CensusTriumphLine {
  name: string;
  /** The row's own cause line. */
  text: string;
  /** What it paid, already banked by the time anybody reads this. */
  pays: number;
}

/** One census, as a page. **The scroll's whole reading.** */
export interface CensusPage {
  /** The absolute turn it was taken on. */
  turn: number;
  stat: CensusStat;
  /** "VIII": the count of censuses so far, this one included. */
  book: string;
  /** "Hipparchus has taken the census of the world's" (the Abacus band's line). */
  takerLine: string;
  /** "The inquiries of Hipparchus, set down …": the scroll's line under the title. */
  headLine: string;
  /** "science": the figure measured, in the player's words. */
  statWord: string;
  /** The yield's mark, or an empty string for a figure that has none. */
  statGlyph: string;
  /** " a turn" for a rate, else an empty string. */
  statRate: string;
  /** The picture for this kind of census, and where its band is cut. */
  picture: { url: string; position: string };
  rows: CensusSeatLine[];
  /**
   * The Triumph block, or `null`. Drawn **only on the local seat's own page,
   * and only when that seat led**: a rival's renown is not news for this page.
   */
  triumph: CensusTriumphLine | null;
}

/** A whole number, grouped: "5,779". Never shortened, so the ranks can be checked. */
function wholeCount(value: number): string {
  return Math.floor(value).toLocaleString('en-US');
}

/** Which census this is, counted from one. A record not in the register counts as the last. */
function bookOf(state: GameState, record: CensusRecord): number {
  const taken = state.census?.taken ?? [];
  const at = taken.indexOf(record);
  if (at >= 0) return at + 1;
  const before = taken.filter((each) => each.turn <= record.turn).length;
  return Math.max(1, before);
}

/**
 * **One census, folded for the scroll.** `null` for a record whose figure has
 * been cut from the list since it was taken: a save is a save, and a census
 * on a figure this build no longer knows is skipped rather than drawn wrong.
 *
 * The bar is scaled to the **leading figure**, because a census is a ranking
 * and "how far behind the leader am I" is the question the drawing can
 * answer. A figure below zero (a treasury in the red) draws no bar.
 *
 * The historian's lines read the reader's map: a rival's capital is "seen"
 * when the reader has explored its hex.
 */
export function censusPage(
  state: GameState,
  playerId: number,
  record: CensusRecord,
): CensusPage | null {
  if (!isCensusStat(record.stat)) return null;
  const stat = record.stat;
  const words = CENSUS_STAT_WORDS[stat];
  const top = Math.max(0, record.rows[0]?.figure ?? 0);
  const places = censusPlaces(record.rows.map((row) => row.figure));
  const accounts = censusAccounts(
    record.rows.map((row) => {
      const capital = capitalCityOf(state, row.playerId);
      return {
        people: seatPeople(state, row.playerId),
        leader: seatName(state, row.playerId),
        figure: row.figure,
        capital: capital?.name ?? null,
        seen: capital !== undefined && isExploredBy(state, playerId, capital.col, capital.row),
        you: row.playerId === playerId,
      };
    }),
    stat,
  );

  const rows: CensusSeatLine[] = record.rows.map((row, at) => {
    const inks = seatInks(state.players[row.playerId]);
    return {
      playerId: row.playerId,
      name: seatName(state, row.playerId),
      people: seatPeople(state, row.playerId),
      color: inks.primary === '' ? '#000' : inks.primary,
      secondary: inks.secondary,
      rank: censusRankMark(places[at]!),
      figure: `${figure(Math.floor(row.figure))}${words.glyph}`,
      count: wholeCount(row.figure),
      fraction: top > 0 ? Math.max(0, Math.min(1, row.figure / top)) : 0,
      account: accounts[at]!,
      you: row.playerId === playerId,
      leader: record.leaderId !== null && row.playerId === record.leaderId,
    };
  });

  return {
    turn: record.turn,
    stat,
    book: censusRankMark(bookOf(state, record)).toUpperCase(),
    takerLine: `${record.taker} has taken the census of the world’s`,
    headLine: censusHeadLine(record.taker),
    statWord: words.word,
    statGlyph: words.glyph,
    statRate: words.rate ? ` ${CENSUS_SCROLL_WORDS.rate}` : '',
    picture: censusPainting(stat),
    rows,
    triumph: record.leaderId === playerId ? censusTriumph(state, playerId, record) : null,
  };
}

/**
 * The Triumph this census paid the reader, as words and a figure. The rows are
 * found through their **trigger** (`censusTriumphIds`), never by name, and the
 * figure is the reader's own earned record for the census's turn
 * (`earnedTriumphPays`): the row's renown times the world age stamped on it,
 * so the scroll prints what was banked. `null` when the reader has no such
 * record, so the scroll never prints a renown that was not paid.
 */
function censusTriumph(state: GameState, playerId: number, record: CensusRecord): CensusTriumphLine | null {
  const ids = censusTriumphIds();
  const earned = (playerById(state, playerId)?.triumphs ?? []).find(
    (one) => one.turn === record.turn && ids.includes(one.id),
  );
  if (earned === undefined) return null;
  const def = triumphDef(earned.id);
  return { name: def.name, text: def.text, pays: earnedTriumphPays(earned) };
}

/** The line at the foot: the clerks count again (every thirteen to seventeen turns, `census.ts`). */
export const CENSUS_FOOT = 'The clerks will count the world again before long.';

// --- the drawing --------------------------------------------------------------

/** The scroll's fixed parts, built once: the rods, the paper, its edges and its foot. */
export interface CensusScrollFrame {
  /** The whole scroll, rods and all. */
  scroll: HTMLElement;
  /** The part that unrolls: it clips the paper while its height grows. */
  wrap: HTMLElement;
  /** The paper, at its natural height. */
  paper: HTMLElement;
  /** The paper's foot, outside the part that unrolls: it travels on the lower rod. */
  end: HTMLElement;
  /** Where a page is drawn: the head, the ranking and the Triumph. */
  body: HTMLElement;
}

/** A rod: lapis with gilt rules and a line of marks, a sun finial and a moon finial. */
function rodNode(where: 'top' | 'foot'): HTMLElement {
  const rod = element('div', `census-rod is-${where}`);
  rod.setAttribute('aria-hidden', 'true');
  rod.append(
    element('i', 'census-rod-marks'),
    element('i', 'census-finial is-sun'),
    element('i', 'census-finial is-moon'),
  );
  return rod;
}

/**
 * The scroll's frame. `closeButton` is the button that closes the book; it is
 * placed at the paper's foot beside the line about the next census. The Flair
 * Cabinet builds the same frame with a button of its own.
 */
export function censusScrollFrame(closeButton: HTMLElement): CensusScrollFrame {
  const scroll = element('div', 'census-scroll');
  // The card corners' own marks, handed to the stylesheet as masks, so they
  // take the gilt (the ribbon's way, `plateRibbon.ts`).
  scroll.style.setProperty('--plate-star', `url("${orderFaceMarkUri('star')}")`);
  scroll.style.setProperty('--plate-sun', `url("${orderFaceMarkUri('sun')}")`);
  scroll.style.setProperty('--plate-moon', `url("${orderFaceMarkUri('moon')}")`);
  scroll.style.setProperty('--census-flourish', `url("${orderFaceMarkUri('flourish')}")`);

  const wrap = element('div', 'census-wrap');
  const paper = element('div', 'census-paper');
  const body = element('div', 'census-body');

  // The foot is outside the part that unrolls and scrolls, so "Close the book"
  // is always in view: it is the paper's last turn on the lower rod.
  const end = element('div', 'census-paper census-end');
  const foot = element('p', 'census-foot', `${CENSUS_FOOT} `);
  const [before, between, after] = CENSUS_SCROLL_WORDS.keys;
  foot.append(
    before,
    element('kbd', undefined, 'Esc'),
    ` ${between} `,
    element('kbd', undefined, 'Enter'),
    ` ${after}`,
  );
  closeButton.classList.add('census-close-book');
  closeButton.textContent = CENSUS_SCROLL_WORDS.close;
  end.append(edgeNode('left'), edgeNode('right'), foot, closeButton);

  paper.append(edgeNode('left'), edgeNode('right'), body);
  wrap.append(paper);
  scroll.append(rodNode('top'), wrap, end, rodNode('foot'));
  return { scroll, wrap, paper, end, body };
}

/** One of the paper's lapis side edges, with its line of gilt stars. */
function edgeNode(side: 'left' | 'right'): HTMLElement {
  const edge = element('i', `census-edge is-${side}`);
  edge.setAttribute('aria-hidden', 'true');
  return edge;
}

/** The painted head: the picture, the book, the title and who took it. */
function headNode(page: CensusPage): HTMLElement {
  const head = element('header', 'census-head');
  const picture = element('img', 'census-head-picture');
  picture.alt = '';
  picture.decoding = 'async';
  picture.style.objectPosition = page.picture.position;
  // The lapis ground shows until the painting has loaded, so a slow picture
  // never holds the scroll.
  picture.addEventListener('load', () => head.classList.add('is-painted'));
  picture.src = page.picture.url;
  head.append(picture, element('span', 'census-head-shade'));

  const words = element('div', 'census-head-words');
  const titles = element('div', 'census-head-titles');
  titles.append(element('p', 'census-book', `${CENSUS_SCROLL_WORDS.book} ${page.book}`));
  const title = element('h2', 'census-title', `${CENSUS_SCROLL_WORDS.title} `);
  title.id = 'census-title';
  title.append(element('em', undefined, page.statWord));
  if (page.statRate !== '') title.append(' ', element('small', undefined, page.statRate.trim()));
  titles.append(title);
  words.append(titles, element('p', 'census-by', page.headLine));
  head.append(words);
  return head;
}

/** The ribbon's own edge strip under the painting (`plateRibbon.css`). */
function bandNode(): HTMLElement {
  const band = element('i', 'census-band plate-ribbon-edge');
  band.setAttribute('aria-hidden', 'true');
  return band;
}

/** One row of the ranking. `--i` is its place in the order the rows come in. */
function rowNode(row: CensusSeatLine, index: number): HTMLElement {
  const line = element('li', 'census-row');
  if (row.you) line.classList.add('is-you');
  if (row.leader) line.classList.add('is-leader');
  line.style.setProperty('--i', String(index));
  line.style.setProperty('--census-ink', row.color);
  line.style.setProperty('--census-ink-2', row.secondary);
  line.append(element('span', 'census-rank', `${row.rank}.`));

  const words = element('div', 'census-words');
  const name = element('h3', 'census-people');
  name.append(element('i', 'census-swatch'), `The ${row.people} `);
  const who = element('small', 'census-leader', row.name);
  if (row.you) who.append(' · ', element('span', 'census-you', CENSUS_SCROLL_WORDS.you));
  name.append(who);
  words.append(name, element('p', 'census-account', row.account));
  line.append(words);

  const measure = element('div', 'census-measure');
  measure.append(element('span', 'census-figure', row.count));
  const track = element('span', 'census-track');
  const fill = element('span', 'census-fill');
  fill.style.width = `${Math.round(row.fraction * 100)}%`;
  track.append(fill);
  measure.append(track);
  line.append(measure);
  return line;
}

/**
 * The Triumph, inside the scroll (the user's ruling of 2026-09-09: one sheet,
 * not two). The laurel, the name, the cause line and the pay as one figure.
 * Nothing here is a button: it has already been paid.
 */
function triumphNode(triumph: CensusTriumphLine): HTMLElement {
  const block = element('section', 'census-triumph');
  block.append(element('span', 'census-laurel', '❧'));
  const words = element('div', 'census-triumph-words');
  words.append(element('h4', 'census-triumph-name', `Triumph · ${triumph.name}`));
  words.append(element('p', 'census-triumph-text', triumph.text));
  block.append(words);
  block.append(element('span', 'census-triumph-pays', `+${figure(triumph.pays)} renown`));
  return block;
}

/** A page's nodes, in order: the head, the band, the ranking and the Triumph. */
export function censusPageNodes(page: CensusPage): HTMLElement[] {
  const nodes: HTMLElement[] = [headNode(page), bandNode()];
  const frame = element('div', 'census-rows');
  for (const corner of ['is-tl', 'is-tr', 'is-bl', 'is-br']) {
    const mark = element('i', `census-corner ${corner}`);
    mark.setAttribute('aria-hidden', 'true');
    frame.append(mark);
  }
  const list = element('ol', 'census-ranking');
  page.rows.forEach((row, index) => list.append(rowNode(row, index)));
  frame.append(list);
  nodes.push(frame);
  if (page.triumph) nodes.push(triumphNode(page.triumph));
  return nodes;
}

// --- the sheet ----------------------------------------------------------------

export interface CensusSheet {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  refresh(): void;
  dispose(): void;
}

interface CensusSheetOptions {
  overlay: HTMLElement;
  /** "Close the book": the shell's close button, moved into the paper's foot. */
  closeButton: HTMLElement;
  getState: () => GameState;
  getPlayerId: () => number;
  /** Sends `dismissCensus`. Returns true when the reducer took it. */
  dismiss: () => boolean;
  onOpen?: () => void;
}

/** The class that plays the unroll. On for one opening, then taken off. */
const UNROLLING = 'is-unrolling';

/** How long the unroll may hold its class if its animation never reports an end. */
const UNROLL_FALLBACK_MS = 2600;

/** True when the player asked the system for less motion. */
function stillMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The census scroll, on the shell.
 *
 * The command rides the shell's `onClose`, so "Close the book", Escape,
 * Enter and a press on the board are one path with one write on it. A seat
 * that Shift-ended its turn with the scroll up is refused by the reducer and
 * the scroll still closes. `dispose` hides the overlay without going through
 * the door, so a game torn down mid-scroll sends nothing, and it puts the
 * button back where `index.html` keeps it for the next game's scroll.
 */
export function createCensusSheet(options: CensusSheetOptions): CensusSheet {
  const { overlay, closeButton, getState, getPlayerId } = options;
  const frame = censusScrollFrame(closeButton);
  overlay.append(frame.scroll);
  /** Set by a genuine opening; the next paint plays the unroll and clears it. */
  let unrollNext = false;
  /** The fallback timer of an unroll in progress. */
  let unrollTimer: number | undefined;

  function endUnroll(): void {
    if (unrollTimer !== undefined) {
      window.clearTimeout(unrollTimer);
      unrollTimer = undefined;
    }
    frame.scroll.classList.remove(UNROLLING);
  }

  function onAnimationEnd(event: AnimationEvent): void {
    if (event.target === frame.wrap && event.animationName === 'census-unroll') endUnroll();
  }

  /** Measures the paper and its foot, so the scroll can hang where its full height will fit. */
  function measure(): void {
    frame.scroll.style.setProperty('--census-h', `${frame.paper.scrollHeight}px`);
    frame.scroll.style.setProperty('--census-end', `${frame.end.offsetHeight}px`);
  }

  function render(): void {
    const state = getState();
    const record = lastCensus(state);
    const page = record ? censusPage(state, getPlayerId(), record) : null;
    frame.body.replaceChildren(...(page ? censusPageNodes(page) : [element('p', 'census-empty', CENSUS_SCROLL_WORDS.empty)]));
    measure();
    if (!unrollNext) return;
    unrollNext = false;
    endUnroll();
    if (stillMotion()) return;
    // A reflow between taking the class off and putting it on, so a second
    // opening plays the unroll again from the top.
    void frame.scroll.offsetHeight;
    frame.scroll.classList.add(UNROLLING);
    unrollTimer = window.setTimeout(endUnroll, UNROLL_FALLBACK_MS);
  }

  function onKey(event: KeyboardEvent): boolean {
    if (event.key !== 'Enter') return false;
    event.preventDefault();
    event.stopPropagation();
    shell.close();
    return true;
  }

  frame.wrap.addEventListener('animationend', onAnimationEnd);

  const shell = createModalShell({
    overlay,
    body: frame.body,
    closeButton,
    onOpen: () => options.onOpen?.(),
    onShow: () => {
      unrollNext = true;
    },
    draw: render,
    onKey,
    // Every way out is the same door: a sheet that is news has one answer, and
    // leaving it any way at all is having read it.
    onClose: () => {
      endUnroll();
      options.dismiss();
    },
    onDispose: () => {
      endUnroll();
      frame.wrap.removeEventListener('animationend', onAnimationEnd);
      overlay.append(closeButton);
      frame.scroll.remove();
    },
  });

  return {
    get isOpen(): boolean {
      return shell.isOpen;
    },
    open: shell.open,
    close: shell.close,
    toggle: shell.toggle,
    refresh: shell.refresh,
    dispose: shell.dispose,
  };
}

/**
 * **The In play board, as data**: which objects each group shows, in what
 * order, with which figure on each plate, and how many fit before "more". No
 * DOM here, so the suite can test it (`test/ui/inPlayBoard.test.ts`);
 * `inPlayScreen.ts` draws what this returns.
 *
 * The rulings are in `docs/flags.md`, the fourth pass first ("In play: the
 * user's comments on the fourth pass (2026-11-26)"), and the approved mock-up
 * is layout II of `~/code/webciv-review/inplay-mock/in-play-fourth-pass.html`
 * with the foot figure of version (b), Stripes.
 *
 *   - **Three groups.** Standing at the left; the council above Temporary at the
 *     right. Inside a group, like kinds sit together in runs, with a quiet
 *     separator between two kinds and no heading.
 *   - **The figure.** One headline figure on each object's pay plate: the
 *     largest of the six yields it pays, or of happiness, authority and renown
 *     when it pays none of the six. A stripe for each other voice it pays, in
 *     the fixed order of the voices (`COUNCIL_VOICES`).
 *   - **The order.** At rest each kind is in descending order of its headline
 *     figure. With a voice pressed, every kind is in descending order of that
 *     voice, and the objects that pay none of it go last.
 *   - **Piles.** The timed pieces of one card (a rite in several towns) are one
 *     pile with a count, and its figures are its members' summed.
 *   - **Shelves.** Each run shows the top few that fit its row, and a "more"
 *     tile for the rest, which opens the full screen view on the run's tab.
 */

import { CITY_YIELD_KEYS } from '../sim/resourceData';
import { COUNCIL_VOICES, type CouncilVoice } from './councilTotals';
import {
  type InPlayEntry,
  type InPlayGroupId,
  type InPlayLayout,
  type InPlayReading,
  type InPlayStackId,
  arrivalsOnTop,
  stackOf,
} from './inPlayPieces';
import { LARGE_WINDOW_MIN_WIDTH } from './councilLayout';

/** The voice pressed in the head, or none (the board at rest). */
export type InPlayLens = CouncilVoice | null;

/** A kind of object on the board: a stack's kind, or the government and its Doctrines. */
export type BoardKind = InPlayStackId | 'government' | 'doctrine';

/** Every kind, in the order the board reads: Standing, then the council, then Temporary. */
export const BOARD_KINDS: readonly BoardKind[] = [
  'wonder',
  'building',
  'legacy',
  'belief',
  'met',
  'charter',
  'government',
  'doctrine',
  'order',
  'timed',
  'open',
];

/** Which group each kind sits in. */
export const KIND_GROUP: Readonly<Record<BoardKind, InPlayGroupId>> = {
  wonder: 'standing',
  building: 'standing',
  legacy: 'standing',
  belief: 'standing',
  met: 'standing',
  charter: 'standing',
  government: 'council',
  doctrine: 'council',
  order: 'council',
  timed: 'temporary',
  open: 'temporary',
};

/** What an object's figures are, by voice: whole numbers, and a voice it does not pay is absent. */
export type Pays = Partial<Record<CouncilVoice, number>>;

/** One object on the board: a piece, or a pile of one card's timed pieces. */
export interface InPlayObject {
  /** The piece's key, or `pile:` and the card for a pile of two or more. */
  key: string;
  kind: BoardKind;
  /** The piece drawn: the piece itself, or the first member of a pile. */
  entry: InPlayEntry;
  /** A pile's members, the one that pays most first; the piece alone otherwise. */
  members: readonly InPlayEntry[];
  /** Its figures, or null while they are being read. A pile's are its members' summed. */
  pays: Pays | null;
  /** A charter's figure: it is counted in another place and is in no sum. */
  inNoSum: boolean;
  /** How far an open commission has come, from 0 to 1. */
  share?: number;
  /** A timed piece's turns left: the fewest and the most, the same for one piece. */
  turns?: { least: number; most: number };
}

// --- the figure ---------------------------------------------------------------

/** The six yields come first; happiness, authority and renown only when an object pays none of the six. */
const SIX: readonly CouncilVoice[] = CITY_YIELD_KEYS;
const METERS: readonly CouncilVoice[] = COUNCIL_VOICES.filter((voice) => !SIX.includes(voice));

/**
 * **The headline voice**: the one of the six yields with the largest figure,
 * by size, so a loss can head a plate; when none of the six is paid, the
 * largest of happiness, authority and renown. A tie goes to the earlier voice
 * in the fixed order. Null for an object that pays nothing.
 */
export function headlineVoice(pays: Pays | null): CouncilVoice | null {
  if (pays === null) return null;
  for (const voices of [SIX, METERS]) {
    let best: CouncilVoice | null = null;
    for (const voice of voices) {
      const amount = pays[voice] ?? 0;
      if (amount === 0) continue;
      if (best === null || Math.abs(amount) > Math.abs(pays[best]!)) best = voice;
    }
    if (best !== null) return best;
  }
  return null;
}

/** What a plate shows: one figure (or none), and a stripe for each other voice paid, in the fixed order. */
export interface PlateFace {
  voice: CouncilVoice | null;
  amount: number;
  others: CouncilVoice[];
}

/**
 * **One object's plate**: at rest its headline figure; with a voice pressed,
 * that voice's figure, or no figure when it pays none. The stripes are every
 * other voice it pays.
 */
export function plateFace(pays: Pays | null, lens: InPlayLens): PlateFace {
  const voice = lens === null ? headlineVoice(pays) : (pays?.[lens] ?? 0) !== 0 ? lens : null;
  const amount = voice === null ? 0 : (pays?.[voice] ?? 0);
  const others = COUNCIL_VOICES.filter((one) => one !== voice && (pays?.[one] ?? 0) !== 0);
  return { voice, amount, others };
}

/** The minus sign every figure here is written with. */
const MINUS = '−';

/**
 * **A plate's figure in words**: a whole number, 1.2k from 1,000 and 12k from
 * 9,950, a real minus sign for a loss, and no plus sign.
 */
export function shortFigure(amount: number): string {
  const size = Math.abs(Math.round(amount));
  const sign = amount < 0 && size > 0 ? MINUS : '';
  if (size < 1000) return `${sign}${size}`;
  if (size < 9950) return `${sign}${(size / 1000).toFixed(1)}k`;
  return `${sign}${Math.round(size / 1000)}k`;
}

/** **A figure in full**, for the head and the full list: thousands parted by commas, no plus sign. */
export function exactFigure(amount: number): string {
  const size = Math.abs(Math.round(amount));
  const sign = amount < 0 && size > 0 ? MINUS : '';
  return `${sign}${size.toLocaleString('en-US')}`;
}

// --- the objects --------------------------------------------------------------

/** A plate's figures as a bag of voices. */
function paysOf(plate: readonly { voice: CouncilVoice; amount: number }[] | undefined): Pays | null {
  if (plate === undefined) return null;
  const out: Pays = {};
  for (const figure of plate) out[figure.voice] = figure.amount;
  return out;
}

/** The sum of the six yields: the tie-break after the headline. */
function sixSum(pays: Pays | null): number {
  return SIX.reduce((sum, voice) => sum + (pays?.[voice] ?? 0), 0);
}

/**
 * **Piles**: the timed pieces of one card, wherever they hang, as one object.
 * A card on one holder stays a piece. The members are in the order of what
 * they pay, the most first, then the turns left; the pile's figures are their
 * plates summed, so the pile shows what its members show.
 */
export function pileTimed(entries: readonly InPlayEntry[], reading: InPlayReading | null): InPlayObject[] {
  const byCard = new Map<string, InPlayEntry[]>();
  const order: string[] = [];
  for (const entry of entries) {
    const card = entry.card ?? entry.key;
    if (!byCard.has(card)) {
      byCard.set(card, []);
      order.push(card);
    }
    byCard.get(card)!.push(entry);
  }
  return order.map((card) => {
    const members = [...byCard.get(card)!];
    const plates = members.map((entry) => paysOf(reading?.plates.get(entry.key)));
    const read = plates.every((one) => one !== null);
    members.sort((a, b) => {
      const pa = paysOf(reading?.plates.get(a.key));
      const pb = paysOf(reading?.plates.get(b.key));
      return sixSum(pb) - sixSum(pa) || (a.turnsLeft ?? 0) - (b.turnsLeft ?? 0);
    });
    let pays: Pays | null = null;
    if (read) {
      pays = {};
      for (const plate of plates) {
        for (const voice of COUNCIL_VOICES) {
          const amount = plate![voice] ?? 0;
          if (amount !== 0) pays[voice] = (pays[voice] ?? 0) + amount;
        }
      }
    }
    const turns = members.map((entry) => entry.turnsLeft ?? 0);
    return {
      key: members.length > 1 ? `pile:${card}` : members[0]!.key,
      kind: 'timed' as const,
      entry: members[0]!,
      members,
      pays,
      inNoSum: false,
      turns: { least: Math.min(...turns), most: Math.max(...turns) },
    };
  });
}

/** One object for one piece. */
function single(entry: InPlayEntry, kind: BoardKind, reading: InPlayReading | null): InPlayObject {
  return {
    key: entry.key,
    kind,
    entry,
    members: [entry],
    // A piece that is no piece of the walk and no charter pays nothing: an
    // open commission, a commission met with a reward paid once.
    pays: entry.subject === null && entry.kind !== 'charter' ? {} : paysOf(reading?.plates.get(entry.key)),
    inNoSum: entry.kind === 'charter',
  };
}

/** Every object on the board, by kind, in the walk's order (unsorted). */
export type BoardObjects = Record<BoardKind, InPlayObject[]>;

/**
 * **The board's objects**, kind by kind, from the layout and the reading.
 * `share` is an open commission's progress, which the screen reads from the
 * commission's own counters (`commissionSlip`).
 */
export function boardObjects(
  layout: InPlayLayout,
  reading: InPlayReading | null,
  share: (entry: InPlayEntry) => number = () => 0,
): BoardObjects {
  const out = {} as BoardObjects;
  for (const kind of BOARD_KINDS) out[kind] = [];
  for (const entry of layout.government) out[entry.kind === 'government' ? 'government' : 'doctrine'].push(single(entry, entry.kind as BoardKind, reading));
  for (const stack of layout.stacks) {
    if (stack.id === 'timed') {
      out.timed = pileTimed(stack.entries, reading);
      continue;
    }
    for (const entry of stack.entries) {
      const object = single(entry, stack.id, reading);
      if (stack.id === 'open') object.share = share(entry);
      out[stack.id].push(object);
    }
  }
  return out;
}

/**
 * **One kind in order.** At rest: an arrival not yet seen first (frame A3),
 * then the objects that pay one of the six yields, then those that pay only
 * happiness, authority or renown, each in descending order of its headline
 * figure; an open commission by how far it has come. With a voice pressed:
 * those that pay it, the most first, then those that cost it, then those that
 * pay none of it. Ties keep the walk's order.
 */
export function sortObjects(
  objects: readonly InPlayObject[],
  lens: InPlayLens,
  fresh: ReadonlySet<string> = new Set(),
): InPlayObject[] {
  const rank = (object: InPlayObject): number => {
    const voice = headlineVoice(object.pays);
    return voice === null ? 2 : SIX.includes(voice) ? 0 : 1;
  };
  const headline = (object: InPlayObject): number => {
    const voice = headlineVoice(object.pays);
    return voice === null ? 0 : (object.pays?.[voice] ?? 0);
  };
  const indexed = objects.map((object, index) => ({ object, index }));
  indexed.sort((a, b) => {
    if (lens !== null) {
      const x = a.object.pays?.[lens] ?? 0;
      const y = b.object.pays?.[lens] ?? 0;
      const kx = x > 0 ? 0 : x < 0 ? 1 : 2;
      const ky = y > 0 ? 0 : y < 0 ? 1 : 2;
      if (kx !== ky) return kx - ky;
      if (x !== y) return y - x;
    }
    return (
      rank(a.object) - rank(b.object) ||
      headline(b.object) - headline(a.object) ||
      sixSum(b.object.pays) - sixSum(a.object.pays) ||
      (b.object.share ?? 0) - (a.object.share ?? 0) ||
      a.index - b.index
    );
  });
  const sorted = indexed.map((one) => one.object);
  return lens === null ? arrivalsOnTop(sorted, fresh) : sorted;
}

/** Does an object pay the pressed voice? An object that pays none of it is dimmed. */
export function paysLens(object: InPlayObject, lens: InPlayLens): boolean {
  return lens === null || (object.pays?.[lens] ?? 0) !== 0;
}

/** How many objects each group holds, for its name: a pile is one, an empty chair none. */
export function groupCount(objects: BoardObjects, group: InPlayGroupId): number {
  return BOARD_KINDS.filter((kind) => KIND_GROUP[kind] === group).reduce((sum, kind) => sum + objects[kind].length, 0);
}

// --- the shelves --------------------------------------------------------------

/**
 * **The measures a shelf is laid out by**, in pixels, for a window under
 * 1,600 px wide and for a larger one (`LARGE_WINDOW_MIN_WIDTH`, where the type
 * steps up). Each kind's card has one width, and its height follows from its
 * shape (`CARD_RATIO`); the stylesheet reads both from the card
 * (`--ip-card-w`, `--ip-card-h`), so the count here and the drawn size are one
 * figure.
 */
export interface ShelfMeasures {
  large: boolean;
  /** A card's width, by kind. */
  card: Readonly<Record<BoardKind, number>>;
  /** The "more" tile's width, and the empty chairs' tile beside it. */
  more: number;
  /** The quiet line between two kinds in a row, with its margins. */
  sep: number;
  /** The gap between two cards. */
  gap: number;
  /** The gap between the two columns. */
  columnGap: number;
  /** The share of the body's width the right column (the council and Temporary) takes. */
  rightShare: number;
}

/**
 * **Each kind's shape**: its width over its height, one figure at every window
 * size and in the full screen view (the user, 2026-11-26: "could we preserve
 * the aspect ratios? It's fine if we leave space at the bottom").
 *
 * The sizes at 1280 by 720 set the order of weight (the user, after the first
 * play: "the in play screen has the government cards looking way too small
 * compared to the other cards, could we rebalance the sizing?"): the wonder
 * plate (160 by 142) and the government (112 by 145, upright and wider than
 * an Order, as its banner is on the Council screen) first; then an Order's or
 * a Doctrine's face (98 by 145, the Order face's shape); a legacy's seal and
 * ribbon and a belief's tablet (90 by 141); a commission's scroll and a
 * charter's deed (84 by 135); and last the timed tag and the open commission,
 * in the shipped tag's shape (206 by 125) at 164 by 100.
 */
export const CARD_RATIO: Readonly<Record<BoardKind, number>> = {
  wonder: 160 / 142,
  building: 160 / 142,
  legacy: 90 / 141,
  belief: 90 / 141,
  met: 84 / 135,
  charter: 84 / 135,
  government: 112 / 145,
  doctrine: 98 / 145,
  order: 98 / 145,
  timed: 206 / 125,
  open: 206 / 125,
};

/** A card's height for its width: its kind's shape, never stretched to fill a row. */
export function cardHeight(kind: BoardKind, width: number): number {
  return Math.round(width / CARD_RATIO[kind]);
}

/** The step a large window takes: the type scale's, from a 16 px base to an 18 px one. */
export const LARGE_STEP = 18 / 16;

const SMALL: ShelfMeasures = {
  large: false,
  card: {
    wonder: 160,
    building: 160,
    legacy: 90,
    belief: 90,
    met: 84,
    charter: 84,
    government: 112,
    doctrine: 98,
    order: 98,
    timed: 164,
    open: 164,
  },
  more: 42,
  sep: 17,
  gap: 8,
  columnGap: 32,
  rightShare: 0.48,
};

/** A large window: every measure one type step larger, so every card keeps its shape. */
const LARGE: ShelfMeasures = {
  large: true,
  card: Object.fromEntries(Object.entries(SMALL.card).map(([kind, width]) => [kind, Math.round(width * LARGE_STEP)])) as Record<BoardKind, number>,
  more: Math.round(SMALL.more * LARGE_STEP),
  sep: 19,
  gap: Math.round(SMALL.gap * LARGE_STEP),
  columnGap: Math.round(SMALL.columnGap * LARGE_STEP),
  // A large window gives Standing a little more, so a third wonder fits.
  rightShare: 0.44,
};

/** The full screen view's card widths: larger than the board's, the same shapes. */
const FULL_SMALL: Readonly<Record<BoardKind, number>> = {
  wonder: 192,
  building: 192,
  legacy: 108,
  belief: 108,
  met: 100,
  charter: 100,
  government: 134,
  doctrine: 118,
  order: 118,
  timed: 206,
  open: 206,
};

/** The full screen view's card width, by kind, for a window this wide. */
export function fullCardWidth(kind: BoardKind, windowWidth: number): number {
  return windowWidth >= LARGE_WINDOW_MIN_WIDTH ? Math.round(FULL_SMALL[kind] * LARGE_STEP) : FULL_SMALL[kind];
}

/** The measures for a window this wide. */
export function shelfMeasures(windowWidth: number): ShelfMeasures {
  return windowWidth >= LARGE_WINDOW_MIN_WIDTH ? LARGE : SMALL;
}

/** One row of a shelf: its kinds, how many turns each takes when the row is shared out, and whether a line parts them. */
interface ShelfRow {
  kinds: readonly BoardKind[];
  weights: readonly number[];
  parted: boolean;
}

/** **The rows of each group.** The council's first row is the government and its Doctrines, with no line between. */
export const SHELF_ROWS: Readonly<Record<InPlayGroupId, readonly ShelfRow[]>> = {
  standing: [
    { kinds: ['wonder', 'building'], weights: [2, 1], parted: true },
    { kinds: ['legacy', 'belief'], weights: [1, 1], parted: true },
    { kinds: ['met', 'charter'], weights: [1, 1], parted: true },
  ],
  council: [
    { kinds: ['government', 'doctrine'], weights: [1, 1], parted: false },
    { kinds: ['order'], weights: [1], parted: false },
  ],
  temporary: [
    { kinds: ['timed'], weights: [1], parted: false },
    { kinds: ['open'], weights: [1], parted: false },
  ],
};

/**
 * The width of the right column: its share of the body, and never less than
 * the government, one Doctrine and a "more" tile.
 */
export function rightColumnWidth(measures: ShelfMeasures, bodyWidth: number): number {
  const least = measures.card.government + measures.card.doctrine + measures.more + 2 * measures.gap;
  return Math.max(least, Math.round(bodyWidth * measures.rightShare));
}

/** What the shelves show: the two columns' widths, and how many of each kind before its "more" tile. */
export interface Shelves {
  measures: ShelfMeasures;
  standingWidth: number;
  rightWidth: number;
  shown: Record<BoardKind, number>;
}

/**
 * **How many of each kind a row shows.** Each kind with something in it gets
 * one first, if one fits; then the kinds take turns by their weights, one
 * object a turn, while the row still fits. A kind with more than it shows ends
 * in a "more" tile; `extra` tiles (the empty chairs') close the row.
 */
function shareRow(row: ShelfRow, width: number, counts: Readonly<Record<BoardKind, number>>, measures: ShelfMeasures, extra: number): number[] {
  const shown = row.kinds.map(() => 0);
  const cost = (): number => {
    let total = 0;
    let parts = 0;
    row.kinds.forEach((kind, index) => {
      const count = counts[kind];
      if (count === 0) return;
      const n = shown[index]!;
      let part = n * measures.card[kind] + Math.max(0, n - 1) * measures.gap;
      if (n < count) part += (n > 0 ? measures.gap : 0) + measures.more;
      if (parts > 0) total += row.parted ? measures.sep : measures.gap;
      total += part;
      parts += 1;
    });
    if (extra > 0) total += extra * (measures.more + measures.gap);
    return total;
  };
  const grow = (index: number): boolean => {
    if (shown[index]! >= counts[row.kinds[index]!]) return false;
    shown[index]! += 1;
    if (cost() <= width) return true;
    shown[index]! -= 1;
    return false;
  };
  row.kinds.forEach((_, index) => grow(index));
  for (let grew = true; grew; ) {
    grew = false;
    row.kinds.forEach((_, index) => {
      for (let turn = 0; turn < row.weights[index]!; turn += 1) if (grow(index)) grew = true;
    });
  }
  return shown;
}

/**
 * **The shelves for a body this wide**: the right column takes its share
 * (`rightShare`), Standing takes the rest, and each row shows what fits.
 */
export function inPlayShelves(
  bodyWidth: number,
  windowWidth: number,
  counts: Readonly<Record<BoardKind, number>>,
  emptyChairs: number,
): Shelves {
  const measures = shelfMeasures(windowWidth);
  const rightWidth = rightColumnWidth(measures, bodyWidth);
  const standingWidth = Math.max(measures.card.wonder, bodyWidth - rightWidth - measures.columnGap);
  const shown = {} as Record<BoardKind, number>;
  for (const group of ['standing', 'council', 'temporary'] as const) {
    for (const row of SHELF_ROWS[group]) {
      const width = group === 'standing' ? standingWidth : rightWidth;
      const extra = row.kinds.includes('order') && emptyChairs > 0 ? 1 : 0;
      const share = shareRow(row, width, counts, measures, extra);
      row.kinds.forEach((kind, index) => (shown[kind] = share[index]!));
    }
  }
  return { measures, standingWidth, rightWidth, shown };
}

// --- the full screen view ---------------------------------------------------------

/** The full screen view's tabs, in the order the board reads: Standing's kinds, then the council, then Temporary. */
export const IN_PLAY_TABS = ['wonders', 'buildings', 'legacies', 'beliefs', 'commissions', 'charters', 'council', 'temporary'] as const;
export type InPlayTab = (typeof IN_PLAY_TABS)[number];

/** Each tab's runs: one run a kind, a line between two runs. */
export const TAB_RUNS: Readonly<Record<InPlayTab, readonly (readonly BoardKind[])[]>> = {
  wonders: [['wonder']],
  buildings: [['building']],
  legacies: [['legacy']],
  beliefs: [['belief']],
  commissions: [['met'], ['open']],
  charters: [['charter']],
  council: [['government', 'doctrine'], ['order']],
  temporary: [['timed'], ['open']],
};

/** The tab a kind's "more" tile opens. */
export const KIND_TAB: Readonly<Record<BoardKind, InPlayTab>> = {
  wonder: 'wonders',
  building: 'buildings',
  legacy: 'legacies',
  belief: 'beliefs',
  met: 'commissions',
  charter: 'charters',
  government: 'council',
  doctrine: 'council',
  order: 'council',
  timed: 'temporary',
  open: 'temporary',
};

/** The tabs' names. */
export const TAB_WORDS: Readonly<Record<InPlayTab, string>> = {
  wonders: 'Wonders',
  buildings: 'Buildings',
  legacies: 'Legacies',
  beliefs: 'Beliefs',
  commissions: 'Commissions',
  charters: 'Charters',
  council: 'The council',
  temporary: 'Temporary',
};

/** The group a tab belongs to: the full screen view's title. */
export function tabGroup(tab: InPlayTab): InPlayGroupId {
  return KIND_GROUP[TAB_RUNS[tab][0]![0]!];
}

/** How many objects a tab holds: its count beside its name. */
export function tabCount(objects: BoardObjects, tab: InPlayTab): number {
  return TAB_RUNS[tab].flat().reduce((sum, kind) => sum + objects[kind].length, 0);
}

/** The layout's stacks by kind, for a reader that wants one. */
export function stackEntries(layout: InPlayLayout, kind: InPlayStackId): readonly InPlayEntry[] {
  return stackOf(layout, kind).entries;
}

/**
 * **The layout of the Council screen** (stage 1 of the approved Council and In
 * play board, `docs/plans/mockups/scholars-study/council-and-in-play/`, frames
 * C6, C8 and C11): which card form the chairs take on a window, and how the
 * fan sets the hand's cards. Pure arithmetic with no document, so the tests
 * can sweep window sizes and the flair gallery can set a fan the same way.
 */

/**
 * The chair card's forms, in pixels, and the frame round each (`inset` on
 * every side): the large card of a large window, the full face, the board's
 * 176 px card for eleven chairs, the two compact forms of batch SS10 for small
 * windows, and the brief card of a crowded council.
 *
 * - `large` is the card of a large window (`LARGE_WINDOW_MIN_WIDTH`). Its
 *   text is the full face's at the next step of the type scale (drawn at
 *   236 px, a text 12.5% larger), and its box is up to 12% wider again, so
 *   the larger text wraps no sooner than the full face's (the user,
 *   2026-11-26: "I think the width of elements needs to be slightly bigger
 *   for 1728+"). The width here is the most it takes; the layout gives it
 *   what the row's room allows, down to `LARGE_CARD.least` (`largeCard`).
 *   Its picture is shorter, so that fifteen chairs in three rows of five
 *   still fit a 1728 by 1117 window with 123 px of the hand in view.
 * - `brief` (ruled 2026-11-25, "the crowded council") shows the card's type,
 *   its name and what it pays now, and no rule text. Its height here is the
 *   most it takes: the layout computes the real height from the room, down to
 *   `BRIEF_CARD.least` (`CouncilLayout.card`).
 */
export const COUNCIL_FORMS = {
  large: { width: 264, height: 256, inset: 6 },
  full: { width: 210, height: 258, inset: 6 },
  mid: { width: 176, height: 236, inset: 6 },
  compact: { width: 187, height: 180, inset: 4 },
  narrow: { width: 145, height: 206, inset: 4 },
  brief: { width: 187, height: 180, inset: 4 },
} as const;

export type CouncilForm = keyof typeof COUNCIL_FORMS;

/** The order the layout tries the fixed forms in: the largest card first. `brief` comes after all of them. */
const FORM_ORDER: readonly CouncilForm[] = ['large', 'full', 'mid', 'compact', 'narrow'];

/**
 * **A large window**: 1600 px wide or more. The type scale's large set is in
 * force there (`style.css`, a base of 18 px), the chairs may take the large
 * card, and the government's column is wider (`COUNCIL_FRAME.governmentLarge`).
 * The width alone decides, as the stylesheet's media query does;
 * `test/ui/typeScale.test.ts` checks that the two agree.
 */
export const LARGE_WINDOW_MIN_WIDTH = 1600;

/**
 * **The large card's width**, in pixels. `most` is 12% wider than the face's
 * drawn width of 236 px; `least` is that drawn width, so the card's text never
 * has less room than the face was drawn for. Between the two the card takes
 * what the row's room gives it: 264 px with eleven or fifteen chairs at 1728
 * by 1117, and 249 px with eleven chairs at 1920 by 1080.
 */
export const LARGE_CARD = { least: 236, most: COUNCIL_FORMS.large.width } as const;

/**
 * **The brief card's height**, in pixels. `least` holds the type line, a name
 * on two lines and one line of the pay plate. `most` is the compact form's
 * height: past it the chairs leave the rest of the room to the hand.
 */
export const BRIEF_CARD = { least: 96, most: 180 } as const;

/**
 * The room the screen's own parts take, in pixels (the board's C6, C8 and
 * C11, with the user's comments on stage 3, 2026-11-18: "it could use more
 * vertical space for the title and government slot areas, that should be the
 * focus of the page, and there's too much room for the hand"). The head is
 * taller than the board's 46, and the hand shows at most `fanMax`; the height
 * that leaves goes round the government and its chairs (`CouncilLayout.spare`).
 */
export const COUNCIL_FRAME = {
  head: 72,
  side: 24,
  /** The government card: the full face, or the narrow card with the compact forms. */
  government: { wide: 200, narrow: 145 },
  /**
   * The government card on a large window (`LARGE_WINDOW_MIN_WIDTH`): each
   * width 12% wider, so the Doctrine strips under it, whose text is a step
   * larger there, keep their names and figures on as few lines as before.
   */
  governmentLarge: { wide: 224, narrow: 162 },
  columnGap: 25,
  /** From the head's rule to the top of the first chair: room for the chair labels. */
  chairsTop: 34,
  slotGap: 6,
  rowGap: 14,
  /** The band between the chairs and the fan: the hand's label, Revert and Confirm. */
  band: 56,
  /** The least of each fan card kept in view: its name and the top of its picture. */
  fanMin: 96,
  /**
   * The most of each fan card in view: its name and its picture. The rest of
   * the card shows when it is lifted or held, so more of it here is height
   * taken from the chairs.
   */
  fanMax: 150,
  /** A fan card: the full face's type scale in a box 190 wide, as the board draws the hand. */
  fanCard: { width: 190, height: 258 },
  /** The draft pile's column at the left of the fan. */
  pile: 126,
  /** The most rows of chairs the screen lays out. */
  maxRows: 4,
  /**
   * **A few chairs sit in a cluster** (the user, 2026-11-18: "I'd also like for
   * few government seats to be clustered in the middle with negative space
   * around it instead of having it be evenly spaced"). Up to `most` chairs
   * take at most `cols` to a row, the last row centred under the others. The
   * block is centred in the room right of the government, so it sits to the
   * right of the page's centre, as the board's six chairs did (the user,
   * 2026-11-19: "they should be centered in the remaining space since the
   * government is in the left side"). Six chairs are two rows of three (the
   * user, 2026-11-19: "sure"). Seven chairs and more keep the board's layout
   * (C8 and C11).
   */
  cluster: { most: 6, cols: 3 },
} as const;

/** Which card form and how many rows a window gets (`councilLayout`). */
export interface CouncilLayout {
  form: CouncilForm;
  /**
   * The chair card's box and its frame's inset, in pixels: the form's own,
   * or for the brief card the height the room gives it.
   */
  card: { width: number; height: number; inset: number };
  rows: number;
  cols: number;
  /** The government card's width: the full face, or the narrow card. */
  government: number;
  /**
   * The chairs' room on the page, frames and gaps included, in pixels. When
   * the chairs scroll, this is the height of the room they scroll in, and
   * `content` is the height of every row.
   */
  chairs: { width: number; height: number; content: number };
  /** How much of each fan card is in view below the band, in pixels: at most `fanMax`. */
  fanView: number;
  /**
   * The height left over once the hand has `fanMax`, in pixels. Half goes
   * above the government and its chairs and half below, so the council sits
   * in the middle of its part of the page.
   */
  spare: number;
  /**
   * Set for a few chairs (`COUNCIL_FRAME.cluster`): the block's width, and the
   * page x of its middle, which is the middle of the room right of the
   * government (the sides, the government's column and its gap come off the
   * window first). The stylesheet centres the block in that room, so the
   * block's middle is `centre`. `null` for the board's layout.
   */
  cluster: { width: number; centre: number } | null;
  /**
   * True when even the brief card at its least height does not fit: the
   * chairs scroll up and down in their own room (`chairs.height`), and the
   * band and the hand stay at the foot of the window.
   */
  scroll: boolean;
  /**
   * The top of the band over the hand, in pixels from the top of the sheet:
   * the head, the council's room and the spare height above the band. Nothing
   * in the government's column may reach below it (`doctrineStackStep`).
   */
  bandTop: number;
}

/**
 * **The layout for a window**: the largest card form whose chairs fit beside
 * the government column, on as few rows as the width allows, with at least
 * `fanMin` of the hand left in view under the band.
 *
 * At 1440 by 900 this is the board: six chairs in two rows of three and eight
 * in two rows of four at the full face; eleven in rows of six and five at the
 * 176 px card. A large window (`LARGE_WINDOW_MIN_WIDTH`) tries the large card
 * first.
 *
 * **A crowded council** (ruled 2026-11-25): where no fixed form fits, the
 * chairs take the brief card (`briefLayout`), whose height is what the room
 * gives it. If even the brief card at its least height does not fit, the
 * chairs scroll in their own room. Either way the band and the hand stay at
 * the foot of the window.
 *
 * Six chairs or fewer are a cluster (`COUNCIL_FRAME.cluster`): three or fewer
 * to a row, in the middle of the room right of the government. The hand
 * keeps at most `fanMax` of height, and the rest goes round the council
 * (`spare`).
 */
export function councilLayout(window: { width: number; height: number }, chairs: number): CouncilLayout {
  const count = Math.max(1, chairs);
  const frame = COUNCIL_FRAME;
  const most = Math.min(count, frame.maxRows);
  const clustered = count <= frame.cluster.most;
  // A cluster takes at most `cluster.cols` to a row, so it starts at the rows that gives.
  const fewest = clustered ? Math.min(most, Math.ceil(count / frame.cluster.cols)) : 1;
  const forms = window.width >= LARGE_WINDOW_MIN_WIDTH ? FORM_ORDER : FORM_ORDER.filter((form) => form !== 'large');
  for (const form of forms) {
    for (let rows = fewest; rows <= most; rows += 1) {
      // A row count that leaves the columns as they were adds height and nothing else.
      if (rows > fewest && Math.ceil(count / (rows - 1)) === Math.ceil(count / rows)) continue;
      const card = form === 'large' ? largeCard(window, count, rows) : COUNCIL_FORMS[form];
      if (card === null) continue;
      const layout = placeChairs(window, count, form, card, rows, frame.fanMax);
      if (layout.chairs.width > roomBeside(window, layout.government)) continue;
      // More rows are only taller.
      if (layout.fanView < frame.fanMin) break;
      return layout;
    }
  }
  return briefLayout(window, count);
}

/** The width right of the government's column, where the chairs sit. */
function roomBeside(window: { width: number }, government: number): number {
  return window.width - 2 * COUNCIL_FRAME.side - government - COUNCIL_FRAME.columnGap;
}

/**
 * The large card's box for `rows` rows: `LARGE_CARD.most` wide where the row
 * fits beside the government's column, else as wide as the room gives each
 * chair, or null when that is under `LARGE_CARD.least`. The room keeps 4 px a
 * chair for the hairline round each frame, as the cluster's width does.
 */
function largeCard(
  window: { width: number },
  count: number,
  rows: number,
): { width: number; height: number; inset: number } | null {
  const base = COUNCIL_FORMS.large;
  const cols = Math.ceil(count / rows);
  const room = roomBeside(window, governmentWidths(window).wide) - cols * 4;
  const each = Math.floor((room - (cols - 1) * COUNCIL_FRAME.slotGap) / cols) - 2 * base.inset;
  const width = Math.min(LARGE_CARD.most, each);
  return width >= LARGE_CARD.least ? { width, height: base.height, inset: base.inset } : null;
}

/** The government column's two widths on this window: the large ones on a large window. */
export function governmentWidths(window: { width: number }): { wide: number; narrow: number } {
  return window.width >= LARGE_WINDOW_MIN_WIDTH ? COUNCIL_FRAME.governmentLarge : COUNCIL_FRAME.government;
}

/**
 * The chairs as `rows` rows of one card box, and the heights that leaves:
 * the hand takes up to `hand` of what is under the band, and the rest goes
 * round the council (`spare`).
 */
function placeChairs(
  window: { width: number; height: number },
  count: number,
  form: CouncilForm,
  card: { width: number; height: number; inset: number },
  rows: number,
  hand: number,
): CouncilLayout {
  const frame = COUNCIL_FRAME;
  const clustered = count <= frame.cluster.most;
  const cols = Math.ceil(count / rows);
  const width = cols * (card.width + 2 * card.inset) + (cols - 1) * frame.slotGap;
  const height = rows * (card.height + 2 * card.inset) + (rows - 1) * frame.rowGap;
  const widths = governmentWidths(window);
  const government = form === 'large' || form === 'full' || form === 'mid' ? widths.wide : widths.narrow;
  const left = window.height - frame.head - frame.chairsTop - height - frame.band;
  const fanView = Math.min(left, hand);
  const room = roomBeside(window, government);
  const spare = Math.max(0, left - fanView);
  return {
    form,
    card: { width: card.width, height: card.height, inset: card.inset },
    rows,
    cols,
    government,
    chairs: { width, height, content: height },
    fanView,
    spare,
    // The block's width as the page draws it: each chair's frame has a
    // hairline round its inset, so a row of `cols` keeps room for them.
    // Its middle is the room's: right of the government's column and its gap.
    cluster: clustered ? { width: width + cols * 4, centre: frame.side + government + frame.columnGap + room / 2 } : null,
    scroll: false,
    bandTop: frame.head + frame.chairsTop + height + spare,
  };
}

/**
 * **The brief card for a crowded council** (ruled 2026-11-25). The chairs
 * take as many columns as the width allows, on the fewest rows, beside the
 * narrow government card. The card's height is the room's:
 *
 *   1. with the hand at `fanMax`, each row gets an even share of the height
 *      left, up to `BRIEF_CARD.most`;
 *   2. if that share is under `BRIEF_CARD.least`, the hand gives up height,
 *      down to `fanMin`, until the cards reach their least height;
 *   3. if even then the cards are under their least height, they keep it and
 *      the chairs scroll in the room between the head and the band, with the
 *      hand at `fanMin`.
 */
function briefLayout(window: { width: number; height: number }, count: number): CouncilLayout {
  const frame = COUNCIL_FRAME;
  const base = COUNCIL_FORMS.brief;
  const room = roomBeside(window, governmentWidths(window).narrow);
  const slot = base.width + 2 * base.inset;
  const fit = Math.max(1, Math.floor((room + frame.slotGap) / (slot + frame.slotGap)));
  const widest = count <= frame.cluster.most ? Math.min(fit, frame.cluster.cols) : fit;
  const rows = Math.ceil(count / Math.min(count, widest));
  // The height between the head and the band when the hand keeps `hand` of it.
  const above = (hand: number): number => window.height - frame.head - frame.chairsTop - frame.band - hand;
  // The card height `rows` rows get from that height.
  const share = (height: number): number => Math.floor((height - (rows - 1) * frame.rowGap) / rows) - 2 * base.inset;
  const card = (height: number): { width: number; height: number; inset: number } => ({
    width: base.width,
    height: Math.min(BRIEF_CARD.most, height),
    inset: base.inset,
  });
  const atMax = share(above(frame.fanMax));
  if (atMax >= BRIEF_CARD.least) return placeChairs(window, count, 'brief', card(atMax), rows, frame.fanMax);
  // The rows at the least height, and the hand that leaves.
  const least = rows * (BRIEF_CARD.least + 2 * base.inset) + (rows - 1) * frame.rowGap;
  const hand = window.height - frame.head - frame.chairsTop - frame.band - least;
  if (hand >= frame.fanMin) return placeChairs(window, count, 'brief', card(BRIEF_CARD.least), rows, hand);
  // Even the least height does not fit: the chairs scroll in their own room.
  const layout = placeChairs(window, count, 'brief', card(BRIEF_CARD.least), rows, frame.fanMin);
  const view = Math.max(0, above(frame.fanMin));
  return {
    ...layout,
    chairs: { width: layout.chairs.width, height: view, content: layout.chairs.height },
    fanView: frame.fanMin,
    spare: 0,
    scroll: true,
    bandTop: frame.head + frame.chairsTop + view,
  };
}

/**
 * **The Doctrine stack under the government** (the user, 2026-11-20: "keep the
 * cards lower in the stack the same size, so they don't shrink as you go
 * down"; the orchestrator's layout ruling of the same day: the column never
 * covers the band over the hand). Every strip is one size, and each tucks
 * under the one above:
 *
 *   - `overlap`: how far a strip tucks under the one above when there is room,
 *     and how far the first tucks under the government's card;
 *   - `minStep`: the least of each strip left in view, which holds its name
 *     line: the name, the strip's foot and its gilt band;
 *   - `clearance`: the air kept between the stack's foot and the band.
 */
export const DOCTRINE_STACK = {
  overlap: 4,
  minStep: 24,
  clearance: 8,
} as const;

/**
 * **The step from one strip's top to the next**, in pixels: the strip's
 * height less the usual overlap when the stack fits its room, or less, by one
 * even amount for every strip, when it does not. `room` is the height from the
 * government card's foot to the band's top, less the clearance; `strip` is one
 * strip's height. The first strip starts `overlap` above the card's foot, so a
 * stack of `count` strips ends `strip - overlap + (count - 1) * step` below it.
 * The step is never less than `minStep`, so a name always shows; a stack that
 * does not fit even then (more Doctrines than a seat can hold) runs on.
 */
export function doctrineStackStep(room: number, count: number, strip: number): number {
  const natural = strip - DOCTRINE_STACK.overlap;
  if (count <= 1) return natural;
  const fits = Math.floor((room + DOCTRINE_STACK.overlap - strip) / (count - 1));
  return Math.max(DOCTRINE_STACK.minStep, Math.min(natural, fits));
}

/** How the fan sets its cards: the step between two cards, and each card's place, turn and drop. */
export interface FanPlacement {
  step: number;
  cards: { left: number; rotate: number; drop: number }[];
}

/**
 * **The fan** (the board's C6): the cards side by side when they fit, else
 * overlapped evenly over the room; each turned a little about its centre and
 * dropped on an arc, 1.6 degrees and 1.6 px times the square of its place from
 * the middle, as the board draws them, and never more than 6.4 degrees and
 * 26 px at the ends.
 */
export function fanPlacement(count: number, room: number, card: number = COUNCIL_FRAME.fanCard.width): FanPlacement {
  if (count <= 0) return { step: 0, cards: [] };
  const step = count > 1 ? Math.max(0, Math.min(card + 6, (room - card) / (count - 1))) : 0;
  const middle = (count - 1) / 2;
  const turn = middle === 0 ? 0 : Math.min(1.6, 6.4 / middle);
  const arc = middle === 0 ? 0 : Math.min(1.6, 26 / (middle * middle));
  const width = step * (count - 1) + card;
  const start = Math.max(0, (room - width) / 2);
  const cards = Array.from({ length: count }, (_, index) => {
    const from = index - middle;
    return {
      left: Math.round(start + index * step),
      rotate: Math.round(from * turn * 10) / 10,
      drop: Math.round(from * from * arc),
    };
  });
  return { step, cards };
}

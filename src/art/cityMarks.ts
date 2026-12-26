/**
 * The marks a **town** flies beside its seat's charge — three, and the set is
 * opened rather than the charge table widened.
 *
 * The user's ruling of 2026-09-09 (`docs/flags.md`, (hhh) 5: *"cities that are
 * puppeted should have an indicator in their banner"*), joined on 2026-09-10 by
 * (gggg) (*"we need an icon for when a city is under siege"*) and on 2026-10-14
 * by unrest (rrrrrr), which asks for "an unrest mark on the town's banner". A
 * banner already
 * says two things — whose town this is (the seat's charge, on the hoist) and
 * what it believes (the religion's canton, on the fly) — and both of these are
 * a third fact of exactly that kind: a standing condition of the town, legible
 * across the table, that a player needs to be able to read without clicking
 * anything.
 *
 * Why its own table and not a thirteenth charge
 * --------------------------------------------
 * A charge belongs to a **seat** and is chosen by the player; twelve of them are
 * a closed union whose *order* re-banners every game that never named one
 * (`heraldryMarks.ts` says so). A town mark belongs to the **town** and is
 * chosen by the rules. Putting the yoke in that list would have made it a charge
 * a seat could fly, and moved every seat past it one place along.
 *
 * The hand is the same, and that is not negotiable: same grid (`MARK_BOX` 64),
 * same weight (`MARK_STROKE`), same helpers, so a yoke and a crescent an inch
 * apart on the same flag read as two marks in one alphabet rather than as one
 * mark and a sticker. It is traced into the tile atlas by `drawCityMarkCell`
 * (`src/render3d/badges3d.ts`) exactly as a charge is — ink on a little field of
 * parchment, for the argument `CHARGE_CELLS` makes at length: twelve seat
 * colours run from `sky` to `ink`, and one ink cannot read on both.
 */

import {
  MARK_BOX,
  MARK_STROKE,
  type MarkPath,
  dot,
  drop,
  ink,
  markSvg,
  poly,
  solid,
} from './resourceMarks';

/** The town marks, as ids. The list is the atlas's cell order. */
export type CityMarkId = 'puppet' | 'siege' | 'unrest';

/** In table order. Appended to, never reordered — an index is a texture coordinate. */
export const CITY_MARK_IDS: readonly CityMarkId[] = ['puppet', 'siege', 'unrest'];

interface CityMark {
  /** What it depicts, for the reader of this file. Never printed. */
  note: string;
  paths: readonly MarkPath[];
}

/**
 * The **yoke**: a bowed beam with two bows hanging under it.
 *
 * Chosen over a chain, which was the other candidate and is the wrong drawing at
 * this size — a chain is a row of small closed shapes, and a row of small closed
 * shapes at twenty pixels is a smudge. A yoke is one long horizontal stroke with
 * two hoops under it, which is a silhouette that survives being small and is not
 * confusable with any charge in the other table (nothing there is a bar).
 *
 * It also says the right thing. A yoke is what a beast draws a plough in: the
 * town works, and it works for somebody else. That is precisely what a puppet is
 * in the rules — everything it makes is its captor's, and none of what it does
 * is its captor's to choose.
 */
const CITY_MARKS: Record<CityMarkId, CityMark> = {
  puppet: {
    note: 'a yoke — a bowed beam over two bows',
    paths: [
      // The beam, bowed a little so it reads as a shaped timber rather than as
      // an underline. Ends squared off by the round cap, which is the same cap
      // every stroke in this hand wears.
      ink('M11 27Q32 20 53 27'),
      // The two bows. Half-circles rather than full ones: a closed ring under a
      // beam is a keyhole, and the open shape is what makes the pair read as
      // something a neck goes through.
      ink('M17 27A9.5 9.5 0 0 0 32 27'),
      ink('M32 27A9.5 9.5 0 0 0 47 27'),
      // The peg through the beam's middle — the one detail that fixes the mark
      // as a fitting rather than as a bridge, and the only filled shape on it.
      { d: dot(32, 23.5, 3.2), fill: true, width: 0 },
    ],
  },
  siege: {
    note: 'a portcullis — a barred gate on three teeth',
    paths: [
      // The **portcullis**, chosen over the ring of spear-points the ruling
      // offered as its alternative, and for the yoke's argument about the
      // chain: the ring would have been a circle with strokes radiating off it,
      // which at thirteen pixels is the `sun` charge — and a mark a player has
      // to tell apart from a charge on the same plate is a mark that says
      // nothing. A gate is a rectangle in a table of round and organic marks,
      // so its silhouette is its own.
      //
      // It also says the right thing, and says it about the *town* rather than
      // about the army outside it. A besieged city is one whose gate is shut
      // and whose roads are closed: nothing goes in, which is exactly what the
      // rule does (a cut town heals nothing and collects nothing from beyond
      // its walls). Crossed spears would have named the besieger; the
      // portcullis names the condition the banner is reporting.
      //
      // Two uprights and one crossbar, not the herald's five: at the size this
      // is worn the bars are a pixel and a third apart, and a true lattice
      // closes into a smudge. The lintel is drawn wider than the frame so the
      // gate reads as set *into* something.
      ink('M14 17H50'),
      ink('M21 17V45M43 17V45'),
      ink('M21 31H43'),
      // The teeth. Filled triangles rather than tapered strokes, because a
      // stroke in this hand wears a round cap and a round cap is a pin, not a
      // point — and the serrated foot is the whole of what separates a
      // portcullis from a gate.
      solid(poly(16, 44, 26, 44, 21, 54)),
      solid(poly(27, 44, 37, 44, 32, 54)),
      solid(poly(38, 44, 48, 44, 43, 54)),
    ],
  },
  unrest: {
    note: 'a torch — a flame over a cup on a short haft',
    paths: [
      // The **torch**, chosen over a pitchfork, the other tool of a town that
      // has risen. A pitchfork is three points on a stick, and three points on
      // a banner that already flies the portcullis's three teeth is two marks a
      // player has to tell apart by which way the points face. A flame is the
      // one rounded, pointed silhouette in this set and in the charges, so it
      // reads at the size a banner prints it.
      //
      // It says the right thing about the town: its people are out in the
      // streets with torches, and the town makes nothing until they are not.
      //
      // The flame is three filled drops, point up: one tall tongue and a short
      // one either side, which is what makes it fire rather than a leaf on a
      // stick. Filled rather than outlined, because an outlined drop at twelve
      // pixels closes into a ring.
      solid(drop(32, 16, 7.5, 24)),
      solid(drop(22.5, 22, 4, 13)),
      solid(drop(41.5, 22, 4, 13)),
      // The cup that holds it: a short trapezoid, wider at the lip, set a
      // little below the flame so the two do not run together.
      solid(poly(21, 33, 43, 33, 37, 40, 27, 40)),
      // The haft, one stroke, long enough that the mark stands up.
      ink('M32 40V58'),
    ],
  },
};

/** One mark by id. Total over the union — the table is a `Record`. */
export function cityMark(id: CityMarkId): CityMark {
  return CITY_MARKS[id];
}

/**
 * One mark as a standalone SVG document, inked in `color`.
 *
 * `heraldryMarkSvg`'s sibling through the same emitter on the same grid at the
 * same weight, which is the whole of why the two sets are one hand. The flair
 * gallery draws its stall from this.
 */
function cityMarkSvg(id: CityMarkId, color = '#000'): string {
  return markSvg(cityMark(id).paths, MARK_BOX, MARK_STROKE, color);
}

/**
 * The same document as a `data:` URI, for a DOM surface that masks it in
 * `currentColor`. Memoised exactly as heraldry's is, and for its reason: a panel
 * rebuilt on every state change would otherwise re-encode an SVG a frame.
 */
const uriCache = new Map<string, string>();

export function cityMarkDataUri(id: CityMarkId, color = '#000'): string {
  const key = `${id}|${color}`;
  const cached = uriCache.get(key);
  if (cached !== undefined) return cached;
  const uri = `data:image/svg+xml,${encodeURIComponent(cityMarkSvg(id, color))}`;
  uriCache.set(key, uri);
  return uri;
}

// These marks fill the small space next to a city name. Keep the larger
// gate used on the rite seal and in the board atlas at its original scale.
function bannerMask(d: string): string {
  const svg = markSvg([{ d, fill: true, fillRule: 'evenodd' }], 16, 0);
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export const CITY_BANNER_MASK = {
  siege: bannerMask(
    'M.5 1H4v2h2.3V.5h3.4V3H12V1h3.5v4L14 6v6l-1.5 3-1.5-3v-1H9.3v1.7L8 16l-1.3-3.3V11H5v1l-1.5 3L2 12V6L.5 5Z' +
    'M5 9h1.7V5.2Q5.6 5.5 5 6.4ZM11 9V6.4Q10.4 5.5 9.3 5.2V9Z',
  ),
  celebration: bannerMask(
    'M8 2.4Q8.9 7.1 13.6 8Q8.9 8.9 8 13.6Q7.1 8.9 2.4 8Q7.1 7.1 8 2.4Z' +
    'M1.4 1.4 5.9 4.2 4.2 5.9ZM14.6 1.4 11.8 5.9 10.1 4.2ZM14.6 14.6 10.1 11.8 11.8 10.1ZM1.4 14.6 4.2 10.1 5.9 11.8Z' +
    dot(8, 1, 1) + dot(8, 15, 1) + dot(1, 8, 1) + dot(15, 8, 1),
  ),
  // A placeholder for the trading post: a market stall under an awning. The
  // final drawing replaces this one path.
  post: bannerMask('M2.5 1.5H13.5L15.5 7H.5ZM2 8H4V14.5H2ZM12 8H14V14.5H12ZM4 10H12V12H4Z'),
};

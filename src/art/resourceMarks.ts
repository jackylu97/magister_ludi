/**
 * Resource silhouettes and the drawing helpers shared by the other icon sets.
 * The board traces these paths into TileIcons once. Text and menus use the
 * same paths as SVG masks so the ink follows the surrounding text colour.
 */

// Heraldry, card lines and site marks use the larger grid.
export const MARK_BOX = 64;
export const MARK_STROKE = 6.5;
const MARK_STROKE_FILLED = 5.2;

// Only the board needs an inset to clear the pin frame.
export const RESOURCE_MARK_BOX = 24;
export const RESOURCE_MARK_STROKE = 0;
export const RESOURCE_MARK_SCALE = 0.9;

export interface MarkPath {
  /** Cutouts in filled emblems use the same winding rule in SVG and Canvas. */
  fillRule?: 'evenodd' | 'nonzero';
  /** SVG path data, in the mark's own grid. */
  d: string;
  /** Filled as well as stroked. Default false — an open stroke. */
  fill?: boolean;
  /** Stroke weight, in grid units. Defaults to the set's weight. */
  width?: number;
}

interface ResourceMark {
  note: string;
  paths: readonly MarkPath[];
  credit: string;
}

/** Two decimals, trailing zeroes gone: path data a human can still read. */
function n(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/** Degrees to radians, because every angle below is written in degrees. */
function rad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** A straight segment. */
export function line(x1: number, y1: number, x2: number, y2: number): string {
  return `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`;
}

/**
 * A closed polygon from a flat list of coordinates.
 *
 * Flat rather than an array of pairs because these are written by hand and a
 * list of numbers is what a hand writes; the length is checked so a dropped
 * coordinate is a loud failure at load rather than a mark with a stray corner.
 */
export function poly(...coords: number[]): string {
  if (coords.length < 6 || coords.length % 2 !== 0) {
    throw new Error(`resourceMarks: a polygon needs pairs of coordinates, got ${coords.length}`);
  }
  const parts: string[] = [];
  for (let i = 0; i < coords.length; i += 2) {
    parts.push(`${i === 0 ? 'M' : 'L'}${n(coords[i]!)} ${n(coords[i + 1]!)}`);
  }
  return `${parts.join('')}Z`;
}

/**
 * A full circle, as two half-arcs.
 *
 * One string rather than a `<circle>` element so that every member of a mark is
 * the same kind of thing — a `d` — and both consumers need exactly one code path
 * (`Path2D`, `<path>`) instead of two. Grid-agnostic arithmetic: `yieldMarks.ts`
 * reuses it unchanged on the 24 box for the gear's hub and the two note heads.
 */
export function dot(cx: number, cy: number, r: number): string {
  return `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`;
}

/**
 * A four-point sparkle: two crossed strokes, no fill.
 *
 * "This thing catches light" is a property several rows of the table share — the
 * lapis fleck, the printer's device's star — so it is drawn once.
 */
export function spark(cx: number, cy: number, r: number): string {
  return `M${n(cx - r)} ${n(cy)}H${n(cx + r)}M${n(cx)} ${n(cy - r)}V${n(cy + r)}`;
}

/**
 * A pointed almond leaf, centred on `(cx, cy)`, its long axis along `angle`.
 *
 * `bulge` is the control-point offset rather than the half-width, so a leaf
 * reads about half that far out at its widest. Written that way because it is
 * the number being tuned by eye — nobody drawing a rice head is solving for its
 * exact waist.
 */
export function leaf(
  cx: number,
  cy: number,
  length: number,
  bulge: number,
  angle: number,
): string {
  const c = Math.cos(rad(angle));
  const s = Math.sin(rad(angle));
  const at = (x: number, y: number) => `${n(cx + x * c - y * s)} ${n(cy + x * s + y * c)}`;
  const half = length / 2;
  return `M${at(-half, 0)}Q${at(0, -bulge)} ${at(half, 0)}Q${at(0, bulge)} ${at(-half, 0)}Z`;
}

/**
 * A teardrop: a point at the top over a round belly.
 *
 * Amber's resin and the honeycomb's drip are the same shape at two sizes, and a
 * drop is one of the two or three silhouettes that still reads at twelve pixels.
 */
export function drop(cx: number, cy: number, halfW: number, height: number): string {
  const top = cy - height / 2;
  const bottom = cy + height / 2;
  return (
    `M${n(cx)} ${n(top)}` +
    `C${n(cx + halfW * 1.15)} ${n(top + height * 0.45)} ${n(cx + halfW)} ${n(bottom - height * 0.02)} ${n(cx)} ${n(bottom)}` +
    `C${n(cx - halfW)} ${n(bottom - height * 0.02)} ${n(cx - halfW * 1.15)} ${n(top + height * 0.45)} ${n(cx)} ${n(top)}Z`
  );
}

export function ink(d: string): MarkPath {
  return { d };
}

/** A filled shape, outlined at the lighter house weight. See `MARK_STROKE_FILLED`. */
export function solid(d: string): MarkPath {
  return { d, fill: true, width: MARK_STROKE_FILLED };
}

/**
 * A separate path adds ink. A closed contour inside that path cuts a hole.
 * This keeps the openings visible even on the smallest pins and lets the
 * same shape work on both light and dark surfaces.
 */
function silhouette(note: string, ...parts: string[]): ResourceMark {
  return {
    note,
    credit: 'Original artwork for Magister Ludi',
    paths: parts.map((d) => ({ d, fill: true, fillRule: 'evenodd' })),
  };
}

export const RESOURCE_MARKS: Readonly<Record<string, ResourceMark>> = {
  // Bonus resources
  wheat: silhouette(
    'An upright ear with five grains',
    'M12 .7C8 4 9 7 12 9Q17 5 12 .7Z',
    'M3.9 4.3Q11.3 6.2 11.2 12.3Q3.9 11 3.9 4.3ZM20.1 4.3Q12.7 6.2 12.8 12.3Q20.1 11 20.1 4.3Z',
    'M3.9 10.1Q11.3 12 11.2 18.1Q3.9 16.8 3.9 10.1ZM20.1 10.1Q12.7 12 12.8 18.1Q20.1 16.8 20.1 10.1Z',
    'M11 17L13 16.7V22.3L11 23Z',
  ),
  cattle: silhouette(
    'An ox with sweeping horns and a broad muzzle',
    'M.8 2Q3.6 6.6 9 6.6H15Q20.4 6.6 23.2 2Q23.2 8.2 18.8 9L23 10Q21.5 13.2 17.4 12.6L16.6 18.6H7.4L6.6 12.6Q2.5 13.2 1 10L5.2 9Q.8 8.2 .8 2ZM7.7 9.7L11 10.7L10.1 12.9ZM16.3 9.7L13 10.7L13.9 12.9Z',
    'M6.9 17.4Q12 14.9 17.1 17.4V21.4L14 22.2H10L6.9 21.4ZM8 17.9L10.9 18L10.7 20L8.8 19ZM16 17.9L13.1 18L13.3 20L15.2 19Z',
  ),
  deer: silhouette(
    'A stag with branching antlers and pointed ears',
    'M10.5 10L8.7 5.6L8.6 1.2L6.6 4.5L3.6 1.5L4.4 6.6L1 5Q1.2 9.1 7 8.8L9 12Z M13.5 10L15.3 5.6L15.4 1.2L17.4 4.5L20.4 1.5L19.6 6.6L23 5Q22.8 9.1 17 8.8L15 12Z',
    'M1.9 10.8Q5.2 10.1 8.2 12.5Q12 10.2 15.8 12.5Q18.8 10.1 22.1 10.8Q20.9 15.4 16.5 15L13.7 22.7H10.3L7.5 15Q3.1 15.4 1.9 10.8ZM8.6 14L11.5 15L11 17.5ZM15.4 14L12.5 15L13 17.5Z',
  ),
  fish: silhouette(
    'A fork-tailed fish with one cut behind the gill',
    'M.6 5.2L7 9Q16.2 2.2 23.7 12Q16.8 21.6 7 15L.6 18.8L2.4 12ZM15.1 7.2Q9.2 11.7 15.1 16.8Q13.1 11.7 15.1 7.2Z' + dot(18.2, 11.4, 1.37),
  ),
  stone: silhouette(
    'Two broken stones with broad flat faces',
    'M.6 14L5 6.7L12.4 4L16.3 9.3L11.5 12L8.8 18H2.3ZM3.8 12.6L6.3 8L12.6 6.5L10.2 9.3Z',
    'M10 20L13 13.6L19.6 10.8L23.5 16L21.2 20ZM14.5 15L19.2 12.8L20.4 15Z',
  ),
  rice: silhouette(
    'A deep bowl heaped with rice',
    'M.7 11.1H23.3Q21.8 18.8 16 20L17 22H7L8 20Q2.2 18.8 .7 11.1ZM4.6 13.3Q5.6 17.3 10 18.2L6.8 13.3Z',
    'M2 9.6Q2.4 5.7 6 6Q6.5 2.6 9.6 3.1Q12.2 .2 15.1 3.5Q18.9 2.9 19.1 6.9Q21.6 6.7 22 9.6ZM5.8 8Q6.9 5.4 9.4 6.7Q9 9 5.8 8ZM10.1 4.5Q13.1 4.1 13.2 6.9Q10.5 7.4 10.1 4.5ZM14.4 8.1Q15.2 5.6 17.9 7.7Q16.3 9 14.4 8.1Z',
  ),
  maize: silhouette(
    'A corn cob parting two leaves',
    'M6.2 16.5Q5.1 10.7 10.2 4Q14.3 0 18.3 2.5Q22.8 5.6 18.1 12.6L13.9 15.5L9.2 18ZM9.2 9L15 12L13 13.6L8.1 11ZM12 5.2L17.2 7.6L16 9.6L10.9 6.9Z',
    'M2.4 23.1L3.7 19.4Q.2 14.4 3.3 7.3L6.1 18.6Q10.4 20 22.8 10.6Q20 20.8 7.3 21.9L6.3 23.8Z',
  ),
  bananas: silhouette(
    'A pair of curved bananas joined at the stem',
    'M12.1 1.2L16.5 1.6L16.9 5.3Q14.1 14.5 1.6 14.9L.6 12.4Q10.6 10.4 13.4 5Z',
    'M17.5 3.7Q22.8 5.4 21.4 13Q18.3 22.5 5.2 21.7L3.7 18.2Q16.4 17 17.5 3.7ZM17.4 16.9Q20.3 14.7 19.5 8.8L16.2 16.6Z',
  ),
  tin: silhouette(
    'Two staggered cast bars',
    'M1 10.8L3.2 5H17.4L19.6 10.8ZM4.3 6.3L3.6 8.6L14.6 6.3Z M4.4 19.5L6.6 12.5H20.8L23 19.5ZM8 14L7.1 16.4L18.3 14Z',
  ),
  clay: silhouette(
    'A wide-bellied pot with a painted band',
    'M6 2H18L16 6.2Q21.3 9.1 20 15L16.9 21.4H7.1L4 15Q2.7 9.1 8 6.2ZM5.4 12.7Q12 10.5 18.6 12.7Q12 6.2 5.4 12.7ZM6.8 15.7Q12 19.2 17.2 15.7H6.8Z',
  ),
  reeds: silhouette(
    'A fan of reeds with two seed heads',
    'M11.2 22Q8 14 1.2 12Q7 11 10 15.1L9 10H12L13 15L16.6 9L18 10L13.6 22ZM16 21Q17.5 13 23 12Q19.3 15.2 19 21Z',
    'M5 4Q5.3 1.1 8.5 1.8L10.9 7.4Q10 10.6 7.1 9.2ZM15.1 6.9L17.9 1.6Q21.8 1.3 21.8 4.1L18.9 8.9Q15.8 10.4 15.1 6.9Z',
  ),
  crabs: silhouette(
    'A crab with two raised claws',
    'M2.4 2.5L4.3 6.4L8 3.6Q9 8.2 5.8 10Q5.3 11.1 7.4 12L5.5 14Q.9 12.5 .7 8.2Q.7 5.2 2.4 2.5ZM21.6 2.5L19.7 6.4L16 3.6Q15 8.2 18.2 10Q18.7 11.1 16.6 12L18.5 14Q23.1 12.5 23.3 8.2Q23.3 5.2 21.6 2.5Z',
    'M5 15Q5.6 9.8 12 9.8Q18.4 9.8 19 15L21.3 15.3L22.7 19.8L17.5 17L17.9 21.7L14.2 18.8Q12 20.1 9.8 18.8L6.1 21.7L6.5 17L1.3 19.8L2.7 15.3ZM8.5 14L15.5 12.7Q11.8 11.1 8.5 14Z',
  ),
  bison: silhouette(
    'A bison with a high shoulder and hanging beard',
    'M1.6 14.9L2 9Q2.5 6.7 7.2 6.5Q11 1.2 16.7 4.6L19.2 7Q22 6 23 6.8L21.4 9L23.7 14.3L21.7 16.4L19.3 16L17.5 19.8L15.1 16.1L13 15.4L12.9 21H9.7L9.5 16.5L6.5 15.8L4.1 20.6H1.4L3 14ZM12.1 6.4Q13.2 11 18 11.9L16 13Q12.3 11.6 12.1 6.4Z',
  ),
  richOre: silhouette(
    'A boulder with two exposed crystals',
    'M.9 14.7L5.2 6.5L12 3.1L17.8 5.2L14.6 7.8L13.1 12.4L10 10.3L6.3 13.4L8.7 20.6L3.9 20.6ZM3.8 13.1L12.5 5.7L6.4 8Z M14.8 14L17 8.8L21 6.3L23.5 10.8L19.2 20.4H14.6ZM17.5 13.4L20 10L19.1 15.9Z M10.6 21L8.4 14.4L10.3 12.5L13.5 15.1L12.8 21Z',
  ),

  // Strategic resources
  copper: silhouette(
    'An oxhide ingot tilted onto one corner',
    'M1 8L3 5Q9 6 14 1L17 1Q16 7 22.8 12.3L21.3 15.5Q15.6 14.4 9.6 20.2L6.3 20Q7.1 12.4 1 8ZM4.6 7.5Q12.6 7.1 14.2 3.8L14.8 7L8.2 10Z',
    'M10.1 21.7L16 17L21.3 16.6L14.8 21.7Z',
  ),
  obsidian: silhouette(
    'A sharp flake of volcanic glass with a chipped edge',
    'M3.2 16.8L5 10.9L8 8.1L9.4 8L10.1 5.8L21.6 1L19.6 12L18 12.9L18.2 15.6L12 22.4L6 21.2ZM6.4 18L8.4 12L18.7 4.5Z',
  ),
  horses: silhouette(
    'A horse head in profile with a swept mane',
    'M4 21.8L7.3 15L2.3 16.7Q3.7 12 8.1 8.7L3 9.6Q7.7 4 13.7 4L16.8 .8L17.1 5.5L20.3 8.5L22.5 14.4L19.6 17.4L14.2 14.9Q11.3 18 15 21.8ZM6.1 12.7Q10.1 6.1 14.4 6.8Q10.7 8.2 6.1 12.7Z' + dot(16.9, 9.6, 1.12),
  ),
  camels: silhouette(
    'A high head above a single hump',
    'M.8 14L3.4 9.7C4.7 6.8 5.1 4.5 8.1 4.7C10.8 4.8 10.7 8.7 13.5 8.8C16.1 9 14 2.3 17.1 1.7L19 2.7L21.6 3.5L23.4 6L22.6 7.2L19 6.6C19 12 18.2 13.7 15 15L16.1 21.6L13.5 21.6L11.5 15.2Q9 15.7 7.2 14.9L5.3 21.6L2.8 21.6L3.3 12.7ZM5.5 11Q8 9 13.2 12Q10 11.4 5.5 11Z',
  ),
  iron: silhouette(
    'A broad anvil with a long horn',
    'M1 6.5L8 7L9 4.5H23V10H20C16 10 15 15 20.5 17L21 20H5L5.7 17C10 15 10 12 7 11.5Q3 10.8 1 6.5ZM9 8L21 6.6V8.4Z',
  ),
  niter: silhouette(
    'Three crystals of saltpeter',
    'M9 4L14 .7L17 5.5L13.4 21.5L9.2 22ZM11 5L14.4 4.8L11.1 17Z',
    'M1.2 10L3.4 7L7.2 9.6L7.9 20.8Z',
    'M17.2 11L22 8L22.7 13L15 21Z',
  ),
  ivory: silhouette(
    'An elephant with broad ears and two curved tusks',
    'M5.9 7.3C7 .4 17 .4 18.1 7.3L16.6 13.5L14.2 15.4L13.5 22.3H10.5L9.8 15.4L7.4 13.5ZM8 9.3Q10.8 9.2 10.4 11.9Q8 12.1 8 9.3ZM16 9.3Q13.2 9.2 13.6 11.9Q16 12.1 16 9.3Z',
    'M6.6 5C1.3 1 .1 6.9 1 11.9Q1.9 15 5.9 14.4L4.5 7.5L6.1 8.6ZM17.4 5C22.7 1 23.9 6.9 23 11.9Q22.1 15 18.1 14.4L19.5 7.5L17.9 8.6Z',
    'M7.2 13Q6.6 17 2.7 19.1Q8 19.4 9.9 14.4ZM16.8 13Q17.4 17 21.3 19.1Q16 19.4 14.1 14.4Z',
  ),

  // Luxury resources
  gems: silhouette(
    'A faceted diamond',
    'M.5 9.6L5.2 3.9H18.8L23.5 9.6L12 21.6ZM3.6 9L9.6 8.4L11.3 5L6.9 5.6ZM12.4 9.1H20.1L15.7 5.4ZM6.1 11.1L11.4 17.5L9.4 11.1Z',
  ),
  silk: silhouette(
    'A spool of silk with a loose thread',
    'M6.5 .9L19 4.5C20.9 5.1 20 8.3 18.1 7.7L5.6 4.1C3.6 3.6 4.6 .3 6.5 .9ZM2.2 15.9L14.7 19.5C16.8 20.1 15.7 23.3 13.8 22.7L1.3 19.1C.1 18.7 .1 15.4 2.2 15.9Z',
    'M6.4 5.8L16.6 8.7L13.9 17.9L3.7 15ZM6.6 6.4L15.4 11.4L14.8 13.5L6 8.5ZM5.3 10.6L14.1 15.7L13.7 17.5L4.8 12.8Z',
    'M13.5 14.8C17.8 15 19.1 20.3 20.9 18.7Q21.9 17.8 19 13.6Q15.9 8.2 22.9 7.1L23.4 9.5C17.1 9.4 24 15.5 23.4 18.7C22.8 22.1 19 22.6 16.4 19.4Q14.7 17.2 13.1 17.2Z',
  ),
  wine: silhouette(
    'Six grapes under a vine leaf',
    'M12.7 7.1C11.5 3 8.6 1.4 3 2C4.8 7.8 8.1 6.1 12.7 7.1Z M12 7L14.5 2L18.6 1L18.6 3L16 4.2L14 7.2Z',
    dot(5, 10, 2.99),
    dot(12, 10.3, 2.99),
    dot(19, 10, 2.99),
    dot(8.4, 15.9, 2.9),
    dot(15.6, 15.9, 2.9),
    dot(12, 21, 2.5),
  ),
  spices: silhouette(
    'A curved pepper with a pointed tip',
    'M.6 16.1Q8.8 16.2 9.6 9.5C10.5 4.3 16.4 5.2 19.8 9.2Q20 17 11 19.8Q5.7 21 1.2 18.6ZM8.5 17.3Q16 16.4 16.9 10.3Q13.4 15.4 8.5 17.3Z',
    'M13.8 4.1L17.3 4.5Q18.9 .1 23.2 2L22.6 4.6Q20.6 3 19.6 6.4Z',
  ),
  salt: silhouette(
    'A mound of coarse salt in a shallow dish',
    'M3.7 13L8 7.7L11 8L14.7 5L20.5 13ZM10.2 11.5L15.4 10.5L14.1 8Z M.4 14.6H23.6L19.2 20.3H5Z',
    'M6 5L8 2.5L10.2 4.4L8.3 6.5ZM17.9 4.5L20 3.2L21.8 5.5L19.7 7Z',
  ),
  incense: silhouette(
    'A footed censer trailing a plume of smoke',
    'M1.6 11.7H22.4Q21 17.8 14 18.4L18 21.6H6L10 18.4Q3 17.8 1.6 11.7ZM5.1 13.1Q7 16.5 10.4 16.5L7.3 13.1Z',
    'M8.2 10.4C4.7 3.5 13.5 6.2 11.4 .7Q18.7 4.8 8.2 10.4Z M12.4 10.4Q13 7.5 18.3 5.7Q19.2 9 12.4 10.4Z',
  ),
  jade: silhouette(
    'A pierced jade pendant hanging from a cord',
    'M7 1L11.7 6.8L16.6 1L19.5 1.8L15.3 7.5H8.3L4.5 1.8Z',
    dot(12, 14.4, 8.6) + dot(12, 14.4, 3.2) + 'M5.3 14.1Q5.8 8.1 12.7 7.3Q7.8 10.2 5.3 14.1Z',
  ),
  marble: silhouette(
    'A fluted column with a broken base',
    'M1.4 2.8H22.6L20 8H4ZM4.8 4.2L5.5 5.7L19.4 4.2Z M5.2 9.5H18.8V20.4L14.4 19L12 21.8L9.6 20.6L5.2 22.4ZM8.6 10.6V20L10.3 11ZM13.6 10.6L15.5 18V10.6Z',
  ),
  furs: silhouette(
    'Four toes above a solid paw pad',
    'M12 10.1C14.8 10.1 15.9 12.2 17.6 14.1C21.6 18.1 19.9 23.1 15.5 22C12 20.9 12 20.9 8.5 22C4.1 23.1 2.4 18.1 6.4 14.1C8.1 12.2 9.2 10.1 12 10.1Z',
    'M6 5.4a2.5 3.6 -9 1 0 5 -.8a2.5 3.6 -9 1 0 -5 .8Z M13 4.6a2.5 3.6 9 1 0 5 .8a2.5 3.6 9 1 0 -5 -.8Z M.9 11a2.15 3.15 -19 1 0 4.1 -1.4a2.15 3.15 -19 1 0 -4.1 1.4Z M19 9.6a2.15 3.15 19 1 0 4.1 1.4a2.15 3.15 19 1 0 -4.1 -1.4Z',
  ),
  dyes: silhouette(
    'A strip of dyed cloth over a vat with one falling drop',
    'M6.4 1.5H19.1L15.1 10.8L10.8 9.1L6.6 11.1L2.7 9.9ZM8 4L5.6 9L11 4Z',
    'M1 12.4L6.4 13.9L10.7 12.2L15.9 13.6L14.8 21.2H3ZM20.2 10.8C21 12.3 23.5 15.9 23.5 17.6C23.5 22.1 17 22.1 17 17.6Q17 15.9 20.2 10.8Z',
  ),
  amber: silhouette(
    'A piece of resin with a dark inclusion',
    'M3.7 12L11.5 .9L18 4.8L21.9 14.9L18.3 20L11 22.9L3 18.4ZM6.4 15Q5 12 12.4 5L16.4 10.4L12.8 9Z' + dot(14.4, 15, 2.15),
  ),
  tea: silhouette(
    'Two tea leaves around a tender bud',
    'M11.5 10.9Q6.5 4.2 13.7 .6Q16 6.8 11.5 10.9Z M10.4 20.8Q.9 19.2 .9 7.1Q11.2 8.4 10.4 20.8ZM12.1 22.9Q11.4 9.3 23.5 7.9Q23.6 17 14.7 20L14.4 23ZM14.4 17.6L19.7 11.5L15.2 14.2Z',
  ),
  coffee: silhouette(
    'Two coffee beans with curved seams',
    'M3.9 17C.2 15 .6 7.2 6.3 3.5Q10.9 .3 13.7 3.7C5.3 4.2 9.1 12.9 3.9 17Z M5.1 18.3C11.1 14 7.4 5.7 14.9 5Q16.4 6.6 15 9Q10.6 11.9 9.5 17.7Q6.8 19.4 5.1 18.3Z',
    'M11.1 20C10.7 12 17.7 8.6 21.2 10.8Q22.1 15 17.6 15C13.9 15.2 15.1 18.9 11.1 20Z M12.4 21.4Q15.8 20.3 16.2 18.2Q16.7 16.8 19.1 16.8Q22 16.2 22.7 13.1Q23.9 23 12.4 21.4Z',
  ),
  cotton: silhouette(
    'Three cotton lobes above a pointed husk',
    'M6.8 14.4C1.2 15 .2 6.5 6 6.1Q7.2 10.2 9.5 11.4Q7.3 6.2 9 3.3Q12 .2 15.4 3.3Q18.7 6.8 13.3 12.6Q17.5 11 18 6.4C23.8 7.9 22.5 15.6 16.5 14.4L12 17Z',
    'M1 14.7L8 16.4L12 18.8L16 16.4L23 14.7L17.3 20H13L12.5 23H10.5L10 20H6.7Z',
  ),
  sugar: silhouette(
    'Two jointed cane stalks and a spray of leaves',
    'M6 22L7 17L12.1 18L11.1 23ZM7.4 15.8L8.4 11L13.5 12L12.4 16.8Z',
    'M8.7 9.9Q6.2 6 0 7.4Q4.4 2 10 6.6Q9.4 3.3 4.7 1Q10 0 12.3 5.3Q16.4 .4 22.8 2.2Q15 4.7 13.7 10.9Z',
    'M13.8 21L16.2 16L19.7 17.7L17 22.4ZM16.8 14.9L19.6 9.7L23.1 11.2L20.2 16.5Z',
  ),
  olives: silhouette(
    'Two hanging olives below a narrow leaf',
    'M1.1 6.6Q7 .8 14.1 4.9L21.8 1.7L22.7 3.9L16 6.6L18.3 9L16.1 10.1L13 7.3L8 11.3L6.3 10.2L9.6 7Q5.5 8 1.1 6.6Z',
    'M10.5 11.5C15.1 14.8 8.2 23.9 3.7 20.6C.1 17.9 5.8 9.1 10.5 11.5ZM4.4 17.8L8.6 12.8Q5.1 13.2 4.4 17.8Z',
    'M16.8 10.7C22.1 9.6 23.6 21 18.4 22Q12.9 22.6 13.1 15.2Q13.2 11.2 16.8 10.7Z',
  ),
  lapis: silhouette(
    'A polished oval stone with a star-shaped fleck',
    'M1.1 13.3C1.1 1.7 22.9 1.7 22.9 13.3C22.9 23.6 1.1 23.6 1.1 13.3ZM4 15.5Q7.5 19 17.7 16.9Q9.6 21.1 4 15.5ZM13.7 5.7L15.6 10.2L20.6 11.4L15.7 12.7L13.7 16.5L12.4 12.9L8.1 11.4L12.2 10.2Z',
  ),
  silver: silhouette(
    'A silver ingot beside a stamped disc',
    'M.6 13.7L3.2 9.6L14.3 3.3L20.7 4L23.5 8.7L17.1 12Q13 8.8 9.9 13.2ZM4 10.6L10 10.7L19 5.2Z M1 15.3L9 14.8L8 18.3H1Z',
    dot(15.2, 17.3, 5.6) + 'M11.5 17Q12.1 12.9 17.2 13.8Q13.1 14.6 11.5 17Z',
  ),
  gold: silhouette(
    'A rough gold nugget with one glint',
    'M1 15L5 7L10 6L12.4 11L17 12L21.3 17.5L18.6 20L6.8 21.7ZM4.7 15.9L7.2 9.6L10.3 10.1L8.4 11.6ZM10.9 18.7L16.3 14L17.2 16.8Z',
    'M17.8 .5L19.5 4.4L23.6 5.7L19.6 7.1L18 11.1L16.2 7.1L12.3 5.8L16.5 4.3Z',
  ),
  honey: silhouette(
    'A drip of honey on two comb cells',
    'M1.6 7.6L6.4 4.8L11.1 7.6V13.6L6.4 16.4L1.6 13.6ZM4.2 9V12.1L6.3 13.5L8.5 12.1V9L6.3 7.6Z M12.7 7.6L17.4 4.8L22.2 7.6V13.6L17.4 16.4L12.7 13.6Z M8.1 4L12 1.5L15.8 4L12 6Z',
    'M12 14.8C11.2 16 6.9 21.8 12 22.9C17.1 21.8 12.8 16 12 14.8Z',
  ),
  pearls: silhouette(
    'A pearl nestled in an open scallop',
    'M2 10.5Q.8 6.4 5.2 6Q4.8 2.5 8.6 3.2Q12 0 15.4 3.2Q19.2 2.5 18.8 6Q23.2 6.4 22 10.5L18.1 13.8L22.5 12.3Q21.7 21.4 12 21.4Q2.3 21.4 1.5 12.3L5.9 13.8Z' + dot(12, 12.8, 5.3),
    'M9 12.8Q10.2 9.1 14.8 10.8Q11 11.3 9 15Z',
  ),
  coral: silhouette(
    'A branching sea coral',
    'M8.4 22L9.4 17L3.4 14L1.2 8.8L3.1 7.7L6.3 12.4L6.6 7.1L3.3 5.5L3.2 1.8L5.2 1.4L6.8 4.5L9.7 3.7L8.9 9.8L10.9 13.5L12.4 8L11.8 2.2L14.3 1.7L15.3 5.5L18.3 3L19.3 5.4L15.8 9.1L14.3 15L18 13.1L18.2 9.4L20 9.4L20.6 11.3L22.8 8.3L23.4 13.4L18.8 17.5L14 18.6L15.6 22Z',
  ),
  whales: silhouette(
    'A whale in profile with its tail above the water',
    'M1 13C1 8 4.6 6 9 6C14 6 17 11.7 19 10Q15.1 8 15.3 3Q18.3 3.6 20.2 6Q21.4 3.7 23.7 3.4Q23.9 7.6 21.3 9.3Q21.1 18.4 9 18.4C4.4 18.4 1 16.7 1 13Z' + dot(6.2, 10.7, 1.26) + 'M2 13Q8 15.6 14.8 12.2Q8 18.4 2 13Z',
  ),
  tyrian: silhouette(
    'A thorny murex shell with a long spiral tip',
    'M1.1 10.3L5.1 9L3.7 4.9L8.3 5.9L10 1.7L13.4 5.7L19 4.9L18.7 10.6L22.5 11L19.9 14.2L23.6 21L15 18.4L8.4 19.5L7 15.5L2.5 16.3L4.4 13.2ZM15.3 8.4Q7.4 5.7 6.8 13.2Q9.9 8.5 13.7 11Q12 14.2 10.8 12.2Q9.1 17.1 14.4 14.4L16.6 13.1L20.3 18.6Q17.2 13.2 15.3 8.4Z',
  ),
  // No hex carries it. The patron of Jingdezhen holds it.
  porcelain: silhouette(
    'A lidded vase with a painted flower and a banded foot',
    'M12 .6Q14 .6 14 2.4L16.6 3.6V5.2H7.4V3.6L10 2.4Q10 .6 12 .6Z',
    'M8.6 6.4H15.4Q15.2 8 17.6 9.2Q20.8 11 19.4 15Q18.6 17.4 16.4 19.2H7.6Q5.4 17.4 4.6 15Q3.2 11 6.4 9.2Q8.8 8 8.6 6.4ZM12 9.4L13.2 11.8L15.8 11.4L14.4 13.6L15.8 15.8L13.2 15.4L12 17.8L10.8 15.4L8.2 15.8L9.6 13.6L8.2 11.4L10.8 11.8Z',
    'M7.4 20.4H16.6L17.4 23.2H6.6Z',
  ),
};

/** Unknown resources fall back to the glyph on their data row. */
export function resourceMark(id: string): ResourceMark | null {
  return RESOURCE_MARKS[id] ?? null;
}

export function resourceMarkSvg(mark: ResourceMark, color = '#000'): string {
  return markSvg(mark.paths, RESOURCE_MARK_BOX, RESOURCE_MARK_STROKE, color);
}

/** Shared SVG writer for filled and stroked marks on either grid. */
export function markSvg(
  paths: readonly MarkPath[],
  box: number,
  stroke: number,
  color = '#000',
): string {
  const body = paths
    .map((path) => {
      const attrs = [`d="${path.d}"`];
      if (path.fillRule) attrs.push(`fill-rule="${path.fillRule}"`);
      if (path.fill) attrs.push(`fill="${color}"`);
      if (path.width !== undefined && path.width !== stroke) {
        // Weight zero is "filled only" — a pip or an eye, which has no outline
        // at all rather than a hairline one.
        attrs.push(path.width === 0 ? 'stroke="none"' : `stroke-width="${path.width}"`);
      }
      return `<path ${attrs.join(' ')}/>`;
    })
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}">` +
    `<g fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">` +
    `${body}</g></svg>`
  );
}

/**
 * The same document as a `data:` URI, or `null` for a resource with no mark.
 *
 * Percent-encoded whole rather than base64: the payload is a few hundred bytes
 * of ASCII, and an encoding a human can read in the inspector is worth more
 * here than the dozen bytes base64 would save. Memoised because a hover card
 * rebuilds on every pointer move and the string is the same every time.
 */
const uriCache = new Map<string, string | null>();

export function resourceMarkDataUri(id: string, color = '#000'): string | null {
  const key = `${id}|${color}`;
  const cached = uriCache.get(key);
  if (cached !== undefined) return cached;
  const mark = resourceMark(id);
  const uri =
    mark === null ? null : `data:image/svg+xml,${encodeURIComponent(resourceMarkSvg(mark, color))}`;
  uriCache.set(key, uri);
  return uri;
}

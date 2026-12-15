/**
 * The floating unit badges: the parchment roundel that says which unit this is.
 *
 * Why they exist
 * --------------
 * The board used to carve one miniature per unit type — fifteen of them, each
 * genuinely different in the hand. At game zoom a piece is about forty pixels
 * tall and a swordsman, a longswordsman and a pikeman are three tokens with
 * three slightly different slivers of metal. The differences were real and
 * nobody could use them. So the sculpts collapsed onto eight *model classes*
 * (`ModelClass` in `src/sim/unitData.ts`) chosen to be told apart from across
 * the table — foot, bow, horse, machine — and the exact type moved up into a tag
 * floating over the piece. That is the Civ convention, and it works for the
 * reason it always worked: the silhouette carries "what kind of thing", the tag
 * carries "which one", and only the tag has to survive being small.
 *
 * What a badge is made of
 * -----------------------
 * Two objects, not one, and the split is the whole implementation:
 *
 *   the disc   one quad carrying one cell of a texture atlas — a parchment
 *              roundel with the class icon inked on it. The atlas is built at
 *              load by drawing filled silhouettes into a
 *              canvas larger than the visible badge, so it stays crisp on
 *              a retina panel and mipmaps cleanly when the board is zoomed out.
 *              Alpha-tested: a badge writes depth like the piece it names, and
 *              every pixel that survives the cutout is fully opaque.
 *   the rim    a flat annulus (`discRing` in `geometry.ts`) in the *player's*
 *              colour. Geometry rather than more texture, because it is the one
 *              part that changes per player. The rims share a draw and use
 *              instance colours, so selecting a unit only changes its rim.
 *
 * The parchment reaches a little way under the rim (`paperOverlap`), so the
 * disc's antialiased edge is covered by an opaque band rather than fringing
 * against whatever is behind it.
 *
 * Draw cost is flat in the number of units: one instanced draw per badge class
 * standing on the board (sharing one material and one texture per style)
 * plus one bucket for the rims. Each bucket has one mesh per wrap copy.
 *
 * In the world, but not under the interface
 * -----------------------------------------
 * Badges are depth-tested like everything else on the board, and deliberately
 * *not* given the `onTop` treatment the HP bars and route dots get. A tag is a
 * thing standing in the diorama: a unit hidden behind a mountain must have its
 * badge hidden behind the same mountain, or the board grows a field of markers
 * hovering over a ridge with nothing under them. Clearing the sculpt's own head
 * is done by lifting the badge (`badges.lift`), not by cheating the depth test.
 *
 * What they *are* given is a late draw order (`RENDER_ORDER.badge`), and the two
 * are not the same thing. The hover and selection rings ignore depth entirely
 * and are drawn after the board, which meant they painted straight over the tags
 * of the units they were drawn around — the ring is a mark on the ground *under*
 * a piece, so having it wipe out the piece's name was the wrong reading of
 * "nothing may hide a ring". A badge now draws after the rings and still tests
 * depth against the terrain, which is both properties at once; the flag that
 * buys it is `transparent`, because a draw order only means anything in the pass
 * three sorts by it (see `badgeDiscFlags`).
 *
 * The second atlas: what is printed on a tile
 * -------------------------------------------
 * The same machinery, one plane down. `TileIcons` (below) rasterises every
 * resource mark, the six yield glyphs and ten numerals into a second atlas,
 * and the lens layer prints them flat on the ground. They share this file with
 * the badges rather than living in one of their own because they are the same
 * *system* — a roundel, an ink mark, one grid, one stroke language, one cell
 * layout — and splitting them would have meant two copies of the layout
 * arithmetic that decides texture coordinates.
 *
 * What differs is only what a mark is *for*, and the tile atlas now serves both
 * answers. A yield glyph names what the ground *makes*: it lies on the face like
 * every other decal, with the depth test off, because a readout may not be
 * swallowed by the hill it is printed behind. A resource roundel names what is
 * *on* the ground, which is a thing rather than a number — so it stands up on a
 * pin over its hex and is drawn exactly like a unit badge, depth test and all
 * (see `TileIcons.standingMaterial` and `addResourceMarkers` in `lens3d.ts`).
 * One texture, one cell layout, two materials.
 *
 * Everything except `UnitBadges`, `TileIcons` and the cell painters is pure
 * arithmetic on the data, which is what `test/badges3d.test.ts` checks; the
 * exceptions need a canvas and are exercised by the browser.
 */

import {
  CanvasTexture,
  DoubleSide,
  LinearFilter,
  MeshBasicMaterial,
  SRGBColorSpace,
} from 'three';

import { CITY_MARK_IDS, type CityMarkId, cityMark } from '../art/cityMarks';
import { ALL_HERALDRY_IDS, type HeraldryId, heraldryMark } from '../art/heraldryMarks';
import { DRACONES_LINES, marginaliaMark } from '../art/marginaliaMarks';
import { pantheonMark } from '../art/pantheonMarks';
import { NAVAL_MARK_STROKE, type NavalCanton, type NavalRig } from '../art/navalMarks';
import { UNIT_BADGE_BOX } from '../art/unitBadgeMarks';
import { BADGE_CELLS, BADGE_MARK_PAIRS, badgePaths, navalBadgeId, type BadgeClass } from '../art/unitBadges';
export {
  BADGE_CELLS, BADGE_MARK_PAIRS, NAVAL_CLASS_CANTON, navalBadgeId, type BadgeClass, type NavalBadgeId,
} from '../art/unitBadges';
import {
  MARK_BOX,
  MARK_STROKE,
  type MarkPath,
  RESOURCE_MARK_BOX,
  RESOURCE_MARK_SCALE,
  RESOURCE_MARK_STROKE,
  resourceMark,
} from '../art/resourceMarks';
import { RANK_MARK_IDS, rankMark } from '../art/rankMarks';
import { siteMark } from '../art/siteMarks';
import { SETTLE_MARK_IDS, type SettleMarkId, settleMark } from '../art/settleMarks';
import {
  YIELD_MARK_BOX,
  YIELD_MARK_SCALE,
  YIELD_MARK_STROKE,
  yieldMark,
} from '../art/yieldMarks';
import { DISCOVERY_KINDS, type DiscoveryKind } from '../sim/discoveryData';
import { BELIEF_AXES, type BeliefAxis } from '../sim/religionData';
import { RESOURCE_IDS, type ResourceId, resourceDef } from '../sim/resourceData';
import type { RankId } from '../sim/rulesData';

import { type MarkerPaperStyle, VIEW3D, mixColor } from './lookData';

const BADGE = VIEW3D.badges;
/** The pieces' own two dials over the badge grid — see `badgeDiameter`. */
const PIECES = VIEW3D.pieces;
const HP = VIEW3D.hpBar;
const ICONS = VIEW3D.icons;
const LENS = VIEW3D.lens;

interface BadgeLine {
  /** What the line is called, in the words the interface would use. */
  line: string;
  /** What the family says and what the rank says, in one sentence. */
  note: string;
  /** Its members, in rank order — first rank first. */
  members: readonly BadgeClass[];
}

export const BADGE_LINES: readonly BadgeLine[] = [
  {
    line: 'Foot soldiers',
    note: 'The standard line goes from a club to crossed blades. A plain collar identifies conscripts. The Company Guard carries a double chevron.',
    members: ['warrior', 'melee', 'legionary', 'longswordsman', 'conscript', 'companyGuard', 'hypaspist', 'eagleWarrior', 'condottiere'],
  },
  {
    line: 'Spears',
    note: 'The number and angle of the shafts separate the ranks. The Sparabara carry paired shields.',
    members: ['spear', 'phalanx', 'spearWall', 'pikeman', 'sparabara'],
  },
  {
    line: 'Ranged infantry',
    note: 'The Slinger carries a stone. The Archer has a tilted bow and the Composite Bowman an upright bow.',
    members: ['ranged', 'bowman', 'compositeBowman', 'crossbowman', 'slinger', 'qinCrossbowman', 'fireLance', 'arquebusier', 'janissary'],
  },
  {
    line: 'Mounted units',
    note: 'A wheel, a horse and a chess knight separate the main ranks. A parasol identifies the Mandekalu, and a winding key identifies Leonardo’s Knight.',
    members: [
      'chariot', 'mounted', 'cataphract', 'knight', 'mountedRanged', 'horseArcher', 'warElephant',
      'leonardosKnight', 'knightsTemplar', 'numidianCavalry', 'xiongnuHorseArcher', 'gendarme',
      'ballistaElephant', 'mandekalu', 'camelArcher',
    ],
  },
  {
    line: 'Siege',
    note: 'A low frame, a tall frame, a single wheel and a fan distinguish the four engines.',
    members: ['siege', 'trebuchet', 'basilisk', 'hwacha'],
  },
  {
    line: 'Civilian and religious units',
    note: 'A compass sets the Rihla Caravan apart from the Trader. The Inquisitor has an eye and the Apostle keeps the candle.',
    members: ['settler', 'worker', 'scout', 'trader', 'rihlaCaravan', 'religious', 'prophet', 'inquisitor', 'greatPerson'],
  },
  {
    line: 'The naval line',
    note: 'Five rigs show the age. A curved hull, a deep hull or a row of ports shows the ship’s class.',
    members: [
      'alexandrianGalley',
      'navalLight',
      'navalHeavy',
      'navalRanged',
      ...BADGE_MARK_PAIRS.keys(),
    ],
  },
];

// --- layout arithmetic -----------------------------------------------------

/** The pixel shape of the atlas: how the cells are tiled, and how big it is. */
interface AtlasLayout {
  cell: number;
  columns: number;
  rows: number;
  width: number;
  height: number;
}

/**
 * Tiles `count` square cells into a grid `columns` wide.
 *
 * Kept as a function of a count rather than reading `BADGE_CELLS.length`
 * directly so it is testable at sizes the roster does not currently have — the
 * ninth model class is the one that will break a hand-written 4 × 2.
 */
export function badgeAtlasLayout(count: number, columns: number, cell: number): AtlasLayout {
  const cols = Math.max(1, Math.min(Math.round(columns), Math.max(1, count)));
  const rows = Math.max(1, Math.ceil(count / cols));
  return { cell, columns: cols, rows, width: cols * cell, height: rows * cell };
}

/** The live layout, for the roster and the numbers in `view3d.json`. */
export function badgeAtlasSize(): AtlasLayout {
  return badgeAtlasLayout(BADGE_CELLS.length, BADGE.atlasColumns, BADGE.atlasCell);
}

/** A sub-rectangle of the atlas, in texture coordinates. */
interface AtlasRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

/**
 * The texture coordinates of one class's cell.
 *
 * v is flipped because `CanvasTexture` arrives with three's default
 * `flipY = true`: the canvas's *first* row of cells is the one at v = 1. Getting
 * this backwards does not fail, it silently draws the bottom row of icons on the
 * top row of units, which is exactly the kind of bug a test can hold still.
 */
export function badgeCellRect(cls: BadgeClass): AtlasRect {
  const layout = badgeAtlasSize();
  const index = BADGE_CELLS.indexOf(cls);
  if (index < 0) throw new Error(`badges: ${cls} has no atlas cell`);
  const col = index % layout.columns;
  const row = Math.floor(index / layout.columns);
  return {
    u0: col / layout.columns,
    u1: (col + 1) / layout.columns,
    v0: 1 - (row + 1) / layout.rows,
    v1: 1 - row / layout.rows,
  };
}

/** The top-left pixel of one class's cell in the atlas canvas. */
export function badgeCellOrigin(index: number, layout: AtlasLayout): { x: number; y: number } {
  return {
    x: (index % layout.columns) * layout.cell,
    y: Math.floor(index / layout.columns) * layout.cell,
  };
}

/**
 * The rim's inner radius as a fraction of its outer radius, which is what
 * `discRing` is built from.
 *
 * Clamped rather than trusted: a `rimWidth` at or past the radius would produce
 * a solid disc of player colour with the icon buried under it, and the failure
 * would look like "the badges stopped working" rather than like a bad number.
 */
export function rimInnerFraction(): number {
  const radius = BADGE.diameter / 2;
  return Math.max(0.05, Math.min(0.95, (radius - BADGE.rimWidth) / radius));
}

/**
 * The **unit badge's** rim, which is a thicker band than the atlas grid's.
 *
 * `rimInnerFraction`'s sibling and deliberately not the same function (batch
 * H7). That one is the *grid* — it is what `paperRadiusFraction` is derived
 * from, and through it every parchment disc in the tile atlas: a resource pin, a
 * charge, a belief's sign, the turn counter's field. Thickening the ring round a
 * unit's roundel is a statement about *pieces* (`pieces.badgeRing`), and pushing
 * it through the grid would have shrunk the paper under every mark on the board
 * to pay for it.
 *
 * So the piece's ring is built from this and the atlas keeps its own. The paper
 * printed in the cell then reaches a little *further* under the wider band than
 * it strictly must, which is the harmless direction: `paperOverlap` exists to
 * keep the disc's soft edge behind opaque geometry, and a wider band covers more
 * of it, never less.
 */
export function badgeRimInnerFraction(): number {
  const radius = badgeDiameter() / 2;
  return Math.max(0.05, Math.min(0.95, (radius - badgeRimWidth()) / radius));
}

/**
 * **How wide a unit's roundel is drawn**, and the one reading of it.
 *
 * `badges.diameter` is the grid every roundel on the board is built on — the
 * resource pin, the numeral boss, the medallion — and `pieces.badgeScale` is the
 * *pieces'* own multiplier over it (batch H7, the user: the tags over units "are
 * a bit hard to see currently"). Written as one function rather than spent at
 * six call sites because everything the badge positions — its lift, the hit
 * target a click answers to, the hit bar riding above it — is measured off this
 * number, and a badge that grew without them would sit inside its own piece's
 * head with a bar through it.
 */
export function badgeDiameter(): number {
  return BADGE.diameter * PIECES.badgeScale;
}

/**
 * The ring of seat colour's thickness, in the same units.
 *
 * Grows *with* the disc (`badgeScale`) and then again on its own
 * (`pieces.badgeRing`), which is the difference between a bigger badge and a
 * badge whose owner is easier to read: scaling alone keeps the ring the same
 * fraction of a wider disc, and the ring is the half that says whose piece it is.
 */
export function badgeRimWidth(): number {
  return BADGE.rimWidth * PIECES.badgeRing * PIECES.badgeScale;
}

/**
 * The parchment disc's radius as a fraction of the atlas cell — i.e. in the same
 * units as the quad, which spans the badge's whole diameter.
 *
 * It reaches `paperOverlap` of the way out through the rim band, so the paper's
 * soft edge is always behind opaque geometry. Straight out to the rim's inner
 * edge would leave a hairline of board showing between the two on any frame
 * where the antialiasing landed the wrong way.
 */
export function paperRadiusFraction(): number {
  const inner = 0.5 * rimInnerFraction();
  return inner + Math.max(0, Math.min(1, BADGE.paperOverlap)) * (0.5 - inner);
}

// --- where a badge floats --------------------------------------------------

/**
 * The badge's centre, as a height above the unit's feet.
 *
 * Measured off the unit's own visual height — a sculpt's class height, or a
 * standee's card height — so a badge rides at the same clearance over a catapult
 * as over a knight, and neither is hidden by its own hardware.
 */
export function badgeCenterY(visualHeight: number): number {
  return visualHeight + BADGE.lift + badgeDiameter() / 2;
}

/**
 * The radius of the disc a *click* answers to, in world units.
 *
 * The drawn roundel, widened by `badges.hitboxScale`. A badge is a selection
 * target now (see `MapView.pickUnitBadge`) and it is a small one — the ink is
 * about forty pixels across at game zoom — so the target is deliberately a
 * little larger than the artwork, the way every small control on every toolbar
 * has always been.
 *
 * It is a *world* radius rather than a pixel one on purpose: the badge is a quad
 * standing in the diorama, so its screen size is whatever the projection makes
 * of it, and the hit test derives its pixel radius by projecting this offset
 * (see `pickBadge` in `picking.ts`). A constant number of pixels would be right
 * at exactly one zoom.
 *
 * Clamped at 1 from below: a scale under one would make the target narrower than
 * the disc the player can see, which reads as a badge refusing clicks that
 * plainly landed on it.
 */
export function badgeHitRadius(): number {
  return (badgeDiameter() / 2) * Math.max(1, BADGE.hitboxScale);
}

/** The top of the badge disc, above the unit's feet. */
export function badgeTopY(visualHeight: number): number {
  return visualHeight + BADGE.lift + badgeDiameter();
}

/**
 * Where the HP bar's centre rides: above the badge, not above the sculpt.
 *
 * Above rather than below, which was the other candidate and is what Civ does.
 * Two reasons it lost. The badge is permanent and the bar is not, so hanging the
 * bar under the badge would mean the *badge* moves the day somebody decides it
 * should sit tighter to the head, while stacking the transient thing on the
 * outside leaves the permanent one glued to the piece it names. And the bar is
 * drawn `onTop` — no depth test at all — while the badge is an ordinary object
 * in the world; overlapping the two would let a bar shine through a disc that is
 * in front of it, which reads as a rendering bug rather than as a stack.
 */
export function hpBarY(visualHeight: number): number {
  return badgeTopY(visualHeight) + HP.lift;
}

// --- the atlas -------------------------------------------------------------

/** `0xRRGGBB` as the `#rrggbb` string a canvas context wants. */
export function cssHex(color: number): string {
  return `#${(color & 0xffffff).toString(16).padStart(6, '0')}`;
}

/**
 * The two inks a badge cell can be printed in: a nation's, and the wild's.
 *
 * A *pair of colours* rather than a flag, because the atlas painter has no
 * business knowing what a barbarian is — it is handed paper and ink and prints
 * with them. Which pair a piece gets is `pieces.ts`'s question, asked of
 * `isBarbarian` (`src/sim/state.ts`), which is the register for "who is the
 * wild"; nothing here compares a seat against a name or a colour.
 */
export interface BadgeInkStyle {
  paper: number;
  ink: number;
}

/** The ordinary roundel: bone parchment, ink mark. */
export function nationBadgeStyle(): BadgeInkStyle {
  return { paper: BADGE.paperColor, ink: BADGE.inkColor };
}

/** The wild's: a red disc, the mark inverted to white. See `BadgeSpec.wildPaperColor`. */
export function wildBadgeStyle(): BadgeInkStyle {
  return { paper: BADGE.wildPaperColor, ink: BADGE.wildInkColor };
}

/** Board and garrison badges use the same silhouettes and cutouts. */
export function drawUnitBadgeCell(
  context: CanvasRenderingContext2D, badge: BadgeClass, index: number,
  layout: AtlasLayout, style: BadgeInkStyle,
): void {
  const { x, y } = badgeCellOrigin(index, layout);
  const half = layout.cell / 2;
  const center = { x: x + half, y: y + half };
  context.save();
  context.fillStyle = cssHex(style.paper);
  context.beginPath();
  context.arc(center.x, center.y, paperRadiusFraction() * layout.cell, 0, Math.PI * 2);
  context.fill();
  context.restore();
  paintMarkPaths(context, { paths: badgePaths(badge) }, center,
    BADGE.iconScale * layout.cell, style.ink, UNIT_BADGE_BOX, NAVAL_MARK_STROKE);
}

export function drawNavalBadgeCell(
  context: CanvasRenderingContext2D, index: number, layout: AtlasLayout,
  canton: NavalCanton, rig: NavalRig, style: BadgeInkStyle = nationBadgeStyle(),
): void {
  drawUnitBadgeCell(context, navalBadgeId(rig, canton), index, layout, style);
}

// --- the tile icons --------------------------------------------------------

/**
 * The second atlas: everything that is printed flat *on a tile* rather than
 * floating over a piece.
 *
 * Three sets share it, and sharing is the point — one canvas, one texture, one
 * material, so a board showing resources and yields at once costs a handful of
 * draws rather than one per kind of mark:
 *
 *   resources  a parchment roundel with the resource's ink mark on it, drawn
 *              exactly like a unit badge. The resource *lens* puts these on the
 *              tiles a player may be told about (see `visibleResourceAt`).
 *   yields     one glyph per yield voice — sheaf, hammer, coin, flask, mask,
 *              flame — inked on a disc of that voice's own colour. See
 *              `drawYieldCell` for why the disc survived the pips it replaced.
 *   numerals   ten digits on parchment, for the "and more than four" case.
 *   chips      the same parchment made wider, for a figure of two or three
 *              digits. See `NUMBER_CHIP_CELLS`.
 *
 * The cell order below is the authority on which cell is which, exactly as
 * `BADGE_CELLS` is for the badges, and for the same reason: it decides texture
 * coordinates, so reordering it would silently re-point every mark on the board
 * at somebody else's picture.
 */
export const YIELD_KEYS = [
  'food',
  'production',
  'gold',
  'science',
  'culture',
  'faith',
] as const;
export type YieldKey = (typeof YIELD_KEYS)[number];

/** The ten digits, in value order. `NUMERAL_CELLS[3]` is the glyph for 3. */
export const NUMERAL_CELLS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * **The number chips**: one cell for each number from 10 to 99, so that a yield
 * of two digits prints as one chip and not as one disc for each digit (the
 * user, 2026-11-27, `docs/flags.md`).
 *
 * A chip is the one-digit numeral made wider: the same bone paper, the same
 * height, the same ink and face, with rounded ends of the disc's own radius.
 * Each digit after the first adds `lens.numeralChipStep` of `numeralSize` to
 * its width (`numberChipSpan`). The cell is square, so the painter squeezes the
 * chip across to fill it, and the lens stretches the quad back to the chip's
 * own width. One quad for the whole number keeps the readout at one mark for
 * each figure, which is fewer vertices than a disc for each digit.
 *
 * A cell for each number is affordable for two digits and not for three: nine
 * hundred more cells would not fit in a texture. A number of three digits is
 * therefore built from two smaller sets, so that the count of cells stays
 * small and the chip still reads as one:
 *
 *   - `WIDE_CHIP_CELLS`: the paper of a three-digit chip, with its leading
 *     digit already printed on it. Nine cells, for 1 to 9.
 *   - `BARE_DIGIT_CELLS`: a digit in ink with no paper, printed over the wide
 *     chip at the second and third places. Ten cells.
 *
 * So 104 is three quads (the wide chip with "1", then a bare "0" and a bare
 * "4"), which is one fewer than the three discs it used to be.
 */
export const NUMBER_CHIP_CELLS: readonly number[] = Array.from({ length: 90 }, (_, i) => i + 10);
export const WIDE_CHIP_CELLS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const BARE_DIGIT_CELLS: readonly number[] = NUMERAL_CELLS;

/**
 * The width of a number chip with this many digits, as a multiple of
 * `numeralSize`. One digit is the disc, at exactly one. The lens sizes the quad
 * with it and the painter draws the paper with it, so the two cannot disagree.
 */
export function numberChipSpan(digits: number): number {
  return 1 + Math.max(0, digits - 1) * LENS.numeralChipStep;
}

/**
 * **The turn medallions**: one cell per number a march's rest can wear
 * (`docs/flags.md` (bbb), the user 2026-09-08: *"queuing a movement should
 * display badges showing how many turns until the destination, and where the
 * unit will be on each turn … a circular icon, with a decorative border and the
 * turn # in the middle"*).
 *
 * A medallion is the badge roundel's sibling one plane down: bone paper, an ink
 * edge with one gilt line inside it, and a numeral in the specimen's tabular
 * mono — a gaming counter, not a medal, which is ruling (jjj) and the whole of
 * `paintMedallion`'s docblock. Where a
 * badge names *which piece this is*, a medallion names *when it gets here* — so
 * it lies flat on the hex like every other thing printed on the ground rather
 * than standing on a pin, and it rides in this atlas for the reason the numerals
 * do: one canvas, one texture, one material.
 *
 * **A cell per number, not a blank plus a digit.** The alternative — one field
 * cell with the existing numeral cells printed over it — cannot work, because a
 * numeral cell is itself a parchment disc with a digit on it and would print a
 * second roundel inside the first. Rasterising the whole mark once is also what
 * lets the numeral be centred by the same `fillText` that centres a digit
 * anywhere else, at whatever cell size the data asks for.
 *
 * The set runs to `MEDALLION_TURNS` and then stops, with one overflow cell:
 * a march longer than that is rare, its later rests are guesswork anyway (see
 * `pathTurns` — an estimate, not a promise), and a dozen more cells for a
 * number nobody plans around would be a dozen more rows of atlas. `'more'`
 * prints the ceiling with a plus after it, which is the honest reading: *at
 * least this many turns*.
 */
export const MEDALLION_TURNS = 9;
export type MedallionId = number | 'more';
export const MEDALLION_CELLS: readonly MedallionId[] = [
  ...Array.from({ length: MEDALLION_TURNS }, (_, i) => i + 1),
  'more',
];

/**
 * Which medallion cell a turn number wears — the ceiling's own cell for
 * anything past the set, never a wrap and never a throw.
 *
 * The one reader of `MEDALLION_TURNS` outside the painter, so a route eleven
 * turns long has exactly one place to be turned into a mark that exists.
 */
export function medallionIdFor(turn: number): MedallionId {
  const whole = Math.max(1, Math.round(turn));
  return whole > MEDALLION_TURNS ? 'more' : whole;
}

/** What a medallion prints: its number, or the ceiling with a plus after it. */
export function medallionLabel(id: MedallionId): string {
  return id === 'more' ? `${MEDALLION_TURNS}+` : String(id);
}

/**
 * The marginalia: marks that are drawn on the *chart* rather than on the world.
 *
 * The only purely decorative set in the project — what a cartographer puts in
 * the part of the sea he has never been to (*hic svnt dracones*, design-notes
 * Entry X). They ride in this atlas rather than in one of their own because
 * they are the same object as every other mark here: ink on the badge grid,
 * printed flat on a hex. A second canvas for two cells would be a second
 * texture, a second material and a second draw call for a garnish.
 *
 * Two members, and they are printed by two different painters because they are
 * two different kinds of thing — see `src/art/marginaliaMarks.ts`:
 *
 *   serpent    a drawing, traced from path data like every other mark here.
 *   dracones   **words**, set rather than drawn: two lines of letterspaced
 *              small caps at reduced strength. `drawInscriptionCell`.
 *
 * Unlike every other set here they are drawn with **no disc under them**. A
 * roundel is a token laid on the board; a marginale is drawn *into* the vellum,
 * and a parchment disc behind it would turn it into a badge announcing
 * something.
 */
export const MARGINALIA_CELLS = ['serpent', 'dracones'] as const;
type MarginaliaKey = (typeof MARGINALIA_CELLS)[number];

/**
 * The heraldic charges: one cell per seat's drawn figure
 * (`src/art/heraldryMarks.ts`).
 *
 * Aliased from the art registry rather than written out again, for
 * `SITE_MARK_CELLS`' reason: a charge a seat can fly with no cell here is a
 * banner that throws from inside the rasterisation.
 *
 * Printed on **parchment**, unlike the marginalia and like everything else in
 * this atlas: a charge is stamped on the *coloured* fly of a city flag, in the
 * seat's own tincture, and ink straight on a dark tincture is a smudge while
 * ink on a pale one is fine. Bringing its own little field of parchment (a
 * canton, which is what real heraldry does for exactly this reason) means the
 * charge reads identically on crimson, on sky and on ink, with no tinting of a
 * baked picture.
 *
 * These cells were also the unit badge's crest boss until the 2026-08-27
 * ruling removed it — the colour of a badge's rim is mark enough for a piece
 * that small. The cells stayed: the flag is still drawn from them.
 */
export const CHARGE_CELLS: readonly HeraldryId[] = ALL_HERALDRY_IDS;

/**
 * The pantheon's ten signs: one cell per `BeliefAxis`
 * (`src/art/pantheonMarks.ts`).
 *
 * Aliased from the simulation's own axis list rather than written out again, for
 * `SITE_MARK_CELLS`' reason: an axis a belief can carry and this atlas has no
 * cell for is a banner device that throws from inside a canvas rasterisation.
 *
 * They are the **religions'** cells, and the indirection is the whole design. A
 * religion is founded mid-game, out of whatever gods its founder happened to
 * consecrate, so there is no fixed roster of faiths to bake a cell per member
 * of — and the atlas is rasterised once, before any game state exists. What *is*
 * fixed is the ten threads a pantheon is made of, so a religion's device is
 * assembled at draw time from two or three of these (see `religionDevice`),
 * which is also why it looks like what it is made of.
 *
 * Printed on **parchment**, like the charges and for their argument: a device is
 * stamped beside a seat's own tincture on a city banner, and ink straight on a
 * dark tincture is a smudge.
 */
export const AXIS_CELLS: readonly BeliefAxis[] = BELIEF_AXES;

/**
 * The discovery sites, in the order `DISCOVERY_KINDS` declares them.
 *
 * Aliased from the simulation's own list rather than written out again, because
 * a kind the sim can put on a tile and this atlas has no cell for is a marker
 * that throws from inside a canvas rasterisation. The camp is deliberately not
 * a member — see `src/art/siteMarks.ts` for why an occupation gets no pin.
 */
export const SITE_MARK_CELLS: readonly DiscoveryKind[] = DISCOVERY_KINDS;

/**
 * The **town** marks: one cell per drawn city mark (`src/art/cityMarks.ts`),
 * which is one today — the puppet's yoke.
 *
 * Aliased from the art registry for `SITE_MARK_CELLS`' reason exactly. Printed
 * on **parchment**, like the charges and the pantheon's signs and for their
 * argument: a town mark stands on the coloured fly of a city flag, and ink
 * straight on a dark tincture is a smudge.
 *
 * Its own set rather than a thirteenth charge, because a charge belongs to a
 * *seat* and a town mark belongs to a *town* — `cityMarks.ts`'s docblock has the
 * whole of that argument.
 */
export const CITY_MARK_CELLS: readonly CityMarkId[] = CITY_MARK_IDS;

/**
 * The **settle** marks: one cell per drawn settle mark
 * (`src/art/settleMarks.ts`), which is one today — the staked pennant the
 * settler lens plants on a recommended hex.
 *
 * Aliased from the art registry for `SITE_MARK_CELLS`' reason exactly. Printed
 * on **parchment**, like the charges and the town marks: this is the board
 * answering the question the settler in the player's hand is asking, and it has
 * to read at a glance over jungle and over snow.
 */
export const SETTLE_MARK_CELLS: readonly SettleMarkId[] = SETTLE_MARK_IDS;

/**
 * The **rank** marks: one cell per rank a unit can hold (`src/art/rankMarks.ts`,
 * batch WC3) — one chevron for a Veteran, two for an Elite.
 *
 * Aliased from the art registry for `SITE_MARK_CELLS`' reason exactly. Printed
 * on **parchment**, like the worker's numerals and for their reason: the mark
 * is a small boss standing at the corner of a unit's badge
 * (`UnitLayer.addRankBadge`, `pieces.ts`), and its own disc of paper is what
 * keeps it legible over a rim in any seat's colour and over any ground behind it.
 */
export const RANK_MARK_CELLS: readonly RankId[] = RANK_MARK_IDS;

/** A cell of the tile atlas: which set it belongs to, and which member. */
type TileIconCell =
  | { set: 'resource'; id: ResourceId }
  | { set: 'yield'; id: YieldKey }
  | { set: 'numeral'; id: number }
  | { set: 'medallion'; id: MedallionId }
  | { set: 'marginalia'; id: MarginaliaKey }
  | { set: 'site'; id: DiscoveryKind }
  | { set: 'charge'; id: HeraldryId }
  | { set: 'axis'; id: BeliefAxis }
  | { set: 'cityMark'; id: CityMarkId }
  | { set: 'settle'; id: SettleMarkId }
  | { set: 'rank'; id: RankId }
  | { set: 'numberChip'; id: number }
  | { set: 'wideChip'; id: number }
  | { set: 'bareDigit'; id: number };

/**
 * Every cell of the tile atlas, in layout order: the resources, then the six
 * yield voices, then the digits, then the marginalia.
 *
 * Appended rather than inserted, and that is not politeness — this list decides
 * texture coordinates, so putting the serpent anywhere but the end would shift
 * every cell after it and silently re-point marks on the board at somebody
 * else's picture. New sets go on the end, always — which is where the site
 * marks went when they arrived, behind the marginalia rather than beside the
 * resources they are printed most like.
 */
export const TILE_ICON_CELLS: readonly TileIconCell[] = [
  ...RESOURCE_IDS.map((id) => ({ set: 'resource', id }) as TileIconCell),
  ...YIELD_KEYS.map((id) => ({ set: 'yield', id }) as TileIconCell),
  ...NUMERAL_CELLS.map((id) => ({ set: 'numeral', id }) as TileIconCell),
  ...MARGINALIA_CELLS.map((id) => ({ set: 'marginalia', id }) as TileIconCell),
  ...SITE_MARK_CELLS.map((id) => ({ set: 'site', id }) as TileIconCell),
  ...CHARGE_CELLS.map((id) => ({ set: 'charge', id }) as TileIconCell),
  ...AXIS_CELLS.map((id) => ({ set: 'axis', id }) as TileIconCell),
  // On the end, like every set before it, and for this list's one rule: an
  // index here is a texture coordinate.
  ...MEDALLION_CELLS.map((id) => ({ set: 'medallion', id }) as TileIconCell),
  ...CITY_MARK_CELLS.map((id) => ({ set: 'cityMark', id }) as TileIconCell),
  ...SETTLE_MARK_CELLS.map((id) => ({ set: 'settle', id }) as TileIconCell),
  // Batch WC3's rank marks, on the end for this list's one rule.
  ...RANK_MARK_CELLS.map((id) => ({ set: 'rank', id }) as TileIconCell),
  // The yield figures of two and three digits (2026-11-27). See `NUMBER_CHIP_CELLS`.
  ...NUMBER_CHIP_CELLS.map((id) => ({ set: 'numberChip', id }) as TileIconCell),
  ...WIDE_CHIP_CELLS.map((id) => ({ set: 'wideChip', id }) as TileIconCell),
  ...BARE_DIGIT_CELLS.map((id) => ({ set: 'bareDigit', id }) as TileIconCell),
];

/**
 * Both atlases draw from local paths. Numerals and inscriptions use canvas text.
 *
 * The **charges** were born as path data and never had a file, for the reason
 * the resources moved: the interface prints the same twelve marks as DOM masks
 * beside each seat, and a file can only be one colour.
 */

/** The colour each yield voice is printed in. The interface's own six. */
export const YIELD_COLORS: Record<YieldKey, number> = {
  food: LENS.foodColor,
  production: LENS.productionColor,
  gold: LENS.goldColor,
  science: LENS.scienceColor,
  culture: LENS.cultureColor,
  faith: LENS.faithColor,
};

/** The live layout of the tile atlas. */
export function tileAtlasSize(): AtlasLayout {
  return badgeAtlasLayout(TILE_ICON_CELLS.length, ICONS.atlasColumns, ICONS.atlasCell);
}

/** The index of one cell in the tile atlas, or −1 when it is not in it. */
export function tileIconIndex(cell: TileIconCell): number {
  return TILE_ICON_CELLS.findIndex(
    (entry) => entry.set === cell.set && entry.id === cell.id,
  );
}

/**
 * The texture coordinates of one tile-atlas cell.
 *
 * The v flip is `badgeCellRect`'s, and it is here for the same reason and with
 * the same failure mode: get it backwards and the board silently prints the
 * wrong row of icons rather than failing.
 */
export function tileIconRect(cell: TileIconCell): AtlasRect {
  const layout = tileAtlasSize();
  const index = tileIconIndex(cell);
  if (index < 0) throw new Error(`icons: ${cell.set} ${String(cell.id)} has no atlas cell`);
  const col = index % layout.columns;
  const row = Math.floor(index / layout.columns);
  return {
    u0: col / layout.columns,
    u1: (col + 1) / layout.columns,
    v0: 1 - (row + 1) / layout.rows,
    v1: 1 - row / layout.rows,
  };
}

/**
 * Paints the mark itself, centred in a cell: the row's artwork recoloured to
 * `ink`, or — with nothing drawn for it yet — the row's own glyph as a
 * provisional stand-in.
 *
 * Split out of `drawDiscCell` so a shape with a paper *and* a rim
 * (`drawResourceCell`) can put the mark on top of both without repeating the
 * recolour-and-stamp arithmetic. Nothing here knows or cares what the paper
 * under it looked like.
 */
function paintCellMark(
  context: CanvasRenderingContext2D,
  icon: CanvasImageSource | null,
  center: { x: number; y: number },
  cell: number,
  ink: number,
  iconScale: number,
  fallbackGlyph?: string,
): void {
  // No drawn artwork: print the row's own glyph on the disc instead of leaving
  // it blank. This is what makes a resource added to `data/resources.json` and
  // nowhere else legible on the board — the roundel still *names* the find,
  // provisionally and obviously, until somebody draws it an icon.
  if (!icon && fallbackGlyph) {
    context.save();
    context.fillStyle = cssHex(ink);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `${Math.round(cell * iconScale)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    context.fillText(fallbackGlyph, center.x, center.y);
    context.restore();
    return;
  }
  if (!icon) return;
  const size = Math.max(1, Math.round(iconScale * cell));
  const scratch = document.createElement('canvas');
  scratch.width = size;
  scratch.height = size;
  const pen = scratch.getContext('2d');
  if (!pen) return;
  pen.drawImage(icon, 0, 0, size, size);
  pen.globalCompositeOperation = 'source-in';
  pen.fillStyle = cssHex(ink);
  pen.fillRect(0, 0, size, size);
  context.drawImage(scratch, Math.round(center.x - size / 2), Math.round(center.y - size / 2));
}

/**
 * Paints one icon onto a disc: the disc in `paper`, then the mark recoloured to
 * `ink` on top of it.
 *
 * The generalisation of `drawBadgeCell` — the roundel is the same object in both
 * atlases — with the two colours as arguments, because the tile atlas needs
 * three different discs (parchment for a resource, and the six yield voices)
 * out of one routine. `drawResourceCell` is the sibling that swaps the plain
 * disc for a kind-shaped paper and a coloured rim; this one keeps the shape
 * every other cell of the atlas still wants.
 */
function drawDiscCell(
  context: CanvasRenderingContext2D,
  icon: CanvasImageSource | null,
  index: number,
  layout: AtlasLayout,
  paper: number,
  ink: number,
  iconScale: number,
  radiusFraction = paperRadiusFraction(),
  fallbackGlyph?: string,
): { x: number; y: number } {
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  const center = { x: origin.x + cell / 2, y: origin.y + cell / 2 };

  context.save();
  context.fillStyle = cssHex(paper);
  context.beginPath();
  context.arc(center.x, center.y, radiusFraction * cell, 0, Math.PI * 2);
  context.fill();
  context.restore();

  paintCellMark(context, icon, center, cell, ink, iconScale, fallbackGlyph);
  // Handed back for the caller that draws its *own* mark on the disc — the yield
  // voices, whose art is path data. `paintMarkerPaper` makes the same promise
  // one shape over, and for the same reason: the centre is arithmetic nobody
  // should be repeating beside the routine that already did it.
  return center;
}

/**
 * How far a kind's shape reaches past the radius its path is traced at, as a
 * multiple of that radius: `1` for a shape that stays on the circle it is
 * built from, and more for one that bulges past it.
 *
 * The one number `markerPaperRadius` needs to keep every kind's outer edge
 * at the *same* boundary a plain circle would reach — `paperRadiusFraction()`,
 * the boundary the badge parchment and every other tile-atlas disc already
 * respects. Cells are packed edge to edge with no gutter (see
 * `yieldDiscLayout`), so a shape that ignored this would bleed into its
 * neighbour the day somebody dialled up `scallopDepth`.
 */
export function markerPaperExtent(style: MarkerPaperStyle): number {
  if (style.shape === 'scallop') return 1 + Math.max(0, style.scallopDepth ?? 0);
  return 1;
}

/**
 * The base radius `traceMarkerPaper` should be called with, so that whatever
 * it draws — circle, scallop or shield — tops out at `outerFraction * cell`,
 * the same outer edge a plain roundel has always drawn to, with the rim's own
 * stroke (half of it falls outside the fill) accounted for too.
 */
export function markerPaperRadius(
  style: MarkerPaperStyle,
  outerFraction: number,
  cell: number,
): number {
  const outer = outerFraction * cell;
  const rimHalf = (style.rimWidth * cell) / 2;
  return Math.max(1, (outer - rimHalf) / markerPaperExtent(style));
}

/**
 * Traces one kind's paper silhouette into `context`'s current path, centred at
 * `(cx, cy)` and built from `radius` — the number `markerPaperRadius` hands
 * back, not the cell's own half-width.
 *
 * Three shapes, and every one of them is a closed path a `fill` and a `stroke`
 * both read the same way, which is what lets one call site paint the paper and
 * the rim off a single trace:
 *
 *   `circle`   bonus, unchanged from the roundel every mark used to be.
 *   `scallop`  luxury's fluted coin: the radius itself is modulated by a sine
 *              of `scallops` full bumps per turn, walked in enough steps that
 *              the curve reads as fluted rather than faceted at cell size.
 *   `shield`   strategic's squared, pointed-base tag — flat shoulders, rounded
 *              top corners, tapering to a point at the foot. The Civ
 *              convention for "this is what a unit needs", read as a
 *              silhouette rather than as a colour.
 *   `hex`      the discovery sites' tablet: a pointed-top hexagon, six straight
 *              edges on the circle `radius` names, so its outer reach is the
 *              radius exactly and `markerPaperExtent` stays 1. The board's own
 *              cell shape, which is the argument for it — a site is a *place*,
 *              not a thing you carry — and the roomiest non-circle of the four
 *              for the mark that has to sit inside it.
 */
export function traceMarkerPaper(
  context: CanvasRenderingContext2D,
  style: MarkerPaperStyle,
  cx: number,
  cy: number,
  radius: number,
): void {
  context.beginPath();
  if (style.shape === 'scallop') {
    const bumps = Math.max(1, Math.round(style.scallops ?? 12));
    const depth = Math.max(0, style.scallopDepth ?? 0);
    const steps = Math.max(64, bumps * 12);
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const r = radius * (1 + depth * Math.sin(t * bumps));
      const x = cx + r * Math.cos(t);
      const y = cy + r * Math.sin(t);
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    return;
  }
  if (style.shape === 'shield') {
    // A unit square's worth of shield, scaled by `radius`: shoulders at
    // `±0.92`, the widest the top gets; a flat top between rounded corners of
    // `0.22`; sides falling to a waist at `+0.05` before curving to a point at
    // `+1.0`, the tip that sets the shape's own outer reach (see
    // `markerPaperExtent`).
    // The visual test's shield (2026-11-13, `visualTest.pins.shield`): taller
    // than it is wide, with shoulders that run down past the middle and a real
    // point, so it reads as a shield and not as a box. The first shape was
    // nearly square with a very small point. Its reach is still `radius`.
    const tall = VIEW3D.visualTest.northStar && VIEW3D.visualTest.pins.shield;
    const w = radius * (tall ? 0.86 : 0.92);
    const topY = cy - radius * (tall ? 0.9 : 0.86);
    const waistY = cy + radius * (tall ? 0.18 : 0.05);
    const tipY = cy + radius;
    const corner = radius * (tall ? 0.16 : 0.22);
    context.moveTo(cx - w + corner, topY);
    context.lineTo(cx + w - corner, topY);
    context.quadraticCurveTo(cx + w, topY, cx + w, topY + corner);
    context.lineTo(cx + w, waistY);
    if (tall) {
      context.quadraticCurveTo(cx + w, waistY + radius * 0.42, cx, tipY);
      context.quadraticCurveTo(cx - w, waistY + radius * 0.42, cx - w, waistY);
    } else {
      context.quadraticCurveTo(cx + w, waistY + radius * 0.3, cx + w * 0.55, waistY + radius * 0.42);
      context.quadraticCurveTo(cx + w * 0.15, tipY - radius * 0.1, cx, tipY);
      context.quadraticCurveTo(cx - w * 0.15, tipY - radius * 0.1, cx - w * 0.55, waistY + radius * 0.42);
      context.quadraticCurveTo(cx - w, waistY + radius * 0.3, cx - w, waistY);
    }
    context.lineTo(cx - w, topY + corner);
    context.quadraticCurveTo(cx - w, topY, cx - w + corner, topY);
    context.closePath();
    return;
  }
  if (style.shape === 'hex') {
    // Pointed top: the first vertex is straight up, and the rest follow every
    // sixty degrees. Canvas y grows downward, so "up" is −90°.
    for (let i = 0; i < 6; i++) {
      const angle = (-90 + i * 60) * (Math.PI / 180);
      const x = cx + radius * Math.cos(angle);
      const y = cy + radius * Math.sin(angle);
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    return;
  }
  context.arc(cx, cy, radius, 0, Math.PI * 2);
  context.closePath();
}

/**
 * Traces one drawn mark into the cell, scaled from its authoring grid.
 *
 * The whole of the resource half of this atlas: no image, no scratch canvas, no
 * `source-in` recolour — the paths arrive as data and are stroked in
 * `icons.inkColor` directly. `context.scale` is what carries the stroke weights
 * with them, which is why `MARK_STROKE` is quoted in grid units and never in
 * pixels; a mark authored at weight 5 in a 64 box is weight 5 at *whatever* the
 * atlas cell turns out to be, which is the property that let `icons.atlasCell`
 * be a tuning number in the first place.
 *
 * `Path2D` rather than a hand-rolled path walker because the marks are SVG path
 * data and the browser already has the one parser everybody agrees on; the DOM
 * side (`src/ui/resourceMark.ts`, `src/ui/yieldMark.ts`) feeds the same strings
 * to the same parser through a `<path>`, so the two printers cannot disagree
 * about a curve.
 *
 * `box` and `stroke` default to this project's own grid and are arguments only
 * because the yield voices are a *vendored* set on upstream's 24-unit grid (see
 * `src/art/yieldMarks.ts`): rescaling their path data to 64 would have made them
 * numbers nobody could check against the source any more, so the tracer takes
 * the grid instead. Everything the docblock above says about weights carrying
 * through `context.scale` holds per grid.
 */
function paintMarkPaths(
  context: CanvasRenderingContext2D,
  mark: { paths: readonly MarkPath[] },
  center: { x: number; y: number },
  size: number,
  ink: number,
  box = MARK_BOX,
  stroke = MARK_STROKE,
): void {
  const scale = size / box;
  context.save();
  context.translate(center.x - size / 2, center.y - size / 2);
  context.scale(scale, scale);
  context.fillStyle = cssHex(ink);
  context.strokeStyle = cssHex(ink);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const path of mark.paths) {
    const traced = new Path2D(path.d);
    if (path.fill) context.fill(traced, path.fillRule ?? 'nonzero');
    const width = path.width ?? stroke;
    // Weight zero is "filled only" — a pip or an eye, which has no outline at
    // all rather than a hairline one, exactly as the authored files drew them.
    if (width > 0) {
      context.lineWidth = width;
      context.stroke(traced);
    }
  }
  context.restore();
}

/**
 * Paints one resource's roundel: paper and rim shaped by its `ResourceKind`
 * (`ICONS.resourceKinds`), then the drawn mark on top of both.
 *
 * The kind differentiation is a *fill and a stroke of one traced path*, both
 * baked into the atlas at load — see the trap in `CLAUDE.md` this follows:
 * nothing about a printed atlas cell can be tinted or re-shaped per instance
 * once it is drawn, so bonus, strategic and luxury have to look different in
 * the canvas or they cannot look different on the board at all.
 *
 * A resource with no drawn mark falls through to `fallbackGlyph` — the row's
 * `emoji`, printed on the roundel exactly as it always was. Nothing in
 * `data/resources.json` takes that path today; it is there so that a row
 * installed at runtime still *names* its find, provisionally and obviously,
 * until somebody draws it a mark.
 */
function drawResourceCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
  id: ResourceId,
  fallbackGlyph?: string,
): void {
  const center = paintMarkerPaper(
    context,
    index,
    layout,
    ICONS.resourceKinds[resourceDef(id).kind],
  );

  const mark = resourceMark(id);
  if (mark === null) {
    paintCellMark(
      context,
      null,
      center,
      layout.cell,
      ICONS.inkColor,
      ICONS.iconScale,
      fallbackGlyph,
    );
    return;
  }
  // The shield tapers near its point. Lift the drawing slightly to keep
  // the lower corners of the silhouette inside the frame.
  const pinMarks = VIEW3D.visualTest.northStar ? VIEW3D.visualTest.pins : null;
  const onShield = !!pinMarks?.shield && ICONS.resourceKinds[resourceDef(id).kind].shape === 'shield';
  const markScale = pinMarks ? pinMarks.markScale * (onShield ? pinMarks.shieldMarkScale : 1) : 1;
  paintMarkPaths(
    context,
    mark,
    onShield ? { ...center, y: center.y - pinMarks!.shieldMarkLift * layout.cell } : center,
    Math.max(1, RESOURCE_MARK_SCALE * ICONS.iconScale * layout.cell * markScale),
    ICONS.inkColor,
    RESOURCE_MARK_BOX,
    RESOURCE_MARK_STROKE,
  );
}

/**
 * Fills and rims one cell's paper in the style given, and hands back the cell's
 * centre for whatever is printed on it.
 *
 * Lifted out of `drawResourceCell` when the discovery sites became the second
 * thing printed on shaped paper. The trace is one path read twice — a `fill` for
 * the paper and a `stroke` for the rim — which is the whole reason
 * `traceMarkerPaper` closes every silhouette it draws.
 */
function paintMarkerPaper(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
  style: MarkerPaperStyle,
): { x: number; y: number } {
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  const center = { x: origin.x + cell / 2, y: origin.y + cell / 2 };
  const radius = markerPaperRadius(style, paperRadiusFraction(), cell);

  context.save();
  traceMarkerPaper(context, style, center.x, center.y, radius);
  context.fillStyle = cssHex(ICONS.paperColor);
  context.fill();
  context.lineWidth = Math.max(1, style.rimWidth * cell);
  context.strokeStyle = cssHex(style.rimColor);
  context.stroke();
  context.restore();
  return center;
}

/**
 * Paints one discovery site's marker cell: the hex tablet, then the drawing of
 * what stands on the hex.
 *
 * `drawResourceCell`'s sibling, and shorter by exactly the fallback: a resource
 * id is a row of an open JSON table and may have no drawing, while
 * `DiscoveryKind` is a two-member union with an exhaustive art record (see
 * `src/art/siteMarks.ts`), so there is no glyph to fall back to and no case in
 * which one would be reached.
 *
 * The mark is printed a shade smaller than a resource's — `siteMarkScale` — for
 * a geometric reason rather than a stylistic one: a hexagon seats a centred
 * square at about nine tenths of the width a circle of the same reach does, and
 * a drawing that ran into its own rim would read as a printing fault.
 */
function drawSiteCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
  kind: DiscoveryKind,
): void {
  const center = paintMarkerPaper(context, index, layout, ICONS.sitePaper);
  paintMarkPaths(
    context,
    siteMark(kind),
    center,
    Math.max(1, ICONS.iconScale * SITE_MARK_SCALE * layout.cell),
    ICONS.inkColor,
  );
}

/**
 * How much of a resource mark's size a site mark is printed at.
 *
 * Code rather than `view3d.json`, because it is not a taste number: it is the
 * ratio between a hexagon's inscribed square and a circle's, and a designer who
 * dialled it would be disagreeing with geometry. `paperRadiusFraction` is
 * already the tunable that moves both.
 */
const SITE_MARK_SCALE = 0.9;

/**
 * Where a yield glyph's disc sits inside its atlas cell, and where its shadow
 * falls: both as fractions of the cell, both from `data/view3d.json`.
 *
 * Pure arithmetic and exported so it can be checked without a canvas, because
 * the invariant that matters is a *packing* one: `radius + offset` must stay
 * inside the half-cell, or a glyph's shadow bleeds into the neighbouring cell of
 * the atlas and prints on somebody else's mark. The cells are packed edge to
 * edge with no gutter (see `badgeAtlasLayout`), so nothing else catches it.
 *
 * The offset is down and to the *left* — against the direction a stack is laid
 * out in — so each disc's shadow falls on the disc it overlaps rather than into
 * empty tile. That is what makes four coins of one colour countable: without it
 * a stack of identical discs merges into one blob.
 */
export function yieldDiscLayout(): {
  radius: number;
  offsetX: number;
  offsetY: number;
} {
  return {
    radius: LENS.yieldDiscRadius,
    offsetX: -LENS.yieldShadowOffset,
    offsetY: LENS.yieldShadowOffset,
  };
}

/** A yield voice's shadow ink: its own colour, shaded toward the board's ink. */
export function yieldShadowColor(key: YieldKey): number {
  return mixColor(YIELD_COLORS[key], ICONS.inkColor, LENS.yieldShadowShade);
}

/**
 * Paints one yield glyph: its drop shadow, then the voice disc, then the mark.
 *
 * Three fills in one cell rather than a second instanced shape on the board, and
 * that is the whole reason the shadow is baked: the tile atlas is one opaque,
 * alpha-tested material drawn with the depth test off, so layering inside it is
 * decided purely by *draw order* — and instances of one `InstancedMesh` draw in
 * the order they were collected. A shadow that travelled as its own translucent
 * decal would land in the transparent pass, which three.js draws after every
 * opaque object, and every shadow on the board would print on top of the glyphs
 * it belongs under. Baked, it costs no instance, no draw call and no ordering
 * argument: a glyph and its shadow are one stamp.
 */
function drawYieldCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
  key: YieldKey,
): void {
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  const disc = yieldDiscLayout();

  context.save();
  context.fillStyle = cssHex(yieldShadowColor(key));
  context.beginPath();
  context.arc(
    origin.x + cell / 2 + disc.offsetX * cell,
    origin.y + cell / 2 + disc.offsetY * cell,
    disc.radius * cell,
    0,
    Math.PI * 2,
  );
  context.fill();
  context.restore();

  // The voice's disc, then the mark traced onto it. `drawDiscCell` paints the
  // paper and nothing else here — the mark is path data now (see
  // `src/art/yieldMarks.ts`), so it goes through the same tracer the resources
  // and the sites use rather than through the image-and-recolour path, and the
  // `icon` argument that used to carry a rasterised SVG is gone with it.
  const center = drawDiscCell(
    context,
    null,
    index,
    layout,
    YIELD_COLORS[key],
    ICONS.yieldInkColor,
    ICONS.iconScale,
    disc.radius,
  );
  paintMarkPaths(
    context,
    yieldMark(key),
    center,
    Math.max(1, ICONS.iconScale * YIELD_MARK_SCALE * layout.cell),
    ICONS.yieldInkColor,
    YIELD_MARK_BOX,
    YIELD_MARK_STROKE,
  );
}

/**
 * Paints one marginale straight onto the atlas, with nothing behind it.
 *
 * `drawResourceCell` without the paper — the tracing half only. The marginalia
 * are the one set that wants this: an ink drawing on the chart, not a token laid
 * on the board. Factored out rather than passed a transparent paper colour,
 * because "fill a circle in nothing" is a fill that still costs a path and still
 * reads, at a glance through the code, as though there were a disc there.
 *
 * It used to stamp a loaded image through a recolouring scratch canvas, which is
 * what the serpent's SVG file needed; since the port to path data
 * (`src/art/marginaliaMarks.ts`) it goes through `paintMarkPaths` like every
 * other drawing in this atlas, and the ink is a data decision rather than a
 * composite operation.
 */
function drawMarginaliaCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
): void {
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  paintMarkPaths(
    context,
    marginaliaMark('serpent'),
    { x: origin.x + cell / 2, y: origin.y + cell / 2 },
    Math.max(1, ICONS.marginaliaScale * cell),
    ICONS.marginaliaColor,
  );
}

/**
 * The inscription's fit step: how much to shrink `inscriptionScale` — a
 * *maximum*, never a promise — so the widest set line clears the cell.
 *
 * Pure and given only measured widths so it is testable with no canvas at
 * all, the way `stepCost` is testable with no board. `widths` are the tracked
 * widths of the set lines at the maximum size; `usable` is the cell's width
 * minus its padding on both sides. The ratio is `1` — no shrink — when the
 * widest line already clears, because growing type to *fill* the cell is a
 * different feature nobody asked for; otherwise it is exactly the ratio that
 * brings the widest line to `usable`, and the shorter lines come along under
 * it with room to spare. A non-positive `usable` (a pathological tunable) or
 * a non-positive widest width returns `1` rather than a division by zero or a
 * negative scale — the fit step declines to make the text disappear.
 */
export function fitInscription(widths: readonly number[], usable: number): number {
  const widest = Math.max(0, ...widths);
  if (widest <= 0 || usable <= 0 || widest <= usable) return 1;
  return usable / widest;
}

/**
 * Paints the inscription: *hic svnt dracones*, in the marginalia's own faded ink.
 *
 * The one cell in either atlas that is neither a drawing nor a number, and it is
 * set rather than drawn for the reason the numerals are: letterforms are what a
 * face is *for*, and thirteen hand-traced letters would be thirteen paths nobody
 * could tell from Newsreader at a hundred pixels.
 *
 * Four things make it read as an inscription rather than as a label, and the
 * first three are Entry VII's inscription voice rendered in a canvas:
 *
 *   small caps      approximated by setting the text upper-case at a size a
 *                   little under the cap height — a canvas has no `font-variant`
 *                   and the platform faces here have no true small-cap cut. It
 *                   is the letterspacing that carries the effect anyway.
 *   letterspacing   `icons.inscriptionTracking` of an em between letters, laid
 *                   out by hand because `letterSpacing` on a 2D context is very
 *                   recent and silently ignored where it is missing — which
 *                   would print the words correctly and unremarkably, the exact
 *                   failure nobody notices.
 *   reduced ink     `icons.inscriptionColor`. A chart's marginal note is
 *                   written lighter than its coastlines; at full strength the
 *                   words fight the serpent two hexes away. A **colour** and not
 *                   an opacity, and the difference is not pedantry: this atlas
 *                   is alpha-tested, so a `globalAlpha` under the cutoff does
 *                   not fade a glyph, it erodes its antialiased edge and leaves
 *                   the words looking broken. That is what the first cut of this
 *                   cell did.
 *   fit to cell     "HIC SVNT" and "DRACONES", set at `inscriptionScale`, both
 *                   overran a 128px cell — 162px and 183px, losing letters off
 *                   both ends of a centred plate. `fitInscription` measures the
 *                   tracked width of every line at the maximum size and, if the
 *                   widest exceeds the cell minus `icons.inscriptionPad` on
 *                   each side, shrinks the type size by that ratio before a
 *                   single pixel is set. A fit step and not a smaller constant,
 *                   so a future inscription — a longer motto, a translated one —
 *                   is sized to the cell it actually lands in rather than to
 *                   this one's word lengths.
 *
 * Two lines, because the cell is square. See `DRACONES_LINES`.
 */
function drawInscriptionCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
): void {
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  const lines = DRACONES_LINES;
  const maxSize = Math.round(cell * ICONS.inscriptionScale);
  const usable = cell - 2 * cell * ICONS.inscriptionPad;

  context.save();
  context.textAlign = 'left';
  context.textBaseline = 'middle';

  // Laid out letter by letter so the tracking is real everywhere — see the
  // docblock above. Measured twice on purpose: once at the maximum size to
  // find the fit ratio, then again at the fitted size, because a line's
  // tracked width does not scale exactly linearly with its type size (kerning
  // and hinting round per letter) and re-measuring is cheaper than a plate
  // that is off by a pixel.
  const trackedWidth = (text: string, tracking: number): number => {
    let width = -tracking;
    for (const letter of text) width += context.measureText(letter).width + tracking;
    return width;
  };

  context.font = `${maxSize}px "Newsreader", "Fraunces", Georgia, serif`;
  const maxTracking = maxSize * ICONS.inscriptionTracking;
  const maxWidths = lines.map((line) => trackedWidth(line.toUpperCase(), maxTracking));
  const ratio = fitInscription(maxWidths, usable);
  const size = Math.max(1, Math.round(maxSize * ratio));
  const tracking = size * ICONS.inscriptionTracking;
  context.font = `${size}px "Newsreader", "Fraunces", Georgia, serif`;

  // Leading is measured off the type size rather than the cell, so the plate
  // stays a plate if somebody dials the size: two lines set half a size apart
  // would touch and two set two sizes apart would be two labels.
  const leading = size * ICONS.inscriptionLeading;
  const top = origin.y + cell / 2 - ((lines.length - 1) * leading) / 2;

  context.fillStyle = cssHex(ICONS.inscriptionColor);
  lines.forEach((line, row) => {
    const text = line.toUpperCase();
    // The width is measured first so the whole tracked line can be centred on
    // the cell — a line centred on its *untracked* width drifts right by half
    // its tracking.
    const width = trackedWidth(text, tracking);
    let x = origin.x + cell / 2 - width / 2;
    for (const letter of text) {
      context.fillText(letter, x, top + row * leading);
      x += context.measureText(letter).width + tracking;
    }
  });
  context.restore();
}

/**
 * Paints one heraldic charge: a parchment roundel with the seat's figure inked
 * on it.
 *
 * `drawResourceCell` with no kind and no fallback — the charges are a closed
 * union with an exhaustive art record (`src/art/heraldryMarks.ts`), so there is
 * no emoji to fall through to, and no rim, because the rim a charge sits in is
 * the *player's colour* and it is geometry on the board rather than ink in this
 * cell (see `UnitLayer.addChargeMark` and `CityLayer.addFlag`).
 *
 * The paper is the whole reason this is not `drawMarginaliaCell`: a charge is
 * stamped on a coloured ground and has to bring its own field. See
 * `CHARGE_CELLS`.
 */
function drawChargeCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
  id: HeraldryId,
): void {
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  const center = { x: origin.x + cell / 2, y: origin.y + cell / 2 };

  context.save();
  context.fillStyle = cssHex(ICONS.paperColor);
  context.beginPath();
  context.arc(center.x, center.y, paperRadiusFraction() * cell, 0, Math.PI * 2);
  context.fill();
  context.restore();

  paintMarkPaths(
    context,
    heraldryMark(id),
    center,
    Math.max(1, ICONS.chargeScale * cell),
    ICONS.inkColor,
  );
}

/**
 * Paints one belief axis's sign: a parchment disc with the thread's mark on it.
 *
 * `drawChargeCell` exactly, one set over and on the same grid at the same
 * weight, which is what makes a religion's device and a seat's charge read as
 * one hand when they are printed on the same banner an inch apart.
 */
function drawAxisCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
  axis: BeliefAxis,
): void {
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  const center = { x: origin.x + cell / 2, y: origin.y + cell / 2 };

  context.save();
  context.fillStyle = cssHex(ICONS.paperColor);
  context.beginPath();
  context.arc(center.x, center.y, paperRadiusFraction() * cell, 0, Math.PI * 2);
  context.fill();
  context.restore();

  paintMarkPaths(
    context,
    pantheonMark(axis),
    center,
    Math.max(1, ICONS.chargeScale * cell),
    ICONS.inkColor,
  );
}

/**
 * Paints one town mark: a parchment disc with the mark on it.
 *
 * `drawChargeCell` and `drawAxisCell` a third time, on the same grid at the same
 * weight, because the three are printed on the same banner an inch apart and a
 * yoke drawn in a different hand from the crescent beside it would read as a
 * sticker rather than as a second sentence.
 */
function drawCityMarkCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
  id: CityMarkId,
): void {
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  const center = { x: origin.x + cell / 2, y: origin.y + cell / 2 };

  context.save();
  context.fillStyle = cssHex(ICONS.paperColor);
  context.beginPath();
  context.arc(center.x, center.y, paperRadiusFraction() * cell, 0, Math.PI * 2);
  context.fill();
  context.restore();

  paintMarkPaths(
    context,
    cityMark(id),
    center,
    Math.max(1, ICONS.chargeScale * cell),
    ICONS.inkColor,
  );
}

/**
 * Paints one settle mark: a parchment disc with the mark on it.
 *
 * `drawCityMarkCell` a second time, on the same grid at the same weight. The
 * mark says something about a hex rather than naming a thing on it, and it is an
 * answer the board hands the player about the piece in hand, so it is printed in
 * full ink rather than the faded one.
 */
function drawSettleCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
  id: SettleMarkId,
): void {
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  const center = { x: origin.x + cell / 2, y: origin.y + cell / 2 };

  context.save();
  context.fillStyle = cssHex(ICONS.paperColor);
  context.beginPath();
  context.arc(center.x, center.y, paperRadiusFraction() * cell, 0, Math.PI * 2);
  context.fill();
  context.restore();

  paintMarkPaths(
    context,
    settleMark(id),
    center,
    Math.max(1, ICONS.settleScale * cell),
    ICONS.inkColor,
  );
}

/**
 * Paints one rank mark: a parchment disc with the chevrons on it (batch WC3).
 *
 * `drawCityMarkCell` again, at the charges' size and in the same ink, because a
 * rank boss is the same kind of thing as a charge on a canton: a small drawn
 * mark on its own field of paper, standing in front of something in a seat's
 * colour. The mark carries its own heavier stroke weights (`rankMarks.ts`), so
 * the set's weight passed here is only the fallback.
 */
function drawRankCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
  id: RankId,
): void {
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  const center = { x: origin.x + cell / 2, y: origin.y + cell / 2 };

  context.save();
  context.fillStyle = cssHex(ICONS.paperColor);
  context.beginPath();
  context.arc(center.x, center.y, paperRadiusFraction() * cell, 0, Math.PI * 2);
  context.fill();
  context.restore();

  paintMarkPaths(
    context,
    rankMark(id),
    center,
    Math.max(1, ICONS.chargeScale * cell),
    ICONS.inkColor,
  );
}

/**
 * Paints one numeral: a parchment disc with a digit on it.
 *
 * Text rather than artwork, and drawn in the platform's own mono-ish stack. See
 * `RESOURCE_ICON_FILES` for why that is the one concession.
 */
function drawNumeralCell(
  context: CanvasRenderingContext2D,
  digit: number,
  index: number,
  layout: AtlasLayout,
): void {
  drawDiscCell(context, null, index, layout, ICONS.paperColor, ICONS.inkColor, 1);
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  context.save();
  context.fillStyle = cssHex(ICONS.inkColor);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `700 ${Math.round(cell * ICONS.numeralScale)}px "IBM Plex Mono", ui-monospace, monospace`;
  context.fillText(String(digit), origin.x + cell / 2, origin.y + cell * 0.54);
  context.restore();
}

/**
 * Paints one cell of a yield figure that is wider than one digit: a number
 * chip, a wide chip, or a bare digit (see `NUMBER_CHIP_CELLS`).
 *
 * `slots` has one entry for each digit place of the chip, left to right. A
 * number is printed there and `null` leaves the place empty, for the bare
 * digits that the lens prints over it. `paper` is false for a bare digit.
 *
 * The chip is drawn at its own width, `numberChipSpan(slots.length)` cells
 * across, and squeezed across to fit the square cell. The lens stretches the
 * quad by the same span, so the paper and the digits come back to the shape
 * of the one-digit numeral (`drawNumeralCell`): the same paper radius, the same
 * face and size, the same baseline. Each digit is set at its own place,
 * `lens.numeralChipStep` apart, and not as one run of text, so that a bare
 * digit printed later lands where a printed one would have been whatever face
 * the browser has.
 */
function drawNumberChipCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
  slots: readonly (number | null)[],
  paper: boolean,
): void {
  const origin = badgeCellOrigin(index, layout);
  const cell = layout.cell;
  const span = numberChipSpan(slots.length);
  const width = cell * span;
  const radius = paperRadiusFraction() * cell;
  context.save();
  // Nothing may reach a neighbouring cell: the atlas has no gutter.
  context.beginPath();
  context.rect(origin.x, origin.y, cell, cell);
  context.clip();
  context.translate(origin.x, origin.y);
  context.scale(1 / span, 1);
  if (paper) {
    // A stadium: the disc's two halves, their centres a half cell in from each end.
    context.fillStyle = cssHex(ICONS.paperColor);
    context.beginPath();
    context.arc(cell / 2, cell / 2, radius, Math.PI / 2, (Math.PI * 3) / 2);
    context.arc(width - cell / 2, cell / 2, radius, -Math.PI / 2, Math.PI / 2);
    context.closePath();
    context.fill();
  }
  context.fillStyle = cssHex(ICONS.inkColor);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `700 ${Math.round(cell * ICONS.numeralScale)}px "IBM Plex Mono", ui-monospace, monospace`;
  const step = cell * LENS.numeralChipStep;
  slots.forEach((digit, place) => {
    if (digit === null) return;
    context.fillText(String(digit), width / 2 + (place - (slots.length - 1) / 2) * step, cell * 0.54);
  });
  context.restore();
}

/**
 * The four numbers the turn counter is drawn from, so the flair cabinet can
 * move them without the atlas being rebuilt around it.
 *
 * `medallionDial()` is the shipped setting; every painter here takes a dial and
 * defaults to it, which is what lets the gallery's stall put a slider on a knob
 * and still be looking at the renderer's own drawing rather than a picture of
 * one.
 */
export interface MedallionDial {
  /** The ink edge's weight, as a fraction of the atlas cell. */
  rimWidth: number;
  /** Where the gilt line is walked, as a fraction of the paper's own radius. */
  giltRadius: number;
  /** The gilt line's weight, as a fraction of the atlas cell. */
  giltWidth: number;
  /** The numeral's size, as a fraction of the atlas cell. */
  numeralScale: number;
}

/** The dial as `data/view3d.json` has it. */
export function medallionDial(): MedallionDial {
  return {
    rimWidth: ICONS.medallionRimWidth,
    giltRadius: ICONS.medallionGiltRadius,
    giltWidth: ICONS.medallionGiltWidth,
    numeralScale: ICONS.medallionNumeralScale,
  };
}

/** Every radius the turn counter is built out of, in cell pixels. */
interface MedallionGeometry {
  /** The paper disc's outer edge — the same one every disc in this atlas draws to. */
  outer: number;
  /** The ink edge's weight, and the radius its centreline is walked on. */
  edgeWidth: number;
  edgeRadius: number;
  /** The gilt line's weight, and the radius its centreline is walked on. */
  giltWidth: number;
  giltRadius: number;
  /** The numeral's font size, and the clear radius it is set inside. */
  numeralSize: number;
  fieldRadius: number;
}

/**
 * The counter's arithmetic, with nothing drawn — so the fit can be *measured*.
 *
 * Two questions are asked of these numbers and neither can be asked of a canvas
 * in this project's tests: does a two-figure label clear the gilt line, and does
 * that line still cover a pixel at the size the atlas is minified to. Both live
 * in `test/render/badges3d.test.ts`, and both read this rather than a copy of
 * it — a helper that disagreed with the painter would answer for a mark nobody
 * is looking at.
 */
export function medallionGeometry(
  cell: number,
  dial: MedallionDial = medallionDial(),
): MedallionGeometry {
  // The same outer edge every other disc in this atlas draws to, so a counter
  // and a resource roundel are the same size object on the board.
  const outer = paperRadiusFraction() * cell;
  const edgeWidth = Math.max(1, dial.rimWidth * cell);
  const giltWidth = Math.max(1, dial.giltWidth * cell);
  const giltRadius = dial.giltRadius * outer;
  return {
    outer,
    edgeWidth,
    // Half a stroke falls outside the path it is drawn on, so the edge is
    // walked inside the paper's rather than on it — `markerPaperRadius`' own
    // accounting, one shape over.
    edgeRadius: outer - edgeWidth / 2,
    giltWidth,
    giltRadius,
    numeralSize: Math.round(cell * dial.numeralScale),
    fieldRadius: giltRadius - giltWidth / 2,
  };
}

/**
 * Paints one **turn counter**: a flat bone disc, one gilt hairline inside an ink
 * edge, and the turn number set in the middle.
 *
 * *A medal is a reward, not an order.* This cell used to be drawn as one —
 * a heavy rule with a course of beads inside it, the badge roundel's language
 * borrowed wholesale — and that was the wrong object. The mark does not
 * commemorate anything. It answers a question the player asked half a second
 * ago by dragging a route: *which turn does the piece stand here*. Four of them
 * lie along one march, and four medals in a row on a hillside read as four
 * awards being handed out. What lies on a board and carries a number is a
 * **gaming counter** — bone, flat, turned on a lathe, one line of gilt scored
 * round the face and the figure stamped in the middle — so that is what it is
 * now (`docs/flags.md` (jjj), the user's third candidate on the mock).
 *
 * The counter is three rings and a figure:
 *
 *   the paper   `bone`, out to `paperRadiusFraction()` — `icons.paperColor`
 *               names it, and the atlas's paper and the palette's are the same
 *               colour, so nothing here has to choose between them.
 *   the edge    the ink, walked inside the paper's own edge at
 *               `medallionRimWidth`. A hairline-and-a-half where the medal had
 *               a rule: the edge is what makes the disc an object, not what
 *               makes it decorated.
 *   the gilt    one line at `medallionGiltRadius` of the outer radius, in
 *               `medallionGiltColor`. It is drawn **wider than the ink it sits
 *               inside**, which looks like an error and is not: gilt on bone
 *               carries about a third of ink-on-bone's contrast, so at equal
 *               width it reads as half the weight. The width is the one that
 *               survives minification — see below.
 *   the figure  the numerals' own face and their own optical centre
 *               (`drawNumeralCell`), at a size of its own because this disc has
 *               a border eating into it. Two figures come out no wider in ink
 *               than they do in advance, which is what a mono face is for: the
 *               counters on one route stay the same object at the same weight
 *               whatever number they carry.
 *
 * **The gilt line and the mip chain.** The old docblock argued for beads partly
 * on this ground — that a hairline would not survive the sizes the atlas is
 * minified to — and it was arguing about the wrong failure. Nothing here is at
 * risk from the alpha test: the gilt sits a long way inside the paper's edge,
 * every pixel under it is opaque bone, and `medallionGeometry` is asserted to
 * keep it more than a coarse texel clear of the disc's soft edge, so no mip
 * average ever pulls transparency into it. What a thin line loses when the
 * texture halves is *colour*, not coverage — it goes from a line to a tint —
 * and that is measurable: the ring is `medallionGiltWidth × cell` wide, a
 * texel at mip level L is `2^L` cell pixels across, and the worst alignment
 * leaves the best-covered texel with half the ring's width. At the twenty-pixel
 * draw the mock is judged at, that is a third of the texel in gilt, which is a
 * warm ring and not a rumour. `test/render/badges3d.test.ts` holds the floor.
 */
export function paintMedallion(
  context: CanvasRenderingContext2D,
  origin: { x: number; y: number },
  cell: number,
  id: MedallionId,
  dial: MedallionDial = medallionDial(),
): void {
  const center = { x: origin.x + cell / 2, y: origin.y + cell / 2 };
  const rings = medallionGeometry(cell, dial);

  context.save();
  context.fillStyle = cssHex(ICONS.paperColor);
  context.beginPath();
  context.arc(center.x, center.y, rings.outer, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = cssHex(ICONS.inkColor);
  context.lineWidth = rings.edgeWidth;
  context.beginPath();
  context.arc(center.x, center.y, rings.edgeRadius, 0, Math.PI * 2);
  context.stroke();

  // The one gilt element, and one is the whole rule — a gilt mark is a single
  // flat bright note or it is not the mark (`ImprovementProp.gilt`'s docblock
  // says the same thing about a different object).
  context.strokeStyle = cssHex(ICONS.medallionGiltColor);
  context.lineWidth = rings.giltWidth;
  context.beginPath();
  context.arc(center.x, center.y, rings.giltRadius, 0, Math.PI * 2);
  context.stroke();
  context.restore();

  context.save();
  context.fillStyle = cssHex(ICONS.inkColor);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `700 ${rings.numeralSize}px "IBM Plex Mono", ui-monospace, monospace`;
  // The numerals' own optical centre, not the geometric one: see
  // `drawNumeralCell`, which sets its digits at the same fraction.
  context.fillText(medallionLabel(id), center.x, origin.y + cell * 0.54);
  context.restore();
}

/** One counter, in its own cell of the atlas. */
function drawMedallionCell(
  context: CanvasRenderingContext2D,
  index: number,
  layout: AtlasLayout,
  id: MedallionId,
): void {
  paintMedallion(context, badgeCellOrigin(index, layout), layout.cell, id);
}

/**
 * The flags that put a *flat* tile icon — a yield glyph, its numeral — above
 * everything printed on the hex it stands on.
 *
 * Exported for the reason `badgeDiscFlags` is: the material needs a canvas, and
 * these four are the whole of the behaviour.
 *
 *   `transparent`  the fix, and the one that reads as a formality until it is
 *                  wrong. `renderOrder` sorts *within* a pass, and three draws
 *                  every opaque object before any transparent one — so an
 *                  alpha-tested glyph left in the opaque pass beat the trees
 *                  (opaque, drawn earlier) and lost to every blended decal on
 *                  the board however high its `renderOrder` was. That is what an
 *                  oasis pool, a floodplain wash or a shore band printing *over*
 *                  a tile's yields was: not a lift, not an order, a pass.
 *   `alphaTest`    kept at the same cutoff, so every pixel that survives is
 *                  fully opaque and the coins of a stack still sort by the order
 *                  they were collected in rather than by blending.
 *   `depthTest`    off. A readout is not a thing in the diorama: the marks on a
 *                  tile beyond a mountain are still that tile's marks. This is
 *                  the property a badge keeps and a flat glyph gives up, and it
 *                  is the whole difference between the two materials.
 *   `depthWrite`   off, for the same reason — a decal that wrote depth would
 *                  occlude whatever the diorama drew next.
 */
export function tileIconFlags(): {
  transparent: boolean;
  alphaTest: number;
  depthTest: boolean;
  depthWrite: boolean;
} {
  return { transparent: true, alphaTest: ICONS.alphaTest, depthTest: false, depthWrite: false };
}

/**
 * The built tile atlas, and the material every flat icon on the board is drawn
 * with.
 *
 * Not depth-tested. A resource roundel and a yield glyph are *readouts* — the
 * same class of thing as the overlay decals, which the material library also
 * lifts above the board — so they must not be swallowed by the hill they are
 * printed on the far side of. Blended into the late pass (`tileIconFlags`) and
 * collected at `RENDER_ORDER.tileIcon`, which is what puts them over the terrain
 * *and* over every wash and band printed on it.
 */
export class TileIcons {
  private readonly texture: CanvasTexture;
  readonly material: MeshBasicMaterial;
  /**
   * The same atlas for the marks that *stand up* rather than lying down: the
   * resource markers, which are pinned above their tile and turned to the camera
   * (see `addResourceMarkers` in `lens3d.ts`).
   *
   * A second material and not a second texture — one canvas still, one
   * rasterisation, the same twelve cells — because the only thing that differs is
   * the depth behaviour, and that is a material flag. A standing marker is an
   * object in the diorama exactly as a unit badge is: it tests and writes depth,
   * so a resource behind a mountain is hidden by the mountain instead of floating
   * in front of it. Flat readouts keep the other treatment and the reasoning
   * above.
   *
   * It costs one draw call per distinct resource on screen, which is what the
   * flat roundels already cost — the split is between *materials*, and the marks
   * that use each one were never in the same bucket anyway.
   */
  readonly standingMaterial: MeshBasicMaterial;
  /**
   * The flat material again at reduced strength, one entry per opacity anybody
   * has asked for. See `flatMaterialAt`.
   */
  private readonly faded = new Map<number, MeshBasicMaterial>();

  private constructor(texture: CanvasTexture) {
    this.texture = texture;
    this.material = new MeshBasicMaterial({
      map: texture,
      ...tileIconFlags(),
      side: DoubleSide,
      // One pass: every glyph of a mesh lies flat on the hexes, so three's
      // second pass for a transparent double-sided material drew nothing and
      // cost a draw call and two program lookups (`MaterialLibrary.overlay`).
      forceSinglePass: true,
      toneMapped: false,
    });
    this.standingMaterial = new MeshBasicMaterial({
      map: texture,
      transparent: false,
      alphaTest: ICONS.alphaTest,
      alphaToCoverage: !!VIEW3D.visualTest.northStar && VIEW3D.visualTest.pins.smooth,
      // The camera is fixed in front of every marker, but a quad that vanished
      // because it ended up back-facing is a costly bug — `UnitBadges` makes the
      // same trade for the same reason.
      side: DoubleSide,
      toneMapped: false,
    });
  }

  /**
   * The flat material, printed **quieter**.
   *
   * An overlay says how loud a mark is with an opacity, and everything else in
   * this atlas is printed at full strength — so the collector's own `opacity`
   * option is no use here: a bucket that brings its own material bypasses the
   * material library entirely (see `InstanceCollector.flush`). This is the way
   * a caller asks for the same atlas at a lower voice, and the memo is what
   * keeps that honest: buckets are keyed by material *identity*, so two calls
   * at one opacity must hand back one object or the same marks would batch into
   * two draws.
   *
   * Full strength returns the shared material rather than a fourth copy of it.
   * Rounded to a thousandth before it is looked up, so a knob that arrives as
   * 0.4 and 0.4000000000000001 is one material and not two.
   */
  flatMaterialAt(opacity: number): MeshBasicMaterial {
    const wanted = Math.max(0, Math.min(1, opacity));
    if (wanted >= 1) return this.material;
    const key = Math.round(wanted * 1000) / 1000;
    const found = this.faded.get(key);
    if (found) return found;
    const made = new MeshBasicMaterial({
      map: this.texture,
      ...tileIconFlags(),
      opacity: key,
      side: DoubleSide,
      // One pass, as the full-strength material (see the constructor).
      forceSinglePass: true,
      toneMapped: false,
    });
    this.faded.set(key, made);
    return made;
  }

  dispose(): void {
    this.material.dispose();
    this.standingMaterial.dispose();
    for (const material of this.faded.values()) material.dispose();
    this.faded.clear();
    this.texture.dispose();
  }

  /**
   * Rasterises every resource mark, yield glyph and digit into one atlas.
   *
   * Like `UnitBadges.load`, a browser with no 2D
   * context at all resolves to null, in which case the resource lens and the
   * yield switch simply draw nothing.
   */
  static async load(): Promise<TileIcons | null> {
    const layout = tileAtlasSize();
    const canvas = document.createElement('canvas');
    canvas.width = layout.width;
    canvas.height = layout.height;
    const context = canvas.getContext('2d');
    if (!context) return null;

    // A canvas samples whatever face is *currently* installed the instant
    // `fillText` runs — there is no "wait for this font" primitive on the 2D
    // context, only on the document. Rasterising the numerals or the
    // inscription before Newsreader has swapped in silently ships the
    // Georgia fallback, which sets *wider* — so the inscription's measured
    // width, and therefore `fitInscription`'s ratio, would depend on how far
    // page load had gotten when this ran rather than on the data. The
    // explicit `load` call is what actually asks the browser to fetch the
    // face (a face nothing has rendered yet may not be loading at all, so
    // `fonts.ready` alone can resolve with nothing to wait for); `fonts.ready`
    // then covers every other face already in flight (IBM Plex Mono, for the
    // numerals). `document.fonts` does not exist in every environment this
    // module loads in — Vitest's `node` environment among them, and this
    // function is never called from a test for exactly that reason — so the
    // wait is opportunistic, not required, and any failure is swallowed: a
    // face that never loads leaves the fallback the fit step sizes around,
    // which is the pre-existing behaviour, not a regression.
    if (typeof document !== 'undefined' && document.fonts) {
      try {
        await document.fonts.load(`${Math.round(layout.cell * ICONS.inscriptionScale)}px "Newsreader"`);
        await document.fonts.ready;
      } catch {
        // Best effort — see above.
      }
    }

    // Nothing here is fetched any more. The resources, the sites, the charges
    // and — since the six voices were re-cut from Lucide and Tabler — the yields
    // are all traced from path data; the numerals and the inscription are set in
    // text; and the serpent followed the rest out of `public/` when the
    // marginalia became `src/art/marginaliaMarks.ts`. So this atlas cannot
    // rasterise a blank cell at all, which is the property `test/render/
    // yieldMarks.test.ts` was written to protect one set at a time.
    TILE_ICON_CELLS.forEach((cell, index) => {
      if (cell.set === 'numeral') {
        drawNumeralCell(context, cell.id, index, layout);
        return;
      }
      // The yield figures past one digit. See `NUMBER_CHIP_CELLS`.
      if (cell.set === 'numberChip') {
        drawNumberChipCell(context, index, layout, String(cell.id).split('').map(Number), true);
        return;
      }
      if (cell.set === 'wideChip') {
        drawNumberChipCell(context, index, layout, [cell.id, null, null], true);
        return;
      }
      if (cell.set === 'bareDigit') {
        drawNumberChipCell(context, index, layout, [cell.id], false);
        return;
      }
      // A turn medallion: the same parchment, an inked border of its own, and
      // the number a march's rest wears. See `MEDALLION_CELLS`.
      if (cell.set === 'medallion') {
        drawMedallionCell(context, index, layout, cell.id);
        return;
      }
      // A resource is ink on parchment shaped by its kind, like a unit badge
      // with a kind-coloured rim — see `drawResourceCell`. A yield is ink on
      // its own voice's colour, and carries the drop shadow that lets a stack
      // of them be counted — see `drawYieldCell`.
      if (cell.set === 'yield') {
        drawYieldCell(context, index, layout, cell.id);
        return;
      }
      // Bare ink, no disc: see `MARGINALIA_CELLS`. The two members are printed
      // by two painters because one is a drawing and the other is words.
      if (cell.set === 'marginalia') {
        if (cell.id === 'dracones') drawInscriptionCell(context, index, layout);
        else drawMarginaliaCell(context, index, layout);
        return;
      }
      if (cell.set === 'resource') {
        drawResourceCell(context, index, layout, cell.id, resourceDef(cell.id).emoji);
        return;
      }
      if (cell.set === 'site') {
        drawSiteCell(context, index, layout, cell.id);
        return;
      }
      // A seat's figure on its own field of parchment; see `CHARGE_CELLS`.
      if (cell.set === 'charge') {
        drawChargeCell(context, index, layout, cell.id);
        return;
      }
      // A pantheon thread's sign, on the same field for the same reason; see
      // `AXIS_CELLS`.
      if (cell.set === 'axis') {
        drawAxisCell(context, index, layout, cell.id);
        return;
      }
      // A town's own mark, on the charges' field for the charges' reason; see
      // `CITY_MARK_CELLS`.
      if (cell.set === 'cityMark') {
        drawCityMarkCell(context, index, layout, cell.id);
        return;
      }
      // The settler lens's own mark, on the charges' field for the town mark's
      // reason; see `SETTLE_MARK_CELLS`.
      if (cell.set === 'settle') {
        drawSettleCell(context, index, layout, cell.id);
        return;
      }
      // A unit's rank, on its own disc of parchment; see `RANK_MARK_CELLS`.
      if (cell.set === 'rank') {
        drawRankCell(context, index, layout, cell.id);
        return;
      }
      // Every `TileIconCell` variant is one of the branches above; this is the
      // exhaustiveness check, not a reachable draw path — a new set added to
      // the union without a painter here fails typecheck instead of drawing a
      // blank cell.
      const exhaustive: never = cell;
      throw new Error(`icons: unhandled atlas cell ${JSON.stringify(exhaustive)}`);
    });

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.generateMipmaps = true;
    texture.magFilter = LinearFilter;
    texture.anisotropy = 4;
    return new TileIcons(texture);
  }
}

/**
 * The flags that put a badge disc in the *late* pass without giving up any of
 * the properties that make it a thing in the diorama.
 *
 * Exported because it is the one part of the material a test can hold still —
 * the material itself needs a canvas — and because every one of these four is
 * load-bearing, in a way that is invisible the moment they drift apart:
 *
 *   `transparent`  puts the disc in the pass three sorts by `renderOrder`. That
 *                  is the only place a `renderOrder` means anything, and it is
 *                  what lets a badge be drawn *after* the hover and selection
 *                  rings (see `RENDER_ORDER`), which are depth-ignoring decals
 *                  and used to paint straight over the tags.
 *   `alphaTest`    kept, and kept at the same cutoff: the cutout is what makes
 *                  the roundel's edge crisp instead of a fringe, and it is why a
 *                  blended disc still sorts sanely against its neighbours —
 *                  every pixel that survives is fully opaque.
 *   `depthTest`    on, unchanged. A unit hidden behind a mountain must have its
 *                  badge hidden behind the same mountain, or the board grows a
 *                  field of markers floating over a ridge with nothing under
 *                  them. This is the property the `onTop` treatment would have
 *                  cost, and the reason badges do not take it.
 *   `depthWrite`   on, so two badges overlapping resolve by depth rather than by
 *                  the order their buckets happened to be collected in.
 */
export function badgeDiscFlags(): {
  transparent: boolean;
  alphaTest: number;
  depthTest: boolean;
  depthWrite: boolean;
} {
  return { transparent: true, alphaTest: BADGE.alphaTest, depthTest: true, depthWrite: true };
}

/**
 * The built atlas: the drawings, printed twice.
 *
 * One texture and one material for every badge a *nation* flies, whatever class
 * or seat, and a second pair for the wild — same twenty cells, same layout, same
 * quads, printed on the wild's red in bone (`wildBadgeStyle`). Two
 * textures rather than one because a printed bucket cannot be tinted: an atlas
 * material carries the ink in its own pixels, and `InstanceCollector` refuses a
 * per-instance colour on a textured bucket precisely so that nothing can grey
 * out a roundel by accident (see `Bucket.material` in `instances.ts`). So the
 * only place a second ink can come from is a second print.
 *
 * It costs one more 512 × 384 canvas and one more draw call on a board that has
 * barbarians on screen, and nothing at all on one that has not — the wild's
 * bucket exists only when a visible barbarian needs a badge.
 *
 * Unlit and alpha-tested rather than blended, for the same reason the unit
 * billboards are (see `sprites3d.ts`): a cutout writes depth and sorts with
 * everything else, where a genuinely translucent quad would bring a sorting
 * problem for every pair of units standing near each other. It is flagged
 * `transparent` all the same — not for blending, which the alpha test has
 * already decided, but to reach the pass where a draw order exists at all. See
 * `badgeDiscFlags`.
 */
export class UnitBadges {
  private readonly texture: CanvasTexture;
  private readonly wildTexture: CanvasTexture;
  readonly material: MeshBasicMaterial;
  readonly wildMaterial: MeshBasicMaterial;
  /**
   * The nation's print again, drawn faint: the badge of a unit that has nothing
   * left to do this turn (`badges.spentOpacity`). A second material over the
   * same texture, because a printed bucket takes no tint for each instance.
   * The cutout threshold is scaled by the same figure: three compares it with
   * the alpha after the opacity is applied, so an unscaled threshold would cut
   * the whole disc away.
   */
  readonly spentMaterial: MeshBasicMaterial;

  private constructor(texture: CanvasTexture, wildTexture: CanvasTexture) {
    this.texture = texture;
    this.wildTexture = wildTexture;
    this.material = UnitBadges.discMaterial(texture);
    this.wildMaterial = UnitBadges.discMaterial(wildTexture);
    this.spentMaterial = UnitBadges.discMaterial(texture);
    this.spentMaterial.opacity = BADGE.spentOpacity;
    this.spentMaterial.alphaTest *= BADGE.spentOpacity;
    // Alpha to coverage would turn the faint disc into a dither pattern.
    this.spentMaterial.alphaToCoverage = false;
    // The faint disc must not hide the rim behind it by depth alone.
    this.spentMaterial.depthWrite = false;
  }

  private static discMaterial(map: CanvasTexture): MeshBasicMaterial {
    return new MeshBasicMaterial({
      map,
      ...badgeDiscFlags(),
      // The cutout's edge is smoothed by the frame's multisampling (the user,
      // 2026-11-13: "i can see individual pixels"). An alpha test alone gives a
      // hard, stepped edge; alpha to coverage lets each sample decide.
      alphaToCoverage: !!VIEW3D.visualTest.northStar && VIEW3D.visualTest.pins.smooth,
      // The camera is fixed in front of every badge, but a quad that vanished
      // because it ended up back-facing is a costly bug for two pixels of save.
      side: DoubleSide,
      // One pass: every badge faces the camera, so three's second pass for a
      // transparent double-sided material drew nothing and cost a draw call and
      // two program lookups for each mesh on every frame (`MaterialLibrary.overlay`).
      forceSinglePass: true,
      toneMapped: false,
    });
  }

  /**
   * The material a piece of this seat's badges print with.
   *
   * The one question this class answers about *who*, and it takes the answer
   * rather than the seat: the caller has already asked `isBarbarian`, which is
   * the sim's register for the wild, and this file has no business re-deriving
   * it from a colour or a name.
   */
  materialFor(wild: boolean, spent = false): MeshBasicMaterial {
    if (wild) return this.wildMaterial;
    return spent ? this.spentMaterial : this.material;
  }

  dispose(): void {
    this.material.dispose();
    this.wildMaterial.dispose();
    this.spentMaterial.dispose();
    this.texture.dispose();
    this.wildTexture.dispose();
  }

  /** Print both styles once. All paths are available when the module loads. */
  static async load(): Promise<UnitBadges | null> {
    const layout = badgeAtlasSize();
    const print = (style: BadgeInkStyle): CanvasTexture | null => {
      const canvas = document.createElement('canvas');
      canvas.width = layout.width;
      canvas.height = layout.height;
      const context = canvas.getContext('2d');
      if (!context) return null;
      BADGE_CELLS.forEach((cls, index) => {
        drawUnitBadgeCell(context, cls, index, layout, style);
      });
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      // Mipmaps so a badge does not crawl when the board is zoomed out; linear
      // magnification so the ink stays soft rather than blocky when it is not.
      texture.generateMipmaps = true;
      texture.magFilter = LinearFilter;
      texture.anisotropy = 4;
      return texture;
    };

    const nation = print(nationBadgeStyle());
    const wild = nation === null ? null : print(wildBadgeStyle());
    if (nation === null || wild === null) return null;
    return new UnitBadges(nation, wild);
  }
}

/**
 * **The chart of towns** on the Caravans screen: a simple view of the map, drawn
 * as SVG from the simulation's own state (layout C of the second pass, chosen by
 * the user on 2026-11-26, `docs/flags.md`).
 *
 * What it draws, and from what:
 *
 *   · **Ground.** The outline of the explored ground and of the explored land,
 *     traced between the hex centres and rounded (`contourLoops`,
 *     `smoothLoop`), with tiny islands and lakes left out (`calmGround`). The
 *     land is parchment, the water one calm tone, and unexplored ground one
 *     plain tone with no hint of land in it (the user: "The map won't be fully
 *     revealed to the player for most of the game"). The coast is a thin line
 *     between explored land and explored water only, so the edge of what the
 *     seat has seen never reads as a coast.
 *   · **Roads.** One short line for each pair of neighbour hexes that both carry
 *     `Tile.road`, on explored hexes only. A town is a junction.
 *   · **Towns.** The seat's own towns and the foreign towns it knows, at their
 *     true places. A foreign town follows the board's fog rule
 *     (`visibleCityBanners`): seen now, it is drawn as it is; explored but not
 *     in sight, it is drawn as the seat last saw it (`citySightings`).
 *   · **Routes** and the chosen route come from the screen (`ChartScene`).
 *
 * **The wrap.** The map wraps east to west, so the chart cuts it at one
 * column (`chartSeam`). The cut goes through the widest band of columns the seat
 * has not explored; on a map explored all the way round, through the widest gap
 * between the seat's own towns. Either way no town of the seat's is split.
 *
 * **Zoom.** The world is one SVG group under one transform. Wheel and pinch
 * zoom, a drag pans, and the keys + and - and 0 zoom and fit
 * (`handleKey`). The marks and the names are HTML laid over the SVG at the
 * same transform, so they keep their size at every zoom. Only the chosen towns,
 * the towns leading the open list and the town under the pointer are named
 * (`placeLabels`; the user, 2026-11-26: "hide city names so that aren't
 * selected"). A choice moves the view to it (`frame`).
 *
 * **Cost.** The ground and roads are built once for each opening (`setWorld`),
 * and the ground's shape is kept while the ground it is drawn from is the same.
 * A change of the scene patches the routes layer and the classes of the marks
 * (`setScene`). A drag moves one layer and paints nothing (`applyView`); a
 * change of zoom draws the world, moves the marks and places the names again
 * (`layOut`). The names keep their nodes from one drawing to the next.
 * Nothing here reads the simulation's randomness or changes the state.
 *
 * The pure half (geometry, the seam, the fog rule, the label placement) is
 * exported for the tests, for `figures.ts`' reason: the part that can be quietly
 * wrong has to be a function somebody can call.
 */

import { inkDistance, seatInks } from '../art/seatInks';
import { hash3, hashUnit } from '../render3d/hash';
import { type GameMap, NEIGHBOUR_SLOTS, getTileAt, neighbourTable, tileIndex } from '../sim/map';
import { type GameState, capitalCityOf, playerById, realPlayers, tileOwnerField } from '../sim/state';
import { isWaterTerrain } from '../sim/terrainData';
import { HIDDEN, isExploredBy, isVisibleTo } from '../sim/visibility';
import { atWar } from '../sim/wars';
import { type ChartShape, chartShape, insideLoops } from './chartShape';

// --- geometry -----------------------------------------------------------------

/** The distance between two rows of hexes, in hex widths: odd-r offset, pointy top. */
export const HEX_ROW = Math.sqrt(3) / 2;

/** A point on the chart, in hex widths from its north-west corner. */
export interface ChartPoint {
  x: number;
  y: number;
}

/**
 * Where a hex is drawn: its column counted from the seam, half a hex east on
 * an odd row (`offsetToAxial`'s layout), and its row at `HEX_ROW` spacing. The
 * half hex added to both is the margin of the first column and row.
 */
export function chartPoint(width: number, seam: number, col: number, row: number): ChartPoint {
  const shifted = (((col - seam) % width) + width) % width;
  return { x: shifted + (row & 1) * 0.5 + 0.5, y: row * HEX_ROW + 0.5 };
}

/**
 * **The column the chart starts at**: where the east to west wrap is cut.
 *
 * Two rules, in order:
 *
 *   1. If some columns hold no explored hex, cut in the middle of the widest
 *      run of them. Nothing the seat has seen is split, and the chart frames
 *      what it has seen.
 *   2. Otherwise cut in the middle of the widest gap between the columns of the
 *      seat's own towns, so its empire is drawn whole.
 *
 * Both runs are measured round the cylinder, so a band that crosses the map's
 * own column 0 counts as one band.
 */
export function chartSeam(
  width: number,
  seenColumns: readonly boolean[],
  ownColumns: readonly number[],
): number {
  if (width <= 0) return 0;
  // Rule 1: the widest circular run of unseen columns.
  let bestStart = -1;
  let bestLength = 0;
  const anySeen = seenColumns.some((seen) => seen);
  if (anySeen) {
    for (let start = 0; start < width; start += 1) {
      // A run starts at an unseen column whose west neighbour is seen.
      if (seenColumns[start] === true) continue;
      if (seenColumns[(start - 1 + width) % width] !== true) continue;
      let length = 0;
      while (length < width && seenColumns[(start + length) % width] !== true) length += 1;
      if (length > bestLength) {
        bestLength = length;
        bestStart = start;
      }
    }
    if (bestStart >= 0) return (bestStart + Math.floor(bestLength / 2)) % width;
  }
  // Rule 2: the widest circular gap between own towns.
  const columns = [...new Set(ownColumns.map((col) => ((col % width) + width) % width))].sort(
    (a, b) => a - b,
  );
  if (columns.length === 0) return 0;
  if (columns.length === 1) return (columns[0]! + Math.floor(width / 2)) % width;
  let gapStart = columns[columns.length - 1]!;
  let gap = columns[0]! + width - gapStart;
  for (let at = 1; at < columns.length; at += 1) {
    const here = columns[at]! - columns[at - 1]!;
    if (here > gap) {
      gap = here;
      gapStart = columns[at - 1]!;
    }
  }
  return (gapStart + Math.ceil(gap / 2)) % width;
}

/** What the seat knows of one hex: not explored, water, or land. */
export const GROUND_BLANK = 0;
export const GROUND_WATER = 1;
export const GROUND_LAND = 2;

/**
 * The seat's chart of the ground, by tile index: `GROUND_BLANK` where the seat
 * has never looked, else water or land. `isExploredBy`'s rule, read off the
 * seat's own grid in one sweep.
 */
export function chartGround(state: GameState, seat: number): Uint8Array {
  const { map } = state;
  const grid = state.visibility[seat];
  const ground = new Uint8Array(map.tiles.length);
  for (let index = 0; index < map.tiles.length; index += 1) {
    if (grid === undefined || (grid[index] ?? HIDDEN) === HIDDEN) continue;
    const tile = map.tiles[index];
    if (!tile) continue;
    ground[index] = isWaterTerrain(tile.terrain) ? GROUND_WATER : GROUND_LAND;
  }
  return ground;
}

/** For each column, whether the seat has explored any hex in it. */
export function seenColumnsOf(map: GameMap, ground: Uint8Array): boolean[] {
  const seen = new Array<boolean>(map.width).fill(false);
  for (let index = 0; index < ground.length; index += 1) {
    if (ground[index] !== GROUND_BLANK) seen[index % map.width] = true;
  }
  return seen;
}

/**
 * **Who the seat shows as each hex's owner**, by tile index, or -1: the owner
 * as the seat last saw it, which is the user's ruling for the territory planes
 * (`docs/flags.md`, "Caravans chart: the style").
 *
 * The game keeps no memory of who held a hex the seat saw once and no longer
 * sees (the fog remembers towns, `citySightings`, and nothing about borders),
 * and this adds none. So a hex in sight shows its owner today, a hex of the
 * seat's own shows the seat (it always knows its own borders), and any other
 * explored hex shows no owner: the land is drawn as unclaimed. The wild owns
 * no plane.
 */
export function ownershipAsSeen(state: GameState, seat: number): Int32Array {
  const field = tileOwnerField(state);
  const out = new Int32Array(state.map.tiles.length).fill(-1);
  for (let index = 0; index < out.length; index += 1) {
    const owner = field.at(index);
    if (owner === null) continue;
    if (owner !== seat) {
      const tile = state.map.tiles[index]!;
      if (!isVisibleTo(state, seat, tile.col, tile.row)) continue;
      if (playerById(state, owner)?.barbarian === true) continue;
    }
    out[index] = owner;
  }
  return out;
}

/**
 * The points the coast must keep on land: the centre of every explored road
 * hex and every hex of the land routes given, and the middle of each step
 * between two of them (a road drawn between two hexes must not cross a bay).
 */
export function wayPoints(
  state: GameState,
  ground: Uint8Array,
  seam: number,
  routes: readonly (readonly { col: number; row: number }[])[],
): ChartPoint[] {
  const { map } = state;
  const seen = new Set<string>();
  const out: ChartPoint[] = [];
  const add = (point: ChartPoint): void => {
    const key = `${Math.round(point.x * 20)}:${Math.round(point.y * 20)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(point);
  };
  const step = (a: ChartPoint, b: ChartPoint): void => {
    if (Math.abs(a.x - b.x) > 2) return;
    add({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  };
  const table = neighbourTable(map);
  for (let index = 0; index < map.tiles.length; index += 1) {
    const tile = map.tiles[index]!;
    if (ground[index] === GROUND_BLANK || tile.road === undefined || isWaterTerrain(tile.terrain)) continue;
    const at = chartPoint(map.width, seam, tile.col, tile.row);
    add(at);
    for (let slot = index * NEIGHBOUR_SLOTS; slot < (index + 1) * NEIGHBOUR_SLOTS; slot += 1) {
      const other = table[slot]!;
      if (other < 0) break;
      const next = map.tiles[other]!;
      if (other > index && next.road !== undefined && ground[other] !== GROUND_BLANK) {
        step(at, chartPoint(map.width, seam, next.col, next.row));
      }
    }
  }
  for (const cells of routes) {
    let last: ChartPoint | null = null;
    for (const cell of cells) {
      const tile = getTileAt(map, cell.col, cell.row);
      if (!tile || isWaterTerrain(tile.terrain)) {
        last = null;
        continue;
      }
      const at = chartPoint(map.width, seam, cell.col, cell.row);
      add(at);
      if (last !== null) step(last, at);
      last = at;
    }
  }
  return out;
}

/** The wobble's seed: a hash of the map's own seed, its size and the seam. Never the game's randomness. */
export function shapeSeed(map: GameMap, seam: number): number {
  return hash3(map.seed, map.width * 4096 + map.height, seam) & 0x7fffffff;
}

/** Everything the chart's ground is drawn from, and the outlines (`chartShape`). */
export interface WorldShape {
  shape: ChartShape;
  /** The tile owners as the seat last saw them (`ownershipAsSeen`). */
  owners: Int32Array;
}

/**
 * The chart's land, unknown and territory outlines for one seat (`chartShape`,
 * shape 4 of the shape study), with the towns and the roads and land routes
 * guarded. Pure: the same state, seat and routes draw the same outlines.
 */
export function worldShape(
  state: GameState,
  seat: number,
  seam: number,
  ground: Uint8Array,
  towns: readonly ChartTown[],
  routes: readonly (readonly { col: number; row: number }[])[],
  cells = 4,
): WorldShape {
  const { map } = state;
  const owners = ownershipAsSeen(state, seat);
  const shape = chartShape({
    width: map.width,
    height: map.height,
    seam,
    ground,
    owner: owners,
    towns: towns.map((town) => chartPoint(map.width, seam, town.col, town.row)),
    ways: wayPoints(state, ground, seam, routes),
    seed: shapeSeed(map, seam),
    cells,
  });
  return { shape, owners };
}

/** One landmark: a small engraved sign, in chart units. */
export interface Landmark {
  kind: 'peak' | 'hill' | 'trees';
  x: number;
  y: number;
}

/**
 * **A few small engraved landmarks** from the real terrain of explored land
 * (the user: "i quite like the landmarks"): peaks on mountains, a pair of
 * rounded hills on hills, two small trees in a forest or a jungle. Sparse and
 * placed by a hash of the hex (`hashUnit`, the renderer's own), so the same
 * hexes always carry the same signs. Never on a town or next to one, never on
 * a road, and only where the drawn land is solid round the sign.
 */
export function landmarksOf(
  state: GameState,
  ground: Uint8Array,
  seam: number,
  towns: readonly ChartTown[],
  land: readonly (readonly ChartPoint[])[],
): Landmark[] {
  const { map } = state;
  const near = new Set<number>();
  const table = neighbourTable(map);
  for (const town of towns) {
    const index = tileIndex(map, town.col, town.row);
    near.add(index);
    for (let slot = index * NEIGHBOUR_SLOTS; slot < (index + 1) * NEIGHBOUR_SLOTS; slot += 1) {
      const other = table[slot]!;
      if (other < 0) break;
      near.add(other);
    }
  }
  const solid = (x: number, y: number): boolean =>
    insideLoops(land, x, y) &&
    [0, 1, 2, 3].every((k) => insideLoops(land, x + Math.cos(k * 1.57) * 0.45, y + Math.sin(k * 1.57) * 0.45));
  const out: Landmark[] = [];
  for (let index = 0; index < map.tiles.length; index += 1) {
    if (ground[index] !== GROUND_LAND || near.has(index)) continue;
    const tile = map.tiles[index]!;
    if (tile.road !== undefined) continue;
    const v = hashUnit(tile.col, tile.row, 41);
    let kind: Landmark['kind'] | null = null;
    if (tile.terrain === 'mountain' && v < 0.3) kind = 'peak';
    else if (tile.hills && v < 0.11) kind = 'hill';
    else if ((tile.feature === 'forest' || tile.feature === 'jungle') && v < 0.17) kind = 'trees';
    if (kind === null) continue;
    const at = chartPoint(map.width, seam, tile.col, tile.row);
    const x = at.x + (hashUnit(tile.col, tile.row, 42) - 0.5) * 0.25;
    const y = at.y + (hashUnit(tile.col, tile.row, 43) - 0.5) * 0.2;
    if (!solid(x, y)) continue;
    out.push({ kind, x, y });
  }
  return out;
}

/** The engraved signs, drawn about fifteen pixels wide at the chart's usual zoom. */
const LANDMARK_PATH: Readonly<Record<Landmark['kind'], string>> = {
  peak: 'M-7 4L-2 -6L1 -1L3 -4L8 4M-2 -6L-3 1M3 -4L3.5 1',
  hill: 'M-6 3Q-2 -5 2 2M0 3Q3 -3 7 3M-3 0L-3.6 2.4M4 .6L3.6 2.6',
  trees: 'M-3 4V1M-3 1.4A2.6 3 0 1 1 -2.9 1.4M3 5V2M3 2.4A2.4 2.8 0 1 1 3.1 2.4',
};

/** The size of a landmark's pixel in chart units: a twentieth of a hex. */
const LANDMARK_SCALE = 0.05;

/**
 * One sign's path moved to its place and scaled to chart units, in the path
 * data itself. The signs use only absolute M, L, Q, V and A commands. An arc's
 * two radii scale, and its rotation and two flags stay as they are.
 */
function placedSign(d: string, x: number, y: number): string {
  const tokens = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)/g) ?? [];
  const f = (value: number): string => String(Math.round(value * 1e4) / 1e4);
  const px = (value: number): string => f(x + value * LANDMARK_SCALE);
  const py = (value: number): string => f(y + value * LANDMARK_SCALE);
  const out: string[] = [];
  let command = '';
  let at = 0;
  const next = (): number => Number(tokens[at++]);
  while (at < tokens.length) {
    if (/[A-Za-z]/.test(tokens[at]!)) {
      command = tokens[at++]!;
      out.push(command);
      if (command === 'Z') continue;
    }
    if (command === 'V') out.push(py(next()));
    else if (command === 'A') {
      const rx = next();
      const ry = next();
      out.push(`${f(rx * LANDMARK_SCALE)} ${f(ry * LANDMARK_SCALE)} ${next()} ${next()} ${next()} ${px(next())} ${py(next())}`);
    } else {
      // M, L and Q: pairs of x and y.
      const pairs = command === 'Q' ? 2 : 1;
      const parts: string[] = [];
      for (let pair = 0; pair < pairs; pair += 1) parts.push(`${px(next())} ${py(next())}`);
      out.push(parts.join(' '));
    }
  }
  return out.join('');
}

/**
 * The landmarks as one path in chart units: each sign scaled to a twentieth of
 * a hex for each of its pixels. The move and the scale are written into the
 * path data, so the signs draw as one element. A transform on each sign made
 * each one a separate piece of the page's drawing, and the browser handled
 * every one of them again on each repaint of the chart.
 */
export function landmarkPath(marks: readonly Landmark[]): string {
  if (marks.length === 0) return '';
  const d = marks.map((mark) => placedSign(LANDMARK_PATH[mark.kind], Number(round(mark.x)), Number(round(mark.y))));
  return `<path d="${d.join('')}"/>`;
}

/**
 * **A wax seal's outline**: nine points round a circle, each a little in or
 * out, joined by curves. Seeded by the town's id (a hash, the renderer's own),
 * so a town always wears the same seal. `dx` and `dy` move the outline after
 * it is rounded: the seal's shadow is the same outline moved down and right,
 * written into its path data rather than given a transform.
 */
export function sealPath(r: number, seed: number, dx = 0, dy = 0): string {
  const n = 9;
  const points: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const angle = (i / n) * Math.PI * 2 + hashUnit(seed, i, 51) * 0.3;
    const radius = r * (0.93 + hashUnit(seed, i, 52) * 0.17);
    points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  const at = (v: number): number => Math.round(v * 10) / 10;
  const fx = (v: number): string => String(Math.round((at(v) + dx) * 10) / 10);
  const fy = (v: number): string => String(Math.round((at(v) + dy) * 10) / 10);
  const last = points[n - 1]!;
  let d = `M${fx((last[0] + points[0]![0]) / 2)} ${fy((last[1] + points[0]![1]) / 2)}`;
  for (let i = 0; i < n; i += 1) {
    const p = points[i]!;
    const q = points[(i + 1) % n]!;
    d += `Q${fx(p[0])} ${fy(p[1])} ${fx((p[0] + q[0]) / 2)} ${fy((p[1] + q[1]) / 2)}`;
  }
  return `${d}Z`;
}

/** A five-pointed star, for the capital's seal. */
function starPath(r: number): string {
  let d = '';
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 ? r * 0.45 : r;
    d += `${i ? 'L' : 'M'}${round(Math.cos(angle) * radius)} ${round(Math.sin(angle) * radius)}`;
  }
  return `${d}Z`;
}

/** The radius of a town's seal, in pixels: yours larger, the capital largest. */
export function sealRadius(town: { mine: boolean; capital: boolean }): number {
  if (town.mine) return town.capital ? 11.5 : 7.5;
  return town.capital ? 6.5 : 5;
}

/**
 * **The gouache planes** (the user, 2026-11-26: "use the gauche palette for
 * land/territory shading"; and on the built chart: "the color of the empire
 * should roughly correspond with your leader choice"). Unclaimed land is
 * cream. Every empire's land is the cream mixed toward its own banner colour:
 * another empire's three tenths of the way (`OTHER_SHARE`), the seat's own
 * more than half the way (`OWN_SHARE`), so the player's land is the plane the
 * eye finds first. A red banner gives a coral close to the salmon of the
 * study; a navy banner a clear periwinkle.
 *
 * The seat's own plane is then held at gouache strength, because a straight
 * mix of warm cream and a dark or cool banner comes out a dull grey that sits
 * too near the grey unknown: it keeps the banner's hue, at least most of the
 * banner's saturation, and a lightness between `OWN_LIGHT` bounds, and it is
 * darkened a little if it would sit too near the cream. A banner with almost no
 * colour of its own (black, white, parchment) lends its second ink instead.
 * The banner colours are held apart by `MIN_INK_DISTANCE`, so the planes stay
 * apart too.
 */
export const GOUACHE = { cream: '#f3deb0' } as const;
export const OWN_SHARE = 0.55;
export const OTHER_SHARE = 0.3;
const OWN_LIGHT = { min: 0.66, max: 0.74 } as const;
/** The least `inkDistance` from the cream the seat's own plane keeps. */
const OWN_FROM_CREAM = 110;

/** The least `inkDistance` the seat's own plane keeps from a neighbour's plane on the chart. */
const OWN_FROM_NEIGHBOUR = 30;

/**
 * One empire's plane. For the seat's own, `neighbours` are the other planes on
 * the chart: two banners the game holds only just apart (`MIN_INK_DISTANCE`)
 * can mix to near planes, so the seat's own is darkened a step at a time until
 * it is clearly apart from each.
 */
export function planeColour(
  ownerInk: string,
  mine: boolean,
  secondInk?: string,
  neighbours: readonly string[] = [],
): string {
  if (!mine) return mixInk(GOUACHE.cream, ownerInk, OTHER_SHARE);
  const greyish = (ink: string): boolean => {
    const [, s, l] = toHsl(ink);
    return s < 0.18 || l < 0.13 || l > 0.9;
  };
  const source = greyish(ownerInk) && secondInk !== undefined && !greyish(secondInk) ? secondInk : ownerInk;
  const [hue, sat] = toHsl(source);
  const [mixHue, mixSat, mixLight] = toHsl(mixInk(GOUACHE.cream, source, OWN_SHARE));
  const h = sat >= 0.18 ? hue : mixHue;
  const s = Math.max(mixSat, Math.min(0.62, sat * 0.9));
  let l = Math.min(OWN_LIGHT.max, Math.max(OWN_LIGHT.min, mixLight));
  let out = fromHsl(h, s, l);
  const tooNear = (ink: string): boolean =>
    inkDistance(ink, GOUACHE.cream) < OWN_FROM_CREAM ||
    neighbours.some((other) => inkDistance(ink, other) < OWN_FROM_NEIGHBOUR);
  while (tooNear(out) && l > 0.5) {
    l -= 0.02;
    out = fromHsl(h, s, l);
  }
  return out;
}

/** `#rrggbb` to hue (0..1), saturation and lightness. */
function toHsl(ink: string): [number, number, number] {
  const hex = /^#?([0-9a-f]{6})$/i.exec(ink.trim())?.[1] ?? '56505a';
  const [r, g, b] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

/** Hue (0..1), saturation and lightness to `#rrggbb`. */
function fromHsl(h: number, s: number, l: number): string {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t0: number): number => {
    let t = t0;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return `#${[channel(h + 1 / 3), channel(h), channel(h - 1 / 3)]
    .map((v) => Math.round(v * 255).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** Mixes two `#rrggbb` inks, `t` of the way from `a` to `b`. */
export function mixInk(a: string, b: string, t: number): string {
  const parse = (ink: string): number[] => {
    const hex = /^#?([0-9a-f]{6})$/i.exec(ink.trim())?.[1] ?? '56505a';
    return [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
  };
  const pa = parse(a);
  const pb = parse(b);
  return `#${pa
    .map((v, i) => Math.round(v + (pb[i]! - v) * t).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** Closed loops as one path: each loop a subpath, to be filled even-odd so a lake is a hole. */
export function loopsPath(loops: readonly (readonly ChartPoint[])[]): string {
  return loops
    .map((loop) => `M${loop.map((point) => `${round(point.x)} ${round(point.y)}`).join('L')}Z`)
    .join('');
}

/**
 * The roads the seat can see, as one path: a short line between each pair of
 * neighbour hexes that both carry a road, or a road and a known town. A pair
 * that crosses the seam is left out rather than drawn across the whole chart.
 */
export function roadPath(
  state: GameState,
  ground: Uint8Array,
  seam: number,
  junctions: ReadonlySet<number>,
): string {
  const { map } = state;
  const table = neighbourTable(map);
  const roadAt = (index: number): boolean =>
    ground[index] !== GROUND_BLANK && map.tiles[index]?.road !== undefined;
  const parts: string[] = [];
  for (let index = 0; index < map.tiles.length; index += 1) {
    if (!roadAt(index)) continue;
    const tile = map.tiles[index]!;
    const from = chartPoint(map.width, seam, tile.col, tile.row);
    const first = index * NEIGHBOUR_SLOTS;
    for (let slot = first; slot < first + NEIGHBOUR_SLOTS; slot += 1) {
      const other = table[slot]!;
      if (other < 0) break;
      const both = roadAt(other) ? other > index : junctions.has(other);
      if (!both) continue;
      const next = map.tiles[other]!;
      const to = chartPoint(map.width, seam, next.col, next.row);
      if (Math.abs(to.x - from.x) > 2) continue;
      parts.push(`M${round(from.x)} ${round(from.y)}L${round(to.x)} ${round(to.y)}`);
    }
  }
  return parts.join('');
}

/**
 * A line through a list of hexes as path data, broken where two steps lie on
 * either side of the seam. `keep` decides which steps are drawn: it is asked of
 * the index of each step's far hex.
 */
export function cellsPath(
  map: GameMap,
  seam: number,
  cells: readonly { col: number; row: number }[],
  keep: (step: number) => boolean = () => true,
): string {
  const parts: string[] = [];
  let open = false;
  for (let at = 1; at < cells.length; at += 1) {
    const a = cells[at - 1]!;
    const b = cells[at]!;
    const from = chartPoint(map.width, seam, a.col, a.row);
    const to = chartPoint(map.width, seam, b.col, b.row);
    if (!keep(at) || Math.abs(to.x - from.x) > 2) {
      open = false;
      continue;
    }
    if (!open) parts.push(`M${round(from.x)} ${round(from.y)}`);
    parts.push(`L${round(to.x)} ${round(to.y)}`);
    open = true;
  }
  return parts.join('');
}

/**
 * One scene line as path data. A spoke is a straight line from its first hex to
 * its last: the chart's units are continuous inside the seam, so it never
 * needs to break.
 */
export function linePath(map: GameMap, seam: number, line: ChartLine): string {
  if (line.kind === 'spoke') {
    const first = line.cells[0];
    const last = line.cells[line.cells.length - 1];
    if (first === undefined || last === undefined || line.cells.length < 2) return '';
    const a = chartPoint(map.width, seam, first.col, first.row);
    const b = chartPoint(map.width, seam, last.col, last.row);
    return `M${round(a.x)} ${round(a.y)}L${round(b.x)} ${round(b.y)}`;
  }
  return cellsPath(map, seam, line.cells, line.steps);
}

function round(value: number): string {
  return String(Math.round(value * 100) / 100);
}

// --- the towns the seat knows ---------------------------------------------------

/** One town on the chart. */
export interface ChartTown {
  id: number;
  col: number;
  row: number;
  /** The name the seat knows it by: the live name, or the name it was last seen with. */
  name: string;
  ownerId: number;
  mine: boolean;
  capital: boolean;
  /** False when the town is explored but not in sight: it is drawn as last seen. */
  inSight: boolean;
  /** At war with its owner. */
  atWar: boolean;
  population: number;
}

/**
 * Whether the seat can name this town: its own, one in sight, or one it
 * remembers on an explored hex. The chart draws exactly these towns, and the
 * route book offers routes to these towns only, so the book never names a town
 * the chart does not show (a town founded on ground the seat explored before
 * the town was there is not one it can name).
 */
export function townIsCharted(
  state: GameState,
  seat: number,
  city: { id: number; ownerId: number; col: number; row: number },
): boolean {
  if (city.ownerId === seat) return true;
  if (isVisibleTo(state, seat, city.col, city.row)) return true;
  for (const sighting of state.citySightings[seat] ?? []) {
    if (sighting.cityId === city.id) return isExploredBy(state, seat, sighting.col, sighting.row);
  }
  return false;
}

/**
 * **The fog rule for towns**, the board's (`visibleCityBanners`): every town of
 * the seat's own; every foreign town whose centre the seat can see now, as it
 * is; and every town the seat remembers on an explored hex, as it was last seen.
 * A town the seat has never found is not on the chart at all. `state.cities`
 * order, then the remembered towns in the order they were seen.
 */
export function chartTowns(state: GameState, seat: number): ChartTown[] {
  const towns: ChartTown[] = [];
  const shown = new Set<number>();
  for (const city of state.cities) {
    const mine = city.ownerId === seat;
    if (!mine && !isVisibleTo(state, seat, city.col, city.row)) continue;
    shown.add(city.id);
    const owner = playerById(state, city.ownerId);
    if (!mine && owner?.barbarian === true) continue;
    towns.push({
      id: city.id,
      col: city.col,
      row: city.row,
      name: city.name,
      ownerId: city.ownerId,
      mine,
      capital: capitalCityOf(state, city.ownerId)?.id === city.id,
      inSight: true,
      atWar: !mine && atWar(state, seat, city.ownerId),
      population: city.population,
    });
  }
  for (const sighting of state.citySightings[seat] ?? []) {
    if (shown.has(sighting.cityId)) continue;
    if (!isExploredBy(state, seat, sighting.col, sighting.row)) continue;
    const owner = playerById(state, sighting.ownerId);
    if (owner?.barbarian === true) continue;
    shown.add(sighting.cityId);
    const live = state.cities.find((city) => city.id === sighting.cityId);
    towns.push({
      id: sighting.cityId,
      col: sighting.col,
      row: sighting.row,
      name: sighting.name,
      ownerId: sighting.ownerId,
      mine: false,
      // A capital is a fact the seat could see from the banner, so it is read
      // only while the remembered owner still holds the town.
      capital: live !== undefined && live.ownerId === sighting.ownerId && capitalCityOf(state, live.ownerId)?.id === live.id,
      inSight: false,
      atWar: sighting.ownerId !== seat && atWar(state, seat, sighting.ownerId),
      population: 0,
    });
  }
  return towns;
}

// --- names ------------------------------------------------------------------

/** A name that wants a place on the chart. */
export interface LabelAsk {
  id: number;
  text: string;
  /** The town's centre, in pixels on the chart. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Higher is placed first. */
  priority: number;
}

export interface PlacedLabel {
  id: number;
  left: number;
  top: number;
}

/**
 * Places the names, most important first. Each name tries sixteen places round
 * its town (below, above, right, left and the corners, `gap` pixels out and then
 * twice that), and takes the first that stays on the chart and covers no town
 * mark and no name already placed. **A name never covers another name or a
 * mark**: one with no free place is left out, and the town's mark still says
 * its name on hover and to a screen reader. `gap` is wider than the largest
 * mark's radius.
 */
export function placeLabels(
  asks: readonly LabelAsk[],
  marks: readonly { x: number; y: number; radius: number }[],
  view: { width: number; height: number },
  gap = 12,
): PlacedLabel[] {
  const boxes: [number, number, number, number][] = marks.map((mark) => [
    mark.x - mark.radius,
    mark.y - mark.radius,
    mark.x + mark.radius,
    mark.y + mark.radius,
  ]);
  const order = [...asks].sort((a, b) => b.priority - a.priority || a.id - b.id);
  const placed: PlacedLabel[] = [];
  for (const ask of order) {
    const { x, y, width: w, height: h } = ask;
    const tries: [number, number][] = [];
    for (const g of [gap, gap * 2]) {
      tries.push(
        [x - w / 2, y + g],
        [x - w / 2, y - g - h],
        [x + g, y - h / 2],
        [x - g - w, y - h / 2],
        [x + g * 0.7, y + g * 0.7],
        [x - g * 0.7 - w, y + g * 0.7],
        [x + g * 0.7, y - g * 0.7 - h],
        [x - g * 0.7 - w, y - g * 0.7 - h],
      );
    }
    for (const [left, top] of tries) {
      if (left < 2 || top < 2 || left + w > view.width - 2 || top + h > view.height - 2) continue;
      const right = left + w;
      const bottom = top + h;
      const clear = boxes.every((box) => right < box[0] || left > box[2] || bottom < box[1] || top > box[3]);
      if (!clear) continue;
      boxes.push([left, top, right, bottom]);
      placed.push({ id: ask.id, left, top });
      break;
    }
  }
  return placed;
}

// --- the view -------------------------------------------------------------------

/** The transform from chart units to pixels: `pixel = unit × k + t`. */
export interface ChartView {
  k: number;
  tx: number;
  ty: number;
}

/** The view that fits a box of chart units into a box of pixels, centred, with a margin. */
export function fitView(
  bounds: { x0: number; y0: number; x1: number; y1: number },
  size: { width: number; height: number },
  maxK: number,
  margin = 28,
): ChartView {
  const w = Math.max(1, bounds.x1 - bounds.x0);
  const h = Math.max(1, bounds.y1 - bounds.y0);
  const k = Math.min(maxK, (size.width - margin * 2) / w, (size.height - margin * 2) / h);
  const safe = Math.max(0.5, k);
  return {
    k: safe,
    tx: size.width / 2 - ((bounds.x0 + bounds.x1) / 2) * safe,
    ty: size.height / 2 - ((bounds.y0 + bounds.y1) / 2) * safe,
  };
}

/** Zooms a view by a factor about a pixel, inside the bounds of the zoom. */
export function zoomView(
  view: ChartView,
  factor: number,
  at: { x: number; y: number },
  limits: { min: number; max: number },
): ChartView {
  const k = Math.min(limits.max, Math.max(limits.min, view.k * factor));
  const scale = k / view.k;
  return { k, tx: at.x - (at.x - view.tx) * scale, ty: at.y - (at.y - view.ty) * scale };
}

// --- what the screen hands the chart --------------------------------------------

/** A line the scene draws: a running route, the chosen one, or a spoke. */
export interface ChartLine {
  /** The hexes the line runs through, in order. A spoke has two: it is drawn straight. */
  cells: readonly { col: number; row: number }[];
  kind: 'laid' | 'paving' | 'sea' | 'pick-case' | 'pick' | 'pick-sea' | 'pick-pave' | 'spoke';
  lit?: boolean;
  /** Which steps are drawn, by the index of each step's far hex. All, when absent. */
  steps?: (step: number) => boolean;
}

/** How one town is drawn and what pressing it says. */
export interface ChartTownState {
  /** The origin of the routes shown. */
  origin?: boolean;
  /** The far end of the chosen route. */
  dest?: boolean;
  /** Reachable from the origin: bright, and named. */
  lit?: boolean;
  /** Out of reach of the origin: faded. */
  dim?: boolean;
  /** The town's line in the book, from 1. */
  rank?: number;
  /**
   * Its name is printed on the chart. The screen names only the towns that are
   * chosen or that lead the open list (the user, 2026-11-26: "hide city names
   * so that aren't selected"); any town is named while pointed at or focused.
   */
  named?: boolean;
  /** May be pressed from the keyboard (in the tab order). */
  focusable: boolean;
  /** The accessible name and the hover title. */
  say: string;
}

export interface ChartScene {
  lines: readonly ChartLine[];
  towns: ReadonlyMap<number, ChartTownState>;
  /** The note at the chart's top left, or `null`. */
  note: string | null;
  /** True while an origin or a route is chosen: roads and other routes fade. */
  focused: boolean;
  /**
   * Which book tab is open. On "Send a caravan" the running routes are faint;
   * on "Running" they are the subject.
   */
  subject: 'send' | 'running';
}

/** What the chart is built from once per opening. */
export interface ChartWorld {
  state: GameState;
  seat: number;
  /**
   * The hexes of every land route the screen may draw: the running ones and
   * every one the screen can offer. The coast keeps them all on land.
   */
  routes?: readonly (readonly { col: number; row: number }[])[];
}

export interface CaravanChart {
  /** The root element, to be placed by the screen. */
  readonly root: HTMLElement;
  /** Builds the ground, roads and town marks. Once for each opening, and again when the turn moves. */
  setWorld(world: ChartWorld): void;
  /** Patches the route lines and the town marks. */
  setScene(scene: ChartScene): void;
  /** The town marks in the order the Tab key takes them. */
  readonly towns: readonly ChartTown[];
  /** Returns to the default view (`setHome`). The fit control and the 0 key. */
  fit(): void;
  /** The hexes the default view shows: the seat's own towns and known neighbours. */
  setHome(cells: readonly { col: number; row: number }[]): void;
  /**
   * Moves the view to show these hexes with room round them. Animated in at
   * most 250 ms, and at once with reduced motion or `animate` false. The
   * player's own zoom and pan stand until the next call.
   */
  frame(cells: readonly { col: number; row: number }[], animate: boolean): void;
  /** Zooms in (factor above one) or out about the chart's centre. */
  zoomBy(factor: number): void;
  /** + and = zoom in, - zooms out, 0 fits; the arrows pan while the chart has focus. True when taken. */
  handleKey(event: KeyboardEvent): boolean;
  /** The current view, for the tests and the captures. */
  readonly view: ChartView;
  /** How long the last drawing of the ground's shape took, in milliseconds (0 when it came from the cache). */
  readonly buildMs: number;
  /** Moves the keyboard to a town's mark. */
  focusTown(id: number): void;
  dispose(): void;
}

interface ChartOptions {
  /** A town's mark was pressed. */
  onTown: (id: number) => void;
}

const SVG = 'http://www.w3.org/2000/svg';
/** The most pixels a hex is ever drawn at, and the most a fit may use. */
const MAX_K = 64;
const FIT_MAX_K = 30;
/** The longest a move to a chosen route may take (the audit: nothing on a working screen over 250 ms). */
const FRAME_MS = 220;
/** The room round a framed set of hexes, in hexes. */
const FRAME_PAD = 2.2;
/** The pixels a press may move before it is a drag. */
const DRAG_SLOP = 5;
/** The coast's ink: how far inside the edge it is drawn, and how far its second stroke moves up and left, in pixels. */
const INK_INSET = 2.6;
const INK_OFFSET = 1.25 * 0.75;
/** Zoom steps: a key press, a wheel notch's scale. */
const KEY_ZOOM = 1.35;
const WHEEL_ZOOM = 0.0018;

function svgNode<K extends keyof SVGElementTagNameMap>(tag: K, className?: string): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, tag);
  if (className) node.setAttribute('class', className);
  return node;
}

function div(className: string, text?: string): HTMLDivElement {
  const node = document.createElement('div');
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** The town's ink: its owner's banner colour (`seatInks`). */
function inkOf(state: GameState, ownerId: number): string {
  return seatInks(playerById(state, ownerId)).primary || '#56505a';
}

/** The ground's drawing as path data, kept between openings. */
interface DrawnGround {
  land: string;
  planes: string;
  marks: string;
  unknown: string;
}

/**
 * What the ground's shape is drawn from, as one key: the seat, the map's size
 * and seam, the explored ground, the owners shown, the towns, the guarded
 * routes and the banner colours. One sweep of the tiles, far cheaper than the shape it saves.
 */
function groundKey(
  state: GameState,
  seat: number,
  ground: Uint8Array,
  towns: readonly ChartTown[],
  routes: readonly (readonly { col: number; row: number }[])[],
): string {
  const owners = ownershipAsSeen(state, seat);
  let a = 0;
  let b = 0;
  for (let index = 0; index < ground.length; index += 1) {
    a = (Math.imul(a, 31) + ground[index]! * 7 + index) | 0;
    b = (Math.imul(b, 37) + owners[index]! + 3) | 0;
  }
  let c = routes.length;
  for (const cells of routes) for (const cell of cells) c = (Math.imul(c, 41) + cell.col * 131 + cell.row) | 0;
  const t = towns.map((town) => `${town.id}.${town.col}.${town.row}.${town.inSight ? 1 : 0}`).join(',');
  // The planes' colours come from the banners, so the banners are part of the key.
  const inks = realPlayers(state).map((player) => {
    const { primary, secondary } = seatInks(player);
    return `${primary}${secondary}`;
  }).join(',');
  return `${seat}|${state.map.width}x${state.map.height}|${a}|${b}|${c}|${t}|${inks}`;
}

/** Style A's compass rose: sixteen points on a dark roundel, gilt rings, and N above. */
function roseSvg(radius: number): string {
  const box = radius + 9;
  const f = (v: number): string => String(Math.round(v * 10) / 10);
  const kite = (angle: number, length: number, width: number): string => {
    const tip = [Math.sin(angle) * length, -Math.cos(angle) * length];
    const left = [Math.sin(angle - Math.PI / 2) * width, -Math.cos(angle - Math.PI / 2) * width];
    const right = [-left[0]!, -left[1]!];
    return (
      `<path class="cc-rose-a" d="M0 0L${f(left[0]!)} ${f(left[1]!)}L${f(tip[0]!)} ${f(tip[1]!)}Z"/>` +
      `<path class="cc-rose-b" d="M0 0L${f(right[0]!)} ${f(right[1]!)}L${f(tip[0]!)} ${f(tip[1]!)}Z"/>`
    );
  };
  let inner = `<circle class="cc-rose-back" r="${radius + 7}"/>`;
  inner += `<circle class="cc-rose-ring" r="${f(radius * 0.62)}"/><circle class="cc-rose-ring is-thin" r="${f(radius * 0.5)}"/>`;
  for (let i = 0; i < 8; i += 1) inner += kite(((i + 0.5) * Math.PI) / 4, radius * 0.5, radius * 0.07);
  for (let i = 0; i < 4; i += 1) inner += kite(((i + 0.5) * Math.PI) / 2, radius * 0.68, radius * 0.11);
  for (let i = 0; i < 4; i += 1) inner += kite((i * Math.PI) / 2, i === 0 ? radius * 1.08 : radius, radius * 0.15);
  inner += `<text class="cc-rose-n" y="${-radius - 9}" text-anchor="middle">N</text>`;
  return `<svg class="cc-rose" viewBox="${-box} ${-box - 12} ${2 * box} ${2 * box + 12}" width="${2 * box}" height="${2 * box + 12}">${inner}</svg>`;
}

export function createCaravanChart(options: ChartOptions): CaravanChart {
  const root = div('cc-chart');
  root.tabIndex = 0;
  root.setAttribute('role', 'group');
  root.setAttribute(
    'aria-label',
    'Chart of your towns and the towns you know. Plus and minus zoom, zero fits, the arrows move the chart.',
  );

  // Style A of the style study, with the gouache planes (the user's rulings
  // of 2026-11-26): the sea is the dark table, the land lies on it with a soft
  // shadow, each empire's land is a flat plane, the coast is an inked line of
  // uneven weight with fine waterlines in the sea, and the unknown is a plain
  // grey lighter than the sea. Each layer in chart units sits in its own group
  // under the same transform (`worlds`); the shadow and the unknown's edge are
  // filters applied outside that transform, so they are measured in pixels.
  //
  // Two SVGs. The sea and the rhumb lines are fixed to the screen (`svg`).
  // Everything else sits on the stage: the world SVG, the town marks and the
  // names. While a drag pans the chart, the stage is its own layer in the
  // browser (`.is-dragging`, in the CSS). Once a pan begins, the world SVG
  // covers the chart and some room round it (`room`), so the pan only moves the
  // stage (`applyView`): nothing is styled or laid out again, and during a drag
  // nothing is painted or rasterised again either, so the filters do not run.
  // A change of zoom draws the world again over the chart's own box (`layOut`).
  const svg = svgNode('svg', 'cc-svg');
  svg.setAttribute('aria-hidden', 'true');
  const world = svgNode('svg', 'cc-svg cc-world');
  world.setAttribute('aria-hidden', 'true');
  const stage = div('cc-stage');
  const defs = svgNode('defs');
  defs.innerHTML =
    '<clipPath id="cc-cland" clipPathUnits="userSpaceOnUse"><path class="cc-clip" clip-rule="evenodd"/></clipPath>' +
    '<filter id="cc-shadow" filterUnits="userSpaceOnUse"><feDropShadow dx="2.5" dy="4" stdDeviation="3.5" flood-color="#000" flood-opacity=".8"/></filter>' +
    '<filter id="cc-firm" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="0.7"/></filter>';
  const clip = defs.querySelector('.cc-clip')!;
  const filters = [...defs.querySelectorAll('filter')];
  const sea = svgNode('rect', 'cc-sea');
  sea.setAttribute('width', '100%');
  sea.setAttribute('height', '100%');
  const rhumbs = svgNode('g', 'cc-rhumbs');
  const worlds: SVGGElement[] = [];
  const inWorld = (className: string): SVGGElement => {
    const group = svgNode('g', `cc-w ${className}`);
    worlds.push(group);
    return group;
  };
  const waterLayer = inWorld('cc-waterlines');
  const shadow = svgNode('g', 'cc-shadowed');
  shadow.setAttribute('filter', 'url(#cc-shadow)');
  const landLayer = inWorld('cc-landfill');
  shadow.append(landLayer);
  const planeLayer = inWorld('cc-planes');
  const markLayer = inWorld('cc-landmarks');
  const inkLayer = inWorld('cc-coastline');
  const roadWorld = inWorld('cc-roads');
  const roadLayer = svgNode('path', 'cc-road');
  roadWorld.append(roadLayer);
  const fog = svgNode('g', 'cc-unknown');
  fog.setAttribute('filter', 'url(#cc-firm)');
  const fogLayer = inWorld('cc-fog');
  fog.append(fogLayer);
  const lineLayer = inWorld('cc-lines');
  svg.append(sea, rhumbs);
  world.append(defs, waterLayer, shadow, planeLayer, markLayer, inkLayer, roadWorld, fog, lineLayer);
  /** The offset copy of the coast's ink, moved up and left by a fixed number of pixels at every zoom. */
  let inkOffset: SVGGElement | null = null;

  const marks = div('cc-marks');
  const labels = div('cc-labels');
  labels.setAttribute('aria-hidden', 'true');
  const note = div('cc-note');
  note.setAttribute('role', 'status');
  note.hidden = true;

  // The corner: the compass star and the zoom controls.
  const corner = div('cc-corner');
  const compass = div('cc-compass');
  compass.setAttribute('aria-hidden', 'true');
  compass.innerHTML = roseSvg(21);
  const zoomIn = zoomButton('+', 'Zoom in (+)');
  const zoomOut = zoomButton('−', 'Zoom out (−)');
  const zoomFit = zoomButton('', 'Fit the chart (0)');
  zoomFit.classList.add('is-fit');
  const zooms = div('cc-zooms');
  zooms.append(zoomIn, zoomOut, zoomFit);
  corner.append(compass, zooms);

  // The key folds behind one small control, so it does not sit over the
  // chart's foot (the user's comments on the built screen, 2026-11-26).
  const keyToggle = document.createElement('button');
  keyToggle.type = 'button';
  keyToggle.className = 'cc-key-toggle';
  keyToggle.textContent = 'Key';
  keyToggle.setAttribute('aria-expanded', 'false');
  keyToggle.title = 'Show what the lines and marks mean';
  const key = div('cc-key');
  key.id = 'cc-key';
  key.hidden = true;
  keyToggle.setAttribute('aria-controls', key.id);
  const sample = (...kinds: string[]): string =>
    `<svg class="cc-key-line" viewBox="0 0 30 10" width="30" height="10">${kinds
      .map((kind) => `<path class="cc-line is-${kind}" d="M3 5H27"/>`)
      .join('')}</svg>`;
  const sealSample = (kind: string): string =>
    `<svg class="cc-key-seal is-${kind}" viewBox="-10 -10 20 20" width="18" height="18">` +
    (kind === 'seen'
      ? `<path class="cc-seal-seen" d="${sealPath(5.5, 7)}"/><circle class="cc-seal-dot" r="1.4"/>`
      : `<path class="cc-seal" d="${sealPath(kind === 'mine' ? 6.5 : 4.5, kind === 'mine' ? 3 : 5)}"/>`) +
    '</svg>';
  key.innerHTML =
    `<span>${sealSample('mine')}your town</span><span>${sealSample('other')}foreign town</span>` +
    `<span>${sealSample('seen')}last seen</span><span>${sample('road')}road</span>` +
    `<span>${sample('laid')}route</span><span>${sample('paving')}route, still paving</span>` +
    `<span>${sample('sea')}sea route</span><span>${sample('pick-case', 'pick')}chosen route</span>`;

  const probeSmall = div('cc-name cc-probe', 'M');
  const probeLarge = div('cc-name is-big cc-probe', 'M');
  probeSmall.setAttribute('aria-hidden', 'true');
  probeLarge.setAttribute('aria-hidden', 'true');

  stage.append(world, marks, labels);
  root.append(svg, stage, note, corner, keyToggle, key, probeSmall, probeLarge);

  let map: GameMap | null = null;
  let seam = 0;
  let towns: ChartTown[] = [];
  let bounds = { x0: 0, y0: 0, x1: 1, y1: 1 };
  let view: ChartView = { k: 12, tx: 0, ty: 0 };
  /** True once the player has moved the view: a resize keeps their view then. */
  let moved = false;
  let size = { width: 0, height: 0 };
  let scene: ChartScene | null = null;
  const markOf = new Map<number, HTMLButtonElement>();
  const pointOf = new Map<number, ChartPoint>();
  let labelFrame = 0;
  /** The town under the pointer or the keyboard: named while it is. */
  let pointed: number | null = null;
  /** The default view's hexes, and the hexes last framed (a resize frames them again). */
  let home: readonly { col: number; row: number }[] = [];
  let framed: readonly { col: number; row: number }[] = [];
  let motion = 0;
  /**
   * The last ground drawn, and what it was drawn from: the shape takes tens of
   * milliseconds, so it is kept while the explored ground, the owners shown,
   * the towns and the guarded routes are unchanged (a reopening in the same
   * turn draws it again from here).
   */
  let cached: { key: string; ground: DrawnGround } | null = null;
  /** How long the last shape took, in milliseconds, for the captures. */
  let lastBuild = 0;
  /**
   * The view the world was last drawn at (`layOut`), or `null` when it must be
   * drawn again. While the zoom is unchanged, the stage's offset is the pan
   * since then.
   */
  let laid: ChartView | null = null;
  /**
   * The room a pan may use, in pixels on every side of the chart (`measure`),
   * and the room drawn at the last `layOut`. A zoom draws the chart's own box
   * only, so the many zoom steps of a wheel raster no more than they must; the
   * first step of a pan draws the room once, and the rest of the pan only
   * moves the stage.
   */
  let room = 0;
  let drawnRoom = -1;
  /** The two sizes of name, in pixels, read off the probes once for each opening and each resize. */
  let nameSizes: { small: number; large: number } | null = null;
  /** The names on the chart, kept between drawings so a name that stays is not built again. */
  const labelOf = new Map<number, HTMLSpanElement>();
  let labelOrder = '';

  function zoomButton(text: string, label: string): HTMLButtonElement {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'cc-zoom';
    node.textContent = text;
    node.setAttribute('aria-label', label);
    node.title = label;
    return node;
  }

  function limits(): { min: number; max: number } {
    const fit = fitView(bounds, size, FIT_MAX_K);
    return { min: Math.min(fit.k, MAX_K) * 0.8, max: MAX_K };
  }

  function measure(): boolean {
    const width = root.clientWidth;
    const height = root.clientHeight;
    if (width === size.width && height === size.height) return false;
    size = { width, height };
    // A third of the chart's longer side on every side, and the whole world
    // SVG under about 4000 pixels a side, which keeps the filters at full size.
    const long = Math.max(width, height);
    room = Math.max(0, Math.min(Math.round(long / 3), Math.floor((4000 - long) / 2)));
    drawnRoom = -1;
    drawRhumbs();
    laid = null;
    nameSizes = null;
    return true;
  }

  /** Places and sizes the world SVG: the chart and `margin` pixels round it. */
  function frameWorld(margin: number): void {
    if (margin === drawnRoom) return;
    drawnRoom = margin;
    world.style.left = `${-margin}px`;
    world.style.top = `${-margin}px`;
    world.style.width = `${size.width + 2 * margin}px`;
    world.style.height = `${size.height + 2 * margin}px`;
    // The filters work in pixels over the world SVG's own box, never over the
    // unknown's huge rectangle.
    for (const filter of filters) {
      filter.setAttribute('x', '-40');
      filter.setAttribute('y', '-40');
      filter.setAttribute('width', String(size.width + 2 * margin + 80));
      filter.setAttribute('height', String(size.height + 2 * margin + 80));
    }
  }

  /** Style A's rhumb lines: thirty-two rays from the compass across the sea, fixed to the screen. */
  function drawRhumbs(): void {
    const cx = size.width - 31;
    const cy = 39;
    const rays: string[] = [];
    for (let i = 0; i < 32; i += 1) {
      const angle = (i * Math.PI) / 16;
      const tier = i % 4 === 0 ? 1 : i % 2 === 0 ? 2 : 3;
      rays.push(
        `<path class="cc-rh${tier}" d="M${cx} ${cy}L${round(cx + Math.sin(angle) * 2400)} ${round(cy - Math.cos(angle) * 2400)}"/>`,
      );
    }
    rhumbs.innerHTML = rays.join('');
  }

  /** The stage's offset from the drawn world: the pan since the last `layOut`. */
  function offset(): { x: number; y: number } {
    return laid === null ? { x: 0, y: 0 } : { x: view.tx - laid.tx, y: view.ty - laid.ty };
  }

  /** True when a length in CSS pixels is a whole number of the screen's pixels. */
  function onPixel(value: number): boolean {
    const ratio = window.devicePixelRatio || 1;
    return Math.abs(value * ratio - Math.round(value * ratio)) < 1e-6;
  }

  /**
   * Shows the view. A pan at the same zoom, within the room drawn, only moves
   * the stage. At rest the stage stands on whole screen pixels, so the chart
   * is the same picture as one drawn at that view: a part pixel would blur the
   * layer, so the world is drawn again instead. `moving` is true during a drag
   * or a glide, when the names wait and a part pixel is allowed.
   */
  function applyView(moving = false): void {
    if (laid !== null && view.k === laid.k) {
      let { x, y } = offset();
      if (Math.abs(x) <= drawnRoom && Math.abs(y) <= drawnRoom) {
        if (moving) {
          stage.style.transform = `translate(${x}px, ${y}px)`;
          return;
        }
        if (onPixel(x) && onPixel(y)) {
          const ratio = window.devicePixelRatio || 1;
          x = Math.round(x * ratio) / ratio;
          y = Math.round(y * ratio) / ratio;
          view = { k: view.k, tx: laid.tx + x, ty: laid.ty + y };
          stage.style.transform = `translate(${x}px, ${y}px)`;
          scheduleLabels();
          return;
        }
      }
      // A pan: draw the room round the chart, so the rest of it only moves the stage.
      layOut(room);
      return;
    }
    // A new zoom or a new world: the chart's own box is enough.
    layOut(0);
  }

  /** Draws the world, the marks and the names at the view, with the stage back at its place. */
  function layOut(margin: number): void {
    laid = view;
    frameWorld(margin);
    // The world SVG starts `margin` pixels up and left of the chart.
    const matrix = `matrix(${view.k} 0 0 ${view.k} ${view.tx + margin} ${view.ty + margin})`;
    for (const group of worlds) group.setAttribute('transform', matrix);
    // The ink's second stroke sits a pixel and a quarter up and left at every
    // zoom, which is what makes the line heavier on its south-east side.
    inkOffset?.setAttribute('transform', `translate(${round(-INK_OFFSET / view.k)} ${round(-INK_OFFSET / view.k)})`);
    stage.style.transform = 'translate(0px, 0px)';
    for (const town of towns) {
      const mark = markOf.get(town.id);
      const at = pointOf.get(town.id);
      if (!mark || !at) continue;
      mark.style.left = `${Math.round((at.x * view.k + view.tx) * 10) / 10}px`;
      mark.style.top = `${Math.round((at.y * view.k + view.ty) * 10) / 10}px`;
    }
    scheduleLabels();
  }

  function stopMotion(): void {
    if (motion !== 0) window.cancelAnimationFrame(motion);
    motion = 0;
  }

  function setView(next: ChartView, byPlayer: boolean, moving = false): void {
    if (byPlayer) {
      stopMotion();
      moved = true;
    }
    view = next;
    applyView(moving);
  }

  /** The view that shows these hexes with room round them, or all explored ground. */
  function viewOf(cells: readonly { col: number; row: number }[]): ChartView {
    if (map === null || cells.length === 0) return fitView(bounds, size, FIT_MAX_K);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const cell of cells) {
      const at = chartPoint(map.width, seam, cell.col, cell.row);
      x0 = Math.min(x0, at.x);
      y0 = Math.min(y0, at.y);
      x1 = Math.max(x1, at.x);
      y1 = Math.max(y1, at.y);
    }
    return fitView(
      { x0: x0 - FRAME_PAD, y0: y0 - FRAME_PAD, x1: x1 + FRAME_PAD, y1: y1 + FRAME_PAD },
      size,
      FIT_MAX_K,
    );
  }

  /**
   * Moves to a view in at most `FRAME_MS`, easing out. The zoom moves by ratio
   * and the centre in a straight line, so the move reads as one glide. At once
   * when the player asked for less motion.
   */
  function glideTo(target: ChartView, animate: boolean): void {
    stopMotion();
    const still =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || still || size.width === 0) {
      view = target;
      applyView();
      return;
    }
    const from = view;
    const cx = size.width / 2;
    const cy = size.height / 2;
    const a = { x: (cx - from.tx) / from.k, y: (cy - from.ty) / from.k };
    const b = { x: (cx - target.tx) / target.k, y: (cy - target.ty) / target.k };
    const start = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, (now - start) / FRAME_MS);
      if (t >= 1) {
        view = target;
        motion = 0;
        applyView();
        return;
      }
      const e = 1 - (1 - t) ** 3;
      const k = from.k * (target.k / from.k) ** e;
      const x = a.x + (b.x - a.x) * e;
      const y = a.y + (b.y - a.y) * e;
      view = { k, tx: cx - x * k, ty: cy - y * k };
      applyView(true);
      motion = window.requestAnimationFrame(step);
    };
    motion = window.requestAnimationFrame(step);
  }

  function frame(cells: readonly { col: number; row: number }[], animate: boolean): void {
    measure();
    framed = cells;
    moved = false;
    glideTo(viewOf(cells), animate);
  }

  function fit(): void {
    frame(home, true);
  }

  function zoomBy(factor: number): void {
    measure();
    setView(zoomView(view, factor, { x: size.width / 2, y: size.height / 2 }, limits()), true);
  }

  /**
   * The ground in style A with the gouache planes. Bottom to top: the
   * waterlines (rings of the land's outline at fixed pixel distances, each
   * covered by the sea inside it); the land in cream with its soft shadow;
   * each empire's plane, clipped to the land; the landmarks; the coast's ink
   * (two strokes, the second a little up and left, a third broken stroke for
   * the uneven weight, and a cream rim along the edge), clipped to the land;
   * then, above the roads, the unknown with its firm edge.
   */
  function drawGround(
    state: GameState,
    seat: number,
    ground: Uint8Array,
    routes: readonly (readonly { col: number; row: number }[])[],
  ): void {
    const key = groundKey(state, seat, ground, towns, routes);
    if (cached === null || cached.key !== key) {
      const started = performance.now();
      const { shape, owners } = worldShape(state, seat, seam, ground, towns, routes);
      const land = loopsPath(shape.land);
      const known = loopsPath(shape.known);
      // The other empires' planes first, so the seat's own can keep apart from them.
      const others = shape.owners
        .filter((entry) => entry.owner !== seat)
        .map((entry) => planeColour(inkOf(state, entry.owner), false));
      const colourOf = (owner: number): string =>
        planeColour(inkOf(state, owner), owner === seat, seatInks(playerById(state, owner)).secondary, others);
      const planes = shape.owners
        .map(
          (entry) =>
            `<path class="cc-plane" fill-rule="evenodd" style="fill:${colourOf(entry.owner)}" d="${loopsPath(entry.loops)}"/>`,
        )
        .join('');
      const marks = landmarkPath(landmarksOf(state, ground, seam, towns, shape.land));
      void owners;
      const w = map!.width + 400;
      const h = map!.height * HEX_ROW + 400;
      lastBuild = performance.now() - started;
      cached = { key, ground: { land, planes, marks, unknown: `M-400 -400H${round(w)}V${round(h)}H-400Z${known}` } };
    } else {
      lastBuild = 0;
    }
    const drawn = cached.ground;
    clip.setAttribute('d', drawn.land);
    const waterline = (distance: number, at: number, of: number): string =>
      `<path class="cc-wl" style="stroke-width:${2 * distance + 0.9}px;stroke-opacity:${round(0.3 + (0.5 * (at + 1)) / of)}" d="${drawn.land}"/>` +
      `<path class="cc-wl-cover" style="stroke-width:${2 * distance - 0.9}px" d="${drawn.land}"/>`;
    waterLayer.innerHTML = [15, 9.5, 4.5].map((distance, at) => waterline(distance, at, 3)).join('');
    landLayer.innerHTML = `<path class="cc-land" fill-rule="evenodd" d="${drawn.land}"/>`;
    planeLayer.innerHTML = `<g clip-path="url(#cc-cland)">${drawn.planes}</g>`;
    markLayer.innerHTML = drawn.marks;
    const ink = (more: number, extra = ''): string =>
      `<path class="cc-ink${extra}" style="stroke-width:calc(${round(2 * (INK_INSET + more))}px + 2 * var(--cc-coast-weight))" d="${drawn.land}"/>`;
    inkLayer.innerHTML =
      `<g clip-path="url(#cc-cland)">${ink(0)}<g class="cc-ink-offset">${ink(0)}</g>${ink(0.9, ' is-uneven')}` +
      `<path class="cc-rim" style="stroke-width:${2 * INK_INSET}px" d="${drawn.land}"/></g>`;
    inkOffset = inkLayer.querySelector<SVGGElement>('.cc-ink-offset');
    fogLayer.innerHTML = `<path class="cc-fog" fill-rule="evenodd" d="${drawn.unknown}"/>`;
  }

  /** A town's wax seal: its owner's colour, the capital larger with a star; a town last seen an empty impression. */
  function sealNode(town: ChartTown): SVGSVGElement {
    const r = sealRadius(town);
    const box = Math.ceil(r + 9);
    const node = svgNode('svg', 'cc-seal-mark');
    node.setAttribute('viewBox', `${-box} ${-box} ${2 * box} ${2 * box}`);
    node.setAttribute('width', String(2 * box));
    node.setAttribute('height', String(2 * box));
    node.setAttribute('aria-hidden', 'true');
    const outline = sealPath(r, town.id);
    let inner =
      `<circle class="cc-ring is-o2" r="${r + 6.5}"/><circle class="cc-ring is-o1" r="${r + 3.6}"/>` +
      `<circle class="cc-ring is-d2" r="${r + 6}"/><circle class="cc-ring is-d1" r="${r + 3.4}"/>` +
      `<circle class="cc-ring is-lit" r="${r + 3.2}"/>`;
    if (!town.inSight) {
      inner += `<path class="cc-seal-seen" d="${outline}"/><circle class="cc-seal-dot" r="1.6"/>`;
    } else {
      inner +=
        `<path class="cc-seal-shadow" d="${sealPath(r, town.id, 1, 1.6)}"/>` +
        `<path class="cc-seal-halo" d="${outline}"/>` +
        `<path class="cc-seal" d="${outline}"/>` +
        `<circle class="cc-seal-press" r="${round(r * 0.62)}"/>` +
        `<path class="cc-seal-shine" d="M${round(-r * 0.7)} ${round(-r * 0.25)}A${round(r * 0.75)} ${round(r * 0.75)} 0 0 1 ${round(-r * 0.1)} ${round(-r * 0.74)}"/>` +
        (town.capital ? `<path class="cc-seal-star" d="${starPath(r * 0.46)}"/>` : '');
    }
    node.innerHTML = inner;
    return node;
  }

  function setWorld(input: ChartWorld): void {
    const { state, seat } = input;
    map = state.map;
    // A new world opens fitted; a view the player chose belongs to the last one.
    moved = false;
    const ground = chartGround(state, seat);
    towns = chartTowns(state, seat);
    root.style.setProperty('--cc-own', inkOf(state, seat));
    seam = chartSeam(
      map.width,
      seenColumnsOf(map, ground),
      towns.filter((town) => town.mine).map((town) => town.col),
    );
    // The frame: every explored hex, so a fit shows what the seat has seen.
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let index = 0; index < ground.length; index += 1) {
      if (ground[index] === GROUND_BLANK) continue;
      const at = chartPoint(map.width, seam, index % map.width, Math.floor(index / map.width));
      x0 = Math.min(x0, at.x);
      y0 = Math.min(y0, at.y);
      x1 = Math.max(x1, at.x);
      y1 = Math.max(y1, at.y);
    }
    bounds =
      x0 === Infinity
        ? { x0: 0, y0: 0, x1: map.width + 0.5, y1: map.height * HEX_ROW }
        : { x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1 };

    const junctions = new Set(towns.map((town) => tileIndex(state.map, town.col, town.row)));
    drawGround(state, seat, ground, input.routes ?? []);
    roadLayer.setAttribute('d', roadPath(state, ground, seam, junctions));

    // The town marks, in reading order (north to south, then west to east), so
    // the Tab key walks the chart the way an eye does.
    pointOf.clear();
    for (const town of towns) pointOf.set(town.id, chartPoint(map.width, seam, town.col, town.row));
    towns.sort((a, b) => {
      const pa = pointOf.get(a.id)!;
      const pb = pointOf.get(b.id)!;
      return Math.round(pa.y * 2) - Math.round(pb.y * 2) || pa.x - pb.x || a.id - b.id;
    });
    markOf.clear();
    const nodes: HTMLButtonElement[] = [];
    for (const town of towns) {
      const mark = document.createElement('button');
      mark.type = 'button';
      mark.className = 'cc-town';
      mark.dataset.town = String(town.id);
      mark.classList.toggle('is-mine', town.mine);
      mark.classList.toggle('is-cap', town.capital);
      mark.classList.toggle('is-remembered', !town.inSight);
      mark.classList.toggle('is-war', town.atWar);
      mark.style.setProperty('--cc-seal', inkOf(state, town.ownerId));
      mark.append(sealNode(town));
      mark.addEventListener('click', () => options.onTown(town.id));
      // Named while pointed at or focused, and only then (unless chosen).
      const point = (): void => {
        pointed = town.id;
        scheduleLabels();
      };
      const leave = (): void => {
        if (pointed !== town.id) return;
        pointed = null;
        scheduleLabels();
      };
      mark.addEventListener('pointerenter', point);
      mark.addEventListener('pointerleave', leave);
      mark.addEventListener('focus', point);
      mark.addEventListener('blur', leave);
      markOf.set(town.id, mark);
      nodes.push(mark);
    }
    marks.replaceChildren(...nodes);
    pointed = null;
    measure();
    // New marks and new ground: drawn at the view, never moved from the last one.
    laid = null;
    nameSizes = null;
    view = viewOf(home);
    applyView();
    if (scene !== null) paintScene(scene);
  }

  function paintScene(next: ChartScene): void {
    const parts: string[] = [];
    for (const line of next.lines) {
      const d = map === null ? '' : linePath(map, seam, line);
      if (d === '') continue;
      parts.push(`<path class="cc-line is-${line.kind}${line.lit === true ? ' is-lit' : ''}" d="${d}"/>`);
    }
    lineLayer.innerHTML = parts.join('');
    root.classList.toggle('is-focused', next.focused);
    root.classList.toggle('is-running', next.subject === 'running');
    note.hidden = next.note === null;
    note.textContent = next.note ?? '';
    for (const town of towns) {
      const mark = markOf.get(town.id);
      if (!mark) continue;
      const said = next.towns.get(town.id);
      mark.classList.toggle('is-origin', said?.origin === true);
      mark.classList.toggle('is-dest', said?.dest === true);
      mark.classList.toggle('is-lit', said?.lit === true);
      mark.classList.toggle('is-dim', said?.dim === true);
      mark.tabIndex = said?.focusable === true ? 0 : -1;
      const say = said?.say ?? town.name;
      mark.setAttribute('aria-label', say);
      mark.title = say;
      let rank = mark.querySelector<HTMLElement>('.cc-rank');
      if (said?.rank !== undefined && said.dest !== true) {
        if (!rank) {
          rank = document.createElement('span');
          rank.className = 'cc-rank';
          rank.setAttribute('aria-hidden', 'true');
          mark.append(rank);
        }
        rank.textContent = String(said.rank);
      } else {
        rank?.remove();
      }
    }
    scheduleLabels();
  }

  function setScene(next: ChartScene): void {
    scene = next;
    paintScene(next);
  }

  function scheduleLabels(): void {
    if (labelFrame !== 0) return;
    labelFrame = window.requestAnimationFrame(() => {
      labelFrame = 0;
      drawLabels();
    });
  }

  /**
   * The names: by importance, then by zoom, then by room. Placed in the
   * chart's pixels, then written on the stage, less the stage's offset. The
   * chart's size comes from `measure` (on opening, on a choice, on a resize),
   * so this reads no layout of its own.
   */
  function drawLabels(): void {
    if (map === null) return;
    if (size.width === 0) measure();
    // The two sizes of name, read off two hidden probes in the names' own
    // classes, so the estimate of a name's width follows the type scale.
    if (nameSizes === null) {
      nameSizes = {
        small: parseFloat(getComputedStyle(probeSmall).fontSize) || 12,
        large: parseFloat(getComputedStyle(probeLarge).fontSize) || 13,
      };
    }
    const { small, large } = nameSizes;
    const asks: LabelAsk[] = [];
    const markBoxes: { x: number; y: number; radius: number }[] = [];
    const classes = new Map<number, string>();
    for (const town of towns) {
      const at = pointOf.get(town.id)!;
      const x = at.x * view.k + view.tx;
      const y = at.y * view.k + view.ty;
      if (x < -40 || y < -40 || x > size.width + 40 || y > size.height + 40) continue;
      const said = scene?.towns.get(town.id);
      markBoxes.push({ x, y, radius: town.mine ? (town.capital ? 10 : 8) : 6 });
      // Only a chosen town, a town leading the open list, or the town under the
      // pointer or the keyboard is named.
      let priority: number;
      if (town.id === pointed) priority = 200;
      else if (said?.named !== true) continue;
      else if (said.origin === true || said.dest === true) priority = 100;
      else if (said.rank !== undefined) priority = 60 - said.rank;
      else priority = 30;
      const big = town.mine || said?.origin === true || said?.dest === true;
      const px = big ? large : small;
      asks.push({
        id: town.id,
        text: town.name,
        x,
        y,
        width: town.name.length * px * 0.6 + 10,
        height: px + 5,
        priority,
      });
      const cls = ['cc-name'];
      if (big) cls.push('is-big');
      if (said?.origin === true) cls.push('is-origin');
      else if (said?.dest === true) cls.push('is-dest');
      else if (said?.dim === true) cls.push('is-dim');
      if (!town.inSight) cls.push('is-remembered');
      classes.set(town.id, cls.join(' '));
    }
    const placed = placeLabels(asks, markBoxes, size);
    const byId = new Map(asks.map((ask) => [ask.id, ask]));
    const shift = offset();
    const nodes: HTMLElement[] = [];
    const set = (node: HTMLElement, property: 'left' | 'top' | 'width', value: string): void => {
      if (node.style[property] !== value) node.style[property] = value;
    };
    for (const label of placed) {
      const ask = byId.get(label.id)!;
      let node = labelOf.get(label.id);
      if (node === undefined) {
        node = document.createElement('span');
        labelOf.set(label.id, node);
      }
      const className = classes.get(label.id) ?? 'cc-name';
      if (node.className !== className) node.className = className;
      if (node.textContent !== ask.text) node.textContent = ask.text;
      set(node, 'left', `${Math.round(label.left) - shift.x}px`);
      set(node, 'top', `${Math.round(label.top) - shift.y}px`);
      set(node, 'width', `${Math.round(ask.width)}px`);
      nodes.push(node);
    }
    // The same names in the same order keep their nodes where they are.
    const order = placed.map((label) => label.id).join(',');
    if (order !== labelOrder) {
      labelOrder = order;
      labels.replaceChildren(...nodes);
      const shown = new Set(placed.map((label) => label.id));
      for (const id of [...labelOf.keys()]) if (!shown.has(id)) labelOf.delete(id);
    }
  }

  // --- the pointer: press, drag to pan, pinch and wheel to zoom ---------------

  const pointers = new Map<number, { x: number; y: number }>();
  let drag: { x: number; y: number; view: ChartView; dragging: boolean } | null = null;
  let pinch: { distance: number; view: ChartView } | null = null;
  let swallowClick = false;

  function local(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const box = root.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function onPointerDown(event: PointerEvent): void {
    if ((event.target as Element | null)?.closest('.cc-corner, .cc-key, .cc-key-toggle')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointers.set(event.pointerId, local(event));
    if (pointers.size === 1) {
      const at = local(event);
      drag = { x: at.x, y: at.y, view, dragging: false };
      pinch = null;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { distance: Math.hypot(a!.x - b!.x, a!.y - b!.y), view };
      drag = null;
      root.setPointerCapture?.(event.pointerId);
    }
  }

  function onPointerMove(event: PointerEvent): void {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, local(event));
    if (pinch !== null && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
      setView(zoomView(pinch.view, distance / Math.max(1, pinch.distance), mid, limits()), true);
      swallowClick = true;
      return;
    }
    if (drag === null) return;
    const at = local(event);
    const dx = at.x - drag.x;
    const dy = at.y - drag.y;
    if (!drag.dragging && Math.hypot(dx, dy) < DRAG_SLOP) return;
    if (!drag.dragging) {
      drag.dragging = true;
      root.classList.add('is-dragging');
      root.setPointerCapture?.(event.pointerId);
    }
    // Whole screen pixels, so the stage never stands between two of them.
    const ratio = window.devicePixelRatio || 1;
    const snap = (value: number): number => Math.round(value * ratio) / ratio;
    setView({ k: drag.view.k, tx: drag.view.tx + snap(dx), ty: drag.view.ty + snap(dy) }, true, true);
  }

  function onPointerUp(event: PointerEvent): void {
    if (!pointers.delete(event.pointerId)) return;
    const panned = drag?.dragging === true || pinch !== null;
    if (drag?.dragging === true) swallowClick = true;
    if (pointers.size === 0) {
      drag = null;
      pinch = null;
      root.classList.remove('is-dragging');
      // The pan has stopped: the names find their places for the new view.
      if (panned) applyView();
    }
  }

  function onClickCapture(event: MouseEvent): void {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function onWheel(event: WheelEvent): void {
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 16 : 1;
    const factor = Math.exp(-event.deltaY * scale * WHEEL_ZOOM);
    setView(zoomView(view, factor, local(event), limits()), true);
  }

  function handleKey(event: KeyboardEvent): boolean {
    if (event.metaKey || event.ctrlKey || event.altKey) return false;
    if (event.key === '+' || event.key === '=') {
      zoomBy(KEY_ZOOM);
      return true;
    }
    if (event.key === '-' || event.key === '_') {
      zoomBy(1 / KEY_ZOOM);
      return true;
    }
    if (event.key === '0') {
      fit();
      return true;
    }
    if (document.activeElement === root && event.key.startsWith('Arrow')) {
      const step = 60;
      const dx = event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0;
      const dy = event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0;
      setView({ k: view.k, tx: view.tx + dx, ty: view.ty + dy }, true);
      return true;
    }
    return false;
  }

  const onZoomIn = (): void => zoomBy(KEY_ZOOM);
  const onZoomOut = (): void => zoomBy(1 / KEY_ZOOM);
  const onFit = (): void => fit();
  const onKeyToggle = (): void => {
    key.hidden = !key.hidden;
    keyToggle.setAttribute('aria-expanded', String(!key.hidden));
  };
  keyToggle.addEventListener('click', onKeyToggle);
  zoomIn.addEventListener('click', onZoomIn);
  zoomOut.addEventListener('click', onZoomOut);
  zoomFit.addEventListener('click', onFit);
  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointermove', onPointerMove);
  root.addEventListener('pointerup', onPointerUp);
  root.addEventListener('pointercancel', onPointerUp);
  root.addEventListener('click', onClickCapture, true);
  root.addEventListener('wheel', onWheel, { passive: false });

  // A resize (the sheet opening, the window changing) keeps a view the player
  // chose and fits one they did not.
  const resize =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
          if (!measure()) return;
          if (!moved) {
            stopMotion();
            view = viewOf(framed);
          }
          applyView();
        });
  resize?.observe(root);

  return {
    root,
    setWorld,
    setScene,
    get towns(): readonly ChartTown[] {
      return towns;
    },
    fit,
    setHome(cells: readonly { col: number; row: number }[]): void {
      home = cells;
    },
    frame,
    zoomBy,
    handleKey,
    get view(): ChartView {
      return view;
    },
    get buildMs(): number {
      return lastBuild;
    },
    focusTown(id: number): void {
      markOf.get(id)?.focus({ preventScroll: true });
    },
    dispose(): void {
      keyToggle.removeEventListener('click', onKeyToggle);
      stopMotion();
      zoomIn.removeEventListener('click', onZoomIn);
      zoomOut.removeEventListener('click', onZoomOut);
      zoomFit.removeEventListener('click', onFit);
      root.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerup', onPointerUp);
      root.removeEventListener('pointercancel', onPointerUp);
      root.removeEventListener('click', onClickCapture, true);
      root.removeEventListener('wheel', onWheel);
      resize?.disconnect();
      if (labelFrame !== 0) window.cancelAnimationFrame(labelFrame);
      labelFrame = 0;
      markOf.clear();
      root.remove();
    },
  };
}

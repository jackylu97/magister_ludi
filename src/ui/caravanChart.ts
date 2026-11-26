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
 * **Cost.** The ground and roads are built once for each opening (`setWorld`).
 * A change of the scene patches the routes layer and the classes of the marks
 * (`setScene`). A change of view moves the marks and places the names again.
 * Nothing here reads the simulation's randomness or changes the state.
 *
 * The pure half (geometry, the seam, the fog rule, the label placement) is
 * exported for the tests, for `figures.ts`' reason: the part that can be quietly
 * wrong has to be a function somebody can call.
 */

import { heraldryFor, heraldryMarkDataUri } from '../art/heraldryMarks';
import { seatInks } from '../art/seatInks';
import { type GameMap, NEIGHBOUR_SLOTS, neighbourTable, tileIndex } from '../sim/map';
import { type GameState, capitalCityOf, playerById } from '../sim/state';
import { isWaterTerrain } from '../sim/terrainData';
import { HIDDEN, isExploredBy, isVisibleTo } from '../sim/visibility';
import { atWar } from '../sim/wars';
import { cornerStarDataUri } from './deviceMarks';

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
 * **The ground made calmer** for the chart (the user, 2026-11-26: "make the map
 * a little less detailed"). Two masks by tile index: what the seat has explored,
 * and the explored land. Two kinds of small detail leave the land mask:
 *
 *   · a patch of land smaller than `minIsland` hexes is drawn as water, unless a
 *     town the chart shows stands on it (`keep`);
 *   · a patch of water smaller than `minLake` hexes with land all round it is
 *     drawn as land.
 *
 * The explored mask is the seat's chart as it is: unexplored ground is never
 * filled in, so the fog rule does not change.
 */
export function calmGround(
  map: GameMap,
  ground: Uint8Array,
  keep: ReadonlySet<number>,
  minIsland = 3,
  minLake = 4,
): { explored: Uint8Array; land: Uint8Array } {
  const explored = new Uint8Array(ground.length);
  const land = new Uint8Array(ground.length);
  for (let index = 0; index < ground.length; index += 1) {
    if (ground[index] !== GROUND_BLANK) explored[index] = 1;
    if (ground[index] === GROUND_LAND) land[index] = 1;
  }
  const table = neighbourTable(map);
  const seen = new Uint8Array(ground.length);
  for (let start = 0; start < ground.length; start += 1) {
    const kind = ground[start]!;
    if (kind === GROUND_BLANK || seen[start] === 1) continue;
    // One patch of one kind, by the map's own neighbours (so across the wrap).
    const patch: number[] = [start];
    seen[start] = 1;
    let enclosed = true;
    let kept = keep.has(start);
    for (let at = 0; at < patch.length; at += 1) {
      const index = patch[at]!;
      let slots = 0;
      for (let slot = index * NEIGHBOUR_SLOTS; slot < (index + 1) * NEIGHBOUR_SLOTS; slot += 1) {
        const next = table[slot]!;
        if (next < 0) break;
        slots += 1;
        const other = ground[next]!;
        if (other === kind) {
          if (seen[next] === 1) continue;
          seen[next] = 1;
          patch.push(next);
          if (keep.has(next)) kept = true;
        } else if (other !== GROUND_LAND) {
          enclosed = false;
        }
      }
      // A hex on the map's north or south edge has fewer neighbours: not enclosed.
      if (slots < NEIGHBOUR_SLOTS) enclosed = false;
    }
    if (kind === GROUND_LAND && patch.length < minIsland && !kept) {
      for (const index of patch) land[index] = 0;
    } else if (kind === GROUND_WATER && enclosed && patch.length < minLake) {
      for (const index of patch) land[index] = 1;
    }
  }
  return { explored, land };
}

/**
 * The outline of a set of hexes as closed loops, in chart units.
 *
 * Marching triangles on the hex centres: the centres of three neighbouring
 * hexes make a triangle, and where a triangle has hexes inside and outside, the
 * outline crosses it between the middles of its two mixed edges. That cuts
 * every hex corner off, so the outline has none of the scalloped edge a
 * hex-by-hex drawing has. A ring of outside hexes is assumed round the chart,
 * so every loop closes. The lattice is laid out in chart columns from the seam,
 * so no loop is drawn across it.
 */
export function contourLoops(
  width: number,
  height: number,
  seam: number,
  inside: (index: number) => boolean,
): ChartPoint[][] {
  const span = width + 2;
  const value = (row: number, col: number): number => {
    if (row < 0 || row >= height || col < 0 || col >= width) return 0;
    return inside(row * width + ((col + seam) % width)) ? 1 : 0;
  };
  const vertex = (row: number, col: number): number => (row + 1) * span + (col + 1);
  const place = (id: number): ChartPoint => {
    const row = Math.floor(id / span) - 1;
    const col = (id % span) - 1;
    return { x: col + (row & 1) * 0.5 + 0.5, y: row * HEX_ROW + 0.5 };
  };
  const limit = span * (height + 2);
  const edgeKey = (a: number, b: number): number => (a < b ? a * limit + b : b * limit + a);
  const links = new Map<number, number[]>();
  const ends = new Map<number, [number, number]>();
  const link = (a: number, b: number): void => {
    links.set(a, [...(links.get(a) ?? []), b]);
    links.set(b, [...(links.get(b) ?? []), a]);
  };
  const triangle = (p: [number, number], q: [number, number], r: [number, number]): void => {
    const corners = [p, q, r];
    const values = corners.map(([row, col]) => value(row, col));
    if (values[0] === values[1] && values[1] === values[2]) return;
    const crossed: number[] = [];
    for (const [i, j] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ] as const) {
      if (values[i] === values[j]) continue;
      const a = vertex(corners[i]![0], corners[i]![1]);
      const b = vertex(corners[j]![0], corners[j]![1]);
      const key = edgeKey(a, b);
      ends.set(key, [a, b]);
      crossed.push(key);
    }
    if (crossed.length === 2) link(crossed[0]!, crossed[1]!);
  };
  for (let row = -1; row < height; row += 1) {
    for (let col = -1; col < width; col += 1) {
      if ((row & 1) === 0) {
        triangle([row, col], [row, col + 1], [row + 1, col]);
        triangle([row, col + 1], [row + 1, col], [row + 1, col + 1]);
      } else {
        triangle([row, col], [row + 1, col], [row + 1, col + 1]);
        triangle([row, col], [row, col + 1], [row + 1, col + 1]);
      }
    }
  }
  const midpoint = (key: number): ChartPoint => {
    const [a, b] = ends.get(key)!;
    const pa = place(a);
    const pb = place(b);
    return { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
  };
  const loops: ChartPoint[][] = [];
  const done = new Set<number>();
  // Keys in ascending order, so the loops are drawn in an order that is a fact
  // about the ground rather than about a map's insertion order.
  for (const start of [...links.keys()].sort((a, b) => a - b)) {
    if (done.has(start)) continue;
    const loop: ChartPoint[] = [];
    let previous = -1;
    let current = start;
    while (!done.has(current)) {
      done.add(current);
      loop.push(midpoint(current));
      const next = (links.get(current) ?? []).find((key) => key !== previous && !done.has(key));
      if (next === undefined) break;
      previous = current;
      current = next;
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/**
 * Rounds a closed loop: a few passes that pull each point toward its two
 * neighbours (which irons out the zigzag of a hex lattice), then corner
 * cutting (Chaikin), which rounds what is left.
 */
export function smoothLoop(points: readonly ChartPoint[], relax = 2, cuts = 2): ChartPoint[] {
  let loop = [...points];
  for (let pass = 0; pass < relax; pass += 1) {
    loop = loop.map((point, at) => {
      const before = loop[(at - 1 + loop.length) % loop.length]!;
      const after = loop[(at + 1) % loop.length]!;
      return { x: point.x * 0.5 + (before.x + after.x) * 0.25, y: point.y * 0.5 + (before.y + after.y) * 0.25 };
    });
  }
  for (let pass = 0; pass < cuts; pass += 1) {
    const next: ChartPoint[] = [];
    for (let at = 0; at < loop.length; at += 1) {
      const a = loop[at]!;
      const b = loop[(at + 1) % loop.length]!;
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    loop = next;
  }
  return loop;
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
  kind: 'laid' | 'paving' | 'sea' | 'pick' | 'pick-sea' | 'pick-pave' | 'spoke';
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

export function createCaravanChart(options: ChartOptions): CaravanChart {
  const root = div('cc-chart');
  root.tabIndex = 0;
  root.setAttribute('role', 'group');
  root.setAttribute(
    'aria-label',
    'Chart of your towns and the towns you know. Plus and minus zoom, zero fits, the arrows move the chart.',
  );

  const svg = svgNode('svg', 'cc-svg');
  svg.setAttribute('aria-hidden', 'true');
  const world = svgNode('g', 'cc-world');
  const groundLayer = svgNode('g', 'cc-ground');
  const roadLayer = svgNode('path', 'cc-road');
  const lineLayer = svgNode('g', 'cc-lines');
  world.append(groundLayer, roadLayer, lineLayer);
  svg.append(world);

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
  compass.style.setProperty('--cc-star', `url("${cornerStarDataUri()}")`);
  compass.append(div('cc-compass-star'), div('cc-compass-n', 'N'));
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
  key.innerHTML =
    '<span><i class="k-mine"></i>your town</span><span><i class="k-other"></i>foreign town</span>' +
    '<span><i class="k-seen"></i>last seen</span><span><i class="k-road"></i>road</span>' +
    '<span><i class="k-rt"></i>route</span><span><i class="k-paving"></i>route, still paving</span>' +
    '<span><i class="k-sea"></i>sea route</span>';

  const probeSmall = div('cc-name cc-probe', 'M');
  const probeLarge = div('cc-name is-big cc-probe', 'M');
  probeSmall.setAttribute('aria-hidden', 'true');
  probeLarge.setAttribute('aria-hidden', 'true');

  root.append(svg, marks, labels, note, corner, keyToggle, key, probeSmall, probeLarge);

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
    return true;
  }

  function applyView(): void {
    world.setAttribute('transform', `matrix(${view.k} 0 0 ${view.k} ${view.tx} ${view.ty})`);
    root.style.setProperty('--cc-k', String(view.k));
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

  function setView(next: ChartView, byPlayer: boolean): void {
    if (byPlayer) {
      stopMotion();
      moved = true;
    }
    view = next;
    applyView();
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
      const e = 1 - (1 - t) ** 3;
      const k = from.k * (target.k / from.k) ** e;
      const x = a.x + (b.x - a.x) * e;
      const y = a.y + (b.y - a.y) * e;
      view = t < 1 ? { k, tx: cx - x * k, ty: cy - y * k } : target;
      applyView();
      motion = t < 1 ? window.requestAnimationFrame(step) : 0;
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
    const calm = calmGround(map, ground, junctions);
    const smooth = (inside: Uint8Array): string =>
      loopsPath(
        contourLoops(map!.width, map!.height, seam, (index) => inside[index] === 1).map((loop) =>
          smoothLoop(loop),
        ),
      );
    const explored = smooth(calm.explored);
    const land = smooth(calm.land);
    const w = map.width + 4;
    const h = map.height * HEX_ROW + 4;
    // Bottom to top: the explored water as one flat tone; the coast line round
    // the land; the unexplored ground over the coast's outer half wherever the
    // land meets ground the seat has not seen; then the land. So the coast is
    // drawn only where explored land meets explored water.
    groundLayer.innerHTML =
      `<path class="cc-water" fill-rule="evenodd" d="${explored}"/>` +
      `<path class="cc-coast" d="${land}"/>` +
      `<path class="cc-blank" fill-rule="evenodd" d="M-4 -4H${w}V${h}H-4Z${explored}"/>` +
      `<path class="cc-land" fill-rule="evenodd" d="${land}"/>`;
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
      mark.style.setProperty('--cc-ink', inkOf(state, town.ownerId));
      const dot = document.createElement('span');
      dot.className = 'cc-dot';
      if (town.capital && town.mine) {
        // A capital carries its owner's charge on a parchment canton, never
        // straight in the seat's ink (CLAUDE.md, heraldry).
        const owner = playerById(state, town.ownerId);
        const canton = document.createElement('span');
        canton.className = 'cc-canton';
        canton.style.setProperty(
          '--cc-charge',
          `url("${heraldryMarkDataUri(heraldryFor(town.ownerId, owner?.charge, owner?.leader))}")`,
        );
        dot.append(canton);
      }
      mark.append(dot);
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

  /** The names: by importance, then by zoom, then by room. */
  function drawLabels(): void {
    if (map === null) return;
    measure();
    // The two sizes of name, read off two hidden probes in the names' own
    // classes, so the estimate of a name's width follows the type scale.
    const small = parseFloat(getComputedStyle(probeSmall).fontSize) || 12;
    const large = parseFloat(getComputedStyle(probeLarge).fontSize) || 13;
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
    const nodes: HTMLElement[] = [];
    for (const label of placed) {
      const ask = byId.get(label.id)!;
      const node = document.createElement('span');
      node.className = classes.get(label.id) ?? 'cc-name';
      node.textContent = ask.text;
      node.style.left = `${Math.round(label.left)}px`;
      node.style.top = `${Math.round(label.top)}px`;
      node.style.width = `${Math.round(ask.width)}px`;
      nodes.push(node);
    }
    labels.replaceChildren(...nodes);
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
    setView({ k: drag.view.k, tx: drag.view.tx + dx, ty: drag.view.ty + dy }, true);
  }

  function onPointerUp(event: PointerEvent): void {
    if (!pointers.delete(event.pointerId)) return;
    if (drag?.dragging === true) swallowClick = true;
    if (pointers.size === 0) {
      drag = null;
      pinch = null;
      root.classList.remove('is-dragging');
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

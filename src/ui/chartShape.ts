/**
 * **The shape of the Caravans chart's land**: shape 4 of the shape study, "the
 * hand-drawn coast" (the user, 2026-11-26: "4 is great"; `docs/flags.md`,
 * "Caravans chart: shape and palette ruled"). The study's code is
 * `caravans-shots/styles/shapes.mjs` in the review folder.
 *
 * How it is made, in order:
 *
 *   1. **A raster.** The explored part of the chart is cut into small cells,
 *      `cells` to a hex width (4 by default: the coarser raster the designer
 *      measured at about 45 ms on the late map). Each cell takes the hex whose
 *      centre is nearest: unexplored, water or land, and the owner shown.
 *   2. **Known ground carried into the unknown.** Each unexplored cell within
 *      four hexes of explored ground copies the nearest explored cell. So the
 *      coast never turns to follow the edge of the unknown. The unknown is drawn
 *      over that carried ground, so it never shows a hex the seat has not seen.
 *   3. **A blur and a wobble.** Each mask is blurred by about one hex (three box
 *      blurs) and a small value noise at two scales is added. The noise is a
 *      hash of lattice coordinates seeded from the map (`hashSigned`, the
 *      renderer's own hash), so the same state always draws the same coast and
 *      nothing reads the game's randomness (CLAUDE.md hard rule 4).
 *   4. **Guards.** Round every town the chart shows, the coast follows the true
 *      land (lightly blurred) and a small disc is always land; round every road
 *      hex and every hex of a land route, a smaller disc. So a town is clear of
 *      the coast, a road or a route never runs through the sea, and an island
 *      with a town always survives. Round every town a wider disc is always
 *      explored, so no town sits under the unknown.
 *   5. **The outline.** Marching squares at half height, a light simplify
 *      (Douglas-Peucker) and one pass of corner cutting (Chaikin). Patches
 *      smaller than a hex or two go, unless a town stands on one.
 *
 * The same treatment draws the edge of the unknown and the border of each
 * empire's land, so no edge on the chart keeps the "pen tool" look the user
 * disliked. Everything here is pure and returns chart units, where a hex is one
 * unit wide (`chartPoint` in `caravanChart.ts`).
 */

import { hashSigned } from '../render3d/hash';

/** The distance between two rows of hexes, in hex widths. */
const ROW = Math.sqrt(3) / 2;

/** A point in chart units. */
export interface ShapePoint {
  x: number;
  y: number;
}

/** A closed loop of points. */
export type ShapeLoop = ShapePoint[];

export interface ShapeInput {
  /** The map's size in hexes, and the column the chart starts at (`chartSeam`). */
  width: number;
  height: number;
  seam: number;
  /** By tile index: 0 not explored, 1 water, 2 land (`chartGround`). */
  ground: Uint8Array;
  /** By tile index: the seat shown as the owner, or -1. */
  owner: Int32Array;
  /** Every town the chart shows: kept on land, clear of the coast, and out of the unknown. */
  towns: readonly ShapePoint[];
  /** Points of roads and land routes: kept on land. */
  ways: readonly ShapePoint[];
  /** The wobble's seed, from the map. */
  seed: number;
  /** Raster cells to a hex width. */
  cells?: number;
}

export interface ChartShape {
  /** The explored land (and the ground carried into the unknown), even-odd loops. */
  land: ShapeLoop[];
  /** The explored ground; everything outside it is the unknown. */
  known: ShapeLoop[];
  /** Each owner's land, to be clipped to `land`. Owners in ascending order. */
  owners: { owner: number; loops: ShapeLoop[] }[];
}

/** How far known ground is carried into the unknown, in hexes. */
const CARRY = 4;
/** The blur of the land, in hexes, and the two scales of the wobble: wave length, strength, stream. */
const SIGMA = 0.9;
const WOBBLE: readonly [number, number, number][] = [
  [3.4, 0.15, 1],
  [1.2, 0.07, 2],
];

interface Raster {
  W: number;
  H: number;
  N: number;
  R: number;
  x0: number;
  y0: number;
}

function chartXY(width: number, seam: number, col: number, row: number): ShapePoint {
  const shifted = (((col - seam) % width) + width) % width;
  return { x: shifted + (row & 1) * 0.5 + 0.5, y: row * ROW + 0.5 };
}

/** The tile whose centre is nearest a point in chart units, or -1 off the map. */
function tileAt(input: ShapeInput, x: number, y: number): number {
  const { width, height, seam } = input;
  const near = Math.round((y - 0.5) / ROW);
  let best = Infinity;
  let hit = -1;
  for (let row = near - 1; row <= near + 1; row += 1) {
    if (row < 0 || row >= height) continue;
    const centreY = row * ROW + 0.5;
    const guess = Math.round(x - 0.5 - (row & 1) * 0.5);
    for (let col = guess - 1; col <= guess + 1; col += 1) {
      if (col < 0 || col >= width) continue;
      const centreX = col + (row & 1) * 0.5 + 0.5;
      const d = (centreX - x) ** 2 + (centreY - y) ** 2;
      if (d < best) {
        best = d;
        hit = row * width + ((col + seam) % width);
      }
    }
  }
  return hit;
}

/**
 * One box blur along each line of a raster: `n` cells a line, `stride` apart,
 * and `lines` lines `lineStride` apart, with a window of `r` cells each side.
 *
 * The window's sum runs in stretches, so no cell needs a test of whether
 * the window's ends are on the line: at the start only a cell joins, in the
 * middle a cell joins and one leaves, and at the end only a cell leaves. On a
 * line shorter than the window there is also a stretch where neither end is
 * on the line. Each stretch does the same additions in the same order as one
 * loop with the tests would (adding nothing, or taking away nothing, changes
 * no number), so the result is the same to the last bit. Most of the shape's
 * time is spent in these blurs.
 */
function blurLines(
  from: Float32Array,
  to: Float32Array,
  n: number,
  stride: number,
  lines: number,
  lineStride: number,
  r: number,
  inv: number,
): void {
  const joinEnd = Math.min(r, n - r - 1);
  const bothEnd = n - r - 1;
  const leaveStart = Math.max(r, n - r - 1);
  for (let l = 0; l < lines; l += 1) {
    const base = l * lineStride;
    let sum = 0;
    const first = Math.min(r, n - 1);
    for (let k = 0; k <= first; k += 1) sum += from[base + k * stride]!;
    let k = 0;
    // Only a cell joins: the window's left end is still off the line.
    for (; k < joinEnd; k += 1) {
      to[base + k * stride] = sum * inv;
      sum += from[base + (k + r + 1) * stride]!;
    }
    // A short line, wider than the window: neither end is on it.
    for (; k < r && k < n; k += 1) to[base + k * stride] = sum * inv;
    // A cell joins and a cell leaves.
    for (; k < bothEnd; k += 1) {
      to[base + k * stride] = sum * inv;
      sum += from[base + (k + r + 1) * stride]! - from[base + (k - r) * stride]!;
    }
    // Only a cell leaves: the window's right end is off the line.
    for (k = Math.max(k, leaveStart); k < n; k += 1) {
      to[base + k * stride] = sum * inv;
      sum -= from[base + (k - r) * stride]!;
    }
  }
}

/** Three box blurs, close to a Gaussian, linear in the number of cells. */
export function boxBlur(src: Float32Array, W: number, H: number, sigma: number): Float32Array {
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  const a = Float32Array.from(src);
  const b = new Float32Array(src.length);
  const inv = 1 / (2 * r + 1);
  for (let p = 0; p < 3; p += 1) {
    blurLines(a, b, W, 1, H, W, r, inv);
    blurLines(b, a, H, W, W, 1, r, inv);
  }
  return a;
}

/** A field that is 1 within `r` hexes of each point, fading to 0 over a further 0.4. */
function protect(G: Raster, points: readonly ShapePoint[], r: number): Float32Array {
  const f = new Float32Array(G.N);
  const SOFT = 0.4;
  const reach = Math.ceil((r + SOFT) * G.R);
  for (const { x, y } of points) {
    const cx = (x - G.x0) * G.R - 0.5;
    const cy = (y - G.y0) * G.R - 0.5;
    const top = Math.max(0, Math.floor(cy - reach));
    const bottom = Math.min(G.H - 1, Math.ceil(cy + reach));
    const left = Math.max(0, Math.floor(cx - reach));
    const right = Math.min(G.W - 1, Math.ceil(cx + reach));
    for (let py = top; py <= bottom; py += 1) {
      for (let px = left; px <= right; px += 1) {
        const d = Math.hypot(px - cx, py - cy) / G.R;
        const v = d <= r ? 1 : d >= r + SOFT ? 0 : 1 - (d - r) / SOFT;
        if (v > f[py * G.W + px]!) f[py * G.W + px] = v;
      }
    }
  }
  return f;
}

function maxOf(a: Float32Array, b: Float32Array): Float32Array {
  const f = new Float32Array(a.length);
  for (let i = 0; i < a.length; i += 1) f[i] = a[i]! > b[i]! ? a[i]! : b[i]!;
  return f;
}

/** Smooth value noise in [-1, 1] on an integer lattice, hashed with the renderer's own hash. */
export function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hashSigned(ix, iy, seed);
  const b = hashSigned(ix + 1, iy, seed);
  const c = hashSigned(ix, iy + 1, seed);
  const d = hashSigned(ix + 1, iy + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Marching squares at one level, the crossing placed by interpolation. Closed loops in chart units. */
function contour(field: Float32Array, G: Raster, level = 0.5): ShapeLoop[] {
  const { W, H } = G;
  const f = field;
  for (let x = 0; x < W; x += 1) {
    f[x] = 0;
    f[(H - 1) * W + x] = 0;
  }
  for (let y = 0; y < H; y += 1) {
    f[y * W] = 0;
    f[y * W + W - 1] = 0;
  }
  const links = new Map<number, number[]>();
  const link = (a: number, b: number): void => {
    let la = links.get(a);
    if (!la) links.set(a, (la = []));
    la.push(b);
    let lb = links.get(b);
    if (!lb) links.set(b, (lb = []));
    lb.push(a);
  };
  for (let j = 0; j < H - 1; j += 1) {
    for (let i = 0; i < W - 1; i += 1) {
      const a = f[j * W + i]! >= level;
      const b = f[j * W + i + 1]! >= level;
      const c = f[(j + 1) * W + i + 1]! >= level;
      const d = f[(j + 1) * W + i]! >= level;
      if (a === b && b === c && c === d) continue;
      const top = 2 * (j * W + i);
      const left = top + 1;
      const right = 2 * (j * W + i + 1) + 1;
      const bottom = 2 * ((j + 1) * W + i);
      const crossed: number[] = [];
      if (a !== b) crossed.push(top);
      if (b !== c) crossed.push(right);
      if (c !== d) crossed.push(bottom);
      if (d !== a) crossed.push(left);
      if (crossed.length === 2) link(crossed[0]!, crossed[1]!);
      else {
        // A saddle: the centre decides which corners join.
        const centre = (f[j * W + i]! + f[j * W + i + 1]! + f[(j + 1) * W + i + 1]! + f[(j + 1) * W + i]!) / 4 >= level;
        if (centre === a) {
          link(top, right);
          link(bottom, left);
        } else {
          link(top, left);
          link(right, bottom);
        }
      }
    }
  }
  const point = (key: number): ShapePoint => {
    const cell = key >> 1;
    const i = cell % W;
    const j = (cell - i) / W;
    const vertical = key & 1;
    const v1 = f[cell]!;
    const v2 = vertical ? f[cell + W]! : f[cell + 1]!;
    const t = (level - v1) / (v2 - v1);
    return { x: G.x0 + (i + 0.5 + (vertical ? 0 : t)) / G.R, y: G.y0 + (j + 0.5 + (vertical ? t : 0)) / G.R };
  };
  const loops: ShapeLoop[] = [];
  const done = new Set<number>();
  // Ascending keys: the loops come out in an order that is a fact about the field.
  for (const start of [...links.keys()].sort((p, q) => p - q)) {
    if (done.has(start)) continue;
    const loop: ShapeLoop = [];
    let previous = -1;
    let current = start;
    while (!done.has(current)) {
      done.add(current);
      loop.push(point(current));
      const next = links.get(current)!.find((k) => k !== previous && !done.has(k));
      if (next === undefined) break;
      previous = current;
      current = next;
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/** The area a closed loop encloses, in square chart units. */
export function loopArea(loop: readonly ShapePoint[]): number {
  let sum = 0;
  for (let i = 0; i < loop.length; i += 1) {
    const a = loop[i]!;
    const b = loop[(i + 1) % loop.length]!;
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/** Even-odd: is the point inside the loops (a hole counts as outside)? */
export function insideLoops(loops: readonly (readonly ShapePoint[])[], x: number, y: number): boolean {
  let inside = false;
  for (const loop of loops) {
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
      const a = loop[i]!;
      const b = loop[j]!;
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
  }
  return inside;
}

/** Douglas-Peucker on a closed loop. */
function simplify(loop: ShapeLoop, tol: number): ShapeLoop {
  let far = 0;
  let best = -1;
  for (let i = 1; i < loop.length; i += 1) {
    const d = Math.hypot(loop[i]!.x - loop[0]!.x, loop[i]!.y - loop[0]!.y);
    if (d > best) {
      best = d;
      far = i;
    }
  }
  const keep = new Uint8Array(loop.length + 1);
  const ring = [...loop, loop[0]!];
  keep[0] = 1;
  keep[far] = 1;
  keep[loop.length] = 1;
  const stack: [number, number][] = [
    [0, far],
    [far, loop.length],
  ];
  while (stack.length > 0) {
    const [s, e] = stack.pop()!;
    const a = ring[s]!;
    const b = ring[e]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1e-9;
    let worst = 0;
    let at = -1;
    for (let i = s + 1; i < e; i += 1) {
      const d = Math.abs((ring[i]!.x - a.x) * dy - (ring[i]!.y - a.y) * dx) / len;
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > tol) {
      keep[at] = 1;
      stack.push([s, at], [at, e]);
    }
  }
  return loop.filter((_, i) => keep[i] === 1);
}

/** One pass of corner cutting. */
function chaikin(loop: ShapeLoop): ShapeLoop {
  const next: ShapeLoop = [];
  for (let i = 0; i < loop.length; i += 1) {
    const a = loop[i]!;
    const b = loop[(i + 1) % loop.length]!;
    next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
    next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
  }
  return next;
}

/**
 * **The chart's shapes**: the land, the explored ground and each owner's land,
 * as natural outlines. Pure and deterministic: the same input draws the same
 * outlines. See the module's docblock for the method.
 */
export function chartShape(input: ShapeInput): ChartShape {
  const R = input.cells ?? 4;
  const { width, ground, owner } = input;
  // The frame: every explored hex, and a margin.
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let index = 0; index < ground.length; index += 1) {
    if (ground[index] === 0) continue;
    const at = chartXY(width, input.seam, index % width, Math.floor(index / width));
    x0 = Math.min(x0, at.x);
    y0 = Math.min(y0, at.y);
    x1 = Math.max(x1, at.x);
    y1 = Math.max(y1, at.y);
  }
  if (x0 === Infinity) return { land: [], known: [], owners: [] };
  const PAD = CARRY + 2;
  x0 -= PAD;
  y0 -= PAD;
  const W = Math.ceil((x1 + PAD - x0) * R);
  const H = Math.ceil((y1 + PAD - y0) * R);
  const G: Raster = { W, H, N: W * H, R, x0, y0 };

  // 1. The raster: 0 unknown, 1 water, 2 land, and the owner shown.
  const state = new Uint8Array(G.N);
  const owned = new Int32Array(G.N).fill(-1);
  for (let py = 0; py < H; py += 1) {
    const y = y0 + (py + 0.5) / R;
    for (let px = 0; px < W; px += 1) {
      const tile = tileAt(input, x0 + (px + 0.5) / R, y);
      if (tile < 0 || ground[tile] === 0) continue;
      state[py * W + px] = ground[tile]!;
      if (ground[tile] === 2) owned[py * W + px] = owner[tile] ?? -1;
    }
  }
  // 2. Known ground carried into the unknown, nearest cell first.
  const fill = Uint8Array.from(state);
  const fillOwner = Int32Array.from(owned);
  const dist = new Int16Array(G.N).fill(-1);
  const queue = new Int32Array(G.N);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < G.N; i += 1) {
    if (state[i] === 0) continue;
    dist[i] = 0;
    queue[tail++] = i;
  }
  const limit = CARRY * R;
  const reach = (i: number, j: number, d: number): void => {
    if (j < 0 || j >= G.N || dist[j] !== -1) return;
    dist[j] = d + 1;
    fill[j] = fill[i]!;
    fillOwner[j] = fillOwner[i]!;
    queue[tail++] = j;
  };
  while (head < tail) {
    const i = queue[head++]!;
    const d = dist[i]!;
    if (d >= limit) continue;
    const x = i % W;
    // West, east, north, south, in that order.
    reach(i, x > 0 ? i - 1 : -1, d);
    reach(i, x < W - 1 ? i + 1 : -1, d);
    reach(i, i - W, d);
    reach(i, i + W, d);
  }
  const mask = (test: (i: number) => boolean): Float32Array => {
    const f = new Float32Array(G.N);
    for (let i = 0; i < G.N; i += 1) if (test(i)) f[i] = 1;
    return f;
  };
  const land = mask((i) => fill[i] === 2);
  const known = mask((i) => state[i] !== 0);

  // 3 and 4. The guards, the wobble, the fields.
  const zone = maxOf(protect(G, input.towns, 1.5), protect(G, input.ways, 0.8));
  const light = boxBlur(land, W, H, 0.42 * R);
  const guard = maxOf(protect(G, input.towns, 0.66), protect(G, input.ways, 0.32));
  for (let i = 0; i < guard.length; i += 1) {
    const v = light[i]! * zone[i]!;
    if (v > guard[i]!) guard[i] = v;
  }
  const guardKnown = protect(G, input.towns, 1.9);
  const noise = new Float32Array(G.N);
  for (let py = 0; py < H; py += 1) {
    const y = y0 + (py + 0.5) / R;
    for (let px = 0; px < W; px += 1) {
      const x = x0 + (px + 0.5) / R;
      let n = 0;
      for (const [wave, amp, k] of WOBBLE) n += amp * valueNoise(x / wave + k * 17.3, y / wave - k * 9.1, input.seed + k);
      noise[py * W + px] = n;
    }
  }
  const field = (m: Float32Array, extra: Float32Array | null): Float32Array => {
    const f = boxBlur(m, W, H, SIGMA * R);
    for (let i = 0; i < f.length; i += 1) f[i] = f[i]! + noise[i]!;
    return extra ? boxBlur(maxOf(f, extra), W, H, 0.28 * R) : f;
  };

  // 5. The outlines.
  const hasTown = (loop: ShapeLoop): boolean => input.towns.some((town) => insideLoops([loop], town.x, town.y));
  const tidy = (loops: ShapeLoop[], min: number): ShapeLoop[] =>
    loops.filter((loop) => loopArea(loop) >= min || hasTown(loop)).map((loop) => chaikin(simplify(loop, 0.05)));

  const owners: number[] = [];
  for (let i = 0; i < G.N; i += 1) {
    const o = fillOwner[i]!;
    if (o >= 0 && !owners.includes(o)) owners.push(o);
  }
  owners.sort((a, b) => a - b);
  return {
    land: tidy(contour(field(land, guard), G), 1.5),
    known: tidy(contour(field(known, guardKnown), G), 1.5),
    owners: owners.map((id) => ({
      owner: id,
      loops: tidy(contour(field(mask((i) => fillOwner[i] === id && fill[i] === 2), null), G), 4),
    })),
  };
}

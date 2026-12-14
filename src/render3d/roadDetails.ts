import { Color } from 'three';
import type { OrganicRoadStyle } from './paintedGround';

type Point = [number, number];
type Emit = (polygon: Point[], heights: number[], color: Color, tints?: Color[]) => void;
type Path = {
  cell: number;
  index: number;
  deadEnd: boolean;
  firstBridge: boolean;
  lastBridge: boolean;
  curve: Point[];
  normal: Point[];
  line: number[];
  half: number;
  top: number;
  at: (k: number, across: number) => Point;
  groundAt: (p: Point) => number;
};

/** All accent meshes go through the road's existing fog and region batches.
 * Seed by cell and branch so paving never changes on distant road edits. */
export function limestoneDetails(path: Path, quad: Emit): void {
  const { cell, index, deadEnd, firstBridge, lastBridge, curve, normal, line, half, top, at, groundAt } = path;
  const last = curve.length - 1;
  // Low clipped bushes, ochre flints, and broad pavers disappearing into the track.
  let rng = (cell * 79631 + index * 131 + 72391) >>> 0;
  const rnd = () => (rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pick = (colors: string[]) => new Color(colors[Math.floor(rnd() * colors.length)]!);
  const patch = (k: number, offset: number, rx: number, rz: number, h: number, kind: 'stone' | 'bush' | 'paver') => {
    if (k < 1 || k >= last) return;
    const pos = at(k, offset),
      n = normal[k]!,
      on = kind === 'paver',
      bush = kind === 'bush',
      count = on ? 7 : 8;
    const floor = on ? line[k]! + top + 0.001 : groundAt(pos) + 0.002;
    const slope = on
      ? (line[k + 1]! - line[k - 1]!) /
        Math.max(0.00001, Math.hypot(curve[k + 1]![0] - curve[k - 1]![0], curve[k + 1]![1] - curve[k - 1]![1]))
      : 0;
    const turn = rnd() * 0.89;
    const points: Point[] = [],
      heights: number[] = [];
    for (let j = 0; j < count; j++) {
      const a = turn + (Math.PI * 2 * (j + rnd() * 0.24)) / count,
        radius = 0.77 + rnd() * 0.45;
      const along = rx * radius * Math.cos(a),
        out = rz * radius * Math.sin(a);
      points.push([n[1] * along + n[0] * out, -n[0] * along + n[1] * out]);
      heights.push(slope * along);
    }
    const ring = (scale: number): Point[] => points.map(([u, v]) => [pos[0] + scale * u, pos[1] + scale * v]);
    const bottom = ring(1.05),
      shoulder = ring(bush ? 0.98 : 1),
      cap = ring(bush ? 0.48 : on ? 0.88 : 0.65);
    const baseColor = bush ? pick(['#345e39', '#3c653b', '#446239']) : new Color(on ? '#cdb282' : '#977a59');
    const topColor = bush
      ? pick(['#94a841', '#9fa43c', '#779644'])
      : on
        ? pick(['#c3ac8b', '#d2ae82', '#e3c79f', '#e7d5b0'])
        : pick(['#e2ceac', '#c3b18f', '#b5aa92']);
    const shade = baseColor.clone().lerp(topColor, 0.63);
    const sides = (a: Point[], b: Point[], h1: number, h2: number, color: Color) => {
      for (let j = 0; j < count; j++) {
        const l = (j + 1) % count;
        quad(
          [a[j]!, a[l]!, b[l]!, b[j]!],
          [h1 + heights[j]!, h1 + heights[l]!, h2 + heights[l]!, h2 + heights[j]!],
          color,
          bush
            ? a === bottom
              ? [baseColor, baseColor, shade, shade]
              : [shade, shade, topColor, topColor]
            : undefined,
        );
      }
    };
    if (!on) sides(bottom, shoulder, floor - 0.018, floor + h * 0.42, baseColor);
    sides(on ? bottom : shoulder, cap, floor + h * (on ? -0.03 : 0.42), floor + h, on ? baseColor : shade);
    quad(
      cap,
      heights.map((v) => floor + h + v),
      topColor,
    );
  };
  if (index === 0 && last >= 18 && !deadEnd) {
    const k = Math.floor((0.22 + 0.56 * rnd()) * last);
    const edge = rnd() < 0.5 ? -1 : 1;
    if (rnd() < 0.68) {
      const x = edge * (half * 0.84 + 0.06);
      patch(k, x, 0.118, 0.097, 0.142, 'bush');
      patch(k + 3, x * 0.86, 0.089, 0.07, 0.087, 'bush');
      patch(k - 2, x * 1.16, 0.08, 0.068, 0.079, 'bush');
      if (rnd() < 0.42) patch(k + 5, x * 0.75, 0.055, 0.041, 0.043, 'stone');
    } else {
      patch(k, edge * (half + 0.015), 0.07, 0.064, 0.081, 'stone');
      patch(k + 3, edge * (half - 0.013), 0.042, 0.041, 0.043, 'stone');
    }
  }
  if ((firstBridge || lastBridge || (index === 0 && !deadEnd && rnd() < 0.39)) && last >= 12) {
    const k0 = firstBridge ? 3 : lastBridge ? last - 3 : Math.round((0.23 + 0.5 * rnd()) * last);
    const direction = k0 > last * 0.5 ? -1 : 1;
    let k = k0;
    const reps = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < reps; i++) {
      if (k >= last - 1 || k < 2) break;
      const side = i % 2 ? 1 : -1;
      patch(
        k,
        side * (0.008 + 0.04 * rnd()),
        0.041 + rnd() * 0.038,
        0.043 + 0.036 * rnd(),
        0.004 + 0.003 * rnd(),
        'paver',
      );
      if (rnd() < 0.48) patch(k + 1, -side * 0.067, 0.037, 0.026, 0.004, 'paver');
      const p = curve[k]!,
        dist = 0.106 + rnd() * 0.069;
      do {
        k += direction;
      } while (k > 0 && k < last && Math.hypot(curve[k]![0] - p[0], curve[k]![1] - p[1]) < dist);
    }
  }
}

type Span = { from: Point; join: Point; heading: Point; ground: number };

/** One bank to the shared fog boundary. Only the two landward corners get posts. */
export function timberBridge(
  { from, join, heading: [dx, dz], ground }: Span,
  style: OrganicRoadStyle,
  emit: Emit,
): void {
  const nx = -dz,
    nz = dx;
  const span = Math.hypot(join[0] - from[0], join[1] - from[1]);
  const deck = ground + style.bridgeHeight;
  const rail = style.bridgeWidth / 2 - style.railWidth / 2;
  const pt = (u: number, x: number): Point => [from[0] + dx * u + nx * x, from[1] + dz * u + nz * x];
  const rect = (a: number, b: number, o: number, r: number): Point[] => [
    pt(a, o - r),
    pt(b, o - r),
    pt(b, o + r),
    pt(a, o + r),
  ];
  const top = (pts: Point[], y: number, tint: string) => emit(pts, [y, y, y, y], new Color(tint));
  const beam = (points: Point[], lo: number, hi: number, tint: string, cap: string = tint, post = false) => {
    const shade = new Color(tint);
    for (let j = 0; j < 4; j++) {
      if (!post && j === 1) continue;
      const p = points[j]!,
        q = points[(j + 1) % 4]!;
      emit([p, q, q, p], [lo, lo, hi, hi], shade);
      emit([q, p, p, q], [lo, lo, hi, hi], shade);
    }
    // The brush blends over the ground. Paint the lit cap over both side faces.
    top(points, hi, cap);
  };
  beam(rect(0, span, 0, style.bridgeWidth / 2), ground - 0.06, deck, style.bridge);
  const plankCount = Math.max(1, Math.round(span / 0.064));
  const timbers = ['#b4794f', '#c79155', '#b88656'];
  for (let j = 0; j < plankCount; j++) {
    const u = (j * span) / plankCount,
      v = ((j + 1) * span) / plankCount;
    top(rect(u + 0.002, v - 0.002, 0, rail), deck + 0.002, timbers[j % timbers.length]!);
    top(rect(u + 0.002, u + 0.009, 0, rail), deck + 0.003, '#ddb579');
  }
  for (const side of [-1, 1]) {
    const o = side * rail;
    beam(rect(0, span, o, style.railWidth / 2), deck, deck + style.railHeight, style.rail, '#95613b');
    beam(rect(0.001, 0.043, o, 0.023), deck - 0.035, deck + style.railHeight + 0.026, '#794937', '#dcb379', true);
  }
}

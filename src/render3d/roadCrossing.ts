import type { Tile } from '../sim/map';
// @ts-expect-error The terrain sampler is plain JavaScript.
import { surfaceHeight } from '../terrainStudy/surface.js';

type Point = [number, number];
type Bank = Tile & { riverCarve?: { segments: Float32Array; bank: number } };
type Size = { bridgeWidth: number; bridgeLength: number };

/**
 * The game crosses a hex edge, but the painted channel can meander to either
 * side of it. Measure the river under the centre and both rails of the bridge.
 * Work in tile-local coordinates so the same calculation spans world wrap.
 */
export function fitCrossing(tile: Bank, other: Bank, here: Point, there: Point, dx: number, dz: number, style: Size) {
  const half = style.bridgeLength / 2;
  let near = half, far = half;
  const carve = tile.riverCarve;
  if (carve) {
    const s = carve.segments;
    let left = Infinity, right = -Infinity;
    for (const across of [-style.bridgeWidth / 2, 0, style.bridgeWidth / 2]) {
      // At a fork use the channel nearest this crossing, not the next bend.
      let best = .38, hit = 0, radius = 0;
      for (let i = 0; i < s.length; i += 8) {
        const x = s[i]! - here[0], z = s[i + 1]! - here[1];
        const vx = s[i + 4]! - s[i]!, vz = s[i + 5]! - s[i + 1]!;
        const run = dx * vz - dz * vx;
        if (Math.abs(run) < 1e-8) continue;
        const t = (across + dz * x - dx * z) / run;
        if (t < 0 || t > 1) continue;
        const u = dx * (x + t * vx) + dz * (z + t * vz);
        if (Math.abs(u) >= best) continue;
        best = Math.abs(u);
        hit = u;
        const width = s[i + 2]! + t * (s[i + 6]! - s[i + 2]!);
        radius = (width + carve.bank) * Math.min(1.6, Math.hypot(vx, vz) / Math.abs(run));
      }
      if (radius > 0) {
        left = Math.min(left, hit - radius);
        right = Math.max(right, hit + radius);
      }
    }
    if (left < right) {
      const margin = Math.max(.018, half - (right - left) / 2);
      // Keep the fog split on the edge and leave room for a bend in each hex.
      near = Math.max(.05, Math.min(.43, margin - left));
      far = Math.max(.05, Math.min(.43, margin + right));
    }
  }
  const ground = Math.max(
    surfaceHeight(tile, here[0] - dx * near, here[1] - dz * near) as number,
    surfaceHeight(other, there[0] + dx * far, there[1] + dz * far) as number,
  );
  return { near, far, ground };
}

/** Fade the lateral wander out before the planks, including at a bend. */
export function meetDeck(points: Point[], at: Point, inward: Point, reverse: boolean): void {
  const [x, z] = inward;
  points[reverse ? points.length - 1 : 0] = at;
  for (let k = 1; k < points.length / 2; k++) {
    const i = reverse ? points.length - 1 - k : k;
    const p = points[i]!;
    const distance = Math.hypot(p[0] - at[0], p[1] - at[1]);
    if (distance >= .42) break;
    const t = Math.min(1, Math.max(distance / .42, 2 * k / (points.length - 1)));
    const blend = t * t * (3 - 2 * t);
    const a = at[0] + x * distance, b = at[1] + z * distance;
    points[i] = [a + blend * (p[0] - a), b + blend * (p[1] - b)];
  }
}

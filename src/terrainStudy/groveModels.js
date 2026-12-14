import * as T from 'three';
import { indexGeometry } from './indexGeometry.js';

// Use the five existing tree slots. Each sculpt is shared by all instances,
// including its coarse version, which keeps the same branches and silhouette.
export const groveNames = ['oak', 'pear', 'rain-tree', 'fir', 'palm'];
export const winterNames = ['snow-fir', 'winter-fir'];
const tau = 2 * Math.PI;
const { cos, sin } = Math;

export function groveModel(name, coarse = false) {
  const positions = [],
    colors = [],
    weights = [],
    uv = [];
  const normals = [];
  function vertex(p, color, weight, normal) {
    positions.push(...p);
    colors.push(color.r, color.g, color.b);
    weights.push(weight);
    normals.push(normal.x, normal.y, normal.z);
    uv.push((p[0] + p[2] * 0.61) * 0.45, (p[1] + p[2] * 0.37) * 0.45);
  }
  function face(a, b, c, color, leaf = 1) {
    const normal = T.Triangle.getNormal(
      new T.Vector3(...a),
      new T.Vector3(...b),
      new T.Vector3(...c),
      new T.Vector3(),
    );
    for (const p of [a, b, c]) vertex(p, color, leaf, normal);
  }
  function branch(start, end, base, tip, bark = '#805339') {
    const n = coarse ? 4 : 6;
    const ring = (p, r, i) => [p[0] + r * cos((i * tau) / n), p[1], p[2] + r * sin((i * tau) / n)];
    for (let i = 0; i < n; i++) {
      const a = ring(start, base, i),
        b = ring(start, base, i + 1),
        c = ring(end, tip, i),
        d = ring(end, tip, i + 1);
      const paint = new T.Color(bark).multiplyScalar(0.95 + 0.16 * cos(3 * i));
      face(a, c, b, paint, 0);
      face(b, c, d, paint, 0);
    }
  }
  // A single brush of colour runs across each lobe. Its ellipsoid
  // normals are independent of the triangle count at each zoom level.
  function crown(x, y, z, rx, h, rz, phase, palette, tip = 0) {
    const n = coarse ? 6 : 8;
    const [shade, mid, sun] = palette.map((color) => new T.Color(color));
    function point(a, radius, rise) {
      const radiusJitter = 1 + 0.085 * sin(3 * a + phase) + 0.046 * cos(5 * a + 2 * rise);
      const u = cos(a) * radius * radiusJitter,
        v = sin(a) * radius * radiusJitter;
      const t = rise + radius * (0.071 * sin(2 * a + phase) + 0.048 * cos(5 * a + phase));
      const pos = [x + rx * (u + 0.1 * t), y + h * t, z + rz * (v - 0.08 * t)];
      const normal = new T.Vector3(u, (t - 0.13) * (h > 2 * rx ? 0.65 : 1.36), v).normalize();
      const level = t * 0.74 + 0.36 + 0.086 * sin(phase + 3 * a) * radius;
      const paint =
        level < 0.54
          ? shade.clone().lerp(mid, Math.max(0, level + 0.12) / 0.66)
          : mid.clone().lerp(sun, Math.min(1, (level - 0.54) * 1.9));
      return { pos, normal, paint };
    }
    function ring(rise, radius, offset) {
      return Array.from({ length: n }, (_, i) => point(phase + (i * tau) / n + offset, radius, rise));
    }
    function leaf(...vertices) {
      for (const { pos, normal, paint } of vertices) vertex(pos, paint, 1, normal);
    }
    const floor = point(0, 0, -0.68),
      peak = point(0, 0, 1);
    // Small offsets keep a second lobe from forming a horizontal seam.
    const rows = coarse
      ? [ring(-0.16, 0.95, 0), ring(0.56, 0.81 - tip * 0.2, 0.28)]
      : [ring(-0.35, 0.795, 0), ring(0.13, 1, 0.26), ring(0.704, 0.71 - tip * 0.27, 0.48)];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      leaf(rows[0][i], rows[0][j], floor);
      for (let k = 1; k < rows.length; k++) {
        const lower = rows[k - 1],
          upper = rows[k];
        leaf(lower[i], upper[i], lower[j]);
        leaf(lower[j], upper[i], upper[j]);
      }
      leaf(rows.at(-1)[i], peak, rows.at(-1)[j]);
    }
  }
  function hardwood() {
    const rain = name === 'rain-tree',
      tall = name === 'pear';
    const low = rain
      ? ['#366446', '#43855a', '#76a759']
      : tall
        ? ['#657737', '#8d9d40', '#b1b953']
        : ['#4f7137', '#74943d', '#95b04c'];
    const high = rain
      ? ['#42764c', '#61a051', '#92ba54']
      : tall
        ? ['#78832d', '#a4b442', '#c4c85d']
        : ['#608534', '#86a640', '#afbe57'];
    const stem = rain ? 0.66 : 0.52;
    branch([0, -0.03, 0], [0.04, stem + 0.44, -0.017], rain ? 0.117 : 0.104, 0.046, '#955834');
    const count = tall ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const a = 0.38 + (i * tau) / count,
        r = rain ? 0.37 : tall ? 0.186 : 0.293;
      const x = r * cos(a),
        z = r * sin(a),
        y = stem + 0.18 + i * (tall ? 0.163 : 0.079);
      branch([0.019, stem - 0.12, 0], [x, y + 0.08, z], 0.062, 0.029, '#995e35');
      const w = (rain ? 0.449 : tall ? 0.32 : 0.385) * (1 + 0.092 * cos(2 * a));
      crown(x, y, z, w, rain ? 0.34 : tall ? 0.48 : 0.424, w * 0.94, a, low);
    }
    const w = rain ? 0.543 : tall ? 0.391 : 0.446;
    crown(
      -0.078,
      rain ? 1.18 : tall ? 1.076 : 1.015,
      -0.082,
      w,
      rain ? 0.38 : tall ? 0.62 : 0.49,
      w * 0.94,
      2.77,
      high,
      tall ? 0.38 : 0,
    );
  }
  function fir() {
    // Narrow, overlapping sprays retain the dark evergreen spire.
    branch([0, -0.025, 0], [0.008, 0.69, 0], 0.076, 0.037);
    const low = ['#395738', '#537432', '#6c8632'];
    const high = ['#415c32', '#648231', '#8ba348'];
    crown(-0.042, 0.609, 0.012, 0.266, 0.658, 0.248, 0.8, low, 0.55);
    crown(0.053, 0.882, -0.018, 0.235, 0.778, 0.207, 2.4, ['#375f3f', '#4c7537', '#708d39'], 0.41);
    crown(-0.036, 1.143, 0.005, 0.187, 0.79, 0.179, 4.82, high, 1.14);
  }
  function winterFir() {
    branch([0, -0.02, 0], [0, 0.73, 0], 0.078, 0.053);
    const n = coarse ? 7 : 11;
    for (let tier = 0; tier < 3; tier++) {
      const y = 0.36 + tier * 0.34,
        r = 0.485 - tier * 0.094;
      const tint = new T.Color(['#266247', '#387e49', '#66a046'][tier]);
      const edge = Array.from({ length: n }, (_, i) => {
        const a = (tau * i) / n + tier,
          w = r * (1 + 0.09 * sin(i * 4 + tier));
        return [cos(a) * w, y + 0.055 * cos(3 * i + tier), sin(a) * w];
      });
      for (let i = 0; i < n; i++) {
        const a = edge[i],
          b = edge[(i + 1) % n];
        face(a, b, [0, y - 0.08, 0], tint.clone().multiplyScalar(0.5));
        const top = [0.01, y + (tier === 2 ? 0.76 : 0.61), 0];
        const hue = tint.clone().multiplyScalar(0.92 + 0.19 * cos(i * 2.2 + tier));
        if (name === 'snow-fir' && tier > 0) {
          const cap = (p) =>
            p.map((v, k) => v + (top[k] - v) * ((tier === 2 ? 0.19 : 0.42) + 0.09 * sin(p[0] * 24)));
          const left = cap(a),
            right = cap(b);
          face(a, left, b, hue);
          face(b, left, right, hue);
          face(left, top, right, new T.Color(tier === 2 ? '#dfeae8' : '#b5d1dc'), 0);
        } else face(a, top, b, hue);
      }
    }
  }
  function palm() {
    const elbow = [0.143, 0.63, 0.024],
      tip = [0.16, 1.22, 0.038];
    branch([0, -0.02, 0], elbow, 0.082, 0.056, '#966134');
    branch(elbow, tip, 0.056, 0.038, '#af7944');
    // Fold each leaf on its midrib. The lower fronds curl back down, while
    // the smaller, brighter central fans are still reaching up.
    const count = coarse ? 7 : 10;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        up = i >= count - 3,
        reach = up ? 0.5 : 0.79 + 0.065 * sin(i * 2);
      const point = (d, w, h) => [
        tip[0] + cos(a) * d * reach - sin(a) * w,
        tip[1] + h,
        tip[2] + sin(a) * d * reach + cos(a) * w,
      ];
      const tint = new T.Color(up ? '#a8b94a' : ['#41865a', '#719f40', '#5a9343'][i % 3]);
      const rise = up ? 0.39 : 0.18 + 0.068 * cos(i * 4);
      const ridge = point(0.43, 0, rise),
        end = point(1, 0, up ? 0.227 : -0.268 + 0.092 * sin(i * 5));
      for (const side of [-1, 1]) {
        const inner = point(0.39, side * 0.132, rise - 0.063),
          outer = point(0.75, side * 0.116, rise - (up ? 0.064 : 0.164));
        const paint = tint.clone().multiplyScalar(side === 1 ? 0.86 : 1.08);
        function blade(p, q, r) {
          if (side < 0) face(p, q, r, paint);
          else face(p, r, q, paint);
        }
        blade(tip, ridge, inner);
        blade(ridge, outer, inner);
        blade(ridge, end, outer);
        if (!coarse) blade(tip, inner, point(0.16, side * 0.09, rise * 0.44 - 0.053));
      }
    }
  }
  if (name === 'palm') palm();
  else if (winterNames.includes(name)) winterFir();
  else if (name === 'fir') fir();
  else hardwood();
  const g = new T.BufferGeometry();
  for (const [key, buffer, size] of [
    ['position', positions, 3],
    ['color', colors, 3],
    ['canopyWeight', weights, 1],
    ['uv', uv, 2],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(buffer, size));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  return indexGeometry(g);
}

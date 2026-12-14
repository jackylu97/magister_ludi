import * as T from 'three';
import { indexGeometry } from './indexGeometry.js';

// Use the five existing tree slots. Each sculpt is shared by all instances,
// including its coarse version, which keeps the same branches and silhouette.
export const groveNames = ['oak', 'pear', 'rain-tree', 'fir', 'palm'];
const tau = 2 * Math.PI;
const { cos, sin } = Math;

export function groveModel(name, coarse = false) {
  const positions = [],
    colors = [],
    weights = [],
    uv = [];
  function face(a, b, c, color, leaf = 1) {
    for (const p of [a, b, c]) {
      positions.push(...p);
      colors.push(color.r, color.g, color.b);
      weights.push(leaf);
      uv.push((p[0] + p[2] * 0.61) * 0.45, (p[1] + p[2] * 0.37) * 0.45);
    }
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
  // Broad patches of ochre light above cool green skirts. Vary the height
  // and width at each corner so that the layers don't form concentric bands.
  function crown(x, y, z, rx, h, rz, phase, palette) {
    const n = coarse ? 6 : 9;
    const floor = [x, y - 0.58 * h, z],
      top = [x + 0.12 * rx, y + h, z - 0.08 * rz];
    const [shadow, mid, light] = palette.map((c) => new T.Color(c));
    function ring(scale, rise, twist) {
      return Array.from({ length: n }, (_, i) => {
        const a = phase + (tau * i) / n + twist,
          r = scale * (1 + 0.1 * sin(3 * a + phase) + 0.06 * cos(5 * a));
        return [
          x + rx * r * cos(a),
          y + h * (rise + 0.14 * sin(2 * a + phase) + 0.09 * cos(i * 3)),
          z + rz * r * sin(a),
        ];
      });
    }
    const bottom = ring(1, 0, 0),
      rim = ring(0.76, 0.65, 0.16);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        a = bottom[i],
        b = bottom[j],
        c = rim[i],
        d = rim[j];
      const sun = 0.5 + 0.5 * sin(i * 3 + phase);
      face(a, b, floor, shadow);
      face(a, c, b, mid.clone().lerp(shadow, 0.08 + 0.34 * sun));
      face(b, c, d, mid.clone().lerp(light, 0.09 + 0.32 * sun));
      face(c, top, d, light.clone().lerp(mid, 0.36 * sun));
    }
  }
  function hardwood() {
    const rain = name === 'rain-tree',
      tall = name === 'pear';
    const low = rain
      ? ['#22583f', '#31815c', '#6ca95f']
      : tall
        ? ['#466533', '#779733', '#b6bf5a']
        : ['#346336', '#6b9539', '#9ebc48'];
    const high = rain
      ? ['#2d7345', '#4b9953', '#8db947']
      : tall
        ? ['#627d26', '#a4ba38', '#bdc853']
        : ['#517b30', '#8cac38', '#c3d05a'];
    const stem = rain ? 0.68 : 0.51;
    branch([0, -0.03, 0], [0.023, stem + 0.38, -0.02], rain ? 0.104 : 0.087, 0.045);
    const count = tall ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const a = 0.38 + (i * tau) / count,
        r = rain ? 0.37 : tall ? 0.21 : 0.29;
      const x = r * cos(a),
        z = r * sin(a),
        y = stem + 0.15 + i * 0.1;
      branch([0.012, stem - 0.16, 0], [x, y + 0.07, z], 0.049, 0.029);
      const w = rain ? 0.43 : tall ? 0.29 : 0.365;
      crown(x, y, z, w, rain ? 0.295 : tall ? 0.485 : 0.365, w * 0.93, a, low);
    }
    const w = rain ? 0.544 : tall ? 0.385 : 0.455;
    crown(
      -0.047,
      rain ? 1.23 : tall ? 1.105 : 1.02,
      -0.031,
      w,
      rain ? 0.332 : tall ? 0.56 : 0.463,
      w * 0.91,
      2.77,
      high,
    );
  }
  function fir() {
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
      const tint = new T.Color(up ? '#99b935' : ['#33874e', '#659f33', '#489743'][i % 3]);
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
  else if (name === 'fir' || name === 'snow-fir') fir();
  else hardwood();
  const g = new T.BufferGeometry();
  for (const [key, buffer, size] of [
    ['position', positions, 3],
    ['color', colors, 3],
    ['canopyWeight', weights, 1],
    ['uv', uv, 2],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(buffer, size));
  g.computeVertexNormals();
  return indexGeometry(g);
}

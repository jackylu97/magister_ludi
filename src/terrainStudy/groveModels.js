import * as T from 'three';
import { indexGeometry } from './indexGeometry.js';

// Use the five existing tree slots. Each sculpt is shared by all instances,
// including its coarse version, which keeps the same branches and silhouette.
export const groveNames = ['oak', 'pear', 'rain-tree', 'fir', 'palm'];
export const extraBroadleaves = ['birch', 'banana', 'kapok'];
export const winterNames = ['snow-fir', 'winter-fir'];
const tau = 2 * Math.PI;
const { cos, sin } = Math;
// Height and radius of the rings around a lobe, from bottom to top.
const shortProfile = [[-0.23, 0.978], [0.59, 0.867]];
const middleProfile = [[-0.43, 0.855], [0.23, 0.994], [0.77, 0.649]];
const fullProfile = [[-0.552, 0.73], [-0.023, 1], [0.509, 0.892], [0.876, 0.506]];

export function groveModel(name, coarse = false) {
  const positions = [],
    colors = [],
    weights = [],
    uv = [];
  const normals = [],
    crownShape = [];
  const center =
    { oak: 0.96, pear: 1.01, birch: 1.16, fir: 0.98, 'rain-tree': 0.98, kapok: 1.32, palm: 1.24, banana: 0.67 }[
      name
    ] ?? 1;
  const leafWeight = winterNames.includes(name) ? 0 : name === 'palm' || name === 'banana' ? 0.29 : 1;
  function vertex(p, color, weight, normal) {
    positions.push(...p);
    colors.push(color.r, color.g, color.b);
    weights.push(weight);
    crownShape.push(center, weight * leafWeight);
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
    const n = winterNames.includes(name) ? (coarse ? 4 : 6) : coarse ? 3 : 5;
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
  // A crown has a wide belly and a rolled top. Spend the vertices on the
  // outline, so the lit surface can stay quiet even at the closest zoom.
  function crown(x, y, z, rx, h, rz, phase, hue, taper = 0) {
    const small = Math.max(rx, rz) < 0.39;
    const n = coarse ? (small ? 6 : 7) : small ? 8 : 10;
    const paint = new T.Color(hue);
    function point(a, radius, rise) {
      const bulge = 1 + 0.036 * sin(3 * a + phase) + 0.016 * cos(5 * a + 2 * rise);
      const u = cos(a) * radius,
        v = sin(a) * radius;
      const t = rise + radius * (0.03 * sin(2 * a + phase) + 0.018 * cos(4 * a + phase));
      const scale = bulge * (1 - t * taper);
      const pos = [x + rx * (u * scale + 0.075 * t), y + h * t, z + rz * (v * scale - 0.057 * t)];
      const normal = new T.Vector3(u, (t + 0.56 * taper * radius) * (h > 2 * rx ? 0.54 : 1.14), v).normalize();
      return { pos, normal, paint: paint.clone().multiplyScalar(0.94 + 0.245 * t) };
    }
    const floor = point(0, 0, -0.853),
      peak = point(0, 0, 1);
    const compact = small || h < 0.32;
    const profile = coarse && compact ? shortProfile : coarse || compact ? middleProfile : fullProfile;
    const rows = profile.map(([rise, radius], j) =>
      Array.from({ length: n }, (_, i) => point(phase + ((i + 0.5 * j) * tau) / n, radius, rise)),
    );
    function leaf(...points) {
      for (const p of points) vertex(p.pos, p.paint, 1, p.normal);
    }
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
    if (name === 'birch') {
      branch([0, -0.03, 0], [-0.13, 1.12, -0.034], 0.083, 0.038, '#d9ae78');
      branch([-0.04, 0.31, 0], [0.261, 0.906, 0.134], 0.048, 0.03, '#c68652');
      crown(-0.108, 1.204, -0.061, 0.372, 0.53, 0.38, 2.2, '#aaa64c', 0.17);
      crown(0.231, 0.928, 0.113, 0.28, 0.358, 0.308, 1.17, '#a39b39', 0.09);
    } else if (name === 'pear') {
      branch([0, -0.03, 0], [0.044, 0.929, 0.016], 0.104, 0.064, '#914921');
      crown(0.016, 1.054, -0.054, 0.469, 0.539, 0.462, 1.07, '#79974c', 0.087);
      crown(-0.211, 0.814, 0.158, 0.302, 0.291, 0.319, 4.7, '#7b933a');
      crown(0.272, 0.841, 0.159, 0.246, 0.34, 0.272, 2.21, '#77903d');
    } else {
      // A crooked fork and a dominant high crown with two lower shoulders.
      branch([0, -0.032, 0], [0.071, 0.94, -0.026], 0.143, 0.083, '#984824');
      branch([0.028, 0.328, 0], [-0.403, 0.817, 0.139], 0.101, 0.047, '#844324');
      branch([0.038, 0.379, 0.012], [0.409, 0.797, 0.18], 0.08, 0.045, '#a65126');
      crown(-0.048, 1.038, -0.097, 0.548, 0.516, 0.513, 1.07, '#88a144');
      crown(-0.42, 0.83, 0.135, 0.334, 0.339, 0.347, 2.41, '#769344');
      crown(0.365, 0.85, 0.205, 0.391, 0.394, 0.392, 4.3, '#7b9843');
      if (!coarse) crown(-0.153, 0.884, 0.345, 0.22, 0.246, 0.226, 5.22, '#80913e');
    }
  }
  function fir() {
    branch([0, -0.025, 0], [0, 0.671, 0], 0.08, 0.041);
    crown(0.012, 1.079, 0.017, 0.23, 1.051, 0.23, 1.3, '#527b3f', 0.41);
    crown(-0.126, 0.909, -0.09, 0.159, 0.48, 0.163, 3.2, '#4c7237', 0.2);
    crown(0.132, 0.699, 0.122, 0.159, 0.39, 0.186, 4.62, '#537338', 0.27);
  }
  function jungleCanopy() {
    // Flat sprays on long lateral limbs. The umbrella tree opens to one
    // side, while the kapok has two tiers and a buttressed foot.
    const dark = '#367252';
    const jade = '#4a8a50';
    const newLeaf = '#6b9c45';
    const tall = name === 'kapok',
      base = tall ? 0.836 : 0.584;
    const stem = [0.054, base, -0.02];
    branch([0, -0.025, 0], stem, tall ? 0.1 : 0.085, 0.061, '#995633');
    if (tall) {
      for (let k = 0; k < 3; k++) {
        const a = (k * tau) / 3;
        branch([0.132 * cos(a), -0.012, 0.132 * sin(a)], [0, 0.516, 0], 0.049, 0.018, '#804f32');
      }
      branch(stem, [-0.09, 1.44, 0.042], 0.076, 0.047);
      branch([0.045, 0.659, 0], [0.38, 1.046, 0.032], 0.066, 0.03);
      crown(0.292, 1.052, 0.045, 0.468, 0.293, 0.435, 0.72, dark);
      crown(-0.257, 1.234, -0.13, 0.487, 0.329, 0.452, 1.12, jade);
      crown(0.005, 1.444, 0.112, 0.519, 0.316, 0.468, 2.09, newLeaf);
    } else {
      for (let i = 0; i < 3; i++) {
        const a = 0.24 + i * 2.17;
        const x = cos(a) * 0.424,
          z = sin(a) * 0.347;
        const y = 0.803 + i * 0.114;
        branch(stem, [x, y, z], 0.065, 0.028);
        crown(x, y, z, 0.488, 0.252, 0.41, a, i === 1 ? dark : jade);
      }
      crown(0.013, 1.117, 0.042, 0.465, 0.248, 0.443, 3.05, newLeaf);
    }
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
    const banana = name === 'banana';
    const tip = banana ? [0.038, 0.46, 0.04] : [0.18, 1.31, -0.017];
    if (banana) branch([0, -0.03, 0], tip, 0.112, 0.064, '#827334');
    else {
      const elbow = [0.134, 0.66, 0.041];
      branch([0, -0.02, 0], elbow, 0.079, 0.059, '#9d6534');
      branch(elbow, tip, 0.064, 0.047, '#ad7948');
    }
    // Each frond arches up and then falls away from a raised midrib.
    // The oldest leaves hang beneath the fan.
    const count = banana ? 5 : 8;
    const sections = coarse ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        up = i / (count - 1);
      const reach = (banana ? 0.745 : 0.916) * (1.04 - 0.49 * up * up + 0.079 * sin(4 * i));
      const slope = banana ? -0.19 + 1.198 * up : -0.45 + 0.93 * up;
      const rise = banana ? 0.265 : 0.329;
      const tint = new T.Color(banana ? '#226748' : '#205e44').lerp(
        new T.Color(banana ? '#92bd43' : '#94b435'),
        up * up,
      );
      function point(t, side) {
        const bend = sin(t * Math.PI);
        const w = side * (banana ? 0.243 : 0.164) * Math.pow(Math.max(0, bend), banana ? 0.44 : 0.75);
        const d = t * reach;
        const h = t * slope + rise * bend - Math.abs(w) * 0.5;
        const s = w + 0.067 * sin(i) * t * t;
        const pos = [tip[0] + d * cos(a) - s * sin(a), tip[1] + h, tip[2] + d * sin(a) + s * cos(a)];
        // Shade along the arc, with a crease at the midrib.
        const lift = -(slope + rise * Math.PI * cos(t * Math.PI)) / reach;
        const normal = new T.Vector3(
          lift * cos(a) - side * 0.51 * sin(a),
          1,
          lift * sin(a) + side * 0.51 * cos(a),
        ).normalize();
        const paint = tint
          .clone()
          .multiplyScalar((side === 0 ? 1.28 : side > 0 ? 0.94 : 0.81) * (0.72 + t * 0.53));
        return { pos, paint, normal };
      }
      for (const side of [-1, 1]) {
        function blade(p, q, r) {
          for (const v of side < 0 ? [p, q, r] : [p, r, q]) vertex(v.pos, v.paint, 1, v.normal);
        }
        let spine = point(0, 0),
          edge = spine;
        for (let k = 1; k <= sections; k++) {
          const t = k / sections;
          const rib = point(t, 0),
            rim = point(t, side);
          if (k > 1) blade(spine, rib, edge);
          if (k < sections) blade(edge, rib, rim);
          spine = rib;
          edge = rim;
        }
      }
    }
  }
  if (name === 'palm' || name === 'banana') palm();
  else if (name === 'rain-tree' || name === 'kapok') jungleCanopy();
  else if (winterNames.includes(name)) winterFir();
  else if (name === 'fir') fir();
  else hardwood();
  const g = new T.BufferGeometry();
  for (const [key, buffer, size] of [
    ['position', positions, 3],
    ['color', colors, 3],
    ['canopyWeight', weights, 1],
    ['crownShape', crownShape, 2],
    ['uv', uv, 2],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(buffer, size));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  return indexGeometry(g);
}

import * as T from 'three';
import { indexGeometry } from './indexGeometry.js';

// Use the five existing tree slots. Each sculpt is shared by all instances,
// including its coarse version, which keeps the same branches and silhouette.
export const groveNames = ['oak', 'pear', 'rain-tree', 'fir', 'palm'];
export const extraBroadleaves = ['birch', 'banana', 'kapok'];
export const winterNames = ['snow-fir', 'winter-fir'];
const tau = 2 * Math.PI;
const { cos, sin } = Math;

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
  // A single brush of colour runs across each lobe. Its ellipsoid
  // normals are independent of the triangle count at each zoom level.
  function crown(x, y, z, rx, h, rz, phase, palette, tip = 0) {
    const small = Math.max(rx, rz) < 0.351;
    const n = coarse ? 5 : small ? 7 : 8;
    const [shade, mid, sun] = palette.map((color) => new T.Color(color));
    function point(a, radius, rise) {
      const radiusJitter = 1 + 0.054 * sin(3 * a + phase) + 0.034 * cos(5 * a + 2 * rise);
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
    const rows =
      coarse || small
        ? [ring(-0.135, 0.979, 0), ring(0.575, 0.826 - tip * 0.2, 0.52)]
        : [ring(-0.344, 0.805, 0), ring(0.157, 1.015, 0.39), ring(0.7, 0.71 - tip * 0.27, 0.79)];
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
    const bark = '#984f2a';
    if (name === 'birch') {
      // Two offset stems and little hanging skirts. Leave daylight between
      // the trunks. A warmer, lighter accent in groups of heavy oaks.
      const gold = ['#818334', '#acaa38', '#c2bc57'];
      const lime = ['#667831', '#98a93c', '#b5be55'];
      branch([0, -0.03, 0], [-0.165, 1.23, -0.054], 0.078, 0.026, '#dfb779');
      branch([-0.043, 0.24, 0], [0.29, 1.059, 0.083], 0.043, 0.022, '#c58953');
      crown(0.27, 0.91, 0.09, 0.262, 0.465, 0.287, 2.47, lime);
      crown(-0.29, 1.056, 0.095, 0.261, 0.346, 0.236, 4.7, gold);
      crown(-0.12, 1.302, -0.09, 0.365, 0.506, 0.347, 1.34, gold, 0.32);
      crown(0.079, 1.266, -0.249, 0.205, 0.302, 0.247, 3.11, lime);
    } else if (name === 'pear') {
      const sun = ['#707f36', '#88a33d', '#a3b953'];
      const leaf = ['#477240', '#739439', '#90ae44'];
      branch([0, -0.03, 0], [0.016, 0.89, 0.008], 0.094, 0.048, bark);
      crown(0.04, 0.93, -0.024, 0.452, 0.589, 0.43, 1.4, leaf);
      crown(-0.216, 0.787, 0.213, 0.298, 0.27, 0.28, 3.72, leaf);
      crown(0.287, 0.844, 0.157, 0.225, 0.344, 0.269, 1.08, sun);
      crown(-0.076, 1.25, -0.136, 0.331, 0.382, 0.367, 2.68, sun);
      if (!coarse) crown(-0.31, 1.101, -0.079, 0.193, 0.288, 0.248, 0.94, sun);
    } else {
      // A low, wide oak. The crooked trunk forks before the outer lobes,
      // which hang a little lower than the dense crown at the centre.
      const low = ['#45602f', '#688538', '#869939'];
      const main = ['#516931', '#799138', '#9da643'];
      const light = ['#697c35', '#8fa238', '#aab94b'];
      branch([0, -0.034, 0], [0.062, 0.75, -0.056], 0.136, 0.077, bark);
      branch([0.031, 0.356, -0.023], [-0.412, 0.764, 0.141], 0.095, 0.038, '#80422e');
      branch([0.039, 0.417, -0.024], [0.452, 0.722, 0.237], 0.079, 0.046, '#98572c');
      crown(-0.416, 0.754, 0.138, 0.331, 0.341, 0.382, 1.03, main);
      crown(0.397, 0.766, 0.18, 0.362, 0.369, 0.359, 2.4, low);
      crown(0.044, 0.884, -0.324, 0.514, 0.388, 0.369, 2.98, main);
      crown(-0.04, 1.03, 0.056, 0.454, 0.501, 0.476, 1.09, light);
      if (!coarse) crown(0.301, 1.153, -0.113, 0.311, 0.291, 0.267, 1.54, main);
      crown(-0.172, 0.892, 0.428, 0.239, 0.252, 0.229, 0.78, main);
    }
  }

  function fir() {
    // A narrow cypress with staggered spires and irregular side sprays.
    const low = ['#355733', '#466737', '#648337'];
    const high = ['#456631', '#648334', '#86a541'];
    branch([0, -0.025, 0], [0, 0.67, 0], 0.071, 0.045);
    crown(0, 0.727, 0, 0.268, 0.687, 0.243, 4.76, low, 0.18);
    crown(-0.128, 0.71, -0.103, 0.153, 0.477, 0.163, 1.52, low, 0.48);
    crown(0.142, 0.878, 0.082, 0.174, 0.447, 0.159, 2.57, high, 0.47);
    crown(-0.024, 1.209, -0.01, 0.193, 0.827, 0.174, 3.21, high, 0.87);
    if (!coarse) crown(-0.135, 1.039, 0.076, 0.112, 0.444, 0.109, 0.81, low, 0.58);
  }

  function jungleCanopy() {
    // Flat sprays on long lateral limbs. The umbrella tree opens to one
    // side, while the kapok has two tiers and a buttressed foot.
    const dark = ['#194e43', '#277053', '#4e934d'];
    const jade = ['#225346', '#34804e', '#609e55'];
    const newLeaf = ['#39693d', '#538d43', '#8daa45'];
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
      crown(0.384, 1.012, 0.086, 0.428, 0.226, 0.381, 0.72, dark);
      crown(-0.21, 1.133, -0.2, 0.49, 0.292, 0.378, 2.94, dark);
      crown(-0.365, 1.386, 0.203, 0.397, 0.258, 0.343, 4.75, jade);
      crown(0.111, 1.448, -0.103, 0.494, 0.322, 0.424, 1.5, jade);
      if (!coarse) crown(0.034, 1.56, 0.227, 0.306, 0.249, 0.325, 2.09, newLeaf);
    } else {
      for (let i = 0; i < 3; i++) {
        const a = 0.24 + i * 2.17;
        const x = cos(a) * 0.424,
          z = sin(a) * 0.347;
        const y = 0.803 + i * 0.114;
        branch(stem, [x, y, z], 0.065, 0.028);
        crown(x, y, z, 0.444, 0.201, 0.367, a, i === 1 ? dark : jade);
        if (!coarse || i === 1)
          crown(x + 0.094, y + 0.091, z - 0.16, 0.307, 0.176, 0.289, a + 1.5, i === 1 ? jade : newLeaf);
      }
      crown(0.05, 1.11, 0.049, 0.491, 0.226, 0.492, 3.05, jade);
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
    // The oldest leaves hang beneath the fan. Small notches in the side
    // of a leaf give it a split tip without a transparent cutout.
    const count = banana ? 6 : coarse ? 8 : 10;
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
      function point(t, side, nick = 0) {
        const bend = sin(t * Math.PI);
        const w = side * (banana ? 0.215 : 0.132) * Math.pow(Math.max(0, bend), banana ? 0.44 : 0.75) * (1 - nick);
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
          if (k < sections) {
            if (!coarse && k === 2 + (i % 2)) {
              const nick = point(t - 0.063, side, banana ? 0.31 : 0.47);
              blade(edge, rib, nick);
              blade(nick, rib, rim);
            } else blade(edge, rib, rim);
          }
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

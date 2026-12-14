import * as T from 'three';
import { centre, isWater, neighbour, onTileTop, surfaceHeight, coastAt, riverCarveAt } from './surface.js';
import { groundBrush } from './groundBrush.js';
const ta = 2 * Math.PI,
  cs = Math.cos,
  sn = Math.sin;
const directions = Array.from({ length: 6 }, (_, k) => [cs((k * ta) / 6), sn((k * ta) / 6)]);
const woodland = (t) =>
  !!t && !isWater(t) && t.terrain !== 'mountain' && (t.feature === 'forest' || t.feature === 'jungle');

// This layer only depends on permanent terrain. The board's fog and clearing
// grades hide it when a unit or an improvement occupies the same space.
export function drawLandscape(t, renderMap, assets, hash, style, place) {
  if (isWater(t) || t.terrain === 'mountain') return;
  const c = centre(t);
  const brush = groundBrush();

  function palm(x, y, z, h, a) {
    const s = h / 1.55;
    place(assets.cypresses[1], x, y - 0.012, z, s, s, s, a, 0xffffff);
  }
  function blossom(x, y, z, h, a, type) {
    const tree = assets.broadleaves[type === 0 ? 0 : 1],
      s = h * 0.59;
    const tint =
      type === 1
        ? new T.Color(2.85, 0.58, 2.5)
        : type === 2
          ? new T.Color(1.82, 1.08, 1.59)
          : new T.Color(0.77, 1, 0.88);
    place(tree, x, y - 0.01, z, s * 1.16, s, s * 1.15, a, tint);
  }
  const adj = Array.from(
    { length: 6 },
    (_, i) => woodland(neighbour(t, renderMap, i)) && !((t.riverEdges || 0) & (1 << i)),
  );
  if (woodland(t)) drawGrove(t, renderMap.width, c, adj, assets, hash, style, place, palm, brush);
  else if (!t.resource) {
    if (t.terrain === 'grassland' || t.terrain === 'plains') drawWildflowers(t, c, adj, hash, brush);
    const nearJungle = adj.some((ok, d) => ok && neighbour(t, renderMap, d)?.feature === 'jungle');
    drawRegion(t, renderMap.width, c, nearJungle, hash, palm, blossom, brush);
  }
  return brush.emit();
}

function drawGrove(t, width, c, adj, assets, hash, style, place, palm, { tuft, rosette }) {
  // A jittered world grid wraps at the world seam. Density increases
  // across woodland borders, then thins at clearings and rivers.
  const span = width * Math.sqrt(3),
    nx = Math.round(span / style.treeSpacing),
    dx = span / nx,
    dz = style.treeSpacing * 0.91;
  const variant = Math.floor(t.col / 6) + Math.floor(t.row / 6) * 2;
  const [oak, pear, rainTree, birch = pear, banana = rainTree, kapok = rainTree] = assets.broadleaves;
  const cold = t.terrain === 'snow' || t.terrain === 'tundra';

  for (let j = Math.floor((c.z - 1.2) / dz); j <= Math.ceil((c.z + 1.2) / dz); j++)
    for (let i = Math.floor((c.x - 1.3) / dx); i <= Math.ceil((c.x + 1.3) / dx); i++) {
      const r = (k) => hash(((i % nx) + nx) % nx, j + 171, k + 1820);
      const X = (i + (j & 1) * 0.46 + (r(1) - 0.5) * 0.8) * dx,
        Z = (j + (r(2) - 0.5) * 0.79) * dz,
        x = X - c.x,
        z = Z - c.z;
      // The piece stands at the centre. Taper the foreground canopy
      // around its base, leaving an irregular low understory as it moves.
      const distance = Math.hypot(x, z - 0.105);
      if (distance < 0.26 || !onTileTop(t, x, z, 0.008)) continue;

      const phase = (X * Math.PI * 2) / span;
      let core = 0,
        edge = 0;
      for (let k = 0; k < 6; k++) {
        const d = x * directions[k][0] + z * directions[k][1];
        if (adj[k]) core = Math.max(core, d);
        else edge = Math.max(edge, d);
      }
      const soft = Math.max(0, Math.min(1, (edge - 0.48) * 2.7));
      const seam = Math.max(0, (core - 0.47) * 2.55);
      const knot =
        0.52 * Math.sin(phase * 17 + Z * 1.8) +
        0.34 * Math.sin(phase * 8 - Z * 3.69) +
        0.23 * Math.cos(phase * 33 - Z * 1.5);
      const grove = 0.62 * Math.cos(phase * 10 - Z * 0.67) + 0.4 * Math.sin(phase * 6 + Z * 2.55);
      if (r(6) > 0.69 + 0.48 * knot + 0.34 * seam - 0.29 * soft) continue;
      const fir = r(9) < 0.31 + 0.31 * grove,
        hero = r(11) < 0.115;
      const s =
        style.treeScale * (hero ? 0.68 : 0.33 + 0.24 * r(4)) * (1 - 0.3 * soft) * Math.min(1, distance * 1.94);
      const foot = surfaceHeight(t, x, z);
      if (t.feature === 'jungle') {
        const species = r(13);
        if (species < 0.235) palm(X, foot, Z, s * 1.77, r(8) * ta);
        else if (species < 0.37)
          rosette(X, foot - 0.014, Z, s * 0.87, r(5) * ta, 8, ['#487f3b', '#438949', '#71a439', '#2e7856'], 0.18);
        else {
          const tree = species < 0.57 ? banana : species < 0.81 + 0.104 * grove ? rainTree : kapok;
          const tint = new T.Color([0xfff7be, 0xa1e1f9, 0xe7e4ae, 0xc2dbc9][Math.floor(r(14) * 4)]);
          tint.multiplyScalar(style.forestShade * (0.87 + r(9) * 0.26));
          place(tree, X, foot - 0.012, Z, s, s * (0.86 + r(16) * 0.25), s, r(12) * ta, tint);
        }
        continue;
      }
      if (cold) {
        if (r(5) < 0.77) {
          const pine = assets.cypresses[r(14) < 0.365 ? 2 : 3] ?? assets.cypresses[0];
          place(
            pine,
            X,
            foot - 0.012,
            Z,
            s * 1.14,
            s * (0.85 + r(3) * 0.24),
            s * 1.14,
            r(8) * ta,
            new T.Color(0.76, 0.91, 1.2),
          );
          continue;
        } else if (r(5) < 0.9) {
          tuft(X, foot - 0.03, Z, s * 0.61, s * 0.6, s * 0.53, r(6) < 0.19 ? '#a56948' : '#577654', r(9) * ta);
          continue;
        }
      }
      const warm = !fir && t.terrain !== 'snow' && r(7) < 0.017 + Math.max(0, -grove - 0.24) * 0.22;
      const tint = warm
        ? new T.Color(2.13, 0.534, 0.36)
        : new T.Color([0xffffff, 0xd2e6da, 0xe7e6c5, 0xbadfce, 0xfde9ad][Math.floor(r(8) * 5)]);
      if (!warm) tint.multiplyScalar(style.forestShade * (0.94 + r(3) * 0.22));
      if (!hero && !warm && r(16) < (s > 0.28 ? 0.18 : 0.43)) {
        const y = foot;
        const color = grove > 0.31 ? '#3a724e' : r(17) > 0.5 ? '#6c973e' : '#538a44';
        const h = s * (fir ? 0.94 : 0.88);
        tuft(X, y - 0.025, Z, s * 0.665, h, s * 0.61, color, r(8) * 6.28);
        if (!fir) tuft(X + 0.39 * s, y - 0.012, Z - 0.27 * s, s * 0.48, h * 0.82, s * 0.52, '#7b9a45', 1.3, 5);
        continue;
      }
      const evergreen = cold ? (assets.cypresses[3] ?? assets.cypresses[0]) : assets.cypresses[0];
      const main = (variant + (r(10) < 0.35 ? 1 : 0)) % 2 === 0 ? oak : pear;
      const tree = fir ? evergreen : !cold && r(15) < 0.21 + 0.15 * knot ? birch : main;
      place(
        tree,
        X,
        foot - 0.012,
        Z,
        s * (fir ? 1.23 : hero ? 1.13 : 1),
        s * (fir ? 1.04 : 0.96),
        s * (fir ? 1.23 : 1),
        r(12) * ta,
        tint,
      );
    }
}

function drawWildflowers(t, c, adj, hash, { tuft, tri }) {
  const r = (k) => hash(t.col + 291, t.row + 17, 2700 + k);
  const d0 = adj.findIndex((a) => a),
    along = d0 >= 0;
  if (along ? r(22) > 0.33 : r(22) > 0.79) {
    const a = along ? (d0 * Math.PI) / 3 + (r(20) - 0.5) * 0.61 : r(20) * 6.28;
    const rad = along ? 0.72 : 0.42 + r(21) * 0.31;
    const x0 = rad * Math.cos(a),
      z0 = rad * Math.sin(a);
    const fade = r(2),
      bloom = fade > 0.66 ? '#ff805b' : fade > 0.42 ? '#fff1c8' : '#fada65';
    for (let k = 0; k < (along ? 4 + Math.round(r(300) * 2.75) : 4); k++) {
      const q = (k - 2.6) * 0.107,
        drift = (r(9 * k + 33) - 0.5) * 0.31 - 0.53 * q * q,
        x = x0 - q * Math.sin(a) + drift * Math.cos(a),
        z = z0 + q * Math.cos(a) + drift * Math.sin(a);
      if (!onTileTop(t, x, z, 0.031)) continue;
      const y = surfaceHeight(t, x, z),
        s = 0.046 + r(9 * k + 34) * 0.074;
      tuft(
        c.x + x,
        y - 0.007,
        c.z + z,
        s * 1.23,
        s * (along ? 1.03 : 0.74),
        s * 0.89,
        along ? (k % 2 ? '#789447' : '#85a558') : t.terrain === 'plains' ? '#cca344' : '#9eb644',
        r(31 + k) * 4.82,
        5,
      );
      const P = [c.x + x, y + s * 0.57, c.z + z];
      for (let i = 0; i < 3; i++) {
        const u = P[0] + Math.cos(i * 2.1 + k) * s * 0.74,
          v = P[2] + Math.sin(i * 2.1 + k) * s * 0.67,
          h = P[1] + 0.026 + r(230 + 3 * k + i) * 0.055;
        const w = 0.014 + r(170 + k * 3 + i) * 0.022;
        tri(
          [u - 0.009, P[1] - 0.025, v],
          [u + 0.009, P[1] - 0.025, v - 0.003],
          [u - 0.004, h, v + 0.02],
          '#819850', 0, 0, 88,
        );
        if (r(280 + k * 3 + i) > 0.32) {
          tri([u - w, h, v], [u, h - 0.008, v + w], [u + w, h, v], bloom, 88, 88, 88);
          tri([u - w, h, v], [u, h + 0.02, v - w], [u + w, h, v], i === 0 ? '#f3d895' : bloom, 88, 88, 88);
        }
      }
    }
  }
}

function drawRegion(t, width, c, nearJungle, hash, palm, blossom, { tuft, tri, rosette, rock, plane }) {
  const rf = (k) => hash(t.col + 311, t.row + 58, 8903 + k);
  const dry = t.terrain === 'plains',
    green = t.terrain === 'grassland',
    ice = t.terrain === 'tundra' || t.terrain === 'snow';
  const desert = t.terrain === 'desert',
    X = c.x,
    Z = c.z;
  const windy = 0.16 * sn(Z * 1.71) + 0.124 * cs((10 * ta * X) / (width * Math.sqrt(3))) - 0.24;

  // Thin seed heads, flowers, reeds or desert grass on a shared patch.
  function cluster(x, y, z, r, h, seed, style) {
    const reed = style === 2,
      grass = style === 0,
      flower = style === 3,
      sandy = style === 4;
    const hues = reed
      ? ['#759246', '#9fa535', '#95ad41', '#7c9837']
      : grass
        ? ['#91ae46', '#afbd4d', '#8faf39', '#b6c744']
        : sandy
          ? ['#d69e51', '#e1b362', '#f6c97a', '#b1a95e']
          : ['#c59046', '#deb04f', '#d8a348', '#deb54f'];
    const reps = reed ? 8 : sandy ? 5 : 6;
    for (let j = 0; j < reps; j++) {
      const s = rf(441 + seed * 11 + j),
        p = rf(344 + seed * 29 + j),
        k = rf(573 + seed * 17 + j);
      const u = x + (s - 0.5) * r * 1.94,
        v = z + (p - 0.5) * r * 1.45;
      const H = h * (0.26 + 0.58 * k) * (reed ? 0.95 : 0.72),
        w = (reed ? 0.013 : 0.018) + 0.011 * s;
      const L = (reed ? 0.76 * (s - 0.48) : 0.28 + s * 0.86) * h;
      const A = [u - w, y - 0.009, v],
        B = [u + w, y - 0.004, v - 0.014],
        D = [u + L, y + H, v - H * 0.77 - 0.015 + (s - 0.5) * 0.067];
      const flex = !sandy && (dry || green) ? Math.round(55 + 47 * k) : 0;
      tri(A, B, D, hues[j % hues.length], 0, 0, flex);
      if (j % 3 === 0 && !sandy) {
        const cc = reed
          ? '#a3663f'
          : flower
            ? '#d45f44'
            : grass
              ? seed % 2 === 0
                ? '#fff6c7'
                : '#b093da'
              : '#fce588';
        if (reed || (!grass && !flower)) {
          plane(
            D[0] + 0.014,
            D[1] + 0.013,
            D[2] - 0.012,
            reed ? 0.036 : 0.064,
            reed ? 0.012 : 0.02,
            reed ? -1.12 : -0.465,
            cc,
            reed ? 0.034 : 0.014, flex,
          );
        } else plane(...D, 0.027, 0.024, p * 3, cc, 0.006, flex);
      }
    }
  }
  function stroke(x, z, angle, len, w, col) {
    const A = cs(angle) * len,
      B = sn(angle) * len;
    if (!onTileTop(t, x, z, Math.min(0.18, len * 0.55))) return;
    const Y = surfaceHeight(t, x, z);
    if (
      Math.abs(surfaceHeight(t, x - A, z - B) - Y) > 0.012 ||
      Math.abs(surfaceHeight(t, x + A, z + B) - Y) > 0.012
    )
      return;
    plane(X + x, Y + 0.007, Z + z, len, w, angle, col);
  }
  function drift(x, z, a, len, w, h, light, dark, bend) {
    let last;
    for (let j = 0; j <= 6; j++) {
      const u = (j - 3) / 3,
        M = 1 - u * u,
        d = u * len,
        f = bend * u * u;
      const point = (b, h) => {
        const dx = x + cs(a) * d - sn(a) * (b + f),
          dz = z + sn(a) * d + cs(a) * (b + f);
        return [X + dx, surfaceHeight(t, dx, dz) + h + 0.006, Z + dz];
      };
      const C = point(0, M * h),
        A = point(-w * M * 1.35, 0),
        B = point(w * M * 0.7, 0);
      if (last) {
        if (j > 1) tri(last.C, last.A, A, light);
        if (j < 6) tri(last.C, C, A, light);
        if (j > 1) tri(last.C, last.B, B, dark);
        if (j < 6) tri(last.C, C, B, dark);
      }
      last = { C, A, B };
    }
  }
  function dunePatch(x, z, sz) {
    const a = windy * 0.71 - 0.02 + rf(63) * 0.45;
    const win = sn(a) * 0.222,
      gap = cs(a) * 0.222;
    drift(x, z, a, sz, 0.126 + 0.078 * rf(71), 0.034, '#f4c885', '#d99d60', -0.16 * rf(60));
    drift(
      x + win,
      z - gap * 0.73,
      a + 0.025,
      sz * (0.42 + 0.34 * rf(13)),
      0.077,
      0.027,
      '#f3c681',
      '#dfa665',
      -0.059,
    );
    if (rf(24) < 0.47)
      drift(x - 0.08 - win, z + gap * 0.61, a - 0.012, sz * 0.76, 0.057, 0.016, '#f0bf80', '#dda669', -0.05);
  }
  function accent(x, z, r, s) {
    if (!onTileTop(t, x, z, 0.11)) return;
    const xx = X + x,
      zz = Z + z,
      y = surfaceHeight(t, x, z);
    if (desert) {
      const side = rf(99) < 0.5 ? 1 : -1;
      const height = rf(76) * 0.73 + 0.45;
      rock(xx, y, zz, r * (1.07 + rf(61) * 0.29), r * 0.76 * height, r * 0.72, s, '#c4794b', 6);
      rock(
        xx - r * 0.12,
        y + r * 0.53 * height,
        zz - r * 0.05,
        r * (0.72 + rf(61) * 0.36),
        r * 0.34 * height,
        r * 0.64,
        s + 0.06,
        '#dc9052',
        6,
        0.78,
      );
      rock(xx - r * 1.07 * side, y, zz + r * (rf(65) - 0.4), r * 0.72, r * 0.53, r * 0.54, 0.3, '#db8949', 5);
      rosette(xx + r * 0.94 * side, y, zz + r * 0.54, 0.18, s, 7, ['#6e8842', '#8f954b', '#799349'], 0.07);
    } else if (ice) {
      rock(xx, y, zz, r, r * 0.69, r * 0.8, s, '#77797c');
      rock(xx - 0.013, y + r * 0.47, zz, r * 0.95, r * 0.28, r * 0.77, s, '#e1ebe9', 6, 0.66);
      if (rf(29) < 0.52) tuft(xx + cs(s) * 0.14, y, zz + sn(s) * 0.13, 0.087, 0.078, 0.105, '#975e48', s);
    } else {
      tuft(xx, y - 0.016, zz, r, 0.88 * r, 0.86 * r, dry ? '#928c3c' : '#619036', s);
      tuft(xx + 0.1, y - 0.01, zz + 0.035, r * 0.66, 0.74 * r, 0.65 * r, dry ? '#c49732' : '#88b43b', s + 1);
      tuft(xx - 0.1, y - 0.024, zz + 0.052, r * 0.64, 0.58 * r, 0.58 * r, dry ? '#b46c37' : '#9eb649', s + 2);
    }
  }

  const angle = ta * rf(1),
    mx = 0.49 * cs(angle),
    mz = 0.49 * sn(angle);
  const coast = t.coast;
  // Static decoration survives road edits. Leave a landing at each river
  // edge so a bridge can appear without redrawing the landscape.
  const entrance = (x, z) => t.riverEdges && directions.some(([dx, dz], d) =>
    (t.riverEdges & (1 << d)) && x * dx + z * dz > 0.19 && Math.abs(x * dz - z * dx) < 0.23);
  const open = (x, z) => onTileTop(t, x, z, 0.036) && !entrance(x, z);
  // Paint streaks and seed heads with a common prevailing wind.
  if ((green || dry) && !nearJungle) {
    const fold =
      0.46 * cs((ta * X * 9) / (width * Math.sqrt(3)) + Z * 2.3) +
      0.47 * sn((ta * X * 5) / (width * Math.sqrt(3)) - Z * 2.68);
    const n = dry ? 3 : 2;
    for (let j = 0; j < n; j++) {
      const tx = 1.23 * (rf(33 + j) - 0.5),
        tz = 1.28 * (rf(42 + j) - 0.5);
      if (!open(tx, tz)) continue;
      if (rf(18 + j) > (dry ? 0.4 : 0.56) + fold * 0.38) continue;
      const a = windy + 0.54 * (rf(62 + j) - 0.5);
      const col = dry ? (j === 1 ? '#d2a254' : '#bb9247') : j === 1 ? '#7d9b4c' : '#78a04e';
      stroke(tx, tz, a, 0.31 + rf(70 + j) * 0.16, 0.126, col);
      for (let i = 0; i < 5; i++) {
        const l = (i - 2) * 0.168 + 0.089 * (rf(7 + i) - 0.5),
          x = tx + l,
          z = tz + l * sn(a) + 0.23 * (rf(44 + i * 3 + j) - 0.5);
        if (!open(x, z)) continue;
        const y = surfaceHeight(t, x, z);
        if (i % 2 === 0) stroke(x, z + 0.083, a, 0.131, 0.027, dry ? '#deb15d' : '#90ac50');
        if (rf(90 + i + j * 5) < 0.82)
          cluster(
            X + x,
            y,
            Z + z,
            0.088,
            (dry ? 0.119 : 0.093) * (0.67 + 0.56 * rf(310 + i)),
            i + 8 * j,
            dry ? (rf(35 + j) < 0.22 ? 3 : 1) : 0,
          );
      }
    }
    if (open(mx, mz) && !t.riverEdges) {
      if (rf(3) < (green && !coast ? 0.34 : 0))
        blossom(X + mx, surfaceHeight(t, mx, mz), Z + mz, 0.43 + 0.17 * rf(7), ta * rf(12), rf(9) < 0.65 ? 1 : 2);
      else if (rf(3) < (dry ? 0.27 : 0.47)) accent(mx, mz, 0.125 + rf(7) * 0.048, rf(6) * ta);
    }
  }
  if (ice) {
    if (!t.hills && rf(17) < 0.39) {
      const a = windy * 0.63,
        x = mx * 0.67,
        z = mz * 0.84;
      drift(x, z, a, 0.38 + 0.23 * rf(15), 0.18, 0.038, '#cfdbd9', '#bac9c9', 0.067);
      if (rf(23) < 0.46) drift(x + 0.13, z + 0.14, a + 0.1, 0.31, 0.099, 0.026, '#d2dedb', '#bbc9c7', 0.061);
    }
    if (rf(3) < 0.15) accent(-mx, -mz, 0.135 + rf(4) * 0.063, angle);
    if (t.terrain === 'tundra' && rf(6) < 0.84) {
      for (let k = 0; k < 6; k++) {
        const x = mx + (rf(38 + k) - 0.5) * 0.67,
          z = mz + (rf(90 + k) - 0.5) * 0.4;
        if (!open(x, z)) continue;
        const r = 0.042 + rf(57 + k) * 0.079;
        tuft(
          X + x,
          surfaceHeight(t, x, z) - 0.012,
          Z + z,
          r,
          r * 0.87,
          r * 0.83,
          ['#889349', '#a55553', '#bb8157', '#a28599', '#ab614a', '#7d893f'][k],
          angle + k,
          5,
        );
      }
    }
  }
  if (desert && t.feature !== 'floodplain') {
    if (t.feature === 'oasis') {
      for (const [x, z, h] of [
        [-0.38, -0.37, 0.54],
        [-0.53, -0.19, 0.45],
        [0.42, 0.17, 0.49],
      ])
        palm(X + x, surfaceHeight(t, x, z), Z + z, h, rf(26) * ta + h * 20);
    } else {
      if (!t.hills && rf(40) < 0.48) dunePatch(mx * 0.59, mz * 0.94, 0.31 + rf(30) * 0.38);
      if (rf(10) < 0.119 || rf(20) < 0.08 || rf(19) < 0.14) accent(-mx, -mz, 0.153 + 0.086 * rf(13), angle);
      for (let k = 0; k < 3; k++) {
        const x = -mx + 0.33 * (rf(59 + k) - 0.5),
          z = -mz + 0.26 * (rf(19 + k) - 0.5);
        if (!open(x, z)) continue;
        const y = surfaceHeight(t, x, z);
        if (k === 0 && rf(11) < 0.41)
          rosette(X + x, y, Z + z, 0.15, angle, 7, ['#8b9c56', '#749350', '#91a54d'], 0.024);
        else if (rf(21 + k) < 0.6) cluster(X + x, y, Z + z, 0.071, 0.11, k, 4);
      }
    }
  }
  if (nearJungle) {
    if (open(mx, mz) && rf(7) < 0.51) palm(X + mx, surfaceHeight(t, mx, mz), Z + mz, 0.51 + 0.15 * rf(68), angle);
    for (let k = 0; k < 4; k++) {
      const x = -mx * 0.84 + (rf(24 + k) - 0.5) * 0.5,
        z = -mz * 0.84 + (rf(31 + k) - 0.5) * 0.34;
      if (!open(x, z)) continue;
      const y = surfaceHeight(t, x, z);
      rosette(
        X + x,
        y,
        Z + z,
        0.102 + rf(16 + k) * 0.142,
        k * 2.7,
        6,
        ['#70a43e', '#378752', '#4c953f', '#8dad43'],
        0.285,
      );
      if (k % 2 === 0) cluster(X + x, y + 0.033, Z + z, 0.046, 0.132, k, 3);
    }
  }
  if (t.feature === 'floodplain') {
    for (let i = 0; i < 3; i++) {
      const x = rf(807 + i) - 0.5,
        z = rf(745 + i) - 0.5;
      if (open(x, z)) cluster(X + x, surfaceHeight(t, x, z), Z + z, 0.108, 0.129, i, 2);
    }
  }
  if (t.riverCarve || coast) {
    let tries = 0;
    for (let k = 0; k < 54 && tries < 2; k++) {
      const x = 1.68 * (rf(500 + k) - 0.5),
        z = 1.72 * (rf(600 + k) - 0.5);
      if (Math.abs(x) * 0.5 + 0.866 * Math.abs(z) > 0.85) continue;
      const river = riverCarveAt(t, x, z),
        sea = coastAt(t, x, z);
      const riverBank = river && river.edge > 0.027 && river.edge < 0.154;
      const highTide = sea && sea.edge > sea.beach * 0.63 && sea.edge < sea.beach + 0.07;
      if ((!riverBank && !highTide) || entrance(x, z)) continue;
      const y = surfaceHeight(t, x, z);
      if (riverBank && tries === 0 && rf(80) < 0.39) blossom(X + x, y, Z + z, 0.51 + rf(88) * 0.13, k * 0.17, 0);
      else if (highTide && tries === 0 && nearJungle) palm(X + x, y, Z + z, 0.5, k * 0.31);
      else cluster(X + x, y - 0.002, Z + z, 0.135, 0.165 + rf(902 + k) * 0.075, k, 2);
      for (let j = 0; j < 2; j++) {
        const dx = x + 0.26 * (rf(780 + j + k) - 0.5),
          dz = z + 0.18 * (rf(819 + j + k) - 0.5),
          r = 0.042 + 0.046 * rf(355 + j + k);
        rock(
          X + dx,
          surfaceHeight(t, dx, dz) - 0.01,
          Z + dz,
          r,
          r * 0.56,
          r * 0.72,
          rf(533 + j) * ta,
          j === 0 ? '#b3ae8d' : '#d0c6a1',
          5,
        );
      }
      tries++;
    }
  }
}


// A few curving drifts around natural edges. Keep the middle and the six
// approaches open for the pieces and lanes, even before either is present.
export function drawWindBorder(t, map, hash) {
  const dry = t.terrain === 'plains', wood = t.feature === 'forest';
  if ((!dry && t.terrain !== 'grassland') || t.resource ||
      (t.feature && t.feature !== 'none' && !wood)) return;
  const r = salt => hash(t.col + 13, t.row + 41, 34021 + salt);
  const sides = directions.map((_,d)=>woodland(neighbour(t,map,d)));
  const fringe = sides.indexOf(!wood);
  if (r(1) > (wood ? .91 : dry ? .49 : fringe === -1 ? .50 : .87)) return;
  const { x:X,z:Z } = centre(t), { tri: mark, emit } = groundBrush();
  const accent = r(2), red = accent < .26;
  const phase = X * 2.6 - Z * 1.4;
  const sector = fringe === -1 ? Math.floor(r(5) * 6) : fringe;
  const edge = (sector + (r(6) < .5 ? -.43 : .43)) * ta / 6;
  const x0 = cs(edge) * .63, z0 = sn(edge) * .63;
  const angle = -.31 + .17 * sn(phase);
  function leaf(x,y,z,a,len,w,h,color,flex) {
    const dx=cs(a), dz=sn(a), mid=[x+len*.57*dx,y+h*.74,z+len*.57*dz];
    const a0=[x,y,z], a1=[mid[0]+w*dz,mid[1],mid[2]-w*dx],
       a2=[mid[0]-w*dz,mid[1],mid[2]+w*dx], tip=[x+len*dx, y+h, z+len*dz];
    const m=1+Math.floor(flex*.42);
    mark(a0,a1,a2,color,1,m,m); mark(a1,a2,tip,color,m,m,flex);
  }
  function slip(x,y,z,seed,col,size) {
    const phase=128+Math.floor(seed*125), a=seed*6.283, u=size*cs(a), v=size*sn(a);
    const A=[x-u,y,z-v], B=[x+v*.51,y+.012,z-u*.51], C=[x+u,y+.009,z+v], D=[x-v*.51,y,z+u*.51];
    mark(A,B,C,col,phase,phase,phase);mark(C,D,A,col,phase,phase,phase);
  }
  const n=wood||dry?6:7;
  for(let k=0;k<n;k++) {
    const j=12*k+32, s=(k/(n-1)-.5), d=s*(wood?.72:1.05);
    const x=x0+d*cs(angle)+(r(j)-.5)*.16, z=z0+d*sn(angle)+s*s*.40+(r(j+1)-.5)*.21;
    if (!onTileTop(t,x,z,.09) || Math.hypot(x,z)<.42 || directions.some(([u,v])=>Math.abs(x*v-z*u)<.145))continue;
    const a=X+x,b=Z+z,y=surfaceHeight(t,x,z),size=(.76+.52*r(j+2))*(1.08-.73*Math.abs(s));
    if(wood){
      // Ferns and copper leaf litter around the base of the canopy.
      const ferns=['#3a844e','#71a54b','#91af3f','#44835c','#afba51'];
      for(let i=0;i<5;i++) {
        const dir=i*1.254+r(j+3)*3;
        leaf(a,y-.008,b,dir,size*(.08+.043*sn(i*8+1)),.024*size,size*(.073+.037*cs(i*7+2)),ferns[(k+i)%5],34);
      }
      for(let i=0;i<3;i++) {
        const u=x+.157*cs(i*2.4+k),v=z+.114*sn(i*2.4+k);
        if(!onTileTop(t,u,v,.04)) continue;
        leaf(X+u,surfaceHeight(t,u,v)+.009,Z+v,i*2+k,.061,.018,.01,['#c68d3c','#d8b85e','#b66231'][i],1);
      }
    } else if (dry) {
      // Low drifts of honey coloured ground cover, with round flower tips.
      const az=.4*r(j+3)-.31, dx=cs(az), dz=sn(az);
      function dab(u,v,h,length,width,paint,bend) {
        const mid=[u,y+h+.007,v];
        const rim=i=>{
          const q=i*ta/6, l=length*cs(q), w=width*sn(q);
          return [u+l*dx-w*dz,y+h-.002+.007*cs(q),v+l*dz+w*dx];
        };
        for(let i=0;i<6;i++)mark(rim(i),rim(i+1),mid,paint,bend,bend,bend);
      }
      if(r(j+4)<.14)continue;
      const L=.105*size,W=.065*size;
      for (let i=0;i<3;i++){
        const u=a+(r(j+5+i)-.49)*L*1.56,v=b+(r(j+8+i)-.49)*W*2.2;
        const radius=(i===0?1:.68);
        const paint=['#cc934d','#deb15b','#eab969'][i];
        dab(u,v,.010+.012*i,L*radius,W*radius,paint,1+i*19);
        if(i===0||r(j+7)<.40)continue;
        for(let q=0;q<(i===1?2:1);q++){
          const x1=u+L*(.04+q*.51),z1=v+W*(q-.5);
          dab(x1,z1,.053+.010*q,.029*size,.024*size,red?(q?'#ffd39b':'#e98553'):(q?'#f4c577':'#ffe1a2'),91);
        }
      }
    }else{
      // Loose flower sprays and drooping grasses, with no straight rows.
      const blade=['#629545','#86aa3e','#92ac46'];
      for(let i=0;i<4;i++) {
        const u=a+(i-1.6)*.032,v=b+.045*cs(i*5+k),h=(.073+r(j+i+3)*.074)*size;
        const lean=.038+.031*sn(i+k*5);
        const tip=[u+lean,y+h,v-.041];
        mark([u-.017,y-.007,v],[u+.017,y-.007,v+.004],tip,blade[(i+k)%3],1,1,84);
        if(i===1 || (k+i)%3===1){
          const petal=(red?'#fc8762':accent<.67?'#b296df':i===1?'#ffdf78':'#fff5d7');
          const L=.024,W=.027;
          const A=[tip[0]-L,tip[1]-.006,tip[2]+.011],B=[tip[0]+L,tip[1]+.016,tip[2]-.011];
          mark(A,[tip[0],tip[1]+.017,tip[2]+W],B,petal,84,84,84);
          mark(A,[tip[0],tip[1]+.007,tip[2]-W],B,petal,84,84,84);
        }
      }
    }
  }
  if (wood && !t.riverEdges && !t.coast && r(13)<.43) {
    for(let i=0;i<2;i++) {
      const x=-.35+.18*r(9+i),z=.24+(r(16+i)-.5)*.43;
      if (onTileTop(t,x,z,.08)) slip(X+x,surfaceHeight(t,x,z)+.54+r(32+i)*.22,Z+z,
        (r(87)+.061*i)%1,i===1?'#e59545':'#ede090',.047-.006*i);
    }
  }
  const geometry=emit();
  if(geometry){
    const N=geometry.getAttribute('normal');
    for(let i=0;i<N.count;i++) {
      const s=dry?.26:.55,nx=N.getX(i)*s, nz=N.getZ(i)*s;
      N.setXYZ(i,nx,Math.sqrt(Math.max(0,1-nx*nx-nz*nz)),nz);
    }
  }
  return geometry;
}

// Stage dressing for the tabletop shrine. Horizontal surfaces are in XZ,
// so the gold leaf, candle pools and contact shadows recede with the table.
import {
  anchor,
  ball,
  box,
  curve,
  glow,
  lathe,
  pin,
  plate,
  ring,
  rod,
  shade,
  star,
  tau,
} from '../court-of-seven/studio';

const gilt = '#f8c469',
  bronze = '#aa5e2b',
  walnut = '#48212a',
  enamel = '#263477';
const flat = Math.PI / 2;
function hoop(g, y, r, wire, col = gilt) {
  ring(g, 0, y, 0, r, wire, col, 'METAL', 64).rotation.x = flat;
}

function reflected(g, x, z, size, y = 0.02) {
  const q = glow(g, x, y, z, size, size, '#ff8631', 0.52);
  q.rotation.x = -flat;
}

function steps(g, span, top, z) {
  const base = anchor(g, 0, 0, z);
  shade(base, 0, 0.49, span * 3.25, 7, 0.012, 0.99);
  for (const s of [-1, 1]) shade(base, s * span * 0.56, 1.28, span * 1.94, 2.77, 0.013, 1);
  // Lobed ends on the altar. The upper surface wraps around the feet of
  // the votives, leaving a pool of patterned cloth in front.
  const outline = [
    [-span + 0.51, -1.27],
    [span - 0.51, -1.27],
    [span, -0.74],
    [span, 0.71],
    [span - 0.65, 1.29],
    [span * 0.54, 1.46],
    [0, 1.55],
    [-span * 0.54, 1.46],
    [-span + 0.65, 1.29],
    [-span, 0.71],
    [-span, -0.74],
  ].map(([x, z]) => [x, -z]);
  for (const [y, h, amount, color, finish] of [
    [0.01, 0.115, 0.06, walnut, 'WOOD'],
    [0.135, 0.035, 0.06, bronze, 'METAL'],
    [0.18, top - 0.31, 0, '#3c1e29', 'WOOD'],
    [top - 0.155, 0.071, 0.067, bronze, 'METAL'],
    [top - 0.08, 0.049, 0.084, gilt, 'METAL'],
    [top - 0.045, 0.024, 0.065, walnut, 'WOOD'],
    [top, 0.012, 0, enamel, 'CLOTH'],
  ]) {
    const part = plate(base, 0, y, 0, outline, color, finish, h, amount ? 0.018 : 0);
    part.rotation.x = -flat;
    part.scale.set(1 + amount / span, 1 + amount / 1.5, 1);
  }
  const rim = outline.map(([x, y]) => [x * 0.97, top + 0.02, -y * 0.94]);
  for (let i = 0; i < rim.length; i++) rod(base, rim[i], rim[(i + 1) % rim.length], 0.011, gilt);
  for (let j = -8; j <= 8; j++) {
    const t = j / 10;
    const pos =
      1.55 -
      0.09 * Math.min(1, Math.abs(t) / 0.54) -
      (0.17 * Math.max(0, Math.abs(t) - 0.54)) / (0.46 - 0.65 / span);
    const stud = anchor(base, span * t, top * 0.51, pos + 0.016);
    star(stud, 0, 0, 0, j % 4 ? 0.044 : 0.094, j % 4 ? bronze : gilt, 4, 0.44);
    if (j % 4 === 0) ball(stud, 0, 0, 0.02, 0.036, 0.036, 0.029, '#66cfba');
  }
}
function flowers(g, x, z, s, scale, sprig) {
  const b = anchor(g, x, 0.04, z);
  b.scale.setScalar(scale);
  b.rotation.order = 'YXZ';
  b.rotation.y = -s * 1.07;
  b.rotation.x = -1.43;
  sprig(b, s);
}

// Cut flowers, loose beads and the small offerings at the edge of the cloth.
function petals(g, x, z, r, n, base = 0) {
  for (let j = 0; j < n; j++) {
    const a = j * 13.9,
      zoff = Math.sin(a * 2.91) * 0.53;
    const p = ball(
      g,
      x + r * Math.cos(a) * Math.sqrt((j + 1) / n),
      base + 0.029,
      z + r * zoff,
      0.038 + (j % 3) * 0.009,
      0.02,
      0.081,
      ['#eb602c', '#f4ad38', '#b92d3f', '#ffe9ab', '#fa8750'][j % 5],
      'MATTE',
      7,
    );
    p.rotation.y = j * 0.96;
    p.rotation.z = 0.19 * Math.sin(a);
  }
}

function censer(g, mist) {
  lathe(
    g,
    0,
    0,
    0,
    [
      [0.01, 0],
      [0.41, 0],
      [0.43, 0.08],
      [0.265, 0.16],
      [0.22, 0.24],
      [0.48, 0.32],
      [0.583, 0.53],
      [0.6, 0.615],
      [0.51, 0.621],
      [0.48, 0.54],
      [0.01, 0.5],
    ],
    bronze,
    'METAL',
    32,
  );
  for (const [y, r] of [
    [0.089, 0.395],
    [0.297, 0.45],
    [0.6, 0.59],
  ])
    hoop(g, y, r, 0.035);
  pin(g, 0, 0.556, 0, 0.53, 0.023, '#32162b', 'MATTE', 32);
  for (let j = 0; j < 14; j++) {
    const part = anchor(g);
    part.rotation.y = (j * tau) / 14;
    ball(part, 0, 0.427, 0.545, 0.055, 0.094, 0.023, enamel).rotation.x = 0.37;
  }
  for (const a of [-1, 0, 1]) {
    const end = [a * 0.27, 1.48 + (a === 0 ? 0.24 : a * 0.104), a * 0.087];
    rod(g, [a * 0.046, 0.55, 0], end, 0.021, '#e8a44b', 'WOOD');
    ball(g, ...end, 0.029, 0.049, 0.034, '#ffec80', 'FLAT', 8);
    glow(g, ...end, 0.41, 0.41, '#ff5c28', 0.93);
  }
  mist(g, 1.69, 1.08);
}

function offerings(g) {
  // A hammered dish filled with tiny oranges, leaf pairs and pomegranate.
  lathe(
    g,
    0,
    0,
    0,
    [
      [0.01, 0.02],
      [0.4, 0.02],
      [0.69, 0.135],
      [0.77, 0.28],
      [0.74, 0.29],
      [0.62, 0.17],
      [0.01, 0.14],
    ],
    bronze,
    'METAL',
    36,
  );
  hoop(g, 0.28, 0.76, 0.034);
  for (let i = 0; i < 6; i++) {
    const angle = (i * tau) / 5;
    const b = anchor(
      g,
      i === 5 ? 0 : Math.cos(angle) * 0.42,
      i === 5 ? 0.55 : 0.346,
      i === 5 ? 0 : Math.sin(angle) * 0.41,
    );
    const r = [0.242, 0.23, 0.26, 0.31, 0.245, 0.297][i];
    ball(b, 0, 0, 0, r, r * 0.95, r, i % 3 === 2 ? '#bc343d' : i % 2 ? '#f08a21' : '#e55920', 'MATTE', 13);
    b.rotation.y = angle * 2.1;
    b.rotation.z = 0.3 * Math.sin(angle);
    pin(b, 0, r, 0, 0.036, 0.088, walnut, 'WOOD', 6, 0.046);
    ball(b, 0.127, r + 0.065, 0, 0.17, 0.032, 0.071, '#578648', 'MATTE', 7).rotation.z = 0.27;
  }
}

function candle(g, x, z, h) {
  const c = anchor(g, x, 0, z);
  shade(c, 0, 0, 1.81, 1.63, 0.018, 1);
  lathe(
    c,
    0,
    0,
    0,
    [
      [0.01, 0],
      [0.286, 0],
      [0.291, 0.068],
      [0.19, 0.126],
      [0.11, 0.132],
      [0.064, 0.264],
      [0.055, 0.415],
      [0.243, 0.515],
      [0.243, 0.568],
      [0.02, 0.568],
    ],
    bronze,
  );
  for (const [y, r] of [
    [0.074, 0.283],
    [0.211, 0.089],
    [0.565, 0.248],
  ])
    hoop(c, y, r, 0.018);
  const top = 0.57 + h;
  pin(c, 0, 0.57 + h * 0.5, 0, 0.14, h, '#f9ddac', 'MATTE');
  for (const a of [0, 1.1, 2.7, 4.4, 5.74]) {
    const wax = anchor(c);
    wax.rotation.y = a;
    const drop = Math.min(h * 0.91, 0.13 + 0.135 * Math.cos(a + h) ** 2);
    ball(wax, 0, top - drop * 0.49, 0.129, 0.031, 0.54 * drop, 0.02, '#ffeabe', 'MATTE', 8);
  }
  pin(c, 0, top + 0.028, 0, 0.013, 0.08, '#66291b', 'WOOD', 6);
  const flame = anchor(c, 0, top + 0.047, 0);
  flame.rotation.z = 0.13 * Math.sin(3 * h);
  lathe(
    flame,
    0,
    0,
    0,
    [
      [0, 0],
      [0.06, 0.053],
      [0.071, 0.127],
      [0.053, 0.205],
      [0.005, 0.359],
    ],
    '#ffb13d',
    'FLAT',
    12,
  );
  ball(flame, 0, 0.125, 0.047, 0.053, 0.106, 0.04, '#fffad0', 'FLAT', 10);
  glow(flame, 0, 0.144, 0.065, 1.65, 1.95, '#ff8023', 0.82);
}

function lamps(g, x, z, scale, side, sprig) {
  const c = anchor(g, x, 0, z);
  c.scale.setScalar(scale);
  reflected(c, 0, 0, 4.47);
  flowers(c, 0.17 * side, 0.19, -side, 1, sprig);
  petals(c, 0, 0.58, 1.2, 19);
  // The grouping is deliberately uneven, with the tallest tapers at the back.
  for (const [i, [dx, dz, h]] of [
    [0.16, -0.33, 2.11],
    [-0.48, 0.18, 1.36],
    [0.51, 0.32, 0.76],
    [-0.22, 0.93, 0.24],
  ].entries()) {
    const px = side * dx;
    const t = anchor(c, px, 0, dz);
    const height = side === 1 && i === 0 ? h * 0.79 : h;
    candle(t, 0, 0, height);
    glow(t, 0, height + 0.79, 0.08, 3.3, 3.3, '#ff872d', 0.27);
    reflected(t, 0, 0.15, 1.38);
  }
}

function garland(g, x, z) {
  const path = [];
  for (let i = 0; i <= 35; i++) {
    const a = i * 0.178;
    const px = x + 0.92 * Math.cos(a) + 0.206 * Math.sin(2 * a),
      pz = z + 0.55 * Math.sin(a) + 0.045 * Math.cos(a * 3);
    path.push([px, 0.078, pz]);
    const r = i % 4 === 0 ? 0.094 : 0.069;
    ball(
      g,
      px,
      0.085,
      pz,
      r,
      r,
      r,
      i % 4 === 0 ? gilt : i % 2 ? '#ad4030' : '#278a89',
      i % 4 === 0 ? 'METAL' : 'GEM',
      10,
    );
  }
  curve(g, path, 0.023, bronze, 'METAL', true);
  star(g, x + 0.07, 0.038, z + 0.84, 0.27, gilt, 8, 0.57).rotation.x = -flat;
  ball(g, x + 0.07, 0.076, z + 0.84, 0.104, 0.054, 0.104, '#24a99d');
}

// The cords follow the folds of the curtain as it gathers at each knot.
// Small painted panels inset into the masonry, well behind the usable icons.
function panel(back, x, y, index) {
  const q = anchor(back, x, y, 0.18);
  box(q, 0, 0, 0, 1.26, 1.55, 0.11, '#925234', 0.024, 'WOOD');
  box(q, 0, 0, 0.062, 1.162, 1.452, 0.042, '#edac56');
  box(q, 0, 0, 0.09, 1.03, 1.32, 0.025, index % 2 ? '#be763e' : '#345584');
  const veil = ['#381326', '#ffd49b', '#532834'][index % 3];
  const robe = ['#994231', '#374073', '#b73821'][index % 3];
  const disc = pin(q, 0, 0.187, 0.11, 0.383, 0.022, '#f8b657', 'MATTE', 24);
  disc.rotation.x = flat;
  plate(
    q,
    0,
    0,
    0.128,
    [
      [-0.32, 0.04],
      [-0.2, 0.372],
      [0, 0.46],
      [0.217, 0.363],
      [0.33, 0.015],
      [0, -0.127],
    ],
    veil,
    'MATTE',
    0.012,
    0,
  );
  plate(
    q,
    0,
    0,
    0.148,
    [
      [-0.16, 0.259],
      [0.063, 0.314],
      [0.154, 0.218],
      [0.111, 0.012],
      [0.069, -0.18],
      [-0.08, -0.18],
      [-0.099, 0.003],
      [-0.173, 0.066],
    ],
    '#ed9f6d',
    'MATTE',
    0.01,
    0,
  );
  plate(
    q,
    0,
    0,
    0.16,
    [
      [-0.45, -0.653],
      [-0.356, -0.28],
      [0, -0.112],
      [0.312, -0.23],
      [0.445, -0.653],
    ],
    robe,
    'MATTE',
    0.01,
    0,
  );
  plate(
    q,
    0,
    0,
    0.18,
    [
      [-0.17, -0.184],
      [-0.092, -0.15],
      [0.153, -0.643],
      [0.064, -0.651],
    ],
    '#ffc682',
    'MATTE',
    0.01,
    0,
  );
}
function chancel(g, half) {
  const back = anchor(g, 0, 0, -7.85);
  box(back, 0, 0.4, -0.51, half * 4, 12, 0.4, '#14142f');
  for (let j = -2; j <= 3; j++) {
    for (let i = -4; i <= 4; i++) {
      box(
        back,
        3.14 * i + (j % 2) * 1.57,
        j * 1.19,
        -0.1,
        3.13,
        1.18,
        0.34,
        j % 2 ? '#1e2243' : '#24254b',
        0.019,
      );
    }
  }
  for (const s of [-1, 1]) {
    const x = s * Math.min(half * 0.72, 6.36);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) panel(back, x - s * i * 1.43, 0.14 + j * 1.76, j + 2 * i + (s > 0 ? 1 : 0));
    const pier = anchor(back, x + s * 1.32, 0, 0.48);
    pin(pier, 0, 0.31, 0, 0.51, 10, '#333254', 'MATTE', 12);
    for (const y of [-1.32, -1.04, 2.43, 2.64]) box(pier, 0, y, 0, 1.18, 0.217, 1.13, '#69545b', 0.046);
    glow(back, x, -0.3, 1.24, 5.8, 6.66, '#ed5619', 0.23);
  }
}
export function dressTable(g, { half, span, top, sprig, mist }) {
  chancel(g, half);
  // A broad bevel on the back and a narrower brass-bound edge at the player's end.
  const radius = half * 1.16;
  box(g, 0, -0.27, -0.27, 2 * radius, 0.38, 10.25, walnut, 0.13, 'WOOD');
  box(g, 0, -0.205, -0.27, 2 * radius + 0.02, 0.056, 10.28, bronze, 0.021, 'METAL');
  box(g, 0, -0.119, -0.27, radius * 2 - 0.14, 0.085, 10.14, '#e1b688', 0.037);
  const wide = half * 0.718;
  box(g, 0, -0.045, -0.25, wide * 2, 0.076, 9.48, '#2a3885', 0.025, 'CLOTH');
  for (const side of [-1, 1]) {
    for (const off of [0, 0.09, 0.28]) {
      box(
        g,
        side * (wide - off),
        0.003,
        -0.25,
        off === 0.09 ? 0.033 : 0.015,
        0.008,
        9.47,
        off === 0.09 ? gilt : bronze,
        0,
        'METAL',
      );
    }
    for (let i = 0; i < 26; i++) {
      box(
        g,
        side * (wide - 0.184),
        0.01,
        (i - 13) * 0.36,
        0.055,
        0.008,
        0.055,
        bronze,
        0,
        'METAL',
      ).rotation.y = 0.785;
    }
    lamps(g, side * (span + 1.35), -2.58, Math.min(1.08, (half * 1.15 - span) / 2.64), side, sprig);
    // Low, uneven candles and poppies fill out the ends of the altar.
    const cluster = anchor(g, side * (span + 1.28), 0, -1.17);
    cluster.scale.setScalar(Math.min(0.9, half / 10));
    candle(cluster, side * 0.48, 0, 0.48);
    candle(cluster, side * 0.98, -0.21, 1.27);
    const urn = anchor(cluster, -side * 0.32, 0, 0.2);
    lathe(
      urn,
      0,
      0,
      0,
      [
        [0, 0],
        [0.37, 0],
        [0.2, 0.14],
        [0.42, 0.27],
        [0.46, 0.56],
        [0.39, 0.635],
        [0.42, 0.71],
        [0, 0.71],
      ],
      gilt,
    );
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4,
        r = 0.16 + 0.031 * i;
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        y = 1.24 - 0.041 * i;
      ball(urn, x, y, z, 0.235, 0.19, 0.208, i % 2 ? '#b42113' : '#ef3420', 'MATTE', 9);
      ball(urn, x, y + 0.093, z + 0.127, 0.109, 0.086, 0.097, '#8c171a', 'MATTE', 7);
    }
    flowers(g, side * (span + 0.14), -1.32, side, 0.99, sprig);
    petals(g, side * span, -0.68, 1.18, 21);
    petals(g, side * 2.95, 0.42, 0.96, 11);
  }
  for (const z of [-5.21, 4.63]) box(g, 0, -0.058, z, 2 * radius - 0.2, 0.018, 0.046, gilt, 0, 'METAL');
  steps(g, span, top, -2.82);
  for (const s of [-1, 1]) {
    petals(g, s * (span - 0.57), -2.19, 0.39, 8, top + 0.02);
  }
  const corner = Math.min(half * 0.799, 7.67);
  const factor = Math.min(1.056, half / 8.27);
  for (const side of [-1, 1]) {
    const p = anchor(g, side * corner, 0, side < 0 ? 1.35 : 1.21);
    p.scale.setScalar(factor);
    shade(p, 0.08, 0.086, 3.55, 2.97, 0.015, 1);
    shade(p, 0.11, 0.025, 1.64, 1.48, 0.016, 1);
    if (side < 0) {
      censer(p, mist);
      garland(p, 0.555, 1.19);
    } else {
      offerings(p);
      const c = anchor(p, -0.27, 0, 1.67);
      candle(c, 0, 0, 0.23);
      reflected(c, 0, 0.12, 2.35);
    }
    petals(p, -0.42 * side, 1.05, 1.11, 18);
    flowers(p, -0.08 * side, 0.58, -side, 0.87, sprig);
  }
}

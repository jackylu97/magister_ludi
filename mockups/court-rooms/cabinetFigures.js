// Small objects for the cabinet. All bodies are modelled upright (+Y).
// One mould can wear different enamels and fittings across the collection.
import {
  T,
  glow,
  anchor,
  box,
  pin,
  ball,
  rod,
  ring,
  lathe,
  plate,
  star,
  curve,
  patch,
  bake,
  tau,
} from '../court-of-seven/studio';
import { interior } from './interior';
import { miniatures } from './folio';

const gold = '#f7bc5e',
  bronze = '#ad5e2f',
  light = '#ffe1a1',
  parchment = '#ffebbf',
  ink = '#18233e',
  port = '#922642',
  lacquer = '#c04335',
  lapis = '#234782',
  jade = '#18776f',
  metal = 'METAL';
const signs = [-1, 1];
function band(g, y, r, t = 0.018, c = gold) {
  ring(g, 0, y, 0, r, t, c, metal, 32).rotation.x = Math.PI / 2;
}
function jewel(g, x, y, z, r, c) {
  ball(g, x, y, z, r * 1.27, r * 1.27, r * 0.43, gold, metal, 10);
  ball(g, x, y, z + r * 0.3, r, r, r * 0.64, c, 'GEM', 10);
}
function leaf(g, x, y, z, size, tilt, c) {
  const a = anchor(g, x, y, z);
  a.rotation.z = tilt;
  a.scale.setScalar(size);
  plate(
    a,
    0,
    0,
    0,
    [
      [0, 0],
      [-0.22, 0.36],
      [-0.17, 0.68],
      [0, 1],
      [0.15, 0.75],
      [0.2, 0.42],
    ],
    c,
    'MATTE',
    0.048,
    0.012,
  );
  rod(a, [0, 0, 0.07], [0, 0.78, 0.07], 0.023, gold, metal, 0.008, 5);
}

// A scalloped two-handled cup, chased with little garnets.
function chalice(g, c) {
  lathe(
    g,
    0,
    0,
    0,
    [
      [0, 0],
      [0.245, 0],
      [0.254, 0.037],
      [0.182, 0.08],
      [0.07, 0.119],
      [0.046, 0.226],
      [0.095, 0.28],
      [0.087, 0.336],
      [0.19, 0.364],
      [0.3, 0.49],
      [0.354, 0.655],
      [0.363, 0.696],
      [0.313, 0.692],
      [0.258, 0.54],
      [0, 0.4],
    ],
    gold,
    metal,
    16,
  );
  lathe(
    g,
    0,
    0,
    0,
    [
      [0.12, 0.336],
      [0.251, 0.406],
      [0.309, 0.493],
      [0.352, 0.621],
    ],
    c,
    'GEM',
    16,
  );
  for (const y of [0.032, 0.29, 0.626, 0.687])
    band(g, y, y < 0.1 ? 0.25 : y < 0.4 ? 0.092 : 0.351, 0.016, light);
  for (const d of signs) {
    curve(
      g,
      [
        [d * 0.32, 0.633, 0],
        [d * 0.48, 0.685, 0],
        [d * 0.52, 0.61, 0],
        [d * 0.435, 0.479, 0],
        [d * 0.24, 0.4, 0],
      ],
      0.029,
      gold,
    );
    ball(g, d * 0.483, 0.685, 0, 0.042, 0.04, 0.04, light, metal, 10);
    leaf(g, d * 0.17, 0.449, 0.244, 0.132, -d * 0.35, gold);
  }
  star(g, 0, 0.536, 0.331, 0.12, light, 8, 0.55);
  jewel(g, 0, 0.536, 0.352, 0.058, port);
  // Wine and a cluster of grapes at the rim.
  pin(g, 0, 0.647, 0, 0.3, 0.02, port, 'GEM');
  for (let k = 0; k < 8; k++) {
    const angle = k * 2.42;
    ball(
      g,
      0.11 + Math.sin(angle) * 0.092,
      0.703 + 0.02 * k,
      0.046 + Math.cos(angle) * 0.094,
      0.067,
      0.067,
      0.067,
      k % 2 ? '#ab3154' : '#63274e',
      'GEM',
      10,
    );
  }
  leaf(g, 0.11, 0.765, 0.095, 0.234, 1.04, '#83af56');
  leaf(g, 0.154, 0.754, 0.07, 0.2, -0.73, jade);
}

function book(g, c) {
  // The book sits open on a sloping reading stand, each leaf curved near the binding.
  for (const d of signs) {
    const foot = anchor(g, d * 0.26, -0.415, -0.1);
    rod(foot, [0, 0, 0.205], [0, 0.523, -0.016], 0.035, bronze, 'WOOD');
    rod(foot, [0, 0, -0.18], [0, 0.523, -0.016], 0.029, bronze, 'WOOD');
    ball(foot, 0, 0, 0.205, 0.061, 0.041, 0.061, gold, metal, 10);
  }
  const a = anchor(g, 0, 0.006, 0.03);
  a.rotation.x = -0.35;
  box(a, 0, 0, -0.014, 0.092, 0.765, 0.142, c, 0.035, 'CLOTH');
  for (const d of signs) {
    const side = anchor(a);
    side.rotation.y = -d * 0.18;
    box(side, 0.27 * d, 0, 0, 0.54, 0.754, 0.085, c, 0.025, 'CLOTH');
    box(side, 0.264 * d, 0, 0.084, 0.48, 0.682, 0.096, '#db9f59', 0.02);
    for (const y of [-0.325, 0.325]) box(side, 0.497 * d, y, 0.045, 0.09, 0.096, 0.025, gold, 0.012, metal);
    for (let j = 0; j < 3; j++) {
      const h = (x) => 0.116 + j * 0.017 + Math.sin(x * Math.PI) * 0.053;
      const rows = signs.map((s) =>
        Array.from({ length: 13 }, (_, i) => [
          d * (0.008 + (0.49 * i) / 12),
          s * (0.334 - j * 0.003),
          h(i / 12),
        ]),
      );
      patch(side, rows, j === 2 ? parchment : '#eac086', 'MATTE', false);
      curve(side, rows[0], 0.0057, j === 2 ? light : bronze);
    }
    for (let i = 0; i < 7; i++) {
      const w = 0.405 - (i === 6 ? 0.11 : (i % 3) * 0.017);
      if (d === 1 && i < 4) continue;
      curve(
        side,
        Array.from({ length: 7 }, (_, k) => {
          const x = 0.084 + ((w - 0.084) * k) / 6;
          return [d * x, 0.218 - 0.068 * i, 0.159 + 0.054 * Math.sin(x * 6.31)];
        }),
        0.008,
        i === 0 ? lacquer : '#694540',
        'MATTE',
      );
    }
    if (d === 1) {
      ring(side, 0.25, 0.126, 0.219, 0.104, 0.011, bronze);
      star(side, 0.25, 0.126, 0.227, 0.137, lapis, 8, 0.354, 'MATTE');
      star(side, 0.25, 0.126, 0.242, 0.072, gold);
    }
  }
  plate(
    a,
    0,
    0,
    0.219,
    [
      [-0.07, -0.16],
      [-0.009, -0.16],
      [0.012, -0.45],
      [-0.024, -0.41],
      [-0.053, -0.455],
    ],
    lacquer,
    'CLOTH',
  );
  rod(g, [-0.55, -0.36, 0.19], [0.55, -0.36, 0.19], 0.038, bronze, 'WOOD');
}

function pennant(g, c) {
  const a = anchor(g, -0.235, 0, 0);
  rod(a, [0, -0.535, 0], [0, 0.478, 0], 0.022, bronze, 'WOOD');
  for (const h of [-0.46, -0.38, 0.32, 0.446]) pin(a, 0, h, 0, 0.039, 0.03, gold);
  ball(a, 0, 0.49, 0, 0.063, 0.064, 0.063, gold, metal, 12);
  star(a, 0, 0.564, 0, 0.09, light);
  const flag = (s, t) => [
    0.023 + s * 0.714,
    0.417 - 0.45 * t + Math.sin(s * tau + 0.32) * 0.066 - 0.034 * s,
    Math.sin(s * 5 + 0.35) * 0.104 + 0.024 * t,
  ];
  const strip = (t) => Array.from({ length: 17 }, (_, i) => flag(i / 16, t));
  patch(a, [strip(0), strip(0.5), strip(1)], c, 'CLOTH', false);
  for (const t of [0.035, 0.95]) curve(a, strip(t), 0.012, gold);
  for (let i = 0; i < 6; i++) {
    const [x, y, z] = flag(0.08 + i * 0.167, 1);
    rod(a, [x, y, z], [x + 0.005, y - 0.055, z], 0.009, light);
  }
  const sun = anchor(a, ...flag(0.414, 0.49));
  sun.position.z += 0.024;
  sun.rotation.y = 0.45;
  star(sun, 0, 0, 0, 0.155, light, 8, 0.5);
  star(sun, 0, 0, 0.012, 0.08, bronze);
  // A pair of folded ribbons under the banner.
  for (let i = 0; i < 2; i++)
    curve(
      a,
      [
        [0, 0.37, 0],
        [-0.09, 0.23, 0.05],
        [-0.18 + i * 0.035, 0.08, 0.03],
        [-0.14 + i * 0.047, -0.115 - i * 0.056, 0.05],
      ],
      0.021,
      i ? gold : port,
      'CLOTH',
    );
  pin(a, 0, -0.537, 0, 0.146, 0.087, gold, metal, 10, 0.074);
}

function dove(g) {
  const a = anchor(g);
  a.rotation.z = 0.115;
  // A carved alabaster bird and a gilt olive branch.
  ball(a, -0.025, -0.051, 0, 0.33, 0.18, 0.162, parchment, 'MATTE', 16).rotation.z = 0.1;
  ball(a, 0.219, 0.031, 0, 0.13, 0.183, 0.118, parchment, 'MATTE', 14).rotation.z = -0.53;
  ball(a, 0.296, 0.136, 0, 0.124, 0.115, 0.117, parchment, 'MATTE', 14);
  rod(a, [0.37, 0.132, 0.015], [0.521, 0.1, 0.016], 0.052, gold, metal, 0.004, 7);
  for (const s of signs) {
    ball(a, 0.335, 0.161, 0.104 * s, 0.019, 0.02, 0.018, ink, 'GEM', 8);
    const wing = anchor(a, 0.12, -0.069, s * 0.085);
    wing.rotation.x = s * 0.48;
    wing.rotation.z = s * 0.19;
    for (let i = 0; i < 5; i++) {
      const feather = anchor(wing, -i * 0.035, 0, s * 0.008 * i);
      feather.rotation.z = 0.24 + i * 0.201;
      feather.scale.y = 1 - i * 0.065;
      plate(
        feather,
        0,
        0,
        0,
        [
          [0, 0.008],
          [-0.115, 0.155],
          [-0.12, 0.333],
          [-0.032, 0.615],
          [0.026, 0.471],
          [0.069, 0.271],
          [0.071, 0.132],
        ],
        i % 2 ? '#f7cf94' : parchment,
        'MATTE',
        0.061,
        0.019,
      );
    }
    ball(wing, -0.097, 0.088, s * 0.048, 0.194, 0.105, 0.083, parchment, 'MATTE', 12).rotation.z = -0.38;
  }
  for (let i = 0; i < 3; i++) {
    const end = anchor(a, -0.194, -0.07, -0.05 * i);
    end.rotation.z = 0.25 - i * 0.23;
    plate(
      end,
      0,
      0,
      0,
      [
        [-0.06, 0],
        [-0.372, -0.104],
        [-0.431, 0.009],
        [-0.403, 0.101],
        [-0.089, 0.08],
      ],
      i === 1 ? '#f4d69c' : parchment,
      'MATTE',
      0.054,
      0.013,
    );
  }
  curve(
    a,
    [
      [0.433, 0.117, 0.028],
      [0.412, -0.11, 0.073],
      [0.255, -0.29, 0.08],
      [0.064, -0.329, 0.054],
    ],
    0.013,
    gold,
  );
  for (let i = 0; i < 5; i++) {
    const k = i * 0.254;
    leaf(
      a,
      0.425 - 0.29 * k * k,
      0.022 - 0.36 * k,
      0.087,
      0.14,
      (i % 2 ? 0.44 : 2.18) + k * 0.66,
      i % 2 ? '#80a73b' : '#468658',
    );
  }
  const mount = anchor(g, 0, -0.431, 0);
  pin(mount, 0, 0, 0, 0.215, 0.07, gold, metal, 16, 0.154);
  rod(mount, [0, 0, -0.05], [0, 0.291, -0.05], 0.044, bronze, metal, 0.026);
}

// Grain stores and a crenellated garrison use the same stonework.
function keep(g, c) {
  box(g, 0, -0.3, 0, 1, 0.12, 0.71, '#8f5639', 0.04, 'WOOD');
  box(g, 0, -0.12, 0.01, 0.77, 0.31, 0.46, '#deb076', 0.012);
  box(g, 0, 0.118, -0.103, 0.432, 0.624, 0.411, '#f8cc88', 0.023);
  box(g, 0, 0.398, -0.103, 0.488, 0.062, 0.46, gold, 0.011, metal);
  for (const d of signs) {
    box(g, d * 0.326, -0.028, 0.127, 0.246, 0.5, 0.382, '#efbd75', 0.013);
    box(g, d * 0.326, 0.19, 0.127, 0.285, 0.068, 0.417, c, 0.01);
    for (const t of [-1, 0, 1]) box(g, d * 0.326 + 0.103 * t, 0.253, 0.281, 0.065, 0.086, 0.097, c, 0.004);
    for (const y of [0.131, 0.277]) box(g, 0.093 * d, y, 0.109, 0.056, 0.1, 0.027, ink);
    box(g, d * 0.326, 0.042, 0.329, 0.053, 0.113, 0.026, ink);
  }
  for (let i = -2; i <= 2; i++) box(g, 0.101 * i, 0.464, 0.098, 0.069, 0.081, 0.095, c, 0.003);
  box(g, 0, -0.163, 0.256, 0.172, 0.171, 0.05, ink);
  ball(g, 0, -0.092, 0.255, 0.086, 0.089, 0.025, ink, 'MATTE', 10);
  for (let i = 0; i < 3; i++)
    box(g, 0, -0.24 - i * 0.038, 0.323 + 0.039 * i, 0.226 + i * 0.033, 0.04, 0.119, '#e6ae69', 0.006);
  for (let i = 0; i < 7; i++) {
    const x = -0.38 + 0.117 * i;
    const z = 0.39;
    rod(g, [x, -0.345, z], [x - 0.079, -0.163, z], 0.01, '#abb445');
    for (const s of signs)
      leaf(g, x - 0.04, -0.256, z, 0.105, 0.4 + s * 0.56, s === 1 ? '#acc852' : '#efbc49');
  }
}

function road(g, c) {
  // Twin arches with an arched cobblestone deck and two cypresses.
  box(g, 0, -0.182, 0, 1.32, 0.081, 0.473, '#3a948e', 0.028, 'GEM');
  for (let i = 0; i < 8; i++)
    box(g, -0.55 + 0.16 * i, -0.136, Math.sin(i * 2) * 0.15, 0.119, 0.008, 0.018, '#9cdccc');
  for (const s of signs) {
    const arch = anchor(g, 0.288 * s, -0.146, 0);
    for (let j = 0; j < 9; j++) {
      const k = ((j + 0.5) * Math.PI) / 9;
      const a = anchor(arch, 0.245 * Math.cos(k), 0.254 * Math.sin(k), 0);
      a.rotation.z = k - Math.PI / 2;
      box(a, 0, 0, 0, 0.089, 0.132, 0.315, j === 4 ? gold : '#ffd296', 0.007);
    }
  }
  for (const x of [-0.56, 0, 0.56]) box(g, x, 0.005, 0, 0.078, 0.291, 0.319, '#c27b4e', 0.01);
  box(g, 0, 0.167, 0, 1.264, 0.075, 0.335, c, 0.011);
  for (let i = -6; i <= 6; i++) box(g, i * 0.095, 0.23, 0, 0.09, 0.061, 0.36, parchment, 0.007);
  for (const [x, h] of [
    [-0.562, 0.388],
    [-0.453, 0.251],
    [0.56, 0.22],
  ]) {
    rod(g, [x, 0.25, 0], [x, 0.4, 0], 0.021, bronze, 'WOOD');
    ball(g, x, 0.31 + h / 2, 0, 0.078, h * 0.58, 0.081, x > 0 ? jade : '#62894b', 'GROVE', 10);
  }
}

function armillary(g, c) {
  pin(g, 0, -0.472, 0, 0.289, 0.064, bronze, 'WOOD', 20, 0.246);
  pin(g, 0, -0.429, 0, 0.249, 0.036, gold);
  pin(g, 0, -0.356, 0, 0.087, 0.142, gold, metal, 12, 0.049);
  const sky = anchor(g, 0, 0.096, 0);
  sky.rotation.z = -0.38;
  ring(sky, 0, 0, 0, 0.42, 0.028, gold);
  for (const d of signs) {
    rod(sky, [0, d * 0.3, 0], [0, d * 0.509, 0], 0.018, gold);
    ball(sky, 0, d * 0.478, 0, 0.036, 0.045, 0.036, light, metal);
    ring(sky, 0, d * 0.135, 0, 0.292, 0.012, light).rotation.x = Math.PI / 2;
    ring(sky, 0, 0, 0, 0.332, 0.017, gold).rotation.y = d * 1;
  }
  ball(sky, 0, 0, 0, 0.164, 0.164, 0.164, c, 'GEM', 20);
  ring(sky, 0, 0, 0, 0.364, 0.033, bronze).rotation.x = 1.27;
  ring(sky, 0, 0, 0, 0.364, 0.017, light).rotation.x = 1.27;
  for (let j = 0; j < 16; j++) {
    const a = (tau * j) / 16;
    star(sky, 0.422 * Math.cos(a), 0.422 * Math.sin(a), 0.032, j % 4 ? 0.014 : 0.038, light);
  }
  ball(sky, 0.33, 0.085, 0.145, 0.054, 0.054, 0.054, lacquer, 'GEM');
  star(sky, 0, 0.54, 0, 0.086, light);
}
function hearth(g, c) {
  for (const d of signs) rod(g, [d * 0.225, -0.436, 0.122], [d * 0.14, -0.116, 0.122], 0.029, gold);
  lathe(
    g,
    0,
    -0.447,
    0,
    [
      [0, 0],
      [0.25, 0],
      [0.198, 0.068],
      [0.065, 0.125],
      [0.088, 0.206],
      [0.26, 0.257],
      [0.321, 0.399],
      [0, 0.37],
    ],
    c,
    'GEM',
    12,
  );
  band(g, -0.048, 0.32, 0.032);
  band(g, -0.24, 0.116);
  for (let j = -1; j <= 1; j++) {
    const flame = anchor(g, j * 0.112, -0.059, 0.021 + j * 0.03);
    flame.scale.setScalar(j ? 0.72 : 1);
    flame.rotation.z = j * -0.421;
    plate(
      flame,
      0,
      0,
      0,
      [
        [0, 0],
        [-0.125, 0.053],
        [-0.131, 0.216],
        [-0.036, 0.38],
        [0.056, 0.558],
        [0.069, 0.341],
        [0.147, 0.166],
        [0.089, 0.036],
      ],
      j ? '#e26121' : '#ffae32',
      'MATTE',
      0.076,
      0.025,
    );
  }
  star(g, 0, -0.14, 0.319, 0.087, light, 6);
}
function shrine(g, c) {
  pin(g, 0, -0.324, 0, 0.382, 0.118, bronze, 'WOOD', 8);
  box(g, 0, -0.168, 0, 0.473, 0.301, 0.372, c, 0.019, 'GEM');
  for (const d of signs) rod(g, [0.21 * d, -0.285, 0.187], [0.21 * d, 0.01, 0.187], 0.018, gold);
  star(g, 0, -0.146, 0.2, 0.105, light, 8, 0.36);
  box(g, 0, 0.014, 0, 0.613, 0.062, 0.459, gold, 0.02, metal);
  for (const d of signs) {
    const arch = anchor(g, d * 0.228, 0.165, -0.06);
    rod(arch, [0, -0.15, 0], [0, 0.11, 0], 0.022, gold);
    ball(arch, 0, 0.144, 0, 0.056, 0.056, 0.056, light);
  }
  ring(g, 0, 0.296, 0, 0.234, 0.019, gold);
  ball(g, 0, 0.306, 0, 0.162, 0.162, 0.162, '#f18948', 'GEM', 14);
  star(g, 0, 0.3, 0.16, 0.103, light);
}
function ship(g, c) {
  plate(
    g,
    0,
    0,
    -0.125,
    [
      [-0.478, -0.1],
      [0.31, -0.16],
      [0.537, -0.016],
      [0.285, -0.325],
      [-0.355, -0.325],
    ],
    bronze,
    'WOOD',
    0.25,
    0.024,
  );
  curve(
    g,
    [
      [-0.5, -0.08, 0.14],
      [0, -0.127, 0.14],
      [0.318, -0.115, 0.14],
      [0.532, 0, 0.14],
    ],
    0.022,
    gold,
  );
  for (let i = -2; i <= 2; i++) jewel(g, i * 0.117, -0.208, 0.145, 0.029, c);
  rod(g, [-0.088, -0.117, 0], [-0.088, 0.525, 0], 0.023, gold);
  for (const d of signs) {
    const a = anchor(g, -0.09, 0, 0.037);
    a.scale.x = d > 0 ? 1 : -0.761;
    patch(
      a,
      [
        [
          [0.037, -0.045, 0],
          [0.286, -0.017, 0.097],
          [0.47, 0.071, 0],
        ],
        [
          [0.037, 0.218, 0],
          [0.152, 0.279, 0.074],
          [0.286, 0.309, 0],
        ],
        [
          [0.037, 0.486, 0],
          [0.067, 0.48, 0.01],
          [0.116, 0.451, 0],
        ],
      ],
      d > 0 ? parchment : c,
      'CLOTH',
    );
  }
  star(g, 0.064, 0.165, 0.139, 0.091, lacquer, 6);
}
function moth(g, c) {
  for (const s of signs) {
    const wing = anchor(g);
    wing.rotation.y = -s * 0.42;
    wing.scale.x = s;
    plate(
      wing,
      0,
      0,
      0,
      [
        [0, 0],
        [0.131, 0.203],
        [0.52, 0.412],
        [0.481, 0.151],
        [0.337, 0.012],
        [0.137, -0.061],
      ],
      c,
      'GEM',
      0.06,
      0.018,
    );
    plate(
      wing,
      0,
      0,
      0,
      [
        [0, 0.018],
        [0.3, -0.007],
        [0.36, -0.18],
        [0.267, -0.404],
        [0.223, -0.262],
        [0.066, -0.156],
      ],
      '#a75266',
      'MATTE',
      0.065,
      0.015,
    );
    for (const [x, y] of [
      [0.305, 0.167],
      [0.214, -0.121],
    ])
      jewel(wing, x, y, 0.08, 0.067, lapis);
    curve(
      g,
      [
        [0, 0.094, 0.036],
        [s * 0.046, 0.272, 0],
        [s * 0.152, 0.347, 0],
      ],
      0.012,
      gold,
    );
  }
  ball(g, 0, 0, 0.086, 0.052, 0.245, 0.052, gold, metal);
}

// Terracotta roofs and wheat distinguish the storehouses from a sanctuary.
function granary(g) {
  box(g, 0, -0.313, 0, 0.911, 0.11, 0.591, '#975735', 0.042, 'WOOD');
  for (const [x, z, height] of [
    [0.192, -0.076, 0.593],
    [-0.202, 0.028, 0.431],
  ]) {
    const tower = anchor(g, x, -0.26, z);
    pin(tower, 0, height / 2, 0, 0.204, height, parchment, 'MATTE', 12, 0.177);
    for (let i = 0; i < 12; i++) {
      const angle = (tau * i) / 12;
      const pole = anchor(tower);
      pole.rotation.y = angle;
      rod(pole, [0, 0, 0.197], [0, height, 0.175], 0.014, bronze, 'WOOD');
    }
    band(tower, 0.052, 0.197, 0.02, bronze);
    band(tower, height - 0.077, 0.18, 0.016, bronze);
    pin(tower, 0, height + 0.08, 0, 0.248, 0.181, lacquer, 'MATTE', 12, 0.04);
    band(tower, height - 0.01, 0.232, 0.018, gold);
    ball(tower, 0, height + 0.189, 0, 0.042, 0.052, 0.042, gold, metal, 10);
    box(tower, 0, 0.102, 0.193, 0.12, 0.197, 0.032, '#663736', 0.008, 'WOOD');
    for (const side of signs) rod(tower, [side * 0.066, 0, 0.222], [side * 0.066, 0.203, 0.214], 0.013, gold);
  }
  sheaf(anchor(g, 0.052, -0.28, 0.285));
}
function harvest(g) {
  pin(g, 0, -0.204, 0, 0.244, 0.072, bronze, 'WOOD', 12, 0.204);
  pin(g, 0, -0.141, 0, 0.195, 0.065, gold, metal, 12, 0.146);
  const wheat = anchor(g, 0, -0.14, 0);
  wheat.scale.setScalar(1.65);
  for (const d of signs) leaf(wheat, d * 0.04, 0.012, 0, 0.324, d * 0.951, jade);
  sheaf(wheat);
}
function sheaf(wheat) {
  for (let i = -2; i <= 2; i++) {
    const ear = anchor(wheat, i * 0.04);
    ear.rotation.z = -i * 0.237;
    rod(ear, [0, 0, 0], [0, 0.38, 0], 0.011, gold);
    for (let k = 0; k < 5; k++) {
      const side = k % 2 ? 1 : -1;
      ball(
        ear,
        0.016 * side,
        0.259 + k * 0.035,
        0.025,
        0.024,
        0.043,
        0.023,
        i % 2 ? '#ffa22f' : '#fdd85e',
        'MATTE',
        8,
      ).rotation.z = -side * 0.53;
    }
  }
  box(wheat, 0, 0.115, 0.019, 0.264, 0.044, 0.061, port, 0.014);
  jewel(wheat, 0, 0.11, 0.068, 0.041, lapis);
}
function scales(g, c) {
  pin(g, 0, -0.383, 0, 0.274, 0.067, bronze, 'WOOD', 16, 0.228);
  pin(g, 0, -0.318, 0, 0.196, 0.08, gold, metal, 16, 0.095);
  rod(g, [0, -0.282, 0], [0, 0.35, 0], 0.046, c, metal, 0.021);
  for (const d of signs) {
    const x = d * 0.349,
      y = 0.198 + d * 0.047;
    curve(
      g,
      [
        [0, 0.262, 0.017],
        [x * 0.64, y - 0.05, 0.018],
        [x, y, 0],
      ],
      0.022,
      gold,
    );
    for (const side of signs) rod(g, [x, y, 0], [x + side * 0.155, y - 0.338, 0], 0.008, light);
    const bowl = anchor(g, x, y - 0.428, 0);
    lathe(
      bowl,
      0,
      0,
      0,
      [
        [0, 0],
        [0.106, 0.036],
        [0.164, 0.098],
        [0, 0.075],
      ],
      gold,
      metal,
      16,
    );
    band(bowl, 0.096, 0.154, 0.014);
    ball(g, x, y, 0, 0.037, 0.037, 0.037, light, metal);
  }
  star(g, 0, 0.29, 0.058, 0.14, gold, 8, 0.48);
  jewel(g, 0, 0.29, 0.086, 0.055, port);
}
function fountain(g, c) {
  pin(g, 0, -0.285, 0, 0.396, 0.137, parchment, 'MATTE', 12, 0.481);
  pin(g, 0, -0.213, 0, 0.436, 0.019, c, 'GEM', 24);
  band(g, -0.214, 0.464, 0.022);
  pin(g, 0, -0.07, 0, 0.087, 0.282, bronze, metal, 12, 0.063);
  lathe(
    g,
    0,
    0.031,
    0,
    [
      [0, 0],
      [0.181, 0.043],
      [0.226, 0.12],
      [0, 0.086],
    ],
    parchment,
    'MATTE',
    16,
  );
  band(g, 0.153, 0.217, 0.018);
  for (let i = 0; i < 7; i++) {
    const a = anchor(g);
    a.rotation.y = (tau * i) / 7;
    curve(
      a,
      [
        [0.185, 0.146, 0],
        [0.254, 0.141, 0],
        [0.296, 0.015, 0],
        [0.312, -0.205, 0],
      ],
      0.018,
      '#56cddb',
      'GEM',
    );
  }
  ball(g, 0, 0.215, 0, 0.094, 0.102, 0.093, c, 'GEM', 12);
  rod(g, [0, 0.263, 0], [0, 0.463, 0], 0.087, c, 'GEM', 0.003, 12);
}
function school(g, c) {
  for (let i = 0; i < 3; i++) {
    const tome = anchor(g, 0, -0.295 + 0.168 * i, 0);
    tome.rotation.y = 0.22 * (i % 2 ? 1 : -1);
    box(tome, 0, 0, 0, 0.627, 0.137, 0.419, parchment, 0.012);
    const binding = i === 1 ? port : c;
    box(tome, 0, 0, 0.194, 0.671, 0.166, 0.098, binding, 0.039, 'CLOTH');
    for (const d of signs) {
      box(tome, 0, d * 0.071, 0, 0.665, 0.023, 0.45, binding, 0.006, 'CLOTH');
      for (const x of [0.215, 0.26]) box(tome, d * x, 0, 0.237, 0.023, 0.136, 0.02, gold, 0.005, metal);
    }
    star(tome, 0, 0, 0.247, 0.063, gold, 6);
  }
  const finial = anchor(g, 0, 0.19, 0);
  pin(finial, 0, -0.031, 0, 0.169, 0.085, gold);
  star(finial, 0, 0.145, 0, 0.239, gold, 8, 0.53);
  jewel(finial, 0, 0.145, 0.025, 0.079, c);
}
const moulds = {
  ...miniatures,
  granary,
  scales,
  harvest,
  fountain,
  school,
  pennant,
  dove,
  chalice,
  book,
  keep,
  road,
  armillary,
  hearth,
  shrine,
  ship,
  moth,
};
const portraits = {
  theMarchmen: ['pennant', lacquer],
  thePublicPeace: ['dove'],
  commonFestivals: ['chalice', jade],
  theHorrea: ['granary'],
  theEncyclopedia: ['book', lapis],
  theFarmingGarrisons: ['keep', jade],
  localClerks: ['quill'],
  theCommonRoad: ['road', bronze],
  hypatia: ['armillary', lapis],
  keeperOfTheHearth: ['hearth', jade],
  ancestorWorship: ['shrine', port],
  theForbiddenSilks: ['moth', '#813663'],
  aristocracy: ['crown'],
  pytheas: ['ship', jade],
  thePrintersCharter: ['book', port],
  wallsOfUruk: ['keep', lapis],
  hallOfDeeds: ['shrine', lapis],
  templeOfThoth: ['temple'],
  theatreOfDionysus: ['temple'],
  theJinshi: ['quill'],
  theGiftOfTheRiver: ['road', jade],
  theSurveyorsCharter: ['armillary', jade],
  theVigilOfArms: ['pennant', port],
  theCharteredMetropolis: ['keep', lacquer],
  theHonouredDead: ['shrine', jade],
  thePhilosophersPeaks: ['armillary', jade],
  theHydraulicEmpire: ['road', lapis],
  thePrinceBishops: ['crown'],
  theSeedGrain: ['harvest'],
  boughtAndPaidFor: ['scales', jade],
  theAgeOfImprovement: ['orb'],
  theWaterBoards: ['road', lapis],
  theTempleBaths: ['fountain', '#238b9c'],
  theRegimentalSchools: ['school', lapis],
  theRoyalArt: ['chalice', port],
  theBookOfFires: ['book', lacquer],
  theAlembic: ['chalice', lapis],
};
const byForm = {
  government: 'crown',
  legacy: 'orb',
  holyCity: 'temple',
  belief: 'hearth',
  charter: 'quill',
  wonder: 'temple',
  timed: 'glass',
  doctrine: 'book',
  commission: 'orb',
};
const byInk = { economic: 'ship', military: 'pennant', civic: 'book' };
const enamels = [lapis, port, jade, '#ce6238', '#765290'];
export function figureSpec(entry, inkType) {
  const [shape, color] = portraits[entry.card] ?? [byForm[entry.form] ?? byInk[inkType] ?? 'cards'];
  const tone =
    color ??
    enamels[Array.from(entry.card ?? entry.key).reduce((n, l) => n + l.charCodeAt(0), 0) % enamels.length];
  return shape + '/' + tone;
}

// Centre the carved body by its real extents, including tilted wings and poles.
// All instances share the baked geometry. The plinth stays put when a piece lifts.
export function makeFigure(spec) {
  const [shape, tone] = spec.split('/');
  const asset = new T.Group();
  const obj = anchor(asset);
  moulds[shape](obj, tone);
  obj.rotation.set(0.2, shape === 'dove' || shape === 'quill' ? 0.18 : -0.26, 0);
  const bounds = new T.Box3().setFromObject(obj, true);
  const size = bounds.getSize(new T.Vector3());
  const centre = bounds.getCenter(new T.Vector3());
  const scale = Math.min(0.82 / size.y, 1.04 / size.x);
  obj.scale.setScalar(scale);
  const foot = ['road', 'keep', 'temple', 'crown', 'book', 'granary'].includes(shape) ? -0.37 : -0.329;
  obj.position.set(-centre.x * scale, foot - bounds.min.y * scale, -centre.z * scale);
  bake(asset);
  interior(asset);
  return asset;
}
export function makeStand() {
  const g = new T.Group();
  glow(g, 0.052, -0.47, -0.74, 2.42, 0.32, '#0b0417', 1, false);
  glow(g, 0.14, -0.494, -0.73, 2, 0.132, '#0b0417', 1, false);
  const a = anchor(g, 0, -0.392, 0);
  a.rotation.x = 0.178;
  pin(a, 0, -0.022, 0, 0.414, 0.073, '#54252a', 'WOOD', 24, 0.437);
  pin(a, 0, 0.018, 0, 0.45, 0.041, bronze, metal, 24, 0.454);
  pin(a, 0, 0.054, 0, 0.431, 0.046, '#3f2230', 'WOOD', 24, 0.415);
  pin(a, 0, 0.08, 0, 0.419, 0.019, gold, metal, 24);
  pin(a, 0, 0.093, 0, 0.382, 0.014, '#733336', 'CLOTH', 24);
  for (const s of signs) {
    for (let i = 1; i < 4; i++)
      ball(a, s * i * 0.082, 0.011, 0.463 - i * i * 0.01, 0.012, 0.012, 0.011, light, metal, 6);
  }
  star(a, 0, 0.002, 0.468, 0.044, light);
  glow(a, 0.013, 0.113, 0, 1.16, 0.92, '#120519', 0.94, false).rotation.x = -Math.PI / 2;
  bake(g);
  interior(g);
  return g;
}

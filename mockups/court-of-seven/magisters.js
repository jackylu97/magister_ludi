import {
  anchor,
  ball,
  curve,
  gilt,
  gold,
  ink,
  patch,
  pearl,
  pin,
  plate,
  ring,
  rod,
  star,
  glow,
  tau,
} from './studio.js';

const robes = [
  { silk: '#07686c', mantle: '#16374c', lining: '#56b39a', enamel: '#2ab6ac', veil: '#12283c' },
  { silk: '#2d376e', mantle: '#191638', lining: '#b486db', enamel: '#ac5bc7', veil: '#221837' },
  { silk: '#982938', mantle: '#491836', lining: '#e48052', enamel: '#f94e31', veil: '#381431' },
];
const signs = [-1, 1];
const series = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

function mask(g, i, cloth) {
  // Horizontal sections through the brow, cheekbones, nose and chin.
  const rows = [
    [0.66, 0.24, 0.18, 0.26, 0.27, 0.26],
    [0.42, 0.47, 0.24, 0.36, 0.41, 0.42],
    [0.15, 0.51, 0.31, 0.44, 0.49, 0.52],
    [0.085, 0.49, 0.25, 0.393, 0.433, 0.52],
    [-0.005, 0.49, 0.27, 0.375, 0.424, 0.57],
    [-0.12, 0.46, 0.27, 0.435, 0.47, 0.65],
    [-0.18, 0.43, 0.27, 0.427, 0.463, 0.655],
    [-0.22, 0.42, 0.25, 0.4, 0.448, 0.498],
    [-0.32, 0.37, 0.25, 0.395, 0.46, 0.477],
    [-0.38, 0.34, 0.22, 0.373, 0.432, 0.425],
    [-0.52, 0.26, 0.22, 0.333, 0.4, 0.397],
    [-0.66, 0.085, 0.24, 0.3, 0.32, 0.34],
  ];
  for (const s of signs) {
    patch(
      g,
      rows.map(([y, w, a, b, c, d]) => [
        [s * w, y, a],
        [s * w * 0.61, y + (y === 0.15 ? 0.045 : 0), b],
        [s * w * 0.22, y, c],
        [0, y, d],
      ]),
      i === 1 ? '#efb969' : '#d69755',
      'METAL',
    );
    const eye = anchor(g, s * 0.249, 0.054, 0.425);
    eye.rotation.y = s * 0.35;
    eye.rotation.z = s * 0.18;
    plate(
      eye,
      0,
      0,
      0,
      [
        [-0.167, 0],
        [0, 0.054],
        [0.17, 0],
        [0, -0.048],
      ],
      ink,
      'FLAT',
      0.02,
      0,
    );
    ball(eye, 0, 0, 0.027, 0.047, 0.021, 0.011, '#fff3ab', 'FLAT', 8);
    const line = [
      [0.4, 0.094, 0.342],
      [0.36, -0.03, 0.409],
      [0.33, -0.22, 0.403],
      [0.22, -0.49, 0.389],
      [0.063, -0.64, 0.34],
    ];
    curve(
      g,
      line.map(([x, y, z]) => [s * x, y, z]),
      0.012,
      '#64362c',
      'MATTE',
    );
    star(g, s * 0.276, -0.185, 0.451, 0.046, gilt, 4, 0.36);
    plate(
      g,
      s * 0.46,
      -0.28,
      0.25,
      [
        [0, 0.29],
        [0.074, 0.03],
        [0, -0.28],
        [-0.074, 0.03],
      ],
      gold,
    );
    ball(g, s * 0.46, -0.27, 0.29, 0.038, 0.076, 0.034, cloth.enamel);
  }
  star(g, 0, -0.448, 0.427, 0.066, '#9b5230', 4, 0.22);
  star(g, 0, 0.301, 0.485, 0.122, gilt, 8, 0.37);
  ball(g, 0, 0.302, 0.51, 0.053, 0.074, 0.042, cloth.enamel);
}

function headdress(g, i, c) {
  const lining = [
    [0, 0.91, 0.31],
    [0.34, 0.71, 0.42],
    [0.58, 0.38, 0.445],
    [0.61, -0.01, 0.41],
    [0.665, -0.43, 0.39],
    [0.8, -0.76, 0.44],
    [1.04, -1.15, 0.45],
  ];
  const over = [
    [0, 1.13, 0.02],
    [0.54, 0.94, 0.05],
    [0.74, 0.51, 0.099],
    [0.83, 0.08, 0.045],
    [0.95, -0.39, -0.045],
    [1.1, -0.77, -0.04],
    [1.31, -1.08, -0.12],
  ];
  const side = (arr, s, dx = 0, dz = 0) => arr.map(([x, y, z]) => [s * (x + dx), y, z + dz]);
  for (const s of signs) {
    patch(
      g,
      [
        side(lining, s),
        side(over, s),
        side(
          over.map(([x, y]) => [x * 0.83, y - 0.19, -0.61]),
          s,
        ),
        side(
          over.map(([, y]) => [0, y - 0.35, -0.93]),
          s,
        ),
      ],
      c.silk,
    );
    patch(
      g,
      [
        side(lining, s),
        side(lining, s, -0.14, -0.26),
        side(
          lining.map(([, y]) => [0, y - 0.08, -0.23]),
          s,
        ),
      ],
      '#100f24',
    );
    curve(g, side(lining, s), 0.034, gilt);
    curve(
      g,
      side(
        lining.map(([x, y, z], j) => [
          x * 0.77 + over[j][0] * 0.23,
          y * 0.77 + over[j][1] * 0.23,
          z * 0.77 + over[j][2] * 0.23,
        ]),
        s,
        0.0,
        0.017,
      ),
      0.013,
      gold,
    );
    for (let k = 0; k < 3; k++) {
      const x = s * (0.74 + k * 0.079),
        y = -0.19 - 0.233 * k;
      star(g, x, y, 0.238, 0.047, gilt);
    }
    if (i === 0) {
      // Paired repoussé laurel leaves.
      for (let j = 0; j < 6; j++) {
        const x = s * (0.18 + j * 0.118),
          y = 0.62 - j * 0.048;
        const leaf = anchor(g, x, y, 0.49 - j * 0.012);
        leaf.rotation.z = -s * (0.3 + j * 0.116);
        const l = 0.4 + 0.085 * Math.sin(j * 0.73);
        patch(
          leaf,
          [
            [
              [-0.01, 0.0, 0.0],
              [-0.12, l * 0.48, 0],
              [0, l, 0.045],
            ],
            [
              [0, 0, 0.0],
              [0.0, l * 0.42, 0.11],
              [0, l, 0.045],
            ],
            [
              [0.01, 0, 0.0],
              [0.102, l * 0.52, 0],
              [0.001, l, 0.045],
            ],
          ],
          j % 2 ? gilt : gold,
          'METAL',
        );
      }
    } else if (i === 2) {
      const horn = anchor(g, s * 0.452, 0.52, 0.19);
      const points = [
        [0, 0, 0.13],
        [s * 0.38, 0.139, 0.22],
        [s * 0.52, 0.38, 0.17],
        [s * 0.57, 0.73, 0.075],
        [s * 0.51, 1.024, 0.005],
      ];
      patch(
        horn,
        points.map(([x, y, w]) =>
          series(11, (j) => [
            x + w * Math.cos((j * tau) / 10),
            y - w * 0.3 * Math.cos((j * tau) / 10),
            w * Math.sin((j * tau) / 10),
          ]),
        ),
        gold,
        'METAL',
      );
      rod(g, [s * 0.76, 0.691, 0.25], [s * 0.92, -0.4, 0.15], 0.009, gilt);
      star(g, s * 0.92, -0.4, 0.15, 0.13);
    } else {
      for (let k = 0; k < 4; k++) {
        const thorn = anchor(g, s * (0.191 + k * 0.145), 0.504 - k * 0.044, 0.48 - k * 0.02);
        thorn.rotation.z = -s * (0.16 + 0.12 * k);
        pin(thorn, 0, 0.305 - k * 0.046, 0, 0.117, 0.73 - k * 0.09, gilt, 'METAL', 5, 0.004);
      }
    }
  }
  const rim = [
    [-0.65, 0.43, 0.383],
    [-0.36, 0.508, 0.448],
    [0, 0.56, 0.503],
    [0.36, 0.508, 0.448],
    [0.65, 0.43, 0.383],
  ];
  curve(g, rim, 0.048, gold);
  curve(
    g,
    rim.map(([x, y, z]) => [x, y + 0.085, z]),
    0.019,
    gilt,
  );
  const center = anchor(g, 0, 0.6, 0.51);
  star(center, 0, 0, 0, i === 1 ? 0.47 : 0.268, gold, 8, 0.46);
  ring(center, 0, 0, 0.035, 0.123, 0.027, gilt);
  ball(center, 0, 0, 0.059, 0.108, 0.14, 0.072, c.enamel);
  if (i === 1) star(center, 0, 0.456, 0, 0.11, '#fff1a6', 4, 0.3, 'FLAT');
}

function cape(g, c) {
  const shell = [
    [0.68, 1.77, 0.8, -0.18],
    [1.63, 1.79, 0.893, -0.133],
    [2.56, 1.56, 0.75, -0.1],
    [2.89, 1.23, 0.64, -0.06],
    [3.14, 0.73, 0.62, -0.07],
    [3.28, 0.437, 0.295, -0.096],
  ];
  patch(
    g,
    shell.map(([y, w, d, z], k) =>
      series(33, (j) => {
        const a = (j * tau) / 32,
          t = 1 + Math.cos(a * 10 + 0.53 * k) * 0.049;
        return [w * t * Math.sin(a), y, z + d * t * Math.cos(a)];
      }),
    ),
    c.mantle,
  );
  for (const s of signs) {
    const seams = [
      [
        [0.48, 3.12, 0.46],
        [0.91, 2.98, 0.413],
        [1.32, 2.82, 0.314],
        [1.71, 2.58, 0.061],
        [1.91, 2.09, -0.097],
        [1.84, 1.04, 0.18],
      ],
      [
        [0.22, 2.87, 0.76],
        [0.872, 2.86, 0.704],
        [1.31, 2.76, 0.565],
        [1.52, 2.5, 0.58],
        [1.71, 2.02, 0.49],
        [1.69, 0.88, 0.57],
      ],
      [
        [0, 2.55, 0.86],
        [0.87, 2.7, 0.75],
        [1.276, 2.635, 0.6],
        [1.492, 2.36, 0.66],
        [1.58, 1.96, 0.7],
        [1.69, 0.89, 0.6],
      ],
      [
        [0, 2.21, 0.79],
        [0.757, 2.42, 0.796],
        [1.13, 2.552, 0.745],
        [1.394, 2.32, 0.746],
        [1.524, 1.936, 0.73],
        [1.55, 0.8, 0.75],
      ],
    ].map((row) => row.map(([x, y, z]) => [x * s, y, z]));
    patch(g, seams, c.silk);
    curve(g, seams[3], 0.043, gold);
    curve(g, seams[2], 0.021, c.lining, 'CLOTH');
    const broad = seams[3].map(([x, y, z]) => [x * 0.87, y - 0.19, z + 0.05]);
    patch(g, [seams[3], broad], c.veil);
    curve(g, broad, 0.022, gilt);
    for (let k = 0; k < 5; k++) star(g, s * (0.2 + 0.21 * k), 2.164 + 0.066 * k, 0.873, 0.064, gilt);
    for (let k = 0; k < 2; k++) {
      const chain = series(13, (j) => [
        s * (0.017 + (1.23 * j) / 12),
        1.75 - k * 0.23 + 0.57 * (j / 12) ** 2,
        0.873 - (0.079 * j) / 12,
      ]);
      curve(g, chain, 0.015, gilt);
      chain.forEach(([x, y, z], j) => {
        if (j % 2) ball(g, x, y, z, 0.044, 0.051, 0.038, gold, 'METAL', 8);
      });
    }
  }
  ring(g, 0, 2.18, 0.94, 0.236, 0.048, gold);
  star(g, 0, 2.18, 0.92, 0.368, gold, 10, 0.51);
  ball(g, 0, 2.18, 0.96, 0.174, 0.2, 0.091, c.enamel);
  star(g, 0, 1.774, 0.94, 0.119, gilt);
}

function sleeve(g, s, f, c) {
  const joint = [s * 1.42, 1.85, 0.21];
  const low = [s * 1.72, 0.56, 1.19];
  const wrist = [s * 1.14, f ? 0.66 : 0.52, 2.15];
  rod(g, joint, low, 0.53, c.silk, 'CLOTH', 0.71);
  rod(g, low, wrist, 0.69, c.silk, 'CLOTH', 0.36);
  for (let k = 0; k < 4; k++) {
    const t = 0.1 + k * 0.2;
    const sh = anchor(g, ...low.map((v, j) => v * t + wrist[j] * (1 - t)));
    sh.rotation.y = -s * 0.53;
    ring(
      sh,
      0,
      0,
      0,
      0.4 + k * 0.065,
      k === 0 ? 0.062 : 0.018,
      k < 2 ? gold : c.lining,
      k < 2 ? 'METAL' : 'CLOTH',
      14,
    );
  }
  const hand = anchor(g, ...wrist);
  hand.rotation.y = -s * 0.48;
  ball(hand, 0, 0, 0.27, 0.258, 0.131, 0.36, '#332033', 'CLOTH', 10);
  for (let k = -1; k < 3; k++) {
    const d = 0.51 - 0.041 * k * k,
      x = k * 0.106 - 0.046;
    rod(hand, [x, 0.02, 0.33], [x, -0.021, d], 0.058, gold, 'METAL', 0.054, 7);
    rod(hand, [x, -0.021, d], [x, -0.107, d + 0.11], 0.057, gilt, 'METAL', 0.028, 7);
  }
}

export function magister(stage, i) {
  const s = i - 1,
    c = robes[i];
  const person = anchor(stage, s * 5.9, s ? -0.54 : 0.13, s ? -2.28 : -5.13);
  person.rotation.y = -s * 0.42;
  if (!s) person.scale.setScalar(1.075);
  cape(person, c);
  const head = anchor(person, 0, 3.79, 0.195);
  head.rotation.x = 0.055;
  head.rotation.z = s * 0.084;
  for (const sign of signs) glow(head, sign * 0.243, 0.056, 0.496, 0.29, 0.178, '#ffe07b', 0.83);
  mask(head, i, c);
  headdress(head, i, c);
  for (const side of signs) sleeve(person, side, side === s, c);
  const halo = anchor(person, 0, 3.859, -1.055);
  const radius = s ? 1.477 : 1.847;
  for (const r of [radius * 0.81, radius * 0.878, radius, radius + 0.068])
    ring(halo, 0, 0, 0, r, r === radius ? 0.031 : 0.012, r === radius ? gilt : gold, 'METAL', 96);
  for (let k = 0; k < 64; k++) {
    const sp = anchor(halo);
    sp.rotation.z = (k * tau) / 64;
    const n = k % 4 === 0;
    rod(
      sp,
      [0, radius * 0.9, 0],
      [0, radius * (n ? 1.129 : 0.969), 0],
      n ? 0.022 : 0.009,
      n ? gilt : gold,
      'METAL',
      n ? 0.004 : 0.009,
      5,
    );
    if (k % 8 === 0) star(sp, 0, radius, 0, 0.105, pearl, 4, 0.43, 'FLAT');
    if (!s && k % 2 === 0)
      pin(sp, 0, 1.4, 0, k % 4 ? 0.055 : 0.094, k % 4 ? 0.64 : 1.06, gilt, 'METAL', 5, 0.002);
  }
  glow(halo, 0, 0.22, 0.05, 6, 6, s ? c.enamel : '#ff9f42', 0.62);
  const nimbus = glow(halo, 0, 0.14, 0.21, 5.4, 5.4, '#ffad46', 0);
  person.userData.nimbus = nimbus;
  person.userData.face = head;
  return person;
}

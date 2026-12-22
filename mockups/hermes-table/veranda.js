import {
  anchor,
  bake,
  ball,
  box,
  lathe,
  pin,
  rod,
  rand,
  tau,
  curve,
  patch,
} from '../court-of-seven/studio.js';
import { boat, flock, cumulus, horizon, ridge, rock, cypress, shrub } from './bay.js';
import { frescoPaint, sunPrint } from './fresco.js';
import { scroll, quill, folio } from './loggia.js';

const cream = '#ffdfb3',
  brass = '#feb44b',
  blue = '#173885',
  sea = -1.44;

function sanctuary(g) {
  const island = anchor(g, -4.89, sea, -26.7);
  for (const [x, z, r, h] of [
    [-2.6, -0.01, 1.75, 2.03],
    [-1.61, 1.06, 1.15, 1.54],
    [0.21, 0.32, 1.96, 2.16],
    [1.7, 0.3, 1.05, 1.29],
    [2.4, 0.6, 0.62, 0.59],
    [-1.26, 2.04, 0.69, 0.8],
    [3.07, 0.42, 0.28, 0.31],
  ]) {
    rock(island, x, 0, z, r, h, '#fa7245');
  }
  for (const [x, z, h] of [
    [-2.99, -0.22, 2.95],
    [-2.45, 0.6, 1.82],
    [-2.02, -0.46, 2.2],
    [1.56, 0, 1.07],
  ]) {
    cypress(anchor(island, x, x < 0 ? 1.21 : 0.71, z), 0, 0, h);
  }
  const q = anchor(island, -0.04, 1.86, 0);
  for (const [y, r, h] of [
    [-0.22, 1.65, 0.71],
    [0.2, 1.74, 0.16],
    [0.36, 1.54, 0.15],
    [1.54, 1.39, 0.15],
    [1.687, 1.47, 0.14],
  ]) {
    pin(q, 0, y, 0, r, h, cream, 'MATTE', 32);
  }
  pin(q, 0, 0.88, 0, 0.825, 1.28, '#aa5037', 'MATTE', 32);
  for (let j = 0; j < 14; j++) {
    const a = (tau * j) / 14;
    pin(q, 1.18 * Math.sin(a), 0.931, 1.18 * Math.cos(a), 0.095, 1.13, cream, 'MATTE', 10, 0.078);
  }
  ball(q, 0, 1.697, 0, 1.07, 0.845, 1.07, blue, 'MATTE', 36);
  pin(q, 0, 1.82, 0, 1.127, 0.12, brass);
  pin(q, 0, 2.62, 0, 0.07, 0.42, brass, 'METAL', 8, 0.018);
  ball(q, 0, 2.78, 0, 0.084, 0.084, 0.084, brass, 'METAL');
  for (let j = 0; j < 21; j++) {
    const step = anchor(island, 0.23 + j * 0.09, 2.29 - 0.109 * j, 1.26 + j * 0.14);
    step.rotation.y = 0.496;
    box(step, 0, -0.158, 0, 1.12, 0.318, 0.28, cream);
  }
  for (let i = 0; i < 4; i++) shrub(island, -2.91 + i * 0.41, 1.68 - i * 0.124, 0.901 + i * 0.123, 0.436);
}

function inlet(scene, renderer, paint) {
  const land = anchor(scene),
    sky = anchor(scene);
  cumulus(sky, -8.55, -2.23, -44.9, 3.63);
  cumulus(sky, 6.52, -2.42, -44, 2.53);
  cumulus(sky, 11.88, -2.04, -44.8, 3.54);
  cumulus(sky, -2.48, -1.9, -45, 0.783);
  for (let i = -2; i <= 2; i++) ridge(land, i * 14, -40, 18, 1.22 + rand() * 0.71, '#695e91');
  sanctuary(land);
  const shore = anchor(land, 10, sea, -26);
  const ridgeLine = [];
  for (let i = 0; i < 28; i++) {
    const x = (i - 11) * 0.47;
    const h = 0.7 + 0.31 * (x + 5) + 0.075 * Math.cos(3 * x) + 0.154 * Math.sin(x);
    const z = 0.32 * (x + 4) + 0.14 * Math.cos(x * 4) + rand() * 0.118;
    const lip = [x - 0.017, h, z - 0.184];
    ridgeLine.push([
      [x - 0.69, -0.3, z + 0.55],
      [x, h * 0.85, z + 0.11],
      lip,
      [x, h + 0.115, z - 0.42],
      [x, h + 0.68, z - 3.96],
    ]);
  }
  patch(
    shore,
    ridgeLine.map((r) => r.slice(0, 3)),
    '#f47048',
    'MATTE',
  );
  patch(
    shore,
    ridgeLine.map((r) => r.slice(2)),
    '#4d6223',
    'GROVE',
  );
  const end = ridgeLine[0];
  patch(
    shore,
    [
      [end[2], end[3], end[4]],
      [end[0], [end[0][0] - 0.3, -0.11, -1.81], [end[0][0] - 0.5, -0.18, -4.7]],
    ],
    '#ea7246',
    'MATTE',
  );
  for (let i = 0; i < 9; i++) shrub(shore, -5.1 + i * 0.622, 0.74 + 0.183 * i, -1.14 + i * 0.32, 0.355);
  for (const [x, z, r, h] of [
    [-5.2, 0.21, 0.84, 1.178],
    [-4.17, 1.16, 0.617, 0.689],
    [-3.44, 1.07, 0.574, 0.972],
    [-6.54, -0.203, 0.385, 0.491],
    [-5.76, 0.76, 0.513, 0.646],
    [-0.49, 2.213, 1.06, 1.924],
  ])
    rock(shore, x, 0, z, r, h, '#ea6848');
  for (const [x, h] of [
    [-2.753, 1.72],
    [-2.291, 2.751],
    [-1.876, 1.36],
  ])
    cypress(anchor(shore, x, 1.06, -0.18), 0, 0, h);
  for (const sign of [-1, 1]) {
    const bank = anchor(land, sign * 10.53, sea, -12);
    ball(bank, 0, 0, 0, 4.37, 3.81, 3.18, '#828425', 'GROVE', 16);
    for (let i = 0; i < 6; i++) shrub(bank, sign * (i * 0.771 - 3.09), 2.75 + rand() * 0.65, 1.139, 0.687);
    for (const [x, h] of [
      [-2.57, 2.76],
      [-1.83, 4.41],
      [-1.06, 3.57],
      [0.54, 4.34],
    ])
      cypress(anchor(bank, sign * x, 2.64, 0.21), 0, 0, h);
  }
  bake(land);
  bake(sky);
  paint.coat(land, 'DISTANCE');
  paint.coat(sky, 'SKY');
  const time = horizon(scene, land, renderer, { fresco: true });
  const life = anchor(scene);
  const sail = boat(life, 1.42, -28.9, 0.956, -1);
  const birds = flock(life);
  paint.coat(life, 'DISTANCE');
  scene.position.y = -1.26;
  return (t) => {
    sky.position.x = 0.49 * Math.sin(0.076 * t);
    time.value = t;
    sail(t);
    birds(t);
  };
}

function hourglass(g, x, z) {
  const q = anchor(g, x, 0, z);
  for (const y of [0.067, 1.337]) {
    pin(q, 0, y, 0, 0.444, 0.106, brass, 'METAL', 30);
    pin(q, 0, y + 0.057, 0, 0.39, 0.04, brass, 'METAL', 30);
  }
  for (let i = 0; i < 4; i++) {
    const u = (tau * i) / 4 + 0.63;
    rod(
      q,
      [0.356 * Math.cos(u), 0.09, 0.356 * Math.sin(u)],
      [0.356 * Math.cos(u), 1.32, 0.356 * Math.sin(u)],
      0.027,
      brass,
    );
  }
  lathe(
    q,
    0,
    0,
    0,
    [
      [0, 0.162],
      [0.23, 0.162],
      [0.272, 0.201],
      [0.289, 0.331],
      [0.237, 0.457],
      [0.067, 0.649],
      [0.051, 0.702],
      [0.07, 0.765],
      [0.236, 0.962],
      [0.289, 1.08],
      [0.266, 1.207],
      [0.214, 1.27],
      [0, 1.27],
    ],
    '#618ccc',
    'GEM',
    24,
  );
  lathe(
    q,
    0,
    0,
    0,
    [
      [0.06, 0.161],
      [0.246, 0.161],
      [0.275, 0.213],
      [0.288, 0.338],
      [0.236, 0.454],
      [0.12, 0.604],
      [0, 0.683],
    ],
    cream,
    'MATTE',
  );
  lathe(
    q,
    0,
    0,
    0,
    [
      [0, 0.735],
      [0.113, 0.801],
      [0.228, 0.935],
      [0, 0.935],
    ],
    cream,
    'MATTE',
  );
}

function poppies(g, sign) {
  const q = anchor(g, sign * 6.63, -0.01, sign > 0 ? -2.23 : -2.05);
  lathe(
    q,
    0,
    0,
    0,
    [
      [0, 0.02],
      [0.36, 0.02],
      [0.433, 0.14],
      [0.586, 0.62],
      [0.594, 0.881],
      [0.55, 1.012],
      [0.301, 1.262],
      [0.282, 1.46],
      [0.35, 1.541],
      [0, 1.541],
    ],
    sign < 0 ? blue : '#c6502c',
    'MATTE',
    25,
  );
  pin(q, 0, 1.52, 0, 0.35, 0.077, brass);
  pin(q, 0, 1.307, 0, 0.31, 0.041, brass);
  const stems =
    sign < 0
      ? [
          [-0.88, 2.71],
          [-0.42, 3.3],
          [0.32, 2.85],
          [0.6, 3.61],
          [-0.22, 2.47],
        ]
      : [
          [-0.45, 2.74],
          [0.29, 3.39],
          [0.79, 2.58],
        ];
  for (const [i, [x, y]] of stems.entries()) {
    const tip = [x, y, ((i % 3) - 1) * 0.307];
    curve(q, [[0, 1.22, 0], [x * 0.34, y * 0.67, 0], tip], 0.03, '#494724', 'MATTE');
    const head = anchor(q, ...tip);
    head.rotation.set(-0.32 - 0.61 * Math.sin(i * 3.84), 0.55 * Math.cos(i * 9), i * 0.76);
    for (let j = 0; j < 5; j++) {
      const a = (tau * j) / 5;
      const petal = ball(
        head,
        0.172 * Math.sin(a),
        0.172 * Math.cos(a),
        0.081,
        0.198,
        0.202,
        0.079,
        i === 1 ? '#ff8125' : '#fd3514',
        'MATTE',
        12,
      );
      petal.rotation.set(-0.5 * Math.cos(a), 0.5 * Math.sin(a), a);
    }
    ball(head, 0, 0, 0.205, 0.099, 0.099, 0.068, '#4b1e18', 'MATTE');
  }
  for (const [i, x] of [-0.9, -0.53, 0.28, 0.71, 0.94, -0.3].entries()) {
    const y = 1.46 + (i % 3) * 0.138;
    const tip = anchor(q, 0, y - 0.22, -0.018);
    tip.rotation.y = Math.cos(i) * 0.73;
    const planes = [];
    for (let j = 0; j <= 10; j++) {
      const u = j / 10,
        reach = Math.sin(u * Math.PI) * 0.188;
      const stem = u * 0.62 + 0.123 * Math.sin(u * 3.1416);
      planes.push([
        [x * u - reach, stem + reach * 0.5, 0],
        [x * u, stem, reach * 0.62],
        [x * u + reach, stem - reach * 0.5, 0],
      ]);
    }
    patch(tip, planes, i % 2 ? '#4c6327' : '#788626', 'GROVE', false);
  }
}

function stillLife(g) {
  const left = anchor(g),
    right = anchor(g),
    wall = anchor(g);
  for (const sign of [-1, 1]) {
    const col = anchor(wall, sign * 5.945, 0, -5.58);
    box(col, 0, 0.28, 0, 1.86, 1.85, 1.84, cream);
    box(col, 0, 1.21, 0, 2.05, 0.175, 1.97, cream);
    pin(col, 0, 4.13, 0, 0.738, 5.8, cream, 'MATTE', 26, 0.63);
    for (const [r, y, h, c] of [
      [0.88, 1.368, 0.16, cream],
      [0.79, 1.51, 0.12, cream],
      [0.723, 4.86, 0.137, cream],
      [0.748, 5.03, 0.253, '#da5b36'],
      [0.863, 5.223, 0.157, cream],
      [0.937, 5.456, 0.34, cream],
    ]) {
      pin(col, 0, y, 0, r, h, c, 'MATTE', 24);
    }
    box(col, 0, 5.697, 0, 2, 0.213, 1.995, cream);
    box(col, 0, 11, 0, 1.88, 10.57, 1.86, cream);
    box(col, sign * 3.25, 0.03, 0.22, 5.24, 1.56, 1.25, '#e9844b');
    box(col, sign * 3.25, 0.884, 0.22, 5.32, 0.18, 1.36, cream);
    poppies(wall, sign);
  }
  box(wall, 0, -0.257, 2, 25, 0.46, 12.8, '#ad4924', 0.05, 'WOOD');
  box(wall, 0, -0.053, 2.03, 22, 0.082, 12.33, '#ed4e26', 0.015, 'RUG');
  box(wall, 0, -0.032, 2.03, 9.443, 0.049, 12.32, '#3358be', 0.017, 'RUG');
  for (const d of [-1, 1]) box(wall, d * 4.56, -0.003, 2.03, 0.033, 0.008, 12.3, '#eeae57', 0, 'RUG');
  hourglass(left, -5.77, 1.32);
  scroll(left, -4.798, 3.33, 0.254, -0.42, Math.PI / 2);
  scroll(left, -4.812, 3.866, 0.201, -0.26, Math.PI / 2);
  folio(right, 5.45, 2.83);
  quill(right, 5.026, 1.396, -0.219);
  for (const [x, z, h] of [
    [-3.64, 3.27, 1],
    [-3.39, 3.643, 2],
    [3.74, 3.42, 3],
    [4.06, 3.86, 1],
    [3.422, 4.08, 1],
  ]) {
    for (let i = 0; i < h; i++)
      pin(wall, x + i * 0.017, 0.032 + i * 0.055, z, 0.175, 0.057, brass, 'METAL', 22);
  }
  bake(wall);
  bake(left);
  bake(right);
  return (lift) => {
    left.position.x = -0.54 * lift;
    right.position.x = 0.992 * lift;
  };
}

export function veranda(scene, table, renderer) {
  const paint = frescoPaint();
  const outside = anchor(scene),
    desk = anchor(table);
  const air = inlet(outside, renderer, paint);
  const props = stillLife(desk);
  const print = sunPrint();
  const apply = paint.coat(table, 'TABLE', print.uniforms);
  let dirty = true,
    previous = -1;
  return {
    // Live faces are built after the camera is ready, when a hand or roster changes.
    dress(root) {
      paint.coat(root, 'TABLE', print.uniforms);
      dirty = true;
    },
    show(visible) {
      desk.visible = outside.visible = visible;
      if (visible) {
        apply();
        dirty = true;
      }
    },
    move(time, lift) {
      air(time);
      props(lift);
    },
    expose(turn, animating) {
      if (dirty || previous !== turn || animating) print.expose(renderer, table);
      previous = turn;
      dirty = animating;
    },
  };
}

import {
  anchor,
  bake,
  ball,
  box,
  curve,
  lathe,
  patch,
  pin,
  plate,
  ring,
  rod,
  star,
  tau,
} from '../court-of-seven/studio';
import { cypress, shrub, rock } from '../hermes-table/bay';
import { frescoPaint, sunPrint } from '../hermes-table/fresco';

const gold = '#ffc454',
  cream = '#ffe3af',
  ochre = '#de8c45',
  shadow = '#502238',
  red = '#fa4925',
  lapis = '#1746a5';
const circle = (g, y, r, t, c) => {
  ring(g, 0, y, 0, r, t, c, 'METAL', 96).rotation.x = Math.PI / 2;
};
function course(g, y, r, h, c, n = 40) {
  pin(g, 0, y, 0, r, h, c, 'MATTE', n);
}

function pavilion(g) {
  for (const [y, r, h, c] of [
    [0.1, 1.4, 0.2, ochre],
    [0.24, 1.34, 0.12, cream],
    [0.35, 1.22, 0.12, cream],
    [0.95, 0.68, 1.13, '#aa4a30'],
    [1.53, 1.22, 0.14, cream],
    [1.65, 1.26, 0.11, gold],
    [1.76, 1.12, 0.13, cream],
  ])
    course(g, y, r, h, c);
  for (let j = 0; j < 16; j++) {
    const pillar = anchor(g);
    pillar.rotation.y = (tau * j) / 16;
    pin(pillar, 0, 0.94, 1.04, 0.075, 1.09, cream, 'MATTE', 10, 0.06);
    for (const y of [0.46, 1.4]) box(pillar, 0, y, 1.04, 0.2, 0.12, 0.2, cream);
    box(pillar, 0, 1.55, 1.22, 0.09, 0.066, 0.04, ochre);
  }
  ball(g, 0, 1.76, 0, 1.058, 0.93, 1.058, lapis, 'MATTE', 36);
  for (let i = 0; i < 10; i++) {
    const rib = anchor(g);
    rib.rotation.y = (i * tau) / 10;
    curve(
      rib,
      Array.from({ length: 12 }, (_, j) => [0, 1.76 + 0.936 * Math.sin(j * 0.14), 1.06 * Math.cos(j * 0.14)]),
      0.011,
      gold,
    );
  }
  lathe(
    g,
    0,
    2.65,
    0,
    [
      [0, 0],
      [0.24, 0],
      [0.23, 0.055],
      [0.084, 0.1],
      [0.055, 0.31],
      [0, 0.48],
    ],
    gold,
  );
  star(g, 0, 3.24, 0, 0.24, gold, 8, 0.48);
}

function pennant(g, x, y, z, s) {
  const f = anchor(g, x, y, z);
  f.scale.setScalar(s);
  patch(
    f,
    [
      [
        [0, 0, 0],
        [0.29, 0.04, 0.07],
        [0.59, 0.12, 0.01],
        [0.91, 0.07, -0.095],
      ],
      [
        [0, -0.25, 0],
        [0.29, -0.185, 0.07],
        [0.59, -0.057, 0.01],
        [0.91, 0.07, -0.095],
      ],
    ],
    red,
    'MATTE',
  );
}
function arch(g, x, y, z, w, h, c) {
  box(g, x, y + (h - w / 2) / 2, z, w, h - w / 2, 0.022, c);
  pin(g, x, y + h - w / 2, z, w / 2, 0.023, c, 'MATTE', 12).rotation.x = Math.PI / 2;
}
function house(g, x, y, z, s, h, tower = false) {
  const b = anchor(g, x, y, z);
  b.rotation.y = Math.sin(x * 7 - z) * 0.54;
  b.scale.setScalar(s);
  box(b, 0, h / 2, 0, 0.68, h, 0.68, cream);
  for (let i = 0; i < 4; i++) {
    const face = anchor(b);
    face.rotation.y = (i * Math.PI) / 2;
    arch(face, 0, 0.02, 0.342, 0.164, 0.316, shadow);
    if (h > 0.78) for (const x of [-0.15, 0.15]) arch(face, x, h - 0.365, 0.343, 0.105, 0.21, shadow);
  }
  if (tower) {
    box(b, 0, h + 0.01, 0, 0.79, 0.1, 0.79, ochre);
    pin(b, 0, h + 0.394, 0, 0.563, 0.7, red, 'MATTE', 4, 0).rotation.y = Math.PI / 4;
    pin(b, 0, h + 0.78, 0, 0.023, 0.43, gold);
    pennant(b, 0, h + 0.988, 0, 0.82);
  } else {
    plate(
      b,
      0,
      h,
      -0.4,
      [
        [-0.412, 0],
        [0, 0.298],
        [0.412, 0],
      ],
      red,
      'MATTE',
      0.8,
      0.009,
    );
  }
}
function vessel(g, x, z, s, sign) {
  const hull = anchor(g, x, 0, z);
  hull.rotation.y = 0.38 * sign;
  hull.scale.set(s * sign, s, s);
  plate(
    hull,
    0,
    0,
    -0.15,
    [
      [-0.81, 0.32],
      [-0.44, 0],
      [0.48, 0],
      [0.85, 0.35],
      [0.39, 0.245],
      [-0.3, 0.245],
    ],
    '#ac402a',
    'MATTE',
    0.3,
  );
  rod(hull, [-0.66, 0.243, 0.16], [0.635, 0.214, 0.16], 0.02, gold);
  pin(hull, 0, 0.85, 0, 0.025, 1.54, '#643029');
  pennant(hull, 0, 1.61, 0, 0.68);
  patch(
    hull,
    [
      [
        [-0.65, 0.38, 0],
        [-0.42, 0.39, 0.11],
        [-0.04, 0.466, 0],
      ],
      [
        [-0.4, 0.84, 0],
        [-0.235, 0.84, 0.15],
        [-0.04, 0.832, 0],
      ],
      [
        [-0.08, 1.28, 0],
        [-0.06, 1.28, 0.01],
        [-0.04, 1.28, 0],
      ],
    ],
    cream,
    'MATTE',
  );
  patch(
    hull,
    [
      [
        [0.04, 0.44, 0],
        [0.23, 0.39, 0.11],
        [0.56, 0.45, 0],
      ],
      [
        [0.04, 0.88, 0],
        [0.19, 0.87, 0.11],
        [0.344, 0.88, 0],
      ],
      [
        [0.04, 1.186, 0],
        [0.1, 1.186, 0.03],
        [0.16, 1.186, 0],
      ],
    ],
    gold,
    'MATTE',
  );
  bake(hull);
  return (t) => {
    hull.position.y = 0.026 + 0.018 * Math.sin(t * 1.62 + x);
    hull.rotation.z = 0.047 * Math.sin(t * 1.23 + x);
  };
}

function plinth(g) {
  lathe(
    g,
    0,
    0,
    0,
    [
      [0, -1.68],
      [0.4, -1.45],
      [2.2, -1.24],
      [3.9, -0.67],
      [4.12, -0.6],
      [4.12, -0.12],
      [0, -0.12],
    ],
    '#243985',
    'MATTE',
    96,
  );
  for (const [y, r, t] of [
    [-0.09, 4.16, 0.09],
    [-0.23, 4.13, 0.022],
    [-0.52, 4.12, 0.024],
    [-0.62, 4.08, 0.095],
    [-0.83, 3.45, 0.05],
    [-1.25, 2.13, 0.05],
  ])
    circle(g, y, r, t, gold);
  for (let i = 0; i < 60; i++) {
    const edge = anchor(g);
    edge.rotation.y = (i * tau) / 60;
    if (i % 5 === 0) star(edge, 0, -0.376, 4.12, 0.176, gold, 4, 0.46);
    else box(edge, 0, -0.36, 4.12, 0.038, 0.09, 0.026, gold).rotation.z = Math.PI / 4;
    if (i % 3 === 0) rod(edge, [0, -0.647, 4], [0, -1.45, 0.41], 0.025, ochre);
  }
  pin(g, 0, -0.086, 0, 4.094, 0.17, '#19689b', 'MATTE', 96);
  for (let i = 0; i < 226; i++) {
    const x = Math.sin(i * 31.731) * 3.92;
    const z = Math.cos(i * 73.092) * 3.92;
    if (x * x + z * z > 15.45) continue;
    const w = 0.085 + Math.abs(Math.sin(i)) * 0.258;
    ball(g, x, 0.006, z, w, 0.006, 0.016, i % 4 ? '#62adbc' : '#ffe39b', 'MATTE', 6);
  }
  lathe(
    g,
    0,
    -1.43,
    0,
    [
      [0, -0.85],
      [0.09, -0.483],
      [0.275, -0.25],
      [0.138, -0.15],
      [0.49, 0],
      [0.6, 0.15],
      [0, 0.18],
    ],
    gold,
  );
}

// Turning the city around reveals the second harbour below the sanctuary.
function seaGate(city) {
  const port = anchor(city);
  port.rotation.y = Math.PI;
  box(port, 0, 0.8, 2.52, 2.28, 1.64, 0.76, cream);
  arch(port, 0, 0, 2.917, 1.48, 1.45, '#a4412a');
  arch(port, 0, 0, 2.939, 1.25, 1.34, '#11163c');
  box(port, 0, 1.66, 2.52, 2.49, 0.11, 0.83, ochre);
  box(port, 0, 1.75, 2.52, 2.52, 0.09, 0.85, cream);
  for (let i = -4; i <= 4; i++) {
    const tile = anchor(port, 0, 0.71, 2.966);
    tile.rotation.z = (i * Math.PI) / 9;
    box(tile, 0, 0.755, 0, 0.238, 0.19, 0.086, i % 2 ? cream : '#ffbb60');
  }
  for (const side of [-1, 1]) {
    const tower = anchor(port, side * 1.11, 0, 2.62);
    pin(tower, 0, 0.93, 0, 0.34, 1.86, cream, 'MATTE', 8, 0.29);
    pin(tower, 0, 1.87, 0, 0.35, 0.13, ochre, 'MATTE', 8);
    pin(tower, 0, 2.12, 0, 0.39, 0.42, red, 'MATTE', 8, 0.01);
    ball(tower, 0, 2.35, 0, 0.06, 0.08, 0.06, gold);
    for (let i = 0; i < 4; i++) {
      const wall = anchor(tower);
      wall.rotation.y = (i * Math.PI) / 2;
      arch(wall, 0, 1.31, 0.31, 0.12, 0.35, shadow);
    }
    for (let i = 0; i < 3; i++) {
      const x = side * (1.4 + i * 0.31),
        z = 2.36 - i * 0.24;
      rock(port, x, 0, z, 0.51, 0.44 + i * 0.03, '#ef7739');
      shrub(port, x, 0.24, z, 0.22);
    }
  }
  star(port, 0, 1.73, 3, 0.245, gold, 8, 0.42);
  house(port, -2.02, 1.14, 1.81, 0.68, 0.92);
  house(port, 1.74, 1.2, 1.494, 0.58, 0.68);
}

export function island(scene) {
  const model = anchor(scene);
  const g = anchor(model);
  plinth(g);
  seaGate(g);
  // Terraces of coloured limestone, a recessed harbour and a stair climbing to the shrine.
  for (const [x, z, r, y] of [
    [0, -0.65, 2.17, 1.71],
    [-1.8, -0.54, 1.32, 1.24],
    [1.73, -0.9, 1.54, 1.17],
    [-2.74, 0.36, 0.92, 0.66],
    [2.67, 0.38, 0.93, 0.73],
    [1.5, 0.6, 1.13, 0.8],
    [-1.41, 0.92, 0.963, 0.6],
    [-2.76, 1.36, 0.515, 0.23],
    [1.71, 1.84, 0.55, 0.31],
    [2.89, 1.26, 0.495, 0.21],
    [-2.2, 1.84, 0.448, 0.365],
  ]) {
    const shore = anchor(g, x, 0, z);
    shore.rotation.y = x + 0.32;
    pin(shore, 0, y * 0.45, 0, r, y * 0.9, '#cf5433', 'MATTE', 9, r * 0.85);
    pin(shore, 0, y * 0.944, 0, r * 0.855, y * 0.113, '#ffa853', 'MATTE', 9, r * 0.81);
    if (y > 0.4) pin(shore, 0, y, 0, r * 0.82, 0.093, '#8e9c40', 'MATTE', 9);
    for (let j = 0; j < 4; j++)
      rock(
        shore,
        r * 0.811 * Math.cos(j * 2),
        0,
        r * 0.86 * Math.sin(j * 2),
        r * 0.235,
        y * (0.68 + 0.19 * Math.sin(4 * j)),
        '#f77941',
      );
  }
  for (const [x, z, y] of [
    [-2.54, -0.15, 1.25],
    [1.85, -1.5, 1.2],
    [-1.57, -1.12, 1.724],
    [2.51, 0.3, 0.76],
    [-2.8, 0.73, 0.69],
    [1.9, 0.85, 0.84],
    [-1.18, 0.99, 0.632],
    [-2.91, -0.29, 0.68],
    [2.77, -0.67, 1.21],
  ]) {
    const grove = anchor(g, x, y, z);
    for (let j = 0; j < 3; j++)
      cypress(
        grove,
        (j - 1) * 0.225,
        0.13 * Math.sin(2 * j),
        0.61 + 0.65 * Math.abs(Math.cos(7 * x + j * 1.3)),
      );
    shrub(grove, 0, 0.16, 0.24, 0.31);
  }
  for (const [x, y, z, s, h, tower] of [
    [-2, 1.23, -0.48, 0.81, 1.95, true],
    [-2.49, 1.24, -0.91, 0.73, 0.98],
    [-1.58, 1.24, 0.311, 0.77, 0.69],
    [-2.84, 0.68, 0.394, 0.64, 0.83],
    [-2.327, 0.68, 0.795, 0.549, 1.36],
    [-1.706, 0.63, 0.986, 0.65, 0.8],
    [1.718, 1.178, -0.582, 0.81, 1.52, true],
    [2.411, 1.192, -0.389, 0.64, 1.11],
    [2.7, 0.75, 0.835, 0.69, 0.91],
    [1.48, 0.84, 1.172, 0.747, 0.72],
    [1.18, 0.84, 0.671, 0.741, 1.2],
    [2.178, 0.786, 0.428, 0.58, 0.64],
    [3.01, 0.713, 0.125, 0.53, 1.97, true],
    [-1.09, 0.622, 1.284, 0.535, 0.86],
    [1.75, 0.33, 1.8, 0.46, 0.84],
  ])
    house(g, x, y, z, s, h, tower);
  box(g, 0, 1.76, 0.79, 0.82, 0.05, 1.02, cream);
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    box(
      g,
      0.04 + 0.115 * Math.sin(t * Math.PI),
      0.86 * (1 - t) + 0.03,
      1.18 + t * 1.12,
      0.8 - 0.18 * t,
      1.74 * (1 - t) + 0.062,
      0.154,
      cream,
    ).rotation.y = 0.11 * Math.cos(t * Math.PI);
  }
  for (let i = 0; i < 8; i++) {
    const x = -0.523 + i * 0.145;
    box(g, x, 0.089, 2.426, 0.14, 0.14, 0.725, ochre);
    if (i === 0 || i === 7) pin(g, x, 0.19, 2.734, 0.054, 0.38, gold);
  }
  pavilion(anchor(g, 0, 1.747, -0.64));
  bake(g);
  const ships = [
    vessel(model, -1.94, 2.33, 0.79, 1),
    vessel(model, 2.35, 2.05, 0.592, -1),
    vessel(model, 0.465, 3.438, 0.4, -1),
    vessel(model, 0.3, -3.412, 0.498, 1),
  ];
  const sunlight = sunPrint();
  frescoPaint().coat(model, 'ISLAND', { ...sunlight.uniforms, dry: { value: 0.22 } });
  return (t, look, angle, renderer) => {
    model.rotation.y = angle + 0.097 * Math.sin(t * 0.25) + 0.145 * look.x;
    model.position.y = 0.055 * Math.sin(t * 1.18);
    ships.forEach((move) => move(t));
    sunlight.expose(renderer, scene);
  };
}

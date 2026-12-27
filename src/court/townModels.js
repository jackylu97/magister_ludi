// Miniatures for the independent courts. A town without a shape of its own borrows
// one (`shapes`) in its own colours. Each town sits on a turned
// wooden foot. All dimensions are relative to the radius of the foot.
import { anchor, bake, ball, box, curve, lathe, pin, plate, star, tau } from '../../mockups/court-of-seven/studio';
import { interior } from '../../mockups/court-rooms/interior';

const limestone = '#ffe6ae',
  plaster = '#fff2d0',
  clay = '#df542c',
  ember = '#ae3023',
  indigo = '#28315c',
  enamel = '#20888a',
  honey = '#ffbb47',
  sand = '#e5934a',
  navy = '#182347';
const recipes = {
  malacca: ['#146581', '#c43f2d', '#ffc17d'],
  kilwa: ['#159597', '#0b636a', limestone],
  toledo: ['#ac653b', '#ad3e25', limestone],
  khiva: ['#cb9551', '#188490', '#eab47c'],
  siena: ['#94a548', '#c84321', '#d47740'],
  kyoto: ['#46967f', '#1b4760', '#fbdfb8'],
  mohenjoDaro: ['#c58a4a', '#a5452f', '#e08a57'],
  jingdezhen: ['#4f8f7c', '#2b56a8', '#f6efe0'],
  zurich: ['#5f9a6a', '#4a5f8f', '#f3e6cc'],
  bruges: ['#3f7f8c', '#a8412b', '#e7a071'],
  palmyra: ['#e0a860', '#c9793f', '#ffdf9c'],
  lalibela: ['#6f9a52', '#8a2f2a', '#cf5a3c'],
  nalanda: ['#3f8f86', '#9a3b2a', '#d9774a'],
  ife: ['#4f8a4a', '#8a5a2c', '#d2643c'],
  tlaxcala: ['#7a9a55', '#c43f2d', '#fff2d0'],
  valletta: ['#2f74ad', '#c98a4a', '#ffd894'],
  antwerp: ['#3b7690', '#5a4a7a', '#ffe6ae'],
  bologna: ['#8aa04a', '#b5482c', '#e58a54'],
  ferrara: ['#4f93a8', '#8f2f2a', '#d9683f'],
  armagh: ['#5a9a4a', '#5c6475', '#cfc6b4'],
  novgorod: ['#8fae9a', '#2f6f62', '#c8553a'],
  visby: ['#2f6c96', '#d9642f', '#d8d0bf'],
  kumasi: ['#4a8248', '#c98a2c', '#f6e2c0'],
  hattusa: ['#b09a5c', '#6d6a72', '#d8b98a'],
  akkad: ['#3f8fa0', '#28519a', '#eac08a'],
  antananarivo: ['#3f8f6a', '#9a3b2a', '#d99a62'],
};

/** The shape each newer town borrows until it has a miniature of its own. */
const shapes = {
  mohenjoDaro: 'toledo',
  jingdezhen: 'malacca',
  zurich: 'echternach',
  bruges: 'ragusa',
  palmyra: 'khiva',
  lalibela: 'toledo',
  nalanda: 'varanasi',
  ife: 'siena',
  tlaxcala: 'chinguetti',
  valletta: 'toledo',
  antwerp: 'ragusa',
  bologna: 'siena',
  ferrara: 'toledo',
  armagh: 'echternach',
  novgorod: 'echternach',
  visby: 'ragusa',
  kumasi: 'siena',
  hattusa: 'toledo',
  akkad: 'varanasi',
  antananarivo: 'malacca',
};

function archedDoor(g, x, z, w, h, c = navy) {
  const r = w / 2;
  const xy = [
    [-r, 0],
    [r, 0],
  ];
  for (let k = 0; k <= 8; k++) xy.push([r * Math.cos((k * Math.PI) / 8), h - r + r * Math.sin((k * Math.PI) / 8)]);
  plate(g, x, 0, z, xy, c, 'MATTE', 0.008, 0);
}

function roof(g, y, w, d, c, steep = 0.44) {
  const r = anchor(g, 0, y, 0);
  const a = d * 0.62;
  plate(
    r,
    0,
    0,
    -a,
    [
      [-w * 0.58, 0],
      [0, w * steep],
      [w * 0.58, 0],
    ],
    c,
    'MATTE',
    2 * a,
    0,
  );
  box(r, 0, 0, 0, 1.2 * w, 0.025, 2.04 * a, ember);
}

function house(g, x, z, w, h, wall, c, turn = 0, style = 'gable') {
  const b = anchor(g, x, 0, z);
  b.rotation.y = turn;
  const d = w * 0.8;
  box(b, 0, h / 2, 0, w, h, d, wall);
  box(b, 0, h - 0.035, 0, w + 0.018, 0.03, d + 0.022, limestone);
  archedDoor(b, 0, d * 0.5, Math.min(0.12, w * 0.27), Math.min(h * 0.7, 0.22));
  for (const sign of [-1, 1]) {
    if (w > 0.31) box(b, sign * w * 0.31, h * 0.56, d * 0.51, 0.036, 0.067, 0.012, indigo);
    box(b, sign * w * 0.5, h * 0.53, 0, 0.012, 0.069, 0.048, navy);
  }
  if (style === 'gable') roof(b, h, w, d, c);
  if (style === 'dome') {
    pin(b, 0, h + 0.028, 0, w * 0.407, 0.09, c, 'MATTE', 16);
    ball(b, 0, h + 0.056, 0, w * 0.417, w * 0.414, w * 0.417, c, 'MATTE', 14);
    pin(b, 0, h + 0.056 + w * 0.445, 0, 0.022, 0.16, honey);
    ball(b, 0, h + 0.17 + w * 0.445, 0, 0.042, 0.052, 0.042, honey, 'METAL', 8);
  }
  if (style === 'fort') {
    box(b, 0, h, 0, w + 0.07, 0.055, d + 0.07, c);
    for (let k = 0; k < 4; k++)
      for (const sign of [-1, 1]) box(b, (k / 3 - 0.5) * w, h + 0.06, sign * d * 0.5, w * 0.17, 0.085, 0.07, wall);
  }
  return b;
}

function needle(g, x, z, h, c, cap) {
  pin(g, x, h / 2, z, 0.124, h, c, 'MATTE', 10, 0.072);
  for (const [y, r, color] of [
    [0.16, 0.138, sand],
    [0.57, 0.117, cap],
    [0.84, 0.113, honey],
    [0.9, 0.106, cap],
  ])
    pin(g, x, y * h, z, r, 0.045, color, 'MATTE', 12);
  pin(g, x, h + 0.087, z, 0.104, 0.2, cap, 'MATTE', 10, 0.008);
  ball(g, x, h + 0.2, z, 0.031, 0.041, 0.031, honey, 'METAL', 8);
}

function pennant(g, x, y, z) {
  pin(g, x, y + 0.193, z, 0.012, 0.413, honey);
  plate(
    g,
    x,
    y + 0.38,
    z,
    [
      [0, 0],
      [0.177, 0.003],
      [0.319, -0.061],
      [0.176, -0.113],
      [0, -0.126],
    ],
    '#e63224',
    'CLOTH',
    0.014,
    0,
  );
  ball(g, x, y + 0.417, z, 0.026, 0.031, 0.026, honey, 'METAL', 8);
}

function grove(g, x, z, h, palm) {
  const t = anchor(g, x, 0, z);
  t.scale.setScalar(h);
  pin(t, 0, 0.4, 0, 0.058, 0.8, '#6b3e2d', 'MATTE', 6, 0.034);
  if (!palm) {
    ball(t, 0, 0.57, 0, 0.151, 0.5, 0.16, '#195153', 'MATTE', 7);
    ball(t, -0.047, 0.75, -0.01, 0.106, 0.329, 0.108, '#50803e', 'MATTE', 7);
    return;
  }
  for (let i = 0; i < 7; i++) {
    const f = anchor(t, 0, 0.75, 0);
    f.rotation.y = (i * tau) / 7;
    f.rotation.z = (i % 2) * 0.48;
    plate(
      f,
      0,
      0,
      0,
      [
        [0, 0],
        [0.18, 0.093],
        [0.36, 0.06],
        [0.51, -0.12],
        [0.26, -0.04],
        [0.07, -0.067],
      ],
      ['#347d4d', '#749e37', '#0b6353'][i % 3],
      'MATTE',
      0.046,
      0,
    );
  }
}

function sail(g, x, z, scale, c) {
  const b = anchor(g, x, 0.013, z);
  b.scale.setScalar(scale);
  b.rotation.y = -0.34;
  plate(
    b,
    0,
    0,
    -0.05,
    [
      [-0.23, 0.11],
      [-0.13, 0],
      [0.136, 0],
      [0.219, 0.11],
    ],
    '#833021',
    'WOOD',
    0.12,
    0.006,
  );
  pin(b, 0, 0.27, 0, 0.01, 0.38, honey);
  plate(
    b,
    0,
    0,
    0.025,
    [
      [0.01, 0.15],
      [0.01, 0.463],
      [0.184, 0.15],
    ],
    limestone,
    'CLOTH',
    0.008,
    0,
  );
  plate(
    b,
    0,
    0,
    0,
    [
      [-0.02, 0.15],
      [-0.02, 0.379],
      [-0.143, 0.17],
    ],
    c,
    'CLOTH',
    0.008,
    0,
  );
}

function pagoda(g, x, z, steps, wall, cap) {
  const tower = anchor(g, x, 0, z);
  tower.rotation.y = 0.45;
  for (let i = 0; i < steps; i++) {
    const h = i * 0.286,
      w = 0.67 - 0.064 * i;
    box(tower, 0, h + 0.137, 0, w * 0.83, 0.24, w * 0.83, wall);
    for (const sign of [-1, 1]) {
      box(tower, sign * w * 0.275, h + 0.122, w * 0.423, 0.052, 0.216, 0.034, ember);
      box(tower, w * 0.423, h + 0.122, sign * w * 0.275, 0.034, 0.2, 0.052, ember);
    }
    box(tower, 0, h + 0.12, w * 0.421, 0.1, 0.186, 0.012, navy);
    box(tower, 0, h + 0.224, 0, w + 0.1, 0.044, w + 0.1, ember);
    pin(tower, 0, h + 0.312, 0, w * 0.855, 0.174, cap, 'MATTE', 4, w * 0.357).rotation.y = Math.PI / 4;
    for (const sign of [-1, 1])
      curve(
        tower,
        [
          [-0.67 * w, h + 0.305, 0.64 * w * sign],
          [0, h + 0.231, 0.64 * w * sign],
          [0.67 * w, h + 0.305, 0.64 * w * sign],
        ],
        0.022,
        honey,
      );
  }
  pin(tower, 0, steps * 0.286 + 0.19, 0, 0.098, 0.33, honey, 'METAL', 8, 0.008);
}

function bells(g, x, z, h, wall, c) {
  const tower = house(g, x, z, 0.33, h, wall, c, -0.32, 'flat');
  for (const side of [-1, 1]) archedDoor(anchor(tower, 0, h - 0.235, 0), side * 0.067, 0.135, 0.075, 0.16);
  pin(tower, 0, h + 0.193, 0, 0.287, 0.437, c, 'MATTE', 4, 0.012).rotation.y = Math.PI / 4;
  ball(tower, 0, h + 0.425, 0, 0.043, 0.052, 0.043, honey, 'METAL', 8);
}

function architecture(g, id, c, wall) {
  const port = ['malacca', 'ragusa', 'kilwa', 'varanasi'].includes(id);
  const palms = ['chinguetti', 'khiva', 'kilwa', 'malacca', 'varanasi'].includes(id);
  if (port) {
    pin(g, 0, 0.023, -0.22, 0.758, 0.056, sand, 'MATTE', 16);
    for (let i = 0; i < 9; i++) {
      const x = Math.sin(i * 9.61) * 0.43,
        z = 0.61 + 0.24 * Math.cos(i * 2.68);
      box(g, x, 0.008, z, 0.078 + 0.022 * (i % 4), 0.008, 0.021, '#93ddd2');
    }
    sail(g, 0.31, 0.669, 0.85, c);
    sail(g, -0.34, 0.711, 0.58, c);
  }
  const land = anchor(g, 0, port ? 0.05 : 0, port ? -0.124 : 0);
  const town = (...args) => house(land, ...args);
  const trees = (x, z, h) => grove(land, x, z, h, palms);
  switch (id) {
    case 'chinguetti': {
      const t = anchor(land, -0.13, 0, -0.22);
      t.rotation.y = -0.38;
      pin(t, 0, 0.59, 0, 0.354, 1.18, wall, 'MATTE', 4, 0.254).rotation.y = Math.PI / 4;
      for (let k = 0; k < 4; k++) {
        const a = k * 0.21;
        box(t, 0, 0.37 + a, 0, 0.321, 0.026, 0.45 - a * 0.16, '#a24e36');
      }
      box(t, 0, 1.07, 0.194, 0.083, 0.115, 0.015, indigo);
      box(t, 0, 1.19, 0, 0.423, 0.059, 0.423, sand);
      for (const x of [-1, 1])
        for (const z of [-1, 1]) pin(t, x * 0.168, 1.282, z * 0.168, 0.054, 0.17, c, 'MATTE', 4, 0.026);
      town(0.415, -0.125, 0.52, 0.431, sand, c, 0.21, 'flat');
      town(-0.456, 0.141, 0.412, 0.288, limestone, c, -0.2, 'flat');
      town(0.05, 0.354, 0.496, 0.365, wall, c, 0.09, 'flat');
      trees(0.62, 0.352, 0.62);
      trees(-0.635, -0.2, 0.78);
      break;
    }
    case 'malacca':
      pagoda(land, 0.092, -0.126, 3, wall, c);
      town(-0.413, 0.132, 0.335, 0.274, limestone, ember, 0.23);
      trees(0.548, 0.204, 0.773);
      trees(-0.564, -0.307, 0.603);
      break;
    case 'kilwa':
    case 'khiva':
      town(0, 0, 0.751, 0.538, wall, c, -0.27, 'dome');
      needle(land, -0.459, -0.11, id === 'khiva' ? 1.035 : 0.792, wall, c);
      if (id === 'khiva') {
        needle(land, 0.509, -0.19, 1.14, limestone, c);
        town(-0.155, 0.436, 0.613, 0.302, wall, enamel, 0.13, 'fort');
      } else town(-0.394, 0.205, 0.325, 0.294, limestone, c, -0.4, 'dome');
      trees(0.546, 0.19, 0.618);
      break;
    case 'echternach':
      town(0, -0.062, 0.74, 0.627, plaster, c, 0.88);
      for (const sign of [-1, 1]) bells(land, sign * 0.299, 0.132, sign === -1 ? 1 : 0.811, plaster, c);
      town(0, 0.449, 0.393, 0.405, wall, c, -0.04);
      trees(-0.664, 0.16, 0.814);
      trees(0.662, -0.136, 0.958);
      break;
    case 'toledo':
      town(-0.021, -0.15, 0.9, 0.664, wall, c, -0.12, 'fort');
      for (const sign of [-1, 1]) town(sign * 0.368, 0.197, 0.324, 0.832, wall, c, -0.16, 'fort');
      town(0.084, 0.44, 0.45, 0.334, sand, c, 0.15, 'fort');
      pennant(land, -0.377, 0.952, 0.189);
      trees(0.701, 0.17, 0.765);
      break;
    case 'ragusa':
      bells(land, 0.119, -0.29, 0.951, limestone, clay);
      town(-0.295, 0.114, 0.48, 0.45, wall, clay, 0.32);
      town(0.342, 0.093, 0.395, 0.389, wall, ember, -0.26);
      town(0.018, 0.318, 0.321, 0.311, plaster, c, -0.29);
      trees(-0.55, -0.22, 0.75);
      break;
    case 'varanasi':
      for (let i = 0; i < 5; i++) box(land, 0, 0.038 * i + 0.025, 0.459 - 0.065 * i, 1.048, 0.04, 0.069, '#ffc673');
      for (const side of [-1, 0, 1]) {
        const x = side * 0.337,
          h = side ? 0.59 : 1;
        box(land, x, 0.251, -0.065, 0.311, 0.502, 0.35, wall);
        archedDoor(anchor(land, 0, 0.144, 0), x, 0.115, 0.122, 0.232, navy);
        box(land, x, 0.478, -0.065, 0.329, 0.028, 0.38, honey);
        pin(land, x, 0.49 + h * 0.323, -0.055, 0.23, h * 0.71, c, 'MATTE', 8, 0.061);
        ball(land, x, 0.5 + h * 0.694, -0.055, 0.086, 0.087, 0.086, honey, 'METAL');
      }
      trees(-0.64, -0.06, 0.79);
      break;
    case 'kyoto':
      pagoda(land, -0.1, -0.16, 4, wall, c);
      for (const x of [-0.2, 0.2]) pin(land, x, 0.229, 0.459, 0.047, 0.459, ember, 'WOOD');
      box(land, 0, 0.472, 0.459, 0.646, 0.068, 0.08, ember);
      box(land, 0, 0.542, 0.459, 0.772, 0.082, 0.088, navy);
      trees(0.667, 0.076, 0.766);
      break;
    case 'siena':
      town(-0.065, -0.099, 0.729, 0.642, wall, c, 0.173, 'fort');
      town(0.29, -0.142, 0.297, 1.225, wall, sand, -0.19, 'fort');
      town(0.191, 0.385, 0.431, 0.335, limestone, c, -0.12);
      town(-0.312, 0.362, 0.43, 0.382, plaster, c, 0.23);
      trees(-0.61, -0.12, 0.833);
      break;
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 0.92;
    const x = 0.748 * Math.sin(a),
      z = 0.702 * Math.cos(a);
    if (port && z > -0.21) continue;
    ball(land, x, 0.046, z, 0.086, 0.062, 0.072, palms ? sand : '#51844c', 'MATTE', 6);
  }
}

export function townModel(parent, id) {
  const pivot = anchor(parent);
  const g = anchor(pivot);
  const [ground, c, wall] = recipes[id] ?? recipes.siena;
  lathe(
    g,
    0,
    0,
    0,
    [
      [0, -0.19],
      [0.93, -0.19],
      [0.985, -0.132],
      [0.935, -0.082],
      [0.99, -0.033],
      [0.978, 0],
      [0, 0],
    ],
    '#963e25',
    'WOOD',
    44,
  );
  for (const y of [-0.157, -0.038]) pin(g, 0, y, 0, 0.994, 0.038, honey, 'METAL', 48);
  pin(g, 0, 0, 0, 0.944, 0.043, ground, 'MATTE', 48);
  const town = anchor(g, 0, 0.025, 0);
  architecture(town, shapes[id] ?? id, c, wall);
  for (let i = -4; i <= 4; i++) {
    const pivot = anchor(g);
    pivot.rotation.y = i * 0.268;
    star(pivot, 0, -0.091, 0.978, 0.037, honey);
  }
  interior(bake(g), [0.51, 0.61, 0, 0.22], 4.5, 0.7);
  return pivot;
}

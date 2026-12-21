// The painting sits in a shallow rebate. All relief, even the crowns of
// the mounts, stays outside the print. The two silhouettes repeat by family.
import { T, plate, star, ball, rod, box, pin, ring, bake } from '../court-of-seven/studio';
import { interior } from './interior';

const gilt = '#ffcf75',
  brass = '#cf8739',
  bronze = '#743724',
  shadow = '#301827';
const sides = [-1, 1];
const metal = 'METAL';

// A little shrine in green enamel with a trefoil crown. A continuous gold
// edge follows the lobes, even when the panel turns away on the shelf.
function shrine(g) {
  const side = new T.Path();
  side.moveTo(0.41, 0);
  side.lineTo(0.46, 0.062);
  side.lineTo(0.456, 0.25);
  side.bezierCurveTo(0.456, 0.31, 0.53, 0.341, 0.53, 0.453);
  side.bezierCurveTo(0.53, 0.54, 0.456, 0.6, 0.456, 0.665);
  side.lineTo(0.456, 0.769);
  side.bezierCurveTo(0.54, 0.922, 0.401, 1.028, 0.27, 1);
  side.bezierCurveTo(0.246, 1.155, 0.09, 1.185, 0, 1.255);
  const right = side.getPoints(14).map((p) => [p.x, p.y]);
  const shape = right.concat(
    right
      .slice(0, -1)
      .reverse()
      .map(([x, y]) => [-x, y]),
  );
  for (const [s, z, depth, c, finish] of [
    [1, -0.044, 0.052, bronze, 'WOOD'],
    [0.994, 0.009, 0.012, gilt, metal],
    [0.966, 0.024, 0.01, '#114c4c', 'MATTE'],
    [0.915, 0.035, 0.006, brass, metal],
    [0.905, 0.042, 0.006, '#12615b', 'MATTE'],
  ]) {
    plate(
      g,
      0,
      0.54 * (1 - s),
      z,
      shape.map(([x, y]) => [s * x, s * y]),
      c,
      finish,
      depth,
      0.002,
    );
  }
  for (const s of sides) {
    const x = s * 0.458;
    star(g, x, 0.454, 0.056, 0.054, gilt, 4, 0.36);
    ball(g, x, 0.454, 0.068, 0.017, 0.021, 0.012, '#2ff1cd', 'GEM', 10);
    for (const h of [0.375, 0.533]) ball(g, x, h, 0.062, 0.008, 0.008, 0.008, gilt, metal, 8);
    star(g, s * 0.333, 0.912, 0.053, 0.048, gilt, 4, 0.27);
    star(g, s * 0.255, 0.927, 0.053, 0.017, gilt, 4);
    rod(g, [s * 0.067, 0.905, 0.062], [s * 0.211, 0.905, 0.062], 0.004, gilt);
  }
  for (let i = -7; i <= 7; i++) {
    const a = i * 0.184;
    const pt = (r) => [Math.sin(a) * r, 1.025 + Math.cos(a) * r, 0.058];
    rod(g, pt(0.085), pt(i % 2 ? 0.118 : 0.152), 0.0045, brass, metal, 0.001, 5);
  }
  ring(g, 0, 1.026, 0.061, 0.079, 0.006, brass);
  ball(g, 0, 1.026, 0.057, 0.076, 0.076, 0.014, '#0a2b43', 'GEM', 24);
  star(g, 0, 1.026, 0.074, 0.119, gilt, 4, 0.205);
  star(g, 0, 1.026, 0.073, 0.071, gilt, 4, 0.295).rotation.z = Math.PI / 4;
  ball(g, 0, 1.026, 0.09, 0.027, 0.027, 0.014, '#36dfbd', 'GEM', 12);
  for (const [index, c] of [brass, '#114a45', gilt].entries()) {
    box(
      g,
      0,
      0.012 + index * 0.018,
      0.026,
      0.849 + index * 0.024,
      0.019,
      0.126,
      c,
      0.004,
      index === 1 ? 'MATTE' : metal,
    );
  }
}

// A miniature portico. The lintel, columns and stepped pediment project
// forward from the landscape so the sidelight picks up each level.
function portico(g) {
  const red = '#893632',
    terracotta = '#b44c30',
    ivory = '#ffe2a0';
  box(g, 0, 0.465, -0.019, 1.617, 0.894, 0.08, red, 0.012, 'WOOD');
  const moulding = (y, w, h, d, c, f = metal) => box(g, 0, y, 0.023, w, h, d, c, 0.004, f);
  moulding(0.022, 1.722, 0.044, 0.19, bronze, 'WOOD');
  moulding(0.049, 1.689, 0.018, 0.191, gilt);
  moulding(0.072, 1.635, 0.028, 0.147, red, 'WOOD');
  for (const s of sides) {
    const x = s * 0.782;
    pin(g, x, 0.47, 0.054, 0.049, 0.762, '#e3a461', 'MATTE', 10, 0.039);
    for (const dx of [-0.019, 0, 0.019]) {
      rod(g, [x + dx, 0.135, 0.096], [x + dx * 0.82, 0.809, 0.088], 0.005, ivory, metal, 0.004, 6);
    }
    for (const [y, r, h] of [
      [0.104, 0.057, 0.042],
      [0.136, 0.051, 0.021],
      [0.803, 0.047, 0.021],
      [0.831, 0.058, 0.036],
    ]) {
      pin(g, x, y, 0.054, r, h, brass, metal, 12);
    }
    for (const y of [0.075, 0.857]) box(g, x, y, 0.037, 0.135, 0.028, 0.16, ivory, 0.004, metal);
  }
  moulding(0.879, 1.662, 0.029, 0.164, brass);
  moulding(0.917, 1.712, 0.051, 0.17, red, 'WOOD');
  for (let i = -16; i <= 16; i++) box(g, i * 0.05, 0.916, 0.11, 0.023, 0.034, 0.032, '#dc8a46', 0.002, metal);
  moulding(0.949, 1.774, 0.022, 0.198, gilt);
  plate(
    g,
    0,
    0,
    -0.054,
    [
      [-0.875, 0.96],
      [0.875, 0.96],
      [0, 1.208],
    ],
    terracotta,
    'WOOD',
    0.11,
    0.004,
  );
  plate(
    g,
    0,
    0,
    0.057,
    [
      [-0.758, 0.963],
      [0.758, 0.963],
      [0, 1.163],
    ],
    '#792639',
    'MATTE',
    0.017,
    0.003,
  );
  for (const s of sides) {
    const slope = Math.atan(0.28);
    for (const [y, d, w, c] of [
      [1.067, 0.03, 0.916, bronze],
      [1.086, 0.022, 0.93, gilt],
    ]) {
      box(g, 0.439 * s, y, 0.028, w, d, 0.177, c, 0.005, metal).rotation.z = -s * slope;
    }
    for (const dx of [0.37, 0.52]) star(g, s * dx, 1.005, 0.083, dx > 0.4 ? 0.018 : 0.038, gilt, 4, 0.37);
  }
  for (let i = -8; i <= 8; i++) {
    const a = (i * Math.PI) / 18;
    const point = (r) => [r * Math.sin(a) * 1.65, 0.962 + r * Math.cos(a), 0.085];
    rod(g, point(0.076), point(i % 2 ? 0.133 : 0.18), 0.007, brass, metal, 0.002, 6);
  }
  ring(g, 0, 0.963, 0.086, 0.084, 0.009, gilt, metal, 24, Math.PI);
  plate(
    g,
    0,
    0.963,
    0.086,
    Array.from({ length: 25 }, (_, i) => [
      0.071 * Math.cos((i * Math.PI) / 24),
      0.071 * Math.sin((i * Math.PI) / 24),
    ]),
    gilt,
    metal,
    0.009,
    0.002,
  );
}

const shrineFormat = {
  width: 512,
  height: 512,
  rise: 1.255,
  printHeight: 0.762,
  center: 0.459,
  build: shrine,
};
const wonderFormat = {
  width: 1024,
  height: 576,
  rise: 1.23,
  printHeight: 0.794,
  center: 0.476,
  build: portico,
};
export const cardFormats = { belief: shrineFormat, holyCity: shrineFormat, wonder: wonderFormat };

export function makeMount(format) {
  const g = new T.Group();
  format.build(g);
  const w = (format.printHeight * format.width) / format.height,
    h = format.printHeight;
  box(g, 0, format.center, 0.044, w + 0.044, h + 0.044, 0.04, brass, 0.005, metal);
  box(g, 0, format.center, 0.062, w + 0.027, h + 0.027, 0.012, shadow, 0.002, 'MATTE');
  box(g, 0, format.center, 0.069, w + 0.01, h + 0.01, 0.008, gilt, 0.001, metal);
  bake(g);
  interior(g);
  return g;
}

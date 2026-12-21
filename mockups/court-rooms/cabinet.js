import {
  anchor,
  box,
  pin,
  ring,
  ball,
  star,
  plate,
  lathe,
  glow,
  shade,
  rand,
  bake,
  tau,
  gold,
  gilt,
  bronze,
  night,
} from '../court-of-seven/studio';
import { panel, rhombus } from './print';
const oak = '#713427',
  edge = '#472135';

function arch(r) {
  const xy = [
    [-r, 0],
    [r, 0],
  ];
  for (let i = 0; i <= 48; i++)
    xy.push([Math.cos((i * Math.PI) / 48) * r, 3.64 + Math.sin((i * Math.PI) / 48) * r]);
  return xy;
}
function lining(g) {
  const r = 1.77;
  panel(
    g,
    0,
    2.7,
    -0.266,
    2 * r,
    5.4,
  )((p, w, h) => {
    p.translate(w / 2, h - (3.64 * w) / (2 * r));
    p.beginPath();
    p.arc(0, 0, w / 2, Math.PI, 2 * Math.PI);
    p.lineTo(w / 2, h);
    p.lineTo(-w / 2, h);
    p.closePath();
    p.clip();
    p.translate(0, 115);
    const grad = p.createRadialGradient(0, 0, 0, 0, 0, 655);
    grad.addColorStop(0, '#367e9f');
    grad.addColorStop(0.45, '#193161');
    grad.addColorStop(1, '#140f2b');
    p.fillStyle = grad;
    p.fillRect(-w, -h, 2 * w, 2 * h);
    for (let i = 0; i < 118; i++) {
      p.rotate(tau / 118);
      p.fillStyle = 'rgba(255,210,139,.18)';
      p.fillRect(-1, 302, 2, rand() * 118 + 28);
    }
    for (const r of [274, 325, 331, 433]) {
      p.beginPath();
      p.arc(0, 0, r, 0, tau);
      p.lineWidth = 2.5;
      p.strokeStyle = '#f2bb658c';
      p.stroke();
    }
    for (let i = 0; i < 225; i++)
      rhombus(p, (rand() - 0.5) * w, (rand() - 0.5) * h, rand() ** 4 * 5 + 0.9, '#ffdc9cbd');
  });
}
export function candle(g, x, z, h) {
  shade(g, x, z, 1.05, 0.89);
  const c = anchor(g, x, 0.04, z);
  lathe(
    c,
    0,
    0,
    0,
    [
      [0, 0],
      [0.28, 0],
      [0.28, 0.08],
      [0.19, 0.12],
      [0.07, 0.22],
      [0.05, 0.47],
      [0.22, 0.53],
      [0.23, 0.58],
      [0, 0.57],
    ],
    gold,
  );
  pin(c, 0, 0.59 + h / 2, 0, 0.133, h, '#fff1ca', 'MATTE');
  for (let i = 0; i < 4; i++)
    ball(c, (rand() - 0.5) * 0.18, 0.54 + h, 0.107, 0.034, 0.075 + rand() * 0.14, 0.024, '#ffe9aa', 'MATTE');
  ball(c, 0, 0.71 + h, 0, 0.072, 0.175, 0.075, '#fff7bd', 'FLAT');
  glow(c, 0, 0.73 + h, 0.03, 1.8, 1.97, '#ff7b28', 0.79);
}
export function cabinet(root) {
  const g = anchor(root);
  shade(g, 0, 0.52, 6.8, 4.2);
  for (const y of [0.99, 3.86]) pin(g, 2.04, y, -0.18, 0.117, 0.68, gold);
  for (const [r, z, c, f] of [
    [2.09, -0.61, oak, 'WOOD'],
    [2.02, -0.54, bronze, 'METAL'],
    [1.97, -0.5, gilt, 'METAL'],
    [1.92, -0.46, edge, 'WOOD'],
    [1.82, -0.43, gold, 'METAL'],
    [1.774, -0.388, night, 'MATTE'],
  ])
    plate(g, 0, 0, z, arch(r), c, f, 0.093, 0.01);
  lining(g);
  for (const s of [-1, 1]) {
    const x = s * 1.867;
    lathe(
      g,
      x,
      0.12,
      -0.21,
      [
        [0, 0],
        [0.21, 0],
        [0.21, 0.36],
        [0.16, 0.39],
        [0.132, 0.56],
        [0.121, 3.88],
        [0.193, 4.04],
        [0.17, 4.36],
        [0, 4.57],
      ],
      oak,
      'WOOD',
      12,
    );
    for (const h of [0.32, 0.53, 0.68, 3.92, 4.18, 4.39]) pin(g, x, h, -0.21, 0.19, 0.065, gold);
    ball(g, x, 4.65, -0.21, 0.105, 0.18, 0.105, gold);
  }
  star(g, 0, 5.59, -0.135, 0.447, gold, 12, 0.51);
  ring(g, 0, 5.59, -0.064, 0.226, 0.037, gilt);
  ball(g, 0, 5.59, -0.058, 0.19, 0.19, 0.12, '#13a5aa');
  box(g, 0, 0.28, 0.14, 4.29, 0.51, 1.59, oak, 0.091, 'WOOD');
  box(g, 0, 0.12, 0.14, 4.4, 0.073, 1.65, bronze, 0.025, 'METAL');
  box(g, 0, 0.49, 0.14, 4.34, 0.063, 1.65, gilt, 0.018, 'METAL');
  lathe(
    g,
    0,
    0.53,
    0.54,
    [
      [0, 0],
      [1.34, 0],
      [1.35, 0.1],
      [1.17, 0.13],
      [1.06, 0.28],
      [1.29, 0.32],
      [1.29, 0.39],
      [0, 0.4],
    ],
    edge,
    'WOOD',
    48,
  );
  for (const [r, y] of [
    [1.36, 0.61],
    [1.31, 0.89],
  ])
    pin(g, 0, y, 0.54, r, 0.051, gold, 'METAL', 48);
  shade(g, 0, 0.58, 2.52, 1.65, 0.945);
  box(g, 0, 0.48, 1.863, 2.81, 0.465, 0.09, gold, 0.044, 'METAL');
  box(g, 0, 0.48, 1.91, 2.735, 0.389, 0.076, night, 0.023, 'WOOD');
  bake(g);
  return panel(root, 0, 0.48, 1.956, 2.625, 0.366);
}

// The facing leaf leans back like a book on a reading stand.
export const leafWidth = 4.12,
  leafHeight = 4.85;
export function lectern(root) {
  const wing = anchor(root, 2.23, 2.78, 0.14);
  shade(root, 2.33, 0.87, 7.1, 2.65);
  const w = leafWidth + 0.51,
    h = leafHeight + 0.51;
  box(wing, 0, 0, 0, w, h, 0.27, oak, 0.081, 'WOOD');
  for (const side of [-1, 1]) {
    const x = (w / 2 - 0.127) * side;
    const y = (h / 2 - 0.127) * side;
    for (const [cx, cy, width, height] of [
      [x, 0, 0.19, h - 0.09],
      [0, y, w - 0.04, 0.19],
    ]) {
      box(wing, cx, cy, 0.126, width, height, 0.16, edge, 0.04, 'WOOD');
      box(wing, cx, cy, 0.217, Math.abs(cx) ? 0.034 : width, cy ? 0.034 : height, 0.033, gold, 0.01, 'METAL');
    }
    for (const sy of [-y, y]) star(wing, x, sy, 0.25, 0.164, gilt);
    box(wing, x * 0.9, -h / 2, 0, 0.27, 0.25, 0.41, bronze, 0.04, 'METAL');
  }
  bake(wing);
  return wing;
}

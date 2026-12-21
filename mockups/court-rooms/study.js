import {
  anchor,
  bake,
  ball,
  box,
  canvas,
  glow,
  gold,
  gilt,
  lathe,
  picture,
  plate,
  pin,
  rand,
  ring,
  star,
  tau,
  wood,
} from '../court-of-seven/studio';
import { writingTable } from '../hermes-table/loggia';
import { candle } from './cabinet';

const dyes = ['#294198', '#c7321c', '#db7b3e', '#732532', '#676596', '#22457a', '#698044'];
const leather = () => dyes[Math.floor(rand() * dyes.length)];

export function shelf(g, y, stack) {
  box(g, 0, y, 0.23, 3.98, 0.14, 0.98, wood, 0.025, 'WOOD');
  box(g, 0, y - 0.04, 0.735, 3.83, 0.018, 0.023, '#a46232');
  const end = stack ? 0.64 : 1.79;
  let x = -1.79;
  while (x < end - 0.14) {
    const w = Math.min(end - x, 0.135 + rand() * 0.215);
    const h = 0.74 + rand() * 0.46;
    const z = 0.29 + rand() * 0.079;
    const book = anchor(g, x + w / 2, y + 0.072, z);
    box(book, 0, h / 2, 0, w, h, 0.48, leather(), 0.012, 'CLOTH');
    const band = rand() > 0.4 ? '#ae754a' : '#674037';
    for (const sub of [0.13, 0.76, 0.82])
      box(book, 0, h * sub, 0.241, w * 0.89, 0.016, 0.008, band, 0, 'FLAT');
    if (rand() > 0.52) box(book, 0, h * 0.55, 0.241, 0.052, 0.052, 0.008, band, 0, 'FLAT').rotation.z = 0.785;
    x += w + 0.013;
  }
  if (stack) {
    for (let j = 0; j < 3; j++) {
      const book = anchor(g, 1.22 + rand() * 0.08, y + 0.183 + j * 0.218, 0.32);
      book.rotation.y = rand() * 0.27 - 0.13;
      box(book, 0, 0, 0, 0.93, 0.19, 0.51, '#b78854');
      const c = leather();
      for (const sign of [-1, 1]) box(book, 0, 0.095 * sign, 0, 0.99, 0.028, 0.58, c);
    }
  }
}

function armillary(g, x, y) {
  const base = anchor(g, x, y, 0.45);
  lathe(
    base,
    0,
    0,
    0,
    [
      [0, 0],
      [0.48, 0],
      [0.47, 0.09],
      [0.22, 0.18],
      [0.1, 0.31],
      [0.08, 0.61],
      [0, 0.61],
    ],
    gold,
  );
  const sphere = anchor(base, 0, 1.42, 0);
  sphere.rotation.z = -0.34;
  pin(sphere, 0, 0, 0, 0.032, 2.06);
  ring(sphere, 0, 0, 0, 0.91, 0.038, gold);
  ring(sphere, 0, 0, 0, 0.79, 0.022, gilt).rotation.y = 1.02;
  ring(sphere, 0, 0, 0, 0.78, 0.036, gold).rotation.x = 1.14;
  ring(sphere, 0, 0, 0, 0.75, 0.019, gilt).rotation.x = 1.67;
  ball(sphere, 0, 0, 0, 0.39, 0.39, 0.39, '#185675', 'GEM');
  ball(sphere, 0, 1.02, 0, 0.068, 0.068, 0.068, gold);
  star(sphere, 0, 0, 0.399, 0.15, gilt);
}

export function bookcase(root) {
  const wall = anchor(root, 0, 0, -4.67);
  box(wall, 0, 4.5, -0.34, 56, 13, 0.55, '#241729', 0, 'WOOD');
  for (let i = -2; i <= 2; i++) {
    const bay = anchor(wall, 4 * i);
    if (i === 0) continue;
    for (let j = 0; j < 7; j++) {
      if (i === -1 && j === 3) continue;
      shelf(bay, 1.43 * j, rand() > 0.68);
    }
    if (i === -1) armillary(bay, -0.66, 2.93);
    for (const side of [-1, 1]) {
      const x = side * 1.913;
      box(bay, x, 4.5, 0.37, 0.196, 9.6, 0.93, '#512336', 0.033, 'WOOD');
      box(bay, x, 4.5, 0.85, 0.025, 9.6, 0.023, '#c68342');
      for (let j = 0; j < 4; j++) box(bay, x, 2.86 * j, 0.48, 0.28, 0.21, 0.94, wood, 0.02, 'WOOD');
    }
  }
  // A blind trefoil arch of lapis plaster between the two bookcases.
  // Nothing beyond it competes with the portraits on the lectern.
  const opening = anchor(wall, 0, 0, 0.64);
  for (const s of [-1, 1]) {
    const jamb = anchor(opening, s * 1.82);
    pin(jamb, 0, 1.77, 0, 0.169, 5.32, '#aa6044', 'MATTE', 12);
    for (const y of [0.19, 4.17, 4.31]) box(jamb, 0, y, 0, 0.48, 0.138, 0.48, '#c47c48', 0.024);
  }
  function arch(z, scale, c) {
    const edge = [
      [-1.84, -1],
      [1.84, -1],
      [1.84, 4.25],
      [1.54, 4.25],
    ];
    for (let j = 0; j <= 36; j++) {
      const a = (Math.PI * j) / 36;
      const r = 1.55 + 0.11 * Math.cos(4 * a);
      edge.push([r * Math.cos(a), 4.25 + r * 1.31 * Math.sin(a)]);
    }
    edge.push([-1.54, 4.25], [-1.84, 4.25]);
    plate(opening, 0, 0, z, edge, c, 'MATTE', 0.025, 0.01).scale.set(scale, scale, 1);
  }
  arch(-0.47, 1.07, '#ab6444');
  arch(-0.41, 1, '#203693');
  arch(-0.36, 0.715, '#395bd0');
  bake(wall);
  // Keep the gilding in the reading light and the shelves in cool shade.
  const shadow = canvas(128, 512, (p, w, h) => {
    const wash = p.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0, '#120c1e99');
    wash.addColorStop(0.44, '#1e102b31');
    wash.addColorStop(1, '#140d2950');
    p.fillStyle = wash;
    p.fillRect(0, 0, w, h);
  });
  picture(wall, 0, 4.7, 1.61, 56, 10, shadow).renderOrder = -1;
  return wall;
}

export function study(root) {
  writingTable(root)(1);
  bookcase(root);
  const lights = anchor(root);
  for (const dir of [-1, 1]) {
    const x = dir * 5.04;
    glow(lights, x, 2.9, -2.67, 6, 7, '#ff7b31', 0.24);
    candle(lights, x, 1.34, dir === 1 ? 1.3 : 1.66);
    candle(lights, x + dir * 0.42, 1.81, 0.58);
  }
  bake(lights);
}

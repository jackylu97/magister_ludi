// The study and the game use the same wood, felt and inlaid tracks.
import { box, canvas, gold, plate, rod, star } from '../court-of-seven/studio.js';
import { opaque } from './paint.js';

export const left = -2.035,
  right = 5.206,
  trackY = -0.159,
  rowY = (i) => 1.719 * (1 - i);

// Inlaid lane with a repeating pattern of triangular points like a tables board.
export function lane(g) {
  const w = right - left,
    x = (right + left) / 2;
  box(g, x, trackY, 0.042, w + 0.22, 0.528, 0.089, '#27162b', 0.035);
  box(g, x, trackY, 0.083, w + 0.17, 0.463, 0.047, '#142f78', 0.016);
  for (const s of [-1, 1]) {
    box(g, x, trackY + s * 0.231, 0.116, w + 0.207, 0.035, 0.038, gold, 0.008, 'METAL');
    box(g, x, trackY + s * 0.278, 0.086, w + 0.181, 0.01, 0.011, '#9b6a37');
    const a = (s === 1 ? right : left) + s * 0.094;
    rod(g, [a, trackY - 0.235, 0.114], [a, trackY + 0.235, 0.114], 0.018, gold);
    for (let j = 1; j < 32; j++) {
      const u = left + (w * j) / 32;
      const start = trackY + s * 0.208;
      const length = j % 4 ? 0.101 : 0.165;
      plate(
        g,
        u,
        start,
        0.109,
        [
          [-0.068, 0],
          [0, -length * s],
          [0.068, 0],
        ],
        j % 4 ? '#4566ab' : '#9394b2',
        'FLAT',
        0.006,
        0,
      );
    }
  }
  for (let j = 0; j <= 16; j++) {
    star(g, left + (w * j) / 16, trackY, 0.112, j % 2 ? 0.019 : 0.033, '#96a4c3', 4, 0.46, 'FLAT');
  }
}
export function fillShape() {
  const map = canvas(1664, 100, (p, w, h) => {
    const goldWash = p.createLinearGradient(0, 0, 0, h);
    for (const [k, c] of [
      [0, '#cf833d'],
      [0.18, '#f8c979'],
      [0.52, '#ffe6a6'],
      [0.82, '#eda950'],
      [1, '#b45a29'],
    ])
      goldWash.addColorStop(k, c);
    p.fillStyle = goldWash;
    p.fillRect(0, 0, w, h);
    for (let j = 0; j < 32; j++) {
      const x = ((j + 0.5) * w) / 32;
      p.fillStyle = '#fff0b9';
      p.beginPath();
      for (const [dx, y] of [
        [-17, 3],
        [0, 38],
        [17, 3],
      ])
        p.lineTo(x + dx, y);
      p.fill();
      p.fillStyle = '#bd6b3659';
      p.beginPath();
      for (const [dx, y] of [
        [-17, 97],
        [0, 62],
        [17, 97],
      ])
        p.lineTo(x + dx, y);
      p.fill();
    }
  });
  return map;
}
export function trackBed(fixed) {
  const walnut = '#713829';
  const depth = 0.27,
    w = 11.462,
    h = 5.814;
  box(fixed, 0, 0, -depth * 0.59, w, h, depth, walnut, 0.093, 'WOOD');
  const fabric = canvas(2000, 1000, (p, w, h) => {
    for (let j = 0; j < 3; j++) {
      const y = (h * j) / 3;
      const gr = p.createLinearGradient(0, y, 0, y + h / 3);
      for (const [n, c] of [
        [0, '#0f1228'],
        [0.21, '#202646'],
        [0.7, '#141a37'],
        [1, '#141631'],
      ])
        gr.addColorStop(n, c);
      p.fillStyle = gr;
      p.fillRect(0, y, w, h / 3 + 1);
      p.fillStyle = '#0c102330';
      p.fillRect(0, y, 595, h / 3);
    }
    p.strokeStyle = '#9288b012';
    p.lineWidth = 1.4;
    for (let i = -1250; i < 3400; i += 42) {
      p.beginPath();
      p.moveTo(i, 0);
      p.lineTo(i + 1080, h);
      p.stroke();
      p.beginPath();
      p.moveTo(i, 0);
      p.lineTo(i - 1080, h);
      p.stroke();
    }
  });
  opaque(fixed, 0, 0, 0.0, 10.887, 5.18, fabric).userData.ground = 'FELT';
  return { w, h };
}

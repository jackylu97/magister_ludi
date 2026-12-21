import {
  anchor,
  ball,
  box,
  canvas,
  curve,
  gold,
  gilt,
  glow,
  pin,
  picture,
  rand,
  ring,
  rod,
  star,
  tau,
} from './studio.js';

function heavens() {
  return canvas(2400, 1300, (p, w, h) => {
    const sky = p.createLinearGradient(0, 0, 0, h);
    for (const [n, c] of [
      [0, '#110f29'],
      [0.23, '#192450'],
      [0.41, '#344f96'],
      [0.59, '#c37688'],
      [0.78, '#3b2352'],
      [1, '#141326'],
    ])
      sky.addColorStop(n, c);
    p.fillStyle = sky;
    p.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {
      const x = rand() * w,
        y = rand() * h * 0.61,
        r = 0.54 + 2 * rand() ** 8;
      p.fillStyle = i % 5 ? '#ffebab' : '#cbdfff';
      p.globalAlpha = 0.15 + 0.85 * rand();
      p.fillRect(x, y, r, r);
      if (i % 48 === 0) {
        p.fillRect(x - 4, y, 10, 1);
        p.fillRect(x, y - 6, 1, 14);
      }
    }
    for (let a = 0; a < 2; a++) {
      for (let i = 0; i < 119; i++) {
        const x = rand() * w,
          y = (0.36 + rand() * 0.27) * h;
        p.globalAlpha = 0.09;
        p.fillStyle = a ? '#5c5299' : '#ffbfae';
        p.beginPath();
        p.ellipse(x, y, rand() * 167, 1 + rand() ** 2 * 23, -0.078, 0, tau);
        p.fill();
      }
    }
    p.globalAlpha = 1;
    for (let a = 0; a < 3; a++) {
      const c = ['#565084', '#362e66', '#221d40'][a];
      for (let x = 0; x < w;) {
        const width = 8 + rand() * 46,
          y = (0.536 + a * 0.055 - 0.162 * rand() ** 4) * h;
        p.fillStyle = c;
        p.fillRect(x, y, width, h - y);
        p.beginPath();
        p.moveTo(x - 2, y);
        p.lineTo(x + width / 2, y - rand() * width * 2.61);
        p.lineTo(x + width + 2, y);
        p.fill();
        p.fillStyle = '#ffc383';
        p.globalAlpha = 0.22 + rand() * 0.54;
        for (let j = 0; j < 6; j++) if (rand() > 0.34) p.fillRect(x + width * 0.4, y + 9 + j * 19, 2, 6);
        p.globalAlpha = 1;
        x += width * 0.85;
      }
    }
  });
}

export function observatory(g) {
  const bg = picture(g, 0, 0.8, -17, 44, 23.83, heavens());
  bg.material.transparent = false;
  bg.material.color.set('#9ea4c5');
  const wall = anchor(g, 0, 0, -9);
  for (const x of [-12, -7.69, -2.82, 2.82, 7.69, 12]) {
    const pillar = anchor(wall, x, 0, 0);
    for (const [y, r, h, c] of [
      [2, 0.37, 12, '#282041'],
      [1.96, 0.49, 0.2, '#623444'],
      [2.24, 0.44, 0.32, '#3e2850'],
      [2.39, 0.48, 0.07, gold],
      [4.18, 0.385, 0.07, gold],
      [4.38, 0.47, 0.1, gold],
      [4.61, 0.59, 0.36, '#41233a'],
      [4.79, 0.59, 0.075, gold],
    ]) {
      pin(pillar, 0, y, 0, r, h, c, c === gold ? 'METAL' : 'MATTE', 10);
    }
    for (const dx of [-0.265, -0.18, 0.18, 0.265])
      box(pillar, dx, 2.03, 0.307, 0.017, 4.93, 0.024, gold, 0, 'METAL');
    star(pillar, 0, 3.26, 0.43, 0.28, gold, 4, 0.27);
    const sign = anchor(pillar);
    sign.scale.x = Math.sign(x);
    for (const d of [-1, 1]) {
      const pts = [
        [0.309, 3.67, 0],
        [0.48, 4.63, 0],
        [1.2, 5.6, 0],
        [2.461, 6.53, 0],
      ].map(([a, y, z]) => [d * a, y, z]);
      curve(sign, pts, 0.178, '#291b34', 'MATTE');
      curve(
        sign,
        pts.map(([a, y]) => [a + 0.212 * d, y, 0.052]),
        0.031,
        gold,
      );
    }
  }
  for (let side of [-1, 1]) {
    const brass = anchor(wall, side * 5.16, 5.33, -0.2);
    for (const r of [1.46, 1.4, 0.67]) ring(brass, 0, 0, 0, r, 0.025, gold);
    for (let i = 0; i < 8; i++) {
      const t = (i * tau) / 8;
      ring(brass, Math.cos(t) * 1.026, Math.sin(t) * 1.026, 0, 0.385, 0.016, gilt);
    }
    for (let k = 0; k < 8; k++) {
      const x = side * (1.96 + k * 1.042),
        h = 2.67 + rand() * 2.96;
      rod(wall, [x, 9, 1], [x, h, 1], 0.01, gold);
      star(wall, x, h, 1, k % 3 ? 0.11 : 0.225, gilt, 4, 0.3, 'FLAT');
      ball(wall, x, h + 0.32, 1, 0.034, 0.049, 0.045, gold);
      glow(wall, x, h, 1.2, 1.15, 1.15, '#ff9b4d', 0.54);
    }
  }
  box(wall, 0, -0.63, -0.12, 29, 3.48, 1, '#151228');
  box(wall, 0, 1.12, -0.12, 29, 0.097, 1, gold, 0, 'METAL');
  // A fan of manuscript orbits across the sky.
  for (const t of [-0.19, 0.12]) {
    const ringOrbit = ring(wall, 0, 3, -2, 10.9, 0.017, '#e1ab70', 'FLAT', 140);
    ringOrbit.scale.y = 0.263;
    ringOrbit.rotation.z = t;
  }
}

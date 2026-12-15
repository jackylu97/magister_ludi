import {
  anchor,
  ball,
  box,
  canvas,
  curve,
  gilt,
  glow,
  gold,
  ink,
  lathe,
  pearl,
  picture,
  pin,
  plate,
  rand,
  ring,
  rod,
  shade,
  star,
  tau,
} from './studio.js';

function firmament() {
  return canvas(2048, 2048, (p, w, h) => {
    p.translate(w / 2, h / 2);
    const silk = p.createRadialGradient(0, 0, 31, 0, 0, 1024);
    silk.addColorStop(0, '#492546');
    silk.addColorStop(0.47, '#201935');
    silk.addColorStop(0.84, '#262040');
    silk.addColorStop(1, '#513140');
    p.fillStyle = silk;
    function disk(r) {
      p.beginPath();
      p.arc(0, 0, r, 0, tau);
    }
    disk(1022);
    p.fill();
    p.clip();
    p.strokeStyle = '#8f5966';
    p.lineWidth = 0.8;
    for (let i = -2000; i < 2000; i += 14) {
      p.beginPath();
      p.moveTo(i, -1024);
      p.lineTo(i - 800, 1024);
      p.moveTo(i, -1024);
      p.lineTo(i + 800, 1024);
      p.stroke();
    }
    p.strokeStyle = '#d38b48';
    for (const r of [
      1015, 1000, 992, 967, 899, 896, 888, 751, 743, 692, 521, 512, 488, 424, 420, 340, 320, 246, 240,
    ]) {
      p.lineWidth = r % 3 ? 1.7 : 4;
      disk(r);
      p.stroke();
    }
    for (let k = 0; k < 360; k++) {
      p.save();
      p.rotate((k * tau) / 360);
      p.fillStyle = '#e4ae62';
      p.fillRect(-1.7, 907, 3.4, k % 5 ? 20 : k % 10 ? 34 : 53);
      p.fillRect(-1.2, 501, 2.4, k % 5 ? 11 : 21);
      if (k % 30 === 0) {
        p.beginPath();
        p.arc(0, 714, 136, 0, tau);
        p.stroke();
        p.beginPath();
        p.moveTo(0, 247);
        p.lineTo(-126, 566);
        p.lineTo(0, 870);
        p.lineTo(126, 566);
        p.closePath();
        p.stroke();
        p.fillStyle = '#f2c179';
        p.font = '46px Georgia';
        p.textAlign = 'center';
        p.fillText(['☉', '☽', '♃', '♀', '☿', '☊', '♄', '☋', '☌', '⊹', '♀', '♁'][k / 30], 0, 725);
      }
      if (k % 15 === 0) {
        p.beginPath();
        p.moveTo(0, 100);
        p.lineTo(-63, 263);
        p.lineTo(0, 476);
        p.lineTo(63, 263);
        p.closePath();
        p.stroke();
      }
      p.restore();
      const x = rand() * w - 1024,
        y = rand() * h - 1024;
      p.fillStyle = '#eba955';
      p.fillRect(x, y, rand() * 4, 2);
    }
  });
}
function candle(g, flames, x, z, h, r = 0.11) {
  const b = anchor(g, x, 0, z);
  shade(b, 0, 0, r * 9, r * 10);
  const f = h * 0.24;
  lathe(
    b,
    0,
    0,
    0,
    [
      [0, 0],
      [r * 1.93, 0],
      [r * 2, 0.042],
      [r * 1.48, 0.083],
      [r * 0.73, 0.135],
      [r * 0.42, 0.156],
      [r * 0.48, f],
      [r * 1.43, f + 0.044],
      [r * 1.46, f + 0.112],
      [0, f + 0.11],
    ],
    gold,
  );
  const y = f + 0.097;
  pin(b, 0, (y + h) * 0.5, 0, r, h - y, '#f2b36e', 'MATTE', 13, r * 0.95);
  const wax = lathe(
    b,
    0,
    h,
    0,
    [
      [0, -0.022],
      [r * 0.7, -0.019],
      [r, 0],
      [r * 1.044, -0.03],
      [r, -0.107],
    ],
    '#ffdf9a',
    'FLAT',
    18,
  );
  wax.rotation.z = -0.05;
  for (let a = 0; a < 7; a++) {
    const u = rand() * tau,
      l = (h - y) * (0.07 + 0.43 * rand() ** 3);
    ball(
      b,
      0.94 * r * Math.sin(u),
      h - l * 0.52 - 0.016,
      0.94 * r * Math.cos(u),
      0.025,
      l * 0.58,
      0.025,
      '#ffd290',
      'MATTE',
      8,
    );
  }
  pin(b, 0, h + 0.015, 0, 0.014, 0.105, ink);
  const flame = lathe(
    b,
    0,
    h + 0.031,
    0,
    [
      [0, 0],
      [0.043, 0.028],
      [0.05, 0.07],
      [0.035, 0.139],
      [0.001, 0.262],
    ],
    '#fff9c4',
    'FLAT',
    9,
  );
  const light = glow(b, 0, h + 0.142, 0.09, 1.65, 1.82, '#ff8322', 1);
  glow(b, 0, h + 0.122, 0.095, 0.485, 0.838, '#ffad3c', 1.3);
  const pool = glow(b, 0, 0.059, 0, 3.85, 4.4, '#ff6d24', 0.43);
  pool.rotation.x = -Math.PI / 2;
  flame.userData.mobile = true;
  flames.push({ flame, light, phase: rand() * tau });
}
function bottle(g, x, z, s, c) {
  const b = anchor(g, x, 0, z);
  b.scale.setScalar(s);
  shade(b, 0, 0.04, 1.68, 2.02);
  lathe(
    b,
    0,
    0,
    0,
    [
      [0, 0],
      [0.284, 0],
      [0.32, 0.072],
      [0.371, 0.37],
      [0.344, 0.45],
      [0.142, 0.653],
      [0.126, 0.884],
      [0, 0.89],
    ],
    c,
    'GEM',
    10,
  );
  for (const [y, r, h] of [
    [0.115, 0.34, 0.043],
    [0.39, 0.372, 0.025],
    [0.742, 0.15, 0.042],
    [0.836, 0.181, 0.095],
  ])
    pin(b, 0, y, 0, r, h, gold, 'METAL', 10);
  pin(b, 0, 0.951, 0, 0.109, 0.178, '#834228', 'WOOD', 10, 0.126);
  star(b, 0, 0.389, 0.373, 0.145, gilt, 8, 0.4);
  ball(b, 0, 0.389, 0.402, 0.049, 0.064, 0.03, c);
  glow(b, 0, 0.189, 0.34, 0.88, 0.65, c, 0.51);
}
function volume(g, x, y, z, w, d, h, turn, c) {
  const b = anchor(g, x, y, z);
  b.rotation.y = turn;
  shade(b, 0, 0, 3.2 * w, 2.92 * d);
  box(b, 0, h * 0.5, 0, w * 0.967, h, d * 0.932, '#c8986e', 0.031);
  for (const s of [0, h]) {
    box(b, 0, s, 0, w, 0.05, d, c, 0.02, 'WOOD');
    box(b, 0, s + 0.025, 0, w * 0.949, 0.009, d * 0.932, gold, 0, 'METAL');
    box(b, 0, s + 0.033, 0, w * 0.929, 0.006, d * 0.917, c);
  }
  box(b, -w * 0.467, h * 0.5, 0, w * 0.099, h + 0.04, d, c, 0.038, 'WOOD');
  for (const zz of [-0.391, -0.329, 0.329, 0.391])
    box(b, -w * 0.47, h * 0.5, d * zz, w * 0.117, h + 0.06, 0.054, gold, 0.011, 'METAL');
  for (const radius of [0.24, 0.312])
    ring(b, 0, h + 0.047, 0, w * radius, 0.013, gilt).rotation.x = -Math.PI / 2;
  star(b, 0, h + 0.057, 0, w * 0.239, gold, 8, 0.386).rotation.x = -Math.PI / 2;
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      box(b, s * w * 0.451, h + 0.04, t * d * 0.426, 0.142, 0.017, 0.158, gold, 0.008, 'METAL');
    }
}
function leaf(g) {
  const feather = anchor(g, 0, 0.32, 0);
  feather.rotation.z = -0.51;
  feather.rotation.y = 0.17;
  const colors = ['#c0855e', '#ffe2a1'];
  for (const s of [-1, 1]) {
    const contour = [[0, 0.435]];
    for (let k = 0; k < 29; k++) {
      const n = k / 29,
        x = (0.092 + Math.sin(n * Math.PI) * 0.094) * Math.pow(1 - n, 0.26);
      const y = 0.511 + n * 1.3;
      contour.push([s * x + 0.135 * n * n, y]);
      if (k % 3 === 0) contour.push([s * x * rand() * 0.85 + 0.135 * n * n, y - 0.069]);
    }
    contour.push([0.12, 1.855], [0.063, 1.21], [0, 0.561]);
    plate(feather, 0, 0, 0, contour, colors[+(s === 1)], 'MATTE', 0.013, 0);
  }
  curve(
    feather,
    [
      [0, 0, 0.01],
      [0, 0.46, 0.02],
      [0.063, 1.21, 0.02],
      [0.12, 1.854, 0.02],
    ],
    0.014,
    pearl,
  );
}
function orrery(g) {
  const o = anchor(g, -4.62, 0, 2.715);
  o.scale.setScalar(0.91);
  shade(o, 0, 0.1, 2.4, 2.03);
  lathe(
    o,
    0,
    0,
    0,
    [
      [0, 0],
      [0.446, 0],
      [0.446, 0.069],
      [0.38, 0.12],
      [0.18, 0.18],
      [0.184, 0.231],
      [0.098, 0.27],
      [0.069, 0.482],
      [0.194, 0.628],
      [0, 0.66],
    ],
    gold,
  );
  const pivot = anchor(o, 0, 1.155, 0);
  pivot.rotation.z = -0.492;
  rod(pivot, [0, -0.822, 0], [0, 0.822, 0], 0.017, gold);
  for (let s of [-1, 1]) ball(pivot, 0, s * 0.811, 0, 0.064, 0.088, 0.064, gilt, 'METAL');
  for (let n = 0; n < 4; n++) {
    const r = ring(pivot, 0, 0, 0, 0.43 + n * 0.094, 0.023, n % 2 ? gold : gilt, 'METAL', 68);
    r.rotation.x = n === 2 ? 1.24 : 0;
    r.rotation.y = n === 1 ? 1.167 : n === 0 ? -0.68 : 0;
  }
  for (let j = 0; j < 28; j++) {
    const a = (j * tau) / 28;
    ball(pivot, Math.cos(a) * 0.715, Math.sin(a) * 0.715, 0, 0.027, 0.027, 0.031, gilt, 'METAL', 6);
  }
  ball(pivot, 0, 0, 0, 0.274, 0.274, 0.274, '#df8f22');
  ball(pivot, 0.55, 0.15, 0.05, 0.084, 0.084, 0.084, '#639bbf');
  glow(pivot, 0, 0, 0.28, 1.35, 1.35, '#ff9c31', 0.64);
}

export function desk(g, flames) {
  pin(g, 0, -0.18, 2, 9, 0.36, '#392022', 'WOOD', 96);
  const runner = picture(g, 0, 0.009, 0, 12.78, 12.78, firmament());
  runner.rotation.x = -Math.PI / 2;
  runner.renderOrder = -3;
  runner.material.color.set('#b5a2c6');
  for (const s of [-1, 1]) {
    for (const [x, z, h, r] of [
      [4.678, 0.13, 1.753, 0.113],
      [5.198, 0.391, 1.17, 0.139],
      [4.57, 0.61, 0.783, 0.112],
      [4.874, 0.85, 0.589, 0.076],
    ]) {
      candle(g, flames, s * x, z, h + (s === -1 ? 0.02 : -0.06), r);
    }
    candle(g, flames, s * 3.415, 3.435, 0.786);
    candle(g, flames, s * 3.71, 3.557, 0.509);
  }
  orrery(g);
  bottle(g, 4.73, 2.23, 1.31, '#2a8f95');
  bottle(g, 4.07, 2.625, 0.93, '#8e204b');
  bottle(g, -3.724, 2.037, 0.862, '#752da5');
  bottle(g, -3.32, 2.57, 0.589, '#16ac89');
  volume(g, 4.41, 0.015, 3.673, 1.704, 1.92, 0.232, -0.506, '#692427');
  volume(g, 4.415, 0.301, 3.76, 1.58, 1.859, 0.235, -0.23, '#26334f');
  const well = anchor(g, 3.144, 0, 2.505);
  shade(well, 0, 0.18, 1.6, 1.6);
  lathe(
    well,
    0,
    0,
    0,
    [
      [0, 0],
      [0.186, 0],
      [0.237, 0.096],
      [0.212, 0.263],
      [0.132, 0.298],
      [0.135, 0.401],
      [0, 0.401],
    ],
    '#32204a',
    'GEM',
    8,
  );
  for (const y of [0.05, 0.27, 0.401])
    pin(well, 0, y, 0, y === 0.401 ? 0.154 : 0.219, 0.034, gilt, 'METAL', 8);
  leaf(well);
  for (let j = 0; j < 12; j++) {
    const x = rand() * 2.6 + 2.79,
      z = 1.33 + rand() * 2.75;
    const coin = anchor(g, j % 2 ? -x : x, 0.025, z);
    shade(coin, 0, 0, 0.748, 0.668, 0.001);
    pin(coin, 0, 0.019, 0, 0.133, 0.025, gold, 'METAL', 14);
    ring(coin, 0, 0.038, 0, 0.107, 0.011, gilt, 'METAL', 14).rotation.x = Math.PI / 2;
    star(coin, 0, 0.035, 0, 0.083, gilt, 5).rotation.x = -Math.PI / 2;
  }
}

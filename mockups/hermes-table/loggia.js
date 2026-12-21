import {
  T,
  anchor,
  bake,
  ball,
  box,
  canvas,
  curve,
  gilt,
  gold,
  lathe,
  patch,
  picture,
  pin,
  plate,
  rand,
  ring,
  rod,
  shade,
  star,
  tau,
} from '../court-of-seven/studio.js';
import { opaque, paintedSky, sunlight } from './paint.js';
import { bay } from './bay.js';

const plaster = '#ffdfa9',
  lapis = '#253e98',
  coral = '#df4620';
const bronze = '#cf7332';
function column(g, x, z, r = 0.44) {
  const q = anchor(g, x, -0.43, z);
  pin(q, 0, 4.25, 0, r, 8.3, plaster, 'MATTE', 16);
  for (let j = 0; j < 12; j++) {
    const d = anchor(q);
    d.rotation.y = (tau * j) / 12;
    box(d, 0, 4, r * 0.982, 0.032, 8, 0.02, '#dfad75', 0);
  }
  for (const [y, w, h, c] of [
    [0.55, 1.41, 0.94, plaster],
    [1.09, 1.61, 0.15, plaster],
    [1.22, 1.31, 0.14, gold],
    [1.5, 1.12, 0.38, lapis],
    [1.72, 1.24, 0.084, gilt],
    [4.61, 1.14, 0.073, gold],
    [4.83, 1.1, 0.37, lapis],
    [5.08, 1.24, 0.115, gilt],
    [5.27, 1.44, 0.23, plaster],
    [5.44, 1.63, 0.12, gold],
    [5.62, 1.69, 0.205, plaster],
    [5.79, 1.72, 0.142, gilt],
  ]) {
    pin(q, 0, y, 0, w * r, h, c, c === plaster || c === lapis ? 'MATTE' : 'METAL', 16);
  }
  for (let i = -2; i < 3; i++) {
    const e = anchor(q);
    e.rotation.y = 0.4 * i;
    star(e, 0, 4.827, r * 1.1, 0.085, gilt, 4, 0.38);
  }
  box(q, 0, 13, 0, 3.3 * r, 14.29, 3.25 * r, '#eab16a', 0.015);
  box(q, 0, 12.88, r * 1.63, r * 2.21, 13.97, 0.09, lapis, 0.016);
  for (const i of [-1, 1]) box(q, r * i, 12.93, r * 1.76, 0.024, 14.11, 0.021, gilt, 0, 'METAL');
}
function cypress(g, x, z, h) {
  const q = anchor(g, x, -0.55, z);
  pin(q, 0, 0.67, 0, 0.068, 1.36, '#482832', 'WOOD', 8);
  for (let i = 0; i < 9; i++) {
    const k = i / 9;
    const s = h * 0.107 * (1 - 0.77 * k * k);
    ball(
      q,
      (rand() - 0.5) * s * 0.56,
      h * (0.29 + 0.64 * k),
      rand() * 0.1,
      s * (0.91 + rand() * 0.22),
      s * 2.3,
      s,
      '#384934',
      'MATTE',
      9,
    );
  }
}
function frieze(g) {
  box(g, 0, 16.37, -5.792, 22, 20, 0.24, '#162c64', 0.02);
  box(g, 0, 6.386, -5.772, 21, 0.052, 0.271, gold, 0.011, 'METAL');
  box(g, 0, 6.519, -5.771, 21, 0.026, 0.271, gold, 0, 'METAL');
  for (let i = -12; i <= 12; i++) star(g, i * 0.44, 6.768, -5.57, 0.112, gilt, 8, 0.421);
  // A celestial rose in the high pediment, seen in portrait framing.
  const rose = anchor(g, 0, 9.32, -5.57);
  for (const r of [0.66, 1.2, 1.33]) ring(rose, 0, 0, 0, r, 0.019, gilt);
  star(rose, 0, 0, 0.046, 1.049, gold, 12, 0.457);
  star(rose, 0, 0, 0.086, 0.86, gilt, 6, 0.408);
  ball(rose, 0, 0, 0.13, 0.353, 0.353, 0.165, coral, 'GEM');
  for (const sign of [-1, 1]) {
    rod(rose, [1.33 * sign, 0, 0], [4.27 * sign, 0, 0], 0.016, gold);
    for (let j = 0; j < 4; j++) {
      const x = sign * (1.82 + 0.697 * j);
      star(rose, x, 0, 0, j === 1 ? 0.191 : 0.116);
      star(rose, x, sign * (j % 2 ? 1.27 : -0.92), 0, 0.067);
    }
    column(g, sign * 5.63, -5.41);
    column(g, sign * 10.42, -5.41, 0.409);
    const arch = anchor(g, sign * 8.025, 4.68, -5.41);
    ring(arch, 0, 0, 0, 2.4, 0.44, plaster, 'MATTE', 48, Math.PI);
    ring(arch, 0, 0, 0.376, 2.3, 0.045, gold, 'METAL', 48, Math.PI);
    for (let j = 0; j < 4; j++)
      cypress(g, sign * (6.92 + j * 0.927), -8.05 + rand(), j === 1 ? 3.7 : 1.65 + rand() * 1.33);
    box(g, sign * 8, -0.54, -4.6, 8, 3.43, 1.06, '#e39559', 0.032);
    box(g, sign * 8, 1.26, -4.6, 8, 0.2, 1.23, '#ffe9bc', 0.027);
    box(g, sign * 8, 1.11, -4.6, 8, 0.079, 1.26, bronze, 0, 'METAL');
    const jewel = anchor(g, sign * 6.43, 4, -4.046);
    rod(jewel, [0, 0.35, 0], [0, 4, 0], 0.011, gold);
    ring(jewel, 0, 0, 0, 0.338, 0.042, gilt, 'METAL');
    if (sign < 0) {
      star(jewel, 0, 0, 0, 0.285, gilt, 12, 0.53);
      ball(jewel, 0, 0, 0.007, 0.166, 0.166, 0.061, gold, 'METAL');
    } else {
      const path = [];
      for (let j = 0; j <= 24; j++)
        path.push([
          0.234 * Math.cos(0.91 + (j * (tau - 1.82)) / 24),
          0.234 * Math.sin(0.91 + (j * (tau - 1.82)) / 24),
        ]);
      for (let j = 0; j <= 24; j++)
        path.push([0.153 - 0.188 * Math.sin((j * Math.PI) / 24), -0.188 * Math.cos((j * Math.PI) / 24)]);
      plate(jewel, 0, 0, 0, path, gilt);
      star(jewel, 0.128, 0.03, 0.015, 0.095, gilt);
    }
    star(jewel, 0, 0.553, 0, 0.11);
    ball(jewel, 0, -0.41, 0, 0.058, 0.095, 0.058, coral, 'GEM');
  }
}
// Small clusters of broad leaves and vermilion poppies echo Hermes's painted frame.
function flowers(g, x, z, sign) {
  const vase = anchor(g, x, 0, z);
  lathe(
    vase,
    0,
    0,
    0,
    [
      [0.35, 0],
      [0.39, 0.11],
      [0.285, 0.18],
      [0.435, 0.38],
      [0.53, 0.76],
      [0.462, 1],
      [0.285, 1.12],
      [0.213, 1.42],
      [0.285, 1.51],
      [0, 1.5],
    ],
    lapis,
    'MATTE',
    18,
  );
  for (const [y, r] of [
    [0.113, 0.395],
    [0.71, 0.54],
    [0.772, 0.54],
    [1.015, 0.461],
    [1.429, 0.249],
    [1.501, 0.298],
  ])
    pin(vase, 0, y, 0, r, 0.034, gold);
  for (let i = 0; i < 12; i++) {
    const bud = anchor(vase);
    bud.rotation.y = (i * tau) / 12;
    star(bud, 0, 0.898, 0.516, 0.121, plaster, 6, 0.52);
  }
  for (let i = 0; i < 17; i++) {
    const t = (i * tau) / 17,
      a = i % 2 ? 0.82 : 0.46;
    const u = sign * (0.11 + Math.cos(t) * a),
      v = (i % 3 === 0 ? 1.9 : i % 3 === 1 ? 2.27 : 2.65) + rand() * 0.411,
      w = Math.sin(t) * a * 0.74;
    rod(vase, [0, 1.45, 0], [u, v, w], 0.018, '#495336', 'MATTE');
    const k = anchor(vase, u * 0.91, v - 0.37, w * 0.85);
    k.rotation.set(rand() - 0.5, rand(), (t < 1.52 || t > 4.74 ? -1 : 1) * (0.71 + rand() * 0.91) * sign);
    patch(
      k,
      [
        [
          [0, 0, 0],
          [-0.14, 0.255, 0],
          [0, 0.69, -0.105],
        ],
        [
          [0, 0, 0],
          [0, 0.327, 0.059],
          [0, 0.69, -0.105],
        ],
        [
          [0, 0, 0],
          [0.164, 0.303, 0],
          [0, 0.69, -0.105],
        ],
      ],
      i % 3 ? '#2e463b' : '#66743a',
      'MATTE',
    );
    if (i % 4 === 0) continue;
    const b = anchor(vase, u, v, w);
    b.rotation.set(-rand() * 1.3, (rand() - 0.5) * 2, t);
    b.scale.setScalar(0.7 + rand() * 0.52);
    const color = ['#ea3616', '#ff7627', '#d22a21', '#ff5423'][i % 4];
    for (let j = 0; j < 5; j++) {
      const petal = anchor(b);
      petal.rotation.z = (j * tau) / 5;
      const head = ball(petal, 0.003, 0.142, 0, 0.168, 0.161, 0.068, color, 'MATTE', 9);
      head.rotation.x = 0.49;
    }
    ball(b, 0, 0, 0.065, 0.086, 0.083, 0.062, '#63201a', 'MATTE', 10);
    ball(b, 0, 0, 0.116, 0.052, 0.052, 0.025, gold);
  }
  shade(vase, 0, 0.02, 2.7, 2.6, 0.02);
}
function scales(g, x, z) {
  const s = anchor(g, x, 0, z);
  lathe(
    s,
    0,
    0,
    0,
    [
      [0.57, 0.01],
      [0.57, 0.083],
      [0.427, 0.151],
      [0.216, 0.213],
      [0.152, 0.302],
      [0.061, 0.368],
      [0.044, 1.894],
      [0.102, 1.937],
      [0, 1.974],
    ],
    bronze,
    'METAL',
  );
  ring(s, 0, 0.108, 0, 0.515, 0.033, gilt).rotation.x = Math.PI / 2;
  ball(s, 0, 1.821, 0, 0.115, 0.119, 0.126, gold, 'METAL');
  star(s, 0, 2.007, 0, 0.169, gilt, 8, 0.473);
  const arm = anchor(s, 0, 1.824, 0);
  arm.rotation.z = -0.109;
  arm.rotation.y = -0.138;
  for (let side of [-1, 1]) {
    rod(arm, [0, 0, 0.0], [0.86 * side, 0, 0], 0.067, gold, 'METAL', 0.021);
    const b = anchor(arm, 0.827 * side, 0, 0.0);
    b.rotation.z = 0.109;
    ring(b, 0, -0.022, 0, 0.054, 0.013, gilt);
    for (let j = 0; j < 3; j++) {
      const a = (tau * j) / 3;
      rod(b, [0, -0.049, 0], [0.308 * Math.cos(a), -0.795, 0.308 * Math.sin(a)], 0.011, bronze);
    }
    lathe(
      b,
      0,
      -0.808,
      0,
      [
        [0, -0.124],
        [0.162, -0.101],
        [0.34, 0],
        [0.349, 0.039],
        [0.298, 0.028],
        [0, -0.09],
      ],
      gold,
    );
    if (side > 0)
      for (let j = 0; j < 4; j++) pin(b, 0.021 * j, -0.812 + j * 0.033, 0, 0.132, 0.035, gold, 'METAL', 12);
  }
  shade(s, 0, 0, 2.7, 2.5, 0.024);
}
export function scroll(g, x, z, r, turn, angle) {
  const roll = anchor(g, x, r + 0.012, z);
  roll.rotation.y = turn;
  roll.rotation.z = angle;
  pin(roll, 0, 0, 0, r, 1.82, plaster, 'MATTE', 16);
  for (const y of [-0.916, 0.916]) {
    pin(roll, 0, y, 0, r * 0.96, 0.02, '#be7435', 'MATTE', 18);
    pin(roll, 0, y * 1.014, 0, r * 0.49, 0.01, '#7c3b1a', 'MATTE', 16);
    ring(roll, 0, y * 1.019, 0, r * 0.727, 0.014, plaster, 'MATTE').rotation.x = Math.PI / 2;
  }
  for (const y of [-0.07, 0.0, 0.07]) {
    pin(roll, 0, y, 0, r + 0.013, 0.063, '#c73619', 'MATTE', 20);
  }
  const seal = anchor(roll, 0, 0, r + 0.045);
  star(seal, 0, 0, 0, 0.135, coral, 10, 0.882, 'MATTE');
  ring(seal, 0, 0, 0.036, 0.097, 0.012, '#a82610', 'MATTE');
  star(seal, 0, 0, 0.043, 0.07, gilt, 8, 0.44);
  shade(g, x, z, 3.86, 1.34, 0.016);
}
export function folio(g, x, z) {
  for (const [y, turn, c] of [
    [0, -0.53, '#a03721'],
    [0.303, -0.23, '#132859'],
  ]) {
    const b = anchor(g, x, y, z);
    b.rotation.y = turn;
    box(b, 0, 0.146, 0, 1.32, 0.232, 1.787, '#e1b37a', 0.019);
    for (const level of [0.026, 0.271]) box(b, 0, level, 0, 1.423, 0.058, 1.864, c, 0.024, 'WOOD');
    box(b, 0.629, 0.128, 0, 0.139, 0.281, 1.868, c, 0.05, 'WOOD');
    for (const s of [-1, 1]) {
      box(b, 0.55 * s, 0.301, 0, 0.014, 0.018, 1.55, gilt, 0, 'METAL');
      box(b, 0, 0.301, 0.772 * s, 1.122, 0.018, 0.017, gilt, 0, 'METAL');
      for (const d of [-1, 1]) star(b, 0.553 * s, 0.307, 0.767 * d, 0.092, gold).rotation.x = -Math.PI / 2;
      for (const n of [0.52, 0.61]) box(b, 0.632, 0.14, s * n, 0.157, 0.302, 0.041, gold, 0.021, 'METAL');
    }
    ring(b, 0, 0.313, 0, 0.371, 0.013, gilt).rotation.x = -Math.PI / 2;
    star(b, 0, 0.319, 0, 0.334, gold, 12, 0.51).rotation.x = -Math.PI / 2;
  }
  shade(g, x, z, 3.94, 4.3, 0.022);
}
export function quill(g, x, z, lean = -0.457) {
  const q = anchor(g, x, 0, z);
  shade(q, 0, 0, 1.54, 1.41, 0.019);
  lathe(
    q,
    0,
    0,
    0,
    [
      [0, 0],
      [0.267, 0.0],
      [0.321, 0.132],
      [0.298, 0.357],
      [0.147, 0.407],
      [0.131, 0.506],
      [0, 0.506],
    ],
    '#123f75',
    'GEM',
    8,
  );
  for (const [y, r] of [
    [0.08, 0.312],
    [0.346, 0.306],
    [0.492, 0.166],
  ])
    pin(q, 0, y, 0, r, 0.046, gold, 'METAL', 8);
  const leaf = anchor(q, 0, 0.39, 0);
  leaf.rotation.z = lean;
  leaf.rotation.y = -0.46;
  for (const s of [-1, 1]) {
    const pts = [[0, 0.38]];
    for (let i = 0; i < 32; i++) {
      const t = i / 32,
        y = 0.46 + t * 1.59;
      let w = 0.24 * Math.sin(t * Math.PI) ** 0.47;
      if (i % 6 === 4) w *= rand() * 0.41 + 0.42;
      pts.push([s * w + t * t * 0.09, y]);
    }
    pts.push([0.085, 2.07], [0.026, 1.42], [0, 0.61]);
    plate(leaf, 0.0, 0, 0, pts, s > 0 ? '#ffe0ae' : '#b8add1', 'MATTE', 0.014, 0);
  }
  curve(
    leaf,
    [
      [0, 0, 0.035],
      [0, 0.59, 0.035],
      [0.028, 1.41, 0.035],
      [0.085, 2.07, 0.035],
    ],
    0.014,
    plaster,
  );
}
function cloth() {
  return canvas(2048, 1320, (p, w, h) => {
    const gradient = p.createLinearGradient(0, 0, w, h * 0.23);
    for (const [i, c] of [
      [0, '#182865'],
      [0.185, '#293f8e'],
      [0.34, '#435bac'],
      [0.65, '#253f92'],
      [0.89, '#142766'],
      [1, '#14234f'],
    ])
      gradient.addColorStop(i, c);
    p.fillStyle = gradient;
    p.fillRect(0, 0, w, h);
    function star(x, y, r, n) {
      p.beginPath();
      for (let j = 0; j < n * 2; j++) {
        const a = (j * tau) / (2 * n),
          rad = j % 2 ? 0.373 * r : r;
        p.lineTo(x + rad * Math.sin(a), y + rad * Math.cos(a));
      }
      p.closePath();
      p.fill();
    }
    for (let x = 0; x < w; x += 81)
      for (let y = 0; y < h; y += 84) {
        p.fillStyle = '#f4bc584f';
        star(x + (y % 168 ? 40.5 : 0), y, 7.31, 4);
      }
    p.strokeStyle = '#ffc47783';
    for (const i of [389, 397, 478, 493, 512, 543]) {
      p.lineWidth = i % 2 ? 2 : 4;
      p.beginPath();
      p.arc(w / 2, h * 0.42, i, 0, tau);
      p.stroke();
    }
    for (const s of [-1, 1]) {
      for (const n of [501, 510, 551, 558]) {
        p.fillStyle = '#f3be74ac';
        p.fillRect(w * 0.5 + s * n, 0, 2, h);
      }
      for (let y = 0; y < h; y += 48) star(w * 0.5 + 531 * s, y, 14, 8);
    }
    // Long, cool shafts of shade beyond the loggia.
    p.fillStyle = '#0c175a54';
    for (let x of [293, 1383, 1704]) {
      p.beginPath();
      p.moveTo(x, 0);
      p.lineTo(x + 138, 0);
      p.lineTo(x + 714, h);
      p.lineTo(x + 559, h);
      p.fill();
    }
  });
}

export function loggia(scene, art, renderer, foreground = scene) {
  const table = writingTable(foreground, true);
  const light = (land) => sunlight(land, { original: foreground !== scene });
  const animate = art.hermes ? paintedSky(scene, art) : bay(scene, renderer, { light });
  return (t, lift) => {
    animate(t);
    table(lift);
  };
}

// Shared still life. The library has its own wall and no outdoor view.
export function writingTable(scene, outside = false) {
  const room = anchor(scene);
  const blooms = anchor(scene),
    eastern = anchor(scene),
    western = anchor(scene);
  if (outside) frieze(room);
  box(room, 0, -0.258, 2.0, 25, 0.46, 12.79, '#95502c', 0.029, 'WOOD');
  const fabric = opaque(room, 0, -0.012, 2, 19.2, 12.375, cloth());
  fabric.userData.ground = 'LINEN';
  fabric.rotation.x = -Math.PI / 2;
  for (const d of [-1, 1]) {
    flowers(blooms, d * 6.295, -1.66, d);
    for (let j = 0; j < 10; j++) {
      let x = d * (3.6 + rand() * 1.9),
        z = 2.12 + rand() * 2.5;
      const coin = anchor(room, x, 0.017, z);
      const amount = j === 2 ? 5 : j === 7 ? 3 : 1;
      for (let k = 0; k < amount; k++) pin(coin, k * 0.009, k * 0.043, 0, 0.139, 0.045, gold, 'METAL', 14);
      ring(coin, 0, (amount - 1) * 0.043 + 0.029, 0, 0.104, 0.011, gilt, 'METAL', 14).rotation.x =
        Math.PI / 2;
      star(coin, 0, (amount - 1) * 0.043 + 0.03, 0, 0.069, gold, 6, 0.44).rotation.x = -Math.PI / 2;
      shade(coin, 0, 0, 0.618, 0.59, 0.009);
    }
  }
  scales(western, -5.68, 0.43);
  folio(eastern, 5.52, 2.497);
  quill(eastern, 4.825, 1.447);
  scroll(western, -4.429, 3.538, 0.222, -0.42, Math.PI / 2);
  scroll(western, -4.43, 4.05, 0.18, -0.21, Math.PI / 2);
  bake(room);
  for (const group of [eastern, western, blooms]) {
    bake(group);
    sunShadow(group);
  }
  return (lift) => {
    eastern.position.x = lift * 0.89;
    western.position.x = -lift * 0.51;
  };
}

// Bake a single soft, cool shadow per still life. The shadow travels with
// its props, without a shadow pass while the viewer looks around.
function sunShadow(group) {
  const v = new T.Vector3();
  const mask = canvas(1440, 810, (p, w, h) => {
    p.translate(w / 2, h / 2);
    p.scale(w / 16, h / 9);
    p.fillStyle = '#080d40';
    group.traverse((m) => {
      if (!m.isMesh || !m.material.isShaderMaterial) return;
      const { position } = m.geometry.attributes;
      const idx = m.geometry.index,
        n = idx?.count ?? position.count;
      for (let j = 0; j < n; j += 3) {
        p.beginPath();
        for (let k = j; k < j + 3; k++) {
          v.fromBufferAttribute(position, idx ? idx.getX(k) : k);
          p.lineTo(v.x + 0.755 * v.y, v.z - 0.29 * v.y);
        }
        p.closePath();
        p.fill();
      }
    });
  });
  const soft = canvas(1440, 810, (p) => {
    p.filter = 'blur(2.75px)';
    p.drawImage(mask.image, 0, 0);
  });
  const shade = picture(group, 0, 0.0, 0, 16, 9, soft, 0.57);
  shade.rotation.x = -Math.PI * 0.5;
  shade.renderOrder = -2;
}

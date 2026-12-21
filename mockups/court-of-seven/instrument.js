import {
  T,
  anchor,
  ball,
  bake,
  box,
  canvas,
  curve,
  gilt,
  glow,
  gold,
  ink,
  lathe,
  night,
  pearl,
  picture,
  pin,
  plate,
  ring,
  rod,
  shade,
  star,
  tau,
  wood,
} from './studio.js';
import { faces } from './lettering.js';
import { colors, count, players } from './table.js';

const row = (i) => 2.793 - i * 0.641;
const brass = '#d6913e';
function letter(g, x, y, z, w, h, txt, points, color = '#fae2b5', font = faces.name) {
  const q = picture(
    g,
    x,
    y,
    z,
    w,
    h,
    canvas(600, Math.ceil((600 * h) / w), (p, W, H) => {
      const weight = font === faces.display ? 400 : 600;
      p.font = weight + ' ' + (points * 600) / w + 'px ' + font;
      p.textAlign = 'center';
      p.textBaseline = 'middle';
      p.fillStyle = color;
      p.fillText(txt, W * 0.5, H * 0.53, W * 0.955);
    }),
  );
  return q;
}

function brooch(g, x, y, z, r, c) {
  const m = anchor(g, x, y, z);
  pin(m, 0, 0, 0, r, 0.07, brass, 'METAL', 12).rotation.x = Math.PI / 2;
  ring(m, 0, 0, 0.04, r * 0.83, r * 0.105, gilt, 'METAL', 24);
  ball(m, 0, 0, 0.056, r * 0.66, r * 0.66, r * 0.42, c);
}

function foot(g, x) {
  const f = anchor(g, x, 0, 0);
  box(f, 0, 0.087, 0, 0.831, 0.174, 1.13, wood, 0.05, 'WOOD');
  box(f, 0, 0.176, 0, 0.808, 0.063, 1.107, gold, 0.022, 'METAL');
  box(f, 0, 0.27, 0, 0.69, 0.195, 0.953, wood, 0.069, 'WOOD');
  lathe(
    f,
    0,
    0,
    0,
    [
      [0.369, 0.265],
      [0.341, 0.33],
      [0.305, 0.36],
      [0.274, 0.473],
      [0.321, 0.486],
      [0.33, 0.532],
      [0, 0.533],
    ],
    gold,
    'METAL',
    8,
  );
  star(f, 0, 0.091, 0.57, 0.072, gilt);
  shade(g, x, 0.04, 2.25, 2.5);
}

function beam(g, y, upper) {
  box(g, 0, y, 0, 8.644, 0.313, 0.496, wood, 0.044, 'WOOD');
  for (const s of [-1, 1]) {
    box(g, 0, y + s * 0.135, 0.018, 8.668, 0.036, 0.517, gold, 0.013, 'METAL');
    box(g, 0, y + s * 0.088, 0.254, 8.652, 0.018, 0.024, brass, 0.006, 'METAL');
    for (let k = 0; k < 3; k++) {
      const x = s * (3.83 + k * 0.179);
      box(g, x, y, 0, k === 1 ? 0.285 : 0.055, 0.358, 0.563, k === 1 ? brass : gilt, 0.017, 'METAL');
    }
    brooch(g, s * 4.006, y, 0.278, 0.127, '#6f1b23');
    for (let k = 0; k < 16; k++) {
      const x = s * (0.115 + k * 0.221);
      if (upper && k < 6) continue;
      star(g, x, y, 0.25, k % 4 ? 0.035 : 0.069, k % 4 ? gold : gilt, 4, k % 4 ? 0.63 : 0.28);
    }
  }
}
function pilaster(g, x) {
  box(g, x, 1.86, 0, 0.32, 2.96, 0.438, wood, 0.058, 'WOOD');
  for (let s of [-1, 1]) {
    box(g, x + s * 0.107, 1.848, 0.208, 0.032, 2.79, 0.043, gold, 0.012, 'METAL');
    const y = 1.828 + s * 1.233;
    box(g, x, y, 0, 0.372, 0.102, 0.487, brass, 0.027, 'METAL');
    box(g, x, y - s * 0.091, 0, 0.347, 0.026, 0.462, gilt, 0.008, 'METAL');
  }
  for (let j = 0; j < 4; j++) {
    const y = row(j);
    star(g, x, y, 0.238, 0.093, gilt, 4, 0.37);
    if (j !== 3) box(g, x, y - 0.32, 0.222, 0.011, 0.437, 0.018, brass);
  }
  lathe(
    g,
    x,
    3.449,
    0,
    [
      [0.23, 0],
      [0.202, 0.077],
      [0.13, 0.117],
      [0.079, 0.147],
      [0.082, 0.23],
      [0, 0.23],
    ],
    brass,
    'METAL',
    12,
  );
  ball(g, x, 3.738, 0, 0.138, 0.166, 0.138, '#683324', 'WOOD');
  ring(g, x, 3.73, 0, 0.135, 0.023, gold).rotation.x = Math.PI / 2;
  pin(g, x, 3.959, 0, 0.062, 0.198, gilt, 'METAL', 8, 0.003);
}

function crest(g) {
  const top = anchor(g, 0, 3.375, 0.297);
  const border = [
    [-1.75, 0],
    [-1.47, 0.073],
    [-1.295, 0.236],
    [-0.98, 0.238],
    [-0.59, 0.278],
    [0, 0.393],
    [0.59, 0.278],
    [0.98, 0.238],
    [1.295, 0.236],
    [1.47, 0.073],
    [1.75, 0],
    [1.5, -0.08],
    [1.34, -0.236],
    [0.43, -0.236],
    [0, -0.341],
    [-0.43, -0.236],
    [-1.34, -0.236],
    [-1.5, -0.08],
  ];
  plate(top, 0, 0, 0, border, gold, 'METAL', 0.052, 0.019);
  plate(
    top,
    0,
    0,
    0.062,
    border.map(([x, y]) => [x * 0.942, y * 0.86]),
    '#20152b',
    'MATTE',
    0.022,
  );
  for (const d of [-1, 1]) {
    star(top, 1.155 * d, 0, 0.103, 0.098, gilt);
    const e = anchor(top, d * 1.59, 0.042, -0.131);
    e.scale.x = d;
    curve(
      e,
      [
        [0, 0, 0.0],
        [0.52, 0.205, 0.014],
        [1.368, 0.148, 0.001],
        [1.992, 0.238, 0.029],
        [2.192, 0.436, 0.003],
      ],
      0.026,
      gold,
    );
    curve(
      e,
      [
        [0.556, 0.068, 0.0],
        [1.022, 0.277, 0.014],
        [1.39, 0.346, 0.001],
        [1.541, 0.284, 0.029],
        [1.49, 0.176, 0.003],
      ],
      0.022,
      gold,
    );
    for (let j = 0; j < 7; j++) {
      const b = anchor(e, 0.33 + j * 0.22, 0.169 + Math.cos(j * 0.865) * 0.058, 0.038);
      b.rotation.z = j % 2 ? -1.2 : -0.61;
      b.scale.y = j % 2 ? -1 : 1;
      patchLeaf(b, j % 2 ? brass : gilt);
    }
    star(e, 1.52, 0.41, 0, 0.094, gilt);
  }
  letter(top, 0, -0.015, 0.135, 2.12, 0.48, 'The Abacus', 0.357, '#fae2b5', faces.display);
  brooch(top, 0, 0.34, 0.021, 0.099, '#ef5326');
}

function patchLeaf(g, c) {
  plate(
    g,
    0,
    0,
    0,
    [
      [0, 0],
      [0.064, 0.194],
      [0.017, 0.298],
      [-0.051, 0.144],
    ],
    c,
    'METAL',
    0.012,
    0.003,
  );
  rod(g, [0, 0, 0.024], [0.019, 0.261, 0.024], 0.009, brass);
}

function backing(g) {
  box(g, 0, 1.828, -0.171, 8.05, 2.86, 0.137, night, 0.04);
  const silk = canvas(1920, 660, (p, w, h) => {
    p.fillStyle = '#180f21';
    p.fillRect(0, 0, w, h);
    for (let j = 0; j < 4; j++) {
      const y = 98.5 + j * 154;
      const grad = p.createLinearGradient(0, y - 77, 0, y + 77);
      grad.addColorStop(0, '#0c0b19');
      grad.addColorStop(0.65, '#29233b');
      grad.addColorStop(1, '#24152b');
      p.fillStyle = grad;
      p.fillRect(0, y - 77, w, 154);
      p.fillStyle = '#d3944a40';
      p.fillRect(0, y + 76, w, 1.7);
    }
    p.strokeStyle = '#b69e9912';
    p.lineWidth = 1.3;
    for (let i = 0; i < w + 780; i += 54) {
      p.beginPath();
      p.moveTo(i, 0);
      p.lineTo(i - 750, h);
      p.moveTo(i - 750, 0);
      p.lineTo(i, h);
      p.stroke();
    }
    for (let x = 0; x < w; x += 108)
      for (let j = 0; j < 8; j++) {
        p.fillStyle = '#ce984524';
        p.fillRect(x - 2, j * 95 - 2, 4, 4);
      }
  });
  const screen = picture(g, 0, 1.834, -0.092, 8, 2.75, silk);
  screen.userData.ground = 'SILK';
  screen.material.transparent = false;
  screen.material.depthWrite = true;
  for (const x of [-2.344, 3.021]) box(g, x, 1.82, -0.015, 0.047, 2.667, 0.082, gold, 0.012, 'METAL');
}

function bead(parent, x, y, col, earned = true) {
  const g = anchor(parent, x, y, 0.127);
  const geo = lathe(
    g,
    0,
    0,
    0,
    [
      [0.041, -0.177],
      [0.095, -0.169],
      [0.179, -0.126],
      [0.216, -0.077],
      [0.227, 0],
      [0.216, 0.077],
      [0.179, 0.126],
      [0.095, 0.169],
      [0.041, 0.177],
    ],
    col,
    'GEM',
    32,
  );
  geo.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) ring(g, s * 0.164, 0, 0, 0.111, 0.018, gold, 'METAL', 18).rotation.y = Math.PI / 2;
  if (!earned) g.scale.setScalar(0.77);
  bake(g);
  return { g, geo };
}
const scoredX = (j) => -1.948 + 0.386 * j;
const reserveX = (j) => 2.709 - (count - 1 - j) * 0.297;

export function instrument(root, alternateCase) {
  const frame = anchor(root),
    rows = [];
  const trim = anchor(root);
  backing(frame);
  for (const x of [-4.006, 4.006]) {
    foot(trim, x);
    pilaster(trim, x);
  }
  beam(trim, 3.273, true);
  beam(trim, 0.386, false);
  crest(trim);
  bake(trim);
  const other = anchor(root);
  if (alternateCase) {
    alternateCase(other);
    letter(other, 0, 3.34, 0.438, 2.12, 0.48, 'The Abacus', 0.357, '#fae2b5', faces.display);
    bake(other);
  }
  shade(frame, 0, 0.025, 13, 2.7, 0.019);
  shade(frame, 0, -0.109, 12, 1.247, 0.03);
  for (const [i, seat] of players.entries()) {
    const y = row(i);
    brooch(frame, -3.57, y, 0.033, 0.157, seat.color);
    letter(frame, -2.91, y, 0.076, 0.98, 0.372, seat.name, 0.232);
    rod(frame, [-2.272, y, 0.127], [2.96, y, 0.127], 0.043, gilt, 'METAL');
    for (const x of [-2.24, 2.932]) {
      ball(frame, x, y, 0.127, 0.059, 0.11, 0.11, gold, 'METAL');
      ball(frame, x, y, 0.221, 0.034, 0.034, 0.026, gilt, 'METAL');
    }
    for (const x of [-0.177, 0.337, 0.851]) star(frame, x, y + 0.161, -0.04, 0.039, gold, 4, 0.42);
    const scores = [];
    for (let n = 0; n < (i ? 1 : 4); n++) {
      const label = letter(
        root,
        3.429,
        y,
        0.073,
        0.682,
        0.459,
        seat.beads.length + n + ' / 7',
        0.252,
        '#ffdc94',
        faces.num,
      );
      label.visible = n === 0;
      scores.push(label);
    }
    const select = glow(root, -0.25, y, -0.04, 13, 1.11, '#f58a2b', 0.285);
    const beads = [];
    for (let j = 0; j < count; j++) {
      const has = j < seat.beads.length;
      const x = has ? scoredX(j) : reserveX(j);
      const color = colors[seat.beads[j] || 'unearned'];
      const { g } = bead(root, x, y, color, has);
      const original = g.children.slice();
      const stone = alternateCase ? ball(g, 0, 0, 0, 0.174, 0.194, 0.194, color, 'GEM', 24) : null;
      const shadow = glow(root, x + 0.045, y - 0.07, -0.066, 1.2, 1.12, '#0d0617', 0.99, false);
      const shine = glow(root, x, y, 0.206, 0.73, 0.73, colors[seat.beads[j] || 'violet'], 0);
      beads.push({ g, shadow, shine, stone, original });
    }
    rows.push({ select, scores, beads, y });
  }
  bake(frame);
  // A halo marks the pearls that could move. There are always seven physical
  // beads on a rod, whether the mark is prospective, claimed, or paid.
  const pending = Array.from({ length: 3 }, () => {
    const halo = anchor(root);
    glow(halo, 0, 0.149, 0.074, 0.481, 0.382, '#ffb83f', 0.84);
    star(halo, 0, 0.238, 0.033, 0.07, '#fff3c1', 4, 0.28, 'FLAT');
    halo.visible = false;
    return halo;
  });
  const setPigment = (g, tone) => {
    for (const mesh of g.children) {
      if (!mesh.material?.defines?.GEM) continue;
      const attr = mesh.geometry.attributes.color;
      const c = new T.Color(tone).convertLinearToSRGB();
      for (let k = 0; k < attr.count; k++) attr.setXYZ(k, c.r, c.g, c.b);
      attr.needsUpdate = true;
    }
  };
  const sparks = Array.from({ length: 15 }, (_, j) => {
    const m = star(root, 0, 0, 0.459, j % 2 ? 0.052 : 0.029, '#ffe899', 4, 0.31, 'FLAT');
    m.visible = false;
    return m;
  });
  let hue = colors.violet;
  function refresh(selected, reward, paid, ink) {
    hue = colors[ink];
    rows.forEach((r, i) => (r.select.visible = i === selected));
    pending.forEach((g, k) => {
      const seat = players[selected];
      g.visible = selected ? k <= seat.mark : k < reward && !paid;
      g.position.set(reserveX(seat.beads.length + k), row(selected), 0.139);
    });
    const mine = rows[0];
    for (let j = 0; j < 3; j++) {
      const { g, shine } = mine.beads[players[0].beads.length + j];
      setPigment(g, j < reward && paid ? hue : colors.unearned);
      shine.material.color.set(hue);
    }
  }
  function slide(t, paid, amount, reduce) {
    const mine = rows[0];
    let n = 0;
    for (let j = 0; j < 3; j++) {
      const index = players[0].beads.length + j;
      const { g, shadow, shine } = mine.beads[index];
      const m = paid && j < amount ? Math.min(1, Math.max(0, (t - 0.22 * j) / 0.52)) : 0;
      const k = m * m * (3 - 2 * m);
      g.position.x =
        shadow.position.x =
        shine.position.x =
          T.MathUtils.lerp(reserveX(index), scoredX(index), k);
      g.scale.setScalar(0.77 + 0.23 * k);
      shine.material.opacity = Math.sin(k * Math.PI) * 0.92;
      if (m > 0.86) n++;
      pending[j].scale.setScalar(reduce ? 1 : 1 + 0.036 * Math.sin(t * 3 - j));
    }
    // Small spray of gilding at the instant each bead strikes the stack.
    for (let i = 0; i < sparks.length; i++) {
      const j = i % 3;
      const k = (t - 0.22 * j - 0.458) / 0.44;
      const m = sparks[i];
      m.visible = !reduce && paid && k >= 0 && k <= 1 && j < amount;
      if (!m.visible) continue;
      const a = i * 2.931;
      const d = (0.12 + Math.sqrt(k) * 0.46) * (i % 2 ? 0.77 : 1);
      m.position.set(
        scoredX(players[0].beads.length + j) - 0.193 + Math.cos(a) * d,
        row(0) + d * Math.sin(a) - 0.13 * k * k,
        0.464,
      );
      m.rotation.z = k * 0.91;
      m.scale.setScalar(1 - k);
    }
    mine.scores.forEach((l, i) => (l.visible = i === n));
    return n;
  }
  function setCase(simple) {
    trim.visible = !simple;
    other.visible = simple;
    for (const row of rows)
      for (const bead of row.beads) {
        for (const m of bead.original) m.visible = !simple;
        if (bead.stone) bead.stone.visible = simple;
      }
  }
  setCase(false);
  return { rows, refresh, slide, setCase };
}

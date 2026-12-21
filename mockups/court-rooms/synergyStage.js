// Coordinates are percentages of the In Play table, measured from top left.
// The brass hardware, printed faces and thread endpoints use the same marks.
import { anchor, ball, box, ring, glow, star, bake, tau } from '../court-of-seven/studio';
import { interior } from './interior';
import { opaque } from '../hermes-table/paint';
import { base, texture, night, sun } from './archiveScenes';
import { pattern } from './desk';

const gold = '#ffd88d',
  brass = '#c88943',
  metal = 'METAL';
const orbit = [
  [16, 23],
  [50, 22],
  [84, 23],
  [25, 50],
  [75, 50],
  [16, 77],
  [50, 78],
  [84, 77],
];
export function positions(count) {
  const slots = [
    [],
    [0],
    [0, 2],
    [0, 2, 6],
    [0, 2, 5, 7],
    [0, 1, 2, 5, 7],
    [0, 1, 2, 5, 6, 7],
    [0, 1, 2, 3, 4, 5, 7],
    [0, 1, 2, 3, 4, 5, 6, 7],
  ];
  return slots[count].map((i) => orbit[i]);
}

function rosette(g, x, y, r) {
  const knob = anchor(g, x, y, 0.16);
  star(knob, 0, 0, 0, r, brass, 8, 0.73);
  ring(knob, 0, 0, 0.028, r * 0.58, r * 0.084, gold);
  ball(knob, 0, 0, 0.052, 0.4 * r, 0.4 * r, 0.25 * r, '#b64b31', 'GEM', 12);
}

function drawer(g, w, h, focus, hasGroups, companions) {
  base(
    g,
    w,
    h,
    texture('walnut', () => pattern(980, 340, ['#592731', '#8b4d33', '#502427', '#703522', '#41202a'], true)),
  );
  const cloth = texture('billiard', () =>
    pattern(1024, 712, ['#191639', '#312983', '#272455', '#302166', '#141832'], false),
  );
  const x0 = w * 0.038,
    low = h * 0.066,
    high = h * 0.871,
    cy = (low + high) / 2;
  opaque(g, w / 2, cy, -0.27, w - 2 * x0, high - low, cloth).userData.ground = 'LINEN';
  const figures = companions !== undefined;
  const centres = focus && !figures ? [hasGroups ? 0.202 : 0.5] : [];
  if (figures) {
    const x = w * (companions === '1' ? 0.35 : 0.5);
    const y = h * 0.573;
    const r = Math.min(w * 0.169, h * 0.255);
    glow(g, x, y, -0.22, r * 3.6, r * 3.6, '#cf8f49', 0.3);
    for (const k of [0.91, 1, 1.032]) ring(g, x, y, -0.158, r * k, 0.009, brass, metal, 112);
    for (let i = 0; i < 48; i++) {
      const a = (tau * i) / 48;
      const dx = Math.sin(a),
        dy = Math.cos(a);
      if (i % 6 === 0) star(g, x + r * dx, y + r * dy, -0.126, r * (i % 12 ? 0.062 : 0.098), gold, 4);
      else ball(g, x + r * dx, y + r * dy, -0.13, 0.018, 0.018, 0.018, brass, metal, 6);
    }
    for (let i = 0; i < 40; i++) {
      const a = (tau * i) / 40;
      const ray = anchor(g, x, y, -0.134);
      ray.rotation.z = a;
      box(ray, 0, 0.74 * r, 0, 0.009, (i % 2 ? 0.22 : 0.31) * r, 0.01, '#b17c44', 0, metal);
    }
  }
  for (const c of centres) {
    const r = Math.min(h * 0.357, w * 0.165);
    glow(g, w * c, cy, -0.23, r * 3, r * 3, '#56b294', 0.21);
    for (const k of [1, 1.038, 0.89]) ring(g, w * c, cy, -0.195, r * k, 0.008, '#a07942', metal, 112);
    for (let i = 0; i < 48; i++) {
      const a = (tau * i) / 48;
      const x = w * c + Math.cos(a) * r,
        y = cy + Math.sin(a) * r;
      if (i % 6 === 0) star(g, x, y, -0.16, 0.12, gold, 4);
      else ball(g, x, y, -0.16, 0.018, 0.018, 0.01, brass, metal, 6);
    }
  }
  for (const x of [x0, w - x0]) {
    box(g, x, cy, 0.018, 0.18, high - low + 0.28, 0.18, '#79392d', 0.032, 'WOOD');
    for (const s of [-1, 1]) box(g, x + s * 0.068, cy, 0.12, 0.016, high - low, 0.021, brass, 0, metal);
  }
  for (const y of [low, high]) {
    box(g, w / 2, y, 0, w - 2 * x0 + 0.125, 0.15, 0.216, '#9f5631', 0.025, 'WOOD');
    box(g, w / 2, y, 0.121, w - 2 * x0, 0.019, 0.019, gold, 0, metal);
    for (const x of [x0, w - x0]) rosette(g, x, y, 0.185);
  }
  // The pull, the two sockets and the long inset lip of the open drawer.
  for (const s of [-1, 1]) {
    const x = w * 0.5 + s * w * 0.122;
    ring(g, x, h * 0.035, 0.13, 0.128, 0.024, brass).scale.y = 0.72;
    ball(g, x, h * 0.035, 0.161, 0.093, 0.084, 0.082, gold, metal);
  }
  box(g, w * 0.5, h * 0.035, 0.254, w * 0.245, 0.077, 0.078, brass, 0.026, metal);
}

// Each drawer has a separate front and brass fittings. As the front drops
// forward it uncovers the felt and the cards that stand up behind the lip.
function cabinetry(g, w, h, groups) {
  const cedar = texture('cedar', () => pattern(640, 240, ['#3d2028', '#692f25', '#47212a', '#321824'], true));
  const x = w * 0.669,
    width = w * 0.56,
    row = h * 0.266;
  box(g, x, h * 0.47, -0.14, width + 0.13, row * 3, 0.17, '#47212c', 0.02, 'WOOD');
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const y = h * (0.734 - i * 0.266);
    const open = !!groups[i];
    const front = anchor(g, x, y, 0.14);
    const lid = anchor(front);
    const height = row * 0.96;
    const face = anchor(lid);
    box(face, 0, 0, 0, width, height, 0.13, '#904421', 0.03, 'WOOD');
    opaque(face, 0, 0, 0.071, width - 0.09, height - 0.067, cedar);
    for (const sign of [-1, 1]) {
      box(g, x + sign * width * 0.5, y, 0.022, 0.073, row, 0.22, '#a26037', 0.01, 'WOOD');
      box(face, 0, sign * height * 0.451, 0.09, width - 0.16, 0.022, 0.021, brass, 0, metal);
      box(face, sign * (width * 0.5 - 0.08), 0, 0.09, 0.018, height * 0.91, 0.021, brass, 0, metal);
    }
    if (open) {
      opaque(
        g,
        x,
        y,
        -0.024,
        width - 0.1,
        height - 0.04,
        texture('lining', () => pattern(660, 340, ['#180f22', '#382033', '#4e2130', '#281327', '#190f20'])),
      );
      glow(g, x, y, 0.012, width * 1.1, height * 1.4, '#ad5d3e', 0.21);
    }
    // Keep the brass plate and the ring pulls solid as the viewing angle changes.
    const plate = anchor(front, 0, 0, 0.13);
    if (!open) {
      star(plate, 0, 0, 0.089, 0.136, brass, 8);
      star(plate, 0, 0, 0.109, 0.082, gold, 4);
    }
    const pw = width * 0.378,
      ph = height * 0.196;
    box(plate, 0, 0, 0, pw, ph, 0.043, brass, 0.017, metal);
    box(plate, 0, 0, 0.035, pw - 0.064, ph - 0.052, 0.033, open ? '#f4c681' : '#c38b55', 0.007, 'MATTE');
    for (const sign of [-1, 1]) {
      ball(plate, sign * (pw * 0.5 - 0.073), 0, 0.072, 0.027, 0.027, 0.027, '#814329', metal);
      const pull = anchor(plate, sign * width * 0.371, 0, 0.04);
      const r = Math.min(0.138, ph * 0.245);
      ball(pull, 0, r * 0.35, 0, r * 0.79, r * 0.84, r * 0.31, '#743626', metal);
      ring(pull, 0, -r * 0.17, 0.053, r, 0.029, gold).scale.y = 0.74;
      ball(pull, 0, r * 0.59, 0.06, r * 0.48, r * 0.49, r * 0.5, brass, metal);
    }
    if (open) {
      // The lid tilts while the fixtures stay facing the player.
      bake(lid);
      bake(plate);
      front.traverse((m) => {
        if (m.isMesh) m.userData.mobile = true;
      });
      parts.push((t) => {
        const k = 1 - (1 - Math.min(1, Math.max(0, (t - i * 0.11) / 0.78))) ** 3;
        front.position.y = y - k * row * 0.338;
        front.position.z = 0.14 + k * 0.53;
        front.scale.x = 1 + 0.018 * k;
        lid.rotation.x = -k * 1.287;
        plate.position.z = 0.13 + k * height * 0.509;
      });
    }
  }
  return parts;
}

// Branch paths pass through small fixed stars before reaching each painting.
// Several stars share the same trunk, so the number of rays stays bounded.
const west = [
  [30, 36],
  [18, 21],
  [8.7, 39],
  [19.6, 53],
  [11.5, 71],
];
export function layoutLinks(atlas, groups) {
  const marks = [];
  groups.forEach((group, lane) => {
    const n = group.shown.length;
    const segment = [
      null,
      [[17, 48]],
      [
        [27, 35],
        [13, 54],
      ],
      [
        [30, 37],
        [13, 29],
        [15, 56],
      ],
      [
        [30, 36],
        [17, 21],
        [9, 43],
        [20, 62],
      ],
      west,
    ][n];
    // Split the eastern sky for two small families. The lower meridian
    // stays clear for the inscription, even as the hovered star changes.
    const split = groups.length === 3 && lane !== 0;
    const points = split
      ? n === 1
        ? [[82, lane === 1 ? 26 : 66]]
        : lane === 1
          ? [
              [72, 31],
              [89, 21],
            ]
          : [
              [73, 64],
              [89, 71],
            ]
      : segment.map(([x, y]) => [lane === 0 ? x : 100 - x, y]);
    for (let i = 0; i < n; i++) {
      const [x, y] = points[i];
      const parent = i - 1;
      const [px, py] = i === 0 ? [50, 44] : points[parent];
      const bend = (lane === 0 ? -1 : 1) * (i % 2 ? 1.8 : -1.6);
      marks.push({
        lane,
        i,
        pos: atlas ? [x, y] : [66.9 + (i - (n - 1) / 2) * Math.min(16, 52 / n), 23.1 + lane * 26.6],
        path: [
          [px, py],
          [(x + px) * 0.5 + bend, (y + py) * 0.5 + (i % 2 ? -2 : 2)],
          [x, y],
        ],
      });
    }
  });
  return marks;
}
const hues = ['#84e9ff', '#ffc47d', '#eba9ff'];
function constellation(g, w, h, marks) {
  base(g, w, h, texture('stars', night));
  const x = w * 0.5,
    y = h * 0.56,
    r = Math.min(0.181 * h, 0.121 * w);
  glow(g, x, y, -0.22, r * 4.1, r * 4.1, '#e49248', 0.49);
  for (const k of [1, 1.044, 1.17]) ring(g, x, y, 0, r * k, 0.011, brass, metal, 110);
  star(g, x, y, 0.03, r * 1.071, brass, 32, 0.62);
  star(g, x, y, 0.05, r * 0.97, gold, 32, 0.63).rotation.z = tau / 64;
  for (let j = 0; j < 32; j++) {
    const a = (tau * j) / 32;
    star(
      g,
      x + Math.sin(a) * r * 1.16,
      y + Math.cos(a) * r * 1.16,
      0.065,
      r * (j % 4 ? 0.033 : 0.1),
      gold,
      4,
    );
  }
  for (const {
    lane,
    pos: [px, py],
    path,
  } of marks) {
    const hue = hues[lane],
      mx = (w * px) / 100,
      my = h * (1 - py / 100),
      m = Math.min(h * 0.054, w * 0.036);
    const [ax, ay] = path[1];
    const sx = (w * ax) / 100,
      sy = h * (1 - ay / 100);
    glow(g, sx, sy, 0.02, 0.64, 0.64, hue, 0.7);
    star(g, sx, sy, 0.056, 0.087, hue, 4, 0.175, 'FLAT');
    ball(g, sx, sy, 0.071, 0.032, 0.032, 0.027, '#fffcd0', 'METAL', 8);
    glow(g, mx, my, -0.11, m * 5.3, m * 5.3, hue, 0.45);
    star(g, mx, my, 0.012, m * 1.55, hue, 8, 0.32, 'FLAT');
    star(g, mx, my, 0.025, m * 1.23, gold, 8, 0.5).rotation.z = tau / 16;
    ring(g, mx, my, 0.06, m, 0.022, gold);
    ring(g, mx, my, 0.061, m * 1.14, 0.009, hue);
  }
}
function chart(g, w, h, marks) {
  base(g, w, h, texture('stars', night));
  sun(g, w * 0.5, h * 0.47, Math.min(0.109 * h, 0.078 * w));
  for (const [px, py] of marks) {
    const r = Math.min(h * 0.077, w * 0.067),
      mx = (w * px) / 100,
      my = h * (1 - py / 100);
    glow(g, mx, my, -0.21, r * 4.2, r * 4.2, '#6970c4', 0.38);
    star(g, mx, my, -0.11, r * 1.23, brass, 16, 0.71);
    ring(g, mx, my, 0, r, 0.035, gold);
    ring(g, mx, my, 0.01, r * 1.112, 0.013, brass);
    for (const s of [-1, 1]) star(g, mx + s * r * 1.12, my, 0.02, 0.095, gold, 4);
  }
}

export function synergyStage(scene, draw) {
  const g = anchor(scene);
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let signature,
    started,
    steps = [];
  return (visible, atlas, focus, w, h, marks, groups, companions) => {
    g.visible = visible;
    if (!visible) {
      started = null;
      return;
    }
    const layout = atlas ? groups.map((group) => group.shown.length) : groups.length;
    const key = [atlas, focus, w, h, companions, focus ? layout : marks.length].join('/');
    if (key !== signature) {
      signature = key;
      g.traverse((m) => {
        if (m.isMesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
      g.clear();
      steps = [];
      if (atlas) (focus ? constellation : chart)(g, w, h, marks);
      else {
        drawer(g, w, h, focus, groups.length, companions);
        if (focus && groups.length) steps = cabinetry(g, w, h, groups);
      }
      bake(g);
      interior(g, [0.48, 1, 0.36, -w * 0.24 - h * 0.5], h * 0.61, 0.32);
      started = null;
    }
    started ??= performance.now();
    const t = reduced.matches ? 1 : Math.min(1, (performance.now() - started) / (focus ? 800 : 435));
    for (const step of steps) step(t);
    const k = focus ? 0 : (1 - t) ** 3;
    g.position.y = atlas ? 0 : -h * 0.14 * k;
    g.rotation.x = atlas ? 0 : -0.09 * k;
    if (!atlas && t < 1) draw();
  };
}

import {
  T,
  anchor,
  bake,
  ball,
  box,
  canvas,
  gilt,
  gold,
  glow,
  lathe,
  picture,
  pin,
  plate,
  ring,
  rod,
  star,
  vec,
  wood,
} from '../court-of-seven/studio.js';
import { colors, fmt, offers, players } from '../court-of-seven/table.js';
import { faces } from '../court-of-seven/lettering.js';
import { trackFrame, coralPawn } from './casework.js';
import { opaque } from './paint.js';

// The same sample and visible floors as the Age III preview in wagerPanel.
// One axis per offer. Pegs, fills and milestone buttons always share this axis.
const starts = [30, 2000, 900];
const left = -2.035,
  right = 5.206,
  trackY = -0.159,
  rowY = (i) => 1.719 * (1 - i);
const xOnTrack = (i, value) => {
  const floor = starts[i],
    ceiling = offers[i].marks[2] * 1.1;
  return left + (right - left) * T.MathUtils.clamp((value - floor) / (ceiling - floor), 0, 1);
};
const night = '#172044',
  vellum = '#ffe7b5',
  walnut = '#713829';

// These captions are printed into the 3D table, so sample the same fonts as the HUD.
const { ui: uiFont, num: figureFont } = faces;
function lettering(p, words, x, y, font, ink, max, align = 'center') {
  p.fillStyle = ink;
  p.font = font;
  p.textAlign = align;
  p.textBaseline = 'middle';
  p.fillText(words, x, y, max);
}
function label(g, x, y, z, w, h, words, size, col = vellum, font = faces.name) {
  const map = canvas(Math.round(w * 266), Math.round(h * 266), (p, W, H) => {
    if (font === faces.display) {
      // Centre the actual ink, including the descender in “Wager”. Font
      // ascenders and the middle baseline vary between Newsreader and Georgia.
      p.font = '400 ' + 266 * size + 'px ' + font;
      const { actualBoundingBoxAscent, actualBoundingBoxDescent } = p.measureText(words);
      p.textAlign = 'center';
      p.fillStyle = col;
      p.fillText(words, W / 2, (H + actualBoundingBoxAscent - actualBoundingBoxDescent) / 2, W * 0.94);
    } else {
      lettering(p, words, W / 2, H * 0.525, '500 ' + 266 * size + 'px ' + font, col, W);
    }
  });
  return picture(g, x, y, z, w, h, map);
}
function miniature(g, art) {
  const vignette = canvas(230, 282, (p, w, h) => {
    p.beginPath();
    p.moveTo(4, h - 5);
    p.lineTo(4, 117);
    p.arc(115, 117, 111, Math.PI, 2 * Math.PI);
    p.lineTo(w - 4, h - 5);
    p.closePath();
    p.save();
    p.clip();
    p.drawImage(art, -14, 5, h, h);
    p.restore();
    p.strokeStyle = '#dea95d';
    p.lineWidth = 7;
    p.stroke();
  });
  picture(g, -4.805, 0, 0.081, 0.919, 1.128, vignette);
}

function parchment(g, i, offer, img) {
  const art = canvas(525, 307, () => {});
  let shown;
  const p = art.image.getContext('2d');
  function change(value) {
    if (value === shown) return;
    shown = value;
    const w = 525,
      h = 307;
    p.clearRect(0, 0, w, h);
    const x = 28;
    lettering(p, offer.name, x, 59, '500 60px ' + faces.name, vellum, w - 45, 'left');
    lettering(p, fmt(value), x, 156, '600 80px ' + figureFont, '#ffce7f', w - 45, 'left');
    lettering(p, offer.unit, x, 240, '42px ' + uiFont, '#d8d7e7', w - 42, 'left');
    art.needsUpdate = true;
  }
  change(offer.now);
  miniature(g, img);
  picture(g, -3.237, 0, 0.075, 2.107, 1.276, art);
  {
    const x = -2.154;
    box(g, x, 0.009, 0.054, 0.012, 1.232, 0.014, gold, 0, 'METAL');
    for (const s of [-1, 1]) star(g, x, s * 0.603, 0.061, 0.049, gold);
  }
  label(g, left + 0.342, 0.332, 0.061, 0.755, 0.256, 'from ' + fmt(starts[i]), 0.157, '#e1e1ec', uiFont);
  return change;
}

// Inlaid lane with a repeating pattern of triangular points like a tables board.
function lane(g) {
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
function fillShape() {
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
function ivoryMan(parent) {
  const pawn = anchor(parent, 0, trackY - 0.168, 0.152);
  const base = anchor(pawn);
  base.rotation.x = 1.254;
  base.scale.set(1.062, 0.795, 1.062);
  const ivory = '#ffedc2',
    red = '#d02c16';
  lathe(
    base,
    0,
    0,
    0,
    [
      [0, 0],
      [0.179, 0],
      [0.199, 0.044],
      [0.196, 0.078],
      [0.17, 0.108],
      [0, 0.108],
    ],
    gold,
    'METAL',
    20,
  );
  pin(base, 0, 0.109, 0, 0.173, 0.059, red, 'MATTE');
  lathe(
    base,
    0,
    0,
    0,
    [
      [0.16, 0.135],
      [0.171, 0.165],
      [0.135, 0.18],
      [0.08, 0.312],
      [0.078, 0.372],
      [0.114, 0.41],
      [0.111, 0.451],
      [0, 0.45],
    ],
    ivory,
    'MATTE',
    16,
  );
  lathe(
    base,
    0,
    0,
    0,
    [
      [0.139, 0.187],
      [0.108, 0.266],
      [0.092, 0.358],
      [0.103, 0.379],
    ],
    red,
    'MATTE',
    16,
  );
  pin(base, 0, 0.384, 0, 0.116, 0.034, gold);
  ball(base, 0, 0.481, 0, 0.141, 0.139, 0.141, ivory, 'MATTE', 20);
  pin(base, 0, 0.564, 0, 0.129, 0.044, gold, 'METAL', 12);
  for (let j = 0; j < 6; j++) {
    const a = (j * Math.PI) / 3;
    pin(base, Math.cos(a) * 0.092, 0.622, Math.sin(a) * 0.092, 0.045, 0.104, gilt, 'METAL', 6, 0.01);
  }
  ball(base, 0, 0.636, 0, 0.047, 0.058, 0.047, red, 'GEM', 14);
  bake(base);
  glow(pawn, 0.03, 0.015, -0.009, 0.78, 0.528, '#1c0929', 0.92, false);
  glow(pawn, 0.157, 0.088, -0.01, 0.992, 0.41, '#1c0929', 0.5, false);
  return { pawn, original: base };
}

function claimant(g, i) {
  const rival = players.find((p) => p.offer === i);
  const x = xOnTrack(i, rival.now),
    y = -0.627;
  const marker = anchor(g, x, y, 0.074);
  pin(marker, 0, 0, 0, 0.126, 0.066, gold, 'METAL', 16).rotation.x = Math.PI / 2;
  ring(marker, 0, 0, 0.055, 0.103, 0.016, gilt, 'METAL', 20);
  ball(marker, 0, 0, 0.065, 0.089, 0.089, 0.048, rival.color);
  star(marker, 0, 0, 0.111, 0.046, '#fff0b1', 4, 0.31, 'FLAT');
  box(g, x, trackY - 0.326, 0.087, 0.017, 0.179, 0.025, gold, 0, 'METAL');
  const goal = offers[i].marks[rival.mark];
  const words = rival.name + '  ' + fmt(rival.now) + '  →  ' + fmt(goal);
  const w = 2.25;
  label(g, x + 0.169 + w * 0.5, y, 0.076, w, 0.318, words, 0.189, '#efdebe');
}

// Three states, printed once and shared by the nine keys. The inset beads
// and brass pointers still belong to the table.
function buttonMaps() {
  return ['#233052', '#304974', '#f7f2e1'].map((tone, i) =>
    canvas(472, 145, (p, w, h) => {
      p.beginPath();
      p.roundRect(2, 2, w - 4, h - 4, 10);
      p.fillStyle = tone;
      p.fill();
      p.lineWidth = 4;
      p.strokeStyle = i === 2 ? '#1d1a20' : i === 1 ? '#f7f2e1' : '#8c92a4';
      p.stroke();
    }),
  );
}
function milestone(g, i, j, maps) {
  const offer = offers[i],
    value = offer.marks[j],
    x = xOnTrack(i, value);
  const ui = anchor(g, x, 0.444, 0.11);
  const w = 1.675,
    h = 0.53;
  box(ui, 0, 0, 0, w - 0.043, h - 0.044, 0.107, '#130f1b', 0.028, 'FLAT');
  const face = picture(ui, 0, 0, 0.064, w, h, maps[0]);
  const n = j + 1;
  // Centre the figure in the room left by this key's one, two or three beads.
  const firstBead = 0.6 - j * 0.189;
  const start = -w / 2 + 0.11,
    end = firstBead - 0.16;
  const number = label(
    ui,
    (start + end) / 2,
    0,
    0.076,
    end - start,
    0.37,
    fmt(value),
    0.243,
    '#f7f2e1',
    figureFont,
  );
  for (let k = 0; k < n; k++) {
    const dx = firstBead + k * 0.189;
    ring(ui, dx, 0, 0.081, 0.083, 0.011, gold, 'METAL', 16);
    ball(ui, dx, 0, 0.081, 0.081, 0.081, 0.078, colors[offer.ink], 'GEM', 16);
  }
  // The transverse notch stays anchored at the actual value, independent of button height.
  box(g, x, trackY, 0.13, 0.039, 0.475, 0.018, '#a77138', 0.004, 'METAL');
  box(g, x - 0.012, trackY, 0.145, 0.012, 0.474, 0.009, gilt, 0, 'FLAT');
  const point = anchor(g, x, 0.129, 0.14);
  plate(
    point,
    0,
    0,
    0,
    [
      [-0.077, 0.053],
      [0.077, 0.053],
      [0, -0.078],
    ],
    gold,
  );
  let current;
  function update(mode) {
    if (current === mode) return;
    current = mode;
    face.material.map = maps[mode];
    number.material.color.set(mode === 2 ? '#201b24' : '#ffffff');
    point.scale.setScalar(mode === 2 ? 1.43 : 1);
    ui.position.z = mode === 2 ? 0.156 : mode === 1 ? 0.137 : 0.11;
  }
  update(0);
  return { ui, update, w, h };
}
function timber(fixed, frame) {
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
  for (let s of [-1, 1]) {
    const y = 2.745 * s;
    box(frame, 0, y, 0, w, 0.298, 0.28, wood, 0.033, 'WOOD');
    box(frame, s * 5.567, 0, 0, 0.309, 5.623, 0.28, wood, 0.038, 'WOOD');
    for (let k of [-1, 1]) {
      box(frame, 0, y + 0.108 * k, 0.142, w, 0.022, 0.029, gold, 0.006, 'METAL');
      box(frame, s * 5.567 + 0.114 * k, 0, 0.142, 0.02, 5.566, 0.031, gold, 0.006, 'METAL');
      const shoe = anchor(frame, 5.537 * s, 2.712 * k, 0.02);
      box(shoe, 0, 0, 0, 0.466, 0.414, 0.343, gold, 0.031, 'METAL');
      ring(shoe, 0, 0, 0.182, 0.136, 0.025, gilt);
      ball(shoe, 0, 0, 0.184, 0.109, 0.109, 0.077, '#9f2b1f', 'GEM');
    }
    for (let j = 0; j < 19; j++) {
      const x = 0.35 + j * 0.276;
      if (s < 0 || x > 1.45) star(frame, x, y, 0.146, 0.048, gilt);
      if (s < 0 || x > 1.45) star(frame, -x, y, 0.146, 0.048, gilt);
    }
    box(frame, 0, 0.857 * s, 0.041, 10.76, 0.012, 0.013, '#b68349', 0, 'METAL');
    for (let i = 0; i < 3; i++) star(frame, 5.565 * s, rowY(i), 0.137, 0.113, gold, 8, 0.4);
  }
  const silhouette = [
    [-1.563, 0],
    [-1.321, 0.083],
    [-1.143, 0.268],
    [-0.53, 0.282],
    [0, 0.359],
    [0.53, 0.282],
    [1.143, 0.268],
    [1.321, 0.083],
    [1.563, 0],
    [1.23, -0.246],
    [-1.23, -0.246],
  ];
  plate(frame, 0, 2.754, 0.16, silhouette, gold, 'METAL', 0.04, 0.017);
  plate(
    frame,
    0,
    2.754,
    0.208,
    silhouette.map(([x, y]) => [x * 0.926, y * 0.87]),
    night,
    'MATTE',
    0.018,
  );
  label(frame, 0, 2.757, 0.24, 1.89, 0.439, 'The Wager', 0.358, vellum, faces.display);
  for (let s of [-1, 1]) star(frame, s * 1.062, 2.763, 0.25, 0.082, gilt);
}
export function board(root, art) {
  const fixed = anchor(root);
  const trim = anchor(root),
    plain = anchor(root);
  timber(fixed, trim);
  bake(trim);
  const titleY = trackFrame(plain);
  label(plain, 0, titleY, 0.25, 2.04, 0.54, 'The Wager', 0.345, vellum, faces.display);
  bake(plain);
  const maps = buttonMaps();
  const lanes = offers.map((o, i) => {
    const g = anchor(fixed, 0, rowY(i), 0);
    const setNumber = parchment(g, i, o, [art.town, art.learning, art.score][i]);
    lane(g);
    claimant(g, i);
    const dynamic = anchor(root, 0, rowY(i), 0);
    const progressMap = fillShape();
    const fill = opaque(dynamic, left - 0.081, trackY, 0.123, 1, 0.417, progressMap);
    fill.userData.ground = 'INLAY';
    fill.geometry.translate(0.5, 0, 0);
    const { pawn: man, original } = ivoryMan(dynamic);
    const coral = anchor(man);
    coral.rotation.copy(original.rotation);
    coral.scale.copy(original.scale);
    coralPawn(coral);
    bake(coral);
    const marks = o.marks.map((_, j) => milestone(dynamic, i, j, maps));
    const light = glow(dynamic, -4.158, 0, 0.041, 5.52, 2.38, '#be5a18', 0.35);
    return { marks, man, fill, progressMap, light, setNumber, original, coral };
  });
  bake(fixed);

  function draw(state, hover, progress, travel) {
    lanes.forEach(({ man, marks, fill, progressMap, light, setNumber }, i) => {
      const o = offers[i];
      const now =
        travel !== undefined && state.offer === i
          ? Math.round(T.MathUtils.lerp(o.now, Math.max(o.now, o.marks[state.rank]), travel))
          : o.now;
      setNumber(now);
      const x = T.MathUtils.lerp(left, xOnTrack(i, now), progress);
      man.position.x = x;
      if (travel !== undefined && state.offer === i) {
        man.position.x = T.MathUtils.lerp(
          xOnTrack(i, o.now),
          xOnTrack(i, Math.max(o.marks[state.rank], o.now)),
          travel,
        );
      }
      const length = Math.max(0.0001, man.position.x - left + 0.081);
      fill.scale.x = length;
      progressMap.repeat.x = length / (right - left + 0.162);
      light.visible = state.offer === i;
      marks.forEach((b, j) =>
        b.update(state.offer === i && state.rank === j ? 2 : hover === i * 3 + j ? 1 : 0),
      );
    });
  }
  const button = (i, j) => lanes[i].marks[j];
  function bounds(lens, i, j) {
    const { ui, w, h } = button(i, j);
    const a = ui.localToWorld(vec(-w / 2, h / 2, 0.084)).project(lens);
    const b = ui.localToWorld(vec(w / 2, -h / 2, 0.084)).project(lens);
    return [
      ((1 + a.x) * innerWidth) / 2,
      ((1 - a.y) * innerHeight) / 2,
      ((b.x - a.x) * innerWidth) / 2,
      ((a.y - b.y) * innerHeight) / 2,
    ];
  }
  function setCase(simple) {
    trim.visible = !simple;
    plain.visible = simple;
    for (const lane of lanes) {
      lane.original.visible = !simple;
      lane.coral.visible = simple;
    }
  }
  setCase(false);
  return { draw, bounds, setCase };
}

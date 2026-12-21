import { T, anchor, box, canvas, glow, gold, picture, rand, shape, star } from './studio.js';
import { offers, colors, fmt, players } from './table.js';

const W = 360,
  H = 568,
  first = 300,
  spacing = 66;
const cream = '#ffe8b7',
  deep = '#21152a';
const bezels = ['#8b2826', '#353370', '#0b5054'];
function diamond(p, x, y, r, c, s = 1) {
  p.fillStyle = c;
  p.beginPath();
  p.moveTo(x, y - r);
  p.lineTo(x + s * r * 0.55, y);
  p.lineTo(x, y + r);
  p.lineTo(x - s * r * 0.55, y);
  p.fill();
}
function gem(p, x, y, r, color) {
  const g = p.createRadialGradient(x - r * 0.27, y - r * 0.36, 0, x, y, r);
  g.addColorStop(0, '#fff4d1');
  g.addColorStop(0.22, color);
  g.addColorStop(0.7, color);
  g.addColorStop(1, '#251136');
  p.fillStyle = g;
  p.beginPath();
  p.arc(x, y, r, 0, Math.PI * 2);
  p.fill();
  p.strokeStyle = '#8d5523';
  p.lineWidth = 1;
  p.stroke();
}
function text(p, copy, size, x, y, c, max = 310, family = 'Georgia', align = 'center') {
  p.font = size + 'px ' + family;
  p.textAlign = align;
  p.textBaseline = 'middle';
  p.fillStyle = c;
  p.fillText(copy, x, y, max);
}
function foil(p, x, y, w, h, b, r = 2, fill = null, c = '#edae59') {
  p.strokeStyle = c;
  p.lineWidth = b;
  p.beginPath();
  p.roundRect(x, y, w, h, r);
  if (fill) {
    p.fillStyle = fill;
    p.fill();
  }
  p.stroke();
}
function panel(p, x, y, w, h, c, border, width = 1) {
  p.beginPath();
  const m = 9;
  for (const [dx, dy] of [
    [0, m],
    [m, 0],
    [w - m, 0],
    [w, m],
    [w, h - m],
    [w - m, h],
    [m, h],
    [0, h - m],
  ])
    p.lineTo(x + dx, y + dy);
  p.closePath();
  p.fillStyle = c;
  p.fill();
  p.strokeStyle = border;
  p.lineWidth = width;
  p.stroke();
}
function artBase(p, img, i, grain) {
  const w = offers[i];
  const tint = bezels[i];
  const gold = p.createLinearGradient(0, 15, W, H);
  for (const [n, c] of [
    [0, '#b6712c'],
    [0.16, '#ffe2a1'],
    [0.33, '#c7813d'],
    [0.55, '#fff3b8'],
    [0.78, '#d08843'],
    [1, '#f3c17f'],
  ])
    gold.addColorStop(n, c);
  const paper = p.createRadialGradient(180, 355, 1, 180, 355, 275);
  paper.addColorStop(0, '#fff2cd');
  paper.addColorStop(0.66, '#ebcc98');
  paper.addColorStop(1, '#c18a5d');
  p.fillStyle = deep;
  p.fillRect(0, 0, W, H);
  foil(p, 3, 3, W - 6, H - 6, 3, 10, null, gold);
  foil(p, 8, 8, W - 16, H - 16, 1, 7, null, gold);
  panel(p, 13, 13, W - 26, H - 26, tint, gold, 1);
  panel(p, 19, 19, W - 38, H - 38, paper, gold, 2);
  p.save();
  p.beginPath();
  p.moveTo(23, 237);
  p.lineTo(23, 74);
  p.quadraticCurveTo(78, 72, 93, 31);
  p.lineTo(267, 31);
  p.quadraticCurveTo(282, 72, 337, 74);
  p.lineTo(337, 237);
  p.closePath();
  p.clip();
  p.drawImage(img, 23, 18, 314, 314);
  p.lineWidth = 6;
  p.strokeStyle = gold;
  p.stroke();
  p.restore();
  for (let s of [-1, 1]) {
    const x = 180 + 147 * s;
    for (let j = 0; j < 4; j++) diamond(p, x - s * (6 + j * 11), 38 - j * 2.15, 10 - j * 1.7, tint);
    for (let j = 0; j < 8; j++) diamond(p, 180 + s * 166, 100 + j * 57, 4.8, gold, 1.1);
  }
  p.save();
  p.translate(180, 29);
  for (let j = 0; j < 16; j++) {
    p.rotate(Math.PI / 8);
    diamond(p, 0, 23, 7, gold);
  }
  p.beginPath();
  p.arc(0, 0, 20, 0, Math.PI * 2);
  p.fillStyle = deep;
  p.fill();
  p.lineWidth = 1.6;
  p.strokeStyle = gold;
  p.stroke();
  text(p, ['I', 'II', 'III'][i], 17, 0, 2, cream);
  p.restore();
  panel(p, 13, 210, 334, 51, tint, gold, 2);
  for (let s of [-1, 1]) diamond(p, 180 + s * 147, 235, 9, gold);
  text(p, w.name, 28, 180, 237, '#fff5cd', 267);
  text(p, fmt(w.now) + ' ' + w.unit, 17, 180, 281, '#492331', 294, 'Arial');
  const rival = players.find((seat) => seat.offer === i);
  text(p, rival.name + ' chose ' + fmt(w.marks[rival.mark]), 16, 180, 520, '#52262a');
  diamond(p, 58, 519, 6, tint);
  diamond(p, 302, 519, 6, tint);
  p.globalAlpha = 0.095;
  p.drawImage(grain, 0, 0, W, H);
  p.globalAlpha = 1;
}
function illuminate(i, img, noise) {
  const base = canvas(W * 2, H * 2, (p) => {
    p.scale(2, 2);
    artBase(p, img, i, noise);
  }).image;
  const texture = canvas(W * 2, H * 2, () => {});
  const p = texture.image.getContext('2d');
  let key;
  const w = offers[i];
  function redraw(rank, hover) {
    const k = (rank + 1) * 10 + hover + 1;
    if (k === key) return;
    key = k;
    p.save();
    p.scale(2, 2);
    p.drawImage(base, 0, 0, W, H);
    w.marks.forEach((m, j) => {
      const y = first + j * spacing,
        on = rank === j,
        lit = hover === j;
      const tint = on ? bezels[i] : lit ? '#fff3cf' : '#f2d8a8';
      const color = on ? '#fff0cc' : '#301533';
      panel(p, 29, y, 302, 59, tint, on ? '#8b5229' : '#a37144', 1.25);
      if (on || lit) panel(p, 32, y + 3, 296, 53, tint, on ? '#ecbe6c' : '#ba7d36', 1);
      for (let n = 0; n <= j; n++) gem(p, 77 + (n - j * 0.5) * 21, y + 30, 9.2, colors[w.ink]);
      text(p, fmt(m), 26, 166, y + 31, color, 84);
      text(
        p,
        m <= w.now ? 'Reached' : fmt(m - w.now) + ' more',
        16,
        311,
        y + 31,
        on ? cream : '#543231',
        97,
        'Arial',
        'right',
      );
      if (on) {
        diamond(p, 29, y + 29, 9, cream);
        diamond(p, 331, y + 29, 9, cream);
      }
    });
    if (rank >= 0) foil(p, 2, 2, W - 4, H - 4, 3.5, 11, null, '#fff1ac');
    p.restore();
    texture.needsUpdate = true;
  }
  return { texture, redraw };
}

export const loadArt = () =>
  Promise.all(
    offers.map(
      ({ art }) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = '/art/splash/beliefs/' + art + '.jpg';
        }),
    ),
  );

// Deal in a camera-local space. The lacquered edges, faces and depth remain
// attached to the cards through the entire arc, including the return flight.
export function tarot(lens, images) {
  const layer = anchor(lens, 0, 0, -8);
  const dim = shape(
    lens,
    new T.PlaneGeometry(70, 50),
    new T.MeshBasicMaterial({
      color: '#0d051b',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
    0,
    0,
    -9.6,
  );
  dim.renderOrder = 4;
  const noise = canvas(576, 1080, (p, w, h) => {
    const bits = p.createImageData(w, h);
    for (let i = 0; i < bits.data.length; i += 4) {
      bits.data[i] = bits.data[i + 1] = bits.data[i + 2] = rand() * 255;
      bits.data[i + 3] = 255;
    }
    p.putImageData(bits, 0, 0);
  }).image;
  const cards = images.map((img, i) => {
    const g = anchor(layer);
    const { texture, redraw } = illuminate(i, img, noise);
    box(g, 0, 0, -5, W + 5, H + 5, 10, gold, 4, 'METAL');
    const face = picture(g, 0, 0, 1, W, H, texture);
    face.material.transparent = false;
    face.material.depthWrite = true;
    const shine = glow(g, 0, 0, -16, W * 2.3, H * 1.85, '#ffbd42', 0.71);
    shine.renderOrder = 5;
    const gem = star(g, 0, H * 0.5 + 2, 0, 26, '#fff0ad', 4, 0.29, 'FLAT');
    const gleam = glow(g, 0, H * 0.5 + 2, 8, 251, 187, '#ffbe43', 1);
    gleam.renderOrder = 6;
    return { g, face, redraw, shine, gem, gleam, lift: 0 };
  });
  const ray = new T.Raycaster();
  function pick(mouse, drag = false) {
    ray.setFromCamera(mouse, lens);
    for (const [i, card] of cards.entries()) {
      if (!card.g.visible) continue;
      const hit = ray.intersectObject(card.face)[0];
      if (!hit) continue;
      const y = (1 - hit.uv.y) * H;
      const j = Math.floor((y - first + 2) / spacing);
      if (j === 0 || j === 1 || j === 2) return [i, j];
      return [i, drag ? -1 : 1];
    }
    return [-1, -1];
  }
  function draw(progress, ratio, state, hover, dt, time, reduce) {
    const mobile = ratio < 1.08;
    dim.visible = layer.visible = progress > 0;
    if (!layer.visible) return;
    dim.material.opacity = progress * 0.69;
    const scale = (16 * Math.tan((lens.fov * Math.PI) / 360)) / 1000;
    layer.scale.setScalar(scale);
    for (const [i, card] of cards.entries()) {
      const { g, gem, gleam, shine } = card,
        d = i - 1;
      g.visible = !mobile || state.offer === i;
      if (!g.visible) continue;
      const selected = state.offer === i;
      const active = hover[0] === i;
      const s = mobile ? Math.min(0.884, ratio / 0.45) : Math.min(1, ratio / 1.31);
      card.lift += ((active ? 1 : 0) - card.lift) * (reduce ? 1 : Math.min(1, dt * 11));
      const k = T.MathUtils.smootherstep(progress, 0.054 * Math.abs(d), 1);
      const lift = (card.lift * 11 + (selected ? 18 : 0)) * k;
      const arc = mobile ? 0 : d;
      g.scale.setScalar(s * (0.61 + 0.386 * k));
      g.position.set(
        arc * (66 + k * 333) * s,
        -584 + ((mobile ? 613 : 560) + lift - 13 * Math.abs(arc)) * k,
        (k - 1) * 232 + (selected ? 34 : 0),
      );
      g.rotation.order = 'ZXY';
      g.rotation.z = -arc * (0.079 + (1 - k) * 0.211);
      g.rotation.y = -arc * 0.119;
      g.rotation.x = -(1 - k) * 1.24 + 0.044;
      gem.visible = gleam.visible = shine.visible = selected;
      if (selected) {
        gleam.material.opacity = reduce ? 0.94 : 0.99 + 0.17 * Math.cos(2.61 * time);
        shine.material.opacity = 0.76;
      }
      card.redraw(selected ? state.rank : -1, active ? hover[1] : -1);
    }
  }
  function bounds(lens, i, j) {
    const face = cards[i].face;
    const center = H * 0.5 - first - j * spacing - 30;
    const corners = [];
    for (const x of [-152, 152])
      for (const y of [-30, 30]) {
        const corner = face.localToWorld(new T.Vector3(x, center + y, 0)).project(lens);
        corners.push([(1 + corner.x) * innerWidth * 0.5, (1 - corner.y) * innerHeight * 0.5]);
      }
    const xs = corners.map((p) => p[0]),
      ys = corners.map((p) => p[1]);
    return [
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    ];
  }
  return { draw, pick, bounds };
}

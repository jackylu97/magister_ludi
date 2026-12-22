// Light, geometry and gouache from the same studio as the other court rooms.
// The hit rectangles and the object placements share the same stage coordinates.
import { backShadow, cast } from './interior';
import { compartments } from './cabinetLayout';
import {
  T,
  anchor,
  ball,
  box,
  pin,
  rod,
  ring,
  glow,
  star,
  lathe,
  canvas,
  tau,
} from '../court-of-seven/studio';
import { opaque } from '../hermes-table/paint';
import { pattern } from './desk';
import { miniatures } from './folio';
import { plateFor } from './orderPrints';

const brass = '#c08842',
  gold = '#ffce78',
  red = '#983731',
  bone = '#ffddad',
  metal = 'METAL';
const maps = new Map();
export function texture(id, make) {
  if (!maps.has(id)) maps.set(id, make());
  return maps.get(id);
}
export function base(g, w, h, map) {
  opaque(g, w / 2, h / 2, -0.37, w - 0.19, h - 0.05, map).userData.ground = map.userData.night
    ? 'SKYPRINT'
    : 'PANEL';
  for (const s of [-1, 1]) {
    box(g, w / 2 + s * (w / 2 - 0.13), h / 2, -0.08, 0.035, h - 0.12, 0.05, brass, 0.01, metal);
    box(g, w / 2, h / 2 + s * (h / 2 - 0.095), -0.08, w - 0.24, 0.026, 0.05, brass, 0.01, metal);
  }
}
export function seal(g) {
  const a = anchor(g);
  a.rotation.z = 0.16;
  for (let i = 0; i < 2; i++) {
    box(a, 0, -0.032, i * 0.07, 0.64, 0.66, 0.04, i ? '#f7c987' : '#bf7635');
    for (const y of [0.12, 0.17, 0.22]) box(a, 0, y, 0.104, 0.37, 0.012, 0.007, '#8c4331');
    for (const s of [-1, 1]) rod(a, [-0.41, s * 0.313, i * 0.07], [0.41, s * 0.313, i * 0.07], 0.073, bone);
  }
  for (const s of [-1, 1]) box(a, s * 0.057, -0.24, 0.131, 0.089, 0.435, 0.024, red).rotation.z = s * 0.263;
  ball(a, 0, -0.068, 0.146, 0.17, 0.166, 0.065, '#c23422');
  ring(a, 0, -0.068, 0.185, 0.129, 0.019, red);
  star(a, 0, -0.068, 0.22, 0.092, gold);
}
export function flask(g) {
  // Opaque strokes of lapis and pale enamel stand in for the liquid and glass.
  lathe(
    g,
    0,
    -0.41,
    0,
    [
      [0, 0],
      [0.165, 0],
      [0.274, 0.084],
      [0.32, 0.195],
      [0.315, 0.324],
      [0.278, 0.393],
      [0, 0.393],
    ],
    '#1d3ab0',
    'GEM',
  );
  lathe(
    g,
    0,
    -0.41,
    0,
    [
      [0.278, 0.392],
      [0.224, 0.458],
      [0.113, 0.526],
      [0.092, 0.579],
      [0.092, 0.744],
      [0.138, 0.768],
      [0.138, 0.809],
      [0, 0.809],
    ],
    '#91a8df',
    'GEM',
  );
  pin(g, 0, 0.422, 0, 0.095, 0.105, '#a06442', 'WOOD');
  ring(g, 0, -0.017, 0, 0.277, 0.012, '#c9d7fa', 'MATTE').rotation.x = Math.PI / 2;
  ball(g, -0.184, -0.095, 0.234, 0.03, 0.081, 0.029, '#fff3d6', 'FLAT').rotation.z = -0.3;
}

export function niche(index) {
  // Offset the second row by one colour to alternate both ways.
  const i = index % 8;
  const red = (i % 2 === 0) === i < 4;
  return texture('enamel' + i, () =>
    canvas(480, 300, (p, w, h) => {
      p.fillStyle = red ? '#c53a1d' : '#2544a3';
      p.fillRect(0, 0, w, h);
      p.fillStyle = red ? '#701c21' : '#132363';
      p.beginPath();
      p.moveTo(0, 0);
      p.lineTo(w, 0);
      p.lineTo(w, 32);
      p.lineTo(w * (0.61 - 0.13 * (i % 3)), 32);
      p.lineTo(0, 169 + 37 * (i % 4));
      p.fill();
      p.fillStyle = '#190e3b59';
      p.fillRect(0, 0, 24, h);
      p.fillStyle = '#ffe8a83a';
      p.fillRect(w - 18, 0, 18, h);
      p.fillRect(0, h - 11, w, 11);
    }),
  );
}

export function cedar() {
  return texture('cedar', () => pattern(640, 240, ['#3d2028', '#692f25', '#47212a', '#321824'], true));
}

export function nameplate(g, x, y, w, h) {
  box(g, x, y, 0.135, w, h, 0.06, brass, 0.021, metal);
  box(g, x, y, 0.166, w - 0.066, h - 0.056, 0.021, '#f5c078', 0.01, 'MATTE');
  for (const s of [-1, 1]) ball(g, x + s * (w / 2 - 0.084), y, 0.194, 0.031, 0.031, 0.013, '#8c4f2c', metal);
}

export function cabinet(g, w, h, data) {
  const wood = texture('walnut', () =>
    pattern(980, 340, ['#592731', '#8b4d33', '#502427', '#703522', '#41202a'], true),
  );
  const drawer = cedar();
  base(g, w, h, wood);
  const cells = compartments(data.map((d) => d.weight));
  const hit = [],
    items = [];
  const { crown, cards, temple, orb, quill, glass } = miniatures;
  const forms = [crown, cards, temple, orb, quill, seal, flask, glass];
  for (let col = 0; col <= 4; col++) {
    const x = 0.41 + (col === 4 ? 1 : cells[col].x) * (w - 0.82);
    box(g, x, h / 2, 0, 0.155, h - 0.43, 0.225, '#edc495', 0.018, 'MATTE');
    for (const sign of [-1, 1])
      box(g, x + sign * 0.052, h / 2, 0.123, 0.012, h - 0.53, 0.01, brass, 0, metal);
    for (const y of [0.32, h - 0.285 - cells[Math.min(3, col)].h * (h - 0.57), h - 0.32]) {
      box(g, x, y, 0.172, 0.204, 0.204, 0.086, brass, 0.029, metal).rotation.z = 0.785;
      ball(g, x, y, 0.225, 0.063, 0.063, 0.038, gold, metal);
    }
  }
  for (const [i, fn] of forms.entries()) {
    const cell = cells[i];
    const cw = cell.w * (w - 0.82),
      ch = cell.h * (h - 0.57);
    const x = 0.41 + (cell.x + cell.w / 2) * (w - 0.82),
      top = h - 0.285 - cell.y * (h - 0.57);
    const y = (t) => top - ch * t;
    hit.push({ x: (x * 100) / w, y: (1 - y(0.5) / h) * 100, w: (100 * (cw - 0.16)) / w, h: (100 * ch) / h });
    const width = cw - 0.15;
    opaque(g, x, y(0.29), -0.255, width, ch * 0.54, niche(i)).userData.ground = 'ENAMEL';
    box(g, x, top, 0.08, width, 0.127, 0.135, '#efc694', 0.014, 'MATTE');
    const shelf = y(0.555);
    box(g, x, shelf, 0.084, width, 0.129, 0.23, '#edc495', 0.012, 'MATTE');
    box(g, x, shelf + 0.042, 0.213, width, 0.015, 0.014, gold, 0, metal);
    const size = Math.min(ch * 0.442, width * 0.46);
    const center = shelf + 0.104 + size * [0.316, 0.445, 0.411, 0.424, 0.378, 0.456, 0.431, 0.432][i];
    const stand = anchor(g, x, shelf + 0.065, 0.41);
    stand.rotation.x = 0.16;
    pin(stand, 0, 0, 0, size * 0.515, 0.101, '#522837', 'WOOD', 18);
    pin(stand, 0, 0.052, 0, size * 0.498, 0.023, brass, metal, 18);
    const object = anchor(g, x, center, 0.78);
    items.push(object);
    object.scale.setScalar(size);
    glow(g, x + 0.05, shelf + 0.08, 0.21, size * 1.28, 0.31, '#1d0811', 0.91, false);
    const art = anchor(object);
    fn(art);
    art.rotation.x += 0.19;
    art.rotation.y = i % 2 ? -0.26 : 0.29;
    const silhouette = texture('shadow' + i, () => backShadow(art));
    cast(g, x, center, -0.214, size, silhouette, 0.46);
    object.userData.animate = (t) => {
      object.position.y = center + 0.106 * t;
      object.rotation.y = 0.27 * t;
    };
    opaque(g, x, y(0.776), -0.114, width, ch * 0.419, drawer);
    box(g, x, y(0.789), 0.04, width - 0.084, ch * 0.376, 0.087, '#4a2321', 0.022, 'WOOD');
    opaque(g, x, y(0.795), 0.094, width - 0.132, ch * 0.33, drawer);
    nameplate(g, x, y(0.64), width * 0.775, ch * 0.122);
    for (const s of [-1, 1]) {
      box(g, x + s * width * 0.436, y(0.91), 0.154, 0.1, 0.1, 0.01, brass, 0.012, metal).rotation.z = 0.785;
    }
    const pull = anchor(g, x, y(0.913), 0.145);
    ring(pull, 0, -0.026, 0.058, 0.115, 0.027, gold, metal).scale.y = 0.706;
    ball(pull, 0, 0.057, 0.05, 0.071, 0.061, 0.064, brass, metal);
    box(g, x, y(0.989), 0.127, width, 0.056, 0.14, '#8e4f32', 0.015, 'WOOD');
  }
  return { hit, items };
}

// Dyed wool, a frieze of hills, patterned selvedges, and the same printing
// blocks used on the tarot. The folds are in the mesh and the dyed silk.
const dyes = [
  ['#92364a', '#4e1d35', '#c96c4c', 'theCharteredMetropolis'],
  ['#2b5d88', '#122946', '#4c95ae', 'theRegimentalSchools'],
  ['#ba562d', '#612338', '#eda341', 'theHorrea'],
  ['#6e4f82', '#321e49', '#ab7091', 'theBlackSun'],
  ['#397171', '#11394b', '#6fa581', 'localClerks'],
  ['#b54d38', '#602637', '#ed8753', 'theJinshi'],
  ['#436291', '#242e5a', '#639ab5', 'theMeasureOfTheLand'],
  ['#846035', '#44263a', '#e29244', 'theForbiddenSilks'],
];
function stitch(p, x, y, r, c) {
  p.fillStyle = c;
  p.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8,
      s = i % 2 ? r * 0.25 : r;
    p.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s * 1.22);
  }
  p.closePath();
  p.fill();
}
function silk(i, draw) {
  const [dyed, deep, accent, id] = dyes[i];
  const tex = pattern(384, 1440, [dyed, deep, deep, dyed], false, i + 233);
  const p = tex.image.getContext('2d');
  const t = '#ffdb8e',
    ochre = '#eba860';
  p.fillStyle = dyed;
  p.fillRect(0, 0, 384, 543);
  for (let j = 0; j < 33; j++) stitch(p, 29 + ((j * 97) % 320), 20 + ((j * 51) % 390), j % 4 ? 3 : 7, t);
  for (let j = 0; j < 3; j++) {
    p.fillStyle = [accent, dyed, deep][j];
    p.beginPath();
    p.moveTo(0, 542);
    for (let x = 0; x <= 390; x += 12)
      p.lineTo(x, 373 + j * 38 + 49 * Math.cos(x * 0.012 + i * 0.6 + j) + 19 * Math.cos(x * 0.034 + i));
    p.lineTo(384, 552);
    p.fill();
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = 192 + s * (95 + j * 19),
        y = 497 - j * 11;
      p.beginPath();
      p.ellipse(x, y - 42, 8, 37 + j * 11, 0.025, 0, tau);
      p.fillStyle = deep;
      p.fill();
      p.fillRect(x - 2, y - 31, 4, 64);
    }
    for (let j = 0; j < 12; j++) {
      const a = j * 0.235;
      const x = 192 + s * (18 + 55 * a),
        y = 1225 - Math.sin(a) * 55;
      p.fillStyle = j % 2 ? accent : t;
      p.beginPath();
      p.ellipse(x, y, 8, 21, s * (a * 0.2 + 0.47), 0, tau);
      p.fill();
    }
    p.fillStyle = t;
    p.fillRect(192 + s * 176, 0, 3, 1440);
    p.fillStyle = ochre;
    p.fillRect(192 + s * 162, 0, 1, 1440);
    for (let y = 27; y < 1380; y += 33) stitch(p, 193 + s * 169, y, 6, ochre);
  }
  for (const y of [20, 542, 1241, 1395]) {
    p.fillStyle = t;
    p.fillRect(19, y, 348, 2);
    p.fillRect(22, y + 8, 342, 1);
    for (let x = 32; x <= 352; x += 20) stitch(p, x, y + 4, 4, accent);
  }
  for (const y of [700, 1331]) {
    p.fillStyle = ochre;
    for (const d of [-1, 1]) {
      p.fillRect(d < 0 ? 68 : 240, y, 76, 2);
      stitch(p, 192 + d * 54, y, 7, t);
    }
  }
  stitch(p, 192, 1315, 60, t);
  stitch(p, 192, 1315, 38, deep);
  stitch(p, 192, 1315, 20, accent);
  const motif = new Image();
  motif.onload = () => {
    p.drawImage(motif, 17, 64, 350, 337);
    // Broad bands in the folds and hairline alternating warp and weft.
    for (let x = 0; x < 384; x++) {
      const k =
        Math.sin(x * 0.049 + 0.5 * i) * 0.084 +
        0.092 * Math.cos(0.021 * x - 1) -
        0.13 * Math.cos(x * 0.069 + i * 0.6);
      p.fillStyle = k > 0 ? 'rgba(255,214,136,' + k * 0.55 + ')' : 'rgba(13,5,29,' + -k + ')';
      p.fillRect(x, 0, 1, 1440);
      if (x % 4 === 0) {
        p.fillStyle = '#ffd08e16';
        p.fillRect(x, 0, 1, 1440);
      }
    }
    for (let y = 0; y < 1440; y += 4) {
      p.fillStyle = '#100b2832';
      p.fillRect(0, y, 384, 1);
    }
    tex.needsUpdate = true;
    draw();
  };
  motif.src = plateFor(id, '', true).mark.slice(5, -2);
  return tex;
}
export function loom(g, w, h, data, draw) {
  base(
    g,
    w,
    h,
    texture('wall', () => pattern(768, 768, ['#19172b', '#422539', '#29182c', '#362335', '#161424'])),
  );
  const hit = [],
    items = [],
    top = h * 0.893,
    cw = (w - 0.68) / 8,
    width = cw * 0.934;
  for (const d of [-1, 1]) {
    const x = w / 2 + d * (w / 2 - 0.328);
    ball(g, x, h * 0.95, 0.29, 0.13, 0.13, 0.14, gold, metal);
    ring(g, x, h * 0.95, 0.39, 0.073, 0.011, brass);
  }
  rod(g, [0.31, h * 0.95, 0.17], [w - 0.31, h * 0.95, 0.17], 0.06, brass);
  for (let i = 0; i < 8; i++) {
    const x = 0.34 + cw * (i + 0.5),
      height = h * (i % 2 ? 0.758 : 0.808);
    hit.push({
      x: (x / w) * 100,
      y: 100 * (1 - (top - height * 0.5) / h),
      w: (100 * width) / w,
      h: (100 * height) / h,
    });
    const a = anchor(g, x, top, 0.29);
    items.push(a);
    for (const s of [-1, 1]) {
      const tx = s * width * 0.316;
      const tape = anchor(a, tx, h * 0.024, 0.018);
      box(tape, 0, 0, 0, width * 0.15, h * 0.072, 0.061, dyes[i][0], 0.011, 'CLOTH');
      box(tape, 0, h * 0.033, 0, width * 0.161, 0.052, 0.098, gold, 0.011, metal);
      star(tape, 0, 0.044, 0.052, 0.052, gold);
    }
    const silkMap = texture('silk' + i, () => silk(i, draw));
    const sheet = opaque(a, 0, 0, 0, width, height, silkMap);
    sheet.userData.ground = 'BROCADE';
    sheet.geometry.dispose();
    const geo = (sheet.geometry = new T.PlaneGeometry(width, height, 40, 24));
    const pos = geo.attributes.position,
      uv = geo.attributes.uv;
    for (let j = 0; j < pos.count; j++) {
      const u = uv.getX(j),
        v = 1 - uv.getY(j);
      const fold = Math.sin(18.82 * u + 0.5 * i + v * 0.45);
      pos.setX(j, pos.getX(j) + 0.028 * Math.sin(v * 4 + i) * v);
      pos.setY(
        j,
        -height * v + height * 0.113 * Math.abs(2 * u - 1) * Math.pow(v, 7) - 0.024 * Math.cos(u * tau + 0.8),
      );
      pos.setZ(j, 0.066 * fold + 0.035 * Math.sin(27 * u + i * 0.6) + 0.09 * v);
    }
    geo.computeVertexNormals();
    const y = -height;
    ball(a, 0, y, 0.12, 0.068, 0.068, 0.055, gold, metal, 10);
    pin(a, 0, y - 0.125, 0.13, 0.062, 0.19, '#cc8a44', 'CLOTH', 9, 0.017);
    for (let j = 0; j < 5; j++)
      rod(a, [0, y - 0.04, 0.144], [(j - 2) * 0.031, y - 0.224, 0.15], 0.01, j % 2 ? brass : gold);
    a.userData.animate = (t) => {
      a.rotation.x = -0.095 * t;
      a.scale.y = 1 - 0.017 * t;
      a.rotation.z = (i % 2 ? 1 : -1) * 0.009 * t;
    };
  }
  return { hit, items };
}
// The celestial version reads like a plate from a star catalogue.
export function night() {
  const tex = pattern(2048, 1280, ['#070c23', '#132867', '#102671', '#143f73', '#0a1028']);
  tex.userData.night = true;
  const p = tex.image.getContext('2d');
  let seed = 3023;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const ellipse = (x, y, w, h, c) => {
    p.beginPath();
    p.ellipse(x, y, w, h, 0, 0, tau);
    p.strokeStyle = c;
    p.stroke();
  };
  for (let i = 0; i < 140; i++) {
    const x = rand() * 2100,
      y = 870 + 155 * Math.cos(0.006 * x) + 420 * rand() - x * 0.419;
    const r = 70 + 180 * rand();
    const v = p.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, i % 2 ? '#9270d11c' : '#4b99c71f');
    v.addColorStop(1, '#21295000');
    p.fillStyle = v;
    p.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let j = 0; j < 1920; j++) {
    const x = rand() * 2048,
      y = rand() * 1280;
    if (j % 23 === 0) stitch(p, x, y, rand() * 6 + 2, '#fee4adaa');
    else {
      p.fillStyle = j % 3 ? '#90d9fbaa' : '#ffdb9db9';
      p.fillRect(x, y, rand() * 2.6 + 1, 2.3);
    }
  }
  p.lineWidth = 1.4;
  for (const r of [356, 369, 550, 567, 578, 773, 795, 991]) ellipse(1024, 640, r, r * 0.83, '#ffcf7648');
  for (let k = -2; k <= 2; k++) ellipse(1024, 640, 988, 128 + k * k * 92, '#69cde648');
  for (let i = 0; i < 36; i++) {
    p.save();
    p.translate(1024, 640);
    p.rotate((tau * i) / 36);
    p.strokeStyle = '#f6ca8340';
    p.beginPath();
    p.moveTo(0, 0);
    p.lineTo(0, 1230);
    p.stroke();
    p.restore();
  }
  for (let i = 0; i < 288; i++) {
    const a = (i * tau) / 288;
    p.save();
    p.translate(1024, 640);
    p.scale(1, 0.83);
    p.rotate(a);
    p.fillStyle = '#ddbc7b99';
    p.fillRect(553, -0.87, i % 6 ? 7 : 20, 1.75);
    if (i % 6 === 0) stitch(p, 784, 0, 7, '#ffdc91b3');
    p.restore();
  }
  for (let j = 0; j < 16; j++) {
    const a = (tau * j) / 16;
    p.save();
    p.translate(1024 + Math.cos(a) * 775, 640 + Math.sin(a) * 465);
    p.rotate(a);
    ellipse(0, 0, 310, 128, '#b89a6b33');
    p.restore();
  }
  p.strokeStyle = '#ecbe72a5';
  for (const gap of [13, 21]) p.strokeRect(gap, gap, 2048 - gap * 2, 1280 - gap * 2);
  for (const x of [0, 2048])
    for (const y of [0, 1280]) {
      for (const r of [77, 85, 100, 135, 143]) ellipse(x, y, r, r, '#e8bd76bb');
      for (let k = 0; k < 7; k++) {
        const a = ((k + 1) * tau) / 32;
        stitch(
          p,
          x + (x ? -1 : 1) * 118 * Math.cos(a),
          y + (y ? -1 : 1) * 118 * Math.sin(a),
          k === 3 ? 14 : 6,
          '#f1c97d',
        );
      }
    }
  return tex;
}
function sunFace() {
  return canvas(512, 512, (p) => {
    p.translate(256, 256);
    const disk = p.createRadialGradient(-83, -110, 40, 0, 0, 239);
    disk.addColorStop(0, '#ffe59a');
    disk.addColorStop(0.78, '#ffce6e');
    disk.addColorStop(1, '#ce7341');
    p.fillStyle = disk;
    p.beginPath();
    p.arc(0, 0, 238, 0, tau);
    p.fill();
    const mark = (d, c = '#6d3327', width = 5) => {
      p.strokeStyle = c;
      p.lineCap = 'round';
      p.lineWidth = width;
      p.stroke(new Path2D(d));
    };
    p.fillStyle = '#ac3b2d66';
    for (const s of [-1, 1]) {
      p.save();
      p.scale(s, 1);
      p.beginPath();
      p.arc(130, 53, 43, 0, tau);
      p.fill();
      mark('M28 -29Q93 -96 171 -46Q101 -80 41 -28', '#773129', 8);
      mark('M42 -16Q98 41 158 -17L176 -28', '#672825', 8);
      for (let j = 0; j < 6; j++)
        mark('M' + (70 + j * 15) + ' ' + (j < 4 ? 9 : 2) + 'l' + j * 2 + ' ' + (14 - j), '#7c3226', 4);
      mark('M21 154Q-1 162 -17 156', '#ac492e', 5);
      mark('M21 -8Q21 27 35 56Q24 71 12 66', '#a24b2d', 5);
      p.restore();
    }
    mark('M-59 112Q0 141 59 112Q13 118 0 111Q-11 118 -59 112', '#9f3c28', 7);
    stitch(p, 0, -125, 47, '#8d3826');
    stitch(p, 0, -125, 20, '#ffbf61');
  });
}
export function sun(g, x, y, r) {
  const dial = anchor(g, x, y, 0.061);
  dial.scale.setScalar(r);
  glow(dial, 0, 0, -0.31, 4, 4, '#e98b48', 0.43);
  for (const s of [1, 1.18, 1.23]) ring(dial, 0, 0, 0, s, 0.008, brass, metal, 100);
  star(dial, 0, 0, 0.021, 1.09, brass, 24, 0.52);
  star(dial, 0, 0, 0.042, 0.904, gold, 24, 0.52).rotation.z = tau / 48;
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48;
    if (i % 6 === 0) star(dial, 1.22 * Math.sin(a), 1.22 * Math.cos(a), 0.022, 0.077, gold, 4);
    else ball(dial, 1.09 * Math.sin(a), 1.09 * Math.cos(a), 0.02, 0.017, 0.017, 0.022, gold, metal, 8);
  }
  ball(dial, 0, 0, 0.065, 0.623, 0.623, 0.035, '#9f4c30', metal);
  ring(dial, 0, 0, 0.12, 0.596, 0.026, gold);
  const face = opaque(dial, 0, 0, 0.14, 1.23, 1.23, texture('sun', sunFace));
  face.material.alphaTest = 0.5;
}
// Crown, scales, pediment, chalice, feather, scroll, diamond and hourglass.
const constellations = [
  [
    [-0.99, 0.42],
    [-0.6, -0.43],
    [0.52, -0.49],
    [1, 0.3],
    [0.35, 0.04],
    [0, 0.54],
    [-0.38, 0.08],
    [-0.99, 0.42],
  ],
  [
    [-0.9, -0.41],
    [-0.64, 0.18],
    [0.01, 0.34],
    [0.68, 0.11],
    [0.96, -0.41],
    [0.44, -0.29],
    [0.68, 0.11],
    [0.01, 0.34],
    [0, -0.45],
  ],
  [
    [-0.89, -0.44],
    [-0.74, 0.12],
    [0.07, 0.58],
    [0.99, 0.08],
    [0.72, -0.39],
    [-0.89, -0.44],
    [-0.37, 0.16],
    [0.99, 0.08],
  ],
  [
    [-0.94, 0.51],
    [-0.54, -0.05],
    [0.04, -0.14],
    [0.64, 0.02],
    [0.93, 0.47],
    [0.04, -0.14],
    [0.16, -0.49],
    [0.6, -0.55],
  ],
  [
    [-0.9, -0.48],
    [-0.41, 0.03],
    [0.22, 0.46],
    [1, 0.53],
    [0.53, -0.04],
    [0, -0.24],
    [-0.52, -0.18],
    [-0.41, 0.03],
  ],
  [
    [-0.84, 0.28],
    [-0.55, 0.52],
    [0.93, 0.35],
    [0.7, -0.36],
    [-0.78, -0.48],
    [-0.56, 0.5],
  ],
  [
    [-0.97, 0.01],
    [-0.34, 0.43],
    [0.47, 0.5],
    [0.89, -0.05],
    [0.03, -0.51],
    [-0.97, 0.01],
    [-0.02, 0.01],
    [0.47, 0.5],
  ],
  [
    [-0.71, 0.37],
    [0.76, 0.52],
    [0.06, -0.02],
    [-0.6, -0.48],
    [0.86, -0.39],
    [0.06, -0.02],
    [-0.71, 0.37],
  ],
];
const starsAt = [
  [0.182, 0.204],
  [0.5, 0.173],
  [0.818, 0.204],
  [0.239, 0.503],
  [0.761, 0.503],
  [0.182, 0.796],
  [0.5, 0.834],
  [0.818, 0.796],
];
export function heavens(g, w, h, data) {
  base(g, w, h, texture('stars', night));
  sun(g, w / 2, h * 0.505, Math.min(w * 0.108, h * 0.157));
  const hit = [],
    items = [];
  for (const [i, [px, py]] of starsAt.entries()) {
    const x = px * w,
      y = (1 - py) * h,
      hue = ['#ffc967', '#7accff', '#ffa472', '#ada6ff', '#8beddc', '#ffad89', '#b296e3', '#ffeab4'][i];
    const k = Math.min(w * 0.086, h * 0.131);
    hit.push({ x: px * 100, y: py * 100, w: 23.7, h: 26 });
    const a = anchor(g, x, y + h * 0.049, 0.12);
    items.push(a);
    glow(g, x, y - h * 0.054, 0.01, w * 0.31, h * 0.209, '#040a20', 0.98, false);
    const active = data[i].count;
    const pts = constellations[i].map(([dx, dy]) => [k * dx, k * dy, 0]);
    for (let j = 1; j < pts.length; j++)
      rod(a, pts[j - 1], pts[j], 0.008, active ? '#e3c384' : '#786983', 'FLAT', 0.008, 5);
    for (const [j, [dx, dy]] of pts.entries()) {
      if (j > 2 && pts.slice(0, j).some(([x, y]) => x === dx && y === dy)) continue;
      const r = (j === i % 4 ? 0.165 : j % 3 === 1 ? 0.106 : 0.071) * Math.min(1.24, k * 0.83);
      if (!active) {
        ring(a, dx, dy, 0.05, 0.046, 0.01, '#a395b1', metal, 12);
        continue;
      }
      glow(a, dx, dy, 0.015, r * 6, r * 6, hue, 0.66);
      star(a, dx, dy, 0.034, r * 1.14, hue, 4, 0.23, 'FLAT');
      star(a, dx, dy, 0.052, r * 0.71, '#fff4c8', 4, 0.21, 'FLAT').rotation.z = tau / 8;
      ball(a, dx, dy, 0.068, r * 0.28, r * 0.28, r * 0.21, '#fff9de', metal, 8);
      if (j === i % 4) ring(a, dx, dy, 0.04, r * 0.79, 0.008, gold, metal, 40);
    }
    const halo = glow(a, 0, 0, -0.05, k * 3.15, k * 1.85, hue, 0.1);
    a.userData.animate = (t) => {
      a.scale.setScalar(1 + 0.082 * t);
      halo.material.opacity = 0.07 + t * 0.31;
    };
  }
  return { hit, items };
}

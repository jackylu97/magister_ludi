// The Treasurer's window looks out on the subject of each account. All six
// pieces share the same plinth, sight line and afternoon light.
import {
  anchor,
  bake,
  ball,
  box,
  canvas,
  curve,
  glow,
  lathe,
  pin,
  ring,
  rod,
  star,
  tau,
} from '../court-of-seven/studio';
import { brush, opaque } from '../hermes-table/paint';
import { folio, quill } from '../hermes-table/loggia';
import { censusPainting } from '../../src/ui/censusPaintings';
import { writingDesk } from './scholarship';
import { ledger as binding, pattern } from './desk';
import { interior } from './interior';
import { balance } from './audienceHall';
import { candle } from './cabinet';
import { flask } from './archiveScenes';

const brass = '#cd792f',
  gold = '#ffbf55',
  honey = '#ffe296',
  wood = '#7f3421',
  lapis = '#193677';
const flatRing = (g, y, r, t, c) => (ring(g, 0, y, 0, r, t, c).rotation.x = Math.PI / 2);

function harvest(g) {
  lathe(
    g,
    0,
    0,
    0,
    [
      [0, 0],
      [0.48, 0],
      [0.4, 0.14],
      [0.33, 0.24],
      [0.64, 0.72],
      [0.6, 1],
      [0.4, 1.15],
      [0.38, 1.26],
      [0, 1.26],
    ],
    '#207481',
    'GEM',
    16,
  );
  for (const [y, r] of [
    [0.05, 0.47],
    [0.23, 0.34],
    [0.74, 0.63],
    [0.96, 0.61],
    [1.22, 0.42],
  ])
    flatRing(g, y, r, 0.035, gold);
  for (const s of [-1, 1])
    curve(
      g,
      [
        [s * 0.4, 1.2, 0],
        [s * 0.8, 1.24, 0],
        [s * 0.87, 0.95, 0],
        [s * 0.59, 0.77, 0],
      ],
      0.059,
      brass,
    );
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    const face = anchor(g, Math.sin(a) * 0.637, 0.85, Math.cos(a) * 0.637);
    face.rotation.y = a;
    star(face, 0, 0, 0, 0.096, honey);
  }
  for (let i = -4; i <= 4; i++) {
    const ear = anchor(g, i * 0.054, 1.18, 0.2 * Math.sin(i * 2));
    ear.rotation.z = -0.138 * i;
    const h = 1.47 - 0.065 * Math.abs(i) + 0.12 * Math.sin(4 * i);
    rod(ear, [0, 0, 0], [0, h + 0.15, 0], 0.021, brass);
    for (let k = 0; k < 6; k++) {
      const s = k % 2 ? 1 : -1;
      const y = h - k * 0.096;
      ball(ear, s * 0.066, y, 0, 0.069, 0.189, 0.06, k % 3 ? gold : honey, 'MATTE', 8).rotation.z = -0.5 * s;
      rod(ear, [s * 0.09, y + 0.06, 0], [s * 0.187, y + 0.39, 0], 0.012, gold, 'METAL', 0.003);
    }
  }
}

function mill(g) {
  function wheel(x, y, z, r, count, turn) {
    const cog = anchor(g, x, y, z);
    cog.scale.setScalar(r);
    cog.rotation.z = turn;
    ring(cog, 0, 0, 0, 0.84, 0.115, brass, 'METAL', 48);
    ring(cog, 0, 0, 0.084, 0.85, 0.043, gold);
    for (let i = 0; i < count; i++) {
      const side = anchor(cog);
      side.rotation.z = (tau * i) / count;
      box(side, 0, 1, 0, 2.6 / count, 0.22, 0.19, gold, 0.018, 'METAL');
      if (i % 3 === 0) box(side, 0, 0.46, 0, 0.106, 0.73, 0.123, brass, 0.022, 'METAL');
      ball(side, 0, 0.841, 0.115, 0.039, 0.039, 0.031, honey, 'METAL', 8);
    }
    pin(cog, 0, 0, 0, 0.26, 0.27, gold, 'METAL', 12).rotation.x = Math.PI / 2;
    pin(cog, 0, 0, 0.16, 0.15, 0.11, lapis, 'GEM', 8).rotation.x = Math.PI / 2;
    star(cog, 0, 0, 0.226, 0.11, honey);
  }
  box(g, 0, 0.082, 0, 2.06, 0.164, 0.8, wood, 0.04, 'WOOD');
  box(g, 0, 0.18, 0, 1.81, 0.063, 0.69, brass, 0.022, 'METAL');
  for (const [x, h] of [
    [-0.48, 1.59],
    [0.87, 0.86],
  ]) {
    pin(g, x, h * 0.5, -0.16, 0.152, h, brass, 'METAL', 8, 0.082);
    rod(g, [x, h, -0.29], [x, h, 0.25], 0.066, gold);
  }
  wheel(-0.48, 1.59, 0, 0.98, 18, 0.23);
  wheel(0.87, 0.86, 0.15, 0.56, 12, -0.09);
}

function lyre(g) {
  pin(g, 0, 0.1, 0, 0.69, 0.2, brass, 'METAL', 12, 0.58);
  ball(g, 0, 0.47, 0, 0.89, 0.44, 0.312, wood, 'WOOD');
  ball(g, 0, 0.5, 0.07, 0.82, 0.365, 0.315, '#c55a29', 'WOOD');
  for (const d of [-1, 1]) {
    const pts = [
      [d * 0.61, 0.3, 0],
      [d * 0.98, 0.75, 0],
      [d * 0.76, 1.8, 0],
      [d * 0.88, 2.22, 0],
      [d * 1.03, 2.33, 0],
    ];
    curve(g, pts, 0.117, gold);
    curve(
      g,
      pts.map(([x, y, z]) => [x, y, z + 0.115]),
      0.021,
      brass,
    );
    ball(g, d * 1.035, 2.33, 0, 0.168, 0.168, 0.167, brass);
    ball(g, d * 1.035, 2.33, 0.12, 0.099, 0.099, 0.087, lapis);
    star(g, d * 0.527, 0.458, 0.32, 0.091, honey);
  }
  rod(g, [-0.93, 2, 0], [0.93, 2, 0], 0.076, gold);
  box(g, 0, 0.48, 0.35, 0.784, 0.097, 0.1, brass, 0.01, 'METAL');
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.183;
    pin(g, x, 2.087, 0, 0.043, 0.21, brass);
    ball(g, x, 2.21, 0, 0.054, 0.039, 0.097, gold);
    rod(g, [x, 2, 0.04], [x * 0.57, 0.5, 0.398], 0.012, honey);
  }
  star(g, 0, 0.306, 0.36, 0.135, honey, 8, 0.45);
}

function altar(g) {
  const halo = anchor(g, 0, 1.72, -0.32);
  for (let i = 0; i < 32; i++) {
    const ray = anchor(halo);
    ray.rotation.z = (tau * i) / 32;
    rod(ray, [0, 0.87, 0], [0, i % 2 ? 1.01 : 1.23, 0], 0.066, gold, 'METAL', 0.005);
  }
  ring(halo, 0, 0, 0, 0.88, 0.056, brass);
  pin(halo, 0, 0, -0.03, 0.852, 0.048, lapis, 'GEM', 48).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    candle(g, 0.665 * s, 0.26, 0.57);
    star(halo, s * 0.51, 0.11, 0, 0.127, honey);
  }
  star(halo, 0, 0.573, 0, 0.159, honey);
  candle(g, 0, 0, 1.04);
}

function treasury(g) {
  const scales = anchor(g);
  scales.scale.setScalar(0.681);
  balance(scales)(-0.083, 1, 1, false);
  for (const [x, z, n] of [
    [-0.83, 0.44, 4],
    [0.77, 0.61, 7],
    [0.45, 0.83, 2],
    [-0.49, 0.82, 1],
  ]) {
    for (let i = 0; i < n; i++)
      pin(g, x, 0.026 + i * 0.055, z, 0.195, 0.052, i % 2 ? brass : gold, 'METAL', 18);
    star(g, x, n * 0.055 + 0.004, z, 0.14, honey, 8, 0.51).rotation.x = -Math.PI / 2;
  }
}

const exhibits = {
  gold: treasury,
  food: harvest,
  production: mill,
  culture: lyre,
  science(g) {
    const bottle = anchor(g);
    bottle.scale.setScalar(3);
    flask(anchor(bottle, 0, 0.41, 0));
  },
  faith: altar,
};

function pedestal(g) {
  for (const [y, r, h, c] of [
    [-0.34, 1.53, 0.09, wood],
    [-0.266, 1.51, 0.06, brass],
    [-0.16, 1.44, 0.16, lapis],
    [-0.059, 1.51, 0.06, gold],
    [-0.02, 1.45, 0.039, '#8d3520'],
  ]) {
    pin(g, 0, y, 0, r, h, c, c === lapis ? 'GEM' : c === brass || c === gold ? 'METAL' : 'WOOD', 48);
  }
  for (let i = -9; i <= 9; i++) {
    const side = anchor(g);
    side.rotation.y = (tau * i) / 38;
    star(side, 0, -0.155, 1.444, i % 3 ? 0.034 : 0.062, honey);
  }
  flatRing(g, 0, 1.36, 0.021, honey);
  flatRing(g, 0, 1.25, 0.009, gold);
  glow(g, 0.25, -0.67, -1, 4.7, 1.54, '#060519', 0.95, false);
}

// Painted masonry below a high arch, with a cooler shadow over the landscape
// so that the edges of the metalwork stay readable against the sky.
function windowMap(image) {
  return canvas(1000, 1000, (p, w, h) => {
    const wash = p.createLinearGradient(0, 0, 880, h);
    wash.addColorStop(0, '#16162e');
    wash.addColorStop(0.48, '#302337');
    wash.addColorStop(1, '#130f20');
    p.fillStyle = wash;
    p.fillRect(0, 0, w, h);
    p.fillStyle = '#85503b49';
    for (let i = 0; i < 10; i++) p.fillRect(0, 16 + i * 113, w, 2);
    function arch(r, c) {
      p.beginPath();
      p.moveTo(500 - r, h);
      p.arc(500, 749, r, Math.PI, tau);
      p.lineTo(500 + r, h);
      p.closePath();
      p.fillStyle = c;
      p.fill();
    }
    for (const [r, c] of [
      [487, '#120f23'],
      [468, '#673336'],
      [458, '#351f31'],
      [451, '#b46e3e'],
      [448, '#412432'],
      [435, '#955032'],
      [396, '#ffc369'],
      [391, '#391d2b'],
      [367, '#122357'],
    ])
      arch(r, c);
    p.save();
    p.clip();
    if (image) {
      const scaled = (image.width / image.height) * 690;
      p.drawImage(image, 500 - scaled / 2, 325, scaled, 690);
    }
    p.fillStyle = '#19174159';
    p.fillRect(0, 0, w, h);
    p.fillStyle = '#0e123c69';
    p.beginPath();
    p.moveTo(155, 300);
    p.lineTo(810, 325);
    p.lineTo(902, 780);
    p.fill();
    p.restore();
    for (let j = 0; j < 19; j++) {
      p.save();
      p.translate(500, 749);
      p.rotate(((j + 0.5) * Math.PI) / 19 - Math.PI / 2);
      p.fillStyle = j % 2 ? '#6b3630' : '#ab6439';
      p.fillRect(-31, -434, 62, 36);
      p.fillStyle = '#f4b565';
      p.beginPath();
      p.moveTo(0, -429);
      p.lineTo(6, -416);
      p.lineTo(0, -405);
      p.lineTo(-6, -416);
      p.fill();
      p.restore();
    }
    for (const s of [-1, 1]) {
      p.save();
      p.translate(500, 0);
      p.scale(s, 1);
      p.fillStyle = '#361e28';
      p.fillRect(365, 730, 128, 270);
      for (const [x, r, c] of [
        [373, 15, '#ce7843'],
        [388, 41, '#9b4a2c'],
        [429, 44, '#5a2a26'],
      ]) {
        p.fillStyle = c;
        p.fillRect(x, 750, r, 250);
      }
      for (const [y, c] of [
        [721, '#c97842'],
        [733, '#70332a'],
        [755, '#df8e44'],
        [771, '#4c1e24'],
      ]) {
        p.fillStyle = c;
        p.fillRect(350, y, 138, 12);
      }
      p.restore();
    }
    p.fillStyle = '#120d2b42';
    p.beginPath();
    p.moveTo(0, 0);
    p.lineTo(740, 0);
    p.lineTo(w, 440);
    p.lineTo(w, 887);
    p.fill();
    p.fillStyle = '#321623';
    p.fillRect(0, 973, w, 27);
    p.fillStyle = '#ae5130';
    p.fillRect(0, 973, w, 6);
    brush(p, 0.72);
  });
}

export function runner() {
  return canvas(1000, 670, (p, w, h) => {
    const dye = p.createLinearGradient(0, 0, 830, 557);
    dye.addColorStop(0, '#19205e');
    dye.addColorStop(0.48, '#344dad');
    dye.addColorStop(1, '#171747');
    p.fillStyle = dye;
    p.fillRect(0, 0, w, h);
    p.fillStyle = '#7782ea55';
    p.beginPath();
    p.moveTo(0, 0);
    p.lineTo(445, 0);
    p.lineTo(905, h);
    p.lineTo(420, h);
    p.fill();
    p.fillStyle = '#100d3659';
    p.beginPath();
    p.moveTo(0, 0);
    p.lineTo(0, h);
    p.lineTo(320, h);
    p.fill();
    p.strokeStyle = '#ffc266b3';
    for (const d of [0, 1])
      for (const x of [36, 41, 60]) {
        p.lineWidth = x === 36 ? 5 : 1.6;
        p.beginPath();
        p.moveTo(d ? w - x : x, 0);
        p.lineTo(d ? w - x : x, h);
        p.stroke();
      }
    p.translate(w / 2, 247);
    p.scale(1, 0.39);
    for (const r of [235, 260, 352, 361, 409]) {
      p.lineWidth = 3;
      p.beginPath();
      p.arc(0, 0, r, 0, tau);
      p.stroke();
    }
    for (let i = 0; i < 96; i++) {
      p.rotate(tau / 96);
      p.lineWidth = i % 4 ? 1.6 : 4;
      p.beginPath();
      p.moveTo(0, 267);
      p.lineTo(0, i % 4 ? 341 : 395);
      p.stroke();
    }
    brush(p, 0.63);
  });
}

// Case dimensions follow the real table, including when the browser zooms.
export function casework(scene, frame) {
  const grain = pattern(1024, 512, ['#66312b', '#a54c2f', '#552533', '#351728'], true);
  const pad = anchor(scene);
  let size = '';
  return () => {
    const { width, height, x, y } = frame.getBoundingClientRect();
    const s = Math.min(110, width / 6.65, height / 6.8);
    if (!s) return;
    const key = width + 'x' + height;
    if (key !== size) {
      pad.traverse((m) => {
        if (!m.isMesh) return;
        m.geometry.dispose();
        m.material.dispose();
      });
      pad.clear();
      binding(pad, width / s, height / s, grain);
      interior(pad);
      size = key;
    }
    pad.scale.setScalar(s);
    pad.position.set(x + width / 2, -y - height / 2, 160);
    return x;
  };
}

export function countingRoom(draw, frame) {
  const desk = writingDesk();
  const { scene } = desk;
  const unlit = windowMap();
  const wall = opaque(scene, 0, 0, -385, 1, 1, unlit);
  const cloth = opaque(scene, 0, 0, -370, 1, 1, runner());
  const views = new Map();
  const props = new Map();
  const placeFrame = casework(scene, frame);
  function windowFor(voice) {
    if (!views.has(voice)) {
      const image = new Image();
      views.set(voice, unlit);
      image.onload = () => {
        views.set(voice, windowMap(image));
        draw();
      };
      image.src = censusPainting(voice).url;
    }
    wall.material.map = views.get(voice);
  }
  const plinth = desk.prop(pedestal, 0.29);
  const volumes = desk.prop((g) => folio(g, 0, 0), 0.47);
  const pen = desk.prop((g) => quill(g, 0, 0, -0.16), 0.19);
  return (renderer, voice) => {
    const w = innerWidth,
      h = innerHeight;
    const side = placeFrame() ?? 0;
    const split = side > 100;
    const width = split ? side : w;
    const x = width * 0.5,
      y = h * 0.693;
    const k = Math.min(width * 0.225, h * 0.142);
    const top = h * 0.586;
    wall.position.set(x, -top / 2, -385);
    wall.scale.set(width * 1.026, top, 1);
    cloth.position.set(x, -(h + top) / 2, -370);
    cloth.scale.set(width * 0.908, h - top, 1);
    windowFor(voice);
    plinth(x, y, split ? k : 0);
    for (const [key, g] of props) g.visible = key === voice && split;
    if (split && voice) {
      if (!props.has(voice)) {
        const piece = anchor(scene);
        exhibits[voice](piece);
        // The audience scales already have independently baked pans.
        interior(voice === 'gold' ? piece : bake(piece));
        props.set(voice, piece);
      }
      const piece = props.get(voice);
      piece.position.set(x, -y, 0);
      piece.rotation.set(0.29, voice === 'production' ? -0.29 : 0.1, 0);
      piece.scale.setScalar(voice === 'gold' ? k * 1.09 : k);
    }
    volumes(width * 0.034, h * 0.974, split ? k * 0.95 : 0, -0.14);
    pen(width * 0.89, h * 0.894, split ? k * 0.646 : 0, 0.21);
    desk.render(renderer);
  };
}

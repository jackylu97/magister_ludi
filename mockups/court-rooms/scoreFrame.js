// The board travels on two chains in front of the loggia. Its local dimensions
// are also the coordinate system of the transparent controls and labels.
import {
  T,
  anchor,
  box,
  ball,
  canvas,
  rod,
  ring,
  star,
  bake,
  tau,
  shape,
  glow,
} from '../court-of-seven/studio';
import { brush, sunlight, opaque } from '../hermes-table/paint';
import { gold, copper, honey, ebony } from './regalia';

const W = 12,
  H = 8;
const x = (u) => (u - 0.5) * W,
  y = (v) => (0.5 - v) * H;
const mix = T.MathUtils.lerp;

function velvet() {
  return canvas(1536, 1024, (p, w, h) => {
    const wash = p.createRadialGradient(w * 0.42, h * 0.4, 55, w * 0.5, h * 0.39, 926);
    wash.addColorStop(0, '#204559');
    wash.addColorStop(0.68, '#142a3d');
    wash.addColorStop(1, '#120f20');
    p.fillStyle = wash;
    p.fillRect(0, 0, w, h);
    brush(p, 0.8);
    // The pattern in the gallery, pressed into the blue silk.
    for (let j = 0; j < 29; j++)
      for (let i = -1; i < 24; i++) {
        p.save();
        p.translate(i * 74 + (j % 2) * 37, j * 39);
        p.strokeStyle = '#e7c87a11';
        p.lineWidth = 1.4;
        p.beginPath();
        p.moveTo(-37, 0);
        p.bezierCurveTo(-13, 0, -8, -22, 0, -39);
        p.bezierCurveTo(8, -22, 13, 0, 37, 0);
        p.stroke();
        p.fillStyle = '#e7c87a0f';
        for (const a of [-0.81, 0, 0.81]) {
          p.save();
          p.rotate(a);
          p.beginPath();
          p.ellipse(0, -7, 2, 6, 0, 0, tau);
          p.fill();
          p.restore();
        }
        p.restore();
      }
    for (const z of [0.185, 0.815]) {
      const g = p.createLinearGradient(0, 0, w, 0);
      for (const stop of [0, 1]) g.addColorStop(stop, '#d6953c00');
      g.addColorStop(0.5, '#f6c86d');
      p.fillStyle = g;
      p.fillRect(0, z * h, w, 2);
    }
    p.strokeStyle = '#e3b87484';
    p.lineWidth = 2;
    p.strokeRect(34, 34, w - 68, h - 68);
    p.strokeStyle = '#ab673162';
    p.strokeRect(40, 40, w - 80, h - 80);
  });
}
function casework(root, paint) {
  const g = anchor(root);
  for (const [rim, depth, c, f] of [
    [0.075, -0.365, ebony, 'WOOD'],
    [0.043, -0.302, gold, 'METAL'],
    [0.024, -0.255, '#763a24', 'WOOD'],
    [-0.056, -0.183, copper, 'METAL'],
    [-0.087, -0.125, ebony, 'WOOD'],
    [-0.124, -0.078, honey, 'METAL'],
  ])
    box(g, 0, 0, depth, W + rim * 2, H + rim * 2, 0.127, c, 0.047, f);
  const lining = opaque(g, 0, 0, 0, W - 0.304, H - 0.304, velvet());
  if (paint) lining.userData.ground = 'FELT';
  for (const s of [-1, 1]) {
    const a = anchor(g, 4.96 * s, 4, -0.21);
    rod(a, [0, 0, 0], [0, 14, 0], 0.046, copper);
    ring(a, 0, 0.203, 0, 0.161, 0.044, honey);
    for (const t of [-1, 1]) {
      const gem = anchor(g, 5.814 * s, 3.821 * t, 0.02);
      if (paint) {
        box(gem, 0, 0, 0.005, 0.414, 0.414, 0.104, '#a84221', 0.042, 'WOOD');
        ball(gem, 0, 0, 0.066, 0.115, 0.115, 0.063, honey, 'METAL');
        continue;
      }
      star(gem, 0, 0, 0, 0.25, gold, 4, 0.53);
      star(gem, 0, 0, 0.029, 0.155, honey, 4, 0.64);
      ball(gem, 0, 0, 0.059, 0.075, 0.075, 0.04, '#0d777d');
      for (let i = 0; i < 2; i++) {
        ball(gem, -s * (0.296 + i * 0.139), 0, 0, 0.04, 0.04, 0.031, honey);
        ball(gem, 0, -t * (0.296 + i * 0.139), 0, 0.04, 0.04, 0.031, honey);
      }
    }
    for (let j = -1; j <= 1; j++) star(g, j * 0.18, 2.42 * s, 0.027, j === 0 ? 0.086 : 0.039, honey);
  }
  const shadow = glow(g, 0, -0.17, -0.44, 19, 14, '#070415', 0.9, false);
  shadow.renderOrder = 2;
  return g;
}

// One painted strip per ink, shared by all six rods.
function enamel(color) {
  const map = canvas(384, 64, (p, w, h) => {
    p.fillStyle = color;
    p.fillRect(0, 0, w, h);
    brush(p, 0.95);
  });
  return new T.MeshBasicMaterial({ map });
}

export function scoreFrame(camera, paint) {
  const g = anchor(camera);
  const wood = casework(g, paint);
  const finish = (part) => (paint ? paint.coat(part, 'PANEL') : sunlight(part, { afternoon: true }));
  const bars = new Map();
  const block = new T.BoxGeometry(1, 1, 0.074);
  const track = anchor(g);
  const start = 0.285,
    end = 0.858;
  const active = anchor(g);
  glow(active, 0, 0, 0.014, 16, 1.84, '#d4812e', 0.31);
  for (const s of [-1, 1]) {
    box(active, 0, s * 0.387, 0.024, 11.17, 0.018, 0.025, gold, 0.008, 'METAL');
    star(active, s * 5.567, 0, 0.022, 0.092, honey);
  }
  bake(active);
  let rows = [];
  function tracks(layout, legend) {
    const { lanes } = layout;
    // The tracks move as a single piece when the name column changes width.
    // Keep their meshes and the inlays through a resize or a change of turn.
    const stretch = (layout.end - layout.start) / (end - start);
    track.scale.x = stretch;
    track.position.x = x(layout.start) - x(start) * stretch;
    if (rows.length === lanes.length && bars.size === legend.length && legend.every(c => bars.has(c.key))) return;

    // A new game can have different seats and score categories. Replace
    // only the tracks, retaining the painted case and the shared bar mesh.
    track.traverse(m => {
      if (!m.isMesh || m.geometry === block) return;
      m.geometry.dispose();
      m.material.dispose();
    });
    track.clear();
    for (const [key, material] of bars) {
      if (legend.some(c => c.key === key)) continue;
      material.map.dispose();
      material.dispose();
      bars.delete(key);
    }
    for (const c of legend) if (!bars.has(c.key)) bars.set(c.key, enamel(c.color));
    // The highlighted row and its rules must stay inside a single lane.
    active.scale.y = Math.min(1, 6 / lanes.length);
    rows = lanes.map((v) => {
      const lane = anchor(track, 0, y(v), 0);
      lane.scale.y = active.scale.y;
      const mid = x((start + end) / 2),
        len = (end - start) * W;
      box(lane, mid, 0, 0.033, len + 0.082, 0.278, 0.028, '#895530', 0.014, 'METAL');
      box(lane, mid, 0, 0.052, len + 0.045, 0.249, 0.022, '#090815', 0.01, 'FLAT');
      box(lane, mid, 0, 0.067, len, 0.037, 0.024, '#915d37', 0.012, 'METAL');
      for (const s of [start, end]) ball(lane, x(s), 0, 0.082, 0.036, 0.069, 0.036, honey, 'METAL', 9);
      return new Map([...bars].map(([key, material]) => [key, shape(lane, block, material, 0, 0, 0.095)]));
    });
    bake(track);
    finish(track);
  }
  bake(wood);
  finish(wood);
  finish(active);
  return {
    tracks,
    get visible() {
      return g.visible;
    },
    hide() {
      g.visible = false;
    },
    move(layout, open, dt, still, reading) {
      const { left, top, width, height, lanes } = layout;
      g.visible = open > 0;
      if (!g.visible) return;
      const depth = 14;
      // Map one physical board onto the HTML controls, including a partial pan.
      const cx = left + width / 2,
        cy = top + height / 2 + (1 - open) * innerHeight * 1.15;
      g.position
        .set((2 * cx) / innerWidth - 1, 1 - (2 * cy) / innerHeight, 0)
        .applyMatrix4(camera.projectionMatrixInverse);
      g.position.multiplyScalar(-depth / g.position.z);
      const unit = (2 * depth) / camera.projectionMatrix.elements[5] / innerHeight;
      g.scale.set((width * unit) / W, (height * unit) / H, (unit * width) / W);
      g.rotation.x = -0.35 * (1 - open);
      const rate = still ? 1 : 1 - Math.exp(-dt * 16);
      const { index, preview, parts } = reading;
      active.position.y = mix(active.position.y, y(lanes[index]), rate);
      for (const [key, material] of bars) {
        const light = preview === null ? 1 : preview === key ? 1.32 : 0.25;
        material.color.setScalar(mix(material.color.r, light, rate));
      }
      for (const [i, lane] of rows.entries()) {
        for (const part of parts[i]) {
          const m = lane.get(part.key);
          const target = x(start + (end - start) * (part.start + part.size * 0.5));
          m.visible = part.size > 0;
          if (!m.visible) continue;
          const width = Math.max(0.005, part.size * (end - start) * W - 0.01);
          m.position.x = mix(m.userData.target ?? target, target, rate);
          m.userData.target = m.position.x;
          m.scale.x = mix(m.userData.w ?? width, width, rate);
          m.userData.w = m.scale.x;
          const raised = part.key === preview;
          m.position.z = raised ? 0.145 : 0.091;
          m.scale.y = mix(Math.min(0.3, m.scale.y), raised ? 0.308 : i === index ? 0.246 : 0.195, rate);
        }
      }
    },
  };
}

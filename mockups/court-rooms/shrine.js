// A freestanding votive for each belief, and a sun reliquary for each god.
// One local unit spans 100 design pixels of the original interactive tablet.
import {
  T,
  anchor,
  ball,
  box,
  glow,
  lathe,
  pin,
  plate,
  ring,
  shade,
  star,
  tau,
  bake,
} from '../court-of-seven/studio';
import { interior } from './interior';
import { dressTable } from './shrineTable';

const gilt = '#f6bd65',
  bronze = '#b66b35',
  plum = '#4b2131',
  teal = '#17404c';
const front = Math.PI / 2;

function arch(w, h) {
  const r = w / 2;
  return [
    [-r, 0],
    [r, 0],
    ...Array.from({ length: 25 }, (_, i) => {
      const t = (Math.PI * i) / 24;
      return [r * Math.cos(t), h - r + r * Math.sin(t)];
    }),
  ];
}

// Deep little unlit alcoves for the beliefs which have yet to be named.
function niche(g, w, h, ready) {
  plate(g, 0, -0.055, 0, arch(w + 0.13, h + 0.125), plum, 'WOOD', 0.14, 0.02);
  plate(g, 0, -0.018, 0.14, arch(w + 0.065, h + 0.062), ready ? gilt : '#986344', 'METAL', 0.028, 0.014);
  plate(g, 0, 0, 0.171, arch(w + 0.018, h + 0.01), ready ? '#493047' : '#1b192d', 'FLAT', 0.02, 0.01);
  // A lockstone for a missing portrait.
  star(g, 0, h + 0.037, 0.224, 0.137, ready ? gilt : bronze, 4, 0.59);
  ball(g, 0, h + 0.045, 0.235, 0.055, 0.055, 0.03, ready ? '#ffe59c' : '#387e87');
  glow(g, 0, h * 0.56, 0.21, w * 1.1, h * 1.6, ready ? '#ff9947' : '#6578c0', ready ? 0.25 : 0.11);
}

function plaque(g, w, h) {
  box(g, 0, h / 2, 0.075, w + 0.082, h + 0.098, 0.18, plum, 0.028, 'WOOD');
  box(g, 0, h / 2, 0.171, w + 0.054, h + 0.044, 0.055, bronze, 0.02, 'METAL');
  box(g, 0, h / 2, 0.201, w, h, 0.036, '#2c1726', 0.018, 'FLAT');
  for (const s of [-1, 1]) ball(g, s * w * 0.462, 0.042, 0.235, 0.018, 0.018, 0.012, gilt, 'METAL', 7);
}

function medallion(g, r, empty) {
  if (empty) {
    pin(g, 0, 0, 0.074, r * 1.11, 0.22, plum, 'WOOD', 48).rotation.x = front;
    pin(g, 0, 0, 0.186, r, 0.028, '#1b192d', 'FLAT', 48).rotation.x = front;
    ring(g, 0, 0, 0.17, r * 1.079, 0.028, bronze);
    ring(g, 0, 0, 0.203, r, 0.016, gilt);
    ring(g, 0, 0.165, 0.218, 0.289, 0.009, bronze);
    star(g, 0, 0.166, 0.22, 0.454, bronze, 8, 0.39);
    star(g, 0, 0.166, 0.244, 0.375, gilt, 4, 0.36);
    ball(g, 0, 0.165, 0.275, 0.093, 0.093, 0.04, teal);
    return;
  }

  glow(g, 0, 0, -0.11, r * 4.5, r * 4.5, '#ffad45', 0.32);
  for (let i = 0; i < 40; i++) {
    const b = anchor(g);
    b.rotation.z = (i * tau) / 40;
    const t = i % 2 ? 1.22 : 1.32;
    plate(
      b,
      0,
      0,
      0,
      [
        [-0.081 * r, r],
        [0.081 * r, r],
        [0, r * t],
      ],
      i % 2 ? bronze : gilt,
      'METAL',
      0.03,
      0.003,
    );
    if (i % 4 === 0) ball(b, 0, r * (t + 0.044), 0, 0.023, 0.023, 0.016, gilt, 'METAL', 6);
  }
  pin(g, 0, 0, 0.092, 1.122 * r, 0.17, plum, 'WOOD', 48).rotation.x = front;
  ring(g, 0, 0, 0.154, r * 1.103, 0.024, gilt);
  ring(g, 0, 0, 0.196, r * 1.04, 0.037, bronze);
  ring(g, 0, 0, 0.22, r, 0.018, gilt);
}
function portrait(g, w, h, diameter, upper, empty) {
  const foot = h - diameter;
  box(g, 0, foot * 0.48, -0.055, w + 0.015, foot, 0.31, plum, 0.045, 'WOOD');
  if (upper) {
    pin(g, 0, foot + 0.12, 0, 0.147, 0.32, bronze);
    medallion(anchor(g, 0, h - diameter / 2, 0), diameter / 2, empty);
  } else {
    const r = diameter * 0.5;
    const panel = anchor(g, 0, foot, 0);
    plate(panel, 0, -0.05, -0.21, arch(diameter + 0.18, diameter + 0.14), plum, 'WOOD', 0.319, 0.024);
    plate(panel, 0, 0, 0.121, arch(diameter + 0.096, diameter + 0.048), gilt, 'METAL', 0.036, 0.01);
    plate(panel, 0, 0, 0.16, arch(diameter + 0.055, diameter + 0.03), bronze, 'WOOD', 0.024, 0.01);
    for (const s of [-1, 1]) {
      const post = anchor(panel, s * (r + 0.043), 0, 0.19);
      pin(post, 0, r * 0.51, 0, 0.027, r, bronze);
      for (const y of [0.039, r - 0.02, r + 0.039]) pin(post, 0, y, 0, 0.044, 0.04, gilt);
    }
    star(panel, 0, diameter + 0.067, 0.22, 0.089, gilt, 4, 0.49);
  }
  plaque(g, w, foot - 0.006);
}
function pedestal(g, upper) {
  if (upper) {
    const foot = anchor(g);
    foot.scale.z = 0.76;
    lathe(
      foot,
      0,
      0,
      0,
      [
        [0.01, 0.012],
        [0.955, 0.012],
        [0.968, 0.09],
        [0.897, 0.126],
        [0.786, 0.2],
        [0.67, 0.246],
        [0.01, 0.246],
      ],
      bronze,
      'METAL',
      40,
    );
    pin(foot, 0, 0.067, 0, 0.974, 0.064, teal, 'CLOTH', 40);
    pin(foot, 0, 0.241, 0, 0.724, 0.04, plum, 'WOOD', 40);
    for (const [r, y] of [
      [0.968, 0.032],
      [0.965, 0.102],
      [0.838, 0.18],
    ])
      ring(foot, 0, y, 0, r, 0.022, gilt).rotation.x = front;
  } else {
    for (const [y, w, h, d, c, f] of [
      [0.062, 1.94, 0.122, 1.024, plum, 'WOOD'],
      [0.138, 1.915, 0.045, 0.994, gilt, 'METAL'],
      [0.194, 1.84, 0.086, 0.9, teal, 'CLOTH'],
      [0.252, 1.82, 0.052, 0.83, bronze, 'METAL'],
    ])
      box(g, 0, y, 0, w, h, d, c, 0.024, f);
    for (const s of [-1, 1]) {
      const toe = anchor(g, s * 0.819, 0.26, 0.244);
      pin(toe, 0, 0.039, 0, 0.084, 0.077, gilt, 'METAL', 10, 0.068);
      ball(toe, 0, 0.113, 0, 0.057, 0.081, 0.06, gilt);
    }
  }
}

function votive(scene, node, upper, x, z, y, yaw, size) {
  const foot = anchor(scene, x, y, z);
  foot.rotation.y = yaw;
  foot.scale.setScalar(size);
  const dark = shade(foot, 0.08, 0.124, 5.51, upper ? 4.41 : 3.35, 0.035, 0.99);
  dark.renderOrder = -1;
  shade(foot, -0.05, -0.08, 4.34, upper ? 3.31 : 2.67, 0.031, 1);
  // Each stand casts a softer trailing shadow into the pool of candlelight.
  for (const offset of [-0.53, 0, 0.53]) {
    shade(foot, offset, 0.19, 1.89, upper ? 2.34 : 1.97, 0.04, 0.93);
  }
  const base = anchor(foot);
  pedestal(base, upper);
  bake(base);
  const frame = anchor(base, 0, 0.268, 0.11);
  const filled = node.classList.contains('bo-tablet');
  const ready = node.classList.contains('bo-next') && !node.classList.contains('is-shut');
  if (filled || upper) portrait(frame, 1.68, 2.22, 1.48, upper, !filled);
  else niche(frame, 1.68, 2.22, ready);
  const spot = glow(frame, 0, 1.45, -0.31, 3.9, 4.1, '#ffc15a', 0);
  // The tilted frame pivots independently of the foot.
  bake(frame);
  return { node, base, frame, spot, yaw, hover: 0 };
}

// Project the HTML control into the same plane as the inlay. This keeps
// the original keyboard navigation, belief action, and live yield marks.
function faceProjection(width, height) {
  const viewport = new T.Matrix4().makeScale(width / 2, -height / 2, 1).setPosition(width / 2, height / 2, 0);
  const local = new T.Matrix4().makeScale(0.01, -0.01, 1).setPosition(-0.84, 2.22, 0.233);
  const vp = new T.Matrix4(),
    matrix = new T.Matrix4();
  return (camera, items) => {
    vp.copy(viewport).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    for (const item of items) {
      item.frame.updateWorldMatrix(true, false);
      matrix.copy(vp).multiply(item.frame.matrixWorld).multiply(local);
      // Normalize homogeneous coordinates for CSS and flatten only the DOM's
      // z coordinate, leaving the perspective divide intact.
      matrix.multiplyScalar(1 / matrix.elements[15]);
      const m = matrix.elements;
      m[2] = m[6] = m[8] = m[9] = m[11] = m[14] = 0;
      m[10] = 1;
      item.node.style.transform = 'matrix3d(' + m.join(',') + ')';
    }
  };
}

export function shrine(root, materials, sprig, mist) {
  const main = root.querySelector('.bo-main');
  const rect = main.querySelector('.bo-block').getBoundingClientRect();
  const { width, height } = rect;
  if (!width || !height) return null;
  const scene = new T.Scene();
  scene.background = new T.Color('#161020');
  const distance = 16;
  const viewHeight = Math.max(8.1, (12.9 * height) / width);
  const camera = new T.PerspectiveCamera(
    (2 * Math.atan(viewHeight / (2 * distance)) * 180) / Math.PI,
    width / height,
    0.1,
    55,
  );
  const half = (width / height) * viewHeight * 0.5;
  const deck = anchor(scene);
  const pieces = [];
  const project = faceProjection(width, height);
  const top = 0.57;
  const span = Math.min(5.7, half * 0.616);
  dressTable(deck, { half, span, top, materials, sprig, mist });
  bake(deck);
  // Keep a clear strip for the offerings even with the extra belief slots.
  for (const row of main.querySelectorAll('.bo-row')) {
    const upper = !!row.closest('.is-gods');
    const nodes = [...row.querySelectorAll('.bo-ghost,.bo-tablet')];
    const step = upper
      ? Math.min(3.33, (span * 1.84) / nodes.length)
      : Math.min(2.31, (half * 1.225) / nodes.length);
    const size = upper ? Math.min(1.04, step / 2.26) : Math.min(0.913, step / 2.29);
    for (const [j, node] of nodes.entries()) {
      const i = j - (nodes.length - 1) * 0.5;
      const t = (2 * i) / Math.max(1, nodes.length - 1);
      const z = upper ? -2.89 + 0.49 * t * t : 3.05 - 0.417 * t * t;
      const yaw = -(upper ? 0.433 : 0.548) * t;
      const x = step * i;
      pieces.push(votive(scene, node, upper, x, z, upper ? top + 0.014 : 0, yaw, size));
    }
  }
  interior(scene, [0.64, 1, 0.185, -1.26], 3.11, 0.13);
  let travel = 0,
    moving = false,
    previousEntry,
    needsProjection = true;
  return {
    bind(nodes) {
      pieces.forEach((item, i) => {
        if (item.node !== nodes[i]) needsProjection = true;
        item.node = nodes[i];
      });
    },
    update(dt, entry, look, reduced) {
      // Incense continues to drift at rest. Reproject the faces only if a
      // piece, the camera or the underlying controls have actually changed.
      const target = reduced ? 0 : look;
      needsProjection ||= entry !== previousEntry || travel !== target;
      previousEntry = entry;
      const smooth = reduced ? 1 : 1 - Math.exp(-dt * 6);
      travel += (target - travel) * smooth;
      if (Math.abs(target - travel) < 0.001) travel = target;
      moving = travel !== target;
      const angle = 0.554 + (1 - entry) * 0.16;
      camera.position.set(0.66 * travel, 1.14 + distance * Math.sin(angle), distance * Math.cos(angle));
      camera.lookAt(0, 1.14, 0);
      camera.updateMatrixWorld();
      for (const item of pieces) {
        const active = item.node.matches(
          '.bo-tablet:is(:hover,:focus-visible), .bo-next:is(:hover,:focus-within)',
        );
        const goal = active ? 1 : 0;
        needsProjection ||= item.hover !== goal;
        item.hover += (goal - item.hover) * (reduced ? 1 : 1 - Math.exp(-dt * 14));
        if (Math.abs(goal - item.hover) < 0.004) item.hover = goal;
        else moving = true;
        const h = item.hover;
        item.base.rotation.y = -item.yaw * 0.29 * h;
        item.base.position.y = 0.038 * h;
        item.frame.rotation.x = -0.21 - 0.107 * h;
        item.spot.material.opacity = 0.59 * h;
      }
      if (needsProjection) project(camera, pieces);
      needsProjection = false;
    },
    moving: (look) => moving || travel !== look,
    render(renderer) {
      const args = [
        Math.round(rect.left),
        Math.round(innerHeight - rect.bottom),
        Math.round(width),
        Math.round(height),
      ];
      renderer.setViewport(...args);
      renderer.setScissor(...args);
      renderer.setScissorTest(true);
      try {
        renderer.render(scene, camera);
      } finally {
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, innerWidth, innerHeight);
      }
    },
    dispose() {
      scene.traverse((m) => {
        if (m.isMesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
    },
  };
}

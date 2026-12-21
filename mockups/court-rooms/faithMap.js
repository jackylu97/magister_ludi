// The relief sits below the live pressure paths. The game owns chart projection,
// hit targets, pressure, zoom and fog. The pigments only touch explored land.
import { T, anchor, bake, canvas, pin, ball, box } from '../court-of-seven/studio';
import { sunlight, opaque } from '../hermes-table/paint';
import {
  chartGround,
  chartTowns,
  chartPoint,
  chartSeam,
  seenColumnsOf,
  GROUND_LAND,
} from '../../src/ui/caravanChart';

function paintWorld(layer, state, seat) {
  const { map } = state;
  const ground = chartGround(state, seat);
  const towns = chartTowns(state, seat);
  const seam = chartSeam(
    map.width,
    seenColumnsOf(map, ground),
    towns.filter((t) => t.mine).map((t) => t.col),
  );
  const land = new Path2D(layer.querySelector('.sp-land').getAttribute('d'));
  const known = new Path2D(layer.querySelector('#sp-known path').getAttribute('d'));
  const w = map.width + 4,
    h = map.height + 4;
  const density = Math.min(32, Math.floor(3072 / Math.max(w, h)));
  const inks = canvas(w * density, h * density, (p) => {
    p.scale(density, density);
    p.translate(2, 2);
    p.fillStyle = '#16182d';
    p.fillRect(-2, -2, w, h);
    p.clip(known, 'evenodd');
    const sea = p.createLinearGradient(0, 0, w, h);
    sea.addColorStop(0, '#183f79');
    sea.addColorStop(0.5, '#192d68');
    sea.addColorStop(1, '#102058');
    p.fillStyle = sea;
    p.fillRect(-2, -2, w, h);
    p.lineJoin = 'round';
    for (const [width, color] of [
      [1.22, '#428b981f'],
      [0.82, '#779cdd35'],
      [0.38, '#c4e2ed52'],
      [0.26, '#101936'],
    ]) {
      p.lineWidth = width;
      p.strokeStyle = color;
      p.stroke(land);
    }
    p.save();
    p.translate(0, 0.083);
    p.fillStyle = '#996344';
    p.fill(land, 'evenodd');
    p.restore();
    p.clip(land, 'evenodd');
    p.fillStyle = '#234c56';
    p.fillRect(-2, -2, w, h);
    for (const [i, tile] of map.tiles.entries()) {
      if (ground[i] !== GROUND_LAND) continue;
      const { x, y } = chartPoint(map.width, seam, tile.col, tile.row);
      const color =
        {
          desert: '#917252',
          plains: '#6f7c5c',
          grassland: '#386f66',
          snow: '#7787a3',
          tundra: '#586781',
          mountain: '#524068',
        }[tile.terrain] ?? '#526567';
      const pigment = p.createRadialGradient(x, y, 0, x, y, 1.12);
      pigment.addColorStop(0, color + 'a8');
      pigment.addColorStop(1, color + '00');
      p.fillStyle = pigment;
      p.fillRect(x - 1.13, y - 1.13, 2.26, 2.26);
    }
    // Overlapping town washes build up the colour of the prevailing religion.
    for (const town of layer.querySelectorAll('.sp-town')) {
      const color = town.style.getPropertyValue('--star');
      if (!color.startsWith('#')) continue;
      const x = Number(town.style.getPropertyValue('--x')),
        y = Number(town.style.getPropertyValue('--y'));
      const grad = p.createRadialGradient(x, y, 0.1, x, y, 3.15);
      grad.addColorStop(0, color);
      grad.addColorStop(1, color + '00');
      p.globalAlpha = 0.54;
      p.fillStyle = grad;
      p.fillRect(x - 3.2, y - 3.2, 6.4, 6.4);
    }
    p.globalAlpha = 1;
  });
  const scene = new T.Scene();
  scene.background = new T.Color('#16182d');
  opaque(scene, w / 2 - 2, 2 - h / 2, 0, w, h, inks);
  const occupied = new Set(towns.map((t) => t.row * map.width + t.col));
  const models = anchor(scene);
  for (const [i, tile] of map.tiles.entries()) {
    if (ground[i] !== GROUND_LAND || occupied.has(i)) continue;
    const mountain = tile.terrain === 'mountain';
    if (!mountain && ((tile.feature !== 'forest' && tile.feature !== 'jungle') || i % 3 !== 0)) continue;
    const { x, y } = chartPoint(map.width, seam, tile.col, tile.row);
    const g = anchor(models, x, -y, 0.45);
    ball(
      g,
      0.09,
      -0.085,
      -0.39,
      mountain ? 0.45 : 0.32,
      mountain ? 0.22 : 0.138,
      0.021,
      '#214853',
      'FLAT',
      9,
    );
    g.rotation.x = 0.68;
    g.rotation.y = Math.sin(i * 31) * 0.6;
    for (const side of [-1, 1]) {
      const x = 0.145 * side,
        z = side * 0.12;
      const h = 0.44 + (0.28 * ((i * 31 + side * 7) % 29)) / 29;
      if (mountain) {
        pin(g, x, h * 0.5, z, h * 0.49, h, i % 2 ? '#615869' : '#7c6771', 'MATTE', 5, 0.008);
        pin(g, x, h * 0.868, z, h * 0.155, h * 0.29, '#d9d9cb', 'MATTE', 5, 0.009);
      } else {
        box(g, x, 0.077, z, 0.056, 0.18, 0.056, '#765742');
        ball(g, x, h * 0.36, z, 0.157, h * 0.39, 0.136, side === -1 ? '#296654' : '#5c916a', 'GROVE', 8);
      }
    }
  }
  bake(models);
  sunlight(scene, { linearTarget: true });
  return scene;
}

function svgNode(parent, name, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}

// A thread of the source faith's colour with one point of light travelling
// towards the inspected town. The arc lives in chart coordinates at every zoom.
function illuminate(group, trace, origin, town, i, still) {
  if (!origin || !town) return;
  const point = (el, axis) => Number(el.style.getPropertyValue('--' + axis));
  const x = point(origin, 'x'),
    y = point(origin, 'y');
  const dx = point(town, 'x') - x,
    dy = point(town, 'y') - y;
  const length = Math.hypot(dx, dy);
  if (!length) return;
  const bend = Math.min(0.18, 1.65 / length);
  const d = `M${x} ${y} q${dx * 0.5 + dy * bend} ${dy * 0.5 - dx * bend} ${dx} ${dy}`;
  const ink = trace.style.stroke;
  const width = 1.1 + parseFloat(trace.style.strokeWidth) * 0.54;
  const strand = svgNode(group, 'g', { fill: 'none', 'stroke-linecap': 'round' });
  const stroke = (stroke, w, opacity) =>
    svgNode(strand, 'path', { d, stroke, 'stroke-width': w, opacity, 'vector-effect': 'non-scaling-stroke' });
  stroke('#261531', width + 2, 0.56);
  stroke(ink, width + 5, 0.18);
  stroke(ink, width + 0.6, 1);
  stroke('#fff0c6', width * 0.42, 0.85);
  if (still) return;
  const spark = svgNode(strand, 'g', { fill: '#fff9d6' });
  const motion = svgNode(spark, 'animateMotion', {
    path: d,
    dur: Math.min(3.7, 1.6 + length * 0.11) + 's',
    repeatCount: 'indefinite',
    begin: 'indefinite',
  });
  const jewel = svgNode(spark, 'g', { class: 'san-spark' });
  svgNode(jewel, 'circle', { r: 7, fill: ink, opacity: 0.56 });
  svgNode(jewel, 'path', { d: 'M0 -6 Q1 -1 5 0 Q1 1 0 6 Q-1 1 -5 0 Q-1 -1 0 -6' });
  motion.beginElementAt(-0.29 - ((i * 7) % 11) * 0.13);
}

// Traces are indexed once per chart. Looking at a town never recomputes pressure.
function pressureTraces(stage, layer, preview) {
  const incoming = new Map(),
    marks = new Map();
  for (const node of layer.querySelectorAll('.sp-town,.sp-mission'))
    marks.set(node.dataset.town ?? node.dataset.mission, node);
  for (const trace of layer.querySelectorAll('.sp-line')) {
    const { to, source } = trace.dataset;
    if (to === source) continue;
    if (!incoming.has(to)) incoming.set(to, []);
    incoming.get(to).push({ trace, origin: marks.get(source) });
  }
  const threads = svgNode(layer.querySelector('.sp-lines'), 'g', { class: 'san-threads' });
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let current = null;
  function show(next) {
    if (next === current) return;
    for (const { trace, origin } of incoming.get(current) ?? []) {
      trace.classList.remove('is-incoming');
      origin?.classList.remove('is-source');
    }
    threads.replaceChildren();
    current = next;
    preview(next === null ? null : Number(next));
    const flows = (incoming.get(next) ?? []).filter(({ trace }) => !trace.classList.contains('is-off'));
    for (const [i, { trace, origin }] of flows.entries()) {
      illuminate(threads, trace, origin, marks.get(next), i, reduced.matches);
      trace.classList.add('is-incoming');
      origin?.classList.add('is-source');
    }
  }
  const over = (e) => show(e.target.closest('.sp-town')?.dataset.town ?? null);
  const out = (e) => {
    if (!e.target.closest('.sp-town')?.contains(e.relatedTarget)) show(null);
  };
  const keyboard = (e) => {
    if (e.target.matches(':focus-visible')) over(e);
  };
  const listeners = {
    pointerover: over,
    pointerout: out,
    focusin: keyboard,
    focusout: () => show(null),
    pointerleave: () => show(null),
  };
  for (const [type, handler] of Object.entries(listeners)) stage.addEventListener(type, handler);
  return () => {
    show(null);
    threads.remove();
    for (const [type, handler] of Object.entries(listeners)) stage.removeEventListener(type, handler);
  };
}

export function faithMap(draw, preview) {
  const target = new T.WebGLRenderTarget(1, 1, { samples: 2 });
  const camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 18);
  camera.position.z = 8;
  let scene, layer, stage, land, stop, painted;
  const changed = new MutationObserver(draw);
  function release() {
    changed.disconnect();
    stop?.();
    stop = null;
    scene?.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.map?.dispose();
      o.material.dispose();
    });
    if (scene) target.dispose();
    scene = layer = stage = land = painted = null;
  }
  function sync(root, state, seat) {
    const paper = root.querySelector('.sp-land');
    if (paper === land) return;
    release();
    if (!paper) return;
    land = paper;
    stage = paper.closest('.sp-stage');
    layer = paper.closest('.sp-world');
    scene = paintWorld(layer, state, seat);
    stop = pressureTraces(stage, layer, preview);
    changed.observe(layer, { attributeFilter: ['style'] });
    draw();
  }
  // The world is a texture on the scroll. Measure in its own plane so the
  // tilt does not feed back into pan, zoom, or the position of the stars.
  function paint(renderer) {
    if (!scene || !layer.isConnected) return;
    const w = stage.clientWidth,
      h = stage.clientHeight;
    const k = Number(layer.style.getPropertyValue('--k'));
    const dpr = renderer.getPixelRatio();
    const stamp = [w, h, k, dpr, layer.style.transform].join('/');
    if (!w || !h || !k || stamp === painted) return;
    const pos = new DOMMatrixReadOnly(layer.style.transform);
    camera.left = -pos.m41 / k;
    camera.top = pos.m42 / k;
    camera.right = camera.left + w / k;
    camera.bottom = camera.top - h / k;
    camera.updateProjectionMatrix();
    target.setSize(Math.round(w * dpr), Math.round(h * dpr));
    const before = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      painted = stamp;
    } finally {
      renderer.setRenderTarget(before);
    }
  }
  return { sync, paint, release, texture: target.texture };
}

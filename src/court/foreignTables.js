// The diplomacy room shares one renderer with the rest of the courts. The
// controls own layout, selections and keyboard focus. Their rectangles also
// locate the corresponding objects on the desk, including after scrolling.
import {
  T,
  tau,
  anchor,
  bake,
  ball,
  box,
  canvas,
  glow,
  pin,
  ring,
  shape,
  star,
} from '../../mockups/court-of-seven/studio';
import { interior } from '../../mockups/court-rooms/interior';
import { writingKit } from '../../mockups/court-rooms/desk';
import { candle } from '../../mockups/court-rooms/cabinet';
import { leaderPortraitFace, leaderPortraitUrl } from '../ui/leaderPortraits';
import { townModel } from './townModels';

const brass = '#d98734',
  gold = '#ffca66',
  walnut = '#873223',
  ink = '#16152b';
function bounds(el) {
  const b = el.getBoundingClientRect();
  return { x: (b.left + b.right - innerWidth) / 2, y: (innerHeight - b.top - b.bottom) / 2, w: b.width, h: b.height };
}
function print(g, geo, map, z, ground = 'CHART') {
  const mesh = shape(g, geo, new T.MeshBasicMaterial({ map }), 0, 0, z);
  mesh.userData.ground = ground;
  return mesh;
}
function disk(g, z, r, h, color, kind = 'METAL') {
  pin(g, 0, 0, z, r, h, color, kind, 80).rotation.x = Math.PI / 2;
}
function finish(g, width = 3.3, fill = 0.45) {
  interior(bake(g), [0.68, 0.89, 0, 0.8], width, fill);
  return g;
}

// The wind rose and the fine graduations are printed on the dial.
// The concentric bezels, bosses, axle and cords stand proud of that surface.
function windRose() {
  return canvas(1536, 1536, (p, w, h) => {
    p.fillStyle = '#142555';
    p.fillRect(0, 0, w, h);
    p.translate(w / 2, h / 2);
    for (const [r, c] of [
      [725, '#254580'],
      [688, '#1b3470'],
      [524, '#172958'],
      [484, '#233f7d'],
      [308, '#182f63'],
    ]) {
      p.fillStyle = c;
      p.beginPath();
      p.arc(0, 0, r, 0, tau);
      p.fill();
    }
    p.strokeStyle = '#ebb565';
    for (const r of [760, 743, 698, 691, 525, 490, 484, 309, 302, 255, 122]) {
      p.lineWidth = r === 691 || r === 484 ? 4 : 1.6;
      p.beginPath();
      p.arc(0, 0, r, 0, tau);
      p.stroke();
    }
    for (let i = 0; i < 192; i++) {
      p.rotate(tau / 192);
      const major = i % 12 === 0;
      p.fillStyle = '#ffcf80';
      p.fillRect(-1.5, 702, major ? 5 : 2.6, major ? 35 : i % 3 === 0 ? 25 : 13);
      p.fillRect(-1.5, 499, 3, major ? 19 : 5);
      if (!major) continue;
      p.fillStyle = '#dba75e69';
      p.fillRect(-1.5, 260, 3, 418);
      const height = i % 4 === 0 ? 389 : i % 2 === 0 ? 308 : 221;
      for (const side of [-1, 1]) {
        p.fillStyle = side === 1 ? '#505478' : '#988473';
        p.beginPath();
        p.moveTo(0, 0);
        p.lineTo(0, height);
        p.lineTo(30 * side, 97);
        p.fill();
      }
      p.fillStyle = '#f4c475';
      p.beginPath();
      p.moveTo(0, 578);
      p.lineTo(9, 608);
      p.lineTo(0, 637);
      p.lineTo(-9, 608);
      p.fill();
    }
    for (let i = 1; i < 480; i++) {
      const a = i * 2.39996,
        r = 670 * Math.sqrt(i / 480),
        s = i % 13 ? 1.8 : 3.6;
      p.fillStyle = '#ffdf9a94';
      p.fillRect(Math.sin(a) * r, Math.cos(a) * r, s, s);
    }
  });
}
function treatyWheel(parent) {
  const wheel = anchor(parent),
    g = anchor(wheel);
  glow(wheel, 0.05, -0.13, -0.52, 3, 2.94, '#170921', 0.99, false);
  g.rotation.x = -0.42;
  disk(g, -0.086, 1.015, 0.125, '#56202a', 'WOOD');
  disk(g, -0.064, 1.023, 0.028, brass);
  disk(g, -0.022, 1.014, 0.027, walnut, 'WOOD');
  disk(g, -0.003, 1.001, 0.02, brass);
  print(g, new T.CircleGeometry(0.978, 128), windRose(), 0.009, 'CHART');
  ring(g, 0, 0, 0.013, 0.988, 0.017, gold, 'METAL', 128);
  ring(g, 0, 0, 0.016, 0.91, 0.0055, brass, 'METAL', 128);
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32,
      x = Math.sin(a),
      y = Math.cos(a);
    if (i % 4 === 0) {
      const lug = anchor(g, 0.987 * x, 0.987 * y, 0.02);
      lug.rotation.z = -a;
      box(lug, 0, 0, 0, 0.084, 0.111, 0.024, brass, 0.009, 'METAL');
      star(lug, 0, 0, 0.016, 0.041, gold);
      ball(lug, 0, 0, 0.027, 0.018, 0.018, 0.016, i % 8 ? '#ab3227' : '#078487');
    } else ball(g, 0.988 * x, 0.988 * y, 0.031, 0.009, 0.009, 0.009, gold, 'METAL', 10);
  }
  disk(g, 0.024, 0.135, 0.031, brass);
  disk(g, 0.044, 0.12, 0.014, '#191536', 'MATTE');
  star(g, 0, 0, 0.056, 0.105, gold, 8, 0.43);
  ball(g, 0, 0, 0.071, 0.042, 0.042, 0.028, '#ef5627');
  finish(g, 2.45, 0.27);
  return wheel;
}

function portraitSeal(parent, player, draw) {
  const root = anchor(parent),
    seal = anchor(root),
    trim = anchor(seal),
    g = anchor(seal);
  glow(root, 0.18, -0.25, -0.6, 3.9, 3.5, '#0c0526', 0.98, false);
  shape(
    root,
    new T.CircleGeometry(1.12, 56),
    new T.MeshBasicMaterial({ color: '#080d28', transparent: true, opacity: 0.59 }),
    0.104,
    -0.17,
    -0.48,
  );
  disk(g, -0.14, 1.1, 0.24, '#813722', 'WOOD');
  disk(g, -0.19, 1.12, 0.06, brass);
  disk(g, -0.03, 1.1, 0.075, gold);
  disk(g, 0.032, 1.036, 0.08, player.color, 'MATTE');
  ring(g, 0, 0, 0.046, 1.055, 0.029, gold);
  ring(g, 0, 0, 0.078, 0.916, 0.028, gold);
  const url = leaderPortraitUrl(player.leader);
  if (url) {
    const face = leaderPortraitFace(player.leader);
    const tex = new T.TextureLoader().load(url, draw);
    tex.colorSpace = T.SRGBColorSpace;
    const circle = new T.CircleGeometry(0.904, 72);
    const uv = circle.attributes.uv;
    const u = T.MathUtils.clamp(face.x, 0.4, 0.6),
      v = T.MathUtils.clamp(1 - face.y, 0.3, 0.7);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u + 0.8 * (uv.getX(i) - 0.5), v + 0.6 * (uv.getY(i) - 0.5));
    print(g, circle, tex, 0.082);
  }
  // A sunburst marks the court being read, independent of hover.
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32;
    const ray = anchor(trim, Math.sin(a) * 1.11, Math.cos(a) * 1.11, -0.1);
    ray.rotation.z = -a;
    star(ray, 0, 0, 0, i % 4 ? 0.156 : 0.274, gold, 4, 0.41);
  }
  ring(trim, 0, 0, 0, 1.12, 0.045, gold);
  finish(trim, 8);
  finish(g, 4, 0.83);
  return { root, seal, trim, url };
}

const threads = { war: '#ff6447', alliance: '#ffcc58', friends: '#59ffcb', truce: '#d8abff' };
function cord(parent, kind) {
  const root = anchor(parent);
  const color = new T.MeshBasicMaterial({ color: threads[kind], transparent: true });
  const shade = new T.MeshBasicMaterial({ color: '#0b0924', transparent: true, opacity: 0.69 });
  const count = kind === 'truce' ? 24 : 1;
  const edges = kind === 'war' ? [-0.84, 0.84] : [0];
  // Shared transforms run from the centre of one seal to the next.
  const groups = new T.Group();
  for (let i = 0; i < count; i++) {
    const y = (i + 0.5) / count - 0.5;
    const length = count === 1 ? 1 : 0.59 / count;
    for (const x of edges) box(groups, x, y, 0, edges.length === 2 ? 1 : 2, length, 0.4, gold);
  }
  const geometry = bake(groups).children[0].geometry;
  shape(root, geometry, shade, 0, -0.003, -0.6).scale.x = 1.65;
  shape(root, geometry, color, 0, 0, 0);
  return { root, color, shade, kind };
}

// A pair of stepped walnut frames, with the clerk's register bound on
// the right. The text stays on the page so it can scroll independently.
function frame(parent) {
  const g = anchor(parent);
  box(g, 0.008, -0.016, -0.058, 1.042, 1.035, 0.044, '#260f1b', 0.012, 'WOOD');
  box(g, 0, 0, -0.034, 1.043, 1.031, 0.03, walnut, 0.008, 'WOOD');
  box(g, 0, 0, -0.019, 1.031, 1.024, 0.016, brass, 0.004, 'METAL');
  box(g, 0, 0, -0.01, 1.024, 1.019, 0.015, '#592028', 0.005, 'WOOD');
  for (const x of [-0.5, 0.5])
    for (const y of [-0.5, 0.5]) {
      const boss = anchor(g, x, y, 0);
      boss.rotation.z = Math.PI / 4;
      box(boss, 0, 0, 0, 0.034, 0.029, 0.021, gold, 0.004, 'METAL');
      ball(boss, 0, 0, 0.01, 0.01, 0.008, 0.007, '#bc451e');
    }
  return finish(g, 3.8, 0.61);
}

// An inset blue niche behind each model, with a different sky above the
// selected town. The arch is open at the foot so the model casts onto the sill.
function vault(sun) {
  return canvas(768, 560, (p, w, h) => {
    p.fillStyle = '#211931';
    p.fillRect(0, 0, w, h);
    p.translate(w / 2, 0);
    const arch = (width, y, color) => {
      p.fillStyle = color;
      p.beginPath();
      p.moveTo(-width, h);
      p.lineTo(-width, 350);
      p.bezierCurveTo(-width, 130, -width * 0.49, 86, 0, y);
      p.bezierCurveTo(width * 0.49, 86, width, 130, width, 350);
      p.lineTo(width, h);
      p.fill();
    };
    arch(351, 12, '#ab713e');
    arch(345, 18, '#17203a');
    arch(333, 33, '#e7a953');
    arch(327, 40, sun ? '#b4442b' : '#1a3470');
    p.strokeStyle = sun ? '#ffd57e9e' : '#83a4ef6c';
    p.lineWidth = 2;
    for (let i = -16; i <= 16; i++) {
      const a = i * 0.073;
      p.beginPath();
      p.moveTo(0, 510);
      p.lineTo(315 * Math.sin(a), 510 - 385 * Math.cos(a));
      p.stroke();
    }
    p.fillStyle = sun ? '#ffb742' : '#325e9a';
    p.beginPath();
    p.arc(0, 403, 213, 0, tau);
    p.fill();
    for (let i = -7; i <= 7; i++) {
      const a = i * 0.19;
      p.translate(0, 403);
      p.rotate(a);
      const y = -249;
      p.fillStyle = '#ffda88';
      p.beginPath();
      p.moveTo(0, y - 14);
      p.lineTo(5, y);
      p.lineTo(0, y + 14);
      p.lineTo(-5, y);
      p.fill();
      p.rotate(-a);
      p.translate(0, -403);
    }
    for (const side of [-1, 1]) {
      p.fillStyle = '#d9a450';
      p.translate(300 * side, 77);
      for (let i = 0; i < 8; i++) {
        p.rotate(tau / 8);
        p.beginPath();
        p.moveTo(-6, 0);
        p.lineTo(0, -39);
        p.lineTo(6, 0);
        p.fill();
      }
      p.translate(-300 * side, -77);
    }
  });
}

function alcove(parent, sky) {
  const g = anchor(parent);
  print(g, new T.PlaneGeometry(1, 1), sky, -0.39);
  box(g, 0, -0.429, -0.22, 1, 0.142, 0.74, '#994329', 0, 'WOOD').rotation.x = 0.1;
  box(g, 0, -0.47, 0.16, 1, 0.061, 0.066, walnut, 0.009, 'WOOD');
  box(g, 0, -0.447, 0.201, 1, 0.012, 0.011, gold, 0.003, 'METAL');
  for (const x of [-0.485, 0.485]) {
    box(g, x, 0.02, -0.2, 0.03, 0.96, 0.34, '#782d26', 0.012, 'WOOD');
    box(g, x, 0.02, -0.022, 0.009, 0.965, 0.01, brass, 0.003, 'METAL');
    for (const y of [-0.389, 0.427]) box(g, x, y, -0.018, 0.03, 0.034, 0.038, brass, 0.004, 'METAL');
  }
  glow(g, 0.041, -0.348, 0.25, 1.08, 0.36, '#150820', 1, false);
  glow(g, 0.064, -0.388, 0.26, 0.91, 0.23, '#12071f', 0.94, false);
  return finish(g, 2.65, 0.6);
}

function furniture(parent, wood) {
  const surface = anchor(parent);
  print(surface, new T.PlaneGeometry(1, 1), wood, 0, 'WOOD');
  finish(surface, 2, 0.36);
  const graph = anchor(parent),
    wheel = treatyWheel(graph);
  const quill = anchor(parent);
  writingKit(quill, 0, 0, 1);
  finish(quill);
  const lamp = anchor(parent);
  candle(lamp, 0, 0, 0.69);
  candle(lamp, 0.49, 0.25, 0.27);
  lamp.rotation.x = 1;
  finish(lamp, 9);
  const register = frame(parent),
    cabinet = frame(parent);
  function place(obj, target, z) {
    obj.visible = !!target;
    if (!target) return;
    const { x, y, w, h } = bounds(target);
    obj.position.set(x, y, z);
    obj.scale.set(w, h, w);
  }
  return {
    graph,
    layout(page, map) {
      surface.position.z = -760;
      surface.scale.set(innerWidth, innerHeight, 1);
      place(register, page.querySelector('.fc-detail'), -140);
      place(cabinet, page.querySelector('.fc-register'), -470);
      graph.visible = !!map;
      const empty = page.querySelector('.fc-no-towns');
      lamp.visible = quill.visible = Boolean(map || empty);
      if (empty) {
        const { x, y, w, h } = bounds(empty);
        const size = Math.min(105, innerHeight * 0.14);
        lamp.position.set(x - w / 2 - size * 1.17, y + h / 3, -195);
        lamp.scale.setScalar(1.26 * size);
        quill.position.set(x + w / 2 + size * 0.58, y - h * 0.75, -191);
        quill.rotation.z = 1;
        quill.scale.setScalar(size);
      }
      if (!map) return;
      quill.rotation.z = 1.43;
      const { x, y, w, h } = map;
      wheel.position.set(x, y + h * 0.04, -355);
      wheel.scale.set(w * 0.483, h * 0.523, Math.min(w, h) * 0.53);
      const size = Math.min(w, h);
      quill.position.set(x - w * 0.479, y - h * 0.422, -250);
      quill.scale.setScalar(size * 0.115);
      lamp.position.set(x - w * 0.462, y + h * 0.379, -260);
      lamp.scale.setScalar(size * 0.135);
    },
  };
}

// UI pixels in local space. The room shader works in world units of 100px.
function layer() {
  const scene = new T.Scene(),
    root = anchor(scene);
  root.scale.setScalar(0.01);
  return { scene, root };
}
function selected(node) {
  return node.getAttribute('aria-pressed') === 'true';
}
function approach(model, target, dt) {
  const k = dt === 1 ? 1 : 1 - Math.exp(-dt * 11);
  const y = model.userData.hover ?? 0;
  return (model.userData.hover = y + (Number(target) - y) * k);
}
export function foreignTables(body, wood, draw) {
  const desk = layer(),
    shelf = layer(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 90);
  camera.position.z = 40;
  const room = furniture(desk.root, wood);
  const seals = new Map(),
    miniatures = new Map(),
    cords = [],
    niches = [];
  let skies,
    page,
    chart,
    entries,
    shelves,
    people = [],
    lines = [],
    towns = [];
  for (const event of ['scroll', 'pointerover', 'pointerout', 'focusin', 'focusout'])
    body.addEventListener(event, draw, true);

  function sync(next, state) {
    page = next;
    chart = page.querySelector('.fc-map');
    shelves = page.querySelector('.fc-shelves');
    entries = page.querySelector('.fc-towns:not(.is-list) .fc-entries');
    for (const seal of seals.values()) seal.root.visible = false;
    for (const cord of cords) cord.root.visible = false;
    for (const model of miniatures.values()) model.visible = false;
    niches.forEach((niche) => {
      niche.visible = false;
    });
    people = Array.from(page.querySelectorAll('.fc-pin'), (node) => {
      const player = state.players[Number(node.dataset.focus.slice(4))];
      const key = player.id + '-' + player.leader + '-' + player.color;
      if (!seals.has(key)) seals.set(key, portraitSeal(room.graph, player, draw));
      const model = seals.get(key);
      model.root.visible = true;
      node.classList.toggle('has-portrait', !!model.url);
      return { node, model, face: node.querySelector('.fc-face') };
    });
    lines = Array.from(page.querySelectorAll('.fc-lines line'), (node) => {
      const kind = node.dataset.kind;
      let thread = cords.find((c) => c.kind === kind && !c.root.visible);
      if (!thread) {
        thread = cord(room.graph, kind);
        cords.push(thread);
      }
      thread.root.visible = true;
      return { thread, node };
    });
    towns = Array.from(entries?.querySelectorAll('.fc-town') ?? [], (node, i) => {
      skies ??= [vault(false), vault(true)];
      const id = node.dataset.model;
      if (!miniatures.has(id)) miniatures.set(id, townModel(shelf.root, id));
      const model = miniatures.get(id);
      // Reuse one pair of backdrops per occupied bay across selections.
      const slot = 2 * i + Number(selected(node));
      const niche = (niches[slot] ??= alcove(shelf.root, skies[Number(selected(node))]));
      return { node, model, niche, art: node.querySelector('.fc-town-art') };
    });
  }

  function wheelLayout(map, look, dt) {
    const filtering = !!page.querySelector('.fc-key-item[aria-pressed=true]');
    for (const { thread, node } of lines) {
      const { root, color, shade } = thread;
      const near = filtering || node.classList.contains('is-near');
      const muted = node.classList.contains('is-muted');
      const dx = ((node.x2.baseVal.value - node.x1.baseVal.value) * map.w) / 1000;
      const dy = ((node.y1.baseVal.value - node.y2.baseVal.value) * map.h) / 1000;
      root.position.set(
        map.x + (node.x1.baseVal.value / 1000 - 0.5) * map.w + dx / 2,
        map.y + (0.5 - node.y1.baseVal.value / 1000) * map.h + dy / 2,
        near ? -76 : -83,
      );
      root.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
      root.scale.set((near ? 2.55 : 1.65) * Math.max(1, map.w / 830), Math.hypot(dx, dy), 2);
      color.opacity = muted ? 0.04 : near ? 1 : 0.69;
      shade.opacity = muted ? 0.04 : 0.62;
    }
    for (const { model, node, face } of people) {
      const { root, seal, trim } = model;
      const { x, y, w } = bounds(face);
      const hot = approach(root, node.matches(':hover,:focus-visible'), dt);
      root.position.set(x, y + hot * 5, 0);
      root.scale.setScalar(w * (selected(node) ? 0.557 : 0.515) + hot * 3);
      seal.rotation.set(-0.295 + look.y * 0.08, look.x * 0.18, -hot * 0.039);
      trim.visible = selected(node);
    }
  }
  function displayTowns(r, look, dt) {
    const clip = entries.getBoundingClientRect();
    let first = 0,
      last = 0;
    for (const [i, { node, model, niche, art }] of towns.entries()) {
      const b = node.getBoundingClientRect();
      if (b.top + b.height / 2 >= clip.top && b.bottom - b.height / 2 < clip.bottom) {
        first ||= i + 1;
        last = i + 1;
      }
      niche.visible = model.visible = b.bottom > clip.top && b.top < clip.bottom;
      if (!model.visible) continue;
      const { x, y, w, h } = bounds(art);
      const active = selected(node);
      const hot = approach(model, node.matches(':hover,:focus-visible'), dt);
      niche.scale.set(w, h, Math.min(w, h));
      niche.position.set(x, y, -Math.max(240, w * 0.7));
      const size = Math.min(h * 0.413, w * 0.399);
      model.scale.setScalar(size * (1 + (active ? 0.018 : 0) + hot * 0.026));
      model.position.set(x, y - h * 0.453 + size * 0.52 + hot * 2, 0);
      model.rotation.set(0.342 + 0.035 * look.y, -0.21 + 0.16 * look.x + hot * 0.53, 0);
    }
    if (shelves) {
      const label = shelves.querySelector('span');
      const text = 'Towns ' + first + '–' + last + ' of ' + towns.length;
      if (label.textContent !== text) label.textContent = text;
      const start = entries.scrollTop < 1,
        end = entries.scrollTop >= entries.scrollHeight - entries.clientHeight - 1;
      if (shelves.firstElementChild.disabled !== start) shelves.firstElementChild.disabled = start;
      if (shelves.lastElementChild.disabled !== end) shelves.lastElementChild.disabled = end;
    }
    r.autoClear = false;
    r.setScissor(clip.left, innerHeight - clip.bottom, clip.width, clip.height);
    r.setScissorTest(true);
    r.clearDepth();
    r.render(shelf.scene, camera);
    r.setScissorTest(false);
    r.autoClear = true;
  }
  function render(r, look, dt) {
    const wide = innerWidth > 860 && innerHeight > 510;
    // Keep the class on the stable parent so the right layout is already
    // active when the UI restores scroll positions after replacing a page.
    body.classList.toggle('fc-models', wide);
    if (!wide) return false;
    camera.left = -innerWidth * 0.005;
    camera.right = -camera.left;
    camera.top = innerHeight * 0.005;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    const map = chart && bounds(chart);
    room.layout(page, map);
    if (map) wheelLayout(map, look, dt);
    r.setScissorTest(false);
    r.autoClear = true;
    r.render(desk.scene, camera);
    if (towns.length) displayTowns(r, look, dt);
    return true;
  }
  return { render, sync };
}

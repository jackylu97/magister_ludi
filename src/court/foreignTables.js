// The diplomacy room shares one renderer with the rest of the courts. The
// controls own layout, selections and keyboard focus. Their rectangles also
// locate the corresponding objects on the desk, including after scrolling.
import { T, tau, anchor, bake, ball, box, canvas, glow, shape } from '../../mockups/court-of-seven/studio';
import { interior } from '../../mockups/court-rooms/interior';
import { writingKit } from '../../mockups/court-rooms/desk';
import { candle } from '../../mockups/court-rooms/cabinet';
import { treatyDesk } from './treatyDesk';
import { leaderPiece, arrangePiece, cord } from './treatyTable';
import { townModel } from './townModels';

const brass = '#d98734',
  gold = '#ffca66',
  walnut = '#873223';
function bounds(el) {
  const b = el.getBoundingClientRect();
  return { x: (b.left + b.right - innerWidth) / 2, y: (innerHeight - b.top - b.bottom) / 2, w: b.width, h: b.height };
}
function print(g, geo, map, z, ground = 'CHART') {
  const mesh = shape(g, geo, new T.MeshBasicMaterial({ map }), 0, 0, z);
  mesh.userData.ground = ground;
  return mesh;
}
function finish(g, width = 3.3, fill = 0.45) {
  interior(bake(g), [0.68, 0.89, 0, 0.8], width, fill);
  return g;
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
  // Match the scale of the Cabinet's painted wood before fitting it to the window.
  const timber = new T.PlaneGeometry(24, 16);
  print(surface, timber, wood, 0, 'WOOD');
  finish(surface, 2, 0.36);
  const graph = anchor(parent);
  const quill = anchor(parent);
  writingKit(quill, 0, 0, 1);
  finish(quill);
  const lamp = anchor(parent);
  candle(lamp, 0, 0, 0.69);
  candle(lamp, 0.49, 0.25, 0.27);
  lamp.rotation.x = 1;
  finish(lamp, 9);
  let desk;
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
    mark(point) {
      desk.mark(point);
    },
    layout(page, map, look) {
      surface.position.z = -760;
      surface.scale.set(innerWidth / timber.parameters.width, innerHeight / timber.parameters.height, 1);
      place(register, page.querySelector('.fc-detail'), -140);
      place(cabinet, page.querySelector('.fc-register'), -470);
      graph.visible = !!map;
      const empty = page.querySelector('.fc-no-towns');
      lamp.visible = quill.visible = Boolean(map || empty);
      if (empty) {
        const { x, y, w, h } = bounds(empty);
        const size = Math.min(105, innerHeight * 0.14);
        lamp.rotation.set(1, 0, 0);
        lamp.position.set(x - w / 2 - size * 1.17, y + h / 3, -195);
        lamp.scale.setScalar(1.26 * size);
        quill.position.set(x + w / 2 + size * 0.58, y - h * 0.75, -191);
        quill.rotation.z = 1;
        quill.scale.setScalar(size);
      }
      if (!map) return;
      desk ??= treatyDesk(graph, lamp, quill);
      const rail = page.querySelector('.fc-detail').getBoundingClientRect();
      const width = rail.width ? rail.left - 19 : innerWidth;
      const top = innerHeight / 2 - page.getBoundingClientRect().top;
      desk.layout(
        width,
        top,
        bounds(page.querySelector('.fc-key')),
        bounds(page.querySelector('.fc-chart .fc-caption')),
        look,
      );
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
  const pieces = new Map(),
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
    for (const piece of pieces.values()) piece.root.visible = false;
    for (const cord of cords) cord.root.visible = false;
    for (const model of miniatures.values()) model.visible = false;
    niches.forEach((niche) => {
      niche.visible = false;
    });
    people = Array.from(page.querySelectorAll('.fc-pin'), (node) => {
      const player = state.players[Number(node.dataset.focus.slice(4))];
      const key = player.id + '-' + player.leader + '-' + player.color;
      if (!pieces.has(key)) pieces.set(key, leaderPiece(room.graph, player, draw));
      const model = pieces.get(key);
      model.root.visible = true;
      node.classList.toggle('has-portrait', model.hasPortrait);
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
      return { thread, node, from: Number(node.dataset.from), to: Number(node.dataset.to) };
    });
    towns = Array.from(entries?.querySelectorAll('.fc-town') ?? [], (node, i) => {
      skies ??= [vault(false), vault(true)];
      const id = node.dataset.model;
      const key = node.dataset.focus + '-' + id;
      if (!miniatures.has(key)) miniatures.set(key, townModel(shelf.root, id));
      const model = miniatures.get(key);
      // Reuse one pair of backdrops per occupied bay across selections.
      const slot = 2 * i + Number(selected(node));
      const niche = (niches[slot] ??= alcove(shelf.root, skies[Number(selected(node))]));
      return { node, model, niche, art: node.querySelector('.fc-town-art') };
    });
  }

  function displayRelations(map, look, dt) {
    const anchors = people.map(({ model, node, face }) => {
      const hot = approach(model.root, node.matches(':hover,:focus-visible'), dt);
      return arrangePiece(model, bounds(face), map.x, selected(node), hot, look);
    });
    const focus = people.findIndex(({ node }) => selected(node));
    room.mark(chart.parentElement.classList.contains('is-focused') ? anchors[focus] : null);
    const highlight = lines.some(({ node }) => node.classList.contains('is-near'));
    for (const { thread, node, from, to } of lines) {
      const near = node.classList.contains('is-near');
      thread.place(anchors[from], anchors[to], near, highlight && !near);
    }
  }
  function displayTowns(r, look, dt) {
    // Measure actual overflow. A short screen can need paging with only
    // four towns, and additional shelves remain reachable at any count.
    if (shelves) {
      const clipped = entries.scrollHeight > entries.clientHeight + 1;
      if (shelves.hidden === clipped) shelves.hidden = !clipped;
    }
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
    if (shelves && !shelves.hidden) {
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
    room.layout(page, map, look);
    if (map) displayRelations(map, look, dt);
    r.setScissorTest(false);
    r.autoClear = true;
    r.render(desk.scene, camera);
    if (towns.length) displayTowns(r, look, dt);
    return true;
  }
  return { render, sync };
}

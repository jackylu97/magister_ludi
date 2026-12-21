import { T, anchor, vec } from '../court-of-seven/studio';
import { prepareLettering } from '../court-of-seven/lettering';
import { Clack } from '../../src/render3d/clack';
import { loggia } from '../hermes-table/loggia';
import { sunlight, preparePaint } from '../hermes-table/paint';
import { interior } from './interior';
import { reliquary } from './reliquary';
import { trade } from './trade';
import { orders } from './orders';
import { faith } from './faith';
import { standings } from './standings';
import { diplomacy } from './diplomacy';

const roomsByName = { reliquary, trade, orders, faith, standings, diplomacy };
// Load the full-screen studies only when visiting one of their pages.
const studies = {
  research: () => import('./observatory'),
  compendium: () => import('./library'),
  drafts: () => import('./drafts'),
  ledger: () => import('./accounts'),
  census: () => import('./accounts'),
  war: () => import('./dispatches'),
  leader: () => import('./dispatches'),
  payouts: () => import('./payouts'),
  work: () => import('./work'),
};
for (const key of ['title', 'setup', 'leaders', 'victory', 'chronicle', ...Object.keys(studies)]) {
  roomsByName[key] = (context) => {
    const section = document.getElementById(key);
    let page;
    return {
      ownsCanvas: true,
      canvasLabel: 'Magister Ludi',
      subtitle: '',
      async show() {
        if (!page) {
          const { createPage } = await import('./pages');
          const build = (await studies[key]?.())?.[key];
          if (section.hidden) return;
          page ??= createPage(key, section, context, build);
        }
        page.show?.();
        context.draw();
      },
      hide: () => page?.hide?.(),
      isStill: () => !page?.render || page.isStill?.(),
      update() {},
      afterRender: (renderer) => page?.render?.(renderer, reduce.matches ? 0 : elapsed, look),
    };
  };
}

const $ = (s) => document.querySelector(s);
const canvas = $('#chamber');
// Board overlays draw over the Wonder ribbon. Other rooms keep an opaque ground.
const render = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
render.setClearAlpha(1);
const camera = new T.PerspectiveCamera(24, 1.6, 0.5, 90);
const reduce = matchMedia('(prefers-reduced-motion:reduce)');
await Promise.all([preparePaint(), prepareLettering()]);
const clack = new Clack();
addEventListener('pointerdown', () => clack.arm());
addEventListener('keydown', () => clack.arm());
const play = () => clack.play();

const reader = $('#reading');
function read(title, lines) {
  play();
  $('#reading-title').textContent = title;
  $('#reading-body').replaceChildren(
    ...lines.filter(Boolean).map((line) => {
      if (line instanceof Node) return line;
      const p = document.createElement('p');
      p.textContent = line;
      return p;
    }),
  );
  reader.showModal();
}
reader.addEventListener('click', (e) => {
  if (e.target === reader) reader.close();
});
const rooms = {},
  mouse = new T.Vector2(),
  look = new T.Vector2();
let name,
  active,
  elapsed = 0,
  last = 0,
  enter = 0,
  dirty = true,
  compact = false;
const draw = () => {
  dirty = true;
};
// A draft leaves its room visible and keeps the private turn alive.
let hand;
async function presentDraft(options) {
  const room = active;
  const { openDraft } = await import('./drafts');
  if (room !== active || hand) return;
  hand = openDraft(options, () => {
    hand = null;
    draw();
  }, play);
  draw();
}
let legacy;
let audience;
function reviewWar(turn, target) {
  audience = { turn, target };
  location.hash = 'diplomacy';
}
function openLegacy(turn, person) {
  legacy = { turn, person };
  location.hash = '#reliquary';
}
// Keep the exact Council position while reading a yield and its census.
let accounts;
function openLedger(state, seat, voice) {
  accounts = { state, seat, voice };
  location.hash = '#ledger';
}
function open() {
  const tab = location.hash.slice(1);
  const key = Object.hasOwn(roomsByName, tab) ? tab : 'reliquary';
  if (name === key) return;
  if (key !== 'ledger' && key !== 'census') accounts = undefined;
  hand?.close();
  reader.close();
  if (active) {
    active.root.visible = false;
    active.targets.hidden = true;
    active.footer.hidden = true;
    active.hide?.();
    play();
  }
  name = key;
  if (!rooms[key]) {
    const scene = new T.Scene();
    scene.background = new T.Color(key === 'trade' ? '#23335e' : '#201428');
    const root = anchor(scene),
      targets = document.createElement('div'),
      footer = $('#' + key);
    $('#targets').append(targets);
    const controls = [];
    // The painting and click targets use the same physical coordinates.
    function button(parent, x, y, z, w, h, label, onClick) {
      const b = document.createElement('button');
      b.ariaLabel = label;
      b.onclick = onClick;
      targets.append(b);
      controls.push(() => {
        const a = parent.localToWorld(vec(x - w / 2, y + h / 2, z)).project(camera);
        const d = parent.localToWorld(vec(x + w / 2, y - h / 2, z)).project(camera);
        const newStyle =
          'left:' +
          Math.round(((1 + a.x) * innerWidth) / 2) +
          'px;top:' +
          Math.round(((1 - a.y) * innerHeight) / 2) +
          'px;width:' +
          Math.max(1, Math.round(((d.x - a.x) * innerWidth) / 2)) +
          'px;height:' +
          Math.max(1, Math.round(((a.y - d.y) * innerHeight) / 2)) +
          'px';
        if (b.dataset.bounds !== newStyle) {
          b.dataset.bounds = newStyle;
          b.style.cssText = newStyle;
        }
      });
      return b;
    }
    const panel = roomsByName[key]({
      root, button, play, draw, read, $, openLegacy, presentDraft, openLedger, reviewWar, accounts: () => accounts,
    });
    const ambient = key === 'trade' && !panel.ownsCanvas ? loggia(scene, {}, render) : null;
    if (key === 'reliquary') interior(scene, [0.66, 1, 0.24, -1.26], 3.57, 0.14);
    else sunlight(scene);
    rooms[key] = { ...panel, scene, ambient, root, targets, controls, footer };
  }
  active = rooms[key];
  canvas.ariaLabel =
    active.canvasLabel ??
    (key === 'orders'
      ? 'Orders and Doctrines on the Council table'
      : key === 'reliquary'
        ? 'The Magister’s tarot in a candlelit library'
        : active.ownsCanvas
          ? 'The map and route book on the Magister’s desk'
          : 'A table in the court overlooking the sea');
  active.root.visible = true;
  active.targets.hidden = active.footer.hidden = false;
  document.body.dataset.room = key;
  document.title =
    key === 'title' ? 'Magister Ludi · a game for the ages' : 'Rooms of the Court · Magister Ludi';

  if (active.footer.classList.contains('court-page')) $('h1').textContent = 'Magister Ludi';
  else if (key === 'standings') $('h1').textContent = 'Standings';
  else if (key === 'diplomacy') $('h1').textContent = 'Diplomacy';
  else if (key === 'faith') $('h1').textContent = 'Faith';
  else if (key === 'orders') $('h1').innerHTML = 'Orders &amp; <em>Doctrines</em>';
  else if (active.ownsCanvas) $('h1').innerHTML = 'Caravans &amp; <em>Roads</em>';
  else $('h1').textContent = key === 'trade' ? 'Caravans and Roads' : 'The Reliquary';
  $('#subtitle').textContent = active.subtitle;
  active.show?.(key === 'diplomacy' ? audience : legacy);
  audience = undefined;
  legacy = undefined;
  for (const a of document.querySelectorAll('nav a'))
    a.setAttribute('aria-current', a.hash === '#' + key ? 'page' : 'false');
  enter = elapsed;
  resize();
}
function resize() {
  const aspect = innerWidth / innerHeight;
  compact = aspect < 1.15 || (innerWidth <= 870 && innerHeight > 560);
  camera.aspect = aspect;
  camera.fov = (2 * Math.atan(0.203 * Math.max(1, 1.51 / aspect)) * 180) / Math.PI;
  camera.clearViewOffset();
  if (compact)
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      0,
      innerHeight * (aspect < 0.95 ? 0.12 : 0.07),
      innerWidth,
      innerHeight,
    );
  active.resize?.(camera);
  camera.updateProjectionMatrix();
  render.setPixelRatio(Math.min(1.5, devicePixelRatio));
  render.setSize(innerWidth, innerHeight, false);
  draw();
}
function frame(now) {
  requestAnimationFrame(frame);
  const delta = (now - last) / 1000;
  if (!dirty && (reduce.matches || delta < 0.032 || active.isStill?.())) return;
  dirty = false;
  last = now;
  const dt = Math.min(0.08, delta);
  elapsed += dt;
  const progress = reduce.matches ? 1 : T.MathUtils.smootherstep(elapsed - enter, 0, 0.72);
  if (!active.ownsCanvas || active.footer.classList.contains('court-page')) {
    if (reduce.matches) look.set(0, 0);
    else look.lerp(mouse, 1 - Math.exp(-dt * 4));
    camera.position.set(0.71 * look.x, 9.55 + 0.14 * look.y, 22);
    camera.lookAt(0, 2.386, 0);
    camera.updateMatrixWorld();
    if (active.ambient) {
      active.root.position.y = -0.96 * (1 - progress);
      active.root.rotation.x = -(1 - progress) * 0.41;
      active.ambient(reduce.matches ? 0 : elapsed, 1);
    }
  }
  active.update(reduce.matches ? 0 : elapsed, reduce.matches ? 1 : dt, progress);
  if (!active.ownsCanvas) render.render(active.scene, camera);
  active.afterRender?.(render, camera);
  for (const position of active.controls) position();
  $('#loading').hidden = true;
  document.body.dataset.ready = 'yes';
}
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse')
    mouse.set((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight);
});
addEventListener('keydown', (e) => {
  if (hand || !active.step || reader.open || e.target.tagName === 'SELECT' || e.altKey || e.ctrlKey || e.metaKey)
    return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    active.step(e.key === 'ArrowRight' ? 1 : -1);
  }
});
addEventListener('resize', resize);
addEventListener('hashchange', open);
reduce.addEventListener('change', draw);
// With reduced motion the canvas only redraws on demand. Fonts can shift its anchors.
document.fonts.addEventListener('loadingdone', draw);
open();
requestAnimationFrame(frame);

import { T, anchor, vec } from '../court-of-seven/studio';
import { Clack } from '../../src/render3d/clack';
import { loggia } from '../hermes-table/loggia';
import { sunlight, finish } from '../hermes-table/paint';
import { reliquary } from './reliquary';
import { trade } from './trade';

const $ = (s) => document.querySelector(s);
const canvas = $('#chamber');
const render = new T.WebGLRenderer({ canvas, antialias: true });
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(24, 1.6, 0.5, 90);
scene.background = new T.Color('#23335e');
const reduce = matchMedia('(prefers-reduced-motion:reduce)');
const ambient = loggia(scene, {}, render);
sunlight(scene);
finish();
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
function open() {
  const key = location.hash === '#trade' ? 'trade' : 'reliquary';
  if (name === key) return;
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
    const panel = (key === 'trade' ? trade : reliquary)({ root, button, play, draw, read, $ });
    sunlight(root);
    rooms[key] = { ...panel, root, targets, controls, footer };
  }
  active = rooms[key];
  active.root.visible = true;
  active.targets.hidden = active.footer.hidden = false;
  document.body.dataset.room = key;
  active.show?.();
  $('h1').textContent = key === 'trade' ? 'Caravans and Roads' : 'The Reliquary';
  $('#subtitle').textContent = active.subtitle;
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
  camera.updateProjectionMatrix();
  render.setPixelRatio(Math.min(1.5, devicePixelRatio));
  render.setSize(innerWidth, innerHeight, false);
  draw();
}
function frame(now) {
  requestAnimationFrame(frame);
  const delta = (now - last) / 1000;
  if (!dirty && (reduce.matches || delta < 0.032)) return;
  dirty = false;
  last = now;
  const dt = Math.min(0.08, delta);
  elapsed += dt;
  if (reduce.matches) look.set(0, 0);
  else look.lerp(mouse, 1 - Math.exp(-dt * 4));
  camera.position.set(0.71 * look.x, 9.55 + 0.14 * look.y, 22);
  camera.lookAt(0, 2.386, 0);
  camera.updateMatrixWorld();
  const progress = reduce.matches ? 1 : T.MathUtils.smootherstep(elapsed - enter, 0, 0.72);
  active.root.position.y = -0.96 * (1 - progress);
  active.root.rotation.x = -(1 - progress) * 0.41;
  ambient(reduce.matches ? 0 : elapsed, 1);
  active.update(reduce.matches ? 0 : elapsed, reduce.matches ? 1 : dt, progress);
  render.render(scene, camera);
  active.afterRender?.(render);
  for (const position of active.controls) position();
  $('#loading').hidden = true;
  document.body.dataset.ready = 'yes';
}
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse')
    mouse.set((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight);
});
addEventListener('keydown', (e) => {
  if (!active.step || reader.open || e.target.tagName === 'SELECT' || e.altKey || e.ctrlKey || e.metaKey)
    return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    active.step(e.key === 'ArrowRight' ? 1 : -1);
  }
});
addEventListener('resize', resize);
addEventListener('hashchange', open);
reduce.addEventListener('change', draw);
open();
requestAnimationFrame(frame);

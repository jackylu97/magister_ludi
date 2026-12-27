// One transparent WebGL surface follows the frontmost game sheet. Sheets keep
// their own controllers, modal ownership, focus restoration and command paths.
import { Clack } from '../render3d/clack';
import { T } from '../../mockups/court-of-seven/studio';
import { prepareLettering } from '../../mockups/court-of-seven/lettering';
import { preparePaint } from '../../mockups/hermes-table/paint';
import { pattern } from '../../mockups/court-rooms/desk';
import '../../mockups/court-rooms/pages.css';
import { title } from '../../mockups/court-rooms/portico';
import { setup, leaders, newWorld } from '../../mockups/court-rooms/opening';
import { installRooms } from './rooms';
export { createChart } from './rooms';
import './live.css';
import '../ui/courtControls.css';
import '../ui/roomControls.css';
import '../ui/ivoryControls.css';

export async function mountCourt(options) {
  const $ = (selector) => document.querySelector(selector);
  const canvas = document.createElement('canvas');
  canvas.id = 'chamber';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  await Promise.all([preparePaint(), prepareLettering()]);
  const grain = pattern(1024, 512, ['#592b29', '#8f4231', '#6c3330', '#39212a'], true);
  document.body.style.setProperty('--walnut', 'url(' + grain.image.toDataURL('image/jpeg', 0.95) + ')');
  grain.dispose();
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const look = new T.Vector2(),
    mouse = new T.Vector2();
  const sheets = [];
  let active,
    frame,
    last = 0,
    time = 0,
    dirty = true;
  function draw() {
    dirty = true;
    if (active && !frame) frame = requestAnimationFrame(paint);
  }
  function paint(now) {
    frame = 0;
    if (!active) return;
    if (!reduce.matches && !active.view.isStill?.()) frame = requestAnimationFrame(paint);
    if (!dirty && now - last < 32) return;
    dirty = false;
    const dt = Math.min(0.08, (now - last) / 1000);
    last = now;
    time += dt;
    if (reduce.matches) look.set(0, 0);
    else look.lerp(mouse, 1 - Math.exp(-dt * 4));
    active.view.render?.(renderer, reduce.matches ? 0 : time, look, reduce.matches ? 1 : dt);
  }
  function resize() {
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
    renderer.setSize(innerWidth, innerHeight, false);
    draw();
  }
  function sync() {
    const next = sheets.findLast((sheet) => sheet.visible());
    if (next === active) {
      active?.view.refresh?.();
      draw();
      return;
    }
    active?.view.hide?.();
    canvas.remove();
    active = next;
    if (!active) {
      delete document.body.dataset.room;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    const { root, key, build } = active;
    document.body.dataset.room = key;
    root.prepend(canvas);
    renderer.setClearColor(0x162047, 1);
    renderer.setScissorTest(false);
    renderer.autoClear = true;
    resize();
    renderer.clear();
    active.view ??= build(root, context);
    active.view.show?.();
    active.view.refresh?.();
    draw();
  }
  const clack = new Clack();
  const context = {
    ...options,
    draw,
    $,
    play: () => {
      clack.arm();
      clack.play();
    },
    sync,
    unregister(root) {
      const i = sheets.findIndex((s) => s.root === root);
      if (i >= 0) sheets.splice(i, 1);
      sync();
    },
  };
  const watch = new MutationObserver(sync);
  function register(key, root, build, visible = () => !root.hidden) {
    sheets.push({ key, root, build, visible });
    watch.observe(root, { attributes: true, attributeFilter: ['hidden', 'data-step'] });
  }
  const landing = $('#landing');
  const pages = { title, setup, leaders };
  const step = () => ({ title: 'title', world: 'setup', civ: 'leaders' })[landing.dataset.step];
  for (const [key, build] of Object.entries(pages)) {
    const root = document.createElement('section');
    root.id = key;
    root.className = 'court-page';
    root.hidden = true;
    landing.append(root);
    root.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a) return;
      e.preventDefault();
      if (a.matches('.ml-start')) options.start();
      else if (a.matches('.ml-load')) options.load();
      else if (a.hasAttribute('data-back')) options.back();
    });
    register(
      key,
      landing,
      () => {
        const page = build(root, context);
        // Keep the same resume control, listener and save metadata as the fallback title.
        if (key === 'title') root.querySelector('.ml-ctas').prepend($('#continue-game'));
        return {
          ...page,
          show() {
            root.hidden = false;
            page.show?.();
            root.querySelector('#continue-game:not([hidden]),.ml-start,[data-back]')?.focus({ preventScroll: true });
          },
          hide() {
            page.hide?.();
            root.hidden = true;
          },
        };
      },
      () => !landing.hidden && step() === key,
    );
  }
  landing.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'cp-seed') $('#setup [data-next]').click();
  });
  let previousStep = step();
  new MutationObserver(() => {
    if (step() === 'setup' && previousStep === 'title') {
      newWorld();
      active?.view.show?.();
    }
    previousStep = step();
  }).observe(landing, { attributes: true, attributeFilter: ['data-step'] });
  const rooms = installRooms(register, context);
  landing.append($('#landing-error'));
  landing.classList.add('painted');
  addEventListener('resize', resize);
  addEventListener('pointermove', (e) =>
    mouse.set((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight),
  );
  document.fonts.addEventListener('loadingdone', draw);
  reduce.addEventListener('change', draw);
  sync();
  return rooms;
}

import { T, anchor, glow, vec } from '../../mockups/court-of-seven/studio';

import { element } from '../ui/dom';
import {
  reliquaryFamilies,
  reliquaryOfFamily,
  reliquaryRoll,
  reliquaryStamped,
  reliquaryStep,
} from '../ui/reliquaryScreen';
import { text, brass, labelFace } from '../../mockups/court-rooms/print';
import { cabinet, lectern, leafHeight, leafWidth } from '../../mockups/court-rooms/cabinet';
import { tarot } from '../../mockups/court-rooms/tarot';
import { study } from '../../mockups/court-rooms/study';

import { legacyPage } from '../../mockups/court-rooms/legacy';
import { renownPage } from '../../mockups/court-rooms/renown';

// Project the typeset page onto the wooden stand. It remains real HTML, including
// keyboard focus, scrolling and expandable town rows, through the entrance.
function readingStand(wing, page) {
  const screen = new T.Matrix4(),
    local = new T.Matrix4(),
    transform = new T.Matrix4();
  return {
    size(camera, small) {
      wing.visible = !small;
      page.removeAttribute('style');
      delete page.dataset.plane;
      if (small) return;
      const scale = innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360) * 23);
      const width = Math.round(leafWidth * scale),
        height = Math.round(leafHeight * scale);
      page.style.width = width + 'px';
      page.style.height = height + 'px';
      const w = innerWidth / 2,
        h = innerHeight / 2;
      screen.set(w, 0, 0, w, 0, -h, 0, h, 0, 0, 1, 0, 0, 0, 0, 1);
      local.makeScale(leafWidth / width, -leafHeight / height, 1);
      local.setPosition(-leafWidth / 2, leafHeight / 2, 0.196);
    },
    align(camera) {
      if (!wing.visible) return;
      transform
        .copy(screen)
        .multiply(camera.projectionMatrix)
        .multiply(camera.matrixWorldInverse)
        .multiply(wing.matrixWorld)
        .multiply(local);
      transform.multiplyScalar(1 / transform.elements[15]);
      const m = transform.elements;
      // The page is flat. Discard its camera depth in the DOM stacking order.
      m[2] = m[6] = m[14] = 0;
      const style = 'matrix3d(' + m.map((v) => v.toFixed(8)).join(',') + ')';
      if (page.dataset.plane !== style) {
        page.dataset.plane = style;
        page.style.transform = style;
      }
    },
  };
}

function collection({ root, button, $, draw, play, read, game }) {
  study(root);
  const stand = anchor(root);
  const holder = anchor(stand);
  const nameplate = cabinet(holder);
  const wing = lectern(stand);
  const page = readingStand(wing, $('#inscription'));
  const deck = tarot(holder, button, draw, step);
  glow(holder, 0, 1.15, 0.55, 3, 1.35, '#ffb446', 0.39);

  const select = $('#person'),
    filters = $('#families'),
    renown = $('#open-renown'),
    ledger = $('#renown-page'),
    legacy = $('#legacy-page');
  const stamps = new Map(),
    selection = new Map();
  let state,
    seat,
    roll = [],
    cards = [],
    family = null,
    current = 0;
  function renownOpen(open) {
    ledger.hidden = !open;
    legacy.hidden = open;
    renown.setAttribute('aria-expanded', String(open));
  }
  renown.onclick = () => {
    play();
    renownOpen(ledger.hidden);
  };
  function choose(index, dir = 1) {
    current = index;
    selection.set(family, index);
    select.selectedIndex = index;
    const item = cards[index];
    if (item && !stamps.has(item)) stamps.set(item, reliquaryStamped(state, seat, item));
    const record = stamps.get(item);
    deck.deal(record?.face, dir, record?.revoked, cards.length > 1);
    legacyPage(legacy, record, read);
    renownOpen(false);
    const label = item
      ? (family ? family.toUpperCase() + 'S' : 'LEGACIES') + '  ·  ' + (index + 1) + ' / ' + cards.length
      : 'THE RELIQUARY';
    nameplate((p, w, h) => text(p, label, w / 2, h / 2, 38, brass, labelFace, 'center', w - 24));
    draw();
  }
  function step(dir) {
    if (cards.length < 2 || document.querySelector('dialog[open]')) return;
    play();
    choose(reliquaryStep(current, cards.length, dir), dir);
  }
  function filter(key) {
    family = key;
    for (const b of filters.children)
      b.setAttribute('aria-pressed', String(b.dataset.family === (key ?? 'all')));
    cards = reliquaryOfFamily(roll, key);
    select.replaceChildren(
      ...cards.map(({ face, revoked }) => new Option(face.name + (revoked ? ' · Revoked' : ''), face.id)),
    );
    $('.people').hidden = cards.length === 0;
    $('#prev').disabled = $('#next').disabled = cards.length < 2;
    choose(selection.get(key) ?? 0);
  }

  function populate(person) {
    state = game().state();
    seat = game().seat();
    roll = reliquaryRoll(state, seat);
    filters.replaceChildren();
    filters.hidden = !roll.length;
    for (const row of [{ family: null, label: 'All', count: roll.length }, ...reliquaryFamilies(roll)]) {
      const b = element('button', 'btn', row.label);
      b.dataset.family = row.family ?? 'all';
      b.append(element('span', 'family-size', String(row.count)));
      b.disabled = row.count === 0;
      b.onclick = () => {
        play();
        filter(row.family);
      };
      filters.append(b);
    }
    renownPage(state, seat, $, game().recruit);
    stamps.clear();
    selection.clear();
    const index = roll.findIndex((item) => item.face.id === person);
    if (index >= 0) selection.set(null, index);
    filter(null);
  }
  select.onchange = () => {
    play();
    choose(select.selectedIndex);
  };
  $('#prev').onclick = () => step(-1);
  $('#next').onclick = () => step(1);

  return {
    show: populate,
    step,
    resize(camera) {
      const aspect = innerWidth / innerHeight;
      const small = aspect < 1.03 || innerWidth < 740;
      const landscape = small && innerHeight <= 460 && aspect > 1;
      $('#reliquary').classList.toggle('stacked', small);
      holder.position.x = small ? 0 : -2.18;
      camera.clearViewOffset();
      const half = landscape
        ? 0.22
        : small
          ? Math.max(0.375, 0.142 / aspect)
          : Math.max(0.183, 0.234 / aspect);
      camera.fov = (2 * Math.atan(half) * 180) / Math.PI;
      if (landscape)
        camera.setViewOffset(innerWidth, innerHeight, innerWidth * 0.274, 0, innerWidth, innerHeight);
      else if (small)
        camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.205, innerWidth, innerHeight);
      page.size(camera, small);
    },
    update(t, dt, progress) {
      stand.position.y = -0.96 * (1 - progress);
      stand.rotation.x = -(1 - progress) * 0.41;
      wing.rotation.set(-0.195, -0.19 - 0.85 * (1 - progress), 0);
      deck.move(t, dt);
    },
    afterRender(_, camera) {
      page.align(camera);
    },
  };
}

import { interior } from '../../mockups/court-rooms/interior';
import '../../mockups/court-rooms/study.css';
export function relics(host, ctx) {
  const overlay = host.querySelector('#reliquary-overlay');
  const footer = document.createElement('section');
  footer.id = 'reliquary';
  footer.innerHTML = `<div class="relic-head">The Reliquary</div><div class="relic-targets"></div><div id="families" role="group" aria-label="Families"></div>
        <div class="people">
          <button class="btn" id="prev" aria-label="Previous person">‹</button>
          <select id="person" aria-label="Great Person"></select
          ><button class="btn" id="next" aria-label="Next person">›</button>
        </div>
        <article id="inscription" aria-label="The reading stand">
          <div id="legacy-page" aria-live="polite"></div>
          <button id="open-renown" hidden aria-expanded="false" aria-controls="renown-page"></button>
          <section id="renown-page" aria-label="Renown" hidden></section>
        </article>`;
  overlay.append(footer);
  footer.querySelector('.relic-head').append(document.getElementById('reliquary-close'));
  const targets = footer.querySelector('.relic-targets');
  const camera = new T.PerspectiveCamera(24, innerWidth / innerHeight, 0.5, 90);
  const scene = new T.Scene();
  scene.background = new T.Color('#201428');
  const root = anchor(scene);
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

  const panel = collection({ ...ctx, root, button, $: (s) => overlay.querySelector(s) });
  interior(scene, [0.66, 1, 0.24, -1.26], 3.57, 0.14);
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    panel.resize(camera);
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  let elapsed = 0;
  overlay.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.tagName === 'SELECT') return;
    e.stopPropagation();
    e.preventDefault();
    panel.step(e.key === 'ArrowLeft' ? -1 : 1);
  });
  return {
    show() {
      elapsed = 0;
      resize();
      const person = overlay.querySelector('#reliquary-body [data-person]')?.dataset.person;
      panel.show(person);
    },
    render(renderer, t, look, dt) {
      elapsed += dt;
      camera.position.set(0.71 * look.x, 9.55 + 0.14 * look.y, 22);
      camera.lookAt(0, 2.386, 0);
      camera.updateMatrixWorld();
      panel.update(t, dt, T.MathUtils.smootherstep(elapsed, 0, 0.72));
      renderer.render(scene, camera);
      panel.afterRender(renderer, camera);
      for (const fn of controls) fn();
    },
  };
}

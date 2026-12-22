// Three ways into the same In Play stacks. The tapestry keeps the game's
// own tray. The cabinet and atlas open a study of example synergies.
import { anchor, bake } from '../court-of-seven/studio';
import { interior } from './interior';
import { element } from '../../src/ui/dom';
import { bindObjectHover } from '../../src/ui/objectHover';
import { trayClose } from './folio';
import { cabinet, loom, heavens } from './archiveScenes';
import { synergyStudy } from './synergy';
import './archiveStudies.css';

const scenes = { cabinet, tapestry: loom, atlas: heavens };
const stacks = ['laws', 'council', 'wonders', 'beliefs', 'legacies', 'charters', 'commissions', 'temporary'];
const label = [
  'Government',
  'Council',
  'Wonders',
  'Beliefs',
  'Legacies',
  'Charters',
  'Commissions',
  'Temporary',
];
const styles = ['Book', 'Cabinet', 'Tapestry', 'Atlas'];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

function switcher(root, draw) {
  const menu = element('div', 'archive-switch');
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', 'In Play study');
  const choice = new URLSearchParams(location.search).get('theme');
  function setTheme(id) {
    if (id === 'cabinet' || id === 'atlas') root.querySelector('.ip-legend[aria-expanded=true]')?.click();
    root.dataset.theme = id;
    for (const b of menu.children) b.setAttribute('aria-pressed', String(b.dataset.choice === id));
    draw();
  }
  for (const name of styles) {
    const option = element('button', null, name);
    const id = (option.dataset.choice = name.toLowerCase());
    option.type = 'button';
    option.onclick = () => {
      const url = new URL(location.href);
      url.searchParams.set('view', 'archive');
      url.searchParams.set('theme', id);
      history.replaceState(history.state, '', url);
      setTheme(id);
    };
    menu.append(option);
  }
  setTheme(Object.hasOwn(scenes, choice) ? choice : 'book');
  return menu;
}

function describe(cloth, key) {
  const law = key === 'laws';
  const node = cloth.querySelector(law ? '.ip-left' : '.ip-stack[data-stack=' + key + ']');
  const toggle = law ? null : node.querySelector('.ip-legend');
  const names = [...node.querySelectorAll(law ? '.gov-name,.of-tuck-name' : '.ip-name,.ip-edge-name')]
    .filter((n) => n.closest('.ip-stack') === (law ? null : node) && !n.closest('[data-form=chair]'))
    .map((e) => (e.querySelector('.ip-chair') ? e.lastChild.textContent.trim() : e.textContent.trim()));
  const count = law
    ? node.querySelectorAll('[data-key]').length
    : Number(toggle.querySelector('.ip-legend-count').textContent);
  const figures = law ? [] : [...toggle.querySelector('.ip-fig').children];
  const value = (figure) => Number.parseFloat(figure.textContent.replace('−', '-')) || 0;
  figures.sort((a, b) => value(b) - value(a));
  const voice = cloth.closest('#inplay-overlay').querySelector('.ip-total.is-on')?.dataset.voice;
  const lit =
    !!(law ? node.querySelector('.is-lit') : node.querySelector('.ip-pile')?.querySelector('.is-lit')) ||
    figures.some((f) => voice && f.dataset.voice === voice);
  const weight = figures.reduce((sum, f) => sum + Math.abs(value(f)), 0);
  return { key, toggle, names, count, lit, figures, weight };
}
function laws(cloth, button) {
  const close = element('button', 'archive-close', '×');
  close.type = 'button';
  close.ariaLabel = 'Close government';
  const column = cloth.querySelector('.ip-left');
  column.prepend(close);
  const show = (open) => {
    cloth.toggleAttribute('data-laws', open);
    button.setAttribute('aria-expanded', String(open));
    if (open) close.focus({ preventScroll: true });
  };
  close.onclick = () => {
    show(false);
    button.focus({ preventScroll: true });
  };
  button.onclick = () => {
    const body = cloth.parentElement;
    if (body.querySelector('.ip-tray,.ip-breakdown')) {
      body.setAttribute('data-opening-laws', '');
      cloth.querySelector('.ip-legend[aria-expanded=true]')?.click();
      body.querySelector('.ip-bd-close')?.click();
    } else show(!cloth.hasAttribute('data-laws'));
  };
  if (cloth.parentElement.hasAttribute('data-opening-laws')) {
    cloth.parentElement.removeAttribute('data-opening-laws');
    show(true);
  }
}
function controls(cloth, data, theme, hit, draw, explore) {
  const panel = element('div', 'archive-display');
  cloth.append(panel);
  for (const [i, { key, toggle, names, count, figures, lit }] of data.entries()) {
    const { x, y, w, h } = hit[i];
    const b = element('button', 'archive-seal');
    b.type = 'button';
    b.dataset.id = key;
    b.style.cssText = 'left:' + x + '%;top:' + y + '%;width:' + w + '%;height:' + h + '%';
    const open = toggle?.getAttribute('aria-expanded') === 'true';
    b.setAttribute('aria-expanded', String(open));
    b.classList.toggle('lit', lit);
    const title = element('span', 'archive-title', label[i]);
    const number = element('b', 'archive-count', String(count));
    title.append(number);
    b.append(title);
    const summary = element('span', 'archive-summary');
    if (theme === 'tapestry') {
      const first = [...new Set(names)].slice(0, 3);
      for (const text of first) summary.append(element('span', 'archive-word', text));
      if (count > first.length)
        summary.append(element('span', 'archive-rest', '+' + (count - first.length) + ' more'));
    } else if (figures.length) {
      for (const figure of figures.slice(0, 3)) summary.append(figure.cloneNode(true));
    } else if (count) {
      summary.append(element('span', 'archive-word', names[0] || ''));
    }
    if (!count) summary.append(element('span', 'archive-empty', 'None yet'));
    b.append(summary);
    if (theme === 'cabinet' && count && cloth.closest('[data-live]')) {
      const contents = [...names];
      if (key === 'laws') {
        for (const ability of cloth.querySelectorAll('.ip-ability-name')) contents.push(ability.textContent);
      }
      if (count > contents.length) contents.push('+' + (count - contents.length) + ' more');
      const strength = summary.querySelector('.court-power');
      strength?.removeAttribute('title');
      bindObjectHover(b, 'In play', label[i], (body) => {
        body.append(contents.join(' · '));
        if (strength) body.append(element('div', 'object-hover-note', strength.getAttribute('aria-label')));
      });
    }
    if (theme !== 'tapestry') b.onclick = () => explore(key);
    else if (toggle) b.onclick = () => toggle.click();
    else laws(cloth, b);
    for (const type of ['pointerenter', 'pointerleave', 'focus', 'blur']) b.addEventListener(type, draw);
    panel.append(b);
  }
  trayClose(cloth);
  const empty = cloth.parentElement.querySelector('.ip-tray-row:empty');
  if (empty) empty.append(element('span', 'archive-empty', 'None yet'));
  return panel;
}

export function archiveStudies(root, scene, draw, getState) {
  const menu = root.hasAttribute('data-live') ? null : switcher(root, draw);
  const group = anchor(scene);
  let previous, signature, panel, hit, items, oldTheme, ink;
  const body = root.querySelector('#inplay-body');
  const study = synergyStudy(
    body,
    scene,
    draw,
    getState,
    Object.fromEntries(stacks.map((id, i) => [id, label[i]])),
  );
  addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || body.closest('[hidden]')) return;
      const close = body.querySelector('[data-laws] .archive-close');
      if (close) {
        e.stopImmediatePropagation();
        close.click();
      }
    },
    true,
  );
  function clear() {
    group.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    group.clear();
  }
  return (active, w, h) => {
    const theme = root.dataset.theme;
    if (active && menu && !menu.isConnected) root.querySelector('#inplay-overlay .ip-link')?.after(menu);
    const cloth = body.querySelector('.ip-cloth');
    if (study.update(active && !!cloth, theme, w, h)) {
      group.visible = false;
      return true;
    }
    group.visible = !!(active && theme !== 'book' && cloth);
    if (!group.visible) {
      panel?.remove();
      previous?.removeAttribute('data-laws');
      previous?.querySelector('.archive-close')?.remove();
      panel = previous = null;
      return false;
    }
    if (previous !== cloth || oldTheme !== theme) {
      ink = stacks.map((id) => describe(cloth, id));
    }
    const key = [
      theme,
      w,
      h,
      ...ink.map((d) => (theme === 'cabinet' ? d.count + '-' + d.weight : d.count)),
    ].join('/');
    const resized = key !== signature;
    if (resized) {
      clear();
      signature = key;
      const result = scenes[theme](group, w, h, ink, draw);
      hit = result.hit;
      items = result.items;
      for (const item of items) bake(item);
      // Each miniature must stay separate so it can lift independently.
      for (const item of items)
        item.traverse((m) => {
          if (m.isMesh) m.userData.mobile = true;
        });
      bake(group);
      interior(group, [0.5, 1, 0.45, -w * 0.25 - h * 0.5], h * 0.64, theme === 'cabinet' ? 0.25 : 0.43);
    }
    if (previous !== cloth || oldTheme !== theme || (resized && theme === 'cabinet')) {
      panel?.remove();
      cloth.removeAttribute('data-laws');
      cloth.querySelector('.archive-close')?.remove();
      panel = controls(cloth, ink, theme, hit, draw, study.open);
      previous = cloth;
      oldTheme = theme;
    }
    for (const [i, item] of items.entries()) {
      const b = panel.children[i];
      const on = b.matches(':hover,:focus-visible,[aria-expanded=true],.lit');
      const lift = on ? 1 : 0;
      const delta = lift - (item.userData.lift || 0);
      const next = reduce.matches || Math.abs(delta) < 0.015 ? lift : lift - delta * 0.68;
      item.userData.lift = next;
      item.userData.animate?.(next);
      if (next !== lift) draw();
    }
    return true;
  };
}

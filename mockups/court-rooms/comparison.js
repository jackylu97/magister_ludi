// One reading of the game's Standings sheet supplies the overview, these
// numbers, the accessible buttons, and the lengths of the 3D inlays.
import {
  partEquation,
  liveParts,
  partTop,
  weightText,
  lineShortName,
  CARDS_KEY,
} from '../../src/ui/victoryScreen';
import { eraNumeralWord } from '../../src/ui/figures';
import { yieldMarkDataUri } from '../../src/art/yieldMarks';
import { inPlayMarkDataUri } from '../../src/art/inPlayMarks';
import { pantheonMarkDataUri } from '../../src/art/pantheonMarks';
import { meterMarkDataUri, renownMarkDataUri } from '../../src/art/meterMarks';
import { newsMarkDataUri, AGE_MARK } from '../../src/art/newsMarks';
import { courtMarkDataUri } from '../../src/art/courtMarks';
import { orderFaceMarkUri } from '../../src/art/orderFaceMarks';
import { scoreFrame } from './scoreFrame';
import './comparison.css';

const inlay = {
  towns: ['#eb9869', pantheonMarkDataUri('hearth')],
  citizens: ['#8fbc84', inPlayMarkDataUri('legacy')],
  techs: ['#64b5d4', yieldMarkDataUri('science')],
  wonders: ['#efc258', inPlayMarkDataUri('wonder')],
  people: ['#e68a95', renownMarkDataUri()],
  taken: ['#e66851', courtMarkDataUri('war')],
  age: ['#e8dbc1', newsMarkDataUri(AGE_MARK)],
  opus: ['#ed883e', orderFaceMarkUri('sun')],
  defeats: ['#50bfa7', pantheonMarkDataUri('war')],
  army: ['#ccaa74', meterMarkDataUri('authority')],
  cards: ['#ac97de', inPlayMarkDataUri('door')],
};
function sign(voice) {
  if (voice === 'renown') return renownMarkDataUri();
  if (voice === 'authority' || voice === 'happiness') return meterMarkDataUri(voice);
  return yieldMarkDataUri(voice);
}

function node(tag, cls, text = '') {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  if (tag === 'button') el.type = 'button';
  return el;
}
function mark(url) {
  const el = node('i', '');
  el.style.setProperty('--s-mark', 'url("' + url + '")');
  return el;
}

function fit(count) {
  const w = innerWidth,
    h = innerHeight;
  const compact = w < 870 || w / h < 1.16;
  const roomHeight = h - (h < 540 ? 86 : h > 850 ? 168 : 131);
  const width = Math.min(w * (compact ? 0.925 : 0.708), roomHeight * 1.69);
  const height = Math.min(roomHeight, Math.max(width * 0.795, compact ? h * 0.78 : 0));
  const start = width < 620 ? 0.255 : width < 810 ? 0.307 : 0.285;
  const end = width < 620 ? 0.806 : 0.858;
  const span = compact ? width : width + Math.min(w * 0.252, height * 0.565);
  const left = (w - span) / 2 + span - width;
  const top = (h - height) / 2 + (h < 540 ? 21 : 32);
  const lanes = Array.from({ length: count }, (_, i) => 0.19 + ((i + 0.5) * 0.62) / count);
  return {
    left,
    top,
    width,
    height,
    start,
    end,
    lanes,
    center: compact ? -h / 2 : (w - span) / 2 + (span - width) * 0.5,
  };
}

function segments(column, scale, pin, solo) {
  const parts = column.parts.slice();
  if (pin) parts.sort((a, b) => Number(b.key === pin) - Number(a.key === pin));
  let start = 0;
  return parts.map((p) => {
    const size = solo && p.key !== pin ? 0 : p.value / Math.max(scale, 1);
    const piece = { key: p.key, start, size };
    start += size;
    return piece;
  });
}

export function comparison(root, camera, play, pick, draw, paint) {
  let page,
    layout,
    frame,
    selected,
    pin = null,
    hot = null,
    solo = false;
  let parts = [],
    legend = [],
    rows = [],
    chips = [],
    waitingForFocus = false;
  const keys = node('div', 'tally-keys');
  keys.setAttribute('role', 'group');
  keys.ariaLabel = 'Compare a score category';
  const rulers = node('div', 'tally-rulers');
  const foot = node('div', 'tally-foot');
  const label = node('div', 'tally-detail');
  const voices = node('div', 'tally-voices');
  const zoom = node('button', 'tally-zoom');
  const revert = node('button', 'tally-clear', '×');
  revert.ariaLabel = 'Clear category';
  const tools = node('div', 'tally-tools');
  tools.append(zoom, revert);
  label.setAttribute('aria-live', 'polite');
  foot.append(label, tools, voices);
  root.replaceChildren(keys, rulers, foot);
  zoom.onclick = () => {
    solo = !solo;
    arrange();
    play();
  };
  revert.onclick = () => {
    choose(pin);
    focusRow();
  };

  function resize() {
    layout = fit(rows.length);
    const { width, height, left, top, start, end } = layout;
    root.style.cssText =
      'left:' +
      left +
      'px;top:' +
      top +
      'px;width:' +
      width +
      'px;height:' +
      height +
      'px;--from:' +
      start * 100 +
      '%;--to:' +
      end * 100 +
      '%;';
    frame?.tracks(layout, legend);
  }
  function selectSeat(id) {
    if (id !== selected) {
      pick(id);
      play();
    }
    focusRow();
  }
  function focusRow() {
    waitingForFocus = root.hidden;
    if (waitingForFocus) return;
    rows.find((r) => r.column.playerId === selected)?.name.focus({ preventScroll: true });
  }
  function choose(key, id = selected) {
    const same = pin === key && id === selected;
    if (id !== selected) pick(id);
    pin = same ? null : key;
    hot = null;
    solo = false;
    arrange();
    play();
  }
  function preview(part, id = selected) {
    // Do not let a segment that slides beneath the cursor replace a pin.
    if (part && solo && part !== pin) return;
    if (hot?.part === part && hot?.id === id) return;
    hot = part ? { part, id } : null;
    detail();
  }
  function detail() {
    draw();
    root.classList.toggle('isolated', solo);
    const key = hot?.part ?? pin;
    const col = page.columns.find((c) => c.playerId === (hot?.id ?? selected));
    const part = col.parts.find((p) => p.key === key);
    const ink = legend.find((l) => l.key === key);
    root.style.setProperty('--lit', ink?.color ?? '#fac87a');
    tools.hidden = !pin;
    zoom.textContent = solo ? 'Full bars' : 'Isolate';
    zoom.ariaLabel = solo ? 'Show full score bars' : 'Compare this category on its own scale';
    zoom.setAttribute('aria-pressed', String(solo));
    for (const b of chips) {
      b.setAttribute('aria-pressed', String(b.dataset.key === pin));
      b.classList.toggle('lit', b.dataset.key === key);
    }
    for (const row of rows) {
      const p = row.column.parts.find((p) => p.key === key);
      row.value.textContent = p ? String(p.value) : '';
      row.value.hidden = !p;
    }
    voices.replaceChildren();
    label.replaceChildren();
    const name = node('span', '', col.name);
    if (!part) {
      const other = col.you ? page.columns.find((c) => !c.you) : page.columns.find((c) => c.you);
      const diff = col.total - other.total;
      const vs = other.you ? 'you' : other.name;
      label.append(
        name,
        '  ·  ',
        node('b', '', diff === 0 ? 'Level' : Math.abs(diff) + ' points'),
        diff === 0 ? ' with ' + vs : (diff > 0 ? ' ahead of ' : ' behind ') + vs,
      );
      const gap = col.parts
        .map((p) => ({ name: p.name, delta: p.value - other.parts.find((o) => o.key === p.key).value }))
        .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0];
      voices.textContent = gap.delta
        ? 'Largest difference  ·  ' + gap.name + '  ' + (gap.delta > 0 ? '+' : '−') + Math.abs(gap.delta)
        : 'Equal scores in every category';
      return;
    }
    label.append(name, ' · ', part.name, '  ', node('b', '', partEquation(part)));
    if (part.key === CARDS_KEY) {
      for (const l of part.lines) {
        if (!l.value) continue;
        const voice = node('span', '');
        const desc =
          lineShortName(l.label) + '   ' + l.count + ' ' + weightText(l.weight) + ' → ' + l.value + ' points';
        voice.tabIndex = 0;
        voice.ariaLabel = desc;
        voice.dataset.note = desc;
        voice.append(mark(sign(l.voice)), String(l.value));
        voices.append(voice);
      }
      if (!voices.childElementCount) voices.textContent = 'No points from cards yet';
    } else {
      const leader = page.columns.reduce((a, b) =>
        a.parts.find((p) => p.key === key).value >= b.parts.find((p) => p.key === key).value ? a : b,
      );
      const best = partTop(page, key);
      const gap = best - part.value;
      voices.textContent =
        best === 0
          ? 'No points yet'
          : gap > 0
            ? gap + ' points behind ' + leader.name
            : 'Highest score in ' + part.name.toLowerCase();
    }
  }
  function build(page) {
    legend = page.legend.map((p) => {
      const [color, url] = inlay[p.key] ?? ['#bda691', orderFaceMarkUri('star')];
      return { ...p, color, url };
    });
    chips = legend.map((p) => {
      const b = node('button', '');
      b.dataset.key = p.key;
      b.style.setProperty('--ink', p.color);
      b.append(mark(p.url), node('span', '', p.key === 'age' ? 'Age' : p.key === 'opus' ? 'Opus' : p.name));
      b.ariaLabel = p.name;
      b.onclick = () => choose(p.key);
      b.onpointerenter = () => preview(p.key);
      b.onpointerleave = () => preview(null);
      return b;
    });
    keys.replaceChildren(...chips);
    rows = page.columns.map((column) => {
      const row = node('div', 'tally-row');
      const name = node('button', 'tally-leader');
      name.append(node('span', 'tally-rank', eraNumeralWord(column.rank + 1)));
      const head = node('span', 'tally-portrait');
      head.style.backgroundImage = 'url("' + column.portrait.src + '")';
      head.style.backgroundPosition =
        Math.min(1, Math.max(0, (column.face.x * 1.75 - 0.5) / 0.75)) * 100 +
        '% ' +
        Math.min(1, Math.max(0, (column.face.y * 2.33 - 0.46) / 1.33)) * 100 +
        '%';
      head.style.borderColor = column.primary;
      const word = node('span', 'tally-name', column.name);
      if (column.you) word.append(node('small', '', 'You'));
      name.append(head, word);
      name.ariaLabel = column.name + (column.you ? ' (you)' : '') + ', ' + column.total + ' points';
      name.onclick = () => selectSeat(column.playerId);
      const hit = node('div', 'tally-rail');
      const number = node('button', 'tally-numbers');
      const value = node('span', '');
      number.append(node('b', '', column.total), value);
      number.onclick = name.onclick;
      number.tabIndex = -1;
      row.append(name, hit, number);
      row.onclick = (e) => {
        if (e.target === row || e.target === hit) selectSeat(column.playerId);
      };
      const items = new Map(
        column.parts
          .filter((p) => p.value > 0)
          .map((p) => {
            const b = node('button', '');
            b.dataset.key = p.key;
            b.ariaLabel = column.name + ' · ' + p.name + ' · ' + partEquation(p);
            b.onpointermove = (e) => {
              if (e.pointerType === 'mouse') preview(p.key, column.playerId);
            };
            b.onpointerleave = () => {
              if (hot?.part === p.key && hot.id === column.playerId) preview(null);
            };
            b.onclick = () => choose(p.key, column.playerId);
            b.tabIndex = -1;
            hit.append(b);
            return [p.key, b];
          }),
      );
      return { row, column, name, items, value };
    });
    rulers.style.setProperty('--row-height', 62 / rows.length + 'cqh');
    rulers.classList.toggle('dense', rows.length > 7);
    rulers.replaceChildren(...rows.map((r) => r.row));
    resize();
  }
  function arrange() {
    const scale = solo ? partTop(page, pin) : page.top;
    parts = rows.map(({ column, row, name, items }) => {
      const picked = column.playerId === selected;
      row.classList.toggle('picked', picked);
      name.setAttribute('aria-pressed', String(picked));
      const pieces = segments(column, scale, pin, solo);
      for (const piece of pieces) {
        const button = items.get(piece.key);
        if (!button) continue;
        button.setAttribute('aria-pressed', String(pin === piece.key));
        button.style.left = piece.start * 100 + '%';
        button.style.width = piece.size * 100 + '%';
        button.hidden = !piece.size;
      }
      return pieces;
    });
    detail();
  }
  return {
    resize,
    focusRow,
    get center() {
      return layout.center;
    },
    read(next, id) {
      selected = id;
      hot = null;
      if (next !== page) {
        page = next;
        build(page);
      }
      arrange();
    },
    reset() {
      pin = hot = null;
      solo = false;
      waitingForFocus = false;
    },
    hide() {
      frame?.hide();
      root.hidden = true;
    },
    key(k) {
      const ids = page.columns.map((c) => c.playerId);
      if (k === 'ArrowUp' || k === 'ArrowDown') {
        selectSeat(ids[(ids.indexOf(selected) + (k === 'ArrowUp' ? -1 : 1) + ids.length) % ids.length]);
      } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
        const order = liveParts(page);
        const dir = k === 'ArrowRight' ? 1 : -1;
        const idx = pin ? order.indexOf(pin) : dir === 1 ? -1 : 0;
        pin = order[(idx + dir + order.length) % order.length];
        hot = null;
        arrange();
        play();
        chips.find((b) => b.dataset.key === pin)?.focus({ preventScroll: true });
      } else return false;
      return true;
    },
    move(scene, open, dt, still) {
      // The camera carries the board across visits, even when the hall
      // has been replaced. Its meshes must belong to the scene being drawn.
      if (camera.parent !== scene) scene.add(camera);
      if (!open) {
        if (frame?.visible) frame.hide();
        if (!root.hidden) root.hidden = true;
        return;
      }
      if (!frame) {
        frame = scoreFrame(camera, paint);
        frame.tracks(layout, legend);
      }
      if (root.hidden !== open < 0.75) root.hidden = open < 0.75;
      if (!root.hidden) {
        if (waitingForFocus) focusRow();
        const offset = 'translateY(' + (1 - open) * innerHeight * 1.15 + 'px)';
        if (root.style.transform !== offset) {
          root.style.transform = offset;
          root.style.opacity = Math.min(1, (open - 0.75) * 4);
        }
      }
      frame.move(layout, open, dt, still, {
        index: rows.findIndex((r) => r.column.playerId === selected),
        preview: hot?.part ?? pin,
        parts,
      });
    },
  };
}

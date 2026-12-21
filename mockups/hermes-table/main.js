import { T, anchor, box, shade, vec } from '../court-of-seven/studio.js';
import { prepareLettering } from '../court-of-seven/lettering.js';
import { Clack } from '../../src/render3d/clack';
import { instrument } from '../court-of-seven/instrument.js';
import { offers, players, fmt, award } from '../court-of-seven/table.js';
import { gallery, sunlight, preparePaint } from './paint.js';
import { loggia } from './loggia.js';
import { pigmentStudy } from './pigment.js';
import { countingFrame } from './casework.js';
import { veranda } from './veranda.js';
import { board } from './race.js';

const $ = (sel) => document.querySelector(sel);
const render = new T.WebGLRenderer({ canvas: $('#chamber'), antialias: true, alpha: false });
const scene = new T.Scene();
scene.background = new T.Color('#172e69');
const lens = new T.PerspectiveCamera(24, 1.6, 0.5, 90);
scene.add(lens);
const setting = new URLSearchParams(location.search).get('scene') || 'coast';
const [art, paper] = await Promise.all([gallery(setting === 'painting'), preparePaint(), prepareLettering()]);
const foreground = anchor(scene);
const oldBay = anchor(scene);
const oldDesk = anchor(foreground);
const glint = loggia(oldBay, art, render, oldDesk);
const table = new T.Scene();
foreground.add(table);

// Two faces of one reversible table game, with its axle lifted clear of the desk.
const axle = anchor(table);
const base = anchor(axle, 0, 0, 0.227);
const back = anchor(axle, 0, 0, -0.299);
back.rotation.x = Math.PI;
const frame = anchor(back, 0, -1.865, 0);
const clock = instrument(frame, countingFrame);
const boardView = board(base, art);
const timber = box(axle, 0, 0, 0, 10.2, 4.7, 0.414, '#653226', 0.061, 'WOOD');
const shadow = shade(scene, 0, 1.28, 16, 5.9, 0.018);
const lower = shade(scene, 0, 2.506, 16.5, 1.26, 0.038);
sunlight(scene, { original: true });

// The study changes pigments without resetting the wager, camera, or clock.
const repaint = pigmentStudy(foreground, paper);
const samples = [...document.querySelectorAll('#finishes button')];
let fresco;
function sample(name) {
  const day = name === 'fresco';
  oldBay.visible = oldDesk.visible = shadow.visible = lower.visible = !day;
  repaint(day ? 'original' : name);
  if (day) fresco ??= veranda(scene, table, render);
  fresco?.show(day);
  clock.setCase(day);
  boardView.setCase(day);
  for (const b of samples) b.setAttribute('aria-pressed', b.value === name);
  document.body.dataset.paint = name;
}
const query = new URLSearchParams(location.search);
const initial = samples.find((b) => b.value === query.get('paint'));
sample(initial?.value ?? (art.hermes ? 'painted' : 'fresco'));
$('#finishes').hidden = !query.has('study');
for (const b of samples) {
  b.onclick = () => {
    sample(b.value);
    const url = new URL(location.href);
    url.searchParams.set('paint', b.value);
    history.replaceState(null, '', url);
  };
}
addEventListener('keydown', (e) => {
  if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && /^[1234]$/.test(e.key))
    samples[Number(e.key) - 1].click();
});

const mode = $('#switch'),
  confirm = $('#commit');
const requestReduced = matchMedia('(prefers-reduced-motion: reduce)');
const pointer = new T.Vector2(),
  look = new T.Vector2();
const selected = { offer: 0, rank: 1 };
let seat = 0,
  bet = null,
  hover = -1;
let wagers = location.hash !== '#abacus',
  turn = wagers ? 0 : 1;
let time = 0,
  last = 0,
  entered = 0,
  arrived = 0,
  compact = false;
let previewStart = null,
  slideStart = null;
const busy = () => previewStart !== null || slideStart !== null;
const easing = (n, a, b) => T.MathUtils.smootherstep(n, a, b);

// Use the original Abacus knock for both the controls and bead impacts.
// Unlock from either input path, including a first selection made with the arrow keys.
const clack = new Clack();
addEventListener('pointerdown', () => clack.arm());
addEventListener('keydown', () => clack.arm());

function button(group, name, action, index) {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', name);
  b.onpointerenter = () => {
    hover = index;
  };
  b.onpointerleave = () => {
    hover = -1;
  };
  b.onfocus = () => {
    hover = index;
  };
  b.onblur = () => {
    hover = -1;
  };
  b.onclick = action;
  $(group).append(b);
  return b;
}
const seatButtons = players.map((p, i) =>
  button('#seats', p.name + ' · ' + award(p.beads.length), () => inspect(i), i),
);
const marks = offers.map((o, i) =>
  o.marks.map((m, j) =>
    button('#marks', o.name + ' · ' + fmt(m) + ' for ' + award(j + 1), () => choose(i, j), 3 * i + j),
  ),
);
function choose(offer, rank) {
  if (!wagers || busy()) return;
  Object.assign(selected, { offer, rank });
  clack.play();
  summary();
}
function inspect(i) {
  if (wagers || busy()) return;
  seat = i;
  clack.play();
  summary();
}
function view(deal) {
  hover = -1;
  seat = 0;
  wagers = deal;
  entered = time;
  clack.play();
  summary();
}
function payment(simulated) {
  previewStart = null;
  slideStart = time;
  arrived = 0;
  bet.paid = true;
  bet.simulated = simulated;
  view(false);
}
function seal() {
  if (busy()) return;
  bet = { ...selected, paid: false };
  const offer = offers[bet.offer];
  if (offer.now >= offer.marks[bet.rank]) payment(false);
  else view(false);
}
function preview() {
  if (!bet || bet.paid) return;
  selected.offer = bet.offer;
  selected.rank = bet.rank;
  previewStart = time;
  view(true);
}
mode.onclick = () => {
  if (!busy()) view(!wagers);
};
confirm.onclick = () => {
  if (busy()) return;
  if (wagers) seal();
  else if (seat) inspect(0);
  else if (!bet || bet.paid) view(true);
  else preview();
};
function amountLeft(i, n) {
  const units = ['citizens', 'science and culture combined', 'points'];
  return fmt(n) + ' more ' + (n === 1 && i === 0 ? 'citizen' : units[i]);
}
function summary() {
  const mine = players[0].beads.length + (bet?.paid ? bet.rank + 1 : 0);
  const p = players[seat];
  let note = '',
    metric = '',
    desc = '',
    action = '';
  const simple = !wagers && !bet && !seat;
  if (wagers) {
    const { offer: i, rank } = selected,
      o = offers[i],
      goal = o.marks[rank];
    const gap = goal - o.now;
    const goalLabel = o.name + ' · ' + fmt(goal) + ' for ' + award(rank + 1);
    metric = goalLabel;
    desc = gap > 0 ? amountLeft(i, gap) + ' before Age III ends.' : 'Already reached. Collect immediately.';
    action = 'Seal wager';
    if (previewStart !== null) {
      note = 'Payout preview';
      desc = '';
      action = 'Collecting…';
    }
    $('#compact span').textContent = o.name + ' · ' + fmt(o.now);
  } else if (simple) {
    metric = '“What will you wager, Lorenzo?”';
    action = 'Choose a wager';
  } else {
    const i = seat ? p.offer : bet.offer;
    const o = offers[i],
      j = seat ? p.mark : bet.rank;
    const paid = !seat && bet.paid;
    const goal = o.marks[j],
      current = seat ? p.now : paid ? Math.max(goal, o.now) : o.now;
    note = p.name + ' · ' + (seat ? p.beads.length : mine) + ' of 7 beads';
    metric = o.name + ' · ' + fmt(current) + ' / ' + fmt(goal);
    desc = paid
      ? (bet.simulated ? 'Payout preview · ' : 'Wager fulfilled · ') + award(j + 1) + ' earned'
      : fmt(goal - current) + ' more for ' + award(j + 1) + ' before Age III ends';
    action = seat ? 'Your seat' : paid ? 'Try another wager' : 'Preview payout';
  }
  $('#detail').className = wagers ? 'dealing' : simple ? 'simple' : '';
  // Keep figures in the same tabular face as the game HUD.
  $('#metric').replaceChildren(
    ...metric.split(/(\d[\d,]*(?: \/ \d+)?)/).map((part, index) => {
      if (index % 2 === 0) return part;
      const number = document.createElement('span');
      number.className = 'count';
      number.textContent = part;
      return number;
    }),
  );
  $('#note').textContent = note;
  $('#desc').textContent = desc;
  confirm.textContent = action;
  // The main button already takes us back to the wager in these views.
  mode.hidden = simple || (!wagers && !seat && Boolean(bet?.paid));
  $('#work-study').hidden = wagers || busy();
  mode.querySelector('.destination').textContent = wagers
    ? 'The Abacus'
    : bet
      ? 'Try another wager'
      : 'The Wager';
  mode.querySelector('.count').textContent = wagers ? mine + ' / 7' : '';
  confirm.disabled = mode.disabled = busy();
  $('#seats').hidden = wagers;
  $('#marks').hidden = !wagers;
  $('#compact').hidden = !wagers || !compact || busy();
  seatButtons.forEach((b, n) => {
    b.disabled = busy();
    b.setAttribute('aria-pressed', String(n === seat));
  });
  seatButtons[0].setAttribute('aria-label', 'Lorenzo · ' + award(mine));
  marks.forEach((row, i) =>
    row.forEach((b, j) => {
      b.classList.toggle('btn', compact);
      b.disabled = busy();
      b.setAttribute('aria-pressed', String(i === selected.offer && j === selected.rank));
      b.hidden = compact && selected.offer !== i;
      b.textContent = compact ? fmt(offers[i].marks[j]) + ' · ' + award(j + 1) : '';
    }),
  );
  clock.refresh(seat, bet ? bet.rank + 1 : 0, Boolean(bet?.paid), offers[bet?.offer ?? 0].ink);
  const hash = wagers ? '#wager' : '#abacus';
  if (location.hash !== hash) history.replaceState(null, '', hash);
}
$('#previous').onclick = () => choose((selected.offer + 2) % 3, selected.rank);
$('#next').onclick = () => choose((selected.offer + 1) % 3, selected.rank);
addEventListener('keydown', (e) => {
  if (busy()) return;
  if (e.key === 'Escape') {
    if (wagers) view(false);
    else if (seat) inspect(0);
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    const d = e.key === 'ArrowUp' ? -1 : 1;
    if (wagers) choose((3 + selected.offer + d) % 3, selected.rank);
    else inspect((4 + seat + d) % 4);
    e.preventDefault();
  } else if (wagers && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    choose(selected.offer, (selected.rank + (e.key === 'ArrowLeft' ? 2 : 1)) % 3);
    e.preventDefault();
  }
});
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse')
    pointer.set((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight);
});
function cover(b, x, y, w, h) {
  const key = [x, y, w, h].map(Math.round).join();
  if (b.dataset.bounds === key) return;
  b.dataset.bounds = key;
  b.style.left = x + 'px';
  b.style.top = y + 'px';
  b.style.width = w + 'px';
  b.style.height = h + 'px';
}

function align() {
  if (wagers) {
    if (compact) return;
    marks.forEach((row, i) => row.forEach((b, j) => cover(b, ...boardView.bounds(lens, i, j))));
  } else {
    const screen = (x, y) => frame.localToWorld(vec(x, y, 0.148)).project(lens);
    clock.rows.forEach(({ y }, i) => {
      const a = screen(-3.84, y + 0.317),
        b = screen(3.84, y - 0.317);
      cover(
        seatButtons[i],
        (1 + a.x) * innerWidth * 0.5,
        (1 - a.y) * innerHeight * 0.5,
        (b.x - a.x) * innerWidth * 0.5,
        (a.y - b.y) * innerHeight * 0.5,
      );
    });
  }
}
// The larger buttons below the board duplicate the inlaid targets on touch screens.
$('#chamber').addEventListener('click', (e) => {
  if (!compact || !wagers || busy() || turn !== 0) return;
  for (const [i, o] of offers.entries()) {
    for (let j = 0; j < o.marks.length; j++) {
      const [x, y, w, h] = boardView.bounds(lens, i, j);
      if (e.clientX >= x && e.clientX <= x + w && e.clientY >= y - 5 && e.clientY <= y + h + 5)
        return choose(i, j);
    }
  }
});
function resize() {
  lens.aspect = innerWidth / innerHeight;
  compact = lens.aspect <= 1.08;
  document.body.classList.toggle('compact', compact);
  lens.fov = (2 * Math.atan(0.203 * Math.max(1, (compact ? 1.358 : 1.558) / lens.aspect)) * 180) / Math.PI;
  lens.clearViewOffset();
  if (compact) {
    const offset = Math.min(0.145, Math.max(0.04, lens.aspect * 0.27 - 0.1));
    lens.setViewOffset(innerWidth, innerHeight, 0, innerHeight * offset, innerWidth, innerHeight);
  }
  lens.updateProjectionMatrix();
  render.setPixelRatio(Math.min(1.5, devicePixelRatio));
  render.setSize(innerWidth, innerHeight, false);
  marks.flat().forEach((b) => {
    b.removeAttribute('style');
    delete b.dataset.bounds;
  });
  summary();
}
function setTable(u) {
  const k = easing(u, 0, 1);
  const lift = Math.sin(k * Math.PI);
  const lean = 0.765;
  axle.position.set(0, 1.954 + 0.077 * k + lift * 1.12, 0.267 - 0.054 * k);
  axle.rotation.x = -lean - (Math.PI - lean) * k;
  const angle = axle.rotation.x + 0.332;
  base.visible = Math.cos(angle) > -0.18;
  back.visible = Math.cos(angle) < 0.18;
  base.scale.set(0.96, 0.96 - lift * 0.1, 0.961);
  back.scale.set(1.086 + lift * 0.142, 1.086 + lift * 0.13, 1.086);
  timber.visible = lift > 0.73;
  lower.material.opacity = 0.84 * (1 - k);
  shadow.material.opacity = 0.93 - 0.47 * lift;
  const t = requestReduced.matches ? 0 : time;
  if (oldDesk.visible) glint(t, 1 - k);
  else fresco.move(t, 1 - k);
}
function tick(stamp) {
  requestAnimationFrame(tick);
  const reduce = requestReduced.matches;
  const dt = Math.min(0.075, (stamp - last) * 0.001);
  const goal = wagers ? 0 : 1;
  const moving = busy() || turn !== goal || time - entered < 1.6;
  if (dt < (moving ? 0.013 : 0.031)) return;
  last = stamp;
  time += dt;
  turn = reduce ? goal : T.MathUtils.clamp(turn + (wagers ? -1 : 1) * dt * 1.26, 0, 1);
  if (reduce) look.set(0, 0);
  else look.lerp(pointer, 1 - Math.exp(-3 * dt));
  lens.position.set(look.x * 0.815, 9.55 + look.y * 0.183, 22);
  lens.lookAt(0, 2.386, 0);
  lens.updateMatrixWorld();
  setTable(turn);
  if (base.visible) {
    let travel;
    if (previewStart !== null) {
      travel = reduce ? 1 : easing(time - previewStart, 1.01, 2.37);
      const o = offers[selected.offer],
        target = o.marks[selected.rank];
      const delta = target - Math.round(T.MathUtils.lerp(o.now, target, travel));
      $('#desc').textContent = delta ? amountLeft(selected.offer, delta) : 'Mark reached';
      if (time - previewStart > (reduce ? 0.49 : 2.94)) payment(true);
    }
    const fill =
      reduce || !wagers || previewStart !== null
        ? 1
        : easing(time - entered, entered ? 0.652 : 0.09, entered ? 1.49 : 0.95);
    boardView.draw(selected, hover, fill, travel);
  }
  if (back.visible) {
    clock.rows.forEach(({ select }, i) => {
      select.visible = i === seat || i === hover;
      select.material.opacity = i === seat ? 0.382 : 0.21;
    });
    const paidCount = clock.slide(
      reduce || slideStart === null ? 10 : time - slideStart - 0.738,
      Boolean(bet?.paid),
      bet ? bet.rank + 1 : 0,
      reduce,
    );
    if (slideStart !== null && paidCount > arrived) {
      arrived = paidCount;
      clack.play();
      if (paidCount === bet.rank + 1) {
        slideStart = null;
        summary();
      }
    }
  }
  align();
  if (!oldDesk.visible) fresco.expose(turn, moving);
  render.render(scene, lens);
  if (!document.body.dataset.ready) document.body.dataset.ready = 'yes';
}
resize();
addEventListener('resize', resize);
requestAnimationFrame(tick);

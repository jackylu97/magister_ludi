import { T, anchor, bake, canvas, rand, vec } from './studio.js';
import { handOfTheSun } from './astrolabe.js';
import { desk } from './desk.js';
import { instrument } from './instrument.js';
import { magister } from './magisters.js';
import { observatory } from './observatory.js';
import { award, fmt, offers, players } from './table.js';
import { loadArt, tarot } from './tarot.js';

const $ = (selector) => document.querySelector(selector);
const surface = $('#chamber');
const renderer = new T.WebGLRenderer({ canvas: surface, antialias: true, alpha: false });
const scene = new T.Scene();
scene.background = new T.Color(0x130d23);
const lens = new T.PerspectiveCamera(34.5, 1.6, 0.5, 90);
scene.add(lens);
const room = anchor(scene);
observatory(room);
const seats = [0, 1, 2].map((i) => bake(magister(scene, i)));
const flames = [];
desk(room, flames);
bake(room);
const levitate = handOfTheSun(scene);
const clock = instrument(scene);
const cards = tarot(lens, await loadArt());
const grain = canvas(256, 256, (p, w, h) => {
  const bits = p.createImageData(w, h);
  for (let k = 0; k < bits.data.length; k += 4) {
    bits.data[k] = bits.data[k + 1] = bits.data[k + 2] = rand() * 255;
    bits.data[k + 3] = 255;
  }
  p.putImageData(bits, 0, 0);
});
$('#finish').style.setProperty('--grain', 'url(' + grain.image.toDataURL() + ')');
grain.dispose();

const motes = Array.from({ length: 76 }, () => ({
  x: (rand() - 0.5) * 15,
  y: rand() * 7,
  z: rand() * 6 - 4.26,
  phase: rand() * 6.28,
}));
const dustGeo = new T.BufferGeometry();
const xyz = new T.BufferAttribute(new Float32Array(motes.length * 3), 3);
dustGeo.setAttribute('position', xyz);
const dust = new T.Points(
  dustGeo,
  new T.PointsMaterial({
    color: 0xffcf77,
    size: 0.048,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: T.AdditiveBlending,
    map: canvas(32, 32, (p) => {
      const g = p.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.39, '#fff8');
      g.addColorStop(1, '#fff0');
      p.fillStyle = g;
      p.fillRect(0, 0, 32, 32);
    }),
  }),
);
dust.frustumCulled = false;
scene.add(dust);

const state = { deal: location.hash === '#wager', seat: 0, offer: 0, rank: 1, sealed: false, paid: false };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const pointer = new T.Vector2(0, 0);
const shift = new T.Vector2(0, 0);
let progress = Number(state.deal),
  time = 0,
  last = 0,
  slideStart = -4,
  sounded = 0,
  seatHover = -1,
  hover = [-1, -1];
let mobile = false,
  busy = false,
  showAward = false;
let draft, audio;
const seatButton = [],
  markButton = [];
const target = $('#commit');
const mode = $('#switch');

// Only direct actions produce sound. A short wooden knock as a bead lands.
function strike(tone, volume = 0.034, duration = 0.15, delay = 0) {
  if (!audio || audio.state !== 'running') return;
  const now = audio.currentTime + delay;
  for (const [mult, level] of [
    [1, 1],
    [2.005, 0.28],
    [3.93, 0.108],
  ]) {
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.frequency.value = tone * mult;
    g.gain.setValueAtTime(0.00001, now);
    g.gain.linearRampToValueAtTime(level * volume, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.00001, now + duration);
    o.connect(g).connect(audio.destination);
    o.start(now);
    o.stop(now + duration + 0.01);
  }
}
addEventListener('pointerdown', () => {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') void audio.resume();
});

function action(parent, copy, handler) {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', copy);
  b.addEventListener('click', handler);
  $(parent).append(b);
  return b;
}
for (const [i, p] of players.entries()) {
  const seat = action('#seats', p.name + ', ' + award(p.beads.length), () => inspect(i));
  seatButton.push(seat);
  seat.onpointerenter = () => {
    seatHover = i;
  };
  seat.onpointerleave = () => {
    seatHover = -1;
  };
}
for (const [i, w] of offers.entries()) {
  const group = w.marks.map((m, j) =>
    action('#marks', w.name + ', ' + fmt(m) + ' for ' + award(j + 1), () => choose(i, j)),
  );
  markButton.push(group);
}

function choose(i, j) {
  if (!state.deal || busy) return;
  state.offer = i;
  state.rank = j;
  strike([392, 493.88, 587.33][j], 0.036, 0.24);
  summary();
}

function inspect(i) {
  if (state.deal || busy) return;
  state.seat = i;
  strike([293.66, 392, 349.23, 440][i]);
  summary();
}

function toggle(deal) {
  if (busy) return;
  // Cancelling a second deal restores the sealed wager on the instrument.
  if (deal) draft = { offer: state.offer, rank: state.rank };
  else if (draft) Object.assign(state, draft);
  hover = [-1, -1];
  seatHover = -1;
  surface.style.cursor = '';
  state.deal = deal;
  state.seat = 0;
  strike(deal ? 294 : 247, 0.031, 0.54);
  strike(deal ? 440 : 370, 0.027, 0.61, 0.073);
  summary();
}

function summary() {
  const i = state.seat,
    p = players[i],
    mine = i === 0;
  const offer = offers[mine ? state.offer : p.offer],
    rank = mine ? state.rank : p.mark;
  const amount = rank + 1,
    mark = offer.marks[rank],
    now = mine ? offer.now : p.now;
  const has = mine && state.paid,
    before = p.beads.length;
  const gained = state.sealed ? state.rank + 1 : 0;
  const w = offers[state.offer];
  const caption = has ? before + amount : before;
  const simple = mine && !state.sealed && !state.deal;
  let note = '',
    metric = '',
    desc = '',
    button = '';
  if (state.deal) {
    metric = offer.name + ' · ' + fmt(mark) + ' for ' + award(amount);
    desc =
      now >= mark
        ? 'Already reached. You receive the bead immediately.'
        : 'Reach this mark before Age III ends. A lower mark pays nothing.';
    button = 'Seal wager';
  } else if (simple) {
    metric = '“What will you wager, Lorenzo?”';
    button = 'Choose a wager';
  } else {
    note = p.name + '   ·   ' + caption + ' of 7 beads';
    metric = offer.name + '   ·   ' + fmt(has ? Math.max(now, mark) : now) + ' / ' + fmt(mark);
    desc = has
      ? (showAward ? 'Payout preview   ·   ' : 'Wager fulfilled   ·   ') + award(amount) + ' earned'
      : fmt(mark - now) + ' more for ' + award(amount) + ' before Age III ends';
    button = !mine ? 'Your seat' : has ? 'Try another wager' : 'Preview payout';
  }
  mode.textContent = state.deal ? 'The Abacus' : state.sealed ? 'Try another wager' : 'The Wager';
  $('.frontispiece').hidden = !state.deal;
  $('#detail').className = state.deal ? 'dealing' : simple ? 'simple' : '';
  $('#note').textContent = note;
  $('#metric').textContent = metric;
  $('#desc').textContent = desc;
  $('#commit span').textContent = button;
  $('#seats').hidden = state.deal;
  $('#marks').hidden = !state.deal;
  $('#narrow').hidden = !(state.deal && mobile);
  seatButton.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
  seatButton[0].setAttribute(
    'aria-label',
    'Lorenzo, ' + award(players[0].beads.length + (state.paid ? gained : 0)),
  );
  markButton.forEach((buttons, n) =>
    buttons.forEach((b, j) => {
      b.hidden = mobile && n !== state.offer;
      b.setAttribute('aria-pressed', String(n === state.offer && state.rank === j));
    }),
  );
  if (!state.deal) clock.refresh(i, gained, state.paid, w.ink);
  const active = state.deal ? '#wager' : '#abacus';
  if (location.hash !== active) history.replaceState(null, '', active);
}

function awardBeads(preview) {
  state.paid = true;
  showAward = preview;
  slideStart = time + (state.deal ? 0.65 : 0);
  sounded = 0;
  if (state.deal) toggle(false);
  else summary();
  busy = true;
  target.disabled = mode.disabled = true;
}
mode.onclick = () => toggle(!state.deal);
target.onclick = () => {
  if (busy) return;
  if (state.deal) {
    const o = offers[state.offer];
    draft = null;
    state.sealed = true;
    state.paid = false;
    if (o.now >= o.marks[state.rank]) awardBeads(false);
    else toggle(false);
  } else if (state.seat !== 0) inspect(0);
  else if (!state.sealed || state.paid) toggle(true);
  else awardBeads(true);
};
function pageCard(step) {
  choose((state.offer + step + 3) % 3, state.rank);
}
$('#prev').onclick = () => pageCard(-1);
$('#next').onclick = () => pageCard(1);
const seatMap = [2, 1, 3];
function overMask() {
  const face = vec();
  for (const [i, m] of seats.entries()) {
    m.userData.face.getWorldPosition(face).project(lens);
    const radius = 0.115 * Math.min(1, lens.aspect / 1.55);
    if (Math.hypot((pointer.x - face.x) * lens.aspect, pointer.y - face.y) < radius * 1.68)
      return seatMap[i];
  }
  return -1;
}
function move(e) {
  pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (2 * e.clientY) / innerHeight);
  if (e.target === surface && !state.deal) {
    seatHover = overMask();
    surface.style.cursor = seatHover > 0 ? 'pointer' : '';
    return;
  }
  if (e.target !== surface || progress < 0.93) {
    hover = [-1, -1];
    surface.style.cursor = '';
    return;
  }
  hover = cards.pick(pointer, true);
  surface.style.cursor = hover[0] >= 0 ? 'pointer' : '';
}
addEventListener('pointermove', move);
surface.onclick = (e) => {
  move(e);
  if (!state.deal) {
    if (seatHover > 0) inspect(seatHover);
    return;
  }
  if (progress < 0.95) return;
  const [i, j] = cards.pick(pointer);
  if (i !== -1) choose(i, j);
};
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.deal) toggle(false);
  else if (e.key === 'Escape' && state.seat !== 0) inspect(0);
  else if (e.key === 'ArrowRight' && state.deal) pageCard(1);
  else if (e.key === 'ArrowLeft' && state.deal) pageCard(-1);
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    const n = e.key === 'ArrowDown' ? 1 : -1;
    if (state.deal) choose(state.offer, (state.rank + n + 3) % 3);
    else inspect((state.seat + n + 4) % 4);
    e.preventDefault();
  }
});
function resize() {
  lens.aspect = innerWidth / innerHeight;
  mobile = lens.aspect < 1.08;
  const frame = mobile ? 1.074 : 1.555;
  lens.fov = (2 * Math.atan(0.31 * Math.max(1, frame / lens.aspect)) * 180) / Math.PI;
  lens.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight, false);
  summary();
}
function cover(b, x, y, w, h) {
  const key = [x, y, w, h].map(Math.round).join();
  if (b.dataset.bounds === key) return;
  b.dataset.bounds = key;
  b.style.left = x + 'px';
  b.style.top = y + 'px';
  b.style.width = w + 'px';
  b.style.height = h + 'px';
}
function alignButtons() {
  if (!state.deal) {
    clock.rows.forEach(({ y }, i) => {
      const a = vec(-3.84, y + 0.311, 0.24).project(lens);
      const b = vec(3.84, y - 0.311, 0.24).project(lens);
      cover(
        seatButton[i],
        (1 + a.x) * innerWidth * 0.5,
        (1 - a.y) * innerHeight * 0.5,
        (b.x - a.x) * innerWidth * 0.5,
        (a.y - b.y) * innerHeight * 0.5,
      );
    });
  } else {
    markButton.forEach((buttons, i) =>
      buttons.forEach((b, j) => {
        if (!b.hidden) cover(b, ...cards.bounds(lens, i, j));
      }),
    );
  }
}
function tick(stamp) {
  requestAnimationFrame(tick);
  const reduce = reduced.matches,
    goal = Number(state.deal);
  const active = busy || goal !== progress;
  const dt = Math.min(0.08, (stamp - last) * 0.001);
  if (dt < (active ? 0.014 : 0.03)) return;
  last = stamp;
  time += dt;
  progress = reduce ? goal : T.MathUtils.clamp(progress + (goal ? 1 : -1) * dt * 1.48, 0, 1);
  const k = progress * progress * (3 - 2 * progress);
  if (!reduce) shift.lerp(pointer, 1 - Math.exp(-dt * 3.04));
  else shift.set(0, 0);
  lens.position.set(shift.x * 0.44, 5.55 + shift.y * 0.167 + k * 0.24, 14 - k * 0.32);
  lens.lookAt(shift.x * 0.037, 2.05 - 0.041 * shift.y - 0.486 * k, 0);
  lens.updateMatrixWorld();
  seats.forEach((figure, i) => {
    const selected = state.seat === seatMap[i];
    const light = figure.userData.nimbus.material;
    const power = selected ? 1.12 : seatHover === seatMap[i] ? 0.63 : 0.02;
    light.opacity += (power - light.opacity) * (reduce ? 1 : Math.min(1, dt * 6));
    const idle = reduce ? 0 : 0.012 * Math.sin(time * 1.32 + i * 1.83);
    const bow = selected && !reduce ? 0.076 : 0;
    figure.rotation.x += (idle + bow - figure.rotation.x) * Math.min(1, dt * 4);
  });
  levitate(reduce ? 0 : time);
  for (const { flame, light, phase } of flames) {
    const wave = reduce ? 0 : Math.sin(time * 4.71 + phase) + 0.43 * Math.sin(time * 11.2 + phase * 2);
    flame.rotation.z = wave * 0.114;
    flame.scale.y = 1 + wave * 0.108;
    light.material.opacity = 0.916 + wave * 0.098;
  }
  for (const [j, m] of motes.entries()) {
    const t = reduce ? 0 : time;
    xyz.setXYZ(j, m.x + 0.231 * Math.sin(t * 0.41 + m.phase), (m.y + t * 0.081) % 7, m.z);
  }
  xyz.needsUpdate = true;
  clock.rows.forEach(({ select }, i) => {
    select.visible = i === state.seat || i === seatHover;
    select.material.opacity = i === state.seat ? 0.405 : 0.248;
  });
  const arrived = clock.slide(
    reduce ? 10 : time - slideStart,
    state.paid,
    (state.deal && draft ? draft.rank : state.rank) + 1,
    reduce,
  );
  if (busy && arrived > sounded) {
    sounded = arrived;
    strike(963, 0.05, 0.072);
    strike(392 * 2 ** (arrived * 0.25), 0.043, 0.47);
    if (arrived === state.rank + 1) {
      busy = false;
      target.disabled = mode.disabled = false;
    }
  }
  cards.draw(progress, lens.aspect, state, hover, dt, time, reduce);
  alignButtons();
  renderer.render(scene, lens);
  if (!document.body.dataset.ready) document.body.dataset.ready = 'yes';
}
resize();
addEventListener('resize', resize);
requestAnimationFrame(tick);

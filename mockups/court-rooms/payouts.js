// Replay the same examples as decks' payoutDemo. Events and the timeline
// live separately from the little map, so replay never changes a saved turn.
import { orderDef } from '../../src/sim/statecraftData';
import { orderFaceNode, plateFigureNode } from '../../src/ui/orderFace';
import { yieldMarkNode } from '../../src/ui/yieldMark';
import { element as el } from '../../src/ui/dom';
import { plateFor } from './orderPrints';
import './payouts.css';

const cases = {
  build: {
    label: 'Construction',
    note: 'A military purchase in Aldermarch',
    events: [
      {
        card: 'theArmyContractors',
        mark: 'keep',
        voice: 'production',
        amount: 40,
        target: 'west',
        result: 'Granary',
        detail: '3 turns early',
      },
    ],
  },
  battle: {
    label: 'Battle',
    note: 'A defeated unit of strength 14',
    events: [{ card: 'theRansoms', mark: 'blades', voice: 'gold', amount: 28, target: 'gold' }],
  },
  draft: {
    label: 'New draft',
    note: 'A town founded at Hollowmere',
    events: [
      {
        card: 'magisterialTheHeralds',
        mark: 'banner',
        voice: 'culture',
        amount: 30,
        target: 'culture',
        result: 'A new draft',
        detail: 'Ready to choose',
      },
    ],
  },
  turn: {
    label: 'Turn start',
    note: 'Since your last turn',
    events: [
      {
        card: 'expansionistGranaryLevies',
        mark: 'grain',
        voice: 'production',
        amount: 15,
        target: 'west',
        result: 'Library',
        detail: '1 turn early',
      },
      {
        card: 'theRoyalWorkshops',
        mark: 'arches',
        voice: 'production',
        amount: 8,
        target: 'east',
        result: 'Walls',
        detail: '2 turns early',
      },
      { card: 'illuminatedTreatises', mark: 'codex', voice: 'culture', amount: 24, target: 'culture' },
    ],
  },
  scaler: {
    label: 'Growth',
    note: 'A trading post opens',
    ticks: [
      { name: 'The Book of Settlements', from: '+8%', to: '+10%', voice: 'gold' },
      { name: 'The Karum of Kanesh', from: '+1 route', to: '+2 routes', have: 3, need: 3 },
    ],
  },
};

const clamp = (v) => Math.max(0, Math.min(1, v));
const part = (time, start, duration) => clamp((time - start) / duration);
const ease = (x) => 1 - (1 - x) ** 3;
const stagger = 450;
const tokens = 7;
const flight = 510;
const gap = 44;
const sendAt = 940;
const hitAt = sendAt + flight + (tokens - 1) * gap;
const centre = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};
function position(node, x, y) {
  node.style.left = x + 'px';
  node.style.top = y + 'px';
}
function place(node, x, y, top, bottom) {
  const hw = node.offsetWidth / 2 + 9;
  position(
    node,
    Math.max(hw, Math.min(innerWidth - hw, x)),
    Math.max(top + node.offsetHeight, Math.min(y, bottom)),
  );
}

// Use the Council's own type, print blocks, numbers and yield marks.
function cardFace({ card, voice, amount, mark }) {
  const def = orderDef(card);
  const face = orderFaceNode(card, {
    where: 'played',
    inControl: true,
    plate: { kind: 'pays', figures: [{ voice, amount }] },
  });
  const art = plateFor(card, def.decks[0], true, def.rarity, mark);
  face.style.setProperty('--picture', art.mark);
  face.style.setProperty('--sky', art.land);
  face.querySelector('.of-sub')?.remove();
  return face;
}
function receipt(event, where) {
  const result = el('div', 'pay-receipt');
  const card = orderDef(event.card).name;
  const heading = event.result ? (event.target === 'culture' ? 'Opened' : 'Finished') : 'Treasury';
  const title = event.result ?? '+' + event.amount + ' ' + event.voice;
  result.append(el('span', 'pay-overline', heading), el('strong', '', title), el('span', 'pay-by', card));
  if (event.detail) result.append(el('small', '', [where, event.detail].filter(Boolean).join(' · ')));
  return result;
}
function makePayment(layer, event, target, index) {
  const holder = el('div', 'pay-reveal');
  const face = cardFace(event);
  const fig = face.querySelector('.of-pay-fig b');
  const plate = face.querySelector('.of-pay');
  const result = event.result || event.target === 'gold' ? receipt(event, target.dataset.town) : null;
  const delta = plateFigureNode(event, 'pay-delta');
  holder.append(face);
  layer.append(holder, delta);
  if (result) layer.append(result);
  const coins = Array.from({ length: tokens }, () => {
    const disc = el('span', 'pay-disc');
    disc.hidden = true;
    disc.dataset.voice = event.voice;
    disc.append(yieldMarkNode(event.voice));
    layer.append(disc);
    return disc;
  });
  let from, to, bendX, bendY;
  const rest = 'translate(-50%,-100%) perspective(760px)';
  function layout({ x, y, top, bottom }) {
    holder.style.transform = rest;
    place(holder, x, y, top, bottom);
    from = centre(plate.querySelector('.yield-mark'));
    const anchor = centre(target);
    to = centre(target.querySelector('.yield-mark'));
    // A short throw to a nearby town should arc out to the side, clear of
    // the pay plate. Longer throws rise towards the banks above the map.
    const nearby = Math.abs(to.x - from.x) < 125;
    bendX = nearby ? (to.x < innerWidth / 2 ? -1 : 1) * Math.min(74, innerWidth * 0.14) : 0;
    bendY = nearby ? 0 : -Math.min(112, innerHeight * 0.14);
    const bank = !target.dataset.town;
    const under = bank || to.y - top < (result?.offsetHeight ?? 0) + 56;
    if (result) {
      result.classList.toggle('below', under);
      place(result, anchor.x, under ? anchor.y + result.offsetHeight + 46 : anchor.y - 38, top, bottom);
      result.style.setProperty('--tip', anchor.x - centre(result).x + 'px');
    }
    position(delta, anchor.x, anchor.y + (bank ? 39 : 44));
  }
  function frame(time, still) {
    const t = time - index * stagger;
    const entry = still ? part(t, 0, 125) : ease(part(t, 0, 370));
    const leave = part(t, 1600, 170);
    const paid = t >= hitAt;
    const count = still ? 1 : ease(part(t, 290, 500));
    const text = '+' + Math.round(count * event.amount);
    if (fig.textContent !== text) fig.textContent = text;
    holder.style.opacity = t < 0 ? 0 : entry * (1 - leave);
    if (!still)
      holder.style.transform =
        rest +
        ' rotateY(' +
        -84 * (1 - entry) +
        'deg) rotateZ(' +
        -8 * (1 - entry) +
        'deg) scale(' +
        (0.59 + 0.41 * entry - 0.09 * leave) +
        ')';
    plate.classList.toggle('charged', count === 1);
    for (let i = 0; i < coins.length; i++) {
      const f = part(t, sendAt + i * gap, flight);
      const disc = coins[i];
      disc.hidden = still || !f || f === 1;
      if (disc.hidden) continue;
      const bend = Math.sin(Math.PI * f);
      const x = from.x + (to.x - from.x) * f + (bendX + (i - 3) * 4) * bend;
      const y = from.y + (to.y - from.y) * f + bendY * bend;
      disc.style.transform =
        'translate3d(' +
        x +
        'px,' +
        y +
        'px,0) translate(-50%,-50%) rotate(' +
        (i - 3) * 10 * bend +
        'deg) scale(' +
        (1 + 0.18 * bend - 0.33 * f) +
        ')';
      disc.style.opacity = Math.min(1, f * 7, (1 - f) * 9);
    }
    target.classList.toggle('pay-lit', paid && t < hitAt + 850);
    delta.style.opacity =
      part(t, hitAt - 120, 130) *
      (1 - part(t, hitAt + (result?.classList.contains('below') ? 220 : 1540), 220));
    if (result)
      result.style.opacity =
        part(t, hitAt + (result.classList.contains('below') ? 390 : 0), 180) *
        (1 - part(t, hitAt + 3220, 320));
    return paid;
  }
  return { layout, frame };
}

function makeTick(layer, tick, index) {
  const note = el('div', 'pay-tick');
  const value = el('b');
  note.append(el('span', '', tick.name), value);
  if (tick.voice) note.append(yieldMarkNode(tick.voice));
  if (tick.need) for (let i = 0; i < tick.need; i++) note.append(el('i'));
  layer.append(note);
  return {
    layout({ x, y, top, bottom }) {
      place(note, x, y - index * 62, top + (1 - index) * 62, bottom);
    },
    frame(time, still) {
      const t = time - index * 90;
      const landed = t >= 240 || still;
      note.style.opacity = part(t, 0, 130) * (1 - part(t, 1000, 160));
      value.textContent = landed ? tick.to : tick.from;
      note.classList.toggle('changed', landed);
      note
        .querySelectorAll('i')
        .forEach((pip, i) => pip.classList.toggle('filled', i < tick.have - (landed ? 0 : 1)));
    },
  };
}

export function payouts(root) {
  root.innerHTML = `
    <header class="pay-top cp-wood">
      <a class="cp-button" data-back href="#orders">‹ Council</a>
      <h2>Card payouts</h2>
      <div class="pay-banks"></div>
      <a class="cp-button" href="#work">Great Work →</a>
    </header>
    <div class="pay-ground">
      <button class="pay-map" type="button" aria-label="Play payout at this point on the map"></button>
      <button type="button" class="pay-town west" data-town="Aldermarch"><span>Aldermarch</span></button>
      <button type="button" class="pay-town east" data-town="Hollowmere"><span>Hollowmere</span></button>
    </div>
    <div class="pay-layer" aria-hidden="true" inert></div>
    <div class="pay-controls cp-wood">
      <div class="pay-cases" role="group" aria-label="Payout examples"></div>
      <div class="pay-playback">
        <button class="pay-start cp-action" type="button">Replay</button>
        <div class="pay-info"><p></p><input type="range" min="0" max="100" step="1" aria-label="Replay position"></div>
        <button class="cp-button pay-slow" type="button" aria-pressed="false">½ speed</button>
      </div>
      <span class="sr-only" role="status"></span>
    </div>`;
  const q = (s) => root.querySelector(s);
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = q('.pay-layer'),
    seek = q('input'),
    start = q('.pay-start'),
    slow = q('.pay-slow');
  const targets = { west: q('.west'), east: q('.east') };
  for (const city of Object.values(targets)) city.prepend(yieldMarkNode('production'));
  const banks = { gold: 464, culture: 170, faith: 128 };
  for (const voice of Object.keys(banks)) {
    const bank = el('span', 'pay-bank');
    bank.dataset.voice = voice;
    bank.append(yieldMarkNode(voice), el('b'));
    targets[voice] = bank;
    q('.pay-banks').append(bank);
  }
  const requested = new URLSearchParams(location.search).get('payout');
  let mode = Object.hasOwn(cases, requested) ? requested : 'turn';
  let payments = [],
    run,
    last,
    elapsed,
    duration,
    origin,
    preview;
  const choices = Object.entries(cases).map(([key, { label }]) => {
    const b = el('button', 'cp-button', label);
    b.onclick = () => {
      mode = key;
      const url = new URL(location.href);
      url.searchParams.set('payout', key);
      history.replaceState(null, '', url);
      setup();
      replay();
    };
    q('.pay-cases').append(b);
    return b;
  });
  function layout() {
    const { top, bottom } = q('.pay-ground').getBoundingClientRect();
    const many = mode === 'turn';
    const width = Math.min(222, (bottom - top) * 0.42, innerWidth * (many ? 0.29 : 0.53));
    layer.style.setProperty('--order-face-width', width + 'px');
    const x = origin?.x ?? innerWidth * 0.5;
    const y = origin?.y ?? top + (bottom - top) * 0.59;
    payments.forEach((entry, i) =>
      entry.layout({
        x: many ? innerWidth / 2 + (i - 1) * (width + Math.min(innerWidth * 0.025, 28)) : x,
        y: many ? top + (bottom - top) * 0.32 + width * 0.61 : y,
        top: top + 16,
        bottom: bottom - 12,
      }),
    );
  }
  function setup() {
    pause();
    origin = null;
    elapsed = 0;
    layer.replaceChildren();
    Object.values(targets).forEach((n) => n.classList.remove('pay-lit'));
    const { note, events, ticks } = cases[mode];
    choices.forEach((b, i) => b.setAttribute('aria-pressed', Object.keys(cases)[i] === mode));
    q('.pay-info p').textContent = note;
    q('[role=status]').textContent = events
      ? events
          .map((e) => {
            const town = targets[e.target].dataset.town;
            const paid = orderDef(e.card).name + ' grants ' + e.amount + ' ' + e.voice;
            if (town) return paid + ' to ' + town + ', finishing ' + e.result + ' ' + e.detail;
            return e.result ? paid + ', opening a new draft' : paid;
          })
          .join('. ')
      : ticks.map((t) => t.name + ' ' + t.to).join('. ');
    if (ticks) {
      payments = ticks.map((tick, i) => makeTick(layer, tick, i));
      duration = 1300;
    } else {
      payments = events.map((event, i) => makePayment(layer, event, targets[event.target], i));
      duration = hitAt + 3560 + (payments.length - 1) * stagger;
    }
    layout();
  }
  function paint() {
    seek.value = Math.round((100 * elapsed) / duration);
    const totals = { ...banks };
    payments.forEach((entry, i) => {
      const paid = entry.frame(elapsed, media.matches);
      const e = cases[mode].events?.[i];
      if (paid && Object.hasOwn(totals, e.target)) totals[e.target] += e.amount;
    });
    for (const [key, n] of Object.entries(totals)) {
      const bank = targets[key];
      const fig = bank.querySelector('b');
      if (fig.textContent !== String(n)) {
        fig.textContent = n;
        bank.ariaLabel = n + ' ' + key;
      }
    }
  }
  function pause() {
    cancelAnimationFrame(run);
    run = null;
    preview = false;
    start.textContent = elapsed > 0 && elapsed < duration ? 'Resume' : 'Replay';
  }
  function step(now) {
    elapsed = Math.min(
      duration,
      elapsed + (now - last) * (slow.getAttribute('aria-pressed') === 'true' ? 0.5 : 1),
    );
    last = now;
    paint();
    if (elapsed < duration) run = requestAnimationFrame(step);
    else pause();
  }
  function replay(resume = false) {
    pause();
    if (!resume || elapsed >= duration) elapsed = 0;
    start.textContent = 'Pause';
    last = performance.now();
    step(last);
  }
  start.onclick = () => (run ? pause() : replay(!preview));
  slow.onclick = () => slow.setAttribute('aria-pressed', slow.getAttribute('aria-pressed') !== 'true');
  seek.oninput = () => {
    elapsed = (duration * Number(seek.value)) / 100;
    pause();
    paint();
  };
  q('.pay-ground').onclick = (e) => {
    origin = e.detail ? { x: e.clientX, y: e.clientY - 30 } : centre(e.target);
    layout();
    replay();
  };
  function resize() {
    if (root.hidden || !payments.length) return;
    layout();
    paint();
  }
  new ResizeObserver(resize).observe(q('.pay-ground'));
  media.addEventListener('change', resize);
  return {
    show() {
      setup();
      // Open on a representative frame so even a late look at the study
      // shows the cards. Play runs the full sequence from its first frame.
      elapsed = mode === 'scaler' ? 620 : mode === 'turn' ? 1575 : 1140;
      preview = true;
      paint();
      start.textContent = 'Play';
    },
    hide() {
      pause();
      layer.replaceChildren();
      payments = [];
    },
  };
}

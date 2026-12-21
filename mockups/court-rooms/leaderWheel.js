import { anchor, bake, ball, glow, pin, ring, rod, star, tau } from '../court-of-seven/studio';
import { DECK_WORDS } from '../../src/sim/statecraftData';
import { leaderArchNode, leaderPennantNode } from '../../src/ui/leaderCards';
import { makeFigure } from './cabinetFigures';
import { instrument } from './firmament';
import { interior } from './interior';
import './leaderWheel.css';

// The positions belong to the six decks. The leaders who meet at each pair come from the roster.
const styles = [
  { id: 'dominion', name: 'Warfare', figure: 'pennant/#ffe1a3', ink: '#952035' },
  { id: 'expansionist', name: 'Expansion', figure: 'harvest', ink: '#175744' },
  { id: 'commerce', name: 'Trade', figure: 'ship/#ffe5a2', ink: '#154863' },
  { id: 'magisterial', name: 'Culture', figure: 'crown', ink: '#542461' },
  { id: 'scientific', name: 'Science', figure: 'armillary/#67eaea', ink: '#172e79' },
  { id: 'devotion', name: 'Faith', figure: 'chalice/#f3ce78', ink: '#803640' },
].map((style, i) => ({
  ...style,
  x: (i < 3 ? -1 : 1) * (i % 3 === 1 ? 0.402 : 0.34),
  y: ((i % 3) - 1) * 0.282,
}));
const styleName = (id) => styles.find((s) => s.id === id)?.name ?? DECK_WORDS[id];
const gold = '#ffcc70';

// The brass ring lives on the same plane as the painted stars. Its six fittings
// stay centred on the HTML controls, including when the wheel gets taller on phones.
function dial(backdrop, buttons) {
  const frame = anchor(backdrop);
  const hoop = anchor(frame);
  for (const [r, t] of [
    [3.79, 0.012],
    [3.95, 0.034],
    [4.11, 0.022],
  ])
    ring(hoop, 0, 0, 0, r, t, gold, 'METAL', 128);
  for (let i = 0; i < 144; i++) {
    const a = (i * tau) / 144,
      x = Math.cos(a),
      y = Math.sin(a);
    rod(hoop, [x * 3.95, y * 3.95, 0], [x * 4.11, y * 4.11, 0], i % 3 ? 0.007 : 0.018, gold);
    if (i % 12 === 0) star(hoop, 4.03 * x, 4.03 * y, 0.06, 0.155, gold);
    if (i % 12 === 6) ball(hoop, 4.03 * x, 4.03 * y, 0.04, 0.063, 0.063, 0.04, '#ffbd54');
  }
  interior(bake(hoop));
  const pieces = styles.map(({ x, ink, figure }) => {
    const piece = anchor(frame, x * 10, 0, 0.25);
    const base = anchor(piece);
    pin(base, 0, 0, 0, 0.61, 0.12, ink, 'MATTE', 56).rotation.x = Math.PI / 2;
    for (const [r, t] of [
      [0.607, 0.034],
      [0.551, 0.012],
    ])
      ring(base, 0, 0, 0.065, r, t, gold, 'METAL', 64);
    interior(bake(base));
    const rays = anchor(piece, 0, 0, -0.13);
    for (let j = 0; j < 24; j++) {
      const a = (tau * j) / 24;
      rod(
        rays,
        [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0],
        [Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0],
        0.044,
        gold,
        'METAL',
        0.002,
        5,
      );
    }
    interior(bake(rays));
    const light = glow(piece, 0, 0, -0.24, 3.2, 3.2, '#ffa436', 1.24);
    const model = makeFigure(figure);
    model.position.set(0, -0.057, 0.62);
    piece.add(model);
    return { piece, rays, light, model };
  });
  return (time, look, angle, renderer, rect) => {
    const h = (10 * rect.height) / rect.width;
    frame.position.y = h * 0.042;
    hoop.scale.y = (h * 0.47) / 4.03;
    pieces.forEach(({ piece, rays, light, model }, i) => {
      const { x, y } = styles[i];
      const selected = buttons[i].getAttribute('aria-pressed') === 'true';
      const hot = time > 0 && buttons[i].matches(':hover,:focus-visible');
      piece.position.y = -y * h;
      piece.scale.setScalar((rect.width < 500 ? 1.13 : 1) * (hot ? 1.09 : selected ? 1.04 : 0.94));
      rays.visible = light.visible = selected;
      rays.rotation.z = 0.06 * time * (x < 0 ? 1 : -1);
      model.rotation.y = 0.2 + look.x * 0.16 + (hot ? 0.32 : 0);
    });
  };
}

// Small engraved emblems for choosing a leader without using the wheel.
const emblems = {
  roster:
    '<path d="M11 11H4v21l7-4 3 2M29 11h7v21l-7-4-3 2M13 7h14v21l-7-5-7 5z"/><path fill="currentColor" d="m20 11 1.2 3.8L25 16l-3.8 1.2L20 21l-1.2-3.8L15 16l3.8-1.2z"/>',
  deal: '<g transform="rotate(-16 20 20)"><rect x="7" y="7" width="26" height="26" rx="4"/><g fill="currentColor" stroke="none"><circle cx="13" cy="13" r="2.3"/><circle cx="27" cy="13" r="2.3"/><circle cx="20" cy="20" r="2.3"/><circle cx="13" cy="27" r="2.3"/><circle cx="27" cy="27" r="2.3"/></g></g>',
};
function shortcut(action, title, description, attrs = '') {
  return `<button data-${action} ${attrs} aria-label="${title}" aria-description="${description}">
    <svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">${emblems[action]}</svg>
    <span>${title}<small>${description}</small></span>
  </button>`;
}

function allDecksButton(leader) {
  const colors = ['#c5303f', '#e77125', '#e0ab33', '#328f68', '#2b69ba', '#8744a1'];
  const cards = colors.map(
    (color, i) => `
    <g transform="rotate(${(i - 2.5) * 22} 26 36)">
      <rect x="19" y="5" width="14" height="26" rx="1.5" fill="${color}" stroke="#ffdb8c" stroke-width="1.5"/>
      <path d="m26 9 2.5 3-2.5 3-2.5-3z" fill="#fff1bb"/>
    </g>`,
  );
  return `<button data-all aria-description="${leader.name} draws from all six decks">
    <svg viewBox="-4 0 60 36" aria-hidden="true">${cards.join('')}</svg>
    All decks
  </button>`;
}

export function leaderWheel(root, faces, { onChange, draw }) {
  const $ = (selector) => root.querySelector(selector);
  const all = faces.find((f) => f.rainbow);
  const pairs = faces.filter((f) => !f.rainbow);
  const match = (a, b) => pairs.find((f) => f.deckIds.includes(a) && f.deckIds.includes(b));
  const sorted = [...faces].sort((a, b) => a.name.localeCompare(b.name));
  $('.lw-picker').innerHTML = `
    <div class="lw-wheel" role="group" aria-label="Choose two playstyles">
      <div class="lw-burst" aria-hidden="true"></div>
      <div class="lw-prompt" role="status">
        <span aria-hidden="true">✦</span>
        <p></p>
        <div aria-hidden="true"><i></i><i></i></div>
      </div>
      <figure class="lw-frame" hidden>
        <div class="lw-portrait"></div>
        <figcaption>
          <button data-previous aria-label="Previous leader">‹</button>
          <div aria-live="polite" aria-atomic="true"><h2></h2><p></p></div>
          <button data-next-face aria-label="Next leader">›</button>
        </figcaption>
      </figure>
      ${styles
        .map(
          (
            s,
          ) => `<button class="lw-style" data-style="${s.id}" style="left:${50 + s.x * 100}%;top:${45.8 + s.y * 100}%">
          <span>${s.name}</span>
        </button>`,
        )
        .join('')}
    </div>
    ${all ? allDecksButton(all) : ''}`;
  $('.lw-tools').innerHTML = [
    shortcut('roster', 'All leaders', `Browse all ${faces.length} leaders by name`, 'aria-haspopup="dialog"'),
    shortcut('deal', 'Random', 'Let fate choose your leader'),
  ].join('');
  const list = document.createElement('dialog');
  list.className = 'cp-box cp-wood lw-list';
  list.setAttribute('aria-label', 'All leaders');
  list.innerHTML = `<form method="dialog"><button class="cp-button" aria-label="Close">×</button></form>
    <h2>All leaders</h2>
    <div>${sorted
      .map(
        (f, i) => `<button data-face="${i}">
      <span>${f.name}<small>${f.rainbow ? 'All six decks' : f.deckIds.map(styleName).join(' · ')}</small></span>
    </button>`,
      )
      .join('')}</div>`;
  root.append(list);
  const names = [...list.querySelectorAll('[data-face]')];
  const buttons = [...root.querySelectorAll('[data-style]')];
  const stage = $('.lw-wheel');
  let selected, paint;
  let active = [];

  // A partial pair has just one active style and no leader, even on hover.
  function select(face = null, pending = null) {
    selected = face;
    active = face && !face.rainbow ? face.deckIds : [];
    if (pending) active = [pending];
    buttons.forEach((b) => b.setAttribute('aria-pressed', active.includes(b.dataset.style)));
    names.forEach((b, i) => b.setAttribute('aria-pressed', sorted[i] === face));
    $('[data-all]')?.setAttribute('aria-pressed', face === all);

    $('.cp-gallery').classList.toggle('has-leader', !!face);
    $('.lw-prompt').hidden = !!face;
    $('.lw-prompt p').textContent = pending ? 'Choose a second playstyle' : 'Choose two playstyles';
    $('.lw-prompt').classList.toggle('has-first', !!pending);
    $('.lw-frame').hidden = !face;
    $('.lw-frame h2').textContent = face?.name ?? '';
    $('.lw-frame h2').classList.toggle('is-long', !!face && face.name.length > 15);
    $('.lw-frame p').textContent = face?.people ?? '';
    if (face) {
      $('.lw-portrait').replaceChildren(
        leaderArchNode(face, { color: face.colors.primary, secondary: face.colors.secondary }),
        leaderPennantNode(face.colors, face.id),
      );
    } else $('.lw-portrait').replaceChildren();
    onChange(face);
    draw();
  }

  buttons.forEach((b, i) => {
    const { id, name } = styles[i];
    b.setAttribute('aria-label', [name, DECK_WORDS[id]].join(', '));
    b.onclick = () => {
      // Removing one half of a pair keeps the other playstyle selected.
      if (active.includes(id))
        return select(
          null,
          active.find((other) => other !== id),
        );
      if (active.length === 1) return select(match(active[0], id));
      select(null, id);
    };
  });
  names.forEach((b, i) => {
    const f = sorted[i];
    b.prepend(leaderPennantNode(f.colors, f.id));
    b.onclick = () => {
      list.close();
      select(f);
    };
  });
  $('[data-roster]').onclick = () => {
    list.showModal();
    (list.querySelector('[aria-pressed=true]') ?? names[0]).focus();
  };
  if (all) $('[data-all]').onclick = () => select(selected === all ? null : all);
  $('[data-deal]').onclick = () => {
    const others = faces.filter((f) => f !== selected);
    select(others[Math.floor(Math.random() * others.length)]);
  };
  const step = (delta) => select(faces[(faces.indexOf(selected) + delta + faces.length) % faces.length]);
  $('[data-previous]').onclick = () => step(-1);
  $('[data-next-face]').onclick = () => step(1);
  root.addEventListener('keydown', (e) => {
    if (root.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape' && active.length === 1) {
      e.stopPropagation();
      select();
    }
    if (selected && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  return {
    show: select,
    render(renderer, time, look) {
      paint ??= instrument(stage, (_, backdrop) => dial(backdrop, buttons));
      paint(renderer, time, look);
    },
    close: () => list.close(),
  };
}

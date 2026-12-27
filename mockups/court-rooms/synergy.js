import { tallyOf, statecraftOf } from '../../src/sim/statecraft/draft';
import { isOrderId, orderType, orderDef, isDoctrineId, doctrineDef } from '../../src/sim/statecraftData';
import { element } from '../../src/ui/dom';
import { bindObjectHover } from '../../src/ui/objectHover';
import { inPlayLayout, beginInPlayReading } from '../../src/ui/inPlayPieces';
import { pieceTextNode } from '../../src/ui/inPlayForms';
import { plateFigureNode } from '../../src/ui/orderFace';
import { wonderPaintingUrl } from '../../src/ui/wonderPaintings';
import { greatPersonPaintingUrl } from '../../src/ui/greatPersonPaintings';
import { governmentPaintingUrl } from '../../src/ui/governmentPaintings';
import { beliefPictureUrl } from '../../src/ui/beliefPictures';
import { riteEmblem } from '../../src/ui/riteEmblems';
import { wonderNote } from './wonderNote';
import { paymentFor } from './cardPayments';
import { plateFor } from './orderPrints';
import { figureSpec } from './cabinetFigures';
import { setPlace } from './cabinetTable';
import './cabinetShowcase.css';
import { compartments } from './cabinetLayout';
import { examplesFor } from './synergyExamples';
import { positions, layoutLinks, synergyStage } from './synergyStage';
import './synergy.css';
import './cabinetCards.css';

const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const paints = {
  wonder: wonderPaintingUrl,
  legacy: greatPersonPaintingUrl,
  // A timed effect comes from a great person or from a rite.
  timed: (card) => greatPersonPaintingUrl(card) ?? riteEmblem(card).picture,
  government: governmentPaintingUrl,
  belief: beliefPictureUrl,
};
const labels = { holyCity: 'Holy city', timed: 'Temporary', open: 'Open commission' };
const span = (style, text) => element('span', style, text);
function button(style, text, action) {
  const b = element('button', style, text);
  b.type = 'button';
  b.onclick = action;
  return b;
}
function art(e) {
  const face = span('syn-art');
  const image = paints[e.form]?.(e.card);
  if (image) {
    face.style.background = 'center / cover url("' + image + '")';
    face.dataset.paint = e.form === 'timed' ? 'legacy' : e.form;
  } else {
    const { mark, land } = plateFor(e.card, '', true);
    face.style.background = [mark && mark + ' center / contain no-repeat', land + ' center / cover']
      .filter(Boolean)
      .join(',');
  }
  return face;
}
function ink(node, e) {
  if (e.form === 'order' && isOrderId(e.card)) node.dataset.ink = orderType(e.card);
}
function describe(e) {
  return e.form === 'timed' && e.sub ? e.sub : labels[e.form] || e.form;
}
function place(el, [x, y], i) {
  el.style.left = x + '%';
  el.style.top = y + '%';
  el.style.setProperty('--i', i);
}
function payoff(reading, entry) {
  const plates = reading.plates.get(entry.key) ?? [];
  const strength = document.querySelector(
    '#inplay-body .ip-cloth [data-key="' + CSS.escape(entry.key) + '"] .court-power',
  );
  if (!plates.length && !strength) return null;
  const line = element('div', 'syn-figures');
  for (const plate of plates) line.append(plateFigureNode(plate));
  if (strength) line.append(strength.cloneNode(true));
  return line;
}
function effect(e) {
  if (e.form === 'wonder' && e.card) return wonderNote(e);
  const copy = pieceTextNode(e, 'syn-copy') || element('div', 'syn-copy', e.sub || '');
  if (copy.firstChild?.textContent === 'Scaler') copy.firstChild.className = 'syn-scaler';
  if (e.turnsLeft != null) copy.append(element('p', 'syn-city', e.turnsLeft + ' turns left'));
  return copy;
}
function hero(e, reading, atlas) {
  const face = element('article', 'syn-hero');
  face.setAttribute('aria-label', e.name);
  face.dataset.card = e.card;
  ink(face, e);
  face.append(span('syn-type', describe(e)), art(e), span('syn-name', e.name));
  if (!atlas) {
    const copy = effect(e);
    if (copy.childElementCount >= 4) face.dataset.long = '';
    face.append(copy);
  }
  const figures = payoff(reading, e);
  if (figures) face.append(figures);
  return face;
}

function thread(mark) {
  const { path: points, lane, i } = mark;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'syn-thread');
  svg.dataset.lane = lane;
  svg.dataset.star = i;
  svg.style.setProperty('--i', i);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M' + points.map(([x, y]) => x + ' ' + y).join(' L'));
  path.setAttribute('pathLength', '1');
  const glint = path.cloneNode();
  glint.classList.add('syn-glint');
  svg.append(path, glint);
  return svg;
}

// The illustration always stays in its orbit. Only the lettering changes.
function inscription(entry, reading, central) {
  const note = element('div', 'syn-inscription');
  if (!central) {
    const title = element('div', 'syn-heading');
    title.append(span('syn-name', entry.name));
    const figures = payoff(reading, entry);
    if (figures) title.append(figures);
    note.append(title);
  }
  note.append(effect(entry));
  return note;
}

// Lift the selected print from its drawer.
function lift(face, from) {
  const to = face.getBoundingClientRect();
  const dx = from.left + from.width / 2 - to.left - to.width / 2;
  const dy = from.top + from.height / 2 - to.top - to.height / 2;
  const start =
    'translate(-50%,-50%) translate(' +
    dx +
    'px,' +
    dy +
    'px) rotate(' +
    (dx > 0 ? 8 : -8) +
    'deg) scale(' +
    Math.min(0.85, from.width / to.width) +
    ')';
  face.animate(
    [
      { transform: start, opacity: 0.75 },
      { transform: 'translate(-50%,-50%)', opacity: 1 },
    ],
    { duration: 460, easing: 'cubic-bezier(.18,.77,.24,1)' },
  );
}

function sculpture(b, e, draw, cards) {
  const slot = span('cab-object');
  if (cards) {
    const def = isOrderId(e.card) ? orderDef(e.card) : isDoctrineId(e.card) ? doctrineDef(e.card) : null;
    const painting = paints[e.form]?.(e.card);
    b.dataset.form = e.form;
    slot.dataset.figure = e.form + '/' + (e.card || e.key);
    slot.print = {
      form: e.form,
      name: e.name,
      ink: b.dataset.ink || e.form,
      rarity: def?.rarity,
      painting,
      ...(!painting && plateFor(e.form === 'holyCity' ? e.form : e.card, def?.decks[0], true)),
    };
  } else slot.dataset.figure = figureSpec(e, b.dataset.ink);
  b.append(slot);
  for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur']) b.addEventListener(event, draw);
}
// Long clauses stay accessible without moving focus away from the card.
function pageRule(button, getText) {
  button.addEventListener('keydown', (event) => {
    if (!['PageDown', 'PageUp'].includes(event.key)) return;
    const text = getText();
    if (!text || text.scrollHeight <= text.clientHeight + 1) return;
    event.preventDefault();
    text.scrollTop += event.key === 'PageDown' ? text.clientHeight : -text.clientHeight;
  });
}
function tile(entry, reading, related, open, sculpt, cards, hover) {
  const b = button(related ? 'syn-link' : 'syn-choice', '', () => open(entry, b));
  b.dataset.card = entry.card;
  b.dataset.entry = entry.key;
  ink(b, entry);
  if (sculpt) sculpture(b, entry, sculpt, cards);
  else b.append(art(entry));
  if (related) b.setAttribute('aria-label', entry.name);
  else {
    b.append(span('syn-name', entry.name));
    if (entry.form === 'timed') b.append(span('syn-city', describe(entry)));
  }
  const figures = payoff(reading, entry) ?? span('syn-figures', reading.done ? '—' : '…');
  if (related) figures.classList.add('syn-yields');
  if (entry.form === 'charter' && !hover) figures.title = 'Reference yields';
  b.append(figures);
  if (hover) hover(b, entry);
  else if (!related) {
    const note = element('div', 'cab-note');
    const text = effect(entry);
    note.append(text);
    if (note.textContent) {
      const part = b.querySelector('.cab-object') ?? b;
      part.append(note);
      // Keep a long rule scrollable even when the focus stays on its stand.
      if (!part.classList.contains('cab-object')) {
        b.addEventListener(
          'wheel',
          (ev) => {
            text.scrollTop += ev.deltaY;
          },
          { passive: true },
        );
      }
      pageRule(b, () => text);
    }
  }
  return b;
}

// Keep the recorded order, including the tab sequence. Each shelf fits at
// most eight prints. More shelves extend below the lip of the open drawer.
function shelves(entries, reading, open, sculpt, cards, hover) {
  const roll = element('div', 'cab-shelves');
  roll.tabIndex = 0;
  if (sculpt) roll.addEventListener('scroll', sculpt, { passive: true });
  for (let start = 0; start < entries.length; start += 8) {
    const band = element('div', 'cab-band');
    const row = entries.slice(start, start + 8);
    if (row.length <= 4) band.classList.add('cab-short');
    const cells = compartments(
      row.map((e) => (reading.plates.get(e.key) ?? []).reduce((v, p) => v + Math.abs(p.amount), 0)),
    );
    row.forEach((e, i) => {
      const cell = cells[i];
      const casework = element('div', 'cab-case');
      Object.assign(casework.style, {
        left: cell.x * 100 + '%',
        top: cell.y * 100 + '%',
        width: cell.w * 100 + '%',
        height: cell.h * 100 + '%',
      });
      const b = tile(e, reading, false, open, sculpt, cards, hover);
      b.dataset.lining = i;
      b.style.setProperty('--i', start === 0 ? i : 0);
      casework.append(b);
      band.append(casework);
    });
    roll.append(band);
  }
  return roll;
}

function collection(state,seat) {
  const layout = inPlayLayout(state, seat);
  const sets = { laws: [...layout.government, ...layout.crest] };
  for (const stack of layout.stacks) sets[stack.id] = stack.entries.filter((e) => e.form !== 'chair');
  return { sets, cards: Object.values(sets).flat(), reading: beginInPlayReading(state, seat, layout) };
}

export function synergyStudy(body, scene, draw, getState, captions) {
  const stage = synergyStage(scene, draw);
  let library, state, stack, layer, signature, marks, origin;
  let shelfTop;
  let page = 0,
    groups = [],
    groupPages = {},
    updatingLane;
  const groupSize = 5;
  let trail = [];
  const pagesBefore = [];
  const live = body.closest('[data-live]');
  const seat = () => live ? Number(live.dataset.seat) : 0;
  const initial = new URLSearchParams(live ? '' : location.search);
  const presentation = initial.get('cases') || 'cards';
  function sync() {
    if (live) { signature=null; draw(); return; }
    const url = new URL(location.href);
    const e = trail.at(-1);
    if (stack) url.searchParams.set('stack', stack);
    else url.searchParams.delete('stack');
    if (e) url.searchParams.set('focus', e.key);
    else url.searchParams.delete('focus');
    history.replaceState(history.state, '', url);
    signature = null;
    draw();
  }
  function open(id) {
    if (id) body.querySelector('.ip-bd-close')?.click();
    page = id === stack && trail.length ? pagesBefore[0].page : 0;
    groupPages = {};
    if (stack !== id) shelfTop = null;
    stack = id;
    pagesBefore.length = 0;
    trail = [];
    sync();
  }
  function back() {
    if (!trail.length) return open(null);
    trail.pop();
    ({ page, groupPages } = pagesBefore.pop());
    sync();
  }
  function focus(entry, source) {
    if (!reduced.matches && body.closest('[data-theme="cabinet"]'))
      origin = source.querySelector('.syn-art,.cab-object').getBoundingClientRect();
    const index = trail.indexOf(entry);
    if (index === -1) {
      trail.push(entry);
      pagesBefore.push({ page, groupPages });
      groupPages = {};
      page = 0;
    } else {
      ({ page, groupPages } = pagesBefore[index + 1] ?? { page, groupPages });
      trail.length = pagesBefore.length = index + 1;
    }
    sync();
  }
  addEventListener(
    'keydown',
    (e) => {
      if (
        e.key !== 'Escape' ||
        !stack ||
        !layer?.isConnected ||
        body.closest('[hidden]') ||
        body.querySelector('.ip-breakdown') ||
        document.querySelector('dialog[open]')
      )
        return;
      e.stopImmediatePropagation();
      back();
    },
    true,
  );

  // Keep one overflow cursor per branch, independent of the navigation trail.
  function collections(links) {
    const byStack = new Map();
    for (const link of links) {
      const id = ['doctrine', 'ability', 'government'].includes(link.form) ? 'laws' : link.stack;
      if (!byStack.has(id)) byStack.set(id, []);
      byStack.get(id).push(link);
    }
    return [...byStack]
      .map(([id, items]) => {
        const start = (groupPages[id] || 0) * groupSize;
        return { id, items, shown: items.slice(start, start + groupSize) };
      })
      .sort((a, b) => b.items.length - a.items.length);
  }

  function groupLabel(atlas, group, lane) {
    const { id, items } = group;
    const controls = element('div', 'syn-index');
    controls.dataset.lane = lane;
    place(
      controls,
      atlas
        ? [
            [16, 88],
            [84, groups.length === 3 ? 46 : 88],
            [84, 88],
          ][lane]
        : [66.9, 35.59 + lane * 26.6],
      lane,
    );
    const n = Math.ceil(items.length / groupSize);
    const at = groupPages[id] || 0;
    function step(delta) {
      groupPages[id] = (at + delta + n) % n;
      updatingLane = lane;
      signature = null;
      draw();
    }
    const count =
      n > 1
        ? at * groupSize + 1 + '–' + (at * groupSize + group.shown.length) + ' / ' + items.length
        : items.length;
    controls.append(span('syn-kind', captions[id]), span('syn-n', String(count)));
    if (n > 1) {
      const prev = button('syn-prev', '‹', () => step(-1)),
        next = button('syn-next', '›', () => step(1));
      prev.ariaLabel = 'Previous ' + captions[id];
      next.ariaLabel = 'Next ' + captions[id];
      controls.prepend(prev);
      controls.append(next);
    }
    layer.append(controls);
  }

  function addTally(selected) {
    const tally = tallyOf(statecraftOf(state, seat()), selected.card);
    const effects = orderDef(selected.card).effects;
    const base = effects.find((e) => e.science)?.science ?? 0;
    const step = effects.find((e) => e.count === 'tally')?.amount ?? 0;
    const text = span(
      'syn-tag syn-tally',
      base + ' + ' + tally + ' × ' + step + ' = ' + (base + tally * step),
    );
    text.append(span('', 'Science before modifiers'));
    text.title = 'Orders gained, wonders completed and commissions fulfilled while seated';
    layer.append(text);
  }

  function reveal(atlas, selected, links) {
    const face = hero(selected, library.reading, atlas);
    face.tabIndex = 0;
    face.classList.add('syn-selected');
    layer.append(face);
    layer.toggleAttribute('data-alone', !links.length);
    if (selected.card === 'theEncyclopedia' && selected.form === 'order') addTally(selected);
    let preview, hot;
    const reset = () => {
      hot?.removeAttribute('data-lit');
      preview?.remove();
      preview = hot = null;
      delete layer.dataset.hot;
      for (const path of layer.querySelectorAll('.syn-thread[data-lit]')) path.removeAttribute('data-lit');
    };
    function inspect(b, entry, lane, i) {
      function show() {
        if (hot === b || !b.isConnected) return;
        reset();
        hot = b;
        b.dataset.lit = '';
        layer.dataset.hot = String(lane);
        if (atlas) {
          for (const path of layer.querySelectorAll('.syn-thread')) {
            if (Number(path.dataset.lane) === lane && Number(path.dataset.star) <= i) {
              path.dataset.lit = '';
              path.style.setProperty('--step', Math.min(335, 520 / (i + 1)) + 'ms');
            }
          }
          preview = inscription(entry, library.reading, b === face);
        } else {
          preview = hero(entry, library.reading, false);
          preview.classList.add('syn-preview');
        }
        layer.append(preview);
      }
      pageRule(b, () => hot === b && preview?.querySelector('.syn-copy'));
      b.addEventListener('pointerenter', show);
      b.addEventListener('pointermove', show);
      b.addEventListener('focus', () => {
        if (b.matches(':focus-visible')) show();
      });
      b.addEventListener(
        'wheel',
        (event) => {
          if (hot === b) preview.querySelector('.syn-copy').scrollTop += event.deltaY;
        },
        { passive: true },
      );
      for (const type of ['pointerleave', 'blur'])
        b.addEventListener(type, () => {
          if (hot === b) reset();
        });
    }
    if (atlas) inspect(face, selected, -1, 0);
    const choices = element('div', 'syn-choices');
    for (const [i, group] of groups.entries()) groupLabel(atlas, group, i);
    for (const mark of marks) {
      const { lane, i, pos } = mark;
      const partner = groups[lane].shown[i];
      const b = tile(partner, library.reading, true, focus);
      b.dataset.lane = lane;
      b.style.setProperty('--space', Math.min(16, 52 / groups[lane].shown.length) + 'cqw');
      place(b, pos, i);
      if (atlas) layer.prepend(thread(mark));
      inspect(b, partner, lane, i);
      choices.append(b);
    }
    layer.append(choices);
    if (updatingLane != null) {
      for (const item of layer.querySelectorAll('[data-lane]')) {
        if (item.dataset.lane !== String(updatingLane) || item.classList.contains('syn-index'))
          item.setAttribute('data-still', '');
      }
      updatingLane = null;
    }
  }

  function inspectObject(button, entry) {
    const strength = button.querySelector('.court-power');
    strength?.removeAttribute('title');
    bindObjectHover(button, describe(entry), entry.name, (body) => {
      body.append(effect(entry));
      if (entry.form === 'charter') body.append(element('div', 'object-hover-note', 'Reference yields'));
      if (strength) body.append(element('div', 'object-hover-note', strength.getAttribute('aria-label')));
      const paid = paymentFor(state, seat(), entry);
      if (paid) body.append(paid);
    });
  }

  // Arrange the selected object on the centre stand and up to three companions on each side.
  function showObjects(selected, companions, cards) {
    layer.dataset.companions = companions.length;
    layer.departure = origin;
    const inscription = element('aside', 'cab-reading');
    const paid = !live && cards && paymentFor(state, seat(), selected);
    inscription.setAttribute('aria-live', 'polite');
    const left = Math.ceil(companions.length / 2);
    function stand(entry, index) {
      const primary = index < 0;
      const b = primary ? element('article', 'cab-lead') : button('cab-partner', '', () => focus(entry, b));
      b.dataset.card = entry.card;
      b.dataset.entry = entry.key;
      b.dataset.index = Math.max(0, index);
      ink(b, entry);
      if (cards) setPlace(b, index, companions.length, selected.form);
      if (primary) {
        b.tabIndex = 0;
        b.setAttribute('aria-label', entry.name);
      } else if (!cards) {
        const first = index < left;
        const rows = first ? left : companions.length - left;
        const row = first ? index : index - left;
        const height = Math.min(47, 63 / rows);
        const x = companions.length === 1 ? 73 : first ? 20 : 80;
        place(b, [x, 45 + (row - (rows - 1) / 2) * height], index);
        b.style.height = height + '%';
        b.dataset.rows = rows;
      }
      sculpture(b, entry, draw, cards);
      if (!primary) {
        b.append(span('syn-name', entry.name));
        b.setAttribute('aria-description', 'Synergy with ' + selected.name);
      }
      const amounts = payoff(library.reading, entry);
      b.append(amounts ?? span('syn-figures', library.reading.done ? '—' : '…'));
      layer.append(b);
      if (live) return inspectObject(b, entry);
      const inspect = () => {
        if (inscription.dataset.entry === entry.key) return;
        inscription.dataset.entry = entry.key;
        const copy = effect(entry);
        if (entry.form === 'timed' && entry.sub) copy.prepend(span('syn-name', entry.sub));
        if (!primary) copy.prepend(span('syn-name', entry.name));
        inscription.replaceChildren(copy);
        if (primary && paid) inscription.append(paid);
      };
      const clear = () => {
        if (inscription.dataset.entry !== entry.key) return;
        delete inscription.dataset.entry;
        inscription.replaceChildren();
      };
      b.addEventListener('pointerenter', inspect);
      b.addEventListener('pointermove', inspect);
      b.addEventListener('focus', () => {
        if (b.matches(':focus-visible')) inspect();
      });
      pageRule(b, () => inscription.firstChild);
      b.addEventListener('pointerleave', clear);
      b.addEventListener('blur', clear);
      b.addEventListener(
        'wheel',
        (e) => {
          if (inscription.firstChild) inscription.firstChild.scrollTop += e.deltaY;
        },
        { passive: true },
      );
    }
    stand(selected, -1);
    companions.forEach(stand);
    if (!live) layer.append(inscription);
    if (selected.form === 'order' && selected.card === 'theEncyclopedia') addTally(selected);
  }
  function build(atlas, selected) {
    const entries = library.sets[stack];
    const links = selected ? examplesFor(selected, library.cards) : [];
    const cards = !atlas && presentation === 'cards';
    const models = cards || (!atlas && presentation !== 'prints' && (!!selected || stack === 'council'));
    const rows = selected ? (models ? links : collections(links)) : entries;
    const cabinetRoll = !atlas && !selected;
    // Three groups fit if the two smaller constellations can share the east.
    const splitEast = selected && atlas && rows.length > 2 && rows[1].items.length > 2;
    const perPage = !selected ? 8 : models ? 6 : splitEast ? 2 : 3;
    const pages = cabinetRoll ? 1 : Math.ceil(rows.length / perPage);
    if (!cabinetRoll && page >= pages) page = 0;
    const slice = cabinetRoll ? entries : rows.slice(page * perPage, (page + 1) * perPage);
    groups = selected && !models ? slice : [];
    marks = selected ? layoutLinks(atlas, groups) : atlas ? positions(slice.length) : [];
    layer = element('section', 'syn-table');
    layer.dataset.mode = selected ? 'links' : 'gallery';
    layer.toggleAttribute('data-sculptures', models);
    layer.toggleAttribute('data-cards', cards);

    layer.tabIndex = -1;
    layer.setAttribute('aria-label', selected ? selected.name : captions[stack]);
    const hub = atlas ? 'Atlas' : 'Cabinet';
    const nav = element('nav', 'syn-nav');
    nav.append(button('syn-home', '← ' + hub, () => open(null)));
    if (selected) {
      nav.append(
        button('syn-stack', stack === 'council' ? 'All Orders' : captions[stack], () => open(stack)),
      );
      if (trail.length > 1) nav.append(button('syn-back', '← ' + trail.at(-2).name, back));
    }
    const title = element('h2', 'syn-title', selected ? selected.name : captions[stack]);
    if (pages > 1) {
      const pager = element('div', 'syn-pager');
      const advance = (delta) => {
        page = (page + delta + pages) % pages;
        if (!selected) shelfTop = null;
        draw();
      };
      const prev = button('syn-prev', '‹', () => advance(-1)),
        next = button('syn-next', '›', () => advance(1));
      prev.ariaLabel = 'Previous page';
      next.ariaLabel = 'Next page';
      pager.append(prev, span('', page + 1 + ' / ' + pages), next);
      layer.append(pager);
    }
    layer.append(nav, title);
    if (cards && links.length) {
      layer.dataset.synergies = links.length;
      const count = span('cab-synergies', links.length + (links.length === 1 ? ' Synergy' : ' Synergies'));
      layer.append(count);
    }

    let roll;
    if (selected && models) showObjects(selected, slice, cards);
    else if (selected) reveal(atlas, selected, links);
    else if (cabinetRoll && entries.length) {
      roll = shelves(entries, library.reading, focus, models ? draw : null, cards, live && inspectObject);
      roll.ariaLabel = captions[stack];
      layer.append(roll);
      if (entries.length > 8) layer.append(span('syn-tag', '↕  ' + entries.length + ' items'));
    } else {
      for (const [i, e] of slice.entries()) {
        const b = tile(e, library.reading, false, focus);
        place(b, marks[i], i);
        b.toggleAttribute('data-west', marks[i][0] > 50);
        layer.append(b);
      }
      if (!slice.length) {
        const note = element('div', 'syn-empty', 'No cards here yet.');
        note.append(button('syn-return', 'Back to ' + hub, () => open(null)));
        layer.append(note);
      }
    }
    body.append(layer);
    if (roll) {
      const height = roll.firstChild.offsetHeight;
      roll.scrollTop = shelfTop ?? page * height;
    }
    if (selected && origin && !models) lift(layer.querySelector('.syn-hero'), origin);
    origin = null;
  }
  function update(active, nextTheme, w, h) {
    const eligible = active && (nextTheme === 'atlas' || nextTheme === 'cabinet');
    if (eligible && initial.has('stack')) {
      const id = initial.get('stack');
      initial.delete('stack');
      if (Object.hasOwn(captions, id)) {
        state = getState();
        library = collection(state,seat());
        stack = id;
        const idToFind = initial.get('focus');
        const item = idToFind && library.cards.find((e) => e.key === idToFind || e.card === idToFind);
        if (item) {
          trail = [item];
          pagesBefore.push({
            page: Math.max(0, Math.floor(library.sets[id].indexOf(item) / 8)),
            groupPages: {},
          });
        }
      }
    }
    if (!eligible || (state && getState() !== state)) {
      if (stack) open(null);
      library = state = null;
    }
    body.toggleAttribute('data-exploring', !!stack);
    if (!stack) {
      layer?.remove();
      layer = signature = null;
      stage(false);
      return false;
    }
    if (!library) {
      state = getState();
      library = collection(state,seat());
    }
    const atlas = nextTheme === 'atlas';
    const selected = trail.at(-1);
    const key = [nextTheme, stack, selected?.key, page, library.reading.done].join('/');
    if (!layer?.isConnected || signature !== key) {
      signature = key;
      const keyboard =
        body.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
      const roll = layer?.querySelector('.cab-shelves');
      if (roll?.isConnected) {
        shelfTop = roll.scrollTop;
        if (atlas && !selected) page = Math.round(shelfTop / roll.firstChild.offsetHeight);
      }
      layer?.remove();
      build(atlas, selected);
      if (keyboard) layer.focus({ preventScroll: true });
    }
    stage(
      !(selected && layer.hasAttribute('data-cards')),
      atlas,
      selected?.key,
      w,
      h,
      marks,
      groups,
      layer.dataset.companions,
    );
    return true;
  }
  return { open, update };
}

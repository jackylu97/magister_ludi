import { leaderDef } from '../sim/leaderData';

import {
  abilityNode,
  deckRowNode,
  leaderPennantNode,
  leaderUniqueCard,
  PLATE_CLAUSE_BUDGET,
  uniqueNode,
} from '../ui/leaderCards';
import { leaderFaces } from '../ui/leaderSelect';
import { foldThisTurn, leaderAbilityRows, leaderNextTown, leaderUniqueRows } from '../ui/leaderSheet';

import { plateRibbonNode } from '../ui/plateRibbon';

import { portraitMount } from '../../mockups/court-rooms/portraitMount';
import '../../mockups/court-rooms/dispatches.css';

import { CENSUS_STAT_WORDS, censusRankMark } from '../ui/censusSheet';
import { leaderPortraitFace, leaderPortraitUrl } from '../ui/leaderPortraits';

import { countingRoom } from '../../mockups/court-rooms/countingRoom';

import { censusVerdict } from '../../mockups/court-rooms/censusWit';
import { censusScroll } from '../../mockups/court-rooms/censusScroll';
import '../../mockups/court-rooms/accounts.css';
import '../../mockups/court-rooms/census.css';

import { observatory } from '../../mockups/court-rooms/observatory';
import { ALL_TECH_IDS, techDef } from '../sim/techData';
import { stamp } from '../../mockups/court-rooms/engravings';
import { compendium } from '../../mockups/court-rooms/library';

export function scholarship(root, { draw, game, book, $ }) {
  const sheet = root.querySelector('.tech-sheet');
  const chart = $('#tech-chart'),
    close = $('#tech-close'),
    plan = $('#tech-plan'),
    hint = $('#tech-hint'),
    advice = $('#tech-advice');
  const template = document.createElement('template');
  template.innerHTML = `<header class="scholar-bar">
          <div class="scholar-tools">
            <h2>Research</h2>
          </div>
          <div class="scholar-tools">
            <a class="sky-book" href="#compendium">
              <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 6Q8 3 2 4V19Q8 18 12 21Q16 18 22 19V4Q16 3 12 6V21"/>
              </svg>
              <span>Compendium</span>
            </a>
            <button class="scholar-close" aria-label="Close research">×</button>
          </div>
        </header>
        <div class="tech-chart" aria-label="Technology chart"></div>
        <footer class="sky-rail">
          <div class="sky-console">
            <button class="sky-status" title="Locate current research">
              <span class="sky-dial" aria-hidden="true"></span>
              <span class="sky-name"></span>
              <span class="sky-rate"></span><span class="sky-time"></span>
            </button>
            <div class="sky-path">
              <div class="tech-plan" hidden></div>
              <p class="sky-hint" role="status">Select a technology to research it. Shift-click to queue.</p>
            </div>
          </div>
        </footer>`;
  sheet.replaceChildren(template.content);
  const find = (s) => sheet.querySelector(s);
  find('.tech-chart').replaceWith(chart);
  find('.scholar-close').replaceWith(close);
  close.className = 'scholar-close';
  find('.tech-plan').replaceWith(plan);
  hint.className = 'sky-hint';
  find('.sky-hint').replaceWith(hint);
  find('.sky-path').append(advice);
  const render = observatory(find('.sky-rail'), chart);
  function reveal(el) {
    if (!el) return;
    const bounds = el.getBoundingClientRect();
    const frame = chart.getBoundingClientRect();
    chart.scrollBy({
      left: bounds.left + bounds.width / 2 - frame.left - frame.width / 2,
      top: bounds.top + bounds.height / 2 - frame.top - frame.height / 2,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }
  find('.sky-status').onclick = () => reveal(find('.is-current') || find('.tech-node:enabled'));

  // The tech tree rebuilds its nodes whenever the player reopens it.
  const byName = new Map(ALL_TECH_IDS.map((id) => [techDef(id).name, id]));
  function engrave() {
    for (const node of chart.querySelectorAll('.tech-node')) {
      if (!node.style.getPropertyValue('--stamp')) {
        const id = byName.get(node.querySelector('.tech-node-name')?.textContent);
        if (id) node.style.setProperty('--stamp', stamp(id));
      }
    }
    draw();
  }
  new MutationObserver(engrave).observe(chart, { childList: true });
  const tech = () => game().state().players[game().seat()].researching;
  find('.sky-book').onclick = (e) => {
    e.preventDefault();
    book(tech() ? 'tech:' + tech() : undefined);
  };
  function update() {
    if (root.hidden || !game()) return;
    find('.sky-dial').style.setProperty('--stamp', stamp(tech() ?? 'theAstrolabe'));
    find('.sky-name').textContent = $('#tech-current').textContent;
    find('.sky-rate').replaceChildren(
      ...Array.from($('#research-figures').childNodes, (n) => n.cloneNode(true)),
    );
    draw();
  }
  new MutationObserver(update).observe($('#hud-research'), {
    childList: true,
    subtree: true,
    characterData: true,
  });
  return {
    render,
    show() {
      engrave();
      update();
      reveal(find('.tech-node.is-current'));
    },
    isStill: () => true,
  };
}

export function library(root, { play, $ }) {
  const shell = $('#compendium-overlay');
  const page = document.createElement('div');
  page.className = 'live-tome';
  shell.append(page);
  const view = compendium(page, { play, liveEntry: () => shell.dataset.entry });
  page.querySelector('.lib-close').onclick = (e) => {
    e.preventDefault();
    $('#compendium-close').click();
  };
  return {
    ...view,
    show() {
      page.hidden = false;
      view.show();
      page.querySelector('.lib-close').focus();
    },
    hide() {
      view.hide();
      page.hidden = true;
    },
  };
}

export function ledger(root, { draw, $ }) {
  const body = $('#ledger-body'),
    close = $('#ledger-close');
  const header = root.querySelector('header');
  header.className = 'accounts-bay';
  header.replaceChildren(header.querySelector('h2'), header.querySelector('p'));
  const frame = document.createElement('div');
  frame.className = 'accounts-frame';
  body.before(frame);
  frame.append(body);
  close.className = 'accounts-close';
  frame.after(close);
  const paint = countingRoom(draw, frame);
  new ResizeObserver(draw).observe(frame);
  function update() {
    const mark = body.querySelector('.ldg-device .yield-mark');
    if (mark) body.style.setProperty('--yield-mark', mark.style.getPropertyValue('--yield-mark'));
    draw();
  }
  new MutationObserver(update).observe(body, { attributeFilter: ['data-voice'] });
  return { show: update, render: (r) => paint(r, body.dataset.voice) };
}

function ribbon(root) {
  const band = plateRibbonNode();
  band.classList.add(root.id === 'census' ? 'census-ribbon' : 'dispatch-ribbon', 'for-' + root.id);
  root.before(band);
}
function illustrateReport(overlay, book, number, seat, courtLeaders) {
  const title = overlay.querySelector('.census-title');
  const stat = CENSUS_STAT_WORDS[book.stat].word;
  const rate = title.querySelector('small');
  title.textContent = book.stat === 'cardYields' ? 'Card yields' : stat[0].toUpperCase() + stat.slice(1);
  if (rate) {
    rate.textContent = 'per turn';
    title.append(' ', rate);
  }
  overlay.querySelector('.census-book').textContent = 'Census ' + censusRankMark(number).toUpperCase();
  const quote = overlay.querySelector('.census-by');
  const signature = document.createElement('cite');
  signature.textContent = book.taker;
  quote.replaceChildren('“' + censusVerdict(book, seat) + '” ', signature);
  overlay.querySelector('.census-rows').after(quote);

  const reward = overlay.querySelector('.census-triumph');
  if (reward) {
    reward.querySelector('.census-triumph-name').textContent = 'Triumph';
    reward.querySelector('.census-triumph-text').remove();
  }
  overlay.querySelectorAll('.census-row').forEach((row, i) => {
    const id = courtLeaders[book.rows[i].playerId];
    if (!id) return;
    const { x, y } = leaderPortraitFace(id);
    const image = new Image();
    image.alt = '';
    image.src = leaderPortraitUrl(id);
    image.style.objectPosition = 100 * x + '% ' + 100 * y + '%';
    const name = row.querySelector('.census-people');
    const swatch = name.querySelector('.census-swatch');
    const leader = name.querySelector('.census-leader');
    name.title = 'The ' + leaderDef(id).people;
    swatch.append(image);
    name.replaceChildren(swatch, leader);
    row.querySelector('.census-account')?.remove();
  });
}

export function census(root, { game, draw, $ }) {
  ribbon(root);
  let scroll, paint;
  const measure = new ResizeObserver(() => {
    if (!scroll || root.hidden) return;
    scroll.style.setProperty('--census-h', scroll.querySelector('.census-paper').scrollHeight + 'px');
    scroll.style.setProperty('--census-end', scroll.querySelector('.census-end').offsetHeight + 'px');
    draw();
  });
  return {
    show() {
      const state = game().state(),
        books = state.census.taken;
      const overlay = $('#census-overlay');
      const next = overlay.querySelector('.census-scroll');
      if (!next || !books.length) return;
      if (scroll !== next) {
        measure.disconnect();
        scroll = next;
        paint = censusScroll(scroll);
        for (const node of [
          scroll,
          scroll.querySelector('.census-paper'),
          scroll.querySelector('.census-end'),
        ])
          measure.observe(node);
      }
      $('#census-close').textContent = 'Continue';
      if (!overlay.querySelector('.census-by cite'))
        illustrateReport(
          overlay,
          books.at(-1),
          books.length,
          game().seat(),
          state.players.map((p) => p.leader),
        );
    },
    render: (r) => paint?.(r),
  };
}

function mount(root, draw) {
  ribbon(root);
  const model = portraitMount(root.querySelector('.dispatch-model'), root.id, draw);
  const fit = new ResizeObserver(draw);
  for (const el of root.querySelectorAll('.dispatch-pane,.dispatch-model,.leader-wings')) fit.observe(el);
  return model;
}

export function leader(root, { game, draw, $ }) {
  const shell = $('#leader-overlay');
  shell.classList.add('dispatch-ground');
  shell.insertAdjacentHTML(
    'beforeend',
    `<div class="dispatch-pane">
          <button class="leader-leave" type="button" aria-label="Close leader details">×</button>
          <div class="leader-fold">
            <div class="leader-wings lc-paper abilities"></div>
            <div class="dispatch-model">
              <div class="leader-identity" aria-live="polite" aria-atomic="true">
                <h2></h2><p></p>
              </div>
            </div>
            <div class="leader-wings lc-paper uniques"></div>
          </div>
          <div class="leader-plinth lc-dark">
            <div class="leader-decks"></div>
          </div>
          <p class="leader-settle">Your next town <b></b></p>
        </div>
      `,
  );
  const find = (s) => root.querySelector(s);
  const close = $('#leader-close');
  close.className = 'leader-leave';
  find('.dispatch-pane .leader-leave').replaceWith(close);
  const model = mount(root, draw);
  function show() {
    const state = game().state(),
      seat = game().seat();
    const face = leaderFaces().find((f) => f.id === state.players[seat].leader);
    shell.classList.toggle('has-leader', !!face);
    if (!face) return;
    const def = leaderDef(face.id);
    model.portrait(face.id);
    find('.leader-identity h2').textContent = face.name;
    find('.leader-identity p').textContent = face.people;
    find('.leader-identity .leader-canton')?.remove();
    find('.leader-identity').append(leaderPennantNode(def.colors, face.id));
    const abilities = leaderAbilityRows(state, seat).map((row) => {
      // Combat modifiers and other passive rules can be active without a ledger line.
      const figures = foldThisTurn(row.lines);
      return abilityNode(row, figures.length ? figures : undefined);
    });
    const uniques = leaderUniqueRows(state, seat).map((row) => {
      const card = leaderUniqueCard(row, PLATE_CLAUSE_BUDGET);
      const note = row.id === 'rihlaCaravan' && row.open ? 'Available for hire' : row.note;
      return uniqueNode(card, { nameLinked: true, state: { open: row.open, text: note } });
    });
    find('.abilities').replaceChildren(...abilities);
    find('.uniques').replaceChildren(...uniques);
    find('.leader-decks').replaceChildren(deckRowNode(face));
    find('.leader-settle b').textContent = leaderNextTown(state, seat);
    draw();
  }
  return {
    show,
    render(r) {
      if (shell.classList.contains('has-leader')) model.render(r);
      else {
        r.setClearAlpha(0);
        r.clear();
      }
    },
    isStill: model.isStill,
  };
}

export function war(root, { game, draw }) {
  const shell = root.querySelector('.war-dispatch-overlay');
  shell.className = 'war-dispatch-overlay dispatch-ground';
  const pane = shell.firstElementChild;
  pane.className = 'dispatch-pane';
  const letter = document.createElement('div');
  letter.className = 'declaration-letter';
  letter.append(...pane.children);
  pane.innerHTML = '<div class="dispatch-model" aria-hidden="true"></div>';
  pane.append(letter);
  letter.firstElementChild.className = 'declaration-copy';
  const actions = letter.lastElementChild;
  actions.className = 'declaration-actions';
  actions.firstElementChild.className = 'acknowledge';
  actions.lastElementChild.className = 'review';
  const model = mount(root, draw);
  function show() {
    const id = game()?.state().players[shell.dataset.by]?.leader;
    if (id) model.portrait(id);
    const note = letter.querySelector('p');
    if (note) note.className = 'declaration-date';
    draw();
  }
  new MutationObserver(show).observe(shell, { attributeFilter: ['data-by'] });
  return { show, render: model.render, isStill: model.isStill };
}

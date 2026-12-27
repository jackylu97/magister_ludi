import { createTradeScreen, postRows, runningRoutes } from '../../src/ui/tradeScreen';
import { navalBadgeId, unitBadgeUri } from '../../src/art/unitBadges';
import { applyCommand } from '../../src/sim/commands';
import { caravanDesk } from './desk';
import { reliefChart } from './chart';
import { checkpoint, restoreRoom } from './checkpoint';

export function trade({ play, draw, $ }) {
  const overlay = $('#trade-overlay'),
    status = $('#trade-status'),
    world = $('#world');
  const params = new URLSearchParams(location.search);
  const paper = params.get('table') !== 'relief';
  const desk = paper ? caravanDesk() : null;
  if (paper) {
    document.body.classList.add('atlas');
    // Share the board's wagon and sailing ship with the route chooser.
    overlay.style.setProperty('--by-land', `url("${unitBadgeUri('trader')}")`);
    overlay.style.setProperty('--by-sea', `url("${unitBadgeUri(navalBadgeId(4, 'chevrons'))}")`);
    world.value = params.get('world') === 'coast' ? 'coast' : 'six';
    const controls = document.createElement('div');
    controls.id = 'recording';
    controls.append(world, $('#restore'));
    $('main > header').append(controls);
  }
  const snapshots = new Map();
  let ledger;
  function pickPost(id) {
    const button = $(`[data-key="post:${id}"]`);
    if (!button) return;
    for (const row of overlay.querySelectorAll('.cv-posts tr'))
      row.classList.toggle('active', row.contains(button));
    for (const town of overlay.querySelectorAll('.cc-town'))
      town.classList.toggle('post-focus', town.dataset.town === id);
  }
  if (paper)
    overlay.addEventListener('click', (e) => {
      const name = e.target.closest('.cv-posts-name');
      if (name) pickPost(name.dataset.key.slice(5));
    });
  function bindDesk(state) {
    const host = document.createElement('div'),
      sheet = document.createElement('div');
    host.className = 'folio';
    sheet.className = 'sheet-ink';
    chart.root.before(host);
    host.append(sheet);
    sheet.append(chart.root, $('.cv-roads'));
    const book = $('.cv-book');
    function totals() {
      const posts = book.querySelector('.is-posts');
      const running = book.querySelector('.is-running');
      if (!posts && !running) return;
      const note = document.createElement('div');
      note.className = 'ledger-total';
      const label = document.createElement('span');
      let gold;
      if (posts) {
        const rows = postRows(state, 0);
        const paid = rows.filter((row) => row.post.status === 'established');
        const paused = rows.filter((row) => row.post.status === 'paused').length;
        label.textContent = [
          paid.length + ' established',
          rows.length - paid.length - paused + ' pending',
          ...(paused ? [paused + ' paused'] : []),
        ].join(' · ');
        gold = paid.reduce((sum, row) => sum + row.post.gold, 0);
      } else {
        const routes = runningRoutes(state, 0);
        const sea = routes.filter((route) => route.mode === 'sea').length;
        label.textContent = routes.length - sea + ' by land · ' + sea + ' by sea';
        gold = routes.reduce((sum, route) => sum + route.gold, 0);
      }
      const figure = document.createElement('strong');
      figure.textContent = '+' + Number(gold.toFixed(1)) + ' gold / turn';
      note.append(label, figure);
      book.querySelector('.cv-tabs').after(note);
    }
    // The game rebuilds the book on each tab change. Add one tally to the new page.
    ledger = new MutationObserver((changes) => {
      if (changes.some((c) => Array.from(c.addedNodes).some((n) => n.classList?.contains('cv-tabs'))))
        totals();
    });
    ledger.observe(book, { childList: true });
    totals();
  }

  let visible = false,
    revision = 0,
    screen,
    chart;
  async function reset() {
    const id = ++revision,
      key = world.value;
    status.hidden = false;
    status.textContent = 'Unrolling the chart…';
    ledger?.disconnect();
    screen?.dispose();
    screen = chart = null;
    draw();
    try {
      if (!snapshots.has(key)) snapshots.set(key, await checkpoint(key));
      if (id !== revision || !visible) return;
      const state = restoreRoom(snapshots.get(key));
      const send = (cmd) => applyCommand(state, { ...cmd, playerId: 0 });
      screen = createTradeScreen({
        overlay,
        compactRouteDetail: paper,
        body: $('#trade-body'),
        closeButton: $('#trade-close'),
        getState: () => state,
        getPlayerId: () => 0,
        createChart: (opts) =>
          (chart = reliefChart(
            {
              onTown(id) {
                if (paper && chart.root.classList.contains('is-posts')) {
                  const post = $(`[data-key="post:${id}"]`);
                  if (post) {
                    post.click();
                    post.scrollIntoView({ block: 'nearest' });
                  }
                } else opts.onTown(id);
              },
            },
            draw,
            paper,
          )),
        buyRoute: (fromCityId, toCityId, mode, currency) =>
          send({ type: 'buyRoute', fromCityId, toCityId, mode, ...(currency && { currency }) }),
        startRoute: (unitId, fromCityId, toCityId, mode) =>
          send({ type: 'startRoute', unitId, fromCityId, toCityId, mode }),
        cancelRoute: (unitId) => send({ type: 'cancelRoute', unitId }),
        panTo: (cell) => chart.frame([cell], true),
        onClose: () => {
          if (visible) location.hash = '#reliquary';
        },
      });
      status.hidden = true;
      screen.open();
      // Open the first offer so both the route and its cost are visible on entry.
      if (!$('.cv-detail .cv-send')) $('.cv-cand')?.click();
      if (paper) {
        bindDesk(state);
        const tab = params.get('tab');
        if (['posts', 'running', 'send'].includes(tab)) $(`[data-key="tab:${tab}"]`)?.click();
        if (tab === 'running') $('.cv-run-show')?.click();
      }
      draw();
    } catch (error) {
      console.error(error);
      status.hidden = false;
      status.textContent = 'The recorded turn could not be opened. ';
      const retry = document.createElement('button');
      retry.className = 'btn';
      retry.textContent = 'Retry';
      retry.onclick = reset;
      status.append(retry);
    }
  }
  overlay.addEventListener(
    'click',
    (e) => {
      if (e.isTrusted && e.target.closest('button')) play();
    },
    true,
  );
  $('#trade').addEventListener('scroll', draw);
  world.onchange = reset;
  $('#restore').onclick = reset;
  return {
    ownsCanvas: paper,
    // Pan, zoom and tab changes request their own frames. Only the little
    // boat moves while the chart is at rest.
    isStill: () => paper && !chart?.hasMovingShip(),
    subtitle: paper ? '' : 'Recorded games',
    show() {
      visible = true;
      if (screen) screen.open();
      else reset();
    },
    hide() {
      visible = false;
      revision++;
      screen?.close();
    },
    update(t) {
      chart?.advance(t);
    },
    afterRender(render) {
      if (desk) desk(render, screen?.isOpen ? chart : null);
      else if (screen?.isOpen && chart) chart.paint(render);
    },
  };
}

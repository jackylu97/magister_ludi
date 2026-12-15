import { createTradeScreen } from '../../src/ui/tradeScreen';
import { applyCommand } from '../../src/sim/commands';
import { restoreState } from '../../src/sim/game';
import { reliefChart } from './chart';

const games = {
  six: [new URL('../../test/fixtures/games/six-standard.json.gz', import.meta.url), 81],
  coast: [new URL('../../test/fixtures/games/driver-standard.json.gz', import.meta.url), 51],
};

// Keep only the original turn, so a reset never depends on the commands already tried.
async function checkpoint(key) {
  const [url, turn] = games[key];
  const response = await fetch(url);
  if (!response.ok) throw new Error('Missing recorded game');
  const bytes = await response.arrayBuffer();
  const stream = new Blob([bytes]).stream();
  const data = await new Response(
    new Uint8Array(bytes)[0] === 31 ? stream.pipeThrough(new DecompressionStream('gzip')) : stream,
  ).json();
  return data.positions.find((p) => p.turn === turn).snapshot;
}

export function trade({ play, draw, $ }) {
  const overlay = $('#trade-overlay'),
    status = $('#trade-status'),
    world = $('#world');
  const snapshots = new Map();
  let visible = false,
    revision = 0,
    screen,
    chart;
  async function reset() {
    const id = ++revision,
      key = world.value;
    status.hidden = false;
    status.textContent = 'Unrolling the chart…';
    screen?.dispose();
    screen = chart = null;
    draw();
    try {
      if (!snapshots.has(key)) snapshots.set(key, await checkpoint(key));
      if (id !== revision || !visible) return;
      const state = restoreState(snapshots.get(key));
      const send = (cmd) => applyCommand(state, { ...cmd, playerId: 0 });
      screen = createTradeScreen({
        overlay,
        body: $('#trade-body'),
        closeButton: $('#trade-close'),
        getState: () => state,
        getPlayerId: () => 0,
        createChart: (opts) => (chart = reliefChart(opts, draw)),
        buyRoute: (fromCityId, toCityId, mode) => send({ type: 'buyRoute', fromCityId, toCityId, mode }),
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
    subtitle: 'Recorded games',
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
      if (screen?.isOpen) chart?.paint(render);
    },
  };
}

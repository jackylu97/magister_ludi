import { checkpoint, courtLeaders, restoreRoom } from './checkpoint';
import { leaderDef } from '../../src/sim/leaderData';
import { leaderPortraitUrl, leaderPortraitFace } from '../../src/ui/leaderPortraits';
import { victoryPage } from '../../src/ui/victoryScreen';
import {
  CHRONICLE_TABS,
  chronicleSeries,
  chronicleMarks,
  chronicleScale,
  chronicleChartSvg,
  chronicleFigureText,
} from '../../src/ui/chronicleScreen';
import './finale.css';

const lastTurn = 131;
const scores = './?turn=' + lastTurn + '&setting=scores#standings';
const inks = ['#b6321b', '#136c68', '#592c74', '#984d18', '#2265b2', '#273251'];
const courts = courtLeaders.map((id, i) => {
  const { x, y } = leaderPortraitFace(id);
  return {
    name: leaderDef(id).name,
    color: inks[i],
    portrait: `<img src="${leaderPortraitUrl(id)}" style="object-position:${100 * x}% ${100 * y}%" alt="">`,
  };
});

// The recording stops before the game is won. Score that position as a
// preview, and show the Chronicle through the last *completed* turn.
let recording;
let viewpoint;
function recordedPage(root, mount) {
  let controls;
  root.innerHTML = '<div class="cp-frame"><p class="cp-wait" role="status">Opening Six Courts…</p></div>';
  async function show() {
    if (!controls) {
      try {
        recording ??= checkpoint('six', lastTurn).then(restoreRoom);
        const state = await recording;
        if (root.hidden) return;
        controls ??= mount(state);
      } catch (error) {
        recording = null;
        console.error(error);
        root.innerHTML =
          '<div class="cp-frame"><div class="cp-wait">Six Courts could not be opened. <button class="cp-button">Retry</button> <a class="cp-button" data-back href="#title">Title</a></div></div>';
        root.querySelector('button').onclick = show;
        return;
      }
    }
    controls.show();
  }
  return { show };
}

export function victory(root) {
  return recordedPage(root, (state) => {
    const { columns, turn } = victoryPage(state, 0);
    const first = columns[0];
    viewpoint ??= first.playerId;
    const $ = (s) => root.querySelector(s);
    root.innerHTML = `<div class="cp-frame">
      <div class="cp-ending">
        <header><a class="cp-button" href="#standings" data-back>← Standings</a>
          <span class="cp-kicker">Six Courts &nbsp; · &nbsp; Score preview &nbsp; · &nbsp; Turn ${turn}</span>
        </header>
        <div class="cp-result" aria-live="polite">
          <figure></figure>
          <h2></h2><h3></h3><p></p>
        </div>
        <div class="cp-rankings">
          <h3>View as</h3>
          <div>${columns
            .map(
              ({ playerId, rank, total }) => `
          <button data-seat="${playerId}">
            <i>${['I', 'II', 'III', 'IV', 'V', 'VI'][rank]}</i>${courts[playerId].portrait}
            <span>${courts[playerId].name}</span>
            <b>${chronicleFigureText(total)}</b>
          </button>`,
            )
            .join('')}</div>
        </div>
      </div>
      <div class="cp-bar cp-foot cp-wood">
        <a href="#title" class="cp-button">Title</a>
        <a href="${scores}" class="cp-button">Score breakdown</a>
        <a href="#chronicle" class="cp-action">The Chronicle →</a>
      </div>
    </div>`;
    const seats = [...root.querySelectorAll('[data-seat]')];
    function show() {
      const chosen = columns.find((c) => c.playerId === viewpoint);
      const won = chosen === first;
      const leader = courts[viewpoint];
      const other = won ? columns[1] : first;
      const gap = chronicleFigureText(Math.abs(chosen.total - other.total));
      $('.cp-ending').classList.toggle('cp-loss', !won);
      $('.cp-result figure').innerHTML = leader.portrait;
      $('.cp-result h2').textContent = won ? 'Victory' : 'Defeat';
      $('.cp-result h3').textContent = leader.name;
      $('.cp-result p').textContent =
        gap + ' points ' + (won ? 'ahead of ' : 'behind ') + courts[other.playerId].name;
      seats.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.seat === viewpoint));
    }
    for (const seat of seats)
      seat.onclick = () => {
        viewpoint = +seat.dataset.seat;
        show();
      };
    return { show };
  });
}

export function chronicle(root) {
  return recordedPage(root, (state) => {
    const $ = (s) => root.querySelector(s);
    root.innerHTML = `<div class="cp-frame">
      <header class="cp-bar cp-wood">
        <a href="#victory" data-back class="cp-button">← Ending</a>
        <h2>The Chronicle</h2><span class="cp-kicker">Six Courts</span>
      </header>
      <div class="cp-history">
        <div class="cp-measures cp-wood">${CHRONICLE_TABS.map((t, i) => `<button class="cp-button" data-measure="${i}">${t.label}</button>`).join('')}</div>
        <div class="cp-book">
          <section class="cp-paper">
            <div class="cp-axis"><h3></h3><button data-scale></button></div>
            <div class="cp-plot"></div>
            <div class="cp-symbols">
              <span>▲ Census</span><span>◇ Wonder</span><span>● Bead</span><b></b>
            </div>
          </section>
          <aside class="cp-key cp-wood">
            <label for="cp-turn">Turn <output></output></label>
            <input aria-label="Turn" type="range" min="0" id="cp-turn">
            <div></div>
          </aside>
        </div>
      </div>
      <div class="cp-bar cp-foot cp-wood">
        <a href="#title" class="cp-button">Title</a>
        <span class="cp-hint">Select a portrait to trace one leader’s history.</span>
        <a class="cp-action" href="${scores}">Score breakdown →</a>
      </div>
    </div>`;
    const plot = $('.cp-plot');
    const slider = $('#cp-turn');
    const measures = [...root.querySelectorAll('[data-measure]')];
    const marks = chronicleMarks(state);
    let series,
      rows,
      at,
      pick = null,
      pack = false,
      k;
    function draw() {
      const width = plot.clientWidth,
        height = plot.clientHeight;
      if (!width || !height) return;
      k = Math.min(1.35, Math.max(0.86, width / 660));
      plot.innerHTML = chronicleChartSvg({
        series,
        marks,
        scale: chronicleScale(series.values, pack),
        at,
        pick,
        markSeat: pick ?? viewpoint ?? 0,
        width,
        height,
        k,
      });
      const turn = series.turns[at];
      $('.cp-symbols b').textContent = courts[pick ?? viewpoint ?? 0].name;
      slider.value = at;
      slider.setAttribute('aria-valuetext', 'Turn ' + turn);
      $('.cp-key output').textContent = turn;
      $('[data-scale]').textContent = pack ? 'Scale to leader' : 'Scale to rivals';
      rows.forEach((b, i) => {
        const value = series.values[i][at];
        b.querySelector('b').textContent = value === null ? '—' : chronicleFigureText(value);
        b.setAttribute('aria-pressed', series.seats[i].playerId === pick);
      });
    }
    function select(index) {
      const { label, measure, note } = CHRONICLE_TABS[index];
      $('.cp-axis h3').textContent = label + (note === 'a turn' ? ' per turn' : '');
      measures.forEach((b, i) => b.setAttribute('aria-pressed', i === index));
      series = chronicleSeries(state, 0, measure);
      slider.max = series.turns.length - 1;
      at ??= series.turns.length - 1;
      rows = series.seats.map((seat) => {
        const { playerId } = seat;
        const court = courts[playerId];
        seat.color = court.color;
        const b = document.createElement('button');
        b.style.setProperty('--seat', seat.color);
        b.innerHTML = `${court.portrait}<span>${court.name}</span><b></b>`;
        b.onclick = () => {
          pick = pick === playerId ? null : playerId;
          draw();
        };
        return b;
      });
      $('.cp-key div').replaceChildren(...rows);
      draw();
    }
    measures.forEach((b, i) => {
      b.onclick = () => select(i);
    });
    $('[data-scale]').onclick = () => {
      pack = !pack;
      draw();
    };
    slider.oninput = () => {
      at = Number(slider.value);
      draw();
    };
    function point(e) {
      const { left, width } = plot.getBoundingClientRect();
      const t = (e.clientX - left - 54 * k) / (width - 54 * k - 18);
      const next = Math.round(Math.max(0, Math.min(1, t)) * (series.turns.length - 1));
      if (!Number.isFinite(next)) return;
      if (next !== at) {
        at = next;
        draw();
      }
    }
    plot.onpointerdown = point;
    plot.onpointermove = (e) => {
      if (e.pointerType === 'mouse' || e.buttons) point(e);
    };
    new ResizeObserver(draw).observe(plot);
    select(0);
    return { show: draw };
  });
}

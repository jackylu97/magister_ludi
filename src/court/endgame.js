import { leaderDef } from '../sim/leaderData';
import { leaderPortraitUrl, leaderPortraitFace } from '../ui/leaderPortraits';
import { victoryPage } from '../ui/victoryScreen';
import {
  CHRONICLE_TABS,
  chronicleSeries,
  chronicleMarks,
  chronicleScale,
  chronicleChartSvg,
  chronicleFigureText,
} from '../ui/chronicleScreen';
import '../../mockups/court-rooms/finale.css';

import { standings } from '../../mockups/court-rooms/standings';

function cast(state) {
  return state.players.map((p, i) => {
    const id = p.leader;
    const { x, y } = id ? leaderPortraitFace(id) : { x: 0.5, y: 0.5 };
    const label = document.createElement('span');
    label.textContent = id ? leaderDef(id).name : p.name;
    return {
      name: label.innerHTML,
      label: label.textContent,
      color: p.color,
      portrait: id
        ? `<img alt="" src="${leaderPortraitUrl(id)}" style="object-position:${100 * x}% ${100 * y}%">`
        : '<i></i>',
    };
  });
}

function ending(root, state, viewpoint, open, game) {
  const courts = cast(state);
  const { columns, turn, head } = victoryPage(state, viewpoint);
  const $ = (s) => root.querySelector(s);
  root.innerHTML = `<div class="cp-frame">
      <div class="cp-ending">
        <header><a class="cp-button" href="#" data-back>← Standings</a>
          <span class="cp-kicker">Turn ${turn}</span>
        </header>
        <div class="cp-result" aria-live="polite">
          <figure></figure>
          <h2></h2><h3></h3><p></p>
        </div>
        <div class="cp-rankings">
          <h3>Standings</h3>
          <div>${columns
            .map(
              ({ playerId, rank, total }) => `
          <button data-seat="${playerId}">
            <i>${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][rank] ?? rank + 1}</i>${courts[playerId].portrait}
            <span>${courts[playerId].name}</span>
            <b>${chronicleFigureText(total)}</b>
          </button>`,
            )
            .join('')}</div>
        </div>
      </div>
      <div class="cp-bar cp-foot cp-wood">
        <a href="#" data-exit class="cp-button">Board</a>
        <a href="#" data-scores class="cp-button">Score breakdown</a>
        <a href="#" data-history class="cp-action">The Chronicle →</a>
      </div>
    </div>`;

  const won = state.winnerId === viewpoint;
  const leader = courts[state.winnerId] ?? courts[columns[0].playerId];
  $('.cp-ending').classList.toggle('cp-loss', !won);
  $('.cp-result figure').innerHTML = leader.portrait;
  $('.cp-result h2').textContent = won ? 'Victory' : 'Defeat';
  $('.cp-result h3').textContent = leader.label;
  $('.cp-result p').textContent = head.parts.map((p) => p.text).join('');
  root.onclick = (e) => {
    const target = e.target.closest('a,button');
    if (!target) return;
    e.preventDefault();
    if (target.hasAttribute('data-history')) game().history();
    else if (target.hasAttribute('data-exit')) document.getElementById('victory-close').click();
    else
      open(
        target.hasAttribute('data-scores') || target.hasAttribute('data-seat'),
        Number(target.dataset.seat),
      );
  };
}

let breakdown = false;
export function scores(root, ctx) {
  const { game, draw } = ctx;
  const overlay = root.querySelector('#victory-overlay');
  const stage = document.createElement('section');
  stage.id = 'standings';
  stage.innerHTML = `<div id="st-pan" role="region" aria-label="Pan across the standings"><div></div></div>
        <header class="st-switch">
          <h2>Standings</h2>
          <div class="st-side">
            <button data-study="hall" type="button">← Banners</button>
            <span id="st-turn"></span>
            <button type="button" data-open-abacus>Abacus</button>
            <button type="button" data-exit aria-label="Close standings">×</button>
          </div>
        </header>
        <p id="st-loading" role="status">Hanging the portraits…</p>
        <div id="st-hint"></div>
        <div id="st-compare" hidden></div>
      `;
  const end = document.createElement('div');
  end.className = 'court-page';
  end.id = 'victory';
  overlay.append(stage, end);
  stage.querySelector('[data-exit]').onclick = () => document.getElementById('victory-close').click();
  stage.querySelector('[data-open-abacus]').onclick = () => game().abacus();
  const hall = standings({
    ...ctx,
    live: { seat: () => game().seat(), state: () => game().state(), scores: () => breakdown },
  });
  function open(compare, id) {
    end.hidden = true;
    stage.hidden = false;
    // The original sheet's close button is hidden. Move keyboard focus off
    // the empire drawer so its shortcut label cannot cover the first banner.
    stage.querySelector('[data-exit]').focus({ preventScroll: true });
    breakdown = compare;
    document.body.dataset.room = 'standings';
    stage.querySelector('#st-turn').textContent = 'Turn ' + game().state().turn;
    hall.show().then(() => {
      if (Number.isFinite(id)) stage.querySelector('[data-id="' + id + '"]')?.click();
      draw();
    });
  }
  addEventListener('resize', () => {
    if (!root.hidden) hall.resize();
  });
  return {
    show() {
      const state = game().state();
      if (state.winnerId === null || breakdown) open(breakdown);
      else {
        stage.hidden = true;
        end.hidden = false;
        ending(end, state, game().seat(), open, game);
      }
    },
    hide() {
      hall.hide();
      breakdown = false;
    },
    render(r, t, look, dt) {
      if (!stage.hidden) {
        hall.update(t, dt);
        hall.afterRender(r);
      }
    },
    isStill: () => stage.hidden,
  };
}

export function chronicle(parent, { game }) {
  const overlay = parent.querySelector('#chronicle-overlay');
  const root = document.createElement('div');
  root.className = 'court-page';
  root.id = 'chronicle';
  overlay.append(root);
  let observer;
  return {
    isStill: () => true,
    hide() {
      observer?.disconnect();
    },
    show() {
      const state = game().state(),
        viewpoint = game().seat(),
        courts = cast(state);
      const $ = (s) => root.querySelector(s);
      root.innerHTML = `<div class="cp-frame">
      <header class="cp-bar cp-wood">
        <a href="#" data-back class="cp-button">← Ending</a>
        <h2>The Chronicle</h2><span class="cp-kicker"></span>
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
        <a href="#" data-exit class="cp-button">Board</a>
        <span class="cp-hint">Select a portrait to trace one leader’s history.</span>
        <a class="cp-action" href="#" data-scores>Score breakdown →</a>
      </div>
    </div>`;
      $('.cp-kicker').textContent = 'Turn ' + state.turn;
      if (state.winnerId === null) $('[data-back]').textContent = '← Standings';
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
        series = chronicleSeries(state, viewpoint, measure);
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

      observer = new ResizeObserver(draw);
      observer.observe(plot);
      select(0);
      root.onclick = (e) => {
        const a = e.target.closest('a');
        if (!a) return;
        e.preventDefault();
        if (a.hasAttribute('data-exit')) document.getElementById('chronicle-close').click();
        else {
          breakdown = a.hasAttribute('data-scores');
          game().scores();
        }
      };
    },
  };
}

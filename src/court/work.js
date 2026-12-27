import { projectionCity } from '../ui/workRace';
import { capitalCityOf, citiesOf, hasEndedTurn, realPlayers } from '../sim/state';
import { GREAT_WORK, WORK_BOONS, WORK_BOON_IDS } from '../sim/greatWorkData';
import {
  explainGreatWorkPurchase,
  foldGreatWorkPurchase,
  greatWorkBoonError,
  greatWorkProgress,
  greatWorkPurchaseError,
  greatWorkYield,
  projectionError,
  foldGreatWorkContribution,
} from '../sim/greatWork';
import { foldCityAllocation, explainCity } from '../sim/yields/town';
import { describeGreatWorkBoon } from '../sim/statecraft/describers';
import { spendableGold } from '../sim/statecraft/evaluator';
import { buildError } from '../sim/tech';
import { techDef } from '../sim/techData';
import { technologyOfferError } from '../sim/researchOffers';
import { leaderDef } from '../sim/leaderData';
import { greatWorkQueueCommand, greatWorkStepper } from '../ui/greatWorkPanel';
import { leaderPortraitUrl, leaderPortraitFace } from '../ui/leaderPortraits';
import { element as el } from '../ui/dom';
import { yieldMarkNode } from '../ui/yieldMark';
import { stripRefs } from '../sim/statecraft';

import { athanor } from '../../mockups/court-rooms/athanor';
import '../../mockups/court-rooms/work.css';

function beadBonus(beads) {
  return `${beads} ${beads === 1 ? 'bead' : 'beads'} · +${beads * GREAT_WORK.pointsPercentPerBead}%`;
}

const stages = GREAT_WORK.stages;
const voices = ['production', 'science', 'culture'];
const art = {
  earth: 'harvestBlessing',
  water: 'riverMother',
  air: 'cathedralsOfTheSky',
  metal: 'godOfTheForge',
  fire: 'sacredFire',
  wood: 'spiritsOfTheWood',
};
const number = (n) => Math.round(n).toLocaleString('en-US');
function button(name, run, style = 'cp-button', problem) {
  const b = el('button', style, name);
  b.type = 'button';
  if (problem) {
    b.disabled = true;
    b.title = problem;
  }
  b.onclick = run;
  return b;
}
function amount(voice, n) {
  const label = el('span', 'aw-amount');
  label.dataset.voice = voice;
  label.ariaLabel = number(n) + ' ' + voice;
  label.append(yieldMarkNode(voice), number(n));
  return label;
}
function progressBar(value, max) {
  const track = el('span', 'aw-track');
  const fill = el('i');
  fill.style.width = Math.min(100, (100 * value) / max) + '%';
  track.append(fill);
  return track;
}

export function greatWork(root, { game, draw, close }) {
  let seat;
  root.insertAdjacentHTML(
    'beforeend',
    `
      <div class="aw-room">
        <header class="aw-bar cp-wood">
          <button class="cp-button" data-back>‹ Abacus</button>
          <h2>The Great Work</h2>
          <div class="aw-purse"></div>
        </header>
        <div class="aw-scene">
          <div class="aw-caption"></div>
          <div class="aw-instrument" aria-hidden="true"></div>
          <div class="aw-register cp-wood"></div>
        </div>
        <div class="aw-frame">
          <div class="aw-tabs" role="group" aria-label="Work details"></div>
          <div class="aw-detail"></div>
          <p class="aw-status" role="status"></p>
        </div>
      </div>`,
  );
  const q = (s) => root.querySelector(s);
  const frame = q('.aw-frame'),
    detail = q('.aw-detail'),
    status = q('.aw-status');
  const paint = athanor(q('.aw-instrument'), frame);
  new ResizeObserver(draw).observe(frame);

  q('[data-back]').onclick = close;
  let state, player, progress, tab, rows, rate, blocked;
  function notify(message) {
    status.textContent = message;
  }
  function reset() {
    state = game().state();
    seat = game().seat();
    player = state.players[seat];
    tab = greatWorkProgress(state, seat).pendingBoons ? 'boons' : 'primary';
    notify('');
    refresh();
  }
  function send(command, message) {
    const outcome = game().send({ playerId: seat, ...command });
    if (!outcome.ok) return notify(outcome.error);
    if (command.type === 'chooseGreatWorkBoon') {
      if (!greatWorkProgress(state, seat).pendingBoons) tab = 'primary';
    } else if (command.type === 'buyGreatWorkPoints' && greatWorkProgress(state, seat).pendingBoons)
      tab = 'boons';
    notify(message);
    refresh();
    if (command.element === 'air' && player.statecraft.pendingDoctrine) doctrine();
  }

  function doctrine() {
    game().doctrine();
  }
  function refresh() {
    progress = greatWorkProgress(state, seat);
    blocked = state.winnerId !== null || hasEndedTurn(state, seat) ? 'The turn has ended.' : null;
    rows = citiesOf(state, seat).map((city) => {
      const active = greatWorkYield(city.queue[0]);
      const problem = blocked || buildError(state, seat, 'project', 'greatWork', city);
      const rates = {};
      if (progress.open && progress.stages < stages.length) {
        const reading = explainCity(state, city);
        for (const v of voices) {
          const project = { kind: 'project', id: 'greatWork', workYield: v };
          rates[v] = foldGreatWorkContribution(foldCityAllocation(state, city, [], project, reading).work);
        }
      }
      return { city, active, problem, rates };
    });
    rate = rows.reduce((sum, row) => sum + (row.rates[row.active] ?? 0), 0);
    q('.aw-purse').replaceChildren(
      amount('gold', spendableGold(state, seat)),
      amount('faith', player.faithPool),
    );
    const { stages: count, points, stagePoints, totalPoints, projection, beads } = progress;
    const title = projection ? 'Projection' : (stages[count] ?? 'The stone is ready');
    const caption = q('.aw-caption');
    caption.replaceChildren(
      el(
        'p',
        'aw-kicker',
        !progress.open
          ? 'The fifth age'
          : count < stages.length
            ? 'Stage ' + ['I', 'II', 'III'][count]
            : 'The final stage',
      ),
      el('h3', '', progress.open ? title : 'The Work awaits'),
    );
    const register = q('.aw-register');
    const line = el('div', 'aw-totals');
    const total = el('span', '', ' / ' + number(totalPoints) + ' points');
    total.prepend(el('b', '', number(points)));
    line.append(total, el('span', '', beadBonus(beads)));
    const tracks = el('div', 'aw-stages');
    stages.forEach((stage, i) => {
      const segment = el('div', i < count ? 'earned' : i === count ? 'current' : '');
      const note = progress.boons[i]?.element;
      segment.append(
        progressBar(Math.max(0, points - i * stagePoints), stagePoints),
        el('b', '', stage),
        el(
          'span',
          '',
          note
            ? note[0].toUpperCase() + note.slice(1)
            : i < count
              ? 'Choose a boon'
              : i === count
                ? number((i + 1) * stagePoints - points) + ' to go'
                : number(stagePoints) + ' points',
        ),
      );
      tracks.append(segment);
    });
    register.replaceChildren(line, tracks);
    showTab();
    draw();
  }
  function showTab() {
    const focus = document.activeElement?.dataset.focus;
    const list = q('.aw-list');
    const top = list?.dataset.tab === tab ? list.scrollTop : 0;
    const tabs = q('.aw-tabs');
    const done = progress.stages === stages.length;
    const labels = {
      primary: done ? 'Projection' : 'Funding',
      boons: 'Boons' + (progress.pendingBoons ? ' · ' + progress.pendingBoons : ''),
      courts: 'All courts',
    };
    tabs.replaceChildren();
    for (const [id, name] of Object.entries(labels)) {
      const b = button(name, () => {
        tab = id;
        notify('');
        showTab();
      });
      b.setAttribute('aria-pressed', id === tab);
      b.dataset.focus = id;
      tabs.append(b);
    }
    tabs.hidden = !progress.open;
    detail.replaceChildren();
    if (!progress.open)
      illustration(
        'starReaders',
        'The fifth age',
        'Any court can open the Work for everyone by researching Alchemy or taking a Tier V Order.',
      );
    else if (tab === 'courts') standings();
    else if (tab === 'boons') boons();
    else if (done) projection();
    else funding();
    if (progress.open && (player.statecraft.pendingDoctrine || player.techOffers?.length))
      detail.append(offers());
    if (q('.aw-list')) {
      q('.aw-list').dataset.tab = tab;
      q('.aw-list').scrollTop = top;
    }
    if (focus) q('[data-focus="' + focus + '"]')?.focus({ preventScroll: true });
  }
  function title(text, note) {
    const heading = el('div', 'aw-title');
    heading.append(el('h3', '', text));
    if (note) heading.append(el('strong', '', note));
    detail.append(heading);
  }
  function illustration(file, name, words) {
    const plate = el('div', 'aw-plate');
    const pic = el('img');
    pic.src = '/art/splash/beliefs/' + file + '.jpg';
    pic.alt = '';
    plate.append(pic, el('h3', '', name), el('p', '', words));
    detail.append(plate);
  }
  function funding() {
    title('Town contributions', '+' + number(rate) + ' / turn');
    detail.append(
      el('p', 'aw-note', 'Choose one yield per town. Building pauses. Select the same yield again to resume.'),
    );
    const table = el('div', 'aw-paper');
    const head = el('div', 'aw-row aw-head');
    head.append(el('span', '', 'Town'));
    for (const v of voices) head.append(el('span', '', v));
    const list = el('div', 'aw-list');
    for (const { city, active, rates, problem } of rows) {
      const row = el('div', 'aw-row');
      row.append(el('span', '', city.name));
      for (const voice of voices) {
        const on = active === voice;
        const action = greatWorkQueueCommand(seat, city, on ? null : voice);
        const b = button(
          '',
          () => send(action, city.name + (on ? ' resumed production.' : ' now contributes ' + voice + '.')),
          'aw-use',
          on ? blocked : problem,
        );
        b.append(amount(voice, rates[voice]));
        b.dataset.focus = city.id + '-' + voice;
        b.ariaLabel =
          (on ? 'Stop funding with ' : 'Use ') +
          voice +
          ' in ' +
          city.name +
          ', ' +
          number(rates[voice]) +
          ' points per turn';
        b.title = b.title || b.ariaLabel;
        b.setAttribute('aria-pressed', on);
        row.append(b);
      }
      list.append(row);
    }
    table.append(head, list);
    detail.append(table);
    const capital = capitalCityOf(state, seat);
    if (!capital) return;
    const buy = el('div', 'aw-buy');
    const input = el('input');
    input.type = 'number';
    input.min = '1';
    input.max = Math.floor(progress.totalPoints - progress.points);
    input.value = Math.min(
      Number(input.max),
      Math.ceil(progress.stagePoints - (progress.points % progress.stagePoints)),
    );
    input.step = '1';
    const pay = el('div', 'aw-pay');
    function quote() {
      pay.replaceChildren();
      const points = Number(input.value);
      const invalid = !points || !input.validity.valid;
      const quantity = number(points) + (points === 1 ? ' point' : ' points');
      for (const currency of ['gold', 'faith']) {
        const problem =
          blocked ||
          (invalid
            ? 'Enter a whole number of points within the remaining total.'
            : greatWorkPurchaseError(state, seat, capital.id, points, currency));
        const cost = invalid
          ? 0
          : foldGreatWorkPurchase(explainGreatWorkPurchase(points, currency, state, seat));
        const b = button(
          'Pay ',
          () =>
            send(
              { type: 'buyGreatWorkPoints', cityId: capital.id, currency, points },
              quantity + ' purchased.',
            ),
          'cp-button',
          problem,
        );
        b.append(amount(currency, cost));
        b.ariaLabel = 'Pay ' + number(cost) + ' ' + currency + ' for ' + quantity;
        pay.append(b);
      }
    }
    input.oninput = quote;
    quote();
    buy.append(greatWorkStepper(input, 'aw-points', 'Buy points'), pay);
    detail.append(buy);
  }
  function boons() {
    title(
      progress.pendingBoons ? 'Choose a boon' : 'Stage boons',
      progress.boons.length + ' / ' + stages.length + ' claimed',
    );
    detail.append(el('p', 'aw-note', 'Each stage grants one boon. You may choose the same element again.'));
    const list = el('div', 'aw-list aw-gifts');
    for (const id of WORK_BOON_IDS) {
      const { name, element } = WORK_BOONS[id];
      const problem = blocked || greatWorkBoonError(state, seat, element);
      const b = button(
        '',
        () => send({ type: 'chooseGreatWorkBoon', element }, name + ' boon claimed.'),
        'aw-gift',
        problem,
      );
      const icon = el('img');
      icon.alt = '';
      icon.src = '/art/splash/beliefs/' + art[element] + '.jpg';
      const text = el('span');
      const lines = describeGreatWorkBoon(id).map(({ text }) => stripRefs(text));
      text.append(el('b', '', name), lines.join(' · '));
      if (progress.pendingBoons && problem) text.append(el('small', '', problem));
      b.append(icon, text);
      if (!problem) b.append(el('span', 'aw-take', '›'));
      list.append(b);
    }
    detail.append(list);
  }
  function projection() {
    const p = progress.projection;
    if (p) {
      const town = rows.find(({ city }) => city.id === p.cityId)?.city.name;
      illustration(
        'templeSpires',
        'Defend ' + town,
        'Hold the city until turn ' + p.endsTurn + ' to win. Losing it breaks the Projection.',
      );
      const left = p.endsTurn - state.turn;
      const turns = el('div', 'aw-hold');
      for (let i = p.startedTurn; i < p.endsTurn; i++)
        turns.append(el('span', i < state.turn ? 'past' : '', '✦'));
      detail.append(
        turns,
        el(
          'p',
          'aw-note aw-centre',
          `Turn ${state.turn} · ${left} ${left === 1 ? 'turn' : 'turns'} left`,
        ),
      );
    } else {
      title('Begin Projection');
      const locked = blocked || projectionError(state, seat, rows[0]?.city.id);
      detail.append(
        el(
          'p',
          'aw-note',
          locked || 'Defend one city for ' + GREAT_WORK.projectionTurns + ' turns to win. Starting ends all friendships and alliances.',
        ),
      );
      if (progress.pendingBoons)
        detail.append(
          button('Choose a boon', () => {
            tab = 'boons';
            showTab();
          }),
        );
      const list = el('div', 'aw-list aw-cities');
      for (const { city } of rows)
        list.append(
          button(
            city.name,
            () => send({ type: 'beginProjection', cityId: city.id }, 'Projection begun.'),
            'cp-button',
            blocked || projectionError(state, seat, city.id),
          ),
        );
      detail.append(list);
    }
    const sending = rows.filter((row) => row.active);
    if (sending.length) {
      const stop = el('details', 'aw-stop');
      stop.append(
        el(
          'summary',
          '',
          'Resume production · ' + sending.length + ' ' + (sending.length === 1 ? 'town' : 'towns'),
        ),
      );
      for (const { city } of sending)
        stop.append(
          button(
            city.name,
            () => send(greatWorkQueueCommand(seat, city, null), city.name + ' resumed production.'),
            'cp-button',
            blocked,
          ),
        );
      detail.append(stop);
    }
  }
  function standings() {
    title('The race to Projection');
    const list = el('div', 'aw-list aw-courts');
    const seats = realPlayers(state)
      .map(({ id }) => ({ id, ...greatWorkProgress(state, id) }))
      .sort((a, b) => b.points - a.points || b.beads - a.beads);
    for (const { id, points, totalPoints, beads, projection } of seats) {
      const row = el('div', 'aw-rival');
      const known = id === seat || player.metSeats.includes(id);
      const leader = known && state.players[id].leader;
      const img = el('img');
      img.src = (leader && leaderPortraitUrl(leader)) || '/art/splash/beliefs/templeSpires.jpg';
      img.alt = '';
      const { x, y } = leader ? leaderPortraitFace(leader) : { x: 0.5, y: 0.5 };
      img.style.objectPosition = x * 100 + '% ' + y * 100 + '%';
      const name = el(
        'div',
        '',
        (!known ? 'Unknown rival' : leader ? leaderDef(leader).name : state.players[id].name) + (id === seat ? ' · You' : ''),
      );
      name.append(progressBar(points, totalPoints));
      if (projection) {
        const city = projectionCity(state, seat, id, projection);
        const deadline = 'Projection ends on turn ' + projection.endsTurn;
        name.append(el('small', '', city ? city + ' · ' + deadline : deadline));
      }
      const tally = el('strong', '', number(points));
      tally.append(el('small', '', beadBonus(beads)));
      row.append(img, name, tally);
      list.append(row);
    }
    detail.append(list);
  }
  // A reward can create a second decision. Keep it available after dismissal.
  function offers() {
    const bar = el('div', 'aw-offers');
    if (player.statecraft.pendingDoctrine) bar.append(button('Choose a Doctrine', doctrine));
    const offer = player.techOffers?.[0];
    if (offer) {
      bar.append('Free technology');
      offer.options.forEach((id, optionIndex) =>
        bar.append(
          button(
            techDef(id).name,
            () => send({ type: 'chooseTechnologyOffer', optionIndex }, techDef(id).name + ' learned.'),
            'cp-button',
            blocked || technologyOfferError(player, optionIndex),
          ),
        ),
      );
    }
    return bar;
  }

  return {
    show: reset,
    showCourts() {
      tab = 'courts';
      showTab();
    },
    render(renderer, t, look) {
      paint(renderer, t, look, progress, player.beads);
    },
  };
}

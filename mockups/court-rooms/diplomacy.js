import { dispatch } from '../../src/sim/game';
import { leaderDef, seatPeople } from '../../src/sim/leaderData';
import { courtSeal, createDiplomacyScreen } from '../../src/ui/diplomacyScreen';
import { createConfirmCard } from '../../src/ui/confirmCard';
import { courtLeaders, recordedTurns, restoreRoom } from './checkpoint';
import { audienceHall } from './audienceHall';
import { pattern } from './desk';
import './diplomacy.css';
import './diplomacyDesk.css';

// Only this room needs the bot's appraisal of a paper.
export async function counsellors() {
  const [{ answerAudience }, { valueContext }, { counterTerms, counterRefusal }] = await Promise.all([
    import('../../src/ai/driver'),
    import('../../src/ai/bot'),
    import('../../src/ai/diplomacy'),
  ]);
  return { answerAudience, valueContext, counterTerms, counterRefusal };
}

export function negotiation(game, ai, refuse) {
  const seat = 0;
  const { state } = game;
  function send(command) {
    const reply = dispatch(game, { playerId: seat, ...command });
    if (!reply.ok) refuse(reply.error);
  }
  return {
    getState: () => state,
    getPlayerId: () => seat,
    declareWar: (targetId) => send({ type: 'declareWar', targetId }),
    offerPeace: (targetId, standing, offered) =>
      send({
        type: standing ? 'proposePeace' : 'withdrawPeace',
        targetId,
        ...(standing && offered),
      }),
    declinePeace: (targetId) => send({ type: 'declinePeace', targetId }),
    proposeDeal: (targetId, give, take) => send({ type: 'proposeDeal', targetId, give, take }),
    answerDeal: (dealId, accept) => send({ type: accept ? 'acceptDeal' : 'declineDeal', dealId }),
    withdrawDeal: (dealId) => send({ type: 'withdrawDeal', dealId }),
    askCounter(target, give, take) {
      const other = state.players[target];
      if (!other || other.isHuman) return null;
      const ctx = ai.valueContext(state, other);
      const counter = ai.counterTerms(state, target, seat, give, take, ctx);
      return {
        terms: counter ? { give: counter.give, take: counter.take } : null,
        reasons: counter?.appraisal.terms.map((t) => t.label) ?? [],
        refusal: ai.counterRefusal(state, target, seat, ctx),
      };
    },
    askAudience(seatId, dealId) {
      const decision = ai.answerAudience(game, {
        seatId,
        askerId: seat,
        ...(dealId === undefined ? {} : { dealId }),
      });
      if (!decision) return null;
      return {
        accepted: ['acceptDeal', 'proposePeace'].includes(decision.command.type),
        sentence: decision.summary,
        reasons: decision.candidates.find((c) => c.chosen)?.terms.map((t) => t.label) ?? [],
      };
    },
  };
}

export function diplomacy({ $, draw, play, read }) {
  const root = $('#diplomacy');
  const overlay = $('#diplomacy-overlay');
  const body = $('#diplomacy-body');
  const settings = $('#dp-settings');
  const turn = $('#dp-turn');
  const query = new URLSearchParams(location.search);
  const status = $('#dp-status');
  const confirm = createConfirmCard($('#dp-confirm'));
  const chamber = $('#dp-chamber');
  const cases = $('#dp-cases');
  if ([...chamber.options].some((o) => o.value === query.get('chamber'))) chamber.value = query.get('chamber');
  cases.checked = query.get('cases') === '1';
  function applyView() {
    root.dataset.chamber = chamber.value;
    cases.disabled = chamber.value === 'original';
    root.toggleAttribute('data-cases', cases.checked && !cases.disabled);
  }
  applyView();
  function rememberView() {
    const url = new URL(location.href);
    url.searchParams.set('chamber', chamber.value);
    url.searchParams.set('turn', turn.value);
    if (cases.checked) url.searchParams.set('cases', '1');
    else url.searchParams.delete('cases');
    history.replaceState(history.state, '', url);
  }
  chamber.onchange = cases.onchange = () => {
    applyView();
    rememberView();
    settings.close();
    draw();
  };
  const wood = pattern(1024, 512, ['#532223', '#953e29', '#5c2024', '#2d1622'], true);
  root.style.setProperty('--dp-wood', 'url(' + wood.image.toDataURL('image/jpeg', 0.93) + ')');
  const hall = audienceHall($('.dp-vista'), wood, draw);
  if ([...turn.options].some((o) => o.value === query.get('turn'))) turn.value = query.get('turn');
  const data = Promise.all([recordedTurns('six'), counsellors()]);
  let screen,
    state,
    visible = false,
    revision = 0;
  overlay.addEventListener('scroll', draw, { passive: true });
  const links = $('#dp-settings nav');
  for (const a of document.querySelectorAll('#room-controls nav a:not([href="#diplomacy"])'))
    links.append(a.cloneNode(true));
  $('#dp-menu').onclick = () => settings.showModal();
  $('#dp-reset').onclick = turn.onchange = () => {
    rememberView();
    settings.close();
    reset();
  };
  root.addEventListener('click', (e) => {
    if (e.target.closest('button')) play();
  });
  window.addEventListener(
    'keydown',
    (e) => {
      if (visible && (settings.open || $('#reading').open)) e.stopImmediatePropagation();
    },
    true,
  );
  new MutationObserver(() => {
    if (visible && screen && overlay.hidden) location.hash = '#standings';
  }).observe(overlay, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => {
    if (!visible || !screen) return;
    dressTable(body, state);
    hall.sync(body);
    draw();
  }).observe(body, { childList: true });
  function dressTable(body, state) {
    const rail = body.querySelector('.dp-rail-list');
    const current = rail?.querySelector('[aria-selected=true]');
    if (rail && current) {
      rail.setAttribute('aria-orientation', 'horizontal');
      const bounds = rail.getBoundingClientRect(),
        tab = current.getBoundingClientRect();
      if (tab.left < bounds.left) rail.scrollLeft += tab.left - bounds.left;
      else if (tab.right > bounds.right) rail.scrollLeft += tab.right - bounds.right;
    }
    // Emboss any clear space in the tray with its court's charge. In a
    // sealed exchange the emblems move onto the letters themselves.
    for (const side of body.querySelectorAll('.dp-side')) {
      const id = side.querySelector('.dp-portrait').dataset.seat;
      const emblem = courtSeal(state, Number(id), 'large');
      const shelf = side.querySelector('.dp-shelf');
      if (shelf) shelf.style.setProperty('--charge', emblem.firstElementChild.style.getPropertyValue('--charge'));
      else side.querySelector('.dp-seat').after(emblem);
    }
    const yours = body.querySelector('.dp-side.is-you .dp-who');
    if (yours) {
      yours.querySelector('.dp-who-of').textContent = 'the ' + seatPeople(state, 0);
      yours.querySelector('.dp-who-name').textContent = state.players[0].name;
      const tag = document.createElement('span');
      tag.className = 'dp-who-st';
      tag.textContent = 'You';
      yours.append(tag);
    }
    // An answered treaty is read-only, so retire the empty draft's instructions.
    const peace = body.querySelector('.dp-table[data-ground="war"] .dp-paper[data-result] .dp-paper-empty');
    if (peace) peace.textContent = 'Peace without tribute.';
  }
  async function reset(target) {
    const token = ++revision;
    status.hidden = false;
    try {
      const [turns, ai] = await data;
      if (!visible || token !== revision) return;
      screen?.dispose();
      overlay.scrollTop = 0;
      state = restoreRoom(turns.get(Number(turn.value)));
      // Cast the numbered seats just for this copy of the recording.
      courtLeaders.forEach((id, i) => {
        const def = leaderDef(id);
        Object.assign(state.players[i], {
          leader: id,
          name: def.name,
          color: def.colors.primary,
          secondary: def.colors.secondary,
        });
      });
      const game = { state, log: [] };
      // On turn 101 the two bots sent exactly the same trade in opposite
      // directions. Leave the incoming copy so "Change the terms" opens a draft.
      if (state.turn === 101) {
        const duplicate = state.dealProposals.find((p) => p.by === 0 && p.to === 4);
        if (duplicate) dispatch(game, { type: 'withdrawDeal', playerId: 0, dealId: duplicate.id });
      }
      screen = createDiplomacyScreen({
        overlay,
        body,
        closeButton: $('#diplomacy-close'),
        askConfirm: confirm.ask,
        ...negotiation(game, ai, (error) => read('Diplomacy', [error])),
      });
      screen.open(target);
      status.hidden = true;
      draw();
    } catch (e) {
      status.textContent = 'Could not open this audience. ' + e.message;
      console.error(e);
    }
  }
  return {
    ownsCanvas: true,
    canvasLabel: 'A balance in the audience chamber overlooking the harbour',
    subtitle: '',
    show(audience) {
      visible = true;
      if (audience) turn.value = String(audience.turn);
      reset(audience?.target);
    },
    hide() {
      visible = false;
      settings.close();
      confirm.close();
      screen?.dispose();
      screen = undefined;
    },
    update(time, dt) {
      hall.update(time, dt);
    },
    afterRender(renderer) {
      hall.paint(renderer, chamber.value, root.hasAttribute('data-cases'));
    },
  };
}

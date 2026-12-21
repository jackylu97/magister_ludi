import { councilTable } from './councilTable';
import { applyCommand } from '../../src/sim/commands';
import { cityById } from '../../src/sim/state';
import { seatName } from '../../src/sim/leaderData';
import { buildingDef } from '../../src/sim/buildingData';
import { beliefDef } from '../../src/sim/religionData';
import { religionReading } from '../../src/ui/faithReading';
import { leaderAbilityRows, foldThisTurn } from '../../src/ui/leaderSheet';
import { abilityNode } from '../../src/ui/leaderCards';
import { createStatecraftScreen } from '../../src/ui/statecraftScreen';
import { createInPlayScreen, inPlayDoorCount } from '../../src/ui/inPlayScreen';
import { createInPlayArrivals } from '../../src/ui/inPlayPieces';
import { checkpoint, restoreRoom } from './checkpoint';
import './orders.css';
import { cardStudy } from './cardStudy';
import { strengthStudy } from './strength';
import './councilInk.css';
import './councilDepth.css';

export function orders({ $, draw, read, play, openLegacy, presentDraft, openLedger: visitLedger }) {
  const select = $('#council-save'),
    status = $('#council-status');
  const turn = new URLSearchParams(location.search).get('turn');
  if (Array.from(select.options).some((o) => o.value === turn)) select.value = turn;
  const snapshots = new Map();
  const root = $('#orders');
  const controls = $('#show-controls');
  function showControls(open) {
    document.body.toggleAttribute('data-demo', open);
    controls.setAttribute('aria-expanded', String(open));
    draw();
  }
  showControls(new URLSearchParams(location.search).get('demo') === '1');
  controls.onclick = () => showControls(!document.body.hasAttribute('data-demo'));
  root.addEventListener('pointerdown', (event) => {
    if (document.body.hasAttribute('data-demo') && !controls.contains(event.target)) showControls(false);
  });
  cardStudy(root, play, draw);
  const table = councilTable(root, draw, () => state);
  root.addEventListener('scroll', draw);
  // A new hand replaces the cloth. Hovering a chair changes its class in place.
  for (const id of ['statecraft-body', 'inplay-body']) {
    new MutationObserver(draw).observe($('#' + id), {
      childList: true,
      subtree: true,
      attributeFilter: ['class'],
    });
  }
  document.fonts.addEventListener('loadingdone', draw);
  let state,
    council,
    effects,
    drafting = false,
    visible = false,
    revision = 0;
  const seat = 0;
  let fromLedger = false;
  let strength;
  const startInPlay = new URLSearchParams(location.search).get('view') === 'archive';
  // Deal once on entry. A staged swap has its own movement in the game.
  function enterCouncil() {
    council.open();
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    root.querySelectorAll('.orders-seat > .order-face').forEach((card, i) => {
      card.animate([{ transform: 'translateY(22px) rotate(-3deg)', opacity: 0 }, { opacity: 1 }], {
        duration: 235,
        delay: i * 19,
        easing: 'cubic-bezier(.2,.75,.25,1)',
        fill: 'backwards',
      });
    });
  }
  function mount() {
    const screen = (id) => ({
      overlay: $('#' + id + '-overlay'),
      body: $('#' + id + '-body'),
      closeButton: $('#' + id + '-close'),
      getState: () => state,
      getPlayerId: () => seat,
    });
    council = createStatecraftScreen({
      ...screen('statecraft'),
      send(commands) {
        for (const cmd of commands) {
          const result = applyCommand(state, cmd);
          if (!result.ok) {
            read('Council', [result.error]);
            return result.error;
          }
        }
        strength = strengthStudy(root, state, seat, read);
        return null;
      },
      inPlay: { count: () => inPlayDoorCount(state, seat), open: () => effects.open() },
      onOpen: () => effects.close(),
    });
    function details(title, lines) {
      effects.open();
      read(title, lines);
    }
    effects = createInPlayScreen({
      ...screen('inplay'),
      arrivals: createInPlayArrivals(),
      onOpen: () => council.close(),
      openCouncil: (card) => (card ? council.openAt(card) : council.open()),
      openLedger(key) {
        fromLedger = true;
        visitLedger(state, seat, key);
      },
      openCity: (id) => {
        const city = cityById(state, id);
        if (city)
          details(city.name, [
            city.population + ' citizens',
            city.buildings.map((b) => buildingDef(b).name).join(' · '),
          ]);
      },
      openLeader: () =>
        details(
          seatName(state, seat),
          leaderAbilityRows(state, seat).map((row) => abilityNode(row, foldThisTurn(row.lines))),
        ),
      openFaith: (id) => {
        const faith = religionReading(state, seat);
        const towns = faith.following.filter((t) => id === null || id === t.cityId);
        details(faith.religion?.name ?? 'Faith', [
          faith.count,
          faith.found?.how,
          faith.houses.flatMap((h) => h.held.map((b) => beliefDef(b).name)).join(' · '),
          ...towns.map((t) => t.name + ' · ' + t.following + ' of ' + t.population + ' followers'),
        ]);
      },
      openReliquary: (person) => openLegacy(select.value, person),
    });
  }
  function dispose() {
    council?.dispose();
    effects?.dispose();
    council = effects = null;
  }
  async function reset() {
    const request = ++revision;
    const key = Number(select.value);
    status.hidden = false;
    status.textContent = 'Laying out the Council…';
    root.scrollTo(0, 0);
    dispose();
    draw();
    try {
      if (!snapshots.has(key)) snapshots.set(key, await checkpoint('six', key));
      if (!visible || revision !== request) return;
      state = restoreRoom(snapshots.get(key));
      strength = strengthStudy(root, state, seat, read);
      mount();
      status.hidden = true;
      if (startInPlay) effects.open();
      else enterCouncil();
      draw();
    } catch (e) {
      if (request !== revision) return;
      console.error(e);
      status.textContent = 'Could not open the Council. Use Reset turn to retry.';
    }
  }
  const checkClose = new MutationObserver((changes) => {
    draw();
    if (
      drafting ||
      !visible ||
      !status.hidden ||
      council?.isOpen ||
      effects?.isOpen ||
      location.hash !== '#orders'
    )
      return;
    if (changes.some((c) => c.target.id === 'inplay-overlay')) council?.open();
    else location.hash = '#reliquary';
  });
  for (const id of ['statecraft', 'inplay'])
    checkClose.observe($('#' + id + '-overlay'), { attributes: true, attributeFilter: ['hidden'] });
  root.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('button')) play();
    },
    true,
  );
  // Escape in a reading dialog only dismisses that dialog.
  window.addEventListener(
    'keydown',
    (e) => {
      if (!visible) return;
      if ($('#reading').open) e.stopImmediatePropagation();
      else if (e.key === 'Escape' && document.body.hasAttribute('data-demo')) {
        e.stopImmediatePropagation();
        showControls(false);
        controls.focus();
      }
    },
    true,
  );
  select.onchange = reset;
  $('#council-draft').onclick = () => {
    if (!state || !status.hidden) return;
    showControls(false);
    const overlay = $(effects.isOpen ? '#inplay-overlay' : '#statecraft-overlay');
    presentDraft({
      state,
      seat,
      kind: 'council',
      pause() {
        drafting = true;
        overlay.inert = true;
      },
      refresh() {
        drafting = false;
        overlay.inert = false;
        strength = strengthStudy(root, state, seat, read);
        council.refresh();
        effects.refresh();
        draw();
      },
      fail(error) {
        read('Council', [error.message]);
      },
    });
  };
  $('#council-reset').onclick = reset;
  return {
    subtitle: '',
    ownsCanvas: true,
    show() {
      visible = true;
      if (fromLedger && effects) effects.open();
      else if (council) enterCouncil();
      else reset();
      fromLedger = false;
    },
    hide() {
      visible = false;
      revision++;
      council?.close();
      effects?.close();
    },
    update() {
      strength?.();
    },
    isStill: () => true,
    afterRender: table,
  };
}

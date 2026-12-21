import { createReligionScreen, chooseFaithTab, FAITH_TABS } from '../../src/ui/religionScreen';
import { applyCommand } from '../../src/sim/commands';
import { checkpoint, restoreRoom } from './checkpoint';
import { sanctuary } from './sanctuary';
import { faithMap } from './faithMap';
import { riteEmblem } from '../../src/ui/riteEmblems';
import { yieldMarkNode } from '../../src/ui/yieldMark';
import './faith.css';
import './shrine.css';

function townPrice(amount) {
  const price = document.createElement('span');
  price.className = 'san-price';
  price.append(amount, yieldMarkNode('faith'));
  return price;
}

function showDestinations(body) {
  const tab = body.querySelector('.rt-tab');
  if (!tab) return;
  for (const tablet of tab.querySelectorAll('.rt-tablet[data-rite]')) {
    const { seal, ink } = riteEmblem(tablet.dataset.rite);
    const stamp = document.createElement('span');
    stamp.ariaHidden = 'true';
    stamp.className = 'san-seal';
    stamp.style.setProperty('--stamp', 'url("' + seal() + '")');
    stamp.style.setProperty('--wax', ink);
    tablet.append(stamp);
    if (tablet.classList.contains('is-held')) {
      tab.style.setProperty('--stamp', stamp.style.getPropertyValue('--stamp'));
      tab.style.setProperty('--wax', ink);
    }
  }
  const altar = tab.querySelector('.rt-altar');
  if (!altar.classList.contains('is-shut')) {
    const price = altar.querySelector('.rt-al-price');
    price.prepend('All towns  ·  ');
  }
  const { ritePrice } = tab.querySelector('.rt-rail').dataset;
  const cost = document.createElement('span');
  cost.className = 'san-town-cost';
  cost.setAttribute('aria-label', `${ritePrice} faith needed per town`);
  cost.append(townPrice(ritePrice), 'per town');
  body.querySelector('.rt-bank-faith').after(cost);

  if (!tab.classList.contains('is-holding')) return;
  for (const town of tab.querySelectorAll('[data-rite-action]')) {
    const action = town.dataset.riteAction;
    const sign = document.createElement('span');
    sign.className = 'san-target';
    sign.ariaHidden = 'true';
    sign.textContent = action === 'replace' ? '↻' : '+';
    const price = townPrice(town.dataset.ritePrice);
    price.ariaHidden = 'true';
    town.querySelector('.rt-disc').append(sign, price);
  }
}

export function faith({ $, play, draw, read, presentDraft }) {
  const overlay = $('#religion-overlay');
  const body = $('#religion-body');
  const status = $('#faith-status');
  const select = $('#faith-save');
  const params = new URLSearchParams(location.search);
  if ([...select.options].some((o) => o.value === params.get('turn'))) select.value = params.get('turn');
  const map = faithMap(draw, (id) => screen?.previewPressure(id));
  const table = sanctuary(overlay, draw, map);
  const menu = $('#faith-menu');
  const choose = $('#faith-offer');
  function menuOpen(on) {
    document.body.toggleAttribute('data-faith-menu', on);
    menu.setAttribute('aria-expanded', String(on));
  }
  menu.onclick = () => menuOpen(!document.body.hasAttribute('data-faith-menu'));
  overlay.addEventListener('pointerdown', (e) => {
    if (e.target !== menu) menuOpen(false);
  });
  addEventListener(
    'keydown',
    (e) => {
      if (!visible) return;
      if ($('#reading').open) e.stopImmediatePropagation();
      else if (e.key === 'Escape' && document.body.hasAttribute('data-faith-menu')) {
        e.stopImmediatePropagation();
        menuOpen(false);
        menu.focus();
      }
    },
    true,
  );
  new MutationObserver(() => {
    if (visible) showDestinations(body);
    table.invalidate();
    if (visible && state) map.sync(body, state, seat);
  }).observe(body, { childList: true });
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout'])
    overlay.addEventListener(type, draw);
  let seat = 0;
  let tab = FAITH_TABS.find((t) => t.tab === params.get('tab'))?.tab ?? 'rites';
  let state,
    screen,
    visible = false,
    revision = 0;

  function refuse(text) {
    read('Faith', [text]);
  }
  function send(command) {
    const result = applyCommand(state, { playerId: seat, ...command });
    if (!result.ok) refuse(result.error);
    else if (command.type === 'greatRite' || command.type === 'performRite')
      table.perform(
        command.type === 'greatRite'
          ? state.cities.filter((c) => c.ownerId === seat).map((c) => c.id)
          : [command.cityId],
      );
    draw();
    return result.ok;
  }
  let cachedTurn, cachedSnapshot;
  async function reset() {
    const ticket = ++revision;
    status.hidden = false;
    status.textContent = 'Lighting the sanctuary…';
    try {
      const practice = select.value === 'practice';
      const [turn, player = 0] = practice ? [81, 2] : select.value.split('-').map(Number);
      const recording = turn === cachedTurn ? cachedSnapshot : await checkpoint('six', turn);
      if (!visible || ticket !== revision) return;
      cachedTurn = turn;
      cachedSnapshot = recording;
      screen?.dispose();
      tab = overlay.dataset.faithTab ?? tab;
      seat = player;
      chooseFaithTab(seat, tab);
      state = restoreRoom(recording);
      if (practice) {
        // This copy gives the full ceremony a budget and replaces the test
        // fixture's five numbered town labels with names for the miniatures.
        state.players[seat].faithPool += 300;
        const names = ['Rowan', 'Briar Glen', 'Highmere', 'Sunfield', 'Everholt'];
        for (const city of state.cities) {
          const match = /^Seat 3 ([1-5])$/.exec(city.name);
          if (city.ownerId === seat && match) city.name = names[Number(match[1]) - 1];
        }
      }
      table.reset();
      choose.hidden = !state.players[seat].pantheon.pending;
      menu.textContent = practice ? 'Practice •••' : '•••';
      menuOpen(false);
      screen = createReligionScreen({
        overlay,
        body,
        closeButton: $('#religion-close'),
        getState: () => state,
        getPlayerId: () => seat,
        performRite: (cityId, rite) => send({ type: 'performRite', cityId, rite }),
        replaceRite: (cityId, rite, replace) => send({ type: 'performRite', cityId, rite, replace }),
        sayRiteOverRealm: (rite) => send({ type: 'greatRite', rite }),
        buy: (cityId, item, currency) => send({ type: 'purchaseItem', cityId, item, currency }),
        rename: (name) => send({ type: 'renameReligion', name }),
        drawBelief(unitId) {
          if (send({ type: 'gainBelief', unitId })) offer();
        },
        onRefuse: refuse,
        onClose: () => {
          if (visible && ticket === revision) location.hash = '#orders';
        },
      });
      status.hidden = true;
      screen.open();
      draw();
    } catch (err) {
      if (ticket === revision) status.textContent = 'Could not open this turn. ' + err.message;
      console.error(err);
    }
  }
  function offer() {
    const pending = state.players[seat].pantheon.pending;
    if (!pending) return;
    choose.hidden = false;
    menuOpen(false);
    presentDraft({
      state,
      seat,
      kind: 'belief',
      // The Faith shell listens for the same number and Escape keys.
      pause() {
        overlay.inert = true;
      },
      refresh() {
        overlay.inert = false;
        choose.hidden = !state.players[seat].pantheon.pending;
        screen.refresh();
      },
      fail(error) {
        refuse(error.message);
      },
    });
  }
  choose.onclick = offer;
  select.onchange = reset;
  $('#faith-reset').onclick = reset;
  overlay.addEventListener(
    'click',
    (event) => {
      if (event.target.closest('button')) play();
    },
    true,
  );
  return {
    canvasLabel: 'An offering bowl and carved towns in the sanctuary',
    subtitle: '',
    ownsCanvas: true,
    show() {
      visible = true;
      reset();
    },
    hide() {
      visible = false;
      menuOpen(false);
      revision++;
      map.release();
      screen?.dispose();
      screen = null;
    },
    isStill: table.isStill,
    update: table.update,
    resize: table.invalidate,
    afterRender(renderer) {
      map.paint(renderer);
      table.render(renderer);
    },
  };
}

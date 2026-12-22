import { T, anchor, glow } from '../court-of-seven/studio';
import { LIVE_GREAT_PERSON_IDS } from '../../src/sim/greatPeopleData';
import { playerById } from '../../src/sim/state';
import { applyCommand } from '../../src/sim/commands';
import { greatPersonCard } from '../../src/ui/greatPersonFace';
import { element } from '../../src/ui/dom';
import {
  reliquaryFamilies,
  reliquaryOfFamily,
  reliquaryRoll,
  reliquaryStamped,
  reliquaryStep,
} from '../../src/ui/reliquaryScreen';
import { text, brass, labelFace } from './print';
import { cabinet, lectern, leafHeight, leafWidth } from './cabinet';
import { tarot } from './tarot';
import { study } from './study';
import { checkpoint, restoreRoom } from './checkpoint';
import { legacyPage } from './legacy';
import { renownPage } from './renown';

// Project the typeset page onto the wooden stand. It remains real HTML, including
// keyboard focus, scrolling and expandable town rows, through the entrance.
function readingStand(wing, page) {
  const screen = new T.Matrix4(),
    local = new T.Matrix4(),
    transform = new T.Matrix4();
  return {
    size(camera, small) {
      wing.visible = !small;
      page.removeAttribute('style');
      delete page.dataset.plane;
      if (small) return;
      const scale = innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360) * 23);
      const width = Math.round(leafWidth * scale),
        height = Math.round(leafHeight * scale);
      page.style.width = width + 'px';
      page.style.height = height + 'px';
      const w = innerWidth / 2,
        h = innerHeight / 2;
      screen.set(w, 0, 0, w, 0, -h, 0, h, 0, 0, 1, 0, 0, 0, 0, 1);
      local.makeScale(leafWidth / width, -leafHeight / height, 1);
      local.setPosition(-leafWidth / 2, leafHeight / 2, 0.196);
    },
    align(camera) {
      if (!wing.visible) return;
      transform
        .copy(screen)
        .multiply(camera.projectionMatrix)
        .multiply(camera.matrixWorldInverse)
        .multiply(wing.matrixWorld)
        .multiply(local);
      transform.multiplyScalar(1 / transform.elements[15]);
      const m = transform.elements;
      // The page is flat. Discard its camera depth in the DOM stacking order.
      m[2] = m[6] = m[14] = 0;
      const style = 'matrix3d(' + m.map((v) => v.toFixed(8)).join(',') + ')';
      if (page.dataset.plane !== style) {
        page.dataset.plane = style;
        page.style.transform = style;
      }
    },
  };
}

export function reliquary({ root, button, $, draw, play, read, presentDraft }) {
  study(root);
  const stand = anchor(root);
  const holder = anchor(stand);
  const nameplate = cabinet(holder);
  const wing = lectern(stand);
  const page = readingStand(wing, $('#inscription'));
  const deck = tarot(holder, button, draw, step);
  glow(holder, 0, 1.15, 0.55, 3, 1.35, '#ffb446', 0.39);
  const source = $('#collection'),
    select = $('#person'),
    filters = $('#families');
  const renown = $('#open-renown'),
    ledger = $('#renown-page'),
    legacy = $('#legacy-page');
  // The impact cache is scoped to one recorded position and cleared after every command.
  const seat = 0,
    stamps = new Map(),
    selection = new Map();
  const recording = new Map();
  let state,
    roll = [],
    cards = [],
    family = null,
    current = 0,
    revision = 0;
  let subtitle = '',
    visible = false;
  function renownOpen(open) {
    ledger.hidden = !open;
    legacy.hidden = open;
    renown.setAttribute('aria-expanded', String(open));
  }
  renown.onclick = () => {
    play();
    renownOpen(ledger.hidden);
  };
  function choose(index, dir = 1) {
    current = index;
    selection.set(family, index);
    select.selectedIndex = index;
    const item = cards[index];
    if (item && !stamps.has(item)) stamps.set(item, reliquaryStamped(state, seat, item));
    const record = stamps.get(item);
    deck.deal(record?.face, dir, record?.revoked, cards.length > 1);
    legacyPage(legacy, record, read);
    renownOpen(false);
    const label = item
      ? (family ? family.toUpperCase() + 'S' : source.value === 'gallery' ? 'THE TAROT' : 'LEGACIES') +
        '  ·  ' +
        (index + 1) +
        ' / ' +
        cards.length
      : 'THE RELIQUARY';
    nameplate((p, w, h) => text(p, label, w / 2, h / 2, 38, brass, labelFace, 'center', w - 24));
    draw();
  }
  function step(dir) {
    if (cards.length < 2 || $('#reading').open) return;
    play();
    choose(reliquaryStep(current, cards.length, dir), dir);
  }
  function filter(key) {
    family = key;
    for (const b of filters.children)
      b.setAttribute('aria-pressed', String(b.dataset.family === (key ?? 'all')));
    cards = reliquaryOfFamily(roll, key);
    select.replaceChildren(
      ...cards.map(({ face, revoked }) => new Option(face.name + (revoked ? ' · Revoked' : ''), face.id)),
    );
    $('.people').hidden = cards.length === 0;
    $('#prev').disabled = $('#next').disabled = cards.length < 2;
    choose(selection.get(key) ?? 0);
  }
  function populate(gallery) {
    const earned = reliquaryRoll(state, seat);
    if (gallery) {
      const owned = new Map(earned.map((item) => [item.face.id, item]));
      roll = LIVE_GREAT_PERSON_IDS.map(
        (id) => owned.get(id) ?? { face: greatPersonCard(id), preview: true },
      ).sort((a, b) => a.face.name.localeCompare(b.face.name));
    } else roll = earned;
    subtitle = gallery
      ? roll.length + ' Great People'
      : roll.length
        ? roll.filter((c) => !c.revoked).length + ' in force'
        : 'No legacies yet';
    if (visible) $('#subtitle').textContent = subtitle;
    filters.replaceChildren();
    filters.hidden = !roll.length;
    for (const row of [{ family: null, label: 'All', count: roll.length }, ...reliquaryFamilies(roll)]) {
      const b = element('button', 'btn', row.label);
      b.dataset.family = row.family ?? 'all';
      b.append(element('span', 'family-size', String(row.count)));
      b.disabled = row.count === 0;
      b.onclick = () => {
        play();
        filter(row.family);
      };
      filters.append(b);
    }
    renownPage(state, seat, $, buy);
    stamps.clear();
    selection.clear();
    filter(null);
  }
  function buy(purchase) {
    const send = (cmd) => applyCommand(state, { ...cmd, playerId: seat });
    if (purchase) {
      const result = send({ type: 'purchaseGreatPersonOffer', buys: purchase });
      if (!result.ok) return read('Call a name', [result.error]);
      stamps.clear();
      choose(current);
      renownOpen(true);
      renownPage(state, seat, $, buy);
    }
    const offer = playerById(state, seat).greatPersonOffer;
    if (!offer?.options.length) return;
    presentDraft({
      state,
      seat,
      kind: 'greatPerson',
      refresh() {
        populate(source.value === 'gallery');
        renownOpen(true);
      },
      finish(option, result) {
        read(option.title, [
          result.greatPersonOfferRefreshed ??
            'Recruited. The legacy takes effect when this Great Person is spent.',
        ]);
      },
      fail(error) {
        read('Call a name', [error.message]);
      },
    });
  }
  async function load() {
    const request = ++revision;
    const gallery = source.value === 'gallery';
    cards = [];
    ledger.hidden = renown.hidden = filters.hidden = $('.people').hidden = true;
    legacy.hidden = false;
    legacy.textContent = 'Opening the ledger…';
    subtitle = '';
    if (visible) $('#subtitle').textContent = subtitle;
    deck.deal(null);
    draw();
    try {
      const turn = gallery ? 81 : Number(source.value);
      if (!recording.has(turn)) recording.set(turn, await checkpoint('six', turn));
      const snapshot = recording.get(turn);
      if (revision !== request) return;
      state = restoreRoom(snapshot);
      populate(gallery);
    } catch (error) {
      console.error(error);
      const retry = element('button', 'btn', 'Retry');
      retry.onclick = load;
      legacy.replaceChildren('The recorded turn could not be opened. ', retry);
    }
  }
  select.onchange = () => {
    play();
    choose(select.selectedIndex);
  };
  $('#prev').onclick = () => step(-1);
  $('#next').onclick = () => step(1);
  source.onchange = () => {
    play();
    loading = load();
  };
  let loading;
  return {
    subtitle: '',
    async show(legacy) {
      visible = true;
      $('#subtitle').textContent = subtitle;
      const switchTurn = legacy && source.value !== legacy.turn;
      if (switchTurn) source.value = legacy.turn;
      if (!loading || switchTurn) loading = load();
      if (!legacy?.person) return;
      const request = revision;
      await loading;
      if (!visible || request !== revision) return;
      const index = roll.findIndex((item) => item.face.id === legacy.person);
      if (index >= 0) {
        selection.set(null, index);
        filter(null);
      }
    },
    hide() {
      visible = false;
    },
    step,
    resize(camera) {
      const aspect = innerWidth / innerHeight;
      const small = aspect < 1.03 || innerWidth < 740;
      const landscape = small && innerHeight <= 460 && aspect > 1;
      $('#reliquary').classList.toggle('stacked', small);
      holder.position.x = small ? 0 : -2.18;
      camera.clearViewOffset();
      const half = landscape
        ? 0.22
        : small
          ? Math.max(0.375, 0.142 / aspect)
          : Math.max(0.183, 0.234 / aspect);
      camera.fov = (2 * Math.atan(half) * 180) / Math.PI;
      if (landscape)
        camera.setViewOffset(innerWidth, innerHeight, innerWidth * 0.274, 0, innerWidth, innerHeight);
      else if (small)
        camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.205, innerWidth, innerHeight);
      page.size(camera, small);
    },
    update(t, dt, progress) {
      stand.position.y = -0.96 * (1 - progress);
      stand.rotation.x = -(1 - progress) * 0.41;
      wing.rotation.set(-0.195, -0.19 - 0.85 * (1 - progress), 0);
      deck.move(t, dt);
    },
    afterRender(_, camera) {
      page.align(camera);
    },
  };
}

import { prepareSheetOnOpen } from '../ui/modalShell';
import { caravanDesk, pattern } from '../../mockups/court-rooms/desk';
import { reliefChart } from '../../mockups/court-rooms/chart';
import { navalBadgeId, unitBadgeUri } from '../art/unitBadges';
import { runningRoutes, postRows } from '../ui/tradeScreen';
import { councilTable } from '../../mockups/court-rooms/councilTable';
import { cardStudy } from '../../mockups/court-rooms/cardStudy';
import { strengthStudy } from '../../mockups/court-rooms/strength';
import { sanctuary } from '../../mockups/court-rooms/sanctuary';
import { faithMap } from '../../mockups/court-rooms/faithMap';
import { riteEmblem } from '../ui/riteEmblems';
import { yieldMarkNode } from '../ui/yieldMark';
import { audienceHall } from '../../mockups/court-rooms/audienceHall';
import { courtSeal } from '../ui/diplomacyScreen';
import { seatPeople } from '../sim/leaderData';
import '../../mockups/court-rooms/orders.css';
import '../../mockups/court-rooms/councilInk.css';
import '../../mockups/court-rooms/councilDepth.css';
import '../../mockups/court-rooms/desk.css';
import '../../mockups/court-rooms/faith.css';
import '../../mockups/court-rooms/shrine.css';
import '../../mockups/court-rooms/diplomacy.css';
import '../../mockups/court-rooms/diplomacyDesk.css';

let chart, invalidate;
export function createChart(options) {
  chart = reliefChart(
    {
      onTown(id) {
        if (chart.root.classList.contains('is-posts')) {
          const post = document.querySelector('[data-key="post:' + id + '"]');
          post?.click();
          post?.scrollIntoView({ block: 'nearest' });
        } else options.onTown(id);
      },
    },
    invalidate,
    true,
  );
  return chart;
}

function trade(root, { draw, game, $ }) {
  const desk = caravanDesk();
  const overlay = $('#trade-overlay');
  const title = overlay.querySelector('.statecraft-head-titles');
  title.className = 'caravan-title';
  root.before(title);
  // The close control belongs to the whole desk, outside the ledger.
  overlay.prepend($('#trade-close'));
  overlay.style.setProperty('--by-land', 'url("' + unitBadgeUri('trader') + '")');
  overlay.style.setProperty('--by-sea', 'url("' + unitBadgeUri(navalBadgeId(4, 'chevrons')) + '")');
  let ledger;
  function pickPost(id) {
    const button = $(`[data-key="post:${id}"]`);
    if (!button) return;
    for (const row of overlay.querySelectorAll('.cv-posts tr'))
      row.classList.toggle('active', row.contains(button));
    for (const town of overlay.querySelectorAll('.cc-town'))
      town.classList.toggle('post-focus', town.dataset.town === id);
  }

  overlay.addEventListener('click', (e) => {
    const name = e.target.closest('.cv-posts-name');
    if (name) pickPost(name.dataset.key.slice(5));
  });
  function bindDesk() {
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
        const rows = postRows(game().state(), game().seat());
        const paid = rows.filter((row) => row.post.status === 'established');
        const paused = rows.filter((row) => row.post.status === 'paused').length;
        label.textContent = [
          paid.length + ' established',
          rows.length - paid.length - paused + ' pending',
          ...(paused ? [paused + ' paused'] : []),
        ].join(' · ');
        gold = paid.reduce((sum, row) => sum + row.post.gold, 0);
      } else {
        const routes = runningRoutes(game().state(), game().seat());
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

  function bind() {
    if (!chart?.root.isConnected || chart.root.closest('.folio')) return;
    ledger?.disconnect();
    bindDesk();
    draw();
  }
  new MutationObserver(bind).observe($('#trade-body'), { childList: true });
  return {
    show() {
      document.body.classList.add('atlas');
      bind();
    },
    hide() {
      document.body.classList.remove('atlas');
    },
    isStill: () => !chart?.hasMovingShip(),
    render(renderer, t) {
      chart?.advance(t);
      desk(renderer, chart);
    },
  };
}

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

function faith(root, { draw, game, $ }) {
  const body = $('#religion-body');
  const map = faithMap(draw, (id) => game()?.pressure(id));
  const table = sanctuary($('#religion-overlay'), draw, map);
  function update() {
    if (root.hidden || !game()) return;
    if (!body.querySelector('.san-town-cost')) showDestinations(body);
    table.invalidate();
    map.sync(body, game().state(), game().seat());
    draw();
  }
  new MutationObserver(update).observe(body, { childList: true });
  addEventListener('resize', table.invalidate);
  return {
    show() {
      table.reset();
      update();
    },
    hide: map.release,
    isStill: table.isStill,
    render(r, t, look, dt) {
      table.update(t, dt);
      map.paint(r);
      table.render(r);
    },
  };
}

function diplomacy(root, { draw, game, $ }) {
  root.dataset.chamber = 'portrait';
  const body = $('#diplomacy-body');
  const vista = document.createElement('div');
  vista.className = 'dp-vista';
  body.before(vista);
  const wood = pattern(1024, 512, ['#532223', '#953e29', '#5c2024', '#2d1622'], true);
  root.style.setProperty('--dp-wood', 'url(' + wood.image.toDataURL('image/jpeg', 0.93) + ')');
  const hall = audienceHall($('.dp-vista'), wood, draw);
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
      const id = side.querySelector('.dp-portrait')?.dataset.seat;
      if (id === undefined) continue;
      const emblem = courtSeal(state, Number(id), 'large');
      const shelf = side.querySelector('.dp-shelf');
      if (shelf)
        shelf.style.setProperty('--charge', emblem.firstElementChild.style.getPropertyValue('--charge'));
      else if (!side.querySelector(':scope > .dp-seal')) side.querySelector('.dp-seat').after(emblem);
    }
    const yours = body.querySelector('.dp-side.is-you .dp-who');
    if (yours) {
      yours.querySelector('.dp-who-of').textContent = 'the ' + seatPeople(state, game().seat());
      yours.querySelector('.dp-who-name').textContent = state.players[game().seat()].name;
      const tag = yours.querySelector('.dp-who-st.is-you') ?? document.createElement('span');
      tag.className = 'dp-who-st is-you';
      tag.textContent = 'You';
      if (!tag.parentNode) yours.append(tag);
    }
    // An answered treaty is read-only, so retire the empty draft's instructions.
    const peace = body.querySelector('.dp-table[data-ground="war"] .dp-paper[data-result] .dp-paper-empty');
    if (peace) peace.textContent = 'Peace without tribute.';
  }

  function update() {
    if (root.hidden || !game()) return;
    const state = game().state();
    dressTable(body, state);
    hall.sync(
      body,
      state.players.map((p) => p.leader),
    );
    draw();
  }
  new MutationObserver(update).observe(body, { childList: true });
  return {
    show: update,
    render(r, t, look, dt) {
      hall.update(t, dt);
      hall.paint(r, 'portrait', false);
    },
  };
}

function orders(root, { draw, game, play, read }) {
  root.querySelector('#statecraft-overlay .statecraft-title').textContent = 'Council';
  root.dataset.theme = 'cabinet';
  cardStudy(root, play, draw);
  const table = councilTable(root, draw, () => game().state());
  let strength;
  function refresh() {
    root.dataset.seat = game().seat();
    strength = strengthStudy(root, game().state(), game().seat(), read);
    draw();
  }
  for (const body of root.querySelectorAll('.statecraft-body')) {
    new MutationObserver(draw).observe(body, { childList: true, subtree: true, attributeFilter: ['class'] });
  }
  return {
    refresh,
    render(r) {
      strength();
      table(r);
    },
  };
}

import { scholarship, library, ledger, census, leader, war } from './pages';

import { relics } from './relics';
import { scores, chronicle } from './endgame';
import { greatWork } from './work';
export function installRooms(register, ctx) {
  const { $, draw } = ctx;
  invalidate = draw;
  const dialog = document.createElement('dialog');
  dialog.className = 'court-reading';
  document.body.append(dialog);
  ctx.read = (title, lines) => {
    const h = document.createElement('h2'),
      close = document.createElement('button');
    h.textContent = title;
    close.textContent = 'Close';
    close.className = 'btn';
    close.onclick = () => dialog.close();
    dialog.replaceChildren(
      h,
      ...lines.filter(Boolean).map((line) => {
        if (line instanceof Node) return line;
        const p = document.createElement('p');
        p.textContent = line;
        return p;
      }),
      close,
    );
    dialog.showModal();
  };
  // The live controllers toggle their existing overlay nodes. The surround
  // is hidden together with them, including when another sheet is on top.
  function surround(key, build, ids = [key], page = false) {
    const nodes = ids.map((id) => (typeof id === 'string' ? $('#' + id + '-overlay') : id));
    const layer = document.createElement('div');
    layer.className = 'court-layer';
    layer.style.zIndex = getComputedStyle(nodes[0]).zIndex;
    const root = document.createElement('section');
    root.id = key;
    root.dataset.live = '';
    if (page) root.className = 'court-page';
    nodes[0].before(layer);
    layer.append(root);
    root.append(...nodes);
    const toggle = () => {
      layer.hidden = root.hidden = nodes.every((el) => el.hidden);
    };
    toggle();
    for (const node of nodes)
      prepareSheetOnOpen(node, () => {
        toggle();
        if (key === 'trade') document.body.classList.add('atlas');
      });
    const watcher = new MutationObserver(() => {
      toggle();
      ctx.sync();
    });
    for (const node of nodes) watcher.observe(node, { attributes: true, attributeFilter: ['hidden'] });
    for (const event of ['pointerover', 'pointerout', 'focusin', 'focusout', 'click', 'scroll'])
      root.addEventListener(event, draw, true);
    register(key, layer, (_, context) => build(root, context));
    return root;
  }
  surround('orders', orders, ['statecraft', 'inplay']);
  surround('trade', trade);
  surround('faith', faith, ['religion']);
  surround('diplomacy', diplomacy);
  surround('research', scholarship, ['tech'], true);
  surround('ledger', ledger, ['ledger'], true);
  surround('relics', relics, ['reliquary']);
  surround('results', scores, ['victory']);
  surround('history', chronicle, ['chronicle']);
  const abacus = surround('abacus', abacusRoom);
  surround('wager', wagerRoom);
  const work = document.createElement('section');
  work.className = 'court-page';
  work.id = 'work';
  work.hidden = true;
  work.setAttribute('aria-label', 'The Great Work');
  work.setAttribute('role', 'dialog');
  const mount = document.createElement('div');
  mount.className = 'court-layer';
  mount.style.zIndex = abacus.parentNode.style.zIndex;
  mount.hidden = true;
  mount.append(work);
  abacus.parentNode.after(mount);
  function close() {
    mount.hidden = work.hidden = true;
    abacus.inert = false;
    if (!abacus.hidden) abacus.querySelector('.ab-work-band')?.focus();
  }
  register('work', mount, () => greatWork(work, { ...ctx, close }));
  const describeWork = () => {
    const entry = abacus.querySelector('.ab-work-band');
    if (!entry) return;
    entry.removeAttribute('aria-expanded');
    entry.setAttribute('aria-controls', 'work');
    entry.setAttribute('aria-haspopup', 'dialog');
    if (entry.tagName !== 'BUTTON') {
      entry.tabIndex = 0;
      entry.setAttribute('role', 'button');
      entry.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          entry.click();
        }
      };
    }
  };
  new MutationObserver(describeWork).observe($('#abacus-body'), { childList: true, subtree: true });
  describeWork();
  abacus.addEventListener(
    'click',
    (e) => {
      if (!e.target.closest('.ab-work-band')) return;
      e.preventDefault();
      e.stopPropagation();
      abacus.inert = true;
      mount.hidden = work.hidden = false;
      ctx.sync();
      work.querySelector('button').focus();
    },
    true,
  );
  new MutationObserver(() => {
    if (abacus.hidden) close();
  }).observe(abacus, { attributeFilter: ['hidden'] });
  window.addEventListener(
    'keydown',
    (e) => {
      if (work.hidden || e.key !== 'Escape' || !$('#offer-overlay').hidden) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    },
    true,
  );
  surround('leader', leader, ['leader'], true);
  surround('census', census, ['census'], true);
  surround('compendium', library, ['compendium'], true);
  // War dispatches are mounted by the game for the current session.
  function mountWar(overlay) {
    const root = surround('war', war, [overlay], true);
    const layer = root.parentNode;
    ctx.game()?.signal.addEventListener(
      'abort',
      () => {
        layer.remove();
        ctx.unregister(layer);
      },
      { once: true },
    );
  }
  new MutationObserver((changes) => {
    for (const change of changes)
      for (const el of change.addedNodes) if (el.classList?.contains('war-dispatch-overlay')) mountWar(el);
  }).observe(document.body, { childList: true });
  if ($('.war-dispatch-overlay')) mountWar($('.war-dispatch-overlay'));
}

import { T, anchor, bake, box, canvas, picture } from '../../mockups/court-of-seven/studio';
import { faces } from '../../mockups/court-of-seven/lettering';
import { interior } from '../../mockups/court-rooms/interior';
import { trackFrame, coralPawn } from '../../mockups/hermes-table/casework';
import { veranda } from '../../mockups/hermes-table/veranda';
let terrace;
// Share one painted coastal scene. The live Abacus owns its rods and the
// wager controller owns the entire track, including every milestone.
function wagerRoom(root) {
  if (!terrace) {
    const scene = new T.Scene();
    scene.background = new T.Color('#172e69');
    const table = anchor(scene);
    const lens = new T.PerspectiveCamera(24, 1.6, 0.5, 90);
    let fresco;
    terrace = (renderer, time, look, deal) => {
      if (!fresco) {
        fresco = veranda(scene, table, renderer);
        fresco.show(true);
        fresco.expose(0, false);
      }
      lens.aspect = innerWidth / innerHeight;
      lens.fov = (2 * Math.atan(0.203 * Math.max(1, 1.558 / lens.aspect)) * 180) / Math.PI;
      lens.updateProjectionMatrix();
      lens.position.set(look.x * 0.815, 9.55 + look.y * 0.183, 22);
      lens.lookAt(0, 2.386, 0);
      fresco.move(time, deal ? 1 : 0);
      renderer.render(scene, lens);
    };
  }
  const board = root.id === 'wager' ? wagerBoard(root) : null;
  return {
    render(r, t, look) {
      terrace(r, t, look, !!board);
      board?.(r);
    },
  };
}
const abacusRoom = wagerRoom;

// The same carved frame as the study, fitted to the live rows. After a claim
// the other tracks fold up, so the rails and pawns follow their actual bounds.
function wagerBoard(root) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0, 1, 0, -1, 1, 3000);
  camera.position.z = 1400;
  const frame = anchor(scene);
  const titleY = trackFrame(frame, false);
  box(frame, 0, 0, -0.1, 11, 5.3, 0.16, '#1b2140', 0.01, 'CLOTH');
  bake(frame);
  interior(frame);
  picture(
    frame,
    0,
    titleY,
    0.26,
    2.04,
    0.48,
    canvas(512, 120, (ctx, w, h) => {
      ctx.fillStyle = '#ffe6b3';
      ctx.textAlign = 'center';
      ctx.font = '82px ' + faces.display;
      ctx.fillText('Milestones', w / 2, h * 0.74, w - 8);
    }),
  );
  const tracks = [];
  return (renderer) => {
    const rows = root.querySelector('.wo-rows');
    if (!rows) return;
    const bounds = rows.getBoundingClientRect();
    if (!bounds.height || !bounds.width) return;
    camera.right = innerWidth;
    camera.bottom = -innerHeight;
    camera.updateProjectionMatrix();
    frame.position.set(bounds.left + bounds.width / 2, -bounds.top - bounds.height / 2, 0);
    frame.scale.set(bounds.width / 10.8, bounds.height / 5.14, 80);
    for (const track of tracks) track.visible = false;
    rows.querySelectorAll('.wp-bar').forEach((bar, i) => {
      const rect = bar.getBoundingClientRect();
      if (!rect.width) return;
      if (!tracks[i]) {
        const group = anchor(scene);
        const channel = box(group, 0, 0, 0, 1, 1, 0.12, '#411d25', 0.04, 'WOOD');
        const strip = box(group, 0, 0, 0, 1, 1, 0.14, '#fbad3d', 0.05, 'METAL');
        const pawn = anchor(group);
        coralPawn(pawn);
        pawn.rotation.x = 0.45;
        bake(pawn);
        interior(group);
        group.userData = { channel, strip, pawn };
        tracks[i] = group;
      }
      const group = tracks[i];
      group.visible = true;
      group.position.set(rect.left, -rect.top - rect.height / 2, 5);
      const { channel, strip, pawn } = group.userData;
      channel.scale.set(rect.width, rect.height, 30);
      channel.position.x = rect.width / 2;
      const fill = bar.parentNode.querySelector('.wp-fill')?.getBoundingClientRect();
      strip.visible = !!fill?.width;
      pawn.visible = !!fill;
      if (fill) {
        strip.scale.set(Math.max(1, fill.width), rect.height - 2, 20);
        strip.position.set(fill.width / 2, 0, 3);
        pawn.position.set(fill.width, -rect.height * 0.42, 18);
        pawn.scale.setScalar(Math.min(rect.height * 2.65, 54));
      }
    });
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.autoClear = clear;
  };
}

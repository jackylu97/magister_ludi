// This dev page mounts the same two rooms as the game. Both versions share
// one position in memory. It never opens the save store or starts the board.
import shell from '../../index.html?raw';
import '../../src/style.css';
import '../../src/ui/draftTable.css';
import '../../src/field.css';
import '../../src/ui/boardControls.css';
import '../../src/ui/objectHover.css';
import { mountCourt } from '../../src/court/live';
import { createGame, dispatch } from '../../src/sim/game';
import { readEmpire } from '../../src/sim/readings';
import { createTechTree } from '../../src/ui/techTree';
import { createStatecraftScreen } from '../../src/ui/statecraftScreen';
import { createInPlayScreen, inPlayDoorCount } from '../../src/ui/inPlayScreen';
import { createInPlayArrivals } from '../../src/ui/inPlayPieces';
import { draftGlance } from '../../src/ui/empireDrawer';
import { createPrimitiveUnitScene } from '../../src/terrainStudy/primitiveUnitModels';
import * as T from 'three';
import './astra.css';

const by = (id) => document.getElementById(id);
const source = new DOMParser().parseFromString(shell, 'text/html');
source.querySelectorAll('script').forEach((el) => el.remove());
document.head.append(...source.head.querySelectorAll('link[as=style],link[rel=preconnect]'));
document.body.prepend(...source.body.children);
by('landing').hidden = true;
const game = createGame({
  seed: 4242,
  sizeName: 'duel',
  players: [
    { name: 'Cleopatra', leader: 'cleopatra', color: '#b84127', isHuman: true },
    { name: 'Alexander', color: '#27408e', isHuman: false },
  ],
});
const { state } = game;
const settler = state.units.find((u) => u.ownerId === 0 && u.type === 'settler');
const result = dispatch(game, { type: 'foundCity', playerId: 0, settlerUnitId: settler.id });
if (!result.ok) throw Error(result.error);
const seat = () => 0;
const position = () => state;
const signal = new AbortController().signal;
await mountCourt({
  game: () => ({ state: position, seat, signal }),
  book: (entry) => window.open('/compendium.html' + (entry ? '#' + entry : ''), '_blank', 'noopener'),
});

const tree = createTechTree({
  signal,
  overlay: by('tech-overlay'),
  chart: by('tech-chart'),
  closeButton: by('tech-close'),
  planStrip: by('tech-plan'),
  hintLine: by('tech-hint'),
  adviceStrip: by('tech-advice'),
  statusCard: by('hud-research'),
  statusName: by('tech-current'),
  statusFigures: by('research-figures'),
  getGame: () => game,
  localPlayerId: seat,
  onChanged: () => tree.render(),
});
const screen = (id) => ({
  overlay: by(id + '-overlay'),
  body: by(id + '-body'),
  closeButton: by(id + '-close'),
  getState: position,
  getPlayerId: seat,
});
const council = createStatecraftScreen({
  ...screen('statecraft'),
  send(commands) {
    for (const command of commands) {
      const sent = dispatch(game, command);
      if (!sent.ok) return sent.error;
    }
    return null;
  },
  inPlay: { count: () => inPlayDoorCount(state, 0), open: () => effects.open() },
  onOpen: () => effects.close(),
});
// Other rooms keep their existing studies. Avoid sending the user into a game.
const study = (page) => () => window.open('./#' + page, '_blank', 'noopener');
const effects = createInPlayScreen({
  ...screen('inplay'),
  arrivals: createInPlayArrivals(),
  onOpen: () => council.close(),
  openCouncil: () => council.open(),
  openFaith: study('faith'),
  openReliquary: study('reliquary'),
  openLeader: study('leaders'),
  openCity: study('ledger'),
  openLedger: study('ledger'),
});

const tools = document.querySelector('.trial-tools');
let trial = true;
let floating = true;
function update() {
  document.body.classList.toggle('trial', trial);
  document.body.classList.toggle('floating', floating);
  for (const b of tools.querySelectorAll('[data-version]'))
    b.setAttribute('aria-pressed', (b.dataset.version === 'trial') === trial);
  for (const b of tools.querySelectorAll('[data-header]'))
    b.setAttribute('aria-pressed', (b.dataset.header === 'floating') === floating);
  window.dispatchEvent(new Event('resize'));
}
function show() {
  const orders = location.hash === '#orders';
  for (const link of tools.querySelectorAll('a'))
    link.setAttribute('aria-current', (link.hash === '#orders') === orders ? 'page' : 'false');
  by('trial-header').hidden = orders;
  effects.close();
  if (orders) {
    tree.close();
    council.open();
    decorateTable();
  } else {
    council.close();
    tree.render();
    tree.open();
  }
  update();
}
tools.addEventListener('click', (e) => {
  const { version, header } = e.target.dataset;
  if (version) {
    trial = version === 'trial';
    if (location.hash !== '#orders') floating = trial;
  }
  if (header) floating = header === 'floating';
  if (e.target.hash) {
    if (e.target.hash === location.hash) show();
    return;
  }
  if (document.body.dataset.room) update();
  else show();
});
addEventListener('hashchange', show);
show();

function decorateTable() {
  if (by('trial-draft')) return;
  const draft = draftGlance(state, state.players[0]);
  const note = document.createElement('section');
  note.id = 'trial-draft';
  note.innerHTML = '<h3>First draft</h3><p>Earn culture to draw your first hand of Orders.</p>' +
    '<div><b>' + draft.banked + ' / ' + draft.cost + '</b><progress aria-label="Culture saved" max="1" value="' +
    draft.fraction + '"></progress>+' + readEmpire(state, 0).totals.culture + ' per turn<strong>' +
    draft.turns + ' turns</strong></div>';
  const figure = piece();
  by('statecraft-overlay').append(note, figure);
  // The compass sits halfway between the lectern and the first chair.
  // Give the figure the remaining cloth below it, even after the cards resize.
  const place = () => {
    const room = by('statecraft-overlay');
    const chair = room.querySelector('.orders-chair');
    if (!chair || room.hidden) return;
    const left = room.querySelector('.council-gov').getBoundingClientRect().right;
    const gap = chair.getBoundingClientRect().left - left;
    const top = room.querySelector('.statecraft-head').getBoundingClientRect().bottom;
    const bottom = room.querySelector('.council-band').getBoundingClientRect().top;
    const size = Math.min((bottom - top) * 0.32, gap * 0.92, 166);
    figure.style.left = left + gap / 2 + 'px';
    figure.style.top = bottom - size - 18 + 'px';
    figure.style.width = Math.max(0, size) + 'px';
  };
  new ResizeObserver(place).observe(by('statecraft-body'));
  addEventListener('resize', place);
  requestAnimationFrame(place);
}

function piece() {
  const canvas = document.createElement('canvas');
  canvas.id = 'trial-settler';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setSize(340, 340, false);
  const scene = new T.Scene();
  const figure = createPrimitiveUnitScene('settler');
  figure.rotation.y = 0.35;
  figure.traverse((node) => {
    if (node.material?.name === 'Owner enamel') node.material.color.set(state.players[0].color);
    if (node.material?.name === 'Owner turned recess') node.material.color.set('#722329');
  });
  const bounds = new T.Box3().setFromObject(figure);
  const center = bounds.getCenter(new T.Vector3());
  const h = Math.max(...bounds.getSize(new T.Vector3()).toArray()) * 0.61;
  const camera = new T.OrthographicCamera(-h, h, h, -h, 0.01, 100);
  camera.position.copy(center).add(new T.Vector3(2, 3, 7));
  camera.lookAt(center);
  const sun = new T.DirectionalLight(0xffe2b0, 2.65);
  sun.position.set(-4, 5, 3);
  scene.add(figure, sun, new T.HemisphereLight(0xfff6ee, 0x999cfc, 1.7));
  renderer.render(scene, camera);
  return canvas;
}

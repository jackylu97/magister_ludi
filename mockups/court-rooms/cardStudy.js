import { doctrineDef, isDoctrineId, isOrderId, orderDef, ORDER_IDS } from '../../src/sim/statecraftData';
import { orderFaceNode } from '../../src/ui/orderFace';
import { plateFor } from './orderPrints';
import './cardStudy.css';
import './gouache.css';
import './courtTarot.css';

// Temporary art direction for the recorded hands. The crops come from the
// game's existing paintings. Any unassigned Order keeps its own device.
const pictures = {
  theMarchmen: 'beliefs/cultOfHeroes',
  theSeedGrain: 'beliefs/harvestBlessing',
  theHorrea: 'governments/theEstates',
  theFarmingGarrisons: 'wonders/machuPicchu',
  theEncyclopedia: 'beliefs/theScriptoria',
  theSurveyorsCharter: 'ages/still2',
  commonFestivals: 'beliefs/feastDays',
  theVigilOfArms: 'beliefs/warriorMonks',
  thePrintersCharter: 'wonders/libraryOfAshurbanipal',
  numidianCavalryCharter: 'governments/warChief',
  localClerks: 'beliefs/patronOfMerchants',
  theTempleBaths: 'beliefs/cathedralsOfTheSky',
  thePublicPeace: 'governments/councilOfElders',
  theCommonRoad: 'beliefs/theLongRoad',
  theHonouredDead: 'wonders/mausoleum',
  theJourneymen: 'beliefs/godOfTheForge',
  dominionTheCastellans: 'wonders/wallsOfUruk',
  theCharteredMetropolis: 'governments/merchantLeague',
  theMountainSluices: 'governments/imperium',
  thePhilosophersPeaks: 'beliefs/starReaders',
  theNamingFeasts: 'beliefs/commonTable',
  oldWorkings: 'beliefs/lordOfTheHoard',
  theRegimentalSchools: 'wonders/terracottaArmy',
  theWaterBoards: 'beliefs/worldChurch',
  thePrinceBishops: 'beliefs/holyOrder',
  theMeasureOfTheLand: 'ages/form2',
  boughtAndPaidFor: 'beliefs/reliquaries',
  theKeeps: 'wonders/greatWall',
  theAgeOfImprovement: 'ages/still1',
  theGrandRetrospective: 'ages/abstract3',
  theGreenLion: 'beliefs/spiritsOfTheWood',
  theBookOfSecrets: 'wonders/greatLibrary',
  theTheatreOfTheWorld: 'wonders/theatreOfDionysus',
  theBlackSun: 'beliefs/theLongPrayer',
  thePeacocksTail: 'ages/abstract2',
  theEmeraldTablet: 'wonders/ironPillar',
  theRoyalArt: 'ages/still4',
  theEmperorsAlchemists: 'beliefs/courtAugurs',
  solveEtCoagula: 'beliefs/theEternalFlame',
};

// Try taller arrangements for a crowded table. Measure once per new
// Council, before rendering the desk props. Let the game's own layout
// handle small clusters, scroll and the minimum readable card size.
function spread(table) {
  const count = table.children.length;
  const sheet = table.closest('.orders-sheet');
  if (!sheet || sheet.hasAttribute('data-cluster')) return;
  // Share spare width between the gaps and the props at the mat's edges.
  const cols = parseInt(sheet.style.getPropertyValue('--council-cols'));
  const chair = table.firstElementChild?.offsetWidth;
  if (cols > 1 && chair) {
    const spare = table.clientWidth - cols * chair;
    table.style.setProperty('--card-gap', Math.min(32, Math.max(6, Math.floor(spare / (cols + 3)))) + 'px');
  }
  if (count <= 8 && sheet.dataset.form !== 'brief') return;
  const scroll = sheet.hasAttribute('data-scroll');
  const width = table.clientWidth - (scroll ? 16 : 0);
  const height = table.clientHeight - (scroll ? 20 : 0);
  const gap = height >= 540 ? 25 : 17;
  let best;
  for (let rows = 2; rows <= Math.ceil(count / 3); rows++) {
    const seat = Math.floor((width - 1) / Math.ceil(count / rows));
    // Give up some margin before making a print narrower than 144px.
    const w = Math.min(seat - 23, Math.max(144, seat - 36));
    const h = Math.floor((height - 8 - (rows - 1) * gap) / rows) - 14;
    if (w < 126 || h < 109) continue;
    const size = Math.min(w, h * 0.84, 220);
    if (!best || size > best.size) best = { size, seat, w, h };
  }
  if (!best) return;
  const w = Math.min(best.w, Math.max(145, Math.round(best.h * 1.12)), 220);
  const h = Math.min(best.h, Math.round(w * 1.55), 298);
  table.style.setProperty('--row-air', gap + 'px');
  table.style.setProperty('--seat-w', best.seat + 'px');
  table.style.setProperty('--print-w', w + 'px');
  table.style.setProperty('--print-h', h + 'px');
  table.dataset.spread = '';
}

export function cardStudy(root, play, draw) {
  const finish = document.getElementById('card-finish') ?? { value:'ink', options:[] };
  const lift = document.getElementById('card-lift') ?? document.createElement('button');
  const params = new URLSearchParams(location.search);
  if ([...finish.options].some((o) => o.value === params.get('cards'))) finish.value = params.get('cards');
  const register = '.council-gov .council-gov-card, .council-gov .council-tuck';
  function applyFinish() {
    const tarot = finish.value === 'ink';
    root.toggleAttribute('data-tarot', tarot);
    root.dataset.cards = finish.value === 'gouache' ? 'ink' : finish.value;
    root.querySelectorAll(register).forEach(printLaw);
  }
  applyFinish();

  function setLift(on) {
    root.toggleAttribute('data-lift', on);
    lift.setAttribute('aria-pressed', String(on));
    lift.textContent = on ? 'Lift on' : 'Lift off';
  }
  setLift(params.get('lift') !== 'off');
  finish.onchange = () => {
    play();
    applyFinish();
    draw();
  };
  lift.onclick = () => {
    play();
    setLift(!root.hasAttribute('data-lift'));
  };

  // Drag copies, the binder and expanded previews can have no data-card.
  // They still have the exact title from the same Order definition.
  const byTitle = new Map(ORDER_IDS.map((id) => [orderDef(id).name, id]));
  const fan = '.council-fan .orders-handcard';
  function printLaw(card) {
    // The Council normally lifts a second copy beside the register. Read
    // the same rules in place, reserving the original footprint on the desk.
    const inBook = card.classList.contains('ip-piece');
    const id = card.dataset.card || card.dataset.key?.split(':')[1];
    const isDoctrine = isDoctrineId(id);
    if (!isDoctrine && !card.matches('.council-gov-card')) return;
    if (!root.hasAttribute('data-tarot')) {
      if (!inBook) card.dataset.preview = 'register';
      card.removeAttribute('aria-describedby');
      return;
    }
    delete card.dataset.preview;
    if (!isDoctrine) return;
    const rulesId = 'law-rules-' + id;
    if (!inBook) card.setAttribute('aria-describedby', rulesId);
    if (card.querySelector('.law-art')) return;
    const inner = card.querySelector('.of-tuck-in');
    const blocks = plateFor(id, doctrineDef(id).decks[0], true);
    const picture = document.createElement('span');
    picture.className = 'law-art';
    picture.setAttribute('aria-hidden', 'true');
    picture.style.setProperty('--landscape', blocks.land);
    if (blocks.mark) picture.style.setProperty('--emblem', blocks.mark);
    inner.querySelector('.of-tuck-name').after(picture);
    // The book already lifts its own detailed preview of every entry.
    if (inBook && blocks.mark) return;
    const face = orderFaceNode(id, { where: 'played', plate: null, inControl: true });
    const device = face.querySelector('.of-device');
    if (!blocks.mark && device) picture.append(device);
    if (inBook) return;
    const rules = face.querySelector('.of-sub');
    rules.classList.add('law-rules');
    rules.id = rulesId;
    picture.after(rules);
  }
  function printFace(face) {
    const button = face.parentElement;
    if (button?.matches(fan)) {
      // All the fan positions have been assigned by layFan before this
      // observer runs. Keep each hit target to the part left exposed.
      const next = button.nextElementSibling;
      if (next)
        button.style.setProperty(
          '--step',
          parseFloat(next.style.left) - parseFloat(button.style.left) + 'px',
        );
      button.style.setProperty('--fan-turn', button.style.rotate);
    }
    if (button?.matches('.orders-seat')) {
      const figures = Array.from(face.querySelectorAll('.of-pay .of-pay-fig'));
      // Keep the original reading order and all debits. Promote the
      // largest contributions on signed plates that would wrap.
      if (figures.length > 2) {
        const value = (fig) => Number(fig.textContent.replace('−', '-'));
        const ordered = figures.filter((f) => value(f) >= 0).sort((a, b) => value(b) - value(a));
        for (const figure of ordered.slice(2)) figure.dataset.minor = '';
      }
    }
    const title = face.querySelector('.of-name')?.textContent;
    const id = face.dataset.card || button?.dataset.card || byTitle.get(title);
    if (!isOrderId(id)) return;
    const blocks = plateFor(id, orderDef(id).decks[0]);
    const tarot = plateFor(id, orderDef(id).decks[0], true, face.dataset.frame);
    face.style.setProperty('--dusk', tarot.land);
    if (tarot.mark) face.style.setProperty('--etched', tarot.mark);
    face.style.setProperty('--landscape', blocks.land);
    if (blocks.mark) {
      face.style.setProperty('--emblem', blocks.mark);
      face.dataset.print = '';
    }
    if (!pictures[id]) return;
    face.style.setProperty('--illustration', 'url("/art/splash/' + pictures[id] + '.jpg")');
    face.dataset.illustrated = id;
  }
  root.querySelectorAll('.order-face').forEach(printFace);
  root.querySelectorAll('.orders-table').forEach(spread);
  new MutationObserver((changes) => {
    for (const change of changes)
      for (const node of change.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches('.orders-cloth')) {
          const table = node.querySelector('.orders-table');
          if (table) spread(table);
        }
        if (node.matches(register)) printLaw(node);
        else node.querySelectorAll(register).forEach(printLaw);
        if (node.matches('.order-face')) printFace(node);
        else node.querySelectorAll('.order-face').forEach(printFace);
      }
  }).observe(root, { childList: true, subtree: true });

  // Keep the original button as the hit area and use the Council's fitted
  // preview as its raised face. Drag, focus and Escape stay with the game.
  function raise(event) {
    if (!root.hasAttribute('data-lift')) return;
    const button = event.target.closest(fan);
    const sheet = button?.closest('.orders-sheet:not([data-holding])');
    const preview = sheet?.querySelector(':scope > .orders-preview');
    if (!preview || !preview.querySelector('.order-face')) return;
    const card = button.querySelector('.order-face');
    button.append(preview);
    const delta = button.offsetTop + preview.offsetHeight - button.offsetParent.clientHeight + 20;
    preview.style.setProperty('--rise', delta + 'px');
    preview.style.setProperty('--fan-scale', String(card.offsetWidth / preview.offsetWidth));
  }
  root.addEventListener('pointerover', raise);
  root.addEventListener('focusin', raise);
  root.addEventListener('pointermove', (e) => {
    if (!root.hasAttribute('data-lift')) return;
    const button = e.target.closest(fan);
    const preview = button?.querySelector('.orders-preview');
    if (!preview) return;
    const bounds = button.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (e.clientX - bounds.left) / bounds.width));
    preview.style.setProperty('--parallax', (0.5 - t) * 9 + 'px');
    preview.style.setProperty('--light', t * 104 - 2 + '%');
  });
}

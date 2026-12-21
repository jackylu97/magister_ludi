import { leaderDef } from '../../src/sim/leaderData';
import { element } from '../../src/ui/dom';
import { setKeywordOpener } from '../../src/ui/keywords';
import {
  abilityNode,
  deckRowNode,
  leaderPennantNode,
  leaderUniqueCard,
  PLATE_CLAUSE_BUDGET,
  uniqueNode,
} from '../../src/ui/leaderCards';
import { leaderFaces } from '../../src/ui/leaderSelect';
import { foldThisTurn, leaderAbilityRows, leaderNextTown, leaderUniqueRows } from '../../src/ui/leaderSheet';
import { createModalShell } from '../../src/ui/modalShell';
import { plateRibbonNode } from '../../src/ui/plateRibbon';
import { createWarDispatchQueue } from '../../src/ui/warDispatch';
import { courtLeaders, recordedPage, restoreRoom } from './checkpoint';
import { portraitMount } from './portraitMount';
import './dispatches.css';

// The board and band are behind the WebGL canvas. Each section reserves
// a window for its model, keeping text and the controls in document flow.
function stage(root, draw) {
  const ribbon = plateRibbonNode();
  ribbon.classList.add('dispatch-ribbon', 'for-' + root.id);
  document.getElementById('chamber').before(ribbon);
  const pane = root.querySelector('.dispatch-pane');
  const model = portraitMount(root.querySelector('.dispatch-model'), root.id, draw);
  const fit = new ResizeObserver(draw);
  fit.observe(pane);
  fit.observe(root.querySelector('.dispatch-model'));
  root.querySelectorAll('.leader-wings').forEach((wing) => fit.observe(wing));
  root.querySelector('.dispatch-ground').addEventListener('scroll', draw, { passive: true });
  return model;
}

function cycleFocus(event, dialog) {
  if (event.key !== 'Tab') return false;
  const stops = dialog.querySelectorAll('button, [tabindex="0"]');
  const start = stops[0],
    end = stops[stops.length - 1];
  if (document.activeElement !== (event.shiftKey ? start : end)) return false;
  event.preventDefault();
  (event.shiftKey ? end : start).focus();
  return true;
}

export function war(root, { draw, reviewWar }) {
  return recordedPage(root, (turns) => {
    // Stage the three new opponents as incoming letters. The saved register
    // records the pair and date, but not who initiated the hostilities.
    const state = restoreRoom(turns.get(127));
    const notices = state.wars
      .filter((w) => (w.a === 0 || w.b === 0) && w.declaredTurn === state.turn - 1)
      .map((w) => {
        const byId = w.a === 0 ? w.b : w.a;
        const { name, people } = leaderDef(courtLeaders[byId]);
        return { byId, onId: 0, turn: w.declaredTurn, name, people };
      });
    const queue = createWarDispatchQueue();
    root.innerHTML = `
      <div class="dispatch-ground" role="alertdialog" aria-modal="true" aria-labelledby="declaration-title" aria-describedby="declaration-effects" hidden>
        <div class="dispatch-pane">
          <div class="dispatch-model" aria-hidden="true"></div>
          <div class="declaration-letter">
            <div class="declaration-copy" aria-live="polite" aria-atomic="true">
              <p class="declaration-date"></p>
              <h2 id="declaration-title"></h2>
              <p id="declaration-effects"></p>
            </div>
            <div class="declaration-actions">
              <button class="acknowledge" type="button">Acknowledge</button>
              <button class="review" type="button">Review diplomacy</button>
            </div>
          </div>
        </div>
      </div>`;
    const find = (s) => root.querySelector(s);
    const overlay = find('.dispatch-ground');
    const model = stage(root, draw);
    let current;
    const shell = createModalShell({
      overlay,
      closeButton: find('.acknowledge'),
      onKey: (event) => cycleFocus(event, overlay),
      draw() {
        const { byId, name, people, turn } = current;
        model.portrait(courtLeaders[byId]);
        find('.declaration-date').textContent =
          'Turn ' + turn + '   ·   Dispatch ' + (notices.length - queue.length) + ' of ' + notices.length;
        find('#declaration-title').replaceChildren(name + ' declares ', element('em', '', 'war'));
        find('#declaration-effects').textContent =
          'The ' +
          people +
          ' can attack now, even inside your borders. All deals and trade routes with them have ended.';
        overlay.scrollTop = 0;
        draw();
      },
      onClose() {
        if (root.hidden || location.hash !== '#war') return;
        if (queue.length) next();
        else location.hash = '#standings';
      },
    });
    function next() {
      current = queue.next(() => true);
      shell.open();
    }
    find('.review').onclick = () => reviewWar(state.turn, current.byId);
    return {
      show() {
        queue.clear();
        for (const notice of notices) queue.enqueue(notice);
        next();
      },
      hide: shell.close,
      render: model.render,
      isStill: model.isStill,
    };
  });
}

function readEntry(entry) {
  location.hash = 'compendium';
  const url = new URL(location.href);
  url.searchParams.set('from', 'leader');
  url.searchParams.set('entry', entry);
  history.replaceState(null, '', url);
}

export function leader(root, { draw }) {
  return recordedPage(root, (turns) => {
    const params = new URLSearchParams(location.search);
    const snapshot = turns.get(Number(params.get('turn'))) ?? turns.get(81);
    const faces = leaderFaces();
    const requested = params.get('leader');
    let face = faces.find((f) => f.id === requested) ?? faces.find((f) => f.id === courtLeaders[0]);
    root.innerHTML = `
      <div class="dispatch-ground" role="dialog" aria-modal="true" aria-label="Your leader" hidden>
        <div class="dispatch-pane">
          <button class="leader-leave" type="button" aria-label="Close leader details">×</button>
          <div class="leader-fold">
            <div class="leader-wings lc-paper abilities"></div>
            <div class="dispatch-model">
              <div class="leader-identity" aria-live="polite" aria-atomic="true">
                <h2></h2><p></p>
              </div>
            </div>
            <div class="leader-wings lc-paper uniques"></div>
          </div>
          <div class="leader-plinth lc-dark">
            <button type="button" aria-label="Previous leader">‹</button>
            <div class="leader-decks"></div>
            <button type="button" aria-label="Next leader">›</button>
          </div>
          <p class="leader-settle">Your next town <b></b></p>
        </div>
      </div>`;
    const find = (s) => root.querySelector(s);
    const overlay = find('.dispatch-ground');
    const model = stage(root, draw);
    function step(delta) {
      face = faces[(faces.indexOf(face) + delta + faces.length) % faces.length];
      const url = new URL(location.href);
      url.searchParams.set('leader', face.id);
      history.replaceState(null, '', url);
      shell.refresh();
    }
    find('.leader-plinth button:first-child').onclick = () => step(-1);
    find('.leader-plinth button:last-child').onclick = () => step(1);
    const shell = createModalShell({
      overlay,
      closeButton: find('.leader-leave'),
      draw() {
        // A new state per leader also keeps the per-state reading caches separate.
        const state = restoreRoom(snapshot);
        const def = leaderDef(face.id);
        const player = state.players[0];
        Object.assign(player, {
          leader: face.id,
          color: def.colors.primary,
          secondary: def.colors.secondary,
        });
        model.portrait(face.id);
        find('.leader-identity h2').textContent = face.name;
        find('.leader-identity p').textContent = face.people;
        find('.leader-identity .leader-canton')?.remove();
        find('.leader-identity').append(leaderPennantNode(def.colors, face.id));
        const abilities = leaderAbilityRows(state, 0).map((row) => {
          // Combat modifiers and other passive rules can be active without a ledger line.
          const figures = foldThisTurn(row.lines);
          return abilityNode(row, figures.length ? figures : undefined);
        });
        const uniques = leaderUniqueRows(state, 0).map((row) => {
          const card = leaderUniqueCard(row, PLATE_CLAUSE_BUDGET);
          const note = row.id === 'rihlaCaravan' && row.open ? 'Available for hire' : row.note;
          return uniqueNode(card, { nameLinked: true, state: { open: row.open, text: note } });
        });
        find('.abilities').replaceChildren(...abilities);
        find('.uniques').replaceChildren(...uniques);
        find('.leader-decks').replaceChildren(deckRowNode(face));
        find('.leader-settle b').textContent = leaderNextTown(state, 0);
        draw();
      },
      onKey(event) {
        if (event.metaKey || event.altKey || event.ctrlKey) return false;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          step(event.key === 'ArrowLeft' ? -1 : 1);
          return true;
        }
        if (event.key.toLowerCase() === 'l') {
          shell.close();
          return true;
        }
        return cycleFocus(event, overlay);
      },
      onClose() {
        if (!root.hidden && location.hash === '#leader') location.hash = '#standings';
      },
    });
    return {
      show() {
        setKeywordOpener(readEntry);
        shell.open();
      },
      hide() {
        setKeywordOpener(null);
        shell.close();
      },
      render: model.render,
      isStill: model.isStill,
    };
  });
}

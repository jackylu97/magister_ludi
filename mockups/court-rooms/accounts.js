import { createLedgerScreen, LEDGER_VOICES } from '../../src/ui/ledgerScreen';
import { CENSUS_STAT_WORDS, censusRankMark, createCensusSheet } from '../../src/ui/censusSheet';
import { leaderPortraitFace, leaderPortraitUrl } from '../../src/ui/leaderPortraits';
import { leaderDef } from '../../src/sim/leaderData';
import { recordedPage, courtLeaders, restoreRoom } from './checkpoint';
import { countingRoom } from './countingRoom';
import { plateRibbonNode } from '../../src/ui/plateRibbon';
import { censusVerdict } from './censusWit';
import { censusScroll } from './censusScroll';
import './accounts.css';
import './census.css';

// Both studies read the private Six Courts recording. The link in In Play
// supplies the actual Council position instead, including this visit's orders.
export function ledger(root, { draw, accounts }) {
  return recordedPage(root, (turns) => {
    const params = new URLSearchParams(location.search);
    const state = restoreRoom(turns.get(Number(params.get('turn'))) ?? turns.get(81));
    // Only the display name changes. A leader assignment would alter the yields.
    state.players[0].name = leaderDef(courtLeaders[0]).name;
    let entry;
    let voice = LEDGER_VOICES.includes(params.get('yield')) ? params.get('yield') : 'gold';
    root.insertAdjacentHTML(
      'beforeend',
      `
      <div id="ledger-overlay" hidden>
        <div class="ledger-sheet">
          <header class="accounts-bay">
            <h2>The Ledger</h2>
            <p class="ledger-subtitle"></p>
            <a class="accounts-link" href="#census">Census <span aria-hidden="true">→</span></a>
          </header>
          <div class="accounts-frame">
            <div class="ledger-body"></div>
          </div>
          <button class="accounts-close" type="button" aria-label="Close Ledger">×</button>
        </div>
      </div>`,
    );
    const overlay = root.querySelector('#ledger-overlay');
    const body = root.querySelector('.ledger-body');
    const frame = root.querySelector('.accounts-frame');
    const screen = createLedgerScreen({
      overlay,
      body,
      closeButton: root.querySelector('.accounts-close'),
      getState: () => entry?.state ?? state,
      getPlayerId: () => entry?.seat ?? 0,
    });
    const paint = countingRoom(draw, frame);
    new ResizeObserver(draw).observe(frame);
    new MutationObserver(() => {
      const mark = body.querySelector('.ldg-device .yield-mark');
      if (mark) body.style.setProperty('--yield-mark', mark.style.getPropertyValue('--yield-mark'));
      draw();
    }).observe(body, { attributeFilter: ['data-voice'] });
    new MutationObserver(() => {
      if (!root.hidden && !screen.isOpen && location.hash === '#ledger') location.hash = '#orders';
    }).observe(overlay, { attributeFilter: ['hidden'] });
    return {
      show() {
        if (entry !== accounts()) {
          entry = accounts();
          voice = entry?.voice ?? voice;
        }
        screen.open(voice);
        draw();
      },
      hide() {
        voice = body.dataset.voice;
        screen.close();
      },
      render: (renderer) => paint(renderer, body.dataset.voice),
    };
  });
}

// Retain the game's order, portraits, ranks, proportional bars and paid Triumph.
function illustrateReport(overlay, book, number, seat) {
  const title = overlay.querySelector('.census-title');
  const stat = CENSUS_STAT_WORDS[book.stat].word;
  const rate = title.querySelector('small');
  title.textContent = book.stat === 'cardYields' ? 'Card yields' : stat[0].toUpperCase() + stat.slice(1);
  if (rate) {
    rate.textContent = 'per turn';
    title.append(' ', rate);
  }
  overlay.querySelector('.census-book').textContent = 'Census ' + censusRankMark(number).toUpperCase();
  const quote = overlay.querySelector('.census-by');
  const signature = document.createElement('cite');
  signature.textContent = book.taker;
  quote.replaceChildren('“' + censusVerdict(book, seat) + '” ', signature);
  overlay.querySelector('.census-rows').after(quote);

  const reward = overlay.querySelector('.census-triumph');
  if (reward) {
    reward.querySelector('.census-triumph-name').textContent = 'Triumph';
    reward.querySelector('.census-triumph-text').remove();
  }
  overlay.querySelectorAll('.census-row').forEach((row, i) => {
    const id = courtLeaders[book.rows[i].playerId];
    const { x, y } = leaderPortraitFace(id);
    const image = new Image();
    image.alt = '';
    image.src = leaderPortraitUrl(id);
    image.style.objectPosition = 100 * x + '% ' + 100 * y + '%';
    const name = row.querySelector('.census-people');
    const swatch = name.querySelector('.census-swatch');
    const leader = name.querySelector('.census-leader');
    name.title = 'The ' + leaderDef(id).people;
    swatch.append(image);
    name.replaceChildren(swatch, leader);
    row.querySelector('.census-account').remove();
  });
}

export function census(root, { draw, accounts }) {
  return recordedPage(root, (turns) => {
    // The register and earned Triumphs are both complete in the final snapshot.
    // A snapshot taken on a census turn can predate the count for that turn.
    const state = restoreRoom(turns.get(131));
    const books = state.census.taken;
    courtLeaders.forEach((id, i) => {
      const { primary, secondary } = leaderDef(id).colors;
      Object.assign(state.players[i], { leader: id, color: primary, secondary });
    });
    const params = new URLSearchParams(location.search);
    const requested = Number(params.get('book')) - 1;
    const defaultTurn = Number(params.get('turn')) || 81;
    let reportTurn, index;
    const overlay = document.createElement('div');
    overlay.className = 'census-overlay';
    overlay.hidden = true;
    root.append(overlay);
    // Only the backdrop and flat band sit behind the transparent 3D canvas.
    const ribbon = plateRibbonNode();
    ribbon.classList.add('census-ribbon');
    document.getElementById('chamber').before(ribbon);
    const closeButton = document.createElement('button');
    // Enter still dismisses the scroll, except when activating a preview arrow.
    window.addEventListener(
      'keydown',
      (e) => {
        if (root.hidden || overlay.hidden || e.altKey || e.metaKey || e.ctrlKey) return;
        if (e.key === 'Enter' && controls.contains(e.target)) e.stopImmediatePropagation();
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          step(e.key === 'ArrowLeft' ? -1 : 1);
        }
      },
      true,
    );
    const screen = createCensusSheet({
      overlay,
      closeButton,
      getState: () => state,
      getPlayerId: () => accounts()?.seat ?? 0,
      dismiss() {
        if (!root.hidden && location.hash === '#census') location.hash = '#ledger';
        return true;
      },
    });
    closeButton.textContent = 'Continue';
    const scroll = overlay.querySelector('.census-scroll');
    const wrap = scroll.querySelector('.census-wrap');
    const footer = scroll.querySelector('.census-end');
    const controls = document.createElement('div');
    controls.className = 'accounts-books';
    controls.innerHTML = `<button aria-label="Previous census">‹</button>
      <span aria-live="polite"></span><button aria-label="Next census">›</button>`;
    controls.firstElementChild.onclick = () => step(-1);
    controls.lastElementChild.onclick = () => step(1);
    footer.querySelector('.census-foot').replaceWith(controls);
    const paper = wrap.querySelector('.census-paper');
    function measurePage() {
      if (!screen.isOpen) return;
      scroll.style.setProperty('--census-h', paper.scrollHeight + 'px');
      scroll.style.setProperty('--census-end', footer.offsetHeight + 'px');
    }
    const measure = new ResizeObserver(measurePage);
    measure.observe(paper);
    measure.observe(footer);
    // The reader and the painted roll share the same animated bounds.
    const paint = censusScroll(scroll);
    new ResizeObserver(draw).observe(scroll);
    function step(delta) {
      index = (index + delta + books.length) % books.length;
      show();
    }
    function show() {
      // Keep the reader's place until they load a different Council turn.
      const turn = accounts()?.state.turn ?? defaultTurn;
      if (reportTurn !== turn) {
        reportTurn = turn;
        const latest = books.findLastIndex((book) => book.turn <= turn);
        index = books[requested] ? requested : Math.max(0, latest);
      }
      const book = books[index];
      state.census.taken = books.slice(0, index + 1);
      controls.querySelector('span').textContent = 'Turn ' + book.turn;
      screen.open();
      illustrateReport(overlay, book, index + 1, accounts()?.seat ?? 0);
      measurePage();
      wrap.scrollTop = 0;
      draw();
    }
    return { show, hide: screen.close, render: (renderer) => paint(renderer) };
  });
}

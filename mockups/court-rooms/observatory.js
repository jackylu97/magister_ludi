import { ALL_TECH_IDS, techDef } from '../../src/sim/techData';
import { setKeywordOpener } from '../../src/ui/keywords';
import { stamp } from './engravings';
import { createTechTree } from '../../src/ui/techTree';
import { anchor, ball, pin, rod, ring, star, tau } from '../court-of-seven/studio';
import { opaque } from '../hermes-table/paint';
import { starChart } from './firmament';
import { recordedTurns, restoreRoom } from './checkpoint';
import { roomMenu, writingDesk } from './scholarship';
import './observatory.css';

const gold = '#ffbd50',
  copper = '#bd5625',
  blue = '#183178';

export function armillary(g) {
  pin(g, 0, 0.08, 0, 0.65, 0.16, copper, 'METAL', 32, 0.56);
  pin(g, 0, 0.2, 0, 0.56, 0.12, gold, 'METAL', 32, 0.23);
  pin(g, 0, 0.45, 0, 0.12, 0.5, gold);
  ball(g, 0, 0.44, 0, 0.22, 0.14, 0.22, copper);
  const globe = anchor(g, 0, 1.55, 0);
  ring(globe, 0, 0, 0, 0.97, 0.065, gold);
  globe.rotation.z = -0.38;
  pin(globe, 0, 0, 0, 0.032, 2.32, gold);
  ball(globe, 0, 1.12, 0, 0.092, 0.092, 0.092, gold);
  ball(globe, 0, 0, 0, 0.49, 0.49, 0.49, blue, 'GEM', 32);
  star(globe, 0, 0, 0.497, 0.28, '#ffcd68', 8, 0.35);
  for (const tilt of [0.15, 1.56, 2.2]) {
    const band = ring(globe, 0, 0, 0, 0.86, 0.047, gold);
    band.rotation.set(tilt, tilt === 0.15 ? 1.1 : 0.16, 0);
  }
  for (let i = 0; i < 36; i++) {
    const a = (i * tau) / 36;
    ball(globe, 0.97 * Math.sin(a), 0.97 * Math.cos(a), 0.064, 0.023, 0.023, 0.02, copper);
  }
}

function telescope(g) {
  for (const [x, z] of [
    [-0.77, 0.28],
    [0.68, 0.39],
    [0.06, -0.82],
  ]) {
    rod(g, [x, 0, z], [0, 1.32, 0], 0.065, copper, 'WOOD', 0.11);
    rod(g, [x, 0, z], [x * 0.88, 0.17, z * 0.88], 0.083, gold);
  }
  pin(g, 0, 1.35, 0, 0.23, 0.17, gold);
  ball(g, 0, 1.56, 0, 0.17, 0.24, 0.17, copper);
  const barrel = anchor(g, 0, 1.83, 0);
  barrel.rotation.z = 1.04;
  for (const [y, h, r, c] of [
    [-0.97, 0.67, 0.11, gold],
    [-0.48, 0.59, 0.155, copper],
    [0.39, 1.27, 0.21, blue],
    [-1.28, 0.17, 0.16, blue],
    [-0.74, 0.1, 0.2, gold],
    [-0.26, 0.12, 0.25, gold],
    [0.12, 0.24, 0.26, gold],
    [0.81, 0.04, 0.23, gold],
    [1.08, 0.28, 0.29, gold],
    [1.23, 0.05, 0.22, '#113060'],
  ]) {
    pin(barrel, 0, y, 0, r, h, c, 'METAL', 32);
  }
}

export function observatory(rail, chart) {
  const desk = writingDesk();
  const sky = opaque(desk.scene, 0, 0, -800, 32, 16, starChart());
  const sphere = desk.prop(armillary, 0.23);
  const lens = desk.prop(telescope, 0.25);
  return (renderer) => {
    const { top, height } = rail.getBoundingClientRect();
    const unit = Math.max(innerWidth / 19, innerHeight / 12);
    sky.scale.setScalar(unit);
    const field = chart.getBoundingClientRect();
    sky.position.set(innerWidth / 2 + unit * 5, -field.top - field.height / 2, -800);
    const scale = innerWidth > 850 ? Math.min(height * 0.46, innerWidth * 0.046) : 0;
    sphere(innerWidth * 0.065, innerHeight - height * 0.2, scale, 0.15);
    lens(innerWidth * 0.93, innerHeight - height * 0.19, scale, -0.4);
    desk.render(renderer, top);
  };
}

export function research(root, { draw, read }) {
  root.innerHTML = `
    <section class="tech-overlay" hidden>
      <div class="tech-sheet">
        <header class="scholar-bar">
          <div class="scholar-tools">
            <h2>Research</h2>
            <details class="scholar-menu"><summary aria-label="Rooms and recorded turn">•••</summary>
              <nav><select aria-label="Recorded turn"></select></nav>
            </details>
          </div>
          <div class="scholar-tools">
            <a class="sky-book" href="#compendium">
              <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 6Q8 3 2 4V19Q8 18 12 21Q16 18 22 19V4Q16 3 12 6V21"/>
              </svg>
              <span>Compendium</span>
            </a>
            <button class="scholar-close" aria-label="Close research">×</button>
          </div>
        </header>
        <div class="tech-chart" aria-label="Technology chart"></div>
        <footer class="sky-rail">
          <div class="sky-console">
            <button class="sky-status" title="Locate current research">
              <span class="sky-dial" aria-hidden="true"></span>
              <span class="sky-name"></span>
              <span class="sky-rate"></span><span class="sky-time"></span>
            </button>
            <div class="sky-path">
              <div class="tech-plan" hidden></div>
              <p class="sky-hint" role="status">Select a technology to research it. Shift-click to queue.</p>
            </div>
          </div>
        </footer>
      </div>
    </section>`;
  const find = (s) => root.querySelector(s);
  roomMenu(root);
  const turns = recordedTurns('six');
  const select = find('select'),
    chart = find('.tech-chart');
  const render = observatory(find('.sky-rail'), chart);
  let tree,
    game,
    changing = false,
    savedScroll;

  function reveal(el) {
    if (!el) return;
    const bounds = el.getBoundingClientRect();
    const frame = chart.getBoundingClientRect();
    chart.scrollBy({
      left: bounds.left + bounds.width / 2 - frame.left - frame.width / 2,
      top: bounds.top + bounds.height / 2 - frame.top - frame.height / 2,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }
  find('.sky-status').onclick = () => reveal(find('.is-current') || find('.tech-node:enabled'));
  function rememberScroll() {
    // The room switcher hides the DOM before hide() runs. Remember the
    // position while the chart still has its measured, scrollable extent.
    if (root.hidden || !tree?.isOpen) return;
    savedScroll = [chart.scrollLeft, chart.scrollTop];
  }
  function refresh() {
    tree.render();
    const current = game.state.players[0].researching;
    find('.sky-dial').style.setProperty('--stamp', stamp(current ?? 'theAstrolabe'));
    find('.sky-status').title = current ? 'Locate current research' : 'Show the next available technology';
    const url = new URL(location.href);
    url.hash = 'compendium';
    if (current) url.searchParams.set('entry', 'tech:' + current);
    else url.searchParams.delete('entry');
    find('.sky-book').href = url;
  }
  find('.sky-book').onclick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openBook(new URL(e.currentTarget.href).searchParams.get('entry'));
  };
  function openBook(id) {
    location.hash = 'compendium';
    const url = new URL(location.href);
    if (id) url.searchParams.set('entry', id);
    else url.searchParams.delete('entry');
    history.replaceState(null, '', url);
  }
  function start(recording) {
    changing = true;
    tree?.close();
    if (recording) game = { state: restoreRoom(recording), log: [] };
    tree ??= createTechTree({
      overlay: find('.tech-overlay'),
      chart,
      closeButton: find('.scholar-close'),
      planStrip: find('.tech-plan'),
      hintLine: find('.sky-hint'),
      statusCard: document.createElement('button'),
      statusName: find('.sky-name'),
      statusFigures: find('.sky-rate'),
      statusBoss: find('.sky-time'),
      statusDial: find('.sky-status'),
      localPlayerId: () => 0,
      getGame: () => game,
      onChanged: refresh,
      onClose: () => {
        if (!root.hidden && !changing) location.hash = '#standings';
      },
    });
    tree.open();
    // Keep keyboard focus and the lit paths on the current discovery when
    // the engine allows it to be selected.
    chart.querySelector('.is-current:enabled')?.focus({ preventScroll: true });
    if (!recording && savedScroll) chart.scrollTo(...savedScroll);
    // Keep the age headings intact when centering only nudged the chart down.
    else if (chart.scrollTop < 24) chart.scrollTop = 0;
    setKeywordOpener(openBook);
    // The chart creates the charter shelf separately, so match by the same
    // printed names used for every technology instead of relying on DOM order.
    const byName = new Map(ALL_TECH_IDS.map((id) => [techDef(id).name, id]));
    for (const node of chart.querySelectorAll('.tech-node')) {
      const id = byName.get(node.querySelector('.tech-node-name').textContent);
      node.style.setProperty('--stamp', stamp(id));
    }
    refresh();
    changing = false;
    for (const label of chart.querySelectorAll('.tech-age-label')) {
      // A label travels with its age until the last column leaves the viewport.
      const caption = document.createElement('span');
      caption.append(...label.children);
      label.append(caption);
    }
    rememberScroll();
    draw();
  }
  chart.addEventListener('scroll', rememberScroll, { passive: true });
  // A long sequence of planned technologies also pans with a vertical wheel.
  const plan = find('.tech-plan');
  plan.addEventListener(
    'wheel',
    (e) => {
      if (!e.deltaY || e.deltaX || e.ctrlKey || plan.scrollWidth <= plan.clientWidth) return;
      e.preventDefault();
      plan.scrollLeft += e.deltaY;
    },
    { passive: false },
  );
  return {
    async show() {
      try {
        const snapshots = await turns;
        if (root.hidden) return;
        if (!select.length) {
          for (const turn of snapshots.keys()) select.add(new Option('Turn ' + turn, turn));
          const initial = Number(new URLSearchParams(location.search).get('turn'));
          select.value = snapshots.has(initial) ? initial : 41;
          select.onchange = () => {
            find('.scholar-menu').open = false;
            start(snapshots.get(Number(select.value)));
          };
        }
        start(game ? null : snapshots.get(Number(select.value)));
      } catch (error) {
        read('Research', [error.message]);
        console.error(error);
      }
    },
    hide() {
      setKeywordOpener(null);
      tree?.close();
    },
    render,
    isStill: () => true,
  };
}

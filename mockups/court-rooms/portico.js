import { instrument, turntable } from './firmament';
import { island } from './island';
import { newWorld } from './opening';
import './portico.css';

const seal = `<svg aria-hidden="true" viewBox="-66 -40 132 80" fill="none" stroke="currentColor">
  <g stroke-width="2"><circle r="22"/><circle r="18"/>
  <path d="M0-29V-39M0 29V39M-17-21l-5-9M17-21l5-9M-17 21l-5 9M17 21l5 9"/>
  </g>
  <g fill="currentColor">${[-1, 1]
    .map(
      (s) => `<g transform="scale(${s} 1)">
  <path d="M25-10Q47-9 64-21Q56-7 26-4ZM26 0Q40-1 55-6Q48 4 26 6ZM24 10L46 8Q38 17 22 14Z"/>
  <path d="M0-31L3-7 12-12 7-3 23 0 7 3 12 12 3 7 0 31Z"/>
  </g>`,
    )
    .join('')}</g><circle r="4.5" fill="#11173b"/></svg>`;

export function title(root, { draw }) {
  root.innerHTML = `
  <header class="ml-hero">
    <div class="ml-copy">
      <div class="ml-mark">${seal}</div>
      <h1 aria-label="Magister Ludi">Magister<br><em>Ludi</em></h1>
      <p class="ml-tagline">a game for the ages</p>
      <div class="ml-ctas">
        <a class="ml-start" href="#setup">Start</a>
        <a class="ml-load" href="/?load=1">Load Game</a>
      </div>
    </div>
    <div class="ml-stage" role="group" tabindex="0" aria-label="Miniature island city. Drag or use the left and right arrow keys to turn it."></div>
  </header>`;
  if (!root.closest('#landing')) root.querySelector('.ml-start').onclick = newWorld;
  const stage = root.querySelector('.ml-stage');
  const angle = turntable(stage, draw);
  const paint = instrument(stage, island, true);
  return {
    render(renderer, time, look) {
      paint(renderer, time, look, angle());
    },
  };
}

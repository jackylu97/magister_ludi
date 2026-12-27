import {
  DEFAULT_SIZE,
  DEFAULT_SEATS,
  MIN_SEATS,
  MAX_SEATS,
  rosterFor,
  LEADER_PERSONA,
} from '../../src/ui/gameSetup';
import { mapSheets, readSeed, newSeed, seatsLine } from '../../src/ui/worldStep';
import { tierConfig, tierName, createTierChooser, drawTierRules } from '../../src/ui/difficultyTier';
import { NEW_WORLD } from '../../src/sim/mapgenData';
import { defaultWagerSetup } from '../../src/sim/wagerMilestoneData';
import { seatLeaders, leaderFaces } from '../../src/ui/leaderSelect';
import { leaderWheel } from './leaderWheel';
import {
  abilityNode,
  uniqueNode,
  leaderUniqueCard,
  STEP_CLAUSE_BUDGET,
  deckRowNode,
} from '../../src/ui/leaderCards';
import { drawWorld } from './worldChart';
import { globe, instrument, turntable } from './firmament';
import './opening.css';

const sheets = mapSheets();
const draft = {
  size: DEFAULT_SIZE,
  seats: DEFAULT_SEATS,
  seed: newSeed(),
  hotSeat: false,
  tier: 0,
  small: true,
  leader: null,
};
const sheet = () => sheets.find((s) => s.id === draft.size);
let fresh = false;

export function newWorld() {
  draft.seed = newSeed();
  draft.leader = null;
  fresh = true;
}

function config() {
  const { seats, hotSeat, seed, size, tier, small } = draft;
  return {
    seed,
    sizeName: size,
    mapgenOverrides: NEW_WORLD,
    wagerSetup: defaultWagerSetup(),
    players: seatLeaders(rosterFor(seats, { hotSeat, persona: LEADER_PERSONA }), draft.leader, seed, true),
    barbarians: true,
    // The same two switches as `currentConfig` in `src/main.ts`.
    independents: true,
    ...tierConfig(tier),
    ...(small ? { smallDecks: true } : {}),
  };
}

const chart = `<figure class="cp-sheet">
  <canvas hidden role="img" aria-label="World map with numbered starting positions"></canvas>
  <p role="status"></p>
  <figcaption><span>✦ &nbsp;Starting positions</span><b></b></figcaption>
</figure>`;

// Only the final button after leader selection may request a world.
function atlas(root) {
  const paper = root.querySelector('.cp-sheet');
  const canvas = paper.querySelector('canvas');
  const message = paper.querySelector('p');
  let worker;
  function cancel() {
    if (worker) {
      worker.onmessage = worker.onerror = null;
      worker.terminate();
    }
    worker = null;
  }
  function paint(options) {
    cancel();
    canvas.hidden = true;
    message.textContent = 'Generating your world…';
    paper.querySelector('b').textContent = sheet().name + ' · ' + sheet().width + ' × ' + sheet().height;
    function done(result) {
      cancel();
      if ('error' in result) {
        message.textContent = 'Couldn’t draw this world. Try a different seed or size.';
        return;
      }
      drawWorld(canvas, result);
      canvas.hidden = false;
      message.textContent = '';
    }
    worker = new Worker(new URL('./worldWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => done(e.data);
    worker.onerror = () => done({ error: true });
    worker.postMessage(options);
  }
  return { paint, cancel };
}

const dismiss = '<form method="dialog"><button class="cp-button" aria-label="Close">×</button></form>';
function bar(leader) {
  return `<header class="cp-bar cp-wood">
    <a class="cp-button" data-back href="#${leader ? 'setup' : 'title'}">← ${leader ? 'World' : 'Title'}</a>
    <h2>${leader ? 'Choose your leader' : 'World setup'}</h2>
    <span class="cp-kicker">${leader ? 'II' : 'I'} &nbsp; / &nbsp; II</span>
  </header>`;
}

export function setup(root, { draw, next, storage, guidance }) {
  const $ = (s) => root.querySelector(s);
  root.innerHTML = `<div class="cp-frame">
    ${bar(false)}
    <div class="cp-desk">
      <div class="cp-instrument">
        <div class="ml-stage" tabindex="0" role="group" aria-label="Celestial globe. Drag or use the arrow keys to turn it."></div>
        <p class="cp-kicker">✦ &nbsp; Terra incognita &nbsp; ✦</p>
        <p>The world takes shape after you choose a leader.</p>
      </div>
      <div class="cp-options cp-wood">
        <section><h3>Map size</h3><div class="cp-sizes">
          ${sheets.map((s) => `<button class="cp-button" data-size="${s.id}"><i style="--scale:${Math.sqrt(s.width / sheets.at(-1).width)}"></i>${s.name}<small>${s.width}×${s.height}</small></button>`).join('')}
        </div></section>
        <section><h3>Seats <small data-rivals></small></h3>
          <div class="cp-seats"><button class="cp-button" data-minus aria-label="Remove seat">−</button>
          <output></output><button class="cp-button" data-plus aria-label="Add seat">+</button>
          <span aria-hidden="true"></span></div>
        </section>
        <section><h3>Difficulty <button data-rules>View rules ↗</button></h3>
          <label class="cp-challenge"><input type="checkbox" data-challenge>Challenge</label>
          <div class="cp-tiers"></div>
        </section>
        <section><h3><label for="cp-seed">World seed</label></h3><div class="cp-seed">
          <input id="cp-seed" spellcheck="false" autocomplete="off">
          <button class="cp-button" data-copy>Copy</button><button class="cp-button" data-new>New seed</button>
        </div><p role="alert"></p></section>
      </div>
    </div>
    <div class="cp-bar cp-wood cp-foot">
      <div class="cp-modes"><button class="cp-button" data-mode="solo">Single player</button>
        <button class="cp-button" data-mode="hot">Hot-seat</button></div>
      <label title="Fewer different cards can appear. Your hand size stays the same."><input type="checkbox" checked> Small decks</label>
      ${guidance ? `<div class="game-guidance">
        <label>Guidance <select aria-label="Guidance">
          <option value="newcomer">Guide me</option>
          <option value="civ">Just the new rules</option>
          <option value="explore">Explore on my own</option>
        </select></label>
        <button type="button" class="cp-button" data-first-game title="Standard map, two rivals and normal rules. Keep your world seed.">First game setup</button>
      </div>` : ''}
      <button class="cp-action" data-next>Choose leader →</button>
    </div>
    <dialog class="cp-box cp-wood" aria-labelledby="cp-rules-title">${dismiss}<h2 id="cp-rules-title"></h2><ul></ul></dialog>
  </div>`;
  const stage = $('.ml-stage');
  const angle = turntable(stage, draw);
  let paint;
  const input = $('#cp-seed');
  input.value = draft.seed;
  function sync() {
    const seed = readSeed(input.value);
    $('[role=alert]').textContent = seed.problem ?? '';
    $('[data-next]').disabled = $('[data-copy]').disabled = !seed.ok;
    $('[data-copy]').textContent = 'Copy';
    for (const [key, value] of Object.entries({
      size: draft.size,
      mode: draft.hotSeat ? 'hot' : 'solo',
    })) {
      for (const b of root.querySelectorAll('[data-' + key + ']'))
        b.setAttribute('aria-pressed', b.dataset[key] === String(value));
    }
    $('[data-rivals]').textContent = draft.hotSeat ? 'All human players' : seatsLine(draft.seats);
    $('[data-minus]').disabled = draft.seats <= MIN_SEATS;
    $('[data-plus]').disabled = draft.seats >= MAX_SEATS;
    $('output').textContent = draft.seats;
    $('.cp-seats span').innerHTML = '<i></i>'.repeat(draft.seats);
    if (seed.ok) draft.seed = seed.seed;
    draw();
  }
  for (const b of root.querySelectorAll('[data-size]'))
    b.onclick = () => {
      draft.size = b.dataset.size;
      sync();
    };
  // Share the game's ladder and arrow-key controls without writing its saved preference.
  const challenge = $('[data-challenge]');
  let lastTier = 1;
  function syncChallenge(tier) {
    if (tier > 0) lastTier = tier;
    else $('.tier-adds-text').textContent = 'Each challenge tier adds a rule and keeps all earlier rules.';
    challenge.checked = tier > 0;
    draft.tier = tier;
    draw();
  }
  const tiers = createTierChooser({
    root: $('.cp-tiers'),
    storage: storage ?? { getItem: () => null, setItem() {} },
    onChange: syncChallenge,
  });
  syncChallenge(tiers.tier);
  $('.tier-top').prepend($('.cp-challenge'));
  $('.tier-track').setAttribute('aria-label', 'Difficulty');
  $('.tier-adds-text').setAttribute('aria-live', 'polite');
  challenge.onchange = () => tiers.set(challenge.checked ? lastTier : 0);
  for (const b of root.querySelectorAll('[data-mode]'))
    b.onclick = () => {
      draft.hotSeat = b.dataset.mode === 'hot';
      sync();
    };
  if (guidance) {
    const select = $('.game-guidance select');
    select.onchange = () => guidance.setMode(select.value);
    $('[data-first-game]').onclick = () => {
      draft.size = sheets[1].id;
      draft.seats = 3;
      tiers.set(0);
      select.value = 'newcomer';
      guidance.setMode('newcomer');
      sync();
    };
  }
  $('[data-minus]').onclick = () => {
    draft.seats--;
    sync();
  };
  $('[data-plus]').onclick = () => {
    draft.seats++;
    sync();
  };
  $('.cp-foot input[type=checkbox]').onchange = (e) => {
    draft.small = e.target.checked;
    sync();
  };
  $('[data-new]').onclick = () => {
    input.value = newSeed();
    sync();
  };
  $('[data-copy]').onclick = async () => {
    try {
      await navigator.clipboard.writeText(input.value.trim());
      $('[data-copy]').textContent = 'Copied';
    } catch {
      input.select();
      $('[role=alert]').textContent = 'Copy the selected seed with your keyboard.';
    }
  };
  input.oninput = sync;
  $('[data-next]').onclick = () => {
    if (next) next(); else location.hash = 'leaders';
  };
  $('[data-rules]').onclick = () => {
    $('dialog h2').textContent = tierName(draft.tier);
    drawTierRules($('dialog ul'), draft.tier);
    $('dialog').showModal();
  };
  return {
    show() {
      if (guidance) $('.game-guidance select').value = guidance.mode();
      if (fresh) {
        input.value = draft.seed;
        fresh = false;
        root.scrollTop = 0;
      }
      sync();
    },
    render(renderer, time, look) {
      paint ??= instrument(stage, (scene) => globe(scene, draft));
      paint(renderer, time, look, angle());
    },
    hide() {
      $('dialog').close();
    },
  };
}

export function leaders(root, { draw, begin }) {
  const $ = (s) => root.querySelector(s);
  const faces = leaderFaces();
  root.innerHTML = `<div class="cp-frame">
    ${bar(true)}
    <div class="cp-gallery">
      <div class="lw-picker"></div>
      <div class="lw-side">
        <div class="lw-tools" role="group" aria-label="Other ways to choose"></div>
        <div class="cp-wood cp-traits lc-dark" hidden><div></div></div>
      </div>
    </div>
    <div class="cp-bar cp-wood cp-foot">
      <span class="cp-kicker" data-summary></span>
      <button class="cp-action" data-generate disabled>Generate world →</button>
    </div>
    <dialog class="cp-box cp-wood" aria-label="Starting positions">${dismiss}<h2>Starting positions</h2>
      <p></p>${chart}<ol></ol><a href="#title" class="cp-button">Return to title</a>
    </dialog>
  </div>`;
  const map = atlas(root);
  const generate = $('[data-generate]');
  const wheel = leaderWheel(root, faces, { onChange: details, draw });

  function details(f) {
    draft.leader = f?.id ?? null;
    generate.disabled = !f;
    $('.cp-traits').hidden = !f;
    const panel = $('.cp-traits > div');
    if (!f) return panel.replaceChildren();
    panel.replaceChildren(
      deckRowNode(f),
      ...f.abilities.map((a) => abilityNode(a)),
      ...f.uniques.map((u) => uniqueNode(leaderUniqueCard(u, STEP_CLAUSE_BUDGET), { opensInEyebrow: true })),
    );
    panel.scrollTop = 0;
  }
  generate.onclick = () => {
    if (!draft.leader) return;
    if (begin) return begin(config());
    $('dialog > p').textContent = $('[data-summary]').textContent + ' · Seed ' + draft.seed + ' · Study only';
    const options = config();
    $('ol').replaceChildren(
      ...options.players.map((p) => {
        const li = document.createElement('li');
        li.textContent = p.name + (p.isHuman ? ' · Human' : '');
        return li;
      }),
    );
    $('dialog').showModal();
    map.paint(options);
  };
  $('dialog').onclose = map.cancel;
  return {
    show() {
      root.scrollTop = 0;
      $('[data-summary]').textContent = [sheet().name, draft.seats + ' seats', tierName(draft.tier)].join(
        '  ·  ',
      );
      wheel.show(faces.find((f) => f.id === draft.leader));
    },
    render: wheel.render,
    hide() {
      wheel.close();
      $('dialog').close();
    },
  };
}

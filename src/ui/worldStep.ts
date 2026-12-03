/**
 * **Step one of a new game: the world** (W1 of the mock-ups; `docs/flags.md`,
 * "New game and the leader sheet: the second pass is approved", 2026-12-02).
 *
 * The layout is the leader step's: a picture window at the left and the choices
 * at the right. The choices are today's options and no others:
 * - the map size, as sheets drawn to scale;
 * - the seats, a stepper with a pennant for each seat;
 * - the difficulty control (`difficultyTier.ts`);
 * - the seed, as a stamp, with New seed, Copy and Paste a seed;
 * - at the foot: the tutorial, the suggestions and the hot-seat mode switch.
 *
 * The rulings this module keeps:
 * - a new random seed every time the player enters this step from the title
 *   (`dealsNewSeed` in `landingFlow.ts` says when);
 * - a pasted seed is checked with the rule the game config uses (`readSeed`);
 * - the clipboard is read only after a press: Paste a seed turns the stamp into
 *   a text field, and the player pastes there;
 * - the picture window is a rounded rectangle, not the leader's arch, because
 *   it is not a picture of a leader.
 *
 * **Randomness.** `newSeed` uses `Math.random`. This is allowed here because a
 * seed is chosen before a game exists and goes into the config; the simulation
 * never calls `Math.random` (hard rule 2), and nothing in `src/sim/` imports
 * this module.
 *
 * The pure half is first, so a suite with no document can test it. The styles
 * of both new game steps are in `newGame.css`.
 */

import './newGame.css';

import { MAPGEN_CONFIG, MAP_SIZE_NAMES } from '../sim/mapgenData';
import { hashSeed } from '../sim/rng';
import { element } from './dom';
import { numberWords } from './numberWords';

/** The world step's words. The user approved them with the mock-ups (2026-12-02). */
export const WORLD_STEP_WORDS = {
  title: 'New game',
  heading: 'Draw a world',
  size: 'Size',
  seats: 'Seats',
  difficulty: 'Difficulty',
  seed: 'Seed',
  newSeed: 'New seed',
  copy: 'Copy',
  copied: 'Copied',
  paste: 'Paste a seed',
  use: 'Use this seed',
  next: 'Choose your leader →',
  back: '← Back',
  toWorld: '← The world',
  alone: 'You alone',
  pastePrompt: 'Paste or type a seed',
} as const;

// --- the seed ---------------------------------------------------------------

/** The longest seed a player may paste, in letters. */
export const SEED_LETTERS = 40;

/**
 * **A seed's text as the number the game is drawn from**: a number stays a
 * whole number, and any other word is hashed (`hashSeed`). An empty field is
 * seed 0. The config then keeps the seed as a 32-bit whole number
 * (`normalizeConfig`).
 */
export function parseSeed(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return 0;
  const asNumber = Number(trimmed);
  return Number.isFinite(asNumber) ? Math.trunc(asNumber) | 0 : hashSeed(trimmed);
}

/**
 * **A new random seed**, from one to just under a million. Called every time
 * the player enters the world step from the title.
 */
export function newSeed(random: () => number = Math.random): number {
  return 1 + Math.floor(random() * 999_999);
}

/** What a pasted seed comes to: the seed, or the sentence that refuses it. */
export type SeedReading = { ok: true; text: string; seed: number } | { ok: false; problem: string };

/** The sentences that refuse a pasted seed. Plain, and no figure in them. */
export const SEED_PROBLEMS = {
  empty: 'Paste or type a seed first.',
  long: `A seed is at most ${numberWords(SEED_LETTERS)} letters long.`,
  line: 'A seed is one line of text.',
  whole: 'A seed that is a number must be a whole number.',
  large: 'That number is too large for a seed.',
} as const;

/**
 * **Checks a pasted seed with the rule the game config uses.**
 *
 * `parseSeed` reads any number or word, and `normalizeConfig` keeps the seed as
 * a 32-bit whole number (`seed | 0`). A pasted value is refused when that rule
 * would change it, so the seed on the stamp is always the seed the game uses:
 * - a number must be whole and fit in 32 bits;
 * - a word is hashed, so any word of one line and at most `SEED_LETTERS`
 *   letters is a seed.
 */
export function readSeed(raw: string): SeedReading {
  const text = raw.trim();
  if (text === '') return { ok: false, problem: SEED_PROBLEMS.empty };
  // A control character (a line break, a tab) is not part of a seed anybody types.
  if (/[\u0000-\u001f\u007f]/.test(text)) return { ok: false, problem: SEED_PROBLEMS.line };
  if (text.length > SEED_LETTERS) return { ok: false, problem: SEED_PROBLEMS.long };
  const asNumber = Number(text);
  if (Number.isFinite(asNumber)) {
    if (!Number.isInteger(asNumber)) return { ok: false, problem: SEED_PROBLEMS.whole };
    if ((asNumber | 0) !== asNumber) return { ok: false, problem: SEED_PROBLEMS.large };
  }
  return { ok: true, text, seed: parseSeed(text) };
}

// --- the seats and the map ------------------------------------------------------

/** "You and five rivals", from the seat count. One seat is "You alone". */
export function seatsLine(seats: number): string {
  const rivals = Math.max(0, Math.round(seats) - 1);
  if (rivals === 0) return WORLD_STEP_WORDS.alone;
  return `You and ${numberWords(rivals)} ${rivals === 1 ? 'rival' : 'rivals'}`;
}

/** One map size, as a sheet drawn to scale. */
export interface MapSheet {
  /** The size's id: `standard`. What the config's `sizeName` takes. */
  id: string;
  /** "Standard": the label's word, without its figures. */
  name: string;
  width: number;
  height: number;
}

/** Every map size in the data's order, each with its word and its two figures. */
export function mapSheets(): MapSheet[] {
  return MAP_SIZE_NAMES.map((id) => {
    const size = MAPGEN_CONFIG.sizes[id]!;
    return { id, name: size.label.replace(/\s*\(.*\)\s*$/, ''), width: size.width, height: size.height };
  });
}

/** A size's word for the line beside Begin: "Standard". The id itself when the data has no such size. */
export function sizeWord(id: string): string {
  return mapSheets().find((sheet) => sheet.id === id)?.name ?? id;
}

// --- the picture window -------------------------------------------------------

/**
 * The world paintings in the folder, by file name without `.jpg`. The step shows
 * `world` when it is listed. Empty until the user delivers the file; the prompt
 * is in `docs/plans/world-step-art.md`.
 *
 * Written out, not read from the folder, for the reason `wonderPaintings.ts`
 * gives: a file in `public/` is not part of the module graph.
 * `test/ui/worldStep.test.ts` holds the list to the folder in both directions.
 */
export const WORLD_PAINTINGS: readonly string[] = [];

/** The folder the step loads the world painting from (a path under `public/`). */
export const WORLD_PAINTING_PATH = '/art/splash/world/';

/** The address of the world painting, or `null` while there is none. */
export function worldPaintingUrl(painted: readonly string[] = WORLD_PAINTINGS): string | null {
  return painted.includes('world') ? `${WORLD_PAINTING_PATH}world.jpg` : null;
}

/** The SVG namespace, for the engraved stand-in. */
const SVG = 'http://www.w3.org/2000/svg';

/** A path of the engraving. */
function line(d: string, width = 1.4): SVGPathElement {
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', d);
  path.setAttribute('stroke-width', String(width));
  return path;
}

/**
 * **The engraved stand-in**: a globe on its stand and a pair of dividers on a
 * table, drawn in gilt hairlines. It stands in the window until the painting
 * exists, and says what the painting will show without a word.
 */
export function worldEngravingNode(): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 300 400');
  svg.setAttribute('class', 'ng-world-engraving');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  // The globe, tilted on its axis: the rim, three meridians and three parallels.
  const globe = document.createElementNS(SVG, 'g');
  globe.setAttribute('transform', 'rotate(-18 150 176)');
  const cx = 150;
  const cy = 176;
  const r = 82;
  globe.append(line(`M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`, 1.8));
  for (const rx of [r * 0.82, r * 0.5]) {
    globe.append(line(`M${cx} ${cy - r}a${rx} ${r} 0 0 0 0 ${2 * r}a${rx} ${r} 0 0 0 0 ${-2 * r}`, 1));
  }
  globe.append(line(`M${cx} ${cy - r}V${cy + r}`, 1));
  for (const dy of [-50, 0, 50]) {
    const half = Math.sqrt(r * r - dy * dy);
    globe.append(line(`M${cx - half} ${cy + dy}H${cx + half}`, 1));
  }
  // The axis pins above and below the globe.
  globe.append(line(`M${cx} ${cy - r - 14}V${cy - r}M${cx} ${cy + r}V${cy + r + 14}`, 1.6));
  svg.append(globe);
  // The half ring of the stand, the stem and the foot.
  svg.append(line('M150 80a96 96 0 0 1 0 192', 1.6));
  svg.append(line('M150 272V300M112 310Q150 296 188 310Q150 320 112 310Z', 1.6));
  // The table's edge.
  svg.append(line('M28 322H272', 1.2));
  svg.append(line('M44 330H256', 0.8));
  // The dividers, open, standing on the table at the right.
  svg.append(line('M238 236a6 6 0 1 0 0.1 0M236 246L220 320M240 246L262 320', 1.4));
  // Three small stars in the sky.
  for (const [x, y, s] of [
    [54, 58, 7],
    [246, 46, 5],
    [266, 120, 4],
  ] as const) {
    svg.append(line(`M${x} ${y - s}V${y + s}M${x - s} ${y}H${x + s}`, 1));
  }
  return svg;
}

/**
 * **The picture window** of the world step: a rounded rectangle at 3:4 (the
 * user, 2026-12-02: "a rounded rectangle is fine"). The painting when it
 * exists, and the engraved stand-in until then or if the file fails to load.
 */
export function worldWindowNode(painted: readonly string[] = WORLD_PAINTINGS): HTMLElement {
  const frame = element('div', 'ng-world-window');
  frame.dataset.picture = 'stand-in';
  frame.append(worldEngravingNode());
  const url = worldPaintingUrl(painted);
  if (url !== null) {
    const picture = element('img', 'ng-world-picture');
    picture.alt = '';
    picture.decoding = 'async';
    picture.addEventListener('load', () => {
      frame.dataset.picture = 'painted';
    });
    picture.addEventListener('error', () => picture.remove());
    picture.src = url;
    frame.append(picture);
  }
  return frame;
}

// --- the controls ---------------------------------------------------------------

/** The map size control: one sheet a size, drawn to scale. */
export interface SizeSheets {
  readonly value: string;
  set(id: string): void;
}

/**
 * **The map sizes as sheets drawn to scale**: a radio group with one sheet a
 * size. The largest sheet is drawn at a fixed share of its row and the others to
 * the same scale, so a new size in `data/mapgen.json` appears with no edit here.
 */
export function createSizeSheets(options: {
  container: HTMLElement;
  value: string;
  onChange?: (id: string) => void;
}): SizeSheets {
  const { container } = options;
  const sheets = mapSheets();
  let chosen = sheets.some((sheet) => sheet.id === options.value) ? options.value : sheets[0]!.id;
  const widest = Math.max(...sheets.map((sheet) => sheet.width));
  const buttons: HTMLButtonElement[] = [];
  container.replaceChildren();
  for (const sheet of sheets) {
    const button = element('button', 'ng-size');
    button.type = 'button';
    button.setAttribute('role', 'radio');
    button.dataset.size = sheet.id;
    const paper = element('i', 'ng-size-sheet');
    // The sheet's own shape, as a share of the widest: the row's height follows.
    paper.style.setProperty('--sheet-w', String(sheet.width / widest));
    paper.style.setProperty('--sheet-h', String(sheet.height / widest));
    button.append(
      paper,
      element('span', 'ng-size-name', sheet.name),
      element('span', 'ng-size-figures', `${sheet.width} × ${sheet.height}`),
    );
    button.setAttribute('aria-label', `${sheet.name}, ${sheet.width} by ${sheet.height}`);
    button.addEventListener('click', () => set(sheet.id));
    buttons.push(button);
    container.append(button);
  }

  function draw(): void {
    buttons.forEach((button, at) => {
      const on = sheets[at]!.id === chosen;
      button.setAttribute('aria-checked', String(on));
      button.classList.toggle('is-chosen', on);
      button.tabIndex = on ? 0 : -1;
    });
  }

  function set(id: string): void {
    if (!sheets.some((sheet) => sheet.id === id) || id === chosen) return;
    chosen = id;
    draw();
    options.onChange?.(chosen);
  }

  container.addEventListener('keydown', (event) => {
    const at = sheets.findIndex((sheet) => sheet.id === chosen);
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = Math.min(sheets.length - 1, at + 1);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = Math.max(0, at - 1);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = sheets.length - 1;
    if (next === null) return;
    event.preventDefault();
    set(sheets[next]!.id);
    buttons[next]?.focus();
  });

  draw();
  return {
    get value(): string {
      return chosen;
    },
    set,
  };
}

/**
 * **A pennant for every seat the table can hold**: yours in gilt, a rival's
 * light, an empty seat faint. A picture of the count beside the stepper, not a
 * control.
 */
export function drawPennants(container: HTMLElement, seats: number, most: number): void {
  container.replaceChildren();
  for (let at = 0; at < most; at += 1) {
    const kind = at === 0 ? 'is-you' : at < seats ? 'is-rival' : 'is-empty';
    container.append(element('i', `ng-pennant ${kind}`));
  }
}

/** The seed's stamp and its three buttons. */
export interface SeedStamp {
  /** Writes a new random seed onto the stamp and into the field. */
  reseed(): void;
  /** Redraws the stamp from the field. */
  refresh(): void;
}

interface SeedStampOptions {
  /** The text field that holds the seed. `currentConfig` reads it. Shown only while pasting. */
  input: HTMLInputElement;
  /** The stamp that shows the seed. */
  stamp: HTMLElement;
  newSeedButton: HTMLButtonElement;
  copyButton: HTMLButtonElement;
  pasteButton: HTMLButtonElement;
  /** The line that says why a pasted seed was refused. */
  problem: HTMLElement;
  /** The random source, for a test. `Math.random` by default. */
  random?: () => number;
  onChange?: () => void;
}

/**
 * **The seed control**: a stamp, New seed, Copy and Paste a seed.
 *
 * The field (`#seed`) is the one place the seed lives, as it always was; the
 * stamp is a reading of it. Paste a seed shows the field in the stamp's place
 * and puts the keyboard in it, so the player pastes with their own keys and the
 * page never reads the clipboard. Enter or the field losing the keyboard keeps a
 * good seed; Escape puts the old one back.
 */
export function createSeedStamp(options: SeedStampOptions): SeedStamp {
  const { input, stamp, newSeedButton, copyButton, pasteButton, problem } = options;
  /** The seed before Paste a seed was pressed, to put back on Escape. */
  let before = input.value;
  let pasting = false;
  let copiedTimer: number | undefined;

  function refresh(): void {
    stamp.textContent = input.value;
    stamp.hidden = pasting;
    input.hidden = !pasting;
  }

  function showProblem(text: string | null): void {
    problem.textContent = text ?? '';
    problem.hidden = text === null;
  }

  function reseed(): void {
    pasting = false;
    input.value = String(newSeed(options.random));
    showProblem(null);
    refresh();
    options.onChange?.();
  }

  function startPaste(): void {
    before = input.value;
    pasting = true;
    input.value = '';
    input.placeholder = WORLD_STEP_WORDS.pastePrompt;
    showProblem(null);
    refresh();
    input.focus();
  }

  /** Keeps a good pasted seed, or says why it is refused and keeps the field open. */
  function finishPaste(): boolean {
    if (!pasting) return true;
    const reading = readSeed(input.value);
    if (!reading.ok) {
      showProblem(reading.problem);
      return false;
    }
    input.value = reading.text;
    pasting = false;
    showProblem(null);
    refresh();
    options.onChange?.();
    return true;
  }

  function cancelPaste(): void {
    if (!pasting) return;
    input.value = before;
    pasting = false;
    showProblem(null);
    refresh();
  }

  /** Selects the stamp's text, so the player can copy it with their own keys. */
  function selectStamp(): void {
    const selection = window.getSelection();
    if (selection === null) return;
    const range = document.createRange();
    range.selectNodeContents(stamp);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function copy(): void {
    const text = input.value;
    const done = (): void => {
      copyButton.textContent = WORLD_STEP_WORDS.copied;
      window.clearTimeout(copiedTimer);
      copiedTimer = window.setTimeout(() => {
        copyButton.textContent = WORLD_STEP_WORDS.copy;
      }, 1600);
    };
    // Inside the press, so the browser counts it as the player's own act.
    const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
    if (clipboard?.writeText === undefined) {
      selectStamp();
      return;
    }
    clipboard.writeText(text).then(done, selectStamp);
  }

  newSeedButton.addEventListener('click', reseed);
  copyButton.addEventListener('click', copy);
  pasteButton.addEventListener('click', startPaste);
  input.addEventListener('keydown', (event) => {
    if (!pasting) return;
    if (event.key === 'Enter') {
      // The field is inside the setup form, and Enter would submit it.
      event.preventDefault();
      if (finishPaste()) pasteButton.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancelPaste();
      pasteButton.focus();
    }
  });
  input.addEventListener('blur', () => {
    // An empty field put down is a paste abandoned, not a seed refused.
    if (pasting && input.value.trim() === '') cancelPaste();
    else finishPaste();
  });

  refresh();
  return { reseed, refresh };
}

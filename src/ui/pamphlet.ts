/** The opening and the Compendium share one illustrated guide. */
import type { CompendiumEntry } from './compendium';
import { setDescriptorText } from './keywords';
import type { TutorialStorage } from './tutorial';
import { lessonPictures } from './guideScenes';
import './firstGame.css';

interface PamphletPage {
  id: keyof typeof lessonPictures;
  title: string;
  lines: readonly string[];
}

export const PAMPHLET_PAGES: readonly PamphletPage[] = [
  {
    id: 'move', title: 'Found a city and explore',
    lines: ['Select your [[unit:settler|Settler]], choose Found City and pick your first build.',
      'Select a unit and right-click to move, or press M and click.'],
  },
  {
    id: 'orders', title: 'Put an Order to work',
    lines: ['When culture earns a draft, take a card and open [[concept:statecraft|Statecraft]].',
      'In Council, select your [[concept:playingOrder|Order]], choose a matching chair and confirm.'],
  },
  {
    id: 'winning', title: 'How to win',
    lines: ['Complete [[wager:about|wagers]] to earn [[bead:about|beads]] that speed up the [[project:greatWork|Great Work]] in the final age.',
      'To win, finish the Great Work and defend its city through [[concept:projection|Projection]].'],
  },
];

export const PAMPHLET_ENTRY_ID = 'intro:pamphlet';

/**
 * The pamphlet as an entry on the Introduction shelf.
 *
 * `clauses` carries every line so the index's search reaches the prose
 * (the written shelves' bargain, `entryMatches`), but the card itself is drawn
 * by `renderPamphletBody` — the same pager, pages and all — which is what the
 * `pamphlet` flag tells `entryNode`.
 */
export function pamphletEntry(): CompendiumEntry {
  return {
    id: PAMPHLET_ENTRY_ID,
    section: 'intro',
    name: 'First steps',
    eyebrow: 'Your first city, cards and victory',
    mark: { kind: 'glyph', glyph: '❦' },
    rows: [],
    clauses: PAMPHLET_PAGES.flatMap((page) => page.lines.map((text) => ({ text }))),
    flavor: null,
    written: true,
    pamphlet: true,
  };
}

// --- the pager, pure half ----------------------------------------------------

/**
 * Where next/back lands: clamped, never wrapping. Wrapping is for carousels
 * nobody is reading; a pamphlet has a first page and a last one, and the
 * disabled button at each end is what tells the reader so.
 */
export function pageStep(index: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  return Math.max(0, Math.min(count - 1, index + delta));
}

// --- the printer -------------------------------------------------------------

export function renderPamphletBody(root: HTMLElement, start = 0, play?: () => void): void {
  const doc = root.ownerDocument;
  const pages = PAMPHLET_PAGES.slice(start);
  const box = doc.createElement('div');
  box.className = 'first-book';
  box.innerHTML = `<div class="fb-content" aria-live="polite"></div>
    <div class="fb-actions">
      <button type="button" class="fb-back">← Back</button>
      <div class="fb-dots"></div>
      <button type="button" class="fb-next">Next →</button>
    </div>`;
  root.append(box);
  const content = box.querySelector<HTMLElement>('.fb-content')!;
  const back = box.querySelector<HTMLButtonElement>('.fb-back')!;
  const next = box.querySelector<HTMLButtonElement>('.fb-next')!;
  const dots = pages.map((page, index) => {
    const dot = doc.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', page.title);
    dot.onclick = () => show(index);
    box.querySelector('.fb-dots')!.append(dot);
    return dot;
  });
  let current = 0;
  function show(index: number): void {
    current = index;
    const page = pages[index];
    const picture = doc.createElement('img');
    picture.className = 'guide-picture';
    picture.src = lessonPictures[page.id].src;
    picture.alt = lessonPictures[page.id].alt;
    content.replaceChildren(picture);
    const title = doc.createElement('h3');
    title.textContent = page.title;
    content.append(title);
    for (const text of page.lines) {
      const line = doc.createElement('p');
      setDescriptorText(line, text, { linked: !play });
      content.append(line);
    }
    dots.forEach((dot, i) => dot.setAttribute('aria-current', String(index === i)));
    back.disabled = index === 0;
    const last = index === pages.length - 1;
    next.disabled = last && !play;
    next.textContent = last && play ? 'Play →' : 'Next →';
  }
  back.onclick = () => show(pageStep(current, -1, pages.length));
  next.onclick = () => {
    if (current === pages.length - 1) play?.();
    else show(pageStep(current, 1, pages.length));
  };
  show(0);
}

export const PAMPHLET_KEY = 'magisterludi:pamphlet:v1';

/**
 * Whether this browser has read the pamphlet. The tutorial memory's tolerance,
 * one step earlier: a throwing shelf, a missing key and nonsense all read as
 * "never seen", because the worst a broken shelf can cost is one extra showing.
 */
export function readPamphletSeen(storage: TutorialStorage): boolean {
  let raw: string | null = null;
  try {
    raw = storage.getItem(PAMPHLET_KEY);
  } catch {
    return false;
  }
  if (raw === null) return false;
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>).seen === true
      : false;
  } catch {
    return false;
  }
}

/** Marks it read. A store that will not take it shows the pamphlet once more. */
export function writePamphletSeen(storage: TutorialStorage): void {
  try {
    storage.setItem(PAMPHLET_KEY, JSON.stringify({ seen: true }));
  } catch {
    // A private window, a blocked origin, a full shelf — the next visit reads
    // "never seen" and the pamphlet shows again, which costs one dismissal.
  }
}

/**
 * The first-run decision, pure so the test can hold it still: a new player with
 * the guide on gets the pamphlet; a returning player sees neither it nor the
 * tutorial's opening again; a player who switched the guide off has said they
 * want to be told nothing, and that answer covers the front matter too.
 */
export function shouldShowPamphlet(seen: boolean, tutorialEnabled: boolean): boolean {
  return tutorialEnabled && !seen;
}

// --- the first-run overlay ---------------------------------------------------

interface PamphletOverlayOptions {
  /** Where the memory lives — the same shelf the tutorial's uses. */
  storage: TutorialStorage;
  /** Where the overlay mounts — `document.body`. */
  root: HTMLElement;
}

interface PamphletOverlay {
  /** A failed start must let the next game show its opening guide. */
  cancel(): void;
  /** Whether this browser has already read it. */
  seen(): boolean;
  /**
   * Shows the pamphlet; `onDone` runs when it is put away, after the memory is
   * written — which is the seam `main.ts` hangs the tutorial's first step on.
   */
  show(onDone: () => void, cardsOnly?: boolean): void;
}

export function createPamphletOverlay({storage, root}: PamphletOverlayOptions): PamphletOverlay {
  const dialog = root.ownerDocument.createElement('dialog');
  dialog.className = 'first-dialog';
  dialog.setAttribute('aria-label', 'First game');
  let done: (() => void) | null = null;
  function cancel(): void {
    done = null;
    dialog.close();
    dialog.remove();
  }
  function dismiss(): void {
    writePamphletSeen(storage);
    const next = done;
    cancel();
    next?.();
  }
  dialog.oncancel = (e) => { e.preventDefault(); dismiss(); };
  dialog.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const button = dialog.querySelector<HTMLButtonElement>(e.key === 'ArrowLeft' ? '.fb-back' : '.fb-next');
      if (button?.textContent !== 'Play →') button?.click();
    }
  };
  return {
    cancel,
    seen: () => readPamphletSeen(storage),
    show(onDone, cardsOnly = false) {
      done = onDone;
      dialog.replaceChildren();
      renderPamphletBody(dialog, cardsOnly ? 1 : 0, dismiss);
      const skip = document.createElement('button');
      skip.className = 'fb-play';
      skip.type = 'button';
      skip.textContent = 'Skip introduction';
      skip.onclick = dismiss;
      dialog.querySelector('.fb-actions')!.prepend(skip);
      root.append(dialog);
      dialog.showModal();
      dialog.querySelector<HTMLButtonElement>('.fb-next')?.focus();
    },
  };
}

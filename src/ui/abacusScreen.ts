/**
 * The live court uses the reverse of the wager table for the rods.
 * Selecting a rod shows the player's current wager. The standalone layout
 * described below owns a separate stage when the court is unavailable.
 *
 * **The Abacus page**: the score as a counting frame on a decorated ribbon,
 * and under it the age's wagers with every claimant's progress.
 *
 * The approved design of 2026-11-27 (`docs/flags.md`, "Victory page and wagers:
 * approved for the build"; `~/code/webciv-review/victory-mock/victory-final.html`,
 * "Page 2. The Abacus"). The page joined the old Abacus screen and the bead race
 * screen (`beadsScreen.ts`, removed), as the user asked ("combine the bead race
 * screen and the abacus screen so they're just a single page").
 *
 * What it shows, from the top
 * ---------------------------
 * - The dark ground of the other full-page screens, and the head: the title,
 *   the age and the turn, and the seat's beads out of seven.
 * - The 3D abacus (`src/render3d/abacus3d.ts`), drawn head on and large, with
 *   seven places on each rod (`data/view3d.json`'s `abacus.camera` and
 *   `abacus.bead`). It stands in front of a cobalt ribbon with gilt rules, rows
 *   of stars and a sun and a moon at its ends; the canvas is clear, so the
 *   ribbon passes behind the frame, and a dark veil in the frame's opening
 *   keeps the beads clear. Each leader's banner and name hang at the left end
 *   of the rod, and the beads out of seven at the right, large.
 * - The seat's claimed wager as the large panel, and the age's other wagers as
 *   two small panels, in the offer page's form and frame (`wagerPanel.ts`). A
 *   track shows a marker only for a leader who claimed that wager, and the
 *   seat's own fill shows only on its claimed wager. Before the seat claims,
 *   the three are small and a button leads back to the offer. The first age
 *   shows its one score panel.
 * - At the foot, the earlier ages and their results, and the Great Work's band.
 *   Before the fifth age the band is a quiet dashed place; once the age opens it
 *   is a button that opens the Great Work's controls (`greatWorkPanel.ts`) on a
 *   panel over the lower part of the page.
 *
 * A bead won is announced by the bead page (`beadModal.ts`), exactly as before;
 * this page shows the claim as kept once the bead is on the rod.
 *
 * **Not on `modalShell.ts`**, for the star chart's reasons: this screen owns a
 * *measured stage* rather than a document, so its opening is a sequence with
 * the sizing in the middle of it (a canvas measures zero while `display: none`).
 * It puts the keyboard back where it found it, and it claims Escape on the
 * **overlay** so the same handler can swallow its own hotkeys: `A` and `V`
 * reach `controls.ts` through a window listener, and a screen that closed on
 * `A` without stopping the press would be reopened by it on the way out.
 *
 * Lifecycle
 * ---------
 * The stage is built on the *first open*, never at boot. While the screen is
 * closed its animation loop is stopped outright, so a closed Abacus costs
 * nothing. A new game re-strings the rods in place; a trip back to the landing
 * disposes the stage and takes its canvas out of the document. The frame does
 * not sway on this page: it is read straight on, and the labels and the veil
 * stay where they were placed.
 */

import { type AbacusPlayer, AbacusStage, type FamilyId, cssHex } from '../render3d/abacus3d';
import type { BeadFamily } from '../sim/beadData';
import { greatWorkProgress } from '../sim/greatWork';
import { GREAT_WORK } from '../sim/greatWorkData';
import type { EarnedBead, GameState } from '../sim/state';
import { playerById } from '../sim/state';
import { MILESTONE_RULES, wagerMetricText } from '../sim/wagerMilestoneData';
import { milestonePickNeeded, wagerClaims } from '../sim/wagerMilestones';
import { STAGE_FAMILY, abacusBeadInk } from './abacusFamilies';
import { beadsTowardThreshold, isGoldenBead } from './beadMarks';
import { element } from './dom';
import { closeTableNotes, drawCountingTable } from './milestoneTable';
import { eraNumeralWord } from './figures';
import { noteSheetShown } from './modalShell';
import { drawBeads } from './wagerOffer';
import {
  type WagerPanelModel,
  drawWagerPanel,
  seatBannerNode,
  setOrnamentMarks,
  spreadClaimLabels,
  wagerFigure,
  wagerHeadLine,
  wagerPanels,
} from './wagerPanel';
import { WAGER_PAGE_WORDS } from './wagerWords';

/**
 * **A rod's beads as the frame draws them**: in the order they were earned,
 * cut to the frame's size, in the look file's family ids. The golden bead is
 * left off: drawn in its row's family ink it would read as one more ordinary
 * bead. The Opus close lights it on the frame itself. The bead page asks this
 * one function too.
 */
export function frameBeads(beads: readonly EarnedBead[], perRod: number): FamilyId[] {
  return beads
    .filter((earned) => !isGoldenBead(earned))
    .slice(0, perRod)
    .map((earned) => STAGE_FAMILY[earned.family]);
}

/**
 * One player's rod. `beads` is `Player.beads`: every bead this empire has
 * earned, in the order it was earned. The rods read it and nothing else.
 */
export interface AbacusRow {
  playerId: number;
  name: string;
  /** The player's diorama ink, for the stud on the post and the label. Never painted on a bead. */
  color: number;
  beads: readonly EarnedBead[];
}

// --- the page as data -------------------------------------------------------------

/** One earlier age at the page's foot, and what the seat took from it. */
export interface PastAge {
  /** "Age II". */
  age: string;
  /** The wager the seat claimed, or the score in the first age. */
  name: string;
  /** The beads the seat took from the age. */
  beads: number;
  beadInk: string;
  /** "two of three" in the first age; "missed" for a claim not reached; else empty. */
  result: string;
}

/** The Great Work's band at the foot. */
export interface WorkBand {
  open: boolean;
  /** "1,200 / 3,000 points · 1 / 3 stages", once the fifth age is open. */
  summary: string;
}

export interface AbacusPageReading {
  line: string;
  beads: number;
  /** The claimed or first-age panel first, then the small ones. */
  panels: WagerPanelModel[];
  /** The seat still owes this age a claim, so the page shows the door to the offer. */
  pickNeeded: boolean;
  past: PastAge[];
  work: WorkBand;
}

const PASSED_WORDS = ['none', 'one', 'two', 'three'];

/**
 * The earlier ages, oldest first: every closed age before the one the page
 * shows. The first age's result is how many of its marks the seat passed; a
 * later age's is the beads its claim paid, or "missed".
 */
export function pastAges(state: GameState, seat: number): PastAge[] {
  const ages = state.wagerBook?.ages ?? [];
  const out: PastAge[] = [];
  for (const record of ages.slice(0, -1)) {
    const entry = record.seats.find((row) => row.playerId === seat);
    const age = `Age ${eraNumeralWord(record.age)}`;
    if (record.age === 1) {
      const passed = entry?.reached.length ?? 0;
      out.push({
        age,
        name: wagerMetricText('score').name,
        beads: passed,
        beadInk: abacusBeadInk(MILESTONE_RULES.families.score as BeadFamily),
        result: `${PASSED_WORDS[Math.min(3, passed)]} of three`,
      });
      continue;
    }
    const pick = entry?.pick;
    if (!pick) continue;
    const passed = entry.reached.length;
    out.push({
      age,
      name: wagerMetricText(pick.metric).name,
      beads: passed,
      beadInk: abacusBeadInk(MILESTONE_RULES.families[pick.metric] as BeadFamily),
      result: passed === 0 ? 'missed' : `${PASSED_WORDS[Math.min(3, passed)]} of three`,
    });
  }
  return out;
}

/** The Abacus page for a seat, as data. */
export function abacusPageReading(state: GameState, seat: number): AbacusPageReading {
  const panels = wagerPanels(state, seat, { page: 'abacus' });
  // The claimed (or first-age) panel leads; the small ones follow in deal order.
  panels.sort((a, b) => Number(b.size === 'large') - Number(a.size === 'large'));
  const progress = greatWorkProgress(state, seat);
  return {
    line: wagerHeadLine(state),
    beads: beadsTowardThreshold(playerById(state, seat)?.beads ?? []),
    panels,
    pickNeeded: milestonePickNeeded(state, seat),
    past: pastAges(state, seat),
    work: {
      open: progress.open,
      summary: progress.open
        ? `${wagerFigure(progress.points)} / ${wagerFigure(progress.totalPoints)} points · ${progress.stages} / ${GREAT_WORK.stages.length} stages`
        : '',
    },
  };
}

// --- the screen ---------------------------------------------------------------------

export interface AbacusScreen {
  showWork(): void;
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  /** The table changed. Re-strings the rods on the next open and repaints the page if it is up. */
  refresh(): void;
  /** Gives the WebGL context back. The landing flow, and nothing else. */
  dispose(): void;
}

interface AbacusScreenOptions {
  /** The full-screen overlay. Hidden with the `hidden` attribute while closed. */
  overlay: HTMLElement;
  /** The element the canvas and the floating labels are built into. */
  stage: HTMLElement;
  /** The overlay's own × button. */
  closeButton: HTMLElement;
  /** The control that opens this and reflects whether it is open. */
  trigger: HTMLElement;
  /** The current table. Rod order is roster order. */
  rows: () => readonly AbacusRow[];
  /** The page under the frame: the wagers and the foot. Rewritten on every open and refresh. */
  body?: HTMLElement;
  /** The dark veil in the frame's opening, behind the clear canvas. */
  veil?: HTMLElement;
  /** The head's line and the seat's beads. */
  line?: HTMLElement;
  beads?: HTMLElement;
  /**
   * The game and the seat reading the page, for the wagers and the foot.
   * Absent on the look-dev page, which shows the frame alone.
   */
  game?: { state: () => GameState; seat: () => number };
  /** The world's age, for the numeral on the frame's plaque. Asked on every open. */
  age?: () => number;
  /** The Great Work's controls, built fresh each time the band opens them. */
  work?: () => HTMLElement;
  /** The door back to the offer, while the seat has not claimed. */
  onChooseWager?: () => void;
  /** Called as this opens, so whatever else was up can get out of the way. */
  onOpen?: () => void;
}

/** Two DOM labels per rod: the name at the left end, the beads at the right. */
interface RodLabels {
  name: HTMLElement;
  tally: HTMLElement;
}

/** What the rods are cut from, so a change of table can be recognised. */
function rosterKey(rows: readonly AbacusRow[]): string {
  return rows.map((row) => `${row.playerId}:${row.name}:${row.color}`).join('|');
}

export function createAbacusScreen(options: AbacusScreenOptions): AbacusScreen {
  const { overlay, stage: host, closeButton, trigger, rows, onOpen } = options;

  let open = false;
  let restoreTo: HTMLElement | null = null;

  let navigateTable: ((e: KeyboardEvent) => void) | undefined;
  let canvas: HTMLCanvasElement | null = null;
  let abacus: AbacusStage | null = null;
  let labelLayer: HTMLElement | null = null;
  let labels: RodLabels[] = [];
  /** The roster the rods were cut for, or null when there are no rods. */
  let builtFor: string | null = null;
  /** The veil's last place, so it is written only when it moves. */
  let veilAt = '';
  /** Whether the Great Work's controls are open over the page. View state only. */
  let workOpen = false;

  setOrnamentMarks(overlay);

  // --- the labels ----------------------------------------------------------

  /**
   * The name and the beads, in DOM rather than in the scene: crisp at any pixel
   * ratio and set in the interface's own faces. The count is mono and tabular,
   * because a count that reflows as it climbs is a count nobody trusts.
   */
  function buildLabels(table: readonly AbacusRow[]): void {
    const layer = labelLayer;
    if (!layer) return;
    layer.replaceChildren();
    const state = options.game?.state();
    const seat = options.game?.seat();
    labels = table.map((row) => {
      const you = row.playerId === seat;
      const name = element('div', `abacus-label is-name${you ? ' is-you' : ''}`);
      if (state !== undefined) name.append(seatBannerNode(state, row.playerId));
      else {
        const swatch = element('span', 'abacus-swatch');
        swatch.style.background = cssHex(row.color);
        name.append(swatch);
      }
      name.append(element('span', undefined, row.name));
      const tally = element('div', `abacus-label is-tally${you ? ' is-you' : ''}`);
      tally.append(
        element('span', 'abacus-count', String(beadsTowardThreshold(row.beads))),
      );
      layer.append(name, tally);
      return { name, tally };
    });
  }

  function layoutLabels(): void {
    if (!abacus) return;
    labels.forEach((entry, index) => {
      const place = abacus!.labelPlacement(index);
      entry.name.style.left = `${place.left.x}px`;
      entry.name.style.top = `${place.left.y}px`;
      entry.tally.style.left = `${place.right.x}px`;
      entry.tally.style.top = `${place.right.y}px`;
      entry.name.style.opacity = `${place.opacity}`;
      entry.tally.style.opacity = `${place.opacity}`;
    });
    const veil = options.veil;
    if (veil) {
      const rect = abacus.openingRect();
      const at = `${rect.left}|${rect.top}|${rect.right}|${rect.bottom}`;
      if (at !== veilAt) {
        veilAt = at;
        veil.style.display = 'block';
        veil.style.left = `${host.offsetLeft + rect.left}px`;
        veil.style.top = `${host.offsetTop + rect.top}px`;
        veil.style.width = `${Math.max(0, rect.right - rect.left)}px`;
        veil.style.height = `${Math.max(0, rect.bottom - rect.top)}px`;
      }
    }
  }

  // --- the stage -----------------------------------------------------------

  function seats(table: readonly AbacusRow[]): AbacusPlayer[] {
    return table.map((row) => ({ name: row.name, color: row.color }));
  }

  /** Slides each rod straight to the state it is in. No animation: this is a load. */
  function seedRods(table: readonly AbacusRow[]): void {
    const perRod = abacus?.beadsPerRod ?? 0;
    table.forEach((row, index) => abacus?.seed(index, frameBeads(row.beads, perRod)));
  }

  /**
   * Builds the stage if it is not there, and re-strings it if the table changed.
   * Called from `open` and from nowhere else, which is what makes "lazy" true.
   */
  function ensureStage(): void {
    // The court renders both faces on one canvas. Only the standalone view needs its own stage.
    if (navigateTable) return;
    const table = rows();
    const key = rosterKey(table);

    if (!abacus) {
      // A fresh canvas each time: a canvas only ever hands out one WebGL
      // context, so a disposed stage's element has to leave with it.
      canvas = document.createElement('canvas');
      canvas.className = 'abacus-canvas';
      labelLayer = element('div', 'abacus-labels');
      labelLayer.setAttribute('aria-hidden', 'true');
      host.replaceChildren(canvas, labelLayer);

      // No ground: the ribbon and the veil behind the clear canvas are the
      // ground on this page.
      abacus = new AbacusStage(canvas, seats(table), { ground: false });
      // Read straight on, so it stands still (the approved design).
      abacus.setSway(false);
      abacus.onFrame = layoutLabels;
      builtFor = key;
      buildLabels(table);
      seedRods(table);
      return;
    }

    if (key !== builtFor) {
      abacus.setPlayers(seats(table));
      builtFor = key;
    }
    buildLabels(table);
    seedRods(table);
  }

  // --- the page under the frame ----------------------------------------------

  /** One earlier age: "Age II  Buildings finished  (beads)". */
  function pastNode(past: PastAge): HTMLElement {
    const node = element('div', 'ab-past');
    node.append(element('b', undefined, past.age), element('span', undefined, past.name));
    const tray = element('span', 'wp-tray');
    for (let i = 0; i < past.beads; i++) {
      const bead = element('i', 'wp-bead');
      bead.style.setProperty('--bc', past.beadInk);
      tray.append(bead);
    }
    if (past.beads > 0) node.append(tray);
    if (past.result !== '') node.append(element('span', 'ab-past-result', past.result));
    return node;
  }

  /** The Great Work's band: a quiet place before the fifth age, a door once it opens. */
  function workBandNode(band: WorkBand, panel: HTMLElement): HTMLElement {
    if (!band.open) {
      const quiet = element('div', 'ab-work-band');
      quiet.append(element('span', undefined, WAGER_PAGE_WORDS.workWaiting));
      for (let i = 0; i < 4; i++) quiet.append(element('i'));
      return quiet;
    }
    const button = element('button', 'ab-work-band') as HTMLButtonElement;
    button.type = 'button';
    button.setAttribute('aria-expanded', String(workOpen));
    button.setAttribute('aria-controls', 'abacus-work');
    button.append(element('b', undefined, WAGER_PAGE_WORDS.workOpen), element('span', 'ab-work-figure', band.summary));
    button.addEventListener('click', () => {
      workOpen = !workOpen;
      button.setAttribute('aria-expanded', String(workOpen));
      fillWork(panel);
    });
    return button;
  }

  /** Writes the Great Work's controls into their panel, or hides it. */
  function fillWork(panel: HTMLElement): void {
    panel.hidden = !workOpen;
    panel.replaceChildren();
    if (workOpen && options.work) panel.append(options.work());
  }

  function drawPage(): void {
    const body = options.body;
    const game = options.game;
    if (!body || !game) return;
    const state = game.state();
    const seat = game.seat();
    const reading = abacusPageReading(state, seat);
    if (options.line) options.line.textContent = reading.line;
    if (options.beads) drawBeads(options.beads, reading.beads);

    if (overlay.closest('#abacus[data-live]')) {
      navigateTable = drawCountingTable(body, reading, rows(), seat, wagerClaims(state), options.onChooseWager);
      return;
    }
    body.replaceChildren();
    const large = reading.panels.filter((panel) => panel.size === 'large');
    const small = reading.panels.filter((panel) => panel.size === 'small');
    for (const panel of large) body.append(drawWagerPanel(panel, {}, 'ab'));
    if (small.length > 0) {
      const pair = element('div', 'ab-pair');
      for (const panel of small) pair.append(drawWagerPanel(panel, {}, 'ab'));
      body.append(pair);
    }
    if (reading.pickNeeded && options.onChooseWager) {
      const choose = element('button', 'wo-confirm ab-choose', WAGER_PAGE_WORDS.choose) as HTMLButtonElement;
      choose.type = 'button';
      choose.addEventListener('click', () => options.onChooseWager?.());
      body.append(choose);
    }

    const foot = element('div', 'ab-foot');
    for (const past of reading.past) foot.append(pastNode(past));
    const work = element('div', 'ab-work');
    work.id = 'abacus-work';
    if (!reading.work.open) workOpen = false;
    foot.append(workBandNode(reading.work, work));
    fillWork(work);
    body.append(foot, work);
    spreadClaimLabels(body);
  }

  // --- opening and closing -------------------------------------------------

  function setOpen(next: boolean): void {
    if (open === next) return;
    open = next;
    overlay.hidden = !next;
    // The Abacus is not on the shell, but it counts as a sheet for the pause
    // on the endless animations behind it (`modalShell.ts`).
    noteSheetShown(overlay, next);
    trigger.setAttribute('aria-expanded', String(next));

    if (!next) {
      // The loop stops before anything else, so a closed screen is not drawing
      // a frame into a hidden element on the way out.
      abacus?.setRunning(false);
      workOpen = false;
      restoreTo?.focus();
      restoreTo = null;
      return;
    }

    onOpen?.();
    const active = document.activeElement as HTMLElement | null;
    restoreTo = active && active !== document.body ? active : trigger;
    // The page first, so the altar has its final height when the stage
    // measures it; then the stage, after `hidden` is cleared, because an
    // element with `display: none` measures zero.
    drawPage();
    ensureStage();
    abacus?.setAge(options.age?.() ?? null);
    abacus?.setRunning(true);
    abacus?.resize();
    veilAt = '';
    layoutLabels();
    closeButton.focus({ preventScroll: true });
  }

  closeButton.addEventListener('click', () => setOpen(false));
  trigger.addEventListener('click', () => setOpen(!open));

  // Escape belongs to whatever is in front, and while this is up that is this.
  overlay.addEventListener('keydown', (event) => {
    if (options.body && closeTableNotes(options.body, event)) return;
    navigateTable?.(event);
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (workOpen) {
        workOpen = false;
        drawPage();
        return;
      }
      setOpen(false);
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target?.tagName === 'INPUT' || target?.isContentEditable) return;
    if (event.key === 'a' || event.key === 'A' || event.key === 'v' || event.key === 'V') {
      // Stop here, or the window listener in controls.ts sees the same press
      // with the overlay now closed and reopens the screen it just shut.
      event.stopPropagation();
      setOpen(false);
    }
  });

  // Clicking the ground around the sheet closes it, like the popovers do.
  overlay.addEventListener('pointerdown', (event) => {
    if (event.target === overlay) setOpen(false);
  });

  window.addEventListener('resize', () => {
    if (!open || !abacus) return;
    abacus.resize();
    veilAt = '';
    layoutLabels();
  });

  return {
    get isOpen() {
      return open;
    },
    open: () => setOpen(true),
    showWork() {
      workOpen = true;
      drawPage();
      options.body?.querySelector('#abacus-work')?.scrollIntoView({ block: 'nearest' });
    },
    close: () => setOpen(false),
    toggle: () => setOpen(!open),
    // **Two halves, and only one of them is lazy.** The 3D frame is marked
    // stale and re-strung on the way in. The page under it is repainted now
    // when the screen is up, so a claim kept shows on the turn it is kept.
    refresh: () => {
      if (!open) {
        builtFor = null;
        return;
      }
      drawPage();
      ensureStage();
      veilAt = '';
      layoutLabels();
    },
    dispose: () => {
      setOpen(false);
      abacus?.dispose();
      abacus = null;
      canvas = null;
      labelLayer = null;
      labels = [];
      builtFor = null;
      host.replaceChildren();
    },
  };
}

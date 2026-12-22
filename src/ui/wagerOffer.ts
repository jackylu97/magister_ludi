/**
 * In the live court, milestoneTable builds the controls and court/milestones
 * paints the tracks. The standalone layout described below uses the same
 * readings, keyboard shortcuts and claim command.
 *
 * **The wager offer**: Hermes Trismegistus across the top of the page, his
 * words and the player's reply over his painting, and the age's wagers under
 * him. It replaced the old wager sheet (`wagerSheet.ts`) with the design the
 * user approved on 2026-11-27 (`docs/flags.md`, "Victory page and wagers:
 * approved for the build"; `~/code/webciv-review/victory-mock/victory-final.html`,
 * "Page 1. The offer").
 *
 * How it is used
 * --------------
 * - It comes up when an age deals its wagers, behind the age plate
 *   (`main.ts`'s news queue), and from the End Turn blocker while the seat has
 *   not claimed. The Abacus page has a door back to it until the seat claims.
 * - Pressing a milestone selects it and writes the player's reply to Hermes
 *   under his words (the user: "when you select a milestone, it populates text
 *   for you to 'respond' to Hermes"). A plain Confirm sends the claim, the same
 *   `chooseWager` command as before. There is no hold ("no need to hold").
 * - After the claim the other wagers close and Hermes answers. A refused claim
 *   prints the game's own sentence under Confirm.
 * - The first age asks no wager: the page shows its one score panel and
 *   Hermes's line for it.
 * - Keys: Up and Down move between wagers, 1, 2 and 3 choose a milestone, and
 *   Enter confirms. Tab reaches each wager's name (its card opens) and each
 *   milestone.
 *
 * No "Flavour" label on this page
 * -------------------------------
 * Hermes's lines and the player's reply are flavour, and they print with no
 * "Flavour" label. This is an exception to hard rule 7, by the user's ruling of
 * 2026-11-27 (the Census ruling, which the approved wager design carries to
 * this page). The words are in `wagerWords.ts`.
 *
 * The painting
 * ------------
 * The painting lies across the page's whole width with no frame and fades to
 * black at its foot, and the wager panels lie over its faded foot (the user,
 * 2026-11-27: "lets have this be full width, left to right, the panels on the
 * bottom can overlay on top"). The picture comes from one table
 * (`wagerPaintings.ts`), so the final painting drops in by its file name.
 *
 * It is a full-screen sheet on `modalShell.ts`, the ninth kind the shell's
 * docblock promises: `hidden` is the whole of its state, and ×, Escape and a
 * press on the ground all arrive at one close. The pure half (the reading and
 * the select and confirm steps) is above the DOM, for `test/ui/wagerOffer.test.ts`.
 */

import { seatName } from '../sim/leaderData';
import { playerById, type GameState } from '../sim/state';
import { milestoneOffer } from '../sim/wagerMilestones';
import { abacusBeadInk } from './abacusFamilies';
import { beadsTowardThreshold } from './beadMarks';
import { element } from './dom';
import { tableFaces, closeTableNotes, drawTrackTable } from './milestoneTable';
import { createModalShell } from './modalShell';
import {
  type WagerPanelModel,
  drawWagerPanel,
  seatBannerNode,
  setOrnamentMarks,
  spreadClaimLabels,
  wagerHeadLine,
  wagerPanels,
} from './wagerPanel';
import { hermesPaintingUrl } from './wagerPaintings';
import { WAGER_PAGE_WORDS, hermesLine, wagerReply } from './wagerWords';

// --- the pure half ------------------------------------------------------------

/** What the player has done on the page: the wager pressed, and a refusal. */
export interface OfferFlow {
  selected: { index: number } | null;
  /** The game's sentence for a refused claim, or null. */
  refusal: string | null;
}

export const OFFER_START: OfferFlow = { selected: null, refusal: null };

/** A wager pressed: it becomes the selection, and any refusal is cleared. */
export function offerSelect(_flow: OfferFlow, index: number): OfferFlow {
  return { selected: { index }, refusal: null };
}

/** What a claim answers: accepted, or refused with the game's own sentence. */
export type ClaimResult = { ok: true } | { ok: false; error: string };

/**
 * Confirm pressed: sends the selected claim through `claim`, which issues the
 * command. A refusal keeps the selection and records the game's sentence.
 * Nothing is sent with nothing selected.
 */
export function offerConfirm(
  flow: OfferFlow,
  age: number,
  claim: (index: number, age: number) => ClaimResult,
): OfferFlow {
  if (flow.selected === null) return flow;
  const result = claim(flow.selected.index, age);
  return result.ok ? { selected: flow.selected, refusal: null } : { selected: flow.selected, refusal: result.error };
}

/** The page as data, for one seat. */
export interface WagerOfferReading {
  age: number;
  ageOne: boolean;
  /** The seat has claimed this age's wager. */
  claimed: boolean;
  /** The age has closed, so nothing can be claimed. */
  closed: boolean;
  line: string;
  beads: number;
  hermes: string;
  /** The player's reply, or null before a milestone is pressed. */
  reply: string | null;
  /** The seat's name, beside the reply. */
  name: string;
  panels: WagerPanelModel[];
  /** Confirm can be pressed. */
  canConfirm: boolean;
  refusal: string | null;
}

/** The offer page for a seat, or null when the game has no calibrated wager. */
export function wagerOfferReading(state: GameState, seat: number, flow: OfferFlow): WagerOfferReading | null {
  const offer = milestoneOffer(state, seat);
  if (!offer) return null;
  const ageOne = offer.age === 1;
  const pick = offer.pick ?? null;
  const closed = offer.closed !== undefined;
  const selected = pick === null && !closed ? flow.selected : null;
  const panels = wagerPanels(state, seat, { page: 'offer', selected });
  let reply: string | null = null;
  if (pick !== null) reply = wagerReply(pick.metric);
  else if (selected !== null) {
    const option = offer.options[selected.index];
    if (option) reply = wagerReply(option.metric);
  }
  const hermes = ageOne
    ? hermesLine('ageOne', offer.age, seat)
    : pick !== null
      ? hermesLine('afterClaim', offer.age, seat)
      : hermesLine('offer', offer.age, seat);
  return {
    age: offer.age,
    ageOne,
    claimed: pick !== null,
    closed,
    line: wagerHeadLine(state),
    beads: beadsTowardThreshold(playerById(state, seat)?.beads ?? []),
    hermes,
    reply,
    name: seatName(state, seat),
    panels,
    canConfirm: !ageOne && pick === null && !closed && selected !== null,
    refusal: flow.refusal,
  };
}

/** A key on the page, as a step: a wager, the next or the last wager, or Confirm. */
export type OfferKey = { kind: 'select'; index: number } | { kind: 'confirm' } | null;

/**
 * What a key press does. 1, 2 and 3 choose the first, second or third wager;
 * Up and Down move to the last or next wager; Enter confirms.
 */
export function offerKey(key: string, flow: OfferFlow, wagers: number): OfferKey {
  if ((key === '1' || key === '2' || key === '3') && Number(key) <= wagers) return { kind: 'select', index: Number(key) - 1 };
  if ((key === 'ArrowDown' || key === 'ArrowUp') && wagers > 0) {
    // With nothing selected, Down goes to the first wager and Up to the last.
    const from = flow.selected?.index ?? (key === 'ArrowDown' ? wagers - 1 : 0);
    const step = key === 'ArrowDown' ? 1 : wagers - 1;
    return { kind: 'select', index: (from + step) % wagers };
  }
  if (key === 'Enter') return { kind: 'confirm' };
  return null;
}

// --- the drawing ----------------------------------------------------------------

export interface WagerOffer {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
  refresh(): void;
  dispose(): void;
}

interface WagerOfferOptions {
  overlay: HTMLElement;
  /** The page under the head, rebuilt on every draw. */
  body: HTMLElement;
  closeButton: HTMLElement;
  /** The head's line ("Age III · turn 142") and the seat's beads. */
  line: HTMLElement;
  beads: HTMLElement;
  getState: () => GameState;
  getPlayerId: () => number;
  /** Sends the claim (`chooseWager`) and answers with the game's result. */
  claim: (index: number, age: number) => ClaimResult;
  /** "To the Abacus", once the seat has claimed or in the first age. */
  onOpenAbacus?: () => void;
  onOpen?: () => void;
}

export function createWagerOffer(options: WagerOfferOptions): WagerOffer {
  const { overlay, body, closeButton, getState, getPlayerId } = options;
  let flow: OfferFlow = OFFER_START;
  /** The seat claimed on this visit, so the other panels fold once as the page redraws. */
  let foldOnDraw = false;
  /** Where the keyboard goes after the next draw. */
  let focusAfterDraw: string | null = null;
  setOrnamentMarks(overlay);

  function select(index: number): void {
    flow = offerSelect(flow, index);
    focusAfterDraw = 'confirm';
    shell.refresh();
  }

  function confirmClaim(): void {
    const reading = wagerOfferReading(getState(), getPlayerId(), flow);
    if (reading === null || !reading.canConfirm) return;
    flow = offerConfirm(flow, reading.age, options.claim);
    if (flow.refusal === null) {
      foldOnDraw = true;
      focusAfterDraw = 'next';
    } else focusAfterDraw = 'confirm';
    shell.refresh();
  }

  /** Hermes's words, the reply and the one button, over the painting. */
  function talkNode(reading: WagerOfferReading): HTMLElement {
    const talk = element('div', 'wo-talk');
    const he = element('div', 'wo-he');
    he.append(element('q', undefined, reading.hermes), element('small', 'wo-who', WAGER_PAGE_WORDS.speaker));
    talk.append(he);
    if (!reading.ageOne) {
      const me = element('div', `wo-me${reading.reply === null ? ' is-empty' : ''}`);
      me.setAttribute('aria-live', 'polite');
      me.append(element('q', undefined, reading.reply ?? WAGER_PAGE_WORDS.replyEmpty));
      if (reading.reply !== null) {
        const who = element('small', 'wo-who');
        who.append(seatBannerNode(getState(), getPlayerId()), element('span', undefined, reading.name));
        me.append(who);
      }
      talk.append(me);
    }
    const done = reading.ageOne || reading.claimed || reading.closed;
    const button = element('button', 'wo-confirm', done ? WAGER_PAGE_WORDS.toAbacus : WAGER_PAGE_WORDS.confirm) as HTMLButtonElement;
    button.type = 'button';
    button.dataset.key = done ? 'next' : 'confirm';
    if (done) button.addEventListener('click', () => options.onOpenAbacus?.());
    else {
      button.disabled = !reading.canConfirm;
      button.addEventListener('click', confirmClaim);
    }
    talk.append(button);
    if (reading.refusal !== null) {
      const refusal = element('p', 'wo-refusal', reading.refusal);
      refusal.setAttribute('role', 'alert');
      talk.append(refusal);
    }
    return talk;
  }

  function draw(): void {
    const state = getState();
    const seat = getPlayerId();
    const reading = wagerOfferReading(state, seat, flow);
    body.replaceChildren();
    tableFaces.delete(body);
    if (reading === null) {
      options.line.textContent = '';
      options.beads.replaceChildren();
      body.append(element('p', 'wo-empty', 'No wager is available.'));
      return;
    }
    options.line.textContent = reading.line;
    drawBeads(options.beads, reading.beads);

    if (overlay.closest('#wager[data-live]')) {
      drawTrackTable(body, reading, select, confirmClaim, options.onOpenAbacus);
      foldOnDraw = false;
      const key = focusAfterDraw;
      focusAfterDraw = null;
      if (key) body.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus({ preventScroll: true });
      return;
    }
    const splash = element('div', 'wo-splash');
    splash.style.backgroundImage = `url("${hermesPaintingUrl()}")`;
    splash.setAttribute('role', 'img');
    splash.setAttribute('aria-label', WAGER_PAGE_WORDS.speaker);
    splash.append(talkNode(reading));
    const rows = element('div', 'wo-rows');
    for (const panel of reading.panels) rows.append(drawWagerPanel(panel, { onPick: select }, 'wo'));
    body.append(splash, rows);
    spreadClaimLabels(rows);

    if (foldOnDraw) {
      foldOnDraw = false;
      // The other wagers fold as Hermes answers: drawn open, then closed, so
      // the fold plays once.
      const closing = [...rows.querySelectorAll<HTMLElement>('.wp.is-closed')];
      for (const panel of closing) panel.classList.replace('is-closed', 'is-plain');
      void rows.offsetWidth;
      for (const panel of closing) panel.classList.replace('is-plain', 'is-closed');
    }
    const key = focusAfterDraw;
    focusAfterDraw = null;
    if (key !== null) body.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus({ preventScroll: true });
  }

  const shell = createModalShell({
    overlay,
    body,
    closeButton,
    onOpen: options.onOpen,
    // A fresh visit starts with nothing pressed.
    onShow: () => {
      flow = OFFER_START;
      foldOnDraw = false;
    },
    draw,
    onKey: (event) => {
      if (closeTableNotes(body, event)) return true;
      if (body.querySelector('details[open]') || (event.target as HTMLElement | null)?.closest?.('.mt-details')) return false;
      const target = event.target as HTMLElement | null;
      // Enter on a button presses that button; the page's own Enter is for
      // everywhere else.
      if (event.key === 'Enter' && target?.tagName === 'BUTTON') return false;
      const reading = wagerOfferReading(getState(), getPlayerId(), flow);
      if (reading === null || reading.ageOne || reading.claimed || reading.closed) return false;
      const step = offerKey(event.key, flow, reading.panels.length);
      if (step === null) return false;
      event.preventDefault();
      if (step.kind === 'select') select(step.index);
      else confirmClaim();
      return true;
    },
  });

  return {
    get isOpen() {
      return shell.isOpen;
    },
    open: shell.open,
    close: shell.close,
    toggle: shell.toggle,
    refresh: shell.refresh,
    dispose: shell.dispose,
  };
}

/** "4": the seat's beads in the head, beside one bead in the abacus's amber. Beads have no cap. */
export function drawBeads(host: HTMLElement, beads: number): void {
  const bead = element('i', 'wp-bead');
  bead.style.setProperty('--bc', abacusBeadInk('economic'));
  bead.setAttribute('aria-hidden', 'true');
  host.replaceChildren(bead, element('b', undefined, String(beads)));
  host.setAttribute('aria-label', `${beads} ${beads === 1 ? 'bead' : 'beads'}`);
}

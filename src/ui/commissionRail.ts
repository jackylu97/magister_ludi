/**
 * The commission chips: one small chip for each **open** commission held, in
 * the HUD's left column directly under the empire panel (batch C; the layout the user
 * picked in the commissions mockup, "A on the card, plus chips in the left
 * column"; moved under the panel in batch UX3,
 * `docs/plans/hud-empire-panel-spec.md` §6).
 *
 * What a chip shows
 * -----------------
 * A ring that fills, the card's name, and the count in words ("1 / 2 camps
 * cleared"), on a see-through parchment ground with a solid left edge so it
 * reads over any terrain. Since batch C1 the edge and the ring are in the card's
 * type's ink, and the deck's suit stands before the name, as on every other
 * face of the card (`suitFace.ts`). Hovering or focusing it opens the
 * full goal and reward beside it; on a touch screen the first tap opens that
 * and the second opens the sheet. A click opens the government sheet at the
 * card.
 *
 * A commission needs no chair (the synergy pass, 2026-11-25): it counts toward
 * its goal from the draft, so every open commission held has a chip, in
 * collection order (`openCommissions`).
 *
 * On the turn after a goal is met (the resolution that met it has just run),
 * the chip reads "Fulfilled · reward paid", and the turn after that the chip
 * is gone. The met commission stays on the Statecraft screen's Commissions
 * tab, marked met.
 *
 * With no open commission and none just fulfilled, the rail is hidden and
 * the board is clear.
 *
 * Layout
 * ------
 * The rail is `position: fixed` 10px under the empire panel and as wide as it.
 * The empire drawer opens to the right of the panel, so it never covers a chip
 * and no chip moves when it opens.
 *
 * At most four chips show (`chipCap`); a fifth or more turns into a "+N more"
 * line that opens Statecraft. On a window under 720px tall the cap is three,
 * so four chips cannot reach down to the hover card at the bottom-left (spec
 * §10). On a large window the chips are taller with the type, and the short
 * window is taller by four chips' extra height. The cap is read from the
 * window's height and a drawn chip's height on each render rather than from a
 * resize listener: `render` runs on pointer movement anyway, so a resize is
 * picked up the next time the pointer moves.
 *
 * Listeners
 * ---------
 * Only on the chips themselves, which go away with the chips. `dispose` empties
 * the rail, and `main.ts` registers it in `gameDisposers`.
 *
 * Kept fresh by the revision, the seat and the cap, since `render` is called on
 * pointer movement.
 */

import type { Game } from '../sim/game';
import type { GameState } from '../sim/state';
import { commissionTimesMet, describeCard } from '../sim/statecraft';
import { type OrderId, orderDef } from '../sim/statecraftData';
import { openCommissions } from '../sim/commissions';
import { commissionCounters } from './commissionGoal';
import { orderSuitFace } from './deckBadges';
import { element } from './dom';
import { setDescriptorText } from './keywords';
import { type InkId, type SuitId, suitGlyphNode } from './suitFace';
import { type GoalCounter, counterFigure, counterShare, goalCounterNode } from './goalCounter';

export interface CommissionRail {
  /** The fixed column. `main.ts` mounts it; nothing else touches it. */
  readonly root: HTMLElement;
  /** Re-read open commissions and redraw when their progress changes. */
  render(): void;
  /** Empties the rail. */
  dispose(): void;
}

interface CommissionRailOptions {
  getGame: () => Game;
  localPlayerId: () => number;
  /** Opens the Statecraft screen on its Commissions tab, at this card's slip. */
  openAt: (card: OrderId) => void;
  /** Opens Statecraft: the "+N more" line's door. */
  openAll: () => void;
}

/** The most chips the column shows (spec §6). */
export const CHIP_CAP = 4;

/** The cap on a short window, so the column stays clear of the hover card. */
export const SHORT_WINDOW_CHIP_CAP = 3;

/** A window shorter than this is short (spec §10: "At 720 px tall, keep the cap at three"). */
export const SHORT_WINDOW_PX = 720;

/**
 * The chip's height the short window was measured for, in pixels: the
 * stylesheet's `--commission-chip-h` at the type scale's 16 px base.
 */
export const CHIP_HEIGHT_PX = 38;

/**
 * How many chips a window this tall shows. `chipHeight` is the chip's drawn
 * height: on a large window the type is a step larger and so is the chip, and
 * four taller chips reach further down the window. A window counts as short
 * until it has room for that extra height too, so the column still stays clear
 * of the hover card at the bottom left.
 */
export function chipCap(windowHeight: number, chipHeight: number = CHIP_HEIGHT_PX): number {
  const extra = Math.max(0, chipHeight - CHIP_HEIGHT_PX) * CHIP_CAP;
  return windowHeight < SHORT_WINDOW_PX + extra ? SHORT_WINDOW_CHIP_CAP : CHIP_CAP;
}

/**
 * The chips that show and how many are folded into "+N more". With exactly the
 * cap there is no "+N more" line: a line saying "+0 more" would be noise, and a
 * line standing in for one chip would take the chip's own place.
 */
export function capChips<T>(chips: readonly T[], cap: number): { shown: T[]; more: number } {
  if (chips.length <= cap) return { shown: [...chips], more: 0 };
  return { shown: chips.slice(0, cap), more: chips.length - cap };
}

/** The line after the cap: "+2 more". */
export function moreWords(more: number): string {
  return `+${more} more`;
}

/** The chip's second line once its goal is met. */
export const FULFILLED_WORDS = 'Fulfilled · reward paid';

/** Under a commission that came back, because its own words still print the first goal. */
export const AGAIN_WORDS = 'You have fulfilled this one before. The number in its goal has doubled, as the count below shows.';

/** One chip's worth of reading: plain data, so the fingerprint is a string compare. */
interface CommissionChip {
  card: OrderId;
  name: string;
  /** The card's type's ink, for `data-ink` (batch C1). */
  ink: InkId;
  /** The card's decks' suits, drawn before its name. None for a card of no deck. */
  suits: readonly SuitId[];
  counters: GoalCounter[];
  fulfilled: boolean;
  /** It was fulfilled before and came back with a larger goal (The Prorogation). */
  again: boolean;
}

/**
 * The chips this seat should see now: every open commission in collection order,
 * then every commission fulfilled in the resolution that has just run.
 */
export function commissionChips(state: GameState, playerId: number): CommissionChip[] {
  const sc = state.players[playerId]?.statecraft;
  if (!sc) return [];
  const chips: CommissionChip[] = [];
  for (const card of openCommissions(sc)) {
    chips.push(chipFor(state, playerId, card, false));
  }
  for (const row of sc.commissionsFulfilled ?? []) {
    if (row.turn !== state.turn - 1) continue;
    chips.push(chipFor(state, playerId, row.card, true));
  }
  return chips;
}

function chipFor(state: GameState, playerId: number, card: OrderId, fulfilled: boolean): CommissionChip {
  const def = orderDef(card);
  const face = orderSuitFace(card);
  return {
    card,
    name: chipName(def.name),
    ink: face.ink,
    suits: face.suits,
    counters: commissionCounters(state, playerId, card),
    fulfilled,
    again: !fulfilled && commissionTimesMet(state.players[playerId]!.statecraft, card) > 0,
  };
}

/** The card's name without a leading "Commission:", which the chip already is. */
export function chipName(name: string): string {
  return name.replace(/^Commission:\s*/, '');
}

/** The count line under the name: the first part still to do, or the met one. */
export function chipCountWords(chip: CommissionChip): string {
  if (chip.fulfilled) return FULFILLED_WORDS;
  const open = chip.counters.find((counter) => counter.have < counter.need) ?? chip.counters[0];
  if (!open) return '';
  return `${counterFigure(open)} ${open.label}`;
}

/** How full the ring is, from 0 to 100: the mean of the parts. */
export function chipRing(chip: CommissionChip): number {
  if (chip.fulfilled || chip.counters.length === 0) return 100;
  const total = chip.counters.reduce((sum, counter) => sum + counterShare(counter), 0);
  return Math.round((total / chip.counters.length) * 100);
}

/** The chips as one string, for the redraw check and for tests. */
export function chipsFingerprint(chips: readonly CommissionChip[], playerId: number): string {
  return `${playerId}|${chips
    .map((chip) => `${chip.card}:${chip.fulfilled ? 'done' : chip.counters.map(counterFigure).join(',')}`)
    .join(';')}`;
}

export function createCommissionRail(options: CommissionRailOptions): CommissionRail {
  const { getGame, localPlayerId, openAt, openAll } = options;

  const root = element('div', 'commission-rail');
  root.id = 'hud-commissions';
  root.setAttribute('aria-label', 'Your open commissions');
  root.hidden = true;
  const list = element('ul', 'commission-list');
  root.append(list);

  let drawnState: GameState | null = null;
  let drawnRevision = -1;
  let drawnSeat = -1;
  let drawnTurn = -1;
  let drawnCap = -1;
  let drawnChips = '';

  function chipNode(chip: CommissionChip, index: number): HTMLElement {
    const item = element('li', 'commission-item');
    const button = element('button', chip.fulfilled ? 'commission-chip is-done' : 'commission-chip');
    button.type = 'button';
    button.dataset.ink = chip.ink;
    button.dataset.card = chip.card;
    const popId = `commission-pop-${index}`;
    button.setAttribute('aria-describedby', popId);
    const ring = element('span', 'commission-ring');
    ring.style.setProperty('--p', String(chipRing(chip)));
    ring.setAttribute('aria-hidden', 'true');
    const text = element('span', 'commission-text');
    const name = element('span', 'commission-name');
    // A thumb-index tab at the chip's left edge, in the card's ink, carrying
    // its first suit (batch SS1, the Ornament board, approved). It replaces
    // the stripe the chip wore down that edge. A card of two decks keeps its
    // second suit before its name.
    const suits = chip.suits.length === 0 ? (['seal'] as const) : chip.suits;
    const tab = element('span', 'commission-tab');
    tab.setAttribute('aria-hidden', 'true');
    tab.append(suitGlyphNode(suits[0]!));
    for (const suit of suits.slice(1)) {
      const glyph = suitGlyphNode(suit);
      glyph.classList.add('commission-suit');
      name.append(glyph);
    }
    name.append(document.createTextNode(chip.name));
    text.append(name);
    text.append(element('span', 'commission-count', chipCountWords(chip)));
    button.append(tab, ring, text);

    // The full goal and reward, in the card's own words and with the same
    // counters the card face prints.
    const pop = element('div', 'commission-pop');
    pop.id = popId;
    pop.setAttribute('role', 'tooltip');
    pop.dataset.ink = chip.ink;
    pop.append(element('p', 'commission-pop-name', orderDef(chip.card).name));
    // A descriptor, so the card's keyword (batch DS8) and the things it names
    // come out bold and show their hover cards. Never links: the popover is a
    // tooltip that closes when the pointer leaves the chip.
    for (const clause of describeCard(chip.card)) {
      const line = element('p', 'commission-pop-clause');
      setDescriptorText(line, clause.text, { linked: false });
      pop.append(line);
    }
    if (chip.fulfilled) pop.append(element('p', 'goal-note', FULFILLED_WORDS));
    else {
      if (chip.again) pop.append(element('p', 'goal-note', AGAIN_WORDS));
      pop.append(goalCounterNode(chip.counters));
    }

    // A touch has no hover: the first tap shows the goal, the second opens
    // the sheet. A mouse or a key goes straight to the sheet.
    let touched = false;
    button.addEventListener('pointerdown', (event) => {
      touched = event.pointerType === 'touch';
    });
    button.addEventListener('click', () => {
      if (touched && !item.classList.contains('is-open')) {
        item.classList.add('is-open');
        return;
      }
      item.classList.remove('is-open');
      openAt(chip.card);
    });
    button.addEventListener('blur', () => item.classList.remove('is-open'));
    item.append(button, pop);
    return item;
  }

  /** The "+N more" line: one button that opens Statecraft. */
  function moreNode(more: number): HTMLElement {
    const item = element('li', 'commission-item is-more');
    const button = element('button', 'commission-more', moreWords(more));
    button.type = 'button';
    button.setAttribute(
      'aria-label',
      `${more} more ${more === 1 ? 'commission' : 'commissions'}; opens Statecraft`,
    );
    button.addEventListener('click', () => openAll());
    item.append(button);
    return item;
  }

  function render(): void {
    const { state } = getGame();
    const seat = localPlayerId();
    // The chip's drawn height, from a chip on the page: none is drawn before
    // the first render, and then the stylesheet's base height stands in.
    const drawnChip = list.querySelector<HTMLElement>('.commission-chip')?.offsetHeight ?? 0;
    const cap = chipCap(window.innerHeight, drawnChip > 0 ? drawnChip : CHIP_HEIGHT_PX);
    if (
      state === drawnState &&
      state.revision === drawnRevision &&
      seat === drawnSeat &&
      state.turn === drawnTurn &&
      cap === drawnCap
    ) {
      return;
    }
    drawnState = state;
    drawnRevision = state.revision;
    drawnSeat = seat;
    drawnTurn = state.turn;
    drawnCap = cap;

    const chips = commissionChips(state, seat);
    const printed = `${chipsFingerprint(chips, seat)}|${cap}`;
    if (printed === drawnChips) return;
    drawnChips = printed;
    root.hidden = chips.length === 0;
    const { shown, more } = capChips(chips, cap);
    const nodes = shown.map((chip, index) => chipNode(chip, index));
    if (more > 0) nodes.push(moreNode(more));
    list.replaceChildren(...nodes);
  }

  function dispose(): void {
    list.replaceChildren();
    root.hidden = true;
    drawnChips = '';
    drawnState = null;
    drawnCap = -1;
  }

  return { root, render, dispose };
}
